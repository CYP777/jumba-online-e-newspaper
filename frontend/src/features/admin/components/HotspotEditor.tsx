import { type KeyboardEvent, type PointerEvent, useRef, useState } from 'react'
import { request } from '../../../services/api'
import type { Article, Hotspot, NewspaperPage } from '../../../types'
import { NewspaperPageView } from '../../newspaper/NewspaperPageView'
import { ArticlePicker } from './ArticlePicker'
import { useFeedback } from './feedback-context'
import { StatusBadge } from './ui'

type Box = { key: string; articleId: string; label: string; x: number; y: number; width: number; height: number }
type Drag =
  | { kind: 'draw'; key: string; startX: number; startY: number }
  | { kind: 'move'; key: string; offsetX: number; offsetY: number }
  | { kind: 'resize'; key: string; corner: 'nw' | 'ne' | 'sw' | 'se'; anchorX: number; anchorY: number }

const MIN = 1 // minimum box size in %
const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v))
const round = (v: number) => Math.round(v * 100) / 100
let seq = 0
const newKey = () => `new-${++seq}`

const toBoxes = (hotspots: Hotspot[]): Box[] =>
  hotspots.map((h) => ({ key: h.id, articleId: h.articleId, label: h.label, x: h.x, y: h.y, width: h.width, height: h.height }))

/**
 * Visual editor for one page's hotspots. Drag on empty space to draw a box, drag a box to move
 * it, drag a corner to resize; arrow keys nudge (Shift+arrows resize). Coordinates are kept as
 * percentages of the page image so regions stay aligned at every screen size.
 */
export function HotspotEditor({
  page,
  articles,
  onArticleAdded,
  onSaved,
}: {
  page: NewspaperPage & { hotspots: Hotspot[] }
  articles: Map<string, Article>
  onArticleAdded: (a: Article) => void
  onSaved: () => void
}) {
  const feedback = useFeedback()
  const canvasRef = useRef<HTMLDivElement>(null)
  const [boxes, setBoxes] = useState<Box[]>(() => toBoxes(page.hotspots))
  const [saved, setSaved] = useState(() => JSON.stringify(toBoxes(page.hotspots)))
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [picking, setPicking] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)

  const dirty = JSON.stringify(boxes) !== saved
  const current = boxes.find((b) => b.key === selected)
  const update = (key: string, patch: Partial<Box>) => setBoxes((bs) => bs.map((b) => (b.key === key ? { ...b, ...patch } : b)))

  // The canvas is found from the event, so these handlers never read refs during render.
  const canvasOf = (e: PointerEvent) => (e.target as Element).closest('[data-hotspot-canvas]') as HTMLElement
  const pointToPct = (e: PointerEvent) => {
    const rect = canvasOf(e).getBoundingClientRect()
    return { x: clamp(((e.clientX - rect.left) / rect.width) * 100), y: clamp(((e.clientY - rect.top) / rect.height) * 100) }
  }

  const onCanvasDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    const p = pointToPct(e)
    const key = newKey()
    canvasOf(e).setPointerCapture(e.pointerId)
    setBoxes((bs) => [...bs, { key, articleId: '', label: '', x: p.x, y: p.y, width: 0, height: 0 }])
    setSelected(key)
    setDrag({ kind: 'draw', key, startX: p.x, startY: p.y })
  }

  const onBoxDown = (e: PointerEvent, box: Box, corner?: 'nw' | 'ne' | 'sw' | 'se') => {
    if (e.button !== 0) return
    e.stopPropagation()
    canvasOf(e).setPointerCapture(e.pointerId)
    setSelected(box.key)
    const p = pointToPct(e)
    if (corner) {
      // The anchor is the corner opposite the one being dragged.
      const anchorX = corner.includes('w') ? box.x + box.width : box.x
      const anchorY = corner.includes('n') ? box.y + box.height : box.y
      setDrag({ kind: 'resize', key: box.key, corner, anchorX, anchorY })
    } else {
      setDrag({ kind: 'move', key: box.key, offsetX: p.x - box.x, offsetY: p.y - box.y })
    }
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!drag) return
    const p = pointToPct(e)
    const box = boxes.find((b) => b.key === drag.key)
    if (!box) return
    if (drag.kind === 'draw' || drag.kind === 'resize') {
      const ax = drag.kind === 'draw' ? drag.startX : drag.anchorX
      const ay = drag.kind === 'draw' ? drag.startY : drag.anchorY
      update(drag.key, { x: round(Math.min(ax, p.x)), y: round(Math.min(ay, p.y)), width: round(Math.abs(p.x - ax)), height: round(Math.abs(p.y - ay)) })
    } else {
      update(drag.key, {
        x: round(clamp(p.x - drag.offsetX, 0, 100 - box.width)),
        y: round(clamp(p.y - drag.offsetY, 0, 100 - box.height)),
      })
    }
  }

  const onPointerUp = () => {
    if (!drag) return
    const box = boxes.find((b) => b.key === drag.key)
    if (drag.kind === 'draw') {
      if (!box || box.width < MIN || box.height < MIN) {
        // A click without a real drag just deselects.
        setBoxes((bs) => bs.filter((b) => b.key !== drag.key))
        setSelected(null)
      } else {
        setPicking(true) // link the new box to an article right away
      }
    } else if (box && (box.width < MIN || box.height < MIN)) {
      update(box.key, { width: Math.max(box.width, MIN), height: Math.max(box.height, MIN) })
    }
    setDrag(null)
  }

  const remove = (key: string) => {
    setBoxes((bs) => bs.filter((b) => b.key !== key))
    setSelected(null)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!current) return
    const step = e.altKey ? 0.1 : 0.5
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (e.key in moves) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]
      if (e.shiftKey) {
        update(current.key, {
          width: round(clamp(current.width + dx, MIN, 100 - current.x)),
          height: round(clamp(current.height + dy, MIN, 100 - current.y)),
        })
      } else {
        update(current.key, { x: round(clamp(current.x + dx, 0, 100 - current.width)), y: round(clamp(current.y + dy, 0, 100 - current.height)) })
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      remove(current.key)
    } else if (e.key === 'Escape') {
      setSelected(null)
    }
  }

  const save = async () => {
    const unlinked = boxes.filter((b) => !b.articleId)
    if (unlinked.length) {
      setSelected(unlinked[0].key)
      feedback.error(`จุดข่าวที่ ${boxes.indexOf(unlinked[0]) + 1} ยังไม่ได้ผูกบทความ`)
      return
    }
    setBusy(true)
    try {
      const body = { hotspots: boxes.map(({ articleId, label, x, y, width, height }) => ({ articleId, label, x, y, width, height })) }
      const res = await request<{ data: Hotspot[] }>(`/pages/${page.id}/hotspots`, { method: 'PUT', body })
      const next = toBoxes(res.data)
      setBoxes(next)
      setSaved(JSON.stringify(next))
      setSelected(null)
      feedback.success(`บันทึกจุดข่าว ${res.data.length} จุดแล้ว`)
      onSaved()
    } catch (e) {
      feedback.error(e)
    } finally {
      setBusy(false)
    }
  }

  const ratio = page.imageWidth && page.imageHeight ? `${page.imageWidth} / ${page.imageHeight}` : undefined
  const previewHotspots: Hotspot[] = boxes
    .filter((b) => b.articleId)
    .map((b) => ({ ...b, id: b.key, pageId: page.id, editionId: page.editionId }))

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="โหมด" className="flex rounded-lg bg-white p-0.5 ring-1 ring-rule">
            <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)} className={`rounded-md px-3 py-1 text-sm ${!preview ? 'bg-ink text-white' : ''}`}>
              แก้ไขจุดข่าว
            </button>
            <button type="button" aria-pressed={preview} onClick={() => setPreview(true)} className={`rounded-md px-3 py-1 text-sm ${preview ? 'bg-ink text-white' : ''}`}>
              ดูตัวอย่าง
            </button>
          </div>
          <span className="text-xs text-ink-soft">{preview ? 'ทดลองคลิกจุดข่าวเหมือนผู้อ่าน' : 'ลากบนภาพเพื่อสร้างกรอบ · ลากกรอบเพื่อย้าย · ลากมุมเพื่อย่อขยาย'}</span>
          <button type="button" className="btn-primary ml-auto" disabled={!dirty || busy} onClick={save}>
            {busy ? 'กำลังบันทึก…' : dirty ? 'บันทึกจุดข่าว' : 'บันทึกแล้ว'}
          </button>
        </div>

        {preview ? (
          <div className="mx-auto max-w-3xl">
            <NewspaperPageView page={{ ...page, hotspots: previewHotspots }} articles={articles} onOpenArticle={(a) => feedback.success(`เปิดข่าว: ${a.title}`)} />
          </div>
        ) : (
          <div
            ref={canvasRef}
            data-hotspot-canvas
            role="application"
            aria-label={`หน้า ${page.pageNumber}: พื้นที่วาดจุดข่าว`}
            tabIndex={0}
            onKeyDown={onKeyDown}
            onPointerDown={onCanvasDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative mx-auto max-w-3xl cursor-crosshair touch-none bg-white shadow select-none"
            style={{ aspectRatio: ratio }}
          >
            <img src={page.imageUrl} alt="" draggable={false} className="pointer-events-none block h-full w-full" />
            {boxes.map((b, i) => {
              const active = b.key === selected
              const article = articles.get(b.articleId)
              return (
                <div
                  key={b.key}
                  onPointerDown={(e) => onBoxDown(e, b)}
                  className={`absolute cursor-move border-2 ${active ? 'border-accent bg-accent/20' : b.articleId ? 'border-blue-600 bg-blue-600/10' : 'border-red-600 bg-red-600/15'}`}
                  style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.width}%`, height: `${b.height}%` }}
                  title={article?.title ?? 'ยังไม่ได้ผูกบทความ'}
                >
                  <span className={`absolute top-0 left-0 px-1 text-[11px] font-bold text-white ${active ? 'bg-accent' : b.articleId ? 'bg-blue-600' : 'bg-red-600'}`}>{i + 1}</span>
                  {active &&
                    (['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                      <span
                        key={c}
                        onPointerDown={(e) => onBoxDown(e, b, c)}
                        className={`absolute size-3 border-2 border-accent bg-white ${c.includes('n') ? '-top-1.5' : '-bottom-1.5'} ${c.includes('w') ? '-left-1.5' : '-right-1.5'} ${c === 'nw' || c === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}`}
                      />
                    ))}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="font-display font-semibold">จุดข่าวในหน้านี้ ({boxes.length})</h3>
        <ol className="space-y-1">
          {boxes.map((b, i) => (
            <li key={b.key}>
              <button
                type="button"
                onClick={() => {
                  setSelected(b.key)
                  setPreview(false)
                  canvasRef.current?.focus()
                }}
                className={`flex w-full gap-2 rounded-md px-2 py-1.5 text-left text-sm ${b.key === selected ? 'bg-accent/10' : 'hover:bg-white'}`}
              >
                <span className="font-bold tabular-nums">{i + 1}.</span>
                <span className={`line-clamp-2 ${b.articleId ? '' : 'text-red-700'}`}>{articles.get(b.articleId)?.title ?? 'ยังไม่ได้ผูกบทความ'}</span>
              </button>
            </li>
          ))}
        </ol>

        {current && !preview && (
          <div className="space-y-3 rounded-xl border border-rule bg-white p-4">
            <p className="font-display font-semibold">จุดข่าวที่ {boxes.indexOf(current) + 1}</p>
            <div>
              <span className="label">บทความ</span>
              {current.articleId && articles.get(current.articleId) ? (
                <div className="mb-2 rounded-md bg-paper-dark p-2 text-sm">
                  <p className="line-clamp-2 font-medium">{articles.get(current.articleId)!.title}</p>
                  <StatusBadge status={articles.get(current.articleId)!.status} />
                </div>
              ) : (
                <p className="mb-2 text-sm text-red-700">ต้องผูกบทความก่อนบันทึก</p>
              )}
              <button type="button" className="btn-secondary w-full" onClick={() => setPicking(true)}>
                {current.articleId ? 'เปลี่ยนบทความ' : 'เลือกบทความ'}
              </button>
            </div>
            <div>
              <label htmlFor="hs-label" className="label">
                ข้อความกำกับ (ไม่บังคับ)
              </label>
              <input id="hs-label" className="input" maxLength={200} value={current.label} onChange={(e) => update(current.key, { label: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['x', 'y', 'width', 'height'] as const).map((k) => (
                <label key={k} className="text-xs text-ink-soft">
                  {{ x: 'X (%)', y: 'Y (%)', width: 'กว้าง (%)', height: 'สูง (%)' }[k]}
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    className="input mt-0.5 py-1"
                    value={current[k]}
                    onChange={(e) => {
                      const v = Number(e.target.value)
                      if (Number.isNaN(v)) return
                      const limit = k === 'x' ? 100 - current.width : k === 'y' ? 100 - current.height : k === 'width' ? 100 - current.x : 100 - current.y
                      update(current.key, { [k]: round(clamp(v, k === 'width' || k === 'height' ? MIN : 0, limit)) })
                    }}
                  />
                </label>
              ))}
            </div>
            <button type="button" className="w-full text-sm text-red-700 hover:underline" onClick={() => remove(current.key)}>
              ลบจุดข่าวนี้
            </button>
          </div>
        )}
      </div>

      <ArticlePicker
        open={picking}
        onClose={() => setPicking(false)}
        onSelect={(a) => {
          onArticleAdded(a)
          if (selected) update(selected, { articleId: a.id })
        }}
      />
    </div>
  )
}
