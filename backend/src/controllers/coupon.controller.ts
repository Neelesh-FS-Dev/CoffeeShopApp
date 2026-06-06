import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok, created } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { Coupon } from '../models';
import { CouponType } from '../types';
import { validateCoupon } from '../services/coupon.service';

export const validateCouponSchema = z.object({
  body: z.object({
    code: z.string().min(1).max(40),
    subtotal: z.number().nonnegative(),
  }),
});

export const createCouponSchema = z.object({
  body: z.object({
    code: z.string().min(1).max(40),
    type: z.nativeEnum(CouponType),
    description: z.string().max(200).optional(),
    value: z.number().nonnegative().optional(),
    maxDiscount: z.number().nonnegative().nullable().optional(),
    minOrderValue: z.number().nonnegative().optional(),
    freeProductId: z.string().uuid().nullable().optional(),
    loyaltyMultiplier: z.number().positive().optional(),
    usageLimit: z.number().int().positive().nullable().optional(),
    perUserLimit: z.number().int().positive().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional(),
  }),
});

/* Customer-facing: validate a coupon against a cart subtotal. */
export const validateCouponHandler = catchAsync(async (req: Request, res: Response) => {
  const { code, subtotal } = req.body;
  const result = await validateCoupon(code, req.user!.id, subtotal);
  return ok(
    res,
    {
      code: result.coupon.code,
      type: result.coupon.type,
      discount: result.discount,
      freeProduct: result.freeProduct,
      loyaltyMultiplier: result.loyaltyMultiplier,
      description: result.coupon.description,
    },
    'Coupon applied'
  );
});

/* ---------- Admin ---------- */

export const listCoupons = catchAsync(async (_req: Request, res: Response) => {
  const coupons = await Coupon.findAll({ order: [['createdAt', 'DESC']] });
  return ok(res, coupons);
});

export const createCoupon = catchAsync(async (req: Request, res: Response) => {
  const body = { ...req.body, code: req.body.code.toUpperCase().trim() };
  if (body.expiresAt) body.expiresAt = new Date(body.expiresAt);
  const exists = await Coupon.findOne({ where: { code: body.code } });
  if (exists) throw ApiError.conflict('A coupon with this code already exists');
  const coupon = await Coupon.create(body);
  return created(res, coupon, 'Coupon created');
});

export const deleteCoupon = catchAsync(async (req: Request, res: Response) => {
  const coupon = await Coupon.findByPk(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found');
  await coupon.destroy();
  return ok(res, null, 'Coupon deleted');
});
