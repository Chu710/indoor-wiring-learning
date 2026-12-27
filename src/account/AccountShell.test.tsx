import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountShell } from './AccountShell';
import { accountStorage } from './storage';

const mocks = vi.hoisted(() => ({ read: vi.fn(), watch: vi.fn(), logout: vi.fn() }));
vi.mock('./config', () => ({ firebaseConfigured:true }));
vi.mock('./firebase', () => ({ auth:{}, database:{}, watchAccount:mocks.watch, logout:mocks.logout }));
vi.mock('firebase/firestore', () => ({ collection:vi.fn(), getDocs:mocks.read }));
vi.mock('../App', () => ({ default: ({account}: {account?: {user?: {uid:string}}}) =>
  <div>{account?.user?.uid ?? 'guest'}</div> }));

beforeEach(() => {
  vi.useFakeTimers();
  mocks.watch.mockImplementation(callback => { void callback({uid:'student'}); return () => {}; });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks(); localStorage.clear(); });

it('times out, isolates guest work from late results and retries on demand', async () => {
  let finish!: (value:unknown) => void;
  mocks.read.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  render(<AccountShell />);
  act(() => vi.advanceTimersByTime(8000));
  expect(screen.getByText('guest')).toBeTruthy();
  accountStorage(localStorage).setItem('test', 'guest-draft');
  await act(async () => finish({ docs:[] }));
  expect(screen.getByText('guest')).toBeTruthy();
  expect(localStorage.getItem('test')).toBe('guest-draft');
  expect(accountStorage(localStorage, 'student').getItem('test')).toBeNull();
  expect(mocks.logout).not.toHaveBeenCalled();
  mocks.read.mockResolvedValueOnce({ docs:[] });
  await act(async () => { fireEvent.click(screen.getByText('重試讀取帳號')); });
  expect(screen.getByText('student')).toBeTruthy();
});

it('lets learners bypass a stalled login before the first account event', () => {
  mocks.watch.mockImplementation(() => () => {});
  render(<AccountShell />);
  fireEvent.click(screen.getByText('先用訪客練習'));
  expect(screen.getByText('guest')).toBeTruthy();
  expect(mocks.read).not.toHaveBeenCalled();
});

it('does not upload stale data when the database only returns cached results', async () => {
  mocks.read.mockResolvedValueOnce({ docs:[], metadata:{fromCache:true} });
  await act(async () => { render(<AccountShell />); });
  expect(screen.getByText('guest')).toBeTruthy();
  expect(mocks.logout).not.toHaveBeenCalled();
});
