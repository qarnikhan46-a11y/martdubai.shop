# Security Specification — MART DUBAI.SHOP (Firestore)

## 1. Data Invariants
1. Public catalog (`/store/settings`, `/categories`, `/products`, `/banners`, `/dealSections`) is readable by anyone and writable strictly by verified Admin (`request.auth.token.email == 'qarnikhan46@gmail.com' && request.auth.token.email_verified == true` or doc in `/admins/{uid}`).
2. `/discounts/{code}` supports single-document `get` by exact coupon code for checkout validation; `list` and writes are strictly Admin-only.
3. `/orders/{orderId}` stores customer PII (`customerName`, `customerPhone`, `deliveryAddress`). `get`, `list`, `update`, and `delete` are strictly Admin-only. Public `create` is allowed strictly with `status == 'Pending'`, `paymentMethod == 'COD'`, `createdAt == request.time`, `updatedAt == request.time`, bounded `items.size() <= 30`, no shadow fields, and atomic `existsAfter(/orderTrack/{trackKey})`.
4. `/orderTrack/{trackKey}` stores zero PII and is keyed by an unguessable SHA-256 hex (`orderNumber:normalizedPhone`). `list` is always denied; `get` requires the exact hash; `create` requires atomic `existsAfter(/orders/{orderId})`; updates/deletes are strictly Admin-only.
5. `/visitors/{sessionId}` allows anonymous heartbeat writes with strict bounded fields and `updatedAt == request.time`; only Admin can `list` or `delete`.

## 2. Dirty Dozen Attack Payloads (must return PERMISSION_DENIED)
1. Unauthenticated write to `/products/1`
2. Authenticated non-admin write to `/store/settings`
3. Spoofed admin email (`email: 'qarnikhan46@gmail.com'`, `email_verified: false`) reading `/orders`
4. Shadow field injection (`isAdmin: true`) on `/orders/{orderId}` create
5. Order created with `status: 'Delivered'` instead of `'Pending'`
6. Order created with client-spoofed `createdAt` timestamp instead of `request.time`
7. Order created without matching atomic `/orderTrack/{trackKey}` batch write
8. Unauthenticated `list` on `/orders` (PII scraping)
9. Unauthenticated `list` on `/orderTrack` (enumeration)
10. Unauthenticated `list` on `/discounts` (coupon scraping)
11. Poisoned 1.5KB junk document ID on `/orders/{badId}`
12. Value poisoning: updating `/orders/{orderId}` with invalid `status` or extra field
