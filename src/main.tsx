import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { firebaseConfigured } from './account/config';

const AccountShell = lazy(() => import('./account/AccountShell').then((module) => ({ default: module.AccountShell })));

createRoot(document.getElementById('root')!).render(<React.StrictMode><Suspense fallback={<main className="account-loading" role="status">正在載入帳號功能…</main>}>{firebaseConfigured ? <AccountShell /> : <App />}</Suspense></React.StrictMode>);
