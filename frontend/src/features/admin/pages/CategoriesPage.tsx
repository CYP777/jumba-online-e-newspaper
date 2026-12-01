import { type FormEvent, useState } from 'react'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData, request } from '../../../services/api'
import type { Category } from '../../../types'
import { useFeedback } from '../components/feedback-context'
import { Field, Modal, PageHeader } from '../components/ui'

type Form = { name: string; slug: string; description: string; order: string; isActive: boolean }
const EMPTY: Form = { name: '', slug: '', description: '', order: '0', isActive: true }

export function CategoriesPage() {
  const feedback = useFeedback()
  const { data, error, loading, reload } = useAsync((signal) => getData<Category[]>('/categories', { query: { all: true }, signal }), [])
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)

  const open = (c: Category | 'new') => {
    setEditing(c)
    setForm(c === 'new' ? EMPTY : { name: c.name, slug: c.slug, description: c.description, order: String(c.order), isActive: c.isActive })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const body = { name: form.name, description: form.description, order: Number(form.order) || 0, isActive: form.isActive, ...(form.slug ? { slug: form.slug } : {}) }
    try {
      if (editing === 'new') await request('/categories', { method: 'POST', body })
      else if (editing) await request(`/categories/${editing.id}`, { method: 'PATCH', body })
      feedback.success('บันทึกหมวดหมู่แล้ว')
      setEditing(null)
      reload()
    } catch (err) {
      feedback.error(err)
    }
  }

  const remove = async (c: Category) => {
    const ok = await feedback.confirm({ title: `ลบหมวด “${c.name}”?`, message: 'ลบได้เฉพาะหมวดที่ไม่มีบทความ หากมีบทความให้ปิดใช้งานแทน', confirmLabel: 'ลบ', danger: true })
    if (!ok) return
    try {
      await request(`/categories/${c.id}`, { method: 'DELETE' })
      feedback.success('ลบหมวดหมู่แล้ว')
      reload()
    } catch (err) {
      feedback.error(err)
    }
  }

  return (
    <>
      <PageHeader title="หมวดหมู่" description="หมวดที่ปิดใช้งานจะไม่แสดงในเมนูหน้าเว็บ" actions={<button type="button" className="btn-primary" onClick={() => open('new')}>เพิ่มหมวดหมู่</button>} />
      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-140 text-[15px] [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:first-child]:pl-0 [&_th:last-child]:pr-0">
            <thead className="border-y border-rule-strong text-left text-[13px] whitespace-nowrap text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium">ลำดับ</th>
                <th className="px-3 py-2 font-medium">ชื่อ</th>
                <th className="px-3 py-2 font-medium">Slug</th>
                <th className="px-3 py-2 font-medium">สถานะ</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-rule border-b border-rule">
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3 tabular-nums">{c.order}</td>
                  <td className="px-3 py-3 font-medium">{c.name}</td>
                  <td className="px-3 py-3 font-mono text-[13px] text-ink-soft">/{c.slug}</td>
                  <td className="px-3 py-3">{c.isActive ? <span className="text-accent-dark">ใช้งาน</span> : <span className="text-ink-soft">ปิดใช้งาน</span>}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <button type="button" className="btn-ghost py-1" onClick={() => open(c)}>แก้ไข</button>
                    <button type="button" className="btn-ghost py-1 text-danger" onClick={() => remove(c)}>ลบ</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'เพิ่มหมวดหมู่' : 'แก้ไขหมวดหมู่'} size="sm">
        <form onSubmit={save} className="space-y-4">
          <Field label="ชื่อ *" htmlFor="cat-name">
            <input id="cat-name" className="input" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Slug" htmlFor="cat-slug" hint="ใช้ใน URL เว้นว่างเพื่อสร้างจากชื่อ">
            <input id="cat-slug" className="input font-mono text-sm" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </Field>
          <Field label="คำอธิบาย" htmlFor="cat-desc">
            <textarea id="cat-desc" className="input" maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label="ลำดับในเมนู" htmlFor="cat-order">
            <input id="cat-order" type="number" min={0} className="input" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> เปิดใช้งาน
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>ยกเลิก</button>
            <button type="submit" className="btn-primary">บันทึก</button>
          </div>
        </form>
      </Modal>
    </>
  )
}
