import { Navigate, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { HOME } from '../utils/constants'
export default function RoleBasedRoute({role}){
  const {user,loading} = useAuth()
  if (loading) return <p className="p-6">Loading…</p>
  if (!user) return <Navigate to="/login" replace/>
  return user.role === role ? <Outlet/> : <Navigate to={HOME[user.role] ?? '/login'} replace/>
}