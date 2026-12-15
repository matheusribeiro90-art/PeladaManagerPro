import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Client-side Firebase web configuration matching the user's Pelada Manager project.
// Firebase Web SDK config keys are public identifiers by design; access control is enforced by Firebase Auth & Firestore Rules.
const defaultFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCusoFjGH2uYBpv3eAwYSJU8fyaoAaBuLg',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'peladamanager-beaa0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'peladamanager-beaa0',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'peladamanager-beaa0.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '891587153428',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:891587153428:web:fb68bf1a558ac1b71ea101',
};

export const firebaseApp = initializeApp(defaultFirebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const APP_ID = import.meta.env.VITE_PELADA_APP_ID || 'meu-pelada-manager';
export const DEFAULT_BOT_URL = import.meta.env.VITE_BOT_URL || 'https://bot-volei-ifyu.onrender.com';
