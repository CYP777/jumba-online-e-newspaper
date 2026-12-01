import type { ReactNode } from 'react'
import type { Article, Hotspot, NewspaperPage } from '../../types'

type Props = {
  page: NewspaperPage & { hotspots: Hotspot[] }
  articles: Map<string, Article>
  activeArticleId?: string
  onOpenArticle: (article: Article) => void
  /** Overlay content laid over the page (e.g. the first-visit guide). */
  children?: ReactNode
}

/**
 * Renders one newspaper page with clickable hotspots. Hotspot coordinates are percentages
 * of the page image, so regions stay aligned at any rendered size.
 */
export function NewspaperPageView({ page, articles, activeArticleId, onOpenArticle, children }: Props) {
  const ratio = page.imageWidth && page.imageHeight ? `${page.imageWidth} / ${page.imageHeight}` : undefined
  return (
    <div className="relative w-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12),0_8px_24px_rgba(0,0,0,0.06)]" style={{ aspectRatio: ratio }}>
      <img
        src={page.imageUrl}
        alt={`หน้า ${page.pageNumber}${page.title ? ` – ${page.title}` : ''}`}
        className="block h-full w-full select-none"
        draggable={false}
      />
      {page.hotspots.map((h) => {
        const article = articles.get(h.articleId)
        if (!article) return null
        return (
          <button
            key={h.id}
            type="button"
            onClick={() => onOpenArticle(article)}
            aria-label={`อ่านข่าว: ${h.label || article.title}`}
            aria-current={article.id === activeArticleId || undefined}
            title={h.label || article.title}
            // Regions stay invisible to readers; the outline appears only for keyboard focus.
            className="absolute cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
            style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${h.width}%`, height: `${h.height}%` }}
          />
        )
      })}
      {children}
    </div>
  )
}
