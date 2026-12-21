import { useEffect, useMemo, useState } from 'react'
import { collection, getDocs, onSnapshot, query, Timestamp, where } from 'firebase/firestore'
import {
  Calendar, ChevronLeft, ChevronRight, Search, UserCheck, UserX, Users, Percent, CalendarCheck,
} from 'lucide-react'
import { db } from '../../services/firebase'

/* ---------- helpers ---------- */

// Local date as YYYY-MM-DD, the format a date input uses
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shift = (s, days) => {
  const d = new Date(`${s}T00:00:00`)
  d.setDate(d.getDate() + days)
  return ymd(d)
}
const longDate = s => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const clock = ms => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

/* ---------- style system ---------- */

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'
const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN = `inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#F2F2F7] px-3 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F2F2F7] ${FOCUS}`
const BOX = 'flex h-8 min-w-0 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E]'

function IconTile({ icon: Icon, color, size = 'h-9 w-9', iconSize = 17 }) {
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

// clickable summary card: shows the number, click it to see the details below
function Stat({ label, value, note, icon, color, active, onClick }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={active}
      className={`${PANEL} group relative isolate flex w-full cursor-pointer items-center gap-3 overflow-hidden p-3.5 text-left transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_4px_8px_rgba(0,0,0,0.08),0_24px_48px_-12px_rgba(0,0,0,0.45)] active:translate-y-0 active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none ${FOCUS} ${
        active ? '!border-[#C8102E] ring-2 ring-[#C8102E]/20' : ''
      }`}
    >
      {/* hover: soft light sweep */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 -z-10 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-all duration-700 ease-out group-hover:left-[120%] group-hover:opacity-100"
      />
      <span className="origin-center transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-110 motion-reduce:transform-none">
        <IconTile icon={icon} color={color} size="h-11 w-11" iconSize={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold text-[#3A3A3C]">{label}</span>
        <span className="mt-0.5 block text-[28px] font-bold leading-none tracking-[-0.045em] tabular-nums text-[#1C1C1E]">{value}</span>
        <span className="mt-1 block truncate text-[11px] text-[#8E8E93]">{note}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-[#C7C7CC] transition group-hover:translate-x-0.5 group-hover:text-[#C8102E]" />
    </button>
  )
}

/*
  Who has come to work, day by day.
  A person counts as present when they signed in at least once that day.
  Click a card to see the people (or the department figures) behind its number.
  Only the Chairman and HR can read the data (see firestore.rules).
*/
export default function Attendance() {
  const today = ymd(new Date())
  const [day, setDay] = useState(today)
  const [users, setUsers] = useState([])
  const [logs, setLogs] = useState([])
  const [error, setError] = useState('')
  const [view, setView] = useState('present') // staff | present | absent | rate
  const [dept, setDept] = useState('')
  const [search, setSearch] = useState('')

  const isToday = day === today
  const changeDay = v => { if (v && v <= today) setDay(v) }

  // everyone on the staff list (one-time read)
  useEffect(() => {
    getDocs(collection(db, 'users'))
      .then(s => setUsers(s.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(e => setError(e.message))
  }, [])

  // sign-ins of the chosen day (live)
  useEffect(() => {
    const lo = Timestamp.fromDate(new Date(`${day}T00:00:00`))
    const hi = Timestamp.fromDate(new Date(`${day}T23:59:59.999`))
    const q = query(collection(db, 'loginLogs'), where('at', '>=', lo), where('at', '<=', hi))
    return onSnapshot(
      q,
      snap => { setError(''); setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() }))) },
      e => setError(e.message)
    )
  }, [day])

  // one row per active person (the Chairman is not part of the attendance list)
  const people = useMemo(() => {
    const byUid = {}
    logs.forEach(l => {
      const ms = l.at?.toMillis?.() ?? 0
      if (!ms || !l.uid) return
      ;(byUid[l.uid] ||= []).push(ms)
    })
    return users
      .filter(u => u.active !== false && u.role !== 'chairman')
      .map(u => {
        const times = (byUid[u.id] || []).sort((a, b) => a - b)
        return {
          id: u.id,
          name: u.name || u.email || 'Unnamed',
          designation: u.designation || '',
          department: u.department || '—',
          first: times[0] || 0,
          last: times[times.length - 1] || 0,
          count: times.length,
          present: times.length > 0,
        }
      })
  }, [users, logs])

  const departments = useMemo(
    () => [...new Set(people.map(p => p.department))].sort(),
    [people]
  )

  const scoped = useMemo(() => people.filter(p => !dept || p.department === dept), [people, dept])
  const present = scoped.filter(p => p.present)
  const absent = scoped.filter(p => !p.present)
  const rate = pct(present.length, scoped.length)

  // the people behind the chosen card
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = view === 'present' ? present : view === 'absent' ? absent : scoped
    return list
      .filter(p => !q || [p.name, p.department, p.designation].some(v => String(v).toLowerCase().includes(q)))
      .sort((a, b) => (view === 'present' ? a.first - b.first : a.name.localeCompare(b.name)))
  }, [scoped, present, absent, view, search])

  // attendance figures per department (for the Attendance % card)
  const deptRows = useMemo(() => {
    const by = {}
    scoped.forEach(p => {
      const d = (by[p.department] ||= { name: p.department, total: 0, present: 0 })
      d.total += 1
      if (p.present) d.present += 1
    })
    return Object.values(by).sort((a, b) => a.name.localeCompare(b.name))
  }, [scoped])

  const VIEWS = {
    staff: { title: 'All staff', icon: Users, color: '#0A84FF' },
    present: { title: 'Came to work', icon: UserCheck, color: '#30B158' },
    absent: { title: 'Not signed in', icon: UserX, color: '#FF3B30' },
    rate: { title: 'Attendance by department', icon: Percent, color: '#AF52DE' },
  }
  const current = VIEWS[view]
  const listCount = view === 'rate' ? deptRows.length : rows.length

  return (
    <div
      className="relative min-w-0 rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex items-start gap-3">
          <IconTile icon={CalendarCheck} color="#C8102E" size="h-11 w-11" iconSize={20} />
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] sm:text-[34px]">Attendance</h1>
            <p className="mt-1.5 text-[13px] text-[#8E8E93]">
              {isToday ? 'Today · ' : ''}{longDate(day)} · who has come to work
            </p>
          </div>
        </header>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#FF3B30]/10 px-3 py-2.5 text-[13px] font-medium text-[#C8102E] [overflow-wrap:anywhere]">{error}</p>
        )}

        {/* Date controls */}
        <section className={`${PANEL} p-2.5 sm:p-3`} aria-label="Choose a day">
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setDay(shift(day, -1))} className={BTN} aria-label="Previous day">
              <ChevronLeft size={14} /> <span className="hidden sm:inline">Previous day</span>
            </button>

            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:flex-none">
              <Calendar size={14} className="shrink-0 text-[#C8102E]" />
              <input
                type="date" value={day} max={today} aria-label="Date"
                onChange={e => changeDay(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
              />
            </label>

            {!isToday && (
              <button onClick={() => setDay(shift(day, 1))} className={BTN} aria-label="Next day">
                <span className="hidden sm:inline">Next</span> <ChevronRight size={14} />
              </button>
            )}
            <button onClick={() => setDay(today)} disabled={isToday} className={BTN}>Today</button>
          </div>
        </section>

        {/* Summary: click a card to see its details below */}
        <section aria-label="Summary" className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <Stat
            label="Staff" value={scoped.length} icon={Users} color="#0A84FF"
            note="Everyone on the team" active={view === 'staff'} onClick={() => setView('staff')}
          />
          <Stat
            label="Came to work" value={present.length} icon={UserCheck} color="#30B158"
            note={`${pct(present.length, scoped.length)}% of staff`} active={view === 'present'} onClick={() => setView('present')}
          />
          <Stat
            label="Not signed in" value={absent.length} icon={UserX} color="#FF3B30"
            note={`${pct(absent.length, scoped.length)}% of staff`} active={view === 'absent'} onClick={() => setView('absent')}
          />
          <Stat
            label="Attendance" value={`${rate}%`} icon={Percent} color="#AF52DE"
            note="By department" active={view === 'rate'} onClick={() => setView('rate')}
          />
        </section>

        {/* Details of the chosen card */}
        <section className={`${PANEL} overflow-hidden`} aria-label={current.title}>
          <div className="flex flex-wrap items-center gap-2 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <IconTile icon={current.icon} color={current.color} size="h-8 w-8" iconSize={15} />
              <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">{current.title}</h2>
              <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{listCount}</span>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
              {view !== 'rate' && (
                <label className={`${BOX} flex-1 sm:min-w-[14rem] sm:flex-none`}>
                  <Search size={14} className="shrink-0 text-[#8E8E93]" />
                  <input
                    type="search" value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Search name or department" aria-label="Search people"
                    className="min-w-0 flex-1 bg-transparent text-base text-[#1C1C1E] outline-none placeholder:text-[#8E8E93] sm:text-[13px]"
                  />
                </label>
              )}

              <label className={BOX}>
                <select
                  value={dept} onChange={e => setDept(e.target.value)} aria-label="Department"
                  className="min-w-0 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]"
                >
                  <option value="" className="bg-white text-[#1C1C1E]">All departments</option>
                  {departments.map(d => <option key={d} value={d} className="bg-white text-[#1C1C1E]">{d}</option>)}
                </select>
              </label>
            </div>
          </div>

          {view === 'rate' ? (
            !deptRows.length ? (
              <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-9 text-center">
                <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                  <Percent size={19} strokeWidth={1.8} />
                </span>
                <p className="text-[15px] font-semibold tracking-[-0.01em]">No staff found</p>
                <p className="text-[13px] text-[#8E8E93]">{longDate(day)}</p>
              </div>
            ) : (
              <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                {deptRows.map(d => {
                  const share = pct(d.present, d.total)
                  return (
                    <li key={d.name}>
                      <button
                        type="button" onClick={() => { setDept(d.name); setView('staff') }}
                        className={`group flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#F7F7FA] ${FOCUS}`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">{d.name}</span>
                            <span className="shrink-0 text-[13px] font-bold tabular-nums">{share}%</span>
                          </span>
                          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                            <span
                              className="block h-full rounded-full transition-all duration-500"
                              style={{ width: `${share}%`, background: 'linear-gradient(90deg, #AF52DE99, #AF52DE)' }}
                            />
                          </span>
                          <span className="mt-1 block text-[12px] text-[#8E8E93]">
                            {d.present} of {d.total} came to work · {d.total - d.present} not signed in
                          </span>
                        </span>
                        <ChevronRight size={14} className="shrink-0 text-[#C7C7CC] transition group-hover:translate-x-0.5 group-hover:text-[#C8102E]" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )
          ) : !rows.length ? (
            <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-9 text-center">
              <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                <current.icon size={19} strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold tracking-[-0.01em]">
                {view === 'present' ? 'Nobody has signed in' : view === 'absent' ? 'Everyone has signed in' : 'No staff found'}
              </p>
              <p className="text-[13px] text-[#8E8E93]">{longDate(day)}</p>
            </div>
          ) : (
            <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
              {rows.map(p => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F7F7FA]">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-bold uppercase ${p.present ? 'bg-[#30B158]/15 text-[#1F8A41]' : 'bg-[#F2F2F7] text-[#8E8E93]'}`}>
                    {p.name.trim().charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold tracking-[-0.01em]">{p.name}</span>
                    <span className="block truncate text-[12px] text-[#8E8E93]">
                      {[p.department, p.designation].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {p.present ? (
                    <span className="shrink-0 text-right">
                      <span className="block text-[13px] font-semibold tabular-nums">In {clock(p.first)}</span>
                      <span className="block text-[11px] text-[#8E8E93]">
                        {p.count > 1 ? `Last ${clock(p.last)} · ${p.count} sign-ins` : '1 sign-in'}
                      </span>
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-[#FF3B30]/10 px-2.5 py-1 text-[11px] font-semibold text-[#D3281E]">No sign-in</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}