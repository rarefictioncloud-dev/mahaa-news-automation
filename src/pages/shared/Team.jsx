import { useEffect, useState } from 'react'
import useAuth from '../../hooks/useAuth'
import { addMember, subscribeTeam, setActive, removeMember, updateMember } from '../../services/users'
import PageHeader from '../../components/common/PageHeader'
import DataTable from '../../components/common/DataTable'
import Modal from '../../components/common/Modal'
import { DEPARTMENTS } from '../../utils/constants'

const EDITING = 'Editing'
// Chairman can pick any department, including Editing even if constants.js doesn't list it
const ALL_DEPARTMENTS = DEPARTMENTS.includes(EDITING) ? DEPARTMENTS : [...DEPARTMENTS, EDITING]

export default function Team() {
  const { user } = useAuth()
  const chairman = user.role === 'chairman'
  const deskManager = user.role === 'manager' && user.department === 'News Desk'

  // What this person is allowed to add
  const options = chairman
    ? [
        { key: 'manager', label: 'Add manager', role: 'manager', department: ALL_DEPARTMENTS[0] },
        { key: 'employee', label: 'Add employee', role: 'employee', department: ALL_DEPARTMENTS[0] },
      ]
    : deskManager
      ? [
          { key: 'employee', label: 'Add elaborator', role: 'employee', department: user.department },
          { key: 'editor', label: 'Add editor', role: 'employee', department: EDITING },
        ]
      : [{ key: 'employee', label: 'Add employee', role: 'employee', department: user.department }]

  // Roles this person may deactivate and edit
  const manageableRoles = chairman ? ['manager', 'employee'] : ['employee']

  const [team, setTeam] = useState([])
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null) // the member being edited, or null when adding
  const [role, setRole] = useState('employee')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [toDelete, setToDelete] = useState(null)

  useEffect(() => subscribeTeam(user, setTeam, e => setError(e.message)), [user.uid, user.department])

  const open = opt => {
    setError('')
    setEditing(null)
    setRole(opt.role)
    setTitle(opt.label)
    setForm({ name: '', email: '', password: '', designation: opt.key === 'editor' ? 'Editor' : '', department: opt.department })
  }

  const openEdit = m => {
    setError('')
    setEditing(m)
    setTitle(`Edit ${m.role}`)
    setForm({
      name: m.name || '',
      email: m.email || '',
      designation: m.designation || '',
      department: (m.department || '').trim(),
    })
  }

  const closeForm = () => { setForm(null); setEditing(null) }

  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      if (editing) {
        await updateMember(editing.id, form)
      } else {
        // Trim every text field: a trailing space (e.g. "employee ") breaks queries and security rules.
        await addMember({
          ...form,
          name: form.name.trim(),
          designation: form.designation.trim(),
          department: form.department.trim(),
          email: form.email.trim().toLowerCase(),
          role: role.trim(),
        }, user.uid)
      }
      closeForm()
    } catch (err) {
      setError(err.code === 'auth/email-already-in-use' ? 'That email already has an account.' : err.message)
    }
    setBusy(false)
  }

  const confirmDelete = async () => {
    setBusy(true); setError('')
    try {
      await removeMember(toDelete.id)
      setToDelete(null)
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  const rows = team.filter(m =>
    m.id !== user.uid &&
    `${m.name} ${m.department} ${m.designation}`.toLowerCase().includes(q.toLowerCase()))

  const input = (key, label, props) => (
    <label className="block text-sm">{label}
      <input required {...props} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className="mt-1 w-full rounded-xl bg-slate-100 px-3 py-2.5 outline-none focus:ring-2 focus:ring-brand" />
    </label>
  )

  // Department choices in the form: chairman picks any (plus the current value, even if misspelled)
  const deptChoices = form
    ? (chairman ? [...new Set([...ALL_DEPARTMENTS, form.department])] : [form.department])
    : []

  return (
    <>
      <PageHeader title={chairman ? 'Team' : `${user.department} team`}>
        <div className="flex gap-2">
          {options.map(o => (
            <button key={o.key} onClick={() => open(o)} className={`rounded-xl px-4 py-2 font-medium ${o.role === 'manager' ? 'bg-brand text-white' : 'bg-neutral-900 text-white'}`}>{o.label}</button>
          ))}
        </div>
      </PageHeader>
      <input aria-label="Search team" placeholder="Search by name, department or designation" value={q} onChange={e => setQ(e.target.value)} className="mb-4 w-full max-w-md rounded-xl bg-white px-3 py-2 outline-none ring-1 ring-black/10 focus:ring-2 focus:ring-brand" />
      {error && !form && !toDelete && <p role="alert" className="mb-3 text-brand">{error}</p>}
      <DataTable rows={rows} columns={[
        { label: 'Name', render: m => <><b>{m.name}</b><div className="text-neutral-500">{m.email}</div></> },
        { label: 'Role', render: m => m.role },
        { label: 'Department', render: m => m.department },
        { label: 'Designation', render: m => m.designation },
        { label: 'Access', render: m => (
          <div className="flex flex-wrap items-center gap-2">
            {manageableRoles.includes(m.role) && (
              <button onClick={() => openEdit(m)} className="rounded-lg border px-3 py-1">Edit</button>
            )}
            {manageableRoles.includes(m.role)
              ? <button onClick={() => setActive(m.id, !m.active).catch(e => setError(e.message))} className="rounded-lg border px-3 py-1">{m.active ? 'Deactivate' : 'Reactivate'}</button>
              : <span>{m.active ? 'Active' : 'Inactive'}</span>}
            {chairman && (
              <button onClick={() => { setError(''); setToDelete(m) }} className="rounded-lg border border-brand px-3 py-1 text-brand hover:bg-brand hover:text-white">Delete</button>
            )}
          </div>
        ) },
      ]} />
      {form && (
        <Modal title={title} onClose={closeForm}>
          <form onSubmit={submit} className="space-y-3">
            {input('name', 'Full name')}
            {editing ? (
              <div className="text-sm">
                Email (login)
                <p className="mt-1 w-full rounded-xl bg-slate-100 px-3 py-2.5 text-neutral-500">{form.email}</p>
                <p className="mt-1 text-xs text-neutral-500">The login email and password cannot be changed from here.</p>
              </div>
            ) : (
              <>
                {input('email', 'Email', { type: 'email' })}
                {input('password', 'Temporary password', { type: 'password', minLength: 8, autoComplete: 'new-password' })}
              </>
            )}
            <label className="block text-sm">Department
              <select disabled={!chairman} value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} className="mt-1 w-full rounded-xl bg-slate-100 px-3 py-2.5">
                {deptChoices.map(d => <option key={d}>{d}</option>)}
              </select>
            </label>
            {input('designation', 'Designation')}
            {error && <p role="alert" className="text-sm text-brand">{error}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-black py-2.5 text-white disabled:opacity-50">
              {busy ? (editing ? 'Saving…' : 'Adding…') : (editing ? 'Save changes' : title)}
            </button>
          </form>
        </Modal>
      )}
      {toDelete && (
        <Modal title="Delete member" onClose={() => setToDelete(null)}>
          <div className="space-y-3 text-sm">
            <p>Delete <b>{toDelete.name}</b> ({toDelete.email})? They will lose access to the app immediately.</p>
            <p className="text-neutral-500">Their login stays in Firebase Authentication until you remove it there. Use Deactivate instead if you may want them back.</p>
            {error && <p role="alert" className="text-brand">{error}</p>}
            <div className="flex gap-2">
              <button onClick={() => setToDelete(null)} className="flex-1 rounded-xl border py-2.5">Cancel</button>
              <button onClick={confirmDelete} disabled={busy} className="flex-1 rounded-xl bg-brand py-2.5 text-white disabled:opacity-50">{busy ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}