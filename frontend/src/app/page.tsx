'use client'

import Link from 'next/link'
import { useAuth } from '@/shared/hooks/useAuth'
import { Sidebar } from '@/shared/components/sidebar'

/**
 * صفحه اصلی؛ مسیریابی کاربر بر اساس وضعیت نشست و مجوزها.
 */
export default function HomePage() {
  const { user, isLoading, logout, hasPermission } = useAuth()

  const canOpenAdmin =
    hasPermission('Admin.Access') ||
    hasPermission('Users.Manage') ||
    hasPermission('Roles.Manage') ||
    hasPermission('Menus.Manage')

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50 to-slate-100 p-4 md:p-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row">
      {user && <Sidebar menus={user.menus} />}
      <section className="flex min-w-0 flex-1 flex-col items-center justify-center py-10">
      <h1 className="font-display text-4xl font-extrabold text-primary mb-3">قلم و آخر</h1>
      <p className="mb-8 text-sm text-slate-500">سامانه مدیریت قلم و آخر</p>

      {isLoading ? (
        <p className="text-slate-500">در حال بررسی نشست…</p>
      ) : user ? (
        <div className="w-full max-w-md space-y-4">
          <div className="card text-center">
            <p className="text-slate-600">
              خوش آمدید، <span className="font-bold text-slate-800">{user.fullName}</span>
            </p>
            <p className="mt-1 text-sm text-slate-400" dir="ltr">
              {user.email}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>

          {canOpenAdmin && (
            <Link href="/admin" className="btn btn-primary w-full">
              ورود به پنل مدیریت
            </Link>
          )}

          <button
            onClick={() => {
              void logout()
            }}
            className="btn btn-secondary w-full"
          >
            خروج از حساب
          </button>
        </div>
      ) : (
        <div className="w-full max-w-md space-y-4">
          <Link href="/login" className="btn btn-primary w-full">
            ورود به سامانه
          </Link>
        </div>
      )}
      </section>
      </div>
    </main>
  )
}
