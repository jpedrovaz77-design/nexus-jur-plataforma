import { NextResponse } from 'next/server';
// Primeira barreira: sem cookie de sessão, nem chega à página. A verificação real (no banco) acontece em cada página/ação.
export function middleware(req) {
  const has = req.cookies.get('nx_session')?.value;
  if (!has) {
    const url = req.nextUrl.clone();
    const next = req.nextUrl.pathname + req.nextUrl.search;
    url.pathname = '/login'; url.search = req.nextUrl.pathname.startsWith('/app') ? '?next=' + encodeURIComponent(next) : '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/app/:path*', '/admin/:path*'] };
