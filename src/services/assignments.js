import { collection, onSnapshot, query, where, addDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

export function subscribeEmployees(onData, onError){
  const q = query(collection(db,'users'), where('role','==','employee'), where('active','==',true))
  return onSnapshot(q, s => onData(s.docs.map(d => ({ id:d.id, ...d.data() }))), onError)
}

export function subscribeMyTasks(uid, onData, onError){
  const q = query(collection(db,'news'), where('createdBy','==',uid))
  return onSnapshot(q, s => onData(
    s.docs.map(d => ({ id:d.id, ...d.data() }))
      .sort((a,b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
  ), onError)
}

export function assignTask({ title, details, assignee }, manager){
  const now = Timestamp.now()
  return addDoc(collection(db,'news'), {
    title, details, stage:1,
    employee: assignee.name, assignedTo: assignee.id, department: assignee.department,
    createdBy: manager.uid, createdAt: now,
    events: [{ type:'received', at:now }, { type:'assigned', at:now }]
  })
}