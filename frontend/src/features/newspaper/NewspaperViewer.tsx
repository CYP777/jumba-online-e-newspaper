import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { formatEditionDate } from '../../services/format'
import type { Article, EditionView } from '../../types'
import { ArticlePanel } from './ArticlePanel'
import { NewspaperPageView } from './NewspaperPageView'
import { ArrowRight } from '../../components/icons'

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
        <p className="mt-2 text-sm text-white/90">แตะข่าวที่อยากอ่านบนหน้าหนังสือพิมพ์ เพื่ออ่านรายละเอียดข่าว</p>
        <button type="button" autoFocus onClick={onDismiss} className="btn-primary mt-5 px-6">
          เข้าใจแล้ว
        </button>
      </div>
    </div>
  )
}

/**
 * Interactive edition viewer. The selected page (?page=) and open article (?article=) live in
 * the URL, so links are shareable and the back button closes the article. The newspaper pane is
 * never unmounted when an article opens or closes, so the edition and its scroll position persist.
 */
export function NewspaperViewer({ edition }: { edition: EditionView }) {
  const [params, setParams] = useSearchParams()
  const articleSlug = params.get('article')
  const pageCount = edition.pages.length
  const pageIndex = Math.min(Math.max(Number(params.get('page')) || 1, 1), Math.max(pageCount, 1)) - 1
  const page = edition.pages[pageIndex]

  const articles = useMemo(() => new Map(edition.articles.map((a) => [a.id, a])), [edition.articles])
  const activeArticle = edition.articles.find((a) => a.slug === articleSlug)

  const paneRef = useRef<HTMLDivElement>(null)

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
      paneRef.current?.scrollTo({ top: 0 })
    },
    [pageCount, update],
  )
  const openArticle = useCallback((a: Article) => update({ article: a.slug }), [update])
  const closeArticle = useCallback(() => update({ article: null }), [update])

  // Keep the reading position when the pane width changes (full width ⇄ 50/50).
  const scrollRatio = useRef(0)
  const onPaneScroll = () => {
    const el = paneRef.current
    if (el) scrollRatio.current = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
  }
  const split = !!articleSlug
  useLayoutEffect(() => {
    const el = paneRef.current
    if (el) el.scrollTop = scrollRatio.current * (el.scrollHeight - el.clientHeight)
  }, [split])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (articleSlug || target.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'ArrowRight') goToPage(pageIndex + 1)
      if (e.key === 'ArrowLeft') goToPage(pageIndex - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [articleSlug, goToPage, pageIndex])

  return (
    <div className={`lg:grid lg:h-[calc(100dvh-var(--header-h)-1px)] lg:grid-rows-[minmax(0,1fr)] ${split ? 'lg:grid-cols-2' : 'lg:grid-cols-1'}`}>
      <section
        ref={paneRef}
        onScroll={onPaneScroll}
        aria-label="หนังสือพิมพ์"
        className="min-w-0 lg:min-h-0 lg:overflow-y-auto"
      >
        <div className={`mx-auto px-3 py-4 sm:px-6 ${split ? 'max-w-3xl' : 'max-w-4xl'}`}>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="kicker">{edition.editionNumber ? `ฉบับที่ ${edition.editionNumber}` : 'ฉบับประจำวัน'}</p>
              <h1 className="font-serif text-xl font-bold sm:text-2xl">{edition.title}</h1>
              <p className="text-sm text-ink-soft">{formatEditionDate(edition.editionDate)}</p>
            </div>
            {pageCount > 1 && (
              <nav aria-label="เลือกหน้า" className="flex items-center gap-1">
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => goToPage(pageIndex - 1)} disabled={pageIndex === 0} aria-label="หน้าก่อนหน้า">
                  ‹
                </button>
                <label className="sr-only" htmlFor="page-select">
                  หน้า
                </label>
                <select
                  id="page-select"
                  className="input w-auto py-1.5"
                  value={pageIndex}
                  onChange={(e) => goToPage(Number(e.target.value))}
                >
                  {edition.pages.map((p, i) => (
                    <option key={p.id} value={i}>
                      หน้า {p.pageNumber} / {pageCount}
                      {p.title ? ` · ${p.title}` : ''}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => goToPage(pageIndex + 1)} disabled={pageIndex >= pageCount - 1} aria-label="หน้าถัดไป">
                  ›
                </button>
              </nav>
            )}
          </div>

          {page ? (
            <NewspaperPageView page={page} articles={articles} activeArticleId={activeArticle?.id} onOpenArticle={openArticle}>
              {showHint && pageIndex === 0 && page.hotspots.length > 0 && <TapHint onDismiss={dismissHint} />}
            </NewspaperPageView>
          ) : (
            <p className="py-16 text-center text-ink-soft">ฉบับนี้ยังไม่มีหน้า</p>
          )}

          {pageCount > 1 && (
            <ol aria-label="ภาพย่อทุกหน้า" className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {edition.pages.map((p, i) => (
                <li key={p.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => goToPage(i)}
                    aria-current={i === pageIndex ? 'page' : undefined}
                    aria-label={`ไปหน้า ${p.pageNumber}`}
                    className={`block w-16 overflow-hidden rounded border-2 bg-white ${i === pageIndex ? 'border-accent-line' : 'border-transparent opacity-70 hover:opacity-100'}`}
                  >
                    <img src={p.imageUrl} alt="" loading="lazy" className="block w-full" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          <p className="mt-6 text-center text-sm">
            <Link to="/archive" className="inline-flex items-center gap-1 text-accent hover:underline">
              ดูฉบับย้อนหลังทั้งหมด <ArrowRight />
            </Link>
          </p>
        </div>
      </section>

      {articleSlug && <ArticlePanel slug={articleSlug} onClose={closeArticle} />}
    </div>
  )
}
