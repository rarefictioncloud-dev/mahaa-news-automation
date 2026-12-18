import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import BroadcastStory from '../../components/news/BroadcastStory'
import { subscribeBroadcastBoard, assignBroadcast } from '../../services/broadcast'
import { subscribeDepartmentEmployees } from '../../services/users'
import { toMillis } from '../../utils/dateFormatter'
import { BROADCAST_DEPT } from '../../utils/constants'

const TABS = [
  ['Broadcast Queue', 'To assign'],
  ['On Air Prep', 'With the team'],
  ['Broadcasted', 'Broadcast'],
]

// Local "YYYY-MM-DDTHH:mm" for <input type="datetime-local">
const localInput = d => {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function AssignBox({ story, team, user, onError }) {
  const [memberId, setMemberId] = useState('')
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)

  const assign = async () => {
    const member = team.find(m => m.id === memberId)
    const date = when ? new Date(when) : null
    if (!member || !date || Number.isNaN(date.getTime())) return
    if (date.getTime() < Date.now() - 60000) {
      onError('The broadcast time cannot be in the past.')
      return
    }
    setBusy(true)
    onError('')
    try {
      await assignBroadcast(story, member, date, user)
    } catch (e) {
      onError(e.message)
      setBusy(false)
    }
  }

  if (!team.length) {
    return <p className="text-sm text-gray-500">There are no active employees in Broadcasting. Add them from Team.</p>
  }

  const input = 'rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-black'

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-gray-500">
          Team member
          <select value={memberId} onChange={e => setMemberId(e.target.value)} className={`${input} mt-1 block`}>
            <option value="">Choose team member</option>
            {team.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-gray-500">
          Broadcast date and time
          <input
            type="datetime-local"
            value={when}
            min={localInput(new Date())}
            onChange={e => setWhen(e.target.value)}
            className={`${input} mt-1 block`}
          />
        </label>
      </div>
      <button
        type="button"
        disabled={!memberId || !when || busy}
        onClick={assign}
        className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        {busy && <Loader2 size={16} className="animate-spin" />} Assign for broadcast
      </button>
    </div>
  )
}

export default function BroadcastingQueue() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [team, setTeam] = useState([])
  const [tab, setTab] = useState('Broadcast Queue')
  const [error, setError] = useState('')

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = [
      subscribeBroadcastBoard(setItems, onError),
      subscribeDepartmentEmployees(BROADCAST_DEPT, setTeam, onError),
    ]
    return () => stops.forEach(stop => stop())
  }, [])

  // With the team: soonest broadcast first. Other tabs keep newest first.
  const shown = items
    .filter(s => s.destination === tab)
    .sort((a, b) =>
      tab === 'On Air Prep'
        ? (toMillis(a.broadcastAt) ?? Infinity) - (toMillis(b.broadcastAt) ?? Infinity)
        : 0
    )
  const count = dest => items.filter(s => s.destination === dest).length

  return (
    <>
      <PageHeader title="Broadcast queue" />

      {error && <p role="alert" className="mb-3 text-sm text-[#C8102E]">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([dest, label]) => (
          <button
            key={dest}
            type="button"
            onClick={() => setTab(dest)}
            className={`rounded-xl border px-3 py-2 text-sm font-medium ${
              tab === dest
                ? 'border-[#C8102E] bg-[#C8102E] text-white'
                : 'border-gray-200 bg-white text-black hover:bg-gray-50'
            }`}
          >
            {label} ({count(dest)})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-sm text-gray-500">
          {tab === 'Broadcast Queue' ? 'Nothing is waiting for assignment.' : 'No stories here yet.'}
        </p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {shown.map(s => (
            <BroadcastStory key={s.id} story={s}>
              {tab === 'Broadcast Queue' && <AssignBox story={s} team={team} user={user} onError={setError} />}
              {tab === 'On Air Prep' && (
                <p className="text-sm text-gray-700">Assigned to <span className="font-semibold">{s.broadcasterName}</span></p>
              )}
              {tab === 'Broadcasted' && (
                <p className="text-sm text-gray-700">Broadcast by <span className="font-semibold">{s.broadcasterName}</span></p>
              )}
            </BroadcastStory>
          ))}
        </div>
      )}
    </>
  )
}