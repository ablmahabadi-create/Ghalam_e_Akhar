'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  apiGet,
  apiPost,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../api/client'
import type { MenuNode } from '../types/menu'

/** کاربر احراز هویت‌شده همراه با نقش‌ها، کلیدهای دسترسی و منوهای مجاز. */
export interface AuthUser {
  id: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  roles: string[]
  permissions: string[]
  menus: MenuNode[]
}

interface LoginResult {
  accessToken: string
  refreshToken: string
  expiresAtUtc: string
  user: AuthUser
}

/**
 * هوک احراز هویت: بازیابی نشست، ورود، خروج و بررسی مجوز پویا.
 */
export function useAuth() {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // بازیابی نشست جاری هنگام بارگذاری اولیه
  useEffect(() => {
    let cancelled = false

    async function initSession(): Promise<void> {
      if (!getAccessToken()) {
        setIsLoading(false)
        return
      }

      try {
        const currentUser = await apiGet<AuthUser>('/api/auth/me')
        if (!cancelled) setUser(currentUser)
      } catch {
        clearTokens()
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void initSession()

    return () => {
      cancelled = true
    }
  }, [])

  /** ورود با نام کاربری یا ایمیل و رمز عبور. */
  const login = useCallback(
    async (usernameOrEmail: string, password: string): Promise<AuthUser> => {
      const result = await apiPost<LoginResult>('/api/auth/login', {
        usernameOrEmail,
        password,
      })

      setTokens(result.accessToken, result.refreshToken)
      setUser(result.user)
      return result.user
    },
    [],
  )

  /** خروج از نشست و باطل‌کردن توکن بازیابی روی سرور. */
  const logout = useCallback(async (): Promise<void> => {
    try {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        await apiPost('/api/auth/logout', { refreshToken })
      }
    } catch {
      // خروج محلی در هر حالتی انجام می‌شود
    }

    clearTokens()
    setUser(null)
    router.replace('/login')
  }, [router])

  /** بررسی وجود کلید مجوز در دسترسی‌های کاربر جاری. */
  const hasPermission = useCallback(
    (permissionKey: string): boolean => {
      return user?.permissions.includes(permissionKey) ?? false
    },
    [user],
  )

  return {
    user,
    isLoading,
    isAuthenticated: user !== null,
    login,
    logout,
    hasPermission,
  }
}
