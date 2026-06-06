import { Router } from 'express';
import { getBalance, getHistory, redeemPoints, redeemSchema } from '../controllers/loyalty.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

router.get('/loyalty/balance', authenticate, authorize(UserRole.CUSTOMER), getBalance);
router.get('/loyalty/history', authenticate, authorize(UserRole.CUSTOMER), getHistory);
router.post('/loyalty/redeem', authenticate, authorize(UserRole.CUSTOMER), validate(redeemSchema), redeemPoints);

export default router;
