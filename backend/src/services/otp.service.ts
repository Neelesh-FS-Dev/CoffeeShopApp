import twilio from 'twilio';
import { config } from '../config';
import { redis } from '../config/redis';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';

const OTP_PREFIX = 'otp:';
const ATTEMPT_PREFIX = 'otp_attempts:';
const RESEND_PREFIX = 'otp_resend:';
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN = 30; // seconds

let client: twilio.Twilio | null = null;
function getClient(): twilio.Twilio | null {
  if (client) return client;
  if (config.twilio.sid && config.twilio.authToken) {
    client = twilio(config.twilio.sid, config.twilio.authToken);
  }
  return client;
}

function generateOtp(length: number): string {
  let otp = '';
  for (let i = 0; i < length; i++) otp += Math.floor(Math.random() * 10).toString();
  return otp;
}

function normalizePhone(phone: string): string {
  const trimmed = phone.trim();
  // Default to India country code if a bare 10-digit number is supplied.
  if (/^\d{10}$/.test(trimmed)) return `+91${trimmed}`;
  return trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
}

export async function sendOtp(rawPhone: string): Promise<{ devCode?: string }> {
  const phone = normalizePhone(rawPhone);

  // Resend cooldown
  const cooling = await redis.get(`${RESEND_PREFIX}${phone}`).catch(() => null);
  if (cooling) throw ApiError.tooMany('Please wait before requesting another OTP');

  const code = generateOtp(config.otp.length);
  await redis.set(`${OTP_PREFIX}${phone}`, code, 'EX', config.otp.expSeconds).catch(() => undefined);
  await redis.del(`${ATTEMPT_PREFIX}${phone}`).catch(() => undefined);
  await redis.set(`${RESEND_PREFIX}${phone}`, '1', 'EX', RESEND_COOLDOWN).catch(() => undefined);

  const message = `Your Coffee Shop verification code is ${code}. It expires in ${Math.floor(
    config.otp.expSeconds / 60
  )} minutes.`;

  const tw = getClient();
  if (config.otp.devMode || !tw || !config.twilio.phone) {
    logger.info(`[otp] DEV MODE - OTP for ${phone} is ${code}`);
    return { devCode: code };
  }

  try {
    await tw.messages.create({ to: phone, from: config.twilio.phone, body: message });
    return {};
  } catch (err) {
    logger.error('[otp] Twilio send failed', (err as Error).message);
    throw ApiError.internal('Failed to send OTP, please try again');
  }
}

export async function verifyOtp(rawPhone: string, code: string): Promise<boolean> {
  const phone = normalizePhone(rawPhone);
  const attemptsKey = `${ATTEMPT_PREFIX}${phone}`;

  const attempts = parseInt((await redis.get(attemptsKey).catch(() => '0')) || '0', 10);
  if (attempts >= MAX_ATTEMPTS) {
    throw ApiError.tooMany('Too many incorrect attempts. Request a new OTP.');
  }

  const stored = await redis.get(`${OTP_PREFIX}${phone}`).catch(() => null);
  if (!stored) throw ApiError.badRequest('OTP expired or not requested');

  if (stored !== code) {
    await redis.incr(attemptsKey).catch(() => undefined);
    await redis.expire(attemptsKey, config.otp.expSeconds).catch(() => undefined);
    throw ApiError.badRequest('Incorrect OTP');
  }

  // Success - clean up.
  await redis.del(`${OTP_PREFIX}${phone}`, attemptsKey).catch(() => undefined);
  return true;
}

export { normalizePhone };
