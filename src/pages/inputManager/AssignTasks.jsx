import { useEffect, useState } from 'react'
import useAuth from '../../hooks/useAuth'
import PageHeader from '../../components/common/PageHeader'
import DataTable from '../../components/common/DataTable'
import StatusBadge from '../../components/common/StatusBadge'
import NewsAssignmentForm from '../../sections/coordination/NewsAssignmentForm'
import { assignTask, subscribeEmployees, subscribeMyTasks } from '../../services/assignments'

export default function AssignTasks(){
  const { user } = useAuth()
  const [employees, setEmployees] = useState([]), [tasks, setTasks] = useState([]), [error, setError] = useState('')
  useEffect(() => {
    const a = subscribeEmployees(setEmployees, e => setError(e.message))
    const b = subscribeMyTasks(user.uid, setTasks, e => setError(e.message))
    return () => { a(); b() }
  }, [user.uid])

  return <>
    <PageHeader title="Assign tasks"/>
    {error && <p role="alert" className="mb-4 text-brand">{error}</p>}
    <div className="grid items-start gap-6 xl:grid-cols-[380px_1fr]">
      <NewsAssignmentForm employees={employees} onSubmit={data => assignTask(data, user)}/>
      <DataTable rows={tasks} columns={[
        { label:'Story', render:t => <b>{t.title}</b> },
        { label:'Assigned to', render:t => t.employee },
        { label:'Department', render:t => t.department },
        { label:'Status', render:t => <StatusBadge stage={t.stage}/> },
      ]}/>
    </div>
  </>
}