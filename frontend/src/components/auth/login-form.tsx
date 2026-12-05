'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ROUTES } from '@/lib/constants'

/**
 * حساب‌های آزمایشی مرحلهٔ توسعه.
 * این میان‌بر فقط در حالت توسعه نمایش داده می‌شود (`process.env.NODE_ENV !== 'production'`)
 * و در بیلد تولیدی دیده نمی‌شود؛ پیش از انتشار، رمزها باید عوض شوند.
 */
const DEV_ACCOUNTS = {
  admin: { username: 'admin', password: 'Qalam@1404', destination: ROUTES.admin },
  site: { username: 'editor', password: 'Editor@1404', destination: ROUTES.docs },
} as const

type DevAccountKey = keyof typeof DEV_ACCOUNTS

/** فقط مسیرهای داخلی و نسبی به‌عنوان مقصد بازگشت پذیرفته می‌شوند. */
function safeNextPath(raw: string | null): string {
  if (!raw) return ROUTES.home
  const decoded = decodeURIComponent(raw)
  if (!decoded.startsWith('/') || decoded.startsWith('//')) return ROUTES.home
  return decoded
}

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login } = useAuth()

  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [quickAccount, setQuickAccount] = useState<DevAccountKey | null>(null)

  const showDevShortcuts = process.env.NODE_ENV !== 'production'

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await login(usernameOrEmail.trim(), password)
      router.replace(safeNextPath(searchParams.get('next')))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود ناموفق بود. دوباره تلاش کنید.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleQuickLogin(key: DevAccountKey): Promise<void> {
    const account = DEV_ACCOUNTS[key]
    setError(null)
    setQuickAccount(key)
    setUsernameOrEmail(account.username)
    setPassword(account.password)
    try {
      const user = await login(account.username, account.password)
      const destination = user.permissions.includes('Admin.Access')
        ? account.destination
        : ROUTES.docs
      router.replace(destination)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود ناموفق بود. دوباره تلاش کنید.')
    } finally {
      setQuickAccount(null)
    }
  }

  const canSubmit = usernameOrEmail.trim().length > 0 && password.length > 0 && !isSubmitting
  const isBusy = isSubmitting || quickAccount !== null

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
      <div className="space-y-1 text-center">
        <h1 className="text-[22px] font-extrabold tracking-tight text-foreground sm:text-2xl">
          ورود به سامانه
        </h1>
        <p className="text-[13px] leading-6 text-muted-foreground">
          برای ادامه وارد حساب کاربری خود شوید
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-1.5">
        <label htmlFor="usernameOrEmail" className="block text-[13px] font-medium text-foreground">
          نام کاربری یا ایمیل
        </label>
        <Input
          id="usernameOrEmail"
          dir="ltr"
          autoComplete="username"
          placeholder="admin"
          value={usernameOrEmail}
          onChange={(event) => setUsernameOrEmail(event.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-[13px] font-medium text-foreground">
            رمز عبور
          </label>
          <Link
            href={ROUTES.forgotPassword}
            className="text-xs font-semibold text-primary hover:opacity-80"
          >
            فراموشی رمز؟
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            dir="ltr"
            autoComplete="current-password"
            type={passwordVisible ? 'text' : 'password'}
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className="pl-10"
          />
          <button
            type="button"
            onClick={() => setPasswordVisible((visible) => !visible)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
            aria-label={passwordVisible ? 'پنهان‌کردن رمز' : 'نمایش رمز'}
          >
            {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
        {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {isSubmitting ? 'در حال ورود…' : 'ورود به سامانه'}
      </Button>

      {showDevShortcuts && (
        <div className="space-y-2 rounded-lg border border-dashed border-input bg-muted/40 p-3">
          <p className="text-center text-[11px] font-medium text-muted-foreground">
            ورود سریع مرحلهٔ توسعه
          </p>
          <div className="grid gap-2 min-[380px]:grid-cols-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              disabled={isBusy}
              onClick={() => void handleQuickLogin('admin')}
            >
              {quickAccount === 'admin' && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              ورود به پنل مدیریت
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              disabled={isBusy}
              onClick={() => void handleQuickLogin('site')}
            >
              {quickAccount === 'site' && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              ورود به سایت
            </Button>
          </div>
          <p className="text-center text-[10px] text-muted-foreground" dir="ltr">
            admin · editor
          </p>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        دسترسی شما بر اساس نقش و مجوزهای پویا تعیین می‌شود
      </p>
    </form>
  )
}
