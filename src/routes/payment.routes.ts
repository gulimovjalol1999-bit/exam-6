import { Router } from 'express';
import {
  processPayment,
  getPaymentByOrder,
  getAllPayments,
  refundPayment,
} from '../controllers/payment.controller';
import { authenticate, adminOnly } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { processPaymentSchema, uuidParamSchema } from '../validators';

const router = Router();

router.use(authenticate);

// User routes
router.post('/process', validate(processPaymentSchema), processPayment);
router.get('/order/:orderId', validate(uuidParamSchema), getPaymentByOrder);

// Admin routes
router.get('/admin/all', adminOnly, getAllPayments);
router.post('/admin/:id/refund', adminOnly, validate(uuidParamSchema), refundPayment);

export default router;
