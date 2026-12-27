import { defineMiddleware } from 'astro:middleware';
import {
  buildClearCookieHeader,
  getSessionFromRequest,
  hasSessionCookie,
} from './lib/server/auth';
import {
  applySecurityHeaders,
  verifyCsrfToken,
  verifySameOrigin,
} from './lib/server/security';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function jsonError(message: string, status: number, request: Request): Response {
  const res = new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
  return applySecurityHeaders(res, request);
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;
  const pathname = url.pathname;

  const isUploadRoute = pathname.startsWith('/uploads/');
  const sentSessionCookie = !isUploadRoute && hasSessionCookie(request);
  const session = isUploadRoute ? null : getSessionFromRequest(request);
  context.locals.session = session;
  const shouldClearStaleCookie = sentSessionCookie && !session;

  const isAdminPage = pathname === '/admin' || pathname.startsWith('/admin/');
  const isLoginPage = pathname === '/admin/login' || pathname === '/admin/login/';
  const isAdminApi = pathname.startsWith('/api/admin/');
  const isAuthApi = pathname.startsWith('/api/auth/');

  // Protect admin API endpoints
  if (isAdminApi) {
    if (!session) {
      const res = jsonError('Authentication required.', 401, request);
      if (shouldClearStaleCookie) {
        res.headers.append('Set-Cookie', buildClearCookieHeader(request));
      }
      return res;
    }
    if (MUTATING_METHODS.has(request.method.toUpperCase())) {
      if (!verifySameOrigin(request)) {
        return jsonError('Cross-origin request rejected.', 403, request);
      }
      if (!verifyCsrfToken(request, session.csrfToken)) {
        return jsonError('Invalid or missing CSRF token.', 403, request);
      }
    }
  }

  // Protect admin pages (except login page)
  if (isAdminPage && !isLoginPage && !session) {
    const nextParam = encodeURIComponent(pathname + url.search);
    const redirectRes = new Response(null, {
      status: 302,
      headers: {
        Location: `/admin/login?next=${nextParam}`,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
    if (shouldClearStaleCookie) {
      redirectRes.headers.append('Set-Cookie', buildClearCookieHeader(request));
    }
    return applySecurityHeaders(redirectRes, request);
  }

  const response = await next();

  if (shouldClearStaleCookie) {
    response.headers.append('Set-Cookie', buildClearCookieHeader(request));
  }

  if (isAdminPage || isAdminApi || isAuthApi) {
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (session) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.append('Vary', 'Cookie');
  }

  return applySecurityHeaders(response, request);
});
