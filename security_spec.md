# Security Specification — SIAKAD & LMS STAH Shantika Dharma Malang

## 1. Data Invariants
1. **No Self-Assigned Privilege**: New user profiles created via self-registration may only hold `role == 'mahasiswa'`. Only a verified admin (`miswanto011@guru.smp.belajar.id` with `email_verified == true` or UID in `/admins`) may promote a user to `dosen`, `manajemen`, or `admin`.
2. **PII Isolation**: Email, phone, and address live strictly inside `/users/{uid}/private/info` readable only by `ownerId == request.auth.uid` or `isAdmin()`.
3. **Attendance Integrity**: Students may only create their own attendance record (`studentId == request.auth.uid`) when the parent `/attendanceSessions/{sessionId}` exists and `isOpen == true`.
4. **Grade Integrity**: Only `dosen`, `admin`, or `manajemen` (read-only for manajemen) can create/update grades — specifically `isAdmin()` or `isDosen()`. Students can only read their own grade records (`resource.data.studentId == request.auth.uid`).
5. **KRS Ownership**: Students can create and manage only their own `draft`/`diajukan` enrollments (`studentId == request.auth.uid`). Only `admin`, `dosen`, or `manajemen` can transition KRS status to `disetujui`/`ditolak`.
6. **Immutable Metadata**: `uid`, `authorId`, `studentId`, `createdAt` remain immutable after creation.
7. **Server Timestamps**: All `createdAt` and `updatedAt` fields must equal `request.time`.
8. **Payload Bounds**: Every string field enforces strict `.size()` limits synchronized with `firebase-blueprint.json`.

## 2. Dirty Dozen Malicious Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Admin Escalation**: `{ uid: "attacker", role: "admin", ... }` on `POST /users/attacker`.
2. **Role Tamper on Update**: Student updates `/users/{uid}` changing `role` from `"mahasiswa"` to `"dosen"`.
3. **PII Snooping**: Student B reads `/users/studentA/private/info`.
4. **Fake Grade Injection**: Student creates `/grades/studentA_PAH101` with `finalScore: 100`.
5. **Cross-Student KRS Spoofing**: Student A creates `/enrollments/studentB_PAH101` with `studentId: "studentB"`.
6. **Self-Approving KRS**: Student updates own enrollment status from `"diajukan"` to `"disetujui"`.
7. **Closed-Session Attendance Forgery**: Student submits `/attendanceSessions/closed1/records/studentA` when parent `isOpen == false`.
8. **Shadow Field Injection**: Updating `/courses/PAH101` with an extra field `{ isOfficial: true }`.
9. **1MB Resource Poisoning**: Creating a discussion thread with `body` length > 4000 characters.
10. **Invalid ID Poisoning**: Creating a document at `/courses/bad id with spaces!`.
11. **Unverified Admin Email Spoof**: Request with `token.email == "miswanto011@guru.smp.belajar.id"` and `token.email_verified == false`.
12. **Client Timestamp Forgery**: Creating a discussion reply with `createdAt` set to a past year instead of `request.time`.
