import { useParams, useSearchParams } from 'react-router'
import { Pager } from '../components/Pager'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { ArticleCard } from '../features/articles/ArticleCard'
import { useAsync } from '../hooks/useAsync'
import { getData, request } from '../services/api'
import type { Article, Category, Paged } from '../types'

/** Category listing (/category/:slug) and search results (/search?q=). */
export function ArticleListPage({ mode }: { mode: 'category' | 'search' }) {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = Number(params.get('page')) || 1

  const categories = useAsync((signal) => getData<Category[]>('/categories', { signal }), [])
  const category = categories.data?.find((c) => c.slug === slug)

  const { data, error, loading, reload } = useAsync(
    (signal) =>
      mode === 'search' && !q
        ? Promise.resolve(null)
        : request<Paged<Article>>('/articles', {
            query: { page, limit: 12, ...(mode === 'category' ? { category: slug } : { q }) },
            signal,
          }),
    [mode, slug, q, page],
  )

  const setPage = (p: number) => {
    const next = new URLSearchParams(params)
    next.set('page', String(p))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  const heading = mode === 'category' ? (category?.name ?? 'หมวดหมู่') : q ? `ผลการค้นหา “${q}”` : 'ค้นหาข่าว'

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="border-b-2 border-ink pb-3">
        <h1 className="font-serif text-3xl font-bold">{heading}</h1>
        {mode === 'category' && category?.description && <p className="mt-1 text-ink-soft">{category.description}</p>}
        {data && <p className="mt-1 text-sm text-ink-soft">{data.pagination.total} บทความ</p>}
      </header>
      {mode === 'search' && !q && <EmptyState title="พิมพ์คำค้นในช่องค้นหาด้านบน" />}
      {loading && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && data.data.length === 0 && (
        <EmptyState title="ไม่พบบทความ">{mode === 'search' ? 'ลองใช้คำค้นอื่น' : 'ยังไม่มีข่าวในหมวดนี้'}</EmptyState>
      )}
      {data && !loading && data.data.length > 0 && (
        <>
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((a, i) => (
              <ArticleCard key={a.id} article={a} featured={i === 0 && page === 1 && mode === 'category'} />
            ))}
          </div>
          <Pager pagination={data.pagination} onChange={setPage} />
        </>
      )}
    </div>
  )
}
