/** آیتم منوی مجاز کاربر که از سرور دریافت می‌شود. */
export interface MenuNode {
  id: string
  title: string
  path: string
  icon: string | null
  sortOrder: number
  children: MenuNode[]
}
