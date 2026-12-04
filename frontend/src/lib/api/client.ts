import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from 'axios'
import type { ApiResponse } from '@/types/api'
import { ROUTES } from '@/lib/constants'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '@/lib/auth/token-storage'

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000'

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

function redirectToLogin(): void {
  if (typeof window === 'undefined') return
  if (window.location.pathname.startsWith(ROUTES.login)) return
  window.location.replace(ROUTES.login)
}

export const axiosInstance: AxiosInstance = axios.create({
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

/** بارگذاری فایل به‌صورت multipart/form-data. */
export async function apiUpload<T>(url: string, formData: FormData): Promise<T> {
  try {
    // Content-Type را مرورگر همراه با boundary تنظیم می‌کند.
    const response = await axiosInstance.post<ApiResponse<T>>(url, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    })
    const payload = response.data
    if (!payload.success) {
      throw new Error(payload.message ?? 'بارگذاری ناموفق بود')
    }
    return payload.data as T
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'بارگذاری ناموفق بود'))
  }
}

/** دریافت فایل دودویی همراه نام پیشنهادی سرور. */
export async function apiDownload(
  url: string,
  fallbackName: string,
): Promise<{ blob: Blob; fileName: string }> {
  try {
    const response = await axiosInstance.get<Blob>(url, {
      responseType: 'blob',
      timeout: 60000,
    })
    const disposition = response.headers['content-disposition'] as string | undefined
    let fileName = fallbackName

    if (disposition) {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
      const plain = /filename="?([^";]+)"?/i.exec(disposition)
      const raw = utf8?.[1] ?? plain?.[1]
      if (raw) fileName = decodeURIComponent(raw)
    }

    return { blob: response.data, fileName }
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'دریافت فایل ناموفق بود'))
  }
}

/** ذخیرهٔ Blob در سیستم کاربر. */
export function saveBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000)
}
