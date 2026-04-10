# 🛒 E-Commerce REST API

Production-ready backend for a full-featured e-commerce application built with **Node.js**, **Express.js**, **PostgreSQL**, **Sequelize ORM**, and **TypeScript**.

---

## 📁 Project Structure

```
ecommerce-backend/
├── src/
│   ├── config/
│   │   ├── database.ts          # Sequelize connection & sync
│   │   └── env.ts               # Typed environment config
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── user.controller.ts
│   │   ├── category.controller.ts
│   │   ├── product.controller.ts
│   │   ├── cart.controller.ts
│   │   ├── order.controller.ts
│   │   └── payment.controller.ts
│   ├── middleware/
│   │   ├── auth.ts              # JWT authenticate + RBAC authorize
│   │   ├── validate.ts          # Zod schema validation
│   │   ├── errorHandler.ts      # Global error + 404 handler
│   │   └── rateLimiter.ts       # express-rate-limit presets
│   ├── models/
│   │   ├── index.ts             # Associations hub
│   │   ├── User.ts
│   │   ├── Category.ts
│   │   ├── Product.ts
│   │   ├── Cart.ts              # Cart + CartItem
│   │   ├── Order.ts             # Order + OrderItem
│   │   └── Payment.ts
│   ├── routes/
│   │   ├── index.ts             # Master router + /health
│   │   ├── auth.routes.ts
│   │   ├── user.routes.ts
│   │   ├── category.routes.ts
│   │   ├── product.routes.ts
│   │   ├── cart.routes.ts
│   │   ├── order.routes.ts
│   │   └── payment.routes.ts
│   ├── types/
│   │   └── index.ts             # Enums, interfaces, augmented Request
│   ├── utils/
│   │   ├── jwt.ts               # signAccessToken, signRefreshToken, verify*
│   │   ├── logger.ts            # Winston (file + console)
│   │   ├── pagination.ts        # parsePagination, buildPaginatedResult
│   │   └── response.ts          # AppError, sendSuccess, sendCreated, sendError
│   ├── validators/
│   │   └── index.ts             # All Zod schemas
│   ├── app.ts                   # Express app (middleware stack)
│   └── index.ts                 # Server bootstrap + graceful shutdown
├── logs/                        # Auto-created by Winston
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

---

## 🚀 Quick Start

```bash
# 1. Clone & install
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your PostgreSQL credentials and JWT secrets

# 3. Create the database
createdb ecommerce_db

# 4. Start development server (auto-sync models)
npm run dev

# 5. Build for production
npm run build && npm start
```

---

## 🗄️ Database Schema & Relationships

```
users ──────────────────── 1:1 ── carts
  │                                  │
  │                               1:N ── cart_items ── N:1 ── products
  │                                                               │
  └── 1:N ── orders ────── 1:N ── order_items ── N:1 ────────────┘
                │
                └── 1:1 ── payments

categories ── 1:N ── products
```

---

## 🔐 Authentication Flow

```
POST /api/v1/auth/register  →  returns { accessToken, refreshToken, user }
POST /api/v1/auth/login     →  returns { accessToken, refreshToken, user }
POST /api/v1/auth/refresh   →  body: { refreshToken } → new token pair
POST /api/v1/auth/logout    →  invalidates refresh token in DB
GET  /api/v1/auth/me        →  returns current user profile
```

**Authorization header format:**
```
Authorization: Bearer <accessToken>
```

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/register` | No | Register new user |
| POST | `/api/v1/auth/login` | No | Login |
| POST | `/api/v1/auth/refresh` | No | Refresh tokens |
| POST | `/api/v1/auth/logout` | User | Logout |
| GET | `/api/v1/auth/me` | User | Get current user |

### Users
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/users/profile` | User | Get own profile |
| PATCH | `/api/v1/users/profile` | User | Update own profile |
| GET | `/api/v1/users/admin/users` | Admin | Get all users (paginated) |
| GET | `/api/v1/users/admin/users/:id` | Admin | Get user by ID |
| DELETE | `/api/v1/users/admin/users/:id` | Admin | Deactivate user |

### Categories
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/categories` | No | List categories |
| GET | `/api/v1/categories/:id` | No | Get category |
| POST | `/api/v1/categories` | Admin | Create category |
| PATCH | `/api/v1/categories/:id` | Admin | Update category |
| DELETE | `/api/v1/categories/:id` | Admin | Delete category |

### Products
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/products` | No | List products (paginated + filtered) |
| GET | `/api/v1/products/featured` | No | Featured products |
| GET | `/api/v1/products/:id` | No | Get product by ID |
| GET | `/api/v1/products/slug/:slug` | No | Get product by slug |
| POST | `/api/v1/products` | Admin | Create product |
| PATCH | `/api/v1/products/:id` | Admin | Update product |
| DELETE | `/api/v1/products/:id` | Admin | Soft-delete product |

**Product query parameters:**
```
GET /api/v1/products?page=1&limit=12&search=shoe&category=<uuid>&minPrice=10&maxPrice=200&inStock=true&sortBy=price&sortOrder=ASC
```

### Cart
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/cart` | User | Get cart with totals |
| POST | `/api/v1/cart/items` | User | Add item |
| PATCH | `/api/v1/cart/items/:itemId` | User | Update quantity |
| DELETE | `/api/v1/cart/items/:itemId` | User | Remove item |
| DELETE | `/api/v1/cart` | User | Clear entire cart |

### Orders
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/orders` | User | Create order from cart |
| GET | `/api/v1/orders` | User | Get my orders |
| GET | `/api/v1/orders/:id` | User | Get order detail |
| GET | `/api/v1/orders/admin/all` | Admin | All orders |
| PATCH | `/api/v1/orders/admin/:id/status` | Admin | Update order status |

**Order status flow:** `pending → paid → shipped → delivered`

### Payments
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/payments/process` | User | Process payment |
| GET | `/api/v1/payments/order/:orderId` | User | Get payment for order |
| GET | `/api/v1/payments/admin/all` | Admin | All payments |
| POST | `/api/v1/payments/admin/:id/refund` | Admin | Refund payment |

---

## 📦 Sample API Responses

### POST /api/v1/auth/register — 201 Created
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "username": "johndoe",
      "email": "john@example.com",
      "role": "user",
      "firstName": "John",
      "lastName": "Doe",
      "isActive": true,
      "createdAt": "2024-01-15T10:30:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### GET /api/v1/products?page=1&limit=2 — 200 OK
```json
{
  "success": true,
  "message": "Products retrieved",
  "data": {
    "data": [
      {
        "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "title": "Premium Running Shoes",
        "slug": "premium-running-shoes-1705312200000",
        "description": "High-performance running shoes for all terrains.",
        "price": "89.99",
        "comparePrice": "119.99",
        "stock": 45,
        "images": [
          "https://cdn.example.com/shoes-1.jpg",
          "https://cdn.example.com/shoes-2.jpg"
        ],
        "sku": "RUN-001-BLK",
        "isFeatured": true,
        "isActive": true,
        "rating": "4.50",
        "reviewCount": 128,
        "category": {
          "id": "cat-uuid-here",
          "name": "Footwear",
          "slug": "footwear"
        },
        "createdAt": "2024-01-15T10:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 48,
      "page": 1,
      "limit": 2,
      "totalPages": 24,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```

### POST /api/v1/orders — 201 Created
```json
{
  "success": true,
  "message": "Order placed successfully",
  "data": {
    "id": "order-uuid",
    "orderNumber": "ORD-M5XK3J-A1B2",
    "status": "pending",
    "subtotal": "179.98",
    "tax": "18.00",
    "shippingCost": "0.00",
    "total": "197.98",
    "shippingAddress": {
      "street": "123 Main St",
      "city": "New York",
      "state": "NY",
      "country": "US",
      "zipCode": "10001"
    },
    "items": [
      {
        "id": "item-uuid",
        "quantity": 2,
        "unitPrice": "89.99",
        "totalPrice": "179.98",
        "productSnapshot": {
          "id": "product-uuid",
          "title": "Premium Running Shoes",
          "price": "89.99"
        }
      }
    ],
    "createdAt": "2024-01-15T12:00:00.000Z"
  }
}
```

### POST /api/v1/payments/process — 200 OK (success)
```json
{
  "success": true,
  "message": "Payment processed successfully",
  "data": {
    "payment": {
      "id": "payment-uuid",
      "orderId": "order-uuid",
      "amount": "197.98",
      "currency": "USD",
      "method": "credit_card",
      "status": "completed",
      "transactionId": "TXN-A1B2C3D4E5F6G7H8",
      "paidAt": "2024-01-15T12:01:00.000Z"
    },
    "order": {
      "id": "order-uuid",
      "orderNumber": "ORD-M5XK3J-A1B2",
      "status": "paid"
    }
  }
}
```

### 422 Validation Error
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "body.email", "message": "Invalid email address" },
    { "field": "body.password", "message": "Password must be at least 8 characters" }
  ]
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Access token required"
}
```

---

## 🔒 Security Features

- **Helmet** — sets 11 security-related HTTP headers
- **CORS** — configurable origin whitelist
- **Rate limiting** — global (100/15min), auth endpoints (10/15min)
- **bcrypt** — password hashing with configurable salt rounds (default: 12)
- **JWT** — short-lived access tokens (15m) + rotating refresh tokens (7d)
- **Refresh token rotation** — stored in DB, invalidated on logout
- **Input validation** — Zod schemas on every mutating endpoint
- **Soft deletes** — users and products deactivated, not destroyed

---

## 🧪 Test Cards (Simulated Gateway)

| Card Number | Result |
|-------------|--------|
| Any valid 16-digit | 95% success rate |
| `0000000000000000` | Always fails (declined) |

---

## 📊 Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | App environment |
| `PORT` | `5000` | HTTP port |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_NAME` | `ecommerce_db` | Database name |
| `JWT_ACCESS_SECRET` | — | **Required** — min 32 chars |
| `JWT_REFRESH_SECRET` | — | **Required** — min 32 chars |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token TTL |
| `BCRYPT_SALT_ROUNDS` | `12` | bcrypt cost factor |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed origin |
