const crypto = require("crypto");
const Razorpay = require("razorpay");

const getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay credentials are not configured");
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const createPaymentOrder = async ({ amount, receipt }) => {
  const razorpay = getRazorpay();
  return razorpay.orders.create({
    amount: Math.round(amount * 100),
    currency: "INR",
    receipt,
  });
};

const verifyCheckoutSignature = ({
  providerOrderId,
  providerPaymentId,
  signature,
}) => {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${providerOrderId}|${providerPaymentId}`)
    .digest("hex");

  return (
    typeof signature === "string" &&
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
};

const fetchPayment = async (providerPaymentId) => {
  const razorpay = getRazorpay();
  return razorpay.payments.fetch(providerPaymentId);
};

const refundPayment = async ({ providerPaymentId, amount }) => {
  const razorpay = getRazorpay();
  return razorpay.payments.refund(providerPaymentId, {
    amount: Math.round(amount * 100),
    speed: "normal",
  });
};

const verifyWebhookSignature = ({ rawBody, signature }) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    throw new Error("Razorpay webhook secret is not configured");
  }

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  return (
    typeof signature === "string" &&
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
};

module.exports = {
  createPaymentOrder,
  verifyCheckoutSignature,
  fetchPayment,
  refundPayment,
  verifyWebhookSignature,
};
