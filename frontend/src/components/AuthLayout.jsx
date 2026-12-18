import { Box, Typography } from "@mui/material";
import StorefrontIcon from "@mui/icons-material/Storefront";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";

const perks = [
  { icon: <PaymentsOutlinedIcon />, text: "Pay on delivery with Cash on Delivery" },
  { icon: <LocalShippingOutlinedIcon />, text: "Track and manage all your orders" },
  { icon: <VerifiedUserOutlinedIcon />, text: "Secure login to protect your account" },
];

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <Box
      sx={{
        minHeight: { xs: "calc(100vh - 56px)", sm: "calc(100vh - 64px)" },
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
      }}
    >
      {/* Left: branding panel (sirf desktop pe) */}
      <Box
        sx={(t) => ({
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
          p: 8,
          color: "#fff",
          background: `linear-gradient(135deg, ${t.palette.primary.dark} 0%, ${t.palette.primary.main} 100%)`,
        })}
      >
        {/* decorative circles */}
        <Box
          sx={{
            position: "absolute",
            width: 320,
            height: 320,
            borderRadius: "50%",
            bgcolor: "rgba(255,255,255,0.08)",
            top: -100,
            right: -100,
          }}
        />
        <Box
          sx={{
            position: "absolute",
            width: 220,
            height: 220,
            borderRadius: "50%",
            bgcolor: "rgba(255,255,255,0.06)",
            bottom: -70,
            left: -70,
          }}
        />

        <Box sx={{ position: "relative", zIndex: 1 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3 }}>
            <StorefrontIcon sx={{ fontSize: 44 }} />
            <Typography variant="h4" fontWeight={800}>
              MyShop
            </Typography>
          </Box>
          <Typography variant="h5" sx={{ mb: 4, opacity: 0.95 }}>
            Everything you need, delivered to your door.
          </Typography>

          {perks.map((p) => (
            <Box key={p.text} sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
              {p.icon}
              <Typography>{p.text}</Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Right: form */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", p: 3 }}>
        <Box sx={{ width: "100%", maxWidth: 420 }}>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            {title}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 4 }}>
            {subtitle}
          </Typography>
          {children}
        </Box>
      </Box>
    </Box>
  );
}