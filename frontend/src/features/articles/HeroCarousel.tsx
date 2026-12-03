import { useState } from 'react'
import { Link } from 'react-router'
import { formatDateTime } from '../../services/format'
import type { Article } from '../../types'

const arrow = 'absolute top-[calc(50%-3rem)] grid size-11 -translate-y-1/2 place-items-center text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)] hover:scale-110 transition-transform'

/** Headline slider: one article at a time, moved with arrows or dots (no autoplay). */
export function HeroCarousel({ articles }: { articles: Article[] }) {
  const [index, setIndex] = useState(0)
  const count = articles.length
  const article = articles[Math.min(index, count - 1)]
  if (!article) return null
  const go = (i: number) => setIndex((i + count) % count)

  return (
    <section aria-roledescription="carousel" aria-label="ข่าวเด่นวันนี้" className="relative overflow-hidden rounded-md bg-ink">
      <Link to={`/articles/${article.slug}`} className="group block" aria-live="polite">
        {article.featuredImage ? (
          <img src={article.featuredImage} alt="" className="aspect-video w-full object-cover lg:aspect-2/1" />
        ) : (
          <div className="aspect-video w-full bg-ink-soft lg:aspect-2/1" aria-hidden />
        )}
        <div className="px-4 pt-4 pb-9 sm:px-6">
          <h2 className="line-clamp-2 font-display text-xl leading-snug font-semibold text-white group-hover:underline sm:text-3xl">{article.title}</h2>
          <p className="mt-2 text-sm text-white/80">
            {article.categoryId?.name && <span className="mr-2 text-accent">{article.categoryId.name}</span>}
            <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)} น.</time>
          </p>
        </div>
      </Link>
      {count > 1 && (
        <>
          <button type="button" className={`${arrow} left-2`} aria-label="ข่าวก่อนหน้า" onClick={() => go(index - 1)}>
            <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="m15 4-8 8 8 8" />
            </svg>
          </button>
          <button type="button" className={`${arrow} right-2`} aria-label="ข่าวถัดไป" onClick={() => go(index + 1)}>
            <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="m9 4 8 8-8 8" />
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            {articles.map((a, i) => (
              <button
                key={a.id}
                type="button"
                aria-label={`ข่าวที่ ${i + 1}`}
                aria-current={i === index}
                onClick={() => go(i)}
                className={`size-2.5 rounded-full transition-colors ${i === index ? 'bg-accent' : 'bg-white/50 hover:bg-white'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
