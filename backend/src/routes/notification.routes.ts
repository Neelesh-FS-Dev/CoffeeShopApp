import { Router } from 'express';
import {
  registerDeviceToken,
  removeDeviceToken,
  listNotifications,
  markRead,
  markAllRead,
  registerTokenSchema,
} from '../controllers/notification.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.post('/notifications/register-token', authenticate, validate(registerTokenSchema), registerDeviceToken);
router.delete('/notifications/token/:token', authenticate, removeDeviceToken);
router.get('/notifications', authenticate, listNotifications);
router.patch('/notifications/:id/read', authenticate, markRead);
router.patch('/notifications/read-all', authenticate, markAllRead);

export default router;
