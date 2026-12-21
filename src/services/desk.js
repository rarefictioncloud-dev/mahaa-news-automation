import { collection, doc, onSnapshot, query, where, runTransaction, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

const byNewest = (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }))

// All stories in production. News Desk employees use the ones with textStatus "Pending" (to claim),
// Editing employees use the ones with videoStatus "Pending".
export const subscribeProduction = (onData, onError) =>
  onSnapshot(query(collection(db, 'news'), where('destination', '==', 'In Production')),
    s => onData(rows(s).sort(byNewest)), onError)

// Stories this employee claimed (as text writer or as editor), including ones already sent to NCR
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

export const subscribeStory = (id, onData, onError) =>
  onSnapshot(doc(db, 'news', id), s => onData(s.exists() ? { id: s.id, ...s.data() } : null), onError)

// Reads the latest copy of the story, lets `build` return { patch, events }, writes both together.
// A transaction is used so text and video finishing at the same moment cannot leave a story stuck.
function step(id, build) {
  const ref = doc(db, 'news', id)
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Story not found')
    const cur = { id: snap.id, ...snap.data() }
    const { patch, events } = build(cur)
    const now = Timestamp.now()
    tx.update(ref, { ...patch, events: [...(cur.events || []), ...events.map(type => ({ type, at: now }))] })
  })
}

const videoDone = s => ['None', 'Ready'].includes(s.videoStatus)
const textDone = s => s.textStatus === 'Ready'

export const claimText = (item, user) =>
  step(item.id, cur => {
    if (cur.textStatus !== 'Pending') throw new Error('Someone else already took this story')
    return {
      patch: { textStatus: 'Claimed', elaboratorId: user.uid, elaboratorName: user.name },
      events: ['text_claimed'],
    }
  })

export const submitText = (item, text, user) =>
  step(item.id, cur => {
    if (cur.textStatus !== 'Claimed' || cur.elaboratorId !== user.uid) throw new Error('This story is not yours to submit')
    const toNcr = videoDone(cur)
    return {
      patch: {
        textStatus: 'Ready',
        elaborated: text, elaboratedBy: user.uid, elaboratedByName: user.name,
        destination: toNcr ? 'NCR' : 'In Production',
      },
      events: toNcr ? ['text_ready', 'sent_to_ncr'] : ['text_ready'],
    }
  })

export const claimVideo = (item, user) =>
  step(item.id, cur => {
    if (cur.videoStatus !== 'Pending') throw new Error('Someone else already took this video')
    return {
      patch: { videoStatus: 'Claimed', editorId: user.uid, editorName: user.name },
      events: ['video_claimed'],
    }
  })

export const submitEditedVideo = (item, video, user) =>
  step(item.id, cur => {
    if (cur.videoStatus !== 'Claimed' || cur.editorId !== user.uid) throw new Error('This video is not yours to submit')
    const toNcr = textDone(cur)
    return {
      patch: {
        videoStatus: 'Ready',
        editedVideo: { ...video, uploadedBy: user.uid, uploadedAt: Timestamp.now() },
        destination: toNcr ? 'NCR' : 'In Production',
      },
      events: toNcr ? ['edited', 'sent_to_ncr'] : ['edited'],
    }
  })