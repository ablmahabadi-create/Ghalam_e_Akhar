import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@/lib/constants'

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

function isBrowser(): boolean {
  return typeof document !== 'undefined'
}

function readCookie(name: string): string | null {
  if (!isBrowser()) return null
  const pattern = new RegExp(`(?:^|; )${name.replace(/([.*+?^${}()|[\]\\])/g, '\\$1')}=([^;]*)`)
  const match = document.cookie.match(pattern)
  const value = match?.[1]
  return value != null ? decodeURIComponent(value) : null
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (!isBrowser()) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`
}

function deleteCookie(name: string): void {
  if (!isBrowser()) return
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`
}

/** ذخیره توکن دسترسی و توکن بازیابی در کوکی (قابل خواندن توسط middleware). */
export function setTokens(accessToken: string, refreshToken: string): void {
  writeCookie(ACCESS_TOKEN_KEY, accessToken, SESSION_MAX_AGE_SECONDS)
  writeCookie(REFRESH_TOKEN_KEY, refreshToken, SESSION_MAX_AGE_SECONDS)
}

/** ذخیره تنها توکن دسترسی (پس از تمدید نشست). */
export function setAccessToken(accessToken: string): void {
  writeCookie(ACCESS_TOKEN_KEY, accessToken, SESSION_MAX_AGE_SECONDS)
}

/** دریافت توکن دسترسی جاری. */
export function getAccessToken(): string | null {
  return readCookie(ACCESS_TOKEN_KEY)
}

/** دریافت توکن بازیابی جاری. */
export function getRefreshToken(): string | null {
  return readCookie(REFRESH_TOKEN_KEY)
}

/** پاک‌سازی کامل نشست از حافظه مرورگر. */
export function clearTokens(): void {
  deleteCookie(ACCESS_TOKEN_KEY)
  deleteCookie(REFRESH_TOKEN_KEY)
}
