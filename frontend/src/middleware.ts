import { NextResponse, type NextRequest } from 'next/server'
import { ACCESS_TOKEN_KEY, ROUTES } from '@/lib/constants'

const PUBLIC_PATHS = [ROUTES.login, ROUTES.signup, ROUTES.forgotPassword]

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
}

/**
 * محافظ مسیرها در لبه: در نبود توکن نشست، مسیرهای محافظت‌شده به صفحه ورود
 * هدایت می‌شوند و کاربران واردشده از صفحات عمومی به خانه بازگردانده می‌شوند.
 */
// محافظ مسیرها (Route Guard) در لبهٔ شبکه.
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasToken = Boolean(request.cookies.get(ACCESS_TOKEN_KEY)?.value)
  const isPublic = isPublicPath(pathname)

  if (!hasToken && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = ROUTES.login
    url.search = ''
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  if (hasToken && isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = ROUTES.home
    url.search = ''
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
