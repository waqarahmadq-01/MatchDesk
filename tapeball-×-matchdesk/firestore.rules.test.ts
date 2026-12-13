// Security test specification verifying Dirty Dozen payloads are denied by firestore.rules
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated tournament create', path: '/tournaments/t1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin tournament create', path: '/tournaments/t1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field injection on authorizedUsers', path: '/authorizedUsers/u1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Role escalation via scorer safety code', path: '/authorizedUsers/u1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Claiming inactive safety code', path: '/authorizedUsers/u1', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Cross-UID authorizedUsers spoofing', path: '/authorizedUsers/u2', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Enumerating safetyCodes collection', path: '/safetyCodes', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Ball-by-ball scoring on football match', path: '/matches/m_football/balls/b1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp', path: '/tournaments/t1', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized path ID poisoning', path: '/matches/' + 'a'.repeat(200), expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unverified email admin spoof', path: '/safetyCodes/hash1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user PII read on authorizedUsers', path: '/authorizedUsers/u2', expected: 'PERMISSION_DENIED' },
];
