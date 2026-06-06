import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const required = (key: string, fallback?: string): string => {
  const val = process.env[key] ?? fallback;
  if (val === undefined) {
    // We warn instead of throwing so the app still boots in dev without every
    // 3rd-party credential configured. Services guard their own usage.
    // eslint-disable-next-line no-console
    console.warn(`[config] Missing environment variable: ${key}`);
    return '';
  }
  return val;
};

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parseInt(process.env.PORT || '4000', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:8081',

  databaseUrl: required('DATABASE_URL', 'postgres://postgres:postgres@localhost:5432/coffeeshop'),
  redisUrl: required('REDIS_URL', 'redis://localhost:6379'),

  jwt: {
    secret: required('JWT_SECRET', 'dev_access_secret_change_me'),
    refreshSecret: required('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_me'),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },

  twilio: {
    sid: process.env.TWILIO_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phone: process.env.TWILIO_PHONE || '',
  },

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    secret: process.env.RAZORPAY_SECRET || '',
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_SECRET || '',
  },

  firebase: {
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  },

  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'Coffee Shop <no-reply@coffeeshop.com>',
  },

  otp: {
    expSeconds: parseInt(process.env.OTP_EXP_SECONDS || '300', 10),
    length: parseInt(process.env.OTP_LENGTH || '6', 10),
    devMode: (process.env.OTP_DEV_MODE || 'true') === 'true',
  },

  loyalty: {
    // Customer earns 1 point per ₹10 spent
    rupeesPerPoint: 10,
    // 100 points = ₹10 discount  => 1 point = ₹0.1
    pointValueInRupees: 0.1,
    // Points expire after 6 months of inactivity
    inactivityMonths: 6,
    // Birthday bonus multiplier (2x for 7 days)
    birthdayMultiplier: 2,
    birthdayWindowDays: 7,
  },
};

export type AppConfig = typeof config;
