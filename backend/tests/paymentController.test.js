jest.mock("../models/PaymentIntent", () => ({
  create: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../models/Order", () => ({
  findById: jest.fn(),
  updateOne: jest.fn(),
}));
jest.mock("../services/orderService", () => {
  class OrderError extends Error {
    constructor(message, statusCode = 400, code = null) {
      super(message);
      this.statusCode = statusCode;
      this.code = code;
    }
  }

  return {
    OrderError,
    validateAddress: jest.fn((address) => address),
    buildCartSnapshot: jest.fn(),
    createOrderInTransaction: jest.fn(),
  };
});
jest.mock("../services/razorpayService", () => ({
  createPaymentOrder: jest.fn(),
  verifyCheckoutSignature: jest.fn(),
  fetchPayment: jest.fn(),
  refundPayment: jest.fn(),
  verifyWebhookSignature: jest.fn(),
}));

const mongoose = require("mongoose");
const PaymentIntent = require("../models/PaymentIntent");
const Order = require("../models/Order");
const orderService = require("../services/orderService");
const razorpayService = require("../services/razorpayService");
const {
  createOrder,
  verifyPayment,
  webhook,
  refundForCancelledOrder,
} = require("../controllers/paymentController");

const USER_ID = "507f1f77bcf86cd799439012";
const PROVIDER_ORDER_ID = "order_test";
const PROVIDER_PAYMENT_ID = "pay_test";

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const createSession = () => ({
  withTransaction: jest.fn(async (callback) => callback()),
  endSession: jest.fn(),
});

describe("paymentController", () => {
  let session;

  beforeEach(() => {
    jest.clearAllMocks();
    session = createSession();
    jest.spyOn(mongoose, "startSession").mockResolvedValue(session);
    process.env.RAZORPAY_KEY_ID = "rzp_test";
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("createOrder creates a server-calculated Razorpay order", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        items: [{ productId: "507f1f77bcf86cd799439011", qty: 2 }],
        address: { fullName: "Payal" },
      },
    };
    const res = createResponse();

    orderService.buildCartSnapshot.mockResolvedValue({
      totalAmount: 998,
      items: [{ product: "507f1f77bcf86cd799439011", qty: 2 }],
    });
    razorpayService.createPaymentOrder.mockResolvedValue({
      id: PROVIDER_ORDER_ID,
      amount: 99800,
      currency: "INR",
    });

    await createOrder(req, res);

    expect(razorpayService.createPaymentOrder).toHaveBeenCalledWith({
      amount: 998,
      receipt: expect.any(String),
    });
    expect(PaymentIntent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        user: USER_ID,
        providerOrderId: PROVIDER_ORDER_ID,
        amount: 998,
        currency: "INR",
      })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      keyId: "rzp_test",
      providerOrderId: PROVIDER_ORDER_ID,
      amount: 99800,
      currency: "INR",
    });
  });

  test("verifyPayment rejects an invalid checkout signature", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        providerOrderId: PROVIDER_ORDER_ID,
        providerPaymentId: PROVIDER_PAYMENT_ID,
        signature: "invalid",
      },
    };
    const res = createResponse();
    razorpayService.verifyCheckoutSignature.mockReturnValue(false);

    await verifyPayment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid payment signature",
    });
  });

  test("verifyPayment verifies the provider payment and creates an order", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        providerOrderId: PROVIDER_ORDER_ID,
        providerPaymentId: PROVIDER_PAYMENT_ID,
        signature: "valid",
      },
    };
    const res = createResponse();
    const intent = {
      _id: "intent-id",
      user: USER_ID,
      amount: 998,
      status: "Created",
      items: [{ product: "507f1f77bcf86cd799439011", qty: 2 }],
      address: { fullName: "Payal" },
    };
    const processingIntent = {
      ...intent,
      status: "Processing",
    };
    const order = { _id: "order-id", totalAmount: 998 };

    razorpayService.verifyCheckoutSignature.mockReturnValue(true);
    razorpayService.fetchPayment.mockResolvedValue({
      status: "captured",
      order_id: PROVIDER_ORDER_ID,
      amount: 99800,
      currency: "INR",
    });
    PaymentIntent.findOne
      .mockResolvedValueOnce(intent)
      .mockReturnValueOnce({
        session: jest.fn().mockResolvedValue(intent),
      });
    PaymentIntent.findOneAndUpdate.mockResolvedValue(processingIntent);
    orderService.createOrderInTransaction.mockResolvedValue(order);

    await verifyPayment(req, res);

    expect(PaymentIntent.findOneAndUpdate).toHaveBeenCalledWith(
      {
        providerOrderId: PROVIDER_ORDER_ID,
        user: USER_ID,
        status: "Created",
      },
      {
        status: "Processing",
        providerPaymentId: PROVIDER_PAYMENT_ID,
      },
      { returnDocument: "after", session }
    );
    expect(orderService.createOrderInTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER_ID,
        paymentMethod: "RAZORPAY",
        session,
      })
    );
    expect(res.json).toHaveBeenCalledWith(order);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test("verifyPayment rejects a payment whose provider details do not match", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        providerOrderId: PROVIDER_ORDER_ID,
        providerPaymentId: PROVIDER_PAYMENT_ID,
        signature: "valid",
      },
    };
    const res = createResponse();
    const intent = {
      user: USER_ID,
      amount: 998,
      status: "Created",
    };

    razorpayService.verifyCheckoutSignature.mockReturnValue(true);
    PaymentIntent.findOne.mockResolvedValue(intent);
    razorpayService.fetchPayment.mockResolvedValue({
      status: "captured",
      order_id: PROVIDER_ORDER_ID,
      amount: 99900,
      currency: "INR",
    });

    await verifyPayment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Payment verification failed",
    });
    expect(orderService.createOrderInTransaction).not.toHaveBeenCalled();
  });

  test("verifyPayment refunds a captured payment when stock becomes unavailable", async () => {
    const req = {
      user: { _id: USER_ID },
      body: {
        providerOrderId: PROVIDER_ORDER_ID,
        providerPaymentId: PROVIDER_PAYMENT_ID,
        signature: "valid",
      },
    };
    const res = createResponse();
    const intent = {
      user: USER_ID,
      amount: 998,
      status: "Created",
    };
    const stockError = new orderService.OrderError(
      "Not enough stock",
      409,
      "STOCK_UNAVAILABLE"
    );

    razorpayService.verifyCheckoutSignature.mockReturnValue(true);
    PaymentIntent.findOne
      .mockResolvedValueOnce(intent)
      .mockReturnValueOnce({
        session: jest.fn().mockResolvedValue(intent),
      })
      .mockResolvedValueOnce(intent);
    razorpayService.fetchPayment.mockResolvedValue({
      status: "captured",
      order_id: PROVIDER_ORDER_ID,
      amount: 99800,
      currency: "INR",
    });
    PaymentIntent.findOneAndUpdate.mockResolvedValue({
      ...intent,
      status: "Processing",
    });
    orderService.createOrderInTransaction.mockRejectedValue(stockError);
    razorpayService.refundPayment.mockResolvedValue({ id: "rfnd_test" });

    await verifyPayment(req, res);

    expect(razorpayService.refundPayment).toHaveBeenCalledWith({
      providerPaymentId: PROVIDER_PAYMENT_ID,
      amount: 998,
    });
    expect(PaymentIntent.updateOne).toHaveBeenCalledWith(
      { providerOrderId: PROVIDER_ORDER_ID },
      {
        status: "Refunded",
        providerPaymentId: PROVIDER_PAYMENT_ID,
        providerRefundId: "rfnd_test",
      }
    );
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message:
        "Payment was received, but stock changed. A refund has been initiated",
    });
  });

  test("webhook rejects an invalid signature", async () => {
    const req = {
      headers: { "x-razorpay-signature": "invalid" },
      body: Buffer.from("{}"),
    };
    const res = createResponse();
    razorpayService.verifyWebhookSignature.mockReturnValue(false);

    await webhook(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid webhook signature",
    });
  });

  test("webhook marks a failed payment", async () => {
    const req = {
      headers: { "x-razorpay-signature": "valid" },
      body: Buffer.from(
        JSON.stringify({
          event: "payment.failed",
          payload: {
            payment: {
              entity: {
                id: PROVIDER_PAYMENT_ID,
                order_id: PROVIDER_ORDER_ID,
                error_description: "Payment declined",
              },
            },
          },
        })
      ),
    };
    const res = createResponse();
    razorpayService.verifyWebhookSignature.mockReturnValue(true);

    await webhook(req, res);

    expect(PaymentIntent.updateOne).toHaveBeenCalledWith(
      {
        providerOrderId: PROVIDER_ORDER_ID,
        status: { $ne: "Paid" },
      },
      {
        status: "Failed",
        providerPaymentId: PROVIDER_PAYMENT_ID,
        failureReason: "Payment declined",
      }
    );
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  test("webhook captured event does not recreate a paid order", async () => {
    const req = {
      headers: { "x-razorpay-signature": "valid" },
      body: Buffer.from(
        JSON.stringify({
          event: "payment.captured",
          payload: {
            payment: {
              entity: {
                id: PROVIDER_PAYMENT_ID,
                order_id: PROVIDER_ORDER_ID,
                amount: 99800,
                currency: "INR",
              },
            },
          },
        })
      ),
    };
    const res = createResponse();
    razorpayService.verifyWebhookSignature.mockReturnValue(true);
    PaymentIntent.findOne.mockResolvedValue({
      user: USER_ID,
      amount: 998,
      status: "Paid",
      order: "order-id",
    });

    await webhook(req, res);

    expect(PaymentIntent.findOneAndUpdate).not.toHaveBeenCalled();
    expect(orderService.createOrderInTransaction).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  test("webhook captured event processes a payment once", async () => {
    const req = {
      headers: { "x-razorpay-signature": "valid" },
      body: Buffer.from(
        JSON.stringify({
          event: "payment.captured",
          payload: {
            payment: {
              entity: {
                id: PROVIDER_PAYMENT_ID,
                order_id: PROVIDER_ORDER_ID,
                amount: 99800,
                currency: "INR",
              },
            },
          },
        })
      ),
    };
    const res = createResponse();
    const intent = {
      user: USER_ID,
      amount: 998,
      status: "Created",
      items: [{ product: "507f1f77bcf86cd799439011", qty: 2 }],
      address: { fullName: "Payal" },
    };
    const order = { _id: "order-id", totalAmount: 998 };

    razorpayService.verifyWebhookSignature.mockReturnValue(true);
    PaymentIntent.findOne
      .mockResolvedValueOnce(intent)
      .mockReturnValueOnce({
        session: jest.fn().mockResolvedValue(intent),
      });
    PaymentIntent.findOneAndUpdate.mockResolvedValue({
      ...intent,
      status: "Processing",
    });
    orderService.createOrderInTransaction.mockResolvedValue(order);

    await webhook(req, res);

    expect(PaymentIntent.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(orderService.createOrderInTransaction).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith({ received: true });
  });

  test("refundForCancelledOrder updates payment and intent records", async () => {
    const order = {
      _id: "order-id",
      paymentMethod: "RAZORPAY",
      paymentStatus: "Paid",
      providerOrderId: PROVIDER_ORDER_ID,
      providerPaymentId: PROVIDER_PAYMENT_ID,
      totalAmount: 998,
    };
    razorpayService.refundPayment.mockResolvedValue({
      id: "rfnd_test",
    });

    await refundForCancelledOrder(order);

    expect(razorpayService.refundPayment).toHaveBeenCalledWith({
      providerPaymentId: PROVIDER_PAYMENT_ID,
      amount: 998,
    });
    expect(Order.updateOne).toHaveBeenCalledWith(
      { _id: "order-id" },
      {
        paymentStatus: "Refunded",
        providerRefundId: "rfnd_test",
      }
    );
    expect(PaymentIntent.updateOne).toHaveBeenCalledWith(
      { providerOrderId: PROVIDER_ORDER_ID },
      {
        status: "Refunded",
        providerRefundId: "rfnd_test",
      }
    );
    expect(order.paymentStatus).toBe("Refunded");
  });

  test("refundForCancelledOrder records refund pending when provider refund fails", async () => {
    const order = {
      _id: "order-id",
      paymentMethod: "RAZORPAY",
      paymentStatus: "Paid",
      providerOrderId: PROVIDER_ORDER_ID,
      providerPaymentId: PROVIDER_PAYMENT_ID,
      totalAmount: 998,
    };
    razorpayService.refundPayment.mockRejectedValue(
      new Error("Razorpay unavailable")
    );

    await expect(refundForCancelledOrder(order)).rejects.toThrow(
      "Razorpay unavailable"
    );

    expect(Order.updateOne).toHaveBeenCalledWith(
      { _id: "order-id" },
      { paymentStatus: "RefundPending" }
    );
    expect(PaymentIntent.updateOne).toHaveBeenCalledWith(
      { providerOrderId: PROVIDER_ORDER_ID },
      { status: "RefundPending" }
    );
    expect(order.paymentStatus).toBe("RefundPending");
  });
});
