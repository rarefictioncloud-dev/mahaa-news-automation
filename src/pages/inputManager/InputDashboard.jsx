import { useEffect, useState } from 'react'
import { Check, X, Inbox } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import NewsCard from '../../components/news/NewsCard'
import { subscribeIncoming, reviewNews } from '../../services/intake'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function InputDashboard() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => subscribeIncoming(setItems, e => setError(e.message)), [])

  const act = (n, approve) => reviewNews(n, approve, user).catch(e => setError(e.message))
  // Breaking news first, then newest
  const sorted = [...items].sort((a, b) => (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News'))
  const first = (user.name || 'there').split(' ')[0]

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#e11212] via-brand to-[#5a0000] p-6 text-white shadow-xl shadow-red-900/20 md:p-8">
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{greeting()}, {first}</h1>
        <p className="mt-2 text-white/80">
          {items.length ? `${items.length} ${items.length === 1 ? 'story is' : 'stories are'} waiting for your review.` : 'No stories are waiting for review.'}
        </p>
      </section>

      {error && <p role="alert" className="text-brand">{error}</p>}

      <section>
        <h2 className="mb-3 text-xl font-bold">Incoming news</h2>
        {!sorted.length && (
          <div className="card flex flex-col items-center gap-2 py-14 text-center text-neutral-400">
            <Inbox size={28} /><p>News sent by employees appears here instantly.</p>
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {sorted.map(n => (
            <NewsCard key={n.id} item={n}>
              <button onClick={() => act(n, true)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 font-medium text-white transition active:scale-95">
                <Check size={18} /> Approve to news desk
              </button>
              <button onClick={() => act(n, false)} className="flex items-center justify-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 font-medium transition active:scale-95">
                <X size={18} /> Reject
              </button>
            </NewsCard>
          ))}
        </div>
      </section>
    </div>
  )
}