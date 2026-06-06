import { Router } from 'express';
import authRoutes from './auth.routes';
import productRoutes from './product.routes';
import orderRoutes from './order.routes';
import paymentRoutes from './payment.routes';
import bookingRoutes from './booking.routes';
import loyaltyRoutes from './loyalty.routes';
import couponRoutes from './coupon.routes';
import reviewRoutes from './review.routes';
import tableRoutes from './table.routes';
import userRoutes from './user.routes';
import notificationRoutes from './notification.routes';
import adminRoutes from './admin.routes';

const router = Router();

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

router.use('/auth', authRoutes);
// The remaining route groups define their own full paths (e.g. /products,
// /admin/...), so they all mount at the api root.
router.use('/', productRoutes);
router.use('/', orderRoutes);
router.use('/', paymentRoutes);
router.use('/', bookingRoutes);
router.use('/', loyaltyRoutes);
router.use('/', couponRoutes);
router.use('/', reviewRoutes);
router.use('/', tableRoutes);
router.use('/', userRoutes);
router.use('/', notificationRoutes);
router.use('/', adminRoutes);

export default router;
