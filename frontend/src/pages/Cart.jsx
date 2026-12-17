import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const { items, increaseQty, decreaseQty, removeItem, totalAmount } = useCart();

  if (items.length === 0) {
    return (
      <div style={{ padding: 16 }}>
        <h2>Cart</h2>
        <p>Your cart is empty.</p>
        <Link to="/">Continue shopping</Link>
      </div>
    );
  }

  return (
    <div style={{ padding: 16, maxWidth: 700, margin: "0 auto" }}>
      <h2>Cart</h2>

      {items.map((item) => (
        <div
          key={item.productId}
          style={{
            display: "flex",
            gap: 12,
            alignItems: "center",
            borderBottom: "1px solid #ddd",
            padding: "12px 0",
          }}
        >
          <img
            src={item.image}
            alt={item.name}
            style={{ width: 70, height: 70, objectFit: "cover", borderRadius: 4 }}
          />

          <div style={{ flex: 1 }}>
            <strong>{item.name}</strong>
            <div>₹{item.price}</div>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={() => decreaseQty(item.productId)} disabled={item.qty <= 1}>
              −
            </button>
            <span>{item.qty}</span>
            <button onClick={() => increaseQty(item.productId)} disabled={item.qty >= item.stock}>
              +
            </button>
          </div>

          <div style={{ width: 80, textAlign: "right" }}>
            ₹{item.price * item.qty}
          </div>

          <button onClick={() => removeItem(item.productId)}>Remove</button>
        </div>
      ))}

      <h3 style={{ textAlign: "right" }}>Total: ₹{totalAmount}</h3>

      <div style={{ textAlign: "right" }}>
        <Link to="/checkout">
          <button>Proceed to Checkout</button>
        </Link>
      </div>
    </div>
  );
}