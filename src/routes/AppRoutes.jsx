import { Routes, Route, Navigate } from 'react-router-dom'
import DashboardLayout from '../components/layout/DashboardLayout'
import ChairmanDashboard from '../pages/chairman/ChairmanDashboard'
import NewsMonitoring from '../pages/chairman/NewsMonitoring'
import DepartmentAnalytics from '../pages/chairman/DepartmentAnalytics'
import ProcessingAnalytics from '../pages/chairman/ProcessingAnalytics'
import ManagementReports from '../pages/chairman/ManagementReports'
import InputDashboard from '../pages/inputManager/InputDashboard'
import AssignTasks from '../pages/inputManager/AssignTasks'
import InputApprovals from '../pages/inputManager/InputApprovals'
import DeskDashboard from '../pages/outputManager/DeskDashboard'
import NewsDeskQueue from '../pages/outputManager/NewsDeskQueue'
import NewsDeskDetail from '../pages/outputManager/NewsDeskDetail'
import OutputApprovals from '../pages/outputManager/OutputApprovals'
import BroadcastingQueue from '../pages/outputManager/BroadcastingQueue'
import EmployeeDashboard from '../pages/employees/EmployeeDashboard'
import MyTasks from '../pages/employees/MyTasks'
import MyBroadcasts from '../pages/employees/MyBroadcasts'
import RoleBasedRoute from './RoleBasedRoute'
import DepartmentRoute from './DepartmentRoute'
import Login from '../pages/auth/Login'
import Team from '../pages/shared/Team'
import useAuth from '../hooks/useAuth'
import { INPUT_DEPT, DESK_DEPT, BROADCAST_DEPT } from '../utils/constants'

function ManagerHome() {
  const { user } = useAuth()
  if (user.department === INPUT_DEPT) return <InputDashboard />
  if (user.department === DESK_DEPT) return <DeskDashboard />
  if (user.department === BROADCAST_DEPT) return <BroadcastingQueue />
  return <Navigate to="team" replace />
}

function EmployeeHome() {
  const { user } = useAuth()
  if (user.department === BROADCAST_DEPT) return <MyBroadcasts />
  return <EmployeeDashboard />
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
          <Route path="team" element={<Team />} />
        </Route>
      </Route>
      <Route element={<RoleBasedRoute role="manager" />}>
        <Route path="/manager" element={<DashboardLayout />}>
          <Route index element={<ManagerHome />} />
          <Route element={<DepartmentRoute department={INPUT_DEPT} />}>
            <Route path="assign" element={<AssignTasks />} />
            <Route path="approvals" element={<InputApprovals />} />
          </Route>
          <Route element={<DepartmentRoute department={DESK_DEPT} />}>
            <Route path="output-approvals" element={<OutputApprovals />} />
          </Route>
          <Route path="team" element={<Team />} />
        </Route>
      </Route>
      <Route element={<RoleBasedRoute role="employee" />}>
        <Route path="/employee" element={<DashboardLayout />}>
          <Route index element={<EmployeeHome />} />
          <Route path="tasks" element={<MyTasks />} />
          <Route path="queue" element={<NewsDeskQueue />} />
          <Route path="queue/:id" element={<NewsDeskDetail />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}