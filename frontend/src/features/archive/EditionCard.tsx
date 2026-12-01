import { Link } from 'react-router'
import { formatShortEditionDate } from '../../services/format'
import type { EditionSummary } from '../../types'

/** Front-page thumbnail card used in the latest-editions panel and the archive grid. */
export function EditionCard({ edition }: { edition: EditionSummary }) {
  const front = edition.frontPage
  return (
    <Link
      to={`/editions/${edition.id}`}
      className="group block rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="overflow-hidden rounded-md bg-paper-dark">
        {front ? (
          <img
            src={front.imageUrl}
            alt={`หน้าหนึ่ง ${edition.title}`}
            loading="lazy"
            className="block w-full"
            style={{ aspectRatio: front.imageWidth && front.imageHeight ? `${front.imageWidth} / ${front.imageHeight}` : '2 / 3' }}
          />
        ) : (
          <div className="aspect-[2/3]" />
        )}
      </div>
      <p className="mt-2 text-center font-display text-base font-semibold text-ink group-hover:text-accent">
        {formatShortEditionDate(edition.editionDate)}
      </p>
    </Link>
  )
}
