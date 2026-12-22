// POST /api/orders (protected)
//Postman se test karo — order place karne ke baad DB me product ka stock kam ho raha hai check karo

const express = require("express");
const {
  placeOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  downloadInvoice,
} = require("../controllers/orderController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, placeOrder);
router.get("/my", protect, getMyOrders);        // /:id se PEHLE hona chahiye
router.get("/:id", protect, getOrderById);
router.patch("/:id/cancel", protect, cancelOrder);
router.get("/:id/invoice", protect, downloadInvoice);

module.exports = router;