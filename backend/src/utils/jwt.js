// Utilidad JWT HS256 nativa con node:crypto (sin dependencias externas) | Autor: Andrés E. Gil B. (Equipo 9)
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { createHttpError } from './httpError.js';

const DEV_FALLBACK_SECRET = 'rutasvenezuela-dev-jwt-secret-local';

export function parseExpiresIn(spec) {
  if (typeof spec === 'number' && Number.isFinite(spec) && spec > 0) {
    return Math.floor(spec);
  }
  const str = String(spec ?? '8h').trim().toLowerCase();
  const match = /^(\d+)\s*([smhd]?)$/.exec(str);
  if (!match) return 28800;

  const value = Number.parseInt(match[1], 10);
  const unit = match[2] || 's';
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return value * (multipliers[unit] ?? 1);
}

export function getJwtSecret() {
  if (env.jwt?.secret) return env.jwt.secret;
  if (env.nodeEnv !== 'production') return DEV_FALLBACK_SECRET;
  throw new Error('JWT_SECRET es obligatorio en producción.');
}

function encodeBase64Url(input) {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function decodeBase64Url(segment) {
  return Buffer.from(segment, 'base64url').toString('utf8');
}

export function signToken(payload, expiresInSpec = env.jwt?.expiresIn) {
  const now = Math.floor(Date.now() / 1000);
  const ttl = parseExpiresIn(expiresInSpec);

  const header = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = encodeBase64Url(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + ttl,
    })
  );

  const signingInput = `${header}.${body}`;
  const signature = createHmac('sha256', getJwtSecret()).update(signingInput).digest('base64url');
  return `${signingInput}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    throw createHttpError(401, 'Token de autenticación requerido.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw createHttpError(401, 'Token de autenticación con formato inválido.');
  }

  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const expectedSig = createHmac('sha256', getJwtSecret()).update(signingInput).digest();
  let providedSig;
  try {
    providedSig = Buffer.from(encodedSig, 'base64url');
  } catch {
    throw createHttpError(401, 'Firma de token inválida.');
  }

  if (providedSig.length !== expectedSig.length || !timingSafeEqual(providedSig, expectedSig)) {
    throw createHttpError(401, 'Token inválido o manipulado.');
  }

  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(encodedHeader));
    payload = JSON.parse(decodeBase64Url(encodedPayload));
  } catch {
    throw createHttpError(401, 'Contenido de token corrupto.');
  }

  if (header?.alg !== 'HS256') {
    throw createHttpError(401, 'Algoritmo JWT no soportado.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    throw createHttpError(401, 'Tu sesión ha expirado. Inicia sesión nuevamente.');
  }

  return payload;
}
