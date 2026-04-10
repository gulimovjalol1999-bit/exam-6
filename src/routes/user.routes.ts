import { Router } from 'express';
import {
  getProfile,
  updateProfile,
  getAllUsers,
  getUserById,
  deleteUser,
} from '../controllers/user.controller';
import { authenticate, adminOnly } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { updateProfileSchema, uuidParamSchema } from '../validators';

const router = Router();

// User routes (authenticated)
router.get('/profile', authenticate, getProfile);
router.patch('/profile', authenticate, validate(updateProfileSchema), updateProfile);

// Admin routes
router.get('/admin/users', authenticate, adminOnly, getAllUsers);
router.get('/admin/users/:id', authenticate, adminOnly, validate(uuidParamSchema), getUserById);
router.delete('/admin/users/:id', authenticate, adminOnly, validate(uuidParamSchema), deleteUser);

export default router;
