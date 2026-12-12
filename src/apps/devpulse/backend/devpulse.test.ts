import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createDevPulseService } from './devpulseRouter';

const TEST_DB = `devpulse_test_${Date.now()}.db`;

test('DevPulse end-to-end workflow: auth, real HTTP checks, incident open/resolve, SSRF guard', async () => {
  const app = express();
  app.use(express.json());
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;

  const service = createDevPulseService({
    dbFileName: TEST_DB,
    selfPort: port,
    enableBackgroundWorker: false,
  });
  app.use('/api/devpulse', service.router);
  const baseUrl = `http://127.0.0.1:${port}/api/devpulse`;

  try {
    // 1. Register user
    const reg = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'SRE Engineer',
        email: 'sre@devpulse.test',
        password: 'StrongPassword123!',
        organization: 'Pulse Ops',
      }),
    });
    assert.equal(reg.status, 201);
    const { token } = (await reg.json()) as { token: string };

    // 2. SSRF block check on cloud metadata IP
    const ssrfRes = await fetch(`${baseUrl}/endpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Blocked Metadata',
        url: 'http://169.254.169.254/latest/meta-data/',
        intervalSeconds: 30,
      }),
    });
    assert.equal(ssrfRes.status, 422);

    // 3. Add real local target endpoint & verify real HTTP 200 check
    const addRes = await fetch(`${baseUrl}/endpoints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'Notifications Target',
        url: `http://127.0.0.1:${port}/api/devpulse/targets/notifications`,
        method: 'GET',
        intervalSeconds: 30,
        expectedStatus: 200,
      }),
    });
    assert.equal(addRes.status, 201);
    const added = (await addRes.json()) as {
      endpoint: { id: number; current_status: string; last_status_code: number };
    };
    assert.equal(added.endpoint.current_status, 'up');
    assert.equal(added.endpoint.last_status_code, 200);

    // 4. Toggle outage (HTTP 503), run real check, verify incident opens
    await fetch(`${baseUrl}/targets/notifications/toggle`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const downCheck = await fetch(`${baseUrl}/endpoints/${added.endpoint.id}/check`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const downData = (await downCheck.json()) as {
      endpoint: { current_status: string; last_status_code: number };
    };
    assert.equal(downData.endpoint.current_status, 'down');
    assert.equal(downData.endpoint.last_status_code, 503);

    const incRes = await fetch(`${baseUrl}/incidents`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const incData = (await incRes.json()) as { incidents: Array<{ status: string }> };
    assert.equal(incData.incidents.length, 1);
    assert.equal(incData.incidents[0].status, 'open');

    // 5. Restore target (HTTP 200), run check, verify incident auto-resolves
    await fetch(`${baseUrl}/targets/notifications/toggle`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    await fetch(`${baseUrl}/endpoints/${added.endpoint.id}/check`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const incRes2 = await fetch(`${baseUrl}/incidents`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const incData2 = (await incRes2.json()) as { incidents: Array<{ status: string }> };
    assert.equal(incData2.incidents[0].status, 'resolved');

    // 6. Delete endpoint
    const delRes = await fetch(`${baseUrl}/endpoints/${added.endpoint.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
  } finally {
    service.stopBackgroundWorker();
    server.close();
    const dbPath = path.resolve(process.cwd(), 'data', 'databases', TEST_DB);
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
    }
  }
});
