import { formatNumber } from '../../../services/format'

/** Lightweight SVG column chart of daily views. */
export function ViewsChart({ data }: { data: { day: string; views: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.views))
  const total = data.reduce((s, d) => s + d.views, 0)
  const w = 100 / data.length
  return (
    <figure className="mt-3">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-48 w-full" role="img" aria-label={`ยอดอ่านรวม ${formatNumber(total)} ครั้งใน ${data.length} วัน`}>
        <line x1="0" y1="40" x2="100" y2="40" stroke="var(--color-rule)" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => {
          const h = (d.views / max) * 38
          return (
            <rect key={d.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={h} rx="0.4" fill="var(--color-accent)">
              <title>{`${d.day}: ${formatNumber(d.views)} ครั้ง`}</title>
            </rect>
          )
        })}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-ink-soft">
        <span>{data[0]?.day}</span>
        <span>รวม {formatNumber(total)} ครั้ง · สูงสุด {formatNumber(max)} ครั้ง/วัน</span>
        <span>{data.at(-1)?.day}</span>
      </figcaption>
    </figure>
  )
}
