# DevPulse — API Monitoring & Analytics Platform

DevPulse performs real HTTP health checks against configured endpoints, records measured latency and status codes, runs an active background monitoring worker, automatically opens and resolves service incidents, and visualizes uptime & latency trends.

## Live Demo in Portfolio
- Live interactive route: `/projects/devpulse`
- Demo Account: `demo@devpulse.dev` / `DevPulseDemo!2026`

## Standalone Deployment (Python FastAPI + PostgreSQL)

1. **Apply the PostgreSQL schema migration**
   ```bash
   createdb devpulse
   psql -d devpulse -f migrations/001_initial_postgresql.sql
   ```

2. **Configure environment variables**
   ```bash
   cd backend
   cp .env.example .env
   # Configure DATABASE_URL and a strong random JWT_SECRET
   ```

3. **Run FastAPI with background HTTP probe scheduler**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8002 --reload
   ```

4. **Frontend**
   - The React + TypeScript observability console lives in `src/apps/devpulse/frontend/DevPulseApp.tsx`.
