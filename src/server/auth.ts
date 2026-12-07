import crypto from 'node:crypto';
import type { AuthUser, Permission, UserRole } from '../shared/types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SECRET;
}

export interface StoredUser extends AuthUser {
  passwordHash: string;
  passwordSalt: string;
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export interface TokenPayload {
  userId: string;
  schoolId: string | null;
  role: UserRole;
  exp: number;
}

export function signAuthToken(payload: Omit<TokenPayload, 'exp'>, ttlHours = 12): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.userId || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function toClientUser(user: StoredUser): AuthUser {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = user;
  return safe;
}

export function getDefaultPermissionsForRole(role: UserRole): Permission[] {
  switch (role) {
    case 'super_admin':
      return ['platform:manage', 'audit:read'];
    case 'principal':
      return [
        'students:read',
        'students:write',
        'students:medical',
        'academics:manage',
        'scores:review',
        'reports:approve',
        'reports:publish',
        'reports:reopen',
        'finance:read',
        'finance:write',
        'fees:manage',
        'elibrary:read',
        'elibrary:upload',
        'attendance:manage',
        'staff:manage',
        'settings:manage',
        'audit:read',
      ];
    case 'school_admin':
      return [
        'students:read',
        'students:write',
        'students:medical',
        'academics:manage',
        'scores:review',
        'reports:approve',
        'reports:publish',
        'elibrary:read',
        'elibrary:upload',
        'attendance:manage',
        'staff:manage',
        'settings:manage',
        'audit:read',
      ];
    case 'teacher':
      return [
        'students:read',
        'scores:submit',
        'elibrary:read',
        'attendance:manage',
      ];
    case 'bursar':
      return [
        'students:read',
        'finance:read',
        'finance:write',
        'fees:manage',
        'audit:read',
      ];
  }
}

export function hasPermission(user: AuthUser, perm: Permission): boolean {
  return user.permissions.includes(perm);
}

export function isSafeHttpUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeAssetOrImageUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 650_000;
  }
  return isSafeHttpUrl(trimmed);
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function checkLimit(key: string): boolean {
    const now = Date.now();
    const cur = hits.get(key);
    if (!cur || cur.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (cur.count >= maxRequests) {
      return false;
    }
    cur.count += 1;
    return true;
  };
}

export function sanitizeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula triggers
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}
