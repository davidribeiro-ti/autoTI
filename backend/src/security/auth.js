import {
  countUsers,
  createSessionRecord,
  createUser,
  deleteSessionByToken,
  findSessionByToken,
  getDataDir,
  getUserById,
  updateUserOnboarding,
  verifyApiKey,
  verifyUserCredentials,
} from '../storage.js';
import { signSessionToken, verifySessionToken } from './crypto.js';

export const SESSION_COOKIE_NAME = 'autoti_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Simple in-memory sliding-window rate limiter for auth endpoints
const loginAttempts = new Map(); // ip -> { count, resetAt }
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export function checkLoginRateLimit(ip) {
  const key = String(ip || 'local');
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS - entry.count };
}

export function recordFailedLogin(ip) {
  const key = String(ip || 'local');
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearFailedLogins(ip) {
  loginAttempts.delete(String(ip || 'local'));
}

export function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      map[k] = decodeURIComponent(v);
    } catch {
      map[k] = v;
    }
  }
  return map;
}

export function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

export function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' && process.env.OPSFLOW_COOKIE_SECURE === 'true';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function issueUserSession(user, req, res) {
  const token = signSessionToken(
    { sub: user.id, username: user.username },
    getDataDir(),
    SESSION_TTL_SECONDS
  );
  createSessionRecord({
    userId: user.id,
    token,
    userAgent: req.headers['user-agent'] || '',
    ip: req.ip || req.socket?.remoteAddress || '',
    ttlSeconds: SESSION_TTL_SECONDS,
  });
  if (res) setSessionCookie(res, token);
  return token;
}

export function resolveAuthenticatedUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;

  const payload = verifySessionToken(token, getDataDir());
  if (!payload?.sub) return null;

  const session = findSessionByToken(token);
  if (!session || session.user_id !== payload.sub) return null;

  return getUserById(payload.sub, false);
}

export function getAuthStatus(req) {
  const needsSetup = countUsers() === 0;
  const user = needsSetup ? null : resolveAuthenticatedUser(req);
  return {
    needsSetup,
    authenticated: Boolean(user),
    onboardingRequired: Boolean(user && !user.onboardingCompleted),
    user,
  };
}

/**
 * Protects /api/* routes:
 * - Publicly allows /api/health, /api/auth/*, /api/api-keys/verify
 * - Accepts either a valid X-API-Key (with scope checks) OR a valid user session
 */
export function requireApiAuth(req, res, next) {
  if (
    req.path === '/health' ||
    req.path.startsWith('/auth/') ||
    req.path === '/api-keys/verify'
  ) {
    return next();
  }

  // 1. Check X-API-Key header for external IT integrations (Zabbix, CI/CD, scripts)
  const headerKey = req.headers['x-api-key'];
  if (headerKey) {
    const check = verifyApiKey(String(headerKey));
    if (!check.valid) {
      return res.status(401).json({ error: check.reason || 'Chave de API inválida.' });
    }
    const scope = check.key?.scope || 'readonly';
    const method = req.method.toUpperCase();
    if (scope === 'readonly' && method !== 'GET') {
      return res.status(403).json({ error: 'Chave de API com escopo somente leitura (readonly).' });
    }
    if (scope === 'execute' && method !== 'GET' && !req.path.endsWith('/execute')) {
      return res.status(403).json({ error: 'Chave de API com escopo restrito à execução de fluxos.' });
    }
    req.apiKey = check.key;
    return next();
  }

  // 2. Check authenticated user session
  const user = resolveAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({
      error: 'Autenticação necessária. Faça login para continuar.',
      code: countUsers() === 0 ? 'SETUP_REQUIRED' : 'AUTH_REQUIRED',
    });
  }
  req.user = user;
  next();
}

export {
  countUsers,
  createUser,
  verifyUserCredentials,
  updateUserOnboarding,
  deleteSessionByToken,
};
