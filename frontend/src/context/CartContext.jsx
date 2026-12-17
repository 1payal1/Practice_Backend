import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);

// localStorage se saved cart safely padho (corrupt data pe crash na ho)
const getSavedCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("cart"));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(getSavedCart);

  // Cart badalte hi localStorage me sync (refresh pe cart na ude)
  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(items));
  }, [items]);

  const addToCart = (product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product._id);

      if (existing) {
        if (existing.qty >= product.stock) return prev; // stock se zyada nahi
        return prev.map((i) =>
          i.productId === product._id
            ? { ...i, qty: i.qty + 1, stock: product.stock }
            : i
        );
      }

      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          price: product.price,
          image: product.image,
          stock: product.stock,
          qty: 1,
        },
      ];
    });
  };

  const increaseQty = (productId) => {
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId && i.qty < i.stock
          ? { ...i, qty: i.qty + 1 }
          : i
      )
    );
  };

  const decreaseQty = (productId) => {
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId && i.qty > 1 ? { ...i, qty: i.qty - 1 } : i
      )
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const totalItems = items.reduce((sum, i) => sum + i.qty, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        increaseQty,
        decreaseQty,
        removeItem,
        clearCart,
        totalItems,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);