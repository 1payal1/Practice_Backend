// fields: user (ref), items [{product, qty, price}], address, totalAmount, paymentMethod, status, createdAt

const mongoose = require("mongoose");
const crypto = require("crypto");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const ORDER_STATUS = ["Placed", "Cancelled","Delivered"];

const orderSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: (v) => v.length > 0,
    },
    address: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      addressLine: { type: String, required: true },
      city: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ["COD", "RAZORPAY"],
      default: "COD",
    },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "RefundPending", "Refunded"],
      default: "Pending",
    },
    providerOrderId: { type: String, default: null },
    providerPaymentId: { type: String, default: null },
    providerRefundId: { type: String, default: null },
    status: { type: String, enum: ORDER_STATUS, default: "Placed" },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// "My Orders" query tez karne ke liye (user ke orders, newest first)
orderSchema.index({ user: 1, createdAt: -1 });

// Invoice number generator: INV-2026-A1B2C3D4
orderSchema.statics.generateInvoiceNumber = function () {
  const year = new Date().getFullYear();
  const random = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `INV-${year}-${random}`;
};

module.exports = mongoose.model("Order", orderSchema);