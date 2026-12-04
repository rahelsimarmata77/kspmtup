# Security Specification — Pemilihan Presiden KSPM TUP 2026/2027 (Anonymous Voting)

## 1. Data Invariants
1. **One Voter, One Vote (Anonymous)**: Each voter uses a cryptographic 128-bit `voterId` (`^v_[a-f0-9]{32}$`) and may create at most one document at `/votes/{voterId}`. Duplicate creates and updates are forbidden.
2. **Result Confidentiality**: Only verified administrators (`isAdmin()`) may list `/votes`. Anonymous voters can never list `/votes` or read tallies.
3. **Referential & Temporal Integrity**: A vote cannot exist without an existing `/candidates/{candidateId}` document, an open election (`/election/config.isOpen == true`), and a server-verified `createdAt == request.time`.
4. **Atomic Token Redemption**: When `requireToken == true`, creating `/votes/{voterId}` and marking `/voterTokens/{tokenCode}.used = true` must happen atomically in the same batch (`getAfter` / `existsAfter`).
5. **Minimum Participation Target**: `minVoterTarget` in `/election/config` must be an integer `>= 50`.
6. **Zero Voter PII**: `/votes` stores only `voterId`, `candidateId`, `tokenCode`, and `createdAt` (no email, name, or user account), keeping voting strictly anonymous.
