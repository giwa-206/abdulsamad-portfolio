export interface EngineeringProofItem {
  id: string;
  category:
    | 'REST API Architecture'
    | 'Database Schema Design'
    | 'Authentication Architecture'
    | 'Backend Validation'
    | 'Error Handling'
    | 'API Documentation';
  title: string;
  project: 'JobFlow' | 'DevPulse' | 'CampusConnect' | 'Portfolio Core';
  sourcePath: string;
  testPath: string;
  screenshotPath: string;
  screenshotAlt: string;
  explanation: string;
  language: 'typescript' | 'sql' | 'python';
  actualCodeExcerpt: string;
}

export const ENGINEERING_PROOF_ITEMS: EngineeringProofItem[] = [
  {
    id: 'proof-rest-api',
    category: 'REST API Architecture',
    title: 'Role-Guarded Recruitment Mutation Endpoints',
    project: 'JobFlow',
    sourcePath: 'src/apps/jobflow/backend/jobflowRouter.ts',
    testPath: 'src/apps/jobflow/backend/jobflow.test.ts',
    screenshotPath: '/src/assets/images/project_jobflow_mockup_1796424886740.jpg',
    screenshotAlt: 'JobFlow full-stack recruitment platform dashboard screenshot',
    explanation:
      'JobFlow separates authentication (requireAuth) from role authorization (requireRole) using composable Express middleware, mirroring FastAPI Depends() chains so employer-only mutations cannot be reached by applicant accounts.',
    language: 'typescript',
    actualCodeExcerpt: `// Actual implementation from src/apps/jobflow/backend/jobflowRouter.ts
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
      return res.status(403).json({ detail: \`This action requires a \${role} account.\` });
    }
    return next();
  };
};`,
  },
  {
    id: 'proof-db-schema',
    category: 'Database Schema Design',
    title: 'Relational Integrity, Foreign Keys & Composite Constraints',
    project: 'JobFlow',
    sourcePath: 'projects/jobflow/backend/app/models.py',
    testPath: 'src/apps/jobflow/backend/jobflow.test.ts',
    screenshotPath: '/src/assets/images/project_jobflow_mockup_1796424886740.jpg',
    screenshotAlt: 'JobFlow relational recruitment workflow interface',
    explanation:
      'Relational constraints enforce business invariants directly inside the database engine: foreign keys link jobs to employers and applications to both jobs and applicants, while UNIQUE(job_id, applicant_id) guarantees duplicate applications are rejected even under concurrent requests.',
    language: 'sql',
    actualCodeExcerpt: `-- Actual schema pattern enforced in JobFlow (MySQL / SQLite)
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  location TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed'))
);

CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  applicant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cover_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  UNIQUE(job_id, applicant_id)
);`,
  },
  {
    id: 'proof-auth-arch',
    category: 'Authentication Architecture',
    title: 'Scrypt Password Hashing & Environment-Aware HMAC JWTs',
    project: 'Portfolio Core',
    sourcePath: 'src/server/authCore.ts',
    testPath: 'src/server/authCore.test.ts',
    screenshotPath: '/src/assets/images/project_devpulse_mockup_1796424892045.jpg',
    screenshotAlt: 'DevPulse authenticated monitoring dashboard screenshot',
    explanation:
      'Shared authentication primitives use 16-byte random salts with crypto.scryptSync, constant-time signature and password verification (crypto.timingSafeEqual), app-scoped JWT claims (app: jobflow | devpulse | campusconnect) to prevent cross-app token replay, and strict 32-character AUTH_JWT_SECRET enforcement in production.',
    language: 'typescript',
    actualCodeExcerpt: `// Actual implementation from src/server/authCore.ts
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return \`\${salt}:\${derived}\`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}`,
  },
  {
    id: 'proof-validation',
    category: 'Backend Validation',
    title: 'SSRF-Safe Probe URL & Binary Magic-Byte Upload Validation',
    project: 'DevPulse',
    sourcePath: 'src/server/authCore.ts',
    testPath: 'src/apps/devpulse/backend/devpulse.test.ts',
    screenshotPath: '/src/assets/images/project_devpulse_mockup_1796424892045.jpg',
    screenshotAlt: 'DevPulse API endpoint health check and latency chart',
    explanation:
      'Because DevPulse performs real server-side HTTP health checks against user-configured URLs, isSafeMonitorTargetUrl strictly restricts protocols to http/https and blocks loopback, cloud metadata (169.254.169.254), and RFC-1918 private network ranges before any outbound fetch occurs.',
    language: 'typescript',
    actualCodeExcerpt: `// Actual implementation from src/server/authCore.ts
if (
  host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' ||
  host === '::1' || host === '169.254.169.254' ||
  host.endsWith('.local') || host.endsWith('.internal') ||
  /^10\\./.test(host) || /^192\\.168\\./.test(host) ||
  /^172\\.(1[6-9]|2\\d|3[0-1])\\./.test(host) || /^169\\.254\\./.test(host)
) {
  return {
    valid: false,
    error: 'Private network and loopback targets are blocked for security.',
  };
}`,
  },
  {
    id: 'proof-error-handling',
    category: 'Error Handling',
    title: 'Centralized API Error Boundary & Non-Leaking HTTP Status Contracts',
    project: 'Portfolio Core',
    sourcePath: 'server.ts',
    testPath: 'src/server/backendUtils.test.ts',
    screenshotPath: '/src/assets/images/project_campusconnect_mockup_1796424889991.jpg',
    screenshotAlt: 'CampusConnect university community platform screenshot',
    explanation:
      'All backend routers return consistent FastAPI-style JSON errors ({ detail, errors }) with semantic status codes (400, 401, 403, 404, 409, 422, 429, 503). Centralized error middleware converts production configuration failures cleanly to HTTP 503 without exposing stack traces.',
    language: 'typescript',
    actualCodeExcerpt: `// Actual implementation from server.ts
app.use(
  '/api',
  (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof AuthConfigurationError) {
      return res.status(err.statusCode).json({ detail: err.message });
    }
    console.error('Unhandled API error:', err);
    return res.status(500).json({ detail: 'An unexpected server error occurred.' });
  },
);`,
  },
  {
    id: 'proof-api-docs',
    category: 'API Documentation',
    title: 'Self-Documented FastAPI OpenAPI Contracts & Explicit Response Models',
    project: 'CampusConnect',
    sourcePath: 'security-lab-fastapi/app.py',
    testPath: 'security-lab-fastapi/test_security_lab.py',
    screenshotPath: '/src/assets/images/project_campusconnect_mockup_1796424889991.jpg',
    screenshotAlt: 'CampusConnect marketplace and events interface',
    explanation:
      'Every standalone FastAPI service under /projects/* and /security-lab-fastapi/ uses Pydantic BaseModel schemas with Field constraints so OpenAPI 3.1 (/docs) stays synchronized with runtime request validation automatically.',
    language: 'python',
    actualCodeExcerpt: `# Actual implementation from security-lab-fastapi/app.py
class CheckoutPayload(BaseModel):
    product_id: str
    quantity: int = Field(..., ge=1, le=50)
    client_price: Optional[int] = None

@app.post("/api/checkout", status_code=201)
def create_checkout(payload: CheckoutPayload, user: dict = Depends(get_current_user)):
    product = DB.execute(
        "SELECT id, name, price_ngn, stock FROM products WHERE id = ?",
        (payload.product_id,),
    ).fetchone()
    if not product:
        raise HTTPException(status_code=404, detail="Unknown product.")
    if payload.client_price is not None and payload.client_price != product["price_ngn"]:
        raise HTTPException(status_code=422, detail="Client price mismatch rejected.")`,
  },
];
