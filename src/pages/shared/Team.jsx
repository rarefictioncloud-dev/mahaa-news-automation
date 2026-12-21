import { useEffect, useState } from 'react'
import {
  Search, UserPlus, Pencil, Trash2, Power, X, Users, AlertCircle, Lock,
} from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { addMember, subscribeTeam, setActive, removeMember, updateMember } from '../../services/users'
import { DEPARTMENTS } from '../../utils/constants'

const EDITING = 'Editing'
// Chairman can pick any department, including Editing even if constants.js doesn't list it
const ALL_DEPARTMENTS = DEPARTMENTS.includes(EDITING) ? DEPARTMENTS : [...DEPARTMENTS, EDITING]

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for fields and controls)
   Brand red     #C8102E   (primary actions, focus, links)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN_RED = `inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-4 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none ${FOCUS}`
const BTN_GLASS = `inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#F2F2F7] px-4 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-[0.98] disabled:opacity-50 ${FOCUS}`
// text-base on phones stops iOS Safari zooming into inputs; smaller from sm up
const FIELD = 'mt-1 w-full rounded-xl bg-[#F2F2F7] px-3 py-2.5 text-base font-normal text-[#1C1C1E] outline-none ring-1 ring-transparent transition placeholder:text-[#8E8E93] focus:bg-white focus:ring-2 focus:ring-[#C8102E] disabled:cursor-not-allowed disabled:opacity-60 sm:text-[14px]'

const ROLE_COLORS = {
  chairman: '#FF3B30',
  manager: '#AF52DE',
  employee: '#0A84FF',
}

/* ---------- small components ---------- */

function RolePill({ role }) {
  const color = ROLE_COLORS[role] || '#8E8E93'
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize"
      style={{ background: `${color}1A`, color }}
    >
      {role}
    </span>
  )
}

function StatusPill({ active }) {
  const color = active ? '#30B158' : '#8E8E93'
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ background: `${color}1A`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

// iOS-style sheet: slides up from the bottom on phones, centred card on larger screens
function DarkModal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{ fontFamily: FONT }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-[28px] border border-black/[0.05] bg-white text-[#1C1C1E] shadow-[0_24px_64px_rgba(20,20,40,0.25)] sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] text-white"
              style={{
                background: 'linear-gradient(160deg, #E0183A, #B30E29)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px rgba(200,16,46,0.3)',
              }}
            >
              <Users size={15} strokeWidth={2.2} />
            </span>
            <span className="truncate text-[16px] font-bold capitalize tracking-[-0.02em]">{title}</span>
          </div>
          <button onClick={onClose} aria-label="Close" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93] transition hover:bg-[#E9E9EF] hover:text-[#1C1C1E] ${FOCUS}`}>
            <X size={16} />
          </button>
        </div>
        <div
          className="overflow-y-auto p-4"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

/* ---------- page ---------- */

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

  const others = team.filter(m => m.id !== user.uid)
  const rows = others.filter(m =>
    `${m.name} ${m.department} ${m.designation}`.toLowerCase().includes(q.toLowerCase()))

  const input = (key, label, props) => (
    <label className="block text-[12px] font-semibold text-[#3A3A3C]">{label}
      <input required {...props} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} className={FIELD} />
    </label>
  )

  // Department choices in the form: chairman picks any (plus the current value, even if misspelled)
  const deptChoices = form
    ? (chairman ? [...new Set([...ALL_DEPARTMENTS, form.department])] : [form.department])
    : []

  const heading = chairman ? 'Team' : `${user.department} team`
  // Table layout only from xl up (the sidebar eats width on md/lg); stacked cards below
  const grid = 'xl:grid-cols-[minmax(0,1.8fr)_80px_minmax(0,1fr)_minmax(0,1fr)_200px]'
  const iconBtn = `grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-95 sm:h-8 sm:w-8 ${FOCUS}`

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">{heading}</h1>
            <p className="mt-1 text-[13px] text-[#8E8E93]">
              {others.length} {others.length === 1 ? 'member' : 'members'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {options.map(o => (
              <button key={o.key} onClick={() => open(o)} className={`${o.role === 'manager' ? BTN_RED : BTN_GLASS} flex-1 sm:flex-none`}>
                <UserPlus size={14} /> {o.label}
              </button>
            ))}
          </div>
        </header>

        {error && !form && !toDelete && (
          <p role="alert" className="flex items-center gap-2 rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E]">
            <AlertCircle size={16} className="shrink-0" /> {error}
          </p>
        )}

        {/* Team list */}
        <section className={`${PANEL} overflow-hidden`} aria-label="Team members">
          <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 sm:mr-1">
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] text-white"
                style={{
                  background: 'linear-gradient(160deg, #0A84FF, #0A84FFcc)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px #0A84FF40',
                }}
              >
                <Users size={15} strokeWidth={2.2} />
              </span>
              <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">Members</h2>
            </div>

            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E]">
              <Search size={14} className="shrink-0 text-[#8E8E93]" />
              <input
                aria-label="Search team" placeholder="Search name, department or designation"
                value={q} onChange={e => setQ(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-base text-[#1C1C1E] outline-none placeholder:text-[#8E8E93] sm:text-[13px]"
              />
            </label>
          </div>

          {rows.length ? (
            <>
              <div className={`hidden gap-3 border-y border-black/[0.06] bg-[#FAFAFC] px-4 py-2 text-[11px] font-semibold text-[#8E8E93] xl:grid ${grid}`}>
                <span>Name</span><span>Role</span><span>Department</span><span>Designation</span><span className="text-right">Access</span>
              </div>
              <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06] xl:border-t-0">
                {rows.map(m => {
                  const manageable = manageableRoles.includes(m.role)
                  return (
                    <li key={m.id} className={`flex flex-col gap-2 px-4 py-3 transition hover:bg-[#F7F7FA] xl:grid xl:items-center xl:gap-3 xl:py-2.5 ${grid} ${m.active ? '' : 'opacity-70'}`}>
                      {/* name + email, status pill beside it below xl */}
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] [overflow-wrap:anywhere]">{m.name}</p>
                          <p className="mt-0.5 text-[12px] leading-snug text-[#8E8E93] [overflow-wrap:anywhere]">{m.email}</p>
                        </div>
                        <span className="shrink-0 xl:hidden"><StatusPill active={m.active} /></span>
                      </div>

                      {/* role, department, designation: chips below xl, table cells on xl */}
                      <div className="flex flex-wrap items-center gap-1.5 xl:contents">
                        <RolePill role={m.role} />
                        <p className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] text-[#3A3A3C] xl:bg-transparent xl:p-0 xl:text-[13px]">
                          {m.department}
                        </p>
                        <p className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] text-[#6C6C70] xl:bg-transparent xl:p-0 xl:text-[13px]">
                          {m.designation || '—'}
                        </p>
                      </div>

                      {/* actions */}
                      <div className="flex items-center justify-end gap-1.5 border-t border-black/[0.05] pt-2 xl:border-0 xl:pt-0">
                        <span className="mr-auto hidden xl:inline-flex"><StatusPill active={m.active} /></span>
                        {manageable ? (
                          <>
                            <button
                              onClick={() => openEdit(m)} aria-label={`Edit ${m.name}`} title="Edit"
                              className={`${iconBtn} bg-[#F2F2F7] text-[#3A3A3C] hover:bg-[#E5E5EA]`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => setActive(m.id, !m.active).catch(e => setError(e.message))}
                              aria-label={`${m.active ? 'Deactivate' : 'Reactivate'} ${m.name}`}
                              title={m.active ? 'Deactivate' : 'Reactivate'}
                              className={`${iconBtn} ${m.active
                                ? 'bg-[#FF9F0A]/15 text-[#C47A00] hover:bg-[#FF9F0A]/25'
                                : 'bg-[#30B158]/15 text-[#1F8A41] hover:bg-[#30B158]/25'}`}
                            >
                              <Power size={14} />
                            </button>
                          </>
                        ) : (
                          <span title="You cannot manage this role" className="grid h-8 w-8 place-items-center text-[#C7C7CC]">
                            <Lock size={14} />
                          </span>
                        )}
                        {chairman && (
                          <button
                            onClick={() => { setError(''); setToDelete(m) }} aria-label={`Delete ${m.name}`} title="Delete"
                            className={`${iconBtn} bg-[#FF3B30]/10 text-[#D3281E] hover:bg-[#FF3B30]/20`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <Users size={18} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">{q ? 'No members match' : 'No members yet'}</p>
              <p className="max-w-xs text-[13px] text-[#8E8E93]">
                {q ? 'Try a different name, department or designation.' : 'Use the add button above to create the first account.'}
              </p>
              {q && (
                <button onClick={() => setQ('')} className="mt-1 text-[13px] font-semibold text-[#C8102E] underline-offset-4 hover:underline">
                  Clear search
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {form && (
        <DarkModal title={title} onClose={closeForm}>
          <form onSubmit={submit} className="space-y-3.5">
            {input('name', 'Full name')}
            {editing ? (
              <div className="text-[12px] font-semibold text-[#3A3A3C]">
                Email (login)
                <p className="mt-1 w-full rounded-xl bg-[#F7F7FA] px-3 py-2.5 text-[14px] font-normal text-[#8E8E93] ring-1 ring-black/[0.05] [overflow-wrap:anywhere]">{form.email}</p>
                <p className="mt-1 text-[11px] font-normal text-[#8E8E93]">The login email and password cannot be changed from here.</p>
              </div>
            ) : (
              <>
                {input('email', 'Email', { type: 'email' })}
                {input('password', 'Temporary password', { type: 'password', minLength: 8, autoComplete: 'new-password' })}
              </>
            )}
            <label className="block text-[12px] font-semibold text-[#3A3A3C]">Department
              <select
                disabled={!chairman} value={form.department}
                onChange={e => setForm({ ...form, department: e.target.value })}
                className={`${FIELD} [color-scheme:light]`}
              >
                {deptChoices.map(d => <option key={d} className="bg-white text-[#1C1C1E]">{d}</option>)}
              </select>
            </label>
            {input('designation', 'Designation')}
            {error && (
              <p role="alert" className="flex items-center gap-2 rounded-xl bg-[#FF3B30]/10 px-3 py-2 text-[12px] font-medium text-[#C8102E]">
                <AlertCircle size={14} className="shrink-0" /> {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button type="button" onClick={closeForm} className={`${BTN_GLASS} flex-1`}>Cancel</button>
              <button disabled={busy} className={`${BTN_RED} flex-1`}>
                {busy ? (editing ? 'Saving…' : 'Adding…') : (editing ? 'Save changes' : title)}
              </button>
            </div>
          </form>
        </DarkModal>
      )}

      {toDelete && (
        <DarkModal title="Delete member" onClose={() => setToDelete(null)}>
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#F7F7FA] p-3 ring-1 ring-black/[0.05]">
              <p className="text-[14px] font-semibold text-[#1C1C1E] [overflow-wrap:anywhere]">{toDelete.name}</p>
              <p className="mt-0.5 text-[12px] text-[#8E8E93] [overflow-wrap:anywhere]">{toDelete.email}</p>
            </div>
            <p className="text-[14px] text-[#1C1C1E]">They will lose access to the app immediately.</p>
            <p className="text-[12px] text-[#8E8E93]">
              Their login stays in Firebase Authentication until you remove it there. Use Deactivate instead if you may want them back.
            </p>
            {error && (
              <p role="alert" className="flex items-center gap-2 rounded-xl bg-[#FF3B30]/10 px-3 py-2 text-[12px] font-medium text-[#C8102E]">
                <AlertCircle size={14} className="shrink-0" /> {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button onClick={() => setToDelete(null)} className={`${BTN_GLASS} flex-1`}>Cancel</button>
              <button
                onClick={confirmDelete} disabled={busy}
                className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#FF4A3F] to-[#E02D22] px-4 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(255,59,48,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50 ${FOCUS}`}
              >
                <Trash2 size={14} /> {busy ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </DarkModal>
      )}
    </div>
  )
}