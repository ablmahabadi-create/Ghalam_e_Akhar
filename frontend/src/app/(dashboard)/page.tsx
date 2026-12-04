'use client'

import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Can } from '@/components/guards/can'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

export default function DashboardHomePage() {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground">داشبورد</h1>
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
            <CardTitle>منوهای در دسترس</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-primary">{user?.menus.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">آیتم سطح اول</p>
          </CardContent>
        </Card>
      </div>

      <Can anyOf={[PERMISSIONS.usersManage, PERMISSIONS.rolesManage, PERMISSIONS.menusManage]}>
        <Card>
          <CardHeader>
            <CardTitle>دسترسی سریع</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href={ROUTES.users}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
            >
              مدیریت کاربران
            </Link>
          </CardContent>
        </Card>
      </Can>
    </div>
  )
}
