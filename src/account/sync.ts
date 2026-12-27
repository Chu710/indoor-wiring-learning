import { collection, deleteDoc, doc, getDocs, runTransaction, setDoc, type Firestore } from 'firebase/firestore';
import { accountStorage, mergeRecordArrays, recordKeys, setAccountChangeListener, setActiveAccount, syncedKeys, type SyncedKey } from './storage';
import { agentHistoryKey, agentSessionKey } from '../results/agentSessionKey';

type SyncStatus = 'ready' | 'saving' | 'error';
const itemId = (key: SyncedKey) => String(syncedKeys.indexOf(key));
const metaKey = (uid: string, key: SyncedKey) => `iwl-account:${uid}:updated:${key}`;

export class AccountSync {
  private pending = new Set<SyncedKey>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing = Promise.resolve();
  private closed = false;
  private unsubscribe: (() => void) | null = null;

  constructor(private db: Firestore, private uid: string, private base: Storage, private status: (value: SyncStatus) => void) {}

  private ref(key: SyncedKey) { return doc(this.db, 'users', this.uid, 'items', itemId(key)); }

  async start() {
    setActiveAccount(this.uid);
    const local = accountStorage(this.base, this.uid);
    const cloud = await getDocs(collection(this.db, 'users', this.uid, 'items'));
    if (this.closed || cloud.metadata?.fromCache) throw new Error('cloud data unavailable');
    const remote = new Map(cloud.docs.map((snapshot) => [snapshot.id, snapshot.data()]));
    for (const key of syncedKeys) {
      const localValue = local.getItem(key);
      const entry = remote.get(itemId(key));
      const remoteValue = typeof entry?.value === 'string' ? entry.value : null;
      // No learning history yet. Avoid blocking first sign-in on empty writes.
      if (remoteValue === null && (localValue === null || (recordKeys.has(key) && localValue === '[]'))) continue;
      const localUpdated = Number(this.base.getItem(metaKey(this.uid, key)) ?? 0);
      const remoteUpdated = Number(entry?.updatedAt ?? 0);
      let chosen: string | null;
      if (recordKeys.has(key)) chosen = mergeRecordArrays(localValue, remoteValue);
      else chosen = localValue !== null && (remoteValue === null || localUpdated > remoteUpdated) ? localValue : remoteValue;
      if (chosen === null) local.removeItem(key);
      else local.setItem(key, chosen);
      if (chosen !== remoteValue) this.pending.add(key);
    }
    this.unsubscribe = setAccountChangeListener((key, value) => {
      if (this.closed) return;
      this.base.setItem(metaKey(this.uid, key), String(Date.now()));
      this.pending.add(key);
      this.status('saving');
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => void this.flush().catch(() => {}), 650);
      void value;
    });
    if (this.closed) throw new Error('sync cancelled');
    if (this.pending.size) await this.flush();
    else this.status('ready');
  }

  async flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const keys = [...this.pending];
    this.pending.clear();
    if (!keys.length) return this.writing;
    this.status('saving');
    this.writing = this.writing.catch(() => {}).then(async () => {
      for (const key of keys) {
        if (this.closed) return;
        const value = accountStorage(this.base, this.uid).getItem(key);
        try {
          if (value === null) await deleteDoc(this.ref(key));
          else if (recordKeys.has(key)) {
            const merged = await runTransaction(this.db, async (transaction) => {
              const snapshot = await transaction.get(this.ref(key));
              const combined = mergeRecordArrays(value, snapshot.exists() && typeof snapshot.data().value === 'string' ? snapshot.data().value : null) ?? '[]';
              transaction.set(this.ref(key), { key, value: combined, updatedAt: Date.now() });
              return combined;
            });
            const current = accountStorage(this.base, this.uid).getItem(key);
            if (current === value && merged !== value) this.base.setItem(`iwl-account:${this.uid}:${key}`, merged);
          } else await setDoc(this.ref(key), { key, value, updatedAt: Date.now() });
        } catch {
          this.pending.add(key);
          this.status('error');
          throw new Error('cloud sync failed');
        }
      }
      this.status('ready');
    });
    return this.writing;
  }

  async importGuest() {
    const scoped = accountStorage(this.base, this.uid);
    for (const key of syncedKeys) {
      const guest = this.base.getItem(key);
      if (guest === null || (key === agentSessionKey && guest === 'null') || (key === agentHistoryKey && guest === '[]')) continue;
      const current = scoped.getItem(key);
      const value = recordKeys.has(key) ? mergeRecordArrays(guest, current) : current ?? guest;
      if (value !== null && value !== current) scoped.setItem(key, value);
    }
    await this.flush();
  }

  close() {
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.unsubscribe?.();
  }
}

export function accountErrorMessage(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === 'auth/popup-closed-by-user') return '已取消登入。';
  if (code === 'auth/unauthorized-domain') return '尚未將本站網址加入 Firebase 授權網域。';
  if (code === 'permission-denied') return '雲端資料庫拒絕存取，請檢查專屬帳號安全規則。';
  return '登入或同步失敗，請稍後重試；本機練習紀錄仍保留。';
}
