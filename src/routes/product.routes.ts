import { Router } from 'express';
import {
  getAllProducts,
  getProductById,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
  getFeaturedProducts,
} from '../controllers/product.controller';
import { authenticate, adminOnly } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createProductSchema,
  updateProductSchema,
  uuidParamSchema,
} from '../validators';

const router = Router();

// Public
router.get('/', getAllProducts);
router.get('/featured', getFeaturedProducts);
router.get('/slug/:slug', getProductBySlug);
router.get('/:id', validate(uuidParamSchema), getProductById);

// Admin only
router.post('/', authenticate, adminOnly, validate(createProductSchema), createProduct);
router.patch('/:id', authenticate, adminOnly, validate(updateProductSchema), updateProduct);
router.delete('/:id', authenticate, adminOnly, validate(uuidParamSchema), deleteProduct);

export default router;
