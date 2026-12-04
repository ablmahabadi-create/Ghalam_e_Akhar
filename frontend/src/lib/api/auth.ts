import { apiGet, apiPost } from './client'
import type { AuthSession, AuthUser, LoginCredentials } from '@/types/auth'

/** ورود با نام کاربری یا ایمیل و رمز عبور. */
export function loginRequest(credentials: LoginCredentials): Promise<AuthSession> {
  return apiPost<AuthSession>('/api/auth/login', credentials)
}

/** دریافت اطلاعات کاربر جاری (شامل نقش‌ها، مجوزها و منوها). */
export function fetchCurrentUser(): Promise<AuthUser> {
  return apiGet<AuthUser>('/api/auth/me')
}

/** خروج از نشست و باطل‌کردن توکن بازیابی روی سرور. */
export function logoutRequest(refreshToken: string): Promise<unknown> {
  return apiPost('/api/auth/logout', { refreshToken })
}
