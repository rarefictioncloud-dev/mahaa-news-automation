import { Newspaper, Clock, Radio, Timer } from 'lucide-react'
import { avg, fmt, timeSplit } from '../../utils/timeCalculator'

export default function OverviewCards({news}){
  const done = news.filter(n => n.stage === 5)
  const items = [
    ['All stories', news.length, Newspaper, 'bg-blue-500'],
    ['Awaiting approval', news.filter(n => n.stage === 3).length, Clock, 'bg-orange-500'],
    ['Broadcast', done.length, Radio, 'bg-brand'],
    ['Average turnaround', done.length ? fmt(avg(done.map(n => timeSplit(n.events).total))) : '–', Timer, 'bg-emerald-500']
  ]
  return (
    <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {items.map(([label,value,Icon,color]) => (
        <div key={label} className="card">
          <span className={`grid h-10 w-10 place-items-center rounded-2xl text-white ${color}`}><Icon size={20}/></span>
          <dd className="mt-4 text-3xl font-bold">{value}</dd>
          <dt className="text-sm text-neutral-500">{label}</dt>
        </div>
      ))}
    </dl>
  )
}