import { collection, doc, onSnapshot, query, where, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }))
const list = (dests, onData, onError) =>
  onSnapshot(query(collection(db, 'news'), where('destination', 'in', dests)),
    s => onData(rows(s).sort(byNewest)), onError)

export const subscribeUnassigned = (onData, onError) => list(['News Desk'], onData, onError)
export const subscribeOutputApprovals = (onData, onError) => list(['Output Approval'], onData, onError)

// Stories where this employee is the elaborator or the editor
export function subscribeMyDesk(uid, onData, onError) {
  const parts = { elaboratorId: [], editorId: [] }
  const emit = () => {
    const merged = new Map([...parts.elaboratorId, ...parts.editorId].map(x => [x.id, x]))
    onData([...merged.values()].sort(byNewest))
  }
  const stops = Object.keys(parts).map(field =>
    onSnapshot(query(collection(db, 'news'), where(field, '==', uid)), s => { parts[field] = rows(s); emit() }, onError))
  return () => stops.forEach(stop => stop())
}

export function subscribeDeskTeam(department, onData, onError) {
  const q = query(collection(db, 'users'), where('role', '==', 'employee'), where('department', '==', department), where('active', '==', true))
  return onSnapshot(q, s => onData(rows(s)), onError)
}

export const subscribeStory = (id, onData, onError) =>
  onSnapshot(doc(db, 'news', id), s => onData(s.exists() ? { id: s.id, ...s.data() } : null), onError)

export function assignStory(item, elaborator, editor, user) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: 'Desk Work',
    elaboratorId: elaborator.id, elaboratorName: elaborator.name,
    editorId: editor.id, editorName: editor.name,
    assignedBy: user.uid,
    events: [...(item.events || []), { type: 'assigned', at: Timestamp.now() }],
  })
}

export function submitElaboration(item, text, user) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: 'Output Approval',
    elaborated: text, elaboratedBy: user.uid, elaboratedByName: user.name,
    events: [...(item.events || []), { type: 'submitted', at: Timestamp.now() }],
  })
}

export function uploadEdited(item, video, user) {
  return updateDoc(doc(db, 'news', item.id), {
    editedVideo: { ...video, uploadedBy: user.uid, uploadedAt: Timestamp.now() },
    events: [...(item.events || []), { type: 'edited', at: Timestamp.now() }],
  })
}

export function decideOutput(item, approve, user) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: approve ? 'Broadcast Queue' : 'Output Revision',
    approvedBy: user.uid,
    events: [...(item.events || []), { type: approve ? 'approved' : 'revision', at: Timestamp.now() }],
  })
}