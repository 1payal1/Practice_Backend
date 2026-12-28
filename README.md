# MyShop: MERN E-Commerce App
[![CI](https://github.com/1payal1/Practice_Backend/actions/workflows/ci.yml/badge.svg)](https://github.com/1payal1/Practice_Backend/actions/workflows/ci.yml)

A full-stack e-commerce web app built with the MERN stack. Users can sign up, browse products, manage a cart, pay with Cash on Delivery or Razorpay, and cancel orders. Stock is deducted safely on order and restored on cancellation.

> Built as a practice project to learn full-stack development, REST API design, and a proper Git workflow (feature branches + pull requests).

## Features

- **Authentication:** sign up and login with JWT, bcrypt password hashing, protected routes
- **Online payment:** Razorpay checkout with server-side signature verification and webhooks
- **Products page:** product grid with images, price, and live stock status
- **Cart:** add, remove, change quantity, persisted in localStorage, quantity capped by stock
- **Checkout:** manual delivery address entry with Cash on Delivery or Razorpay
- **Order placement:** stock is deducted from the database when an order is placed
- **My Orders:** order history with status, items, address, and total
- **Order cancellation:** cancelled orders restore stock
- **Invoice numbers:** auto-generated for every order
- **Responsive UI:** built with Material UI (MUI)

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, Axios, Redux Toolkit, Material UI |
| Backend | Node.js, Express |
| Database | MongoDB (Mongoose) |
| Auth | JWT, bcryptjs |

## Project Structure

```
.
├── backend/
│   ├── config/         # database connection
│   ├── controllers/    # auth, product, order, payment logic
│   ├── middleware/     # JWT auth middleware
│   ├── models/         # User, Product, Order, PaymentIntent schemas
│   ├── routes/         # API routes
│   ├── services/       # shared order and Razorpay services
│   ├── seed.js         # sample product data
│   └── server.js
└── frontend/
    ├── public/products/    # product images
    └── src/
        ├── api/            # axios instance
        ├── components/     # Navbar, ProductCard, ProtectedRoute
        ├── store/          # Redux auth and cart state
        ├── pages/          # Login, Signup, Products, Cart, Checkout, Orders
        └── theme.js        # MUI theme
```

## Getting Started

### Prerequisites

- Node.js (v20 or later)
- A MongoDB Atlas cluster (free M0 tier works)

> **Why Atlas?** Order placement uses MongoDB transactions, which need a replica set. Atlas clusters are replica sets by default. A plain standalone local MongoDB will fail with `Transaction numbers are only allowed on a replica set`.

### 1. Clone the repository

```bash
git clone https://github.com/1payal1/Practice_Backend.git
cd Practice_Backend
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=4000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=any_long_random_string
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
FRONTEND_URL=http://localhost:5173
```

Load sample products and start the server:

```bash
npm run seed
npm run dev
```

The API runs at `http://localhost:4000`.

In the Razorpay dashboard, configure a webhook pointing to:

```text
http://localhost:4000/api/payments/webhook
```

Enable the `payment.captured` and `payment.failed` events. For production,
replace the localhost URL with your deployed backend URL.

### 3. Frontend setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:4000/api
```

Start the app:

```bash
npm run dev
```

The app runs at `http://localhost:5173`.

## Testing

Run the backend baseline tests from the backend directory:

```bash
npm test
```

The tests cover the health endpoint, authentication controllers and middleware,
product loading, order placement, stock deduction, ownership checks,
cancellation, invoice availability, Razorpay order creation, payment
verification, webhooks, and refund handling.

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | No | Create an account |
| POST | `/api/auth/login` | No | Login and receive a JWT |
| GET | `/api/products` | No | List all products |
| POST | `/api/orders` | Yes | Place an order (COD) |
| POST | `/api/payments/create-order` | Yes | Create a Razorpay payment order |
| POST | `/api/payments/verify` | Yes | Verify payment and create the order |
| POST | `/api/payments/webhook` | No | Receive Razorpay payment webhooks |
| GET | `/api/orders/my` | Yes | List the logged-in user's orders |
| GET | `/api/orders/:id` | Yes | Get one order (owner only) |
| PATCH | `/api/orders/:id/cancel` | Yes | Cancel an order and restore stock |

Protected routes expect the header `Authorization: Bearer <token>`.

## Design Decisions

- **Atomic stock deduction:** each item is updated with a conditional query (`stock >= qty`), so two simultaneous orders cannot oversell a product.
- **Transactions:** stock updates and order creation run in one MongoDB transaction. If any item is out of stock, everything rolls back.
- **Server-side pricing:** prices are always read from the database, never trusted from the client.
- **Razorpay verification:** checkout signatures and provider payment details are verified on the backend before an order is created.
- **Webhook-driven confirmation:** `payment.captured` and `payment.failed` events are signed and processed idempotently.
- **Refund handling:** cancelling a paid Razorpay order initiates a refund and records pending/refunded payment status.
- **Safe cancellation:** the status check and update happen in a single atomic query, so cancelling twice cannot restore stock twice.
- **Price snapshot in orders:** item name and price are stored inside each order, so later product price changes do not alter past orders.
- **Privacy on orders:** a user requesting someone else's order gets a `404`, which avoids revealing that the order exists.

## Planned Improvements

- Product search and filters
- Admin panel for managing products
- Deployment

## Author

**Payal**
