# D's Decoart E-commerce Website

A multi-page gifting storefront with a Firebase-backed product catalogue, cart, checkout/order workflow, and an admin dashboard.

## Customer pages
- Home, About, Contact, Products and Product Details
- Personalized-gift showcase
- Shopping cart and checkout
- Terms and order confirmation

## Admin
- Product and personalized-product management
- Order management and Excel export
- Coupon management

## Technology
- HTML, CSS and JavaScript ES modules
- Firebase Authentication and Cloud Firestore
- Supabase Storage for product images

## Local testing
Run from the project root:

```powershell
python -m http.server 5500
```

Open http://127.0.0.1:5500/.

Do not open HTML files directly from the filesystem; ES module imports require an HTTP server.

## Important production checks
- Verify Firestore Security Rules and Supabase Storage policies before launch.
- Never put Firebase Admin or Supabase service-role credentials in frontend files.
- Test the full order workflow and all contact links before accepting real orders.
- Contact form enquiries currently open WhatsApp; they are not stored as website messages.
- Newsletter signup is not connected to an email-marketing service.
