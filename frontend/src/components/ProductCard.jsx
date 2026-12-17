export default function ProductCard({ product, inCartQty, onAddToCart }) {
  const outOfStock = product.stock === 0;
  const maxReached = !outOfStock && inCartQty >= product.stock;

  let label = "Add to Cart";
  if (outOfStock) label = "Unavailable";
  else if (maxReached) label = "Max quantity in cart";

  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: 8,
        padding: 12,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <img
        src={product.image}
        alt={product.name}
        style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 4 }}
      />
      <h3 style={{ margin: 0 }}>{product.name}</h3>
      <p style={{ margin: 0, color: "#555", fontSize: 14 }}>
        {product.description}
      </p>
      <strong>₹{product.price}</strong>
      <small style={{ color: outOfStock ? "red" : "green" }}>
        {outOfStock ? "Out of stock" : `${product.stock} in stock`}
      </small>
      <button
        disabled={outOfStock || maxReached}
        onClick={() => onAddToCart(product)}
      >
        {label}
      </button>
    </div>
  );
}