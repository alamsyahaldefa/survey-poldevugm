// Proxy (Next 16 name for middleware), Node.js runtime: guards /admin/* and /api/admin/*
// (R-20, arch §5.4). Handlers and pages check the session again; this is the first gate.
import { NextResponse, type NextRequest } from 'next/server';
import { findSession } from '@/lib/auth/session';
import {
  CSRF_HEADER,
  csrfMatches,
  sameOrigin,
  SESSION_COOKIE,
  sessionSecret,
} from '@/lib/auth/tokens';

const PUBLIC = new Set(['/admin/login', '/api/admin/login']);
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');
  const session = await findSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC.has(pathname)) {
    // Already signed in: skip the login form.
    if (session && pathname === '/admin/login') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return withNoStore(NextResponse.next());
  }

  if (!session) {
    if (isApi) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const login = new URL('/admin/login', request.url);
    login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }

  if (isApi && !SAFE.has(request.method)) {
    const ok =
      csrfMatches(sessionSecret(), session.token, request.headers.get(CSRF_HEADER)) &&
      sameOrigin(request.headers, request.url);
    if (!ok) return NextResponse.json({ error: 'csrf' }, { status: 403 });
  }
  return withNoStore(NextResponse.next());
}

function withNoStore(res: NextResponse) {
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex');
  return res;
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin/:path*'],
};
