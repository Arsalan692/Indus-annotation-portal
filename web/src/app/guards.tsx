import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { FullPageSpinner } from '../components/ui/Spinner'
import { useSession } from './session'

/** Pages behind sign-in. Unsigned visitors go to /login and come back afterwards. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status, session } = useSession()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session } = useSession()
  if (session?.role !== 'admin') return <Navigate to="/" replace />
  return children
}
