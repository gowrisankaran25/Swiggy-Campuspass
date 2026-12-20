import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth, homeForRole } from '../context/AuthContext'
import { LogoMark } from './Logo'

export function FullScreenLoader({ label = 'Setting the table…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream">
      <LogoMark size={52} className="animate-pulse" />
      <p className="flex items-center gap-2 text-sm font-bold text-ink-500">
        <Loader2 size={15} className="animate-spin" /> {label}
      </p>
    </div>
  )
}

export default function ProtectedRoute({ allowedRoles, allowUnverified = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenLoader />

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={homeForRole(user)} replace />
  }

  if (user.role === 'student' && !user.is_verified && !allowUnverified && location.pathname !== '/verify') {
    return <Navigate to="/verify" replace />
  }

  return <Outlet />
}
