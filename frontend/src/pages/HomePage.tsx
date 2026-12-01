import { Link } from 'react-router'
import { Breadcrumb } from '../components/Breadcrumb'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { ArticleCard } from '../features/articles/ArticleCard'
import { CompactArticle } from '../features/articles/CompactArticle'
import { HeroCarousel } from '../features/articles/HeroCarousel'
import { useAsync } from '../hooks/useAsync'
import { getData, request } from '../services/api'
import type { Article, Category, Paged } from '../types'

const HERO = 5
const SIDE = 4

/** News front page: headline slider, latest list beside it, then a grid of more news. */
export function HomePage() {
  const categories = useAsync((signal) => getData<Category[]>('/categories', { signal }), [])
  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<Article>>('/articles', { query: { limit: HERO + SIDE + 12 }, signal }),
    [],
  )
  const articles = data?.data ?? []
  const hero = articles.slice(0, HERO)
  const side = articles.slice(HERO, HERO + SIDE)
  const more = articles.slice(HERO + SIDE)

  return (
    <div className="pb-16">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 pt-6">
        <span className="h-px flex-1 bg-accent" aria-hidden />
        <h1 className="font-display text-5xl font-bold text-accent sm:text-6xl">ข่าว</h1>
        <span className="h-px flex-1 bg-accent" aria-hidden />
      </div>
      <Breadcrumb items={[{ label: 'ข่าว' }]} />

      {categories.data && categories.data.length > 0 && (
        <nav aria-label="หมวดข่าว" className="mx-auto max-w-6xl px-4 pt-4">
          <ul className="flex flex-wrap justify-center gap-2">
            {categories.data.map((c) => (
              <li key={c.id}>
                <Link to={`/category/${c.slug}`} className="inline-flex rounded-full bg-accent px-4 py-1.5 font-display text-[15px] text-white transition-colors hover:bg-accent-dark">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mx-auto max-w-6xl px-4 pt-6">
        {loading && !data && <LoadingState />}
        {error !== undefined && <ErrorState error={error} onRetry={reload} />}
        {data && articles.length === 0 && <EmptyState title="ยังไม่มีข่าวที่เผยแพร่">กรุณากลับมาใหม่ภายหลัง</EmptyState>}

        {hero.length > 0 && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <HeroCarousel articles={hero} />
            {side.length > 0 && (
              <section aria-label="ข่าวล่าสุด">
                <ul className="divide-y divide-rule">
                  {side.map((a) => (
                    <li key={a.id}>
                      <CompactArticle article={a} imageSide="left" />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {more.length > 0 && (
          <section aria-labelledby="more-heading" className="mt-12">
            <h2 id="more-heading" className="border-b-2 border-accent-line pb-2 font-display text-2xl font-bold">
              ข่าวล่าสุด
            </h2>
            <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
