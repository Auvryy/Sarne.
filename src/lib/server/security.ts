import crypto from 'node:crypto';
import { getDb } from './db';
import { isProduction, trustProxy } from './env';

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILURES = 5;

export interface AuditLogEntry {
  id: number;
  event: string;
  actor: string;
  ip: string;
  detail: string;
  createdAt: string;
}

export function getClientIp(request: Request): string {
  if (trustProxy()) {
    const xff = request.headers.get('x-forwarded-for');
    if (xff) {
      const first = xff.split(',')[0]?.trim();
      if (first) return first.slice(0, 64);
    }
    const realIp = request.headers.get('x-real-ip')?.trim();
    if (realIp) return realIp.slice(0, 64);
  }
  return 'local';
}

export function isHttpsRequest(request: Request): boolean {
  if (trustProxy()) {
    const proto = request.headers.get('x-forwarded-proto');
    if (proto) return proto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function recordAuditLog(
  event: string,
  actor: string,
  ip: string,
  detail = ''
): void {
  try {
    const db = getDb();
    db.prepare(
      'INSERT INTO audit_logs (event, actor, ip, detail, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(event, actor.slice(0, 80), ip.slice(0, 64), detail.slice(0, 300), new Date().toISOString());
  } catch {
    // Audit logging must not crash request handling.
  }
}

export function listAuditLogs(limit = 50): AuditLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, event, actor, ip, detail, created_at FROM audit_logs ORDER BY id DESC LIMIT ?'
    )
    .all(Math.min(Math.max(limit, 1), 200)) as Array<{
    id: number;
    event: string;
    actor: string;
    ip: string;
    detail: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    event: r.event,
    actor: r.actor,
    ip: r.ip,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}

export function checkLoginRateLimit(
  ip: string
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const db = getDb();
  const cutoff = new Date(Date.now() - RATE_WINDOW_MS).toISOString();

  // Opportunistic cleanup of old records (> 24h)
  const purgeBefore = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  db.prepare('DELETE FROM login_attempts WHERE created_at < ?').run(purgeBefore);

  const failures = db
    .prepare(
      `SELECT created_at FROM login_attempts
       WHERE ip = ? AND success = 0 AND created_at >= ?
       ORDER BY created_at ASC`
    )
    .all(ip, cutoff) as Array<{ created_at: string }>;

  if (failures.length >= RATE_MAX_FAILURES) {
    const oldestMs = new Date(failures[0].created_at).getTime();
    const retryAfterSec = Math.max(1, Math.ceil((oldestMs + RATE_WINDOW_MS - Date.now()) / 1000));
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, RATE_MAX_FAILURES - failures.length),
  };
}

export function recordLoginAttempt(ip: string, username: string, success: boolean): void {
  const db = getDb();
  db.prepare(
    'INSERT INTO login_attempts (ip, username, success, created_at) VALUES (?, ?, ?, ?)'
  ).run(ip.slice(0, 64), username.slice(0, 80), success ? 1 : 0, new Date().toISOString());

  if (success) {
    // Clear recent failures for this IP on successful authentication.
    db.prepare('DELETE FROM login_attempts WHERE ip = ? AND success = 0').run(ip);
  }
}

function getExpectedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const directHost = request.headers.get('host');
  if (directHost) hosts.add(directHost.trim().toLowerCase());

  if (trustProxy()) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    if (forwardedHost) {
      const first = forwardedHost.split(',')[0]?.trim().toLowerCase();
      if (first) hosts.add(first);
    }
  }

  try {
    hosts.add(new URL(request.url).host.toLowerCase());
  } catch {
    // Ignore malformed URL
  }
  return hosts;
}

export function verifySameOrigin(request: Request): boolean {
  const expectedHosts = getExpectedHosts(request);
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');

  const candidate = origin || referer;
  if (!candidate) {
    // Require Origin/Referer on browser-initiated state changes.
    return false;
  }

  try {
    const parsed = new URL(candidate);
    return expectedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

export function verifyCsrfToken(request: Request, expectedToken: string): boolean {
  const supplied = request.headers.get('x-csrf-token')?.trim() || '';
  if (!supplied || !expectedToken) return false;
  const a = Buffer.from(supplied, 'utf8');
  const b = Buffer.from(expectedToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function applySecurityHeaders(response: Response, request: Request): Response {
  const headers = response.headers;

  if (!headers.has('Content-Security-Policy')) {
    headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob:",
        "media-src 'self' blob:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ')
    );
  }

  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');

  if (isProduction() || isHttpsRequest(request)) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  return response;
}
