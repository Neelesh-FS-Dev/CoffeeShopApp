import { Request, Response } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import { catchAsync } from '../utils/catchAsync';
import { ok, created, getPagination, paginate } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import {
  sequelize,
  Order,
  OrderItem,
  Product,
  Table,
  User,
} from '../models';
import { OrderStatus, OrderType, PaymentMethod, PaymentStatus, UserRole } from '../types';
import { priceCart, computeTotals } from '../services/pricing.service';
import { validateCoupon, recordRedemption } from '../services/coupon.service';
import {
  redeemForOrder,
  earnFromOrder,
  maxRedeemablePointsFor,
  pointsToRupees,
  touchActivity,
} from '../services/loyalty.service';
import { nextOrderNumber, ORDER_INCLUDE, canTransition } from '../services/order.service';
import { assignQueuePosition, recomputeQueue, removeFromQueue } from '../services/queue.service';
import { socketEmit } from '../services/socket.service';
import { notifyUser } from '../services/fcm.service';
import { logger } from '../config/logger';

/* ---------- Schemas ---------- */

const cartLineSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  customizations: z.array(z.object({ groupId: z.string().uuid(), optionId: z.string().uuid() })).optional(),
  notes: z.string().max(300).optional(),
});

export const createOrderSchema = z.object({
  body: z.object({
    items: z.array(cartLineSchema).min(1),
    type: z.nativeEnum(OrderType),
    tableId: z.string().uuid().optional(),
    deliveryAddress: z
      .object({
        line1: z.string().min(1),
        line2: z.string().optional(),
        city: z.string().min(1),
        pincode: z.string().min(4),
      })
      .optional(),
    couponCode: z.string().max(40).optional(),
    redeemPoints: z.number().int().nonnegative().optional(),
    paymentMethod: z.nativeEnum(PaymentMethod),
    scheduledFor: z.string().datetime().optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const updateStatusSchema = z.object({
  body: z.object({ status: z.nativeEnum(OrderStatus) }),
});

/* ---------- Create order (customer) ---------- */

export const createOrder = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const body = req.body as z.infer<typeof createOrderSchema>['body'];

  if (body.type === OrderType.DELIVERY && !body.deliveryAddress) {
    throw ApiError.badRequest('Delivery address is required for delivery orders');
  }

  // 1. Re-price the cart server-side.
  const priced = await priceCart(body.items);

  // 2. Coupon (optional).
  let discount = 0;
  let loyaltyMultiplier = 1;
  let couponApplication: Awaited<ReturnType<typeof validateCoupon>> | null = null;
  const freebieLines: typeof priced.lines = [];

  if (body.couponCode) {
    couponApplication = await validateCoupon(body.couponCode, userId, priced.subtotal);
    discount = couponApplication.discount;
    loyaltyMultiplier = couponApplication.loyaltyMultiplier;
    if (couponApplication.freeProduct) {
      const fp = couponApplication.freeProduct;
      freebieLines.push({
        productId: fp.id,
        productName: fp.name,
        unitBasePrice: fp.basePrice,
        customizations: [],
        customizationTotal: 0,
        quantity: 1,
        lineTotal: 0, // free
        isFreebie: true,
        preparationTime: 0,
      });
    }
  }

  // 3. Loyalty redemption (optional). Cap by balance and by the payable amount.
  const customer = await User.findByPk(userId);
  if (!customer) throw ApiError.notFound('Customer not found');

  // Provisional total to know how much loyalty can offset.
  const provisional = computeTotals({
    subtotal: priced.subtotal,
    discount,
    loyaltyRedeemed: 0,
    orderType: body.type,
  });

  let loyaltyPointsUsed = 0;
  let loyaltyRedeemedRupees = 0;
  if (body.redeemPoints && body.redeemPoints > 0) {
    loyaltyPointsUsed = maxRedeemablePointsFor(provisional.total, Math.min(body.redeemPoints, customer.loyaltyPoints));
    loyaltyRedeemedRupees = pointsToRupees(loyaltyPointsUsed);
  }

  // 4. Final totals.
  const totals = computeTotals({
    subtotal: priced.subtotal,
    discount,
    loyaltyRedeemed: loyaltyRedeemedRupees,
    orderType: body.type,
  });

  // 5. Table validation for dine-in.
  let tableId: string | null = null;
  if (body.type === OrderType.DINE_IN && body.tableId) {
    const table = await Table.findByPk(body.tableId);
    if (!table || !table.isActive) throw ApiError.badRequest('Invalid table');
    tableId = table.id;
  }

  // Determine initial payment status. COD/loyalty-only orders are placed
  // immediately; Razorpay orders stay PENDING until /payments/verify.
  let paymentStatus = PaymentStatus.PENDING;
  if (body.paymentMethod === PaymentMethod.LOYALTY) {
    if (totals.total > 0) {
      throw ApiError.badRequest('Loyalty points do not fully cover this order; choose another payment method');
    }
    paymentStatus = PaymentStatus.PAID;
  } else if (body.paymentMethod === PaymentMethod.COD) {
    paymentStatus = PaymentStatus.PENDING; // collected on delivery/pickup
  }

  const scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;

  const order = await sequelize.transaction(async (transaction) => {
    const orderNumber = await nextOrderNumber();
    const newOrder = await Order.create(
      {
        orderNumber,
        customerId: userId,
        tableId,
        type: body.type,
        status: OrderStatus.PENDING,
        subtotal: priced.subtotal,
        discount,
        loyaltyRedeemed: totals.loyaltyRedeemed,
        loyaltyPointsUsed,
        tax: totals.tax,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        couponCode: couponApplication ? couponApplication.coupon.code : null,
        paymentMethod: body.paymentMethod,
        paymentStatus,
        deliveryAddress: body.deliveryAddress ?? null,
        notes: body.notes ?? null,
        prepMinutes: priced.prepMinutes,
        loyaltyMultiplier,
        scheduledFor,
      },
      { transaction }
    );

    const allLines = [...priced.lines, ...freebieLines];
    await OrderItem.bulkCreate(
      allLines.map((l) => ({
        orderId: newOrder.id,
        productId: l.productId,
        productName: l.productName,
        unitBasePrice: l.unitBasePrice,
        customizations: l.customizations,
        customizationTotal: l.customizationTotal,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
        notes: l.notes ?? null,
        isFreebie: l.isFreebie ?? false,
      })),
      { transaction }
    );

    // Bump soldCount for analytics (non-freebie purchases).
    for (const l of priced.lines) {
      await Product.increment('soldCount', { by: l.quantity, where: { id: l.productId }, transaction });
    }

    // Deduct redeemed loyalty points now.
    if (loyaltyPointsUsed > 0) {
      await redeemForOrder(userId, loyaltyPointsUsed, newOrder.id, transaction);
    }

    // Record coupon redemption.
    if (couponApplication) {
      await recordRedemption(couponApplication.coupon, userId, newOrder.id, discount, transaction);
    }

    await touchActivity(userId, transaction);
    return newOrder;
  });

  // 6. Queue + realtime (skip immediate queueing for scheduled orders).
  if (!scheduledFor) {
    await assignQueuePosition(order);
    await recomputeQueue();
  }

  const full = await Order.findByPk(order.id, { include: ORDER_INCLUDE });

  // 7. Notify staff of the new order.
  socketEmit.orderNew(full);
  logger.info(`[order] created ${order.orderNumber} (₹${order.total}) by ${userId}`);

  return created(res, full, 'Order placed');
});

/* ---------- Customer reads ---------- */

export const getMyOrders = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { rows, count } = await Order.findAndCountAll({
    where: { customerId: req.user!.id },
    include: ORDER_INCLUDE,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
    distinct: true,
  });
  return ok(res, paginate(rows, page, limit, count));
});

export const getOrder = catchAsync(async (req: Request, res: Response) => {
  const order = await Order.findByPk(req.params.id, { include: ORDER_INCLUDE });
  if (!order) throw ApiError.notFound('Order not found');
  // Customers may only view their own orders; staff/admin can view any.
  if (req.user!.role === UserRole.CUSTOMER && order.customerId !== req.user!.id) {
    throw ApiError.forbidden();
  }
  return ok(res, order);
});

/* Reorder: clone a previous order's items into a fresh draft the client can
 * review before checkout. Returns the line inputs (re-priced client-side). */
export const reorder = catchAsync(async (req: Request, res: Response) => {
  const order = await Order.findByPk(req.params.id, {
    include: [{ model: OrderItem, as: 'items' }],
  });
  if (!order || order.customerId !== req.user!.id) throw ApiError.notFound('Order not found');

  const items = (order.items || [])
    .filter((i) => !i.isFreebie && i.productId)
    .map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      customizations: i.customizations.map((c) => ({ groupId: c.groupId, optionId: c.optionId })),
      notes: i.notes ?? undefined,
    }));

  return ok(res, { items }, 'Reorder draft ready');
});

/* ---------- Staff / Admin reads ---------- */

export const getLiveOrders = catchAsync(async (_req: Request, res: Response) => {
  const orders = await Order.findAll({
    where: {
      status: { [Op.in]: [OrderStatus.PENDING, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY] },
    },
    include: ORDER_INCLUDE,
    order: [['createdAt', 'ASC']],
  });
  // Group into Kanban columns for convenience.
  const board = {
    pending: orders.filter((o) => o.status === OrderStatus.PENDING),
    accepted: orders.filter((o) => o.status === OrderStatus.ACCEPTED),
    preparing: orders.filter((o) => o.status === OrderStatus.PREPARING),
    ready: orders.filter((o) => o.status === OrderStatus.READY),
  };
  return ok(res, { board, total: orders.length });
});

export const getAdminOrders = catchAsync(async (req: Request, res: Response) => {
  const { page, limit, offset } = getPagination(req.query);
  const { status, type, from, to } = req.query as Record<string, string>;
  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (type) where.type = type;
  if (from || to) {
    where.createdAt = {} as Record<symbol, Date>;
    if (from) (where.createdAt as Record<symbol, Date>)[Op.gte] = new Date(from);
    if (to) (where.createdAt as Record<symbol, Date>)[Op.lte] = new Date(to);
  }
  const { rows, count } = await Order.findAndCountAll({
    where,
    include: ORDER_INCLUDE,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
    distinct: true,
  });
  return ok(res, paginate(rows, page, limit, count));
});

/* ---------- Staff: update status ---------- */

const STATUS_MESSAGES: Record<string, string> = {
  accepted: 'Your order has been accepted ☕',
  preparing: 'Your order is being prepared',
  ready: 'Your order is ready for pickup!',
  completed: 'Order completed. Enjoy!',
  cancelled: 'Your order was cancelled',
};

export const updateOrderStatus = catchAsync(async (req: Request, res: Response) => {
  const { status: nextStatus } = req.body as { status: OrderStatus };
  const order = await Order.findByPk(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');

  if (!canTransition(order.status, nextStatus)) {
    throw ApiError.badRequest(`Cannot move order from ${order.status} to ${nextStatus}`);
  }

  await sequelize.transaction(async (transaction) => {
    order.status = nextStatus;
    if (nextStatus === OrderStatus.ACCEPTED) {
      order.acceptedAt = new Date();
      order.staffId = req.user!.id;
    } else if (nextStatus === OrderStatus.READY) {
      order.readyAt = new Date();
    } else if (nextStatus === OrderStatus.COMPLETED) {
      order.completedAt = new Date();
      if (order.paymentMethod === PaymentMethod.COD) order.paymentStatus = PaymentStatus.PAID;
      // Earn loyalty for the customer (staff never earn - customers only here).
      const customer = await User.findByPk(order.customerId, { transaction });
      if (customer && customer.role === UserRole.CUSTOMER) {
        await earnFromOrder(customer, order, order.loyaltyMultiplier, transaction);
      }
      // Free the table.
      if (order.tableId) await Table.update({ isOccupied: false }, { where: { id: order.tableId }, transaction });
    } else if (nextStatus === OrderStatus.CANCELLED) {
      order.cancelledAt = new Date();
      // Refund redeemed loyalty points.
      if (order.loyaltyPointsUsed > 0) {
        const { grantBonus } = await import('../services/loyalty.service');
        await grantBonus(order.customerId, order.loyaltyPointsUsed, `Refund for cancelled order ${order.orderNumber}`);
      }
    }
    await order.save({ transaction });
  });

  // Recompute queue when an order leaves the active set.
  if (nextStatus === OrderStatus.COMPLETED || nextStatus === OrderStatus.CANCELLED) {
    await removeFromQueue(order);
  } else {
    await recomputeQueue();
  }

  const payload = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    queuePosition: order.queuePosition,
    estimatedReadyAt: order.estimatedReadyAt,
  };
  socketEmit.orderStatusUpdate(order.customerId, order.id, payload);

  // Push notification mirror.
  const msg = STATUS_MESSAGES[nextStatus];
  if (msg) {
    await notifyUser(order.customerId, {
      title: `Order ${order.orderNumber}`,
      body: msg,
      type: 'order_update',
      data: { orderId: order.id, status: order.status },
    }).catch((e) => logger.warn('[order] notify failed', (e as Error).message));
  }

  const full = await Order.findByPk(order.id, { include: ORDER_INCLUDE });
  return ok(res, full, 'Order status updated');
});
