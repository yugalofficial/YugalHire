# YugalHire Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Public/Admin Isolation**: Unauthenticated or non-admin visitors may ONLY read `companies`, `categories`, published `career_resources` (`is_published == true`), published `jobs` (`is_published == true`), and published `articles` (`status == 'published'`).
2. **Private Processing Protection**: `submissions`, `agent_tasks`, `ai_usage`, `audit_logs`, `settings`, and `admins` are 100% inaccessible (zero `get`, `list`, or write) to anyone who is not a verified allowlisted administrator (`isAdmin()`).
3. **Email Verification Gate**: Admin checks strictly require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Audit Logs**: `audit_logs` are append-only by verified admins (`timestamp == request.time`, `admin_id == request.auth.uid`); `update` and `delete` are permanently denied (`if false`).
5. **Temporal & Relational Integrity**: `created_at` is strictly validated against `request.time` on creation and remains immutable on update. `jobs` require an existing `companies/{company_id}` document (`exists(...)`), and `articles` require an existing `jobs/{job_id}` document (`exists(...)`).
6. **Anti-Update-Gap & Payload Bounds**: Every write validates document ID syntax (`^[a-zA-Z0-9_\-]+$`, max 128 chars), strict key allowlists (`hasAll` + `hasOnly`), string length limits, and bounded array sizes.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)

1. **Public Draft Job Snooping**: Unauthenticated `list` on `/jobs` without `where('is_published', '==', true)`.
2. **Public Draft Article Get**: Unauthenticated `get` on `/articles/{draftId}` where `status == 'pending_approval'`.
3. **Unverified Admin Email Spoof**: Signed-in user with `email: 'yugalofficial63@gmail.com'` and `email_verified: false` attempting to read `/submissions`.
4. **Self-Assigned Admin Escalation**: Regular signed-in user attempting `create` on `/admins/{theirUid}` with `{ role: 'super_admin' }`.
5. **Shadow Field Injection on Job**: Admin attempting `create` on `/jobs/{id}` with an undeclared ghost key `bypassApproval: true`.
6. **Orphaned Job Creation**: Admin attempting `create` on `/jobs/{id}` referencing a non-existent `company_id`.
7. **Orphaned Article Creation**: Admin attempting `create` on `/articles/{id}` referencing a non-existent `job_id`.
8. **Audit Log Tampering**: Admin attempting `update` or `delete` on `/audit_logs/{logId}`.
9. **Audit Log Identity Spoofing**: Admin attempting `create` on `/audit_logs/{logId}` with `admin_id` different from `request.auth.uid`.
10. **Client Timestamp Forgery**: Admin attempting `create` on `/companies/{id}` with a backdated `created_at` instead of `request.time`.
11. **Resource Exhaustion / ID Poisoning**: Admin attempting `create` on `/jobs/{1500_char_id}` or oversized `title` (>220 chars) or oversized `skills` array (>30 items).
12. **Private Settings Exfiltration**: Non-admin authenticated user attempting `get` on `/settings/platform` or `list` on `/ai_usage`.
