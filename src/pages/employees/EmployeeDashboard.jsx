import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, ClipboardList, CheckCircle2, Newspaper, ArrowRight, Inbox } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import NewsCard from '../../components/news/NewsCard'
import ReportingForm from '../../sections/reporting/ReportingForm'
import { subscribeAssigned, subscribeSent, sendToCoordinationDesk } from '../../services/submissions'
import { subscribeMyDesk } from '../../services/desk'
import { DESK_TEAM } from '../../utils/constants'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Empty({ icon: Icon, children }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-12 text-center text-neutral-400">
      <Icon size={28} /><p>{children}</p>
    </div>
  )
}

export default function EmployeeDashboard() {
  const { user } = useAuth()
  const isDesk = DESK_TEAM.includes(user.department)
  // Field Reporting sends to the coordination desk; the Input Manager approves it on to the News Desk
  const isField = user.department === 'Field Reporting'
  const [assigned, setAssigned] = useState([])
  const [sent, setSent] = useState([])
  const [queue, setQueue] = useState([])
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const onError = e => setError(e.message)
    const stops = [subscribeAssigned(user.uid, setAssigned, onError)]
    if (isDesk) stops.push(subscribeMyDesk(user.uid, setQueue, onError))
    else stops.push(subscribeSent(user.uid, setSent, onError))
    return () => stops.forEach(stop => stop())
  }, [user.uid, isDesk])

  const send = async data => {
    await sendToCoordinationDesk(data, user)
    setOpen(false)
    setNotice(
      isField
        ? 'Sent to the coordination desk. The Input Manager will review it.'
        : 'Sent for input review.'
    )
    setTimeout(() => setNotice(''), 4000)
  }

  const first = (user.name || 'there').split(' ')[0]
  const summary = isDesk
    ? (queue.length ? `${queue.length} ${queue.length === 1 ? 'story is' : 'stories are'} assigned to you in the desk queue.` : 'Nothing is assigned to you in the desk queue yet.')
    : (assigned.length ? `You have ${assigned.length} assigned ${assigned.length === 1 ? 'task' : 'tasks'}.` : 'No tasks are assigned to you right now.')

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#e11212] via-brand to-[#5a0000] p-6 text-white shadow-xl shadow-red-900/20 md:p-8">
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-white/5" />
        <p className="text-sm text-white/80">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{greeting()}, {first}</h1>
        <p className="mt-2 max-w-md text-white/80">{summary}</p>
        {isDesk ? (
          <Link to="/employee/queue" className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-brand shadow-lg transition active:scale-95">
            <Inbox size={18} /> Check desk queue
          </Link>
        ) : (
          <button onClick={() => setOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 font-semibold text-brand shadow-lg transition active:scale-95">
            <Send size={18} /> {isField ? 'Send news to coordination desk' : 'Send news to news desk'}
          </button>
        )}
      </section>

      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-700">
          <CheckCircle2 size={18} /> {notice}
        </p>
      )}
      {error && <p role="alert" className="text-brand">{error}</p>}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">Assigned to you</h2>
          {assigned.length > 2 && (
            <Link to="/employee/tasks" className="flex items-center gap-1 text-sm font-medium text-brand">View all <ArrowRight size={16} /></Link>
          )}
        </div>
        {assigned.length
          ? <div className="grid gap-4 lg:grid-cols-2">{assigned.slice(0, 2).map(t => <NewsCard key={t.id} item={t} />)}</div>
          : <Empty icon={ClipboardList}>New assignments from the Input head appear here instantly.</Empty>}
      </section>

      {!isDesk && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Sent by you</h2>
          {sent.length
            ? <div className="grid gap-4 lg:grid-cols-2">{sent.map(t => <NewsCard key={t.id} item={t} />)}</div>
            : <Empty icon={Newspaper}>Stories you send will be listed here.</Empty>}
        </section>
      )}

      {open && <ReportingForm onSubmit={send} onClose={() => setOpen(false)} isField={isField} />}
    </div>
  )
}