import crypto from 'node:crypto';
import { getDb } from './db';
import { getAdminConfig, isProduction } from './env';
import { isHttpsRequest } from './security';

const SESSION_COOKIE_NAME = 'sarne_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours absolute
const SESSION_IDLE_TIMEOUT_MS = 4 * 60 * 60 * 1000; // 4 hours idle
const SESSION_LAST_SEEN_TOUCH_MS = 60 * 1000; // throttle DB writes to 1/min
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH = '0'.repeat(128);

export interface SessionInfo {
  id: string;
  username: string;
  csrfToken: string;
  ip: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function signToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

function parseCookies(header: string | null): Record<string, string> {
  const cookies: Record<string, string> = Object.create(null);
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key || Object.prototype.hasOwnProperty.call(cookies, key)) continue;
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function hasSessionCookie(request: Request): boolean {
  const cookies = parseCookies(request.headers.get('cookie'));
  return Boolean(cookies[SESSION_COOKIE_NAME]);
}

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export async function verifyAdminPassword(username: string, password: string): Promise<boolean> {
  const config = getAdminConfig();
  if (!config.configured) {
    await scryptAsync(password, DUMMY_SALT);
    return false;
  }

  // Compare fixed-size SHA-256 digests so username length never leaks via timing.
  const userMatches = crypto.timingSafeEqual(
    sha256Buffer(username.trim().toLowerCase()),
    sha256Buffer(config.username.trim().toLowerCase())
  );

  const parts = config.passwordHash.split('$');
  const salt = parts[1] || DUMMY_SALT;
  const expectedHex = parts[2] || DUMMY_HASH;

  // Always run scrypt on libuv threadpool so invalid usernames match invalid password timing.
  const derived = await scryptAsync(password, salt);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const hashMatches =
    derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);

  return userMatches && hashMatches;
}

export function createSession(
  username: string,
  ip: string,
  userAgent: string,
  request: Request
): { session: SessionInfo; cookieHeader: string } {
  const config = getAdminConfig();
  if (!config.configured) {
    throw new Error('Admin credentials are not configured.');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const sessionId = sha256Hex(rawToken);
  const csrfToken = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);
  const ua = userAgent.slice(0, 240);

  const db = getDb();
  // Purge expired sessions
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now.toISOString());

  db.prepare(`
    INSERT INTO sessions (id, csrf_token, username, ip, user_agent, created_at, last_seen_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    csrfToken,
    username,
    ip.slice(0, 64),
    ua,
    now.toISOString(),
    now.toISOString(),
    expires.toISOString()
  );

  const signature = signToken(rawToken, config.sessionSecret);
  const cookieVal = `${rawToken}.${signature}`;
  const secureFlag = isProduction() || isHttpsRequest(request) ? '; Secure' : '';
  const cookieHeader = `${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieVal)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secureFlag}`;

  return {
    session: {
      id: sessionId,
      username,
      csrfToken,
      ip,
      userAgent: ua,
      createdAt: now.toISOString(),
      lastSeenAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    },
    cookieHeader,
  };
}

export function getSessionFromRequest(request: Request): SessionInfo | null {
  const config = getAdminConfig();
  if (!config.configured) return null;

  const cookies = parseCookies(request.headers.get('cookie'));
  const rawCookie = cookies[SESSION_COOKIE_NAME];
  if (!rawCookie) return null;

  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;

  const rawToken = rawCookie.slice(0, dotIdx);
  const providedSig = rawCookie.slice(dotIdx + 1);
  if (!/^[0-9a-f]{64}$/i.test(rawToken) || !/^[0-9a-f]{64}$/i.test(providedSig)) {
    return null;
  }

  const expectedSig = signToken(rawToken, config.sessionSecret);
  const a = Buffer.from(providedSig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  const sessionId = sha256Hex(rawToken);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, csrf_token, username, ip, user_agent, created_at, last_seen_at, expires_at
       FROM sessions WHERE id = ?`
    )
    .get(sessionId) as
    | {
        id: string;
        csrf_token: string;
        username: string;
        ip: string;
        user_agent: string;
        created_at: string;
        last_seen_at: string;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;

  const now = new Date();
  const nowMs = now.getTime();
  const expiresMs = new Date(row.expires_at).getTime();
  const lastSeenMs = new Date(row.last_seen_at).getTime();

  if (
    !Number.isFinite(expiresMs) ||
    expiresMs <= nowMs ||
    (Number.isFinite(lastSeenMs) && nowMs - lastSeenMs > SESSION_IDLE_TIMEOUT_MS)
  ) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    return null;
  }

  let effectiveLastSeen = row.last_seen_at;
  if (!Number.isFinite(lastSeenMs) || nowMs - lastSeenMs >= SESSION_LAST_SEEN_TOUCH_MS) {
    effectiveLastSeen = now.toISOString();
    db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(effectiveLastSeen, sessionId);
  }

  return {
    id: row.id,
    username: row.username,
    csrfToken: row.csrf_token,
    ip: row.ip,
    userAgent: row.user_agent,
    createdAt: row.created_at,
    lastSeenAt: effectiveLastSeen,
    expiresAt: row.expires_at,
  };
}

export function revokeSession(sessionId: string): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export function revokeOtherSessions(currentSessionId: string): number {
  const db = getDb();
  const res = db.prepare('DELETE FROM sessions WHERE id != ?').run(currentSessionId);
  return Number(res.changes);
}

export function listActiveSessions(): Array<{
  id: string;
  username: string;
  ip: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}> {
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso);

  const rows = db
    .prepare(
      `SELECT id, username, ip, user_agent, created_at, last_seen_at, expires_at
       FROM sessions ORDER BY last_seen_at DESC`
    )
    .all() as Array<{
    id: string;
    username: string;
    ip: string;
    user_agent: string;
    created_at: string;
    last_seen_at: string;
    expires_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    ip: r.ip,
    userAgent: r.user_agent,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    expiresAt: r.expires_at,
  }));
}

export function buildClearCookieHeader(request: Request): string {
  const secureFlag = isProduction() || isHttpsRequest(request) ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secureFlag}`;
}
