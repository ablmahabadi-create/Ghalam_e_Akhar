'use client'

import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

/** خانهٔ پنل مدیریت — ناحیهٔ جدا از پنل سایت. */
export default function AdminHomePage() {
  const { user, hasPermission } = useAuth()

  const quickLinks = [
    { href: ROUTES.adminUsers, label: 'مدیریت کاربران', permission: PERMISSIONS.usersManage },
    { href: ROUTES.adminRoles, label: 'نقش‌ها و مجوزها', permission: PERMISSIONS.rolesManage },
    { href: ROUTES.adminPermissions, label: 'مشاهده مجوزها', permission: PERMISSIONS.rolesManage },
  ].filter((link) => hasPermission(link.permission))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">داشبورد مدیریت</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          خوش آمدید{user ? `، ${user.fullName}` : ''}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>نقش‌های شما</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {user?.roles.length ? (
              user.roles.map((role) => (
                <Badge key={role} variant="primary">
                  {role}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">بدون نقش</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>تعداد مجوزها</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">{user?.permissions.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">کلید دسترسی فعال</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>منوهای مدیریت در دسترس</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">{user?.adminMenus.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">آیتم سطح اول ناحیهٔ مدیریت</p>
          </CardContent>
        </Card>
      </div>

      {quickLinks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>دسترسی سریع</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {quickLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-all duration-200 hover:bg-primary/90 hover:shadow-md cursor-pointer"
              >
                {link.label}
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
