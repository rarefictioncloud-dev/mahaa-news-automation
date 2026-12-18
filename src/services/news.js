import { collection, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'

export function subscribeNews(callback){
  return onSnapshot(collection(db,'news'), snap => {
    callback(snap.docs.map(d => {
      const n = d.data()
      const events = (n.events || []).map(e => ({ ...e, at: e.at?.toMillis?.() ?? e.at }))
      return { ...n, id: d.id, events }
    }).filter(n => n.events.length))
  }, error => console.error('Could not load news:', error))
}