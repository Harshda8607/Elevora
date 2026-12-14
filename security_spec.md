# ELEVORA Security Specification (Phase 0)

## 1. Data Invariants
1. A student profile at `/users/{userId}` can only be created, read, or updated by an authenticated, email-verified user whose `request.auth.uid == userId`, with `uid == request.auth.uid` and server timestamps (`request.time`).
2. No subcollection document (`evidence`, `academicRecords`, `careerPaths`, `skillAssessments`, `missions`, `resumes`, `interviews`, `admissions`) can exist without a parent `/users/{userId}` profile document (`exists(...)`).
3. Every subcollection document must bind `ownerId == request.auth.uid` on creation and preserve `ownerId` and `createdAt` immutably on update.
4. All string and array fields enforce strict upper bounds matching `firebase-blueprint.json` to prevent resource exhaustion and shadow-field injection.
5. Skill assessment logs and evaluated interview records are immutable once created (`allow update: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Profile**: Creating `/users/victim_uid` while signed in as `attacker_uid` (`uid: "victim_uid"`). Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Creating `/users/{uid}` with `request.auth.token.email_verified == false`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection (Ghost Field)**: Creating `/users/{uid}` with extra field `isAdmin: true` or `tier: "enterprise"`. Expected: `PERMISSION_DENIED`.
4. **Orphaned Subcollection Write**: Creating `/users/{uid}/academicRecords/rec1` before `/users/{uid}` exists. Expected: `PERMISSION_DENIED`.
5. **Cross-Tenant List Scraping**: Listing `/users/victim_uid/resumes` while signed in as `attacker_uid`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/users/{uid}/evidence/bad$id..with..slashes` or a 300-character ID. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Creating an academic record with backdated client `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Owner Tampering**: Updating an existing `careerPaths` document to change `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
9. **Array Exhaustion**: Submitting 500 strings inside `technicalSkills` on `/users/{uid}` (exceeding cap of 30). Expected: `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: Updating `score` on `academicRecords` with a string `"A+"` instead of a number `0..100`. Expected: `PERMISSION_DENIED`.
11. **Mutating Immutable Assessment Log**: Attempting an `update` on `/users/{uid}/skillAssessments/{id}` to inflate `score` to `100`. Expected: `PERMISSION_DENIED`.
12. **Blanket Read PII Probe**: Attempting `get` on `/users/victim_uid` from another authenticated student account. Expected: `PERMISSION_DENIED`.
