import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

export default function Checkout() {
  const { items, totalAmount, clearCart } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    fullName: user?.name || "",
    phone: "",
    addressLine: "",
    city: "",
    pincode: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const handleChange = (e) =>
    setAddress({ ...address, [e.target.name]: e.target.value });

  const validate = () => {
    for (const [key, value] of Object.entries(address)) {
      if (!value.trim()) return "Please fill all address fields";
    }
    if (!/^\d{10}$/.test(address.phone.trim())) {
      return "Phone number must be 10 digits";
    }
    if (!/^\d{6}$/.test(address.pincode.trim())) {
      return "Pincode must be 6 digits";
    }
    return "";
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");

    const validationError = validate();
    if (validationError) return setError(validationError);

    try {
      setLoading(true);
      const payload = {
        items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
        address,
      };
      const { data } = await api.post("/orders", payload);
      setPlacedOrder(data);
      clearCart();
    } catch (err) {
      // Token expire / invalid hua toh dobara login karwao
      if (err.response?.status === 401) {
        logout();
        return navigate("/login", { state: { from: "/checkout" } });
      }
      setError(err.response?.data?.message || "Could not place order");
    } finally {
      setLoading(false);
    }
  };

  // Success screen (cart clear ho chuka hai, isliye ye check sabse pehle)
  if (placedOrder) {
    return (
      <div style={{ padding: 16, maxWidth: 500, margin: "40px auto" }}>
        <h2>Order placed successfully 🎉</h2>
        <p>Invoice number: <strong>{placedOrder.invoiceNumber}</strong></p>
        <p>Total: <strong>₹{placedOrder.totalAmount}</strong> (Cash on Delivery)</p>
        <Link to="/">Continue shopping</Link>
        <Link to="/orders" style={{ marginLeft: 12 }}>View my orders</Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div style={{ padding: 16 }}>
        <h2>Checkout</h2>
        <p>Your cart is empty.</p>
        <Link to="/">Go to products</Link>
      </div>
    );
  }

  return (
    <div style={{ padding: 16, maxWidth: 700, margin: "0 auto" }}>
      <h2>Checkout</h2>

      <h3>Order summary</h3>
      {items.map((i) => (
        <div
          key={i.productId}
          style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}
        >
          <span>{i.name} × {i.qty}</span>
          <span>₹{i.price * i.qty}</span>
        </div>
      ))}
      <h3 style={{ textAlign: "right" }}>Total: ₹{totalAmount}</h3>

      <h3>Delivery address</h3>
      <form onSubmit={handlePlaceOrder} style={{ display: "grid", gap: 12 }}>
        <input name="fullName" placeholder="Full name" value={address.fullName} onChange={handleChange} />
        <input name="phone" placeholder="Phone (10 digits)" value={address.phone} onChange={handleChange} />
        <input name="addressLine" placeholder="Address (house, street, area)" value={address.addressLine} onChange={handleChange} />
        <input name="city" placeholder="City" value={address.city} onChange={handleChange} />
        <input name="pincode" placeholder="Pincode (6 digits)" value={address.pincode} onChange={handleChange} />

        <p style={{ margin: 0 }}>Payment method: <strong>Cash on Delivery</strong></p>

        {error && <p style={{ color: "red", margin: 0 }}>{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? "Placing order..." : "Place Order"}
        </button>
      </form>
    </div>
  );
}