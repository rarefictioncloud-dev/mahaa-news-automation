import { collection, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'

// Read-only feed of every story, for the Chairman and managers
export const subscribeAllNews = (onData, onError) =>
  onSnapshot(collection(db, 'news'),
    s => onData(s.docs.map(d => ({ id: d.id, ...d.data() }))), onError)