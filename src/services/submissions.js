import { collection, onSnapshot, query, where, addDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const listen = (q, onData, onError) =>
  onSnapshot(q, s => onData(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byNewest)), onError)

export const subscribeAssigned = (uid, onData, onError) =>
  listen(query(collection(db, 'news'), where('assignedTo', '==', uid)), onData, onError)

export const subscribeSent = (uid, onData, onError) =>
  listen(query(collection(db, 'news'), where('createdBy', '==', uid)), onData, onError)

// Employee sends a story to the coordination desk (destination "Input Review").
// The Input Manager then approves it to the News Desk or rejects it (see intake.js reviewNews).
export function sendToCoordinationDesk({ title, details, source, sourceOther, newsType, video }, user) {
  const now = Timestamp.now()
  return addDoc(collection(db, 'news'), {
    title, details, source, newsType,
    ...(source === 'Others' ? { sourceOther } : {}),
    ...(video ? { video: { ...video, uploadedBy: user.uid, uploadedAt: now } } : {}),
    stage: 0,
    destination: 'Input Review',
    employee: user.name,
    department: user.department,
    createdBy: user.uid,
    createdAt: now,
    events: [{ type: 'received', at: now }],
  })
}

// Old name kept so any file that still imports it keeps working
export const sendToNewsDesk = sendToCoordinationDesk