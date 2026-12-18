import { useEffect, useState } from 'react'
import useNews from '../../hooks/useNews'
import * as authHook from '../../hooks/useAuth'
import { toMillis } from '../../utils/dateFormatter'
import OverviewCards from '../../sections/chairman/OverviewCards'
import NewsPipeline from '../../sections/chairman/NewsPipeline'

// useAuth.js may export default or named; this handles both.
const useAuth = authHook.default ?? authHook.useAuth

function firstName(auth) {
  const p = auth?.profile || auth?.userData || auth?.userProfile || auth?.user || {}
  const raw = p.name || p.displayName || (p.email ? p.email.split('@')[0] : '')
  const first = String(raw || '').trim().split(/\s+/)[0]
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : ''
}

function todayLabel() {
  const d = new Date()
  const wd = d.toLocaleDateString('en-GB', { weekday: 'long' })
  const rest = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
  return `${wd}, ${rest}`
}

function clock(ms) {
  if (!ms) return 'Time not set'
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function CurrentlyBroadcasting({ news }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  const rows = (news || [])
    .filter(s => s.destination === 'On Air Prep')
    .map(s => ({ ...s, _at: toMillis(s.broadcastAt) }))
    .sort((a, b) => (a._at ?? Infinity) - (b._at ?? Infinity))

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-lg font-semibold">Currently broadcasting</h2>
        <span className="text-xs px-2 py-1 rounded-full bg-gray-100">{rows.length}</span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-500">No stories are in broadcast preparation right now.</p>
      ) : (
        <div className="divide-y">
          {rows.map(s => {
            const live = s._at != null && s._at <= now
            return (
              <div key={s.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{s.title || 'Untitled story'}</div>
                  <div className="text-sm text-gray-500">
                    {s.broadcasterName ? `Broadcaster: ${s.broadcasterName}` : 'Broadcaster not set'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      live ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {live ? 'On air' : 'Up next'}
                  </span>
                  <span className="text-sm font-medium tabular-nums">{clock(s._at)}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function ChairmanDashboard() {
  const news = useNews()
  const auth = useAuth ? useAuth() : null
  const name = firstName(auth)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">
          {name ? `Hello, ${name}. Welcome back` : 'Welcome back'}
        </h1>
        <p className="text-sm text-gray-500 mt-1">{todayLabel()}</p>
      </div>
      <OverviewCards news={news} />
      <NewsPipeline news={news} />
      <CurrentlyBroadcasting news={news} />
    </div>
  )
}