'use client'

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import { fetchCurrentUser, loginRequest, logoutRequest } from '@/lib/api/auth'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '@/lib/auth/token-storage'
import {
  hasAnyPermission as checkAnyPermission,
  hasAnyRole as checkAnyRole,
  hasPermission as checkPermission,
  hasRole as checkRole,
} from '@/lib/auth/permissions'
import { ROUTES } from '@/lib/constants'
import type { AuthUser } from '@/types/auth'

export interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (usernameOrEmail: string, password: string) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<AuthUser | null>
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: readonly string[]) => boolean
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: readonly string[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * تأمین‌کننده وضعیت احراز هویت: بازیابی نشست، ورود، خروج و بررسی مجوزها.
 * تنها منبع حقیقت برای وضعیت کاربر در سراسر برنامه است.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAccessToken()) {
      setUser(null)
      return null
    }
    try {
      const currentUser = await fetchCurrentUser()
      setUser(currentUser)
      return currentUser
    } catch {
      clearTokens()
      setUser(null)
      return null
    }
  }, [])

  // بازیابی نشست جاری هنگام بارگذاری اولیه
  useEffect(() => {
    let cancelled = false

    async function initSession(): Promise<void> {
      if (!getAccessToken()) {
        setIsLoading(false)
        return
      }
      try {
        const currentUser = await fetchCurrentUser()
        if (!cancelled) setUser(currentUser)
      } catch {
        clearTokens()
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void initSession()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(
    async (usernameOrEmail: string, password: string): Promise<AuthUser> => {
      const session = await loginRequest({ usernameOrEmail, password })
      setTokens(session.accessToken, session.refreshToken)
      setUser(session.user)
      return session.user
    },
    [],
  )

  const logout = useCallback(async (): Promise<void> => {
    try {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        await logoutRequest(refreshToken)
      }
    } catch {
      // خروج محلی در هر حالتی انجام می‌شود
    }
    clearTokens()
    setUser(null)
    router.replace(ROUTES.login)
  }, [router])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      login,
      logout,
      refreshUser,
      hasPermission: (permission) => checkPermission(user, permission),
      hasAnyPermission: (permissions) => checkAnyPermission(user, permissions),
      hasRole: (role) => checkRole(user, role),
      hasAnyRole: (roles) => checkAnyRole(user, roles),
    }),
    [user, isLoading, login, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
