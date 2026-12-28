import fs from 'node:fs';
import path from 'node:path';

let envLoaded = false;

function loadDotEnvIfPresent(): void {
  if (envLoaded) return;
  envLoaded = true;

  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  try {
    if (typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
      return;
    }
  } catch {
    // Fall back to lightweight manual parsing below.
  }

  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    let trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('export ')) {
      trimmed = trimmed.slice(7).trim();
    }
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.indexOf(' #');
      if (commentIdx >= 0) {
        value = value.slice(0, commentIdx).trim();
      }
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function getDataDir(): string {
  loadDotEnvIfPresent();
  return path.resolve(process.cwd(), process.env.DATA_DIR || './data');
}

export function getUploadsDir(): string {
  return path.join(getDataDir(), 'uploads');
}

export function isProduction(): boolean {
  loadDotEnvIfPresent();
  return process.env.NODE_ENV === 'production';
}

export function trustProxy(): boolean {
  loadDotEnvIfPresent();
  return String(process.env.TRUST_PROXY || '').toLowerCase() === 'true';
}

export function getTrustProxyHops(): number {
  loadDotEnvIfPresent();
  const raw = Number.parseInt(String(process.env.TRUST_PROXY_HOPS || '1'), 10);
  if (!Number.isFinite(raw)) return 1;
  return Math.min(Math.max(raw, 1), 5);
}

function stripOuterQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith("'") && trimmed.endsWith("'")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"')))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getPublicOrigin(): string {
  loadDotEnvIfPresent();
  const raw = stripOuterQuotes(process.env.PUBLIC_ORIGIN || '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin.toLowerCase();
  } catch {
    return '';
  }
}

export interface AdminConfig {
  username: string;
  passwordHash: string;
  sessionSecret: string;
  configured: boolean;
}

export function getAdminConfig(): AdminConfig {
  loadDotEnvIfPresent();
  const username = stripOuterQuotes(process.env.ADMIN_USERNAME || '');
  const passwordHash = stripOuterQuotes(process.env.ADMIN_PASSWORD_HASH || '');
  const sessionSecret = stripOuterQuotes(process.env.SESSION_SECRET || '');

  const validHash = /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/i.test(passwordHash);
  const validSecret = sessionSecret.length >= 32;

  return {
    username,
    passwordHash,
    sessionSecret,
    configured: Boolean(username && validHash && validSecret),
  };
}
