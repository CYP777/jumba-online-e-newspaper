import { Link, useNavigate } from 'react-router'
import { Breadcrumb } from '../components/Breadcrumb'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { EditionCard } from '../features/archive/EditionCard'
import { useAsync } from '../hooks/useAsync'
import { request } from '../services/api'
import { formatEditionDate, formatShortEditionDate, todayInThailand } from '../services/format'
import type { EditionSummary, Paged } from '../types'

/** E-newspaper landing: the latest edition's front page plus a grid of recent editions. */
export function NewspaperPage() {
  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<EditionSummary>>('/editions', { query: { limit: 7 }, signal }),
    [],
  )
  const [latest, ...recent] = data?.data ?? []

  return (
    <div className="relative overflow-hidden">
      {/* Soft green glow behind the content card. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-80 -z-10 h-[900px] bg-[radial-gradient(60%_50%_at_10%_40%,rgba(22,163,74,0.16),transparent_70%),radial-gradient(50%_45%_at_95%_30%,rgba(22,163,74,0.14),transparent_70%)]"
      />
      <Breadcrumb items={[{ label: 'หนังสือพิมพ์' }]} />

      <section className="mx-auto max-w-6xl px-4 pt-12 pb-10 text-center">
        <p className="font-display text-3xl font-semibold tracking-wider text-accent sm:text-4xl">JUMBA ONLINE</p>
        <h1 className="mt-1 font-slab text-5xl leading-none font-black tracking-tight text-ink sm:text-7xl">
          E<span className="mx-1 inline-block size-[0.22em] translate-y-[-0.1em] bg-accent align-middle" aria-hidden />
          <span className="sr-only">-</span>Newspaper
        </h1>
        <p className="mt-5 font-display text-lg font-medium text-accent-dark sm:text-xl">
          หนังสือพิมพ์ Jumba Online ฉบับดิจิทัล อ่านครบทุกข่าว ทุกหน้า ฟรี
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-[2rem] bg-white p-4 shadow-[0_10px_40px_rgba(0,0,0,0.08)] ring-1 ring-black/5 sm:p-6">
          {loading && !data && <LoadingState label="กำลังโหลดหนังสือพิมพ์…" />}
          {error !== undefined && <ErrorState error={error} onRetry={reload} />}
          {data && !latest && <EmptyState title="ยังไม่มีฉบับที่เผยแพร่">กรุณากลับมาใหม่ภายหลัง</EmptyState>}
          {latest && (
            <div className="grid gap-6 lg:grid-cols-2">
              <TodayCard edition={latest} options={data!.data} />
              <LatestPanel editions={recent} />
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function TodayCard({ edition, options }: { edition: EditionSummary; options: EditionSummary[] }) {
  const navigate = useNavigate()
  const isToday = edition.editionDate.slice(0, 10) === todayInThailand()
  const front = edition.frontPage

  return (
    <article className="rounded-3xl border border-rule bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-7">
      <div className="flex items-center gap-4">
        <h2 className="shrink-0 font-display text-xl font-semibold">{isToday ? 'ฉบับวันนี้' : 'ฉบับล่าสุด'}</h2>
        <span className="h-px flex-1 bg-rule" aria-hidden />
        <label htmlFor="edition-picker" className="sr-only">
          อ่านฉบับย้อนหลัง
        </label>
        <select
          id="edition-picker"
          className="btn-pill cursor-pointer appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23111%22%20stroke-width=%223%22%3E%3Cpath%20d=%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-[length:14px] bg-[right_14px_center] bg-no-repeat pr-10 hover:bg-white hover:text-ink"
          value=""
          onChange={(e) => e.target.value && navigate(e.target.value)}
        >
          <option value="">อ่านฉบับย้อนหลัง</option>
          {options.map((o) => (
            <option key={o.id} value={`/editions/${o.id}`}>
              {formatShortEditionDate(o.editionDate)}
            </option>
          ))}
          <option value="/archive">ดูฉบับย้อนหลังทั้งหมด…</option>
        </select>
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        {formatEditionDate(edition.editionDate)}
        {edition.editionNumber ? ` · ฉบับที่ ${edition.editionNumber}` : ''} · {edition.pageCount} หน้า
      </p>

      <Link to={`/editions/${edition.id}`} className="group mt-6 block" aria-label={`อ่าน${edition.title}`}>
        <div className="mx-auto max-w-md overflow-hidden rounded-md shadow-md ring-1 ring-black/10 transition group-hover:shadow-xl">
          {front ? (
            <img
              src={front.imageUrl}
              alt={`หน้าหนึ่ง ${edition.title}`}
              className="block w-full"
              style={{ aspectRatio: front.imageWidth && front.imageHeight ? `${front.imageWidth} / ${front.imageHeight}` : '2 / 3' }}
            />
          ) : (
            <div className="aspect-[2/3] bg-paper-dark" />
          )}
        </div>
      </Link>
      <div className="mt-6 text-center">
        <Link to={`/editions/${edition.id}`} className="btn-primary rounded-full px-8 py-2.5 font-display text-base">
          อ่านฉบับนี้
        </Link>
      </div>
    </article>
  )
}

function LatestPanel({ editions }: { editions: EditionSummary[] }) {
  return (
    <section aria-labelledby="latest-heading" className="rounded-3xl bg-ink p-5 sm:p-7">
      <h2 id="latest-heading" className="text-center font-display text-2xl font-semibold text-white sm:text-3xl">
        หนังสือพิมพ์ฉบับล่าสุด
      </h2>
      {editions.length === 0 ? (
        <p className="mt-10 text-center text-white/70">ยังไม่มีฉบับก่อนหน้า</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {editions.map((e) => (
            <li key={e.id}>
              <EditionCard edition={e} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 text-center">
        <Link to="/archive" className="inline-flex rounded-full border-2 border-white px-5 py-1.5 font-display text-sm text-white hover:bg-white hover:text-ink">
          ดูฉบับย้อนหลังทั้งหมด
        </Link>
      </div>
    </section>
  )
}
