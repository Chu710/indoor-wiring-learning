import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig, firebaseConfigured } from './config';

const app = firebaseConfigured ? (getApps().length ? getApp() : initializeApp(firebaseConfig)) : null;
export const auth = app ? getAuth(app) : null;
export const database = app ? getFirestore(app) : null;

export function watchAccount(callback: (user: User | null) => void) {
  return auth ? onAuthStateChanged(auth, callback) : () => {};
}

export async function loginWithGoogle() {
  if (!auth) throw new Error('尚未設定雲端登入');
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export async function logout() {
  if (auth) await signOut(auth);
}
