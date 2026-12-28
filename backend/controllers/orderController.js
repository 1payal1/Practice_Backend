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
const {
  OrderError,
  validateAddress,
  normalizeItems,
  createOrderInTransaction,
} = require("../services/orderService");
const { refundForCancelledOrder } = require("./paymentController");

// POST /api/orders   (protected)
const placeOrder = async (req, res) => {
  const { items, address } = req.body;

  try {
    const cleanAddress = validateAddress(address);
    const qtyByProduct = normalizeItems(items);
    const cartItems = [...qtyByProduct].map(([productId, qty]) => ({
      product: productId,
      qty,
    }));
    const session = await mongoose.startSession();
    let order;

    try {
      await session.withTransaction(async () => {
        order = await createOrderInTransaction({
          userId: req.user._id,
          items: cartItems,
          address: cleanAddress,
          paymentMethod: "COD",
          session,
        });
      });
    } finally {
      session.endSession();
    }

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof OrderError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Place order error:", error.message);
    res.status(500).json({ message: "Could not place order" });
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

    if (cancelledOrder.paymentMethod === "RAZORPAY") {
      try {
        await refundForCancelledOrder(cancelledOrder);
      } catch (error) {
        console.error("Refund error:", error.message);
        return res.status(502).json({
          message: "Order cancelled, but refund is pending",
          order: cancelledOrder,
        });
      }
    }

    res.json(cancelledOrder);
  } catch (error) {
    if (error instanceof OrderError) {
      if (error.statusCode === 409) {
        const existing = await Order.findOne({
          _id: id,
          user: req.user._id,
        });
        if (
          existing?.status === "Cancelled" &&
          existing.paymentMethod === "RAZORPAY"
        ) {
          try {
            await refundForCancelledOrder(existing);
            return res.json(existing);
          } catch (refundError) {
            console.error("Refund retry error:", refundError.message);
            return res.status(502).json({
              message: "Order is cancelled, but refund is pending",
            });
          }
        }
      }
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Cancel order error:", error.message);
    res.status(500).json({ message: "Could not cancel order" });
  } finally {
    session.endSession();
  }
};

// GET /api/orders/:id/invoice   (protected, sirf owner ko)
const downloadInvoice = async (req, res) => {
  try {
    const PDFDocument = require("pdfkit");
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ message: "Order not found" });
    }

    // user bhi filter me hai, toh dusre ka invoice nahi milega
    const order = await Order.findOne({ _id: id, user: req.user._id });
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    if (order.status === "Cancelled") {
      return res
        .status(409)
        .json({ message: "Invoice is not available for cancelled orders" });
    }

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${order.invoiceNumber}.pdf"`
    );
    doc.pipe(res);

    // ---- Header ----
    doc.fontSize(22).font("Helvetica-Bold").text("INVOICE", 50, 50);
    doc
      .fontSize(10)
      .font("Helvetica")
      .fillColor("#555")
      .text(`Invoice No: ${order.invoiceNumber}`, 50, 85)
      .text(`Date: ${new Date(order.createdAt).toLocaleDateString("en-IN")}`, 50, 100)
      .text(
        order.paymentMethod === "RAZORPAY"
          ? "Payment: Razorpay (Paid)"
          : "Payment: Cash on Delivery",
        50,
        115
      );

    // ---- Bill to ----
    const a = order.address;
    doc.fillColor("#000").fontSize(12).font("Helvetica-Bold").text("Bill to:", 50, 150);
    doc
      .fontSize(10)
      .font("Helvetica")
      .text(a.fullName, 50, 168)
      .text(a.addressLine)
      .text(`${a.city} - ${a.pincode}`)
      .text(`Phone: ${a.phone}`);

    // ---- Items table ----
    let y = 250;
    doc.font("Helvetica-Bold").fontSize(10);
    doc.text("Item", 50, y);
    doc.text("Price", 300, y, { width: 70, align: "right" });
    doc.text("Qty", 380, y, { width: 40, align: "right" });
    doc.text("Amount", 430, y, { width: 110, align: "right" });
    doc.moveTo(50, y + 15).lineTo(540, y + 15).stroke();

    doc.font("Helvetica");
    y += 25;
    for (const item of order.items) {
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
      doc.text(item.name, 50, y, { width: 240 });
      doc.text(`Rs. ${item.price}`, 300, y, { width: 70, align: "right" });
      doc.text(String(item.qty), 380, y, { width: 40, align: "right" });
      doc.text(`Rs. ${item.price * item.qty}`, 430, y, { width: 110, align: "right" });
      y += 20;
    }

    // ---- Total ----
    doc.moveTo(50, y + 5).lineTo(540, y + 5).stroke();
    doc
      .font("Helvetica-Bold")
      .fontSize(12)
      .text(`Total: Rs. ${order.totalAmount}`, 300, y + 15, {
        width: 240,
        align: "right",
      });

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#777")
      .text("Thank you for shopping with us!", 50, y + 60);

    doc.end();
  } catch (error) {
    console.error("Invoice error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ message: "Could not generate invoice" });
    } else {
      res.end();
    }
  }
};

module.exports = { placeOrder, getMyOrders, getOrderById, cancelOrder,downloadInvoice };

