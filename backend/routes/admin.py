"""Admin Dashboard APIs: platform analytics, moderation, plans and campaigns."""
import calendar
from datetime import datetime, timedelta
import json
import re

from flask import Blueprint, g, jsonify, request

from extensions import db
from models import (
    Deal,
    Notification,
    Order,
    Restaurant,
    StudentSubscription,
    SubscriptionPlan,
    User,
    iso,
    utcnow,
)
from services.auth import auth_required
from services.seed import seed_database

admin_bp = Blueprint("admin", __name__)

COMMISSION_RATE = 0.12
PLAN_COLORS = {"green": "#0E9F6E", "orange": "#FC8019", "dark": "#292524", "gold": "#D99A00"}


def _month_start():
    now = utcnow()
    return datetime(now.year, now.month, 1)


def _last_six_months():
    now = utcnow()
    buckets = []
    for i in range(5, -1, -1):
        total = now.year * 12 + (now.month - 1) - i
        year, month0 = divmod(total, 12)
        month = month0 + 1
        buckets.append((year, month, calendar.month_abbr[month]))
    return buckets


def _admin_order(order):
    data = order.to_dict(detail=True)
    user = order.user
    data["customer"] = {
        "name": user.name if user else "Student",
        "email": user.email if user else None,
        "initials": user.initials() if user else "S",
        "avatar_color": user.avatar_color if user else "#FC8019",
        "college": user.college if user else None,
        "campus": user.campus if user else None,
    }
    return data


def _transactions(limit=None):
    items = []
    for o in Order.query.all():
        items.append({
            "id": f"ord-{o.id}", "type": "order", "reference": o.order_no,
            "user_name": o.user.name if o.user else "Student",
            "user_email": o.user.email if o.user else None,
            "description": f"{o.restaurant.name if o.restaurant else 'Restaurant'} · {sum(i.qty for i in o.items)} item(s)",
            "amount": o.total,
            "method": o.payment_method,
            "status": "refunded" if o.status == "cancelled" else ("paid" if o.payment_status == "paid" else o.payment_status),
            "order_status": o.status,
            "date": iso(o.placed_at),
            "timestamp": o.placed_at,
        })
    for s in StudentSubscription.query.all():
        items.append({
            "id": f"sub-{s.id}", "type": "subscription", "reference": s.payment_ref or f"SUB-{s.id}",
            "user_name": s.user.name if s.user else "Student",
            "user_email": s.user.email if s.user else None,
            "description": f"CampusPass {s.plan.name} · {s.plan.duration_days} days",
            "amount": s.plan.price,
            "method": s.payment_method,
            "status": "paid",
            "order_status": "active" if s.is_valid() else s.status,
            "date": iso(s.started_at),
            "timestamp": s.started_at,
        })
    items.sort(key=lambda x: x["timestamp"], reverse=True)
    for it in items:
        it.pop("timestamp", None)
    return items[:limit] if limit else items


@admin_bp.get("/admin/overview")
@auth_required(roles=["admin"])
def overview():
    now = utcnow()
    month_start = _month_start()
    students = User.query.filter_by(role="student").all()
    restaurants = Restaurant.query.all()
    valid_orders = [o for o in Order.query.all() if o.status != "cancelled"]
    month_orders = [o for o in valid_orders if o.placed_at >= month_start]
    subs = StudentSubscription.query.all()
    active_subs = [s for s in subs if s.is_valid()]
    month_subs = [s for s in subs if s.started_at >= month_start]

    monthly_gmv = sum(o.total for o in month_orders)
    total_gmv = sum(o.total for o in valid_orders)
    monthly_sub_revenue = sum(s.plan.price for s in month_subs)
    total_sub_revenue = sum(s.plan.price for s in subs)

    monthly = []
    for year, month, label in _last_six_months():
        bucket = [o for o in valid_orders if o.placed_at.year == year and o.placed_at.month == month]
        sub_bucket = [s for s in subs if s.started_at.year == year and s.started_at.month == month]
        gmv = sum(o.total for o in bucket)
        sub_rev = sum(s.plan.price for s in sub_bucket)
        monthly.append({
            "label": label, "gmv": gmv, "commission": round(gmv * COMMISSION_RATE),
            "subscription_revenue": sub_rev, "total_revenue": round(gmv * COMMISSION_RATE) + sub_rev,
            "orders": len(bucket),
        })

    plan_dist = {}
    for s in active_subs:
        entry = plan_dist.setdefault(s.plan.name, {"name": s.plan.name, "count": 0, "revenue": 0, "color": PLAN_COLORS.get(s.plan.accent, "#FC8019")})
        entry["count"] += 1
        entry["revenue"] += s.plan.price
    plan_distribution = sorted(plan_dist.values(), key=lambda x: x["count"], reverse=True)

    campus_demand = {}
    for o in valid_orders:
        key = o.campus or (o.user.campus if o.user else "Unknown campus")
        entry = campus_demand.setdefault(key, {"campus": key, "orders": 0, "gmv": 0, "_students": set()})
        entry["orders"] += 1
        entry["gmv"] += o.total
        entry["_students"].add(o.user_id)
    for entry in campus_demand.values():
        entry["students"] = len(entry.pop("_students"))
    campus_demand = sorted(campus_demand.values(), key=lambda x: x["orders"], reverse=True)[:6]

    top_restaurants = []
    for r in restaurants:
        r_orders = [o for o in valid_orders if o.restaurant_id == r.id]
        r_gmv = sum(o.total for o in r_orders)
        top_restaurants.append({
            "id": r.id, "name": r.name, "image": r.image, "area": r.area,
            "cuisine": r.cuisine, "rating": round(r.rating, 1),
            "orders": len(r_orders), "gmv": r_gmv, "commission": round(r_gmv * COMMISSION_RATE),
            "is_active": r.is_active, "is_approved": r.is_approved,
        })
    top_restaurants.sort(key=lambda x: x["gmv"], reverse=True)

    payment_split = {}
    for o in valid_orders:
        key = o.payment_method or "Other"
        entry = payment_split.setdefault(key, {"method": key, "count": 0, "gmv": 0})
        entry["count"] += 1
        entry["gmv"] += o.total
    payment_split = sorted(payment_split.values(), key=lambda x: x["gmv"], reverse=True)

    recent_orders = sorted(valid_orders, key=lambda o: o.placed_at, reverse=True)[:6]

    return jsonify({
        "stats": {
            "total_students": len(students),
            "verified_students": sum(1 for s in students if s.is_verified),
            "pending_students": sum(1 for s in students if not s.is_verified),
            "total_restaurants": len(restaurants),
            "active_restaurants": sum(1 for r in restaurants if r.is_active and r.is_approved),
            "pending_restaurants": sum(1 for r in restaurants if not r.is_approved),
            "total_orders": len(valid_orders),
            "month_orders": len(month_orders),
            "monthly_gmv": monthly_gmv,
            "total_gmv": total_gmv,
            "monthly_commission": round(monthly_gmv * COMMISSION_RATE),
            "total_commission": round(total_gmv * COMMISSION_RATE),
            "monthly_subscription_revenue": monthly_sub_revenue,
            "total_subscription_revenue": total_sub_revenue,
            "monthly_revenue": round(monthly_gmv * COMMISSION_RATE) + monthly_sub_revenue,
            "active_subscriptions": len(active_subs),
            "total_subscriptions": len(subs),
            "monthly_savings_distributed": sum(o.savings or 0 for o in month_orders),
            "total_savings_distributed": sum(o.savings or 0 for o in valid_orders),
            "avg_order_value": round(monthly_gmv / len(month_orders)) if month_orders else 0,
            "commission_rate": COMMISSION_RATE,
        },
        "monthly": monthly,
        "plan_distribution": plan_distribution,
        "campus_demand": campus_demand,
        "top_restaurants": top_restaurants[:6],
        "payment_split": payment_split,
        "recent_orders": [_admin_order(o) for o in recent_orders],
        "recent_transactions": _transactions(limit=8),
        "unread_notifications": Notification.query.filter_by(user_id=g.user.id, is_read=False).count(),
    })


# ---------------------------------------------------------------------------
# Students
# ---------------------------------------------------------------------------
@admin_bp.get("/admin/students")
@auth_required(roles=["admin"])
def list_students():
    search = (request.args.get("search") or "").strip()
    query = User.query.filter_by(role="student")
    if search:
        like = f"%{search}%"
        query = query.filter(db.or_(
            User.name.ilike(like), User.email.ilike(like), User.college.ilike(like),
            User.student_id.ilike(like), User.campus.ilike(like),
        ))
    students = query.order_by(User.created_at.desc()).all()
    result = []
    for s in students:
        valid_orders = [o for o in s.orders if o.status != "cancelled"]
        sub = StudentSubscription.query.filter(
            StudentSubscription.user_id == s.id, StudentSubscription.status == "active",
            StudentSubscription.expires_at > utcnow(),
        ).order_by(StudentSubscription.expires_at.desc()).first()
        data = s.to_dict()
        data.update({
            "orders_count": len(valid_orders),
            "total_spent": sum(o.total for o in valid_orders),
            "active_plan": sub.plan.name if sub else None,
            "last_order_at": iso(max((o.placed_at for o in valid_orders), default=None)),
        })
        result.append(data)
    return jsonify({"students": result, "count": len(result)})


@admin_bp.put("/admin/students/<int:student_id>")
@auth_required(roles=["admin"])
def update_student(student_id):
    student = db.session.get(User, student_id)
    if not student or student.role != "student":
        return jsonify({"error": "Student not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_verified" in data:
        new_val = bool(data.get("is_verified"))
        if new_val and not student.is_verified:
            student.verified_at = utcnow()
            student.verification_method = "admin"
            student.verification_code = None
        student.is_verified = new_val
    if "is_active" in data:
        student.is_active = bool(data.get("is_active"))
    db.session.commit()
    return jsonify({"message": f"{student.name}'s account was updated.", "student": student.to_dict()})


# ---------------------------------------------------------------------------
# Restaurants
# ---------------------------------------------------------------------------
def _restaurant_admin_row(r):
    orders = [o for o in r.orders if o.status != "cancelled"]
    gmv = sum(o.total for o in orders)
    data = r.to_dict()
    data.update({
        "owner_name": r.owner.name if r.owner else "Unassigned",
        "owner_email": r.owner.email if r.owner else None,
        "orders_count": len(orders),
        "gmv": gmv,
        "commission": round(gmv * COMMISSION_RATE),
        "menu_count": len(r.menu_items),
    })
    return data


@admin_bp.get("/admin/restaurants")
@auth_required(roles=["admin"])
def list_admin_restaurants():
    query = Restaurant.query
    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(db.or_(Restaurant.name.ilike(like), Restaurant.cuisine.ilike(like), Restaurant.area.ilike(like)))
    items = query.order_by(Restaurant.id.asc()).all()
    return jsonify({"restaurants": [_restaurant_admin_row(r) for r in items], "count": len(items)})


@admin_bp.put("/admin/restaurants/<int:restaurant_id>")
@auth_required(roles=["admin"])
def update_admin_restaurant(restaurant_id):
    r = db.session.get(Restaurant, restaurant_id)
    if not r:
        return jsonify({"error": "Restaurant not found."}), 404
    data = request.get_json(silent=True) or {}
    for key in ("is_active", "is_approved", "is_promo"):
        if key in data:
            setattr(r, key, bool(data.get(key)))
    if "student_discount_percent" in data:
        try:
            val = int(data.get("student_discount_percent"))
        except (TypeError, ValueError):
            return jsonify({"error": "Student discount must be a number."}), 400
        if val < 0 or val > 30:
            return jsonify({"error": "Student discount must be between 0% and 30%."}), 400
        r.student_discount_percent = val
        r.discount_text = f"{val}% student discount" if val else ""
    if "delivery_fee" in data:
        try:
            val = int(data.get("delivery_fee"))
        except (TypeError, ValueError):
            return jsonify({"error": "Delivery fee must be a number."}), 400
        if val < 0 or val > 100:
            return jsonify({"error": "Delivery fee must be between ₹0 and ₹100."}), 400
        r.delivery_fee = val
    db.session.commit()
    return jsonify({"message": f"{r.name} updated.", "restaurant": _restaurant_admin_row(r)})


# ---------------------------------------------------------------------------
# Subscription plans
# ---------------------------------------------------------------------------
def _plan_row(plan):
    subs = StudentSubscription.query.filter_by(plan_id=plan.id).all()
    data = plan.to_dict()
    data.update({
        "active_subscribers": sum(1 for s in subs if s.is_valid()),
        "total_subscribers": len(subs),
        "revenue": sum(s.plan.price for s in subs),
    })
    return data


def _validate_plan_payload(data, partial=False):
    fields = {}
    if not partial or "name" in data:
        name = (data.get("name") or "").strip()
        if len(name) < 2 or len(name) > 40:
            return None, "Plan name must be between 2 and 40 characters."
        fields["name"] = name
    int_rules = {
        "price": (1, 5000, "Price"), "duration_days": (1, 365, "Duration"), "discount_percent": (0, 30, "Discount"),
        "free_delivery_min": (0, 1000, "Free delivery threshold"), "reward_multiplier": (1, 5, "Reward multiplier"),
        "sort_order": (-10, 100, "Sort order"),
    }
    for key, (lo, hi, label) in int_rules.items():
        if key in data:
            try:
                val = int(data.get(key))
            except (TypeError, ValueError):
                return None, f"{label} must be a number."
            if val < lo or val > hi:
                return None, f"{label} must be between {lo} and {hi}."
            fields[key] = val
    if "tagline" in data:
        fields["tagline"] = (data.get("tagline") or "").strip()[:180]
    if "features" in data:
        feats = data.get("features")
        if isinstance(feats, str):
            feats = [f.strip() for f in feats.splitlines() if f.strip()]
        feats = [str(f).strip()[:140] for f in (feats or []) if str(f).strip()]
        fields["features"] = json.dumps(feats[:10])
    if "is_popular" in data:
        fields["is_popular"] = bool(data.get("is_popular"))
    if "is_active" in data:
        fields["is_active"] = bool(data.get("is_active"))
    if "accent" in data:
        accent = data.get("accent") if data.get("accent") in ("green", "orange", "dark", "gold") else "orange"
        fields["accent"] = accent
    return fields, None


@admin_bp.get("/admin/plans")
@auth_required(roles=["admin"])
def list_admin_plans():
    plans = SubscriptionPlan.query.order_by(SubscriptionPlan.sort_order, SubscriptionPlan.price).all()
    return jsonify({"plans": [_plan_row(p) for p in plans]})


@admin_bp.post("/admin/plans")
@auth_required(roles=["admin"])
def create_plan():
    data = request.get_json(silent=True) or {}
    fields, err = _validate_plan_payload(data, partial=False)
    if err:
        return jsonify({"error": err}), 400
    for required in ("price", "duration_days"):
        if required not in fields:
            return jsonify({"error": "Price and duration are required."}), 400
    slug_base = re.sub(r"[^a-z0-9]+", "-", fields["name"].lower()).strip("-") or "plan"
    slug, n = slug_base, 2
    while SubscriptionPlan.query.filter_by(slug=slug).first():
        slug = f"{slug_base}-{n}"
        n += 1
    fields.setdefault("tagline", "")
    fields.setdefault("discount_percent", 5)
    fields.setdefault("free_delivery_min", 149)
    fields.setdefault("reward_multiplier", 1)
    fields.setdefault("features", "[]")
    fields.setdefault("is_popular", False)
    fields.setdefault("is_active", True)
    fields.setdefault("accent", "orange")
    fields.setdefault("sort_order", 10)
    if fields.get("is_popular"):
        SubscriptionPlan.query.update({"is_popular": False})
    plan = SubscriptionPlan(slug=slug, **fields)
    db.session.add(plan)
    db.session.commit()
    return jsonify({"message": f"Plan '{plan.name}' created.", "plan": _plan_row(plan)}), 201


@admin_bp.put("/admin/plans/<int:plan_id>")
@auth_required(roles=["admin"])
def update_plan(plan_id):
    plan = db.session.get(SubscriptionPlan, plan_id)
    if not plan:
        return jsonify({"error": "Plan not found."}), 404
    data = request.get_json(silent=True) or {}
    fields, err = _validate_plan_payload(data, partial=True)
    if err:
        return jsonify({"error": err}), 400
    if fields.get("is_popular"):
        SubscriptionPlan.query.filter(SubscriptionPlan.id != plan.id).update({"is_popular": False})
    for key, value in fields.items():
        setattr(plan, key, value)
    db.session.commit()
    return jsonify({"message": f"Plan '{plan.name}' updated.", "plan": _plan_row(plan)})


@admin_bp.delete("/admin/plans/<int:plan_id>")
@auth_required(roles=["admin"])
def archive_plan(plan_id):
    plan = db.session.get(SubscriptionPlan, plan_id)
    if not plan:
        return jsonify({"error": "Plan not found."}), 404
    active_count = StudentSubscription.query.filter(
        StudentSubscription.plan_id == plan.id, StudentSubscription.status == "active",
        StudentSubscription.expires_at > utcnow(),
    ).count()
    if active_count:
        plan.is_active = False
        db.session.commit()
        return jsonify({"message": f"{plan.name} has {active_count} active subscriber(s), so it was hidden from new signups instead of deleted.", "plan": _plan_row(plan)})
    plan.is_active = False
    db.session.commit()
    return jsonify({"message": f"{plan.name} archived.", "plan": _plan_row(plan)})


# ---------------------------------------------------------------------------
# Campaigns
# ---------------------------------------------------------------------------
def _campaign_row(deal):
    orders = Order.query.filter(Order.coupon_code == deal.code, Order.status != "cancelled").all()
    data = deal.to_dict()
    data.update({
        "usage_count": len(orders),
        "discount_given": sum(o.coupon_discount or 0 for o in orders),
        "gmv_influenced": sum(o.total for o in orders),
    })
    return data


def _validate_campaign(data, partial=False, existing=None):
    fields = {}
    if not partial or "title" in data:
        title = (data.get("title") or "").strip()
        if len(title) < 4 or len(title) > 100:
            return None, "Campaign title must be between 4 and 100 characters."
        fields["title"] = title
    if not partial or "code" in data:
        code = re.sub(r"[^A-Z0-9]", "", (data.get("code") or "").upper())
        if len(code) < 3 or len(code) > 20:
            return None, "Coupon code must be 3–20 letters/numbers."
        clash = Deal.query.filter(db.func.upper(Deal.code) == code).first()
        if clash and (not existing or clash.id != existing.id):
            return None, f"Coupon code {code} is already in use."
        fields["code"] = code
    if not partial or "discount_type" in data:
        dtype = data.get("discount_type") or "percent"
        if dtype not in ("percent", "flat"):
            return None, "Discount type must be percent or flat."
        fields["discount_type"] = dtype
    dtype = fields.get("discount_type") or (existing.discount_type if existing else "percent")
    if not partial or "discount_value" in data:
        try:
            value = int(data.get("discount_value"))
        except (TypeError, ValueError):
            return None, "Discount value must be a number."
        if dtype == "percent" and not (1 <= value <= 60):
            return None, "Percentage discount must be between 1% and 60%."
        if dtype == "flat" and not (5 <= value <= 500):
            return None, "Flat discount must be between ₹5 and ₹500."
        fields["discount_value"] = value
    for key, lo, hi, label in (
        ("min_order", 0, 5000, "Minimum order"), ("max_discount", 0, 1000, "Max discount"),
    ):
        if key in data:
            try:
                val = int(data.get(key))
            except (TypeError, ValueError):
                return None, f"{label} must be a number."
            if val < lo or val > hi:
                return None, f"{label} must be between {lo} and {hi}."
            fields[key] = val
    if "restaurant_id" in data:
        rid = data.get("restaurant_id")
        if rid in (None, "", "all"):
            fields["restaurant_id"] = None
        else:
            try:
                rid = int(rid)
            except (TypeError, ValueError):
                return None, "Invalid restaurant."
            if not db.session.get(Restaurant, rid):
                return None, "Selected restaurant does not exist."
            fields["restaurant_id"] = rid
    for key in ("subtitle", "description", "campus", "image", "badge", "gradient", "sponsor_name"):
        if key in data:
            fields[key] = (data.get(key) or "").strip()[:600]
    for key in ("is_active", "is_sponsored"):
        if key in data:
            fields[key] = bool(data.get(key))
    if "valid_days" in data:
        try:
            days = int(data.get("valid_days"))
        except (TypeError, ValueError):
            return None, "Validity must be a number."
        if days < 1 or days > 180:
            return None, "Validity must be between 1 and 180 days."
        fields["valid_until"] = utcnow() + timedelta(days=days)
    return fields, None


@admin_bp.get("/admin/campaigns")
@auth_required(roles=["admin"])
def list_campaigns():
    deals = Deal.query.order_by(Deal.created_at.desc(), Deal.id.desc()).all()
    return jsonify({"campaigns": [_campaign_row(d) for d in deals], "count": len(deals)})


@admin_bp.post("/admin/campaigns")
@auth_required(roles=["admin"])
def create_campaign():
    data = request.get_json(silent=True) or {}
    fields, err = _validate_campaign(data, partial=False)
    if err:
        return jsonify({"error": err}), 400
    if "valid_until" not in fields:
        fields["valid_until"] = utcnow() + timedelta(days=14)
    defaults = {
        "subtitle": "", "description": "", "campus": "All campuses", "image": "/images/mealprep.jpg",
        "badge": "Campus campaign", "gradient": "orange", "is_active": True, "is_sponsored": False,
        "sponsor_name": "", "min_order": 0, "max_discount": 100,
    }
    for key, val in defaults.items():
        fields.setdefault(key, val)
    deal = Deal(**fields)
    db.session.add(deal)
    db.session.commit()
    return jsonify({"message": f"Campaign '{deal.title}' created with code {deal.code}.", "campaign": _campaign_row(deal)}), 201


@admin_bp.put("/admin/campaigns/<int:campaign_id>")
@auth_required(roles=["admin"])
def update_campaign(campaign_id):
    deal = db.session.get(Deal, campaign_id)
    if not deal:
        return jsonify({"error": "Campaign not found."}), 404
    data = request.get_json(silent=True) or {}
    fields, err = _validate_campaign(data, partial=True, existing=deal)
    if err:
        return jsonify({"error": err}), 400
    for key, value in fields.items():
        setattr(deal, key, value)
    db.session.commit()
    return jsonify({"message": f"Campaign '{deal.title}' updated.", "campaign": _campaign_row(deal)})


@admin_bp.delete("/admin/campaigns/<int:campaign_id>")
@auth_required(roles=["admin"])
def delete_campaign(campaign_id):
    deal = db.session.get(Deal, campaign_id)
    if not deal:
        return jsonify({"error": "Campaign not found."}), 404
    name = deal.title
    db.session.delete(deal)
    db.session.commit()
    return jsonify({"message": f"Campaign '{name}' deleted."})


# ---------------------------------------------------------------------------
# Orders & transactions
# ---------------------------------------------------------------------------
@admin_bp.get("/admin/orders")
@auth_required(roles=["admin"])
def admin_orders():
    status = (request.args.get("status") or "all").lower()
    search = (request.args.get("search") or "").strip().lower()
    query = Order.query
    if status == "active":
        query = query.filter(Order.status.in_(["placed", "preparing", "out_for_delivery"]))
    elif status != "all":
        query = query.filter(Order.status == status)
    orders = query.order_by(Order.placed_at.desc()).limit(200).all()
    if search:
        orders = [o for o in orders if search in o.order_no.lower()
                  or (o.user and search in o.user.name.lower())
                  or (o.restaurant and search in o.restaurant.name.lower())]
    return jsonify({"orders": [_admin_order(o) for o in orders], "count": len(orders)})


@admin_bp.get("/admin/transactions")
@auth_required(roles=["admin"])
def admin_transactions():
    txn_type = (request.args.get("type") or "all").lower()
    items = _transactions()
    if txn_type in ("order", "subscription"):
        items = [t for t in items if t["type"] == txn_type]
    return jsonify({"transactions": items[:300], "count": len(items)})


@admin_bp.post("/admin/demo/reset")
@auth_required(roles=["admin"])
def reset_demo():
    seed_database()
    return jsonify({
        "message": "Demo data reset. Students, restaurants, orders, rewards and dashboards are back to their showcase state.",
        "redirect": "/admin",
    })
