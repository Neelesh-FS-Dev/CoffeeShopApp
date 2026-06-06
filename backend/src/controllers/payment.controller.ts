import { Request, Response } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync';
import { ok } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { Order, Payment } from '../models';
import { PaymentMethod, PaymentStatus, OrderStatus, UserRole } from '../types';
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  refundPayment,
} from '../services/payment.service';
import { socketEmit } from '../services/socket.service';
import { logger } from '../config/logger';

export const createPaymentSchema = z.object({
  body: z.object({ orderId: z.string().uuid() }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().uuid(),
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  }),
});

/* Creates a Razorpay order for an already-placed order and returns the
 * checkout parameters the mobile SDK needs. */
export const createPayment = catchAsync(async (req: Request, res: Response) => {
  const order = await Order.findByPk(req.body.orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (order.customerId !== req.user!.id) throw ApiError.forbidden();
  if (order.paymentMethod !== PaymentMethod.RAZORPAY) {
    throw ApiError.badRequest('This order is not a Razorpay order');
  }
  if (order.paymentStatus === PaymentStatus.PAID) {
    throw ApiError.badRequest('Order is already paid');
  }
  if (order.total <= 0) throw ApiError.badRequest('Nothing to pay');

  const rpOrder = await createRazorpayOrder(order.total, order.orderNumber);

  await Payment.create({
    orderId: order.id,
    method: PaymentMethod.RAZORPAY,
    status: PaymentStatus.PENDING,
    amount: order.total,
    currency: rpOrder.currency,
    razorpayOrderId: rpOrder.id,
  });

  return ok(
    res,
    {
      orderId: order.id,
      razorpayOrderId: rpOrder.id,
      amount: rpOrder.amount,
      currency: rpOrder.currency,
      keyId: rpOrder.keyId,
    },
    'Razorpay order created'
  );
});

/* Verifies the signature returned by the Razorpay checkout SDK and marks the
 * order paid. */
export const verifyPayment = catchAsync(async (req: Request, res: Response) => {
  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

  const valid = verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature });

  const payment = await Payment.findOne({ where: { orderId, razorpayOrderId } });
  const order = await Order.findByPk(orderId);
  if (!order || !payment) throw ApiError.notFound('Payment record not found');
  if (order.customerId !== req.user!.id) throw ApiError.forbidden();

  if (!valid) {
    payment.status = PaymentStatus.FAILED;
    payment.failureReason = 'Signature verification failed';
    await payment.save();
    order.paymentStatus = PaymentStatus.FAILED;
    await order.save();
    throw ApiError.badRequest('Payment verification failed');
  }

  payment.status = PaymentStatus.PAID;
  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignature = razorpaySignature;
  await payment.save();

  order.paymentStatus = PaymentStatus.PAID;
  await order.save();

  socketEmit.orderStatusUpdate(order.customerId, order.id, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
  });

  logger.info(`[payment] order ${order.orderNumber} paid via Razorpay`);
  return ok(res, { orderId: order.id, paymentStatus: order.paymentStatus }, 'Payment verified');
});

/* Admin-initiated refund. */
export const refund = catchAsync(async (req: Request, res: Response) => {
  if (req.user!.role !== UserRole.ADMIN) throw ApiError.forbidden();
  const order = await Order.findByPk(req.params.orderId);
  if (!order) throw ApiError.notFound('Order not found');

  const payment = await Payment.findOne({
    where: { orderId: order.id, status: PaymentStatus.PAID, method: PaymentMethod.RAZORPAY },
  });
  if (!payment || !payment.razorpayPaymentId) {
    throw ApiError.badRequest('No captured Razorpay payment to refund');
  }

  const result = await refundPayment(payment.razorpayPaymentId, order.total);

  payment.status = PaymentStatus.REFUNDED;
  payment.refundId = (result as { id?: string }).id ?? null;
  payment.refundedAmount = order.total;
  await payment.save();

  order.paymentStatus = PaymentStatus.REFUNDED;
  if (order.status !== OrderStatus.COMPLETED) {
    order.status = OrderStatus.CANCELLED;
    order.cancelledAt = new Date();
  }
  await order.save();

  socketEmit.orderStatusUpdate(order.customerId, order.id, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
  });

  return ok(res, { orderId: order.id, refundId: payment.refundId }, 'Refund processed');
});
