'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo, type ComponentType } from 'react'
import {
  BookOpen,
  FileText,
  Home,
  LayoutDashboard,
  List,
  Settings,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react'
import type { MenuNode } from '@/shared/types/menu'

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Home,
  ShieldCheck,
  Users,
  Shield,
  Menu: List,
  LayoutDashboard,
  BookOpen,
  Settings,
  FileText,
}

/** آیکون منو بر اساس کلید دریافتی از سرور (با آیکون پیش‌فرض). */
function MenuIcon({ name }: { name: string | null }) {
  const Icon = (name && ICONS[name]) || List
  return <Icon className="h-4 w-4 shrink-0" />
}

/** آیا مسیر منو با نشانی جاری مطابقت دارد (شامل پارامترهای کوئری). */
function isMenuActive(path: string, pathname: string, search: string): boolean {
  const [pathPart, queryPart] = path.split('?')
  if (pathname !== pathPart) return false
  if (!queryPart) return true
  return search === `?${queryPart}`
}

/** آیا یکی از زیرمنوها فعال است (برای برجسته‌سازی والد). */
function hasActiveChild(menu: MenuNode, pathname: string, search: string): boolean {
  return menu.children.some(
    (child) => isMenuActive(child.path, pathname, search) || hasActiveChild(child, pathname, search),
  )
}

function NavItems({
  menus,
  depth,
  pathname,
  search,
}: {
  menus: MenuNode[]
  depth: number
  pathname: string
  search: string
}) {
  return (
    <ul className={depth > 0 ? 'mr-3 space-y-1 border-r border-slate-200 pr-3' : 'space-y-1'}>
      {menus.map((menu) => {
        const active = isMenuActive(menu.path, pathname, search)
        const childActive = hasActiveChild(menu, pathname, search)

        return (
          <li key={menu.id}>
            <Link
              href={menu.path}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : childActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <MenuIcon name={menu.icon} />
              <span className="truncate">{menu.title}</span>
            </Link>

            {menu.children.length > 0 && (
              <div className="mt-1">
                <NavItems menus={menu.children} depth={depth + 1} pathname={pathname} search={search} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * سایدبار پویا؛ آیتم‌ها از منوهای مجاز کاربر (دریافتی از سرور) ساخته می‌شوند.
 */
export function Sidebar({ menus }: { menus: MenuNode[] }) {
  const pathname = usePathname()
  const search = useMemo(
    () => (typeof window === 'undefined' ? '' : window.location.search),
    [pathname],
  )

  if (menus.length === 0) {
    return null
  }

  return (
    <aside className="w-full shrink-0 md:w-60">
      <nav className="card sticky top-4 space-y-4 p-3">
        <div className="px-2 pt-1">
          <p className="font-display text-lg font-extrabold text-primary">قلم و آخر</p>
          <p className="text-xs text-slate-400">ناوبری سامانه</p>
        </div>
        <NavItems menus={menus} depth={0} pathname={pathname} search={search} />
      </nav>
    </aside>
  )
}
