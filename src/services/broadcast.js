import { collection, doc, onSnapshot, query, where, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }))

// Broadcasting manager: everything from the Output Head's approval onwards
export const subscribeBroadcastBoard = (onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('destination', 'in', ['Broadcast Queue', 'On Air Prep', 'Broadcasted'])),
    s => onData(rows(s).sort(byNewest)),
    onError
  )

// Broadcasting team member: only stories assigned to them
export const subscribeMyBroadcasts = (uid, onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('broadcasterId', '==', uid)),
    s => onData(rows(s).sort(byNewest)),
    onError
  )

// Manager assigns a story to a team member and sets the time it must go on air
export function assignBroadcast(item, member, scheduledAt, user) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: 'On Air Prep',
    broadcasterId: member.id,
    broadcasterName: member.name,
    broadcastAssignedBy: user.uid,
    broadcastAt: Timestamp.fromDate(scheduledAt),
    events: [...(item.events || []), { type: 'broadcast_assigned', at: Timestamp.now() }],
  })
}

// Team member marks the story as broadcast
export function markBroadcasted(item) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: 'Broadcasted',
    events: [...(item.events || []), { type: 'broadcasted', at: Timestamp.now() }],
  })
}