import { getSessionCookie } from 'better-auth/cookies';
import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

function isProtectedPath(pathname: string): boolean {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/bn/admin' ||
    pathname.startsWith('/bn/admin/') ||
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/bn/account' ||
    pathname.startsWith('/bn/account/')
  );
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isProtectedPath(pathname) && !getSessionCookie(request)) {
    const isBn = pathname === '/bn' || pathname.startsWith('/bn/');
    const signInPath = isBn ? '/bn/sign-in' : '/sign-in';
    const url = new URL(signInPath, request.url);
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
