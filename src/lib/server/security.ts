import crypto from 'node:crypto';
import net from 'node:net';
import { getDb } from './db';
import { getPublicOrigin, getTrustProxyHops, isProduction, trustProxy } from './env';

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILURES = 5;
const RATE_MAX_GLOBAL_FAILURES = 20;
const AUDIT_LOG_MAX_ROWS = 5000;
const AUDIT_DEDUPE_MS = 5 * 60 * 1000;
const NOISY_AUDIT_EVENTS = new Set(['login.rate_limited', 'login.blocked_origin']);

export interface AuditLogEntry {
  id: number;
  event: string;
  actor: string;
  ip: string;
  detail: string;
  createdAt: string;
}

function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('::ffff:')) {
    const v4 = trimmed.slice(7);
    if (net.isIPv4(v4)) return v4;
  }
  const version = net.isIP(trimmed);
  if (version === 4) return trimmed;
  if (version === 6) return trimmed.toLowerCase().slice(0, 64);
  return '';
}

export function getClientIp(request: Request): string {
  if (trustProxy()) {
    const xff = request.headers.get('x-forwarded-for');
    if (xff) {
      const parts = xff
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 0) {
        const idx = Math.max(0, parts.length - getTrustProxyHops());
        const normalized = normalizeIp(parts[idx]);
        if (normalized) return normalized;
      }
    }
    const realIp = request.headers.get('x-real-ip')?.trim();
    if (realIp) {
      const normalized = normalizeIp(realIp);
      if (normalized) return normalized;
    }
    return 'unknown';
  }
  return 'local';
}

export function isHttpsRequest(request: Request): boolean {
  if (trustProxy()) {
    const proto = request.headers.get('x-forwarded-proto');
    if (proto) {
      const parts = proto
        .split(',')
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1] === 'https';
    }
  }
  if (request.headers.has('x-forwarded-proto')) {
    return isProduction();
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
    const safeIp = ip.slice(0, 64);
    const now = new Date();

    if (NOISY_AUDIT_EVENTS.has(event)) {
      const cutoff = new Date(now.getTime() - AUDIT_DEDUPE_MS).toISOString();
      const recent = db
        .prepare(
          'SELECT 1 FROM audit_logs WHERE event = ? AND ip = ? AND created_at >= ? LIMIT 1'
        )
        .get(event, safeIp, cutoff);
      if (recent) return;
    }

    db.prepare(
      'INSERT INTO audit_logs (event, actor, ip, detail, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(event, actor.slice(0, 80), safeIp, detail.slice(0, 300), now.toISOString());

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get() as
      | { cnt: number }
      | undefined;
    if ((countRow?.cnt || 0) > AUDIT_LOG_MAX_ROWS + 250) {
      db.prepare(
        'DELETE FROM audit_logs WHERE id NOT IN (SELECT id FROM audit_logs ORDER BY id DESC LIMIT ?)'
      ).run(AUDIT_LOG_MAX_ROWS);
    }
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

  const globalFailures = db
    .prepare(
      `SELECT created_at FROM login_attempts
       WHERE success = 0 AND created_at >= ?
       ORDER BY created_at ASC`
    )
    .all(cutoff) as Array<{ created_at: string }>;

  if (globalFailures.length >= RATE_MAX_GLOBAL_FAILURES) {
    const oldestMs = new Date(globalFailures[0].created_at).getTime();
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

function isValidHostHeader(host: string): boolean {
  return /^[a-z0-9.\-:\[\]]{1,255}$/i.test(host);
}

function getExpectedOrigins(request: Request): Set<string> {
  const origins = new Set<string>();
  const configuredOrigin = getPublicOrigin();
  const scheme = isHttpsRequest(request) ? 'https' : 'http';
  const directHost = request.headers.get('host')?.trim().toLowerCase() || '';

  if (configuredOrigin) {
    origins.add(configuredOrigin);
    if (!isProduction() && directHost && isValidHostHeader(directHost)) {
      origins.add(`${scheme}://${directHost}`);
    }
    return origins;
  }

  if (directHost && isValidHostHeader(directHost)) {
    origins.add(`${scheme}://${directHost}`);
  } else if (trustProxy()) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    if (forwardedHost) {
      const parts = forwardedHost
        .split(',')
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean);
      const candidate = parts[parts.length - 1];
      if (candidate && isValidHostHeader(candidate)) {
        origins.add(`${scheme}://${candidate}`);
      }
    }
  }

  if (origins.size === 0) {
    try {
      origins.add(new URL(request.url).origin.toLowerCase());
    } catch {
      // Ignore malformed URL
    }
  }

  return origins;
}

export function resolvePublicOrigin(request: Request, fallbackOrigin: string): string {
  const configuredOrigin = getPublicOrigin();
  if (configuredOrigin) return configuredOrigin;

  const scheme = isHttpsRequest(request) ? 'https' : 'http';
  const directHost = request.headers.get('host')?.trim().toLowerCase() || '';

  if (trustProxy()) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    if (forwardedHost) {
      const parts = forwardedHost
        .split(',')
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean);
      const candidate = parts[parts.length - 1];
      if (candidate && isValidHostHeader(candidate)) {
        return `${scheme}://${candidate}`;
      }
    }
  }

  if (directHost && isValidHostHeader(directHost)) {
    return `${scheme}://${directHost}`;
  }

  return fallbackOrigin.replace(/\/+$/, '');
}

export function verifySameOrigin(request: Request): boolean {
  const expectedOrigins = getExpectedOrigins(request);
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');

  const candidate = origin || referer;
  if (!candidate) {
    // Require Origin/Referer on browser-initiated state changes.
    return false;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return expectedOrigins.has(parsed.origin.toLowerCase());
  } catch {
    return false;
  }
}

export type JsonBodyResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBodyResult> {
  const contentType = (request.headers.get('content-type') || '').trim().toLowerCase();
  const mime = contentType.split(';', 1)[0]?.trim() || '';
  if (mime !== 'application/json') {
    return { ok: false, status: 415, error: 'Content-Type must be application/json.' };
  }

  const rawLength = request.headers.get('content-length');
  if (rawLength !== null) {
    const trimmedLen = rawLength.trim();
    if (!/^\d+$/.test(trimmedLen)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    const contentLength = Number(trimmedLen);
    if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    if (contentLength > maxBytes) {
      return { ok: false, status: 413, error: 'Request payload is too large.' };
    }
  }

  let text = '';
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: 'Request payload is too large.' };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, status: 400, error: 'Failed to read request body.' };
    }
    text = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON payload.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: 'Expected a JSON object.' };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}

export function requireAdminSession(locals: App.Locals, _request: Request): Response | null {
  if (!locals.session) {
    return new Response(JSON.stringify({ error: 'Authentication required.' }), {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }
  return null;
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
