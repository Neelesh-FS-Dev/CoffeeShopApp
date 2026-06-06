import { Op, Transaction } from 'sequelize';
import { Coupon, CouponRedemption, Product } from '../models';
import { CouponType } from '../types';
import { ApiError } from '../utils/ApiError';

export interface CouponApplication {
  coupon: Coupon;
  discount: number; // ₹ off the subtotal
  freeProduct?: { id: string; name: string; basePrice: number } | null;
  loyaltyMultiplier: number; // 1 unless LOYALTY_MULTIPLIER coupon
}

/* Validates a coupon for a given user + subtotal and computes its effect.
 * Throws ApiError on any rule violation so the controller can surface it. */
export async function validateCoupon(
  code: string,
  userId: string,
  subtotal: number
): Promise<CouponApplication> {
  const coupon = await Coupon.findOne({ where: { code: code.toUpperCase().trim() } });
  if (!coupon) throw ApiError.notFound('Invalid coupon code');
  if (!coupon.isActive) throw ApiError.badRequest('This coupon is no longer active');
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw ApiError.badRequest('This coupon has expired');
  }
  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    throw ApiError.badRequest(`Add ₹${(coupon.minOrderValue - subtotal).toFixed(0)} more to use this coupon`);
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw ApiError.badRequest('This coupon has reached its usage limit');
  }

  // Per-user limit
  const userUses = await CouponRedemption.count({ where: { couponId: coupon.id, userId } });
  if (userUses >= coupon.perUserLimit) {
    throw ApiError.badRequest('You have already used this coupon');
  }

  let discount = 0;
  let freeProduct: CouponApplication['freeProduct'] = null;
  let loyaltyMultiplier = 1;

  switch (coupon.type) {
    case CouponType.FLAT:
      discount = Math.min(coupon.value, subtotal);
      break;
    case CouponType.PERCENT: {
      const raw = (subtotal * coupon.value) / 100;
      discount = coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
      break;
    }
    case CouponType.FREE_ITEM: {
      if (!coupon.freeProductId) throw ApiError.badRequest('Coupon misconfigured: no free item set');
      const product = await Product.findByPk(coupon.freeProductId);
      if (!product || !product.isAvailable) throw ApiError.badRequest('Free item is unavailable');
      freeProduct = { id: product.id, name: product.name, basePrice: product.basePrice };
      // The freebie is added as a ₹0 line; the discount equals its base price.
      discount = product.basePrice;
      break;
    }
    case CouponType.LOYALTY_MULTIPLIER:
      loyaltyMultiplier = coupon.loyaltyMultiplier || 2;
      break;
  }

  discount = Math.round(discount * 100) / 100;
  return { coupon, discount, freeProduct, loyaltyMultiplier };
}

/** Records redemption + increments usage. Call inside the order transaction. */
export async function recordRedemption(
  coupon: Coupon,
  userId: string,
  orderId: string,
  discountApplied: number,
  transaction?: Transaction
): Promise<void> {
  await CouponRedemption.create(
    { couponId: coupon.id, userId, orderId, discountApplied },
    { transaction }
  );
  await coupon.increment('usedCount', { by: 1, transaction });
}

export async function expireOldCoupons(): Promise<number> {
  const [count] = await Coupon.update(
    { isActive: false },
    { where: { isActive: true, expiresAt: { [Op.ne]: null, [Op.lt]: new Date() } } }
  );
  return count;
}
