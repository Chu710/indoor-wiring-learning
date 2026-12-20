import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import { accountStorage, setActiveAccount } from './storage';
import { AccountSync } from './sync';
import { agentSessionKey } from '../results/agentSessionKey';
import { clearAgentSession, loadAgentSession, saveAgentSession, type AgentSession } from '../results/agent';
import { appendAgentHistory, loadAgentHistory } from '../results/agentHistory';

const backend = vi.hoisted(() => ({ items: new Map<string, { key: string; value: string; updatedAt: number }>() }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  getDocs: async (ref: { path: string }) => ({ docs: [...backend.items.entries()].filter(([path]) => path.startsWith(ref.path + '/')).map(([path, value]) => ({ id: path.split('/').at(-1), data: () => value })) }),
  setDoc: async (ref: { path: string }, value: { key: string; value: string; updatedAt: number }) => { backend.items.set(ref.path, value); },
  deleteDoc: async (ref: { path: string }) => { backend.items.delete(ref.path); },
  runTransaction: async (_db: unknown, callback: (tx: unknown) => Promise<unknown>) => callback({
    get: async (ref: { path: string }) => ({ exists: () => backend.items.has(ref.path), data: () => backend.items.get(ref.path) }),
    set: (ref: { path: string }, value: { key: string; value: string; updatedAt: number }) => { backend.items.set(ref.path, value); },
  }),
}));

beforeEach(() => { window.localStorage.clear(); backend.items.clear(); setActiveAccount(null); });

describe('雲端帳號同步', () => {
  it('登入時合併兩台裝置的完成紀錄，再把新增結果寫回帳號', async () => {
    const key = 'practical-records-v2';
    const a = { questionId: 'q1', startedAt: 1, completedAt: 2 };
    const b = { questionId: 'q2', startedAt: 3, completedAt: 4 };
    backend.items.set('users/user-a/items/0', { key, value: JSON.stringify([a]), updatedAt: 10 });
    accountStorage(window.localStorage, 'user-a').setItem(key, JSON.stringify([b]));
    const sync = new AccountSync({} as Firestore, 'user-a', window.localStorage, () => {});
    await sync.start();
    expect(JSON.parse(accountStorage(window.localStorage, 'user-a').getItem(key)!)).toEqual([a, b]);
    expect(JSON.parse(backend.items.get('users/user-a/items/0')!.value)).toEqual([a, b]);
    const c = { questionId: 'q3', startedAt: 5, completedAt: 6 };
    accountStorage(window.localStorage, 'user-a').setItem(key, JSON.stringify([a, b, c]));
    await sync.flush();
    expect(JSON.parse(backend.items.get('users/user-a/items/0')!.value)).toEqual([a, b, c]);
    sync.close();
  });

  it('雲端草稿可讀回，但不會進入另一個帳號', async () => {
    backend.items.set('users/user-a/items/1', { key: 'practical-draft-v2:b11-q1-liquid-level', value: '{"startedAt":1}', updatedAt: 10 });
    const sync = new AccountSync({} as Firestore, 'user-a', window.localStorage, () => {});
    await sync.start();
    expect(accountStorage(window.localStorage, 'user-a').getItem('practical-draft-v2:b11-q1-liquid-level')).toBe('{"startedAt":1}');
    expect(accountStorage(window.localStorage, 'user-b').getItem('practical-draft-v2:b11-q1-liquid-level')).toBeNull();
    sync.close();
  });

  it('助教進度可在另一台裝置接續，結束後也不會被舊進度還原', async () => {
    const firstDevice = window.localStorage;
    const secondDevice = window.sessionStorage;
    secondDevice.clear();
    const session: AgentSession = {
      phase: 'planned', round: 2,
      target: { kind: 'theory', title: '重練學科', reason: '有錯題', action: '前往學科練習', evidence: 2 },
      baseline: null, guidance: '先複習錯題。', source: 'rules', lastOutcome: 'needs-work',
    };
    const first = new AccountSync({} as Firestore, 'user-a', firstDevice, () => {});
    await first.start();
    saveAgentSession(accountStorage(firstDevice, 'user-a'), session);
    await first.flush();
    first.close();

    const second = new AccountSync({} as Firestore, 'user-a', secondDevice, () => {});
    await second.start();
    expect(loadAgentSession(accountStorage(secondDevice, 'user-a'))).toEqual(session);
    second.close();

    const resumed = new AccountSync({} as Firestore, 'user-a', firstDevice, () => {});
    await resumed.start();
    clearAgentSession(accountStorage(firstDevice, 'user-a'));
    await resumed.flush();
    expect(accountStorage(firstDevice, 'user-a').getItem(agentSessionKey)).toBe('null');
    resumed.close();

    const refreshed = new AccountSync({} as Firestore, 'user-a', secondDevice, () => {});
    await refreshed.start();
    expect(loadAgentSession(accountStorage(secondDevice, 'user-a'))).toBeNull();
    refreshed.close();
    secondDevice.clear();
  });

  it('助教歷程在兩台裝置合併時保留各自新增的事件', async () => {
    const firstDevice = window.localStorage;
    const secondDevice = window.sessionStorage;
    secondDevice.clear();
    const first = new AccountSync({} as Firestore, 'user-a', firstDevice, () => {});
    await first.start();
    appendAgentHistory(accountStorage(firstDevice, 'user-a'), { action: 'planned', round: 1, title: '8 題練習', source: 'gemini', outcome: null });
    await first.flush();
    first.close();

    const second = new AccountSync({} as Firestore, 'user-a', secondDevice, () => {});
    await second.start();
    expect(loadAgentHistory(accountStorage(secondDevice, 'user-a'))).toHaveLength(1);
    appendAgentHistory(accountStorage(secondDevice, 'user-a'), { action: 'started', round: 1, title: '8 題練習', source: 'gemini', outcome: null });
    await second.flush();
    second.close();

    const refreshed = new AccountSync({} as Firestore, 'user-a', firstDevice, () => {});
    await refreshed.start();
    expect(loadAgentHistory(accountStorage(firstDevice, 'user-a')).map(({ action }) => action)).toEqual(['planned', 'started']);
    refreshed.close();
    secondDevice.clear();
  });
});
