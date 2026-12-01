import { useAsync } from '../../hooks/useAsync'
import { request } from '../../services/api'
import type { Article, Paged } from '../../types'
import { CompactArticle } from './CompactArticle'

/** "ข่าวเด่น" sidebar: most-viewed published articles, excluding the one being read. */
export function PopularArticles({ excludeId, limit = 5 }: { excludeId?: string; limit?: number }) {
  const { data } = useAsync(
    (signal) => request<Paged<Article>>('/articles', { query: { sort: 'popular', limit: limit + 1 }, signal }),
    [limit],
  )
  const items = (data?.data ?? []).filter((a) => a.id !== excludeId).slice(0, limit)
  if (items.length === 0) return null

  return (
    <section aria-labelledby="popular-heading">
      <h2 id="popular-heading" className="font-display text-2xl font-bold">
        ข่าวเด่น
      </h2>
      <ul className="mt-3 divide-y divide-rule">
        {items.map((a) => (
          <li key={a.id}>
            <CompactArticle article={a} />
          </li>
        ))}
      </ul>
    </section>
  )
}
