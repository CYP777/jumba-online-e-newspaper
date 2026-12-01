import type { Pagination } from '../types'

export function Pager({ pagination, onChange }: { pagination: Pagination; onChange: (page: number) => void }) {
  if (pagination.totalPages <= 1) return null
  return (
    <nav aria-label="แบ่งหน้า" className="mt-10 flex items-center justify-center gap-3">
      <button type="button" className="btn-secondary" disabled={pagination.page <= 1} onClick={() => onChange(pagination.page - 1)}>
        ‹ ก่อนหน้า
      </button>
      <span className="text-sm text-ink-soft">
        หน้า {pagination.page} จาก {pagination.totalPages}
      </span>
      <button
        type="button"
        className="btn-secondary"
        disabled={pagination.page >= pagination.totalPages}
        onClick={() => onChange(pagination.page + 1)}
      >
        ถัดไป ›
      </button>
    </nav>
  )
}
