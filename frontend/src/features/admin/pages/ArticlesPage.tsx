import { Link, useNavigate, useSearchParams } from 'react-router'
import { Pager } from '../../../components/Pager'
import { EmptyState, ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData, request } from '../../../services/api'
import { formatDateTime, formatNumber } from '../../../services/format'
import type { Article, ArticleStatus, Category, Paged } from '../../../types'
import { EDITORIAL_ROLES, hasRole, useAuth } from '../../auth/auth-context'
import { PageHeader, StatusBadge } from '../components/ui'
import { ARTICLE_STATUS_LABEL } from '../constants'

const TABS: (ArticleStatus | '')[] = ['', 'draft', 'pending', 'scheduled', 'published', 'archived']

export function ArticlesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as ArticleStatus | ''
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const page = Number(params.get('page')) || 1

  const categories = useAsync((signal) => getData<Category[]>('/categories', { query: { all: true }, signal }), [])
  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<Article>>('/articles', { query: { view: 'manage', status, q, category, page, limit: 20 }, signal }),
    [status, q, category, page],
  )

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="บทความ"
        description={hasRole(user, EDITORIAL_ROLES) ? 'บทความทั้งหมดในระบบ' : 'บทความที่คุณเขียน'}
        actions={<Link to="/articles/new" className="btn-primary">+ เขียนบทความ</Link>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="สถานะ" className="flex flex-wrap gap-1 rounded-lg bg-white p-1 ring-1 ring-rule">
          {TABS.map((t) => (
            <button
              key={t || 'all'}
              role="tab"
              type="button"
              aria-selected={status === t}
              onClick={() => set({ status: t })}
              className={`rounded-md px-3 py-1.5 text-sm ${status === t ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-dark'}`}
            >
              {t ? ARTICLE_STATUS_LABEL[t] : 'ทั้งหมด'}
            </button>
          ))}
        </div>
        <input type="search" aria-label="ค้นหาบทความ" placeholder="ค้นหาหัวข้อ…" className="input w-56" defaultValue={q} onChange={(e) => set({ q: e.target.value })} />
        <select aria-label="หมวดหมู่" className="input w-auto" value={category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">ทุกหมวดหมู่</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyState title="ไม่พบบทความ" />}
      {data && data.data.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-rule bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-rule bg-paper-dark/60 text-left text-xs text-ink-soft">
              <tr>
                <th className="px-4 py-2.5 font-semibold">หัวข้อ</th>
                <th className="px-4 py-2.5 font-semibold">หมวดหมู่</th>
                <th className="px-4 py-2.5 font-semibold">ผู้เขียน</th>
                <th className="px-4 py-2.5 font-semibold">สถานะ</th>
                <th className="px-4 py-2.5 font-semibold">แก้ไขล่าสุด</th>
                <th className="px-4 py-2.5 text-right font-semibold">ยอดอ่าน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {data.data.map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-paper-dark/50" onClick={() => navigate(`/articles/${a.id}`)}>
                  <td className="max-w-md px-4 py-3">
                    <Link to={`/articles/${a.id}`} className="line-clamp-2 font-medium hover:text-accent" onClick={(e) => e.stopPropagation()}>
                      {a.title}
                    </Link>
                    {a.status === 'scheduled' && a.scheduledAt && <span className="text-xs text-blue-700">เผยแพร่ {formatDateTime(a.scheduledAt)}</span>}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{a.categoryId?.name}</td>
                  <td className="px-4 py-3 text-ink-soft">{a.authorId?.name}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{formatDateTime(a.updatedAt)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(a.viewCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager pagination={data.pagination} onChange={(p) => set({ page: String(p) })} />}
    </>
  )
}
