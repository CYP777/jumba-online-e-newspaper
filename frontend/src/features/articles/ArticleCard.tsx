import { Link } from 'react-router'
import { formatDate } from '../../services/format'
import type { Article } from '../../types'

export function ArticleCard({ article, featured = false }: { article: Article; featured?: boolean }) {
  return (
    <article className={`group ${featured ? 'sm:col-span-2' : ''}`}>
      <Link to={`/articles/${article.slug}`} className="block">
        {article.featuredImage ? (
          <img
            src={article.featuredImage}
            alt=""
            loading="lazy"
            className={`w-full rounded-md bg-paper-dark object-cover ${featured ? 'aspect-[16/9]' : 'aspect-[3/2]'}`}
          />
        ) : (
          <div className={`w-full rounded-md bg-paper-dark ${featured ? 'aspect-[16/9]' : 'aspect-[3/2]'}`} aria-hidden />
        )}
        <div className="mt-3">
          {article.categoryId?.name && <p className="kicker">{article.categoryId.name}</p>}
          <h3 className={`mt-1 font-serif leading-snug font-bold group-hover:text-accent ${featured ? 'text-2xl' : 'text-lg'}`}>
            {article.title}
          </h3>
          {article.summary && <p className="mt-1 line-clamp-3 text-[15px] text-ink-soft">{article.summary}</p>}
          <p className="mt-2 text-xs text-ink-soft">{formatDate(article.publishedAt)}</p>
        </div>
      </Link>
    </article>
  )
}
