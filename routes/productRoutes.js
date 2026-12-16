//GET /api/products
// Test karo Postman se — products list aa rahi hai ya nahi

const express = require("express");
const { getAllProducts } = require("../controllers/productController");

const router = express.Router();

router.get("/", getAllProducts);

module.exports = router;