import { useEffect, useState } from "react";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import { useCart } from "../context/CartContext";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { items, addToCart } = useCart();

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

  if (loading) return <p style={{ padding: 16 }}>Loading products...</p>;
  if (error) return <p style={{ padding: 16, color: "red" }}>{error}</p>;
  if (products.length === 0) return <p style={{ padding: 16 }}>No products found</p>;

  return (
    <div style={{ padding: 16 }}>
      <h2>Products</h2>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: 16,
        }}
      >
        {products.map((p) => {
          const inCart = items.find((i) => i.productId === p._id);
          return (
            <ProductCard
              key={p._id}
              product={p}
              inCartQty={inCart ? inCart.qty : 0}
              onAddToCart={addToCart}
            />
          );
        })}
      </div>
    </div>
  );
}