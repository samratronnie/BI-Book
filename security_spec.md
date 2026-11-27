# BI Book Firestore Security Specification

## 1. Data Invariants
1. **User Profile PII Isolation**: A `/users/{userId}` document contains email PII and can only be read (`get`), created, or updated by the authenticated owner (`request.auth.uid == userId`) or an administrator (`isAdmin()`). Users cannot self-assign admin roles or inject shadow fields. Collection-wide `list` is strictly denied.
2. **Admin RBAC & Spoofing Resistance**: Admin privileges are derived exclusively from `/admins/{uid}` existence OR the two verified authorized publisher emails (`samratchowdhury070@gmail.com` and `bibookpresspublication@gmail.com` with `request.auth.token.email_verified == true`). Non-admins cannot create, edit, or delete `/admins/{uid}` records.
3. **Admin-Only CMS Management**: `/categories/{categoryId}`, `/contactNumbers/{numberId}`, `/siteSettings/{settingId}`, and `/books/{bookId}` are publicly readable for storefront display, while all `create`, `update`, and `delete` operations require `isAdmin()`, strict schema validation blueprints, bounded arrays, and server timestamps (`request.time`).
4. **Master Gate on Wishlist**: A `/users/{userId}/wishlist/{bookId}` document can only exist if its parent `/users/{userId}` document exists (`exists(...)`) and `request.auth.uid == userId`.
5. **Review Integrity**: `/reviews/{reviewId}` documents can be read by readers, created only by authenticated users with `userId == request.auth.uid`, `verifiedPurchase == false`, rating `1..5`, and server timestamps (`request.time`). Authors can edit `comment`/`rating`/`reviewerName`/`updatedAt` or delete; admins can moderate.
6. **Order PII & Terminal State Locking**: `/orders/{orderId}` documents contain phone and postal address PII. Both `get` and `list` enforce `resource.data.userId == request.auth.uid` (or `isAdmin()` for single-doc support). Orders must be created with `status == 'confirmed'` and cannot be updated once `status` reaches `'cancelled'` or `'delivered'` except via `isAdmin()`.
7. **Contact Message Isolation**: `/contactMessages/{messageId}` documents contain email PII and can only be created or read by their authenticated owner (`userId == request.auth.uid`) or `isAdmin()`, with strict length bounds and server timestamps.
8. **Zero-Trust Catch-All**: Every path not explicitly matched is denied by default (`match /{document=**} { allow read, write: if false; }`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Write**: Creating `/categories/cat-1` or `/reviews/rev-1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Non-Admin CMS Write**: Regular authenticated reader attempts to create/delete `/categories/philosophy`, `/contactNumbers/num-1`, or `/books/bk-01` -> `PERMISSION_DENIED`.
3. **Admin Email Spoofing**: Authenticated user with email `samratchowdhury070@gmail.com` or `bibookpresspublication@gmail.com` but `email_verified == false` attempts admin write -> `PERMISSION_DENIED`.
4. **Self-Promotion to Admin**: Regular authenticated user attempts to create `/admins/{theirUid}` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Profile or Book**: Creating `/users/user-a` with `isAdmin: true` or updating `/books/bk-01` with ghost field `featuredHack: true` -> `PERMISSION_DENIED` (`hasOnly`).
6. **System-Only Field Spoofing on Review**: Creating `/reviews/rev-3` with `verifiedPurchase: true` -> `PERMISSION_DENIED`.
7. **Cross-User PII Read on Profile**: User B calls `get` on `/users/user-a` -> `PERMISSION_DENIED`.
8. **Blanket Order List Scraping**: User B queries `/orders` without matching `userId == 'user-b'` -> `PERMISSION_DENIED`.
9. **Orphaned Wishlist Write**: User A writes `/users/user-a/wishlist/bk-01` when parent `/users/user-a` does not exist -> `PERMISSION_DENIED`.
10. **ID Poisoning Attack**: Creating `/books/invalid$id!with/junk` or >128 char ID -> `PERMISSION_DENIED` (`isValidId`).
11. **Client Timestamp Forgery & Immutable Mutation**: Creating `/categories/cat-1` with backdated `createdAt` instead of `request.time`, or updating `createdAt`/`userId` -> `PERMISSION_DENIED`.
12. **Terminal Order State Bypass & Value Poisoning**: Regular user updating a `'cancelled'` order back to `'confirmed'`, or submitting an oversized `fullDescription` (>12 items) or 5,000-character review `comment` -> `PERMISSION_DENIED`.
