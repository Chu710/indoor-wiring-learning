import { practicalQuestions } from '../practical/questions';
import { agentHistoryKey, agentSessionKey } from '../results/agentSessionKey';

export const syncedKeys = [
  'practical-records-v2',
  ...practicalQuestions.map(({ id }) => `practical-draft-v2:${id}`),
  'indoor-wiring-theory-results-v1',
  'indoor-wiring-theory-draft-v1',
  'indoor-wiring-mock-exam-results-v1',
  'indoor-wiring-mock-exam-draft-v1',
  agentSessionKey,
  agentHistoryKey,
] as const;

export type SyncedKey = typeof syncedKeys[number];
export const recordKeys = new Set<string>([
  'practical-records-v2',
  'indoor-wiring-theory-results-v1',
  'indoor-wiring-mock-exam-results-v1',
  agentHistoryKey,
]);
const keySet = new Set<string>(syncedKeys);
let activeUid: string | null = null;
let onChange: ((key: SyncedKey, value: string | null) => void) | null = null;

export function setActiveAccount(uid: string | null) { activeUid = uid; onChange = null; }
export function setAccountChangeListener(listener: typeof onChange) {
  onChange = listener;
  return () => { if (onChange === listener) onChange = null; };
}
export function isSyncedKey(key: string): key is SyncedKey { return keySet.has(key); }

export function accountStorage(base: Storage, uid = activeUid): Storage {
  if (!uid) return base;
  const prefix = `iwl-account:${uid}:`;
  const ownKeys = () => Array.from({ length: base.length }, (_, index) => base.key(index))
    .filter((key): key is string => Boolean(key?.startsWith(prefix))).map((key) => key.slice(prefix.length));
  return {
    get length() { return ownKeys().length; },
    key(index: number) { return ownKeys()[index] ?? null; },
    getItem(key: string) { return base.getItem(prefix + key); },
    setItem(key: string, value: string) {
      base.setItem(prefix + key, value);
      if (isSyncedKey(key)) onChange?.(key, value);
    },
    removeItem(key: string) {
      base.removeItem(prefix + key);
      if (isSyncedKey(key)) onChange?.(key, null);
    },
    clear() { for (const key of ownKeys()) this.removeItem(key); },
  };
}

export function guestHasRecords(base: Storage) {
  return syncedKeys.some((key) => {
    const value = base.getItem(key);
    return value !== null && !(key === agentSessionKey && value === 'null') && !(key === agentHistoryKey && value === '[]');
  });
}

export function mergeRecordArrays(local: string | null, remote: string | null): string | null {
  let left: unknown;
  let right: unknown;
  try { left = JSON.parse(local ?? '[]'); right = JSON.parse(remote ?? '[]'); } catch { return local ?? remote; }
  if (!Array.isArray(left) || !Array.isArray(right)) return local ?? remote;
  const merged = new Map<string, unknown>();
  for (const entry of [...right, ...left]) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id : `${item.questionId ?? item.source ?? 'exam'}:${item.startedAt ?? ''}:${item.completedAt ?? ''}`;
    merged.set(id, entry);
  }
  return JSON.stringify([...merged.values()].sort((a, b) => Number((a as { completedAt?: number }).completedAt ?? 0) - Number((b as { completedAt?: number }).completedAt ?? 0)));
}
