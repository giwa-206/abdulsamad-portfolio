# CampusConnect — University Community Platform

CampusConnect unites university students with a searchable campus marketplace (with verified image uploads and buyer inquiries), campus event discovery and seat registration, verified announcements, and a personal student dashboard.

## Live Demo in Portfolio
- Live interactive route: `/projects/campusconnect`
- Demo Student Account: `student@campusconnect.edu` / `CampusDemo!2026`

## Standalone Deployment (Python FastAPI + MySQL)

1. **Apply the MySQL schema migration**
   ```bash
   mysql -u root -p < migrations/001_initial_mysql.sql
   ```

2. **Configure environment variables**
   ```bash
   cd backend
   cp .env.example .env
   # Set DATABASE_URL and a strong random JWT_SECRET
   ```

3. **Run FastAPI backend**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8003 --reload
   ```

4. **Frontend**
   - The React + TypeScript interface lives in `src/apps/campusconnect/frontend/CampusConnectApp.tsx`.
