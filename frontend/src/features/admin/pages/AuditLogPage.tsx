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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[15px] [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:first-child]:pl-0 [&_th:last-child]:pr-0">
            <thead className="border-y border-rule-strong text-left text-[13px] whitespace-nowrap text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium">เวลา</th>
                <th className="px-3 py-2 font-medium">ผู้ใช้</th>
                <th className="px-3 py-2 font-medium">การกระทำ</th>
                <th className="px-3 py-2 font-medium">รายละเอียด</th>
                <th className="px-3 py-2 font-medium">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule border-b border-rule">
              {data.data.map((l) => (
                <tr key={l.id} className="align-top">
                  <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{formatDateTime(l.createdAt)}</td>
                  <td className="px-3 py-3">{l.actorId?.name ?? '—'}</td>
                  <td className="px-3 py-3 font-mono text-[13px]">{l.action}</td>
                  <td className="max-w-md px-3 py-3">
                    <code className="line-clamp-2 text-[13px] break-all text-ink-soft">{l.meta ? JSON.stringify(l.meta) : l.resourceId}</code>
                  </td>
                  <td className="px-3 py-3 font-mono text-[13px] text-ink-soft">{l.ip}</td>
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
