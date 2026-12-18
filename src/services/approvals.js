import { collection, doc, onSnapshot, query, where, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

export function subscribePending(uid, onData, onError){
  const q = query(collection(db,'news'), where('createdBy','==',uid), where('stage','==',3))
  return onSnapshot(q, s => onData(s.docs.map(d => ({ id:d.id, ...d.data() }))), onError)
}

export function decide(item, approve){
  return updateDoc(doc(db,'news',item.id), {
    stage: approve ? 4 : 2,
    events: [...(item.events || []), { type: approve ? 'approved' : 'revision', at: Timestamp.now() }]
  })
}