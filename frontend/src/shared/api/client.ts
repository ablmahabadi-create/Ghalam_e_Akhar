import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from 'axios'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000'

const ACCESS_TOKEN_KEY = 'qalam_access_token'
const REFRESH_TOKEN_KEY = 'qalam_refresh_token'

/** ساختار استاندارد پاسخ نقاط پایانی سرور (IApiResponse). */
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T | null
  message?: string | null
  errors?: string[] | null
}

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

/** ذخیره توکن دسترسی و توکن بازیابی در localStorage. */
export function setTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

/** ذخیره تنها توکن دسترسی (پس از تمدید نشست). */
export function setAccessToken(accessToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
}

/** دریافت توکن دسترسی جاری. */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(ACCESS_TOKEN_KEY)
}

/** دریافت توکن بازیابی جاری. */
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

/** پاک‌سازی کامل نشست از حافظه مرورگر. */
export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

function redirectToLogin(): void {
  if (typeof window === 'undefined') return
  if (window.location.pathname.startsWith('/login')) return
  window.location.replace('/login')
}

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// افزودن خودکار توکن دسترسی به همه درخواست‌ها
axiosInstance.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// تمدید یکتای نشست برای همه فراخوانی‌های هم‌زمان ۴۰۱
let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null

  try {
    const response = await axios.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      `${API_BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { headers: { 'Content-Type': 'application/json' } },
    )

    const body = response.data
    if (body.success && body.data) {
      setTokens(body.data.accessToken, body.data.refreshToken)
      return body.data.accessToken
    }
    clearTokens()
    return null
  } catch {
    clearTokens()
    return null
  }
}

// مدیریت خطای ۴۰۱: تلاش برای تمدید نشست و تکرار درخواست
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequestConfig | undefined
    const status = error.response?.status

    const isAuthEndpoint = original?.url?.includes('/api/auth/') ?? false

    if (status === 401 && original && !original._retried && !isAuthEndpoint) {
      original._retried = true

      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null
        })
      }

      const newAccessToken = await refreshPromise
      if (newAccessToken) {
        original.headers.Authorization = `Bearer ${newAccessToken}`
        return axiosInstance(original)
      }

      redirectToLogin()
    }

    return Promise.reject(error)
  },
)

/** استخراج پیام خطای فارسی از پاسخ سرور. */
function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiResponse | undefined
    if (body?.message) return body.message
    if (body?.errors && body.errors.length > 0) return body.errors.join(' | ')
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

/** درخواست GET؛ داده موفق را بازمی‌گرداند و در شکست خطای فارسی پرتاب می‌کند. */
export async function apiGet<T>(url: string): Promise<T> {
  try {
    const response = await axiosInstance.get<ApiResponse<T>>(url)
    const body = response.data
    if (!body.success || body.data == null) {
      throw new Error(body.message ?? 'خطا در دریافت اطلاعات')
    }
    return body.data
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'خطا در دریافت اطلاعات'))
  }
}

/** درخواست POST. */
export async function apiPost<T = unknown>(url: string, body?: unknown): Promise<T> {
  try {
    const response = await axiosInstance.post<ApiResponse<T>>(url, body ?? {})
    const payload = response.data
    if (!payload.success) {
      throw new Error(payload.message ?? 'عملیات ناموفق بود')
    }
    return payload.data as T
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'عملیات ناموفق بود'))
  }
}

/** درخواست PUT. */
export async function apiPut<T = unknown>(url: string, body?: unknown): Promise<T> {
  try {
    const response = await axiosInstance.put<ApiResponse<T>>(url, body ?? {})
    const payload = response.data
    if (!payload.success) {
      throw new Error(payload.message ?? 'عملیات ناموفق بود')
    }
    return payload.data as T
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'عملیات ناموفق بود'))
  }
}

/** درخواست DELETE. */
export async function apiDelete<T = unknown>(url: string): Promise<T> {
  try {
    const response = await axiosInstance.delete<ApiResponse<T>>(url)
    const payload = response.data
    if (!payload.success) {
      throw new Error(payload.message ?? 'عملیات ناموفق بود')
    }
    return payload.data as T
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'عملیات ناموفق بود'))
  }
}

export { axiosInstance, API_BASE_URL }
