# Firestore Security Specification

## Data Invariants
1. All documents default to deny unless explicitly matched.
2. `workspace_profiles/{userId}` can only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
3. Every `workspace_profiles` write enforces strict key allowlisting (`hasAll` + `hasOnly`), string length bounds (`displayName <= 120`), enum allowlisting (`lastVisitedApp in ['portfolio', 'jobflow', 'devpulse', 'campusconnect']`), immutable `uid` and `createdAt`, and server timestamp verification (`request.time`).
4. No unauthenticated or cross-user list queries are permitted on `workspace_profiles`.

## Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `get` on `/workspace_profiles/userA`
2. Authenticated `userB` attempting `get` on `/workspace_profiles/userA`
3. Unverified email user (`email_verified: false`) attempting `create` on `/workspace_profiles/userA`
4. Shadow field injection (`isAdmin: true`) during `create` on `/workspace_profiles/userA`
5. Shadow field injection (`role: "superadmin"`) during `update` on `/workspace_profiles/userA`
6. Identity spoofing (`uid: "userB"`) when creating `/workspace_profiles/userA`
7. Oversized string DoS (`displayName` > 120 chars) on `create`
8. Invalid enum value (`lastVisitedApp: "admin_panel"`) on `update`
9. Client-spoofed timestamp (`createdAt: "2020-01-01"`) instead of `request.time`
10. Mutating immortal `createdAt` field during `update`
11. Poisoned document ID (`/workspace_profiles/../../etc/passwd`)
12. Collection-wide scraping `list` query by `userB` on `/workspace_profiles`
