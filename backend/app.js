//require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { webhook } = require("./controllers/paymentController");

const app = express();

// Middlewares
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
  })
);

// Razorpay signs the raw request body, so this route must be registered
// before express.json().
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  webhook
);
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.send("API is running...");
});

// Health check (used by CI tests and Render)
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Routes
const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

const productRoutes = require("./routes/productRoutes");
app.use("/api/products", productRoutes);

const orderRoutes = require("./routes/orderRoutes");
app.use("/api/orders", orderRoutes);

const paymentRoutes = require("./routes/paymentRoutes");
app.use("/api/payments", paymentRoutes);

module.exports = app;