import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { loginHref } from '@/lib/login-return';

async function getAuthState(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const firebaseSession = request.cookies.get('__session');

  if (authHeader?.startsWith('Bearer ') || firebaseSession) {
    return { authenticated: true, role: 'user' };
  }

  return { authenticated: false, role: null };
}

export async function middleware(request: NextRequest) {
  const authState = await getAuthState(request);

  const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (!authState.authenticated) {
    return NextResponse.redirect(new URL(loginHref(path), request.url));
  }
  const headers = new Headers(request.headers);
  headers.set('x-cinehub-admin-path', path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/admin/:path*', '/moderation/news', '/mobile/admin/:path*', '/mobile/moderation/:path*']
}; 
