'use client'

import { ChevronLeft } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Avatar } from '@/components/ui/avatar'
import { Badge, BadgeDot } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { getInitials } from '@/features/users/types'
import { DesignSettingsPanel } from '@/components/settings/design-settings-panel'
import { AdminPrintDefaultsPanel } from '@/components/admin/print-defaults-panel'

/** پروفایل کاربر جاری در پنل مدیریت (جدا از حساب پنل سایت در /docs/account). */
export default function AdminAccountPage() {
  const { user, isLoading } = useAuth()

  return (
    <div>
      <div className="flex flex-col gap-px pb-5">
        <h1 className="text-lg font-semibold text-foreground">حساب کاربری</h1>
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>پنل مدیریت</span>
          <ChevronLeft className="size-3" />
          <span>حساب کاربری</span>
        </nav>
      </div>

      <div className="mb-5 flex items-center gap-5">
        {isLoading || !user ? (
          <>
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-1">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-4 w-48" />
            </div>
          </>
        ) : (
          <>
            <Avatar
              initials={getInitials(user.fullName || user.username)}
              className="size-14 text-xl"
            />
            <div className="space-y-px">
              <div className="text-base font-medium text-foreground">{user.fullName}</div>
              <div className="text-sm text-muted-foreground" dir="ltr">
                {user.email}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">اطلاعات پروفایل</h2>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-3 text-sm [&_dt]:text-muted-foreground">
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt className="flex md:w-40">نام کامل:</dt>
                <dd>{user?.fullName ?? '-'}</dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>نام کاربری:</dt>
                <dd dir="ltr" className="text-start">
                  {user?.username ?? '-'}
                </dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>ایمیل:</dt>
                <dd dir="ltr" className="text-start">
                  {user?.email ?? '-'}
                </dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>وضعیت:</dt>
                <dd>
                  <Badge variant={user?.isActive ? 'success' : 'warning'} appearance="ghost">
                    <BadgeDot />
                    {user?.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">نقش‌ها و مجوزها</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-medium uppercase text-muted-foreground/70">
                نقش‌ها
              </div>
              <div className="flex flex-wrap gap-1.5">
                {user?.roles.length ? (
                  user.roles.map((role) => (
                    <Badge key={role} variant="secondary">
                      {role}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">بدون نقش</span>
                )}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-medium uppercase text-muted-foreground/70">
                مجوزها ({user?.permissions.length ?? 0})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {user?.permissions.length ? (
                  user.permissions.map((permission) => (
                    <Badge key={permission} variant="outline">
                      {permission}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">بدون مجوز</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">تنظیمات طراحی رابط کاربری</h2>
          </CardHeader>
          <CardContent>
            <DesignSettingsPanel />
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">تنظیمات پیش‌فرض چاپ کتاب</h2>
          </CardHeader>
          <CardContent>
            <AdminPrintDefaultsPanel />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
