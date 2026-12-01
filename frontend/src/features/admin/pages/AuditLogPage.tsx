import { useState } from 'react'
import { Pager } from '../../../components/Pager'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { request } from '../../../services/api'
import { formatDateTime } from '../../../services/format'
import type { Paged } from '../../../types'
import { PageHeader } from '../components/ui'

type Log = { id: string; action: string; resourceType: string; resourceId?: string; meta?: unknown; ip?: string; actorId?: { name: string; email: string } | null; createdAt: string }

const TYPES = ['', 'article', 'edition', 'newspaper_page', 'hotspot', 'media', 'category', 'user', 'settings']

export function AuditLogPage() {
  const [page, setPage] = useState(1)
  const [resourceType, setResourceType] = useState('')
  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<Log>>('/admin/audit-logs', { query: { page, limit: 50, resourceType }, signal }),
    [page, resourceType],
  )
  return (
    <>
      <PageHeader title="บันทึกกิจกรรม" description="ทุกการเปลี่ยนแปลงในระบบจัดการ ใคร ทำอะไร เมื่อไร" />
      <select aria-label="ประเภทข้อมูล" className="input mb-4 w-auto" value={resourceType} onChange={(e) => { setResourceType(e.target.value); setPage(1) }}>
        {TYPES.map((t) => (
          <option key={t} value={t}>{t || 'ทุกประเภท'}</option>
        ))}
      </select>
      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="overflow-x-auto rounded-xl border border-rule bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-rule bg-paper-dark/60 text-left text-xs text-ink-soft">
              <tr>
                <th className="px-4 py-2.5">เวลา</th>
                <th className="px-4 py-2.5">ผู้ใช้</th>
                <th className="px-4 py-2.5">การกระทำ</th>
                <th className="px-4 py-2.5">รายละเอียด</th>
                <th className="px-4 py-2.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {data.data.map((l) => (
                <tr key={l.id} className="align-top">
                  <td className="px-4 py-2 whitespace-nowrap text-ink-soft">{formatDateTime(l.createdAt)}</td>
                  <td className="px-4 py-2">{l.actorId?.name ?? '—'}</td>
                  <td className="px-4 py-2 font-mono text-xs">{l.action}</td>
                  <td className="max-w-md px-4 py-2">
                    <code className="line-clamp-2 text-xs break-all text-ink-soft">{l.meta ? JSON.stringify(l.meta) : l.resourceId}</code>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-ink-soft">{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager pagination={data.pagination} onChange={setPage} />}
    </>
  )
}
