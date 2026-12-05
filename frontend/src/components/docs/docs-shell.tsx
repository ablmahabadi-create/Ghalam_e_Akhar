'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  CircleUser,
  Download,
  FileText,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

const NAV_ITEMS = [
  { href: '/docs', label: 'اسناد', icon: FileText, exact: true },
  { href: '/docs/versions', label: 'تاریخچهٔ نسخه‌ها', icon: History, exact: false },
  { href: '/docs/trash', label: 'سطل زباله', icon: Trash2, exact: false },
  { href: '/docs/account', label: 'حساب کاربری', icon: CircleUser, exact: false },
] as const

interface DocsShellContextValue {
  openSidebar: () => void
}

const DocsShellContext = createContext<DocsShellContextValue | null>(null)

/** دسترسی به کنترل کشوی سایدبار در موبایل. */
export function useDocsShell(): DocsShellContextValue {
  const context = useContext(DocsShellContext)
  return context ?? { openSidebar: () => undefined }
}

function isActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** نوار بالای سراسری، قرینهٔ نوار گرامرلی: برند در راست، ارتقا در چپ. */
function TopBar() {
  return (
    <header className="sticky top-0 z-40 flex h-12 items-center gap-3 border-b border-q-line bg-q-surface px-3 sm:px-4">
      <Link href="/docs" className="flex min-w-0 items-center gap-2">
        <span className="flex size-[26px] items-center justify-center rounded-full bg-q-brand text-[12px] font-extrabold text-white">
          ق
        </span>
        <span className="text-[15px] font-bold tracking-tight text-q-ink">قلم آخر</span>
        <span className="rounded-[4px] border border-q-line px-1.5 py-[1px] text-[10px] font-medium text-q-soft">
          رایگان
        </span>
      </Link>

      <Link
        href="/docs/account"
        className="ms-auto inline-flex h-7 items-center gap-1.5 rounded-full bg-[#15181e] px-3 text-[11.5px] font-semibold text-white transition hover:bg-[#2a2f39]"
      >
        <Sparkles className="size-3.5" />
        ارتقا به نسخهٔ حرفه‌ای
      </Link>
    </header>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? '/docs'
  const { user, logout, hasPermission } = useAuth()

  const initials = user?.fullName?.trim().charAt(0) ?? 'ق'

  return (
    <div className="flex h-full flex-col px-2 py-2">
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact)
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-9 items-center gap-2.5 rounded-[4px] px-2.5 text-[13px] transition',
                active
                  ? 'bg-[#f2f3f5] font-medium text-q-ink'
                  : 'text-[#3f4a57] hover:bg-q-hover',
              )}
            >
              <Icon className={cn('size-4', active ? 'text-q-ink' : 'text-[#5a6572]')} />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto space-y-1 pt-4">
        <div className="rounded-[8px] bg-[#e8f7f1] p-3">
          <p className="text-[12.5px] font-bold leading-5 text-[#0a3b2e]">
            راه‌اندازی قلم آخر را کامل کنید
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/80">
            <div className="h-full w-[62%] rounded-full bg-q-brand" />
          </div>
          <Link
            href="/docs"
            onClick={onNavigate}
            className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-[4px] bg-[#0e9f7d] text-[12px] font-semibold text-white transition hover:bg-[#0b8a6c]"
          >
            <Download className="size-3.5" />
            شروع کنید
          </Link>
        </div>

        <a
          href="mailto:support@qalamakhar.ir"
          className="flex h-9 items-center gap-2.5 rounded-[4px] px-2.5 text-[13px] text-[#3f4a57] transition hover:bg-q-hover"
        >
          <LifeBuoy className="size-4 text-[#5a6572]" />
          پشتیبانی
        </a>

        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-start gap-2.5 rounded-[4px] px-2.5 py-1.5 text-start transition hover:bg-q-hover"
        >
          <LogOut className="mt-1 size-4 shrink-0 text-[#5a6572]" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-[#3f4a57]">خروج از حساب</span>
            <span className="mt-0.5 block truncate text-[10.5px] text-q-faint" dir="ltr">
              {user?.email ?? '—'}
            </span>
          </span>
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-q-brand-soft text-[10px] font-bold text-q-brand-ink">
            {initials}
          </span>
        </button>

        {hasPermission(PERMISSIONS.adminAccess) && (
          <Link
            href={ROUTES.admin}
            onClick={onNavigate}
            className="flex h-9 items-center gap-2.5 rounded-[4px] px-2.5 text-[13px] text-[#3f4a57] transition hover:bg-q-hover"
          >
            <LayoutDashboard className="size-4 text-[#5a6572]" />
            پنل مدیریت
          </Link>
        )}
      </div>
    </div>
  )
}

/**
 * پوستهٔ میزکار اسناد به سبک گرامرلی: نوار بالای سراسری، سایدبار باریک راست
 * (در RTL) و محتوای سفید.
 */
export function DocsShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <DocsShellContext.Provider value={{ openSidebar: () => setMobileOpen(true) }}>
      <div className="min-h-screen bg-q-surface">
        <TopBar />

        <div className="flex min-h-[calc(100dvh-48px)]">
          <aside className="sticky top-12 hidden h-[calc(100dvh-48px)] w-[198px] shrink-0 border-e border-q-line lg:block">
            <SidebarContent />
          </aside>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="absolute inset-0 bg-black/40"
                onClick={() => setMobileOpen(false)}
                aria-hidden="true"
              />
              <aside className="absolute inset-y-0 start-0 w-[260px] bg-q-surface shadow-2xl">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="absolute end-2 top-2 inline-flex size-8 items-center justify-center rounded-[4px] text-q-soft hover:bg-q-hover"
                  aria-label="بستن منو"
                >
                  <X className="size-4" />
                </button>
                <SidebarContent onNavigate={() => setMobileOpen(false)} />
              </aside>
            </div>
          )}

          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </DocsShellContext.Provider>
  )
}

/** دکمهٔ همبرگری برای بازکردن سایدبار در موبایل. */
export function SidebarTrigger() {
  const { openSidebar } = useDocsShell()

  return (
    <button
      type="button"
      onClick={openSidebar}
      className="inline-flex size-8 items-center justify-center rounded-[4px] text-q-soft transition hover:bg-q-hover hover:text-q-ink lg:hidden"
      aria-label="منو"
    >
      <Menu className="size-5" />
    </button>
  )
}
