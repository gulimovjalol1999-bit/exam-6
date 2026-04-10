import { Router } from 'express';
import {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller';
import { authenticate, adminOnly } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createCategorySchema,
  updateCategorySchema,
  uuidParamSchema,
} from '../validators';

const router = Router();

// Public
router.get('/', getAllCategories);
router.get('/:id', validate(uuidParamSchema), getCategoryById);

// Admin only
router.post('/', authenticate, adminOnly, validate(createCategorySchema), createCategory);
router.patch('/:id', authenticate, adminOnly, validate(updateCategorySchema), updateCategory);
router.delete('/:id', authenticate, adminOnly, validate(uuidParamSchema), deleteCategory);

export default router;
