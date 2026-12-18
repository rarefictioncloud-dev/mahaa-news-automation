import { useEffect, useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import { subscribePending, decide } from '../../services/approvals'

export default function InputApprovals(){
  const { user } = useAuth()
  const [items, setItems] = useState([]), [error, setError] = useState('')
  useEffect(() => subscribePending(user.uid, setItems, e => setError(e.message)), [user.uid])
  const act = (item, approve) => decide(item, approve).catch(e => setError(e.message))

  return <>
    <PageHeader title="Approvals"/>
    {error && <p role="alert" className="mb-4 text-brand">{error}</p>}
    {!items.length && <div className="card py-16 text-center text-neutral-400">Nothing is waiting for your approval.</div>}
    <div className="grid gap-4 lg:grid-cols-2">
      {items.map(n => (
        <article key={n.id} className="card">
          <h2 className="text-lg font-semibold">{n.title}</h2>
          <p className="text-sm text-neutral-500">Submitted by {n.employee} · {n.department}</p>
          <p className="mt-3 text-sm">{n.details}</p>
          <div className="mt-5 flex gap-2">
            <button onClick={() => act(n, true)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-medium text-white active:scale-95"><Check size={18}/>Approve</button>
            <button onClick={() => act(n, false)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-neutral-100 py-2.5 font-medium active:scale-95"><RotateCcw size={18}/>Request revision</button>
          </div>
        </article>
      ))}
    </div>
  </>
}