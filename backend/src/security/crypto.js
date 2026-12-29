import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ENC_PREFIX = 'enc:v1:';
let cachedKey = null;
let cachedKeyDir = null;

/**
 * Resolves a 32-byte AES-256 master key from:
 * 1. process.env.OPSFLOW_ENCRYPTION_KEY (hex, base64, or passphrase derived via scrypt)
 * 2. Persistent local `.master.key` file inside `dataDir` (mode 0600)
 */
export function getMasterKey(dataDir) {
  const envKey = process.env.OPSFLOW_ENCRYPTION_KEY;
  if (envKey && envKey.trim()) {
    const raw = envKey.trim();
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    return crypto.createHash('sha256').update(raw).digest();
  }

  if (cachedKey && cachedKeyDir === dataDir) {
    return cachedKey;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const keyFile = path.join(dataDir, '.master.key');

  if (fs.existsSync(keyFile)) {
    const hex = fs.readFileSync(keyFile, 'utf-8').trim();
    if (/^[0-9a-fA-F]{64}$/.test(hex)) {
      cachedKey = Buffer.from(hex, 'hex');
      cachedKeyDir = dataDir;
      return cachedKey;
    }
  }

  const fresh = crypto.randomBytes(32);
  try {
    fs.writeFileSync(keyFile, fresh.toString('hex'), { encoding: 'utf-8', mode: 0o600 });
  } catch {
    fs.writeFileSync(keyFile, fresh.toString('hex'), 'utf-8');
  }
  cachedKey = fresh;
  cachedKeyDir = dataDir;
  return fresh;
}

export function resetMasterKeyCache() {
  cachedKey = null;
  cachedKeyDir = null;
}

/**
 * Encrypts a UTF-8 string using AES-256-GCM.
 * Returns `enc:v1:<ivHex>:<tagHex>:<cipherHex>`.
 */
export function encryptSecret(plaintext, dataDir) {
  if (plaintext === null || plaintext === undefined || plaintext === '') return '';
  const str = String(plaintext);
  if (str.startsWith(ENC_PREFIX)) return str;

  const key = getMasterKey(dataDir);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts a value produced by `encryptSecret`.
 * Transparently passes through legacy plaintext values.
 */
export function decryptSecret(value, dataDir) {
  if (value === null || value === undefined || value === '') return '';
  const str = String(value);
  if (!str.startsWith(ENC_PREFIX)) return str;

  const payload = str.slice(ENC_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) return '';

  const [ivHex, tagHex, dataHex] = parts;
  const key = getMasterKey(dataDir);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function isEncryptedValue(value) {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

/**
 * Derives a scrypt password hash with a 16-byte random salt.
 */
export function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), saltHex, 64).toString('hex');
  return { hash, salt: saltHex };
}

/**
 * Constant-time password verification against a stored scrypt hash.
 */
export function verifyPassword(password, storedHash, storedSalt) {
  if (!storedHash || !storedSalt) return false;
  const candidate = crypto.scryptSync(String(password), storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

/**
 * Creates a signed HMAC-SHA256 session token (`base64url(payload).base64url(sig)`).
 */
export function signSessionToken(payload, dataDir, ttlSeconds = 60 * 60 * 24 * 7) {
  const key = getMasterKey(dataDir);
  const nowSec = Math.floor(Date.now() / 1000);
  const body = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verifies a signed HMAC-SHA256 session token and returns its payload or null.
 */
export function verifySessionToken(token, dataDir) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const key = getMasterKey(dataDir);
  const expectedSig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (parsed.exp && Math.floor(Date.now() / 1000) > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}
