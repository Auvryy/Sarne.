import type { APIRoute } from 'astro';
import { createSession, verifyAdminPassword } from '../../../lib/server/auth';
import { getAdminConfig } from '../../../lib/server/env';
import {
  checkLoginRateLimit,
  getClientIp,
  recordAuditLog,
  recordLoginAttempt,
  verifySameOrigin,
} from '../../../lib/server/security';
import { loginInputSchema } from '../../../lib/server/validation';

function json(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);

  if (!verifySameOrigin(request)) {
    recordAuditLog('login.blocked_origin', 'unknown', ip, 'Cross-origin login rejected');
    return json({ error: 'Cross-origin request rejected.' }, 403);
  }

  const config = getAdminConfig();
  if (!config.configured) {
    return json(
      { error: 'Admin account is not configured yet. Run `npm run admin:setup` on the server.' },
      503
    );
  }

  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    recordAuditLog('login.rate_limited', 'unknown', ip, `Retry after ${limit.retryAfterSec}s`);
    return json(
      {
        error: `Too many failed attempts. Try again in ${limit.retryAfterSec} seconds.`,
        retryAfterSec: limit.retryAfterSec,
      },
      429,
      { 'Retry-After': String(limit.retryAfterSec) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const parsed = loginInputSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: 'Please enter both username and password.' }, 400);
  }

  const { username, password } = parsed.data;
  const ok = verifyAdminPassword(username, password);
  recordLoginAttempt(ip, username, ok);

  if (!ok) {
    recordAuditLog('login.failed', username, ip, 'Invalid credentials');
    const updatedLimit = checkLoginRateLimit(ip);
    if (!updatedLimit.allowed) {
      return json(
        {
          error: `Too many failed attempts. Try again in ${updatedLimit.retryAfterSec} seconds.`,
          retryAfterSec: updatedLimit.retryAfterSec,
        },
        429,
        { 'Retry-After': String(updatedLimit.retryAfterSec) }
      );
    }
    return json(
      {
        error: 'Invalid username or password.',
        remainingAttempts: updatedLimit.remaining,
      },
      401
    );
  }

  const userAgent = request.headers.get('user-agent') || 'Unknown browser';
  const { session, cookieHeader } = createSession(username, ip, userAgent, request);
  recordAuditLog('login.success', session.username, ip, 'Session created');

  return json(
    {
      ok: true,
      username: session.username,
      csrfToken: session.csrfToken,
    },
    200,
    { 'Set-Cookie': cookieHeader }
  );
};
