# Security Specification — Slovenčina Studio Cloud Sync

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}/vocab/{wordId}`, `/users/{userId}/verbs/{verbId}`, and `/users/{userId}/meta/{metaId}` belongs solely to `userId`. Only an authenticated user with `request.auth.token.email_verified == true` and `request.auth.uid == userId` may read, list, create, update, or delete their own documents.
2. **No Cross-User Access**: No user can read, list, modify, or delete another user's vocabulary, verbs, or sync metadata.
3. **No PII Stored in Firestore**: Documents contain only `ownerId` (UID), Slovak/Italian learning data, booleans, and server timestamps.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on update.
5. **Bounded Sizes & Strict Keys**: Every string field is bounded (`<= 120` or `<= 80` chars), document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and unexpected "shadow" fields are rejected via `hasOnly`.
6. **Sentinel Meta Path**: Only `metaId == 'syncState'` is permitted under `/users/{userId}/meta/{metaId}`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/u1/vocab/dom` (`request.auth == null`).
2. **Unverified email write** to `/users/u1/vocab/dom` (`email_verified: false`).
3. **Cross-user read** by `u2` on `/users/u1/vocab/dom`.
4. **Owner spoofing on create**: `u1` writes `{ ownerId: "u2", sk: "dom", it: "casa", pos: "noun", createdAt: serverTimestamp, updatedAt: serverTimestamp }` to `/users/u1/vocab/dom`.
5. **Shadow field on create**: `u1` adds `isAdmin: true` to a `VocabWord` document.
6. **Oversized string poisoning**: `u1` sets `sk` to a 5,000-character string.
7. **Invalid document ID poisoning**: `u1` writes to `/users/u1/vocab/bad$id/..` or a 200-char ID.
8. **Invalid `pos` enum**: `u1` sets `pos: "hacker"`.
9. **Client-forged timestamp**: `u1` sets `createdAt` to a hardcoded past date instead of `request.time`.
10. **Immutable field mutation on update**: `u1` updates `ownerId` or `createdAt` on an existing word.
11. **Malformed verb forms map**: `u1` creates a `VerbEntry` missing `"oni"` or containing an extra key `"extra"`.
12. **Arbitrary meta document ID**: `u1` writes to `/users/u1/meta/arbitraryDoc` instead of `syncState`.
