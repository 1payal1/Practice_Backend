import {
  Card,
  CardMedia,
  CardContent,
  CardActions,
  Typography,
  Button,
  Chip,
  Box,
} from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";

const FALLBACK_IMAGE = "https://placehold.co/600x450?text=No+Image";

export default function ProductCard({ product, inCartQty, onAddToCart }) {
  const outOfStock = product.stock === 0;
  const maxReached = !outOfStock && inCartQty >= product.stock;

  let stockChip = <Chip size="small" color="success" label="In stock" />;
  if (outOfStock) {
    stockChip = <Chip size="small" color="error" label="Out of stock" />;
  } else if (product.stock <= 5) {
    stockChip = <Chip size="small" color="warning" label={`Only ${product.stock} left`} />;
  }

  let buttonLabel = "Add to Cart";
  if (outOfStock) buttonLabel = "Unavailable";
  else if (maxReached) buttonLabel = "Max in cart";

  return (
    <Card
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        transition: "transform 0.2s, box-shadow 0.2s",
        "&:hover": { transform: "translateY(-4px)", boxShadow: 6 },
      }}
    >
      <CardMedia
        component="img"
        height="190"
        image={product.image || FALLBACK_IMAGE}
        alt={product.name}
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = FALLBACK_IMAGE;
        }}
        sx={{ objectFit: "cover" }}
      />

      <CardContent sx={{ flexGrow: 1 }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          {product.name}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            mb: 1.5,
          }}
        >
          {product.description}
        </Typography>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Typography variant="h6" color="primary" fontWeight={700}>
            ₹{product.price}
          </Typography>
          {stockChip}
        </Box>
      </CardContent>

      <CardActions sx={{ p: 2, pt: 0 }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddShoppingCartIcon />}
          disabled={outOfStock || maxReached}
          onClick={() => onAddToCart(product)}
        >
          {buttonLabel}
        </Button>
      </CardActions>
    </Card>
  );
}