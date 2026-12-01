import { Link } from 'react-router'
import { ChevronRight, HomeIcon } from './icons'

type Crumb = { label: string; to?: string }

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="breadcrumb" className="mx-auto max-w-6xl px-4 pt-4">
      <ol className="flex items-center justify-center gap-2 rounded bg-paper-dark px-3 py-1.5 font-display text-sm text-ink-soft">
        <li>
          <Link to="/" aria-label="หน้าแรก" className="flex text-ink hover:text-accent">
            <HomeIcon />
          </Link>
        </li>
        {items.map((item, i) => (
          <li key={item.label} className="flex min-w-0 items-center gap-2">
            <ChevronRight className="size-3.5 shrink-0" />
            {item.to && i < items.length - 1 ? (
              <Link to={item.to} className="truncate hover:text-accent">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
