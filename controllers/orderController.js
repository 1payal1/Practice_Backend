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

module.exports = { placeOrder };

