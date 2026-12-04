import type {
  AdminResultsResponse,
  Candidate,
  ElectionConfig,
  VoterToken,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      typeof data.error === 'string'
        ? data.error
        : 'Terjadi kesalahan saat menghubungi server.';
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export async function fetchPublicElection(voterId: string): Promise<{
  config: ElectionConfig;
  candidates: Candidate[];
  hasVoted: boolean;
}> {
  const params = new URLSearchParams({ voterId });
  return requestJson(`/api/election?${params.toString()}`);
}

export async function submitAnonymousVote(payload: {
  voterId: string;
  candidateId: string;
  tokenCode: string;
}): Promise<{ ok: boolean }> {
  return requestJson('/api/vote', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAdminStatus(token?: string | null): Promise<{
  needsSetup: boolean;
  isAuthenticated: boolean;
  username: string | null;
}> {
  return requestJson('/api/admin/status', {}, token);
}

export async function setupAdminCredentials(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  return requestJson('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  return requestJson('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function fetchAdminResults(
  token: string
): Promise<AdminResultsResponse> {
  return requestJson('/api/admin/results', {}, token);
}

export async function addAdminCandidate(
  token: string,
  name: string
): Promise<Candidate> {
  return requestJson(
    '/api/admin/candidates',
    {
      method: 'POST',
      body: JSON.stringify({ name }),
    },
    token
  );
}

export async function updateAdminCandidate(
  token: string,
  id: string,
  name: string
): Promise<{ ok: boolean }> {
  return requestJson(
    `/api/admin/candidates/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    },
    token
  );
}

export async function reorderAdminCandidates(
  token: string,
  firstId: string,
  secondId: string
): Promise<{ ok: boolean }> {
  return requestJson(
    '/api/admin/candidates/reorder',
    {
      method: 'POST',
      body: JSON.stringify({ firstId, secondId }),
    },
    token
  );
}

export async function deleteAdminCandidate(
  token: string,
  id: string
): Promise<{ ok: boolean }> {
  return requestJson(
    `/api/admin/candidates/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token
  );
}

export async function updateAdminConfig(
  token: string,
  patch: Partial<ElectionConfig>
): Promise<{ config: ElectionConfig }> {
  return requestJson(
    '/api/admin/config',
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    token
  );
}

export async function fetchAdminTokens(
  token: string
): Promise<{ tokens: VoterToken[] }> {
  return requestJson('/api/admin/tokens', {}, token);
}

export async function generateAdminTokens(
  token: string,
  count: number
): Promise<{ generated: number }> {
  return requestJson(
    '/api/admin/tokens/generate',
    {
      method: 'POST',
      body: JSON.stringify({ count }),
    },
    token
  );
}

export async function deleteAdminToken(
  token: string,
  code: string
): Promise<{ ok: boolean }> {
  return requestJson(
    `/api/admin/tokens/${encodeURIComponent(code)}`,
    { method: 'DELETE' },
    token
  );
}

export async function resetAllVotes(token: string): Promise<{ ok: boolean }> {
  return requestJson('/api/admin/votes/reset', { method: 'POST' }, token);
}
