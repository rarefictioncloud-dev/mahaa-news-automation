import { useEffect, useMemo, useState } from 'react'
import {
  Inbox, Send, Ban, Clock, Film, Tv, CheckCircle2, ChevronLeft, ChevronRight, Calendar, Zap,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { subscribeAllNews } from '../../services/watch'
import { statusOf, isLegacy } from '../../utils/newsStatus'
import { toMillis } from '../../utils/dateFormatter'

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
const stamp = ms => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const created = n => toMillis(n.createdAt) ?? 0
const wasForwarded = n =>
  !!n.forwardedBy || (n.events || []).some(e => e.type === 'forwarded' || e.type === 'approved')
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–')

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
}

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
const BTN = `inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#F2F2F7] px-3 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F2F2F7] sm:px-3.5 ${FOCUS}`

// key, label, icon, colour, test
const CARDS = [
  ['received', 'Total news at coordination', Inbox, '#0A84FF', () => true],
  ['forwarded', 'Forwarded to news desk', Send, '#30B158', wasForwarded],
  ['notSelected', 'Rejected by coordination', Ban, '#8E8E93', n => n.destination === 'Not Selected'],
  ['waiting', 'Waiting at coordination for review', Clock, '#FF9F0A', n => n.destination === 'Received'],
  ['production', 'In production', Film, '#AF52DE', n => n.destination === 'In Production'],
  ['ncr', 'With NCR', Tv, '#FF6B35', n => n.destination === 'NCR'],
  ['broadcasted', 'Broadcasted', CheckCircle2, '#C8102E', n => n.destination === 'Broadcasted'],
]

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
        <p className="text-[17px] font-semibold tabular-nums tracking-tight text-[#1C1C1E] sm:text-xl">{time}</p>
        <p className="text-[10px] font-medium text-[#8E8E93] sm:text-[11px]">{date}</p>
      </div>
    </div>
  )
}

// show = list of card keys to display. Leave it out to show every card and the percentage box.
// title is still accepted so existing pages keep working, but it is no longer displayed.
// eslint-disable-next-line no-unused-vars
export default function FlowWatch({ title = 'Newsroom overview', show }) {
  const { user } = useAuth()
  const [all, setAll] = useState([])
  const [error, setError] = useState('')
  const [day, setDay] = useState(() => ymd(new Date()))

  const cards = show ? CARDS.filter(c => show.includes(c[0])) : CARDS
  const [pick, setPick] = useState(cards[0][0])

  useEffect(() => subscribeAllNews(setAll, e => setError(e.message)), [])

  const today = ymd(new Date())
  const isToday = day === today

  // An empty or future date is ignored, so the page always shows a real day up to today
  const changeDay = v => { if (v && v <= today) setDay(v) }

  const stories = useMemo(() => {
    const lo = startMs(day)
    const hi = endMs(day)
    return all.filter(n => created(n) >= lo && created(n) <= hi)
  }, [all, day])

  const counts = useMemo(
    () => Object.fromEntries(CARDS.map(([key, , , , test]) => [key, stories.filter(test).length])),
    [stories]
  )
  const legacy = stories.filter(isLegacy).length
  const picked = cards.find(c => c[0] === pick) || cards[0]
  const PickedIcon = picked[2]
  const list = stories.filter(picked[4]).sort((a, b) => created(b) - created(a)).slice(0, 200)
  const first = (user.name || 'there').split(' ')[0]

  const summary = [
    `${counts.received} received`,
    `${counts.forwarded} forwarded`,
    `${counts.notSelected} not selected`,
    ...(!show || show.includes('broadcasted') ? [`${counts.broadcasted} broadcasted`] : []),
  ].join(' · ')

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#C8102E]">Welcome back</p>
            <h1 className="mt-1 truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">
              {greeting()}, {first}
            </h1>
            <p className="mt-1.5 text-[13px] text-[#8E8E93] [overflow-wrap:anywhere]">{summary}</p>
          </div>
          <LiveClock />
        </header>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">{error}</p>
        )}

        {/* Date controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button onClick={() => setDay(shift(day, -1))} className={BTN} aria-label="Previous day">
            <ChevronLeft size={14} /> <span className="hidden sm:inline">Previous</span>
          </button>

          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:flex-none">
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
          <button onClick={() => setDay(today)} disabled={isToday} className={BTN}>
            Today
          </button>
          <p className="w-full text-[12px] text-[#8E8E93] sm:ml-1 sm:w-auto">{longDate(day)}</p>
        </div>

        {/* Stat cards */}
        <section aria-label="Overview" className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map(([key, label, Icon, color]) => {
            const active = picked[0] === key
            return (
              <button
                key={key} onClick={() => setPick(key)} aria-pressed={active}
                className={`group relative flex min-w-0 items-center gap-3 overflow-hidden rounded-[22px] border p-3 text-left shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)] transition active:scale-[0.99] sm:p-3.5 ${FOCUS} ${
                  active ? 'border-[#C8102E] ring-2 ring-[#C8102E]/20' : 'border-black/[0.05]'
                }`}
                style={{ background: `linear-gradient(155deg, ${color}12, #FFFFFF 55%)` }}
              >
                <IconTile icon={Icon} color={color} size="h-10 w-10 sm:h-11 sm:w-11" iconSize={19} />
                <span className="relative min-w-0 flex-1">
                  <span className="block text-[26px] font-bold leading-none tracking-[-0.045em] tabular-nums text-[#1C1C1E] sm:text-[30px]">{counts[key]}</span>
                  <span className="mt-1 block truncate text-[11px] font-semibold text-[#3A3A3C] sm:text-[12px]" title={label}>{label}</span>
                </span>
              </button>
            )
          })}

          {!show && (
            <div className={`${PANEL} grid grid-cols-2 gap-3 p-3 sm:p-3.5 min-[480px]:col-span-2 lg:col-span-1`}>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[#8E8E93] sm:text-[12px]">Forwarded of received</p>
                <p className="mt-1 text-[24px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#1C1C1E]">{pct(counts.forwarded, counts.received)}</p>
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[#8E8E93] sm:text-[12px]">Broadcast of forwarded</p>
                <p className="mt-1 text-[24px] font-bold leading-none tracking-[-0.04em] tabular-nums text-[#1C1C1E]">{pct(counts.broadcasted, counts.forwarded)}</p>
              </div>
            </div>
          )}
        </section>

        {legacy > 0 && (
          <p className="text-[12px] text-[#8E8E93]">
            {legacy} of these are older stories from the approval workflow. They count as received, and as forwarded if they were approved.
          </p>
        )}

        {/* Story list */}
        <section className={`${PANEL} overflow-hidden`} aria-label={`${picked[1]} stories`}>
          <div className="flex items-center gap-2.5 p-3">
            <IconTile icon={PickedIcon} color={picked[3]} />
            <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{picked[1]}</h2>
            <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{list.length}</span>
          </div>

          {!list.length ? (
            <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-9 text-center">
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Inbox size={19} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No stories here</p>
              <p className="text-[13px] text-[#8E8E93]">Nothing in this group for this date.</p>
            </div>
          ) : (
            <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
              {list.map(n => {
                const s = statusOf(n)
                const breaking = /breaking/i.test(n.newsType || '')
                const meta = [
                  n.source,
                  n.employee,
                  stamp(created(n)),
                  n.forwardedByName ? `forwarded by ${n.forwardedByName}` : '',
                  n.destination === 'Not Selected' && n.reviewedByName ? `not selected by ${n.reviewedByName}` : '',
                ].filter(Boolean)
                return (
                  <li
                    key={n.id}
                    className={`px-4 py-3 transition ${breaking ? 'bg-[#FFF5F6] hover:bg-[#FDECEE]' : 'hover:bg-[#F7F7FA]'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
                        {breaking && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-[0_2px_6px_rgba(200,16,46,0.3)]">
                            <Zap size={10} /> Breaking
                          </span>
                        )}
                        <p className="min-w-0 text-[13px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px]">{n.title}</p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-semibold text-[#3A3A3C] sm:text-[12px]">
                        {s.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#8E8E93] [overflow-wrap:anywhere] sm:text-[12px]">
                      {meta.join(' · ')}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}