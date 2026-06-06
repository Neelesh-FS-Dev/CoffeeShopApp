import crypto from 'crypto';
import Razorpay from 'razorpay';
import { config } from '../config';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';

let instance: Razorpay | null = null;
function getRazorpay(): Razorpay | null {
  if (instance) return instance;
  if (config.razorpay.keyId && config.razorpay.secret) {
    instance = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.secret });
  }
  return instance;
}

export interface RazorpayOrderResult {
  id: string;
  amount: number; // in paise
  currency: string;
  keyId: string;
}

/* Creates a Razorpay order for the given rupee amount. Razorpay works in the
 * smallest currency unit (paise), so we multiply by 100. */
export async function createRazorpayOrder(
  amountRupees: number,
  receipt: string
): Promise<RazorpayOrderResult> {
  const rp = getRazorpay();
  const amountPaise = Math.round(amountRupees * 100);

  if (!rp) {
    // Dev fallback so the order flow is testable without real keys.
    logger.warn('[razorpay] keys missing - returning mock order');
    return {
      id: `order_mock_${Date.now()}`,
      amount: amountPaise,
      currency: 'INR',
      keyId: config.razorpay.keyId || 'rzp_test_mock',
    };
  }

  const order = await rp.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    payment_capture: true,
  });

  return {
    id: order.id,
    amount: Number(order.amount),
    currency: order.currency,
    keyId: config.razorpay.keyId,
  };
}

/* Verifies the HMAC SHA256 signature Razorpay sends back after checkout. */
export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = params;

  if (!config.razorpay.secret) {
    // In dev/mock mode accept payments that carry the mock prefix.
    return razorpayOrderId.startsWith('order_mock_');
  }

  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expected = crypto
    .createHmac('sha256', config.razorpay.secret)
    .update(body)
    .digest('hex');

  // timing-safe compare
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(razorpaySignature));
  } catch {
    return false;
  }
}

export async function refundPayment(razorpayPaymentId: string, amountRupees?: number) {
  const rp = getRazorpay();
  if (!rp) {
    logger.warn('[razorpay] keys missing - returning mock refund');
    return { id: `rfnd_mock_${Date.now()}`, amount: amountRupees ? Math.round(amountRupees * 100) : 0 };
  }
  try {
    const refund = await rp.payments.refund(razorpayPaymentId, {
      amount: amountRupees ? Math.round(amountRupees * 100) : undefined,
    });
    return refund;
  } catch (err) {
    logger.error('[razorpay] refund failed', (err as Error).message);
    throw ApiError.internal('Refund failed');
  }
}
