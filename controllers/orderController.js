// placeOrder function likho (ye protected route hoga — login zaroori):
// Request body se items[] aur address lo
// Har item ke liye DB me check karo stock available hai ya nahi
// Agar kisi bhi item ka stock kam hai → error return karo
// Sab valid ho toh: Product.stock ko deduct karo (stock -= qty)
// totalAmount calculate karo (price × qty sum)
// Order document create karo (paymentMethod: "COD", status: "Placed")
// Important (data integrity): Ideally MongoDB transaction use karo (mongoose session) 
// taaki stock deduct aur order create dono ek saath succeed/fail
//  ho — abhi practice project hai toh simple sequential bhi chalega,
//  but comment daal do "TODO: use transaction in production"

const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const { protect } = require("../middleware/authMiddleware");

// Custom error taaki sahi status code bhej sakein
class OrderError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const REQUIRED_ADDRESS_FIELDS = [
  "fullName",
  "phone",
  "addressLine",
  "city",
  "pincode",
];

// POST /api/orders   (protected)
const placeOrder = async (req, res) => {
  const { items, address } = req.body;

  // ---- 1. Basic validation ----
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Cart is empty" });
  }

  if (!address || REQUIRED_ADDRESS_FIELDS.some((f) => !address[f]?.trim())) {
    return res.status(400).json({ message: "Complete address is required" });
  }

  // Duplicate productId ko merge karo + qty/id validate karo
  const qtyByProduct = new Map();
  for (const item of items) {
    const qty = Number(item.qty);
    if (!mongoose.isValidObjectId(item.productId) || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: "Invalid cart item" });
    }
    const id = String(item.productId);
    qtyByProduct.set(id, (qtyByProduct.get(id) || 0) + qty);
  }

  // ---- 2. Transaction: stock deduct + order create ----
  const session = await mongoose.startSession();

  try {
    let order;

    await session.withTransaction(async () => {
      let totalAmount = 0;
      const orderItems = [];

      for (const [productId, qty] of qtyByProduct) {
        // Atomic: stock >= qty ho tabhi deduct hoga
        const product = await Product.findOneAndUpdate(
          { _id: productId, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { returnDocument: "after", session }
        );

        if (!product) {
          const exists = await Product.findById(productId).session(session);
          throw new OrderError(
            exists
              ? `Not enough stock for "${exists.name}" (available: ${exists.stock})`
              : "A product in your cart no longer exists",
            exists ? 409 : 404
          );
        }

        totalAmount += product.price * qty;
        orderItems.push({
          product: product._id,
          name: product.name,
          price: product.price, // DB wala price
          qty,
        });
      }

      const [created] = await Order.create(
        [
          {
            invoiceNumber: Order.generateInvoiceNumber(),
            user: req.user._id,
            items: orderItems,
            address,
            totalAmount,
            paymentMethod: "COD",
            status: "Placed",
          },
        ],
        { session }
      );
      order = created;
    });

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof OrderError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Place order error:", error.message);
    res.status(500).json({ message: "Could not place order" });
  } finally {
    session.endSession();
  }
};

// GET /api/orders/my   (protected)
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({
      createdAt: -1,
    });
    res.json(orders);
  } catch (error) {
    console.error("Get my orders error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/orders/:id   (protected, sirf owner ko)
// Invoice page isi endpoint se data lega
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ message: "Order not found" });
    }

    // user bhi filter me hai, toh dusre ka order dikhega hi nahi
    const order = await Order.findOne({ _id: id, user: req.user._id });
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json(order);
  } catch (error) {
    console.error("Get order error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/orders/:id/cancel   (protected)
const cancelOrder = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: "Order not found" });
  }

  const session = await mongoose.startSession();

  try {
    let cancelledOrder;

    await session.withTransaction(async () => {
      // Atomic: status "Placed" ho tabhi "Cancelled" hoga
      const order = await Order.findOneAndUpdate(
        { _id: id, user: req.user._id, status: "Placed" },
        { status: "Cancelled", cancelledAt: new Date() },
        { returnDocument: "after", session }
      );

      if (!order) {
        const existing = await Order.findOne({
          _id: id,
          user: req.user._id,
        }).session(session);

        throw new OrderError(
          existing ? "Order is already cancelled" : "Order not found",
          existing ? 409 : 404
        );
      }

      // Har item ka stock wapas add karo
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product },
          { $inc: { stock: item.qty } },
          { session }
        );
      }

      cancelledOrder = order;
    });

    res.json(cancelledOrder);
  } catch (error) {
    if (error instanceof OrderError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Cancel order error:", error.message);
    res.status(500).json({ message: "Could not cancel order" });
  } finally {
    session.endSession();
  }
};

module.exports = { placeOrder, getMyOrders, getOrderById, cancelOrder };

