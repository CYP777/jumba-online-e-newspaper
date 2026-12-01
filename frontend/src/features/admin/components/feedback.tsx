import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { errorMessage } from '../../../services/api'
import { type ConfirmOptions, type Feedback, FeedbackContext } from './feedback-context'
import { Modal } from './ui'

type Toast = { id: number; kind: 'success' | 'error'; message: string }

/** Toasts and promise-based confirm dialogs (no blocking window.confirm). */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [pending, setPending] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<(value: boolean) => void>(undefined)
  const nextId = useRef(0)

  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = ++nextId.current
    setToasts((t) => [...t, { id, kind, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  const confirm = useCallback((options: ConfirmOptions) => {
    setPending(options)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const settle = (value: boolean) => {
    resolver.current?.(value)
    resolver.current = undefined
    setPending(null)
  }

  const value = useMemo<Feedback>(
    () => ({
      success: (m) => push('success', m),
      error: (e) => push('error', typeof e === 'string' ? e : errorMessage(e)),
      confirm,
    }),
    [push, confirm],
  )

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 z-[60] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-lg px-4 py-3 text-sm shadow-lg ${t.kind === 'error' ? 'bg-red-700 text-white' : 'bg-ink text-white'}`}
          >
            {t.message}
          </div>
        ))}
      </div>
      <Modal open={!!pending} onClose={() => settle(false)} title={pending?.title ?? ''} size="sm">
        <div className="text-[15px] text-ink-soft">{pending?.message}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => settle(false)}>
            ยกเลิก
          </button>
          <button type="button" className={pending?.danger ? 'btn-danger' : 'btn-primary'} onClick={() => settle(true)}>
            {pending?.confirmLabel ?? 'ยืนยัน'}
          </button>
        </div>
      </Modal>
    </FeedbackContext.Provider>
  )
}
