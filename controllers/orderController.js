// placeOrder function likho (ye protected route hoga — login zaroori):
// Request body se items[] aur address lo
// Har item ke liye DB me check karo stock available hai ya nahi
// Agar kisi bhi item ka stock kam hai → error return karo
// Sab valid ho toh: Product.stock ko deduct karo (stock -= qty)
// totalAmount calculate karo (price × qty sum)
// Order document create karo (paymentMethod: "COD", status: "Placed")
// Important (data integrity): Ideally MongoDB transaction use karo (mongoose session) 
// taaki stock deduct aur order create dono ek saath succeed/fail
//  ho — abhi practice project hai toh simple sequential bhi chalega,
//  but comment daal do "TODO: use transaction in production"