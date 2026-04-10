import { User } from './User';
import { Category } from './Category';
import { Product } from './Product';
import { Cart, CartItem } from './Cart';
import { Order, OrderItem } from './Order';
import { Payment } from './Payment';

// ─── User ↔ Cart (1:1) ───────────────────────────────────────────────────────
User.hasOne(Cart, { foreignKey: 'userId', as: 'cart', onDelete: 'CASCADE' });
Cart.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// ─── Cart ↔ CartItem (1:N) ───────────────────────────────────────────────────
Cart.hasMany(CartItem, { foreignKey: 'cartId', as: 'items', onDelete: 'CASCADE' });
CartItem.belongsTo(Cart, { foreignKey: 'cartId', as: 'cart' });

// ─── Product ↔ CartItem (1:N) ────────────────────────────────────────────────
Product.hasMany(CartItem, { foreignKey: 'productId', as: 'cartItems' });
CartItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// ─── Category ↔ Product (1:N) ────────────────────────────────────────────────
Category.hasMany(Product, { foreignKey: 'categoryId', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });

// ─── User ↔ Order (1:N) ──────────────────────────────────────────────────────
User.hasMany(Order, { foreignKey: 'userId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// ─── Order ↔ OrderItem (1:N) ─────────────────────────────────────────────────
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items', onDelete: 'CASCADE' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// ─── Product ↔ OrderItem (1:N) ───────────────────────────────────────────────
Product.hasMany(OrderItem, { foreignKey: 'productId', as: 'orderItems' });
OrderItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// ─── Order ↔ Payment (1:1) ───────────────────────────────────────────────────
Order.hasOne(Payment, { foreignKey: 'orderId', as: 'payment' });
Payment.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// ─── User ↔ Payment (1:N) ────────────────────────────────────────────────────
User.hasMany(Payment, { foreignKey: 'userId', as: 'payments' });
Payment.belongsTo(User, { foreignKey: 'userId', as: 'user' });

export {
  User,
  Category,
  Product,
  Cart,
  CartItem,
  Order,
  OrderItem,
  Payment,
};
