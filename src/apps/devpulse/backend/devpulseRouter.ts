import express from 'express';
import {
  extractBearerToken,
  hashPassword,
  isSafeMonitorTargetUrl,
  isValidEmail,
  openAppDatabase,
  signJwt,
  verifyJwt,
  verifyPassword,
  type JwtPayload,
} from '../../../server/authCore.ts';

interface DevPulseUserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  organization: string;
  created_at: string;
}

interface EndpointRow {
  id: number;
  user_id: number;
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  interval_seconds: number;
  expected_status: number;
  is_active: number;
  current_status: 'up' | 'down' | 'unknown';
  last_status_code: number | null;
  last_latency_ms: number | null;
  last_checked_at: string | null;
  consecutive_failures: number;
  created_at: string;
  updated_at: string;
}

interface CheckResultRow {
  id: number;
  endpoint_id: number;
  status_code: number | null;
  response_time_ms: number;
  is_up: number;
  error_message: string | null;
  checked_at: string;
}

interface IncidentRow {
  id: number;
  endpoint_id: number;
  endpoint_name: string;
  endpoint_url: string;
  started_at: string;
  resolved_at: string | null;
  failure_reason: string;
  status: 'open' | 'resolved';
}

interface AuthRequest extends express.Request {
  authUser?: JwtPayload;
}

function sanitizeUser(row: DevPulseUserRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    organization: row.organization,
    createdAt: row.created_at,
  };
}

export interface DevPulseService {
  router: express.Router;
  runCheckForEndpoint: (endpointId: number) => Promise<CheckResultRow | null>;
  stopBackgroundWorker: () => void;
}

export function createDevPulseService(options?: {
  dbFileName?: string;
  selfPort?: number;
  enableBackgroundWorker?: boolean;
}): DevPulseService {
  const dbFileName = options?.dbFileName ?? 'devpulse.db';
  const selfPort = options?.selfPort ?? (Number(process.env.PORT) || 3000);
  const enableBackgroundWorker = options?.enableBackgroundWorker ?? true;

  const db = openAppDatabase(dbFileName);

  // Relational SQL migrations (PostgreSQL-compatible schema design)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      organization TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS monitored_endpoints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('GET', 'HEAD')) DEFAULT 'GET',
      interval_seconds INTEGER NOT NULL CHECK(interval_seconds >= 15 AND interval_seconds <= 3600) DEFAULT 60,
      expected_status INTEGER NOT NULL DEFAULT 200,
      is_active INTEGER NOT NULL DEFAULT 1,
      current_status TEXT NOT NULL CHECK(current_status IN ('up', 'down', 'unknown')) DEFAULT 'unknown',
      last_status_code INTEGER,
      last_latency_ms INTEGER,
      last_checked_at TEXT,
      consecutive_failures INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS check_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint_id INTEGER NOT NULL REFERENCES monitored_endpoints(id) ON DELETE CASCADE,
      status_code INTEGER,
      response_time_ms INTEGER NOT NULL,
      is_up INTEGER NOT NULL,
      error_message TEXT,
      checked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint_id INTEGER NOT NULL REFERENCES monitored_endpoints(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT,
      failure_reason TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('open', 'resolved')) DEFAULT 'open'
    );

    CREATE INDEX IF NOT EXISTS idx_endpoints_user ON monitored_endpoints(user_id);
    CREATE INDEX IF NOT EXISTS idx_checks_endpoint_time ON check_results(endpoint_id, checked_at DESC);
    CREATE INDEX IF NOT EXISTS idx_incidents_endpoint ON incidents(endpoint_id, status);
  `);

  // Seed development demo account + real checkable HTTP endpoints
  const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount === 0) {
    const demoHash = hashPassword('DevPulseDemo!2026');
    const uRes = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, organization)
         VALUES (?, ?, ?, ?)`,
      )
      .run('Abdulsamad Giwa', 'demo@devpulse.dev', demoHash, 'DevPulse Engineering');

    const demoUserId = Number(uRes.lastInsertRowid);
    const insertEp = db.prepare(`
      INSERT INTO monitored_endpoints (user_id, name, url, method, interval_seconds, expected_status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertEp.run(
      demoUserId,
      'Portfolio Core API Health',
      `http://127.0.0.1:${selfPort}/api/health`,
      'GET',
      30,
      200,
    );
    insertEp.run(
      demoUserId,
      'Orders Checkout Service (Live Target)',
      `http://127.0.0.1:${selfPort}/api/devpulse/targets/orders`,
      'GET',
      45,
      200,
    );
    insertEp.run(
      demoUserId,
      'Notifications Worker (Toggleable Health)',
      `http://127.0.0.1:${selfPort}/api/devpulse/targets/notifications`,
      'GET',
      60,
      200,
    );
  }

  // Toggleable real HTTP status state for /api/devpulse/targets/notifications so recruiters can trigger genuine 503 incidents & recoveries!
  let notificationsTargetHealthy = true;

  async function runCheckForEndpoint(endpointId: number): Promise<CheckResultRow | null> {
    const ep = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow | undefined;
    if (!ep) return null;

    const urlValidation = isSafeMonitorTargetUrl(ep.url, selfPort);
    if (!urlValidation.valid || !urlValidation.normalizedUrl) {
      return null;
    }

    const started = performance.now();
    let statusCode: number | null = null;
    let isUp = false;
    let errorMessage: string | null = null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(urlValidation.normalizedUrl, {
        method: ep.method,
        signal: controller.signal,
        headers: { 'User-Agent': 'DevPulse-Monitor/1.0' },
      });
      statusCode = response.status;
      isUp = response.status === ep.expected_status;
      if (!isUp) {
        errorMessage = `Expected HTTP ${ep.expected_status}, received HTTP ${response.status}`;
      }
    } catch (err) {
      errorMessage =
        err instanceof Error && err.name === 'AbortError'
          ? 'Request timed out after 8000ms'
          : err instanceof Error
            ? err.message
            : 'Network request failed';
      isUp = false;
    } finally {
      clearTimeout(timeout);
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - started));

    const insertCheck = db
      .prepare(
        `INSERT INTO check_results (endpoint_id, status_code, response_time_ms, is_up, error_message)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(ep.id, statusCode, latencyMs, isUp ? 1 : 0, errorMessage);

    const newFailures = isUp ? 0 : ep.consecutive_failures + 1;
    const newStatus: 'up' | 'down' = isUp ? 'up' : 'down';

    db.prepare(
      `UPDATE monitored_endpoints
       SET current_status = ?, last_status_code = ?, last_latency_ms = ?,
           last_checked_at = datetime('now'), consecutive_failures = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(newStatus, statusCode, latencyMs, newFailures, ep.id);

    // Real incident lifecycle transitions
    const openIncident = db
      .prepare(`SELECT id FROM incidents WHERE endpoint_id = ? AND status = 'open' LIMIT 1`)
      .get(ep.id) as { id: number } | undefined;

    if (!isUp && !openIncident) {
      db.prepare(
        `INSERT INTO incidents (endpoint_id, failure_reason, status)
         VALUES (?, ?, 'open')`,
      ).run(ep.id, errorMessage || 'HTTP probe failed');
    } else if (isUp && openIncident) {
      db.prepare(
        `UPDATE incidents
         SET status = 'resolved', resolved_at = datetime('now')
         WHERE id = ?`,
      ).run(openIncident.id);
    }

    // Keep history bounded to latest 120 checks per endpoint
    db.prepare(
      `DELETE FROM check_results
       WHERE endpoint_id = ? AND id NOT IN (
         SELECT id FROM check_results WHERE endpoint_id = ? ORDER BY id DESC LIMIT 120
       )`,
    ).run(ep.id, ep.id);

    return db
      .prepare('SELECT * FROM check_results WHERE id = ?')
      .get(Number(insertCheck.lastInsertRowid)) as unknown as CheckResultRow;
  }

  // Real background polling scheduler respecting each endpoint's configured interval_seconds
  let backgroundTimer: ReturnType<typeof setInterval> | null = null;
  let initialRunTimeout: ReturnType<typeof setTimeout> | null = null;
  let workerRunning = false;

  async function pollDueEndpoints() {
    if (workerRunning) return;
    workerRunning = true;
    try {
      const dueEndpoints = db
        .prepare(
          `SELECT id FROM monitored_endpoints
           WHERE is_active = 1
             AND (
               last_checked_at IS NULL
               OR (strftime('%s', 'now') - strftime('%s', last_checked_at)) >= interval_seconds
             )`,
        )
        .all() as unknown as { id: number }[];

      for (const row of dueEndpoints) {
        await runCheckForEndpoint(row.id);
      }
    } catch {
      // Keep background monitor resilient
    } finally {
      workerRunning = false;
    }
  }

  if (enableBackgroundWorker) {
    initialRunTimeout = setTimeout(() => {
      void pollDueEndpoints();
    }, 2500);
    backgroundTimer = setInterval(() => {
      void pollDueEndpoints();
    }, 15_000);
  }

  const router = express.Router();

  // Real local HTTP health targets so recruiters can observe genuine HTTP 200 & 503 probes + incident recovery
  router.get('/targets/orders', (_req, res) => {
    res.status(200).json({ service: 'orders-checkout', status: 'healthy', timestamp: new Date().toISOString() });
  });

  router.get('/targets/notifications', (_req, res) => {
    if (!notificationsTargetHealthy) {
      return res.status(503).json({
        service: 'notifications-worker',
        status: 'degraded',
        error: 'Simulated outage active on target endpoint',
      });
    }
    return res.status(200).json({
      service: 'notifications-worker',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/targets/notifications/state', (_req, res) => {
    res.json({ healthy: notificationsTargetHealthy });
  });

  const requireAuth: express.RequestHandler = (req: AuthRequest, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) return res.status(401).json({ detail: 'Authentication required.' });
    const payload = verifyJwt(token, 'devpulse');
    if (!payload) return res.status(401).json({ detail: 'Session expired or invalid.' });
    req.authUser = payload;
    return next();
  };

  router.post('/targets/notifications/toggle', requireAuth, (_req, res) => {
    notificationsTargetHealthy = !notificationsTargetHealthy;
    res.json({ healthy: notificationsTargetHealthy });
  });

  // Auth: Register
  router.post('/auth/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const organization = typeof body.organization === 'string' ? body.organization.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(422).json({ detail: 'Full name must be between 2 and 100 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(422).json({ detail: 'Please provide a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(422).json({ detail: 'Password must be at least 8 characters long.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ detail: 'An account with this email already exists.' });
    }

    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, organization)
         VALUES (?, ?, ?, ?)`,
      )
      .run(fullName, email, hashPassword(password), organization);

    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as DevPulseUserRow;

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: 'engineer',
      app: 'devpulse',
    });

    return res.status(201).json({ token, user: sanitizeUser(userRow) });
  });

  // Auth: Login
  router.post('/auth/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || password.length === 0) {
      return res.status(422).json({ detail: 'Enter your email address and password.' });
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as unknown as DevPulseUserRow | undefined;
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ detail: 'Invalid email or password.' });
    }

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: 'engineer',
      app: 'devpulse',
    });

    return res.json({ token, user: sanitizeUser(userRow) });
  });

  // Dashboard: List Monitored Endpoints with computed real uptime & avg latency
  router.get('/endpoints', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare(
        `SELECT * FROM monitored_endpoints
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`,
      )
      .all(req.authUser!.sub) as unknown as EndpointRow[];

    const enriched = rows.map((ep) => {
      const stats = db
        .prepare(
          `SELECT COUNT(*) AS total_checks,
                  SUM(is_up) AS up_checks,
                  ROUND(AVG(response_time_ms), 1) AS avg_latency_ms
           FROM check_results
           WHERE endpoint_id = ?`,
        )
        .get(ep.id) as {
        total_checks: number;
        up_checks: number | null;
        avg_latency_ms: number | null;
      };

      const totalChecks = stats.total_checks || 0;
      const upChecks = stats.up_checks || 0;
      const uptimePercent =
        totalChecks > 0 ? Number(((upChecks / totalChecks) * 100).toFixed(2)) : null;

      return {
        ...ep,
        is_active: Boolean(ep.is_active),
        total_checks: totalChecks,
        uptime_percent: uptimePercent,
        avg_latency_ms: stats.avg_latency_ms ?? null,
      };
    });

    return res.json({ endpoints: enriched });
  });

  // Create Monitored Endpoint + Immediately Execute Real First Health Check
  router.post('/endpoints', requireAuth, async (req: AuthRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const method = body.method === 'HEAD' ? 'HEAD' : 'GET';
    const intervalSeconds = Number(body.intervalSeconds ?? 60);
    const expectedStatus = Number(body.expectedStatus ?? 200);

    if (name.length < 2 || name.length > 120) {
      return res.status(422).json({ detail: 'Endpoint name must be between 2 and 120 characters.' });
    }
    const urlCheck = isSafeMonitorTargetUrl(rawUrl, selfPort);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      return res.status(422).json({ detail: urlCheck.error || 'Invalid endpoint URL.' });
    }
    if (!Number.isInteger(intervalSeconds) || intervalSeconds < 15 || intervalSeconds > 3600) {
      return res
        .status(422)
        .json({ detail: 'Monitoring interval must be between 15 and 3600 seconds.' });
    }
    if (!Number.isInteger(expectedStatus) || expectedStatus < 100 || expectedStatus > 599) {
      return res.status(422).json({ detail: 'Expected HTTP status must be between 100 and 599.' });
    }

    const result = db
      .prepare(
        `INSERT INTO monitored_endpoints (user_id, name, url, method, interval_seconds, expected_status)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.authUser!.sub,
        name,
        urlCheck.normalizedUrl,
        method,
        intervalSeconds,
        expectedStatus,
      );

    const endpointId = Number(result.lastInsertRowid);
    const initialCheck = await runCheckForEndpoint(endpointId);

    const created = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow;

    return res.status(201).json({
      endpoint: { ...created, is_active: Boolean(created.is_active) },
      initialCheck,
    });
  });

  // Edit Monitored Endpoint
  router.put('/endpoints/:id', requireAuth, (req: AuthRequest, res) => {
    const endpointId = Number(req.params.id);
    if (!Number.isInteger(endpointId) || endpointId <= 0) {
      return res.status(400).json({ detail: 'Invalid endpoint ID.' });
    }
    const existing = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow | undefined;
    if (!existing) return res.status(404).json({ detail: 'Endpoint not found.' });
    if (existing.user_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You do not own this monitored endpoint.' });
    }

    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : existing.url;
    const method = body.method === 'HEAD' ? 'HEAD' : 'GET';
    const intervalSeconds = Number(body.intervalSeconds ?? existing.interval_seconds);
    const expectedStatus = Number(body.expectedStatus ?? existing.expected_status);
    const isActive = typeof body.isActive === 'boolean' ? (body.isActive ? 1 : 0) : existing.is_active;

    if (name.length < 2 || name.length > 120) {
      return res.status(422).json({ detail: 'Name must be between 2 and 120 characters.' });
    }
    const urlCheck = isSafeMonitorTargetUrl(rawUrl, selfPort);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      return res.status(422).json({ detail: urlCheck.error || 'Invalid endpoint URL.' });
    }
    if (!Number.isInteger(intervalSeconds) || intervalSeconds < 15 || intervalSeconds > 3600) {
      return res.status(422).json({ detail: 'Interval must be between 15 and 3600 seconds.' });
    }

    db.prepare(
      `UPDATE monitored_endpoints
       SET name = ?, url = ?, method = ?, interval_seconds = ?, expected_status = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(name, urlCheck.normalizedUrl, method, intervalSeconds, expectedStatus, isActive, endpointId);

    const updated = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow;
    return res.json({ endpoint: { ...updated, is_active: Boolean(updated.is_active) } });
  });

  // Delete Monitored Endpoint
  router.delete('/endpoints/:id', requireAuth, (req: AuthRequest, res) => {
    const endpointId = Number(req.params.id);
    if (!Number.isInteger(endpointId) || endpointId <= 0) {
      return res.status(400).json({ detail: 'Invalid endpoint ID.' });
    }
    const existing = db
      .prepare('SELECT id, user_id FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as { id: number; user_id: number } | undefined;
    if (!existing) return res.status(404).json({ detail: 'Endpoint not found.' });
    if (existing.user_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You do not own this monitored endpoint.' });
    }
    db.prepare('DELETE FROM monitored_endpoints WHERE id = ?').run(endpointId);
    return res.json({ deleted: true, id: endpointId });
  });

  // Trigger Immediate Real HTTP Health Check
  router.post('/endpoints/:id/check', requireAuth, async (req: AuthRequest, res) => {
    const endpointId = Number(req.params.id);
    const existing = db
      .prepare('SELECT id, user_id FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as { id: number; user_id: number } | undefined;
    if (!existing) return res.status(404).json({ detail: 'Endpoint not found.' });
    if (existing.user_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You do not own this monitored endpoint.' });
    }

    const check = await runCheckForEndpoint(endpointId);
    const endpoint = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow;
    return res.json({ check, endpoint: { ...endpoint, is_active: Boolean(endpoint.is_active) } });
  });

  // Endpoint Check History & Metrics (for Recharts analytics)
  router.get('/endpoints/:id/metrics', requireAuth, (req: AuthRequest, res) => {
    const endpointId = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM monitored_endpoints WHERE id = ?')
      .get(endpointId) as unknown as EndpointRow | undefined;
    if (!existing) return res.status(404).json({ detail: 'Endpoint not found.' });
    if (existing.user_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You do not own this monitored endpoint.' });
    }

    const checks = db
      .prepare(
        `SELECT * FROM check_results
         WHERE endpoint_id = ?
         ORDER BY id DESC
         LIMIT 40`,
      )
      .all(endpointId) as unknown as CheckResultRow[];

    const orderedChecks = checks.reverse().map((c) => ({
      ...c,
      is_up: Boolean(c.is_up),
    }));

    const total = orderedChecks.length;
    const up = orderedChecks.filter((c) => c.is_up).length;
    const latencies = orderedChecks.map((c) => c.response_time_ms).sort((a, b) => a - b);
    const avgLatency =
      total > 0 ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / total) : null;
    const p95Latency =
      total > 0 ? latencies[Math.min(total - 1, Math.floor(total * 0.95))] : null;

    return res.json({
      endpoint: { ...existing, is_active: Boolean(existing.is_active) },
      summary: {
        totalChecks: total,
        uptimePercent: total > 0 ? Number(((up / total) * 100).toFixed(2)) : null,
        avgLatencyMs: avgLatency,
        p95LatencyMs: p95Latency,
      },
      history: orderedChecks,
    });
  });

  // Incident History across user's endpoints
  router.get('/incidents', requireAuth, (req: AuthRequest, res) => {
    const incidents = db
      .prepare(
        `SELECT i.*, e.name AS endpoint_name, e.url AS endpoint_url
         FROM incidents i
         JOIN monitored_endpoints e ON e.id = i.endpoint_id
         WHERE e.user_id = ?
         ORDER BY i.id DESC
         LIMIT 50`,
      )
      .all(req.authUser!.sub) as unknown as IncidentRow[];

    return res.json({ incidents });
  });

  return {
    router,
    runCheckForEndpoint,
    stopBackgroundWorker: () => {
      if (initialRunTimeout) clearTimeout(initialRunTimeout);
      if (backgroundTimer) clearInterval(backgroundTimer);
    },
  };
}
