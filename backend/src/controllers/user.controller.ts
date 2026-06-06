import { Request, Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { catchAsync } from '../utils/catchAsync';
import { ok } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { User } from '../models';
import { uploadImage } from '../services/cloudinary.service';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(80).optional(),
    email: z.string().email().optional(),
    birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    avatarUrl: z.string().url().optional(),
    notificationsEnabled: z.boolean().optional(),
  }),
});

const addressSchema = z.object({
  body: z.object({
    label: z.string().min(1).max(40),
    line1: z.string().min(1),
    line2: z.string().optional(),
    city: z.string().min(1),
    pincode: z.string().min(4).max(10),
    isDefault: z.boolean().optional(),
  }),
});

export const getProfile = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  return ok(res, user.toSafeJSON());
});

export const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  await user.update(req.body);
  return ok(res, user.toSafeJSON(), 'Profile updated');
});

export const uploadAvatar = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) throw ApiError.badRequest('No image provided');
  const url = await uploadImage(req.file.buffer, 'coffeeshop/avatars');
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  user.avatarUrl = url;
  await user.save();
  return ok(res, { avatarUrl: url }, 'Avatar updated');
});

/* Address book lives in a JSONB column on the user. */
export const addAddress = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  const addresses = [...user.addresses];
  const newAddr = { id: randomUUID(), ...req.body };
  if (newAddr.isDefault) addresses.forEach((a) => (a.isDefault = false));
  addresses.push(newAddr);
  user.addresses = addresses;
  await user.save();
  return ok(res, user.addresses, 'Address added');
});

export const deleteAddress = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  user.addresses = user.addresses.filter((a) => a.id !== req.params.addressId);
  await user.save();
  return ok(res, user.addresses, 'Address removed');
});

export { addressSchema };
