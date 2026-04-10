import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Payment } from '../models/Payment';
import { Order } from '../models/Order';
import { AuthRequest, OrderStatus, PaymentStatus } from '../types';
import { AppError, sendSuccess } from '../utils/response';
import { logger } from '../utils/logger';
 
// ─── Simulated payment gateway ───────────────────────────────────────────────
const simulatePaymentGateway = async (
  amount: number,
  method: string,
  cardDetails?: any
): Promise<{ success: boolean; transactionId: string; failureReason?: string }> => {
  await new Promise((resolve) => setTimeout(resolve, 300));
 
  if (cardDetails?.cardNumber && cardDetails.cardNumber === '0000000000000000') {
    return { success: false, transactionId: '', failureReason: 'Card declined by issuer' };
  }
 
  const isSuccess = Math.random() > 0.05;
  if (!isSuccess) {
    return { success: false, transactionId: '', failureReason: 'Payment processor error' };
  }
 
  return {
    success: true,
    transactionId: `TXN-${uuidv4().replace(/-/g, '').toUpperCase().slice(0, 16)}`,
  };
};
 
// ─── POST /payments/process ──────────────────────────────────────────────────
export const processPayment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { orderId, method, cardDetails } = req.body;
    const userId = req.user!.id;
 
    const order = await Order.findOne({ where: { id: orderId, userId } });
    if (!order) throw new AppError('Order not found', 404);
 
    if (order.status !== OrderStatus.PENDING) {
      throw new AppError(`Order is already ${order.status}. Cannot process payment.`, 400);
    }
 
    const existingPayment = await Payment.findOne({
      where: { orderId, status: PaymentStatus.COMPLETED },
    });
    if (existingPayment) throw new AppError('Order has already been paid', 409);
 
    const payment = await Payment.create({
      orderId,
      userId,
      amount: order.total,
      method,
      status: PaymentStatus.PENDING,
    });
 
    const gatewayResult = await simulatePaymentGateway(
      Number(order.total),
      method,
      cardDetails
    );
 
    if (gatewayResult.success) {
      const gatewaySuccess: Record<string, unknown> = {
        success: gatewayResult.success,
        transactionId: gatewayResult.transactionId,
        processedAt: new Date().toISOString(),
      };
 
      await payment.update({
        status: PaymentStatus.COMPLETED,
        transactionId: gatewayResult.transactionId,
        paidAt: new Date(),
        gatewayResponse: gatewaySuccess as object,
      });
 
      await order.update({ status: OrderStatus.PAID });
 
      logger.info(
        `Payment successful: ${gatewayResult.transactionId} for order ${order.orderNumber}`
      );
 
      sendSuccess(
        res,
        {
          payment,
          order: { id: order.id, orderNumber: order.orderNumber, status: order.status },
        },
        'Payment processed successfully'
      );
    } else {
      const gatewayFailure: Record<string, unknown> = {
        success: gatewayResult.success,
        failureReason: gatewayResult.failureReason,
        processedAt: new Date().toISOString(),
      };
 
      await payment.update({
        status: PaymentStatus.FAILED,
        failureReason: gatewayResult.failureReason,
        gatewayResponse: gatewayFailure as object,
      });
 
      logger.warn(
        `Payment failed for order ${order.orderNumber}: ${gatewayResult.failureReason}`
      );
 
      res.status(402).json({
        success: false,
        message: 'Payment failed',
        data: {
          payment,
          reason: gatewayResult.failureReason,
        },
      });
    }
  } catch (err) {
    next(err);
  }
};
 
// ─── GET /payments/order/:orderId ────────────────────────────────────────────
export const getPaymentByOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.orderId, userId: req.user!.id },
    });
    if (!order) throw new AppError('Order not found', 404);
 
    const payment = await Payment.findOne({ where: { orderId: req.params.orderId } });
    if (!payment) throw new AppError('No payment record found for this order', 404);
 
    sendSuccess(res, payment, 'Payment retrieved');
  } catch (err) {
    next(err);
  }
};
 
// ─── GET /admin/payments ─────────────────────────────────────────────────────
export const getAllPayments = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const payments = await Payment.findAll({
      order: [['createdAt', 'DESC']],
    });
    sendSuccess(res, payments, 'Payments retrieved');
  } catch (err) {
    next(err);
  }
};
 
// ─── POST /admin/payments/:id/refund ─────────────────────────────────────────
export const refundPayment = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const payment = await Payment.findByPk(req.params.id);
    if (!payment) throw new AppError('Payment not found', 404);
 
    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new AppError('Only completed payments can be refunded', 400);
    }
 
    await payment.update({ status: PaymentStatus.REFUNDED });
 
    const order = await Order.findByPk(payment.orderId);
    if (order) await order.update({ status: OrderStatus.CANCELLED });
 
    logger.info(`Payment refunded: ${payment.transactionId}`);
    sendSuccess(res, payment, 'Payment refunded successfully');
  } catch (err) {
    next(err);
  }
};






// import { Response, NextFunction } from 'express';
// import { v4 as uuidv4 } from 'uuid';
// import { Payment } from '../models/Payment';
// import { Order } from '../models/Order';
// import { AuthRequest, OrderStatus, PaymentStatus } from '../types';
// import { AppError, sendSuccess, sendCreated } from '../utils/response';
// import { logger } from '../utils/logger';

// // ─── Simulated payment gateway ───────────────────────────────────────────────
// const simulatePaymentGateway = async (
//   amount: number,
//   method: string,
//   cardDetails?: any
// ): Promise<{ success: boolean; transactionId: string; failureReason?: string }> => {
//   // Simulate network latency
//   await new Promise((resolve) => setTimeout(resolve, 300));

//   // Simulate card validation (test card: 4242424242424242 always succeeds)
//   if (cardDetails?.cardNumber && cardDetails.cardNumber === '0000000000000000') {
//     return { success: false, transactionId: '', failureReason: 'Card declined by issuer' };
//   }

//   // 95% success rate simulation
//   const isSuccess = Math.random() > 0.05;
//   if (!isSuccess) {
//     return { success: false, transactionId: '', failureReason: 'Payment processor error' };
//   }

//   return {
//     success: true,
//     transactionId: `TXN-${uuidv4().replace(/-/g, '').toUpperCase().slice(0, 16)}`,
//   };
// };

// // ─── POST /payments/process ──────────────────────────────────────────────────
// export const processPayment = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const { orderId, method, cardDetails } = req.body;
//     const userId = req.user!.id;

//     const order = await Order.findOne({ where: { id: orderId, userId } });
//     if (!order) throw new AppError('Order not found', 404);

//     if (order.status !== OrderStatus.PENDING) {
//       throw new AppError(`Order is already ${order.status}. Cannot process payment.`, 400);
//     }

//     // Check for existing successful payment
//     const existingPayment = await Payment.findOne({
//       where: { orderId, status: PaymentStatus.COMPLETED },
//     });
//     if (existingPayment) throw new AppError('Order has already been paid', 409);

//     // Create pending payment record
//     const payment = await Payment.create({
//       orderId,
//       userId,
//       amount: order.total,
//       method,
//       status: PaymentStatus.PENDING,
//     });

//     // Call simulated gateway
//     const gatewayResult = await simulatePaymentGateway(
//       Number(order.total),
//       method,
//       cardDetails
//     );

//     if (gatewayResult.success) {
//       await payment.update({
//         status: PaymentStatus.COMPLETED,
//         transactionId: gatewayResult.transactionId,
//         paidAt: new Date(),
//         gatewayResponse: { ...gatewayResult, processedAt: new Date().toISOString() },
//       });

//       // Update order status to PAID
//       await order.update({ status: OrderStatus.PAID });

//       logger.info(
//         `Payment successful: ${gatewayResult.transactionId} for order ${order.orderNumber}`
//       );

//       sendSuccess(
//         res,
//         {
//           payment,
//           order: { id: order.id, orderNumber: order.orderNumber, status: order.status },
//         },
//         'Payment processed successfully'
//       );
//     } else {
//       await payment.update({
//         status: PaymentStatus.FAILED,
//         failureReason: gatewayResult.failureReason,
//         gatewayResponse: { ...gatewayResult, processedAt: new Date().toISOString() },
//       });

//       logger.warn(
//         `Payment failed for order ${order.orderNumber}: ${gatewayResult.failureReason}`
//       );

//       res.status(402).json({
//         success: false,
//         message: 'Payment failed',
//         data: {
//           payment,
//           reason: gatewayResult.failureReason,
//         },
//       });
//     }
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── GET /payments/order/:orderId ────────────────────────────────────────────
// export const getPaymentByOrder = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const order = await Order.findOne({
//       where: { id: req.params.orderId, userId: req.user!.id },
//     });
//     if (!order) throw new AppError('Order not found', 404);

//     const payment = await Payment.findOne({ where: { orderId: req.params.orderId } });
//     if (!payment) throw new AppError('No payment record found for this order', 404);

//     sendSuccess(res, payment, 'Payment retrieved');
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── GET /admin/payments ─────────────────────────────────────────────────────
// export const getAllPayments = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const payments = await Payment.findAll({
//       order: [['createdAt', 'DESC']],
//     });
//     sendSuccess(res, payments, 'Payments retrieved');
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── POST /admin/payments/:id/refund ─────────────────────────────────────────
// export const refundPayment = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const payment = await Payment.findByPk(req.params.id);
//     if (!payment) throw new AppError('Payment not found', 404);

//     if (payment.status !== PaymentStatus.COMPLETED) {
//       throw new AppError('Only completed payments can be refunded', 400);
//     }

//     await payment.update({ status: PaymentStatus.REFUNDED });

//     const order = await Order.findByPk(payment.orderId);
//     if (order) await order.update({ status: OrderStatus.CANCELLED });

//     logger.info(`Payment refunded: ${payment.transactionId}`);
//     sendSuccess(res, payment, 'Payment refunded successfully');
//   } catch (err) {
//     next(err);
//   }
// };
