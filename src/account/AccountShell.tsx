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
  const [status, setStatus] = useState<AccountView['status']>('ready');
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const sync = useRef<AccountSync | null>(null);

  useEffect(() => {
    const db = database;
    if (!auth || !db) return;
    let active = true;
    const unsubscribe = watchAccount(async (next) => {
      sync.current?.close();
      sync.current = null;
      if (!next) {
        setActiveAccount(null);
        if (active) { setUser(null); setLoading(false); setVersion((value) => value + 1); }
        return;
      }
      if (active) setLoading(true);
      const controller = new AccountSync(db, next.uid, window.localStorage, (value) => { if (active) setStatus(value); });
      sync.current = controller;
      try {
        await controller.start();
        if (active && sync.current === controller) { setUser(next); setMessage(null); setVersion((value) => value + 1); setLoading(false); }
      } catch (error) {
        controller.close();
        if (sync.current === controller) {
          setActiveAccount(null);
          if (active) { setUser(null); setMessage(accountErrorMessage(error)); setLoading(false); }
          void logout().catch(() => {});
        }
      }
    });
    return () => { active = false; unsubscribe(); sync.current?.close(); setActiveAccount(null); };
  }, []);

  const view: AccountView = {
    user, configured: firebaseConfigured, status, message,
    canImport: user !== null && guestHasRecords(window.localStorage) && window.localStorage.getItem(`iwl-account:${user.uid}:guest-imported`) !== 'yes',
    signIn: async () => { try { setMessage(null); await loginWithGoogle(); } catch (error) { setMessage(accountErrorMessage(error)); } },
    signOut: async () => { try { await sync.current?.flush(); sync.current?.close(); await logout(); } catch (error) { setMessage(accountErrorMessage(error)); } },
    importGuest: async () => { try { await sync.current?.importGuest(); if (user) window.localStorage.setItem(`iwl-account:${user.uid}:guest-imported`, 'yes'); setVersion((value) => value + 1); setMessage('已將這台裝置原有紀錄匯入目前帳號。'); } catch (error) { setMessage(accountErrorMessage(error)); } },
    refresh: async () => { try { await sync.current?.flush(); await sync.current?.start(); setVersion((value) => value + 1); setMessage('已讀取最新雲端紀錄。'); } catch (error) { setMessage(accountErrorMessage(error)); } },
    retry: async () => { try { await sync.current?.flush(); setMessage(null); } catch (error) { setMessage(accountErrorMessage(error)); } },
  };

  if (loading) return <main className="account-loading" role="status">正在讀取帳號學習紀錄…</main>;
  return <App key={`${user?.uid ?? 'guest'}:${version}`} account={view} />;
}
