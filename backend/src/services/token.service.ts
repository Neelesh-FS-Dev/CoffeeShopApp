import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../config';
import { redis } from '../config/redis';
import { JwtPayload, UserRole } from '../types';
import { ApiError } from '../utils/ApiError';

const REFRESH_PREFIX = 'refresh:'; // refresh:<userId>:<jti> -> '1'

export function signAccessToken(userId: string, role: UserRole): string {
  const payload: JwtPayload = { sub: userId, role, type: 'access' };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.accessExpiresIn,
  } as SignOptions);
}

export function signRefreshToken(userId: string, role: UserRole): string {
  const payload: JwtPayload = { sub: userId, role, type: 'refresh' };
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  } as SignOptions);
}

export async function issueTokens(userId: string, role: UserRole) {
  const accessToken = signAccessToken(userId, role);
  const refreshToken = signRefreshToken(userId, role);
  // Allow-list the refresh token so logout / rotation can revoke it.
  await storeRefreshToken(userId, refreshToken);
  return { accessToken, refreshToken };
}

function refreshKey(userId: string, token: string): string {
  // Use a short hash slice to avoid storing the whole token as a key.
  return `${REFRESH_PREFIX}${userId}:${token.slice(-24)}`;
}

export async function storeRefreshToken(userId: string, token: string): Promise<void> {
  try {
    // 30 days TTL roughly matching refresh expiry.
    await redis.set(refreshKey(userId, token), '1', 'EX', 60 * 60 * 24 * 30);
  } catch {
    /* if redis is down we still return tokens; revocation just won't persist */
  }
}

export async function isRefreshTokenValid(userId: string, token: string): Promise<boolean> {
  try {
    const exists = await redis.get(refreshKey(userId, token));
    return exists === '1';
  } catch {
    // Fail-open in dev when redis unavailable, fail-closed in prod.
    return !config.isProd;
  }
}

export async function revokeRefreshToken(userId: string, token: string): Promise<void> {
  await redis.del(refreshKey(userId, token)).catch(() => undefined);
}

export async function revokeAllRefreshTokens(userId: string): Promise<void> {
  try {
    const keys = await redis.keys(`${REFRESH_PREFIX}${userId}:*`);
    if (keys.length) await redis.del(...keys);
  } catch {
    /* swallow */
  }
}

export function verifyAccessToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    if (decoded.type !== 'access') throw new Error('wrong token type');
    return decoded;
  } catch {
    throw ApiError.unauthorized('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, config.jwt.refreshSecret) as JwtPayload;
    if (decoded.type !== 'refresh') throw new Error('wrong token type');
    return decoded;
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }
}
