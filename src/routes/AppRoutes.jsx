import { Routes, Route, Navigate } from 'react-router-dom'
import DashboardLayout from '../components/layout/DashboardLayout'
import ChairmanDashboard from '../pages/chairman/ChairmanDashboard'
import NewsMonitoring from '../pages/chairman/NewsMonitoring'
import DepartmentAnalytics from '../pages/chairman/DepartmentAnalytics'
import ProcessingAnalytics from '../pages/chairman/ProcessingAnalytics'
import ManagementReports from '../pages/chairman/ManagementReports'
import InputDashboard from '../pages/inputManager/InputDashboard'
import IncomingNews from '../pages/inputManager/IncomingNews'
import EmployeeDashboard from '../pages/employees/EmployeeDashboard'
import MyTasks from '../pages/employees/MyTasks'
import DeskQueue from '../pages/employees/DeskQueue'
import NcrQueue from '../pages/employees/NcrQueue'
import FlowWatch from '../components/news/FlowWatch'
import RoleBasedRoute from './RoleBasedRoute'
import Login from '../pages/auth/Login'
import Team from '../pages/shared/Team'
import Attendance from '../pages/shared/Attendance'
import useAuth from '../hooks/useAuth'
import { HOME, INPUT_DEPT, DESK_DEPT, BROADCAST_DEPT } from '../utils/constants'

// The department whose people (besides the Chairman) may see who has come to work.
// Keep in sync with HR_DEPT in DashboardLayout.jsx and isHr() in firestore.rules.
const HR_DEPT = 'HR'

// Managers only watch their department. No approvals.
function ManagerHome() {
  const { user } = useAuth()
  if (user.department === INPUT_DEPT) return <InputDashboard />
  if (user.department === DESK_DEPT) {
    return <FlowWatch title="News Desk" show={['received', 'forwarded', 'notSelected', 'waiting']} />
  }
  if (user.department === BROADCAST_DEPT) return <FlowWatch title="Broadcasting (NCR)" />
  return <Navigate to="team" replace />
}

function EmployeeHome() {
  const { user } = useAuth()
  if (user.department === BROADCAST_DEPT) return <NcrQueue />
  return <EmployeeDashboard />
}

// Attendance (who has come to work): only the Chairman and HR. Anyone else goes back to their home page.
function AttendanceGate() {
  const { user } = useAuth()
  const allowed = user.role === 'chairman' || user.department === HR_DEPT
  return allowed ? <Attendance /> : <Navigate to={HOME[user.role] || '/login'} replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RoleBasedRoute role="chairman" />}>
        <Route path="/chairman" element={<DashboardLayout />}>
          <Route index element={<ChairmanDashboard />} />
          <Route path="monitoring" element={<NewsMonitoring />} />
          <Route path="departments" element={<DepartmentAnalytics />} />
          <Route path="processing" element={<ProcessingAnalytics />} />
          <Route path="reports" element={<ManagementReports />} />
          <Route path="attendance" element={<AttendanceGate />} />
          <Route path="team" element={<Team />} />
        </Route>
      </Route>
      <Route element={<RoleBasedRoute role="manager" />}>
        <Route path="/manager" element={<DashboardLayout />}>
          <Route index element={<ManagerHome />} />
          <Route path="attendance" element={<AttendanceGate />} />
          <Route path="team" element={<Team />} />
        </Route>
      </Route>
      <Route element={<RoleBasedRoute role="employee" />}>
        <Route path="/employee" element={<DashboardLayout />}>
          <Route index element={<EmployeeHome />} />
          <Route path="incoming" element={<IncomingNews />} />
          <Route path="queue" element={<DeskQueue />} />
          <Route path="tasks" element={<MyTasks />} />
          <Route path="attendance" element={<AttendanceGate />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}