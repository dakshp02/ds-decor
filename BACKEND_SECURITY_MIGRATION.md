# Backend security migration

This branch is the isolated migration workspace. Production `main` is unchanged.

## Required Netlify environment variables

Configure these in Netlify site settings (and locally in an ignored `.env` file when testing):

- `FIREBASE_SERVICE_ACCOUNT_JSON`: complete Firebase service-account JSON.
- `ADMIN_UID`: exact Firebase Authentication UID allowed to use admin APIs.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key. Server-side only.

Never commit real credentials or put service-account / Supabase service-role secrets in browser JavaScript. Do not send these secrets in chat.

## Backend authorization

- `netlify/functions/lib/firebase-admin.mjs` initializes Firebase Admin.
- `netlify/functions/lib/auth.mjs` verifies revocable Firebase ID tokens and enforces the configured admin UID.
- `netlify/functions/lib/responses.mjs` provides consistent no-store JSON responses.
- Every admin endpoint calls `requireAdmin(event)` before reading or mutating private data.

## Migrated endpoints

- `admin-products`: protected product list/create/update/delete.
- `admin-special-products`: protected special-product list/create/update/delete.
- `admin-coupons`: protected coupon list/create/update/delete, including duplicate-code validation.
- `admin-orders`: protected order list/update/delete and server-calculated delivery totals.
- `admin-image`: protected Supabase Storage upload/delete. The service-role key remains on the server.
- `checkout-create-order`: public checkout endpoint that reloads current product prices and availability, validates coupon rules, calculates totals, and creates the order in a Firestore transaction. Client-submitted prices and discounts are not trusted.

The admin pages call these functions through `admin/api.js`. The customer checkout still reads public product and coupon catalogue data for display; final order creation and all price/coupon validation happen on the server.

## Before production handover

1. Configure all four environment variables in Netlify.
2. Confirm `ADMIN_UID` is the UID of the intended Firebase admin account.
3. Run `npm install` and deploy a Netlify branch preview.
4. Test admin login, product CRUD, image upload/replacement/deletion, special-product CRUD, coupon CRUD, order status changes, delivery charge saving, and WhatsApp final-bill flow.
5. Test checkout with no coupon, a valid coupon, an expired/inactive/used-up coupon, changed product price, unavailable product, and multiple cart items.
6. Confirm the order is saved once and WhatsApp receives the server-calculated amounts.
7. Inspect Netlify function logs for configuration/runtime errors.

## Firestore rules warning

Do not deploy restrictive or deny-all Firestore rules yet. Public catalogue reads and any remaining site features must be checked against the actual rules and tested first. Admin writes and checkout order creation are now routed through the backend, but a full rules audit and deployed regression test are still required before claiming the whole site is secure.
