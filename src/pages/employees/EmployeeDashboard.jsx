import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Send, CheckCircle2, Newspaper, Inbox, Trash2, AlertCircle, Clock, Pencil, CheckCheck,
  Search, Calendar, ChevronRight, ArrowRight, Eye, X, Film,
  MessageCircle, Share2, Server, MoreHorizontal,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import ReportingForm from '../../sections/reporting/ReportingForm'
import {
  subscribeSent, subscribeCoordinationSent, sendToCoordinationDesk, sendToNewsDesk, deleteStory,
} from '../../services/submissions'
import { subscribeMyDesk, subscribeProduction } from '../../services/desk'
import { subscribeIncoming } from '../../services/intake'
import { DESK_TEAM, DESK_DEPT, INPUT_DEPT } from '../../utils/constants'

/* ---------- helpers ---------- */

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
}

const toMs = t => t?.toMillis?.() ?? (t?.seconds ? t.seconds * 1000 : t ? new Date(t).getTime() : 0)
const dur = ms => {
  const m = Math.floor(ms / 60000)
  if (m < 1) return '<1 min'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${m % 60}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
const clock = ms => (ms ? new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—')
// "11:18" for today, "12 Dec, 11:18" for earlier days
const sentLabel = ms => {
  if (!ms) return '—'
  if (sameDay(ms, Date.now())) return clock(ms)
  return `${new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${clock(ms)}`
}
// local YYYY-MM-DD, matches <input type="date"> values
const dayKey = ms => {
  const d = new Date(ms)
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const videoSrc = v => (typeof v === 'string' ? v : v?.secure_url || v?.secureUrl || v?.url || '')
const sourceOf = s => (s.source === 'Others' && s.sourceOther ? s.sourceOther : s.source)

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls)
   Brand red     #C8102E   (primary actions, selected, live)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN_RED = `inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-4 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] sm:w-auto ${FOCUS}`
const BTN_GLASS = `inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#F2F2F7] px-4 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-[0.98] sm:w-auto ${FOCUS}`

// stage pills: key -> [colour, label, text colour]
const PILLS = {
  Received: ['#0A84FF', 'Received', '#0A6FD6'],
  'In Production': ['#AF52DE', 'In production', '#8E3DBF'],
  NCR: ['#FF9F0A', 'NCR', '#B86E00'],
  Broadcasted: ['#30B158', 'Broadcasted', '#1F8A41'],
  'Not Selected': ['#8E8E93', 'Not selected', '#6C6C70'],
  Pending: ['#FF9F0A', 'Waiting', '#B86E00'],
  Claimed: ['#0A84FF', 'In progress', '#0A6FD6'],
  Ready: ['#30B158', 'Ready', '#1F8A41'],
}
const pill = key => PILLS[key] || ['#8E8E93', key ? `${key} (old)` : '—', '#6C6C70']

// source chips: [tint, icon, text colour]
const SOURCES = {
  whatsapp: ['#25D366', MessageCircle, '#1A9E4C'],
  dts: ['#AF52DE', Share2, '#8E3DBF'],
  ftp: ['#0A84FF', Server, '#0A6FD6'],
}

// journey shown in the details window
const FLOW = [
  ['Received', 'News received'],
  ['In Production', 'In production'],
  ['NCR', 'Sent to NCR'],
  ['Broadcasted', 'Broadcasted'],
]

function journeyFor(destination) {
  const idx = FLOW.findIndex(([key]) => key === destination)
  if (destination === 'Not Selected') {
    return [{ label: 'News received', state: 'done' }, { label: 'Not selected', state: 'current', bad: true }]
  }
  if (idx < 0) {
    return [{ label: destination ? `${destination} (old workflow)` : 'Unknown stage', state: 'current' }]
  }
  return FLOW.map(([, label], i) => ({ label, state: i < idx ? 'done' : i === idx ? 'current' : 'next' }))
}

/* ---------- small components ---------- */

function LiveClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <div className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-black/[0.05] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(20,20,40,0.04),0_8px_22px_rgba(20,20,40,0.06)]">
      <span className="inline-flex items-center gap-1 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
      </span>
      <div className="text-right leading-tight">
        <p className="text-[17px] font-semibold tabular-nums tracking-tight text-[#1C1C1E] sm:text-xl">{time}</p>
        <p className="text-[10px] font-medium text-[#8E8E93] sm:text-[11px]">{date}</p>
      </div>
    </div>
  )
}

function Greeting({ name }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold text-[#C8102E]">Welcome back</p>
      <h1 className="mt-1 truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">
        {greeting()}, {name}
      </h1>
    </div>
  )
}

// iOS app-icon style tile: coloured gradient, white glyph, soft coloured shadow
function IconTile({ icon: Icon, color, size = 'h-8 w-8', iconSize = 15 }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center rounded-[11px] text-white ${size}`}
      style={{
        background: `linear-gradient(160deg, ${color}, ${color}cc)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px ${color}40`,
      }}
    >
      <Icon size={iconSize} strokeWidth={2.2} />
    </span>
  )
}

function StatCard({ icon: Icon, color, value, label, sub, active, onClick, to }) {
  const cls = `group relative flex w-full min-w-0 items-center gap-3.5 overflow-hidden rounded-[22px] border p-3.5 text-left shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)] transition active:scale-[0.99] ${FOCUS} ${
    active ? 'border-[#C8102E] ring-2 ring-[#C8102E]/20' : 'border-black/[0.05]'
  }`
  const cta = to ? 'Open' : active ? 'Showing' : 'Show'
  const body = (
    <>
      <IconTile icon={Icon} color={color} size="h-11 w-11" iconSize={20} />
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold tracking-[-0.01em] text-[#3A3A3C] sm:text-[13px]">{label}</span>
        <span className="mt-0.5 block text-[30px] font-bold leading-none tracking-[-0.045em] tabular-nums text-[#1C1C1E]">{value}</span>
        <span className="mt-1 block truncate text-[11px] text-[#8E8E93] sm:text-[12px]">{sub}</span>
      </span>
      <span className={`relative inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition sm:text-[12px] ${
        active ? 'bg-[#C8102E] text-white' : 'bg-[#F2F2F7] text-[#3A3A3C] group-hover:bg-[#E9E9EF]'
      }`}
      >
        <span className="hidden sm:inline">{cta}</span>
        <ArrowRight size={13} className="transition group-hover:translate-x-0.5" />
      </span>
    </>
  )
  const style = { background: `linear-gradient(155deg, ${color}12, #FFFFFF 55%)` }
  return to
    ? <Link to={to} className={cls} style={style}>{body}</Link>
    : <button type="button" onClick={onClick} aria-pressed={!!active} className={cls} style={style}>{body}</button>
}

function SourceChip({ name }) {
  if (!name) return <span className="text-[#C7C7CC]">—</span>
  const [color, Icon, text] = SOURCES[name.toLowerCase()] || ['#8E8E93', MoreHorizontal, '#6C6C70']
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:text-[12px]" style={{ background: `${color}1F`, color: text }}>
      <Icon size={12} className="shrink-0" />
      <span className="truncate">{name}</span>
    </span>
  )
}

function StagePill({ stageKey }) {
  const [color, label, text] = pill(stageKey)
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold sm:text-[12px]" style={{ background: `${color}1F`, color: text }}>
      {label}
    </span>
  )
}

function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-9 text-center">
      <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
        <Icon size={19} strokeWidth={1.8} />
      </span>
      <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">{title}</p>
      <p className="max-w-xs text-[13px] text-[#8E8E93]">{children}</p>
    </div>
  )
}

function Journey({ steps, openFor, receivedAt }) {
  let nextSeen = false
  return (
    <ol className="relative">
      {steps.map((st, i) => {
        const last = i === steps.length - 1
        const prefix = st.state === 'next' ? (nextSeen ? 'Then: ' : 'Next: ') : ''
        if (st.state === 'next') nextSeen = true
        return (
          <li key={st.label} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute left-[9px] top-5 h-[calc(100%-1.25rem)] w-0.5 ${st.state === 'done' ? 'bg-[#C8102E]' : 'bg-black/10'}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                st.state === 'done' ? 'bg-[#C8102E]'
                  : st.state === 'current' ? (st.bad ? 'bg-[#8E8E93] ring-4 ring-black/[0.06]' : 'bg-[#C8102E] ring-4 ring-[#C8102E]/20')
                    : 'bg-[#E5E5EA] ring-2 ring-[#D1D1D6]'
              }`}
            >
              {st.state === 'done' && <CheckCircle2 size={12} className="text-white" />}
              {st.state === 'current' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <p className={`text-[13px] sm:text-[14px] ${st.state === 'next' ? 'text-[#8E8E93]' : 'font-semibold text-[#1C1C1E]'}`}>{prefix}{st.label}</p>
              {i === 0 && st.state !== 'next' && receivedAt > 0 && (
                <p className="text-[11px] text-[#8E8E93] sm:text-[12px]">{clock(receivedAt)} <span className="text-[#C8102E]">•</span> You</p>
              )}
              {st.state === 'current' && i !== 0 && openFor && (
                <p className="text-[11px] text-[#8E8E93] sm:text-[12px]">{openFor} since received</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function DetailsModal({ story, stageKey, canDelete, busy, onDelete, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const src = videoSrc(story.video)
  const created = toMs(story.createdAt)
  const finished = story.destination === 'Broadcasted' || story.destination === 'Not Selected'
  const sourceName = sourceOf(story)
  const steps = journeyFor(story.destination)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{ fontFamily: FONT }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="News details"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-black/[0.05] bg-white text-[#1C1C1E] shadow-[0_24px_64px_rgba(20,20,40,0.25)] sm:rounded-[28px]"
      >
        {/* header bar */}
        <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={Newspaper} color="#C8102E" />
            <span className="truncate text-[16px] font-bold tracking-[-0.02em]">News details</span>
          </div>
          <button onClick={onClose} aria-label="Close" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93] transition hover:bg-[#E9E9EF] hover:text-[#1C1C1E] ${FOCUS}`}>
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          <div>
            <h2 className="text-[19px] font-bold leading-tight tracking-[-0.025em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[22px]">{story.title}</h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <StagePill stageKey={stageKey} />
              <SourceChip name={sourceName} />
              {story.newsType && (
                <span className="rounded-full bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-medium text-[#3A3A3C] sm:text-[12px]">{story.newsType}</span>
              )}
              {created > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] sm:text-[12px]">
                  <Clock size={12} /> Sent: {sentLabel(created)} <span className="text-[#C8102E]">•</span> {dur(Date.now() - created)} ago
                </span>
              )}
            </div>
          </div>

          <div className="h-px bg-black/[0.06]" />

          <div className={`grid gap-4 ${src ? 'md:grid-cols-[1.25fr_1fr]' : ''}`}>
            {src && (
              <video src={src} controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black object-cover ring-1 ring-black/[0.06]" />
            )}
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold text-[#8E8E93]">Description</h3>
              {story.details
                ? <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed text-[#3A3A3C] [overflow-wrap:anywhere]">{story.details}</p>
                : <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#8E8E93]"><Film size={14} /> No description added.</p>}
            </div>
          </div>

          <div className="h-px bg-black/[0.06]" />

          <div>
            <h3 className="mb-3 text-[13px] font-semibold text-[#8E8E93]">Current journey</h3>
            <Journey steps={steps} receivedAt={created} openFor={!finished && created ? dur(Date.now() - created) : ''} />
          </div>
        </div>

        {/* footer */}
        <div
          className="flex flex-col-reverse gap-2 border-t border-black/[0.06] p-3.5 sm:flex-row sm:justify-end"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          {canDelete && (
            <button
              disabled={busy} onClick={onDelete}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#FF3B30]/10 px-4 text-[14px] font-semibold text-[#D3281E] transition hover:bg-[#FF3B30]/20 active:scale-[0.98] disabled:opacity-50 ${FOCUS}`}
            >
              <Trash2 size={14} /> {busy ? 'Deleting…' : 'Delete story'}
            </button>
          )}
          <button
            onClick={onClose}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-6 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] ${FOCUS}`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------- page ---------- */

export default function EmployeeDashboard() {
  const { user } = useAuth()
  const isDesk = DESK_TEAM.includes(user.department)
  const isText = user.department === DESK_DEPT
  const isCoord = user.department === INPUT_DEPT
  const isField = user.department === 'Field Reporting'
  const [sent, setSent] = useState([])
  const [mine, setMine] = useState([])
  const [incoming, setIncoming] = useState([])
  const [queueCount, setQueueCount] = useState(0) // stories waiting to be taken (same number as the sidebar badge)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState('')
  const [view, setView] = useState(null)
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('all')
  const [date, setDate] = useState('') // '' = every date, otherwise YYYY-MM-DD
  const [limit, setLimit] = useState(8)

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = []
    if (isDesk) {
      stops.push(subscribeMyDesk(user.uid, setMine, onError))
      stops.push(subscribeProduction(
        items => setQueueCount(items.filter(s => (isText ? s.textStatus : s.videoStatus) === 'Pending').length),
        onError
      ))
    }
    // Coordination desk sees everything sent by everyone on the coordination team
    else if (isCoord) stops.push(subscribeCoordinationSent(setSent, onError))
    else stops.push(subscribeSent(user.uid, setSent, onError))
    if (isCoord) stops.push(subscribeIncoming(setIncoming, onError))
    return () => stops.forEach(stop => stop())
  }, [user.uid, isDesk, isText, isCoord])

  const flash = text => {
    setNotice(text)
    setTimeout(() => setNotice(''), 4000)
  }

  // Coordination: straight to the News Desk (and Editing). Field Reporting: to the coordination team.
  const send = async data => {
    if (isCoord) await sendToNewsDesk(data, user)
    else await sendToCoordinationDesk(data, user)
    setOpen(false)
    flash(isCoord ? 'Sent to the news desk.' : 'Sent to the coordination team.')
  }

  // returns true when the story was deleted
  const remove = async n => {
    const taken = n.textStatus === 'Claimed' || n.videoStatus === 'Claimed'
    const warning = taken ? '\n\nSomeone has already started working on it. Their work will be lost.' : ''
    if (!window.confirm(`Delete "${n.title}" permanently? It will be removed from every queue and every count.${warning}`)) return false
    setDeleting(n.id); setError('')
    try {
      await deleteStory(n)
      flash('Story deleted.')
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setDeleting('')
    }
  }

  const formTitle = isField ? 'Send news to coordination' : 'Send news to news desk'
  const first = (user.name || 'there').split(' ')[0]

  const track = s => (user.department === DESK_DEPT ? s.textStatus : s.videoStatus)
  const stageKey = s => (isDesk ? track(s) : s.destination)
  const list = isDesk ? mine : sent
  const countAt = key => list.filter(s => stageKey(s) === key).length

  // Desk team: "In progress" and "Ready" filter the list. The Desk queue card (below) opens the queue page.
  const stats = isDesk
    ? [
      [Pencil, '#0A84FF', countAt('Claimed'), 'In progress', 'You are working on', 'Claimed'],
      [CheckCheck, '#30B158', countAt('Ready'), 'Ready', 'Finished by you', 'Ready'],
    ]
    : [
      [
        Newspaper, '#0A84FF', list.length,
        isCoord ? 'Sent by coordination desk' : isField ? 'Sent to coordination' : 'Sent to news desk',
        isCoord
          ? `Everyone on the team · ${countAt('In Production')} in production · ${countAt('Broadcasted')} broadcast`
          : `${countAt('In Production')} in production · ${countAt('Broadcasted')} broadcast`,
        'all',
      ],
    ]

  // News Queue: search and date filters
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...list]
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      .filter(s => {
        if (stage !== 'all' && stageKey(s) !== stage) return false
        const ms = toMs(s.createdAt)
        if (date && !(ms && dayKey(ms) === date)) return false
        if (!q) return true
        return [s.title, sourceOf(s)].some(v => String(v || '').toLowerCase().includes(q))
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, query, stage, date, isDesk, user.department])

  const shown = rows.slice(0, limit)
  const filtering = query || stage !== 'all' || date
  // only the person who sent a story can delete it (matches the Firestore rule)
  const canDeleteRow = s => !isDesk && s.destination !== 'Broadcasted' && s.createdBy === user.uid
  const viewed = view ? list.find(s => s.id === view) : null

  const pickStage = key => { setStage(stage === key ? 'all' : key); setLimit(8) }
  // Table layout only from xl up (the sidebar eats width on md/lg); stacked cards below
  const grid = 'xl:grid-cols-[minmax(0,2fr)_130px_120px_90px]'

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 sm:items-center">
          <Greeting name={first} />
          <LiveClock />
        </header>

        {/* Actions (desk team uses the Desk queue card instead) */}
        {!isDesk && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button onClick={() => setOpen(true)} className={BTN_RED}>
              <Send size={15} /> {formTitle}
            </button>
            {isCoord && (
              <Link to="/employee/incoming" className={BTN_GLASS}>
                <Inbox size={15} /> Incoming news
                {incoming.length > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#C8102E] px-1.5 text-[11px] font-bold leading-none text-white">
                    {incoming.length}
                  </span>
                )}
              </Link>
            )}
          </div>
        )}

        {notice && (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-[#30B158]/12 px-3 py-2.5 text-[13px] font-medium text-[#1F8A41]">
            <CheckCircle2 size={16} className="shrink-0" /> {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </p>
        )}

        {/* Stat cards */}
        <section aria-label="Overview" className={`grid gap-2.5 sm:grid-cols-2 sm:gap-3 ${isDesk ? 'xl:grid-cols-3' : ''}`}>
          {isDesk && (
            <StatCard
              icon={Inbox} color="#FF9F0A" value={queueCount}
              label="Desk queue"
              sub={isText ? 'Stories waiting to be taken' : 'Videos waiting to be taken'}
              to="/employee/queue"
            />
          )}
          {isCoord && (
            <StatCard
              icon={Inbox} color="#C8102E" value={incoming.length}
              label="Waiting for decision" sub="Field stories" to="/employee/incoming"
            />
          )}
          {stats.map(([Icon, color, value, label, sub, key]) => (
            <StatCard
              key={label} icon={Icon} color={color} value={value} label={label} sub={sub}
              active={stage === key} onClick={() => pickStage(key)}
            />
          ))}
        </section>

        {/* News Queue */}
        <section className={`${PANEL} overflow-hidden`} aria-label="News queue">
          <div className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-2.5 lg:mr-1">
              <IconTile icon={Newspaper} color="#C8102E" />
              <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{isDesk ? 'My stories' : 'News queue'}</h2>
            </div>

            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E]">
              <Search size={14} className="shrink-0 text-[#8E8E93]" />
              {/* text-base on phones stops iOS Safari zooming into inputs; smaller from sm up */}
              <input
                value={query} onChange={e => { setQuery(e.target.value); setLimit(8) }}
                placeholder="Search news…" aria-label="Search news"
                className="min-w-0 flex-1 bg-transparent text-base text-[#1C1C1E] outline-none placeholder:text-[#8E8E93] sm:text-[13px]"
              />
            </label>

            <label className="relative flex h-9 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] lg:flex-none">
              <Calendar size={14} className="shrink-0 text-[#C8102E]" />
              <input
                type="date" value={date} onChange={e => { setDate(e.target.value); setLimit(8) }}
                aria-label="Filter by date"
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
              />
              {date && (
                <button
                  type="button" onClick={() => { setDate(''); setLimit(8) }} aria-label="Clear date"
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[#C8102E] transition hover:bg-[#C8102E]/10 ${FOCUS}`}
                >
                  <X size={13} />
                </button>
              )}
            </label>
          </div>

          {rows.length ? (
            <>
              <div className={`hidden gap-3 border-y border-black/[0.06] bg-[#FAFAFC] px-4 py-2 text-[11px] font-semibold text-[#8E8E93] xl:grid ${grid}`}>
                <span>Headline</span><span>Source</span><span>Sent time</span><span className="text-right">Action</span>
              </div>
              <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06] xl:border-t-0">
                {shown.map(s => {
                  const created = toMs(s.createdAt)
                  const name = sourceOf(s)
                  return (
                    <li key={s.id} className={`flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-[#F7F7FA] xl:grid xl:gap-3 xl:py-2.5 ${grid}`}>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px] xl:line-clamp-2">{s.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#8E8E93] sm:text-[12px] xl:hidden">
                          {[name, sentLabel(created)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="hidden min-w-0 xl:block"><SourceChip name={name} /></div>
                      <span className="hidden text-[13px] tabular-nums text-[#3A3A3C] xl:block">{sentLabel(created)}</span>
                      <div className="flex shrink-0 items-center justify-end gap-1.5">
                        <button
                          onClick={() => setView(s.id)} aria-label={`View ${s.title}`} title="View"
                          className={`grid h-9 w-9 place-items-center rounded-full bg-[#F2F2F7] text-[#3A3A3C] transition hover:bg-[#E5E5EA] active:scale-95 ${FOCUS}`}
                        >
                          <Eye size={15} />
                        </button>
                        {canDeleteRow(s) && (
                          <button
                            disabled={deleting === s.id} onClick={() => remove(s)} aria-label={`Delete ${s.title}`} title="Delete"
                            className={`grid h-9 w-9 place-items-center rounded-full bg-[#FF3B30]/10 text-[#D3281E] transition hover:bg-[#FF3B30]/20 active:scale-95 disabled:opacity-50 ${FOCUS}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
              {rows.length > limit && (
                <button
                  onClick={() => setLimit(l => l + 8)}
                  className={`flex h-11 w-full items-center justify-center gap-1.5 border-t border-black/[0.06] text-[13px] font-semibold text-[#C8102E] transition hover:bg-[#FFF5F6] ${FOCUS}`}
                >
                  Show more ({rows.length - limit} left) <ChevronRight size={14} />
                </button>
              )}
            </>
          ) : filtering ? (
            <Empty icon={Search} title="No stories match">
              <button
                onClick={() => { setQuery(''); setStage('all'); setDate('') }}
                className="mt-1 font-semibold text-[#C8102E] underline-offset-4 hover:underline"
              >
                Clear search and date
              </button>
            </Empty>
          ) : (
            <Empty icon={Newspaper} title={isDesk ? 'No stories yet' : 'Nothing sent yet'}>
              {isDesk
                ? 'Stories you take from the desk queue will show up here.'
                : isCoord
                  ? 'Stories sent by anyone on the coordination desk will be listed here.'
                  : 'Stories you send will be listed here, and you can follow them until they are broadcast.'}
            </Empty>
          )}
        </section>
      </div>

      {viewed && (
        <DetailsModal
          story={viewed} stageKey={stageKey(viewed)}
          canDelete={canDeleteRow(viewed)} busy={deleting === viewed.id}
          onDelete={async () => { if (await remove(viewed)) setView(null) }}
          onClose={() => setView(null)}
        />
      )}

      {open && (
        <ReportingForm
          onSubmit={send} onClose={() => setOpen(false)} isField={isField}
          title={formTitle} submitLabel={isField ? 'Send to coordination' : 'Send to news desk'}
        />
      )}
    </div>
  )
}