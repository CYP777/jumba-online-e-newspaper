import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BellIcon, ChevronDown, ExternalLinkIcon, LogoutIcon, MenuIcon } from '../../components/icons'
import { Logo } from '../../components/Logo'
import { useAsync } from '../../hooks/useAsync'
import { request } from '../../services/api'
import { formatDateTime, formatEditionDate } from '../../services/format'
import type { Notification, Role } from '../../types'
import { ADMIN_ROLES, EDITORIAL_ROLES, hasRole, useAuth } from '../auth/auth-context'
import { PUBLIC_SITE_URL, ROLE_LABEL } from './constants'

type NavItem = { to: string; label: string; roles?: Role[] }

/** Grouped by the job: the newsroom's work first, the system's upkeep below it. */
const NAV: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/', label: 'ภาพรวม' },
      { to: '/articles', label: 'บทความ' },
      { to: '/editions', label: 'สรุปข่าวประจำวัน', roles: EDITORIAL_ROLES },
      { to: '/media', label: 'คลังสื่อ' },
      { to: '/categories', label: 'หมวดหมู่', roles: EDITORIAL_ROLES },
    ],
  },
  {
    label: 'ผู้ดูแลระบบ',
    items: [
      { to: '/users', label: 'ผู้ใช้งาน', roles: ADMIN_ROLES },
      { to: '/settings', label: 'ตั้งค่าระบบ', roles: ADMIN_ROLES },
      { to: '/audit', label: 'บันทึกกิจกรรม', roles: ADMIN_ROLES },
    ],
  },
]

export function AdminLayout() {
  const { user } = useAuth()
  const location = useLocation()
  // The mobile sidebar belongs to the page it was opened on.
  const [sidebarPath, setSidebarPath] = useState<string | null>(null)
  const sidebarOpen = sidebarPath === location.pathname

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-58 flex-col border-r border-rule bg-paper-dark transition-transform duration-200 motion-reduce:transition-none lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-15 items-center px-5">
          <Link to="/" aria-label="Jumbaa Online ระบบจัดการ หน้าภาพรวม">
            <Logo className="h-7" />
          </Link>
        </div>
        <nav aria-label="เมนูระบบจัดการ" className="flex-1 overflow-y-auto px-3 pt-4 pb-6">
          {NAV.map((group, gi) => {
            const items = group.items.filter((n) => !n.roles || hasRole(user, n.roles))
            if (items.length === 0) return null
            return (
              <div key={gi} className={gi > 0 ? 'mt-6 border-t border-rule pt-4' : ''}>
                {group.label && <p className="mb-1 px-3 text-[13px] text-ink-soft">{group.label}</p>}
                <ul>
                  {items.map((n) => (
                    <li key={n.to}>
                      <NavLink
                        to={n.to}
                        end={n.to === '/'}
                        className={({ isActive }) =>
                          `flex min-h-10 items-center border-l-[3px] px-3 text-[15px] transition-colors duration-100 ${
                            isActive ? 'border-accent-line bg-panel font-semibold text-ink' : 'border-transparent text-ink-soft hover:bg-paper/60 hover:text-ink'
                          }`
                        }
                      >
                        {n.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>
        <a href={PUBLIC_SITE_URL} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-2 border-t border-rule px-5 text-sm text-ink-soft hover:text-ink">
          ดูหน้าเว็บ <ExternalLinkIcon />
        </a>
      </aside>
      {sidebarOpen && <button type="button" aria-label="ปิดเมนู" className="fixed inset-0 z-30 bg-scrim lg:hidden" onClick={() => setSidebarPath(null)} />}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b border-rule bg-paper px-4 sm:px-8">
          <button type="button" className="btn-ghost -ml-2 px-2 lg:hidden" aria-label="เปิดเมนู" onClick={() => setSidebarPath(location.pathname)}>
            <MenuIcon className="size-6" />
          </button>
          <p className="hidden font-serif text-[15px] text-ink-soft sm:block">{formatEditionDate(new Date().toISOString())}</p>
          <div className="ml-auto flex items-center gap-1">
            <NotificationsMenu />
            <UserMenu key={location.pathname} />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Account dropdown. Keyed by pathname in the header, so navigating closes it. */
function UserMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="btn-ghost gap-1.5 px-3"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`บัญชีผู้ใช้ ${user?.name ?? ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="hidden max-w-48 truncate text-sm font-semibold sm:block">{user?.name}</span>
        <ChevronDown />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-56 rounded-lg border border-rule bg-panel py-1 shadow-pop">
          <div className="border-b border-rule px-4 py-2">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            {user && <p className="text-[13px] text-ink-soft">{ROLE_LABEL[user.role]}</p>}
          </div>
          <Link role="menuitem" to="/profile" className="block px-4 py-2 text-sm">
            โปรไฟล์
          </Link>
          <button role="menuitem" type="button" className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-danger" onClick={() => logout()}>
            <LogoutIcon /> ออกจากระบบ
          </button>
        </div>
      )}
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
          <span className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-sm bg-danger px-1 text-[11px] leading-4 font-semibold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-lg border border-rule bg-panel shadow-pop">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2">
            <span className="font-semibold">การแจ้งเตือน</span>
            {unread > 0 && (
              <button
                type="button"
                className="text-[13px] text-accent-dark underline-offset-2 hover:underline"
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
                <button type="button" onClick={() => openItem(n)} className={`block w-full border-l-[3px] px-4 py-3 text-left text-sm hover:bg-paper-dark ${n.readAt ? 'border-transparent text-ink-soft' : 'border-accent-line font-medium'}`}>
                  {!n.readAt && <span className="sr-only">ยังไม่อ่าน: </span>}
                  {n.message}
                  <span className="mt-0.5 block text-[13px] font-normal text-ink-soft">{formatDateTime(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
