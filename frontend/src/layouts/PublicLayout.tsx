import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BookmarkIcon, CloseIcon, MenuIcon, SearchIcon } from '../components/icons'
import { Wordmark } from '../components/Wordmark'
import { useBookmarks } from '../features/bookmarks/bookmarks'
import { getData } from '../services/api'
import type { Category } from '../types'

type Panel = 'menu' | 'search'

export function PublicLayout() {
  const bookmarkCount = useBookmarks().length
  const navigate = useNavigate()
  const location = useLocation()
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState('')
  // Panels belong to the page they were opened on, so navigating closes them.
  const [open, setOpen] = useState<{ panel: Panel; path: string } | null>(null)
  const panel = open?.path === location.pathname ? open.panel : null
  const toggle = (p: Panel) => setOpen(panel === p ? null : { panel: p, path: location.pathname })
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getData<Category[]>('/categories').then(setCategories, () => setCategories([]))
  }, [])

  useEffect(() => {
    if (panel === 'search') searchRef.current?.focus()
    if (!panel) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  const links = [
    { to: '/', label: 'ข่าว' },
    { to: '/newspaper', label: 'หนังสือพิมพ์' },
    ...categories.map((c) => ({ to: `/category/${c.slug}`, label: c.name })),
  ]

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-2">
        ข้ามไปยังเนื้อหา
      </a>
      <header className="sticky top-0 z-30 border-b border-rule bg-white">
        <div className="relative mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 lg:h-16">
          <div>
            <button type="button" onClick={() => toggle('menu')} aria-label="เมนูทั้งหมด" aria-expanded={panel === 'menu'} className="-ml-1 flex p-1 text-accent">
              <MenuIcon />
            </button>
          </div>
          <Link to="/" aria-label="Jumba Online หน้าแรก">
            <Wordmark />
          </Link>
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <Link to="/bookmarks" aria-label={`ข่าวที่บันทึกไว้ ${bookmarkCount} รายการ`} className="relative flex p-1.5 text-accent">
              <BookmarkIcon />
              {bookmarkCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] leading-4 font-bold text-white">
                  {bookmarkCount}
                </span>
              )}
            </Link>
            <button type="button" onClick={() => toggle('search')} aria-label="ค้นหา" aria-expanded={panel === 'search'} className="flex p-1.5 text-accent">
              <SearchIcon />
            </button>
          </div>
        </div>

        <nav aria-label="หมวดหมู่" className="hidden h-12 lg:block">
          <ul className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 overflow-x-auto px-4">
            {links.map((l) => (
              <li key={l.to} className="shrink-0">
                <NavLink
                  to={l.to}
                  end={l.to === '/'}
                  className={({ isActive }) =>
                    `font-display text-[17px] whitespace-nowrap transition-colors hover:text-accent ${isActive ? 'text-accent' : 'text-ink'}`
                  }
                >
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {panel === 'search' && (
          <div className="absolute inset-x-0 top-full border-b border-rule bg-white shadow-lg">
            <form onSubmit={onSearch} role="search" className="mx-auto flex max-w-2xl gap-2 px-4 py-4">
              <label htmlFor="site-search" className="sr-only">
                ค้นหาข่าว
              </label>
              <input
                ref={searchRef}
                id="site-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาข่าว…"
                className="input rounded-full px-4"
              />
              <button type="submit" className="btn-primary rounded-full px-5">
                ค้นหา
              </button>
            </form>
          </div>
        )}
      </header>

      {panel === 'menu' && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="เมนูทั้งหมด">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="ปิดเมนู" onClick={() => setOpen(null)} />
          <nav className="absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-rule px-4 py-3">
              <Wordmark />
              <button type="button" onClick={() => setOpen(null)} aria-label="ปิดเมนู" className="p-1 text-ink-soft">
                <CloseIcon />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto py-2">
              {[...links.slice(0, 2), { to: '/archive', label: 'หนังสือพิมพ์ฉบับย้อนหลัง' }, ...links.slice(2), { to: '/bookmarks', label: 'ข่าวที่บันทึกไว้' }].map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    className={({ isActive }) =>
                      `block px-5 py-2.5 font-display text-lg hover:bg-paper-dark ${isActive ? 'text-accent' : 'text-ink'}`
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-rule bg-paper-dark">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-soft">
          <Wordmark />
          <span>© {new Date().getFullYear()} Jumba Online สงวนลิขสิทธิ์</span>
        </div>
      </footer>
    </div>
  )
}
