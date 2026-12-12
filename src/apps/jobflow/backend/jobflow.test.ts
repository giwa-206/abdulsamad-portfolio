import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createJobFlowRouter } from './jobflowRouter';

const TEST_DB = `jobflow_test_${Date.now()}.db`;

test('JobFlow end-to-end API workflow: auth, RBAC, job CRUD, apply, accept/reject, profile', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/jobflow', createJobFlowRouter(TEST_DB));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}/api/jobflow`;

  try {
    // 1. Register employer
    const empReg = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Adaeze Nwosu',
        email: 'adaeze@acme.ng',
        password: 'StrongPassword123!',
        role: 'employer',
        companyName: 'Acme Systems',
        location: 'Lagos',
      }),
    });
    assert.equal(empReg.status, 201);
    const empData = (await empReg.json()) as { token: string; user: { role: string } };
    assert.equal(empData.user.role, 'employer');

    // 2. Register applicant
    const appReg = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Ibrahim Musa',
        email: 'ibrahim@dev.ng',
        password: 'StrongPassword123!',
        role: 'applicant',
        location: 'Abuja',
      }),
    });
    assert.equal(appReg.status, 201);
    const appData = (await appReg.json()) as { token: string; user: { role: string } };
    assert.equal(appData.user.role, 'applicant');

    // 3. RBAC check: applicant cannot create a job
    const forbiddenJob = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${appData.token}`,
      },
      body: JSON.stringify({
        title: 'Unauthorized Job',
        location: 'Remote',
        description: 'This should be rejected by employer role guard.',
      }),
    });
    assert.equal(forbiddenJob.status, 403);

    // 4. Employer creates job
    const createJobRes = await fetch(`${baseUrl}/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${empData.token}`,
      },
      body: JSON.stringify({
        title: 'Senior FastAPI Architect',
        department: 'Backend',
        location: 'Remote',
        workType: 'Remote',
        employmentType: 'Full-time',
        salaryRange: '$4,000 / mo',
        description: 'Lead API architecture, relational database schema migrations, and testing.',
        requirements: 'Python, FastAPI, MySQL',
      }),
    });
    assert.equal(createJobRes.status, 201);
    const createdJob = ((await createJobRes.json()) as { job: { id: number; title: string } }).job;

    // 5. Applicant submits application & duplicate is blocked (409)
    const applyRes = await fetch(`${baseUrl}/jobs/${createdJob.id}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${appData.token}`,
      },
      body: JSON.stringify({
        coverNote: 'I have shipped multiple FastAPI and MySQL systems with clean relational schemas.',
        portfolioUrl: 'https://github.com/ibrahim',
      }),
    });
    assert.equal(applyRes.status, 201);
    const submittedApp = ((await applyRes.json()) as { application: { id: number; status: string } })
      .application;
    assert.equal(submittedApp.status, 'pending');

    const dupRes = await fetch(`${baseUrl}/jobs/${createdJob.id}/applications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${appData.token}`,
      },
      body: JSON.stringify({
        coverNote: 'Duplicate submission attempt that should return HTTP 409.',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 6. Employer accepts application
    const acceptRes = await fetch(`${baseUrl}/applications/${submittedApp.id}/decision`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${empData.token}`,
      },
      body: JSON.stringify({ status: 'accepted', reviewerNote: 'Great backend experience!' }),
    });
    assert.equal(acceptRes.status, 200);
    const updatedApp = ((await acceptRes.json()) as { application: { status: string } }).application;
    assert.equal(updatedApp.status, 'accepted');

    // 7. Profile update works
    const profRes = await fetch(`${baseUrl}/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${appData.token}`,
      },
      body: JSON.stringify({
        fullName: 'Ibrahim Musa',
        location: 'Lagos, Nigeria',
        headline: 'Python & TypeScript Engineer',
        skills: 'Python, FastAPI, React',
        bio: 'Building practical software.',
      }),
    });
    assert.equal(profRes.status, 200);

    // 8. Employer deletes job
    const delRes = await fetch(`${baseUrl}/jobs/${createdJob.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${empData.token}` },
    });
    assert.equal(delRes.status, 200);
  } finally {
    server.close();
    const dbPath = path.resolve(process.cwd(), 'data', 'databases', TEST_DB);
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
    }
  }
});
