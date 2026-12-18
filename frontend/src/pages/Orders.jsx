import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const { logout } = useAuth();
  const navigate = useNavigate();

  // Token expire hua toh dobara login karwao
  const handleAuthError = (err) => {
    if (err.response?.status === 401) {
      logout();
      navigate("/login", { state: { from: "/orders" } });
      return true;
    }
    return false;
  };

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const { data } = await api.get("/orders/my");
        setOrders(data);
      } catch (err) {
        if (handleAuthError(err)) return;
        setError(err.response?.data?.message || "Could not load orders");
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancel = async (orderId) => {
    if (!window.confirm("Are you sure you want to cancel this order?")) return;

    setActionError("");
    setCancellingId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/cancel`);
      // Backend ka updated order list me replace kar do
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)));
    } catch (err) {
      if (handleAuthError(err)) return;
      setActionError(err.response?.data?.message || "Could not cancel order");
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) return <p style={{ padding: 16 }}>Loading orders...</p>;
  if (error) return <p style={{ padding: 16, color: "red" }}>{error}</p>;

  if (orders.length === 0) {
    return (
      <div style={{ padding: 16 }}>
        <h2>My Orders</h2>
        <p>You haven't placed any orders yet.</p>
        <Link to="/">Start shopping</Link>
      </div>
    );
  }

  return (
    <div style={{ padding: 16, maxWidth: 800, margin: "0 auto" }}>
      <h2>My Orders</h2>
      {actionError && <p style={{ color: "red" }}>{actionError}</p>}

      {orders.map((order) => {
        const isCancelled = order.status === "Cancelled";
        return (
          <div
            key={order._id}
            style={{
              border: "1px solid #ddd",
              borderRadius: 8,
              padding: 12,
              marginBottom: 16,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <strong>{order.invoiceNumber}</strong>
              <span
                style={{
                  color: isCancelled ? "red" : "green",
                  fontWeight: "bold",
                }}
              >
                {order.status}
              </span>
            </div>

            <small style={{ color: "#666" }}>
              Placed on {new Date(order.createdAt).toLocaleString("en-IN")}
            </small>

            <div style={{ margin: "8px 0" }}>
              {order.items.map((item) => (
                <div
                  key={item.product}
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span>{item.name} × {item.qty}</span>
                  <span>₹{item.price * item.qty}</span>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 14, color: "#555" }}>
              Deliver to: {order.address.fullName}, {order.address.addressLine},{" "}
              {order.address.city} - {order.address.pincode}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 8,
              }}
            >
              <strong>Total: ₹{order.totalAmount} (COD)</strong>
              {!isCancelled && (
                <button
                  onClick={() => handleCancel(order._id)}
                  disabled={cancellingId === order._id}
                >
                  {cancellingId === order._id ? "Cancelling..." : "Cancel Order"}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}