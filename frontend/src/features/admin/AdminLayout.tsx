import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BellIcon, ExternalLinkIcon, MenuIcon } from '../../components/icons'
import { Wordmark } from '../../components/Wordmark'
import { useAsync } from '../../hooks/useAsync'
import { request } from '../../services/api'
import { formatDateTime } from '../../services/format'
import type { Notification, Role } from '../../types'
import { ADMIN_ROLES, EDITORIAL_ROLES, hasRole, useAuth } from '../auth/auth-context'
import { PUBLIC_SITE_URL, ROLE_LABEL } from './constants'

const NAV: { to: string; label: string; roles?: Role[] }[] = [
  { to: '/', label: 'ภาพรวม' },
  { to: '/articles', label: 'บทความ' },
  { to: '/editions', label: 'ฉบับหนังสือพิมพ์', roles: EDITORIAL_ROLES },
  { to: '/media', label: 'คลังสื่อ' },
  { to: '/categories', label: 'หมวดหมู่', roles: EDITORIAL_ROLES },
  { to: '/users', label: 'ผู้ใช้งาน', roles: ADMIN_ROLES },
  { to: '/settings', label: 'ตั้งค่าระบบ', roles: ADMIN_ROLES },
  { to: '/audit', label: 'บันทึกกิจกรรม', roles: ADMIN_ROLES },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  // The mobile sidebar belongs to the page it was opened on.
  const [sidebarPath, setSidebarPath] = useState<string | null>(null)
  const sidebarOpen = sidebarPath === location.pathname

  return (
    <div className="min-h-dvh bg-paper-dark lg:grid lg:grid-cols-[15rem_1fr]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 border-r border-rule bg-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center border-b border-rule px-4">
          <Link to="/">
            <Wordmark />
          </Link>
        </div>
        <nav aria-label="เมนูระบบจัดการ" className="p-3">
          <ul className="space-y-0.5">
            {NAV.filter((n) => !n.roles || hasRole(user, n.roles)).map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  end={n.to === '/'}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 font-display text-[15px] ${isActive ? 'bg-accent/10 font-medium text-accent-dark' : 'text-ink hover:bg-paper-dark'}`
                  }
                >
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      {sidebarOpen && <button type="button" aria-label="ปิดเมนู" className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setSidebarPath(null)} />}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-rule bg-white px-4">
          <button type="button" className="text-accent lg:hidden" aria-label="เปิดเมนู" onClick={() => setSidebarPath(location.pathname)}>
            <MenuIcon className="size-6" />
          </button>
          <a href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer" className="btn-ghost hidden sm:inline-flex">
            ดูหน้าเว็บ <ExternalLinkIcon />
          </a>
          <div className="ml-auto flex items-center gap-2">
            <NotificationsMenu />
            <Link to="/profile" className="hidden text-right leading-tight sm:block">
              <span className="block text-sm font-semibold">{user?.name}</span>
              <span className="block text-xs text-ink-soft">{user && ROLE_LABEL[user.role]}</span>
            </Link>
            <button type="button" className="btn-ghost" onClick={() => logout()}>
              ออกจากระบบ
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function NotificationsMenu() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { data, reload } = useAsync(
    (signal) => request<{ data: Notification[]; unread: number }>('/notifications', { query: { limit: 10 }, signal }),
    [],
  )
  const unread = data?.unread ?? 0

  const openItem = async (n: Notification) => {
    setOpen(false)
    if (!n.readAt) await request(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => undefined)
    reload()
    if (n.link) navigate(n.link)
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="btn-ghost relative"
        aria-expanded={open}
        aria-label={`การแจ้งเตือน ${unread} รายการที่ยังไม่อ่าน`}
        onClick={() => {
          setOpen((v) => !v)
          reload()
        }}
      >
        <BellIcon />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-4 font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-rule bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2">
            <span className="font-display font-semibold">การแจ้งเตือน</span>
            {unread > 0 && (
              <button
                type="button"
                className="text-xs text-accent hover:underline"
                onClick={async () => {
                  await request('/notifications/read-all', { method: 'POST' })
                  reload()
                }}
              >
                อ่านทั้งหมด
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {data?.data.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-soft">ไม่มีการแจ้งเตือน</li>}
            {data?.data.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => openItem(n)} className={`block w-full px-4 py-3 text-left text-sm hover:bg-paper-dark ${n.readAt ? 'text-ink-soft' : 'font-medium'}`}>
                  {!n.readAt && <span className="mr-1.5 inline-block size-2 rounded-full bg-accent" aria-label="ยังไม่อ่าน" />}
                  {n.message}
                  <span className="mt-0.5 block text-xs font-normal text-ink-soft">{formatDateTime(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
