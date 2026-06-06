import { Router } from 'express';
import { createReview, getProductReviews, createReviewSchema } from '../controllers/review.controller';
import { authenticate, authorize, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

router.post('/reviews', authenticate, authorize(UserRole.CUSTOMER), validate(createReviewSchema), createReview);
router.get('/reviews/product/:productId', optionalAuth, getProductReviews);

export default router;
