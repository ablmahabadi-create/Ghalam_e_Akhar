'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Sidebar } from './sidebar'
import { Navbar } from './navbar'
import { cn } from '@/lib/utils'

const COLLAPSE_KEY = 'qalam-sidebar-collapsed'

/**
 * پوستهٔ اصلی برنامه: سایدبار ثابت جمع‌شونده در دسکتاپ، کشویی در موبایل، نوار بالا و محتوا.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1')
  }, [])

  function toggleCollapsed(): void {
    setCollapsed((value) => {
      const next = !value
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
      return next
    })
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* سایدبار دسکتاپ */}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-40 hidden border-e border-border bg-background transition-[width] duration-200 md:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      {/* سایدبار موبایل */}
      <div
        className={cn(
          'fixed inset-0 z-40 md:hidden',
          sidebarOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      >
        <div
          className={cn(
            'absolute inset-0 bg-black/40 transition-opacity',
            sidebarOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={cn(
            'absolute inset-y-0 start-0 w-72 border-e border-border bg-background shadow-xl transition-transform',
            sidebarOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full',
          )}
        >
          <Sidebar onNavigate={() => setSidebarOpen(false)} />
        </aside>
      </div>

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          collapsed ? 'md:ps-[72px]' : 'md:ps-64',
        )}
      >
        <Navbar onToggleSidebar={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  )
}
