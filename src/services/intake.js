import { collection, doc, onSnapshot, query, where, runTransaction, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const listen = (destination, onData, onError) =>
  onSnapshot(
    query(collection(db, 'news'), where('destination', '==', destination)),
    s => onData(s.docs.map(d => ({ id: d.id, ...d.data() })).sort(byNewest)),
    onError
  )

// Coordination employees: stories waiting for a decision
export const subscribeIncoming = (onData, onError) => listen('Received', onData, onError)

// Coordination employees: stories someone marked Not selected (can be resent)
export const subscribeNotSelected = (onData, onError) => listen('Not Selected', onData, onError)

// Reads the latest copy, checks the story is still in the expected place, then writes patch + event together
function decide(item, expected, build) {
  const ref = doc(db, 'news', item.id)
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Story not found')
    const cur = snap.data()
    if (cur.destination !== expected) throw new Error('Someone already handled this story')
    const { patch, type } = build(cur)
    tx.update(ref, { ...patch, events: [...(cur.events || []), { type, at: Timestamp.now() }] })
  })
}

const toProduction = (cur, user) => ({
  destination: 'In Production',
  textStatus: 'Pending',
  videoStatus: cur.video ? 'Pending' : 'None',
  forwardedBy: user.uid,
  forwardedByName: user.name,
})

// Worth playing: text goes to the News Desk, video goes to Editing (if the story has a video)
export const forwardStory = (item, user) =>
  decide(item, 'Received', cur => ({ type: 'forwarded', patch: toProduction(cur, user) }))

// Not worth playing: closes the story as Not Selected and records who decided
export const markNotSelected = (item, user) =>
  decide(item, 'Received', () => ({
    type: 'not_selected',
    patch: { destination: 'Not Selected', reviewedBy: user.uid, reviewedByName: user.name },
  }))

// Resend a Not selected story to the News Desk and Editing. Counts as forwarded.
export const resendStory = (item, user) =>
  decide(item, 'Not Selected', cur => ({ type: 'forwarded', patch: toProduction(cur, user) }))