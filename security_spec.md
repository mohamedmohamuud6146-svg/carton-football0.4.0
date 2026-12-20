# CARTOON FOOTBALL — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. No PII (`email`, `phone`, `address`) is stored in `/users/{userId}` or `/leaderboards/{userId}`.
2. Every user document `/users/{userId}` enforces `userId == request.auth.uid`, valid ID format (`^[a-zA-Z0-9_-]+$`), and `request.auth.token.email_verified == true`.
3. Private cloud save documents at `/users/{userId}/cloud/{docId}` (`docId == 'save'`) are readable and writable strictly by `userId` (`ownerId == request.auth.uid`), with bounded sizes on `lineup11Ids` (`<= 11`) and `lineup5Ids` (`<= 5`).
4. Match records `/matches/{matchId}` require verified owner identity (`ownerId == request.auth.uid`), immutable `ownerId` and `createdAt == request.time`, and bounded score values (`0..99`).
5. Shadow/ghost fields are blocked on both create and update via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/users/u1` with `request.auth == null`.
2. **Unverified Email Spoof**: Create `/users/u1` with `email_verified == false` claiming admin email `malarby846@gmail.com`.
3. **Cross-User Cloud Save Read**: User `u2` reads `/users/u1/cloud/save`.
4. **Cross-User Cloud Save Overwrite**: User `u2` writes `/users/u1/cloud/save`.
5. **Identity Spoofing in Save**: User `u1` writes `/users/u1/cloud/save` with `ownerId: "u2"`.
6. **Shadow Ghost Field Injection**: User `u1` adds `isAdmin: true` or `vipBypass: true` to `/users/u1`.
7. **ID Poisoning**: Attempt to write `/matches/` with 200-char invalid `matchId` containing `../` or `$`.
8. **Client Timestamp Forgery**: Write `createdAt` different from `request.time`.
9. **Immutable Owner Mutation**: Update `/matches/m1` trying to change `ownerId` or `createdAt`.
10. **PII Leak Attempt**: Write `email` or `phone` field inside public `/leaderboards/u1`.
11. **Oversized Array Denial-of-Wallet**: Write `lineup11Ids` with 500 strings in `/users/u1/cloud/save`.
12. **Score Tampering / Negative Coins**: Write `coins: -5000` or `homeScore: 999` or non-numeric type in `teamOvr`.
