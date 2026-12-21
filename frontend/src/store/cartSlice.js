import { createSlice } from "@reduxjs/toolkit";

// localStorage se saved cart safely padho
const getSavedCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("cart"));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const cartSlice = createSlice({
  name: "cart",
  initialState: { items: getSavedCart() },
  reducers: {
    addToCart(state, action) {
      const product = action.payload;
      const existing = state.items.find((i) => i.productId === product._id);

      if (existing) {
        if (existing.qty >= product.stock) return; // stock se zyada nahi
        existing.qty += 1;
        existing.stock = product.stock;
      } else {
        state.items.push({
          productId: product._id,
          name: product.name,
          price: product.price,
          image: product.image,
          stock: product.stock,
          qty: 1,
        });
      }
    },
    increaseQty(state, action) {
      const item = state.items.find((i) => i.productId === action.payload);
      if (item && item.qty < item.stock) item.qty += 1;
    },
    decreaseQty(state, action) {
      const item = state.items.find((i) => i.productId === action.payload);
      if (item && item.qty > 1) item.qty -= 1;
    },
    removeItem(state, action) {
      state.items = state.items.filter((i) => i.productId !== action.payload);
    },
    clearCart(state) {
      state.items = [];
    },
  },
});

export const { addToCart, increaseQty, decreaseQty, removeItem, clearCart } =
  cartSlice.actions;

// Selectors
export const selectCartItems = (state) => state.cart.items;
export const selectTotalItems = (state) =>
  state.cart.items.reduce((sum, i) => sum + i.qty, 0);
export const selectTotalAmount = (state) =>
  state.cart.items.reduce((sum, i) => sum + i.price * i.qty, 0);

export default cartSlice.reducer;