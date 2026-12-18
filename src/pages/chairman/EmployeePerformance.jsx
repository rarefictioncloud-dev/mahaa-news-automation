import useNews from '../../hooks/useNews'
import PageHeader from '../../components/common/PageHeader'
import DataTable from '../../components/common/DataTable'
import { avg, fmt, timeSplit } from '../../utils/timeCalculator'
export default function EmployeePerformance(){
  const news = useNews()
  const rows = [...new Set(news.map(n=>n.employee))].map(name=>{
    const mine = news.filter(n=>n.employee===name)
    return {id:name, name, count:mine.length, done:mine.filter(n=>n.stage===5).length, active:avg(mine.map(n=>timeSplit(n.events).active))}
  })
  return <><PageHeader title="Employee performance"/><DataTable rows={rows} columns={[{label:'Employee',render:r=>r.name},{label:'Stories',render:r=>r.count},{label:'Broadcast',render:r=>r.done},{label:'Average active time',render:r=>fmt(r.active)}]}/></>
}
