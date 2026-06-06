import Redis from 'ioredis';
import { config } from './index';
import { logger } from './logger';

/* Primary client for commands. Socket.io adapter (if scaled across nodes)
 * would use duplicated pub/sub clients - kept simple here with a single node. */
export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err) => logger.error('Redis error', err.message));

export async function connectRedis(): Promise<void> {
  try {
    await redis.connect();
  } catch (err) {
    logger.warn('Redis connection failed - caching/OTP features degraded', (err as Error).message);
  }
}

/* Thin cache helpers used across services. */
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await redis.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    try {
      const raw = JSON.stringify(value);
      if (ttlSeconds) await redis.set(key, raw, 'EX', ttlSeconds);
      else await redis.set(key, raw);
    } catch {
      /* swallow - cache is best-effort */
    }
  },
  async del(...keys: string[]): Promise<void> {
    try {
      if (keys.length) await redis.del(...keys);
    } catch {
      /* swallow */
    }
  },
  async delByPattern(pattern: string): Promise<void> {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length) await redis.del(...keys);
    } catch {
      /* swallow */
    }
  },
};
