import { createContext, useContext } from 'react'
import type { Role, User } from '../../types'

export type AuthState = {
  user: User | null
  /** False until the initial session restore has finished. */
  ready: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export const EDITORIAL_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR']
export const ADMIN_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN']

export const hasRole = (user: User | null, roles: Role[]) => !!user && roles.includes(user.role)
