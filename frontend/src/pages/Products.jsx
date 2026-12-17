import { useEffect, useState } from "react";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  // Phase 9 me yahan cart ka asli logic aayega
  const handleAddToCart = (product) => {
    console.log("Add to cart:", product.name);
  };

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
        {products.map((p) => (
          <ProductCard key={p._id} product={p} onAddToCart={handleAddToCart} />
        ))}
      </div>
    </div>
  );
}