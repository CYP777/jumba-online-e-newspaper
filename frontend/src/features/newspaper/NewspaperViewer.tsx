import { type CSSProperties, type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FirstPageIcon,
  FullscreenIcon,
  GridIcon,
  HomeIcon,
  LastPageIcon,
  NextPageIcon,
  PrevPageIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '../../components/icons'
import { useAsync } from '../../hooks/useAsync'
import { request } from '../../services/api'
import { formatEditionDate, formatShortEditionDate } from '../../services/format'
import type { Article, EditionSummary, EditionView, Paged } from '../../types'
import { ArticlePanel } from './ArticlePanel'
import { NewspaperPageView } from './NewspaperPageView'

const HINT_KEY = 'jumba:tap-hint-seen'

/** First-visit guide laid over the front page: dims it and explains that stories are tappable. */
function TapHint({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div
      role="dialog"
      aria-labelledby="tap-hint-title"
      className="absolute inset-0 z-10 flex items-center justify-center bg-black/65 p-6 text-center text-white"
    >
      <div className="max-w-xs">
        <p className="mt-2 text-sm text-white/90">แตะข่าวที่อยากอ่านบนหน้าสรุปข่าว เพื่ออ่านรายละเอียดข่าว</p>
        <button type="button" autoFocus onClick={onDismiss} className="btn-primary mt-5 px-6">
          เข้าใจแล้ว
        </button>
      </div>
    </div>
  )
}

const MAX_ZOOM = 3
const toolBtn =
  'flex size-11 items-center justify-center text-ink transition-colors hover:bg-paper-dark hover:text-accent disabled:pointer-events-none disabled:opacity-30 sm:size-12'
const roundBtn =
  'flex size-10 items-center justify-center rounded-full bg-accent text-white shadow-md transition-colors hover:bg-accent-dark'
const sideArrow =
  'absolute top-1/2 z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/40 bg-[#3c4043] text-white shadow-lg transition-colors hover:bg-ink disabled:pointer-events-none disabled:opacity-0 sm:flex'

/**
 * Full-screen edition viewer: one page fitted to the screen, a page toolbar at the bottom,
 * and an edition picker at the top. The selected page (?page=) and open article (?article=)
 * live in the URL, so links are shareable and the back button closes the article.
 */
export function NewspaperViewer({ edition }: { edition: EditionView }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const articleSlug = params.get('article')
  const pageCount = edition.pages.length
  const pageIndex = Math.min(Math.max(Number(params.get('page')) || 1, 1), Math.max(pageCount, 1)) - 1
  const page = edition.pages[pageIndex]
  const ratio = page?.imageWidth && page.imageHeight ? page.imageWidth / page.imageHeight : 0.7

  const articles = useMemo(() => new Map(edition.articles.map((a) => [a.id, a])), [edition.articles])
  const activeArticle = edition.articles.find((a) => a.slug === articleSlug)

  const recent = useAsync(
    (signal) =>
      request<Paged<EditionSummary>>('/editions', {
        query: { limit: 30 },
        signal,
      }),
    [],
  )
  const editionOptions = useMemo(() => {
    const list = recent.data?.data ?? []
    return list.some((e) => e.id === edition.id) ? list : [edition, ...list]
  }, [recent.data, edition])

  const paneRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [showGrid, setShowGrid] = useState(false)
  const [pageInput, setPageInput] = useState('')

  // The guide shows until the reader dismisses it once; the browser remembers that.
  const [showHint, setShowHint] = useState(() => {
    try {
      return localStorage.getItem(HINT_KEY) !== '1'
    } catch {
      return true
    }
  })
  const dismissHint = useCallback(() => {
    setShowHint(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // Storage unavailable: the guide just shows again next visit.
    }
  }, [])

  const update = useCallback(
    (changes: Record<string, string | null>, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(changes)) {
            if (v === null) next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace, preventScrollReset: true },
      )
    },
    [setParams],
  )

  const goToPage = useCallback(
    (index: number) => {
      if (index < 0 || index >= pageCount) return
      update({ page: index === 0 ? null : String(index + 1) }, true)
      setZoom(1)
      setShowGrid(false)
      paneRef.current?.scrollTo({ top: 0, left: 0 })
    },
    [pageCount, update],
  )
  const openArticle = useCallback((a: Article) => update({ article: a.slug }), [update])
  const closeArticle = useCallback(() => update({ article: null }), [update])

  const onGo = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(pageInput)
    if (Number.isInteger(n)) goToPage(n - 1)
    setPageInput('')
  }

  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (articleSlug || target.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'ArrowRight') goToPage(pageIndex + 1)
      if (e.key === 'ArrowLeft') goToPage(pageIndex - 1)
      if (e.key === 'Escape') setShowGrid(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [articleSlug, goToPage, pageIndex])

  return (
    <div className="h-dvh bg-paper-dark">
      <section aria-labelledby="edition-title" className="relative flex h-full flex-col">
        <h1 id="edition-title" className="sr-only">
          {edition.title} {formatEditionDate(edition.editionDate)}
        </h1>

        <div className="flex items-center justify-between gap-3 px-3 pt-3 sm:px-5 sm:pt-4">
          <Link to="/newspaper" aria-label="กลับไปหน้าสรุปข่าวรายวัน" className={roundBtn}>
            <ChevronLeft className="size-6" />
          </Link>
          <label htmlFor="edition-picker" className="sr-only">
            เลือกฉบับ
          </label>
          <div className="relative">
            <select
              id="edition-picker"
              value={edition.id}
              onChange={(e) => navigate(e.target.value === 'archive' ? '/archive' : `/editions/${e.target.value}`)}
              className="cursor-pointer appearance-none rounded-full bg-accent py-2 pr-10 pl-5 font-display text-base font-medium tracking-wide text-white shadow-md hover:bg-accent-dark"
            >
              {editionOptions.map((o) => (
                <option key={o.id} value={o.id} className="bg-white text-ink">
                  {formatShortEditionDate(o.editionDate)}
                </option>
              ))}
              <option value="archive" className="bg-white text-ink">
                ดูฉบับย้อนหลังทั้งหมด…
              </option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-white" />
          </div>
        </div>

        {/* With an article open on desktop, the page column shrinks to the page's own width and
            the card to its own, so the pair sits side by side, centred as one group. */}
        <div className={`flex min-h-0 flex-1 lg:gap-5 ${articleSlug ? 'lg:justify-center lg:px-6 [container-type:size]' : ''}`}>
          <div
            className={`relative min-w-0 flex-1 ${articleSlug ? 'lg:flex-initial lg:w-(--page-w)' : ''}`}
            // Page width at zoom 1: the row's height (less the pane's vertical padding) × aspect ratio.
            style={{ '--page-w': `calc((100cqh - 1.5rem) * ${ratio})` } as CSSProperties}
          >
            {/* Size container: the page fits inside it at zoom 1 and scrolls when zoomed in. */}
            <div
              ref={paneRef}
              className={`flex h-full overflow-auto px-3 py-3 [container-type:size] sm:px-16 ${articleSlug ? 'lg:px-0' : ''}`}
            >
              {page ? (
                <div
                  className="m-auto shrink-0"
                  style={{
                    width: `calc(min(100cqw, 100cqh * ${ratio}) * ${zoom})`,
                  }}
                >
                  <NewspaperPageView page={page} articles={articles} activeArticleId={activeArticle?.id} onOpenArticle={openArticle}>
                    {showHint && !articleSlug && pageIndex === 0 && page.hotspots.length > 0 && <TapHint onDismiss={dismissHint} />}
                  </NewspaperPageView>
                </div>
              ) : (
                <p className="m-auto text-ink-soft">ฉบับนี้ยังไม่มีหน้า</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => goToPage(pageIndex - 1)}
              disabled={pageIndex === 0}
              aria-label="หน้าก่อนหน้า"
              className={`${sideArrow} left-3 ${articleSlug ? 'lg:hidden' : ''}`}
            >
              <ChevronLeft className="size-7" />
            </button>
            <button
              type="button"
              onClick={() => goToPage(pageIndex + 1)}
              disabled={pageIndex >= pageCount - 1}
              aria-label="หน้าถัดไป"
              className={`${sideArrow} right-3 ${articleSlug ? 'lg:hidden' : ''}`}
            >
              <ChevronRight className="size-7" />
            </button>

            {showGrid && (
              <div className="absolute inset-0 z-20 overflow-y-auto bg-paper-dark/95 p-4 motion-safe:animate-fade-in sm:p-8">
                <ol aria-label="ภาพย่อทุกหน้า" className="mx-auto grid max-w-5xl grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                  {edition.pages.map((p, i) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => goToPage(i)}
                        aria-current={i === pageIndex ? 'page' : undefined}
                        className={`block w-full overflow-hidden bg-white shadow ring-2 ${i === pageIndex ? 'ring-accent' : 'ring-transparent hover:ring-rule'}`}
                      >
                        <img src={p.imageUrl} alt="" loading="lazy" className="block w-full" />
                      </button>
                      <p className="mt-1 text-center text-sm text-ink-soft">หน้า {p.pageNumber}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          {articleSlug && (
            <div className="contents lg:flex lg:w-sm lg:flex-none lg:py-3">
              <ArticlePanel slug={articleSlug} onClose={closeArticle} />
            </div>
          )}
        </div>

        <div className="relative flex flex-wrap items-center justify-center gap-2 px-3 pb-3">
          <nav aria-label="เครื่องมือหนังสือพิมพ์" className="flex divide-x divide-rule bg-white shadow-md">
            <Link to="/" aria-label="หน้าแรก" className={toolBtn}>
              <HomeIcon className="size-5" />
            </Link>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-pressed={showGrid}
              aria-label="ดูทุกหน้า"
              className={`${toolBtn} ${showGrid ? 'text-accent' : ''}`}
            >
              <GridIcon />
            </button>
            <button type="button" onClick={() => goToPage(0)} disabled={pageIndex === 0} aria-label="หน้าแรกของฉบับ" className={toolBtn}>
              <FirstPageIcon />
            </button>
            <button
              type="button"
              onClick={() => goToPage(pageIndex - 1)}
              disabled={pageIndex === 0}
              aria-label="หน้าก่อนหน้า"
              className={toolBtn}
            >
              <PrevPageIcon />
            </button>
            <button
              type="button"
              onClick={() => goToPage(pageIndex + 1)}
              disabled={pageIndex >= pageCount - 1}
              aria-label="หน้าถัดไป"
              className={toolBtn}
            >
              <NextPageIcon />
            </button>
            <button
              type="button"
              onClick={() => goToPage(pageCount - 1)}
              disabled={pageIndex >= pageCount - 1}
              aria-label="หน้าสุดท้ายของฉบับ"
              className={toolBtn}
            >
              <LastPageIcon />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(z + 0.5, MAX_ZOOM))}
              disabled={!page || zoom >= MAX_ZOOM}
              aria-label="ขยาย"
              className={toolBtn}
            >
              <ZoomInIcon />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(z - 0.5, 1))}
              disabled={zoom <= 1}
              aria-label="ย่อ"
              className={toolBtn}
            >
              <ZoomOutIcon />
            </button>
          </nav>

          <div className="flex bg-white shadow-md lg:absolute lg:right-5 lg:bottom-3">
            <form onSubmit={onGo} className="flex items-center gap-1 pl-3">
              <label htmlFor="page-go" className="sr-only">
                ไปหน้า
              </label>
              <input
                id="page-go"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ''))}
                placeholder={String(pageIndex + 1)}
                className="w-8 bg-transparent text-right font-display text-lg text-ink placeholder:text-ink focus:outline-none"
              />
              <span className="font-display text-lg text-ink">/{pageCount}</span>
              <button type="submit" className="px-2 font-display text-lg text-accent hover:text-accent-dark">
                GO
              </button>
            </form>
            {canFullscreen && (
              <button type="button" onClick={toggleFullscreen} aria-label="เต็มจอ" className={`${toolBtn} border-l border-rule`}>
                <FullscreenIcon />
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
