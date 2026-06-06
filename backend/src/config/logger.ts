/* Minimal structured logger - avoids an extra dependency while giving
 * consistent, level-tagged output. Swap for pino/winston in production. */
import { config } from './index';

type Level = 'debug' | 'info' | 'warn' | 'error';

const order: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const minLevel: Level = config.isProd ? 'info' : 'debug';

function log(level: Level, message: unknown, ...meta: unknown[]) {
  if (order[level] < order[minLevel]) return;
  const ts = new Date().toISOString();
  const tag = `[${ts}] [${level.toUpperCase()}]`;
  // eslint-disable-next-line no-console
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  fn(tag, message, ...meta);
}

export const logger = {
  debug: (msg: unknown, ...meta: unknown[]) => log('debug', msg, ...meta),
  info: (msg: unknown, ...meta: unknown[]) => log('info', msg, ...meta),
  warn: (msg: unknown, ...meta: unknown[]) => log('warn', msg, ...meta),
  error: (msg: unknown, ...meta: unknown[]) => log('error', msg, ...meta),
};
