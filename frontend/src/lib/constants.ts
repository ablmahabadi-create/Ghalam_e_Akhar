/** کلید کوکی‌های نگهداری نشست. */
export const ACCESS_TOKEN_KEY = 'qalam_access_token'
export const REFRESH_TOKEN_KEY = 'qalam_refresh_token'

/** مسیرهای اصلی سامانه؛ پنل سایت و پنل مدیریت دو ناحیهٔ جدا هستند. */
export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  // پنل سایت (ویراستار)
  siteHome: '/docs',
  docs: '/docs',
  books: '/books',
  docsTrash: '/docs/trash',
  docsVersions: '/docs/versions',
  docsAccount: '/docs/account',
  // پنل مدیریت
  admin: '/admin',
  adminUsers: '/admin/users',
  adminRoles: '/admin/roles',
  adminPermissions: '/admin/permissions',
  adminAccount: '/admin/account',
} as const

/** کلیدهای مجوز سامانه (هم‌راستا با بک‌اند). */
export const PERMISSIONS = {
  siteAccess: 'Site.Access',
  adminAccess: 'Admin.Access',
  usersManage: 'Users.Manage',
  rolesManage: 'Roles.Manage',
  menusManage: 'Menus.Manage',
} as const
