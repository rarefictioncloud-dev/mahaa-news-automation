import { useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import NewsCard from '../../components/news/NewsCard'
import { subscribeAssigned } from '../../services/submissions'

export default function MyTasks() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState([])
  const [error, setError] = useState('')
  useEffect(() => subscribeAssigned(user.uid, setTasks, e => setError(e.message)), [user.uid])

  return (
    <>
      <PageHeader title="My tasks" />
      {error && <p role="alert" className="mb-4 text-brand">{error}</p>}
      {tasks.length
        ? <div className="grid gap-4 lg:grid-cols-2">{tasks.map(t => <NewsCard key={t.id} item={t} />)}</div>
        : (
          <div className="card flex flex-col items-center gap-2 py-16 text-center text-neutral-400">
            <ClipboardList size={28} /><p>No tasks have been assigned to you yet.</p>
          </div>
        )}
    </>
  )
}