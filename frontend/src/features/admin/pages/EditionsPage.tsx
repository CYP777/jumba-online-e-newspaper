import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Pager } from '../../../components/Pager'
import { EmptyState, ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { request } from '../../../services/api'
import { formatEditionDate, todayInThailand } from '../../../services/format'
import type { Edition, EditionSummary, Paged } from '../../../types'
import { useFeedback } from '../components/feedback-context'
import { Field, Modal, PageHeader, StatusBadge } from '../components/ui'

export function EditionsPage() {
  const navigate = useNavigate()
  const feedback = useFeedback()
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ title: '', editionDate: todayInThailand(), editionNumber: '' })
  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<EditionSummary>>('/editions', { query: { view: 'manage', page, limit: 20 }, signal }),
    [page],
  )

  const create = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const res = await request<{ data: Edition }>('/editions', {
        method: 'POST',
        body: { title: form.title, editionDate: form.editionDate, ...(form.editionNumber ? { editionNumber: Number(form.editionNumber) } : {}) },
      })
      feedback.success('สร้างฉบับแล้ว เพิ่มหน้าหนังสือพิมพ์ต่อได้เลย')
      navigate(`/editions/${res.data.id}`)
    } catch (err) {
      feedback.error(err)
    }
  }

  return (
    <>
      <PageHeader
        title="ฉบับหนังสือพิมพ์"
        description="ฉบับละหนึ่งวัน ผู้อ่านเห็นเฉพาะฉบับที่เผยแพร่แล้วและไม่ลงวันที่ล่วงหน้า"
        actions={
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            + สร้างฉบับใหม่
          </button>
        }
      />
      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyState title="ยังไม่มีฉบับหนังสือพิมพ์" />}
      {data && data.data.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {data.data.map((e) => (
            <li key={e.id}>
              <Link to={`/editions/${e.id}`} className="block rounded-xl border border-rule bg-white p-2.5 hover:border-accent">
                {e.frontPage ? (
                  <img src={e.frontPage.imageUrl} alt="" loading="lazy" className="aspect-[2/3] w-full rounded-md bg-paper-dark object-cover object-top" />
                ) : (
                  <div className="grid aspect-[2/3] place-items-center rounded-md bg-paper-dark text-xs text-ink-soft">ยังไม่มีหน้า</div>
                )}
                <div className="mt-2 flex items-start justify-between gap-1">
                  <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
                  <StatusBadge status={e.status} kind="edition" />
                </div>
                <p className="text-xs text-ink-soft">{formatEditionDate(e.editionDate)}</p>
                <p className="text-xs text-ink-soft">{e.pageCount} หน้า</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && <Pager pagination={data.pagination} onChange={setPage} />}

      <Modal open={creating} onClose={() => setCreating(false)} title="สร้างฉบับใหม่" size="sm">
        <form onSubmit={create} className="space-y-4">
          <Field label="ชื่อฉบับ *" htmlFor="ed-title">
            <input id="ed-title" className="input" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="เช่น ฉบับประจำวันจันทร์" />
          </Field>
          <Field label="วันที่ออก *" htmlFor="ed-date">
            <input id="ed-date" type="date" className="input" required value={form.editionDate} onChange={(e) => setForm({ ...form, editionDate: e.target.value })} />
          </Field>
          <Field label="ฉบับที่" htmlFor="ed-number">
            <input id="ed-number" type="number" min={1} className="input" value={form.editionNumber} onChange={(e) => setForm({ ...form, editionNumber: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>
              ยกเลิก
            </button>
            <button type="submit" className="btn-primary">
              สร้าง
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}
