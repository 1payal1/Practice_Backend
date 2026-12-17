//getAllProducts function — sab products fetch kare
//Ek chhota seed script banao (seed.js) — 8-10 dummy products DB me daalne ke liye (manually likh ke run karo, ek baar ka kaam)

const Product = require("../models/Product");

// GET /api/products
const getAllProducts = async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    console.error("Get products error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { getAllProducts };