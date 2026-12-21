import { LEGACY_DESTS } from './constants'

export const STAGES = ['Received','Assigned','In progress','Awaiting approval','Broadcast queue','Broadcast']

const BY_DESTINATION = {
  // New workflow
  'Received': ['Awaiting coordination', 'amber'],
  'Not Selected': ['Not selected', 'gray'],
  'NCR': ['With NCR', 'green'],
  'Broadcasted': ['Broadcasted', 'dark'],
  // Old workflow (display only)
  'Input Review': ['Awaiting input review (old)', 'amber'],
  'Rejected': ['Rejected (old)', 'gray'],
  'News Desk': ['Awaiting desk assignment (old)', 'amber'],
  'Desk Work': ['With desk team (old)', 'green'],
  'Output Approval': ['Awaiting output approval (old)', 'amber'],
  'Output Revision': ['Revision requested (old)', 'red'],
  'Broadcast Queue': ['Approved for broadcast (old)', 'green'],
  'On Air Prep': ['Scheduled for broadcast (old)', 'amber'],
}

// Short text for the two parallel tracks, e.g. "Text: Claimed · Video: Pending"
export function trackLabel(n) {
  const text = `Text: ${n.textStatus || 'Pending'}`
  const video = n.videoStatus === 'None' ? 'No video' : `Video: ${n.videoStatus || 'Pending'}`
  return `${text} · ${video}`
}

export function statusOf(n) {
  if (n.destination === 'In Production') {
    const untouched = n.textStatus === 'Pending' && ['Pending', 'None'].includes(n.videoStatus)
    return { label: trackLabel(n), tone: untouched ? 'amber' : 'green' }
  }
  const hit = BY_DESTINATION[n.destination]
  if (hit) return { label: hit[0], tone: hit[1] }
  const tone = n.stage === 3 ? 'red' : n.stage === 5 ? 'dark' : 'gray'
  return { label: STAGES[n.stage] ?? 'Unknown', tone }
}

export const isLegacy = n => LEGACY_DESTS.includes(n.destination)