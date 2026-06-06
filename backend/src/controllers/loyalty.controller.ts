import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok, getPagination, paginate } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { User, LoyaltyTransaction } from '../models';
import { config } from '../config';
import { pointsToRupees, redeem, isWithinBirthdayWindow } from '../services/loyalty.service';

export const redeemSchema = z.object({
  body: z.object({ points: z.number().int().positive() }),
});

export const getBalance = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.user!.id, { attributes: ['id', 'loyaltyPoints', 'birthday'] });
  if (!user) throw ApiError.notFound('User not found');
  return ok(res, {
    points: user.loyaltyPoints,
    valueRupees: pointsToRupees(user.loyaltyPoints),
    rules: {
      earnRate: `1 point per ₹${config.loyalty.rupeesPerPoint}`,
      redeemRate: `100 points = ₹10`,
      pointValueInRupees: config.loyalty.pointValueInRupees,
      birthdayBonusActive: isWithinBirthdayWindow(user.birthday),
      birthdayMultiplier: config.loyalty.birthdayMultiplier,
    },
  });
});

export const getHistory = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { rows, count } = await LoyaltyTransaction.findAndCountAll({
    where: { userId: req.user!.id },
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });
  return ok(res, paginate(rows, page, limit, count));
});

export const redeemPoints = catchAsync(async (req: Request, res: Response) => {
  const { points } = req.body;
  const user = await User.findByPk(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');
  if (points > user.loyaltyPoints) throw ApiError.badRequest('Insufficient points');
  const result = await redeem(user.id, points);
  return ok(res, result, `Redeemed ${points} points`);
});
