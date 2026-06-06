import { Router } from 'express';
import {
  sendOtpHandler,
  verifyOtpHandler,
  staffLoginHandler,
  refreshHandler,
  logoutHandler,
  meHandler,
  sendOtpSchema,
  verifyOtpSchema,
  staffLoginSchema,
  refreshSchema,
} from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { otpLimiter, authLimiter } from '../middleware/rateLimit';

const router = Router();

router.post('/send-otp', otpLimiter, validate(sendOtpSchema), sendOtpHandler);
router.post('/verify-otp', authLimiter, validate(verifyOtpSchema), verifyOtpHandler);
router.post('/staff-login', authLimiter, validate(staffLoginSchema), staffLoginHandler);
router.post('/refresh-token', validate(refreshSchema), refreshHandler);
router.post('/logout', authenticate, logoutHandler);
router.get('/me', authenticate, meHandler);

export default router;
