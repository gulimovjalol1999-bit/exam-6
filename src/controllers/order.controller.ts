import { Response, NextFunction } from 'express';
import { sequelize } from '../config/database';
import { Order, OrderItem, Cart, CartItem, Product, User } from '../models';
import { AuthRequest, OrderStatus } from '../types';
import { AppError, sendSuccess, sendCreated } from '../utils/response';
import { parsePagination, buildPaginatedResult } from '../utils/pagination';
import { logger } from '../utils/logger';
 
const ORDER_INCLUDE: object[] = [
  {
    model: OrderItem,
    as: 'items',
    include: [{ model: Product, as: 'product', attributes: ['id', 'title', 'images'] }],
  },
];
 
// ─── POST /orders ────────────────────────────────────────────────────────────
export const createOrder = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const transaction = await sequelize.transaction();
  try {
    const { shippingAddress, notes } = req.body;
    const userId = req.user!.id;
 
    // Get user's cart with items
    const cart = await Cart.findOne({
      where: { userId },
      include: [
        {
          model: CartItem,
          as: 'items',
          include: [{ model: Product, as: 'product' }],
        },
      ],
    });
 
    const items: any[] = (cart as any)?.items || [];
    if (!cart || items.length === 0) {
      throw new AppError('Your cart is empty', 400);
    }
 
    // Validate stock for all items
    for (const item of items) {
      if (!item.product?.isActive) {
        throw new AppError(`Product "${item.product?.title}" is no longer available`, 400);
      }
      if (item.product.stock < item.quantity) {
        throw new AppError(
          `Insufficient stock for "${item.product.title}". Available: ${item.product.stock}`,
          400
        );
      }
    }
 
    // Calculate totals
    const subtotal = items.reduce(
      (sum: number, item: any) => sum + Number(item.product.price) * item.quantity,
      0
    );
    const tax = parseFloat((subtotal * 0.1).toFixed(2)); // 10% tax
    const shippingCost = subtotal >= 50 ? 0 : 9.99; // Free shipping over $50
    const total = parseFloat((subtotal + tax + shippingCost).toFixed(2));
 
    // Create the order
    const order = await Order.create(
      {
        userId,
        subtotal: parseFloat(subtotal.toFixed(2)),
        tax,
        shippingCost,
        total,
        shippingAddress,
        notes: notes || null,
      },
      { transaction }
    );
 
    // Create order items & deduct stock
    const orderItems = await Promise.all(
      items.map(async (item: any) => {
        const orderItem = await OrderItem.create(
          {
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: Number(item.product.price),
            totalPrice: parseFloat((Number(item.product.price) * item.quantity).toFixed(2)),
            productSnapshot: {
              id: item.product.id,
              title: item.product.title,
              price: item.product.price,
              images: item.product.images,
              sku: item.product.sku,
            },
          },
          { transaction }
        );
 
        // Deduct stock
        await item.product.update(
          { stock: item.product.stock - item.quantity },
          { transaction }
        );
 
        return orderItem;
      })
    );
 
    // Clear the cart
    await CartItem.destroy({ where: { cartId: cart.id }, transaction });
 
    await transaction.commit();
 
    const created = await Order.findByPk(order.id, { include: ORDER_INCLUDE });
    logger.info(`Order created: ${order.orderNumber} by user ${userId}`);
    sendCreated(res, created, 'Order placed successfully');
  } catch (err) {
    await transaction.rollback();
    next(err);
  }
};
 
// ─── GET /orders ─────────────────────────────────────────────────────────────
export const getMyOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const options = parsePagination(req.query as any, 'createdAt');
    const { count, rows } = await Order.findAndCountAll({
      where: { userId: req.user!.id },
      include: ORDER_INCLUDE,
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
      distinct: true,
    });
    sendSuccess(res, buildPaginatedResult(rows, count, options), 'Orders retrieved');
  } catch (err) {
    next(err);
  }
};
 
// ─── GET /orders/:id ─────────────────────────────────────────────────────────
export const getOrderById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await Order.findOne({
      where: { id: req.params.id, userId: req.user!.id },
      include: ORDER_INCLUDE,
    });
    if (!order) throw new AppError('Order not found', 404);
    sendSuccess(res, order, 'Order retrieved');
  } catch (err) {
    next(err);
  }
};
 
// ─── GET /admin/orders ───────────────────────────────────────────────────────
export const getAllOrders = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const options = parsePagination(req.query as any, 'createdAt');
    const where: any = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.userId) where.userId = req.query.userId;
 
    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [
        ...ORDER_INCLUDE,
        { model: User, as: 'user', attributes: ['id', 'email', 'username', 'firstName', 'lastName'] },
      ],
      order: [[options.sortBy, options.sortOrder]],
      limit: options.limit,
      offset: options.offset,
      distinct: true,
    });
    sendSuccess(res, buildPaginatedResult(rows, count, options), 'All orders retrieved');
  } catch (err) {
    next(err);
  }
};
 
// ─── PATCH /admin/orders/:id/status ─────────────────────────────────────────
export const updateOrderStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) throw new AppError('Order not found', 404);
 
    const { status } = req.body;
 
    // Validate status transitions
    const transitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
      [OrderStatus.PAID]: [OrderStatus.SHIPPED],
      [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
      [OrderStatus.DELIVERED]: [],
      [OrderStatus.CANCELLED]: [],
    };
 
    const currentStatus = order.status as OrderStatus;
    if (!currentStatus || !transitions[currentStatus].includes(status)) {
      throw new AppError(
        `Cannot transition order from "${currentStatus}" to "${status}"`,
        400
      );
    }
 
    await order.update({ status });
    logger.info(`Order ${order.orderNumber} status updated to ${status}`);
    sendSuccess(res, order, `Order status updated to ${status}`);
  } catch (err) {
    next(err);
  }
};




// import { Response, NextFunction } from 'express';
// import { sequelize } from '../config/database';
// import { Order, OrderItem, Cart, CartItem, Product, User } from '../models';
// import { AuthRequest, OrderStatus } from '../types';
// import { AppError, sendSuccess, sendCreated } from '../utils/response';
// import { parsePagination, buildPaginatedResult } from '../utils/pagination';
// import { logger } from '../utils/logger';

// const ORDER_INCLUDE = [
//   {
//     model: OrderItem,
//     as: 'items',
//     include: [{ model: Product, as: 'product', attributes: ['id', 'title', 'images'] }],
//   },
// ];

// // ─── POST /orders ────────────────────────────────────────────────────────────
// export const createOrder = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   const transaction = await sequelize.transaction();
//   try {
//     const { shippingAddress, notes } = req.body;
//     const userId = req.user!.id;

//     // Get user's cart with items
//     const cart = await Cart.findOne({
//       where: { userId },
//       include: [
//         {
//           model: CartItem,
//           as: 'items',
//           include: [{ model: Product, as: 'product' }],
//         },
//       ],
//     });

//     const items: any[] = (cart as any)?.items || [];
//     if (!cart || items.length === 0) {
//       throw new AppError('Your cart is empty', 400);
//     }

//     // Validate stock for all items
//     for (const item of items) {
//       if (!item.product?.isActive) {
//         throw new AppError(`Product "${item.product?.title}" is no longer available`, 400);
//       }
//       if (item.product.stock < item.quantity) {
//         throw new AppError(
//           `Insufficient stock for "${item.product.title}". Available: ${item.product.stock}`,
//           400
//         );
//       }
//     }

//     // Calculate totals
//     const subtotal = items.reduce(
//       (sum: number, item: any) => sum + Number(item.product.price) * item.quantity,
//       0
//     );
//     const tax = parseFloat((subtotal * 0.1).toFixed(2)); // 10% tax
//     const shippingCost = subtotal >= 50 ? 0 : 9.99; // Free shipping over $50
//     const total = parseFloat((subtotal + tax + shippingCost).toFixed(2));

//     // Create the order
//     const order = await Order.create(
//       {
//         userId,
//         subtotal: parseFloat(subtotal.toFixed(2)),
//         tax,
//         shippingCost,
//         total,
//         shippingAddress,
//         notes: notes || null,
//       },
//       { transaction }
//     );

//     // Create order items & deduct stock
//     const orderItems = await Promise.all(
//       items.map(async (item: any) => {
//         const orderItem = await OrderItem.create(
//           {
//             orderId: order.id,
//             productId: item.productId,
//             quantity: item.quantity,
//             unitPrice: Number(item.product.price),
//             totalPrice: parseFloat((Number(item.product.price) * item.quantity).toFixed(2)),
//             productSnapshot: {
//               id: item.product.id,
//               title: item.product.title,
//               price: item.product.price,
//               images: item.product.images,
//               sku: item.product.sku,
//             },
//           },
//           { transaction }
//         );

//         // Deduct stock
//         await item.product.update(
//           { stock: item.product.stock - item.quantity },
//           { transaction }
//         );

//         return orderItem;
//       })
//     );

//     // Clear the cart
//     await CartItem.destroy({ where: { cartId: cart.id }, transaction });

//     await transaction.commit();

//     const created = await Order.findByPk(order.id, { include: ORDER_INCLUDE });
//     logger.info(`Order created: ${order.orderNumber} by user ${userId}`);
//     sendCreated(res, created, 'Order placed successfully');
//   } catch (err) {
//     await transaction.rollback();
//     next(err);
//   }
// };

// // ─── GET /orders ─────────────────────────────────────────────────────────────
// export const getMyOrders = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const options = parsePagination(req.query as any, 'createdAt');
//     const { count, rows } = await Order.findAndCountAll({
//       where: { userId: req.user!.id },
//       include: ORDER_INCLUDE,
//       order: [[options.sortBy, options.sortOrder]],
//       limit: options.limit,
//       offset: options.offset,
//       distinct: true,
//     });
//     sendSuccess(res, buildPaginatedResult(rows, count, options), 'Orders retrieved');
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── GET /orders/:id ─────────────────────────────────────────────────────────
// export const getOrderById = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const order = await Order.findOne({
//       where: { id: req.params.id, userId: req.user!.id },
//       include: ORDER_INCLUDE,
//     });
//     if (!order) throw new AppError('Order not found', 404);
//     sendSuccess(res, order, 'Order retrieved');
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── GET /admin/orders ───────────────────────────────────────────────────────
// export const getAllOrders = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const options = parsePagination(req.query as any, 'createdAt');
//     const where: any = {};
//     if (req.query.status) where.status = req.query.status;
//     if (req.query.userId) where.userId = req.query.userId;

//     const { count, rows } = await Order.findAndCountAll({
//       where,
//       include: [
//         ...ORDER_INCLUDE,
//         { model: User, as: 'user', attributes: ['id', 'email', 'username', 'firstName', 'lastName'] },
//       ],
//       order: [[options.sortBy, options.sortOrder]],
//       limit: options.limit,
//       offset: options.offset,
//       distinct: true,
//     });
//     sendSuccess(res, buildPaginatedResult(rows, count, options), 'All orders retrieved');
//   } catch (err) {
//     next(err);
//   }
// };

// // ─── PATCH /admin/orders/:id/status ─────────────────────────────────────────
// export const updateOrderStatus = async (
//   req: AuthRequest,
//   res: Response,
//   next: NextFunction
// ): Promise<void> => {
//   try {
//     const order = await Order.findByPk(req.params.id);
//     if (!order) throw new AppError('Order not found', 404);

//     const { status } = req.body;

//     // Validate status transitions
//     const transitions: Record<OrderStatus, OrderStatus[]> = {
//       [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
//       [OrderStatus.PAID]: [OrderStatus.SHIPPED],
//       [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
//       [OrderStatus.DELIVERED]: [],
//       [OrderStatus.CANCELLED]: [],
//     };

//     if (!transitions[order.status!].includes(status)) {
//       throw new AppError(
//         `Cannot transition order from "${order.status}" to "${status}"`,
//         400
//       );
//     }

//     await order.update({ status });
//     logger.info(`Order ${order.orderNumber} status updated to ${status}`);
//     sendSuccess(res, order, `Order status updated to ${status}`);
//   } catch (err) {
//     next(err);
//   }
// };
