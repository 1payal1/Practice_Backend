const mongoose = require("mongoose");
const PaymentIntent = require("../models/PaymentIntent");
const Order = require("../models/Order");
const {
  OrderError,
  validateAddress,
  buildCartSnapshot,
  createOrderInTransaction,
} = require("../services/orderService");
const {
  createPaymentOrder,
  verifyCheckoutSignature,
  fetchPayment,
  refundPayment,
  verifyWebhookSignature,
} = require("../services/razorpayService");

const createOrder = async (req, res) => {
  try {
    const address = validateAddress(req.body.address);
    const snapshot = await buildCartSnapshot(req.body.items);
    const providerOrder = await createPaymentOrder({
      amount: snapshot.totalAmount,
      receipt: `myshop_${Date.now()}`,
    });

    await PaymentIntent.create({
      user: req.user._id,
      providerOrderId: providerOrder.id,
      amount: snapshot.totalAmount,
      currency: providerOrder.currency,
      items: snapshot.items,
      address,
    });

    res.status(201).json({
      keyId: process.env.RAZORPAY_KEY_ID,
      providerOrderId: providerOrder.id,
      amount: providerOrder.amount,
      currency: providerOrder.currency,
    });
  } catch (error) {
    if (error instanceof OrderError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Create payment order error:", error.message);
    res.status(500).json({ message: "Could not create payment order" });
  }
};

const processPaymentIntent = async ({
  providerOrderId,
  providerPaymentId,
  userId,
}) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const intent = await PaymentIntent.findOne({
        providerOrderId,
        user: userId,
      }).session(session);

      if (!intent) {
        throw new OrderError("Payment intent not found", 404);
      }

      if (intent.status === "Paid") {
        result = await Order.findById(intent.order).session(session);
        return;
      }

      const processingIntent = await PaymentIntent.findOneAndUpdate(
        {
          providerOrderId,
          user: userId,
          status: "Created",
        },
        {
          status: "Processing",
          providerPaymentId,
        },
        { returnDocument: "after", session }
      );

      if (!processingIntent) {
        throw new OrderError("Payment is already processing", 409);
      }

      const order = await createOrderInTransaction({
        userId,
        items: processingIntent.items,
        address: processingIntent.address,
        paymentMethod: "RAZORPAY",
        paymentDetails: {
          providerOrderId,
          providerPaymentId,
        },
        session,
      });

      await PaymentIntent.updateOne(
        { _id: processingIntent._id },
        {
          status: "Paid",
          order: order._id,
          providerPaymentId,
        },
        { session }
      );
      result = order;
    });

    return result;
  } finally {
    session.endSession();
  }
};

const refundCapturedPayment = async ({
  providerOrderId,
  providerPaymentId,
  amount,
}) => {
  try {
    const refund = await refundPayment({
      providerPaymentId,
      amount,
    });
    await PaymentIntent.updateOne(
      { providerOrderId },
      {
        status: "Refunded",
        providerPaymentId,
        providerRefundId: refund.id,
      }
    );
  } catch (error) {
    await PaymentIntent.updateOne(
      { providerOrderId },
      {
        status: "RefundPending",
        providerPaymentId,
        failureReason: error.message,
      }
    );
  }
};

const verifyPayment = async (req, res) => {
  const {
    providerOrderId,
    providerPaymentId,
    signature,
  } = req.body;

  try {
    if (
      !providerOrderId ||
      !providerPaymentId ||
      !verifyCheckoutSignature({
        providerOrderId,
        providerPaymentId,
        signature,
      })
    ) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    const intent = await PaymentIntent.findOne({
      providerOrderId,
      user: req.user._id,
    });
    if (!intent) {
      return res.status(404).json({ message: "Payment intent not found" });
    }
    if (intent.status === "Refunded" || intent.status === "RefundPending") {
      return res.status(409).json({
        message: "Payment was received, but the order could not be placed",
      });
    }

    const payment = await fetchPayment(providerPaymentId);
    if (
      payment.status !== "captured" ||
      payment.order_id !== providerOrderId ||
      payment.amount !== Math.round(intent.amount * 100) ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({ message: "Payment verification failed" });
    }

    const order = await processPaymentIntent({
      providerOrderId,
      providerPaymentId,
      userId: req.user._id,
    });
    res.json(order);
  } catch (error) {
    if (error instanceof OrderError) {
      if (
        error.code === "STOCK_UNAVAILABLE" ||
        error.code === "PRODUCT_NOT_FOUND"
      ) {
        const intent = await PaymentIntent.findOne({
          providerOrderId,
          user: req.user._id,
        });
        if (intent && providerPaymentId) {
          await refundCapturedPayment({
            providerOrderId,
            providerPaymentId,
            amount: intent.amount,
          });
        }
        return res.status(409).json({
          message:
            "Payment was received, but stock changed. A refund has been initiated",
        });
      }
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Verify payment error:", error.message);
    res.status(500).json({ message: "Could not verify payment" });
  }
};

const webhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    if (
      !verifyWebhookSignature({
        rawBody: req.body,
        signature,
      })
    ) {
      return res.status(400).json({ message: "Invalid webhook signature" });
    }

    const event = JSON.parse(req.body.toString("utf8"));
    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity;
      if (!payment?.order_id || !payment?.id) {
        return res.status(400).json({ message: "Invalid payment event" });
      }

      const intent = await PaymentIntent.findOne({
        providerOrderId: payment.order_id,
      });
      if (
        !intent ||
        payment.amount !== Math.round(intent.amount * 100) ||
        payment.currency !== "INR"
      ) {
        return res.status(400).json({ message: "Invalid payment event" });
      }
      if (intent && intent.status !== "Paid") {
        try {
          await processPaymentIntent({
            providerOrderId: payment.order_id,
            providerPaymentId: payment.id,
            userId: intent.user,
          });
        } catch (error) {
          if (
            error instanceof OrderError &&
            (error.code === "STOCK_UNAVAILABLE" ||
              error.code === "PRODUCT_NOT_FOUND")
          ) {
            await refundCapturedPayment({
              providerOrderId: payment.order_id,
              providerPaymentId: payment.id,
              amount: intent.amount,
            });
            return res.json({ received: true });
          }
          throw error;
        }
      }
    }

    if (event.event === "payment.failed") {
      const payment = event.payload?.payment?.entity;
      if (payment?.order_id) {
        await PaymentIntent.updateOne(
          {
            providerOrderId: payment.order_id,
            status: { $ne: "Paid" },
          },
          {
            status: "Failed",
            providerPaymentId: payment.id,
            failureReason: payment.error_description || "Payment failed",
          }
        );
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Payment webhook error:", error.message);
    res.status(500).json({ message: "Webhook processing failed" });
  }
};

const refundForCancelledOrder = async (order) => {
  if (
    order.paymentMethod !== "RAZORPAY" ||
    !order.providerPaymentId ||
    order.paymentStatus === "Refunded"
  ) {
    return;
  }

  try {
    const refund = await refundPayment({
      providerPaymentId: order.providerPaymentId,
      amount: order.totalAmount,
    });
    await Order.updateOne(
      { _id: order._id },
      {
        paymentStatus: "Refunded",
        providerRefundId: refund.id,
      }
    );
    await PaymentIntent.updateOne(
      { providerOrderId: order.providerOrderId },
      {
        status: "Refunded",
        providerRefundId: refund.id,
      }
    );
    order.paymentStatus = "Refunded";
    order.providerRefundId = refund.id;
  } catch (error) {
    await Order.updateOne(
      { _id: order._id },
      { paymentStatus: "RefundPending" }
    );
    await PaymentIntent.updateOne(
      { providerOrderId: order.providerOrderId },
      { status: "RefundPending" }
    );
    order.paymentStatus = "RefundPending";
    throw error;
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  webhook,
  refundForCancelledOrder,
};
