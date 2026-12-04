'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/shared/hooks/useAuth'

/**
 * صفحه ورود به سامانه؛ پشتیبانی از نام کاربری یا ایمیل.
 */
export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuth()

  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      await login(usernameOrEmail, password)
      router.replace('/admin')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود ناموفق بود. دوباره تلاش کنید.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50 to-slate-100 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-4xl font-extrabold text-primary">قلم و آخر</h1>
          <p className="mt-2 text-sm text-slate-500">برای ادامه وارد حساب کاربری خود شوید</p>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="card space-y-5"
          noValidate
        >
          <div>
            <label htmlFor="usernameOrEmail" className="mb-1.5 block text-sm font-medium text-slate-700">
              نام کاربری یا ایمیل
            </label>
            <input
              id="usernameOrEmail"
              type="text"
              dir="ltr"
              autoComplete="username"
              value={usernameOrEmail}
              onChange={(event) => setUsernameOrEmail(event.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              placeholder="admin"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
              رمز عبور
            </label>
            <input
              id="password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || usernameOrEmail.length === 0 || password.length === 0}
            className="btn btn-primary w-full py-3"
          >
            {isSubmitting ? 'در حال ورود…' : 'ورود به سامانه'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          دسترسی شما بر اساس نقش و مجوزهای پویا تعیین می‌شود
        </p>
      </div>
    </main>
  )
}
