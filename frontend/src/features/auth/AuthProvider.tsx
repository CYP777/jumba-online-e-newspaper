import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { onSessionChange, refreshSession, request, setSession } from '../../services/api'
import type { User } from '../../types'
import { AuthContext } from './auth-context'

type SessionResponse = { data: { user: User; accessToken: string } }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const unsubscribe = onSessionChange(setUser)
    // Restore the session from the refresh cookie on page load.
    refreshSession().finally(() => setReady(true))
    return () => {
      unsubscribe()
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await request<SessionResponse>('/auth/login', { method: 'POST', body: { email, password } })
    setSession(res.data)
    return res.data.user
  }, [])

  const logout = useCallback(async () => {
    await request('/auth/logout', { method: 'POST' }).catch(() => undefined)
    setSession(null)
  }, [])

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
