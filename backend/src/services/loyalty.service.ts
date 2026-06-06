import { Transaction } from 'sequelize';
import { config } from '../config';
import { logger } from '../config/logger';
import { User, LoyaltyTransaction, Order } from '../models';
import { LoyaltyTxnType } from '../types';
import { ApiError } from '../utils/ApiError';

const { rupeesPerPoint, pointValueInRupees, inactivityMonths, birthdayMultiplier, birthdayWindowDays } =
  config.loyalty;

/** ₹ value of a given number of points (100 points = ₹10 => 1pt = ₹0.1). */
export function pointsToRupees(points: number): number {
  return Math.round(points * pointValueInRupees * 100) / 100;
}

/** How many points the given rupee amount earns (1 point per ₹10). */
export function rupeesToPoints(amountRupees: number): number {
  return Math.floor(amountRupees / rupeesPerPoint);
}

/** Maximum points that can cover a given rupee total. */
export function maxRedeemablePointsFor(amountRupees: number, available: number): number {
  const neededForFull = Math.ceil(amountRupees / pointValueInRupees);
  return Math.min(available, neededForFull);
}

/** True if `birthday` (YYYY-MM-DD) falls within the bonus window ending today. */
export function isWithinBirthdayWindow(birthday: string | null, now = new Date()): boolean {
  if (!birthday) return false;
  const [, mm, dd] = birthday.split('-').map((s) => parseInt(s, 10));
  if (!mm || !dd) return false;
  // Birthday this year at local midnight.
  const bday = new Date(now.getFullYear(), mm - 1, dd);
  const diffDays = Math.floor((now.getTime() - bday.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays < birthdayWindowDays;
}

/** Loyalty earn multiplier for a user right now (birthday => 2x). */
export function birthdayMultiplierFor(user: User, now = new Date()): number {
  return isWithinBirthdayWindow(user.birthday, now) ? birthdayMultiplier : 1;
}

async function applyDelta(
  userId: string,
  delta: number,
  type: LoyaltyTxnType,
  opts: { orderId?: string | null; description?: string; expiresAt?: Date | null; transaction?: Transaction } = {}
): Promise<number> {
  const user = await User.findByPk(userId, { transaction: opts.transaction });
  if (!user) throw ApiError.notFound('User not found');

  const newBalance = user.loyaltyPoints + delta;
  if (newBalance < 0) throw ApiError.badRequest('Insufficient loyalty points');

  user.loyaltyPoints = newBalance;
  await user.save({ transaction: opts.transaction });

  await LoyaltyTransaction.create(
    {
      userId,
      orderId: opts.orderId ?? null,
      type,
      points: delta,
      balanceAfter: newBalance,
      description: opts.description ?? null,
      expiresAt: opts.expiresAt ?? null,
    },
    { transaction: opts.transaction }
  );

  return newBalance;
}

/** Credit points earned from a completed order. Staff never earn (guarded by caller). */
export async function earnFromOrder(
  user: User,
  order: Order,
  multiplier = 1,
  transaction?: Transaction
): Promise<number> {
  const base = rupeesToPoints(order.subtotal - order.discount); // earn on amount actually paid for goods
  const bday = birthdayMultiplierFor(user);
  const effectiveMultiplier = Math.max(multiplier, 1) * bday;
  const points = Math.floor(base * effectiveMultiplier);
  if (points <= 0) return user.loyaltyPoints;

  // Earned points expire after N months of *inactivity*; we stamp an expiry and
  // the activity-based sweep (cron) clears them if the user goes quiet.
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + inactivityMonths);

  const balance = await applyDelta(user.id, points, LoyaltyTxnType.EARN, {
    orderId: order.id,
    description: `Earned on order ${order.orderNumber}${effectiveMultiplier > 1 ? ` (${effectiveMultiplier}x)` : ''}`,
    expiresAt,
    transaction,
  });
  order.pointsEarned = points;
  await order.save({ transaction });
  return balance;
}

/** Redeem points for an order, returns the ₹ discount applied. */
export async function redeemForOrder(
  userId: string,
  points: number,
  orderId: string | null,
  transaction?: Transaction
): Promise<{ rupees: number; balance: number }> {
  if (points <= 0) return { rupees: 0, balance: (await User.findByPk(userId))?.loyaltyPoints ?? 0 };
  const balance = await applyDelta(userId, -points, LoyaltyTxnType.REDEEM, {
    orderId,
    description: `Redeemed ${points} points`,
    transaction,
  });
  return { rupees: pointsToRupees(points), balance };
}

/** Manual standalone redeem (POST /loyalty/redeem). */
export async function redeem(userId: string, points: number) {
  const { rupees, balance } = await redeemForOrder(userId, points, null);
  logger.info(`[loyalty] user=${userId} redeemed ${points} pts -> ₹${rupees}`);
  return { redeemedPoints: points, valueRupees: rupees, balance };
}

export async function grantBonus(userId: string, points: number, description: string) {
  return applyDelta(userId, points, LoyaltyTxnType.BONUS, { description });
}

/** Touch user activity so the inactivity-expiry clock resets. */
export async function touchActivity(userId: string, transaction?: Transaction): Promise<void> {
  await User.update({ lastActivityAt: new Date() }, { where: { id: userId }, transaction });
}
