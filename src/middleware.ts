import { NextResponse, userAgent } from 'next/server';
import type { NextRequest } from 'next/server';
import { loginHref } from '@/lib/login-return';
import { isMobilePath, mobilePath, webPath } from '@/lib/mobile-path';

const protectedPath = /^\/(?:admin(?:\/|$)|moderation\/news$|mobile\/(?:admin|moderation)(?:\/|$))/;

function isPhone(request: NextRequest) {
  const { device, isBot } = userAgent(request);
  if (isBot) return false;
  if (device.type) return device.type === 'mobile';
  return request.headers.get('sec-ch-ua-mobile') === '?1';
}

async function getAuthState(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const firebaseSession = request.cookies.get('__session');

  if (authHeader?.startsWith('Bearer ') || firebaseSession) {
    return { authenticated: true, role: 'user' };
  }

  return { authenticated: false, role: null };
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (request.method === 'GET' || request.method === 'HEAD') {
    const mobile = isMobilePath(pathname);
    const alternate = mobile ? webPath(pathname) : mobilePath(pathname);
    if (alternate !== pathname && isPhone(request) !== mobile) {
      const destination = request.nextUrl.clone();
      destination.pathname = alternate;
      return NextResponse.redirect(destination, {
        headers: {
          'Cache-Control': 'private, no-store',
          Vary: 'User-Agent, Sec-CH-UA-Mobile',
        },
      });
    }
  }

  if (!protectedPath.test(pathname)) return NextResponse.next();

  const authState = await getAuthState(request);

  const path = `${pathname}${search}`;
  if (!authState.authenticated) {
    return NextResponse.redirect(new URL(loginHref(path), request.url));
  }
  const headers = new Headers(request.headers);
  headers.set('x-cinehub-admin-path', path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!api(?:/|$)|_next(?:/|$)).*)']
}; 
