/** کلید کوکی‌های نگهداری نشست. */
export const ACCESS_TOKEN_KEY = 'qalam_access_token'
export const REFRESH_TOKEN_KEY = 'qalam_refresh_token'

/** مسیرهای اصلی سامانه. */
export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  users: '/users',
  roles: '/roles',
  permissions: '/permissions',
  account: '/account',
  docs: '/docs',
  docsTrash: '/docs/trash',
  docsVersions: '/docs/versions',
  docsAccount: '/docs/account',
} as const

/** کلیدهای مجوز سامانه (هم‌راستا با بک‌اند). */
export const PERMISSIONS = {
  adminAccess: 'Admin.Access',
  usersManage: 'Users.Manage',
  rolesManage: 'Roles.Manage',
  menusManage: 'Menus.Manage',
} as const
