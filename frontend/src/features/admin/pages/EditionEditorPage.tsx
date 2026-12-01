import { type FormEvent, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { getData, request } from '../../../services/api'
import { formatDateTime, formatEditionDate, localNow, toLocalInput } from '../../../services/format'
import type { Article, EditionView } from '../../../types'
import { PUBLIC_SITE_URL } from '../constants'
import { useFeedback } from '../components/feedback-context'
import { HotspotEditor } from '../components/HotspotEditor'
import { MediaPicker } from '../components/MediaLibrary'
import { Card, Field, Modal, PageHeader, StatusBadge } from '../components/ui'
import { ArrowDown, ArrowLeft, ArrowUp, CloseIcon, ExternalLinkIcon } from '../../../components/icons'

export function EditionEditorPage() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useAsync((signal) => getData<EditionView>(`/editions/${id}`, { query: { preview: true }, signal }), [id])
  if (loading && !data) return <LoadingState />
  if (error !== undefined) return <ErrorState error={error} onRetry={reload} />
  return <EditionEditor edition={data!} reload={reload} />
}

function EditionEditor({ edition, reload }: { edition: EditionView; reload: () => void }) {
  const feedback = useFeedback()
  const navigate = useNavigate()
  const [pageId, setPageId] = useState(edition.pages[0]?.id ?? '')
  const [extraArticles, setExtraArticles] = useState<Article[]>([])
  const [picker, setPicker] = useState<'page' | null>(null)
  const [busy, setBusy] = useState(false)
  const [publishAt, setPublishAt] = useState<string | null>(null)
  const [details, setDetails] = useState({
    title: edition.title,
    editionDate: edition.editionDate.slice(0, 10),
    editionNumber: edition.editionNumber ? String(edition.editionNumber) : '',
  })

  const articles = useMemo(() => new Map([...edition.articles, ...extraArticles].map((a) => [a.id, a])), [edition.articles, extraArticles])
  const page = edition.pages.find((p) => p.id === pageId) ?? edition.pages[0]

  const call = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true)
    try {
      await fn()
      feedback.success(success)
      reload()
      return true
    } catch (e) {
      feedback.error(e)
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveDetails = (e: FormEvent) => {
    e.preventDefault()
    call(
      () =>
        request(`/editions/${edition.id}`, {
          method: 'PATCH',
          body: { title: details.title, editionDate: details.editionDate, ...(details.editionNumber ? { editionNumber: Number(details.editionNumber) } : {}) },
        }),
      'บันทึกข้อมูลฉบับแล้ว',
    )
  }

  const movePage = (index: number, delta: number) => {
    const ids = edition.pages.map((p) => p.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + delta, 0, moved)
    call(() => request(`/editions/${edition.id}/pages/order`, { method: 'PUT', body: { pageIds: ids } }), 'จัดลำดับหน้าแล้ว')
  }

  const deletePage = async (id: string, n: number) => {
    const ok = await feedback.confirm({ title: `ลบหน้า ${n}?`, message: 'จุดข่าวทั้งหมดในหน้านี้จะถูกลบด้วย', confirmLabel: 'ลบหน้า', danger: true })
    if (ok) call(() => request(`/pages/${id}`, { method: 'DELETE' }), 'ลบหน้าแล้ว')
  }

  const archive = async () => {
    const ok = await feedback.confirm({ title: 'เก็บฉบับนี้เข้าคลัง?', message: 'ผู้อ่านจะไม่เห็นฉบับนี้อีก จนกว่าจะเผยแพร่ใหม่', confirmLabel: 'เก็บเข้าคลัง' })
    if (ok) call(() => request(`/editions/${edition.id}/archive`, { method: 'POST' }), 'เก็บฉบับเข้าคลังแล้ว')
  }

  /** Opens the publish dialog, defaulting to 21:00 on the edition date while that is still ahead. */
  const openPublish = () => {
    const evening = `${edition.editionDate.slice(0, 10)}T21:00`
    setPublishAt(edition.scheduledAt ? toLocalInput(edition.scheduledAt) : evening > localNow() ? evening : '')
  }

  const publish = async () => {
    const at = publishAt ? new Date(publishAt).toISOString() : undefined
    const ok = await call(
      () => request(`/editions/${edition.id}/publish`, { method: 'POST', body: at ? { publishAt: at } : {} }),
      at ? `ตั้งเวลาเผยแพร่ ${formatDateTime(at)} แล้ว` : 'เผยแพร่ฉบับแล้ว',
    )
    if (ok) setPublishAt(null)
  }

  const remove = async () => {
    const ok = await feedback.confirm({ title: 'ลบฉบับนี้?', message: 'หน้าและจุดข่าวทั้งหมดจะถูกลบถาวร (บทความจะไม่ถูกลบ)', confirmLabel: 'ลบฉบับ', danger: true })
    if (!ok) return
    try {
      await request(`/editions/${edition.id}`, { method: 'DELETE' })
      feedback.success('ลบฉบับแล้ว')
      navigate('/editions', { replace: true })
    } catch (e) {
      feedback.error(e)
    }
  }

  const missing = edition.articles.filter((a) => a.status !== 'published').length

  return (
    <>
      <PageHeader
        title={edition.title}
        description={formatEditionDate(edition.editionDate)}
        actions={
          <>
            <Link to="/editions" className="btn-ghost">
              <ArrowLeft /> ทุกฉบับ
            </Link>
            <StatusBadge status={edition.status} kind="edition" />
            {edition.status === 'published' && (
              <a href={`${PUBLIC_SITE_URL}/editions/${edition.id}`} target="_blank" rel="noreferrer" className="btn-secondary">
                ดูบนเว็บ <ExternalLinkIcon />
              </a>
            )}
            {edition.status === 'scheduled' && edition.scheduledAt && <span className="text-sm text-info">จะเผยแพร่ {formatDateTime(edition.scheduledAt)}</span>}
            {edition.status !== 'published' && (
              <button type="button" className="btn-primary" disabled={busy} onClick={openPublish}>
                {edition.status === 'scheduled' ? 'เปลี่ยนเวลาเผยแพร่' : 'เผยแพร่ฉบับ'}
              </button>
            )}
            {edition.status !== 'archived' && (
              <button type="button" className="btn-secondary" disabled={busy} onClick={archive}>
                เก็บเข้าคลัง
              </button>
            )}
            {edition.status !== 'published' && (
              <button type="button" className="btn-ghost text-danger" disabled={busy} onClick={remove}>
                ลบ
              </button>
            )}
          </>
        }
      />
      {missing > 0 && (
        <p role="status" className="mb-4 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">
          มี {missing} บทความในฉบับนี้ที่ยังไม่เผยแพร่ ผู้อ่านจะไม่เห็นจุดข่าวของบทความเหล่านี้จนกว่าจะเผยแพร่
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <div className="space-y-4">
          <Card className="p-3">
            <h2 className="mb-2 font-semibold">หน้า ({edition.pages.length})</h2>
            <ol className="space-y-2">
              {edition.pages.map((p, i) => (
                <li key={p.id} className={`rounded-lg border-2 p-1.5 ${p.id === page?.id ? 'border-accent-line' : 'border-transparent'}`}>
                  <button type="button" className="block w-full" onClick={() => setPageId(p.id)} aria-current={p.id === page?.id ? 'page' : undefined}>
                    <img src={p.imageUrl} alt={`หน้า ${p.pageNumber}`} className="w-full rounded bg-paper-dark" />
                  </button>
                  <div className="mt-1 flex items-center justify-between text-[13px]">
                    <span className="font-semibold">
                      หน้า {p.pageNumber} · {p.hotspots.length} จุด
                    </span>
                    <span className="flex">
                      <button type="button" className="p-1 disabled:opacity-30" aria-label={`เลื่อนหน้า ${p.pageNumber} ขึ้น`} disabled={i === 0 || busy} onClick={() => movePage(i, -1)}>
                        <ArrowUp />
                      </button>
                      <button type="button" className="p-1 disabled:opacity-30" aria-label={`เลื่อนหน้า ${p.pageNumber} ลง`} disabled={i === edition.pages.length - 1 || busy} onClick={() => movePage(i, 1)}>
                        <ArrowDown />
                      </button>
                      <button type="button" className="p-1 text-danger" aria-label={`ลบหน้า ${p.pageNumber}`} disabled={busy} onClick={() => deletePage(p.id, p.pageNumber)}>
                        <CloseIcon className="size-4" />
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="btn-secondary mt-3 w-full" onClick={() => setPicker('page')} disabled={busy}>
              เพิ่มหน้า
            </button>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {page ? (
            <Card>
              <h2 className="mb-3 text-base font-semibold">จุดข่าว · หน้า {page.pageNumber}</h2>
              <HotspotEditor
                key={page.id + JSON.stringify(page.hotspots.map((h) => h.id))}
                page={page}
                articles={articles}
                onArticleAdded={(a) => setExtraArticles((list) => [...list, a])}
                onSaved={reload}
              />
            </Card>
          ) : (
            <Card>
              <p className="py-10 text-center text-ink-soft">เพิ่มหน้าหนังสือพิมพ์หน้าแรกจากคลังสื่อเพื่อเริ่มวางจุดข่าว</p>
            </Card>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-base font-semibold">ข้อมูลฉบับ</h2>
              <form onSubmit={saveDetails} className="space-y-3">
                <Field label="ชื่อฉบับ" htmlFor="ed-title">
                  <input id="ed-title" className="input" required maxLength={200} value={details.title} onChange={(e) => setDetails({ ...details, title: e.target.value })} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="วันที่ออก" htmlFor="ed-date">
                    <input id="ed-date" type="date" className="input" required value={details.editionDate} onChange={(e) => setDetails({ ...details, editionDate: e.target.value })} />
                  </Field>
                  <Field label="ฉบับที่" htmlFor="ed-number">
                    <input id="ed-number" type="number" min={1} className="input" value={details.editionNumber} onChange={(e) => setDetails({ ...details, editionNumber: e.target.value })} />
                  </Field>
                </div>
                <button type="submit" className="btn-primary" disabled={busy}>
                  บันทึกข้อมูล
                </button>
              </form>
            </Card>
          </div>
        </div>
      </div>

      <MediaPicker
        open={picker === 'page'}
        onClose={() => setPicker(null)}
        onSelect={(m) => call(() => request(`/editions/${edition.id}/pages`, { method: 'POST', body: { imageUrl: m.url } }), 'เพิ่มหน้าแล้ว')}
      />

      <Modal open={publishAt !== null} onClose={() => setPublishAt(null)} title="เผยแพร่ฉบับ" size="sm">
        <div className="space-y-4">
          <Field label="เวลาเผยแพร่" htmlFor="edition-publish-at" hint="เว้นว่างเพื่อเผยแพร่ทันที (เวลาประเทศไทย)">
            <input id="edition-publish-at" type="datetime-local" className="input" value={publishAt ?? ''} onChange={(e) => setPublishAt(e.target.value)} min={localNow()} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setPublishAt(null)}>
              ยกเลิก
            </button>
            <button type="button" className="btn-primary" disabled={busy} onClick={publish}>
              {publishAt ? 'ตั้งเวลาเผยแพร่' : 'เผยแพร่ทันที'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}
