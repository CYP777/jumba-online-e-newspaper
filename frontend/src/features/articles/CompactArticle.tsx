import { Link } from 'react-router'
import { formatDateTime } from '../../services/format'
import type { Article } from '../../types'

/** One-line list entry: title, category and time beside a small thumbnail. */
export function CompactArticle({ article, imageSide = 'right' }: { article: Article; imageSide?: 'left' | 'right' }) {
  const thumb = article.featuredImage ? (
    <img src={article.featuredImage} alt="" loading="lazy" className="aspect-[3/2] w-28 shrink-0 rounded bg-paper-dark object-cover" />
  ) : (
    <div className="aspect-[3/2] w-28 shrink-0 rounded bg-paper-dark" aria-hidden />
  )
  return (
    <Link to={`/articles/${article.slug}`} className="group flex gap-3 py-4">
      {imageSide === 'left' && thumb}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[15px] leading-snug text-ink group-hover:text-accent">{article.title}</p>
        <p className="mt-2 text-xs text-ink-soft">
          {article.categoryId?.name && <span className="mr-2 text-accent">{article.categoryId.name}</span>}
          <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)}</time>
        </p>
      </div>
      {imageSide === 'right' && thumb}
    </Link>
  )
}
