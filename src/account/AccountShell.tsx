import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import App from '../App';
import { firebaseConfigured } from './config';
import { auth, database, loginWithGoogle, logout, watchAccount } from './firebase';
import { guestHasRecords, setActiveAccount } from './storage';
import { AccountSync, accountErrorMessage } from './sync';

export interface AccountView {
  user: User | null;
  configured: boolean;
  status: 'ready' | 'saving' | 'error';
  message: string | null;
  canImport: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  importGuest: () => Promise<void>;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
}

export function AccountShell() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  const [guestOnly, setGuestOnly] = useState(false);
  const [status, setStatus] = useState<AccountView['status']>('ready');
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const sync = useRef<AccountSync | null>(null);
  const useGuest = () => {
    sync.current?.close();
    sync.current = null;
    setActiveAccount(null);
    setGuestOnly(true);
    setUser(null);
    setStatus('ready');
    setLoading(false);
  };

  useEffect(() => {
    const db = database;
    if (!auth || !db || guestOnly) return;
    let active = true;
    let timer = window.setTimeout(useGuest, 8000);
    const unsubscribe = watchAccount(async (next) => {
      if (!active) return;
      window.clearTimeout(timer);
      sync.current?.close();
      sync.current = null;
      if (!next) {
        setActiveAccount(null);
        setUser(null); setLoading(false); setMessage(null); setVersion((value) => value + 1);
        return;
      }
      setLoading(true);
      timer = window.setTimeout(useGuest, 8000);
      const controller = new AccountSync(db, next.uid, window.localStorage, (value) => {
        if (active && sync.current === controller) setStatus(value);
      });
      sync.current = controller;
      try {
        await controller.start();
        if (active && sync.current === controller) {
          window.clearTimeout(timer);
          setUser(next); setMessage(null); setVersion((value) => value + 1); setLoading(false);
        }
      } catch (error) {
        controller.close();
        if (active && sync.current === controller) {
          window.clearTimeout(timer);
          setMessage(accountErrorMessage(error));
          useGuest();
        }
      }
    });
    return () => {
      active = false; window.clearTimeout(timer); unsubscribe();
      sync.current?.close(); sync.current = null; setActiveAccount(null);
    };
  }, [guestOnly]);

  const retryAccount = () => { setLoading(true); setMessage(null); setGuestOnly(false); };

  const view: AccountView = {
    user, configured: firebaseConfigured, status, message,
    canImport: user !== null && guestHasRecords(window.localStorage) && window.localStorage.getItem(`iwl-account:${user.uid}:guest-imported`) !== 'yes',
    signIn: async () => { try { setMessage(null); await loginWithGoogle(); } catch (error) { setMessage(accountErrorMessage(error)); } },
    signOut: async () => { try { await sync.current?.flush(); sync.current?.close(); await logout(); } catch (error) { setMessage(accountErrorMessage(error)); } },
    importGuest: async () => { try { await sync.current?.importGuest(); if (user) window.localStorage.setItem(`iwl-account:${user.uid}:guest-imported`, 'yes'); setVersion((value) => value + 1); setMessage('已將這台裝置原有紀錄匯入目前帳號。'); } catch (error) { setMessage(accountErrorMessage(error)); } },
    refresh: async () => { try { await sync.current?.flush(); await sync.current?.start(); setVersion((value) => value + 1); setMessage('已讀取最新雲端紀錄。'); } catch (error) { setMessage(accountErrorMessage(error)); } },
    retry: async () => { try { await sync.current?.flush(); setMessage(null); } catch (error) { setMessage(accountErrorMessage(error)); } },
  };

  if (loading) return <main className="account-loading"><p role="status">正在讀取帳號學習紀錄…</p>
    <button onClick={useGuest}>先用訪客練習</button>
  </main>;
  if (guestOnly) return <>
    <aside className="mode-bar guest-notice">
      <div role="status"><strong>訪客練習</strong>　帳號紀錄尚未載入。練習暫存在此瀏覽器，與帳號分開保存。
        {message && <div>{message}</div>}
      </div>
      <button onClick={retryAccount}>重試讀取帳號</button>
      <button onClick={async () => {
        try { await logout(); retryAccount(); } catch (error) { setMessage(accountErrorMessage(error)); }
      }}>登出 Google 帳號</button>
    </aside>
    <App key="local-guest" />
  </>;
  return <App key={`${user?.uid ?? 'guest'}:${version}`} account={view} />;
}
