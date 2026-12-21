import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, Radio, FileText, UserPlus, Inbox, Newspaper, Tv, LogOut, CalendarCheck } from 'lucide-react'
import { getAuth } from 'firebase/auth'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../../services/firebase'
import useAuth from '../../hooks/useAuth'
import { logout } from '../../services/auth'
import { subscribeProduction } from '../../services/desk'
import { subscribeIncoming } from '../../services/intake'
import { HOME, INPUT_DEPT, DESK_DEPT, DESK_TEAM, BROADCAST_DEPT } from '../../utils/constants'

// The department whose people (besides the Chairman) may see who came to work.
// Must match the department name stored on HR users, and isHr() in firestore.rules.
const HR_DEPT = 'HR'

// [path, label, icon]
const dashboard = ['', 'Dashboard', LayoutDashboard]
const chairmanLinks = [
  dashboard,
  ['monitoring', 'News monitoring', Radio],
  ['reports', 'Reports', FileText],
]
const team = ['team', 'Team', UserPlus]
const incomingLink = ['incoming', 'Incoming news', Inbox]
const deskLink = ['queue', 'Desk queue', Newspaper]
const ncrLink = ['', 'NCR queue', Tv]
const attendanceLink = ['attendance', 'Attendance', CalendarCheck]

function baseMenu(user) {
  if (user.role === 'chairman') return [...chairmanLinks, team]
  if (user.role === 'manager') {
    // Managers only watch their department
    return [INPUT_DEPT, DESK_DEPT, BROADCAST_DEPT].includes(user.department) ? [dashboard, team] : [team]
  }
  if (user.department === BROADCAST_DEPT) return [ncrLink]
  if (user.department === INPUT_DEPT) return [dashboard, incomingLink]
  if (DESK_TEAM.includes(user.department)) return [dashboard, deskLink]
  return [dashboard]
}

// Only the Chairman and HR get the Attendance page (who has come to work)
function menuFor(user) {
  const base = baseMenu(user)
  if (user.role === 'chairman') {
    // Dashboard, News monitoring, Reports, Attendance, Team
    return [...base.slice(0, -1), attendanceLink, base[base.length - 1]]
  }
  if (user.department === HR_DEPT) return [...base, attendanceLink]
  return base
}

/*
  Palette
  white     #FFFFFF  page + cards
  ink       #2B0A10  primary text (deep red-black)
  red       #C8102E  brand / active / primary actions
  red-deep  #8F0B20  pressed + gradients
  blush     #FDECEE  active tint, hover tint
  line      #F3DDE0  borders
*/
const css = `
.mh-shell { color-scheme: light; color: #2B0A10; background: #FFFFFF; }
/* keep pages that still use the old "card" class readable on the white shell */
.mh-shell .card {
  background: #FFFFFF;
  color: #2B0A10;
  border: 1px solid #F3DDE0;
  border-radius: 16px;
  box-shadow: 0 1px 2px rgba(43,10,16,.04);
}
`

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'

export default function DashboardLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [pending, setPending] = useState(0)
  const loggedFor = useRef('')
  const nav = menuFor(user)
  const name = user.name || user.email || 'User'
  const to = path => `${HOME[user.role]}/${path}`
  const isEmployee = user.role === 'employee'
  const badgePath = isEmployee && user.department === INPUT_DEPT ? 'incoming'
    : isEmployee && DESK_TEAM.includes(user.department) ? 'queue' : null
  const badge = path => (path === badgePath ? pending : 0)
  const hasTabBar = nav.length > 0

  // Login time: one record each time the person actually signs in (not on every page reload).
  // Firebase changes lastSignInTime only on a real sign-in, so it tells us when to write again.
  // Only the Chairman and HR can read these records (see firestore.rules).
  useEffect(() => {
    if (!user?.uid || loggedFor.current === user.uid) return
    const stamp = getAuth().currentUser?.metadata?.lastSignInTime || ''
    const store = stamp ? window.localStorage : window.sessionStorage
    const key = `login-logged:${user.uid}`
    const mark = stamp || 'session'
    try {
      if (store.getItem(key) === mark) { loggedFor.current = user.uid; return }
    } catch { /* storage blocked: record the login anyway */ }

    loggedFor.current = user.uid
    addDoc(collection(db, 'loginLogs'), {
      uid: user.uid,
      name: user.name ?? '',
      role: user.role ?? '',
      department: user.department ?? '',
      at: serverTimestamp(),
    })
      .then(() => { try { store.setItem(key, mark) } catch { /* ignore */ } })
      .catch(err => { loggedFor.current = ''; console.error('Could not record login time:', err) })
  }, [user?.uid])

  // Notification: stories waiting for this employee to decide on or take
  useEffect(() => {
    if (!isEmployee) return undefined
    if (user.department === INPUT_DEPT) {
      return subscribeIncoming(items => setPending(items.length), () => setPending(0))
    }
    if (DESK_TEAM.includes(user.department)) {
      return subscribeProduction(
        items => setPending(items.filter(s => (user.department === DESK_DEPT ? s.textStatus : s.videoStatus) === 'Pending').length),
        () => setPending(0)
      )
    }
    return undefined
  }, [isEmployee, user.department])

  return (
    <div
      className="mh-shell relative min-h-[100dvh] bg-white md:flex"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, "Helvetica Neue", sans-serif' }}
    >
      <style>{css}</style>

      {/* Tablet/Desktop: flat white sidebar with a hairline divider */}
      <aside className="sticky top-0 z-10 hidden h-[100dvh] w-64 shrink-0 flex-col border-r border-[#F3DDE0] bg-white px-3 py-4 md:flex lg:w-72">
        <div className="flex items-center gap-3 px-2.5 pb-5 pt-1">
          <img src={`${import.meta.env.BASE_URL}assets/maha-news-logo.png`} alt="MAHAA NEWS" className="h-10 w-10 shrink-0 rounded-[12px] object-cover ring-1 ring-[#F3DDE0] lg:h-11 lg:w-11" />
          <div className="min-w-0">
            <p className="truncate text-[16px] font-bold leading-tight tracking-tight text-[#2B0A10] lg:text-[17px]">MAHAA NEWS</p>
            <p className="truncate text-[12px] text-[#2B0A10]/50 lg:text-[13px]">{user.department || 'Newsroom'}</p>
          </div>
        </div>

        <p className="px-3 pb-2 text-[11px] font-semibold tracking-wide text-[#C8102E]">Workspace</p>

        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
          {nav.map(([path, label, Icon]) => (
            <NavLink
              key={label} end to={to(path)}
              className={({ isActive }) =>
                `group flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-[14px] tracking-[-0.01em] transition lg:text-[15px] ${FOCUS} ${
                  isActive
                    ? 'bg-[#FDECEE] font-semibold text-[#C8102E]'
                    : 'font-medium text-[#2B0A10]/65 hover:bg-[#FFF5F6] hover:text-[#2B0A10]'
                }`}
            >
              {({ isActive }) => (
                <>
                  <Icon size={18} strokeWidth={2.1} className={isActive ? 'text-[#C8102E]' : 'text-[#2B0A10]/45 group-hover:text-[#C8102E]'} />
                  <span className="truncate">{label}</span>
                  {badge(path) > 0 && (
                    <span
                      aria-label={`${badge(path)} new`}
                      className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#C8102E] px-1.5 text-[12px] font-bold leading-none text-white"
                    >
                      {badge(path)}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-3 rounded-2xl border border-[#F3DDE0] bg-[#FFF5F6] p-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#C8102E] font-semibold uppercase text-white">{name[0]}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-[#2B0A10]">{name}</p>
              <p className="truncate text-[12px] capitalize text-[#2B0A10]/50">{user.role}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#F3DDE0] bg-white py-2.5 text-[14px] font-medium text-[#C8102E] transition hover:bg-[#FDECEE] active:scale-[0.98] lg:text-[15px] ${FOCUS}`}
          >
            <LogOut size={17} /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile: top bar */}
      <header
        className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#F3DDE0] bg-white/90 px-4 pb-3 backdrop-blur-xl md:hidden"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <img src={`${import.meta.env.BASE_URL}assets/maha-news-logo.png`} alt="MAHAA NEWS" className="h-10 w-10 shrink-0 rounded-[12px] object-cover ring-1 ring-[#F3DDE0]" />
        <p className="min-w-0 flex-1 truncate text-[17px] font-bold tracking-tight text-[#2B0A10] sm:text-[18px]">MAHAA NEWS</p>
        <button onClick={logout} aria-label="Sign out" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#FDECEE] text-[#C8102E] transition active:scale-95 ${FOCUS}`}>
          <LogOut size={18} />
        </button>
      </header>

      <main
        className="relative z-10 min-w-0 flex-1 bg-white p-3 sm:p-4 md:p-6 md:!pb-6 lg:p-8 lg:!pb-8"
        style={{ paddingBottom: hasTabBar ? 'calc(6.5rem + env(safe-area-inset-bottom))' : undefined }}
      >
        <div key={pathname} className="page mx-auto w-full max-w-[1600px]"><Outlet /></div>
      </main>

      {/* Mobile: bottom tab bar */}
      {hasTabBar && (
        <nav
          aria-label="Main"
          className="fixed inset-x-3 bottom-3 z-20 flex gap-1 overflow-x-auto rounded-[22px] border border-[#F3DDE0] bg-white/95 p-1.5 shadow-[0_8px_30px_rgba(200,16,46,0.12)] backdrop-blur-xl [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          {nav.map(([path, label, Icon]) => (
            <NavLink
              key={label} end to={to(path)}
              className={({ isActive }) =>
                `relative flex min-h-[52px] min-w-[76px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] leading-tight transition ${FOCUS} ${
                  isActive ? 'bg-[#FDECEE] font-semibold text-[#C8102E]' : 'font-medium text-[#2B0A10]/55'
                }`}
            >
              <Icon size={22} strokeWidth={2} />
              <span className="whitespace-nowrap">{label.split(' ')[0]}</span>
              {badge(path) > 0 && (
                <span className="absolute right-3 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#C8102E] px-1 text-[11px] font-bold leading-none text-white">
                  {badge(path)}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
