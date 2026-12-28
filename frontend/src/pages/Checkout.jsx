import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Container,
  Typography,
  Paper,
  Box,
  TextField,
  Button,
  Alert,
  Divider,
  Stepper,
  Step,
  StepLabel,
  InputAdornment,
  CircularProgress,
  Chip,
  Radio,
  RadioGroup,
  FormControlLabel,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import HomeIcon from "@mui/icons-material/Home";
import LocationCityIcon from "@mui/icons-material/LocationCity";
import PinDropIcon from "@mui/icons-material/PinDrop";
import PaymentsIcon from "@mui/icons-material/Payments";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LockIcon from "@mui/icons-material/Lock";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import api from "../api/axios";
import { useDispatch, useSelector } from "react-redux";
import {
  clearCart,
  selectCartItems,
  selectTotalItems,
  selectTotalAmount,
} from "../store/cartSlice";
import { logout, selectUser } from "../store/authSlice";

const fields = [
  { name: "fullName", label: "Full name", icon: PersonIcon },
  { name: "phone", label: "Phone (10 digits)", icon: PhoneIcon, numeric: true, maxLength: 10 },
  { name: "addressLine", label: "Address (house, street, area)", icon: HomeIcon, full: true },
  { name: "city", label: "City", icon: LocationCityIcon },
  { name: "pincode", label: "Pincode (6 digits)", icon: PinDropIcon, numeric: true, maxLength: 6 },
];

function CheckoutSteps({ active }) {
  return (
    <Stepper activeStep={active} alternativeLabel sx={{ mb: 4 }}>
      {["Cart", "Address & payment", "Confirmation"].map((label) => (
        <Step key={label}>
          <StepLabel>{label}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}

export default function Checkout() {
  const dispatch = useDispatch();
  const items = useSelector(selectCartItems);
  const totalItems = useSelector(selectTotalItems);
  const totalAmount = useSelector(selectTotalAmount);
  const user = useSelector(selectUser);
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    fullName: user?.name || "",
    phone: "",
    addressLine: "",
    city: "",
    pincode: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("COD");

  const handleChange = (e, numeric) => {
    const { name } = e.target;
    const value = numeric ? e.target.value.replace(/\D/g, "") : e.target.value;
    setAddress({ ...address, [name]: value });
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: "" });
  };

  const validate = () => {
    const errs = {};
    if (!address.fullName.trim()) errs.fullName = "Enter your full name";
    if (!/^\d{10}$/.test(address.phone.trim())) errs.phone = "Phone number must be 10 digits";
    if (!address.addressLine.trim()) errs.addressLine = "Enter your address";
    if (!address.city.trim()) errs.city = "Enter your city";
    if (!/^\d{6}$/.test(address.pincode.trim())) errs.pincode = "Pincode must be 6 digits";
    return errs;
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");

    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      setLoading(true);
      const cleanAddress = Object.fromEntries(
        Object.entries(address).map(([k, v]) => [k, v.trim()])
      );
      const payload = {
        items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
        address: cleanAddress,
      };

      if (paymentMethod === "COD") {
        const { data } = await api.post("/orders", payload);
        setPlacedOrder(data);
        dispatch(clearCart());
        return;
      }

      const { data: paymentOrder } = await api.post(
        "/payments/create-order",
        payload
      );

      if (!window.Razorpay) {
        throw new Error("Razorpay checkout could not be loaded");
      }

      const razorpay = new window.Razorpay({
        key: paymentOrder.keyId,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: "MyShop",
        description: "Order payment",
        order_id: paymentOrder.providerOrderId,
        prefill: {
          name: cleanAddress.fullName,
          email: user?.email,
          contact: cleanAddress.phone,
        },
        theme: { color: "#4F46E5" },
        handler: async (response) => {
          try {
            const { data } = await api.post("/payments/verify", {
              providerOrderId: paymentOrder.providerOrderId,
              providerPaymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            setPlacedOrder(data);
            dispatch(clearCart());
          } catch (err) {
            setError(
              err.response?.data?.message ||
                "Payment was received but the order could not be confirmed"
            );
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      });

      razorpay.on("payment.failed", (response) => {
        setError(
          response.error?.description ||
            "Payment failed. Please try again."
        );
        setLoading(false);
      });
      razorpay.open();
    } catch (err) {
      // Token expire / invalid hua toh dobara login karwao
      if (err.response?.status === 401) {
        dispatch(logout());
        return navigate("/login", { state: { from: "/checkout" } });
      }
      setError(err.response?.data?.message || "Could not place order");
    } finally {
      setLoading(false);
    }
  };

  // ---------- Success screen (clearCart ke baad items khali ho jate hain, isliye pehle) ----------
  if (placedOrder) {
    return (
      <Container maxWidth="sm" sx={{ py: 5 }}>
        <CheckoutSteps active={3} />
        <Paper sx={{ p: { xs: 3, sm: 5 }, textAlign: "center" }}>
          <Box
            sx={{
              width: 100,
              height: 100,
              mx: "auto",
              mb: 2,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: (t) => alpha(t.palette.success.main, 0.12),
            }}
          >
            <CheckCircleIcon color="success" sx={{ fontSize: 64 }} />
          </Box>

          <Typography variant="h5" fontWeight={700} gutterBottom>
            Order placed successfully!
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Thank you for shopping with us.
          </Typography>

          <Box
            sx={{
              p: 2.5,
              mb: 3,
              borderRadius: 2,
              textAlign: "left",
              bgcolor: (t) => alpha(t.palette.primary.main, 0.05),
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
              <Typography color="text.secondary">Invoice number</Typography>
              <Typography fontWeight={700}>{placedOrder.invoiceNumber}</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
              <Typography color="text.secondary">Total amount</Typography>
              <Typography fontWeight={700} color="primary">
                ₹{placedOrder.totalAmount}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
              <Typography color="text.secondary">Payment</Typography>
              <Typography>
                {placedOrder.paymentMethod === "RAZORPAY"
                  ? "Razorpay (Paid)"
                  : "Cash on Delivery"}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
              <Typography color="text.secondary">Delivering to</Typography>
              <Typography align="right">
                {placedOrder.address?.fullName}, {placedOrder.address?.city}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap" }}>
            <Button variant="contained" size="large" component={RouterLink} to="/orders">
              View my orders
            </Button>
            <Button variant="outlined" size="large" component={RouterLink} to="/">
              Continue shopping
            </Button>
          </Box>
        </Paper>
      </Container>
    );
  }

  // ---------- Empty cart ----------
  if (items.length === 0) {
    return (
      <Container maxWidth="sm" sx={{ py: 10, textAlign: "center" }}>
        <Typography variant="h5" fontWeight={700} gutterBottom>
          Your cart is empty
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Add some products before checking out.
        </Typography>
        <Button variant="contained" size="large" component={RouterLink} to="/">
          Go to products
        </Button>
      </Container>
    );
  }

  // ---------- Checkout form ----------
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <CheckoutSteps active={1} />

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", md: "3fr 2fr" },
          alignItems: "start",
        }}
      >
        {/* Left: address + payment */}
        <Box component="form" onSubmit={handlePlaceOrder} noValidate>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              Delivery address
            </Typography>
            <Box
              sx={{
                display: "grid",
                gap: 2.5,
                mt: 2,
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              }}
            >
              {fields.map((f) => {
                const Icon = f.icon;
                return (
                  <TextField
                    key={f.name}
                    label={f.label}
                    name={f.name}
                    value={address[f.name]}
                    onChange={(e) => handleChange(e, f.numeric)}
                    error={Boolean(fieldErrors[f.name])}
                    helperText={fieldErrors[f.name] || " "}
                    fullWidth
                    sx={{ gridColumn: f.full ? { sm: "1 / -1" } : "auto" }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Icon color="action" />
                          </InputAdornment>
                        ),
                      },
                      htmlInput: {
                        maxLength: f.maxLength,
                        inputMode: f.numeric ? "numeric" : undefined,
                      },
                    }}
                  />
                );
              })}
            </Box>
          </Paper>

          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              Payment method
            </Typography>
            <RadioGroup
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              sx={{ mt: 2, display: "grid", gap: 2 }}
            >
              <FormControlLabel
                value="COD"
                control={<Radio />}
                sx={{
                  m: 0,
                  p: 2,
                  borderRadius: 2,
                  border: "2px solid",
                  borderColor:
                    paymentMethod === "COD" ? "primary.main" : "divider",
                  bgcolor: (t) =>
                    paymentMethod === "COD"
                      ? alpha(t.palette.primary.main, 0.05)
                      : "transparent",
                }}
                label={
                  <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                    <PaymentsIcon color="primary" />
                    <Box>
                      <Typography fontWeight={600}>
                        Cash on Delivery
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Pay when your order arrives
                      </Typography>
                    </Box>
                  </Box>
                }
              />
              <FormControlLabel
                value="RAZORPAY"
                control={<Radio />}
                sx={{
                  m: 0,
                  p: 2,
                  borderRadius: 2,
                  border: "2px solid",
                  borderColor:
                    paymentMethod === "RAZORPAY"
                      ? "primary.main"
                      : "divider",
                  bgcolor: (t) =>
                    paymentMethod === "RAZORPAY"
                      ? alpha(t.palette.primary.main, 0.05)
                      : "transparent",
                }}
                label={
                  <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                    <LockIcon color="primary" />
                    <Box>
                      <Typography fontWeight={600}>
                        Pay online with Razorpay
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        UPI, cards, netbanking, and wallets
                      </Typography>
                    </Box>
                  </Box>
                }
              />
            </RadioGroup>
          </Paper>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Button
            type="submit"
            fullWidth
            size="large"
            variant="contained"
            disabled={loading}
            startIcon={loading ? null : <LockIcon />}
            sx={{ py: 1.5 }}
          >
            {loading ? (
              <CircularProgress size={24} color="inherit" />
            ) : (
              paymentMethod === "RAZORPAY"
                ? `Pay ₹${totalAmount}`
                : `Place Order • ₹${totalAmount}`
            )}
          </Button>

          <Button
            fullWidth
            component={RouterLink}
            to="/cart"
            startIcon={<ArrowBackIcon />}
            sx={{ mt: 1 }}
          >
            Back to cart
          </Button>
        </Box>

        {/* Right: order summary */}
        <Paper sx={{ p: 3, position: { md: "sticky" }, top: { md: 88 } }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
            <Typography variant="h6" fontWeight={700}>
              Order summary
            </Typography>
            <Chip size="small" color="primary" label={totalItems} />
          </Box>

          {items.map((i) => (
            <Box
              key={i.productId}
              sx={{ display: "flex", alignItems: "center", gap: 2, py: 1 }}
            >
              <Box
                component="img"
                src={i.image}
                alt={i.name}
                sx={{ width: 56, height: 56, objectFit: "cover", borderRadius: 1.5 }}
              />
              <Box sx={{ flex: 1 }}>
                <Typography fontWeight={600} variant="body2">
                  {i.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  ₹{i.price} × {i.qty}
                </Typography>
              </Box>
              <Typography fontWeight={600}>₹{i.price * i.qty}</Typography>
            </Box>
          ))}

          <Divider sx={{ my: 2 }} />

          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
            <Typography color="text.secondary">Subtotal</Typography>
            <Typography>₹{totalAmount}</Typography>
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
            <Typography color="text.secondary">Delivery</Typography>
            <Typography color="success.main" fontWeight={600}>
              Free
            </Typography>
          </Box>

          <Divider sx={{ my: 2 }} />

          <Box sx={{ display: "flex", justifyContent: "space-between" }}>
            <Typography variant="h6" fontWeight={700}>
              Total
            </Typography>
            <Typography variant="h6" fontWeight={700} color="primary">
              ₹{totalAmount}
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
}