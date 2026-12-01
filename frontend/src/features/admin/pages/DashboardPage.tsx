import { Link } from 'react-router'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData } from '../../../services/api'
import { formatDate, formatNumber } from '../../../services/format'
import type { Article } from '../../../types'
import { EDITORIAL_ROLES, hasRole, useAuth } from '../../auth/auth-context'
import { ViewsChart } from '../components/ViewsChart'
import { PageHeader, StatusBadge } from '../components/ui'
import { PlusIcon } from '../../../components/icons';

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

  const articleFigures = [
    { label: 'บทความทั้งหมด', value: d.articles.total, to: '/articles' },
    { label: 'เผยแพร่แล้ว', value: d.articles.published, to: '/articles?status=published' },
    { label: 'ฉบับร่าง', value: d.articles.draft, to: '/articles?status=draft' },
    { label: 'รอการอนุมัติ', value: d.articles.pending, to: '/articles?status=pending', highlight: d.articles.pending > 0 },
    { label: 'สรุปข่าวประจำวัน', value: d.editions.total, to: '/editions' },
  ]
  const readerFigures = [
    { label: 'ยอดอ่านวันนี้', value: d.views.today },
    { label: 'ยอดอ่าน 30 วัน', value: d.views.last30Days },
    { label: 'ยอดอ่านทั้งหมด', value: d.views.total },
  ]

  return (
    <>
      <PageHeader title="ภาพรวม" description={`สวัสดีคุณ ${user?.name}`} actions={<Link to="/articles/new" className="btn-primary"><PlusIcon /> เขียนบทความ</Link>} />

      <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <section aria-labelledby="desk-articles">
          <div className="desk-head">
            <h2 id="desk-articles">โต๊ะข่าว</h2>
          </div>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-5">
            {articleFigures.map((s) => (
              <div
                key={s.label}
                className="group relative flex flex-col-reverse border-rule py-3 pr-4 hover:bg-paper-dark has-focus-visible:outline-2 has-focus-visible:outline-accent sm:border-l sm:pl-4 sm:first:border-l-0 sm:first:pl-0"
              >
                <dt className="text-sm text-ink-soft group-hover:text-ink">
                  <Link to={s.to} className="after:absolute after:inset-0 focus-visible:outline-none">
                    {s.label}
                  </Link>
                </dt>
                <dd className={`font-serif text-[2rem] leading-tight font-bold tabular-nums ${s.highlight ? 'text-warn' : ''}`}>{formatNumber(s.value)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="desk-readers">
          <div className="desk-head">
            <h2 id="desk-readers">ผู้อ่าน</h2>
          </div>
          <dl className="mt-3 grid grid-cols-3">
            {readerFigures.map((s) => (
              <div key={s.label} className="flex flex-col-reverse border-l border-rule py-3 pl-4 first:border-l-0 first:pl-0">
                <dt className="text-sm text-ink-soft">{s.label}</dt>
                <dd className="font-serif text-[2rem] leading-tight font-bold tabular-nums">{formatNumber(s.value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section aria-labelledby="desk-daily" className="mt-10">
        <div className="desk-head">
          <h2 id="desk-daily">ยอดอ่านรายวัน</h2>
          <span className="text-sm text-ink-soft">30 วันล่าสุด</span>
        </div>
        {analytics.data ? <ViewsChart data={analytics.data.daily} /> : analytics.error !== undefined ? <ErrorState error={analytics.error} onRetry={analytics.reload} /> : <LoadingState />}
      </section>

      <div className="mt-10 grid gap-x-10 gap-y-10 lg:grid-cols-3">
        {hasRole(user, EDITORIAL_ROLES) && <ArticleList title="รอการอนุมัติ" articles={d.pending} empty="ไม่มีบทความรอตรวจ" />}
        <ArticleList title="เผยแพร่ล่าสุด" articles={d.recentlyPublished} empty="ยังไม่มีบทความที่เผยแพร่" />
        <ArticleList title="ยอดอ่านสูงสุด" articles={d.mostRead} empty="ยังไม่มีข้อมูล" showViews />
      </div>
      {analytics.data && analytics.data.byCategory.length > 0 && (
        <section aria-labelledby="desk-categories" className="mt-10 max-w-3xl">
          <div className="desk-head">
            <h2 id="desk-categories">ยอดอ่านตามหมวดหมู่</h2>
            <span className="text-sm text-ink-soft">30 วันล่าสุด</span>
          </div>
          <ul className="mt-3">
            {analytics.data.byCategory.map((c) => {
              const max = analytics.data!.byCategory[0].views || 1
              return (
                <li key={c.name} className="grid grid-cols-[8rem_minmax(0,1fr)_4.5rem] items-center gap-4 border-b border-rule py-2 text-[15px]">
                  <span className="truncate">{c.name}</span>
                  <span className="h-2 bg-paper-dark">
                    <span className="block h-full origin-left bg-accent" style={{ transform: `scaleX(${c.views / max})` }} />
                  </span>
                  <span className="text-right tabular-nums">{formatNumber(c.views)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function ArticleList({ title, articles, empty, showViews }: { title: string; articles: Article[]; empty: string; showViews?: boolean }) {
  return (
    <section>
      <div className="desk-head">
        <h2>{title}</h2>
      </div>
      {articles.length === 0 ? (
        <p className="mt-4 text-[15px] text-ink-soft">{empty}</p>
      ) : (
        <ol className="mt-1">
          {articles.map((a) => (
            <li key={a.id} className="border-b border-rule last:border-b-0">
              <Link to={`/articles/${a.id}`} className="group block py-3">
                <span className="line-clamp-2 font-serif text-[16px] leading-snug font-bold group-hover:text-accent-dark group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                  {a.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
                  {a.status !== 'published' && <StatusBadge status={a.status} />}
                  <span>{a.authorId?.name}</span>
                  <span>{formatDate(a.publishedAt ?? a.submittedAt)}</span>
                  {showViews && <span className="ml-auto tabular-nums text-ink">{formatNumber(a.viewCount)} ครั้ง</span>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
