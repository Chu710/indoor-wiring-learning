import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountStorage, mergeRecordArrays, setAccountChangeListener, setActiveAccount } from './storage';

beforeEach(() => window.localStorage.clear());
afterEach(() => { setAccountChangeListener(null); setActiveAccount(null); });

describe('帳號學習紀錄', () => {
  it('切換帳號時各自讀取自己的紀錄，訪客紀錄保持獨立', () => {
    const base = window.localStorage;
    base.setItem('indoor-wiring-theory-results-v1', 'guest');
    accountStorage(base, 'user-a').setItem('indoor-wiring-theory-results-v1', 'A');
    accountStorage(base, 'user-b').setItem('indoor-wiring-theory-results-v1', 'B');
    expect(accountStorage(base, 'user-a').getItem('indoor-wiring-theory-results-v1')).toBe('A');
    expect(accountStorage(base, 'user-b').getItem('indoor-wiring-theory-results-v1')).toBe('B');
    expect(accountStorage(base, null).getItem('indoor-wiring-theory-results-v1')).toBe('guest');
  });

  it('儲存學習紀錄時通知同步，其他未列入同步的資料保持本機', () => {
    const changed = vi.fn();
    setAccountChangeListener(changed);
    accountStorage(window.localStorage, 'user-a').setItem('practical-records-v2', '[]');
    accountStorage(window.localStorage, 'user-a').setItem('unrelated', 'value');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledWith('practical-records-v2', '[]');
  });

  it('同一份完成紀錄在兩台裝置合併時不會重複或覆蓋', () => {
    const first = { questionId: 'q1', startedAt: 1, completedAt: 2 };
    const second = { questionId: 'q2', startedAt: 3, completedAt: 4 };
    expect(JSON.parse(mergeRecordArrays(JSON.stringify([first, second]), JSON.stringify([first]))!)).toEqual([first, second]);
  });
});
