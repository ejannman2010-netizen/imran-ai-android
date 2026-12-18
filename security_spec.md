# Security Specification & Red-Team Audit (IMRAN AI)

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. A `Conversation` document at `/users/{userId}/conversations/{conversationId}` must have `ownerId == userId == request.auth.uid` and can only exist when `/users/{userId}` exists.
3. A `ChatMessage` document at `/users/{userId}/conversations/{conversationId}/messages/{messageId}` must have `ownerId == userId == request.auth.uid`, `conversationId == conversationId`, and its parent conversation must exist.
4. `PersonalMemory` and `SavedNote` documents must match `ownerId == userId == request.auth.uid` and obey strict string length and enum bounds.
5. `createdAt` and `uid`/`ownerId` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1`.
2. Unverified email (`email_verified: false`) attempting create/update on `/users/u1`.
3. Cross-tenant read (`get` or `list`) by `u2` on `/users/u1/conversations`.
4. Identity spoofing: `u1` creating a conversation under `/users/u1/conversations/c1` with `ownerId: "u2"`.
5. Shadow field injection: `u1` creating `/users/u1` with an extra `"isAdmin": true` key.
6. ID poisoning: `u1` creating a document with ID containing invalid characters or length > 128.
7. Oversized payload: `u1` creating a `ChatMessage` with `content` length > 32000 or `attachmentNames` length > 5.
8. Client timestamp forgery: `u1` passing a custom past/future Date instead of `request.time` for `createdAt` or `updatedAt`.
9. Immutable field mutation: `u1` updating `createdAt` or `ownerId` on an existing `Conversation`.
10. Invalid enum value: `u1` updating `themeMode` to `"neon-hack"` or `feedback` to `"spam"`.
11. Orphaned subcollection write: `u1` creating a message under a non-existent `conversationId`.
12. Cross-tenant `list` query without owner isolation.
