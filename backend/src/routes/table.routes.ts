import { Router } from 'express';
import {
  listTables,
  createTable,
  regenerateQr,
  deleteTable,
  scanTable,
  attachOrderToTable,
  createTableSchema,
  scanTableSchema,
} from '../controllers/table.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

// Admin table management + QR generation
router.get('/admin/tables', authenticate, authorize(UserRole.ADMIN, UserRole.STAFF), listTables);
router.post('/admin/tables', authenticate, authorize(UserRole.ADMIN), validate(createTableSchema), createTable);
router.post('/admin/tables/:id/regenerate-qr', authenticate, authorize(UserRole.ADMIN), regenerateQr);
router.delete('/admin/tables/:id', authenticate, authorize(UserRole.ADMIN), deleteTable);

// QR scan (customer for dine-in, staff to attach)
router.post('/tables/scan', authenticate, validate(scanTableSchema), scanTable);
router.post(
  '/staff/orders/:orderId/attach-table',
  authenticate,
  authorize(UserRole.STAFF, UserRole.ADMIN),
  validate(scanTableSchema),
  attachOrderToTable
);

export default router;
