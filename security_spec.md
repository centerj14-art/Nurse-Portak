# Security Specification — Nurse Portal (Postpartum Risk Surveillance)

## 1. Data Invariants
1. **Identity Isolation**: Every `/users/{userId}` document containing nurse email/PII can only be read, created, or updated by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Ownership Scoping**: Every `/patients/{patientId}` and `/alerts/{alertId}` document carries an immutable `ownerId` strictly equal to `request.auth.uid`. Both `get` and `list` verify `resource.data.ownerId == request.auth.uid`.
3. **Master Gate Relational Sync**: Every `/patients/{patientId}/assessments/{assessmentId}` operation fetches its parent `/patients/{patientId}` document and requires `parent.ownerId == request.auth.uid`. Assessments cannot be created on a `discharged` patient case.
4. **Immutable Clinical Logs**: Assessments are append-only (`allow update, delete: if false`).
5. **Terminal State Locking**:
   - Once a patient case has `status == 'discharged'`, no further updates are permitted.
   - Once an alert has `status == 'resolved'`, no further updates are permitted.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on creation/update. `createdAt` is immutable on update.
7. **Volumetric & Key Strictness**: Every `create` enforces `hasAll` + `hasOnly`, every `update` enforces `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`, every string enforces `.size()`, every ID enforces `^[a-zA-Z0-9_\-]+$`, and every array enforces `.size() <= MAX` plus first-element type checks when non-empty.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-User Patient Read/List**: Authenticated user B attempts `getDocs(collection(db, 'patients'))` where `ownerId == userA`.
2. **Identity Spoofing on Create**: User A attempts to create `/patients/p1` with `ownerId: "userB"`.
3. **Shadow Field Injection on Patient**: User A creates `/patients/p1` with an extra undeclared field `isVerified: true`.
4. **Invalid Email Spoof**: User with `email_verified: false` attempts to write `/users/{uid}` or `/patients/p1`.
5. **Resource Poisoning ID**: User A attempts to create `/patients/` with a 200-char ID or illegal characters (`bad/id$!`).
6. **Unbounded String Poisoning**: User A submits `notes` with 5,000 characters on `/patients/p1`.
7. **Unbounded Array Poisoning**: User A submits `riskFactors` with 25 entries (max 10).
8. **Post-Discharge Update Attack**: User A attempts to update `riskLevel` on a patient whose `existing().status == 'discharged'`.
9. **Client Timestamp Forgery**: User A creates `/patients/p1` with `createdAt: Timestamp.fromDate(new Date('2020-01-01'))`.
10. **Orphaned Assessment Write**: User A creates `/patients/nonexistent/assessments/a1` referencing a missing parent patient.
11. **Clinical Log Tampering**: User A attempts to `updateDoc` or `deleteDoc` an existing `/patients/p1/assessments/a1`.
12. **Resolved Alert Reopening**: User A attempts to update `status` back to `'open'` on an alert whose `existing().status == 'resolved'`.
