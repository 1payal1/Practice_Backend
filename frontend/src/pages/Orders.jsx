import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Container,
  Typography,
  Paper,
  Box,
  Chip,
  Button,
  Alert,
  Divider,
  Skeleton,
  Tabs,
  Tab,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import PaymentsIcon from "@mui/icons-material/Payments";
import api from "../api/axios";
import { useDispatch } from "react-redux";
import { logout } from "../store/authSlice";
import DownloadIcon from "@mui/icons-material/Download";

const formatDate = (d) =>
  new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [tab, setTab] = useState("all");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [downloadingId, setDownloadingId] = useState(null);

  // Token expire hua toh dobara login karwao
  const handleAuthError = (err) => {
    if (err.response?.status === 401) {
      dispatch(logout());   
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
    setConfirmId(null);
    setActionError("");
    setCancellingId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/cancel`);
      // Backend ka updated order list me replace kar do
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)));
    } catch (err) {
      if (handleAuthError(err)) return;
      if (err.response?.status === 502 && err.response?.data?.order) {
        const cancelledOrder = err.response.data.order;
        setOrders((prev) =>
          prev.map((order) =>
            order._id === orderId ? cancelledOrder : order
          )
        );
        setActionError(
          err.response.data.message ||
            "Order cancelled, but refund is pending"
        );
        return;
      }
      setActionError(err.response?.data?.message || "Could not cancel order");
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadInvoice = async (order) => {
  setActionError("");
  setDownloadingId(order._id);
  try {
    const res = await api.get(`/orders/${order._id}/invoice`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(
      new Blob([res.data], { type: "application/pdf" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${order.invoiceNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (err) {
    if (handleAuthError(err)) return;
    setActionError("Could not download invoice");
  } finally {
    setDownloadingId(null);
  }
};

  const placedCount = orders.filter((o) => o.status === "Placed").length;
  const cancelledCount = orders.filter((o) => o.status === "Cancelled").length;
  const visibleOrders =
    tab === "all" ? orders : orders.filter((o) => o.status === tab);

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        My Orders
      </Typography>

      {error && <Alert severity="error">{error}</Alert>}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      )}

      {loading &&
        [1, 2, 3].map((n) => (
          <Skeleton key={n} variant="rounded" height={220} sx={{ mb: 2 }} />
        ))}

      {/* No orders at all */}
      {!loading && !error && orders.length === 0 && (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <Box
            sx={{
              width: 110,
              height: 110,
              mx: "auto",
              mb: 3,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: (t) => alpha(t.palette.primary.main, 0.1),
            }}
          >
            <ShoppingBagIcon sx={{ fontSize: 52, color: "primary.main" }} />
          </Box>
          <Typography variant="h5" fontWeight={700} gutterBottom>
            No orders yet
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            When you place an order, it will show up here.
          </Typography>
          <Button variant="contained" size="large" component={RouterLink} to="/">
            Start shopping
          </Button>
        </Box>
      )}

      {/* Tabs + list */}
      {!loading && !error && orders.length > 0 && (
        <>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
          >
            <Tab value="all" label={`All (${orders.length})`} />
            <Tab value="Placed" label={`Placed (${placedCount})`} />
            <Tab value="Cancelled" label={`Cancelled (${cancelledCount})`} />
          </Tabs>

          {visibleOrders.length === 0 && (
            <Typography color="text.secondary" align="center" sx={{ py: 4 }}>
              No {tab.toLowerCase()} orders.
            </Typography>
          )}

          {visibleOrders.map((order) => {
            const isCancelled = order.status === "Cancelled";
            const a = order.address;

            return (
              <Paper
                key={order._id}
                sx={{
                  mb: 2.5,
                  overflow: "hidden",
                  borderLeft: "5px solid",
                  borderLeftColor: isCancelled ? "error.main" : "success.main",
                }}
              >
                {/* Header */}
                <Box
                  sx={{
                    p: 2.5,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1.5,
                    bgcolor: (t) => alpha(t.palette.primary.main, 0.04),
                  }}
                >
                  <Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <ReceiptLongIcon color="primary" fontSize="small" />
                      <Typography fontWeight={700}>{order.invoiceNumber}</Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5 }}>
                      <CalendarMonthIcon sx={{ fontSize: 16, color: "text.secondary" }} />
                      <Typography variant="body2" color="text.secondary">
                        {formatDate(order.createdAt)}
                      </Typography>
                    </Box>
                  </Box>

                  <Chip
                    icon={isCancelled ? <CancelIcon /> : <CheckCircleIcon />}
                    label={order.status}
                    color={isCancelled ? "error" : "success"}
                    variant="outlined"
                  />
                </Box>

                <Divider />

                {/* Items */}
                <Box sx={{ p: 2.5 }}>
                  {order.items.map((item) => (
                    <Box
                      key={item.product}
                      sx={{ display: "flex", alignItems: "center", gap: 2, py: 1 }}
                    >
                      <Avatar
                        variant="rounded"
                        sx={{
                          bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
                          color: "primary.main",
                          fontWeight: 700,
                        }}
                      >
                        {item.name.charAt(0)}
                      </Avatar>
                      <Box sx={{ flex: 1 }}>
                        <Typography fontWeight={600}>{item.name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          ₹{item.price} × {item.qty}
                        </Typography>
                      </Box>
                      <Typography fontWeight={600}>₹{item.price * item.qty}</Typography>
                    </Box>
                  ))}
                </Box>

                <Divider />

                {/* Address + footer */}
                <Box sx={{ p: 2.5 }}>
                  <Box sx={{ display: "flex", gap: 1.5, mb: 2 }}>
                    <LocationOnIcon sx={{ color: "text.secondary" }} />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {a.fullName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {a.addressLine}, {a.city} - {a.pincode}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Phone: {a.phone}
                      </Typography>
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 1.5,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                      <Chip
                        icon={<PaymentsIcon />}
                        label={
                          order.paymentMethod === "RAZORPAY"
                            ? `Razorpay • ${order.paymentStatus}`
                            : "Cash on Delivery"
                        }
                        size="small"
                        variant="outlined"
                      />
                      <Typography variant="h6" fontWeight={700} color="primary">
                        ₹{order.totalAmount}
                      </Typography>
                    </Box>

                    {isCancelled ? (
                      order.cancelledAt && (
                        <Typography variant="caption" color="error.main">
                          Cancelled on {formatDate(order.cancelledAt)}
                        </Typography>
                      )
                    ) : (
                        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                          <Button
                            variant="outlined"
                            startIcon={<DownloadIcon />}
                            onClick={() => handleDownloadInvoice(order)}
                            disabled={downloadingId === order._id}
                          >
                            {downloadingId === order._id ? "Preparing..." : "Invoice"}
                          </Button>
                          <Button
                            color="error"
                            variant="outlined"
                            onClick={() => setConfirmId(order._id)}
                            disabled={cancellingId === order._id}
                          >
                            {cancellingId === order._id ? "Cancelling..." : "Cancel Order"}
                          </Button>
                        </Box>
                      )}
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </>
      )}

      {/* Cancel confirmation dialog */}
      <Dialog open={Boolean(confirmId)} onClose={() => setConfirmId(null)}>
        <DialogTitle>Cancel this order?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This cannot be undone. The items will go back to stock.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmId(null)}>Keep order</Button>
          <Button color="error" variant="contained" onClick={() => handleCancel(confirmId)}>
            Yes, cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}