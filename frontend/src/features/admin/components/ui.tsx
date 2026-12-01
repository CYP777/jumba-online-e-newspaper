import { type ReactNode, useEffect, useRef } from 'react'
import type { ArticleStatus, EditionStatus } from '../../../types'
import { ARTICLE_STATUS_LABEL, EDITION_STATUS_LABEL } from '../constants'
import { CloseIcon } from '../../../components/icons'

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-muted-soft text-ink-soft',
  pending: 'bg-warn-soft text-warn',
  published: 'bg-accent-soft text-accent-dark',
  scheduled: 'bg-info-soft text-info',
  archived: 'bg-muted-soft text-ink-soft line-through decoration-ink-soft/40',
}

export function StatusBadge({ status, kind = 'article' }: { status: string; kind?: 'article' | 'edition' }) {
  const label = kind === 'article' ? ARTICLE_STATUS_LABEL[status as ArticleStatus] : EDITION_STATUS_LABEL[status as EditionStatus]
  return <span className={`inline-flex rounded-sm px-1.5 py-px text-[13px] font-medium whitespace-nowrap ${STATUS_STYLE[status] ?? ''}`}>{label ?? status}</span>
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-rule pb-4">
      <div className="min-w-0">
        <h1 className="font-serif text-[1.75rem] leading-tight font-bold">{title}</h1>
        {description && <p className="mt-1 text-[15px] text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-rule bg-panel p-5 ${className}`}>{children}</section>
}

/** Accessible modal built on the native <dialog> (focus trapping, Esc to close). */
export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-6xl' }[size]
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={`m-auto w-[calc(100%-2rem)] ${width} rounded-2xl border border-rule bg-panel p-0 text-ink shadow-pop backdrop:bg-scrim`}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-rule px-5 py-3">
            <h2 className="font-serif text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} className="btn-ghost px-2 py-1" aria-label="ปิด">
              <CloseIcon className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </div>
      )}
    </dialog>
  )
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[13px] text-ink-soft">{hint}</p>}
    </div>
  )
}
