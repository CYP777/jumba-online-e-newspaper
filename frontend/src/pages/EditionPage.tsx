import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { EmptyState, ErrorState, LoadingState } from '../components/states'
import { NewspaperViewer } from '../features/newspaper/NewspaperViewer'
import { useAsync } from '../hooks/useAsync'
import { ApiError, getData } from '../services/api'
import type { EditionView } from '../types'

/** Interactive viewer for one edition (/editions/:id). */
export function EditionPage() {
  const { id } = useParams()
  const { data, error, loading, reload } = useAsync(
    (signal) => getData<EditionView>(`/editions/${id}`, { signal }),
    [id],
  )

  if (loading && !data) return <Bare><LoadingState label="กำลังโหลด…" /></Bare>
  if (error instanceof ApiError && error.status === 404) {
    return (
      <Bare>
        <EmptyState title="ไม่พบฉบับนี้">
          กรุณากลับมาใหม่ภายหลัง หรือดูฉบับย้อนหลัง
        </EmptyState>
      </Bare>
    )
  }
  if (error !== undefined) return <Bare><ErrorState error={error} onRetry={reload} /></Bare>
  if (!data) return null
  return <NewspaperViewer key={data.id} edition={data} />
}

/** The viewer route has no site header, so its loading and error states carry their own way back. */
function Bare({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper-dark p-6">
      {children}
      <Link to="/newspaper" className="btn-secondary">
        กลับไปหน้าสรุปข่าวรายวัน
      </Link>
    </main>
  )
}
