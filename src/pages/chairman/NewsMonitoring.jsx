import { Fragment, useEffect, useMemo, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { db } from '../../services/firebase'
import useNews from '../../hooks/useNews'
import PageHeader from '../../components/common/PageHeader'
import { StoryRow } from '../../components/news/ProcessingTimeline'
import { formatDateTime, formatDuration } from '../../utils/dateFormatter'
import { dayKey, shiftDay, prettyDay, startMs, lastEventMs } from '../../utils/departmentStats'

const DELAY_LIMIT_MIN = 60 // a story waiting longer than this in one stage is flagged red

// status (from news.destination) -> badge colour, who holds it, whether it is still open
const STATUS = {
  'Input Review':    { badge: 'bg-amber-100 text-amber-800',   open: true,  holder: () => 'Input Manager' },
  'News Desk':       { badge: 'bg-blue-100 text-blue-800',     open: true,  holder: () => 'Output Head' },
  'Desk Work':       { badge: 'bg-purple-100 text-purple-800', open: true,  holder: s => s.elaboratorName || 'Elaborator' },
  'Output Approval': { badge: 'bg-orange-100 text-orange-800', open: true,  holder: () => 'Output Head' },
  'Output Revision': { badge: 'bg-red-100 text-red-800',       open: true,  holder: s => s.elaboratorName || 'Elaborator' },
  'Broadcast Queue': { badge: 'bg-green-100 text-green-800',   open: false, holder: () => 'Broadcast team' },
  'Rejected':        { badge: 'bg-gray-200 text-gray-700',     open: false, holder: () => '—' },
  'Assigned task':   { badge: 'bg-teal-100 text-teal-800',     open: true,  holder: s => s.employee || 'Employee' },
  'No status':       { badge: 'bg-gray-100 text-gray-600',     open: false, holder: () => '—' },
}
const STATUS_ORDER = Object.keys(STATUS)

// Stories made by the older "assign task" flow have no destination
const statusOf = s => s.destination || (s.assignedTo ? 'Assigned task' : 'No status')

// Breaking news: newsType contains the word "breaking" (any capitalisation)
const isBreaking = s => /breaking/i.test(s.newsType || '')

const videoUrl = v => (!v ? null : typeof v === 'string' ? v : v.secure_url || v.secureUrl || v.url || null)

function Badge({ status, breaking }) {
  const cfg = STATUS[status] || STATUS['No status']
  const cls = breaking ? 'bg-white text-[#C8102E]' : cfg.badge
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{status}</span>
}

function Field({ label, children }) {
  if (!children) return null
  return (
    <div>
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm text-black">{children}</p>
    </div>
  )
}

function Detail({ story, names }) {
  const source = [story.source, story.sourceOther].filter(Boolean).join(' – ')
  const video = videoUrl(story.video)
  const edited = videoUrl(story.editedVideo)
  const approvedByInput = story.reviewedBy ? names[story.reviewedBy] : ''
  const approvedByOutput = story.approvedBy ? names[story.approvedBy] : ''

  return (
    <div className="grid gap-6 p-5 lg:grid-cols-2">
      <div className="space-y-4">
        <Field label="Details">{story.details}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Source">{source}</Field>
          <Field label="News type">{story.newsType}</Field>
          <Field label="Sent by">{story.employee}</Field>
          <Field label="Department">{story.department}</Field>
          <Field label="Input Manager">{approvedByInput}</Field>
          <Field label="Output Head">{approvedByOutput}</Field>
          <Field label="Elaborator">{story.elaboratorName}</Field>
          <Field label="Editor">{story.editorName}</Field>
        </div>
        <Field label="Elaborated version">{story.elaborated}</Field>
        <div className="flex flex-wrap gap-3 text-sm">
          {video && (
            <a href={video} target="_blank" rel="noreferrer" className="font-medium text-[#C8102E] underline">
              Open source video
            </a>
          )}
          {edited && (
            <a href={edited} target="_blank" rel="noreferrer" className="font-medium text-[#C8102E] underline">
              Open edited video
            </a>
          )}
        </div>
      </div>

      <div>
        <p className="mb-3 text-xs font-medium text-gray-500">Timeline</p>
        <StoryRow story={story} names={names} headless />
      </div>
    </div>
  )
}

export default function NewsMonitoring() {
  const news = useNews()
  const [names, setNames] = useState({})
  const today = dayKey(Date.now())
  const [date, setDate] = useState(today)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [delayedOnly, setDelayedOnly] = useState(false)
  const [openId, setOpenId] = useState(null)

  // Chairman can read all users (see firestore.rules). One-time read: uid -> name.
  useEffect(() => {
    getDocs(collection(db, 'users'))
      .then(s => setNames(Object.fromEntries(s.docs.map(d => [d.id, d.data().name || '']))))
      .catch(err => console.error('Could not load user names:', err))
  }, [])

  // Add status, holder, and time in the current stage to each story
  const rows = useMemo(() => {
    const now = Date.now()
    return news.map(s => {
      const st = statusOf(s)
      const cfg = STATUS[st] || STATUS['No status']
      const waiting = cfg.open ? now - lastEventMs(s) : null
      return {
        ...s,
        _status: st,
        _holder: cfg.holder(s),
        _waiting: waiting,
        _delayed: waiting != null && waiting / 60000 > DELAY_LIMIT_MIN,
        _started: startMs(s),
        _breaking: isBreaking(s),
      }
    })
  }, [news])

  const delayedCount = rows.filter(r => r._delayed).length
  const statusOptions = STATUS_ORDER.filter(st => rows.some(r => r._status === st))

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows
      .filter(r => (delayedOnly ? r._delayed : dayKey(r._started) === date))
      .filter(r => !status || r._status === status)
      .filter(
        r =>
          !q ||
          [r.title, r.employee, r.elaboratorName, r.editorName].some(v => (v || '').toLowerCase().includes(q))
      )
      .sort((a, b) => b._started - a._started)
  }, [rows, date, search, status, delayedOnly])

  const btn =
    'inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-black hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed'
  const field = 'rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-black'

  return (
    <>
      <PageHeader title="News monitoring" />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={btn}
          disabled={delayedOnly}
          onClick={() => setDate(shiftDay(date, -1))}
        >
          <ChevronLeft className="h-4 w-4" /> Previous day
        </button>
        <input
          type="date"
          value={date}
          max={today}
          disabled={delayedOnly}
          onChange={e => e.target.value && setDate(e.target.value)}
          className={`${field} disabled:opacity-40`}
        />
        <button type="button" className={btn} disabled={delayedOnly || date === today} onClick={() => setDate(today)}>
          Today
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search title, sender, elaborator, editor"
          className={`${field} w-72`}
        />
        <select value={status} onChange={e => setStatus(e.target.value)} className={field}>
          <option value="">All statuses</option>
          {statusOptions.map(st => <option key={st} value={st}>{st}</option>)}
        </select>
        <label
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
            delayedOnly ? 'border-[#C8102E] bg-[#C8102E] text-white' : 'border-gray-200 bg-white text-black'
          }`}
        >
          <input
            type="checkbox"
            checked={delayedOnly}
            onChange={e => setDelayedOnly(e.target.checked)}
            className="sr-only"
          />
          Delayed only ({delayedCount})
        </label>
      </div>

      <p className="mb-3 text-sm text-gray-600">
        {delayedOnly ? `All dates · delayed over ${DELAY_LIMIT_MIN} min` : prettyDay(date)} · {shown.length}{' '}
        {shown.length === 1 ? 'story' : 'stories'}
      </p>

      {shown.length === 0 ? (
        <p className="text-sm text-gray-500">No stories match.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-gray-100 text-xs text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Story</th>
                <th className="px-4 py-3 font-medium">Sent by</th>
                <th className="px-4 py-3 font-medium">With now</th>
                <th className="px-4 py-3 font-medium">Time in stage</th>
                <th className="px-4 py-3 font-medium">Started</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {shown.map(r => {
                const open = openId === r.id
                const b = r._breaking
                const text = b ? 'text-white' : 'text-gray-700'
                return (
                  <Fragment key={r.id}>
                    <tr
                      onClick={() => setOpenId(open ? null : r.id)}
                      className={`cursor-pointer border-b ${
                        b
                          ? 'border-[#a30d25] bg-[#C8102E] text-white hover:bg-[#a30d25]'
                          : 'border-gray-50 hover:bg-gray-50'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className={`font-medium ${b ? 'text-white' : 'text-black'}`}>
                          {r.title || 'Untitled story'}
                        </p>
                        {r.newsType && (
                          <p className={`text-xs ${b ? 'font-semibold uppercase tracking-wide text-white' : 'text-gray-500'}`}>
                            {r.newsType}
                          </p>
                        )}
                      </td>
                      <td className={`px-4 py-3 ${text}`}>{r.employee || '—'}</td>
                      <td className={`px-4 py-3 ${text}`}>{r._holder}</td>
                      <td
                        className={`px-4 py-3 ${
                          b
                            ? r._delayed ? 'font-bold text-white' : 'text-white'
                            : r._delayed ? 'font-semibold text-[#C8102E]' : 'text-gray-700'
                        }`}
                      >
                        {r._waiting == null ? '—' : `${formatDuration(r._waiting)}${r._delayed ? ' ⚠' : ''}`}
                      </td>
                      <td className={`px-4 py-3 ${text}`}>{formatDateTime(r._started)}</td>
                      <td className="px-4 py-3"><Badge status={r._status} breaking={b} /></td>
                      <td className="px-2">
                        <ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-b border-gray-100 bg-gray-50/60">
                        <td colSpan={7}>
                          <Detail story={r} names={names} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}