import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { avg, timeSplit } from '../../utils/timeCalculator'

export default function PerformanceOverview({news, by='department', title='Time by department (minutes)'}){
  const data = [...new Set(news.map(n => n[by]))].map(name => {
    const t = news.filter(n => n[by] === name).map(n => timeSplit(n.events))
    return { name, Active: Math.round(avg(t.map(x => x.active))), Waiting: Math.round(avg(t.map(x => x.waiting))) }
  })
  return (
    <section className="card min-w-0">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {!data.length ? <p className="py-16 text-center text-neutral-400">The chart appears once stories are recorded.</p> : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data}>
            <XAxis dataKey="name" fontSize={12} axisLine={false} tickLine={false}/>
            <YAxis fontSize={12} axisLine={false} tickLine={false}/>
            <Tooltip cursor={{fill:'#f5f5f5'}}/><Legend/>
            <Bar dataKey="Active" fill="#C10000" radius={[8,8,0,0]}/>
            <Bar dataKey="Waiting" fill="#171717" radius={[8,8,0,0]}/>
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}