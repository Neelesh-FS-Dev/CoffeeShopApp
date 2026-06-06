import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok, created } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { User } from '../models';
import { UserRole } from '../types';
import { sendOtp, verifyOtp, normalizePhone } from '../services/otp.service';
import {
  issueTokens,
  verifyRefreshToken,
  isRefreshTokenValid,
  revokeRefreshToken,
  storeRefreshToken,
  signAccessToken,
} from '../services/token.service';
import { config } from '../config';

export const sendOtpSchema = z.object({
  body: z.object({ phone: z.string().min(8).max(20) }),
});

export const verifyOtpSchema = z.object({
  body: z.object({
    phone: z.string().min(8).max(20),
    code: z.string().min(4).max(8),
    name: z.string().min(1).max(80).optional(),
  }),
});

export const staffLoginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(6),
  }),
});

export const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(10) }),
});

export const sendOtpHandler = catchAsync(async (req: Request, res: Response) => {
  const { phone } = req.body;
  const result = await sendOtp(phone);
  // In dev mode we surface the code so the flow is testable end-to-end.
  return ok(res, { phone: normalizePhone(phone), ...(config.otp.devMode ? result : {}) }, 'OTP sent');
});

export const verifyOtpHandler = catchAsync(async (req: Request, res: Response) => {
  const { phone, code, name } = req.body;
  await verifyOtp(phone, code);

  const normalized = normalizePhone(phone);
  let user = await User.findOne({ where: { phone: normalized } });
  let isNew = false;
  if (!user) {
    user = await User.create({ phone: normalized, name: name ?? null, role: UserRole.CUSTOMER });
    isNew = true;
  } else if (name && !user.name) {
    user.name = name;
    await user.save();
  }

  user.lastActivityAt = new Date();
  await user.save();

  const tokens = await issueTokens(user.id, user.role);
  return ok(res, { user: user.toSafeJSON(), isNewUser: isNew, ...tokens }, 'Logged in');
});

export const staffLoginHandler = catchAsync(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email: email.toLowerCase().trim() } });
  if (!user || (user.role !== UserRole.STAFF && user.role !== UserRole.ADMIN)) {
    throw ApiError.unauthorized('Invalid credentials');
  }
  if (!user.isActive) throw ApiError.forbidden('Account disabled');

  const valid = await user.comparePassword(password);
  if (!valid) throw ApiError.unauthorized('Invalid credentials');

  user.lastActivityAt = new Date();
  await user.save();

  const tokens = await issueTokens(user.id, user.role);
  return ok(res, { user: user.toSafeJSON(), ...tokens }, 'Logged in');
});

export const refreshHandler = catchAsync(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  const payload = verifyRefreshToken(refreshToken);

  const valid = await isRefreshTokenValid(payload.sub, refreshToken);
  if (!valid) throw ApiError.unauthorized('Refresh token revoked');

  // Rotate: issue a fresh refresh token and revoke the old one.
  await revokeRefreshToken(payload.sub, refreshToken);
  const accessToken = signAccessToken(payload.sub, payload.role);
  const { refreshToken: newRefresh } = await issueTokens(payload.sub, payload.role);
  await storeRefreshToken(payload.sub, newRefresh);

  return ok(res, { accessToken, refreshToken: newRefresh }, 'Token refreshed');
});

export const logoutHandler = catchAsync(async (req: Request, res: Response) => {
  const { refreshToken } = req.body || {};
  if (refreshToken && req.user) {
    await revokeRefreshToken(req.user.id, refreshToken);
  }
  return ok(res, null, 'Logged out');
});

export const meHandler = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  return ok(res, user.toSafeJSON());
});

// re-export so route file stays terse
export { created };
