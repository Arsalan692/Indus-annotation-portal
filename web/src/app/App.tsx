import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { FullPageSpinner } from '../components/ui/Spinner'
import { LoginPage } from '../features/auth/LoginPage'
import { HomePage } from '../features/home/HomePage'
import { AnnotateIndexPage } from '../features/annotate/AnnotateIndexPage'
import { AnnotateSamplePage } from '../features/annotate/AnnotateSamplePage'
import { AdminPage } from '../features/admin/AdminPage'
import { NotFoundPage } from '../features/NotFoundPage'
import { annotationStore } from '../store'
import { RequireAdmin, RequireSession } from './guards'
import { PortalDataProvider } from './PortalDataProvider'
import { Shell } from './Shell'

// Component gallery for reviewing the design system; development builds only.
const UiKitPage = import.meta.env.DEV ? lazy(() => import('../features/dev/UiKitPage')) : null

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<LoginPage mode="signup" />} />
      <Route
        element={
          <RequireSession>
            <PortalDataProvider store={annotationStore}>
              <Shell />
            </PortalDataProvider>
          </RequireSession>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="annotate" element={<AnnotateIndexPage />} />
        <Route path="annotate/:code" element={<AnnotateSamplePage />} />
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
