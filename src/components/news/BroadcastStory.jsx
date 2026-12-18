import { useEffect, useState } from 'react'
import { Copy, Check, Clock } from 'lucide-react'
import { toMillis, formatDateTime, formatDuration } from '../../utils/dateFormatter'

const videoUrl = v => (!v ? null : typeof v === 'string' ? v : v.secure_url || v.secureUrl || v.url || null)

// Scheduled time line: countdown while waiting, on time / late once broadcast
function Schedule({ story }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const at = toMillis(story.broadcastAt)
  if (at == null) {
    if (story.destination === 'Broadcast Queue') return null
    return <p className="mt-3 text-xs text-gray-500">No broadcast time set</p>
  }

  let note = null
  let cls = 'text-gray-600'
  if (story.destination === 'Broadcasted') {
    const done = (story.events || []).filter(e => e.type === 'broadcasted').map(e => toMillis(e.at)).pop()
    if (done != null) {
      const diff = done - at
      if (diff > 60000) { note = `late by ${formatDuration(diff)}`; cls = 'text-[#C8102E] font-semibold' }
      else { note = 'on time'; cls = 'text-green-700 font-semibold' }
    }
  } else if (story.destination === 'On Air Prep') {
    const diff = at - now
    if (diff >= 0) { note = `in ${formatDuration(diff)}`; cls = diff < 15 * 60000 ? 'text-amber-700 font-semibold' : 'text-gray-600' }
    else { note = `overdue ${formatDuration(-diff)}`; cls = 'text-[#C8102E] font-semibold' }
  }

  return (
    <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-black">
      <Clock size={16} className="text-[#C8102E]" />
      <span className="font-medium">Broadcast at {formatDateTime(at)}</span>
      {note && <span className={`text-xs ${cls}`}>({note})</span>}
    </p>
  )
}

// Story summary used by both Broadcasting screens. Action buttons are passed as children.
export default function BroadcastStory({ story, children }) {
  const [copied, setCopied] = useState(false)
  const breaking = /breaking/i.test(story.newsType || '')
  const edited = videoUrl(story.editedVideo)
  const source = videoUrl(story.video)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(story.elaborated || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.error('Could not copy:', e)
    }
  }

  return (
    <div className={`rounded-2xl border bg-white p-5 shadow-sm ${breaking ? 'border-[#C8102E]' : 'border-gray-100'}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-black">{story.title || 'Untitled story'}</p>
          <p className="text-xs text-gray-500">
            {story.newsType || 'Regular'}
            {story.employee ? ` · sent by ${story.employee}` : ''}
          </p>
        </div>
        {breaking && (
          <span className="rounded-full bg-[#C8102E] px-3 py-1 text-xs font-bold uppercase text-white">Breaking</span>
        )}
      </div>

      <Schedule story={story} />

      {story.elaborated ? (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-medium text-gray-500">Approved script</p>
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C8102E]"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm text-black">{story.elaborated}</p>
        </div>
      ) : (
        story.details && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{story.details}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        {edited && (
          <a href={edited} target="_blank" rel="noreferrer" className="font-medium text-[#C8102E] underline">
            Open edited video
          </a>
        )}
        {source && (
          <a href={source} target="_blank" rel="noreferrer" className="font-medium text-gray-600 underline">
            Open source video
          </a>
        )}
        {!edited && <span className="text-xs text-gray-500">No edited video uploaded yet</span>}
      </div>

      {story.elaboratorName && (
        <p className="mt-2 text-xs text-gray-500">
          Elaborated by {story.elaboratorName}
          {story.editorName ? ` · edited by ${story.editorName}` : ''}
        </p>
      )}

      {children && <div className="mt-4 border-t border-gray-100 pt-4">{children}</div>}
    </div>
  )
}