# Engineering & Security Lab — Local Setup & Verification Guide

This directory contains the standalone **Python / FastAPI + Pytest** automated security verification suite accompanying the interactive **Engineering & Security Lab** in Abdulsamad Giwa's developer portfolio.

> **Scope & Transparency Note**: All demonstrations in this lab are **experimental educational sandboxes** running strictly against isolated in-memory SQLite databases (`:memory:`) and synthetic local accounts (`alice@sandbox.local`, `bob@sandbox.local`, `admin@sandbox.local`). Nothing in this lab targets external websites, real user accounts, or third-party databases.

---

## 1. Run the Interactive Portfolio & Live Security Lab (Node.js / Express / React)

From the repository root:

```bash
npm install
npm run dev
```

Then open `http://localhost:3000/#engineering-lab`.

### Run the TypeScript + SQLite Automated Security Tests

```bash
npx tsx --test src/apps/security-lab/backend/securityLab.test.ts src/components/security-lab/securityLabUtils.test.ts
```

Or run the entire portfolio + project test suite:

```bash
npx tsx --test \
  src/utils/portfolioLogic.test.ts \
  src/server/backendUtils.test.ts \
  src/server/authCore.test.ts \
  src/apps/jobflow/backend/jobflow.test.ts \
  src/apps/devpulse/backend/devpulse.test.ts \
  src/apps/campusconnect/backend/campusconnect.test.ts \
  src/apps/security-lab/backend/securityLab.test.ts \
  src/components/security-lab/securityLabUtils.test.ts
```

---

## 2. Run the Standalone FastAPI + Pytest Security Suite

Requires Python 3.10+.

```bash
cd security-lab-fastapi
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
pytest -v
```

To start the FastAPI lab API locally with interactive OpenAPI docs at `http://127.0.0.1:8000/docs`:

```bash
uvicorn app:app --reload --port 8000
```

---

## 3. Security Controls Verified by Automated Tests

1. **Admin Route Protection** — Rejects unauthenticated (`401`) and non-admin (`403`) requests; allows verified admin role (`200`).
2. **IDOR Protection** — Enforces object-level `WHERE id = ? AND owner_id = ?` scoping (`403` on cross-user access).
3. **API Key Security** — Keeps private keys strictly in server-side `process.env` behind `/api/*` proxies.
4. **Price Manipulation Protection** — Rejects tampered client prices (`422`) and uses authoritative server catalog prices.
5. **Order Integrity** — Rejects negative/out-of-range quantities (`422`) and over-stock requests (`409`).
6. **Payment Security** — Enforces constant-time HMAC-SHA256 webhook verification (`401`) and unique transaction IDs (`409` on replay).
7. **Redemption Abuse Prevention** — Enforces single-use DB constraints (`409`) and sliding-window rate limits (`429`).
8. **Admin Account Security** — Blocks public `role="admin"` escalation (`403`).
9. **Authentication Security** — Uses salted `scrypt` hashing + constant-time comparison + login rate limiting (`429`).
10. **AI Prompt Injection Defense** — Separates system instructions from untrusted user data, restricts tools, and blocks override payloads (`400`).
11. **XSS Protection** — Escapes `<script>` and event-handler tags strictly and uses safe React text bindings.
12. **File Upload Security** — Validates 5 MB limit (`413`), inspects magic bytes (`%PDF-`, PNG/JPEG/WEBP, `400` on spoofing), and assigns randomized UUID names.
13. **Secret Management** — Scans configs for hardcoded credentials and enforces `.env.example` + `.gitignore` hygiene.
14. **SQL Injection Protection** — Uses parameterized prepared statements so `' OR '1'='1` returns `0` unintended rows.
