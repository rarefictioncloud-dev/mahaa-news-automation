import { toMillis } from './dateFormatter'

// ---- date helpers (local time, same format as <input type="date">) ----
export const dayKey = ms => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const shiftDay = (key, delta) => {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + delta).getTime())
}

export const prettyDay = key => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

const eventMillis = s =>
  (s.events || []).map(e => toMillis(e.at)).filter(t => t != null)

// When the story started: createdAt, or the first recorded event
export const startMs = s => toMillis(s.createdAt) ?? Math.min(...eventMillis(s), Infinity) ?? 0
export const lastEventMs = s => {
  const t = eventMillis(s)
  return t.length ? Math.max(...t) : (toMillis(s.createdAt) ?? Date.now())
}

// ---- departments: which stories each one is holding right now ----
const OPEN_DESK = ['Desk Work', 'Output Revision', 'Output Approval']

export const DEPARTMENTS = [
  {
    name: 'Input Coordination',
    note: 'Input Manager reviewing',
    holds: s => s.destination === 'Input Review',
  },
  {
    name: 'News Desk',
    note: 'Assignment, elaboration, approval',
    holds: s => ['News Desk', ...OPEN_DESK].includes(s.destination),
  },
  {
    name: 'Editing',
    note: 'Assigned, video not uploaded',
    holds: s => !!s.editorId && OPEN_DESK.includes(s.destination) && !s.editedVideo,
  },
  {
    name: 'Broadcasting',
    note: 'In Broadcast Queue',
    holds: s => s.destination === 'Broadcast Queue',
  },
]

// ---- steps: time a story spends at each stage ----
export const STEPS = [
  { key: 'input', label: 'Input review', department: 'Input Coordination', holder: 'Input Manager' },
  { key: 'assign', label: 'Waiting for assignment', department: 'News Desk', holder: 'Output Head' },
  { key: 'elab', label: 'Elaboration', department: 'News Desk', holder: 'Elaborator' },
  { key: 'approval', label: 'Output approval', department: 'News Desk', holder: 'Output Head' },
  { key: 'editing', label: 'Video editing', department: 'Editing', holder: 'Editor' },
]

export const STEP_DEPARTMENT = Object.fromEntries(STEPS.map(s => [s.key, s.department]))

// Walks a story's events in order and returns the completed step durations.
// Only completed steps are counted; a step still in progress is not included.
export function storyDurations(story) {
  const events = (story.events || [])
    .map(e => ({ type: e.type, at: toMillis(e.at) }))
    .filter(e => e.at != null)
    .sort((a, b) => a.at - b.at)

  const out = []
  let state = null
  let since = null
  let editFrom = null
  let editDone = false
  let revisions = 0
  let rejected = false
  let submitted = false

  const close = (step, at) => out.push({ step, ms: at - since })

  for (const e of events) {
    switch (e.type) {
      case 'received':
        state = 'input'; since = e.at
        break
      case 'approved':
        if (state === 'input') { close('input', e.at); state = 'assign'; since = e.at }
        else if (state === 'approval') { close('approval', e.at); state = 'done'; since = e.at }
        break
      case 'rejected':
        if (state === 'input') { close('input', e.at); state = 'closed'; rejected = true }
        break
      case 'assigned':
        if (state === 'assign') { close('assign', e.at); state = 'elab'; since = e.at; editFrom = e.at }
        break
      case 'submitted':
        if (state === 'elab') { close('elab', e.at); state = 'approval'; since = e.at; submitted = true }
        break
      case 'revision':
        if (state === 'approval') { close('approval', e.at); state = 'elab'; since = e.at; revisions++ }
        break
      case 'edited':
        if (editFrom != null && !editDone) {
          out.push({ step: 'editing', ms: e.at - editFrom })
          editDone = true
        }
        break
      default:
        break
    }
  }
  return { durations: out, revisions, rejected, submitted }
}