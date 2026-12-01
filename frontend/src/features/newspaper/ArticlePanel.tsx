import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, LoadingState } from '../../components/states'
import { useAsync } from '../../hooks/useAsync'
import { getData } from '../../services/api'
import type { Article } from '../../types'
import { ArticleReader } from '../articles/ArticleReader'
import { useTrackView } from '../articles/useTrackView'
import { CloseIcon, ExternalLinkIcon } from '../../components/icons'

const CLOSE_DRAG_PX = 120

/**
 * Right-hand reading panel in split view. On small screens it is a bottom sheet over the page
 * (the newspaper stays visible above it); tap the backdrop or drag the handle down to close.
 */
export function ArticlePanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { data, error, loading, reload } = useAsync(
    (signal) =>
      getData<Article>(`/articles/slug/${encodeURIComponent(slug)}`, {
        signal,
      }),
    [slug],
  )
  const scrollRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  useTrackView(data?.id)

  // Drag-to-dismiss for the mobile sheet (the handle/header row is the drag target).
  const [drag, setDrag] = useState<{ startY: number; dy: number } | null>(null)
  const onDragStart = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('a, button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ startY: e.clientY, dy: 0 })
  }
  const onDragMove = (e: PointerEvent) => drag && setDrag({ ...drag, dy: Math.max(0, e.clientY - drag.startY) })
  const onDragEnd = () => {
    if (drag && drag.dy > CLOSE_DRAG_PX) onClose()
    setDrag(null)
  }

  // New article: start at the top of the panel and move focus into it.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
    closeRef.current?.focus({ preventScroll: true })
  }, [slug])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <button
        type="button"
        aria-label="ปิดบทความ"
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/40 motion-safe:animate-fade-in lg:hidden"
      />
      <aside
        aria-label="บทความ"
        style={drag ? { transform: `translateY(${drag.dy}px)`, transition: 'none' } : undefined}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl bg-paper shadow-[0_-8px_30px_rgba(0,0,0,0.2)] transition-transform motion-safe:animate-sheet-up lg:static lg:z-auto lg:h-full lg:max-h-none lg:min-h-0 lg:animate-none lg:rounded-none lg:border-l lg:border-rule lg:shadow-none"
      >
        <div
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          className="touch-none border-b border-rule lg:touch-auto"
        >
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rule lg:hidden" aria-hidden />
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            {data ? (
              <Link to={`/articles/${data.slug}`} className="btn-ghost px-2 py-1">
                เปิดเต็มหน้า <ExternalLinkIcon />
              </Link>
            ) : (
              <span />
            )}
            <button ref={closeRef} type="button" onClick={onClose} className="btn-secondary py-1.5" aria-label="ปิดบทความ">
              <CloseIcon className="size-4" /> ปิด
            </button>
          </div>
        </div>
        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-2xl px-5 py-6 sm:px-8">
            {loading && <LoadingState />}
            {error !== undefined && <ErrorState error={error} onRetry={reload} />}
            {data && !loading && <ArticleReader article={data} headingLevel={2} />}
          </div>
        </div>
      </aside>
    </>
  )
}
