import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createCampusConnectRouter } from './campusconnectRouter';

// Minimal valid 1x1 PNG binary
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

test('CampusConnect end-to-end: auth, image upload validation, marketplace CRUD + inquiries, events RSVP, announcements', async () => {
  const testDbName = `campusconnect_test_${Date.now()}.db`;
  const testUploadsDir = `campusconnect_test_${Date.now()}`;
  const dbPath = path.resolve(process.cwd(), 'data', 'databases', testDbName);
  const uploadsPath = path.resolve(process.cwd(), 'data', 'uploads', testUploadsDir);

  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.use(
    '/api/campusconnect',
    createCampusConnectRouter({ dbFileName: testDbName, uploadsSubdir: testUploadsDir }),
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}/api/campusconnect`;

  try {
    // 1. Register a fresh student
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Chidi Nwosu',
        email: 'chidi@campusconnect.edu',
        password: 'StudentPassword!9',
        department: 'Software Engineering',
        level: '300 Level',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = (await regRes.json()) as { token: string; user: { id: number; fullName: string } };
    assert.ok(regData.token.length > 20);
    assert.equal(regData.user.fullName, 'Chidi Nwosu');

    // 2. Reject invalid fake image bytes on upload
    const badUpload = await fetch(`${baseUrl}/uploads`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'image/png',
      },
      body: Buffer.from('not-a-real-png-file-at-all'),
    });
    assert.equal(badUpload.status, 400);

    // 3. Accept valid PNG upload and serve it back
    const goodUpload = await fetch(`${baseUrl}/uploads`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'image/png',
      },
      body: VALID_PNG_BYTES,
    });
    assert.equal(goodUpload.status, 201);
    const uploadData = (await goodUpload.json()) as { imageUrl: string; fileName: string };
    assert.match(uploadData.imageUrl, /^\/api\/campusconnect\/uploads\/[a-f0-9-]+\.png$/);

    const imgGet = await fetch(`http://127.0.0.1:${address.port}${uploadData.imageUrl}`);
    assert.equal(imgGet.status, 200);
    assert.equal(imgGet.headers.get('content-type'), 'image/png');

    // 4. Create marketplace listing with uploaded image
    const createListing = await fetch(`${baseUrl}/listings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Clean Architecture Book',
        description: 'Gently read copy for software design coursework.',
        category: 'Textbooks',
        priceNgn: 12000,
        condition: 'like_new',
        campusLocation: 'CS Building',
        imageUrl: uploadData.imageUrl,
      }),
    });
    assert.equal(createListing.status, 201);
    const listingData = (await createListing.json()) as { item: { id: number; title: string } };
    assert.equal(listingData.item.title, 'Clean Architecture Book');

    // 5. Post inquiry on listing
    const inqRes = await fetch(`${baseUrl}/listings/${listingData.item.id}/inquiries`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Is pickup available at noon?' }),
    });
    assert.equal(inqRes.status, 201);

    // 6. Create campus event & register / duplicate check / unregister
    const evRes = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'FastAPI Study Jam',
        description: 'Collaborative REST API and database engineering workshop.',
        category: 'Workshop',
        venue: 'Room 102',
        startsAt: '2026-07-01T10:00',
        capacity: 40,
      }),
    });
    assert.equal(evRes.status, 201);
    const evData = (await evRes.json()) as { item: { id: number } };

    const rsvp1 = await fetch(`${baseUrl}/events/${evData.item.id}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    assert.equal(rsvp1.status, 201);

    const rsvpDup = await fetch(`${baseUrl}/events/${evData.item.id}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    assert.equal(rsvpDup.status, 409);

    const rsvpDel = await fetch(`${baseUrl}/events/${evData.item.id}/register`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    assert.equal(rsvpDel.status, 200);

    // 7. Create campus announcement
    const annRes = await fetch(`${baseUrl}/announcements`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Lab Schedule Updated for Week 6',
        category: 'Academic',
        body: 'All database labs will hold in Computer Lab 2 starting Monday.',
      }),
    });
    assert.equal(annRes.status, 201);

    // 8. Dashboard summary reflects created items
    const dashRes = await fetch(`${baseUrl}/dashboard`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    assert.equal(dashRes.status, 200);
    const dashData = (await dashRes.json()) as {
      stats: { myListingsCount: number; myAnnouncementsCount: number };
    };
    assert.equal(dashData.stats.myListingsCount, 1);
    assert.equal(dashData.stats.myAnnouncementsCount, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(`${dbPath}${suffix}`)) fs.unlinkSync(`${dbPath}${suffix}`);
    }
    if (fs.existsSync(uploadsPath)) {
      fs.rmSync(uploadsPath, { recursive: true, force: true });
    }
  }
});
