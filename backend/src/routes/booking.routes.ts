import { Router } from 'express';
import {
  getAvailability,
  createBooking,
  getMyBookings,
  getAdminBookings,
  updateBooking,
  createBookingSchema,
  updateBookingSchema,
} from '../controllers/booking.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

router.get('/bookings/availability', authenticate, getAvailability);
router.post('/bookings', authenticate, authorize(UserRole.CUSTOMER), validate(createBookingSchema), createBooking);
router.get('/bookings/my-bookings', authenticate, authorize(UserRole.CUSTOMER), getMyBookings);

router.get('/admin/bookings', authenticate, authorize(UserRole.ADMIN, UserRole.STAFF), getAdminBookings);
router.patch(
  '/admin/bookings/:id',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.STAFF),
  validate(updateBookingSchema),
  updateBooking
);

export default router;
