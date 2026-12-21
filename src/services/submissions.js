import { collection, doc, onSnapshot, query, where, addDoc, deleteDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'
import { INPUT_DEPT } from '../utils/constants'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const listen = (q, onData, onError) =>
  onSnapshot(q, s => onData(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byNewest)), onError)

export const subscribeAssigned = (uid, onData, onError) =>
  listen(query(collection(db, 'news'), where('assignedTo', '==', uid)), onData, onError)

export const subscribeSent = (uid, onData, onError) =>
  listen(query(collection(db, 'news'), where('createdBy', '==', uid)), onData, onError)

// Coordination desk: every story sent by anyone in the coordination department.
export const subscribeCoordinationSent = (onData, onError) =>
  listen(query(collection(db, 'news'), where('department', '==', INPUT_DEPT)), onData, onError)

const base = ({ title, details, source, sourceOther, newsType, video }, user, now) => ({
  title, details, source, newsType,
  ...(source === 'Others' ? { sourceOther } : {}),
  ...(video ? { video: { ...video, uploadedBy: user.uid, uploadedAt: now } } : {}),
  stage: 0,
  employee: user.name,
  department: user.department,
  createdBy: user.uid,
  createdAt: now,
})

// Field reporter: the story lands in "Received" and a coordination employee decides on it (see intake.js).
export function sendToCoordinationDesk(data, user) {
  const now = Timestamp.now()
  return addDoc(collection(db, 'news'), {
    ...base(data, user, now),
    destination: 'Received',
    events: [{ type: 'received', at: now }],
  })
}

// Coordination employee: the story goes straight to production. Text goes to the News Desk,
// video goes to Editing (if there is one). No coordination decision in between.
export function sendToNewsDesk(data, user) {
  const now = Timestamp.now()
  return addDoc(collection(db, 'news'), {
    ...base(data, user, now),
    destination: 'In Production',
    textStatus: 'Pending',
    videoStatus: data.video ? 'Pending' : 'None',
    forwardedBy: user.uid,
    forwardedByName: user.name,
    events: [{ type: 'received', at: now }, { type: 'forwarded', at: now }],
  })
}

// Permanently deletes a story from Firestore. Allowed for the person who added it, until it is broadcast.
// The video files stay in Cloudinary (deleting them needs a Cloud Function).
export const deleteStory = item => deleteDoc(doc(db, 'news', item.id))