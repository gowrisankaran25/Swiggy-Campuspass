"""Database models for Swiggy CampusPass (prototype).

All models live in this package and are imported through `models`.
"""
from datetime import datetime, timezone
import json

from extensions import db


def utcnow():
    """Naive UTC timestamp (consistent for SQLite storage)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(dt):
    if not dt:
        return None
    return dt.isoformat() + "Z"


def parse_json(value, fallback=None):
    if not value:
        return fallback if fallback is not None else []
    try:
        return json.loads(value)
    except (ValueError, TypeError):
        return fallback if fallback is not None else []


def csv_list(value):
    if not value:
        return []
    if isinstance(value, list):
        return value
    return [x.strip() for x in value.split(",") if x.strip()]


# ---------------------------------------------------------------------------
# Users & campus
# ---------------------------------------------------------------------------
class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="student")  # student | partner | admin
    phone = db.Column(db.String(20))
    avatar_color = db.Column(db.String(20), default="#FC8019")
    college = db.Column(db.String(160))
    campus = db.Column(db.String(160))
    city = db.Column(db.String(80), default="Chennai")
    student_id = db.Column(db.String(60))
    is_verified = db.Column(db.Boolean, default=False)
    verification_method = db.Column(db.String(30))
    verified_at = db.Column(db.DateTime)
    verification_code = db.Column(db.String(10))
    is_active = db.Column(db.Boolean, default=True)
    monthly_budget = db.Column(db.Integer, default=5000)
    diet_preference = db.Column(db.String(20), default="any")
    favorite_cuisines = db.Column(db.String(255), default="")
    allergies = db.Column(db.String(255), default="")
    reward_points = db.Column(db.Integer, default=0)
    lifetime_points = db.Column(db.Integer, default=0)
    referral_code = db.Column(db.String(20), unique=True)
    referred_by = db.Column(db.String(20))
    address = db.Column(db.String(255), default="")
    created_at = db.Column(db.DateTime, default=utcnow)

    restaurant = db.relationship("Restaurant", back_populates="owner", uselist=False)
    orders = db.relationship("Order", back_populates="user", lazy="dynamic")

    def tier(self):
        pts = self.lifetime_points or 0
        if pts >= 2200:
            return "Platinum"
        if pts >= 1200:
            return "Gold"
        if pts >= 500:
            return "Silver"
        return "Bronze"

    def initials(self):
        parts = [p for p in (self.name or "").split() if p]
        return "".join(p[0].upper() for p in parts[:2]) or "S"

    def to_dict(self, private=False):
        data = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "phone": self.phone,
            "avatar_color": self.avatar_color,
            "initials": self.initials(),
            "college": self.college,
            "campus": self.campus,
            "city": self.city,
            "student_id": self.student_id,
            "is_verified": self.is_verified,
            "verification_method": self.verification_method,
            "is_active": self.is_active,
            "monthly_budget": self.monthly_budget,
            "diet_preference": self.diet_preference,
            "favorite_cuisines": csv_list(self.favorite_cuisines),
            "allergies": self.allergies,
            "reward_points": self.reward_points,
            "lifetime_points": self.lifetime_points,
            "tier": self.tier(),
            "referral_code": self.referral_code,
            "address": self.address,
            "created_at": iso(self.created_at),
        }
        if private:
            data["email"] = self.email
        return data


# ---------------------------------------------------------------------------
# Restaurants & menu
# ---------------------------------------------------------------------------
class Restaurant(db.Model):
    __tablename__ = "restaurants"

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    name = db.Column(db.String(140), nullable=False)
    slug = db.Column(db.String(160), unique=True)
    cuisine = db.Column(db.String(180), nullable=False)
    description = db.Column(db.Text, default="")
    image = db.Column(db.String(255))
    cover_image = db.Column(db.String(255))
    rating = db.Column(db.Float, default=4.2)
    rating_count = db.Column(db.Integer, default=100)
    delivery_time = db.Column(db.Integer, default=30)
    distance = db.Column(db.Float, default=2.0)
    price_for_two = db.Column(db.Integer, default=300)
    area = db.Column(db.String(120), default="Guindy")
    campus = db.Column(db.String(160), default="Anna University, Guindy")
    city = db.Column(db.String(80), default="Chennai")
    is_veg = db.Column(db.Boolean, default=False)
    is_promo = db.Column(db.Boolean, default=False)
    is_active = db.Column(db.Boolean, default=True)
    is_approved = db.Column(db.Boolean, default=True)
    student_discount_percent = db.Column(db.Integer, default=10)
    delivery_fee = db.Column(db.Integer, default=29)
    tags = db.Column(db.String(255), default="")
    discount_text = db.Column(db.String(140), default="")
    opens_at = db.Column(db.String(10), default="08:00")
    closes_at = db.Column(db.String(10), default="23:30")
    created_at = db.Column(db.DateTime, default=utcnow)

    owner = db.relationship("User", back_populates="restaurant")
    menu_items = db.relationship("MenuItem", back_populates="restaurant", cascade="all, delete-orphan")
    deals = db.relationship("Deal", back_populates="restaurant", cascade="all, delete-orphan")
    orders = db.relationship("Order", back_populates="restaurant", lazy="dynamic")

    def to_dict(self, detail=False, active_pass=None):
        base = "/api/uploads"
        data = {
            "id": self.id,
            "owner_id": self.owner_id,
            "name": self.name,
            "slug": self.slug,
            "cuisine": self.cuisine,
            "cuisines": csv_list(self.cuisine),
            "description": self.description,
            "image": self.image,
            "cover_image": self.cover_image,
            "rating": round(self.rating or 0, 1),
            "rating_count": self.rating_count,
            "delivery_time": self.delivery_time,
            "distance": self.distance,
            "price_for_two": self.price_for_two,
            "area": self.area,
            "campus": self.campus,
            "city": self.city,
            "is_veg": self.is_veg,
            "is_promo": self.is_promo,
            "is_active": self.is_active,
            "is_approved": self.is_approved,
            "student_discount_percent": self.student_discount_percent,
            "delivery_fee": self.delivery_fee,
            "tags": csv_list(self.tags),
            "discount_text": self.discount_text,
            "opens_at": self.opens_at,
            "closes_at": self.closes_at,
        }
        if active_pass is not None:
            data["pass_extra_percent"] = active_pass.plan.discount_percent if active_pass else 0
        if detail:
            data["menu"] = [item.to_dict() for item in self.menu_items]
            data["deals"] = [d.to_dict() for d in self.deals if d.is_active]
            data["owner"] = {"id": self.owner.id, "name": self.owner.name, "email": self.owner.email} if self.owner else None
        return data


class MenuItem(db.Model):
    __tablename__ = "menu_items"

    id = db.Column(db.Integer, primary_key=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id"), nullable=False)
    name = db.Column(db.String(140), nullable=False)
    description = db.Column(db.Text, default="")
    price = db.Column(db.Integer, nullable=False)
    mrp = db.Column(db.Integer)
    image = db.Column(db.String(255))
    category = db.Column(db.String(60), default="Recommended")
    is_veg = db.Column(db.Boolean, default=True)
    is_vegan = db.Column(db.Boolean, default=False)
    spice_level = db.Column(db.Integer, default=1)
    calories = db.Column(db.Integer, default=350)
    protein = db.Column(db.Integer, default=10)
    rating = db.Column(db.Float, default=4.3)
    is_bestseller = db.Column(db.Boolean, default=False)
    is_available = db.Column(db.Boolean, default=True)
    tags = db.Column(db.String(255), default="")
    meal_types = db.Column(db.String(120), default="lunch,dinner")
    created_at = db.Column(db.DateTime, default=utcnow)

    restaurant = db.relationship("Restaurant", back_populates="menu_items")

    def to_dict(self):
        return {
            "id": self.id,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "restaurant_rating": round(self.restaurant.rating, 1) if self.restaurant else None,
            "restaurant_delivery_time": self.restaurant.delivery_time if self.restaurant else None,
            "name": self.name,
            "description": self.description,
            "price": self.price,
            "mrp": self.mrp,
            "image": self.image,
            "category": self.category,
            "is_veg": self.is_veg,
            "is_vegan": self.is_vegan,
            "spice_level": self.spice_level,
            "calories": self.calories,
            "protein": self.protein,
            "rating": round(self.rating or 0, 1),
            "is_bestseller": self.is_bestseller,
            "is_available": self.is_available,
            "tags": csv_list(self.tags),
            "meal_types": csv_list(self.meal_types),
        }


# ---------------------------------------------------------------------------
# Deals / campaigns
# ---------------------------------------------------------------------------
class Deal(db.Model):
    __tablename__ = "deals"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(140), nullable=False)
    subtitle = db.Column(db.String(255), default="")
    description = db.Column(db.Text, default="")
    code = db.Column(db.String(40), unique=True, nullable=False)
    discount_type = db.Column(db.String(20), default="percent")  # percent | flat
    discount_value = db.Column(db.Integer, default=10)
    min_order = db.Column(db.Integer, default=149)
    max_discount = db.Column(db.Integer, default=100)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id"), nullable=True)
    campus = db.Column(db.String(160), default="All campuses")
    image = db.Column(db.String(255))
    badge = db.Column(db.String(60), default="Student deal")
    gradient = db.Column(db.String(80), default="orange")
    valid_until = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)
    is_sponsored = db.Column(db.Boolean, default=False)
    sponsor_name = db.Column(db.String(120))
    created_at = db.Column(db.DateTime, default=utcnow)

    restaurant = db.relationship("Restaurant", back_populates="deals")

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "subtitle": self.subtitle,
            "description": self.description,
            "code": self.code,
            "discount_type": self.discount_type,
            "discount_value": self.discount_value,
            "min_order": self.min_order,
            "max_discount": self.max_discount,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "campus": self.campus,
            "image": self.image,
            "badge": self.badge,
            "gradient": self.gradient,
            "valid_until": iso(self.valid_until),
            "is_active": self.is_active,
            "is_sponsored": self.is_sponsored,
            "sponsor_name": self.sponsor_name,
            "created_at": iso(self.created_at),
        }


# ---------------------------------------------------------------------------
# Subscriptions
# ---------------------------------------------------------------------------
class SubscriptionPlan(db.Model):
    __tablename__ = "subscription_plans"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False)
    slug = db.Column(db.String(80), unique=True)
    tagline = db.Column(db.String(180), default="")
    price = db.Column(db.Integer, nullable=False)
    duration_days = db.Column(db.Integer, default=30)
    discount_percent = db.Column(db.Integer, default=10)
    free_delivery_min = db.Column(db.Integer, default=149)  # order value above which delivery is free
    reward_multiplier = db.Column(db.Integer, default=1)
    features = db.Column(db.Text, default="[]")
    is_popular = db.Column(db.Boolean, default=False)
    is_active = db.Column(db.Boolean, default=True)
    accent = db.Column(db.String(30), default="orange")
    sort_order = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "tagline": self.tagline,
            "price": self.price,
            "duration_days": self.duration_days,
            "discount_percent": self.discount_percent,
            "free_delivery_min": self.free_delivery_min,
            "reward_multiplier": self.reward_multiplier,
            "features": parse_json(self.features, []),
            "is_popular": self.is_popular,
            "is_active": self.is_active,
            "accent": self.accent,
            "sort_order": self.sort_order,
        }


class StudentSubscription(db.Model):
    __tablename__ = "student_subscriptions"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    plan_id = db.Column(db.Integer, db.ForeignKey("subscription_plans.id"), nullable=False)
    status = db.Column(db.String(20), default="active")  # active | expired | cancelled
    started_at = db.Column(db.DateTime, default=utcnow)
    expires_at = db.Column(db.DateTime)
    orders_used = db.Column(db.Integer, default=0)
    savings_total = db.Column(db.Integer, default=0)
    auto_renew = db.Column(db.Boolean, default=True)
    payment_method = db.Column(db.String(30), default="UPI sandbox")
    payment_ref = db.Column(db.String(40))

    user = db.relationship("User", backref=db.backref("subscriptions", lazy="dynamic"))
    plan = db.relationship("SubscriptionPlan")

    def is_valid(self):
        return self.status == "active" and self.expires_at and self.expires_at > utcnow()

    def to_dict(self):
        valid = self.is_valid()
        days_left = max(0, (self.expires_at - utcnow()).days) if self.expires_at else 0
        total_days = max(1, self.plan.duration_days if self.plan else 30)
        return {
            "id": self.id,
            "status": "active" if valid else ("expired" if self.status == "active" else self.status),
            "started_at": iso(self.started_at),
            "expires_at": iso(self.expires_at),
            "days_left": days_left,
            "total_days": total_days,
            "progress_percent": min(100, round(((total_days - days_left) / total_days) * 100)),
            "orders_used": self.orders_used,
            "savings_total": self.savings_total,
            "auto_renew": self.auto_renew,
            "payment_method": self.payment_method,
            "payment_ref": self.payment_ref,
            "plan": self.plan.to_dict() if self.plan else None,
        }


# ---------------------------------------------------------------------------
# Orders
# ---------------------------------------------------------------------------
class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.Integer, primary_key=True)
    order_no = db.Column(db.String(30), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id"), nullable=False)
    status = db.Column(db.String(30), default="placed")
    subtotal = db.Column(db.Integer, default=0)
    offer_discount = db.Column(db.Integer, default=0)
    pass_discount = db.Column(db.Integer, default=0)
    coupon_discount = db.Column(db.Integer, default=0)
    reward_discount = db.Column(db.Integer, default=0)
    delivery_fee = db.Column(db.Integer, default=0)
    delivery_fee_original = db.Column(db.Integer, default=0)
    tax = db.Column(db.Integer, default=0)
    platform_fee = db.Column(db.Integer, default=0)
    total = db.Column(db.Integer, default=0)
    savings = db.Column(db.Integer, default=0)
    coupon_code = db.Column(db.String(40))
    payment_method = db.Column(db.String(40), default="UPI sandbox")
    payment_status = db.Column(db.String(20), default="paid")
    address = db.Column(db.String(255))
    campus = db.Column(db.String(160))
    placed_at = db.Column(db.DateTime, default=utcnow)
    eta_minutes = db.Column(db.Integer, default=30)
    delivered_at = db.Column(db.DateTime)
    group_order_id = db.Column(db.Integer, db.ForeignKey("group_orders.id"), nullable=True)
    special_instructions = db.Column(db.String(255))
    points_earned = db.Column(db.Integer, default=0)
    rating = db.Column(db.Integer)

    user = db.relationship("User", back_populates="orders")
    restaurant = db.relationship("Restaurant", back_populates="orders")
    items = db.relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

    def to_dict(self, detail=False):
        data = {
            "id": self.id,
            "order_no": self.order_no,
            "user_id": self.user_id,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "restaurant_image": self.restaurant.image if self.restaurant else None,
            "restaurant_area": self.restaurant.area if self.restaurant else None,
            "status": self.status,
            "subtotal": self.subtotal,
            "offer_discount": self.offer_discount,
            "pass_discount": self.pass_discount,
            "coupon_discount": self.coupon_discount,
            "reward_discount": self.reward_discount,
            "delivery_fee": self.delivery_fee,
            "delivery_fee_original": self.delivery_fee_original,
            "tax": self.tax,
            "platform_fee": self.platform_fee,
            "total": self.total,
            "savings": self.savings,
            "coupon_code": self.coupon_code,
            "payment_method": self.payment_method,
            "payment_status": self.payment_status,
            "address": self.address,
            "campus": self.campus,
            "placed_at": iso(self.placed_at),
            "eta_minutes": self.eta_minutes,
            "delivered_at": iso(self.delivered_at),
            "group_order_id": self.group_order_id,
            "special_instructions": self.special_instructions,
            "points_earned": self.points_earned,
            "rating": self.rating,
            "item_count": sum(i.qty for i in self.items) if self.items is not None else 0,
            "items_summary": ", ".join(f"{i.name} × {i.qty}" for i in self.items[:3]) if self.items else "",
            "items": [i.to_dict() for i in self.items],
        }
        return data


class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False)
    menu_item_id = db.Column(db.Integer, db.ForeignKey("menu_items.id"), nullable=True)
    name = db.Column(db.String(140), nullable=False)
    price = db.Column(db.Integer, nullable=False)
    qty = db.Column(db.Integer, default=1)
    image = db.Column(db.String(255))
    is_veg = db.Column(db.Boolean, default=True)

    order = db.relationship("Order", back_populates="items")

    def to_dict(self):
        return {
            "id": self.id,
            "menu_item_id": self.menu_item_id,
            "name": self.name,
            "price": self.price,
            "qty": self.qty,
            "image": self.image,
            "is_veg": self.is_veg,
        }


# ---------------------------------------------------------------------------
# Group ordering
# ---------------------------------------------------------------------------
class GroupOrder(db.Model):
    __tablename__ = "group_orders"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(10), unique=True, nullable=False, index=True)
    title = db.Column(db.String(140), nullable=False)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id"), nullable=False)
    campus = db.Column(db.String(160))
    max_members = db.Column(db.Integer, default=5)
    status = db.Column(db.String(20), default="open")  # open | ordered | cancelled | expired
    expires_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=utcnow)
    ordered_at = db.Column(db.DateTime)
    expire_after_minutes = db.Column(db.Integer, default=60)

    owner = db.relationship("User", foreign_keys=[owner_id])
    restaurant = db.relationship("Restaurant")
    members = db.relationship("GroupMember", back_populates="group", cascade="all, delete-orphan", order_by="GroupMember.id")
    items = db.relationship("GroupItem", back_populates="group", cascade="all, delete-orphan", order_by="GroupItem.id")

    def is_expired(self):
        return bool(self.expires_at and self.expires_at < utcnow())

    def effective_status(self):
        if self.status == "open" and self.is_expired():
            return "expired"
        return self.status

    def to_dict_base(self):
        restaurant = self.restaurant
        owner = self.owner
        return {
            "id": self.id,
            "code": self.code,
            "title": self.title,
            "owner_id": self.owner_id,
            "owner_name": owner.name if owner else "Student",
            "owner_initials": owner.initials() if owner else "S",
            "owner_color": owner.avatar_color if owner else "#FC8019",
            "restaurant_id": self.restaurant_id,
            "restaurant_name": restaurant.name if restaurant else "",
            "restaurant_image": restaurant.image if restaurant else None,
            "restaurant_area": restaurant.area if restaurant else "",
            "restaurant_rating": round(restaurant.rating, 1) if restaurant else None,
            "restaurant_delivery_time": restaurant.delivery_time if restaurant else None,
            "campus": self.campus,
            "max_members": self.max_members,
            "status": self.effective_status(),
            "expires_at": iso(self.expires_at),
            "expire_after_minutes": self.expire_after_minutes,
            "created_at": iso(self.created_at),
            "ordered_at": iso(self.ordered_at),
            "member_count": len(self.members),
            "members": [m.to_dict() for m in self.members],
            "items": [i.to_dict() for i in self.items],
        }


class GroupMember(db.Model):
    __tablename__ = "group_members"

    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.Integer, db.ForeignKey("group_orders.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    guest_name = db.Column(db.String(120))
    avatar_color = db.Column(db.String(20), default="#FC8019")
    is_owner = db.Column(db.Boolean, default=False)
    is_demo = db.Column(db.Boolean, default=False)
    paid = db.Column(db.Boolean, default=False)
    amount_due = db.Column(db.Integer, default=0)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=True)
    joined_at = db.Column(db.DateTime, default=utcnow)

    group = db.relationship("GroupOrder", back_populates="members")
    user = db.relationship("User")
    items = db.relationship("GroupItem", back_populates="member", cascade="all, delete-orphan", order_by="GroupItem.id")

    def display_name(self):
        return self.user.name if self.user else (self.guest_name or "Campus friend")

    def initials(self):
        name = self.display_name()
        parts = [p for p in name.split() if p]
        return "".join(p[0].upper() for p in parts[:2]) or "F"

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.display_name(),
            "email": self.user.email if self.user else None,
            "initials": self.initials(),
            "avatar_color": self.avatar_color,
            "is_owner": self.is_owner,
            "is_demo": self.is_demo,
            "paid": self.paid,
            "amount_due": self.amount_due,
            "order_id": self.order_id,
            "is_me": False,
            "subtotal": sum(i.price * i.qty for i in self.items),
            "item_count": sum(i.qty for i in self.items),
            "items": [i.to_dict() for i in self.items],
        }


class GroupItem(db.Model):
    __tablename__ = "group_items"

    id = db.Column(db.Integer, primary_key=True)
    group_id = db.Column(db.Integer, db.ForeignKey("group_orders.id"), nullable=False)
    member_id = db.Column(db.Integer, db.ForeignKey("group_members.id"), nullable=False)
    menu_item_id = db.Column(db.Integer, db.ForeignKey("menu_items.id"), nullable=False)
    name = db.Column(db.String(140), nullable=False)
    price = db.Column(db.Integer, nullable=False)
    qty = db.Column(db.Integer, default=1)
    image = db.Column(db.String(255))
    is_veg = db.Column(db.Boolean, default=True)
    added_at = db.Column(db.DateTime, default=utcnow)

    group = db.relationship("GroupOrder", back_populates="items")
    member = db.relationship("GroupMember", back_populates="items")
    menu_item = db.relationship("MenuItem")

    def to_dict(self):
        return {
            "id": self.id,
            "member_id": self.member_id,
            "menu_item_id": self.menu_item_id,
            "name": self.name,
            "price": self.price,
            "qty": self.qty,
            "image": self.image,
            "is_veg": self.is_veg,
            "line_total": self.price * self.qty,
        }


# ---------------------------------------------------------------------------
# Rewards
# ---------------------------------------------------------------------------
class RewardTransaction(db.Model):
    __tablename__ = "reward_transactions"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    points = db.Column(db.Integer, nullable=False)  # positive = earned, negative = redeemed
    type = db.Column(db.String(30), default="order")
    title = db.Column(db.String(180), nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    user = db.relationship("User", backref=db.backref("reward_transactions", lazy="dynamic"))

    def to_dict(self):
        return {
            "id": self.id,
            "points": self.points,
            "type": self.type,
            "title": self.title,
            "created_at": iso(self.created_at),
        }


class Challenge(db.Model):
    __tablename__ = "challenges"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(140), nullable=False)
    description = db.Column(db.String(255), default="")
    type = db.Column(db.String(20), default="daily")  # daily | weekly
    target = db.Column(db.Integer, default=1)
    reward_points = db.Column(db.Integer, default=30)
    metric = db.Column(db.String(30), default="orders")  # orders | veg | group | budget_lunch | explore | breakfast | points
    icon = db.Column(db.String(30), default="flame")
    is_active = db.Column(db.Boolean, default=True)
    sort_order = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "type": self.type,
            "target": self.target,
            "reward_points": self.reward_points,
            "metric": self.metric,
            "icon": self.icon,
        }


class ChallengeClaim(db.Model):
    __tablename__ = "challenge_claims"
    __table_args__ = (db.UniqueConstraint("user_id", "challenge_id", "period_key", name="uq_claim_period"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    challenge_id = db.Column(db.Integer, db.ForeignKey("challenges.id"), nullable=False)
    period_key = db.Column(db.String(20), nullable=False)
    claimed_at = db.Column(db.DateTime, default=utcnow)

    challenge = db.relationship("Challenge")


class RewardRedemption(db.Model):
    __tablename__ = "reward_redemptions"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    reward_id = db.Column(db.String(40), nullable=False)
    title = db.Column(db.String(140), nullable=False)
    points_cost = db.Column(db.Integer, nullable=False)
    code = db.Column(db.String(40), unique=True, nullable=False)
    discount_value = db.Column(db.Integer, default=0)
    min_order = db.Column(db.Integer, default=0)
    is_used = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)
    used_at = db.Column(db.DateTime)

    user = db.relationship("User", backref=db.backref("reward_redemptions", lazy="dynamic"))

    def to_dict(self):
        return {
            "id": self.id,
            "reward_id": self.reward_id,
            "title": self.title,
            "points_cost": self.points_cost,
            "code": self.code,
            "discount_value": self.discount_value,
            "min_order": self.min_order,
            "is_used": self.is_used,
            "created_at": iso(self.created_at),
            "used_at": iso(self.used_at),
        }


class Referral(db.Model):
    __tablename__ = "referrals"

    id = db.Column(db.Integer, primary_key=True)
    referrer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    referee_name = db.Column(db.String(120))
    referee_email = db.Column(db.String(160))
    status = db.Column(db.String(20), default="pending")  # pending | joined
    reward_points = db.Column(db.Integer, default=100)
    created_at = db.Column(db.DateTime, default=utcnow)
    joined_at = db.Column(db.DateTime)

    referrer = db.relationship("User", foreign_keys=[referrer_id])

    def to_dict(self):
        return {
            "id": self.id,
            "referee_name": self.referee_name,
            "referee_email": self.referee_email,
            "status": self.status,
            "reward_points": self.reward_points,
            "created_at": iso(self.created_at),
            "joined_at": iso(self.joined_at),
        }


class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    title = db.Column(db.String(140), nullable=False)
    body = db.Column(db.String(255), default="")
    icon = db.Column(db.String(30), default="bell")
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "body": self.body,
            "icon": self.icon,
            "is_read": self.is_read,
            "created_at": iso(self.created_at),
        }
