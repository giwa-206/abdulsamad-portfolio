import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;
let devEphemeralSecret: string | null = null;

export class AuthConfigurationError extends Error {
  readonly statusCode = 503;

  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigurationError';
  }
}

export function isProductionAuthSecretSet(): boolean {
  return (process.env.AUTH_JWT_SECRET || '').trim().length >= MIN_PRODUCTION_JWT_SECRET_LENGTH;
}

export function isAuthJwtConfigured(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return isProductionAuthSecretSet();
  }
  return true;
}

function getJwtSecret(): string {
  const configured = (process.env.AUTH_JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (configured.length >= MIN_PRODUCTION_JWT_SECRET_LENGTH) {
    return configured;
  }

  if (isProd) {
    throw new AuthConfigurationError(
      'Production authentication requires AUTH_JWT_SECRET (at least 32 characters) to be configured on the server.',
    );
  }

  if (configured.length > 0) {
    return configured;
  }

  if (!devEphemeralSecret) {
    devEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralSecret;
}

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
  app: 'jobflow' | 'devpulse' | 'campusconnect';
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signJwt(
  claims: Omit<JwtPayload, 'exp'>,
  expiresInSeconds = 60 * 60 * 24 * 7,
): string {
  const secret = getJwtSecret();
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: JwtPayload = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(signature)}`;
}

export function verifyJwt(
  token: string,
  expectedApp: JwtPayload['app'],
): JwtPayload | null {
  try {
    const secret = getJwtSecret();
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest(),
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(base64UrlDecode(body)) as JwtPayload;
    if (
      typeof parsed.sub !== 'number' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.role !== 'string' ||
      parsed.app !== expectedApp ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export function openAppDatabase(dbFileName: string): DatabaseSync {
  const dbDir = path.resolve(process.cwd(), 'data', 'databases');
  fs.mkdirSync(dbDir, { recursive: true });
  const target = path.resolve(dbDir, path.basename(dbFileName));
  const db = new DatabaseSync(target);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  return db;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim()) && email.trim().length <= 160;
}

export function isSafeMonitorTargetUrl(rawUrl: string, selfPort: number): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Only http:// and https:// endpoints are supported.' };
    }
    const host = parsed.hostname.toLowerCase();
    // Allow explicit self-hosted DevPulse demo probe targets on this server only
    const isSelfHealthTarget =
      (host === 'localhost' || host === '127.0.0.1') &&
      Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80)) === selfPort &&
      (parsed.pathname.startsWith('/api/devpulse/targets/') || parsed.pathname === '/api/health');

    if (isSelfHealthTarget) {
      return { valid: true, normalizedUrl: parsed.toString() };
    }

    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return {
        valid: false,
        error:
          'Private network and loopback targets are blocked for security. Use a public HTTPS URL or a /api/devpulse/targets/* endpoint.',
      };
    }

    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: 'Enter a valid URL (e.g. https://api.github.com).' };
  }
}

export function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // GIF: 47 49 46 38
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return { ext: '.gif', mime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}
