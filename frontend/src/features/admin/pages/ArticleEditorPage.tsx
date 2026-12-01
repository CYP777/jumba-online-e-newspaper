import { type FormEvent, useEffect, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { ApiError, getData, request } from '../../../services/api'
import { formatDateTime } from '../../../services/format'
import type { Article, Category } from '../../../types'
import { ArticleReader } from '../../articles/ArticleReader'
import { EDITORIAL_ROLES, hasRole, useAuth } from '../../auth/auth-context'
import { PUBLIC_SITE_URL } from '../constants'
import { useFeedback } from '../components/feedback-context'
import { MediaPicker } from '../components/MediaLibrary'
import { RichTextEditor } from '../components/RichTextEditor'
import { Card, Field, Modal, PageHeader, StatusBadge } from '../components/ui'
import { ArrowLeft, ExternalLinkIcon } from '../../../components/icons'

type Form = { title: string; slug: string; subtitle: string; summary: string; content: string; featuredImage: string; categoryId: string }
const EMPTY: Form = { title: '', slug: '', subtitle: '', summary: '', content: '', featuredImage: '', categoryId: '' }

const toForm = (a: Article): Form => ({
  title: a.title,
  slug: a.slug,
  subtitle: a.subtitle,
  summary: a.summary,
  content: a.content ?? '',
  featuredImage: a.featuredImage,
  categoryId: a.categoryId?.id ?? '',
})

/** Current local time as a datetime-local value. */
const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

type Action = 'submit' | 'approve' | 'reject' | 'publish' | 'unpublish' | 'archive'

export function ArticleEditorPage() {
  const { id } = useParams()
  const isNew = !id
  const categories = useAsync((signal) => getData<Category[]>('/categories', { query: { all: true }, signal }), [])
  const article = useAsync((signal) => (id ? getData<Article>(`/articles/${id}`, { signal }) : Promise.resolve(null)), [id])

  if ((article.loading && !article.data) || (categories.loading && !categories.data)) return <LoadingState />
  if (article.error !== undefined) return <ErrorState error={article.error} onRetry={article.reload} />
  return (
    <Editor
      key={article.data?.id ?? 'new'}
      article={isNew ? null : article.data!}
      categories={categories.data ?? []}
      onReload={article.setData}
    />
  )
}

function Editor({ article, categories, onReload }: { article: Article | null; categories: Category[]; onReload: (a: Article) => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const feedback = useFeedback()
  const initial = article ? toForm(article) : EMPTY
  const [form, setForm] = useState<Form>(initial)
  const [saved, setSaved] = useState<Form>(initial)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [picker, setPicker] = useState(false)
  const [preview, setPreview] = useState(false)
  const [modal, setModal] = useState<'schedule' | 'reject' | null>(null)
  const [scheduleAction, setScheduleAction] = useState<'publish' | 'approve'>('publish')
  const [publishAt, setPublishAt] = useState('')
  const [note, setNote] = useState('')

  const editorial = hasRole(user, EDITORIAL_ROLES)
  const owner = !article || article.authorId?.id === user?.id
  const status = article?.status ?? 'draft'
  const canEdit = status !== 'archived' && (editorial || (owner && status === 'draft'))
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)

  // Warn before leaving with unsaved changes (in-app navigation and tab close).
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !busy && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    feedback
      .confirm({ title: 'ออกโดยไม่บันทึก?', message: 'การแก้ไขที่ยังไม่บันทึกจะหายไป', confirmLabel: 'ออกจากหน้านี้', danger: true })
      .then((ok) => (ok ? blocker.proceed() : blocker.reset()))
  }, [blocker, feedback])
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  /** Saves the form; returns the saved article (or null if validation failed). */
  const save = async (): Promise<Article | null> => {
    setErrors({})
    const body = { ...form, slug: form.slug.trim() || undefined }
    try {
      const res = article
        ? await request<{ data: Article }>(`/articles/${article.id}`, { method: 'PATCH', body })
        : await request<{ data: Article }>('/articles', { method: 'POST', body })
      const next = toForm(res.data)
      setForm(next)
      setSaved(next)
      return res.data
    } catch (e) {
      if (e instanceof ApiError && Array.isArray(e.details)) {
        setErrors(Object.fromEntries((e.details as { path: string; message: string }[]).map((d) => [d.path, d.message])))
      }
      feedback.error(e)
      return null
    }
  }

  const onSave = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    const result = await save()
    setBusy(false)
    if (!result) return
    feedback.success('บันทึกแล้ว')
    if (!article) navigate(`/articles/${result.id}`, { replace: true })
    else onReload(result)
  }

  const runAction = async (action: Action, body: Record<string, unknown> = {}) => {
    if (!article) return
    setBusy(true)
    try {
      if (dirty && canEdit && !(await save())) return
      const res = await request<{ data: Article }>(`/articles/${article.id}/${action}`, { method: 'POST', body })
      const messages: Record<Action, string> = {
        submit: 'ส่งให้บรรณาธิการตรวจแล้ว',
        approve: res.data.status === 'scheduled' ? 'อนุมัติและตั้งเวลาเผยแพร่แล้ว' : 'อนุมัติและเผยแพร่แล้ว',
        reject: 'ส่งกลับให้ผู้เขียนแก้ไขแล้ว',
        publish: res.data.status === 'scheduled' ? 'ตั้งเวลาเผยแพร่แล้ว' : 'เผยแพร่แล้ว',
        unpublish: 'ยกเลิกการเผยแพร่แล้ว',
        archive: 'เก็บเข้าคลังแล้ว',
      }
      feedback.success(messages[action])
      setModal(null)
      onReload(await getData<Article>(`/articles/${article.id}`))
    } catch (e) {
      feedback.error(e)
    } finally {
      setBusy(false)
    }
  }

  const openSchedule = (action: 'publish' | 'approve') => {
    setScheduleAction(action)
    setPublishAt('')
    setModal('schedule')
  }

  const onDelete = async () => {
    if (!article) return
    const ok = await feedback.confirm({ title: 'ลบบทความ?', message: `“${article.title}” จะถูกลบถาวรและกู้คืนไม่ได้`, confirmLabel: 'ลบบทความ', danger: true })
    if (!ok) return
    try {
      await request(`/articles/${article.id}`, { method: 'DELETE' })
      setSaved(form) // no unsaved-changes prompt
      feedback.success('ลบบทความแล้ว')
      navigate('/articles', { replace: true })
    } catch (e) {
      feedback.error(e)
    }
  }

  const category = categories.find((c) => c.id === form.categoryId)
  const previewArticle: Article = {
    ...(article ?? ({ id: 'preview', viewCount: 0, createdAt: '', updatedAt: '', status: 'draft' } as Article)),
    ...form,
    categoryId: category ? { id: category.id, name: category.name, slug: category.slug } : null,
    authorId: article?.authorId ?? { id: user!.id, name: user!.name },
  }

  return (
    <form onSubmit={onSave}>
      <PageHeader
        title={article ? 'แก้ไขบทความ' : 'เขียนบทความใหม่'}
        description={article ? `แก้ไขล่าสุด ${formatDateTime(article.updatedAt)}` : undefined}
        actions={
          <>
            <Link to="/articles" className="btn-ghost">
              <ArrowLeft /> กลับ
            </Link>
            <button type="button" className="btn-secondary" onClick={() => setPreview(true)}>
              ดูตัวอย่าง
            </button>
            {canEdit && (
              <button type="submit" className="btn-primary" disabled={busy || (!dirty && !!article)}>
                {busy ? 'กำลังบันทึก…' : dirty || !article ? 'บันทึก' : 'บันทึกแล้ว'}
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          {!canEdit && article && (
            <p role="status" className="rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">
              {status === 'archived'
                ? 'บทความนี้อยู่ในคลัง แก้ไขไม่ได้ (บรรณาธิการสามารถเผยแพร่อีกครั้งได้)'
                : 'บทความนี้อยู่ระหว่างการตรวจหรือเผยแพร่แล้ว ผู้เขียนจะแก้ไขได้เมื่อถูกส่งกลับเป็นฉบับร่าง'}
            </p>
          )}
          {article?.reviewNote && status === 'draft' && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-dark">
              <p className="font-semibold">บรรณาธิการส่งกลับให้แก้ไข</p>
              <p className="mt-1 whitespace-pre-line">{article.reviewNote}</p>
            </div>
          )}
          <fieldset disabled={!canEdit} className="space-y-5">
            <Field label="หัวข้อข่าว *" htmlFor="title">
              <input id="title" className="input font-serif text-xl font-bold" required maxLength={250} value={form.title} onChange={(e) => set('title', e.target.value)} aria-invalid={!!errors.title} />
              {errors.title && <p className="mt-1 text-[13px] text-danger">{errors.title}</p>}
            </Field>
            <Field label="หัวข้อรอง" htmlFor="subtitle">
              <input id="subtitle" className="input" maxLength={300} value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} />
            </Field>
            <Field label="สรุปย่อ" htmlFor="summary" hint="แสดงในรายการข่าวและบนหน้าหนังสือพิมพ์">
              <textarea id="summary" className="input min-h-20" maxLength={1000} value={form.summary} onChange={(e) => set('summary', e.target.value)} />
            </Field>
            <div>
              <span id="content-label" className="label">
                เนื้อหา
              </span>
              {canEdit ? (
                <RichTextEditor value={form.content} onChange={(html) => set('content', html)} labelledBy="content-label" />
              ) : (
                <div className="prose-news rounded-lg border border-rule bg-panel px-5 py-4" dangerouslySetInnerHTML={{ __html: form.content }} />
              )}
            </div>
          </fieldset>
        </div>

        <aside className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-soft">สถานะ</span>
              <StatusBadge status={status} />
            </div>
            {article?.status === 'scheduled' && article.scheduledAt && <p className="mt-2 text-sm text-info">จะเผยแพร่ {formatDateTime(article.scheduledAt)}</p>}
            {article?.publishedAt && article.status === 'published' && (
              <p className="mt-2 text-sm text-ink-soft">
                เผยแพร่ {formatDateTime(article.publishedAt)} ·{' '}
                <a href={`${PUBLIC_SITE_URL}/articles/${article.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                  ดูบนเว็บ <ExternalLinkIcon className="size-3.5" />
                </a>
              </p>
            )}
            {article && (
              <div className="mt-4 flex flex-col gap-2">
                {status === 'draft' && owner && !editorial && (
                  <button type="button" className="btn-primary" disabled={busy} onClick={() => runAction('submit')}>
                    ส่งให้บรรณาธิการตรวจ
                  </button>
                )}
                {editorial && status === 'pending' && (
                  <>
                    <button type="button" className="btn-primary" disabled={busy} onClick={() => openSchedule('approve')}>
                      อนุมัติ
                    </button>
                    <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setNote(''); setModal('reject') }}>
                      ส่งกลับให้แก้ไข
                    </button>
                  </>
                )}
                {editorial && (status === 'draft' || status === 'scheduled' || status === 'archived') && (
                  <button type="button" className={status === 'draft' ? 'btn-primary' : 'btn-secondary'} disabled={busy} onClick={() => openSchedule('publish')}>
                    {status === 'archived' ? 'เผยแพร่อีกครั้ง' : status === 'scheduled' ? 'เปลี่ยนเวลา / เผยแพร่ทันที' : 'เผยแพร่'}
                  </button>
                )}
                {editorial && (status === 'published' || status === 'scheduled') && (
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => runAction('unpublish')}>
                    ยกเลิกการเผยแพร่
                  </button>
                )}
                {editorial && status !== 'archived' && (
                  <button type="button" className="btn-ghost" disabled={busy} onClick={() => runAction('archive')}>
                    เก็บเข้าคลัง
                  </button>
                )}
              </div>
            )}
            {!article && <p className="mt-3 text-sm text-ink-soft">บันทึกฉบับร่างก่อน แล้วจึงส่งตรวจหรือเผยแพร่</p>}
          </Card>

          <Card>
            <fieldset disabled={!canEdit} className="space-y-4">
              <Field label="หมวดหมู่ *" htmlFor="category">
                <select id="category" className="input" required value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                  <option value="">เลือกหมวดหมู่</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.isActive ? '' : ' (ปิดใช้งาน)'}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Slug (URL)" htmlFor="slug" hint="เว้นว่างเพื่อสร้างจากหัวข้ออัตโนมัติ">
                <input id="slug" className="input font-mono text-sm" value={form.slug} onChange={(e) => set('slug', e.target.value)} aria-invalid={!!errors.slug} />
                {errors.slug && <p className="mt-1 text-[13px] text-danger">{errors.slug}</p>}
              </Field>
              <div>
                <span className="label">ภาพประกอบหลัก</span>
                {form.featuredImage ? (
                  <div className="space-y-2">
                    <img src={form.featuredImage} alt="" className="aspect-3/2 w-full rounded-md object-cover" />
                    <div className="flex gap-2">
                      <button type="button" className="btn-secondary flex-1" onClick={() => setPicker(true)}>
                        เปลี่ยนรูป
                      </button>
                      <button type="button" className="btn-ghost" onClick={() => set('featuredImage', '')}>
                        ลบ
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="btn-secondary w-full" onClick={() => setPicker(true)}>
                    เลือกจากคลังสื่อ
                  </button>
                )}
              </div>
            </fieldset>
          </Card>

          {article && (editorial || (owner && status === 'draft')) && (
            <button type="button" className="w-full text-sm text-danger hover:underline" onClick={onDelete}>
              ลบบทความ
            </button>
          )}
        </aside>
      </div>

      <MediaPicker open={picker} onClose={() => setPicker(false)} onSelect={(m) => set('featuredImage', m.url)} />

      <Modal open={preview} onClose={() => setPreview(false)} title="ตัวอย่างบทความ" size="lg">
        <div className="mx-auto max-w-2xl">
          <ArticleReader article={previewArticle} preview />
        </div>
      </Modal>

      <Modal open={modal === 'schedule'} onClose={() => setModal(null)} title={scheduleAction === 'approve' ? 'อนุมัติบทความ' : 'เผยแพร่บทความ'} size="sm">
        <div className="space-y-4">
          <Field label="เวลาเผยแพร่" htmlFor="publish-at" hint="เว้นว่างเพื่อเผยแพร่ทันที (เวลาประเทศไทย)">
            <input id="publish-at" type="datetime-local" className="input" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} min={localNow()} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => runAction(scheduleAction, publishAt ? { publishAt: new Date(publishAt).toISOString() } : {})}
            >
              {publishAt ? 'ตั้งเวลาเผยแพร่' : 'เผยแพร่ทันที'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={modal === 'reject'} onClose={() => setModal(null)} title="ส่งกลับให้ผู้เขียนแก้ไข" size="sm">
        <div className="space-y-4">
          <Field label="สิ่งที่ต้องแก้ไข *" htmlFor="reject-note">
            <textarea id="reject-note" className="input min-h-28" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              ยกเลิก
            </button>
            <button type="button" className="btn-primary" disabled={busy || !note.trim()} onClick={() => runAction('reject', { note })}>
              ส่งกลับ
            </button>
          </div>
        </div>
      </Modal>
    </form>
  )
}
