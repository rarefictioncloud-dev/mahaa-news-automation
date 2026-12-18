import { useState } from 'react'
import { Send, Loader2 } from 'lucide-react'

const input = 'mt-1 w-full rounded-xl bg-slate-100 px-4 py-3 outline-none focus:ring-2 focus:ring-brand'

export default function NewsAssignmentForm({ employees, onSubmit }){
  const [form, setForm] = useState({ title:'', details:'', assigneeId:'' })
  const [busy, setBusy] = useState(false), [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      await onSubmit({ title: form.title.trim(), details: form.details.trim(), assignee: employees.find(x => x.id === form.assigneeId) })
      setForm({ title:'', details:'', assigneeId:'' })
    } catch (err) { setError(err.message) }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <h2 className="font-semibold">New assignment</h2>
      <label className="block text-sm">Story title
        <input required value={form.title} onChange={e => setForm({...form, title:e.target.value})} className={input}/></label>
      <label className="block text-sm">Details
        <textarea required rows={4} value={form.details} onChange={e => setForm({...form, details:e.target.value})} className={input}/></label>
      <label className="block text-sm">Assign to
        <select required value={form.assigneeId} onChange={e => setForm({...form, assigneeId:e.target.value})} className={input}>
          <option value="">Select an employee</option>
          {employees.map(x => <option key={x.id} value={x.id}>{x.name} · {x.department}</option>)}
        </select></label>
      {!employees.length && <p className="text-sm text-neutral-500">No employees yet. Ask the department managers to add their teams.</p>}
      {error && <p role="alert" className="text-sm text-brand">{error}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-900 py-3 font-medium text-white transition active:scale-[0.98] disabled:opacity-50">
        {busy ? <Loader2 size={18} className="animate-spin"/> : <Send size={18}/>}{busy ? 'Assigning…' : 'Assign task'}
      </button>
    </form>
  )
}