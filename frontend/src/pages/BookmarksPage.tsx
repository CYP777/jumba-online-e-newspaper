import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { ArticleCard } from '../features/articles/ArticleCard'
import { useBookmarks } from '../features/bookmarks/bookmarks'
import { useAsync } from '../hooks/useAsync'
import { request } from '../services/api'
import type { Article, Paged } from '../types'
import { BookmarkIcon } from '../components/icons'

/** Articles bookmarked in this browser. Unpublished ones are simply not returned by the API. */
export function BookmarksPage() {
  const ids = useBookmarks()
  const key = ids.join(',')
  const { data, error, loading, reload } = useAsync(
    (signal) =>
      key ? request<Paged<Article>>('/articles', { query: { ids: key, limit: 100 }, signal }) : Promise.resolve(null),
    [key],
  )
  // Keep the reader's order (most recently saved first).
  const articles = data ? ids.map((id) => data.data.find((a) => a.id === id)).filter((a): a is Article => !!a) : []

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="border-b-2 border-ink pb-3">
        <h1 className="font-serif text-3xl font-bold">ข่าวที่บันทึกไว้</h1>
        <p className="mt-1 text-sm text-ink-soft">บันทึกไว้ในเบราว์เซอร์นี้เท่านั้น</p>
      </header>
      {!key && <EmptyState title="ยังไม่มีข่าวที่บันทึกไว้">กด “บันทึก” <BookmarkIcon className="inline size-4 align-text-bottom" /> ในหน้าข่าวเพื่อเก็บไว้อ่านภายหลัง</EmptyState>}
      {key && loading && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {key && !loading && data && articles.length === 0 && <EmptyState title="ข่าวที่บันทึกไว้ไม่มีให้อ่านแล้ว" />}
      {articles.length > 0 && !loading && (
        <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  )
}
