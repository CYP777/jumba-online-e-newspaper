import { Link } from 'react-router'
import { formatDateTime } from '../../services/format'
import type { Article } from '../../types'
import { BookmarkButton } from '../bookmarks/BookmarkButton'
import { ShareButtons } from './ShareButtons'

/** Full article body, shared by the split-view panel and the article page. */
/** `preview` hides reader actions (bookmark/share), e.g. in the CMS preview. */
export function ArticleReader({ article, headingLevel = 1, preview = false }: { article: Article; headingLevel?: 1 | 2; preview?: boolean }) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <article>
      {article.categoryId?.slug && (
        <Link to={`/category/${article.categoryId.slug}`} className="kicker hover:underline">
          {article.categoryId.name}
        </Link>
      )}
      <Heading className="mt-2 font-serif text-3xl leading-tight font-bold text-balance sm:text-[2.25rem]">
        {article.title}
      </Heading>
      {article.subtitle && <p className="mt-3 text-lg text-ink-soft">{article.subtitle}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3 text-sm text-ink-soft">
        <span>
          {article.authorId?.name && <>โดย {article.authorId.name} · </>}
          <time dateTime={article.publishedAt}>{article.publishedAt ? formatDateTime(article.publishedAt) : 'ยังไม่เผยแพร่'}</time>
        </span>
        {!preview && (
          <div className="flex items-center gap-1">
            <BookmarkButton articleId={article.id} />
            <ShareButtons title={article.title} path={`/articles/${article.slug}`} />
          </div>
        )}
      </div>
      {article.featuredImage && (
        <img src={article.featuredImage} alt="" className="mt-6 w-full rounded-md object-cover" loading="lazy" />
      )}
      {article.summary && <p className="mt-6 font-semibold text-ink">{article.summary}</p>}
      {/* Content is sanitised server-side against a strict tag/attribute whitelist. */}
      <div className="prose-news mt-6" dangerouslySetInnerHTML={{ __html: article.content ?? '' }} />
    </article>
  )
}
