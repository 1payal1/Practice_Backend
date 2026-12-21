import { useEffect, useState } from "react";
import { Container, Typography, Box, Skeleton, Alert, Snackbar } from "@mui/material";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, selectCartItems } from "../store/cartSlice";

const gridSx = {
  display: "grid",
  gap: 3,
  gridTemplateColumns: {
    xs: "1fr",
    sm: "repeat(2, 1fr)",
    md: "repeat(3, 1fr)",
    lg: "repeat(4, 1fr)",
  },
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addedName, setAddedName] = useState("");
  const dispatch = useDispatch();
  const items = useSelector(selectCartItems);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const { data } = await api.get("/products");
        setProducts(data);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load products");
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  const handleAdd = (product) => {
    dispatch(addToCart(product));
    setAddedName(product.name);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Products
      </Typography>

      {error && <Alert severity="error">{error}</Alert>}

      {loading && (
        <Box sx={gridSx}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={340} />
          ))}
        </Box>
      )}

      {!loading && !error && products.length === 0 && (
        <Typography color="text.secondary">No products found</Typography>
      )}

      {!loading && !error && products.length > 0 && (
        <Box sx={gridSx}>
          {products.map((p) => {
            const inCart = items.find((i) => i.productId === p._id);
            return (
              <ProductCard
                key={p._id}
                product={p}
                inCartQty={inCart ? inCart.qty : 0}
                onAddToCart={handleAdd}
              />
            );
          })}
        </Box>
      )}

      <Snackbar
        open={Boolean(addedName)}
        autoHideDuration={2000}
        onClose={() => setAddedName("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity="success" variant="filled" onClose={() => setAddedName("")}>
          {addedName} added to cart
        </Alert>
      </Snackbar>
    </Container>
  );
}