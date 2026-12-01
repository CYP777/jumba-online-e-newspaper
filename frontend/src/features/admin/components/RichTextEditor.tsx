import Image from '@tiptap/extension-image'
import Youtube from '@tiptap/extension-youtube'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { type ReactNode, useState } from 'react'
import { MediaPicker } from './MediaLibrary'
import { Field, Modal } from './ui'
import { ImageIcon, LinkIcon, QuoteIcon, RedoIcon, UndoIcon, VideoIcon } from '../../../components/icons'

/**
 * Rich-text editor for article bodies. Output is HTML; the server sanitises it against a
 * whitelist matching what this toolbar can produce.
 */
export function RichTextEditor({ value, onChange, labelledBy }: { value: string; onChange: (html: string) => void; labelledBy?: string }) {
  const [picker, setPicker] = useState(false)
  const [dialog, setDialog] = useState<'link' | 'video' | null>(null)
  const [url, setUrl] = useState('')

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] },
      }),
      Image,
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'prose-news min-h-[420px] px-5 py-4 focus:outline-none',
        ...(labelledBy ? { 'aria-labelledby': labelledBy } : {}),
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  })

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive('bold') ?? false,
      italic: e?.isActive('italic') ?? false,
      underline: e?.isActive('underline') ?? false,
      strike: e?.isActive('strike') ?? false,
      h2: e?.isActive('heading', { level: 2 }) ?? false,
      h3: e?.isActive('heading', { level: 3 }) ?? false,
      bullet: e?.isActive('bulletList') ?? false,
      ordered: e?.isActive('orderedList') ?? false,
      quote: e?.isActive('blockquote') ?? false,
      link: e?.isActive('link') ?? false,
    }),
  })

  if (!editor || !state) return null
  const chain = () => editor.chain().focus()

  const openDialog = (kind: 'link' | 'video') => {
    setUrl(kind === 'link' ? (editor.getAttributes('link').href ?? '') : '')
    setDialog(kind)
  }
  const applyDialog = () => {
    const value = url.trim()
    if (dialog === 'link') {
      if (!value) chain().extendMarkRange('link').unsetLink().run()
      else if (/^(https?:\/\/|mailto:)/.test(value)) chain().extendMarkRange('link').setLink({ href: value }).run()
    } else if (dialog === 'video' && value) {
      chain().setYoutubeVideo({ src: value }).run()
    }
    setDialog(null)
  }

  return (
    <div className="rounded-lg border border-rule bg-panel focus-within:border-accent-line">
      <div role="toolbar" aria-label="จัดรูปแบบข้อความ" className="sticky top-16 z-10 flex flex-wrap gap-0.5 rounded-t-lg border-b border-rule bg-paper-dark/90 p-1.5 backdrop-blur">
        <Tool label="หัวข้อใหญ่" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>H2</Tool>
        <Tool label="หัวข้อรอง" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>H3</Tool>
        <Tool label="ย่อหน้า" onClick={() => chain().setParagraph().run()}>¶</Tool>
        <Sep />
        <Tool label="ตัวหนา" active={state.bold} onClick={() => chain().toggleBold().run()}><b>B</b></Tool>
        <Tool label="ตัวเอียง" active={state.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></Tool>
        <Tool label="ขีดเส้นใต้" active={state.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></Tool>
        <Tool label="ขีดฆ่า" active={state.strike} onClick={() => chain().toggleStrike().run()}><s>S</s></Tool>
        <Sep />
        <Tool label="รายการแบบจุด" active={state.bullet} onClick={() => chain().toggleBulletList().run()}>• รายการ</Tool>
        <Tool label="รายการแบบตัวเลข" active={state.ordered} onClick={() => chain().toggleOrderedList().run()}>1. รายการ</Tool>
        <Tool label="ข้อความอ้างอิง" active={state.quote} onClick={() => chain().toggleBlockquote().run()}><QuoteIcon /> อ้างอิง</Tool>
        <Tool label="เส้นคั่น" onClick={() => chain().setHorizontalRule().run()}>―</Tool>
        <Sep />
        <Tool label="ลิงก์" active={state.link} onClick={() => openDialog('link')}><LinkIcon /> ลิงก์</Tool>
        <Tool label="แทรกรูปภาพ" onClick={() => setPicker(true)}><ImageIcon /> รูปภาพ</Tool>
        <Tool label="แทรกวิดีโอ YouTube" onClick={() => openDialog('video')}><VideoIcon /> วิดีโอ</Tool>
        <Sep />
        <Tool label="เลิกทำ" onClick={() => chain().undo().run()}><UndoIcon /></Tool>
        <Tool label="ทำซ้ำ" onClick={() => chain().redo().run()}><RedoIcon /></Tool>
      </div>
      <EditorContent editor={editor} />

      <MediaPicker open={picker} onClose={() => setPicker(false)} onSelect={(m) => chain().setImage({ src: m.url, alt: m.alt }).run()} />
      <Modal open={!!dialog} onClose={() => setDialog(null)} title={dialog === 'link' ? 'ใส่ลิงก์' : 'แทรกวิดีโอ YouTube'} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            applyDialog()
          }}
          className="space-y-4"
        >
          <Field label={dialog === 'link' ? 'URL (เว้นว่างเพื่อลบลิงก์)' : 'URL ของวิดีโอ'} htmlFor="editor-url">
            <input id="editor-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" autoFocus />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>ยกเลิก</button>
            <button type="submit" className="btn-primary">ตกลง</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-sm ${active ? 'bg-ink text-white' : 'text-ink hover:bg-paper'}`}
    >
      {children}
    </button>
  )
}
const Sep = () => <span className="mx-1 w-px self-stretch bg-rule" aria-hidden />
