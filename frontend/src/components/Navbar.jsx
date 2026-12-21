import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Badge,
  IconButton,
  Box,
} from "@mui/material";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import StorefrontIcon from "@mui/icons-material/Storefront";
import { useDispatch, useSelector } from "react-redux";
import { logout, selectUser, selectIsLoggedIn } from "../store/authSlice";
import { selectTotalItems } from "../store/cartSlice";

export default function Navbar() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const isLoggedIn = useSelector(selectIsLoggedIn);
  const totalItems = useSelector(selectTotalItems);
  const navigate = useNavigate();

  const handleLogout = () => {
  dispatch(logout());
  navigate("/login"); 
  };

  return (
    <AppBar position="sticky" elevation={0}>
      <Toolbar sx={{ gap: 1 }}>
        <Box
          component={RouterLink}
          to="/"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            color: "inherit",
            textDecoration: "none",
            flexGrow: 1,
          }}
        >
          <StorefrontIcon />
          <Typography variant="h6" fontWeight={700}>
            MyShop
          </Typography>
        </Box>

        <IconButton component={RouterLink} to="/cart" color="inherit" aria-label="cart">
          <Badge badgeContent={totalItems} color="secondary" showZero>
            <ShoppingCartIcon />
          </Badge>
        </IconButton>

        {isLoggedIn ? (
          <>
            <Button color="inherit" component={RouterLink} to="/orders">
              My Orders
            </Button>
            <Typography sx={{ display: { xs: "none", sm: "block" } }}>
              Hi, {user.name}
            </Typography>
            <Button color="inherit" variant="outlined" onClick={handleLogout}>
              Logout
            </Button>
          </>
        ) : (
          <>
            <Button color="inherit" component={RouterLink} to="/login">
              Login
            </Button>
            <Button variant="contained" color="secondary" component={RouterLink} to="/signup">
              Signup
            </Button>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}