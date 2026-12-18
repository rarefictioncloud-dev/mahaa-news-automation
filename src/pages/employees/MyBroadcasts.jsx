import { useEffect, useState } from 'react'
import { Loader2, Tv } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import BroadcastStory from '../../components/news/BroadcastStory'
import { subscribeMyBroadcasts, markBroadcasted } from '../../services/broadcast'
import { toMillis } from '../../utils/dateFormatter'

function MarkButton({ story, onError }) {
  const [busy, setBusy] = useState(false)
  const mark = async () => {
    setBusy(true)
    try {
      await markBroadcasted(story)
    } catch (e) {
      onError(e.message)
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={mark}
      className="inline-flex items-center gap-2 rounded-xl bg-[#C8102E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
    >
      {busy ? <Loader2 size={16} className="animate-spin" /> : <Tv size={16} />} Mark as broadcast
    </button>
  )
}

export default function MyBroadcasts() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')

  useEffect(() => subscribeMyBroadcasts(user.uid, setItems, e => setError(e.message)), [user.uid])

  // To broadcast: soonest scheduled time first (stories with no time go last)
  const todo = items
    .filter(s => s.destination === 'On Air Prep')
    .sort((a, b) => (toMillis(a.broadcastAt) ?? Infinity) - (toMillis(b.broadcastAt) ?? Infinity))
  const done = items.filter(s => s.destination === 'Broadcasted')

  return (
    <>
      <PageHeader title="My broadcasts" />
      {error && <p role="alert" className="mb-3 text-sm text-[#C8102E]">{error}</p>}

      <h2 className="mb-2 text-sm font-semibold text-black">To broadcast ({todo.length})</h2>
      {todo.length === 0 ? (
        <p className="mb-8 text-sm text-gray-500">Nothing is assigned to you right now.</p>
      ) : (
        <div className="mb-8 grid gap-4 xl:grid-cols-2">
          {todo.map(s => (
            <BroadcastStory key={s.id} story={s}>
              <MarkButton story={s} onError={setError} />
            </BroadcastStory>
          ))}
        </div>
      )}

      <h2 className="mb-2 text-sm font-semibold text-black">Broadcast ({done.length})</h2>
      {done.length === 0 ? (
        <p className="text-sm text-gray-500">Stories you have broadcast will be listed here.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {done.map(s => <BroadcastStory key={s.id} story={s} />)}
        </div>
      )}
    </>
  )
}