// Phase 0 Rules Verification Matrix for ELEVORA Firestore Rules
// Verifies the Dirty Dozen adversarial payloads against firestore.rules expectations.

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Profile',
    path: '/users/victim_uid',
    operation: 'create',
    payload: { uid: 'victim_uid', fullName: 'Attacker', email: 'a@example.com' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    path: '/users/unverified_uid',
    operation: 'create',
    payload: { uid: 'unverified_uid', fullName: 'Unverified User' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection',
    path: '/users/attacker_uid',
    operation: 'create',
    payload: { uid: 'attacker_uid', fullName: 'Test', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Orphaned Subcollection Write',
    path: '/users/no_profile_uid/academicRecords/rec1',
    operation: 'create',
    payload: { ownerId: 'no_profile_uid', subject: 'Algorithms', score: 92 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-Tenant List Scraping',
    path: '/users/victim_uid/resumes',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning',
    path: '/users/user1/evidence/bad$id',
    operation: 'create',
    payload: { ownerId: 'user1', title: 'Test' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    path: '/users/user1/academicRecords/rec1',
    operation: 'create',
    payload: { ownerId: 'user1', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Owner Tampering',
    path: '/users/user1/careerPaths/path1',
    operation: 'update',
    payload: { ownerId: 'other_user' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Array Exhaustion',
    path: '/users/user1',
    operation: 'update',
    payload: { technicalSkills: Array.from({ length: 100 }, (_, i) => `Skill_${i}`) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value Poisoning on Update',
    path: '/users/user1/academicRecords/rec1',
    operation: 'update',
    payload: { score: 'A+' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Mutating Immutable Assessment Log',
    path: '/users/user1/skillAssessments/a1',
    operation: 'update',
    payload: { score: 100 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Read PII Probe',
    path: '/users/victim_uid',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
