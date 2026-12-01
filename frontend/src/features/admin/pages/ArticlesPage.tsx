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
import { PlusIcon } from '../../../components/icons'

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
        actions={<Link to="/articles/new" className="btn-primary"><PlusIcon />เขียนบทความ</Link>}
      />
      <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div role="tablist" aria-label="สถานะ" className="-mb-px flex max-w-full gap-5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t || 'all'}
              role="tab"
              type="button"
              aria-selected={status === t}
              onClick={() => set({ status: t })}
              className={`min-h-10 border-b-2 text-[15px] whitespace-nowrap transition-colors duration-100 ${status === t ? 'border-ink font-semibold text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}
            >
              {t ? ARTICLE_STATUS_LABEL[t] : 'ทั้งหมด'}
            </button>
          ))}
        </div>
        <input type="search" aria-label="ค้นหาบทความ" placeholder="ค้นหาหัวข้อ…" className="input ml-auto w-56" defaultValue={q} onChange={(e) => set({ q: e.target.value })} />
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-[15px]">
            <thead className="border-y border-rule-strong text-left text-[13px] whitespace-nowrap text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium first:pl-0">หัวข้อ</th>
                <th className="px-3 py-2 font-medium first:pl-0">หมวดหมู่</th>
                <th className="px-3 py-2 font-medium first:pl-0">ผู้เขียน</th>
                <th className="px-3 py-2 font-medium first:pl-0">สถานะ</th>
                <th className="px-3 py-2 font-medium first:pl-0">แก้ไขล่าสุด</th>
                <th className="px-3 py-2 text-right font-medium last:pr-0">ยอดอ่าน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule border-b border-rule">
              {data.data.map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-paper-dark" onClick={() => navigate(`/articles/${a.id}`)}>
                  <td className="max-w-md py-3 pr-3">
                    <Link to={`/articles/${a.id}`} className="line-clamp-2 font-semibold hover:text-accent-dark hover:underline hover:underline-offset-4" onClick={(e) => e.stopPropagation()}>
                      {a.title}
                    </Link>
                    {a.status === 'scheduled' && a.scheduledAt && <span className="text-[13px] text-info">เผยแพร่ {formatDateTime(a.scheduledAt)}</span>}
                  </td>
                  <td className="px-3 py-3 text-ink-soft">{a.categoryId?.name}</td>
                  <td className="px-3 py-3 text-ink-soft">{a.authorId?.name}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{formatDateTime(a.updatedAt)}</td>
                  <td className="py-3 pl-3 text-right tabular-nums">{formatNumber(a.viewCount)}</td>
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
