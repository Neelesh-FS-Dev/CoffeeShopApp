import { Router } from 'express';
import {
  dashboardSummary,
  revenueAnalytics,
  topProducts,
  peakHours,
  customerInsights,
  listStaff,
  createStaff,
  updateStaff,
  deleteStaff,
  listShifts,
  createShift,
  deleteShift,
  broadcast,
  dailySummary,
  createStaffSchema,
  shiftSchema,
  broadcastSchema,
} from '../controllers/admin.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();
const admin = [authenticate, authorize(UserRole.ADMIN)];
const staffOrAdmin = [authenticate, authorize(UserRole.ADMIN, UserRole.STAFF)];

// Dashboard + analytics
router.get('/admin/dashboard', ...admin, dashboardSummary);
router.get('/admin/analytics/revenue', ...admin, revenueAnalytics);
router.get('/admin/analytics/top-products', ...admin, topProducts);
router.get('/admin/analytics/peak-hours', ...admin, peakHours);
router.get('/admin/analytics/customers', ...admin, customerInsights);

// Staff daily summary (also visible to staff)
router.get('/staff/summary/daily', ...staffOrAdmin, dailySummary);

// Staff management
router.get('/admin/staff', ...admin, listStaff);
router.post('/admin/staff', ...admin, validate(createStaffSchema), createStaff);
router.put('/admin/staff/:id', ...admin, updateStaff);
router.delete('/admin/staff/:id', ...admin, deleteStaff);

// Shifts
router.get('/admin/shifts', ...admin, listShifts);
router.post('/admin/shifts', ...admin, validate(shiftSchema), createShift);
router.delete('/admin/shifts/:id', ...admin, deleteShift);

// Broadcast push
router.post('/admin/broadcast', ...admin, validate(broadcastSchema), broadcast);

export default router;
