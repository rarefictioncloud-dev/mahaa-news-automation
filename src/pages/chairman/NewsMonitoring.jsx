import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import {
  ChevronDown, ChevronLeft, ChevronRight, Calendar, Search, Radio,
  BarChart3, Inbox, Send, Ban, Clock, TrendingUp, Zap, Film,
} from 'lucide-react'
import { db } from '../../services/firebase'
import useNews from '../../hooks/useNews'
import { StoryRow } from '../../components/news/ProcessingTimeline'
import { formatDateTime, formatDuration } from '../../utils/dateFormatter'
import { dayKey, shiftDay, prettyDay, startMs, lastEventMs } from '../../utils/departmentStats'

const DELAY_LIMIT_MIN = 60 // a story waiting longer than this in one stage is flagged red

// Names shown on screen. The left side is what the data / timeline says, the right side is what people see.
const RENAME = [
  [/Input Manager/g, 'Coordination team'],
  [/Output Head/g, 'News desk'],
]
const rename = text => RENAME.reduce((t, [from, to]) => t.replace(from, to), text)

// "· with Coordination team" is removed completely from the timeline lines
const HIDE_WITH = /\s*·?\s*with (?:Input Manager|Coordination team)/g
const HOLDER_ONLY = /^(?:Input Manager|Coordination team)$/
const DANGLING_WITH = /\s*·?\s*with\s*$/
const cleanText = text => rename(text.replace(HIDE_WITH, ''))

// status (from news.destination) -> badge colour, who holds it, whether it is still open
const STATUS = {
  'Input Review':    { badge: 'bg-[#FF9F0A]/15 text-[#B86E00]', open: true,  holder: () => 'Coordination team' },
  'News Desk':       { badge: 'bg-[#0A84FF]/12 text-[#0A6FD6]', open: true,  holder: () => 'News desk' },
  'Desk Work':       { badge: 'bg-[#AF52DE]/12 text-[#8E3DBF]', open: true,  holder: s => s.elaboratorName || 'Elaborator' },
  'Output Approval': { badge: 'bg-[#FF6A00]/12 text-[#C24F00]', open: true,  holder: () => 'News desk' },
  'Output Revision': { badge: 'bg-[#FF3B30]/12 text-[#D3281E]', open: true,  holder: s => s.elaboratorName || 'Elaborator' },
  'Broadcast Queue': { badge: 'bg-[#30B158]/15 text-[#1F8A41]', open: false, holder: () => 'Broadcast team' },
  'Rejected':        { badge: 'bg-black/[0.06] text-[#6C6C70]', open: false, holder: () => '—' },
  'Assigned task':   { badge: 'bg-[#30B0C7]/15 text-[#1D8499]', open: true,  holder: s => s.employee || 'Employee' },
  'No status':       { badge: 'bg-black/[0.06] text-[#8E8E93]', open: false, holder: () => '—' },
}

// Stories made by the older "assign task" flow have no destination
const statusOf = s => s.destination || (s.assignedTo ? 'Assigned task' : 'No status')

// Breaking news: newsType contains the word "breaking" (any capitalisation)
const isBreaking = s => /breaking/i.test(s.newsType || '')

const videoUrl = v => (!v ? null : typeof v === 'string' ? v : v.secure_url || v.secureUrl || v.url || null)

/* ---------- department wise analysis: the eight cards ---------- */

const wasForwarded = n =>
  !!n.forwardedBy || (n.events || []).some(e => e.type === 'forwarded' || e.type === 'approved')
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

// key, label, icon, colour, test
const CARDS = [
  ['received', 'Total news at coordination', Inbox, '#0A84FF', () => true],
  ['forwarded', 'Forwarded to news desk', Send, '#30B158', wasForwarded],
  ['notSelected', 'Rejected by coordination', Ban, '#FF3B30', n => n.destination === 'Not Selected'],
  ['waiting', 'Waiting at coordination for review', Clock, '#FF9F0A', n => n.destination === 'Received'],
]

// Quick facts: key, card label, list title, icon, colour, test
const MINIS = [
  ['reviewed', 'Selection rate', 'Reviewed by coordination (forwarded or not selected)', TrendingUp, '#30B158', n => wasForwarded(n) || n.destination === 'Not Selected'],
  ['breaking', 'Breaking news', 'Breaking news', Zap, '#FF3B30', isBreaking],
  ['withVideo', 'With video', 'Stories with video', Film, '#AF52DE', n => !!n.video],
  ['broadcast', 'Broadcast', 'Broadcast stories', Radio, '#0A84FF', n => n.destination === 'Broadcasted'],
]

// every clickable card, looked up by key: [list title, colour, icon, test]
const PICKS = {
  ...Object.fromEntries(CARDS.map(([key, label, icon, color, test]) => [key, [label, color, icon, test]])),
  ...Object.fromEntries(MINIS.map(([key, , title, icon, color, test]) => [key, [title, color, icon, test]])),
}

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls)
   Brand red     #C8102E   (selected, delayed, breaking, links)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN = `inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#F2F2F7] px-3 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F2F2F7] ${FOCUS}`
const BOX = 'flex h-8 min-w-0 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E]'
const INPUT = 'min-w-0 flex-1 bg-transparent text-base text-[#1C1C1E] outline-none [color-scheme:light] placeholder:text-[#8E8E93] sm:text-[13px]'

// colours for stages the STATUS table does not list (display only)
const BADGE_FALLBACK = {
  Received: 'bg-[#FF9F0A]/15 text-[#B86E00]',
  'In Production': 'bg-[#AF52DE]/12 text-[#8E3DBF]',
  NCR: 'bg-[#0A84FF]/12 text-[#0A6FD6]',
  Broadcasted: 'bg-[#30B158]/15 text-[#1F8A41]',
  'Not Selected': 'bg-black/[0.06] text-[#6C6C70]',
}

function Badge({ status }) {
  const cls = STATUS[status]?.badge || BADGE_FALLBACK[status] || STATUS['No status'].badge
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${cls}`}>{status}</span>
}

function Field({ label, children }) {
  if (!children) return null
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-[#8E8E93]">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-[13px] font-medium leading-snug text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px]">{children}</p>
    </div>
  )
}

// one compact line in the dropdown: icon, label, count
function CompactRow({ label, value, icon: Icon, color, active, onClick }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={active}
      className={`group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition active:scale-[0.99] ${FOCUS} ${active ? 'bg-[#FDECEE]' : 'hover:bg-[#F2F2F7]'}`}
    >
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none"
        style={{ background: `${color}1A`, color }}
      >
        <Icon size={15} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-[#1C1C1E]">{label}</span>
      <span className="text-[15px] font-bold tabular-nums tracking-[-0.02em] text-[#1C1C1E]">{value}</span>
      <ChevronRight size={14} className="shrink-0 text-[#C7C7CC] transition group-hover:translate-x-0.5 group-hover:text-[#C8102E]" />
    </button>
  )
}

// Wraps the timeline and cleans its text as it is shown:
//  - removes "· with Coordination team" (and "· with Input Manager") completely
//  - renames "Input Manager" to "Coordination team" and "Output Head" to "News desk" everywhere else
// This is a stop-gap: the proper fix is to change the text inside ProcessingTimeline.jsx.
function Cleaned({ children, className }) {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return undefined

    const fix = () => {
      const nodes = [root, ...root.querySelectorAll('*')]
      nodes.forEach(node => {
        // case 1: "with" is in the text and the name sits in its own element right after it
        Array.from(node.children).forEach(child => {
          if (!HOLDER_ONLY.test(child.textContent.trim())) return
          const prev = child.previousSibling
          if (prev && prev.nodeType === 3 && DANGLING_WITH.test(prev.nodeValue)) {
            prev.nodeValue = prev.nodeValue.replace(DANGLING_WITH, '')
            child.style.display = 'none'
          }
        })

        // case 2: the whole phrase is in the text (it may be split over several text nodes)
        const texts = Array.from(node.childNodes).filter(c => c.nodeType === 3)
        if (!texts.length) return
        const joined = texts.map(t => t.nodeValue).join('')
        const next = cleanText(joined)
        if (next !== joined) {
          texts[0].nodeValue = next
          for (let i = 1; i < texts.length; i += 1) texts[i].nodeValue = ''
        }
      })
    }

    fix()
    const observer = new MutationObserver(fix)
    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} className={className}>{children}</div>
}

function Detail({ story, names }) {
  const source = [story.source, story.sourceOther].filter(Boolean).join(' – ')
  const video = videoUrl(story.video)
  const edited = videoUrl(story.editedVideo)
  const approvedByCoordination = story.reviewedBy ? names[story.reviewedBy] : ''
  const approvedByNewsDesk = story.approvedBy ? names[story.approvedBy] : ''
  const link = `text-[#C8102E] underline underline-offset-2 hover:text-[#8F0B20] ${FOCUS}`

  return (
    <div className="grid gap-5 p-4 lg:grid-cols-2">
      <div className="space-y-3.5">
        <Field label="Details">{story.details}</Field>
        <div className="grid grid-cols-2 gap-3.5">
          <Field label="Source">{source}</Field>
          <Field label="News type">{story.newsType}</Field>
          <Field label="Sent by">{story.employee}</Field>
          <Field label="Department">{story.department}</Field>
          <Field label="Coordination team">{approvedByCoordination}</Field>
          <Field label="News desk">{approvedByNewsDesk}</Field>
          <Field label="Elaborator">{story.elaboratorName}</Field>
          <Field label="Editor">{story.editorName}</Field>
        </div>
        <Field label="Elaborated version">{story.elaborated}</Field>
        <div className="flex flex-wrap gap-4 text-[13px] font-semibold">
          {video && <a href={video} target="_blank" rel="noreferrer" className={link}>Open source video</a>}
          {edited && <a href={edited} target="_blank" rel="noreferrer" className={link}>Open edited video</a>}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold text-[#8E8E93]">Timeline</p>
        {/* The timeline component is styled for a light background, so it sits on a light card */}
        <Cleaned className="rounded-2xl border border-black/[0.06] bg-white p-3 text-black shadow-[0_1px_2px_rgba(20,20,40,0.04)]">
          <StoryRow story={story} names={names} headless />
        </Cleaned>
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
  const [openId, setOpenId] = useState(null)
  const [analysis, setAnalysis] = useState(false) // Department wise analysis panel open
  const [dept, setDept] = useState('') // '' = every department
  const [pick, setPick] = useState(null) // key of the clicked analysis card, or null
  const menuRef = useRef(null)

  // Chairman can read all users (see firestore.rules). One-time read: uid -> name.
  useEffect(() => {
    getDocs(collection(db, 'users'))
      .then(s => setNames(Object.fromEntries(s.docs.map(d => [d.id, d.data().name || '']))))
      .catch(err => console.error('Could not load user names:', err))
  }, [])

  // close the dropdown on outside click or Escape
  useEffect(() => {
    if (!analysis) return undefined
    const close = () => setAnalysis(false)
    const onDown = e => { if (menuRef.current && !menuRef.current.contains(e.target)) close() }
    const onKey = e => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [analysis])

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

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows
      .filter(r => dayKey(r._started) === date)
      .filter(r => !dept || r.department === dept)
      .filter(r => !pick || PICKS[pick][3](r))
      .filter(
        r =>
          !q ||
          [r.title, r.employee, r.elaboratorName, r.editorName].some(v => (v || '').toLowerCase().includes(q))
      )
      .sort((a, b) => b._started - a._started)
  }, [rows, date, search, dept, pick])

  /* ----- department wise analysis (follows the selected date) ----- */

  // departments that sent stories on the selected day
  const deptOptions = useMemo(
    () => [...new Set(rows.filter(r => dayKey(r._started) === date).map(r => r.department).filter(Boolean))].sort(),
    [rows, date]
  )
  const dayRows = useMemo(
    () => rows.filter(r => dayKey(r._started) === date && (!dept || r.department === dept)),
    [rows, date, dept]
  )

  const counts = useMemo(
    () => Object.fromEntries(Object.entries(PICKS).map(([key, [, , , test]]) => [key, dayRows.filter(test).length])),
    [dayRows]
  )

  const totalDay = dayRows.length
  const reviewed = counts.forwarded + counts.notSelected
  const selectionRate = pct(counts.forwarded, reviewed)

  return (
    <div
      className={`relative min-w-0 rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6 ${analysis ? 'min-h-[36rem]' : ''}`}
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="min-w-0">
          <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">News monitoring</h1>
          <p className="mt-1 text-[13px] text-[#8E8E93] [overflow-wrap:anywhere]">
            {prettyDay(date)} · {shown.length}{' '}
            {shown.length === 1 ? 'story' : 'stories'}
          </p>
        </header>

        {/* Date controls + filters */}
        <section className={`${PANEL} space-y-2 p-2.5 sm:p-3`} aria-label="Filters">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={BTN} onClick={() => setDate(shiftDay(date, -1))} aria-label="Previous day">
              <ChevronLeft size={14} /> <span className="hidden sm:inline">Previous day</span>
            </button>

            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:flex-none">
              <Calendar size={14} className="shrink-0 text-[#C8102E]" />
              <input
                type="date" value={date} max={today} aria-label="Date"
                onChange={e => e.target.value && setDate(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
              />
            </label>

            {date !== today && (
              <button type="button" className={BTN} onClick={() => setDate(shiftDay(date, 1))} aria-label="Next day">
                <span className="hidden sm:inline">Next</span> <ChevronRight size={14} />
              </button>
            )}
            <button type="button" className={BTN} disabled={date === today} onClick={() => setDate(today)}>
              Today
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className={`${BOX} flex-1 sm:min-w-[18rem] sm:flex-none`}>
              <Search size={14} className="shrink-0 text-[#8E8E93]" />
              <input
                type="search" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search title, sender, elaborator, editor" aria-label="Search stories"
                className={INPUT}
              />
            </label>

            {/* Department wise analysis dropdown */}
            <div ref={menuRef} className="relative">
              <button
                type="button" aria-haspopup="dialog" aria-expanded={analysis}
                onClick={() => setAnalysis(a => !a)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition active:scale-95 ${FOCUS} ${
                  analysis
                    ? 'bg-gradient-to-b from-[#E0183A] to-[#B30E29] text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)]'
                    : 'bg-[#F2F2F7] text-[#1C1C1E] hover:bg-[#E9E9EF]'
                }`}
              >
                <BarChart3 size={14} className={analysis ? '' : 'text-[#0A84FF]'} /> Department wise analysis
                <ChevronDown size={14} className={`transition-transform ${analysis ? 'rotate-180' : ''}`} />
              </button>

              {analysis && (
                <div
                  role="dialog" aria-label="Department wise analysis"
                  className="absolute left-0 top-full z-30 mt-2 w-[22rem] max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-[20px] border border-black/[0.06] bg-white shadow-[0_4px_10px_rgba(0,0,0,0.06),0_24px_56px_-12px_rgba(0,0,0,0.35)]"
                >
                  <>
                      <div className="flex items-center gap-2 px-3 pb-2 pt-3">
                        <button
                          type="button" onClick={() => setDate(shiftDay(date, -1))} aria-label="Previous day"
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#3A3A3C] transition hover:bg-[#E9E9EF] active:scale-95 ${FOCUS}`}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <div className="min-w-0 flex-1 text-center">
                          <p className="truncate text-[13px] font-bold tracking-[-0.01em] text-[#1C1C1E]">{prettyDay(date)}</p>
                          <p className="text-[11px] text-[#8E8E93]">{totalDay} {totalDay === 1 ? 'story' : 'stories'}</p>
                        </div>
                        <button
                          type="button" onClick={() => setDate(shiftDay(date, 1))} disabled={date === today} aria-label="Next day"
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#3A3A3C] transition hover:bg-[#E9E9EF] active:scale-95 disabled:opacity-40 disabled:hover:bg-[#F2F2F7] ${FOCUS}`}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      <div className="px-3 pb-2">
                        <label className={`${BOX} w-full`}>
                          <select
                            value={dept} onChange={e => setDept(e.target.value)} aria-label="Department"
                            className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
                          >
                            <option value="" className="bg-white text-[#1C1C1E]">All departments</option>
                            {dept && !deptOptions.includes(dept) && <option value={dept} className="bg-white text-[#1C1C1E]">{dept}</option>}
                            {deptOptions.map(d => <option key={d} value={d} className="bg-white text-[#1C1C1E]">{d}</option>)}
                          </select>
                        </label>
                      </div>

                      <div className="max-h-[60vh] space-y-0.5 overflow-y-auto border-t border-black/[0.06] p-1.5">
                        {CARDS.map(([key, label, Icon, color]) => (
                          <CompactRow key={key} label={label} icon={Icon} color={color} value={counts[key]} active={pick === key} onClick={() => { setPick(p => (p === key ? null : key)); setAnalysis(false) }} />
                        ))}
                        {MINIS.map(([key, label, , Icon, color]) => (
                          <CompactRow
                            key={key} label={label} icon={Icon} color={color}
                            value={key === 'reviewed' ? (reviewed ? `${selectionRate}%` : '—') : counts[key]}
                            active={pick === key} onClick={() => { setPick(p => (p === key ? null : key)); setAnalysis(false) }}
                          />
                        ))}
                      </div>
                  </>
                </div>
              )}
            </div>

          </div>
        </section>

        {/* Stories */}
        <section className={`${PANEL} overflow-hidden`} aria-label="Stories">
          <div className="flex items-center gap-2.5 px-4 py-3.5">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-white"
              style={{
                background: 'linear-gradient(160deg, #5856D6, #5856D6cc)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px #5856D640',
              }}
            >
              <Radio size={16} strokeWidth={2.2} />
            </span>
            <h2 className="min-w-0 truncate text-[17px] font-bold tracking-[-0.02em] text-[#1C1C1E]">Stories</h2>
            <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{shown.length}</span>
            {shown.length > 0 && <span className="ml-auto hidden text-[12px] text-[#8E8E93] sm:block">Tap a story for details</span>}
          </div>

          {shown.length === 0 ? (
            <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Search size={18} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No stories match</p>
              <p className="text-[13px] text-[#8E8E93]">Try another date or search.</p>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-black/[0.06]">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="bg-[#FAFAFC] text-[11px] font-semibold text-[#8E8E93]">
                    <th className="px-4 py-2.5 font-semibold">Story</th>
                    <th className="px-3 py-2.5 font-semibold">Sent by</th>
                    <th className="px-3 py-2.5 font-semibold">With now</th>
                    <th className="px-3 py-2.5 font-semibold">Time in stage</th>
                    <th className="px-3 py-2.5 font-semibold">Started</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                  {shown.map(r => {
                    const open = openId === r.id
                    const b = r._breaking
                    return (
                      <Fragment key={r.id}>
                        <tr
                          onClick={() => setOpenId(open ? null : r.id)}
                          className={`group cursor-pointer transition ${open ? 'bg-[#F7F7FA]' : 'hover:bg-[#F7F7FA]'}`}
                        >
                          <td className={`max-w-[20rem] px-4 py-3.5 ${b ? 'shadow-[inset_3px_0_0_#C8102E]' : ''}`}>
                            <p className="truncate text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E]" title={r.title}>
                              {r.title || 'Untitled story'}
                            </p>
                            {r.newsType && (
                              b ? (
                                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#C8102E]/10 px-2 py-0.5 text-[10px] font-bold text-[#C8102E]">
                                  <Zap size={9} /> {r.newsType}
                                </span>
                              ) : (
                                <p className="mt-0.5 text-[11px] font-medium text-[#8E8E93]">{r.newsType}</p>
                              )
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="flex items-center gap-2">
                              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[11px] font-bold uppercase text-[#6C6C70]">
                                {(r.employee || '?').trim().charAt(0)}
                              </span>
                              <span className="truncate text-[13px] text-[#1C1C1E]">{r.employee || '—'}</span>
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-[13px] text-[#3A3A3C]">{r._holder}</td>
                          <td className={`px-3 py-3.5 text-[13px] tabular-nums ${r._delayed ? 'font-semibold text-[#C8102E]' : 'text-[#3A3A3C]'}`}>
                            {r._waiting == null ? '—' : `${formatDuration(r._waiting)}${r._delayed ? ' ⚠' : ''}`}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-[13px] tabular-nums text-[#3A3A3C]">{formatDateTime(r._started)}</td>
                          <td className="px-3 py-3.5"><Badge status={r._status} /></td>
                          <td className="px-3">
                            <span className={`grid h-7 w-7 place-items-center rounded-full transition ${open ? 'bg-[#FDECEE] text-[#C8102E]' : 'bg-[#F2F2F7] text-[#8E8E93] group-hover:bg-[#E9E9EF]'}`}>
                              <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                            </span>
                          </td>
                        </tr>
                        {open && (
                          <tr className="bg-[#FAFAFC]">
                            <td colSpan={7} className="p-0">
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
        </section>
      </div>
    </div>
  )
}