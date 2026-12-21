import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Inbox, Send, Ban, Clock, ChevronLeft, ChevronRight, ChevronRightCircle, Calendar, Activity, Timer,
  TrendingUp, Zap, Film, BarChart3, Layers, Radio, FileText, X,
} from 'lucide-react'
import useNews from '../../hooks/useNews'
import * as authHook from '../../hooks/useAuth'
import { toMillis } from '../../utils/dateFormatter'

// useAuth.js may export default or named; this handles both.
const useAuth = authHook.default ?? authHook.useAuth

// Where the two options open. Change these if your routes are different (see AppRoutes.jsx).
const ROUTES = {
  monitoring: '/chairman/monitoring',
  processing: '/chairman/processing',
}

/* ---------- date helpers ---------- */

// Local date as YYYY-MM-DD, the format a date input uses
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shift = (s, days) => {
  const d = new Date(`${s}T00:00:00`)
  d.setDate(d.getDate() + days)
  return ymd(d)
}
const startMs = s => new Date(`${s}T00:00:00`).getTime()
const endMs = s => new Date(`${s}T23:59:59.999`).getTime()
const longDate = s => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const dayName = s => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })
const dayNum = s => new Date(`${s}T00:00:00`).getDate()
const clock = ms => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
const hourLabel = h => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`

const created = n => toMillis(n.createdAt) ?? 0
const wasForwarded = n =>
  !!n.forwardedBy || (n.events || []).some(e => e.type === 'forwarded' || e.type === 'approved')
const isBreaking = n => /breaking/i.test(n.newsType || '')

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
}

function firstName(auth) {
  const p = auth?.profile || auth?.userData || auth?.userProfile || auth?.user || {}
  const raw = p.name || p.displayName || (p.email ? p.email.split('@')[0] : '')
  const first = String(raw || '').trim().split(/\s+/)[0]
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : ''
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls and tracks)
   Brand red     #C8102E   (headline accents, live, selected day, peak)
   System tints  blue #0A84FF · green #30B158 · orange #FF9F0A · purple #AF52DE · red #FF3B30
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN = `inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#F2F2F7] px-3 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F2F2F7] ${FOCUS}`
const PANEL = 'relative overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'

// key, label, icon, colour, test
const CARDS = [
  ['received', 'Total news at coordination', Inbox, '#0A84FF', () => true],
  ['forwarded', 'Forwarded to news desk', Send, '#30B158', wasForwarded],
  ['notSelected', 'Rejected by coordination', Ban, '#FF3B30', n => n.destination === 'Not Selected'],
  ['waiting', 'Waiting at coordination for review', Clock, '#FF9F0A', n => n.destination === 'Received'],
]

// Quick facts: key, label (card), list title, icon, colour, test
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

// Where stories are right now
const PIPELINE = [
  ['Received', 'Waiting for review', '#FF9F0A'],
  ['In Production', 'At news desk / editing', '#0A84FF'],
  ['NCR', 'Ready for broadcast', '#AF52DE'],
  ['Broadcasted', 'On air', '#30B158'],
  ['Not Selected', 'Rejected', '#FF3B30'],
]
const DEST_COLOR = Object.fromEntries(PIPELINE.map(([k, , c]) => [k, c]))

// title, description, icon, colour, route
const OPTIONS = [
  ['News monitoring', 'Follow every story across the newsroom, stage by stage.', Activity, '#0A84FF', ROUTES.monitoring],
  ['Processing time', 'See how long stories take at each stage.', Timer, '#AF52DE', ROUTES.processing],
]

/* ---------- small pieces ---------- */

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
      <span className="hidden items-center gap-1 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white min-[400px]:inline-flex">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
      </span>
      <div className="text-right leading-tight">
        <p className="text-[18px] font-semibold tabular-nums tracking-tight text-[#1C1C1E] sm:text-[22px]">{time}</p>
        <p className="text-[10px] font-medium text-[#8E8E93] sm:text-[11px]">{date}</p>
      </div>
    </div>
  )
}

// iOS app-icon style tile: coloured gradient, white glyph, soft coloured shadow
function IconTile({ icon: Icon, color, size = 'h-9 w-9', iconSize = 17 }) {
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

function PanelTitle({ icon, color, title, right }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3">
      <IconTile icon={icon} color={color} size="h-8 w-8" iconSize={15} />
      <h2 className="min-w-0 flex-1 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{title}</h2>
      {right}
    </div>
  )
}

function StatCard({ label, value, share, icon, color, note, active, onClick }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={active}
      className={`${PANEL} group isolate w-full cursor-pointer p-3.5 text-left transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_4px_8px_rgba(0,0,0,0.08),0_24px_48px_-12px_rgba(0,0,0,0.45)] active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none ${FOCUS} ${
        active ? '!border-[#C8102E] ring-2 ring-[#C8102E]/20' : 'hover:border-[color-mix(in_srgb,var(--c)_40%,transparent)]'
      }`}
      style={{ '--c': color }}
    >
      {/* hover: soft light sweep */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 -z-10 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-all duration-700 ease-out group-hover:left-[120%] group-hover:opacity-100"
      />
      <div className="flex items-start justify-between gap-2">
        <span className="origin-center transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-110 motion-reduce:transform-none">
          <IconTile icon={icon} color={color} />
        </span>
        <span className="text-[11px] font-semibold tabular-nums transition-transform duration-300 group-hover:scale-110" style={{ color }}>{share}%</span>
      </div>
      <p className="mt-3 text-[32px] font-bold leading-none tracking-[-0.045em] tabular-nums text-[#1C1C1E]">{value}</p>
      <p className="mt-1.5 truncate text-[12px] font-semibold text-[#3A3A3C]" title={label}>{label}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${share}%`, background: `linear-gradient(90deg, ${color}99, ${color})` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-[#8E8E93]">{note}</p>
    </button>
  )
}

function MiniStat({ label, value, icon: Icon, color, active, onClick }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={active}
      className={`group relative isolate flex w-full min-w-0 cursor-pointer items-center gap-2.5 overflow-hidden rounded-2xl border bg-white px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(20,20,40,0.04),0_6px_18px_rgba(20,20,40,0.05)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_3px_6px_rgba(0,0,0,0.08),0_16px_32px_-10px_rgba(0,0,0,0.4)] active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none ${FOCUS} ${
        active ? 'border-[#C8102E] ring-2 ring-[#C8102E]/20' : 'border-black/[0.05] hover:border-[color-mix(in_srgb,var(--c)_40%,transparent)]'
      }`}
      style={{ '--c': color }}
    >
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-300 ease-out group-hover:scale-110 group-hover:shadow-[0_6px_14px_-3px_rgba(0,0,0,0.35)] motion-reduce:transform-none"
        style={{ background: `${color}1A`, color }}
      >
        <Icon size={15} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-bold tabular-nums leading-tight tracking-[-0.02em] text-[#1C1C1E]">{value}</span>
        <span className="block truncate text-[11px] text-[#8E8E93]">{label}</span>
      </span>
    </button>
  )
}

// segments: [{ value, color }]
function Donut({ segments, centre, sub }) {
  const R = 40
  const C = 2 * Math.PI * R
  const total = segments.reduce((s, x) => s + x.value, 0)
  let offset = 0
  return (
    <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#F2F2F7" strokeWidth="10" />
        {total > 0 && segments.map((s, i) => {
          if (!s.value) return null
          const len = (s.value / total) * C
          const el = (
            <circle
              key={i} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="10" strokeLinecap="butt"
              strokeDasharray={`${Math.max(len - 1.5, 0)} ${C}`} strokeDashoffset={-offset}
            />
          )
          offset += len
          return el
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[24px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#1C1C1E] sm:text-[28px]">{centre}</p>
          <p className="mt-0.5 text-[10px] font-semibold text-[#8E8E93]">{sub}</p>
        </div>
      </div>
    </div>
  )
}

// one story row, shared by the card list and the latest stories list
function StoryRow({ n }) {
  const breaking = isBreaking(n)
  const dest = n.destination || 'Legacy'
  const color = DEST_COLOR[dest] || '#8E8E93'
  const source = n.source === 'Others' && n.sourceOther ? n.sourceOther : n.source
  return (
    <li className={`flex items-center gap-3 px-4 py-3 ${breaking ? 'bg-[#FF3B30]/[0.05]' : ''}`}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E]" title={n.title}>{n.title}</span>
        <span className="block truncate text-[12px] text-[#8E8E93]">
          {breaking && <span className="font-semibold text-[#FF3B30]">Breaking · </span>}
          {[source, n.employee || '—', clock(created(n))].filter(Boolean).join(' · ')}
        </span>
      </span>
      <span
        className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold"
        style={{ color, background: `${color}1A` }}
      >
        {dest}
      </span>
    </li>
  )
}

export default function ChairmanDashboard() {
  const news = useNews()
  const auth = useAuth ? useAuth() : null
  const name = firstName(auth) || 'there'

  const [day, setDay] = useState(() => ymd(new Date()))
  const [pick, setPick] = useState(null) // key of the clicked card, or null
  const pickedRef = useRef(null)

  const today = ymd(new Date())
  const isToday = day === today

  // An empty or future date is ignored, so the page always shows a real day up to today
  const changeDay = v => { if (v && v <= today) setDay(v) }

  // clicking the open card again closes its list
  const choose = key => setPick(p => (p === key ? null : key))

  // bring the list into view when a card is opened
  useEffect(() => {
    if (pick && pickedRef.current) pickedRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [pick])

  const stories = useMemo(() => {
    const lo = startMs(day)
    const hi = endMs(day)
    return (news || []).filter(n => created(n) >= lo && created(n) <= hi)
  }, [news, day])

  const counts = useMemo(
    () => Object.fromEntries(Object.entries(PICKS).map(([key, [, , , test]]) => [key, stories.filter(test).length])),
    [stories]
  )

  // last 7 days ending today, each with its story count (for the week strip)
  const week = useMemo(() => {
    const list = (news || [])
    return Array.from({ length: 7 }, (_, i) => {
      const d = shift(today, i - 6)
      const lo = startMs(d)
      const hi = endMs(d)
      return { d, count: list.filter(n => created(n) >= lo && created(n) <= hi).length }
    })
  }, [news, today])
  const weekMax = Math.max(1, ...week.map(w => w.count))

  // stories per hour of the selected day
  const hours = useMemo(() => {
    const arr = Array(24).fill(0)
    stories.forEach(n => { arr[new Date(created(n)).getHours()] += 1 })
    return arr
  }, [stories])
  const hourMax = Math.max(1, ...hours)
  const peak = hours.some(v => v > 0) ? hours.indexOf(Math.max(...hours)) : null

  // where stories are right now
  const pipeline = useMemo(
    () => PIPELINE.map(([key, text, color]) => ({
      key, text, color, count: stories.filter(n => n.destination === key).length,
    })),
    [stories]
  )

  const total = stories.length
  const reviewed = counts.forwarded + counts.notSelected
  const selectionRate = pct(counts.forwarded, reviewed)

  const recent = useMemo(
    () => [...stories].sort((a, b) => created(b) - created(a)).slice(0, 6),
    [stories]
  )

  // stories behind the clicked card (newest first)
  const picked = pick ? PICKS[pick] : null
  const pickedList = useMemo(
    () => (pick ? stories.filter(PICKS[pick][3]).sort((a, b) => created(b) - created(a)).slice(0, 200) : []),
    [stories, pick]
  )

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#C8102E]">
              <Radio size={13} /> Chairman’s desk
            </p>
            <h1 className="mt-1 truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">
              {greeting()}, {name}
            </h1>
            <p className="mt-1 text-[13px] text-[#8E8E93]">{isToday ? 'Today · ' : ''}{longDate(day)}</p>
          </div>
          <LiveClock />
        </header>

        {/* Date controls + compact week strip */}
        <section className={`${PANEL} p-2.5 sm:p-3`} aria-label="Choose a day">
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setDay(shift(day, -1))} className={BTN} aria-label="Previous day">
              <ChevronLeft size={14} /> <span className="hidden sm:inline">Previous</span>
            </button>

            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:flex-none">
              <Calendar size={14} className="shrink-0 text-[#C8102E]" />
              {/* text-base on phones stops iOS Safari zooming in; smaller from sm up */}
              <input
                type="date" value={day} max={today} aria-label="Date"
                onChange={e => changeDay(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
              />
            </label>

            {!isToday && (
              <button onClick={() => setDay(shift(day, 1))} className={BTN} aria-label="Next day">
                <span className="hidden sm:inline">Next</span> <ChevronRight size={14} />
              </button>
            )}
            <button onClick={() => setDay(today)} disabled={isToday} className={BTN}>Today</button>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1">
            {week.map(({ d, count }) => {
              const active = d === day
              return (
                <button
                  key={d} onClick={() => setDay(d)} aria-pressed={active} aria-label={`${longDate(d)}, ${count} stories`}
                  className={`flex min-w-0 flex-col items-center rounded-xl py-1.5 transition active:scale-95 ${FOCUS} ${
                    active
                      ? 'bg-gradient-to-b from-[#E0183A] to-[#B30E29] text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)]'
                      : 'bg-[#F2F2F7] text-[#1C1C1E] hover:bg-[#E9E9EF]'
                  }`}
                >
                  <span className={`text-[9px] font-semibold uppercase tracking-wide ${active ? 'text-white/80' : 'text-[#8E8E93]'}`}>{dayName(d)}</span>
                  <span className="text-[14px] font-bold leading-tight tabular-nums">{dayNum(d)}</span>
                  <span className={`mt-1 h-[3px] w-4 overflow-hidden rounded-full ${active ? 'bg-white/30' : 'bg-black/[0.08]'}`}>
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${count ? Math.max(25, (count / weekMax) * 100) : 0}%`, background: active ? '#fff' : '#0A84FF' }}
                    />
                  </span>
                  <span className={`mt-0.5 text-[9px] font-semibold tabular-nums ${active ? 'text-white/90' : 'text-[#8E8E93]'}`}>{count}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Stat cards (click one to see its stories) */}
        <section aria-label="Overview" className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {CARDS.map(([key, label, Icon, color]) => (
            <StatCard
              key={key} label={label} value={counts[key]} icon={Icon} color={color}
              share={key === 'received' ? (total ? 100 : 0) : pct(counts[key], total)}
              note={key === 'received' ? 'All stories that day' : `${pct(counts[key], total)}% of received`}
              active={pick === key} onClick={() => choose(key)}
            />
          ))}
        </section>

        {/* Quick facts (click one to see its stories) */}
        <section aria-label="Quick facts" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {MINIS.map(([key, label, , Icon, color]) => (
            <MiniStat
              key={key} label={label} icon={Icon} color={color}
              value={key === 'reviewed' ? (reviewed ? `${selectionRate}%` : '—') : counts[key]}
              active={pick === key} onClick={() => choose(key)}
            />
          ))}
        </section>

        {/* Stories behind the clicked card */}
        {picked && (
          <section ref={pickedRef} className={`${PANEL} scroll-mt-4`} aria-label={picked[0]}>
            <PanelTitle
              icon={picked[2]} color={picked[1]} title={picked[0]}
              right={(
                <>
                  <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{pickedList.length}</span>
                  <button
                    type="button" onClick={() => setPick(null)} aria-label="Close list"
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93] transition hover:bg-[#E9E9EF] hover:text-[#1C1C1E] ${FOCUS}`}
                  >
                    <X size={15} />
                  </button>
                </>
              )}
            />
            {!pickedList.length ? (
              <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
                <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                  <Inbox size={18} strokeWidth={1.8} />
                </span>
                <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No stories here</p>
                <p className="text-[13px] text-[#8E8E93]">Nothing in this group for {isToday ? 'today' : longDate(day)}.</p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {pickedList.map(n => <StoryRow key={n.id} n={n} />)}
              </ul>
            )}
          </section>
        )}

        {/* Charts */}
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          {/* Pipeline */}
          <section className={PANEL} aria-label="Where stories are now">
            <PanelTitle icon={Layers} color="#AF52DE" title="Where stories are now" />
            <div className="flex flex-wrap items-center gap-5 border-t border-black/[0.06] px-4 py-4">
              <Donut
                centre={total}
                sub={total === 1 ? 'story' : 'stories'}
                segments={pipeline.map(p => ({ value: p.count, color: p.color }))}
              />
              <ul className="min-w-[12rem] flex-1 space-y-2.5">
                {pipeline.map(p => (
                  <li key={p.key}>
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                        <span className="truncate font-semibold text-[#1C1C1E]">{p.key}</span>
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[#1C1C1E]">{p.count}</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-black/[0.06]">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct(p.count, total)}%`, background: p.color }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Hourly */}
          <section className={PANEL} aria-label="Stories by hour">
            <PanelTitle
              icon={BarChart3} color="#0A84FF" title="Stories by hour"
              right={peak != null && (
                <span className="rounded-full bg-[#FDECEE] px-2.5 py-0.5 text-[11px] font-semibold text-[#C8102E]">
                  Peak {hourLabel(peak)} · {hours[peak]}
                </span>
              )}
            />
            <div className="border-t border-black/[0.06] px-4 pb-4 pt-4">
              {total === 0 ? (
                <p className="grid h-32 place-items-center text-[13px] text-[#8E8E93]">No stories on this day.</p>
              ) : (
                <>
                  <div className="flex h-32 items-end gap-[3px] sm:gap-1" role="img" aria-label="Number of stories received in each hour">
                    {hours.map((v, h) => (
                      <div key={h} className="group relative flex h-full flex-1 items-end" title={`${hourLabel(h)}: ${v}`}>
                        <div
                          className="w-full rounded-t-[4px] transition-all duration-500"
                          style={{
                            height: v ? `${Math.max(8, (v / hourMax) * 100)}%` : '3px',
                            background: v
                              ? (h === peak ? 'linear-gradient(180deg, #E0183A, #C8102E)' : 'linear-gradient(180deg, #5AB0FF, #0A84FF)')
                              : '#F2F2F7',
                            boxShadow: h === peak ? '0 4px 10px rgba(200,16,46,0.3)' : 'none',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[10px] text-[#8E8E93] sm:text-[11px]">
                    <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Latest stories */}
        <section className={PANEL} aria-label="Latest stories">
          <PanelTitle
            icon={FileText} color="#FF9F0A" title="Latest stories"
            right={<span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{total}</span>}
          />
          {!recent.length ? (
            <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Inbox size={18} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No stories yet</p>
              <p className="text-[13px] text-[#8E8E93]">Pick another day to see its stories.</p>
            </div>
          ) : (
            <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
              {recent.map(n => <StoryRow key={n.id} n={n} />)}
            </ul>
          )}
        </section>

        {/* Options */}
        <section aria-label="More" className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
          {OPTIONS.map(([label, text, Icon, color, to]) => (
            <Link
              key={label} to={to}
              className={`group relative flex min-w-0 items-center gap-3.5 overflow-hidden rounded-[22px] border border-black/[0.05] bg-white p-4 shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)] transition active:scale-[0.98] ${FOCUS}`}
              style={{ background: `linear-gradient(155deg, ${color}10, #FFFFFF 55%)` }}
            >
              <IconTile icon={Icon} color={color} size="h-11 w-11" iconSize={20} />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{label}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-[#8E8E93]">{text}</span>
              </span>
              <ChevronRightCircle size={20} className="shrink-0 text-[#C7C7CC] transition group-hover:translate-x-0.5 group-hover:text-[#C8102E]" />
            </Link>
          ))}
        </section>
      </div>
    </div>
  )
}