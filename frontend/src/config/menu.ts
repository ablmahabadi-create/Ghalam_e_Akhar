import type { LucideIcon } from 'lucide-react'
import { FileText, History, KeyRound, ShieldUser, Trash2, Users } from 'lucide-react'

/** آیتم منوی ناوبری به سبک مترونیک. */
export interface MenuItem {
  title?: string
  icon?: LucideIcon
  path?: string
  heading?: string
  children?: MenuConfig
  disabled?: boolean
  badge?: string
  requiredPermission?: string
}

export type MenuConfig = MenuItem[]

/**
 * منوی سایدبار: میزکار ویرایش برای همهٔ کاربران واردشده و بخش مدیریت بر اساس مجوز.
 * آیتم‌ها بر اساس مجوزهای دریافتی از بک‌اند فیلتر می‌شوند.
 */
export const MENU_SIDEBAR: MenuConfig = [
  {
    title: 'میزکار ویرایش',
    icon: FileText,
    children: [
      { title: 'اسناد من', icon: FileText, path: '/docs' },
      { title: 'تاریخچهٔ نسخه‌ها', icon: History, path: '/docs/versions' },
      { title: 'سطل زباله', icon: Trash2, path: '/docs/trash' },
    ],
  },
  {
    title: 'مدیریت کاربران',
    icon: ShieldUser,
    children: [
      { title: 'کاربران', icon: Users, path: '/users', requiredPermission: 'Users.Manage' },
      { title: 'نقش‌ها', icon: ShieldUser, path: '/roles', requiredPermission: 'Roles.Manage' },
      {
        title: 'مجوزها',
        icon: KeyRound,
        path: '/permissions',
        requiredPermission: 'Roles.Manage',
      },
    ],
  },
]
