/**
 * Security Rule Verification Harness for KSPM TUP 2026/2027 Election.
 * Validates the Dirty Dozen payloads against firestore.rules when run with @firebase/rules-unit-testing.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Duplicate Vote Blocked',
    collection: 'votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Identity Spoofing on Vote Blocked',
    collection: 'votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Voter Listing Results Blocked',
    collection: 'votes',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Voter Reading Other Ballot Blocked',
    collection: 'votes',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Vote Mutation Blocked',
    collection: 'votes',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Shadow Field Injection Blocked',
    collection: 'votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Unverified Admin Email Spoof Blocked',
    collection: 'votes',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Non-Existent Candidate Vote Blocked',
    collection: 'votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Closed Election Vote Blocked',
    collection: 'votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Token Bypass / Non-Atomic Redemption Blocked',
    collection: 'voterTokens',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Self-Assigned Admin Escalation Blocked',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid Path ID Poisoning Blocked',
    collection: 'candidates',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
] as const;
