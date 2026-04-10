import { z } from 'zod';
import { OrderStatus, UserRole } from '../types';
import { PaymentMethod } from '../models/Payment';

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const registerSchema = z.object({
  body: z.object({
    username: z
      .string()
      .min(3, 'Username must be at least 3 characters')
      .max(50)
      .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers and underscores'),
    email: z.string().email('Invalid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/(?=.*[A-Z])/, 'Password must contain at least one uppercase letter')
      .regex(/(?=.*[0-9])/, 'Password must contain at least one number'),
    firstName: z.string().max(100).optional(),
    lastName: z.string().max(100).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

// ─── User ─────────────────────────────────────────────────────────────────────

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().max(100).optional(),
    lastName: z.string().max(100).optional(),
    phone: z.string().max(20).optional(),
    avatar: z.string().url().optional(),
    address: z
      .object({
        street: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        country: z.string().optional(),
        zipCode: z.string().optional(),
      })
      .optional(),
  }),
});

// ─── Category ────────────────────────────────────────────────────────────────

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    description: z.string().optional(),
    imageUrl: z.string().url().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    description: z.string().optional(),
    imageUrl: z.string().url().optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({ id: z.string().uuid() }),
});

// ─── Product ─────────────────────────────────────────────────────────────────

export const createProductSchema = z.object({
  body: z.object({
    title: z.string().min(2).max(200),
    description: z.string().min(10),
    price: z.number().positive('Price must be positive'),
    comparePrice: z.number().positive().optional(),
    categoryId: z.string().uuid('Invalid category ID'),
    stock: z.number().int().min(0).optional(),
    images: z.array(z.string().url()).optional(),
    sku: z.string().max(100).optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const updateProductSchema = z.object({
  body: z.object({
    title: z.string().min(2).max(200).optional(),
    description: z.string().min(10).optional(),
    price: z.number().positive().optional(),
    comparePrice: z.number().positive().optional(),
    categoryId: z.string().uuid().optional(),
    stock: z.number().int().min(0).optional(),
    images: z.array(z.string().url()).optional(),
    sku: z.string().max(100).optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({ id: z.string().uuid() }),
});

// ─── Cart ─────────────────────────────────────────────────────────────────────

export const addToCartSchema = z.object({
  body: z.object({
    productId: z.string().uuid('Invalid product ID'),
    quantity: z.number().int().min(1, 'Quantity must be at least 1').default(1),
  }),
});

export const updateCartItemSchema = z.object({
  body: z.object({
    quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  }),
  params: z.object({ itemId: z.string().uuid() }),
});

// ─── Order ────────────────────────────────────────────────────────────────────

export const createOrderSchema = z.object({
  body: z.object({
    shippingAddress: z.object({
      street: z.string().min(1),
      city: z.string().min(1),
      state: z.string().min(1),
      country: z.string().min(1),
      zipCode: z.string().min(1),
    }),
    notes: z.string().max(500).optional(),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(OrderStatus),
  }),
  params: z.object({ id: z.string().uuid() }),
});

// ─── Payment ─────────────────────────────────────────────────────────────────

export const processPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().uuid('Invalid order ID'),
    method: z.nativeEnum(PaymentMethod),
    cardDetails: z
      .object({
        cardNumber: z.string().length(16).optional(),
        expiryMonth: z.number().int().min(1).max(12).optional(),
        expiryYear: z.number().int().optional(),
        cvv: z.string().length(3).optional(),
        cardHolder: z.string().optional(),
      })
      .optional(),
  }),
});

// ─── Common ───────────────────────────────────────────────────────────────────

export const uuidParamSchema = z.object({
  params: z.object({ id: z.string().uuid('Invalid ID format') }),
});
