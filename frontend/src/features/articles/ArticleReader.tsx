import { Link } from 'react-router'
import { formatDateTime } from '../../services/format'
import type { Article } from '../../types'
import { BookmarkButton } from '../bookmarks/BookmarkButton'
import { CalendarIcon } from '../../components/icons'
import { ShareButtons } from './ShareButtons'

/** Full article body, shared by the split-view panel and the article page. */
/** `preview` hides reader actions (bookmark/share), e.g. in the CMS preview. */
/** `sharePath` is the link the share buttons hand out; defaults to the article page. */
export function ArticleReader({
  article,
  headingLevel = 1,
  preview = false,
  sharePath = `/articles/${article.slug}`,
}: {
  article: Article
  headingLevel?: 1 | 2
  preview?: boolean
  sharePath?: string
}) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <article>
      {article.featuredImage && (
        // Always a 16:9 landscape frame; portrait or square uploads are cropped to fill it.
        <img src={article.featuredImage} alt="" className="aspect-video w-full rounded-none object-cover" loading="lazy" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule py-3 text-sm text-ink-soft">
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
      <Heading className="mt-0.5 font-serif text-3xl leading-tight font-bold text-balance sm:text-2xl">
        {article.title}
      </Heading>
      {article.subtitle && <p className="mt-3 text-lg text-ink-soft">{article.subtitle}</p>}
      {article.summary && <p className="mt-6 text-ink sm:text-[15px]">{article.summary}</p>}
      {/* Content is sanitised server-side against a strict tag/attribute whitelist. */}
      <div className="prose-news mt-6 sm:text-[15px]" dangerouslySetInnerHTML={{ __html: article.content ?? '' }} />
      {!preview && (
        <div className="mt-6 flex justify-center items-center">
          <Link to={`/articles/${article.slug}`} className="btn-primary">
            อ่านข่าวฉบับเต็ม
          </Link>
        </div>
      )}
      {!preview && (
        <div className="mt-6 flex justify-center items-center gap-1">
          <ShareButtons title={article.title} path={sharePath} />
        </div>
      )}
    </article>
  )
}
