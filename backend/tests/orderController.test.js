jest.mock("../models/Product", () => ({
  findOneAndUpdate: jest.fn(),
  findById: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../models/Order", () => ({
  create: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  generateInvoiceNumber: jest.fn(),
}));
jest.mock("pdfkit", () => jest.fn());

const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const {
  placeOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  downloadInvoice,
} = require("../controllers/orderController");

const PRODUCT_ID = "507f1f77bcf86cd799439011";
const ORDER_ID = "507f191e810c19729de860ea";
const USER_ID = "507f1f77bcf86cd799439012";

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn();
  res.headersSent = false;
  res.end = jest.fn();
  return res;
};

const createSession = () => ({
  withTransaction: jest.fn(async (callback) => callback()),
  endSession: jest.fn(),
});

const validAddress = {
  fullName: "Payal",
  phone: "1234567890",
  addressLine: "1 Main Street",
  city: "Pune",
  pincode: "411001",
};

describe("orderController", () => {
  let session;

  beforeEach(() => {
    jest.clearAllMocks();
    session = createSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("placeOrder merges duplicate items and uses database prices", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        items: [
          { productId: PRODUCT_ID, qty: 1 },
          { productId: PRODUCT_ID, qty: 2 },
        ],
        address: validAddress,
      },
    };
    const res = createResponse();
    const product = {
      _id: PRODUCT_ID,
      name: "Mouse",
      price: 499,
      stock: 22,
    };
    const createdOrder = { _id: ORDER_ID, totalAmount: 1497 };

    Product.findOneAndUpdate.mockResolvedValue(product);
    Order.generateInvoiceNumber.mockReturnValue("INV-2026-TEST");
    Order.create.mockResolvedValue([createdOrder]);

    await placeOrder(req, res);

    expect(Product.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: PRODUCT_ID, stock: { $gte: 3 } },
      { $inc: { stock: -3 } },
      { returnDocument: "after", session }
    );
    expect(Order.create).toHaveBeenCalledWith(
      [
        {
          invoiceNumber: "INV-2026-TEST",
          user: USER_ID,
          items: [
            {
              product: PRODUCT_ID,
              name: "Mouse",
              price: 499,
              qty: 3,
            },
          ],
          address: validAddress,
          totalAmount: 1497,
          paymentMethod: "COD",
          paymentStatus: "Pending",
          status: "Placed",
        },
      ],
      { session }
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(createdOrder);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test("placeOrder rejects insufficient stock without creating an order", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        items: [{ productId: PRODUCT_ID, qty: 4 }],
        address: validAddress,
      },
    };
    const res = createResponse();

    Product.findOneAndUpdate.mockResolvedValue(null);
    Product.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue({
        name: "Mouse",
        stock: 2,
      }),
    });

    await placeOrder(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Not enough stock for "Mouse" (available: 2)',
    });
    expect(Order.create).not.toHaveBeenCalled();
  });

  test("placeOrder rejects an empty cart", async () => {
    const req = {
      user: { _id: USER_ID },
      body: { items: [], address: validAddress },
    };
    const res = createResponse();

    await placeOrder(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Cart is empty" });
    expect(mongoose.startSession).not.toHaveBeenCalled();
  });

  test("getMyOrders returns only the current user's orders", async () => {
    const req = { user: { _id: USER_ID } };
    const res = createResponse();
    const orders = [{ _id: ORDER_ID }];
    const sort = jest.fn().mockResolvedValue(orders);

    Order.find.mockReturnValue({ sort });

    await getMyOrders(req, res);

    expect(Order.find).toHaveBeenCalledWith({ user: USER_ID });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(res.json).toHaveBeenCalledWith(orders);
  });

  test("getOrderById includes the user in the ownership query", async () => {
    const req = {
      params: { id: ORDER_ID },
      user: { _id: USER_ID },
    };
    const res = createResponse();
    const order = { _id: ORDER_ID, user: USER_ID };
    Order.findOne.mockResolvedValue(order);

    await getOrderById(req, res);

    expect(Order.findOne).toHaveBeenCalledWith({
      _id: ORDER_ID,
      user: USER_ID,
    });
    expect(res.json).toHaveBeenCalledWith(order);
  });

  test("getOrderById hides an order that is not owned by the user", async () => {
    const req = {
      params: { id: ORDER_ID },
      user: { _id: USER_ID },
    };
    const res = createResponse();
    Order.findOne.mockResolvedValue(null);

    await getOrderById(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Order not found" });
  });

  test("cancelOrder atomically changes status and restores stock", async () => {
    const req = {
      params: { id: ORDER_ID },
      user: { _id: USER_ID },
    };
    const res = createResponse();
    const cancelledOrder = {
      _id: ORDER_ID,
      status: "Cancelled",
      items: [{ product: PRODUCT_ID, qty: 3 }],
    };
    Order.findOneAndUpdate.mockResolvedValue(cancelledOrder);

    await cancelOrder(req, res);

    expect(Order.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: ORDER_ID, user: USER_ID, status: "Placed" },
      expect.objectContaining({
        status: "Cancelled",
        cancelledAt: expect.any(Date),
      }),
      { returnDocument: "after", session }
    );
    expect(Product.updateOne).toHaveBeenCalledWith(
      { _id: PRODUCT_ID },
      { $inc: { stock: 3 } },
      { session }
    );
    expect(res.json).toHaveBeenCalledWith(cancelledOrder);
  });

  test("cancelOrder rejects a second cancellation", async () => {
    const req = {
      params: { id: ORDER_ID },
      user: { _id: USER_ID },
    };
    const res = createResponse();

    Order.findOneAndUpdate.mockResolvedValue(null);
    Order.findOne.mockReturnValue({
      session: jest.fn().mockResolvedValue({ status: "Cancelled" }),
    });

    await cancelOrder(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: "Order is already cancelled",
    });
    expect(Product.updateOne).not.toHaveBeenCalled();
  });

  test("downloadInvoice rejects cancelled orders", async () => {
    const req = {
      params: { id: ORDER_ID },
      user: { _id: USER_ID },
    };
    const res = createResponse();
    Order.findOne.mockResolvedValue({
      _id: ORDER_ID,
      status: "Cancelled",
    });

    await downloadInvoice(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invoice is not available for cancelled orders",
    });
  });
});
