# Security Specification

## 1. Data Invariants
1. A Team document (`/tournaments/{tournamentId}/teams/{teamId}`) cannot exist without an existing parent Tournament (`exists(/databases/$(database)/documents/tournaments/$(tournamentId))`) and must match `tournamentId`.
2. A Match document (`/matches/{matchId}`) must reference an existing Tournament (`tournamentId`).
3. A BallEvent document (`/matches/{matchId}/balls/{ballId}`) can ONLY be created when the parent Match exists AND `sport` is `'tapeball'` or `'cricket'`, preventing live ball-by-ball scoring on non-cricket sports.
4. Safety codes are stored strictly as 64-char SHA-256 hashes in `/safetyCodes/{codeHash}`. Collection `list` on `/safetyCodes` is forbidden to non-admins so codes cannot be enumerated.
5. An `authorizedUsers/{userId}` document can only be self-claimed when `userId == request.auth.uid`, `email_verified == true`, `redeemedCodeHash` points to an existing active `/safetyCodes/{codeHash}`, and the requested `role` matches that safety code's `role`.
6. Owner-only `/adminCodeRecords/{codeHash}` is isolated strictly to Master Admin (`waqarahmadq1@gmail.com`) and verified admins (`email_verified == true`).
7. `authorizedUsers/{userId}` contains user email PII and can only be read by the document owner (`request.auth.uid == userId`) or admins (`isAdmin()`).

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/tournaments/t1`.
2. Non-admin authenticated user attempting to create a `/tournaments/t1` document.
3. Authenticated scorer attempting to inject shadow field `isSuperAdmin: true` into `/authorizedUsers/{uid}`.
4. User attempting to self-assign `role: "admin"` using a `scorer`-tier safety code.
5. User attempting to claim `/authorizedUsers/{uid}` with an inactive (`active: false`) safety code.
6. User attempting to claim `/authorizedUsers/{otherUid}` for a different UID.
7. User attempting to `list` `/safetyCodes` to scrape hashes.
8. Scorer attempting to create a `/matches/{matchId}/balls/{ballId}` entry on a `football` match.
9. User attempting to forge `createdAt` timestamp on `/tournaments/t1` (`createdAt != request.time`).
10. Attacker passing a 500-char junk document ID to `/matches/{longId}`.
11. Unverified email token spoofing `waqarahmadq1@gmail.com` with `email_verified: false`.
12. Non-owner user attempting `get` or `list` on `/authorizedUsers` to harvest emails.
