import { type FormEvent, useState } from 'react'
import { request, setSession } from '../../../services/api'
import { useAuth } from '../../auth/auth-context'
import { useFeedback } from '../components/feedback-context'
import { Card, Field, PageHeader } from '../components/ui'
import { ROLE_LABEL } from '../constants'

export function ProfilePage() {
  const { user } = useAuth()
  const feedback = useFeedback()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (form.newPassword !== form.confirm) return feedback.error('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน')
    setBusy(true)
    try {
      await request('/auth/password', { method: 'POST', body: { currentPassword: form.currentPassword, newPassword: form.newPassword } })
      feedback.success('เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบใหม่')
      setSession(null) // every session was revoked, including this one
    } catch (err) {
      feedback.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="บัญชีของฉัน" />
      <div className="grid max-w-3xl gap-6 md:grid-cols-2">
        <Card>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-ink-soft">ชื่อ</dt><dd className="font-medium">{user?.name}</dd></div>
            <div><dt className="text-ink-soft">อีเมล</dt><dd>{user?.email}</dd></div>
            <div><dt className="text-ink-soft">บทบาท</dt><dd>{user && ROLE_LABEL[user.role]}</dd></div>
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 font-display font-semibold">เปลี่ยนรหัสผ่าน</h2>
          <form onSubmit={submit} className="space-y-3">
            <Field label="รหัสผ่านปัจจุบัน" htmlFor="p-current">
              <input id="p-current" type="password" className="input" required value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} autoComplete="current-password" />
            </Field>
            <Field label="รหัสผ่านใหม่" htmlFor="p-new" hint="อย่างน้อย 10 ตัวอักษร">
              <input id="p-new" type="password" className="input" required minLength={10} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} autoComplete="new-password" />
            </Field>
            <Field label="ยืนยันรหัสผ่านใหม่" htmlFor="p-confirm">
              <input id="p-confirm" type="password" className="input" required value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" />
            </Field>
            <button type="submit" className="btn-primary" disabled={busy}>เปลี่ยนรหัสผ่าน</button>
          </form>
        </Card>
      </div>
    </>
  )
}
