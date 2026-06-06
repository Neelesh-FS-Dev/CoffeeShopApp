import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok, getPagination, paginate } from '../utils/response';
import { Notification, DeviceToken } from '../models';

export const registerTokenSchema = z.object({
  body: z.object({
    token: z.string().min(10),
    platform: z.enum(['ios', 'android']).optional(),
  }),
});

/* Register / refresh an FCM device token for the logged-in user. */
export const registerDeviceToken = catchAsync(async (req: Request, res: Response) => {
  const { token, platform } = req.body;
  // Re-point the token to this user (handles re-installs / account switches).
  const [record] = await DeviceToken.upsert({ token, userId: req.user!.id, platform: platform || 'android' });
  return ok(res, record, 'Device registered');
});

export const removeDeviceToken = catchAsync(async (req: Request, res: Response) => {
  await DeviceToken.destroy({ where: { token: req.params.token, userId: req.user!.id } });
  return ok(res, null, 'Device removed');
});

export const listNotifications = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { rows, count } = await Notification.findAndCountAll({
    where: { userId: req.user!.id },
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });
  const unread = await Notification.count({ where: { userId: req.user!.id, isRead: false } });
  return ok(res, { ...paginate(rows, page, limit, count), unread });
});

export const markRead = catchAsync(async (req: Request, res: Response) => {
  await Notification.update({ isRead: true }, { where: { id: req.params.id, userId: req.user!.id } });
  return ok(res, null, 'Marked read');
});

export const markAllRead = catchAsync(async (req: Request, res: Response) => {
  await Notification.update({ isRead: true }, { where: { userId: req.user!.id, isRead: false } });
  return ok(res, null, 'All marked read');
});
