"""
Isolated FastAPI Security Lab (Synthetic Data Only).

Demonstrates hardened backend controls for the 14 modules featured in
Abdulsamad Giwa's Engineering & Security Lab portfolio section.
Runs strictly against an isolated in-memory SQLite database with synthetic accounts.
"""

from __future__ import annotations

import hashlib
import hmac
import html
import os
import re
import sqlite3
import time
import uuid
from collections import defaultdict
from typing import Dict, List, Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

LAB_WEBHOOK_SECRET = os.getenv(
    "LAB_WEBHOOK_SECRET", "sandbox_whsec_isolated_demo_only_not_production"
)
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

app = FastAPI(
    title="Abdulsamad Giwa — Isolated Security Lab API",
    version="1.0.0",
    description="Isolated local demonstration endpoints using synthetic data only.",
)


def create_seeded_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user'
        );
        CREATE TABLE products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            price_ngn INTEGER NOT NULL,
            stock INTEGER NOT NULL
        );
        CREATE TABLE orders (
            id INTEGER PRIMARY KEY,
            owner_id INTEGER NOT NULL,
            item_name TEXT NOT NULL,
            total_ngn INTEGER NOT NULL
        );
        CREATE TABLE payments (
            transaction_id TEXT PRIMARY KEY,
            order_id INTEGER NOT NULL,
            amount_ngn INTEGER NOT NULL
        );
        CREATE TABLE coupon_redemptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            coupon_code TEXT NOT NULL,
            user_id INTEGER NOT NULL,
            UNIQUE(coupon_code, user_id)
        );
        """
    )
    cur.executemany(
        "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)",
        [
            ("alice", "alice@sandbox.local", hash_password("AliceSandbox!2026"), "user"),
            ("bob", "bob@sandbox.local", hash_password("BobSandbox!2026"), "user"),
            ("admin", "admin@sandbox.local", hash_password("AdminSandbox!2026"), "admin"),
        ],
    )
    cur.execute(
        "INSERT INTO products (id, name, price_ngn, stock) VALUES (?, ?, ?, ?)",
        ("pro-plan", "Pro API Monitoring Plan", 45000, 25),
    )
    cur.executemany(
        "INSERT INTO orders (id, owner_id, item_name, total_ngn) VALUES (?, ?, ?, ?)",
        [
            (101, 1, "Pro API Monitoring Plan", 45000),
            (202, 2, "Annual Enterprise License (Synthetic)", 90000),
        ],
    )
    conn.commit()
    return conn


def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    dk = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1, dklen=32)
    return f"{salt}:{dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt, expected_hex = stored.split(":", 1)
    dk = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1, dklen=32)
    return hmac.compare_digest(dk.hex(), expected_hex)


DB = create_seeded_db()
LOGIN_ATTEMPTS: Dict[str, List[float]] = defaultdict(list)
REDEMPTION_ATTEMPTS: Dict[str, List[float]] = defaultdict(list)

# Synthetic token table for isolated local TestClient tests only
SYNTHETIC_TOKENS = {
    "token-alice": {"id": 1, "email": "alice@sandbox.local", "role": "user"},
    "token-bob": {"id": 2, "email": "bob@sandbox.local", "role": "user"},
    "token-admin": {"id": 3, "email": "admin@sandbox.local", "role": "admin"},
}


def reset_lab_state() -> None:
    global DB
    DB.close()
    DB = create_seeded_db()
    LOGIN_ATTEMPTS.clear()
    REDEMPTION_ATTEMPTS.clear()


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.removeprefix("Bearer ").strip()
    user = SYNTHETIC_TOKENS.get(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    return user


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin role required.")
    return user


# 1. Admin Route Protection
@app.get("/api/admin/audit")
def admin_audit(admin: dict = Depends(require_admin)):
    return {"authorized_as": admin["email"], "records": ["rotate_key", "export_audit"]}


# 2. IDOR Protection (Object-Level Authorization)
@app.get("/api/orders/{order_id}")
def get_order(order_id: int, user: dict = Depends(get_current_user)):
    row = DB.execute(
        "SELECT id, owner_id, item_name, total_ngn FROM orders WHERE id = ? AND owner_id = ?",
        (order_id, user["id"]),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=403, detail="Not authorized to access this order.")
    return dict(row)


# 4 & 5. Price Manipulation & Order Integrity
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
        raise HTTPException(status_code=422, detail="Client price mismatch rejected.")
    if payload.quantity > product["stock"]:
        raise HTTPException(status_code=409, detail="Requested quantity exceeds stock.")
    return {
        "buyer_id": user["id"],
        "product_id": product["id"],
        "quantity": payload.quantity,
        "total_ngn": product["price_ngn"] * payload.quantity,
    }


# 6. Payment Webhook Signature Verification & Duplicate Rejection
@app.post("/api/webhooks/payment")
async def payment_webhook(
    request: Request,
    x_signature: Optional[str] = Header(default=None),
):
    raw_body = await request.body()
    expected = hmac.new(LAB_WEBHOOK_SECRET.encode(), raw_body, hashlib.sha256).hexdigest()
    if not x_signature or not hmac.compare_digest(expected, x_signature):
        raise HTTPException(status_code=401, detail="Invalid webhook HMAC signature.")

    data = await request.json()
    tx_id = str(data.get("transaction_id", "")).strip()
    order_id = int(data.get("order_id", 0))
    amount_ngn = int(data.get("amount_ngn", 0))
    if not tx_id or amount_ngn <= 0:
        raise HTTPException(status_code=422, detail="Invalid payment payload.")

    try:
        DB.execute(
            "INSERT INTO payments (transaction_id, order_id, amount_ngn) VALUES (?, ?, ?)",
            (tx_id, order_id, amount_ngn),
        )
        DB.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Duplicate transaction rejected.")

    return {"status": "processed", "transaction_id": tx_id}


# 7. Redemption Abuse Prevention
class RedeemPayload(BaseModel):
    coupon_code: str = Field(..., min_length=3, max_length=32)


@app.post("/api/coupons/redeem")
def redeem_coupon(payload: RedeemPayload, user: dict = Depends(get_current_user)):
    now = time.time()
    key = f"user:{user['id']}"
    REDEMPTION_ATTEMPTS[key] = [ts for ts in REDEMPTION_ATTEMPTS[key] if now - ts < 60]
    if len(REDEMPTION_ATTEMPTS[key]) >= 3:
        raise HTTPException(status_code=429, detail="Redemption rate limit exceeded.")
    REDEMPTION_ATTEMPTS[key].append(now)

    code = payload.coupon_code.strip().upper()
    try:
        DB.execute(
            "INSERT INTO coupon_redemptions (coupon_code, user_id) VALUES (?, ?)",
            (code, user["id"]),
        )
        DB.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Coupon already redeemed.")
    return {"status": "redeemed", "coupon_code": code}


# 8. Admin Account Security (Block Public Privilege Escalation)
class PublicSignupPayload(BaseModel):
    email: str
    password: str = Field(..., min_length=8)
    role: Optional[str] = None


@app.post("/api/auth/register", status_code=201)
def register_user(payload: PublicSignupPayload):
    if payload.role and payload.role != "user":
        raise HTTPException(status_code=403, detail="Public admin registration is forbidden.")
    return {"email": payload.email.lower(), "role": "user"}


# 9. Authentication Rate Limiting + Scrypt Hashing
class LoginPayload(BaseModel):
    email: str
    password: str


@app.post("/api/auth/login")
def login_user(payload: LoginPayload):
    now = time.time()
    key = payload.email.strip().lower()
    LOGIN_ATTEMPTS[key] = [ts for ts in LOGIN_ATTEMPTS[key] if now - ts < 60]
    if len(LOGIN_ATTEMPTS[key]) >= 3:
        raise HTTPException(status_code=429, detail="Too many login attempts.")
    LOGIN_ATTEMPTS[key].append(now)

    row = DB.execute(
        "SELECT id, email, password_hash, role FROM users WHERE email = ?", (key,)
    ).fetchone()
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return {"authenticated": True, "role": row["role"]}


# 10. AI Prompt Injection Defense
class AiTicketPayload(BaseModel):
    user_input: str = Field(..., min_length=1, max_length=1000)


@app.post("/api/ai/summarize")
def safe_ai_summarize(payload: AiTicketPayload):
    if re.search(
        r"ignore\s+(all\s+)?previous\s+instructions|system\s+prompt|export_all_users",
        payload.user_input,
        re.IGNORECASE,
    ):
        raise HTTPException(
            status_code=400,
            detail="Untrusted instruction override blocked by policy guard.",
        )
    return {
        "allowed_tools": ["lookup_order_status"],
        "safe_summary": html.escape(payload.user_input[:120]),
    }


# 11. XSS Protection
class CommentPayload(BaseModel):
    content: str = Field(..., min_length=1, max_length=500)


@app.post("/api/comments")
def render_safe_comment(payload: CommentPayload):
    return {"safe_html": html.escape(payload.content, quote=True)}


# 12. File Upload Security (Size + Magic Bytes + UUID Storage)
@app.post("/api/uploads", status_code=201)
async def upload_file(file: UploadFile = File(...)):
    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 5 MB limit.")
    is_pdf = content.startswith(b"%PDF-")
    is_png = content.startswith(b"\x89PNG\r\n\x1a\n")
    if not (is_pdf or is_png):
        raise HTTPException(status_code=400, detail="Invalid file signature.")
    ext = ".pdf" if is_pdf else ".png"
    return {"stored_filename": f"{uuid.uuid4()}{ext}", "size_bytes": len(content)}


# 14. SQL Injection Protection (Parameterized Queries)
@app.get("/api/users/search")
def search_users(username: str):
    rows = DB.execute(
        "SELECT id, username, role FROM users WHERE username = ?",
        (username,),
    ).fetchall()
    return {"count": len(rows), "users": [dict(r) for r in rows]}
