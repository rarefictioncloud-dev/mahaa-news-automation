import { fmt, timeSplit } from '../../utils/timeCalculator'
import StatusBadge from '../../components/common/StatusBadge'

export default function BottleneckAnalysis({news}){
  const slow = news.filter(n => n.stage < 5)
    .map(n => ({ ...n, wait: timeSplit(n.events).waiting }))
    .sort((a,b) => b.wait - a.wait).slice(0,4)
  return (
    <section className="card">
      <h2 className="mb-4 font-semibold">Longest waiting stories</h2>
      {!slow.length && <p className="py-16 text-center text-neutral-400">No stories are waiting.</p>}
      <ul>
        {slow.map(n => (
          <li key={n.id} className="flex flex-wrap justify-between gap-2 border-t border-neutral-100 py-3">
            <span>{n.title}</span>
            <span className="flex items-center gap-3"><StatusBadge stage={n.stage}/>{fmt(n.wait)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}