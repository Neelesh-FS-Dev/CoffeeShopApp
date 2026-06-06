import { Router } from 'express';
import {
  listProducts,
  getProduct,
  listCategories,
  createProduct,
  updateProduct,
  deleteProduct,
  setAvailability,
  uploadProductImage,
  createCategory,
  updateCategory,
  deleteCategory,
  createProductSchema,
  updateProductSchema,
  availabilitySchema,
  categorySchema,
} from '../controllers/product.controller';
import { authenticate, authorize, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { upload } from '../middleware/upload';
import { UserRole } from '../types';

const router = Router();

/* Public catalogue (optionalAuth so favourites are flagged when logged in). */
router.get('/products', optionalAuth, listProducts);
router.get('/products/:id', optionalAuth, getProduct);
router.get('/categories', listCategories);

/* Admin category management */
router.post('/admin/categories', authenticate, authorize(UserRole.ADMIN), validate(categorySchema), createCategory);
router.put('/admin/categories/:id', authenticate, authorize(UserRole.ADMIN), validate(categorySchema), updateCategory);
router.delete('/admin/categories/:id', authenticate, authorize(UserRole.ADMIN), deleteCategory);

/* Admin product management */
router.post('/admin/products', authenticate, authorize(UserRole.ADMIN), validate(createProductSchema), createProduct);
router.put('/admin/products/:id', authenticate, authorize(UserRole.ADMIN), validate(updateProductSchema), updateProduct);
router.delete('/admin/products/:id', authenticate, authorize(UserRole.ADMIN), deleteProduct);
router.post(
  '/admin/products/upload-image',
  authenticate,
  authorize(UserRole.ADMIN),
  upload.single('image'),
  uploadProductImage
);

/* Availability toggle - admin OR staff (barista marks item unavailable). */
router.patch(
  '/admin/products/:id/availability',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.STAFF),
  validate(availabilitySchema),
  setAvailability
);

export default router;
