import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Radio, Building2, Timer, FileText, UserPlus, ClipboardList, CheckCircle2, ListTodo, Inbox, Tv, LogOut } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { logout } from '../../services/auth'
import { subscribeUnassigned } from '../../services/desk'
import { subscribeBroadcastBoard } from '../../services/broadcast'
import { HOME, INPUT_DEPT, DESK_DEPT, DESK_TEAM, BROADCAST_DEPT } from '../../utils/constants'

// [path, label, icon, tile colour]
const dashboard = ['', 'Dashboard', LayoutDashboard, 'bg-blue-500']
const chairmanLinks = [
  dashboard,
  ['monitoring', 'News monitoring', Radio, 'bg-brand'],
  ['departments', 'Departments', Building2, 'bg-violet-500'],
  ['processing', 'Processing time', Timer, 'bg-orange-500'],
  ['reports', 'Reports', FileText, 'bg-cyan-600'],
]
const inputLinks = [
  dashboard,
  ['assign', 'Assign tasks', ClipboardList, 'bg-orange-500'],
  ['approvals', 'Approvals', CheckCircle2, 'bg-emerald-500'],
]
const assignLink = ['', 'Assign stories', Inbox, 'bg-violet-500']
const deskLink = ['queue', 'Desk queue', Inbox, 'bg-violet-500']
const outApprovals = ['output-approvals', 'Approvals', CheckCircle2, 'bg-emerald-500']
const myTasks = ['tasks', 'My tasks', ListTodo, 'bg-orange-500']
const team = ['team', 'Team', UserPlus, 'bg-pink-500']
const broadcastQueue = ['', 'Broadcast queue', Tv, 'bg-brand']
const myBroadcasts = ['', 'My broadcasts', Tv, 'bg-brand']

function menuFor(user) {
  if (user.role === 'chairman') return [...chairmanLinks, team]
  if (user.role === 'manager') {
    if (user.department === INPUT_DEPT) return [...inputLinks, team]
    if (user.department === DESK_DEPT) return [assignLink, outApprovals, team]
    if (user.department === BROADCAST_DEPT) return [broadcastQueue, team]
    return [team]
  }
  if (user.department === BROADCAST_DEPT) return [myBroadcasts]
  return [dashboard, myTasks, ...(DESK_TEAM.includes(user.department) ? [deskLink] : [])]
}

export default function DashboardLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [pending, setPending] = useState(0)
  const nav = menuFor(user)
  const name = user.name || user.email || 'User'
  const to = path => `${HOME[user.role]}/${path}`
  const isDeskMgr = user.role === 'manager' && user.department === DESK_DEPT
  const isBroadcastMgr = user.role === 'manager' && user.department === BROADCAST_DEPT
  const badge = path => ((isDeskMgr || isBroadcastMgr) && path === '' ? pending : 0)

  // Notification: count of stories waiting for the desk manager to assign
  useEffect(() => {
    if (!isDeskMgr) return undefined
    return subscribeUnassigned(items => setPending(items.length), () => setPending(0))
  }, [isDeskMgr])

  // Notification: count of approved stories waiting for the broadcasting manager to assign
  useEffect(() => {
    if (!isBroadcastMgr) return undefined
    return subscribeBroadcastBoard(
      items => setPending(items.filter(s => s.destination === 'Broadcast Queue').length),
      () => setPending(0)
    )
  }, [isBroadcastMgr])

  return (
    <div className="min-h-[100dvh] md:flex">
      {/* Desktop: floating glass sidebar */}
      <aside className="sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] w-72 shrink-0 flex-col rounded-[28px] border border-white/80 bg-white/70 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.08)] backdrop-blur-2xl md:flex">
        <div className="flex items-center gap-3 px-1 pb-5 pt-1">
          <img src="/assets/maha-news-logo.png" alt="MAHAA NEWS" className="h-12 w-12 rounded-2xl object-cover shadow-lg shadow-red-900/20" />
          <div>
            <p className="font-bold leading-tight tracking-tight">MAHAA NEWS</p>
            <p className="text-xs text-neutral-500">{user.department || 'Newsroom'}</p>
          </div>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
          {nav.map(([path, label, Icon, tile]) => (
            <NavLink
              key={label} end to={to(path)}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-2xl px-2.5 py-2 text-[15px] transition ${
                  isActive ? 'bg-white font-semibold shadow-md ring-1 ring-black/5' : 'text-neutral-600 hover:bg-black/5'
                }`}
            >
              <span className={`grid h-8 w-8 place-items-center rounded-[10px] text-white shadow-sm transition group-hover:scale-105 ${tile}`}>
                <Icon size={17} />
              </span>
              {label}
              {badge(path) > 0 && <span aria-label={`${badge(path)} new`} className="ml-auto rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{badge(path)}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-neutral-900 p-3 text-white">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-red-500 to-brand font-bold uppercase">{name[0]}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="text-xs capitalize text-neutral-400">{user.role}</p>
          </div>
          <button onClick={logout} aria-label="Sign out" className="rounded-full p-2 transition hover:bg-white/10">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* Mobile: top bar */}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-black/5 bg-white/75 px-4 py-3 backdrop-blur-xl md:hidden">
        <img src="/assets/maha-news-logo.png" alt="MAHAA NEWS" className="h-9 w-9 rounded-xl object-cover" />
        <p className="flex-1 font-bold tracking-tight">MAHAA NEWS</p>
        <button onClick={logout} aria-label="Sign out" className="rounded-full bg-black/5 p-2"><LogOut size={18} /></button>
      </header>

      <main className="min-w-0 flex-1 p-4 pb-28 md:p-8 md:pb-8">
        <div key={pathname} className="page"><Outlet /></div>
      </main>

      {/* Mobile: bottom tab bar */}
      {nav.length > 0 && (
        <nav
          aria-label="Main"
          className="fixed inset-x-3 bottom-3 z-20 flex gap-1 overflow-x-auto rounded-[26px] border border-white/80 bg-white/80 p-1.5 shadow-[0_10px_40px_rgba(0,0,0,0.15)] backdrop-blur-2xl md:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          {nav.map(([path, label, Icon]) => (
            <NavLink
              key={label} end to={to(path)}
              className={({ isActive }) =>
                `relative flex min-w-[72px] flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-medium transition ${
                  isActive ? 'bg-brand text-white shadow-md shadow-red-700/30' : 'text-neutral-500'
                }`}
            >
              <Icon size={20} />
              <span className="whitespace-nowrap">{label.split(' ')[0]}</span>
              {badge(path) > 0 && <span className="absolute right-3 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-neutral-900 px-1 text-[10px] font-bold text-white">{badge(path)}</span>}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}