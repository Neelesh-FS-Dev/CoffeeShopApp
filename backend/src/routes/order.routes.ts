import { Router } from 'express';
import {
  createOrder,
  getMyOrders,
  getOrder,
  reorder,
  getLiveOrders,
  getAdminOrders,
  updateOrderStatus,
  createOrderSchema,
  updateStatusSchema,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

// Customer
router.post('/orders', authenticate, authorize(UserRole.CUSTOMER), validate(createOrderSchema), createOrder);
router.get('/orders/my-orders', authenticate, authorize(UserRole.CUSTOMER), getMyOrders);
router.post('/orders/:id/reorder', authenticate, authorize(UserRole.CUSTOMER), reorder);

// Staff
router.get('/staff/orders/live', authenticate, authorize(UserRole.STAFF, UserRole.ADMIN), getLiveOrders);
router.patch(
  '/staff/orders/:id/status',
  authenticate,
  authorize(UserRole.STAFF, UserRole.ADMIN),
  validate(updateStatusSchema),
  updateOrderStatus
);

// Admin
router.get('/admin/orders', authenticate, authorize(UserRole.ADMIN), getAdminOrders);

// Shared single-order read (auth checked in controller) - keep last so it
// doesn't shadow the more specific paths above.
router.get('/orders/:id', authenticate, getOrder);

export default router;
