import type { MenuNode } from './menu'

/** کاربر احراز هویت‌شده همراه با نقش‌ها، کلیدهای دسترسی و منوهای مجاز. */
export interface AuthUser {
  id: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  roles: string[]
  permissions: string[]
  menus: MenuNode[]
}

/** پاسخ موفق ورود یا تمدید نشست. */
export interface AuthSession {
  accessToken: string
  refreshToken: string
  expiresAtUtc: string
  user: AuthUser
}

/** اعتبارنامه ورود به سامانه. */
export interface LoginCredentials {
  usernameOrEmail: string
  password: string
}
