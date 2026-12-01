import { useParams } from 'react-router'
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

  if (loading && !data) return <LoadingState label="กำลังโหลดหนังสือพิมพ์…" />
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState title="ไม่พบฉบับนี้">
        กรุณากลับมาใหม่ภายหลัง หรือดูฉบับย้อนหลัง
      </EmptyState>
    )
  }
  if (error !== undefined) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null
  return <NewspaperViewer key={data.id} edition={data} />
}
