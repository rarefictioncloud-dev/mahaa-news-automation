import { collection, doc, onSnapshot, query, where, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const listen = (destination, onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('destination', '==', destination)),
    s => onData(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byNewest)),
    onError
  )

export const subscribeIncoming = (onData, onError) => listen('Input Review', onData, onError)
export const subscribeDeskQueue = (onData, onError) => listen('News Desk', onData, onError)

export function reviewNews(item, approve, user) {
  return updateDoc(doc(db, 'news', item.id), {
    destination: approve ? 'News Desk' : 'Rejected',
    reviewedBy: user.uid,
    events: [...(item.events || []), { type: approve ? 'approved' : 'rejected', at: Timestamp.now() }],
  })
}