import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { formatDate, formatNumber } from '../../../services/format'

/** Lightweight SVG column chart of daily views; hover (or focus and arrow keys) reads out a day. */
export function ViewsChart({ data }: { data: { day: string; views: number }[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.views))
  const total = data.reduce((s, d) => s + d.views, 0)
  const w = 100 / data.length
  const point = active === null ? undefined : data[active]

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const i = Math.floor(((e.clientX - box.left) / box.width) * data.length)
    setActive(Math.min(data.length - 1, Math.max(0, i)))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = data.length - 1
    const next = { ArrowLeft: (active ?? last + 1) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: last }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setActive(Math.min(last, Math.max(0, next)))
  }

  // Keep the readout inside the chart near either edge.
  const shift = active === null ? '' : active < 3 ? 'translate-x-0' : active > data.length - 4 ? '-translate-x-full' : '-translate-x-1/2'

  return (
    <figure className="mt-4">
      <div
        className="relative rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        tabIndex={0}
        role="group"
        aria-label="ยอดอ่านรายวัน ใช้ปุ่มลูกศรซ้ายขวาเพื่อดูแต่ละวัน"
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-44 w-full" role="img" aria-label={`ยอดอ่านรวม ${formatNumber(total)} ครั้งใน ${data.length} วัน`}>
          <line x1="0" y1="2" x2="100" y2="2" stroke="var(--color-rule)" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="40" x2="100" y2="40" stroke="var(--color-ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {active !== null && <rect x={active * w} y="0" width={w} height="40" fill="var(--color-paper-dark)" />}
          {data.map((d, i) => {
            const h = (d.views / max) * 38
            const fill = i === active ? 'var(--color-ink)' : i === data.length - 1 ? 'var(--color-accent)' : 'var(--color-ink-soft)'
            return <rect key={d.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} fill={fill} />
          })}
        </svg>
        {point && active !== null && (
          <div
            className={`pointer-events-none absolute top-0 ${shift} rounded-md border border-rule bg-panel px-3 py-1.5 whitespace-nowrap shadow-pop`}
            style={{ left: `${(active + 0.5) * w}%` }}
          >
            <span className="block text-[13px] text-ink-soft">{formatDate(point.day)}</span>
            <span className="block font-semibold tabular-nums">{formatNumber(point.views)} ครั้ง</span>
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {point ? `${formatDate(point.day)} ${formatNumber(point.views)} ครั้ง` : ''}
        </p>
      </div>
      <figcaption className="mt-2 grid grid-cols-[auto_1fr_auto] gap-4 text-[13px] text-ink-soft">
        <span>{data[0]?.day}</span>
        <span className="text-center">
          รวม {formatNumber(total)} ครั้ง · สูงสุด {formatNumber(max)} ครั้งต่อวัน
        </span>
        <span>{data.at(-1)?.day}</span>
      </figcaption>
    </figure>
  )
}
