import { Link } from 'react-router'
import { formatDateTime } from '../../services/format'
import type { Article } from '../../types'
import { BookmarkButton } from '../bookmarks/BookmarkButton'
import { CalendarIcon } from '../../components/icons'
import { ShareButtons } from './ShareButtons'

/** Full article body, shared by the split-view panel and the article page. */
/** `preview` hides reader actions (bookmark/share), e.g. in the CMS preview. */
export function ArticleReader({ article, headingLevel = 1, preview = false }: { article: Article; headingLevel?: 1 | 2; preview?: boolean }) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <article>
      {article.featuredImage && (
        <img src={article.featuredImage} alt="" className="w-full rounded-none object-cover" loading="lazy" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule py-3 text-sm text-ink-soft lg:max-w-[calc(100%-340px)]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarIcon />
          <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)} น.</time>
        </span>
        <BookmarkButton articleId={article.id} />
      </div>
      {article.categoryId?.slug && (
        <Link to={`/category/${article.categoryId.slug}`} className="kicker hover:underline">
          {article.categoryId.name}
        </Link>
      )}
      <Heading className="mt-0.5 font-serif text-3xl leading-tight font-bold text-balance sm:text-[2.25rem]">
        {article.title}
      </Heading>
      {article.subtitle && <p className="mt-3 text-lg text-ink-soft">{article.subtitle}</p>}
      {article.summary && <p className="mt-6 text-ink">{article.summary}</p>}
      {/* Content is sanitised server-side against a strict tag/attribute whitelist. */}
      <div className="prose-news mt-6" dangerouslySetInnerHTML={{ __html: article.content ?? '' }} />
      {!preview && (
        <div className="mt-6 flex justify-center items-center">
          <Link to={`/articles/${article.slug}`} className="btn-primary">
            อ่านข่าวฉบับเต็ม
          </Link>
        </div>
      )}
      {!preview && (
        <div className="mt-6 flex justify-center items-center gap-1">
          <ShareButtons title={article.title} path={`/articles/${article.slug}`} />
        </div>
      )}
    </article>
  )
}
