import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'election.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec(`
  CREATE TABLE IF NOT EXISTS election_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    title TEXT NOT NULL,
    is_open INTEGER NOT NULL DEFAULT 1,
    min_voter_target INTEGER NOT NULL DEFAULT 50,
    require_token INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_credentials (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS candidates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS votes (
    voter_id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL,
    token_code TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS voter_tokens (
    code TEXT PRIMARY KEY,
    used INTEGER NOT NULL DEFAULT 0,
    used_by_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const existingConfig = db
  .prepare('SELECT id FROM election_config WHERE id = 1')
  .get();
if (!existingConfig) {
  db.prepare(
    `INSERT INTO election_config (id, title, is_open, min_voter_target, require_token, updated_at)
     VALUES (1, ?, 1, 50, 0, ?)`
  ).run(
    'Pemilihan Presiden KSPM TUP Periode 2026/2027',
    new Date().toISOString()
  );
}

// --- Security & Validation Helpers ---
const VALID_VOTER_ID_REGEX = /^v_[a-f0-9]{32}$/;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const VALID_TOKEN_REGEX = /^[A-Z0-9_-]{4,64}$/;
const VALID_USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,50}$/;

function timingSafeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto
    .scryptSync(password, Buffer.from(saltHex, 'hex'), 64)
    .toString('hex');
}

function verifyPasswordScrypt(
  password: string,
  saltHex: string,
  storedHashHex: string
): boolean {
  const computed = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function signAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + SESSION_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifyAdminToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { sub?: string; role?: string; exp?: number };
    if (
      parsed.role !== 'admin' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

function hasEnvAdminCredentials(): boolean {
  return Boolean(
    process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD
  );
}

function getClaimedAdminRow():
  | { username: string; password_hash: string; salt: string }
  | undefined {
  return db
    .prepare(
      'SELECT username, password_hash, salt FROM admin_credentials WHERE id = 1'
    )
    .get() as
    | { username: string; password_hash: string; salt: string }
    | undefined;
}

interface AuthenticatedRequest extends Request {
  adminUsername?: string;
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi admin diperlukan.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifyAdminToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau kedaluwarsa.' });
    return;
  }
  req.adminUsername = verified.username;
  next();
}

function readPublicConfig() {
  const row = db
    .prepare(
      'SELECT title, is_open, min_voter_target, require_token, updated_at FROM election_config WHERE id = 1'
    )
    .get() as {
    title: string;
    is_open: number;
    min_voter_target: number;
    require_token: number;
    updated_at: string;
  };
  return {
    title: row.title,
    isOpen: row.is_open === 1,
    minVoterTarget: row.min_voter_target,
    requireToken: row.require_token === 1,
    updatedAt: row.updated_at,
  };
}

function readActiveCandidates() {
  const rows = db
    .prepare(
      'SELECT id, name, sort_order FROM candidates WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC'
    )
    .all() as Array<{ id: string; name: string; sort_order: number }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    order: r.sort_order,
    isActive: true,
  }));
}

function generateRandomTokenCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `KSPM-${suffix}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // --- Public Anonymous Voter Routes ---
  app.get('/api/election', (req, res) => {
    const voterId =
      typeof req.query.voterId === 'string' ? req.query.voterId.trim() : '';
    let hasVoted = false;
    if (VALID_VOTER_ID_REGEX.test(voterId)) {
      const voteRow = db
        .prepare('SELECT 1 FROM votes WHERE voter_id = ?')
        .get(voterId);
      hasVoted = Boolean(voteRow);
    }

    res.json({
      config: readPublicConfig(),
      candidates: readActiveCandidates(),
      hasVoted,
    });
  });

  app.post('/api/vote', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const voterId = typeof body?.voterId === 'string' ? body.voterId.trim() : '';
    const candidateId =
      typeof body?.candidateId === 'string' ? body.candidateId.trim() : '';
    const rawToken =
      typeof body?.tokenCode === 'string' ? body.tokenCode.trim().toUpperCase() : '';

    if (!VALID_VOTER_ID_REGEX.test(voterId)) {
      res.status(400).json({ error: 'Identitas pemilih anonim tidak valid.' });
      return;
    }
    if (!VALID_ID_REGEX.test(candidateId)) {
      res.status(400).json({ error: 'Kandidat tidak valid.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      const cfg = readPublicConfig();
      if (!cfg.isOpen) {
        db.exec('ROLLBACK');
        res.status(403).json({ error: 'Pemungutan suara sedang ditutup.' });
        return;
      }

      const candidate = db
        .prepare('SELECT id FROM candidates WHERE id = ? AND is_active = 1')
        .get(candidateId);
      if (!candidate) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Kandidat tidak ditemukan.' });
        return;
      }

      const existingVote = db
        .prepare('SELECT voter_id FROM votes WHERE voter_id = ?')
        .get(voterId);
      if (existingVote) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Anda sudah memberikan suara sebelumnya.' });
        return;
      }

      const now = new Date().toISOString();
      let usedToken = '';
      if (cfg.requireToken) {
        if (!VALID_TOKEN_REGEX.test(rawToken)) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: 'Format kode token pemilih tidak valid.' });
          return;
        }
        const tokenRow = db
          .prepare('SELECT code, used FROM voter_tokens WHERE code = ?')
          .get(rawToken) as { code: string; used: number } | undefined;
        if (!tokenRow || tokenRow.used === 1) {
          db.exec('ROLLBACK');
          res
            .status(400)
            .json({ error: 'Token pemilih tidak ditemukan atau sudah dipakai.' });
          return;
        }
        db.prepare(
          'UPDATE voter_tokens SET used = 1, used_by_id = ?, updated_at = ? WHERE code = ? AND used = 0'
        ).run(voterId, now, rawToken);
        usedToken = rawToken;
      }

      db.prepare(
        'INSERT INTO votes (voter_id, candidate_id, token_code, created_at) VALUES (?, ?, ?, ?)'
      ).run(voterId, candidateId, usedToken, now);

      db.exec('COMMIT');
      res.status(201).json({ ok: true });
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      console.error('Vote submission error:', error);
      res.status(500).json({ error: 'Gagal menyimpan suara.' });
    }
  });

  // --- Admin Auth Routes (Username + Password, No Email) ---
  app.get('/api/admin/status', (req, res) => {
    const authHeader = req.headers.authorization;
    let verified: { username: string } | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      verified = verifyAdminToken(authHeader.slice('Bearer '.length).trim());
    }
    const needsSetup = !hasEnvAdminCredentials() && !getClaimedAdminRow();
    res.json({
      needsSetup,
      isAuthenticated: Boolean(verified),
      username: verified?.username ?? null,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (hasEnvAdminCredentials() || getClaimedAdminRow()) {
      res.status(409).json({
        error: 'Akun admin sudah diaktifkan. Silakan langsung masuk.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const username =
      typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!VALID_USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error: 'Username harus 3–50 karakter (huruf, angka, titik, atau garis bawah).',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Password minimal 8 karakter.',
      });
      return;
    }

    const saltHex = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, saltHex);

    try {
      db.exec('BEGIN IMMEDIATE');
      if (getClaimedAdminRow()) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Akun admin sudah diaktifkan.' });
        return;
      }
      db.prepare(
        'INSERT INTO admin_credentials (id, username, password_hash, salt, created_at) VALUES (1, ?, ?, ?, ?)'
      ).run(username, passwordHash, saltHex, new Date().toISOString());
      db.exec('COMMIT');

      const token = signAdminToken(username);
      res.status(201).json({ token, username });
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure
      }
      console.error('Admin setup error:', error);
      res.status(500).json({ error: 'Gagal menyimpan akun admin.' });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const username =
      typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    if (hasEnvAdminCredentials()) {
      const envUser = process.env.ADMIN_USERNAME!.trim();
      const envPass = process.env.ADMIN_PASSWORD!;
      if (
        !timingSafeStringEqual(username, envUser) ||
        !timingSafeStringEqual(password, envPass)
      ) {
        res.status(401).json({ error: 'Username atau password admin salah.' });
        return;
      }
      const token = signAdminToken(envUser);
      res.json({ token, username: envUser });
      return;
    }

    const claimed = getClaimedAdminRow();
    if (!claimed) {
      res.status(409).json({
        error: 'Akun admin belum diaktifkan. Silakan aktifkan terlebih dahulu.',
      });
      return;
    }

    if (
      !timingSafeStringEqual(username, claimed.username) ||
      !verifyPasswordScrypt(password, claimed.salt, claimed.password_hash)
    ) {
      res.status(401).json({ error: 'Username atau password admin salah.' });
      return;
    }

    const token = signAdminToken(claimed.username);
    res.json({ token, username: claimed.username });
  });

  // --- Protected Admin Routes ---
  app.get('/api/admin/results', requireAdmin, (_req, res) => {
    const config = readPublicConfig();
    const candidates = readActiveCandidates();
    const countRows = db
      .prepare(
        'SELECT candidate_id, COUNT(*) AS vote_count FROM votes GROUP BY candidate_id'
      )
      .all() as Array<{ candidate_id: string; vote_count: number }>;

    const countMap = new Map<string, number>();
    let totalVotes = 0;
    for (const row of countRows) {
      countMap.set(row.candidate_id, row.vote_count);
      totalVotes += row.vote_count;
    }

    const totalRow = db.prepare('SELECT COUNT(*) AS total FROM votes').get() as {
      total: number;
    };
    totalVotes = totalRow.total;

    const tallies = candidates
      .map((candidate) => {
        const voteCount = countMap.get(candidate.id) ?? 0;
        const percentage = totalVotes > 0 ? (voteCount / totalVotes) * 100 : 0;
        return {
          candidate,
          votes: voteCount,
          percentage,
        };
      })
      .sort((a, b) => {
        if (b.votes !== a.votes) return b.votes - a.votes;
        return a.candidate.order - b.candidate.order;
      });

    res.json({
      totalVotes,
      config,
      candidates,
      tallies,
    });
  });

  app.post('/api/admin/candidates', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Nama kandidat harus 2–100 karakter.' });
      return;
    }

    const maxRow = db
      .prepare('SELECT MAX(sort_order) AS max_order FROM candidates')
      .get() as { max_order: number | null };
    const nextOrder = (maxRow?.max_order ?? 0) + 1;
    const id = `cand_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO candidates (id, name, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)'
    ).run(id, name, nextOrder, now, now);

    res.status(201).json({ id, name, order: nextOrder, isActive: true });
  });

  app.patch('/api/admin/candidates/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!VALID_ID_REGEX.test(id)) {
      res.status(400).json({ error: 'ID kandidat tidak valid.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Nama kandidat harus 2–100 karakter.' });
      return;
    }

    const result = db
      .prepare('UPDATE candidates SET name = ?, updated_at = ? WHERE id = ?')
      .run(name, new Date().toISOString(), id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Kandidat tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/candidates/reorder', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const firstId = typeof body?.firstId === 'string' ? body.firstId.trim() : '';
    const secondId = typeof body?.secondId === 'string' ? body.secondId.trim() : '';
    if (!VALID_ID_REGEX.test(firstId) || !VALID_ID_REGEX.test(secondId)) {
      res.status(400).json({ error: 'ID kandidat tidak valid.' });
      return;
    }

    const first = db
      .prepare('SELECT id, sort_order FROM candidates WHERE id = ?')
      .get(firstId) as { id: string; sort_order: number } | undefined;
    const second = db
      .prepare('SELECT id, sort_order FROM candidates WHERE id = ?')
      .get(secondId) as { id: string; sort_order: number } | undefined;
    if (!first || !second) {
      res.status(404).json({ error: 'Kandidat tidak ditemukan.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    db.prepare('UPDATE candidates SET sort_order = ?, updated_at = ? WHERE id = ?').run(
      second.sort_order,
      now,
      first.id
    );
    db.prepare('UPDATE candidates SET sort_order = ?, updated_at = ? WHERE id = ?').run(
      first.sort_order,
      now,
      second.id
    );
    db.exec('COMMIT');

    res.json({ ok: true });
  });

  app.delete('/api/admin/candidates/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!VALID_ID_REGEX.test(id)) {
      res.status(400).json({ error: 'ID kandidat tidak valid.' });
      return;
    }
    db.exec('BEGIN IMMEDIATE');
    db.prepare('DELETE FROM votes WHERE candidate_id = ?').run(id);
    db.prepare('DELETE FROM candidates WHERE id = ?').run(id);
    db.exec('COMMIT');
    res.json({ ok: true });
  });

  app.patch('/api/admin/config', requireAdmin, (req, res) => {
    const current = readPublicConfig();
    const body = req.body as Record<string, unknown>;

    const isOpen =
      typeof body?.isOpen === 'boolean' ? body.isOpen : current.isOpen;
    const requireToken =
      typeof body?.requireToken === 'boolean'
        ? body.requireToken
        : current.requireToken;
    let minVoterTarget = current.minVoterTarget;
    if (typeof body?.minVoterTarget === 'number' && Number.isFinite(body.minVoterTarget)) {
      minVoterTarget = Math.min(10000, Math.max(50, Math.trunc(body.minVoterTarget)));
    }

    db.prepare(
      'UPDATE election_config SET is_open = ?, require_token = ?, min_voter_target = ?, updated_at = ? WHERE id = 1'
    ).run(
      isOpen ? 1 : 0,
      requireToken ? 1 : 0,
      minVoterTarget,
      new Date().toISOString()
    );

    res.json({ config: readPublicConfig() });
  });

  app.get('/api/admin/tokens', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        'SELECT code, used, used_by_id, created_at, updated_at FROM voter_tokens ORDER BY used ASC, code ASC'
      )
      .all() as Array<{
      code: string;
      used: number;
      used_by_id: string;
      created_at: string;
      updated_at: string;
    }>;

    res.json({
      tokens: rows.map((r) => ({
        id: r.code,
        code: r.code,
        used: r.used === 1,
        usedById: r.used_by_id,
      })),
    });
  });

  app.post('/api/admin/tokens/generate', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawCount =
      typeof body?.count === 'number' ? Math.trunc(body.count) : 50;
    const count = Math.min(200, Math.max(1, rawCount));

    const existingRows = db
      .prepare('SELECT code FROM voter_tokens')
      .all() as Array<{ code: string }>;
    const existingSet = new Set(existingRows.map((r) => r.code));

    const newCodes: string[] = [];
    let safety = 0;
    while (newCodes.length < count && safety < count * 10) {
      safety += 1;
      const code = generateRandomTokenCode();
      if (!existingSet.has(code)) {
        existingSet.add(code);
        newCodes.push(code);
      }
    }

    const now = new Date().toISOString();
    const insertStmt = db.prepare(
      'INSERT INTO voter_tokens (code, used, used_by_id, created_at, updated_at) VALUES (?, 0, ?, ?, ?)'
    );

    db.exec('BEGIN IMMEDIATE');
    for (const code of newCodes) {
      insertStmt.run(code, '', now, now);
    }
    db.exec('COMMIT');

    res.status(201).json({ generated: newCodes.length });
  });

  app.delete('/api/admin/tokens/:code', requireAdmin, (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    if (!VALID_TOKEN_REGEX.test(code)) {
      res.status(400).json({ error: 'Kode token tidak valid.' });
      return;
    }
    db.prepare('DELETE FROM voter_tokens WHERE code = ?').run(code);
    res.json({ ok: true });
  });

  app.post('/api/admin/votes/reset', requireAdmin, (_req, res) => {
    db.prepare('DELETE FROM votes').run();
    res.json({ ok: true });
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
