import { Router } from 'express';
import {
  validateCouponHandler,
  listCoupons,
  createCoupon,
  deleteCoupon,
  validateCouponSchema,
  createCouponSchema,
} from '../controllers/coupon.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

router.post('/coupons/validate', authenticate, validate(validateCouponSchema), validateCouponHandler);
router.get('/admin/coupons', authenticate, authorize(UserRole.ADMIN), listCoupons);
router.post('/admin/coupons', authenticate, authorize(UserRole.ADMIN), validate(createCouponSchema), createCoupon);
router.delete('/admin/coupons/:id', authenticate, authorize(UserRole.ADMIN), deleteCoupon);

export default router;
