import { useEffect, useMemo, useState } from 'react'
import {
  Inbox, PenLine, Film, Upload, Loader2, Zap, AlertCircle, Newspaper, Search, Calendar, Eye, X,
  ChevronRight, Clock, CheckCheck, MessageCircle, Share2, Server, Mic, MoreHorizontal,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import VideoField from '../../components/common/VideoField'
import { subscribeProduction, subscribeMyDesk, claimText, claimVideo, submitText, submitEditedVideo } from '../../services/desk'
import { uploadFile } from '../../services/cloudinary'
import { DESK_DEPT } from '../../utils/constants'

/* ---------- helpers ---------- */

const breakingFirst = (a, b) => (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News')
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
// The text the person wrote. If your submitText saves it under another field name, add that name here.
const writtenOf = n => n.finalText || n.airText || n.elaborated || n.text || n.script || ''

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls)
   Brand red     #C8102E   (primary actions, selected tab, breaking)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN_GLASS = `inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F2F2F7] px-4 text-[14px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`
const BTN_RED = `inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-4 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${FOCUS}`
const BTN_GREEN = `inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#30B158]/15 font-semibold text-[#1F8A41] transition hover:bg-[#30B158]/25 active:scale-95 disabled:opacity-50 ${FOCUS}`
const TEXTAREA = 'w-full resize-y rounded-2xl bg-[#F2F2F7] px-3.5 py-3 text-base font-normal leading-relaxed text-[#1C1C1E] outline-none ring-1 ring-transparent transition placeholder:text-[#8E8E93] focus:bg-white focus:ring-2 focus:ring-[#C8102E] sm:text-[14px]'

// [tint, icon, text colour]
const SOURCES = {
  whatsapp: ['#25D366', MessageCircle, '#1A9E4C'],
  dts: ['#AF52DE', Share2, '#8E3DBF'],
  ftp: ['#0A84FF', Server, '#0A6FD6'],
  'field reporter': ['#FF9F0A', Mic, '#B86E00'],
}

// compact = small row button; otherwise the larger modal button
const btnSize = compact =>
  compact ? 'h-9 flex-1 px-3 text-[12px] sm:text-[13px] xl:flex-none' : 'h-10 w-full px-4 text-[14px]'

/* ---------- small components ---------- */

// iOS app-icon style tile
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

function BreakingTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
      <Zap size={9} /> Breaking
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

function ErrorLine({ children }) {
  return (
    <p role="alert" className="flex items-center gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[12px] font-medium text-[#C8102E] sm:text-[13px]">
      <AlertCircle size={14} className="shrink-0" /> <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </p>
  )
}

// Video upload form: keeps its own file, progress and error. Used for first upload and for replacing.
function EditorWork({ n, user, label = 'Upload the edited video', submitLabel = 'Video is ready', onDone }) {
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true); setError('')
    try {
      const video = await uploadFile(file, { kind: 'video', folder: 'edited', onProgress: setProgress })
      await submitEditedVideo(n, video, user)
      setFile(null)
      onDone?.()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false); setProgress(null)
  }

  return (
    <div className="space-y-2.5">
      <VideoField
        id={`edited-${n.id}`} label={label}
        file={file} onFile={setFile} progress={progress} error={fileError} onError={setFileError}
      />
      {error && <ErrorLine>{error}</ErrorLine>}
      {file && (
        <button disabled={busy} onClick={send} className={BTN_RED}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
          {busy ? 'Uploading…' : submitLabel}
        </button>
      )}
    </div>
  )
}

// mode: 'waiting' (take it), 'work' (write / upload), 'done' (view what you wrote, then edit)
function DetailsModal({
  story, mode, isText, busy, draft, onDraft, user, error,
  onTake, onSubmitText, onSaveEdit, onClose,
}) {
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const src = videoSrc(story.video)
  const editedSrc = videoSrc(story.editedVideo)
  const created = toMs(story.createdAt)
  const breaking = story.newsType === 'Breaking News'
  const written = writtenOf(story)
  const title = mode === 'work' ? 'Your work' : mode === 'done' ? 'Finished story' : 'News details'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{ fontFamily: FONT }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-black/[0.05] bg-white text-[#1C1C1E] shadow-[0_24px_64px_rgba(20,20,40,0.25)] sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={Newspaper} color="#C8102E" />
            <span className="truncate text-[16px] font-bold tracking-[-0.02em]">{title}</span>
          </div>
          <button onClick={onClose} aria-label="Close" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93] transition hover:bg-[#E9E9EF] hover:text-[#1C1C1E] ${FOCUS}`}>
            <X size={16} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          <div>
            <h2 className="text-[19px] font-bold leading-tight tracking-[-0.025em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[22px]">{story.title}</h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
              {breaking && <BreakingTag />}
              <SourceChip name={sourceOf(story)} />
              {story.newsType && !breaking && (
                <span className="rounded-full bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-medium text-[#3A3A3C] sm:text-[12px]">{story.newsType}</span>
              )}
              {created > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] sm:text-[12px]">
                  <Clock size={12} /> Sent: {sentLabel(created)}
                </span>
              )}
            </div>
            {story.employee && <p className="mt-2 text-[12px] text-[#8E8E93]">By {story.employee}</p>}
          </div>

          <div className="h-px bg-black/[0.06]" />

          <div className={`grid gap-4 ${src && isText ? 'md:grid-cols-[1.25fr_1fr]' : ''}`}>
            {src && (
              <div className="min-w-0">
                <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-[#8E8E93]"><Film size={13} /> Original video</p>
                <video src={src} controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black object-cover ring-1 ring-black/[0.06]" />
              </div>
            )}
            {isText && (
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-[#8E8E93]">Description</h3>
                {story.details
                  ? <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed text-[#3A3A3C] [overflow-wrap:anywhere]">{story.details}</p>
                  : <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[#8E8E93]"><Film size={14} /> No description added.</p>}
              </div>
            )}
          </div>

          {/* write / upload (first time) */}
          {mode === 'work' && (
            <>
              <div className="h-px bg-black/[0.06]" />
              {isText ? (
                <div className="space-y-2.5">
                  <label className="block text-[12px] font-semibold text-[#3A3A3C]">Final text for air
                    {/* text-base on phones stops iOS Safari zooming into inputs; smaller from sm up */}
                    <textarea
                      rows={8} value={draft} placeholder="Write the final text for air"
                      onChange={e => onDraft(e.target.value)}
                      className={`mt-1 ${TEXTAREA}`}
                    />
                  </label>
                  {error && <ErrorLine>{error}</ErrorLine>}
                  <button disabled={busy || !draft.trim()} onClick={onSubmitText} className={BTN_RED}>
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <PenLine size={15} />} Text is ready
                  </button>
                </div>
              ) : (
                <EditorWork n={story} user={user} />
              )}
            </>
          )}

          {/* finished: view what was written, then edit */}
          {mode === 'done' && (
            <>
              <div className="h-px bg-black/[0.06]" />
              {isText ? (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1C1C1E]">
                    <CheckCheck size={14} className="text-[#30B158]" /> What you wrote
                  </h3>
                  {editing ? (
                    <>
                      <textarea
                        rows={10} value={draft} aria-label="Edit final text for air"
                        onChange={e => onDraft(e.target.value)}
                        className={TEXTAREA}
                      />
                      {error && <ErrorLine>{error}</ErrorLine>}
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button disabled={busy} onClick={() => setEditing(false)} className={`${BTN_GLASS} sm:w-auto`}>Cancel</button>
                        <button
                          disabled={busy || !draft.trim()}
                          onClick={async () => { if (await onSaveEdit()) setEditing(false) }}
                          className={`${BTN_RED} sm:w-auto`}
                        >
                          {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCheck size={15} />} {busy ? 'Saving…' : 'Save changes'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {written
                        ? <p className="whitespace-pre-wrap rounded-2xl bg-[#F7F7FA] p-3.5 text-[14px] leading-relaxed text-[#1C1C1E] ring-1 ring-black/[0.05] [overflow-wrap:anywhere]">{written}</p>
                        : <p className="rounded-2xl bg-[#F7F7FA] p-3.5 text-[13px] text-[#8E8E93] ring-1 ring-black/[0.05]">The saved text could not be found on this story.</p>}
                      <button
                        onClick={() => { onDraft(written); setEditing(true) }}
                        className={`${BTN_GLASS} w-full sm:w-auto`}
                      >
                        <PenLine size={15} /> Edit text
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1C1C1E]">
                    <CheckCheck size={14} className="text-[#30B158]" /> Your edited video
                  </h3>
                  {editedSrc
                    ? <video src={editedSrc} controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black object-cover ring-1 ring-black/[0.06]" />
                    : <p className="rounded-2xl bg-[#F7F7FA] p-3.5 text-[13px] text-[#8E8E93] ring-1 ring-black/[0.05]">The edited video could not be found on this story.</p>}
                  <EditorWork n={story} user={user} label="Replace the edited video" submitLabel="Save new video" />
                </div>
              )}
            </>
          )}
        </div>

        {mode === 'waiting' && (
          <div
            className="flex flex-col gap-2 border-t border-black/[0.06] p-3.5 sm:flex-row sm:justify-end"
            style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
          >
            <button disabled={busy} onClick={onTake} className={`${BTN_GREEN} h-10 px-5 text-[14px]`}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : isText ? <PenLine size={15} /> : <Film size={15} />}
              {isText ? 'Take this story' : 'Take this video'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------- page ---------- */

export default function DeskQueue() {
  const { user } = useAuth()
  const isText = user.department === DESK_DEPT
  const [production, setProduction] = useState([])
  const [mine, setMine] = useState([])
  const [drafts, setDrafts] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState('waiting')
  const [view, setView] = useState(null)
  const [query, setQuery] = useState('')
  const [date, setDate] = useState('') // '' = every date, otherwise YYYY-MM-DD
  const [limit, setLimit] = useState(8)

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = [subscribeProduction(setProduction, onError), subscribeMyDesk(user.uid, setMine, onError)]
    return () => stops.forEach(stop => stop())
  }, [user.uid])

  const waiting = production.filter(n => (isText ? n.textStatus === 'Pending' : n.videoStatus === 'Pending'))
  const working = mine.filter(n => (isText
    ? n.elaboratorId === user.uid && n.textStatus === 'Claimed'
    : n.editorId === user.uid && n.videoStatus === 'Claimed'))
  const done = mine.filter(n => (isText
    ? n.elaboratorId === user.uid && n.textStatus === 'Ready'
    : n.editorId === user.uid && n.videoStatus === 'Ready'))

  const run = async (n, fn, after) => {
    setBusy(n.id); setError('')
    try { await fn(); after?.(); return true } catch (e) { setError(e.message); return false } finally { setBusy('') }
  }

  // Taking a story moves it to "Your work"
  const take = n => run(n, () => (isText ? claimText(n, user) : claimVideo(n, user)), () => { setView(null); setTab('work') })

  const tabs = [
    ['work', 'Your work', working.length],
    ['waiting', 'Waiting to be taken', waiting.length],
    ['done', 'Finished', done.length],
  ]
  const list = tab === 'work' ? working : tab === 'done' ? done : waiting

  // Breaking news first, then newest
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...list]
      .sort((a, b) => breakingFirst(a, b) || toMs(b.createdAt) - toMs(a.createdAt))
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

  const switchTab = key => { setTab(key); setLimit(8); setView(null); setError('') }
  const draftKey = s => (tab === 'done' ? `${s.id}:edit` : s.id)

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        <header>
          <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">
            {isText ? 'News desk queue' : 'Editing queue'}
          </h1>
          <p className="mt-1 max-w-3xl text-[13px] text-[#8E8E93]">
            {done.length} finished by you. Take a story, finish it, and it goes to NCR once text and video are both ready.
          </p>
        </header>

        {/* tabs: iOS segmented-style pills */}
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {tabs.map(([key, label, count]) => (
            <button
              key={key} onClick={() => switchTab(key)} aria-pressed={tab === key}
              className={`h-9 rounded-full px-3.5 text-[12px] font-semibold transition sm:text-[13px] ${FOCUS} ${
                tab === key
                  ? 'bg-gradient-to-b from-[#E0183A] to-[#B30E29] text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)]'
                  : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-[#E9E9EF]'
              }`}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        {error && !viewed && <ErrorLine>{error}</ErrorLine>}

        {/* queue */}
        <section className={`${PANEL} overflow-hidden`} aria-label="Desk queue">
          <div className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-2.5 lg:mr-1">
              <IconTile icon={Newspaper} color="#C8102E" />
              <h2 className="whitespace-nowrap text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">
                {tab === 'work' ? 'Your work' : tab === 'done' ? 'Finished' : isText ? 'News desk queue' : 'Editing queue'}
              </h2>
            </div>

            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E]">
              <Search size={14} className="shrink-0 text-[#8E8E93]" />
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
                  const breaking = s.newsType === 'Breaking News'
                  return (
                    <li key={s.id} className={`flex flex-col gap-2 px-4 py-3 transition xl:grid xl:items-center xl:gap-3 xl:py-2.5 ${grid} ${breaking ? 'bg-[#FF3B30]/[0.06] hover:bg-[#FF3B30]/10' : 'hover:bg-[#F7F7FA]'}`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                          {breaking && <BreakingTag />}
                          <p className="min-w-0 text-[13px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px] xl:line-clamp-2">{s.title}</p>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#8E8E93] sm:text-[12px] xl:hidden">
                          {[name, sentLabel(created)].filter(Boolean).join(' · ')}
                        </p>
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
                        {tab === 'waiting' && (
                          <button
                            disabled={isBusy} onClick={() => take(s)}
                            className={`${BTN_GREEN} ${btnSize(true)}`}
                          >
                            {isBusy ? <Loader2 size={14} className="animate-spin" /> : isText ? <PenLine size={14} /> : <Film size={14} />}
                            {isText ? 'Take this story' : 'Take this video'}
                          </button>
                        )}
                        {tab === 'work' && (
                          <button
                            onClick={() => setView(s.id)}
                            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.3)] transition hover:brightness-110 active:scale-95 ${FOCUS} ${btnSize(true)}`}
                          >
                            {isText ? <PenLine size={14} /> : <Upload size={14} />}
                            {isText ? 'Write text' : 'Upload video'}
                          </button>
                        )}
                        {tab === 'done' && (
                          <button
                            onClick={() => setView(s.id)}
                            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F2F2F7] font-semibold text-[#1C1C1E] transition hover:bg-[#E5E5EA] active:scale-95 ${FOCUS} ${btnSize(true)}`}
                          >
                            <PenLine size={14} /> View / Edit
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
                onClick={() => { setQuery(''); setDate('') }}
                className="mt-1 font-semibold text-[#C8102E] underline-offset-4 hover:underline"
              >
                Clear search and date
              </button>
            </Empty>
          ) : tab === 'work' ? (
            <Empty icon={Clock} title="Nothing taken yet">
              Stories you take from the waiting list appear here.
            </Empty>
          ) : tab === 'done' ? (
            <Empty icon={CheckCheck} title="Nothing finished yet">
              Stories you finish appear here, and you can view and edit what you submitted.
            </Empty>
          ) : (
            <Empty icon={Inbox} title="Nothing waiting">
              {isText ? 'Stories added by coordination appear here instantly.' : 'Headlines and videos added by coordination appear here instantly.'}
            </Empty>
          )}
        </section>
      </div>

      {viewed && (
        <DetailsModal
          key={`${viewed.id}-${tab}`}
          story={viewed} mode={tab} isText={isText} user={user} error={error}
          busy={busy === viewed.id}
          draft={drafts[draftKey(viewed)] || ''}
          onDraft={v => setDrafts(d => ({ ...d, [draftKey(viewed)]: v }))}
          onTake={() => take(viewed)}
          onSubmitText={() => run(viewed, () => submitText(viewed, (drafts[viewed.id] || '').trim(), user), () => setView(null))}
          onSaveEdit={() => run(viewed, () => submitText(viewed, (drafts[`${viewed.id}:edit`] || '').trim(), user))}
          onClose={() => { setView(null); setError('') }}
        />
      )}
    </div>
  )
}