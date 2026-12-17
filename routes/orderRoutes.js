// POST /api/orders (protected)
//Postman se test karo — order place karne ke baad DB me product ka stock kam ho raha hai check karo

const express = require("express");
const { placeOrder } = require("../controllers/orderController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, placeOrder);

module.exports = router;