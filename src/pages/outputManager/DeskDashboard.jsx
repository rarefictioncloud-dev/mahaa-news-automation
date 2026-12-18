import { useEffect, useState } from 'react'
import { Bell, Inbox, Loader2, UserCheck } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import NewsCard from '../../components/news/NewsCard'
import { subscribeUnassigned, subscribeDeskTeam, assignStory } from '../../services/desk'
import { DESK_DEPT, EDIT_DEPT } from '../../utils/constants'

const select = 'mt-1 w-full rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-brand'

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
    <form onSubmit={submit} className="w-full space-y-3 border-t border-neutral-100 pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">Elaborate (output team)
          <select required value={elab} onChange={e => setElab(e.target.value)} className={select}>
            <option value="">Select a person</option>
            {output.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Edit (editor team)
          <select required value={edit} onChange={e => setEdit(e.target.value)} className={select}>
            <option value="">Select a person</option>
            {editors.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-brand">{error}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-900 py-2.5 font-medium text-white transition active:scale-[0.98] disabled:opacity-50">
        {busy ? <Loader2 size={18} className="animate-spin" /> : <UserCheck size={18} />}Assign story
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
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#e11212] via-brand to-[#5a0000] p-6 text-white shadow-xl shadow-red-900/20 md:p-8">
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <p className="flex items-center gap-2 text-sm text-white/80"><Bell size={16} /> News desk</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">Hello, {first}</h1>
        <p className="mt-2 text-white/80">
          {items.length ? `${items.length} new ${items.length === 1 ? 'story needs' : 'stories need'} an elaborator and an editor.` : 'No stories are waiting for assignment.'}
        </p>
      </section>

      {error && <p role="alert" className="text-brand">{error}</p>}
      {!!items.length && (!output.length || !editors.length) && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {!output.length && 'There are no active employees in News Desk. '}
          {!editors.length && 'There are no active employees in Editing; the Chairman can add them from Team. '}
          You can assign once both lists have someone.
        </p>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">Awaiting assignment</h2>
        {!sorted.length && (
          <div className="card flex flex-col items-center gap-2 py-14 text-center text-neutral-400">
            <Inbox size={28} /><p>Stories approved by the Input Manager appear here instantly.</p>
          </div>
        )}
        <div className="grid gap-4 xl:grid-cols-2">
          {sorted.map(n => (
            <NewsCard key={n.id} item={n}>
              <AssignBox item={n} output={output} editors={editors} user={user} />
            </NewsCard>
          ))}
        </div>
      </section>
    </div>
  )
}