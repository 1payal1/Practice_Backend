import { configureStore } from "@reduxjs/toolkit";
import cartReducer from "./cartSlice";
import authReducer from "./authSlice";

export const store = configureStore({
  reducer: {
    cart: cartReducer,
    auth: authReducer,
  },
});

// State badalte hi localStorage me sync (refresh pe cart/login na ude)
// axios.js isi "token" key se token padhta hai, isliye wo file same rahegi
store.subscribe(() => {
  const { cart, auth } = store.getState();
  try {
    localStorage.setItem("cart", JSON.stringify(cart.items));

    if (auth.user && auth.token) {
      localStorage.setItem("user", JSON.stringify(auth.user));
      localStorage.setItem("token", auth.token);
    } else {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
    }
  } catch {
    // storage full ya blocked ho toh app crash na ho
  }
});