"""Authentication helpers: password hashing, JWT creation and route guards."""
from datetime import datetime, timedelta, timezone
from functools import wraps
import os

import jwt
from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db
from models import StudentSubscription, User, utcnow


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return check_password_hash(password_hash, password)


def make_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "iat": now,
        "exp": now + timedelta(hours=int(os.environ.get("JWT_HOURS", "48"))),
    }
    return jwt.encode(payload, current_app.config["SECRET_KEY"], algorithm="HS256")


def _extract_token():
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header[7:].strip()
    return None


def resolve_user_from_token(token):
    if not token:
        return None
    try:
        payload = jwt.decode(token, current_app.config["SECRET_KEY"], algorithms=["HS256"])
        user_id = int(payload.get("sub"))
    except (jwt.PyJWTError, TypeError, ValueError):
        return None
    user = db.session.get(User, user_id)
    if not user or not user.is_active:
        return None
    return user


def auth_required(roles=None):
    """Protect a route. Optionally restrict to one or more roles."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = resolve_user_from_token(_extract_token())
            if not user:
                return jsonify({"error": "Please log in to continue."}), 401
            if roles and user.role not in roles:
                return jsonify({"error": "You do not have access to this area."}), 403
            g.user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def optional_user():
    return resolve_user_from_token(_extract_token())


def active_subscription_for(user_id):
    sub = (
        StudentSubscription.query.filter(
            StudentSubscription.user_id == user_id,
            StudentSubscription.status == "active",
            StudentSubscription.expires_at > utcnow(),
        )
        .order_by(StudentSubscription.expires_at.desc())
        .first()
    )
    return sub


def verified_required(fn):
    @wraps(fn)
    @auth_required(roles=["student"])
    def wrapper(*args, **kwargs):
        if not g.user.is_verified:
            return jsonify({"error": "Verify your student status first to unlock this feature.", "code": "VERIFICATION_REQUIRED"}), 403
        return fn(*args, **kwargs)
    return wrapper
