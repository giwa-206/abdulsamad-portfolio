"""Standalone FastAPI + MySQL backend for CampusConnect."""
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import uuid
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import Boolean, Column, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, create_engine, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, declarative_base, sessionmaker

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "mysql+pymysql://root:password@127.0.0.1:3306/campusconnect")
JWT_SECRET = os.getenv("JWT_SECRET", "")
if not JWT_SECRET:
    raise RuntimeError("JWT_SECRET environment variable must be configured before starting CampusConnect API.")
JWT_EXPIRES_MINUTES = int(os.getenv("JWT_EXPIRES_MINUTES", "10080"))
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads")).resolve()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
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
    department = Column(String(100), nullable=False, default="Computer Science")
    level = Column(String(30), nullable=False, default="300 Level")
    bio = Column(Text, nullable=False, default="")
    whatsapp_handle = Column(String(60), nullable=False, default="")


class MarketplaceListing(Base):
    __tablename__ = "marketplace_listings"
    id = Column(Integer, primary_key=True, autoincrement=True)
    seller_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(140), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(60), nullable=False, default="Textbooks")
    price_ngn = Column(Integer, nullable=False)
    condition = Column(Enum("new", "like_new", "used", name="item_condition"), nullable=False, default="used")
    campus_location = Column(String(120), nullable=False, default="Main Campus")
    image_url = Column(String(255), nullable=False, default="")
    status = Column(Enum("available", "sold", name="listing_status"), nullable=False, default="available")
    created_at = Column(DateTime, nullable=False, server_default=func.now())


class CampusEvent(Base):
    __tablename__ = "events"
    id = Column(Integer, primary_key=True, autoincrement=True)
    organizer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(140), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(60), nullable=False, default="Workshop")
    venue = Column(String(140), nullable=False)
    starts_at = Column(DateTime, nullable=False)
    capacity = Column(Integer, nullable=False, default=100)


class EventRegistration(Base):
    __tablename__ = "event_registrations"
    __table_args__ = (UniqueConstraint("event_id", "user_id", name="uq_event_user"),)
    id = Column(Integer, primary_key=True, autoincrement=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


class Announcement(Base):
    __tablename__ = "announcements"
    id = Column(Integer, primary_key=True, autoincrement=True)
    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(160), nullable=False)
    category = Column(String(60), nullable=False, default="Academic")
    body = Column(Text, nullable=False)
    pinned = Column(Boolean, nullable=False, default=False)
    published_at = Column(DateTime, nullable=False, server_default=func.now())


def detect_image_ext(data: bytes) -> Optional[str]:
    if len(data) < 12:
        return None
    if data[:4] == b"\x89PNG":
        return ".png"
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:4] == b"GIF8":
        return ".gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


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
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Student sign-in required.")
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
    department: str = "Computer Science"
    level: str = "300 Level"


class ListingPayload(BaseModel):
    title: str = Field(..., min_length=3, max_length=140)
    description: str = Field(..., min_length=10, max_length=1200)
    category: str = "Textbooks"
    priceNgn: int = Field(..., ge=100, le=10000000)
    condition: Literal["new", "like_new", "used"] = "used"
    campusLocation: str = "Main Campus"
    imageUrl: str = ""


app = FastAPI(title="CampusConnect Community API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/campusconnect/auth/register", status_code=201)
def register(payload: RegisterPayload, db: Session = Depends(get_db)):
    user = User(
        full_name=payload.fullName.strip(),
        email=payload.email.lower(),
        password_hash=pwd_context.hash(payload.password),
        department=payload.department.strip(),
        level=payload.level.strip(),
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Email is already registered.")
    return {"token": issue_token(user), "user": {"id": user.id, "fullName": user.full_name, "email": user.email}}


@app.post("/api/campusconnect/uploads", status_code=201)
async def upload_listing_image(file: UploadFile = File(...), _user: User = Depends(get_current_user)):
    data = await file.read()
    if len(data) > 3 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image exceeds 3 MB limit.")
    ext = detect_image_ext(data)
    if not ext:
        raise HTTPException(status_code=400, detail="Unsupported image format. Upload PNG, JPEG, GIF, or WebP.")
    name = f"{uuid.uuid4()}{ext}"
    (UPLOAD_DIR / name).write_bytes(data)
    return {"fileName": name, "imageUrl": f"/api/campusconnect/uploads/{name}"}


@app.post("/api/campusconnect/listings", status_code=201)
def create_listing(payload: ListingPayload, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = MarketplaceListing(
        seller_id=user.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.strip(),
        price_ngn=payload.priceNgn,
        condition=payload.condition,
        campus_location=payload.campusLocation.strip(),
        image_url=payload.imageUrl.strip(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"item": {"id": item.id, "title": item.title, "price_ngn": item.price_ngn}}
