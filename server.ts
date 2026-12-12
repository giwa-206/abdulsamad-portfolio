import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { portfolioConfig } from './src/config/portfolioConfig.ts';
import {
  generatePortfolioCvPdf,
  MAX_CV_SIZE_BYTES,
  resolveConfinedPath,
  SlidingWindowRateLimiter,
  validatePdfUpload,
  verifyPlainPasscodeConstantTime,
} from './src/server/backendUtils.ts';
import {
  AuthConfigurationError,
  isAuthJwtConfigured,
  isProductionAuthSecretSet,
} from './src/server/authCore.ts';
import { createJobFlowRouter } from './src/apps/jobflow/backend/jobflowRouter.ts';
import { createDevPulseService } from './src/apps/devpulse/backend/devpulseRouter.ts';
import { createCampusConnectRouter } from './src/apps/campusconnect/backend/campusconnectRouter.ts';
import { createSecurityLabRouter } from './src/apps/security-lab/backend/securityLabRouter.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const CV_DIR = path.resolve(DATA_DIR, 'cv');
const CV_META_FILE = path.resolve(CV_DIR, 'meta.json');

fs.mkdirSync(CV_DIR, { recursive: true });

interface StoredCvMeta {
  fileName: string;
  storedFile: string;
  updatedAt: string;
  sizeBytes: number;
  isCustomUpload: boolean;
}

const authRateLimiter = new SlidingWindowRateLimiter(10, 15 * 60 * 1000);
const activeAdminTokens = new Map<string, number>();
const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

const BUNDLED_CV_RELATIVE_PATH =
  'assets/aistudio/Abdulsamad_Giwa_Full_Stack_Developer_Resume_ed71d2cc.pdf';

function resolveBundledCvPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'public', BUNDLED_CV_RELATIVE_PATH),
    path.resolve(process.cwd(), 'dist', BUNDLED_CV_RELATIVE_PATH),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function ensureDefaultCvExists(): StoredCvMeta {
  if (fs.existsSync(CV_META_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CV_META_FILE, 'utf8')) as StoredCvMeta;
      const target = resolveConfinedPath(CV_DIR, parsed.storedFile);
      if (parsed.isCustomUpload && target && fs.existsSync(target)) {
        return parsed;
      }
    } catch {
      // Regenerate default CV below
    }
  }

  const defaultFile = 'default_cv.pdf';
  const target = resolveConfinedPath(CV_DIR, defaultFile);
  if (!target) {
    throw new Error('Failed to resolve confined default CV path');
  }

  const bundledCvPath = resolveBundledCvPath();
  let pdfBuffer: Buffer;
  let updatedAt = new Date().toISOString();

  if (bundledCvPath) {
    pdfBuffer = fs.readFileSync(bundledCvPath);
    updatedAt = fs.statSync(bundledCvPath).mtime.toISOString();
  } else {
    const skillsByCategory = (['Backend', 'Frontend', 'Tools'] as const).map((category) => ({
      category,
      items: portfolioConfig.skills.filter((s) => s.category === category).map((s) => s.name),
    }));

    pdfBuffer = generatePortfolioCvPdf({
      name: portfolioConfig.personal.name,
      role: portfolioConfig.personal.role,
      location: portfolioConfig.personal.location,
      availability: portfolioConfig.personal.availability,
      email: portfolioConfig.contact.email,
      summary: portfolioConfig.cv.summary,
      skillsByCategory,
      projects: portfolioConfig.projects.map((p) => ({
        name: p.name,
        category: p.category,
        description: p.shortDescription,
        stack: p.stack,
      })),
    });
  }

  fs.writeFileSync(target, pdfBuffer);

  const meta: StoredCvMeta = {
    fileName: portfolioConfig.cv.defaultFileName,
    storedFile: defaultFile,
    updatedAt,
    sizeBytes: pdfBuffer.length,
    isCustomUpload: false,
  };
  fs.writeFileSync(CV_META_FILE, JSON.stringify(meta, null, 2), 'utf8');
  return meta;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function getAdminAuthState(): { adminEnabled: boolean; passcode: string } {
  const envPasscode = (process.env.PORTFOLIO_ADMIN_PASSCODE || '').trim();
  return {
    adminEnabled: envPasscode.length >= 6,
    passcode: envPasscode,
  };
}

function issueAdminToken(): string {
  const now = Date.now();
  for (const [token, exp] of activeAdminTokens.entries()) {
    if (exp <= now) activeAdminTokens.delete(token);
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeAdminTokens.set(token, now + TOKEN_TTL_MS);
  return token;
}

function isAuthorizedAdmin(req: express.Request): boolean {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return false;
  const token = header.slice('Bearer '.length).trim();
  const exp = activeAdminTokens.get(token);
  if (!exp || exp <= Date.now()) {
    activeAdminTokens.delete(token);
    return false;
  }
  return true;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');

  ensureDefaultCvExists();

  app.use(express.json({ limit: '64kb' }));

  // Health endpoint (FastAPI-compatible JSON shape, safe boolean capability flags only)
  app.get('/api/health', (_req, res) => {
    const emailJsConfigured = Boolean(
      (process.env.VITE_EMAILJS_PUBLIC_KEY || '').trim() &&
        (process.env.VITE_EMAILJS_SERVICE_ID || '').trim() &&
        (process.env.VITE_EMAILJS_TEMPLATE_ID || '').trim(),
    );
    res.json({
      status: 'ok',
      service: 'abdulsamad-giwa-portfolio-api',
      timestamp: new Date().toISOString(),
      features: {
        adminCvEnabled: getAdminAuthState().adminEnabled,
        authReady: isAuthJwtConfigured(),
        productionAuthSecretConfigured: isProductionAuthSecretSet(),
        emailJsConfigured,
      },
    });
  });

  // Mount live full-stack portfolio project APIs & isolated Engineering/Security Lab API
  app.use('/api/jobflow', createJobFlowRouter());
  const devPulseService = createDevPulseService({ selfPort: PORT });
  app.use('/api/devpulse', devPulseService.router);
  app.use('/api/campusconnect', createCampusConnectRouter());
  app.use('/api/security-lab', createSecurityLabRouter());

  // Public browser-safe EmailJS configuration fallback (never exposes private secrets)
  app.get('/api/config/emailjs', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      VITE_EMAILJS_PUBLIC_KEY: (process.env.VITE_EMAILJS_PUBLIC_KEY || '').trim(),
      VITE_EMAILJS_SERVICE_ID: (process.env.VITE_EMAILJS_SERVICE_ID || '').trim(),
      VITE_EMAILJS_TEMPLATE_ID: (process.env.VITE_EMAILJS_TEMPLATE_ID || '').trim(),
    });
  });

  // CV metadata & download endpoints
  app.get('/api/cv/meta', (_req, res) => {
    const meta = ensureDefaultCvExists();
    const authState = getAdminAuthState();
    res.json({
      fileName: meta.fileName,
      updatedAt: meta.updatedAt,
      sizeBytes: meta.sizeBytes,
      isCustomUpload: meta.isCustomUpload,
      adminEnabled: authState.adminEnabled,
    });
  });

  app.get('/api/cv/download', (_req, res) => {
    const meta = ensureDefaultCvExists();
    const filePath = resolveConfinedPath(CV_DIR, meta.storedFile);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ detail: 'CV PDF file could not be found.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${meta.fileName}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(filePath);
  });

  app.get('/api/cv/view', (_req, res) => {
    const meta = ensureDefaultCvExists();
    const filePath = resolveConfinedPath(CV_DIR, meta.storedFile);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ detail: 'CV PDF file could not be found.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${meta.fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(filePath);
  });

  // Passcode verification for replacing the CV PDF (disabled until PORTFOLIO_ADMIN_PASSCODE is configured)
  app.post('/api/cv/auth', (req, res) => {
    const authState = getAdminAuthState();
    if (!authState.adminEnabled) {
      return res.status(503).json({
        detail:
          'Protected CV management is disabled until PORTFOLIO_ADMIN_PASSCODE (minimum 6 characters) is configured on the server.',
      });
    }

    const ip = getClientIp(req);
    const limit = authRateLimiter.allow(ip);
    if (!limit.allowed) {
      return res.status(429).json({
        detail: `Too many authentication attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
      });
    }

    const body = req.body as { passcode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      return res.status(422).json({
        detail: 'Passcode must be between 6 and 128 characters.',
      });
    }

    if (!verifyPlainPasscodeConstantTime(passcode, authState.passcode)) {
      return res.status(401).json({ detail: 'Invalid passcode.' });
    }

    return res.json({ token: issueAdminToken(), expiresInSeconds: TOKEN_TTL_MS / 1000 });
  });

  // Protected CV PDF replacement upload
  app.post(
    '/api/cv/upload',
    express.raw({ type: 'application/pdf', limit: MAX_CV_SIZE_BYTES + 1024 }),
    (req, res) => {
      const authState = getAdminAuthState();
      if (!authState.adminEnabled) {
        return res.status(503).json({
          detail:
            'Protected CV upload is disabled until PORTFOLIO_ADMIN_PASSCODE is configured on the server.',
        });
      }

      if (!isAuthorizedAdmin(req)) {
        return res.status(401).json({
          detail: 'Authorization required to replace the portfolio CV PDF.',
        });
      }

      const rawName = typeof req.headers['x-file-name'] === 'string' ? req.headers['x-file-name'] : undefined;
      const pdfBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const validation = validatePdfUpload(pdfBuffer, rawName);

      if (!validation.valid || !validation.safeFileName) {
        return res.status(400).json({ detail: validation.error || 'Invalid PDF file.' });
      }

      const storedFile = 'custom_cv.pdf';
      const targetPath = resolveConfinedPath(CV_DIR, storedFile);
      if (!targetPath) {
        return res.status(400).json({ detail: 'Invalid storage destination.' });
      }

      fs.writeFileSync(targetPath, pdfBuffer);
      const meta: StoredCvMeta = {
        fileName: validation.safeFileName,
        storedFile,
        updatedAt: new Date().toISOString(),
        sizeBytes: pdfBuffer.length,
        isCustomUpload: true,
      };
      fs.writeFileSync(CV_META_FILE, JSON.stringify(meta, null, 2), 'utf8');

      return res.status(200).json({
        status: 'updated',
        fileName: meta.fileName,
        updatedAt: meta.updatedAt,
        sizeBytes: meta.sizeBytes,
        isCustomUpload: true,
      });
    },
  );

  // Return JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.all('/api/*', (_req, res) => {
    return res.status(404).json({ detail: 'API endpoint not found.' });
  });

  // Centralized JSON error handler for /api routes (e.g., missing production AUTH_JWT_SECRET)
  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof AuthConfigurationError) {
        return res.status(err.statusCode).json({ detail: err.message });
      }
      console.error('Unhandled API error:', err);
      return res.status(500).json({ detail: 'An unexpected server error occurred.' });
    },
  );

  // Vite dev middleware vs static production serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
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
    console.log(`Portfolio server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start portfolio server:', err);
  process.exit(1);
});
