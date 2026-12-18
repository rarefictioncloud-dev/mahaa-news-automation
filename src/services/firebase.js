import { initializeApp } from 'firebase/app'
import { getAnalytics } from 'firebase/analytics'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const e = import.meta.env

export const config = {
  apiKey: e.VITE_FIREBASE_API_KEY || 'AIzaSyCTCWfNO7mu479hEJkvVeUJZbRcwWVpOpg',
  authDomain: e.VITE_FIREBASE_AUTH_DOMAIN || 'mahaanews-b9862.firebaseapp.com',
  projectId: e.VITE_FIREBASE_PROJECT_ID || 'mahaanews-b9862',
  storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET || 'mahaanews-b9862.firebasestorage.app',
  messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID || '170039479144',
  appId: e.VITE_FIREBASE_APP_ID || '1:170039479144:web:1d34dbeb5bb4a9ffcee4dd',
  measurementId: e.VITE_FIREBASE_MEASUREMENT_ID || 'G-427H9PL7KH',
}

export const app = initializeApp(config)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null