import { collection, doc, onSnapshot, query, where, runTransaction, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }))

// NCR / Broadcasting board: finished stories waiting, plus those already broadcast.
// "On Air Prep" is kept only so old scheduled stories still show.
export const subscribeBroadcastBoard = (onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('destination', 'in', ['NCR', 'On Air Prep', 'Broadcasted'])),
    s => onData(rows(s).sort(byNewest)),
    onError
  )

// Stories this Broadcasting employee marked as broadcast (or old ones assigned to them)
export const subscribeMyBroadcasts = (uid, onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('broadcasterId', '==', uid)),
    s => onData(rows(s).sort(byNewest)),
    onError
  )

// Broadcasting employee marks a story as broadcast. No manager assignment, no scheduled time.
export function markBroadcasted(item, user) {
  const ref = doc(db, 'news', item.id)
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Story not found')
    const cur = snap.data()
    if (!['NCR', 'On Air Prep'].includes(cur.destination)) throw new Error('This story is already broadcast')
    tx.update(ref, {
      destination: 'Broadcasted',
      broadcasterId: user.uid,
      broadcasterName: user.name,
      events: [...(cur.events || []), { type: 'broadcasted', at: Timestamp.now() }],
    })
  })
}