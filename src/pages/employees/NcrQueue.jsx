import { useEffect, useState } from 'react'
import { Tv, Radio, Zap, CheckCircle2, Film, Clock, AlertTriangle } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { subscribeBroadcastBoard, markBroadcasted } from '../../services/broadcast'
import { videoUrl } from '../../utils/media'

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls)
   Brand red     #C8102E   (primary actions, selected, live)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'relative overflow-hidden rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN_RED = `inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-4 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${FOCUS}`
const BTN_WHITE = `inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-[#C8102E] ring-1 ring-[#C8102E]/40 shadow-[0_4px_12px_rgba(200,16,46,0.18)] transition hover:bg-[#FFF5F6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`

/* ---------- small pieces ---------- */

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

function StatCard({ label, value, icon, color }) {
  return (
    <div
      className="relative flex min-w-0 items-center gap-3.5 overflow-hidden rounded-[22px] border border-black/[0.05] p-3.5 shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]"
      style={{ background: `linear-gradient(155deg, ${color}12, #FFFFFF 55%)` }}
    >
      <IconTile icon={icon} color={color} size="h-11 w-11" iconSize={20} />
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold tracking-[-0.01em] text-[#3A3A3C] sm:text-[13px]" title={label}>{label}</span>
        <span className="mt-0.5 block text-[30px] font-bold leading-none tracking-[-0.045em] tabular-nums text-[#1C1C1E]">{value}</span>
      </span>
    </div>
  )
}

function PanelTitle({ icon, color, title, count }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <IconTile icon={icon} color={color} />
      <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{title}</h2>
      <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{count}</span>
    </div>
  )
}

export default function NcrQueue() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => subscribeBroadcastBoard(setItems, e => setError(e.message)), [])

  const ready = items.filter(n => n.destination === 'NCR' || (n.destination === 'On Air Prep' && n.broadcasterId === user.uid))
  const done = items.filter(n => n.destination === 'Broadcasted').slice(0, 10)
  const breakingCount = ready.filter(n => n.newsType === 'Breaking News').length

  const mark = async n => {
    setBusy(n.id); setError('')
    try { await markBroadcasted(n, user) } catch (e) { setError(e.message) } finally { setBusy('') }
  }

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap sm:items-center">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#C8102E]">
              <Radio size={13} /> Broadcasting
            </p>
            <h1 className="mt-1 truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">NCR queue</h1>
            <p className="mt-1.5 text-[13px] text-[#8E8E93]">Finished text and edited video, ready to go on air.</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C8102E] px-2.5 py-1 text-[10px] font-bold tracking-wide text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
          </span>
        </header>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> <span className="[overflow-wrap:anywhere]">{error}</span>
          </p>
        )}

        {/* Stat cards */}
        <section aria-label="Overview" className="grid grid-cols-1 gap-2.5 min-[520px]:grid-cols-3 sm:gap-3">
          <StatCard label="Ready for air" value={ready.length} icon={Tv} color="#0A84FF" />
          <StatCard label="Breaking news" value={breakingCount} icon={Zap} color="#C8102E" />
          <StatCard label="Recently broadcast" value={done.length} icon={CheckCircle2} color="#30B158" />
        </section>

        {/* Ready for air */}
        <section aria-label="Ready for air">
          <PanelTitle icon={Radio} color="#C8102E" title="Ready for air" count={ready.length} />

          {!ready.length && (
            <div className={`${PANEL} flex flex-col items-center gap-1 px-4 py-10 text-center`}>
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Tv size={19} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">Nothing in the queue</p>
              <p className="max-w-xs text-[13px] text-[#8E8E93]">Stories appear here once text and video are both ready.</p>
            </div>
          )}

          <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            {ready.map(n => {
              const edited = videoUrl(n.editedVideo)
              const original = videoUrl(n.video)
              const breaking = n.newsType === 'Breaking News'
              const link = `inline-flex items-center gap-1.5 rounded-full bg-[#F2F2F7] px-3 py-1.5 text-[12px] font-semibold text-[#3A3A3C] transition hover:bg-[#E9E9EF] ${FOCUS}`
              return (
                <article
                  key={n.id}
                  className={`${PANEL} flex flex-col p-4 sm:p-5 ${breaking ? '!border-[#C8102E]/40 !bg-[#FFF5F6] ring-2 ring-[#C8102E]/15' : ''}`}
                >
                  <div className="relative flex items-start justify-between gap-2">
                    <h3 className="min-w-0 text-[17px] font-bold leading-snug tracking-[-0.025em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[18px]">{n.title}</h3>
                    {breaking && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C8102E] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-[0_2px_6px_rgba(200,16,46,0.3)]">
                        <Zap size={10} /> Breaking
                      </span>
                    )}
                  </div>

                  <p className="relative mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-[#3A3A3C] [overflow-wrap:anywhere] sm:text-[14px]">
                    {n.elaborated || n.details}
                  </p>

                  {(edited || original) && (
                    <div className="relative mt-3 flex flex-wrap gap-2">
                      {edited && <a href={edited} target="_blank" rel="noreferrer" className={link}><Film size={13} /> Edited video</a>}
                      {!edited && original && <a href={original} target="_blank" rel="noreferrer" className={link}><Film size={13} /> Original video</a>}
                    </div>
                  )}

                  <button
                    disabled={busy === n.id} onClick={() => mark(n)}
                    className={`relative mt-4 ${breaking ? BTN_WHITE : BTN_RED}`}
                  >
                    <Radio size={17} /> {busy === n.id ? 'Marking…' : 'Mark broadcast'}
                  </button>
                </article>
              )
            })}
          </div>
        </section>

        {/* Recently broadcast */}
        {done.length > 0 && (
          <section aria-label="Recently broadcast">
            <PanelTitle icon={CheckCircle2} color="#30B158" title="Recently broadcast" count={done.length} />
            <ul className={`${PANEL} divide-y divide-black/[0.06]`}>
              {done.map(n => (
                <li key={n.id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F7F7FA]">
                  <span className="h-8 w-1 shrink-0 rounded-full bg-[#30B158]" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1E] sm:text-[14px]" title={n.title}>{n.title}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#30B158]/[0.12] px-2.5 py-1 text-[11px] font-semibold text-[#1F8A41] sm:text-[12px]">
                    <Clock size={11} /> Broadcasted
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}