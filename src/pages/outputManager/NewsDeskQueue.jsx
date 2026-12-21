import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Inbox } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import NewsCard from '../../components/news/NewsCard'
import { subscribeDesk } from '../../services/desk'
import { HOME } from '../../utils/constants'

export default function NewsDeskQueue() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => subscribeDesk(setItems, e => setError(e.message)), [])
  const sorted = [...items].sort((a, b) => (b.newsType === 'Breaking News') - (a.newsType === 'Breaking News'))

  return (
    <>
      <PageHeader title="Desk queue" />
      {error && <p role="alert" className="mb-4 text-brand">{error}</p>}
      {sorted.length
        ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {sorted.map(n => (
              <Link key={n.id} to={`${HOME[user.role]}/queue/${n.id}`} className="block rounded-3xl transition hover:-translate-y-0.5 focus-visible:ring-4 ring-brand/30">
                <NewsCard item={n} />
              </Link>
            ))}
          </div>
        )
        : (
          <div className="card flex flex-col items-center gap-2 py-16 text-center text-neutral-400">
            <Inbox size={28} /><p>Stories approved by the Input Manager appear here.</p>
          </div>
        )}
    </>
  )
}