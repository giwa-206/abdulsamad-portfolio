"""Standalone FastAPI + MySQL backend for JobFlow."""
from datetime import datetime, timedelta, timezone
import os
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import Column, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, create_engine, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "mysql+pymysql://root:password@127.0.0.1:3306/jobflow")
JWT_SECRET = os.getenv("JWT_SECRET", "")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET environment variable must be configured before starting JobFlow API.")
JWT_EXPIRES_MINUTES = int(os.getenv("JWT_EXPIRES_MINUTES", "10080"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]

engine = create_engine(DATABASE_URL, pool_pre_ping=True, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum("employer", "applicant", name="user_role"), nullable=False)
    company_name = Column(String(140), nullable=False, default="")
    headline = Column(String(180), nullable=False, default="")
    location = Column(String(120), nullable=False, default="")
    bio = Column(Text, nullable=False, default="")
    skills = Column(String(400), nullable=False, default="")
    created_at = Column(DateTime, nullable=False, server_default=func.now())


class Job(Base):
    __tablename__ = "jobs"
    id = Column(Integer, primary_key=True, autoincrement=True)
    employer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    department = Column(String(100), nullable=False, default="Engineering")
    location = Column(String(120), nullable=False)
    work_type = Column(Enum("Remote", "Hybrid", "On-site", name="work_type"), nullable=False, default="Remote")
    employment_type = Column(
        Enum("Full-time", "Part-time", "Contract", "Internship", name="employment_type"),
        nullable=False,
        default="Full-time",
    )
    salary_range = Column(String(100), nullable=False, default="")
    description = Column(Text, nullable=False)
    requirements = Column(Text, nullable=False, default="")
    status = Column(Enum("open", "closed", name="job_status"), nullable=False, default="open", index=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("job_id", "applicant_id", name="uq_job_applicant"),)
    id = Column(Integer, primary_key=True, autoincrement=True)
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    applicant_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cover_note = Column(Text, nullable=False)
    portfolio_url = Column(String(255), nullable=False, default="")
    status = Column(Enum("pending", "accepted", "rejected", name="app_status"), nullable=False, default="pending")
    reviewer_note = Column(Text, nullable=False, default="")
    submitted_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())


class RegisterPayload(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: Literal["employer", "applicant"]
    companyName: str = ""
    location: str = ""


class LoginPayload(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class JobCreatePayload(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    department: str = "Engineering"
    location: str = Field(..., min_length=2, max_length=120)
    workType: Literal["Remote", "Hybrid", "On-site"] = "Remote"
    employmentType: Literal["Full-time", "Part-time", "Contract", "Internship"] = "Full-time"
    salaryRange: str = ""
    description: str = Field(..., min_length=20, max_length=4000)
    requirements: str = ""
    status: Literal["open", "closed"] = "open"


class ApplicationPayload(BaseModel):
    coverNote: str = Field(..., min_length=15, max_length=2000)
    portfolioUrl: str = ""


class DecisionPayload(BaseModel):
    status: Literal["pending", "accepted", "rejected"]
    reviewerNote: str = ""


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def issue_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRES_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not creds:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    try:
        decoded = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
        user = db.get(User, int(decoded["sub"]))
    except Exception:
        user = None
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token.")
    return user


def require_employer(user: User = Depends(get_current_user)) -> User:
    if user.role != "employer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employer role required.")
    return user


app = FastAPI(title="JobFlow Recruitment API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "jobflow-fastapi"}


@app.post("/api/jobflow/auth/register", status_code=201)
def register(payload: RegisterPayload, db: Session = Depends(get_db)):
    user = User(
        full_name=payload.fullName.strip(),
        email=payload.email.lower(),
        password_hash=pwd_context.hash(payload.password),
        role=payload.role,
        company_name=payload.companyName.strip(),
        location=payload.location.strip(),
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered.")
    return {"token": issue_token(user), "user": {"id": user.id, "fullName": user.full_name, "email": user.email, "role": user.role}}


@app.post("/api/jobflow/auth/login")
def login(payload: LoginPayload, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not pwd_context.verify(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return {"token": issue_token(user), "user": {"id": user.id, "fullName": user.full_name, "email": user.email, "role": user.role}}


@app.get("/api/jobflow/jobs")
def list_jobs(q: Optional[str] = Query(default=None), workType: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Job).filter(Job.status == "open")
    if q:
        like = f"%{q.strip()}%"
        query = query.filter((Job.title.ilike(like)) | (Job.description.ilike(like)) | (Job.location.ilike(like)))
    if workType:
        query = query.filter(Job.work_type == workType)
    return {"jobs": [{"id": j.id, "title": j.title, "location": j.location, "work_type": j.work_type, "status": j.status} for j in query.order_by(Job.created_at.desc()).all()]}


@app.post("/api/jobflow/jobs", status_code=201)
def create_job(payload: JobCreatePayload, employer: User = Depends(require_employer), db: Session = Depends(get_db)):
    job = Job(
        employer_id=employer.id,
        title=payload.title.strip(),
        department=payload.department.strip(),
        location=payload.location.strip(),
        work_type=payload.workType,
        employment_type=payload.employmentType,
        salary_range=payload.salaryRange.strip(),
        description=payload.description.strip(),
        requirements=payload.requirements.strip(),
        status=payload.status,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return {"job": {"id": job.id, "title": job.title, "status": job.status}}


@app.post("/api/jobflow/jobs/{job_id}/apply", status_code=201)
def apply_to_job(job_id: int, payload: ApplicationPayload, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != "applicant":
        raise HTTPException(status_code=403, detail="Only applicant accounts can submit applications.")
    job = db.get(Job, job_id)
    if not job or job.status != "open":
        raise HTTPException(status_code=404, detail="Open job listing not found.")
    application = Application(
        job_id=job_id,
        applicant_id=user.id,
        cover_note=payload.coverNote.strip(),
        portfolio_url=payload.portfolioUrl.strip(),
    )
    db.add(application)
    try:
        db.commit()
        db.refresh(application)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="You have already applied for this job.")
    return {"application": {"id": application.id, "status": application.status}}


@app.patch("/api/jobflow/applications/{application_id}/status")
def decide_application(
    application_id: int,
    payload: DecisionPayload,
    employer: User = Depends(require_employer),
    db: Session = Depends(get_db),
):
    application = db.get(Application, application_id)
    if not application:
        raise HTTPException(status_code=404, detail="Application not found.")
    job = db.get(Job, application.job_id)
    if not job or job.employer_id != employer.id:
        raise HTTPException(status_code=403, detail="You can only review applications for your own listings.")
    application.status = payload.status
    application.reviewer_note = payload.reviewerNote.strip()
    db.commit()
    return {"application": {"id": application.id, "status": application.status}}
