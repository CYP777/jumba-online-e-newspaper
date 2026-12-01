import { type FormEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Wordmark } from '../../components/Wordmark'
import { errorMessage } from '../../services/api'
import { useAuth } from '../auth/auth-context'

/** Sign-in for the editorial team. Readers never need an account. */
export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string; search?: string } } | null)?.from
  const target = from ? from.pathname + (from.search ?? '') : '/'
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={target} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(form.email, form.password)
      navigate(target, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <Wordmark />
        <h1 className="mt-6 font-serif text-3xl font-bold">เข้าสู่ระบบกองบรรณาธิการ</h1>
        <p className="mt-1 text-ink-soft">สำหรับผู้เขียนและบรรณาธิการเท่านั้น</p>
        <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="label">
              อีเมล
            </label>
            <input id="email" type="email" className="input" required value={form.email} onChange={set('email')} autoComplete="username" />
          </div>
          <div>
            <label htmlFor="password" className="label">
              รหัสผ่าน
            </label>
            <input
              id="password"
              type="password"
              className="input"
              required
              value={form.password}
              onChange={set('password')}
              autoComplete="current-password"
            />
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-ink-soft">ไม่มีบัญชี? ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์</p>
      </div>
    </div>
  )
}
