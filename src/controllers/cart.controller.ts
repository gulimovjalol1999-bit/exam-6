import { Response, NextFunction } from 'express';
import { Cart, CartItem, Product } from '../models';
import { AuthRequest } from '../types';
import { AppError, sendSuccess } from '../utils/response';

const getOrCreateCart = async (userId: string): Promise<Cart> => {
  const [cart] = await Cart.findOrCreate({ where: { userId } });
  return cart;
};

// ─── GET /cart ───────────────────────────────────────────────────────────────
export const getCart = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const cart = await getOrCreateCart(req.user!.id);

    const cartWithItems = await Cart.findByPk(cart.id, {
      include: [
        {
          model: CartItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'title', 'price', 'images', 'stock', 'isActive'],
            },
          ],
        },
      ],
    });

    // Calculate totals
    const items = (cartWithItems as any).items || [];
    const subtotal = items.reduce((sum: number, item: any) => {
      return sum + Number(item.product?.price || 0) * item.quantity;
    }, 0);

    sendSuccess(res, {
      cart: cartWithItems,
      summary: {
        itemCount: items.length,
        totalQuantity: items.reduce((sum: number, i: any) => sum + i.quantity, 0),
        subtotal: parseFloat(subtotal.toFixed(2)),
      },
    }, 'Cart retrieved');
  } catch (err) {
    next(err);
  }
};

// ─── POST /cart/items ────────────────────────────────────────────────────────
export const addToCart = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId, quantity = 1 } = req.body;

    const product = await Product.findOne({ where: { id: productId, isActive: true } });
    if (!product) throw new AppError('Product not found', 404);
    if (product.stock < quantity) {
      throw new AppError(`Only ${product.stock} units available in stock`, 400);
    }

    const cart = await getOrCreateCart(req.user!.id);

    const [item, created] = await CartItem.findOrCreate({
      where: { cartId: cart.id, productId },
      defaults: { cartId: cart.id, productId, quantity, priceSnapshot: product.price },
    });

    if (!created) {
      const newQty = item.quantity + quantity;
      if (newQty > product.stock) {
        throw new AppError(`Cannot add more — only ${product.stock} units in stock`, 400);
      }
      await item.update({ quantity: newQty, priceSnapshot: product.price });
    }

    sendSuccess(res, item, created ? 'Item added to cart' : 'Cart item updated');
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /cart/items/:itemId ───────────────────────────────────────────────
export const updateCartItem = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { quantity } = req.body;
    const { itemId } = req.params;

    const cart = await getOrCreateCart(req.user!.id);
    const item = await CartItem.findOne({ where: { id: itemId, cartId: cart.id } });
    if (!item) throw new AppError('Cart item not found', 404);

    const product = await Product.findByPk(item.productId);
    if (!product) throw new AppError('Product no longer available', 404);

    if (quantity > product.stock) {
      throw new AppError(`Only ${product.stock} units available`, 400);
    }

    await item.update({ quantity, priceSnapshot: product.price });
    sendSuccess(res, item, 'Cart item updated');
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /cart/items/:itemId ──────────────────────────────────────────────
export const removeFromCart = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const cart = await getOrCreateCart(req.user!.id);
    const item = await CartItem.findOne({ where: { id: req.params.itemId, cartId: cart.id } });
    if (!item) throw new AppError('Cart item not found', 404);

    await item.destroy();
    sendSuccess(res, null, 'Item removed from cart');
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /cart ─────────────────────────────────────────────────────────────
export const clearCart = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const cart = await getOrCreateCart(req.user!.id);
    await CartItem.destroy({ where: { cartId: cart.id } });
    sendSuccess(res, null, 'Cart cleared');
  } catch (err) {
    next(err);
  }
};
