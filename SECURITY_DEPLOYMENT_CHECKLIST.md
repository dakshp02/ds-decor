# Security deployment checklist

This repository currently contains client-side Firebase authentication code and a Supabase publishable key. A publishable Supabase key is intended for browser use; access control must be enforced by backend policies.

## Current findings

- No Firebase Firestore Security Rules file is tracked in this repository.
- No Firebase Storage Rules file is tracked in this repository.
- No Supabase migration or storage-policy definition is tracked in this repository.
- The admin pages redirect users who are not signed in, but the client code does not verify an administrator custom claim or an explicit administrator allowlist.
- Client-side checks and hidden admin pages are not authorization boundaries. Firestore and Supabase must reject unauthorized reads and writes independently.

## Required before production

1. Export and review the currently deployed Firestore Rules from the Firebase project.
2. Confirm how administrator identities are defined. Prefer Firebase Authentication custom claims (for example, `admin: true`) set only by a trusted server/Admin SDK process.
3. Add and test Firestore Rules that:
   - allow public read access only to the product and special-product fields needed by the storefront;
   - allow order creation only with validated customer/order fields and bounded quantities/prices;
   - prevent customers from reading, editing, or deleting other customers' orders;
   - allow only administrators to read/update/delete all orders and manage products/coupons;
   - protect coupon usage updates against arbitrary client changes.
4. Review Supabase Storage policies for the `products` bucket. Public image reads may be intentional, but uploads, updates and deletes should require a trusted administrator identity. Firebase Authentication does not automatically authenticate a user to Supabase; configure a verified integration or use a trusted backend.
5. Test rules with Firebase Emulator Suite and Supabase policy tests before deployment.
6. Keep service-role keys and Firebase Admin SDK credentials on a trusted server only. Never place them in browser JavaScript.

## Deployment status

No backend rules were changed by the Phase 3 source-code pass because the deployed policy state, administrator identity model, and required public access behavior are not available in this repository. Do not interpret this checklist as proof that the live backend is secure.
