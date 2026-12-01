import { useSearchParams } from 'react-router'
import { Breadcrumb } from '../components/Breadcrumb'
import { Pager } from '../components/Pager'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { useAsync } from '../hooks/useAsync'
import { request } from '../services/api'
import { EditionCard } from '../features/archive/EditionCard'
import type { EditionSummary, Paged } from '../types'

const monthRange = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` }
}

export function ArchivePage() {
  const [params, setParams] = useSearchParams()
  const month = params.get('month') ?? '' // YYYY-MM
  const page = Number(params.get('page')) || 1

  const { data, error, loading, reload } = useAsync(
    (signal) =>
      request<Paged<EditionSummary>>('/editions', {
        query: { page, limit: 24, ...(month ? monthRange(month) : {}) },
        signal,
      }),
    [month, page],
  )

  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next)
  }

  return (
    <>
    <Breadcrumb items={[{ label: 'สรุปข่าวรายวัน', to: '/newspaper' }, { label: 'ฉบับย้อนหลัง' }]} />
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">สรุปข่าวรายวันฉบับย้อนหลัง</h1>
          {data && <p className="mt-1 text-sm text-ink-soft">ทั้งหมด {data.pagination.total} ฉบับ</p>}
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label htmlFor="month" className="label">
              เลือกเดือน
            </label>
            <input id="month" type="month" className="input w-auto" value={month} onChange={(e) => set({ month: e.target.value || null, page: null })} />
          </div>
          {month && (
            <button type="button" className="btn-ghost" onClick={() => set({ month: null, page: null })}>
              ล้าง
            </button>
          )}
        </div>
      </header>

      {loading && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && data.data.length === 0 && <EmptyState title="ไม่พบฉบับในช่วงเวลานี้" />}
      {data && !loading && data.data.length > 0 && (
        <>
          <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {data.data.map((e) => (
              <li key={e.id}>
                <EditionCard edition={e} />
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onChange={(p) => set({ page: String(p) })} />
        </>
      )}
    </div>
    </>
  )
}
