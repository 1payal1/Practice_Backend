const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");

const REQUIRED_ADDRESS_FIELDS = [
  "fullName",
  "phone",
  "addressLine",
  "city",
  "pincode",
];

class OrderError extends Error {
  constructor(message, statusCode = 400, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const validateAddress = (address) => {
  if (
    !address ||
    REQUIRED_ADDRESS_FIELDS.some((field) => !address[field]?.trim())
  ) {
    throw new OrderError("Complete address is required");
  }

  return Object.fromEntries(
    Object.entries(address).map(([key, value]) => [
      key,
      typeof value === "string" ? value.trim() : value,
    ])
  );
};

const normalizeItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new OrderError("Cart is empty");
  }

  const qtyByProduct = new Map();
  for (const item of items) {
    const qty = Number(item.qty);
    if (
      !mongoose.isValidObjectId(item.productId) ||
      !Number.isInteger(qty) ||
      qty < 1
    ) {
      throw new OrderError("Invalid cart item");
    }

    const productId = String(item.productId);
    qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + qty);
  }

  return qtyByProduct;
};

const buildCartSnapshot = async (items) => {
  const qtyByProduct = normalizeItems(items);
  const productIds = [...qtyByProduct.keys()];
  const products = await Product.find({ _id: { $in: productIds } });
  const productsById = new Map(
    products.map((product) => [String(product._id), product])
  );

  const snapshotItems = [];
  let totalAmount = 0;

  for (const [productId, qty] of qtyByProduct) {
    const product = productsById.get(productId);
    if (!product) {
      throw new OrderError(
        "A product in your cart no longer exists",
        404,
        "PRODUCT_NOT_FOUND"
      );
    }
    if (product.stock < qty) {
      throw new OrderError(
        `Not enough stock for "${product.name}" (available: ${product.stock})`,
        409,
        "STOCK_UNAVAILABLE"
      );
    }

    snapshotItems.push({
      product: product._id,
      name: product.name,
      price: product.price,
      qty,
    });
    totalAmount += product.price * qty;
  }

  return { items: snapshotItems, totalAmount };
};

const createOrderInTransaction = async ({
  userId,
  items,
  address,
  paymentMethod,
  paymentDetails,
  session,
}) => {
  let totalAmount = 0;
  const orderItems = [];

  for (const item of items) {
    const product = await Product.findOneAndUpdate(
      {
        _id: item.product,
        stock: { $gte: item.qty },
      },
      { $inc: { stock: -item.qty } },
      { returnDocument: "after", session }
    );

    if (!product) {
      const exists = await Product.findById(item.product).session(session);
      throw new OrderError(
        exists
          ? `Not enough stock for "${exists.name}" (available: ${exists.stock})`
          : "A product in your cart no longer exists",
        exists ? 409 : 404,
        exists ? "STOCK_UNAVAILABLE" : "PRODUCT_NOT_FOUND"
      );
    }

    const price = item.price ?? product.price;
    const name = item.name ?? product.name;
    totalAmount += price * item.qty;
    orderItems.push({
      product: product._id,
      name,
      price,
      qty: item.qty,
    });
  }

  const [created] = await Order.create(
    [
      {
        invoiceNumber: Order.generateInvoiceNumber(),
        user: userId,
        items: orderItems,
        address,
        totalAmount,
        paymentMethod,
        paymentStatus: paymentMethod === "COD" ? "Pending" : "Paid",
        status: "Placed",
        ...paymentDetails,
      },
    ],
    { session }
  );

  return created;
};

module.exports = {
  OrderError,
  validateAddress,
  normalizeItems,
  buildCartSnapshot,
  createOrderInTransaction,
};
