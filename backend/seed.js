require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");

const products = [
  { name: "Wireless Mouse", description: "Ergonomic 2.4GHz wireless mouse", price: 499, stock: 25, image: "/products/mouse.jpg" },
  { name: "Mechanical Keyboard", description: "Blue switch, backlit keyboard", price: 1999, stock: 15, image: "/products/keyboard.jpg" },
  { name: "USB-C Cable", description: "1 meter fast charging cable", price: 249, stock: 50, image: "/products/cable.jpg" },
  { name: "Bluetooth Speaker", description: "Portable waterproof speaker", price: 1499, stock: 10, image: "/products/speaker.jpg" },
  { name: "Laptop Stand", description: "Adjustable aluminium stand", price: 899, stock: 20, image: "/products/stand.jpg" },
  { name: "Webcam HD", description: "1080p webcam with mic", price: 1299, stock: 12, image: "/products/webcam.jpg" },
  { name: "Power Bank 10000mAh", description: "Dual port fast charge power bank", price: 999, stock: 30, image: "/products/powerbank.jpg" },
  { name: "Earphones", description: "Wired earphones with mic", price: 349, stock: 40, image: "/products/earphones.jpg" },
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