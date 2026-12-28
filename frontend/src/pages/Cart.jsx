import { Link as RouterLink } from "react-router-dom";
import {
  Container,
  Typography,
  Paper,
  Box,
  IconButton,
  Button,
  Divider,
  Chip,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteIcon from "@mui/icons-material/Delete";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useDispatch, useSelector } from "react-redux";
import {
  increaseQty,
  decreaseQty,
  removeItem,
  selectCartItems,
  selectTotalItems,
  selectTotalAmount,
} from "../store/cartSlice";

export default function Cart() {
  const dispatch = useDispatch();
  const items = useSelector(selectCartItems);
  const totalItems = useSelector(selectTotalItems);
  const totalAmount = useSelector(selectTotalAmount);

  // ---------- Empty state ----------
  if (items.length === 0) {
    return (
      <Container maxWidth="sm" sx={{ py: 10, textAlign: "center" }}>
        <Box
          sx={{
            width: 120,
            height: 120,
            mx: "auto",
            mb: 3,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: (t) => alpha(t.palette.primary.main, 0.1),
          }}
        >
          <ShoppingCartIcon sx={{ fontSize: 56, color: "primary.main" }} />
        </Box>
        <Typography variant="h5" fontWeight={700} gutterBottom>
          Your cart is empty
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Looks like you haven't added anything yet. Let's find something you'll love.
        </Typography>
        <Button
          variant="contained"
          size="large"
          component={RouterLink}
          to="/"
          startIcon={<ArrowBackIcon />}
        >
          Start shopping
        </Button>
      </Container>
    );
  }

  // ---------- Cart with items ----------
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
        <Typography variant="h4">Shopping Cart</Typography>
        <Chip label={`${totalItems} ${totalItems === 1 ? "item" : "items"}`} color="primary" />
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
          alignItems: "start",
        }}
      >
        {/* Items */}
        <Box>
          {items.map((item) => (
            <Paper
              key={item.productId}
              sx={{
                p: 2,
                mb: 2,
                display: "flex",
                alignItems: "center",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              <Box
                component="img"
                src={item.image}
                alt={item.name}
                sx={{ width: 96, height: 96, objectFit: "cover", borderRadius: 2 }}
              />

              <Box sx={{ flex: 1, minWidth: 160 }}>
                <Typography fontWeight={600}>{item.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  ₹{item.price} each
                </Typography>
                {item.qty >= item.stock && (
                  <Typography variant="caption" color="warning.main">
                    Max available quantity reached
                  </Typography>
                )}
              </Box>

              {/* Quantity pill */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                }}
              >
                <IconButton
                  size="small"
                  onClick={() => dispatch(decreaseQty(item.productId))}
                  disabled={item.qty <= 1}
                  aria-label="decrease quantity"
                >
                  <RemoveIcon fontSize="small" />
                </IconButton>
                <Typography sx={{ minWidth: 32, textAlign: "center", fontWeight: 600 }}>
                  {item.qty}
                </Typography>
                <IconButton
                  size="small"
                  onClick={() => dispatch(increaseQty(item.productId))}
                  disabled={item.qty >= item.stock}
                  aria-label="increase quantity"
                >
                  <AddIcon fontSize="small" />
                </IconButton>
              </Box>

              <Typography fontWeight={700} sx={{ minWidth: 80, textAlign: "right" }}>
                ₹{item.price * item.qty}
              </Typography>

              <IconButton
                color="error"
                onClick={() => dispatch(removeItem(item.productId))}
                aria-label="remove item"
              >
                <DeleteIcon />
              </IconButton>
            </Paper>
          ))}
        </Box>

        {/* Summary */}
        <Paper sx={{ p: 3, position: { md: "sticky" }, top: { md: 88 } }}>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Order Summary
          </Typography>

          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
            <Typography color="text.secondary">
              Subtotal ({totalItems} {totalItems === 1 ? "item" : "items"})
            </Typography>
            <Typography>₹{totalAmount}</Typography>
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
            <Typography color="text.secondary">Delivery</Typography>
            <Typography color="success.main" fontWeight={600}>
              Free
            </Typography>
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
            <Typography color="text.secondary">Payment</Typography>
            <Typography>Choose at checkout</Typography>
          </Box>

          <Divider sx={{ my: 2 }} />

          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 3 }}>
            <Typography variant="h6" fontWeight={700}>
              Total
            </Typography>
            <Typography variant="h6" fontWeight={700} color="primary">
              ₹{totalAmount}
            </Typography>
          </Box>

          <Button
            fullWidth
            size="large"
            variant="contained"
            component={RouterLink}
            to="/checkout"
            endIcon={<ArrowForwardIcon />}
            sx={{ mb: 1 }}
          >
            Proceed to Checkout
          </Button>
          <Button
            fullWidth
            component={RouterLink}
            to="/"
            startIcon={<ArrowBackIcon />}
          >
            Continue shopping
          </Button>
        </Paper>
      </Box>
    </Container>
  );
}