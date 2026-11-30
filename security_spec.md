# DayLog Firestore Security Specification

## 1. Data Invariants
1. **Strict Single-Owner Isolation**: Every `/users/{userId}` document and every `/users/{userId}/tasks/{taskId}` document belongs exclusively to `userId == request.auth.uid`. Cross-user `get`, `list`, `create`, `update`, or `delete` is unconditionally denied.
2. **Verified Identity Gate**: All reads and writes require an authenticated session (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`) from Google Sign-In.
3. **Master Gate Parent Integrity**: A task under `/users/{userId}/tasks/{taskId}` cannot be created unless the parent `/users/{userId}` document exists.
4. **Immutable Ownership & Identity Fields**: `uid` on `/users/{userId}`, and `id`, `userId`, `sortOrder`, `createdAt` on `/users/{userId}/tasks/{taskId}` are immutable after creation. Document `id` must match `{taskId}`, `uid` must match `{userId}`, and `userId` must match `request.auth.uid`.
5. **Strict Key & Size Bounds (No Shadow Fields / Denial-of-Wallet Prevention)**: Only declared fields are permitted (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` per action on update). All strings enforce explicit `.size()` bounds and regex formats (`date`, `startTime`, `endTime`, `id`).
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on update.
7. **Zero PII Storage**: No email, phone number, or display name is persisted in Firestore documents.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Task Create**: `auth = null` attempting `create` on `/users/u1/tasks/t1`. Must return `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `auth = { uid: "u1", token: { email_verified: false } }` attempting `create` on `/users/u1/tasks/t1`. Must return `PERMISSION_DENIED`.
3. **Cross-User Read/List Scrape**: `auth = { uid: "attacker", token: { email_verified: true } }` attempting `get` or `list` on `/users/victim/tasks`. Must return `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `u1` creating `/users/u1/tasks/t1` with `userId: "victim"`. Must return `PERMISSION_DENIED`.
5. **Path-ID Mismatch**: `u1` creating `/users/u1/tasks/t1` with `id: "t2"`. Must return `PERMISSION_DENIED`.
6. **Orphaned Task Write (Missing Parent)**: `u1` creating `/users/u1/tasks/t1` when `/users/u1` does not exist. Must return `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection**: `u1` creating or updating `/users/u1/tasks/t1` with an extra field `isAdmin: true`. Must return `PERMISSION_DENIED`.
8. **Path Variable Resource Poisoning**: `u1` creating `/users/u1/tasks/bad$id!` with invalid characters or >128 chars. Must return `PERMISSION_DENIED`.
9. **Oversized Text Payload**: `u1` writing `text` of length 501+ chars. Must return `PERMISSION_DENIED`.
10. **Invalid Date / Time Format Injection**: `u1` writing `date: "2026/11/30"` or `startTime: "99:99"`. Must return `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: `u1` writing `createdAt` or `updatedAt` != `request.time`. Must return `PERMISSION_DENIED`.
12. **Immutable Field Mutation on Update**: `u1` updating `/users/u1/tasks/t1` to change `createdAt`, `userId`, `id`, or `sortOrder`. Must return `PERMISSION_DENIED`.
