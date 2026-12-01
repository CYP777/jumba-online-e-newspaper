import { type DragEvent, useRef, useState } from 'react'
import { Pager } from '../../../components/Pager'
import { EmptyState, ErrorState, LoadingState } from '../../../components/states'
import { useAsync } from '../../../hooks/useAsync'
import { ApiError, request } from '../../../services/api'
import { uploadMedia } from '../media'
import { formatBytes, formatDate } from '../../../services/format'
import type { Media, Paged } from '../../../types'
import { useFeedback } from './feedback-context'
import { Modal } from './ui'

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif'

type UsageDetails = { articles: { id: string; title: string }[]; pages: { editionId: string; pageNumber: number }[] }

/**
 * Media grid with upload, search, alt-text editing and delete.
 * With `onSelect` it acts as a picker (used by the article editor and edition pages).
 */
export function MediaLibrary({ onSelect }: { onSelect?: (media: Media) => void }) {
  const feedback = useFeedback()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [selected, setSelected] = useState<Media | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data, error, loading, reload } = useAsync(
    (signal) => request<Paged<Media>>('/media', { query: { q, page, limit: 24 }, signal }),
    [q, page],
  )

  const upload = async (files: FileList | File[]) => {
    const list = [...files]
    setUploading((n) => n + list.length)
    for (const file of list) {
      try {
        const media = await uploadMedia(file)
        feedback.success(`อัปโหลด ${media.originalName} แล้ว`)
      } catch (e) {
        feedback.error(e)
      } finally {
        setUploading((n) => n - 1)
      }
    }
    setPage(1)
    reload()
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) upload(e.dataTransfer.files)
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center ${dragging ? 'border-accent-line bg-accent/5' : 'border-rule bg-panel'}`}
      >
        <p className="text-sm text-ink-soft">ลากไฟล์มาวางที่นี่ หรือ</p>
        <button type="button" className="btn-primary" onClick={() => inputRef.current?.click()} disabled={uploading > 0}>
          {uploading > 0 ? `กำลังอัปโหลด ${uploading} ไฟล์…` : 'เลือกรูปภาพ'}
        </button>
        <p className="text-[13px] text-ink-soft">JPEG, PNG, WebP, GIF ไม่เกิน 10 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          aria-label="เลือกรูปภาพเพื่ออัปโหลด"
          onChange={(e) => {
            if (e.target.files?.length) upload(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      <div className="mt-4">
        <label htmlFor="media-search" className="sr-only">
          ค้นหาสื่อ
        </label>
        <input
          id="media-search"
          type="search"
          className="input max-w-sm"
          placeholder="ค้นหาจากชื่อไฟล์หรือคำอธิบาย…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {loading && !data && <LoadingState />}
      {error !== undefined && <ErrorState error={error} onRetry={reload} />}
      {data && data.data.length === 0 && <EmptyState title="ไม่พบไฟล์" />}
      {data && data.data.length > 0 && (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data.data.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => (onSelect ? onSelect(m) : setSelected(m))}
                  className="group block w-full overflow-hidden rounded-lg border border-rule bg-panel text-left hover:border-accent-line focus-visible:border-accent-line"
                >
                  <img src={m.url} alt={m.alt} loading="lazy" className="aspect-square w-full bg-paper-dark object-cover" />
                  <span className="block truncate px-2 py-1.5 text-[13px] text-ink-soft">{m.originalName}</span>
                </button>
              </li>
            ))}
          </ul>
          <Pager pagination={data.pagination} onChange={setPage} />
        </>
      )}

      {!onSelect && (
        <MediaDetails
          media={selected}
          onClose={() => setSelected(null)}
          onChanged={() => {
            setSelected(null)
            reload()
          }}
        />
      )}
    </div>
  )
}

function MediaDetails({ media, onClose, onChanged }: { media: Media | null; onClose: () => void; onChanged: () => void }) {
  const feedback = useFeedback()
  const [alt, setAlt] = useState('')
  const [usage, setUsage] = useState<UsageDetails | null>(null)
  const [current, setCurrent] = useState<string | null>(null)
  if (media && current !== media.id) {
    setCurrent(media.id)
    setAlt(media.alt)
    setUsage(null)
  }

  if (!media) return <Modal open={false} onClose={onClose} title="" children={null} />

  const save = async () => {
    try {
      await request(`/media/${media.id}`, { method: 'PATCH', body: { alt } })
      feedback.success('บันทึกคำอธิบายแล้ว')
      onChanged()
    } catch (e) {
      feedback.error(e)
    }
  }

  const remove = async () => {
    const ok = await feedback.confirm({ title: 'ลบไฟล์นี้?', message: `“${media.originalName}” จะถูกลบถาวร`, confirmLabel: 'ลบไฟล์', danger: true })
    if (!ok) return
    try {
      await request(`/media/${media.id}`, { method: 'DELETE' })
      feedback.success('ลบไฟล์แล้ว')
      onChanged()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setUsage(e.details as UsageDetails)
      feedback.error(e)
    }
  }

  return (
    <Modal open onClose={onClose} title="รายละเอียดไฟล์" size="lg">
      <div className="grid gap-5 md:grid-cols-2">
        <img src={media.url} alt={media.alt} className="w-full rounded-lg bg-paper-dark object-contain" />
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-[6rem_1fr] gap-y-1">
            <dt className="text-ink-soft">ชื่อไฟล์</dt>
            <dd className="break-all">{media.originalName}</dd>
            <dt className="text-ink-soft">ขนาด</dt>
            <dd>
              {media.width}×{media.height} px · {formatBytes(media.size)}
            </dd>
            <dt className="text-ink-soft">อัปโหลดโดย</dt>
            <dd>
              {media.uploadedBy?.name} · {formatDate(media.createdAt)}
            </dd>
            <dt className="text-ink-soft">URL</dt>
            <dd className="break-all">
              <code className="text-[13px]">{media.url}</code>
            </dd>
          </dl>
          <div>
            <label htmlFor="media-alt" className="label">
              คำอธิบายภาพ (alt)
            </label>
            <input id="media-alt" className="input" maxLength={300} value={alt} onChange={(e) => setAlt(e.target.value)} />
          </div>
          {usage && (
            <div role="alert" className="rounded-md bg-warn-soft p-3 text-warn">
              <p className="font-semibold">ไฟล์นี้ถูกใช้งานอยู่</p>
              <ul className="mt-1 list-disc pl-5">
                {usage.articles.map((a) => (
                  <li key={a.id}>บทความ: {a.title}</li>
                ))}
                {usage.pages.map((p) => (
                  <li key={`${p.editionId}-${p.pageNumber}`}>หน้า {p.pageNumber} ของสรุปข่าวประจำวัน</li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex justify-between gap-2 pt-2">
            <button type="button" className="btn-danger" onClick={remove}>
              ลบไฟล์
            </button>
            <button type="button" className="btn-primary" onClick={save}>
              บันทึก
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function MediaPicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (m: Media) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="เลือกรูปภาพจากคลังสื่อ" size="xl">
      <MediaLibrary
        onSelect={(m) => {
          onSelect(m)
          onClose()
        }}
      />
    </Modal>
  )
}
