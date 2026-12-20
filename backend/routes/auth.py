"""Authentication, student verification and profile routes."""
import random
import re
import secrets
from datetime import timedelta

from flask import Blueprint, g, jsonify, request

from constants import COLLEGES
from extensions import db
from models import Notification, Referral, User, utcnow
from services.auth import (
    active_subscription_for,
    auth_required,
    hash_password,
    make_token,
    verify_password,
)
from services.rewards import award_points

auth_bp = Blueprint("auth", __name__)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
AVATAR_COLORS = ["#FC8019", "#7C3AED", "#0E9F6E", "#2563EB", "#DB2777", "#0891B2", "#D97706", "#9333EA", "#BE123C"]


def _find_college(name, campus=None):
    for c in COLLEGES:
        if c["name"].lower() == (name or "").strip().lower() or c["short"].lower() == (name or "").strip().lower():
            return c
    return None


def _unique_referral_code(name):
    base = re.sub(r"[^A-Z]", "", (name or "CAMPUS").upper())[:6] or "CAMPUS"
    for _ in range(20):
        code = f"{base}{random.randint(100, 999)}"
        if not User.query.filter_by(referral_code=code).first():
            return code
    return f"CP{secrets.token_hex(3).upper()}"


@auth_bp.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    college_name = (data.get("college") or "").strip()
    campus_name = (data.get("campus") or "").strip()
    student_id = (data.get("student_id") or "").strip()
    phone = (data.get("phone") or "").strip()
    referral_code = (data.get("referral_code") or "").strip().upper()

    errors = {}
    if len(name) < 2:
        errors["name"] = "Please enter your full name."
    if not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters."
    if not college_name:
        errors["college"] = "Select your college."
    if not campus_name:
        errors["campus"] = "Select your campus."
    if phone and not re.match(r"^[6-9]\d{9}$", phone):
        errors["phone"] = "Enter a valid 10-digit Indian mobile number."
    if errors:
        return jsonify({"error": "Please fix the highlighted fields.", "fields": errors}), 400
    if User.query.filter(db.func.lower(User.email) == email).first():
        return jsonify({"error": "An account with this email already exists. Try logging in instead.", "fields": {"email": "Email is already registered."}}), 409

    college = _find_college(college_name)
    referrer = None
    if referral_code:
        referrer = User.query.filter(db.func.upper(User.referral_code) == referral_code, User.role == "student").first()
        if not referrer:
            return jsonify({"error": "That referral code doesn't exist. Double-check it or leave it blank.", "fields": {"referral_code": "Invalid referral code."}}), 400

    try:
        monthly_budget = int(data.get("monthly_budget") or 5000)
    except (TypeError, ValueError):
        monthly_budget = 5000
    monthly_budget = max(1000, min(30000, monthly_budget))

    diet = data.get("diet_preference") or "any"
    if diet not in ("any", "veg", "vegan", "egg", "non_veg"):
        diet = "any"
    fav = data.get("favorite_cuisines") or []
    if isinstance(fav, list):
        fav = ",".join(str(x).strip() for x in fav if str(x).strip())

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role="student",
        phone=phone or None,
        avatar_color=AVATAR_COLORS[random.randint(0, len(AVATAR_COLORS) - 1)],
        college=college["name"] if college else college_name,
        campus=campus_name,
        city=college["city"] if college else (data.get("city") or "Chennai"),
        student_id=student_id or None,
        is_verified=False,
        verification_code=f"{random.randint(100000, 999999)}",
        monthly_budget=monthly_budget,
        diet_preference=diet,
        favorite_cuisines=fav,
        referral_code=_unique_referral_code(name),
        referred_by=referral_code or None,
        created_at=utcnow(),
    )
    db.session.add(user)
    db.session.flush()

    if referrer:
        db.session.add(Referral(
            referrer_id=referrer.id, referee_name=name, referee_email=email,
            status="pending", reward_points=100,
        ))
    db.session.add(Notification(
        user_id=user.id, title="Welcome to CampusPass! 🎉",
        body="Verify your student status to unlock exclusive prices, free delivery benefits and 100 reward points.",
        icon="sparkles",
    ))
    db.session.commit()

    return jsonify({
        "message": "Account created. Let's verify your student status.",
        "token": make_token(user),
        "user": user.to_dict(private=True),
        "demo_otp": user.verification_code,
        "demo_mode": True,
    }), 201


@auth_bp.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if not email or not password:
        return jsonify({"error": "Enter your email and password."}), 400
    user = User.query.filter(db.func.lower(User.email) == email).first()
    if not user or not verify_password(password, user.password_hash):
        return jsonify({"error": "Incorrect email or password. Try a demo account if you're evaluating."}), 401
    if not user.is_active:
        return jsonify({"error": "This account has been suspended. Contact campuspass@example.com for help."}), 403
    return jsonify({
        "message": f"Welcome back, {user.name.split()[0]}!",
        "token": make_token(user),
        "user": user.to_dict(private=True),
    })


@auth_bp.post("/auth/demo-login")
def demo_login():
    data = request.get_json(silent=True) or {}
    role = (data.get("role") or "student").lower()
    accounts = {"student": "aarav@campuspass.in", "partner": "partner@campuspass.in", "admin": "admin@campuspass.in"}
    if role not in accounts:
        return jsonify({"error": "Unknown demo role."}), 400
    user = User.query.filter_by(email=accounts[role]).first()
    if not user:
        return jsonify({"error": "Demo account is not available. Reset the demo data from the admin dashboard."}), 404
    return jsonify({
        "message": f"Signed in as demo {role} · {user.name}",
        "token": make_token(user),
        "user": user.to_dict(private=True),
        "demo_mode": True,
    })


@auth_bp.get("/auth/me")
@auth_required()
def me():
    sub = active_subscription_for(g.user.id) if g.user.role == "student" else None
    unread = Notification.query.filter_by(user_id=g.user.id, is_read=False).count()
    return jsonify({
        "user": g.user.to_dict(private=True),
        "subscription": sub.to_dict() if sub else None,
        "unread_notifications": unread,
    })


@auth_bp.post("/auth/verify")
@auth_required(roles=["student"])
def verify_student():
    user = g.user
    data = request.get_json(silent=True) or {}
    if user.is_verified:
        return jsonify({"message": "Your student status is already verified.", "user": user.to_dict(private=True)})
    method = (data.get("method") or "otp").lower()
    if method == "otp":
        otp = (data.get("otp") or "").strip()
        if not otp:
            return jsonify({"error": "Enter the 6-digit OTP sent to your college email."}), 400
        if otp != (user.verification_code or ""):
            return jsonify({"error": "That OTP doesn't match. Check the code and try again."}), 400
        user.verification_method = "college_email"
    elif method == "student_id":
        sid = (data.get("student_id") or user.student_id or "").strip()
        if len(sid) < 6 or not re.match(r"^[A-Za-z0-9/-]+$", sid):
            return jsonify({"error": "Enter a valid student ID (at least 6 letters/numbers)."}), 400
        if not user.student_id:
            user.student_id = sid
        user.verification_method = "student_id"
    else:
        return jsonify({"error": "Unknown verification method."}), 400

    user.is_verified = True
    user.verified_at = utcnow()
    user.verification_code = None

    points_awarded = 100
    award_points(user, 100, "signup", "Student verification bonus")

    # Complete a pending referral, if any.
    if user.referred_by:
        referrer = User.query.filter(db.func.upper(User.referral_code) == user.referred_by, User.role == "student").first()
        if referrer:
            referral = Referral.query.filter_by(referrer_id=referrer.id, referee_email=user.email).order_by(Referral.id.desc()).first()
            if referral and referral.status == "pending":
                referral.status = "joined"
                referral.joined_at = utcnow()
                award_points(referrer, referral.reward_points or 100, "referral", f"Referral joined · {user.name}")
                db.session.add(Notification(
                    user_id=referrer.id, title="Referral reward unlocked! 🎁",
                    body=f"{user.name} verified their student account. 100 points are in your wallet.",
                    icon="gift",
                ))
            award_points(user, 50, "referral", "Joined with a friend's referral code")
            points_awarded += 50

    db.session.add(Notification(
        user_id=user.id, title="You're a verified student! ✅",
        body="Student prices, CampusPass and group ordering are now unlocked. 100 welcome points added.",
        icon="badge-check",
    ))
    db.session.commit()
    return jsonify({
        "message": f"Verified! {points_awarded} reward points have been added to your wallet.",
        "points_awarded": points_awarded,
        "user": user.to_dict(private=True),
        "subscription": active_subscription_for(user.id).to_dict() if active_subscription_for(user.id) else None,
    })


@auth_bp.post("/auth/resend-otp")
@auth_required(roles=["student"])
def resend_otp():
    user = g.user
    if user.is_verified:
        return jsonify({"message": "Already verified."})
    user.verification_code = f"{random.randint(100000, 999999)}"
    db.session.commit()
    return jsonify({
        "message": "A new OTP has been sent to your college email (demo mode shows it here).",
        "demo_otp": user.verification_code,
    })


@auth_bp.put("/auth/profile")
@auth_required()
def update_profile():
    user = g.user
    data = request.get_json(silent=True) or {}
    if "name" in data:
        name = (data.get("name") or "").strip()
        if len(name) < 2:
            return jsonify({"error": "Name must be at least 2 characters.", "fields": {"name": "Too short."}}), 400
        user.name = name
    if "phone" in data:
        phone = (data.get("phone") or "").strip()
        if phone and not re.match(r"^[6-9]\d{9}$", phone):
            return jsonify({"error": "Enter a valid 10-digit Indian mobile number.", "fields": {"phone": "Invalid number."}}), 400
        user.phone = phone or None
    if user.role == "student":
        if "college" in data:
            c = _find_college(data.get("college") or "")
            if not c:
                return jsonify({"error": "Please select a college from the list.", "fields": {"college": "Invalid college."}}), 400
            user.college = c["name"]
            user.city = c["city"]
        if "campus" in data:
            campus = (data.get("campus") or "").strip()
            if not campus:
                return jsonify({"error": "Campus cannot be empty.", "fields": {"campus": "Required."}}), 400
            user.campus = campus
        if "monthly_budget" in data:
            try:
                b = int(data.get("monthly_budget"))
            except (TypeError, ValueError):
                return jsonify({"error": "Monthly budget must be a number.", "fields": {"monthly_budget": "Enter a whole number."}}), 400
            if b < 1000 or b > 30000:
                return jsonify({"error": "Monthly budget should be between ₹1,000 and ₹30,000.", "fields": {"monthly_budget": "Out of range."}}), 400
            user.monthly_budget = b
        if "diet_preference" in data:
            diet = data.get("diet_preference")
            if diet not in ("any", "veg", "vegan", "egg", "non_veg"):
                return jsonify({"error": "Invalid diet preference."}), 400
            user.diet_preference = diet
        if "favorite_cuisines" in data:
            fav = data.get("favorite_cuisines") or []
            if isinstance(fav, str):
                fav = [x.strip() for x in fav.split(",") if x.strip()]
            user.favorite_cuisines = ",".join(str(x).strip() for x in fav if str(x).strip())
        if "allergies" in data:
            user.allergies = (data.get("allergies") or "").strip()[:250]
        if "address" in data:
            user.address = (data.get("address") or "").strip()[:250]
    db.session.commit()
    return jsonify({"message": "Profile updated successfully.", "user": user.to_dict(private=True)})


@auth_bp.get("/notifications")
@auth_required()
def get_notifications():
    items = Notification.query.filter_by(user_id=g.user.id).order_by(Notification.created_at.desc()).limit(20).all()
    return jsonify({
        "notifications": [n.to_dict() for n in items],
        "unread": sum(1 for n in items if not n.is_read),
    })


@auth_bp.post("/notifications/read-all")
@auth_required()
def read_all_notifications():
    Notification.query.filter_by(user_id=g.user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "All notifications marked as read."})
