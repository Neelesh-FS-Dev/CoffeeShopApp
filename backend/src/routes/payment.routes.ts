import { Router } from 'express';
import {
  createPayment,
  verifyPayment,
  refund,
  createPaymentSchema,
  verifyPaymentSchema,
} from '../controllers/payment.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

router.post('/payments/create-order', authenticate, validate(createPaymentSchema), createPayment);
router.post('/payments/verify', authenticate, validate(verifyPaymentSchema), verifyPayment);
router.post('/payments/refund/:orderId', authenticate, authorize(UserRole.ADMIN), refund);

export default router;
