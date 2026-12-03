# Security Specification & Payload-First TDD

## Data Invariants
1. **Product Catalog Integrity**: Only verified administrators (Google Sign-In with `email_verified == true` and bootstrapped admin email or `/admins/{uid}`) can create, edit, or delete products across the 13 fixed categories (`gents-winter` through `other-categories`), including optional `badge` (`<= 24` chars) and bounded `imageUrl`/`images` (`<= 150000` chars, HTTPS/asset/image data URL).
2. **Guest Review Integrity**: Reviews at `/products/{productId}/reviews/{reviewId}` allow guest creation (`userId == 'guest'`) only when an existing parent product exists, `rating` is an integer in `[1..5]`, `authorName` (`1..80` chars) and `comment` (`2..600` chars) satisfy strict bounds, and `createdAt`/`updatedAt` match `request.time`. Updates and deletions are restricted to verified administrators.
3. **Store Settings Access**: `settings/store` is publicly readable (`get` only on `'store'`) so checkout can calculate Inside Dhaka (`80`), Sub Dhaka (`100`), and Outside Dhaka (`130`) charges and WhatsApp redirects dynamically, and writable exclusively by verified administrators.
4. **Zero Database Order Processing**: Orders are never written to Firestore; customers send their pre-filled order directly to WhatsApp via client-side `wa.me` links, eliminating server-side customer PII storage.
5. **Privilege Escalation Guard**: Users cannot self-assign admin status in `/admins/{adminUid}`. Admin checks verify `email_verified == true`.
6. **Temporal & ID Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` with max length 128.
7. **Admin Credentials Isolation**: `/admin_credentials/primary` stores only salted PBKDF2-SHA256 digests (`64`-char hex `passwordHash`, `16..64`-char hex `salt`, `'pbkdf2-sha256-120k'`) and is readable/writable strictly by verified `isAdmin()` matching `request.auth.uid` and `request.auth.token.email`, with `list` and `delete` denied.

## Dirty Dozen Payloads (Verified Denied)
1. Shadow ghost field injection on product (`isAdminApproved: true`) -> DENIED
2. Invalid product category injection (`category: 'unknown-cat'`) -> DENIED
3. Unverified admin email spoof (`email_verified: false`) -> DENIED
4. Self-assigned admin escalation (`/admins/attacker_uid`) -> DENIED
5. Non-admin price tampering (`/products/prod1` update) -> DENIED
6. Non-admin store settings overwrite (`/settings/store` update) -> DENIED
7. Oversized comment or rating out of range on guest review (`rating: 9`) -> DENIED
8. Blanket settings list scraping (`/settings` list) -> DENIED
9. Oversized badge (`badge` > 24 chars) -> DENIED
10. Unsafe `javascript:` URL in `imageUrl` -> DENIED
11. Immutable `createdAt` tampering on product update -> DENIED
12. Unbounded `images` array (> 6 items) -> DENIED
13. Unauthenticated or non-admin read/write on `/admin_credentials/primary` -> DENIED
14. Plaintext password write or mismatched `updatedByUid` on `/admin_credentials/primary` -> DENIED
