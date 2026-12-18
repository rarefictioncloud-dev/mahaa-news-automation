import { Navigate, Outlet } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
export default function DepartmentRoute({ department }){
  const { user } = useAuth()
  return user.department === department ? <Outlet/> : <Navigate to="/manager" replace/>
}