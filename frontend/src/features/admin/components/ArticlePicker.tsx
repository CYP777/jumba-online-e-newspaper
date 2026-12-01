import { useState } from 'react'
import { LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { request } from '../../../services/api'
import { formatDate } from '../../../services/format'
import type { Article, Paged } from '../../../types'
import { Modal, StatusBadge } from './ui'

/** Search-and-pick dialog for linking an article (hotspots, edition article list). */
export function ArticlePicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (a: Article) => void }) {
  const [q, setQ] = useState('')
  const { data, loading } = useAsync(
    (signal) => (open ? request<Paged<Article>>('/articles', { query: { view: 'manage', q, limit: 30 }, signal }) : Promise.resolve(null)),
    [open, q],
  )
  const items = data?.data.filter((a) => a.status !== 'archived') ?? []

  return (
    <Modal open={open} onClose={onClose} title="เลือกบทความ" size="lg">
      <input type="search" aria-label="ค้นหาบทความ" className="input" placeholder="ค้นหาหัวข้อ…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <p className="mt-2 text-[13px] text-ink-soft">บทความที่ยังไม่เผยแพร่จะแสดงบนหน้าสรุปข่าวรายวันเมื่อเผยแพร่แล้วเท่านั้น</p>
      {loading && !data && <LoadingState />}
      <ul className="mt-3 divide-y divide-rule">
        {items.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              className="flex w-full items-center gap-3 px-2 py-2.5 text-left hover:bg-paper-dark"
              onClick={() => {
                onSelect(a)
                onClose()
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 font-medium">{a.title}</span>
                <span className="text-[13px] text-ink-soft">
                  {a.categoryId?.name} · {formatDate(a.publishedAt ?? a.updatedAt)}
                </span>
              </span>
              <StatusBadge status={a.status} />
            </button>
          </li>
        ))}
        {data && items.length === 0 && <li className="py-6 text-center text-sm text-ink-soft">ไม่พบบทความ</li>}
      </ul>
    </Modal>
  )
}
