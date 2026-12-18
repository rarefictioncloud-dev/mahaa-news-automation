import { STAGES } from '../../utils/newsStatus'
export default function NewsPipeline({news}){
  return (
    <section className="card">
      <h2 className="mb-4 font-semibold">News pipeline</h2>
      <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {STAGES.map((stage,i) => {
          const count = news.filter(n => n.stage === i).length
          return (
            <li key={stage} className={`rounded-2xl p-4 ${count ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-500'}`}>
              <p className="text-2xl font-bold">{count}</p>
              <p className="text-xs">{stage}</p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}