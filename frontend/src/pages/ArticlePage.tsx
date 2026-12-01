import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { CalendarIcon, ChevronRight } from '../components/icons'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { BookmarkButton } from '../features/bookmarks/BookmarkButton'
import { useFontSize } from '../features/articles/FontSizeControl'
import { PopularArticles } from '../features/articles/PopularArticles'
import { ShareButtons } from '../features/articles/ShareButtons'
import { useTrackView } from '../features/articles/useTrackView'
import { useAsync } from '../hooks/useAsync'
import { ApiError, getData } from '../services/api'
import { formatDateTime } from '../services/format'
import type { Article } from '../types'

export function ArticlePage() {
  const { slug = '' } = useParams()
  const { data, error, loading, reload } = useAsync(
    (signal) => getData<Article>(`/articles/slug/${encodeURIComponent(slug)}`, { signal }),
    [slug],
  )
  useTrackView(data?.id)

  useEffect(() => {
    if (data) document.title = `${data.title} | Jumba Online`
    return () => {
      document.title = 'Jumba Online'
    }
  }, [data])

  if (loading) return <LoadingState />
  if (error instanceof ApiError && error.status === 404) return <EmptyState title="ไม่พบบทความนี้">บทความอาจถูกยกเลิกการเผยแพร่</EmptyState>
  if (error !== undefined) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null
  return <ArticleLayout article={data} />
}

function ArticleLayout({ article }: { article: Article }) {
  const { fontSize, control: fontSizeControl } = useFontSize()
  const category = article.categoryId

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-16">
      {article.featuredImage && (
        <img src={article.featuredImage} alt="" className="aspect-[16/9] w-full bg-paper-dark object-cover lg:max-w-[calc(100%-340px)]" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule py-3 text-sm text-ink-soft lg:max-w-[calc(100%-340px)]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarIcon />
          <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)} น.</time>
        </span>
        <nav aria-label="breadcrumb">
          <ol className="flex items-center gap-1.5 font-display text-ink">
            <li>
              <Link to="/" className="hover:text-accent">
                ข่าว
              </Link>
            </li>
            {category?.slug && (
              <li className="flex items-center gap-1.5">
                <ChevronRight className="size-3.5 text-ink-soft" />
                <Link to={`/category/${category.slug}`} aria-current="page" className="hover:text-accent">
                  {category.name}
                </Link>
              </li>
            )}
          </ol>
        </nav>
      </div>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <h1 className="font-display text-3xl leading-snug font-bold text-balance sm:text-4xl">{article.title}</h1>
          {article.subtitle && <p className="mt-2 text-lg text-ink-soft">{article.subtitle}</p>}

          <div className="mt-8 grid gap-6 md:grid-cols-[150px_minmax(0,1fr)]">
            <aside aria-label="เครื่องมือการอ่าน" className="flex flex-wrap items-center gap-3 md:sticky md:top-[calc(var(--header-h)+1rem)] md:flex-col md:items-stretch md:self-start">
              {fontSizeControl}
              <ShareButtons title={article.title} path={`/articles/${article.slug}`} />
              <BookmarkButton articleId={article.id} />
              {article.authorId?.name && <p className="text-sm text-ink-soft md:border-t md:border-rule md:pt-3">โดย {article.authorId.name}</p>}
            </aside>

            <div style={{ fontSize }}>
              {article.summary && <p className="text-[1em] leading-[1.85] font-semibold text-ink">{article.summary}</p>}
              {/* Content is sanitised server-side against a strict tag/attribute whitelist. */}
              <div className="prose-news mt-8 text-[1em]" dangerouslySetInnerHTML={{ __html: article.content ?? '' }} />
            </div>
          </div>
        </article>

        <aside className="lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:self-start">
          <PopularArticles excludeId={article.id} />
        </aside>
      </div>
    </div>
  )
}
