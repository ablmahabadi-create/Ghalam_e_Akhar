'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { SidebarTrigger } from '@/components/docs/docs-shell'

/**
 * سرصفحهٔ صفحات میزکار به سبک گرامرلی: عنوان بزرگ، کنش‌های کنار عنوان
 * و یک ناحیهٔ جدا در انتهای ردیف (مثلاً جستجو).
 */
export function DocsHeader({
  title,
  subtitle,
  actions,
  end,
  className,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  end?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 px-6 pt-7 lg:px-9',
        className,
      )}
    >
      <SidebarTrigger />

      <div className="min-w-0">
        <h1 className="text-[27px] font-bold leading-9 tracking-tight text-q-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[11.5px] text-q-faint">{subtitle}</p>}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {end && <div className="mx-auto flex flex-wrap items-center gap-2">{end}</div>}
    </div>
  )
}

/** ورودی جستجوی اسناد با آیکون، هم‌اندازهٔ نمونهٔ گرامرلی. */
export function SearchBox({
  value,
  onChange,
  placeholder = 'جستجو در اسناد',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-q-faint"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.2-3.2" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label="جستجو در اسناد"
        className="h-9 w-[240px] rounded-[4px] border border-[#cfd4dc] bg-q-surface ps-8 pe-3 text-[13px] text-q-ink outline-none transition placeholder:text-q-faint focus:border-q-brand sm:w-[340px]"
      />
    </div>
  )
}
