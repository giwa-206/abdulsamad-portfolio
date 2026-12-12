# JobFlow — Full-Stack Job Application Management Platform

JobFlow connects employers and job seekers through a role-based recruitment platform featuring authentication, job publishing and lifecycle management, search/filtering, duplicate-safe applications, candidate review (accept/reject with reviewer notes), and profile management.

## Live Demo in Portfolio
- Live interactive route: `/projects/jobflow`
- Demo Employer: `employer@jobflow.dev` / `EmployerDemo!2026`
- Demo Applicant: `applicant@jobflow.dev` / `ApplicantDemo!2026`

## Standalone Deployment (Python FastAPI + MySQL)

1. **Apply the MySQL schema migration**
   ```bash
   mysql -u root -p < migrations/001_initial_mysql.sql
   ```

2. **Configure environment variables**
   ```bash
   cd backend
   cp .env.example .env
   # Set DATABASE_URL and a strong random JWT_SECRET inside .env
   ```

3. **Install dependencies and run FastAPI**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8001 --reload
   ```

4. **Frontend**
   - The React + TypeScript interface lives in `src/apps/jobflow/frontend/JobFlowApp.tsx` and consumes `/api/jobflow/*` endpoints.
