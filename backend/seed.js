require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");

const products = [
  { name: "Wireless Mouse", description: "Ergonomic 2.4GHz wireless mouse", price: 499, stock: 25, image: "https://picsum.photos/seed/mouse/400/300" },
  { name: "Mechanical Keyboard", description: "Blue switch, backlit keyboard", price: 1999, stock: 15, image: "https://picsum.photos/seed/keyboard/400/300" },
  { name: "USB-C Cable", description: "1 meter fast charging cable", price: 249, stock: 50, image: "https://picsum.photos/seed/cable/400/300" },
  { name: "Bluetooth Speaker", description: "Portable waterproof speaker", price: 1499, stock: 10, image: "https://picsum.photos/seed/speaker/400/300" },
  { name: "Laptop Stand", description: "Adjustable aluminium stand", price: 899, stock: 20, image: "https://picsum.photos/seed/stand/400/300" },
  { name: "Webcam HD", description: "1080p webcam with mic", price: 1299, stock: 12, image: "https://picsum.photos/seed/webcam/400/300" },
  { name: "Power Bank 10000mAh", description: "Dual port fast charge power bank", price: 999, stock: 30, image: "https://picsum.photos/seed/powerbank/400/300" },
  { name: "Earphones", description: "Wired earphones with mic", price: 349, stock: 40, image: "https://picsum.photos/seed/earphones/400/300" },
];

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    await Product.deleteMany();
    await Product.insertMany(products);
    console.log(`Seeded ${products.length} products`);
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seed();