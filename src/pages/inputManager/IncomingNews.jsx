import { useEffect, useMemo, useState } from 'react'
import {
  Send, Ban, Inbox, RotateCcw, Search, Calendar, Eye, X, Film, Clock, ChevronRight,
  MessageCircle, Share2, Server, Mic, MoreHorizontal, Zap,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { subscribeIncoming, subscribeNotSelected, forwardStory, markNotSelected, resendStory } from '../../services/intake'

/* ---------- helpers ---------- */

const toMs = t => t?.toMillis?.() ?? (t?.seconds ? t.seconds * 1000 : t ? new Date(t).getTime() : 0)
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

// source chips: [tint, icon, text colour]
const SOURCES = {
  whatsapp: ['#25D366', MessageCircle, '#1A9E4C'],
  dts: ['#AF52DE', Share2, '#8E3DBF'],
  ftp: ['#0A84FF', Server, '#0A6FD6'],
  'field reporter': ['#FF9F0A', Mic, '#B86E00'],
}

/* ---------- small components ---------- */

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

function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-9 text-center">
      <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
        <Icon size={19} strokeWidth={1.8} />
      </span>
      <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">{title}</p>
      <p className="max-w-sm text-[13px] text-[#8E8E93]">{children}</p>
    </div>
  )
}

function BreakingTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-[0_2px_6px_rgba(200,16,46,0.3)]">
      <Zap size={10} /> Breaking
    </span>
  )
}

// compact = small row button; otherwise the larger modal button
const btnSize = compact =>
  compact ? 'h-9 flex-1 px-3 text-[12px] sm:text-[13px] xl:flex-none' : 'h-10 w-full px-5 text-[14px] sm:w-auto'

function ForwardButton({ n, busy, onClick, compact }) {
  const label = n.video ? 'Worth playing: News Desk + Editing' : 'Worth playing: News Desk'
  return (
    <button
      disabled={busy} onClick={onClick} title={label} aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 ${FOCUS} ${btnSize(compact)}`}
    >
      <Send size={14} /> {compact ? 'Worth playing' : label}
    </button>
  )
}

function RejectButton({ busy, onClick, compact }) {
  return (
    <button
      disabled={busy} onClick={onClick} title="Not selected" aria-label="Not selected"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F2F2F7] font-semibold text-[#3A3A3C] transition hover:bg-[#E9E9EF] active:scale-[0.98] disabled:opacity-50 ${FOCUS} ${btnSize(compact)}`}
    >
      <Ban size={14} /> Not selected
    </button>
  )
}

function ResendButton({ n, busy, onClick, compact }) {
  const label = n.video ? 'Resend to News Desk + Editing' : 'Resend to News Desk'
  return (
    <button
      disabled={busy} onClick={onClick} title={label} aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 ${FOCUS} ${btnSize(compact)}`}
    >
      <RotateCcw size={14} /> {compact ? 'Resend' : label}
    </button>
  )
}

function DetailsModal({ story, tab, busy, onForward, onReject, onResend, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const src = videoSrc(story.video)
  const created = toMs(story.createdAt)
  const sourceName = sourceOf(story)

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
            <IconTile icon={Inbox} color="#C8102E" />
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
              {story.newsType === 'Breaking News' && <BreakingTag />}
              <SourceChip name={sourceName} />
              {story.newsType && story.newsType !== 'Breaking News' && (
                <span className="rounded-full bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-medium text-[#3A3A3C] sm:text-[12px]">{story.newsType}</span>
              )}
              {created > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] sm:text-[12px]">
                  <Clock size={12} /> Sent: {sentLabel(created)}
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] text-[#8E8E93] sm:text-[12px]">
              {story.employee ? `By ${story.employee}` : ''}
              {tab === 'rejected' && story.reviewedByName ? ` · Marked Not selected by ${story.reviewedByName}` : ''}
            </p>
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
        </div>

        <div
          className="flex flex-col gap-2 border-t border-black/[0.06] p-3.5 sm:flex-row sm:justify-end"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          {tab === 'waiting' ? (
            <>
              <RejectButton busy={busy} onClick={onReject} />
              <ForwardButton n={story} busy={busy} onClick={onForward} />
            </>
          ) : (
            <ResendButton n={story} busy={busy} onClick={onResend} />
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- page ---------- */

export default function IncomingNews() {
  const { user } = useAuth()
  const [waiting, setWaiting] = useState([])
  const [rejected, setRejected] = useState([])
  const [tab, setTab] = useState('waiting')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [view, setView] = useState(null)
  const [query, setQuery] = useState('')
  const [date, setDate] = useState('') // '' = every date, otherwise YYYY-MM-DD
  const [limit, setLimit] = useState(8)

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = [subscribeIncoming(setWaiting, onError), subscribeNotSelected(setRejected, onError)]
    return () => stops.forEach(stop => stop())
  }, [])

  const act = async (n, fn) => {
    setBusy(n.id); setError('')
    try {
      await fn(n, user)
      setView(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const tabs = [['waiting', 'Waiting for decision', waiting.length], ['rejected', 'Not selected', rejected.length]]
  const list = tab === 'waiting' ? waiting : rejected

  // Breaking news first, then newest
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...list]
      .sort((a, b) => {
        const br = (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News')
        return br || toMs(b.createdAt) - toMs(a.createdAt)
      })
      .filter(s => {
        const ms = toMs(s.createdAt)
        if (date && !(ms && dayKey(ms) === date)) return false
        if (!q) return true
        return [s.title, sourceOf(s)].some(v => String(v || '').toLowerCase().includes(q))
      })
  }, [list, query, date])

  const shown = rows.slice(0, limit)
  const filtering = query || date
  const viewed = view ? list.find(s => s.id === view) : null
  // Table layout only from xl up (the sidebar eats width on md/lg); stacked cards below
  const grid = 'xl:grid-cols-[minmax(0,2fr)_130px_120px_300px]'

  const switchTab = key => { setTab(key); setLimit(8); setView(null) }

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        <header className="flex items-start gap-3">
          <IconTile icon={Inbox} color="#C8102E" size="h-11 w-11" iconSize={20} />
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">Incoming news</h1>
            <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-[#8E8E93]">
              Worth playing: text goes to the News Desk and video to Editing. Not worth playing: mark it Not selected. A Not selected story can be resent at any time.
            </p>
          </div>
        </header>

        {/* tabs: iOS segmented control */}
        <div className="flex w-full flex-wrap gap-1 rounded-full bg-[#F2F2F7] p-1 sm:w-fit">
          {tabs.map(([key, label, count]) => (
            <button
              key={key} onClick={() => switchTab(key)} aria-pressed={tab === key}
              className={`h-9 flex-1 rounded-full px-3.5 text-[12px] font-semibold transition sm:flex-none sm:px-4 sm:text-[13px] ${FOCUS} ${
                tab === key
                  ? 'bg-white text-[#C8102E] shadow-[0_1px_2px_rgba(20,20,40,0.08),0_3px_8px_rgba(20,20,40,0.08)]'
                  : 'text-[#8E8E93] hover:text-[#1C1C1E]'
              }`}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">{error}</p>
        )}

        {/* queue */}
        <section className={`${PANEL} overflow-hidden`} aria-label="Incoming news queue">
          <div className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-2.5 lg:mr-1">
              <IconTile icon={Inbox} color="#C8102E" />
              <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{tab === 'waiting' ? 'Incoming queue' : 'Not selected'}</h2>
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
                  const isBusy = busy === s.id
                  return (
                    <li key={s.id} className={`flex flex-col gap-2.5 px-4 py-3 transition hover:bg-[#F7F7FA] xl:grid xl:items-center xl:gap-3 xl:py-2.5 ${grid}`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                          {s.newsType === 'Breaking News' && <BreakingTag />}
                          <p className="min-w-0 text-[13px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px] xl:line-clamp-2">{s.title}</p>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#8E8E93] sm:text-[12px] xl:hidden">
                          {[name, sentLabel(created)].filter(Boolean).join(' · ')}
                        </p>
                        {tab === 'rejected' && s.reviewedByName && (
                          <p className="mt-0.5 text-[11px] text-[#8E8E93] sm:text-[12px]">Marked Not selected by {s.reviewedByName}</p>
                        )}
                      </div>
                      <div className="hidden min-w-0 xl:block"><SourceChip name={name} /></div>
                      <span className="hidden text-[13px] tabular-nums text-[#3A3A3C] xl:block">{sentLabel(created)}</span>
                      <div className="flex items-center gap-1.5 xl:justify-end">
                        <button
                          onClick={() => setView(s.id)} aria-label={`View ${s.title}`} title="View"
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#3A3A3C] transition hover:bg-[#E5E5EA] active:scale-95 ${FOCUS}`}
                        >
                          <Eye size={15} />
                        </button>
                        {tab === 'waiting' ? (
                          <>
                            <ForwardButton n={s} busy={isBusy} compact onClick={() => act(s, forwardStory)} />
                            <RejectButton busy={isBusy} compact onClick={() => act(s, markNotSelected)} />
                          </>
                        ) : (
                          <ResendButton n={s} busy={isBusy} compact onClick={() => act(s, resendStory)} />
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
                onClick={() => { setQuery(''); setDate('') }}
                className="mt-1 font-semibold text-[#C8102E] underline-offset-4 hover:underline"
              >
                Clear search and date
              </button>
            </Empty>
          ) : tab === 'waiting' ? (
            <Empty icon={Inbox} title="Nothing waiting">
              News from WhatsApp, DTS and field reporters appears here instantly.
            </Empty>
          ) : (
            <Empty icon={Ban} title="Nothing here">
              Stories marked Not selected appear here for the whole coordination team.
            </Empty>
          )}
        </section>
      </div>

      {viewed && (
        <DetailsModal
          story={viewed} tab={tab} busy={busy === viewed.id}
          onForward={() => act(viewed, forwardStory)}
          onReject={() => act(viewed, markNotSelected)}
          onResend={() => act(viewed, resendStory)}
          onClose={() => setView(null)}
        />
      )}
    </div>
  )
}