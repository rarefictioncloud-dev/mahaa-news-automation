import { useEffect, useState } from 'react'
import { Bell, Inbox, Loader2, UserCheck, AlertCircle } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import NewsCard from '../../components/news/NewsCard'
import { subscribeUnassigned, subscribeDeskTeam, assignStory } from '../../services/desk'
import { DESK_DEPT, EDIT_DEPT } from '../../utils/constants'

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

// text-base on phones stops iOS Safari zooming into inputs; smaller from sm up
const select = 'mt-1.5 h-11 w-full rounded-full bg-[#F2F2F7] px-4 text-base font-normal text-[#1C1C1E] outline-none focus:ring-2 focus:ring-[#C8102E] sm:text-[14px]'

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

function AssignBox({ item, output, editors, user }) {
  const [elab, setElab] = useState('')
  const [edit, setEdit] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await assignStory(item, output.find(x => x.id === elab), editors.find(x => x.id === edit), user) }
    catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="w-full space-y-3 border-t border-black/[0.06] pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] font-semibold text-[#8E8E93]">Elaborate (output team)
          <select required value={elab} onChange={e => setElab(e.target.value)} className={select}>
            <option value="">Select a person</option>
            {output.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="block text-[13px] font-semibold text-[#8E8E93]">Edit (editor team)
          <select required value={edit} onChange={e => setEdit(e.target.value)} className={select}>
            <option value="">Select a person</option>
            {editors.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </p>
      )}
      <button
        disabled={busy}
        className={`inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-5 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 ${FOCUS}`}
      >
        {busy ? <Loader2 size={17} className="animate-spin" /> : <UserCheck size={17} />}Assign story
      </button>
    </form>
  )
}

export default function DeskDashboard() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [output, setOutput] = useState([])
  const [editors, setEditors] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = [
      subscribeUnassigned(setItems, onError),
      subscribeDeskTeam(DESK_DEPT, setOutput, onError),
      subscribeDeskTeam(EDIT_DEPT, setEditors, onError),
    ]
    return () => stops.forEach(stop => stop())
  }, [])

  const first = (user.name || 'there').split(' ')[0]
  const sorted = [...items].sort((a, b) => (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News'))

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className={`${PANEL} flex items-start gap-3.5 p-4 sm:items-center sm:p-5`} style={{ background: 'linear-gradient(155deg, #C8102E12, #FFFFFF 55%)' }}>
          <IconTile icon={Bell} color="#C8102E" size="h-11 w-11" iconSize={20} />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#C8102E]">News desk</p>
            <h1 className="mt-1 truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">Hello, {first}</h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#8E8E93] sm:text-[14px]">
              {items.length ? `${items.length} new ${items.length === 1 ? 'story needs' : 'stories need'} an elaborator and an editor.` : 'No stories are waiting for assignment.'}
            </p>
          </div>
        </header>

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </p>
        )}
        {!!items.length && (!output.length || !editors.length) && (
          <p className="flex items-start gap-2 rounded-2xl bg-[#FF9F0A]/12 px-3 py-2.5 text-[13px] font-medium text-[#B86E00]">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>
              {!output.length && 'There are no active employees in News Desk. '}
              {!editors.length && 'There are no active employees in Editing; the Chairman can add them from Team. '}
              You can assign once both lists have someone.
            </span>
          </p>
        )}

        <section aria-label="Awaiting assignment">
          <div className="mb-3 flex items-center gap-2.5">
            <IconTile icon={Inbox} color="#FF9F0A" />
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">Awaiting assignment</h2>
          </div>
          {!sorted.length && (
            <div className={`${PANEL} flex flex-col items-center gap-1 px-4 py-9 text-center`}>
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Inbox size={19} strokeWidth={1.8} />
              </span>
              <p className="max-w-xs text-[13px] text-[#8E8E93]">Stories approved by the Input Manager appear here instantly.</p>
            </div>
          )}
          <div className="grid gap-3 sm:gap-4 xl:grid-cols-2">
            {sorted.map(n => (
              <NewsCard key={n.id} item={n}>
                <AssignBox item={n} output={output} editors={editors} user={user} />
              </NewsCard>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}