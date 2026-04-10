import { Router } from 'express';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
} from '../controllers/order.controller';
import { authenticate, adminOnly } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createOrderSchema, updateOrderStatusSchema, uuidParamSchema } from '../validators';

const router = Router();

router.use(authenticate);

// User order routes
router.post('/', validate(createOrderSchema), createOrder);
router.get('/', getMyOrders);
router.get('/:id', validate(uuidParamSchema), getOrderById);

// Admin order routes
router.get('/admin/all', adminOnly, getAllOrders);
router.patch('/admin/:id/status', adminOnly, validate(updateOrderStatusSchema), updateOrderStatus);

export default router;
