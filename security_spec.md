# BISD Firestore Security Specification

## 1. Data Invariants
1. Unauthenticated users and `pending` or `disabled` accounts cannot read or write any school records.
2. Only verified emails (`request.auth.token.email_verified == true`) can write data or claim admin privileges.
3. Users cannot modify their own `role` or `status` in `/users/{uid}`.
4. Bootstrapped admin (`ahmad.heru458@guru.smk.belajar.id`) requires `email_verified == true`.
5. Sensitive PII collections (`student_families`, `student_health`, `student_notes`, `student_documents`) can only be read by `admin`, `operator`, or `kepala_sekolah` — never by `viewer`.
6. Only `admin` and `operator` can mutate student, family, education, health, teacher, class, academic year, enrollment, promotion, transfer, graduation, note, achievement, and document collections.
7. Only `admin` can modify `/schools/{schoolId}`, `/user_invites/{inviteId}`, `/users/{uid}` roles/status, and `/meta/{docId}`.
8. `activity_logs` are append-only: immutable once created (no update/delete by clients), with `actorUid == request.auth.uid` and `createdAt == request.time`.
9. All document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars) on single-document operations.
10. All string fields enforce bounded `.size()` limits and strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/students/s1`.
2. Pending user attempting to `list` `/students`.
3. Self-role escalation: `{ role: 'admin', status: 'active' }` submitted on `/users/{ownUid}` create by non-bootstrapped user.
4. Self-role update: existing `operator` updating their own `/users/{ownUid}` with `{ role: 'admin' }`.
5. Spoofed bootstrapped admin with `email_verified: false` attempting write on `/schools/main`.
6. Shadow field injection on `/students/s1` create (`isVerified: true`).
7. ID poisoning: creating `/students/${'a'.repeat(200)}` or `/students/bad id!`.
8. Value poisoning: updating `/students/s1` `fullName` to a 5000-character string or number.
9. Viewer reading isolated PII collection `/student_families/s1` or `/student_health/s1`.
10. Forged audit log: creating `/activity_logs/l1` with `actorUid: 'someone_else'`.
11. Timestamp spoofing: creating `/students/s1` with client-supplied past `createdAt`.
12. Deleting or tampering with an existing `/activity_logs/l1` entry.
