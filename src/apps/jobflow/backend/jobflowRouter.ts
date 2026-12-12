import express from 'express';
import {
  extractBearerToken,
  hashPassword,
  isValidEmail,
  openAppDatabase,
  signJwt,
  verifyJwt,
  verifyPassword,
  type JwtPayload,
} from '../../../server/authCore.ts';

interface JobFlowUserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: 'employer' | 'applicant';
  company_name: string;
  headline: string;
  location: string;
  bio: string;
  skills: string;
  created_at: string;
}

interface JobRow {
  id: number;
  employer_id: number;
  employer_name: string;
  company_name: string;
  title: string;
  department: string;
  location: string;
  work_type: 'Remote' | 'Hybrid' | 'On-site';
  employment_type: 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
  salary_range: string;
  description: string;
  requirements: string;
  status: 'open' | 'closed';
  applicant_count: number;
  created_at: string;
  updated_at: string;
}

interface ApplicationRow {
  id: number;
  job_id: number;
  job_title: string;
  company_name: string;
  job_location: string;
  applicant_id: number;
  applicant_name: string;
  applicant_email: string;
  applicant_headline: string;
  applicant_skills: string;
  cover_note: string;
  portfolio_url: string;
  status: 'pending' | 'accepted' | 'rejected';
  reviewer_note: string;
  submitted_at: string;
  updated_at: string;
}

interface AuthRequest extends express.Request {
  authUser?: JwtPayload;
}

function sanitizeUser(row: JobFlowUserRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    companyName: row.company_name,
    headline: row.headline,
    location: row.location,
    bio: row.bio,
    skills: row.skills,
    createdAt: row.created_at,
  };
}

export function createJobFlowRouter(dbFileName = 'jobflow.db'): express.Router {
  const db = openAppDatabase(dbFileName);

  // Run relational SQL migrations
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('employer', 'applicant')),
      company_name TEXT NOT NULL DEFAULT '',
      headline TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      skills TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'Engineering',
      location TEXT NOT NULL,
      work_type TEXT NOT NULL CHECK(work_type IN ('Remote', 'Hybrid', 'On-site')) DEFAULT 'Remote',
      employment_type TEXT NOT NULL CHECK(employment_type IN ('Full-time', 'Part-time', 'Contract', 'Internship')) DEFAULT 'Full-time',
      salary_range TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      requirements TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('open', 'closed')) DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      applicant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cover_note TEXT NOT NULL,
      portfolio_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'rejected')) DEFAULT 'pending',
      reviewer_note TEXT NOT NULL DEFAULT '',
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(job_id, applicant_id)
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_employer ON jobs(employer_id);
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);
    CREATE INDEX IF NOT EXISTS idx_applications_applicant ON applications(applicant_id);
  `);

  // Seed sample development data once if empty
  const userCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (userCountRow.cnt === 0) {
    const employerHash = hashPassword('EmployerDemo!2026');
    const applicantHash = hashPassword('ApplicantDemo!2026');

    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, company_name, headline, location, bio, skills)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const emp1 = insertUser.run(
      'Tunde Adeyemi',
      'employer@jobflow.dev',
      employerHash,
      'employer',
      'PayStacker Labs',
      'Engineering Hiring Manager',
      'Lagos, Nigeria',
      'Hiring backend and full-stack engineers building payment infrastructure across West Africa.',
      'Python, FastAPI, MySQL, React',
    );

    const app1 = insertUser.run(
      'Zainab Bello',
      'applicant@jobflow.dev',
      applicantHash,
      'applicant',
      '',
      'Full-Stack Python & React Developer',
      'Abuja, Nigeria',
      'Focused on REST API architecture, relational database design, and accessible React applications.',
      'Python, FastAPI, React, TypeScript, MySQL, PostgreSQL',
    );

    const insertJob = db.prepare(`
      INSERT INTO jobs (employer_id, title, department, location, work_type, employment_type, salary_range, description, requirements, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const job1 = insertJob.run(
      Number(emp1.lastInsertRowid),
      'Backend Python / FastAPI Engineer',
      'Platform Engineering',
      'Lagos, Nigeria',
      'Hybrid',
      'Full-time',
      '$2,400 – $3,400 / mo',
      'Design and ship reliable REST APIs, database migrations, and role-based workflows powering merchant onboarding and settlement services.',
      '2+ years with Python & FastAPI, strong MySQL or PostgreSQL schema modeling, automated API testing.',
      'open',
    );

    insertJob.run(
      Number(emp1.lastInsertRowid),
      'Full-Stack React & TypeScript Developer',
      'Product Engineering',
      'Remote (Africa / EMEA)',
      'Remote',
      'Full-time',
      '$2,800 – $4,000 / mo',
      'Own merchant analytics interfaces in React and TypeScript while collaborating closely with backend API engineers on schema design and performance.',
      'Strong React, TypeScript, Tailwind CSS, REST API integration, attention to responsive UI details.',
      'open',
    );

    insertJob.run(
      Number(emp1.lastInsertRowid),
      'Junior Backend Developer (Internship)',
      'Core API Team',
      'Lagos, Nigeria',
      'On-site',
      'Internship',
      '₦250,000 – ₦350,000 / mo',
      'Work alongside senior engineers writing typed endpoints, unit tests, and SQL queries in a structured mentorship track.',
      'Solid Python fundamentals, SQL familiarity, Git workflow experience.',
      'open',
    );

    db.prepare(`
      INSERT INTO applications (job_id, applicant_id, cover_note, portfolio_url, status, reviewer_note)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      Number(job1.lastInsertRowid),
      Number(app1.lastInsertRowid),
      'I have built role-based FastAPI services backed by relational MySQL schemas and would love to contribute to PayStacker Labs.',
      'https://github.com',
      'pending',
      '',
    );
  }

  const router = express.Router();

  const requireAuth: express.RequestHandler = (req: AuthRequest, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return res.status(401).json({ detail: 'Authentication required. Please sign in.' });
    }
    const payload = verifyJwt(token, 'jobflow');
    if (!payload) {
      return res.status(401).json({ detail: 'Session expired or invalid. Please sign in again.' });
    }
    req.authUser = payload;
    return next();
  };

  const requireRole = (role: 'employer' | 'applicant'): express.RequestHandler => {
    return (req: AuthRequest, res, next) => {
      if (!req.authUser || req.authUser.role !== role) {
        return res.status(403).json({
          detail: `This action requires a ${role} account.`,
        });
      }
      return next();
    };
  };

  // Auth: Register
  router.post('/auth/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = body.role === 'employer' || body.role === 'applicant' ? body.role : null;
    const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(422).json({ detail: 'Full name must be between 2 and 100 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(422).json({ detail: 'Please provide a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(422).json({ detail: 'Password must be at least 8 characters long.' });
    }
    if (!role) {
      return res.status(422).json({ detail: 'Role must be either employer or applicant.' });
    }
    if (role === 'employer' && companyName.length < 2) {
      return res.status(422).json({ detail: 'Employers must provide a company name.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ detail: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, company_name, location)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(fullName, email, passwordHash, role, role === 'employer' ? companyName : '', location);

    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as JobFlowUserRow;

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: userRow.role,
      app: 'jobflow',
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
      .get(email) as unknown as JobFlowUserRow | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ detail: 'Invalid email or password.' });
    }

    const token = signJwt({
      sub: userRow.id,
      email: userRow.email,
      role: userRow.role,
      app: 'jobflow',
    });

    return res.json({ token, user: sanitizeUser(userRow) });
  });

  // Auth: Current Profile
  router.get('/auth/me', requireAuth, (req: AuthRequest, res) => {
    const userRow = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.authUser!.sub) as unknown as JobFlowUserRow | undefined;
    if (!userRow) return res.status(404).json({ detail: 'User not found.' });
    return res.json({ user: sanitizeUser(userRow) });
  });

  // Profile Management
  router.put('/profile', requireAuth, (req: AuthRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const headline = typeof body.headline === 'string' ? body.headline.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
    const skills = typeof body.skills === 'string' ? body.skills.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(422).json({ detail: 'Full name must be between 2 and 100 characters.' });
    }
    if (bio.length > 1000 || skills.length > 300 || headline.length > 140) {
      return res.status(422).json({ detail: 'One or more profile fields exceed length limits.' });
    }

    db.prepare(
      `UPDATE users
       SET full_name = ?, company_name = ?, headline = ?, location = ?, bio = ?, skills = ?
       WHERE id = ?`,
    ).run(fullName, companyName, headline, location, bio, skills, req.authUser!.sub);

    const updated = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.authUser!.sub) as unknown as JobFlowUserRow;
    return res.json({ user: sanitizeUser(updated) });
  });

  // Public Job Search & Filtering
  router.get('/jobs', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const workType = typeof req.query.workType === 'string' ? req.query.workType.trim() : '';
    const employmentType =
      typeof req.query.employmentType === 'string' ? req.query.employmentType.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'open';

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (status === 'open' || status === 'closed') {
      conditions.push('j.status = ?');
      params.push(status);
    }
    if (workType && ['Remote', 'Hybrid', 'On-site'].includes(workType)) {
      conditions.push('j.work_type = ?');
      params.push(workType);
    }
    if (
      employmentType &&
      ['Full-time', 'Part-time', 'Contract', 'Internship'].includes(employmentType)
    ) {
      conditions.push('j.employment_type = ?');
      params.push(employmentType);
    }
    if (q) {
      conditions.push(
        '(LOWER(j.title) LIKE ? OR LOWER(j.description) LIKE ? OR LOWER(j.location) LIKE ? OR LOWER(u.company_name) LIKE ?)',
      );
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT j.*, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicant_count
         FROM jobs j
         JOIN users u ON u.id = j.employer_id
         ${whereClause}
         ORDER BY j.created_at DESC, j.id DESC`,
      )
      .all(...params) as unknown as JobRow[];

    return res.json({ jobs: rows });
  });

  // Employer: Own Jobs
  router.get('/employer/jobs', requireAuth, requireRole('employer'), (req: AuthRequest, res) => {
    const rows = db
      .prepare(
        `SELECT j.*, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicant_count
         FROM jobs j
         JOIN users u ON u.id = j.employer_id
         WHERE j.employer_id = ?
         ORDER BY j.created_at DESC, j.id DESC`,
      )
      .all(req.authUser!.sub) as unknown as JobRow[];
    return res.json({ jobs: rows });
  });

  // Employer: Create Job
  router.post('/jobs', requireAuth, requireRole('employer'), (req: AuthRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const department = typeof body.department === 'string' ? body.department.trim() : 'Engineering';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const workType =
      body.workType === 'Remote' || body.workType === 'Hybrid' || body.workType === 'On-site'
        ? body.workType
        : 'Remote';
    const employmentType =
      body.employmentType === 'Full-time' ||
      body.employmentType === 'Part-time' ||
      body.employmentType === 'Contract' ||
      body.employmentType === 'Internship'
        ? body.employmentType
        : 'Full-time';
    const salaryRange = typeof body.salaryRange === 'string' ? body.salaryRange.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const requirements = typeof body.requirements === 'string' ? body.requirements.trim() : '';

    if (title.length < 3 || title.length > 140) {
      return res.status(422).json({ detail: 'Job title must be between 3 and 140 characters.' });
    }
    if (location.length < 2 || location.length > 120) {
      return res.status(422).json({ detail: 'Please specify a job location.' });
    }
    if (description.length < 20 || description.length > 4000) {
      return res.status(422).json({ detail: 'Job description must be at least 20 characters.' });
    }

    const result = db
      .prepare(
        `INSERT INTO jobs (employer_id, title, department, location, work_type, employment_type, salary_range, description, requirements, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
      )
      .run(
        req.authUser!.sub,
        title,
        department || 'Engineering',
        location,
        workType,
        employmentType,
        salaryRange,
        description,
        requirements,
      );

    const created = db
      .prepare(
        `SELECT j.*, u.full_name AS employer_name, u.company_name, 0 AS applicant_count
         FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.id = ?`,
      )
      .get(Number(result.lastInsertRowid)) as unknown as JobRow;

    return res.status(201).json({ job: created });
  });

  // Employer: Edit Job (strict ownership check)
  router.put('/jobs/:id', requireAuth, requireRole('employer'), (req: AuthRequest, res) => {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      return res.status(400).json({ detail: 'Invalid job ID.' });
    }
    const existing = db
      .prepare('SELECT id, employer_id FROM jobs WHERE id = ?')
      .get(jobId) as { id: number; employer_id: number } | undefined;

    if (!existing) return res.status(404).json({ detail: 'Job posting not found.' });
    if (existing.employer_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You can only edit your own job postings.' });
    }

    const body = req.body as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const department = typeof body.department === 'string' ? body.department.trim() : 'Engineering';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const workType =
      body.workType === 'Remote' || body.workType === 'Hybrid' || body.workType === 'On-site'
        ? body.workType
        : 'Remote';
    const employmentType =
      body.employmentType === 'Full-time' ||
      body.employmentType === 'Part-time' ||
      body.employmentType === 'Contract' ||
      body.employmentType === 'Internship'
        ? body.employmentType
        : 'Full-time';
    const salaryRange = typeof body.salaryRange === 'string' ? body.salaryRange.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const requirements = typeof body.requirements === 'string' ? body.requirements.trim() : '';
    const status = body.status === 'closed' ? 'closed' : 'open';

    if (title.length < 3 || description.length < 20 || location.length < 2) {
      return res.status(422).json({ detail: 'Title, location, and description are required.' });
    }

    db.prepare(
      `UPDATE jobs
       SET title = ?, department = ?, location = ?, work_type = ?, employment_type = ?,
           salary_range = ?, description = ?, requirements = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      title,
      department,
      location,
      workType,
      employmentType,
      salaryRange,
      description,
      requirements,
      status,
      jobId,
    );

    const updated = db
      .prepare(
        `SELECT j.*, u.full_name AS employer_name, u.company_name,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicant_count
         FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.id = ?`,
      )
      .get(jobId) as unknown as JobRow;

    return res.json({ job: updated });
  });

  // Employer: Delete Job (strict ownership check)
  router.delete('/jobs/:id', requireAuth, requireRole('employer'), (req: AuthRequest, res) => {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      return res.status(400).json({ detail: 'Invalid job ID.' });
    }
    const existing = db
      .prepare('SELECT id, employer_id FROM jobs WHERE id = ?')
      .get(jobId) as { id: number; employer_id: number } | undefined;

    if (!existing) return res.status(404).json({ detail: 'Job posting not found.' });
    if (existing.employer_id !== req.authUser!.sub) {
      return res.status(403).json({ detail: 'You can only delete your own job postings.' });
    }

    db.prepare('DELETE FROM jobs WHERE id = ?').run(jobId);
    return res.json({ deleted: true, id: jobId });
  });

  // Applicant: Submit Application
  router.post(
    '/jobs/:id/applications',
    requireAuth,
    requireRole('applicant'),
    (req: AuthRequest, res) => {
      const jobId = Number(req.params.id);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        return res.status(400).json({ detail: 'Invalid job ID.' });
      }
      const job = db
        .prepare('SELECT id, status FROM jobs WHERE id = ?')
        .get(jobId) as { id: number; status: string } | undefined;
      if (!job) return res.status(404).json({ detail: 'Job posting not found.' });
      if (job.status !== 'open') {
        return res.status(400).json({ detail: 'This job posting is no longer accepting applications.' });
      }

      const body = req.body as Record<string, unknown>;
      const coverNote = typeof body.coverNote === 'string' ? body.coverNote.trim() : '';
      const portfolioUrl = typeof body.portfolioUrl === 'string' ? body.portfolioUrl.trim() : '';

      if (coverNote.length < 15 || coverNote.length > 2500) {
        return res
          .status(422)
          .json({ detail: 'Cover note must be between 15 and 2,500 characters.' });
      }
      if (portfolioUrl && !/^https?:\/\//i.test(portfolioUrl)) {
        return res.status(422).json({ detail: 'Portfolio URL must start with http:// or https://.' });
      }

      const duplicate = db
        .prepare('SELECT id FROM applications WHERE job_id = ? AND applicant_id = ?')
        .get(jobId, req.authUser!.sub);
      if (duplicate) {
        return res.status(409).json({ detail: 'You have already applied to this position.' });
      }

      const result = db
        .prepare(
          `INSERT INTO applications (job_id, applicant_id, cover_note, portfolio_url, status)
           VALUES (?, ?, ?, ?, 'pending')`,
        )
        .run(jobId, req.authUser!.sub, coverNote, portfolioUrl);

      const created = db
        .prepare(
          `SELECT a.*, j.title AS job_title, j.location AS job_location,
                  emp.company_name, app.full_name AS applicant_name, app.email AS applicant_email,
                  app.headline AS applicant_headline, app.skills AS applicant_skills
           FROM applications a
           JOIN jobs j ON j.id = a.job_id
           JOIN users emp ON emp.id = j.employer_id
           JOIN users app ON app.id = a.applicant_id
           WHERE a.id = ?`,
        )
        .get(Number(result.lastInsertRowid)) as unknown as ApplicationRow;

      return res.status(201).json({ application: created });
    },
  );

  // Applicant: Track Own Applications
  router.get(
    '/applicant/applications',
    requireAuth,
    requireRole('applicant'),
    (req: AuthRequest, res) => {
      const rows = db
        .prepare(
          `SELECT a.*, j.title AS job_title, j.location AS job_location,
                  emp.company_name, app.full_name AS applicant_name, app.email AS applicant_email,
                  app.headline AS applicant_headline, app.skills AS applicant_skills
           FROM applications a
           JOIN jobs j ON j.id = a.job_id
           JOIN users emp ON emp.id = j.employer_id
           JOIN users app ON app.id = a.applicant_id
           WHERE a.applicant_id = ?
           ORDER BY a.submitted_at DESC, a.id DESC`,
        )
        .all(req.authUser!.sub) as unknown as ApplicationRow[];
      return res.json({ applications: rows });
    },
  );

  // Employer: View Applicants for Own Jobs
  router.get(
    '/employer/applications',
    requireAuth,
    requireRole('employer'),
    (req: AuthRequest, res) => {
      const jobIdParam = req.query.jobId ? Number(req.query.jobId) : null;
      const rows = jobIdParam
        ? (db
            .prepare(
              `SELECT a.*, j.title AS job_title, j.location AS job_location,
                      emp.company_name, app.full_name AS applicant_name, app.email AS applicant_email,
                      app.headline AS applicant_headline, app.skills AS applicant_skills
               FROM applications a
               JOIN jobs j ON j.id = a.job_id
               JOIN users emp ON emp.id = j.employer_id
               JOIN users app ON app.id = a.applicant_id
               WHERE j.employer_id = ? AND j.id = ?
               ORDER BY a.submitted_at DESC, a.id DESC`,
            )
            .all(req.authUser!.sub, jobIdParam) as unknown as ApplicationRow[])
        : (db
            .prepare(
              `SELECT a.*, j.title AS job_title, j.location AS job_location,
                      emp.company_name, app.full_name AS applicant_name, app.email AS applicant_email,
                      app.headline AS applicant_headline, app.skills AS applicant_skills
               FROM applications a
               JOIN jobs j ON j.id = a.job_id
               JOIN users emp ON emp.id = j.employer_id
               JOIN users app ON app.id = a.applicant_id
               WHERE j.employer_id = ?
               ORDER BY a.submitted_at DESC, a.id DESC`,
            )
            .all(req.authUser!.sub) as unknown as ApplicationRow[]);

      return res.json({ applications: rows });
    },
  );

  // Employer: Accept or Reject Application (strict ownership check)
  router.patch(
    '/applications/:id/decision',
    requireAuth,
    requireRole('employer'),
    (req: AuthRequest, res) => {
      const applicationId = Number(req.params.id);
      if (!Number.isInteger(applicationId) || applicationId <= 0) {
        return res.status(400).json({ detail: 'Invalid application ID.' });
      }
      const body = req.body as Record<string, unknown>;
      const status =
        body.status === 'accepted' || body.status === 'rejected' || body.status === 'pending'
          ? body.status
          : null;
      const reviewerNote = typeof body.reviewerNote === 'string' ? body.reviewerNote.trim() : '';

      if (!status) {
        return res.status(422).json({ detail: 'Status must be accepted, rejected, or pending.' });
      }

      const record = db
        .prepare(
          `SELECT a.id, j.employer_id
           FROM applications a JOIN jobs j ON j.id = a.job_id
           WHERE a.id = ?`,
        )
        .get(applicationId) as { id: number; employer_id: number } | undefined;

      if (!record) return res.status(404).json({ detail: 'Application not found.' });
      if (record.employer_id !== req.authUser!.sub) {
        return res.status(403).json({ detail: 'You can only review applications for your jobs.' });
      }

      db.prepare(
        `UPDATE applications
         SET status = ?, reviewer_note = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(status, reviewerNote.slice(0, 600), applicationId);

      const updated = db
        .prepare(
          `SELECT a.*, j.title AS job_title, j.location AS job_location,
                  emp.company_name, app.full_name AS applicant_name, app.email AS applicant_email,
                  app.headline AS applicant_headline, app.skills AS applicant_skills
           FROM applications a
           JOIN jobs j ON j.id = a.job_id
           JOIN users emp ON emp.id = j.employer_id
           JOIN users app ON app.id = a.applicant_id
           WHERE a.id = ?`,
        )
        .get(applicationId) as unknown as ApplicationRow;

      return res.json({ application: updated });
    },
  );

  return router;
}
