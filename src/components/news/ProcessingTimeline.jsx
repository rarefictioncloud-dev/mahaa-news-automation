import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { toMillis, formatDateTime, formatDuration } from '../../utils/dateFormatter'

const ENDED = ['Broadcast Queue', 'Rejected']

function buildSteps(story, names) {
  const nameOf = uid => (uid && names[uid]) || ''
  const events = (story.events || [])
    .map(e => ({ type: e.type, at: toMillis(e.at) }))
    .filter(e => e.at != null)
    .sort((a, b) => a.at - b.at)

  let submitted = false
  let holder = 'Input Manager'

  return events.map((e, i) => {
    let label = e.type ? e.type.charAt(0).toUpperCase() + e.type.slice(1) : 'Event'
    let who = ''
    let after = null

    switch (e.type) {
      case 'received':
        label = 'Sent for input review'
        who = story.employee || ''
        after = 'Input Manager'
        break
      case 'assigned':
        if (i === 1 && events[0]?.type === 'received' && events[0].at === e.at) {
          label = 'Assigned by coordination'
          who = story.employee || ''
          after = 'Employee'
        } else {
          label = 'Output Head assigned'
          const parts = []
          if (story.elaboratorName) parts.push(`${story.elaboratorName} (elaborator)`)
          if (story.editorName) parts.push(`${story.editorName} (editor)`)
          who = parts.join(' + ')
          after = 'Elaborator / Editor'
        }
        break
      case 'submitted':
        submitted = true
        label = 'Elaborated text sent'
        who = story.elaboratedByName || story.elaboratorName || ''
        after = 'Output Head (approval)'
        break
      case 'edited':
        label = 'Edited video uploaded'
        who = story.editorName || ''
        break
      case 'approved':
        if (submitted) {
          label = 'Output Head approved → Broadcast Queue'
          who = nameOf(story.approvedBy)
          after = 'Broadcast team'
        } else {
          label = 'Input Manager approved'
          who = nameOf(story.reviewedBy)
          after = 'Output Head (assignment)'
        }
        break
      case 'revision':
        label = 'Output Head requested revision'
        who = story.elaboratorName || ''
        after = 'Elaborator (revision)'
        break
      case 'rejected':
        label = 'Input Manager rejected'
        who = nameOf(story.reviewedBy)
        after = 'Closed'
        break
      default:
        break
    }

    if (after) holder = after
    return { label, who, at: e.at, holderAfter: holder }
  })
}

function TimelineBody({ story, steps, ended }) {
  if (!steps.length) {
    return <p className="text-sm text-gray-500">No timestamped events were recorded for this story.</p>
  }
  return steps.map((s, i) => {
    const next = steps[i + 1]
    const gap = next ? next.at - s.at : !ended ? Date.now() - s.at : null
    return (
      <div key={i}>
        <div className="flex items-start gap-3">
          <span className="mt-1.5 h-3 w-3 rounded-full bg-[#C8102E] shrink-0" />
          <p className="flex-1 min-w-0 text-sm font-medium text-black">
            {s.label}
            {s.who && <span className="font-normal text-gray-500"> ({s.who})</span>}
          </p>
          <span className="text-sm text-gray-600 whitespace-nowrap">{formatDateTime(s.at)}</span>
        </div>
        {gap != null && (
          <div className="flex items-stretch gap-3">
            <div className="w-3 flex justify-center"><div className="w-px bg-gray-300" /></div>
            <p className="py-2 text-xs text-gray-500">
              {formatDuration(gap)} · with {s.holderAfter}
              {!next && !ended && ' (still waiting)'}
            </p>
          </div>
        )}
      </div>
    )
  })
}

// headless = show only the timeline steps (no title row), used inside other pages
export function StoryRow({ story, names = {}, headless = false }) {
  const [open, setOpen] = useState(false)
  const steps = buildSteps(story, names)
  const ended = ENDED.includes(story.destination)

  if (headless) {
    return <TimelineBody story={story} steps={steps} ended={ended} />
  }

  const startAt = steps[0]?.at
  const endAt = ended ? steps[steps.length - 1]?.at : Date.now()
  const total = startAt != null ? endAt - startAt : null

  return (
    <div className="rounded-2xl bg-white shadow-sm border border-gray-100">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <div className="min-w-0">
          <p className="font-semibold text-black truncate">{story.title || 'Untitled story'}</p>
          <p className="text-xs text-gray-500">{story.destination || 'No status'}</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm text-gray-600">
            {total != null ? `${ended ? 'Total' : 'So far'}: ${formatDuration(total)}` : 'No events'}
          </span>
          <ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {open && (
        <div className="px-5 pb-5">
          <TimelineBody story={story} steps={steps} ended={ended} />
        </div>
      )}
    </div>
  )
}

export default function ProcessingTimeline({ news, names = {} }) {
  if (!news.length) return <p className="text-sm text-gray-500">No stories yet.</p>
  return (
    <div className="space-y-3">
      {news.map(story => <StoryRow key={story.id} story={story} names={names} />)}
    </div>
  )
}