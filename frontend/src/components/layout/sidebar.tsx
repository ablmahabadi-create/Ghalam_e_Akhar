'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, ChevronFirst, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { MENU_SIDEBAR, type MenuConfig, type MenuItem } from '@/config/menu'
import { filterMenuByPermissions } from '@/lib/menu'
import { Badge } from '@/components/ui/badge'

const itemBase =
  'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-start text-sm font-medium text-accent-foreground transition-colors hover:bg-transparent hover:text-primary'
const itemActive = 'bg-muted text-primary'
const childBase =
  'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-start text-[13px] text-accent-foreground transition-colors hover:bg-transparent hover:text-primary'
const railItem =
  'flex size-10 items-center justify-center rounded-lg text-accent-foreground transition-colors hover:bg-transparent hover:text-primary'

function isPathActive(path: string | undefined, pathname: string, search: string): boolean {
  if (!path) return false
  const [pathPart, queryPart] = path.split('?')
  if (pathPart === '/') return pathname === '/'
  const pathMatches = pathname === pathPart || pathname.startsWith(`${pathPart}/`)
  if (!pathMatches) return false
  if (queryPart) return search.includes(queryPart)
  return true
}

function hasActiveChild(item: MenuItem, pathname: string, search: string): boolean {
  if (!item.children) return false
  return item.children.some(
    (child) =>
      isPathActive(child.path, pathname, search) || hasActiveChild(child, pathname, search),
  )
}

function MenuLeaf({
  item,
  pathname,
  search,
  onNavigate,
  isChild,
}: {
  item: MenuItem
  pathname: string
  search: string
  onNavigate?: () => void
  isChild?: boolean
}) {
  const Icon = item.icon
  const active = isPathActive(item.path, pathname, search)

  if (item.disabled || !item.path) {
    return (
      <div
        className={cn(
          isChild ? childBase : itemBase,
          'cursor-not-allowed text-muted-foreground opacity-60',
        )}
      >
        {Icon && <Icon className="size-4 shrink-0 opacity-60" />}
        <span className="truncate">{item.title}</span>
        <Badge variant="secondary" size="sm" className="ms-auto me-[-10px]">
          به‌زودی
        </Badge>
      </div>
    )
  }

  return (
    <Link
      href={item.path}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(isChild ? childBase : itemBase, active && itemActive)}
    >
      {Icon && <Icon className="size-4 shrink-0 opacity-60" />}
      <span className="truncate">{item.title}</span>
    </Link>
  )
}

function MenuGroup({
  item,
  pathname,
  search,
  onNavigate,
}: {
  item: MenuItem
  pathname: string
  search: string
  onNavigate?: () => void
}) {
  const Icon = item.icon
  const active = hasActiveChild(item, pathname, search)
  const [open, setOpen] = useState(active)

  useEffect(() => {
    if (active) setOpen(true)
  }, [active])

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={itemBase}
      >
        {Icon && <Icon className="size-4 shrink-0 opacity-60" />}
        <span className="truncate">{item.title}</span>
        <ChevronDown
          className={cn(
            'ms-auto size-4 shrink-0 opacity-60 transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      {open && (
        <div className="space-y-px py-0 ps-6">
          {item.children?.map((child, index) => (
            <MenuNode
              key={`${child.title}-${index}`}
              item={child}
              pathname={pathname}
              search={search}
              onNavigate={onNavigate}
              isChild
            />
          ))}
        </div>
      )}
    </div>
  )
}

function MenuNode({
  item,
  pathname,
  search,
  onNavigate,
  isChild,
}: {
  item: MenuItem
  pathname: string
  search: string
  onNavigate?: () => void
  isChild?: boolean
}) {
  if (item.heading) return null
  if (item.children && item.children.length > 0) {
    return <MenuGroup item={item} pathname={pathname} search={search} onNavigate={onNavigate} />
  }
  return (
    <MenuLeaf
      item={item}
      pathname={pathname}
      search={search}
      onNavigate={onNavigate}
      isChild={isChild}
    />
  )
}

/** حالت جمع‌شده: فقط آیکون‌ها؛ گروه‌ها با هاور به‌صورت شناور باز می‌شوند. */
function RailNode({
  item,
  pathname,
  search,
  onNavigate,
}: {
  item: MenuItem
  pathname: string
  search: string
  onNavigate?: () => void
}) {
  const Icon = item.icon

  if (item.children && item.children.length > 0) {
    const active = hasActiveChild(item, pathname, search)
    return (
      <div className="group relative flex justify-center">
        <button
          type="button"
          aria-label={item.title}
          className={cn(railItem, active && itemActive)}
        >
          {Icon && <Icon className="size-4 opacity-60" />}
        </button>
        <div className="invisible absolute start-full top-0 z-50 ms-2 w-56 rounded-lg border border-border bg-card p-2 text-card-foreground opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100">
          <div className="px-2 pb-1 pt-1 text-xs font-medium text-muted-foreground">
            {item.title}
          </div>
          <div className="space-y-px">
            {item.children.map((child, index) => (
              <MenuLeaf
                key={`${child.title}-${index}`}
                item={child}
                pathname={pathname}
                search={search}
                onNavigate={onNavigate}
                isChild
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  const active = isPathActive(item.path, pathname, search)
  if (!item.path || item.disabled) {
    return (
      <div className="flex justify-center">
        <div className={cn(railItem, 'cursor-not-allowed text-muted-foreground opacity-60')}>
          {Icon && <Icon className="size-4 opacity-60" />}
        </div>
      </div>
    )
  }
  return (
    <div className="flex justify-center">
      <Link
        href={item.path}
        onClick={onNavigate}
        title={item.title}
        aria-current={active ? 'page' : undefined}
        className={cn(railItem, active && itemActive)}
      >
        {Icon && <Icon className="size-4 opacity-60" />}
      </Link>
    </div>
  )
}

/**
 * سایدبار مترونیک: قابل جمع‌شدن، بخش‌بندی‌شده، زیرمنوی آکاردئونی و دکمهٔ خروج.
 */
export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  collapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
}) {
  const pathname = usePathname() ?? '/'
  const { hasPermission, logout } = useAuth()
  const [search, setSearch] = useState('')

  useEffect(() => {
    setSearch(typeof window === 'undefined' ? '' : window.location.search)
  }, [pathname])

  const menu = useMemo<MenuConfig>(
    () => filterMenuByPermissions(MENU_SIDEBAR, hasPermission),
    [hasPermission],
  )

  return (
    <div className="flex h-full flex-col bg-background">
      <div
        className={cn(
          'relative flex h-16 shrink-0 items-center',
          collapsed ? 'justify-center px-2' : 'gap-2.5 px-5',
        )}
      >
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          ق
        </div>
        {!collapsed && (
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-foreground">قلم آخر</span>
            <span className="text-[11px] text-muted-foreground">پنل مدیریت</span>
          </div>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'بازکردن منو' : 'جمع‌کردن منو'}
            title={collapsed ? 'بازکردن منو' : 'جمع‌کردن منو'}
            className={cn(
              'absolute start-full top-8 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors hover:text-foreground md:flex',
              collapsed ? 'rotate-180' : '',
            )}
          >
            <ChevronFirst className="size-4" />
          </button>
        )}
      </div>

      <div
        className={cn(
          'flex shrink-0 grow overflow-y-auto py-5',
          collapsed ? 'px-2' : 'px-5',
        )}
      >
        {collapsed ? (
          <nav className="flex w-full flex-col items-stretch gap-1">
            {menu.map((item, index) => (
              <RailNode
                key={`${item.title ?? 'item'}-${index}`}
                item={item}
                pathname={pathname}
                search={search}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        ) : (
          <nav className="w-full space-y-3 lg:ps-1">
            {menu.map((item, index) => (
              <MenuNode
                key={`${item.title ?? 'item'}-${index}`}
                item={item}
                pathname={pathname}
                search={search}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        )}
      </div>

      <div className={cn('shrink-0 border-t border-border py-3', collapsed ? 'px-2' : 'px-5')}>
        <button
          type="button"
          onClick={() => {
            onNavigate?.()
            void logout()
          }}
          title="خروج از حساب"
          className={cn(
            'flex h-8 w-full items-center gap-2 rounded-lg text-sm font-medium text-destructive transition-colors hover:bg-destructive/10',
            collapsed ? 'justify-center px-0' : 'px-2',
          )}
        >
          <LogOut className="size-4 shrink-0" />
          {!collapsed && <span>خروج از حساب</span>}
        </button>
      </div>
    </div>
  )
}
