import type { ReactNode } from 'react'
import { errorMessage } from '../services/api'

export function LoadingState({ label = 'กำลังโหลด…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-ink-soft">
      <span className="size-5 animate-spin rounded-full border-2 border-rule border-t-accent-line" aria-hidden />
      {label}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md py-16 text-center">
      <p className="font-serif text-lg font-bold">ไม่สามารถโหลดข้อมูลได้</p>
      <p className="mt-1 text-ink-soft">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          ลองอีกครั้ง
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="font-serif text-lg font-bold">{title}</p>
      {children && <div className="mt-1 text-ink-soft">{children}</div>}
    </div>
  )
}
