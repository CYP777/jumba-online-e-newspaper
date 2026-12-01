import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import { LoadingState } from '../../components/states'
import type { Role } from '../../types'
import { AuthProvider } from '../auth/AuthProvider'
import { ADMIN_ROLES, EDITORIAL_ROLES, hasRole, useAuth } from '../auth/auth-context'
import { AdminLayout } from './AdminLayout'
import { FeedbackProvider } from './components/feedback'
import { LoginPage } from './LoginPage'
import { ArticleEditorPage } from './pages/ArticleEditorPage'
import { ArticlesPage } from './pages/ArticlesPage'
import { AuditLogPage } from './pages/AuditLogPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { DashboardPage } from './pages/DashboardPage'
import { EditionEditorPage } from './pages/EditionEditorPage'
import { EditionsPage } from './pages/EditionsPage'
import { MediaPage } from './pages/MediaPage'
import { ProfilePage } from './pages/ProfilePage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'

/** Signed-in staff only; optionally restricted to roles. The server enforces the same rules. */
function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <LoadingState />
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && !hasRole(user, roles)) {
    return <p className="p-8 text-ink-soft">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</p>
  }
  return <Outlet />
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'articles', element: <ArticlesPage /> },
          { path: 'articles/new', element: <ArticleEditorPage /> },
          { path: 'articles/:id', element: <ArticleEditorPage /> },
          { path: 'media', element: <MediaPage /> },
          { path: 'profile', element: <ProfilePage /> },
          {
            element: <RequireAuth roles={EDITORIAL_ROLES} />,
            children: [
              { path: 'editions', element: <EditionsPage /> },
              { path: 'editions/:id', element: <EditionEditorPage /> },
              { path: 'categories', element: <CategoriesPage /> },
            ],
          },
          {
            element: <RequireAuth roles={ADMIN_ROLES} />,
            children: [
              { path: 'users', element: <UsersPage /> },
              { path: 'settings', element: <SettingsPage /> },
              { path: 'audit', element: <AuditLogPage /> },
            ],
          },
          { path: '*', element: <p className="p-8 text-ink-soft">ไม่พบหน้าที่ต้องการ</p> },
        ],
      },
    ],
  },
])

/** The CMS app (served on its own domain). Authentication lives only here. */
export default function AdminApp() {
  return (
    <AuthProvider>
      <FeedbackProvider>
        <RouterProvider router={router} />
      </FeedbackProvider>
    </AuthProvider>
  )
}
