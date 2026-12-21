# Backend security migration

This branch is the isolated migration workspace. Production `main` is unchanged.

## Server environment variables

Configure these locally in an ignored `.env` file and in Netlify environment-variable settings:

- `FIREBASE_SERVICE_ACCOUNT_JSON`: complete Firebase service-account JSON.
- `ADMIN_UID`: exact Firebase Authentication UID allowed to use admin APIs.
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: only when server-side storage operations are introduced.

Never commit real credentials or place service-account / Supabase service-role secrets in browser JavaScript.

## Shared backend foundation

- `netlify/functions/lib/firebase-admin.mjs` initializes Firebase Admin once per warm function instance.
- `netlify/functions/lib/auth.mjs` verifies revocable Firebase ID tokens and enforces the configured admin UID.
- `netlify/functions/lib/responses.mjs` provides consistent no-store JSON responses.

Admin endpoints must call `requireAdmin(event)` before reading or mutating private data. A frontend route guard is not authorization.

## Not yet migrated

Checkout writes, product/order/coupon/special-product CRUD, image-storage mutations, Excel export, and Firestore rules are intentionally not changed by this foundation commit. They must be migrated and tested before restrictive rules are deployed. Do not deploy deny-all rules against the current production site.

## Local setup

1. Copy `.env.example` to `.env`.
2. Fill the values locally; do not commit `.env`.
3. Run Netlify Functions locally with Netlify CLI.
4. Verify the health endpoint and add authenticated endpoint tests as each API is introduced.
