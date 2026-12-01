import { createContext, type ReactNode, useContext } from 'react'

export type ConfirmOptions = { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean }

export type Feedback = {
  success: (message: string) => void
  /** Shows a string as-is, or the API/user-friendly message of an error. */
  error: (error: unknown) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

export const FeedbackContext = createContext<Feedback | null>(null)

export const useFeedback = () => {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider')
  return ctx
}
