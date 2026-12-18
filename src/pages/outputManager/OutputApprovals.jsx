import { useEffect, useState } from 'react'
import { Check, RotateCcw, Inbox } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import { subscribeOutputApprovals, decideOutput } from '../../services/desk'

export default function OutputApprovals() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => subscribeOutputApprovals(setItems, e => setError(e.message)), [])
  const act = (n, approve) => decideOutput(n, approve, user).catch(e => setError(e.message))
  const sorted = [...items].sort((a, b) => (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News'))

  return (
    <>
      <PageHeader title="Approvals" />
      {error && <p role="alert" className="mb-4 text-brand">{error}</p>}
      {!sorted.length && (
        <div className="card flex flex-col items-center gap-2 py-16 text-center text-neutral-400">
          <Inbox size={28} /><p>Elaborated stories from the news desk appear here.</p>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {sorted.map(n => (
          <article key={n.id} className="card">
            <div className="flex flex-wrap items-center gap-2">
              {n.newsType && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${n.newsType === 'Breaking News' ? 'bg-brand text-white' : 'bg-neutral-100'}`}>{n.newsType}</span>}
              <span className="text-xs text-neutral-400">Elaborated by {n.elaboratedByName}</span>
            </div>
            <h2 className="mt-2 text-lg font-semibold">{n.title}</h2>
            <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">Original brief</h3>
            <p className="mt-1 whitespace-pre-line text-sm text-neutral-600">{n.details}</p>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-400">Elaborated news</h3>
            <p className="mt-1 whitespace-pre-line rounded-2xl bg-neutral-50 p-3 text-sm">{n.elaborated}</p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => act(n, true)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-medium text-white transition active:scale-95"><Check size={18} />Approve</button>
              <button onClick={() => act(n, false)} className="flex items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 font-medium transition active:scale-95"><RotateCcw size={18} />Request changes</button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}