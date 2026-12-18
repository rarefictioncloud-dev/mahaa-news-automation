import useNews from '../../hooks/useNews'
import PageHeader from '../../components/common/PageHeader'
import { timeSplit } from '../../utils/timeCalculator'
import { STAGES } from '../../utils/newsStatus'
export default function ManagementReports(){
  const news = useNews()
  const download = () => {
    const rows = [['ID','Story','Employee','Department','Status','Active min','Waiting min'],
      ...news.map(n=>{const t=timeSplit(n.events); return [n.id,n.title,n.employee,n.department,STAGES[n.stage],Math.round(t.active),Math.round(t.waiting)]})]
    const csv = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='mahaa-news-report.csv'; a.click()
    URL.revokeObjectURL(a.href)
  }
  return <><PageHeader title="Management reports"/><p className="mb-4">Status and time report for {news.length} stories.</p>
    <button onClick={download} className="bg-brand text-white px-4 py-2 rounded">Download CSV</button></>
}
