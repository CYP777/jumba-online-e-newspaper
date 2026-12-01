import { type FormEvent, useState } from 'react'
import { Pager } from '../../../components/Pager'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { request } from '../../../services/api'
import { formatDateTime } from '../../../services/format'
import type { Paged, Role, User } from '../../../types'
import { useAuth } from '../../auth/auth-context'
import { useFeedback } from '../components/feedback-context'
import { Field, Modal, PageHeader } from '../components/ui'
import { ROLE_LABEL } from '../constants'

const ALL_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'AUTHOR']

export function UsersPage() {
  const { user: me } = useAuth()
  const feedback = useFeedback()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ kind: 'create' } | { kind: 'password'; user: User } | null>(null)
  const [form, setForm] = useState({ name: '', email: '', role: 'AUTHOR' as Role, password: '' })
  const { data, error, loading, reload } = useAsync((signal) => request<Paged<User>>('/admin/users', { query: { q, page }, signal }), [q, page])

  // Mirrors the server rule: SUPER_ADMIN manages everyone, ADMIN manages editors and authors.
  const assignable = me?.role === 'SUPER_ADMIN' ? ALL_ROLES : (['EDITOR', 'AUTHOR'] as Role[])
  const canManage = (u: User) => u.id !== me?.id && assignable.includes(u.role)

  const act = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn()
      feedback.success(message)
      reload()
      return true
    } catch (e) {
      feedback.error(e)
      return false
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!modal) return
    const ok =
      modal.kind === 'create'
        ? await act(() => request('/admin/users', { method: 'POST', body: form }), 'สร้างบัญชีแล้ว แจ้งรหัสผ่านให้ผู้ใช้ทางช่องทางที่ปลอดภัย')
        : await act(() => request(`/admin/users/${modal.user.id}/password`, { method: 'POST', body: { password: form.password } }), 'ตั้งรหัสผ่านใหม่แล้ว ผู้ใช้จะถูกออกจากระบบทุกอุปกรณ์')
    if (ok) setModal(null)
  }

  const toggleActive = async (u: User) => {
    if (u.isActive) {
      const ok = await feedback.confirm({ title: `ปิดบัญชี ${u.name}?`, message: 'ผู้ใช้จะเข้าสู่ระบบไม่ได้ และถูกออกจากระบบทันที', confirmLabel: 'ปิดบัญชี', danger: true })
      if (!ok) return
    }
    act(() => request(`/admin/users/${u.id}`, { method: 'PATCH', body: { isActive: !u.isActive } }), u.isActive ? 'ปิดบัญชีแล้ว' : 'เปิดบัญชีแล้ว')
  }

  return (
    <>
      <PageHeader
        title="ผู้ใช้งาน"
        description="บัญชีสำหรับทีมกองบรรณาธิการเท่านั้น ผู้อ่านไม่ต้องมีบัญชี"
        actions={
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setForm({ name: '', email: '', role: 'AUTHOR', password: '' })
              setModal({ kind: 'create' })
            }}
          >
            เพิ่มผู้ใช้
          </button>
        }
      />
      <input type="search" aria-label="ค้นหาผู้ใช้" placeholder="ค้นหาชื่อหรืออีเมล…" className="input mb-4 max-w-sm" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-190 text-[15px] [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_th:first-child]:pl-0 [&_th:last-child]:pr-0">
            <thead className="border-y border-rule-strong text-left text-[13px] whitespace-nowrap text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium">ชื่อ</th>
                <th className="px-3 py-2 font-medium">บทบาท</th>
                <th className="px-3 py-2 font-medium">สถานะ</th>
                <th className="px-3 py-2 font-medium">เข้าสู่ระบบล่าสุด</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-rule border-b border-rule">
              {data.data.map((u) => (
                <tr key={u.id} className={u.isActive ? '' : 'text-ink-soft'}>
                  <td className="px-3 py-3">
                    <span className="block font-medium">
                      {u.name} {u.id === me?.id && <span className="text-[13px] text-accent">(คุณ)</span>}
                    </span>
                    <span className="text-[13px] text-ink-soft">{u.email}</span>
                  </td>
                  <td className="px-3 py-3">
                    {canManage(u) ? (
                      <select
                        aria-label={`บทบาทของ ${u.name}`}
                        className="input w-auto py-1"
                        value={u.role}
                        onChange={(e) => act(() => request(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role: e.target.value } }), 'เปลี่ยนบทบาทแล้ว')}
                      >
                        {assignable.map((r) => (
                          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                        ))}
                      </select>
                    ) : (
                      (ROLE_LABEL[u.role] ?? `${u.role} (บัญชีเก่า)`)
                    )}
                  </td>
                  <td className="px-3 py-3">{u.isActive ? <span className="text-accent-dark">ใช้งาน</span> : 'ปิดบัญชี'}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : '—'}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {canManage(u) && (
                      <>
                        <button type="button" className="btn-ghost py-1" onClick={() => { setForm({ ...form, password: '' }); setModal({ kind: 'password', user: u }) }}>
                          ตั้งรหัสผ่านใหม่
                        </button>
                        <button type="button" className={`btn-ghost py-1 ${u.isActive ? 'text-danger' : ''}`} onClick={() => toggleActive(u)}>
                          {u.isActive ? 'ปิดบัญชี' : 'เปิดบัญชี'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pager pagination={data.pagination} onChange={setPage} />}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.kind === 'password' ? `ตั้งรหัสผ่านใหม่: ${modal.user.name}` : 'เพิ่มผู้ใช้'} size="sm">
        <form onSubmit={submit} className="space-y-4">
          {modal?.kind === 'create' && (
            <>
              <Field label="ชื่อ *" htmlFor="u-name">
                <input id="u-name" className="input" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="อีเมล *" htmlFor="u-email">
                <input id="u-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" />
              </Field>
              <Field label="บทบาท *" htmlFor="u-role">
                <select id="u-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                  {assignable.map((r) => (
                    <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <Field label={modal?.kind === 'create' ? 'รหัสผ่านเริ่มต้น *' : 'รหัสผ่านใหม่ *'} htmlFor="u-password" hint="อย่างน้อย 10 ตัวอักษร">
            <input id="u-password" type="password" className="input" required minLength={10} maxLength={128} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>ยกเลิก</button>
            <button type="submit" className="btn-primary">{modal?.kind === 'create' ? 'สร้างบัญชี' : 'บันทึก'}</button>
          </div>
        </form>
      </Modal>
    </>
  )
}
