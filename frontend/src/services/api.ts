import type { User } from '../types'

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

type Session = { user: User; accessToken: string }

// The access token lives only in memory; the refresh token is an httpOnly cookie the
// browser sends to /api/auth automatically. Nothing sensitive is kept in localStorage.
let accessToken: string | null = null
let refreshing: Promise<Session | null> | null = null
const sessionListeners = new Set<(user: User | null) => void>()

export const onSessionChange = (listener: (user: User | null) => void) => {
  sessionListeners.add(listener)
  return () => sessionListeners.delete(listener)
}

export const setSession = (session: Session | null) => {
  accessToken = session?.accessToken ?? null
  sessionListeners.forEach((l) => l(session?.user ?? null))
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export const refreshSession = (): Promise<Session | null> => {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (res) => {
      const body = await res.json().catch(() => null)
      const session: Session | null = res.ok ? body.data : null
      setSession(session)
      return session
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

type Options = {
  method?: string
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  signal?: AbortSignal
}

const buildUrl = (path: string, query?: Options['query']) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `/api${path}${qs ? `?${qs}` : ''}`
}

const send = (path: string, options: Options) => {
  const isForm = options.body instanceof FormData
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  return fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body: isForm ? (options.body as FormData) : options.body !== undefined ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
    signal: options.signal,
  })
}

/** Calls the API and returns the parsed JSON envelope. Retries once after refreshing an expired token. */
export async function request<T = unknown>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options)
  if (res.status === 401 && accessToken && !path.startsWith('/auth/')) {
    if (await refreshSession()) res = await send(path, options)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) {
    const error = body?.error
    throw new ApiError(res.status, error?.code ?? 'NETWORK_ERROR', error?.message ?? 'เกิดข้อผิดพลาด กรุณาลองใหม่', error?.details)
  }
  return body as T
}

/** Convenience for endpoints returning `{ success, data }`. */
export const getData = async <T>(path: string, options?: Options) =>
  (await request<{ data: T }>(path, options)).data

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่'
