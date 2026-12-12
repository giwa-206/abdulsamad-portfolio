import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  detectImageExtension,
  extractBearerToken,
  hashPassword,
  isValidEmail,
  openAppDatabase,
  signJwt,
  verifyJwt,
  verifyPassword,
  type JwtPayload,
} from '../../../server/authCore.ts';
import { resolveConfinedPath } from '../../../server/backendUtils.ts';

interface CampusUserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  department: string;
  level: string;
  bio: string;
  whatsapp_handle: string;
  created_at: string;
}

interface ListingRow {
  id: number;
  seller_id: number;
  seller_name: string;
  seller_department: string;
  seller_level: string;
  title: string;
  description: string;
  category: string;
  price_ngn: number;
  condition: 'new' | 'like_new' | 'used';
  campus_location: string;
  image_url: string;
  status: 'available' | 'sold';
  inquiry_count: number;
  created_at: string;
  updated_at: string;
}

interface InquiryRow {
  id: number;
  listing_id: number;
  sender_id: number;
  sender_name: string;
  sender_department: string;
  message: string;
  created_at: string;
}

interface EventRow {
  id: number;
  organizer_id: number;
  organizer_name: string;
  organizer_department: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  starts_at: string;
  capacity: number;
  registered_count: number;
  created_at: string;
}

interface AnnouncementRow {
  id: number;
  author_id: number;
  author_name: string;
  author_department: string;
  title: string;
  category: string;
  body: string;
  pinned: number;
  published_at: string;
}

interface AuthRequest extends express.Request {
  authUser?: JwtPayload;
}

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const VALID_CATEGORIES = ['Textbooks', 'Electronics', 'Hostel Gear', 'Study Tools', 'Other'] as const;
const VALID_CONDITIONS = ['new', 'like_new', 'used'] as const;
const VALID_ANNOUNCEMENT_CATEGORIES = ['Academic', 'Campus Life', 'Clubs & Societies', 'Opportunities'] as const;
const VALID_EVENT_CATEGORIES = ['Workshop', 'Tech & Career', 'Social', 'Sports', 'Academic'] as const;

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

function sanitizeUser(row: CampusUserRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    department: row.department,
    level: row.level,
    bio: row.bio,
    whatsappHandle: row.whatsapp_handle,
    createdAt: row.created_at,
  };
}

export function createCampusConnectRouter(options?: {
  dbFileName?: string;
  uploadsSubdir?: string;
}): express.Router {
  const dbFileName = options?.dbFileName ?? 'campusconnect.db';
  const uploadsDir = path.resolve(
    process.cwd(),
    'data',
    'uploads',
    options?.uploadsSubdir ?? 'campusconnect',
  );
  fs.mkdirSync(uploadsDir, { recursive: true });

  const db = openAppDatabase(dbFileName);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'Computer Science',
      level TEXT NOT NULL DEFAULT '300 Level',
      bio TEXT NOT NULL DEFAULT '',
      whatsapp_handle TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Textbooks',
      price_ngn INTEGER NOT NULL,
      condition TEXT NOT NULL CHECK (condition IN ('new', 'like_new', 'used')),
      campus_location TEXT NOT NULL DEFAULT 'Main Campus',
      image_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_listings_category ON marketplace_listings(category);
    CREATE INDEX IF NOT EXISTS idx_listings_status ON marketplace_listings(status);

    CREATE TABLE IF NOT EXISTS listing_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_inquiries_listing ON listing_inquiries(listing_id);

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organizer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Workshop',
      venue TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);

    CREATE TABLE IF NOT EXISTS event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Academic',
      body TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_announcements_category ON announcements(category);
  `);

  // Seed realistic sample development data if database is empty
  const userCount = (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, department, level, bio, whatsapp_handle)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const student1 = insertUser.run(
      'Amina Bello',
      'student@campusconnect.edu',
      hashPassword('CampusDemo!2026'),
      'Computer Science',
      '400 Level',
      'Final-year CS student building web APIs and coordinating the campus developer community.',
      '@aminabello_cs',
    );
    const student2 = insertUser.run(
      'Tunde Okafor',
      'tunde@campusconnect.edu',
      hashPassword('CampusDemo!2026'),
      'Electrical & Electronics Engineering',
      '300 Level',
      'Hardware enthusiast, embedded systems tutor, and engineering society lead.',
      '@tunde_eee',
    );

    const s1Id = Number(student1.lastInsertRowid);
    const s2Id = Number(student2.lastInsertRowid);

    const insertListing = db.prepare(`
      INSERT INTO marketplace_listings
        (seller_id, title, description, category, price_ngn, condition, campus_location, image_url, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, '', 'available')
    `);

    const l1 = insertListing.run(
      s1Id,
      'Introduction to Algorithms (CLRS 4th Edition)',
      'Clean hardcover copy with zero torn pages. Ideal for CSC 301 and technical interview prep. Pickup near the Faculty of Science library.',
      'Textbooks',
      18500,
      'like_new',
      'Faculty of Science Library',
    );
    insertListing.run(
      s2Id,
      'Casio FX-991EX ClassWiz Scientific Calculator',
      'Original Casio scientific calculator with solar power and matrix/vector solver. Used for two semesters and works reliably.',
      'Electronics',
      14000,
      'used',
      'Engineering Complex Car Park',
    );
    insertListing.run(
      s2Id,
      'Rechargeable LED Study Desk Lamp + Powerbank Port',
      'Three brightness levels with 10-hour battery life during evening reading hours. Comes with USB-C charging cable.',
      'Hostel Gear',
      9500,
      'new',
      'Moremi / New Hall Gate',
    );
    insertListing.run(
      s1Id,
      'Mechanical Keyboard (65% Tactile Brown Switches)',
      'Compact hot-swappable USB-C keyboard great for coding sessions and lab work. Includes extra keycaps.',
      'Electronics',
      28000,
      'like_new',
      'Computer Science Annex',
    );

    db.prepare(`
      INSERT INTO listing_inquiries (listing_id, sender_id, message)
      VALUES (?, ?, ?)
    `).run(
      Number(l1.lastInsertRowid),
      s2Id,
      'Hi Amina, is the CLRS textbook still available? I can meet outside the Faculty of Science library tomorrow afternoon.',
    );

    const insertEvent = db.prepare(`
      INSERT INTO events (organizer_id, title, description, category, venue, starts_at, capacity)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const e1 = insertEvent.run(
      s1Id,
      'Backend APIs & Database Design Hands-On Workshop',
      'Practical engineering session covering FastAPI architecture, MySQL indexing, JWT authentication, and deploying student projects.',
      'Workshop',
      'Faculty of Science Auditorium, Room 204',
      '2026-05-18T10:00',
      120,
    );
    insertEvent.run(
      s2Id,
      'Campus Builders Demo Day & Internship Mixer',
      'Showcase your semester software and hardware builds, get live portfolio feedback, and network with alumni engineers.',
      'Tech & Career',
      'Innovation Hub Courtyard',
      '2026-05-24T14:00',
      180,
    );
    insertEvent.run(
      s1Id,
      'Exam Prep Study Sprint: Data Structures & SQL',
      'Peer-led problem-solving session working through past exam questions on trees, graphs, normalization, and SQL joins.',
      'Academic',
      'Main Library Group Study Wing',
      '2026-06-02T16:00',
      60,
    );

    db.prepare('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)').run(
      Number(e1.lastInsertRowid),
      s2Id,
    );

    const insertAnnouncement = db.prepare(`
      INSERT INTO announcements (author_id, title, category, body, pinned)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertAnnouncement.run(
      s1Id,
      'Final Semester Course Registration Window Closes Friday',
      'Academic',
      'All returning students should confirm their elective course units on the academic portal before 5:00 PM Friday to avoid late registration penalties.',
      1,
    );
    insertAnnouncement.run(
      s2Id,
      'Open Call for Student Software & Robotics Project Exhibitors',
      'Clubs & Societies',
      'Teams building practical full-stack apps or IoT prototypes are invited to reserve a table for next month’s Engineering Week exhibition.',
      0,
    );
    insertAnnouncement.run(
      s1Id,
      'Extended 24-Hour Reading Room Access Begins Next Week',
      'Campus Life',
      'The Science and Engineering reading wings will stay open overnight with backup inverter power throughout the revision period. Bring your student ID card.',
      0,
    );
  }

  const router = express.Router();

  function requireAuth(req: AuthRequest, res: express.Response, next: express.NextFunction) {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return res.status(401).json({ detail: 'Sign in with your student account to continue.' });
    }
    const payload = verifyJwt(token, 'campusconnect');
    if (!payload) {
      return res.status(401).json({ detail: 'Invalid or expired session token.' });
    }
    req.authUser = payload;
    return next();
  }

  function optionalAuth(req: AuthRequest): JwtPayload | null {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) return null;
    return verifyJwt(token, 'campusconnect');
  }

  // Auth: Register Student
  router.post('/auth/register', (req, res) => {
    const body = req.body as {
      fullName?: unknown;
      email?: unknown;
      password?: unknown;
      department?: unknown;
      level?: unknown;
    };

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const department =
      typeof body.department === 'string' && body.department.trim().length > 0
        ? body.department.trim()
        : 'Computer Science';
    const level =
      typeof body.level === 'string' && body.level.trim().length > 0
        ? body.level.trim()
        : '200 Level';

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(422).json({ detail: 'Full name must be between 2 and 100 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(422).json({ detail: 'Enter a valid university or personal email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(422).json({ detail: 'Password must be at least 8 characters long.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ detail: 'An account with this email is already registered.' });
    }

    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, department, level)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(fullName, email, hashPassword(password), department.slice(0, 100), level.slice(0, 30));

    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as CampusUserRow;

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: 'student',
      app: 'campusconnect',
    });

    return res.status(201).json({ token, user: sanitizeUser(userRow) });
  });

  // Auth: Login Student
  router.post('/auth/login', (req, res) => {
    const body = req.body as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email) || password.length === 0) {
      return res.status(422).json({ detail: 'Enter your email address and password.' });
    }

    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | CampusUserRow
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ detail: 'Invalid email address or password.' });
    }

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: 'student',
      app: 'campusconnect',
    });

    return res.json({ token, user: sanitizeUser(userRow) });
  });

  // Auth: Me
  router.get('/auth/me', requireAuth, (req: AuthRequest, res) => {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.sub) as
      | CampusUserRow
      | undefined;
    if (!userRow) {
      return res.status(404).json({ detail: 'Student account not found.' });
    }
    return res.json({ user: sanitizeUser(userRow) });
  });

  // Profile: Update
  router.put('/profile', requireAuth, (req: AuthRequest, res) => {
    const body = req.body as {
      fullName?: unknown;
      department?: unknown;
      level?: unknown;
      bio?: unknown;
      whatsappHandle?: unknown;
    };

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const department = typeof body.department === 'string' ? body.department.trim() : '';
    const level = typeof body.level === 'string' ? body.level.trim() : '';
    const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
    const whatsappHandle = typeof body.whatsappHandle === 'string' ? body.whatsappHandle.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(422).json({ detail: 'Full name must be between 2 and 100 characters.' });
    }
    if (department.length < 2 || department.length > 100) {
      return res.status(422).json({ detail: 'Department is required.' });
    }

    db.prepare(
      `UPDATE users
       SET full_name = ?, department = ?, level = ?, bio = ?, whatsapp_handle = ?
       WHERE id = ?`,
    ).run(
      fullName,
      department,
      level.slice(0, 30) || '300 Level',
      bio.slice(0, 400),
      whatsappHandle.slice(0, 60),
      req.authUser!.sub,
    );

    const updated = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.authUser!.sub) as unknown as CampusUserRow;

    return res.json({ user: sanitizeUser(updated) });
  });

  // Student Dashboard Summary
  router.get('/dashboard', requireAuth, (req: AuthRequest, res) => {
    const userId = req.authUser!.sub;

    const myListings = db
      .prepare(
        `SELECT l.*, u.full_name AS seller_name, u.department AS seller_department, u.level AS seller_level,
          (SELECT COUNT(*) FROM listing_inquiries li WHERE li.listing_id = l.id) AS inquiry_count
         FROM marketplace_listings l
         JOIN users u ON u.id = l.seller_id
         WHERE l.seller_id = ?
         ORDER BY l.created_at DESC`,
      )
      .all(userId) as unknown as ListingRow[];

    const myRegisteredEvents = db
      .prepare(
        `SELECT e.*, u.full_name AS organizer_name, u.department AS organizer_department,
          (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registered_count
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         JOIN event_registrations my_r ON my_r.event_id = e.id AND my_r.user_id = ?
         ORDER BY e.starts_at ASC`,
      )
      .all(userId) as unknown as EventRow[];

    const myAnnouncementsCount = (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM announcements WHERE author_id = ?')
        .get(userId) as { cnt: number }
    ).cnt;

    const inquiriesReceivedCount = (
      db
        .prepare(
          `SELECT COUNT(*) AS cnt
           FROM listing_inquiries li
           JOIN marketplace_listings l ON l.id = li.listing_id
           WHERE l.seller_id = ?`,
        )
        .get(userId) as { cnt: number }
    ).cnt;

    return res.json({
      stats: {
        myListingsCount: myListings.length,
        myRegisteredEventsCount: myRegisteredEvents.length,
        myAnnouncementsCount,
        inquiriesReceivedCount,
      },
      myListings,
      myRegisteredEvents: myRegisteredEvents.map((e) => ({ ...e, is_registered: true })),
    });
  });

  // Upload real listing image (magic-byte validated, confined filename)
  router.post(
    '/uploads',
    requireAuth,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/octet-stream'],
      limit: MAX_IMAGE_BYTES + 1024,
    }),
    (req, res) => {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buffer.length === 0) {
        return res.status(400).json({ detail: 'No image payload received.' });
      }
      if (buffer.length > MAX_IMAGE_BYTES) {
        return res.status(400).json({ detail: 'Image exceeds the 3 MB size limit.' });
      }

      const detected = detectImageExtension(buffer);
      if (!detected) {
        return res.status(400).json({
          detail: 'Unsupported file format. Please upload a valid PNG, JPEG, GIF, or WebP image.',
        });
      }

      const fileName = `${crypto.randomUUID()}${detected.ext}`;
      const targetPath = resolveConfinedPath(uploadsDir, fileName);
      if (!targetPath) {
        return res.status(400).json({ detail: 'Invalid upload destination.' });
      }

      fs.writeFileSync(targetPath, buffer);
      return res.status(201).json({
        fileName,
        mime: detected.mime,
        sizeBytes: buffer.length,
        imageUrl: `/api/campusconnect/uploads/${fileName}`,
      });
    },
  );

  // Serve uploaded listing images safely
  router.get('/uploads/:fileName', (req, res) => {
    const raw = path.basename(String(req.params.fileName || ''));
    if (!/^[a-f0-9-]+\.(png|jpg|gif|webp)$/i.test(raw)) {
      return res.status(400).json({ detail: 'Invalid image filename.' });
    }
    const targetPath = resolveConfinedPath(uploadsDir, raw);
    if (!targetPath || !fs.existsSync(targetPath)) {
      return res.status(404).json({ detail: 'Image not found.' });
    }
    const ext = path.extname(raw).toLowerCase();
    res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.sendFile(targetPath);
  });

  // Marketplace: List & Filter
  router.get('/listings', (req: AuthRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const condition = typeof req.query.condition === 'string' ? req.query.condition.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const mine = req.query.mine === 'true';

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (q) {
      where.push('(l.title LIKE ? OR l.description LIKE ? OR l.campus_location LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    if (category && category !== 'All') {
      where.push('l.category = ?');
      params.push(category);
    }
    if (condition && (VALID_CONDITIONS as readonly string[]).includes(condition)) {
      where.push('l.condition = ?');
      params.push(condition);
    }
    if (status === 'available' || status === 'sold') {
      where.push('l.status = ?');
      params.push(status);
    }
    if (mine) {
      const user = optionalAuth(req);
      if (!user) {
        return res.status(401).json({ detail: 'Sign in to view your listings.' });
      }
      where.push('l.seller_id = ?');
      params.push(user.sub);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT l.*, u.full_name AS seller_name, u.department AS seller_department, u.level AS seller_level,
          (SELECT COUNT(*) FROM listing_inquiries li WHERE li.listing_id = l.id) AS inquiry_count
         FROM marketplace_listings l
         JOIN users u ON u.id = l.seller_id
         ${whereClause}
         ORDER BY CASE WHEN l.status = 'available' THEN 0 ELSE 1 END, l.created_at DESC`,
      )
      .all(...params) as unknown as ListingRow[];

    return res.json({ items: rows });
  });

  // Marketplace: Create Listing
  router.post('/listings', requireAuth, (req: AuthRequest, res) => {
    const body = req.body as {
      title?: unknown;
      description?: unknown;
      category?: unknown;
      priceNgn?: unknown;
      condition?: unknown;
      campusLocation?: unknown;
      imageUrl?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const category =
      typeof body.category === 'string' && (VALID_CATEGORIES as readonly string[]).includes(body.category)
        ? body.category
        : 'Other';
    const priceNgn = Math.round(Number(body.priceNgn));
    const condition =
      typeof body.condition === 'string' && (VALID_CONDITIONS as readonly string[]).includes(body.condition)
        ? body.condition
        : 'used';
    const campusLocation =
      typeof body.campusLocation === 'string' && body.campusLocation.trim().length > 0
        ? body.campusLocation.trim()
        : 'Main Campus';
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

    if (title.length < 3 || title.length > 140) {
      return res.status(422).json({ detail: 'Listing title must be between 3 and 140 characters.' });
    }
    if (description.length < 10 || description.length > 1200) {
      return res.status(422).json({ detail: 'Description must be between 10 and 1200 characters.' });
    }
    if (!Number.isFinite(priceNgn) || priceNgn < 100 || priceNgn > 10_000_000) {
      return res.status(422).json({ detail: 'Enter a valid price in NGN (100 to 10,000,000).' });
    }
    if (imageUrl && !/^\/api\/campusconnect\/uploads\/[a-f0-9-]+\.(png|jpg|gif|webp)$/i.test(imageUrl)) {
      return res.status(422).json({ detail: 'Invalid listing image reference.' });
    }

    const result = db
      .prepare(
        `INSERT INTO marketplace_listings
          (seller_id, title, description, category, price_ngn, condition, campus_location, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.authUser!.sub,
        title,
        description,
        category,
        priceNgn,
        condition,
        campusLocation.slice(0, 120),
        imageUrl,
      );

    const created = db
      .prepare(
        `SELECT l.*, u.full_name AS seller_name, u.department AS seller_department, u.level AS seller_level,
          0 AS inquiry_count
         FROM marketplace_listings l
         JOIN users u ON u.id = l.seller_id
         WHERE l.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as unknown as ListingRow;

    return res.status(201).json({ item: created });
  });

  // Marketplace: Update Listing (Owner Only)
  router.put('/listings/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid listing ID.' });
    }

    const existing = db
      .prepare('SELECT * FROM marketplace_listings WHERE id = ?')
      .get(id) as { id: number; seller_id: number; status: string } | undefined;

    if (!existing) {
      return res.status(404).json({ detail: 'Listing not found.' });
    }
    if (existing.seller_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You can only edit your own marketplace listings.' });
    }

    const body = req.body as {
      title?: unknown;
      description?: unknown;
      category?: unknown;
      priceNgn?: unknown;
      condition?: unknown;
      campusLocation?: unknown;
      status?: unknown;
      imageUrl?: unknown;
    };

    const current = db
      .prepare('SELECT * FROM marketplace_listings WHERE id = ?')
      .get(id) as Record<string, string | number>;

    const title = typeof body.title === 'string' ? body.title.trim() : String(current.title);
    const description =
      typeof body.description === 'string' ? body.description.trim() : String(current.description);
    const category =
      typeof body.category === 'string' && (VALID_CATEGORIES as readonly string[]).includes(body.category)
        ? body.category
        : String(current.category);
    const priceNgn =
      body.priceNgn !== undefined ? Math.round(Number(body.priceNgn)) : Number(current.price_ngn);
    const condition =
      typeof body.condition === 'string' && (VALID_CONDITIONS as readonly string[]).includes(body.condition)
        ? body.condition
        : String(current.condition);
    const campusLocation =
      typeof body.campusLocation === 'string' && body.campusLocation.trim().length > 0
        ? body.campusLocation.trim()
        : String(current.campus_location);
    const status =
      body.status === 'available' || body.status === 'sold' ? body.status : String(current.status);
    const imageUrl =
      typeof body.imageUrl === 'string' ? body.imageUrl.trim() : String(current.image_url);

    if (title.length < 3 || title.length > 140) {
      return res.status(422).json({ detail: 'Listing title must be between 3 and 140 characters.' });
    }
    if (!Number.isFinite(priceNgn) || priceNgn < 100 || priceNgn > 10_000_000) {
      return res.status(422).json({ detail: 'Enter a valid price in NGN.' });
    }
    if (imageUrl && !/^\/api\/campusconnect\/uploads\/[a-f0-9-]+\.(png|jpg|gif|webp)$/i.test(imageUrl)) {
      return res.status(422).json({ detail: 'Invalid listing image reference.' });
    }

    db.prepare(
      `UPDATE marketplace_listings
       SET title = ?, description = ?, category = ?, price_ngn = ?, condition = ?,
           campus_location = ?, status = ?, image_url = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(title, description, category, priceNgn, condition, campusLocation.slice(0, 120), status, imageUrl, id);

    const updated = db
      .prepare(
        `SELECT l.*, u.full_name AS seller_name, u.department AS seller_department, u.level AS seller_level,
          (SELECT COUNT(*) FROM listing_inquiries li WHERE li.listing_id = l.id) AS inquiry_count
         FROM marketplace_listings l
         JOIN users u ON u.id = l.seller_id
         WHERE l.id = ?`,
      )
      .get(id) as unknown as ListingRow;

    return res.json({ item: updated });
  });

  // Marketplace: Delete Listing (Owner Only)
  router.delete('/listings/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid listing ID.' });
    }
    const existing = db
      .prepare('SELECT id, seller_id FROM marketplace_listings WHERE id = ?')
      .get(id) as { id: number; seller_id: number } | undefined;

    if (!existing) {
      return res.status(404).json({ detail: 'Listing not found.' });
    }
    if (existing.seller_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You can only delete your own marketplace listings.' });
    }
    db.prepare('DELETE FROM marketplace_listings WHERE id = ?').run(id);
    return res.json({ deleted: true, id });
  });

  // Marketplace Inquiries (User Interactions)
  router.get('/listings/:id/inquiries', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid listing ID.' });
    }
    const exists = db.prepare('SELECT id FROM marketplace_listings WHERE id = ?').get(id);
    if (!exists) {
      return res.status(404).json({ detail: 'Listing not found.' });
    }
    const rows = db
      .prepare(
        `SELECT li.*, u.full_name AS sender_name, u.department AS sender_department
         FROM listing_inquiries li
         JOIN users u ON u.id = li.sender_id
         WHERE li.listing_id = ?
         ORDER BY li.created_at ASC`,
      )
      .all(id) as unknown as InquiryRow[];

    return res.json({ items: rows });
  });

  router.post('/listings/:id/inquiries', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid listing ID.' });
    }
    const exists = db.prepare('SELECT id FROM marketplace_listings WHERE id = ?').get(id);
    if (!exists) {
      return res.status(404).json({ detail: 'Listing not found.' });
    }
    const body = req.body as { message?: unknown };
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length < 3 || message.length > 500) {
      return res.status(422).json({ detail: 'Message must be between 3 and 500 characters.' });
    }

    const result = db
      .prepare('INSERT INTO listing_inquiries (listing_id, sender_id, message) VALUES (?, ?, ?)')
      .run(id, req.authUser!.sub, message);

    const created = db
      .prepare(
        `SELECT li.*, u.full_name AS sender_name, u.department AS sender_department
         FROM listing_inquiries li
         JOIN users u ON u.id = li.sender_id
         WHERE li.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as unknown as InquiryRow;

    return res.status(201).json({ item: created });
  });

  // Campus Events: List
  router.get('/events', (req: AuthRequest, res) => {
    const user = optionalAuth(req);
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const where: string[] = [];
    const params: string[] = [];

    if (category && category !== 'All') {
      where.push('e.category = ?');
      params.push(category);
    }
    if (q) {
      where.push('(e.title LIKE ? OR e.description LIKE ? OR e.venue LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT e.*, u.full_name AS organizer_name, u.department AS organizer_department,
          (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registered_count
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         ${whereClause}
         ORDER BY e.starts_at ASC`,
      )
      .all(...params) as unknown as EventRow[];

    let registeredSet = new Set<number>();
    if (user) {
      const regs = db
        .prepare('SELECT event_id FROM event_registrations WHERE user_id = ?')
        .all(user.sub) as Array<{ event_id: number }>;
      registeredSet = new Set(regs.map((r) => r.event_id));
    }

    return res.json({
      items: rows.map((row) => ({
        ...row,
        is_registered: registeredSet.has(row.id),
      })),
    });
  });

  // Campus Events: Create
  router.post('/events', requireAuth, (req: AuthRequest, res) => {
    const body = req.body as {
      title?: unknown;
      description?: unknown;
      category?: unknown;
      venue?: unknown;
      startsAt?: unknown;
      capacity?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const category =
      typeof body.category === 'string' &&
      (VALID_EVENT_CATEGORIES as readonly string[]).includes(body.category)
        ? body.category
        : 'Workshop';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const startsAt = typeof body.startsAt === 'string' ? body.startsAt.trim() : '';
    const capacity = Math.round(Number(body.capacity ?? 100));

    if (title.length < 3 || title.length > 140) {
      return res.status(422).json({ detail: 'Event title must be between 3 and 140 characters.' });
    }
    if (description.length < 10 || description.length > 1200) {
      return res.status(422).json({ detail: 'Event description must be at least 10 characters.' });
    }
    if (venue.length < 2 || venue.length > 140) {
      return res.status(422).json({ detail: 'Venue is required.' });
    }
    if (!startsAt) {
      return res.status(422).json({ detail: 'Event date and time is required.' });
    }
    if (!Number.isFinite(capacity) || capacity < 2 || capacity > 5000) {
      return res.status(422).json({ detail: 'Capacity must be between 2 and 5,000 attendees.' });
    }

    const result = db
      .prepare(
        `INSERT INTO events (organizer_id, title, description, category, venue, starts_at, capacity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(req.authUser!.sub, title, description, category, venue, startsAt, capacity);

    const created = db
      .prepare(
        `SELECT e.*, u.full_name AS organizer_name, u.department AS organizer_department,
          0 AS registered_count
         FROM events e
         JOIN users u ON u.id = e.organizer_id
         WHERE e.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as unknown as EventRow;

    return res.status(201).json({ item: { ...created, is_registered: false } });
  });

  // Campus Events: Delete (Organizer Only)
  router.delete('/events/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid event ID.' });
    }
    const existing = db.prepare('SELECT id, organizer_id FROM events WHERE id = ?').get(id) as
      | { id: number; organizer_id: number }
      | undefined;
    if (!existing) {
      return res.status(404).json({ detail: 'Event not found.' });
    }
    if (existing.organizer_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'Only the event organizer can delete this event.' });
    }
    db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return res.json({ deleted: true, id });
  });

  // Campus Events: Register / Cancel RSVP
  router.post('/events/:id/register', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid event ID.' });
    }

    const eventRow = db.prepare('SELECT id, capacity FROM events WHERE id = ?').get(id) as
      | { id: number; capacity: number }
      | undefined;
    if (!eventRow) {
      return res.status(404).json({ detail: 'Event not found.' });
    }

    const already = db
      .prepare('SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ?')
      .get(id, req.authUser!.sub);
    if (already) {
      return res.status(409).json({ detail: 'You are already registered for this event.' });
    }

    const count = (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM event_registrations WHERE event_id = ?')
        .get(id) as { cnt: number }
    ).cnt;
    if (count >= eventRow.capacity) {
      return res.status(409).json({ detail: 'This event has reached full capacity.' });
    }

    db.prepare('INSERT INTO event_registrations (event_id, user_id) VALUES (?, ?)').run(
      id,
      req.authUser!.sub,
    );

    return res.status(201).json({ registered: true, eventId: id, registeredCount: count + 1 });
  });

  router.delete('/events/:id/register', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid event ID.' });
    }
    db.prepare('DELETE FROM event_registrations WHERE event_id = ? AND user_id = ?').run(
      id,
      req.authUser!.sub,
    );
    const count = (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM event_registrations WHERE event_id = ?')
        .get(id) as { cnt: number }
    ).cnt;
    return res.json({ registered: false, eventId: id, registeredCount: count });
  });

  // Campus Announcements: List, Create, Delete
  router.get('/announcements', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const where: string[] = [];
    const params: string[] = [];

    if (category && category !== 'All') {
      where.push('a.category = ?');
      params.push(category);
    }
    if (q) {
      where.push('(a.title LIKE ? OR a.body LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT a.*, u.full_name AS author_name, u.department AS author_department
         FROM announcements a
         JOIN users u ON u.id = a.author_id
         ${whereClause}
         ORDER BY a.pinned DESC, a.published_at DESC`,
      )
      .all(...params) as unknown as AnnouncementRow[];

    return res.json({
      items: rows.map((row) => ({ ...row, pinned: Boolean(row.pinned) })),
    });
  });

  router.post('/announcements', requireAuth, (req: AuthRequest, res) => {
    const body = req.body as { title?: unknown; category?: unknown; body?: unknown };
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category =
      typeof body.category === 'string' &&
      (VALID_ANNOUNCEMENT_CATEGORIES as readonly string[]).includes(body.category)
        ? body.category
        : 'Academic';
    const content = typeof body.body === 'string' ? body.body.trim() : '';

    if (title.length < 4 || title.length > 160) {
      return res.status(422).json({ detail: 'Announcement title must be between 4 and 160 characters.' });
    }
    if (content.length < 10 || content.length > 1500) {
      return res.status(422).json({ detail: 'Announcement body must be at least 10 characters.' });
    }

    const result = db
      .prepare('INSERT INTO announcements (author_id, title, category, body) VALUES (?, ?, ?, ?)')
      .run(req.authUser!.sub, title, category, content);

    const created = db
      .prepare(
        `SELECT a.*, u.full_name AS author_name, u.department AS author_department
         FROM announcements a
         JOIN users u ON u.id = a.author_id
         WHERE a.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as unknown as AnnouncementRow;

    return res.status(201).json({ item: { ...created, pinned: Boolean(created.pinned) } });
  });

  router.delete('/announcements/:id', requireAuth, (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ detail: 'Invalid announcement ID.' });
    }
    const existing = db
      .prepare('SELECT id, author_id FROM announcements WHERE id = ?')
      .get(id) as { id: number; author_id: number } | undefined;
    if (!existing) {
      return res.status(404).json({ detail: 'Announcement not found.' });
    }
    if (existing.author_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You can only delete your own announcements.' });
    }
    db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
    return res.json({ deleted: true, id });
  });

  return router;
}
