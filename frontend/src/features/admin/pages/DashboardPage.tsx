import { Link } from 'react-router'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData } from '../../../services/api'
import { formatDate, formatNumber } from '../../../services/format'
import type { Article } from '../../../types'
import { EDITORIAL_ROLES, hasRole, useAuth } from '../../auth/auth-context'
import { ViewsChart } from '../components/ViewsChart'
import { Card, PageHeader, StatusBadge } from '../components/ui'

type Dashboard = {
  articles: Record<'total' | 'published' | 'draft' | 'pending' | 'scheduled' | 'archived', number>
  editions: { total: number; published: number; draft: number }
  views: { total: number; today: number; last30Days: number }
  recentlyPublished: Article[]
  mostRead: Article[]
  pending: Article[]
}
export type Analytics = {
  range: { from: string; to: string; days: number }
  totalViews: number
  daily: { day: string; views: number }[]
  topArticles: { id: string; title: string; slug: string; views: number }[]
  byCategory: { name: string; views: number }[]
}

export function DashboardPage() {
  const { user } = useAuth()
  const dashboard = useAsync((signal) => getData<Dashboard>('/admin/dashboard', { signal }), [])
  const analytics = useAsync((signal) => getData<Analytics>('/admin/analytics', { query: { days: 30 }, signal }), [])

  if (dashboard.loading && !dashboard.data) return <LoadingState />
  if (dashboard.error !== undefined) return <ErrorState error={dashboard.error} onRetry={dashboard.reload} />
  const d = dashboard.data!

  const stats = [
    { label: 'บทความทั้งหมด', value: d.articles.total, to: '/articles' },
    { label: 'เผยแพร่แล้ว', value: d.articles.published, to: '/articles?status=published' },
    { label: 'ฉบับร่าง', value: d.articles.draft, to: '/articles?status=draft' },
    { label: 'รอการอนุมัติ', value: d.articles.pending, to: '/articles?status=pending', highlight: d.articles.pending > 0 },
    { label: 'ฉบับหนังสือพิมพ์', value: d.editions.total, to: '/editions' },
    { label: 'ยอดอ่านทั้งหมด', value: d.views.total },
    { label: 'ยอดอ่านวันนี้', value: d.views.today },
    { label: 'ยอดอ่าน 30 วัน', value: d.views.last30Days },
  ]

  return (
    <>
      <PageHeader title="ภาพรวม" description={`สวัสดี ${user?.name}`} actions={<Link to="/articles/new" className="btn-primary">+ เขียนบทความ</Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => {
          const body = (
            <>
              <p className="text-sm text-ink-soft">{s.label}</p>
              <p className={`mt-1 font-display text-3xl font-semibold ${s.highlight ? 'text-amber-600' : ''}`}>{formatNumber(s.value)}</p>
            </>
          )
          return s.to ? (
            <Link key={s.label} to={s.to} className="rounded-xl border border-rule bg-white p-4 hover:border-accent">
              {body}
            </Link>
          ) : (
            <div key={s.label} className="rounded-xl border border-rule bg-white p-4">
              {body}
            </div>
          )
        })}
      </div>

      <Card className="mt-6">
        <h2 className="font-display text-lg font-semibold">ยอดอ่านรายวัน (30 วัน)</h2>
        {analytics.data ? <ViewsChart data={analytics.data.daily} /> : <LoadingState />}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {hasRole(user, EDITORIAL_ROLES) && <ArticleList title="รอการอนุมัติ" articles={d.pending} empty="ไม่มีบทความรอตรวจ" />}
        <ArticleList title="เผยแพร่ล่าสุด" articles={d.recentlyPublished} empty="ยังไม่มีบทความที่เผยแพร่" />
        <ArticleList title="ยอดอ่านสูงสุด" articles={d.mostRead} empty="ยังไม่มีข้อมูล" showViews />
      </div>
      {analytics.data && analytics.data.byCategory.length > 0 && (
        <Card className="mt-6">
          <h2 className="font-display text-lg font-semibold">ยอดอ่านตามหมวดหมู่ (30 วัน)</h2>
          <ul className="mt-3 space-y-2">
            {analytics.data.byCategory.map((c) => {
              const max = analytics.data!.byCategory[0].views || 1
              return (
                <li key={c.name} className="grid grid-cols-[8rem_1fr_4rem] items-center gap-3 text-sm">
                  <span className="truncate">{c.name}</span>
                  <span className="h-2.5 rounded-full bg-paper-dark">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${(c.views / max) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{formatNumber(c.views)}</span>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </>
  )
}

function ArticleList({ title, articles, empty, showViews }: { title: string; articles: Article[]; empty: string; showViews?: boolean }) {
  return (
    <Card>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {articles.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-rule">
          {articles.map((a) => (
            <li key={a.id} className="py-2.5">
              <Link to={`/articles/${a.id}`} className="block hover:text-accent">
                <span className="line-clamp-2 text-[15px] font-medium">{a.title}</span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-soft">
                  {a.status !== 'published' && <StatusBadge status={a.status} />}
                  {a.authorId?.name} · {formatDate(a.publishedAt ?? a.submittedAt)}
                  {showViews && <span className="ml-auto tabular-nums">{formatNumber(a.viewCount)} ครั้ง</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
