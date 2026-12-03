import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ErrorState, LoadingState } from '../../components/states'
import { useAsync } from '../../hooks/useAsync'
import { getData } from '../../services/api'
import type { Article } from '../../types'
import { ArticleReader } from '../articles/ArticleReader'
import { useTrackView } from '../articles/useTrackView'

const CLOSE_DRAG_PX = 120
/** Matches Tailwind's `lg`, where the panel is a card and not a draggable sheet. */
const DESKTOP = window.matchMedia('(min-width: 64rem)')

/**
 * Article opened from a newspaper page. On desktop it is a card laid out right beside the page;
 * on small screens it is a bottom sheet over a backdrop (tap the backdrop or drag the handle down
 * to close).
 */
export function ArticlePanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { data, error, loading, reload } = useAsync(
    (signal) =>
      getData<Article>(`/articles/slug/${encodeURIComponent(slug)}`, {
        signal,
      }),
    [slug],
  )
  const location = useLocation()
  const scrollRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  useTrackView(data?.id)

  // Drag-to-dismiss for the mobile sheet (the handle/header row is the drag target).
  const [drag, setDrag] = useState<{ startY: number; dy: number } | null>(null)
  const onDragStart = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || DESKTOP.matches || (e.target as HTMLElement).closest('a, button')) return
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
    panelRef.current?.focus({ preventScroll: true })
  }, [slug])

  // Desktop has no backdrop: a click on empty space outside the card closes it. Clicks on
  // controls (another story's hotspot, the toolbar, the edition picker) keep it open.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!DESKTOP.matches || panelRef.current?.contains(target)) return
      if (target.closest('a, button, input, select, label, textarea')) return
      onClose()
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [onClose])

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
        className="fixed inset-0 z-40 bg-black/50 motion-safe:animate-fade-in lg:hidden"
      />
      <aside
        ref={panelRef}
        tabIndex={-1}
        aria-label="บทความ"
        style={drag ? { transform: `translateY(${drag.dy}px)`, transition: 'none' } : undefined}
        className="fixed inset-x-0 bottom-0 z-50 flex outline-none max-h-2/3 flex-col rounded-t-2xl bg-paper shadow-[0_-8px_30px_rgba(0,0,0,0.2)] transition-transform motion-safe:animate-sheet-up lg:static lg:z-auto lg:my-auto lg:h-fit lg:max-h-sm lg:w-full lg:max-w-sm lg:rounded-2xl lg:shadow-[0_12px_40px_rgba(0,0,0,0.25)] lg:motion-safe:animate-fade-in"
      >
        <div
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          className="touch-none lg:hidden"
        >
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-rule" aria-hidden />
        </div>
        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain max-w-sm">
          <div className="mx-auto max-w-sm px-5 py-6 sm:px-8">
            {loading && <LoadingState />}
            {error !== undefined && <ErrorState error={error} onRetry={reload} />}
            {/* Share the viewer URL (edition + ?page= + ?article=) so the link reopens this story in the daily summary. */}
            {data && !loading && <ArticleReader article={data} headingLevel={2} sharePath={`${location.pathname}${location.search}`} />}
          </div>
        </div>
      </aside>
    </>
  )
}
