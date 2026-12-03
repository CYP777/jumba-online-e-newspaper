import { type FormEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { EyeIcon, EyeOffIcon } from '../../components/icons'
import { Logo } from '../../components/Logo'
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
  const [showPassword, setShowPassword] = useState(false)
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
    <div className="flex min-h-dvh items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo className="h-10 justify-center items-center" />
        <h1 className="pt-4 font-serif text-[1.75rem] leading-tight font-bold">เข้าสู่ระบบกองบรรณาธิการ</h1>
        <p className="mt-2 text-ink-soft">สำหรับผู้เขียนและบรรณาธิการเท่านั้น</p>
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
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="input pr-11"
                required
                value={form.password}
                onChange={set('password')}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-soft hover:text-ink"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword}
                aria-controls="password"
              >
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
          </div>
          {error && (
            <p role="alert" className="border-l-[3px] border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </button>
        </form>
        <p className="mt-8 border-t border-rule pt-4 text-sm text-ink-soft">ไม่มีบัญชี? ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์</p>
      </div>
    </div>
  )
}
