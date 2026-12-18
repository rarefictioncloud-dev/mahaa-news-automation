import StatusBadge from '../common/StatusBadge'
import VideoPlayer from './VideoPlayer'

const typeColour = {
  'Breaking News': 'bg-brand text-white',
  'Prime Time': 'bg-violet-100 text-violet-700',
  'Entertainment': 'bg-pink-100 text-pink-700',
  'Low Priority': 'bg-neutral-100 text-neutral-600',
  'Regular': 'bg-blue-100 text-blue-700',
}
const when = t => t?.toDate?.().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) ?? ''

export default function NewsCard({ item, children, showVideo = true }) {
  const source = item.source === 'Others' ? item.sourceOther : item.source
  return (
    <article className="card flex flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {item.newsType && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${typeColour[item.newsType] ?? 'bg-neutral-100'}`}>{item.newsType}</span>}
        <StatusBadge item={item} />
        {!showVideo && item.video && <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs">Video attached</span>}
      </div>
      <h3 className="font-semibold">{item.title}</h3>
      <p className="mt-2 whitespace-pre-line text-sm text-neutral-600">{item.details}</p>
      {showVideo && <VideoPlayer video={item.video} />}
      <p className="mt-3 text-xs text-neutral-400">
        {item.employee && <>By {item.employee} · </>}{source && <>Source: {source} · </>}{when(item.createdAt)}
      </p>
      {children && <div className="mt-4 flex gap-2">{children}</div>}
    </article>
  )
}