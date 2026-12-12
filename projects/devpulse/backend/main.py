"""Standalone FastAPI + PostgreSQL backend with real async HTTP monitoring worker for DevPulse."""
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import ipaddress
import os
import time
from typing import Literal, Optional
from urllib.parse import urlparse

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import httpx
import jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, SmallInteger, String, Text, create_engine, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/devpulse")
JWT_SECRET = os.getenv("JWT_SECRET", "")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET environment variable must be configured before starting DevPulse API.")
JWT_EXPIRES_MINUTES = int(os.getenv("JWT_EXPIRES_MINUTES", "10080"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]

engine = create_engine(DATABASE_URL, pool_pre_ping=True, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    organization = Column(String(140), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class MonitoredEndpoint(Base):
    __tablename__ = "monitored_endpoints"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    url = Column(Text, nullable=False)
    method = Column(String(8), nullable=False, default="GET")
    interval_seconds = Column(Integer, nullable=False, default=30)
    expected_status = Column(SmallInteger, nullable=False, default=200)
    is_active = Column(Boolean, nullable=False, default=True)
    current_status = Column(String(16), nullable=False, default="unknown")
    last_status_code = Column(SmallInteger, nullable=True)
    last_latency_ms = Column(Integer, nullable=True)
    last_checked_at = Column(DateTime(timezone=True), nullable=True)
    consecutive_failures = Column(Integer, nullable=False, default=0)


class CheckResult(Base):
    __tablename__ = "check_results"
    id = Column(Integer, primary_key=True)
    endpoint_id = Column(Integer, ForeignKey("monitored_endpoints.id", ondelete="CASCADE"), nullable=False, index=True)
    status_code = Column(SmallInteger, nullable=True)
    response_time_ms = Column(Integer, nullable=False)
    is_up = Column(Boolean, nullable=False)
    error_message = Column(Text, nullable=True)
    checked_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Incident(Base):
    __tablename__ = "incidents"
    id = Column(Integer, primary_key=True)
    endpoint_id = Column(Integer, ForeignKey("monitored_endpoints.id", ondelete="CASCADE"), nullable=False, index=True)
    started_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    failure_reason = Column(Text, nullable=False)
    status = Column(String(16), nullable=False, default="open")


def validate_safe_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(status_code=422, detail="Enter a valid http:// or https:// URL.")
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "0.0.0.0", "::1", "169.254.169.254") or host.endswith((".local", ".internal")):
        raise HTTPException(status_code=422, detail="Private or loopback targets are blocked for security.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(status_code=422, detail="Private IP targets are blocked for security.")
    except ValueError:
        pass
    return raw_url.strip()


async def probe_endpoint(db: Session, ep: MonitoredEndpoint) -> CheckResult:
    started = time.perf_counter()
    status_code: Optional[int] = None
    is_up = False
    error_message: Optional[str] = None
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
            resp = await client.request(ep.method, ep.url)
            status_code = resp.status_code
            is_up = status_code == ep.expected_status
            if not is_up:
                error_message = f"Expected HTTP {ep.expected_status}, received HTTP {status_code}"
    except Exception as exc:
        error_message = str(exc)[:300]

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    now = datetime.now(timezone.utc)
    result = CheckResult(
        endpoint_id=ep.id,
        status_code=status_code,
        response_time_ms=latency_ms,
        is_up=is_up,
        error_message=error_message,
        checked_at=now,
    )
    db.add(result)

    ep.last_status_code = status_code
    ep.last_latency_ms = latency_ms
    ep.last_checked_at = now
    ep.current_status = "up" if is_up else "down"

    open_incident = db.query(Incident).filter(Incident.endpoint_id == ep.id, Incident.status == "open").first()
    if is_up:
        ep.consecutive_failures = 0
        if open_incident:
            open_incident.status = "resolved"
            open_incident.resolved_at = now
    else:
        ep.consecutive_failures += 1
        if not open_incident:
            db.add(Incident(endpoint_id=ep.id, failure_reason=error_message or "Probe failed", status="open"))

    db.commit()
    db.refresh(result)
    return result


async def background_monitor_loop(stop_event: asyncio.Event):
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            now = datetime.now(timezone.utc)
            active = db.query(MonitoredEndpoint).filter(MonitoredEndpoint.is_active.is_(True)).all()
            for ep in active:
                if not ep.last_checked_at or (now - ep.last_checked_at).total_seconds() >= ep.interval_seconds:
                    await probe_endpoint(db, ep)
        finally:
            db.close()
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=5.0)
        except asyncio.TimeoutError:
            pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    stop_event = asyncio.Event()
    task = asyncio.create_task(background_monitor_loop(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        await task


app = FastAPI(title="DevPulse Monitoring API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def issue_token(user: User) -> str:
    payload = {"sub": str(user.id), "email": user.email, "exp": datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRES_MINUTES)}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme), db: Session = Depends(get_db)) -> User:
    if not creds:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    try:
        decoded = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
        user = db.get(User, int(decoded["sub"]))
    except Exception:
        user = None
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")
    return user


class RegisterPayload(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    organization: str = ""


class LoginPayload(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class EndpointPayload(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    url: str
    method: Literal["GET", "HEAD"] = "GET"
    intervalSeconds: int = Field(default=30, ge=10, le=3600)
    expectedStatus: int = Field(default=200, ge=100, le=599)


@app.post("/api/devpulse/auth/register", status_code=201)
def register(payload: RegisterPayload, db: Session = Depends(get_db)):
    user = User(
        full_name=payload.fullName.strip(),
        email=payload.email.lower(),
        password_hash=pwd_context.hash(payload.password),
        organization=payload.organization.strip(),
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered.")
    return {"token": issue_token(user), "user": {"id": user.id, "fullName": user.full_name, "email": user.email}}


@app.post("/api/devpulse/auth/login")
def login(payload: LoginPayload, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not pwd_context.verify(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    return {"token": issue_token(user), "user": {"id": user.id, "fullName": user.full_name, "email": user.email}}


@app.post("/api/devpulse/endpoints", status_code=201)
async def create_endpoint(payload: EndpointPayload, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    safe_url = validate_safe_url(payload.url)
    ep = MonitoredEndpoint(
        user_id=user.id,
        name=payload.name.strip(),
        url=safe_url,
        method=payload.method,
        interval_seconds=payload.intervalSeconds,
        expected_status=payload.expectedStatus,
    )
    db.add(ep)
    db.commit()
    db.refresh(ep)
    await probe_endpoint(db, ep)
    return {"endpoint": {"id": ep.id, "name": ep.name, "url": ep.url, "current_status": ep.current_status}}


@app.post("/api/devpulse/endpoints/{endpoint_id}/check")
async def run_check_now(endpoint_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ep = db.get(MonitoredEndpoint, endpoint_id)
    if not ep or ep.user_id != user.id:
        raise HTTPException(status_code=404, detail="Monitored endpoint not found.")
    result = await probe_endpoint(db, ep)
    return {"check": {"id": result.id, "status_code": result.status_code, "response_time_ms": result.response_time_ms, "is_up": result.is_up}}
