import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { FullPageSpinner } from '../components/ui/Spinner'
import { LoginPage } from '../features/auth/LoginPage'
import { HomePage } from '../features/home/HomePage'
import { AnnotatePage } from '../features/annotate/AnnotatePage'
import { AdminPage } from '../features/admin/AdminPage'
import { NotFoundPage } from '../features/NotFoundPage'
import { RequireAdmin, RequireSession } from './guards'
import { Shell } from './Shell'

// Component gallery for reviewing the design system; development builds only.
const UiKitPage = import.meta.env.DEV ? lazy(() => import('../features/dev/UiKitPage')) : null

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireSession>
            <Shell />
          </RequireSession>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="annotate" element={<AnnotatePage />} />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        {UiKitPage && (
          <Route
            path="dev/ui"
            element={
              <Suspense fallback={<FullPageSpinner />}>
                <UiKitPage />
              </Suspense>
            }
          />
        )}
        <Route path="home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
