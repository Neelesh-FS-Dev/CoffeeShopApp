import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  uploadAvatar,
  addAddress,
  deleteAddress,
  updateProfileSchema,
  addressSchema,
} from '../controllers/user.controller';
import { listFavourites, toggleFavourite } from '../controllers/favourite.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';

const router = Router();

router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, validate(updateProfileSchema), updateProfile);
router.post('/profile/avatar', authenticate, upload.single('image'), uploadAvatar);
router.post('/profile/addresses', authenticate, validate(addressSchema), addAddress);
router.delete('/profile/addresses/:addressId', authenticate, deleteAddress);

router.get('/favourites', authenticate, listFavourites);
router.post('/favourites/:productId/toggle', authenticate, toggleFavourite);

export default router;
