/**
 * YugalHire Firestore Security Rules — Phase 0/5 Dirty Dozen Verification Specification
 *
 * Run against Firebase Local Emulator Suite (`firebase emulators:exec "npx tsx firestore.rules.test.ts"`)
 * when testing rules locally. Every payload below is designed to assert PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authContext: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Public Draft Job Snooping (unfiltered list)',
    collection: 'jobs',
    operation: 'list',
    authContext: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if resource.data.is_published == true || isAdmin();',
  },
  {
    id: 2,
    name: 'Public Pending Article Get',
    collection: 'articles/art_pending_1',
    operation: 'get',
    authContext: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "allow get: if isValidId(articleId) && (existing().status == 'published' || isAdmin());",
  },
  {
    id: 3,
    name: 'Unverified Admin Email Spoof',
    collection: 'submissions',
    operation: 'list',
    authContext: { uid: 'spoof-uid', email: 'yugalofficial63@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins/attacker-uid',
    operation: 'create',
    authContext: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker-uid', email: 'attacker@example.com', role: 'super_admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'match /admins/{uid} allow create requires isAdmin()',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Job',
    collection: 'jobs/job_shadow_1',
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'job_shadow_1', bypassApproval: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidJob() enforces data.keys().hasOnly([...])',
  },
  {
    id: 6,
    name: 'Orphaned Job Creation (missing company)',
    collection: 'jobs/job_orphan_1',
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'job_orphan_1', company_id: 'non_existent_company' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/companies/$(incoming().company_id))',
  },
  {
    id: 7,
    name: 'Orphaned Article Creation (missing job)',
    collection: 'articles/art_orphan_1',
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'art_orphan_1', job_id: 'non_existent_job' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'exists(/databases/$(database)/documents/jobs/$(incoming().job_id))',
  },
  {
    id: 8,
    name: 'Audit Log Tampering (delete/update)',
    collection: 'audit_logs/log_1',
    operation: 'delete',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update, delete: if false;',
  },
  {
    id: 9,
    name: 'Audit Log Identity Spoofing',
    collection: 'audit_logs/log_spoof',
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'log_spoof', admin_id: 'other-admin-uid' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.admin_id == request.auth.uid',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery on Company',
    collection: 'companies/comp_backdate',
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'comp_backdate', created_at: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().created_at == request.time',
  },
  {
    id: 11,
    name: 'Resource Exhaustion / ID Poisoning',
    collection: `jobs/${'a'.repeat(300)}`,
    operation: 'create',
    authContext: { uid: 'admin-uid', email: 'yugalofficial63@gmail.com', email_verified: true },
    payload: { id: 'a'.repeat(300) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId() limits ID to <= 128 chars matching ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 12,
    name: 'Private Settings & AI Usage Exfiltration',
    collection: 'settings/platform',
    operation: 'get',
    authContext: { uid: 'regular-user', email: 'user@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow get: if isValidId(settingId) && isAdmin();',
  },
];
