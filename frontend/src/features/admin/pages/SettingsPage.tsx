import { type FormEvent, useState } from 'react'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData, request } from '../../../services/api'
import { useFeedback } from '../components/feedback-context'
import { Card, Field, PageHeader } from '../components/ui'

type Settings = { siteName: string; tagline: string; contactEmail: string; articlesPerPage: number }

export function SettingsPage() {
  const { data, error, loading, reload } = useAsync((signal) => getData<Settings>('/admin/settings', { signal }), [])
  if (loading && !data) return <LoadingState />
  if (error !== undefined) return <ErrorState error={error} onRetry={reload} />
  return <SettingsForm initial={data!} />
}

function SettingsForm({ initial }: { initial: Settings }) {
  const feedback = useFeedback()
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await request('/admin/settings', { method: 'PATCH', body: { ...form, articlesPerPage: Number(form.articlesPerPage) } })
      feedback.success('บันทึกการตั้งค่าแล้ว')
    } catch (err) {
      feedback.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="ตั้งค่าระบบ" />
      <Card className="max-w-2xl">
        <form onSubmit={save} className="space-y-4">
          <Field label="ชื่อเว็บไซต์" htmlFor="s-name">
            <input id="s-name" className="input" required maxLength={120} value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} />
          </Field>
          <Field label="คำโปรย" htmlFor="s-tagline">
            <input id="s-tagline" className="input" maxLength={200} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </Field>
          <Field label="อีเมลติดต่อ" htmlFor="s-email">
            <input id="s-email" type="email" className="input" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
          </Field>
          <Field label="จำนวนบทความต่อหน้า" htmlFor="s-per-page">
            <input id="s-per-page" type="number" min={1} max={100} className="input w-32" value={form.articlesPerPage} onChange={(e) => setForm({ ...form, articlesPerPage: Number(e.target.value) })} />
          </Field>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'บันทึก'}
          </button>
        </form>
      </Card>
    </>
  )
}
