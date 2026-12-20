"""Restaurant Partner Dashboard APIs: menu, offers, orders and analytics."""
import calendar
from datetime import datetime, timedelta
import random
import re

from flask import Blueprint, g, jsonify, request

from extensions import db
from models import Deal, MenuItem, Order, OrderItem, Notification, utcnow
from services.auth import auth_required

partner_bp = Blueprint("partner", __name__)

STATUS_FLOW = {
    "placed": ["preparing", "cancelled"],
    "preparing": ["out_for_delivery", "cancelled"],
    "out_for_delivery": ["delivered"],
    "delivered": [],
    "cancelled": [],
}
STATUS_LABELS = {
    "placed": "New order", "preparing": "Preparing", "out_for_delivery": "Out for delivery",
    "delivered": "Delivered", "cancelled": "Cancelled",
}
DEFAULT_FOOD_IMAGE = "/images/mealprep.jpg"


def _my_restaurant():
    return g.user.restaurant


def _require_restaurant():
    restaurant = _my_restaurant()
    if not restaurant:
        return None, (jsonify({"error": "No restaurant is linked to this partner account."}), 404)
    return restaurant, None


def _partner_order(order):
    data = order.to_dict(detail=True)
    user = order.user
    data["customer"] = {
        "name": user.name if user else "Student",
        "initials": user.initials() if user else "S",
        "email": user.email if user else None,
        "phone": user.phone if user else None,
        "college": user.college if user else None,
        "campus": user.campus if user else None,
        "avatar_color": user.avatar_color if user else "#FC8019",
    }
    data["status_label"] = STATUS_LABELS.get(order.status, order.status)
    data["next_statuses"] = STATUS_FLOW.get(order.status, [])
    return data


@partner_bp.get("/partner/dashboard")
@auth_required(roles=["partner"])
def partner_dashboard():
    restaurant, err = _require_restaurant()
    if err:
        return err
    now = utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = datetime(now.year, now.month, 1)
    week_start = today_start - timedelta(days=6)

    orders = Order.query.filter_by(restaurant_id=restaurant.id).order_by(Order.placed_at.desc()).all()
    valid = [o for o in orders if o.status != "cancelled"]
    today_orders = [o for o in valid if o.placed_at >= today_start]
    month_orders = [o for o in valid if o.placed_at >= month_start]
    month_revenue = sum(o.total for o in month_orders)
    month_offer_funded = sum(o.offer_discount or 0 for o in month_orders)
    pending = [o for o in valid if o.status in ("placed", "preparing", "out_for_delivery")]

    customers = {}
    for o in valid:
        customers[o.user_id] = customers.get(o.user_id, 0) + 1
    repeat_rate = round(sum(1 for c in customers.values() if c > 1) * 100 / max(1, len(customers)))

    # 7-day revenue trend
    trend = []
    for i in range(6, -1, -1):
        day = today_start - timedelta(days=i)
        bucket = [o for o in valid if o.placed_at.date() == day.date()]
        trend.append({
            "label": calendar.day_abbr[day.weekday()],
            "date": day.strftime("%d %b"),
            "revenue": sum(o.total for o in bucket),
            "orders": len(bucket),
        })

    # Top selling items (all time, valid orders)
    item_agg = {}
    order_ids = [o.id for o in valid]
    if order_ids:
        rows = OrderItem.query.filter(OrderItem.order_id.in_(order_ids)).all()
        for it in rows:
            agg = item_agg.setdefault(it.name, {"name": it.name, "image": it.image, "qty": 0, "revenue": 0})
            agg["qty"] += it.qty
            agg["revenue"] += it.price * it.qty
    top_items = sorted(item_agg.values(), key=lambda x: x["qty"], reverse=True)[:5]

    offers = Deal.query.filter_by(restaurant_id=restaurant.id).order_by(Deal.created_at.desc()).all()
    menu = sorted(restaurant.menu_items, key=lambda i: (i.category, -int(i.is_bestseller), i.name))
    unread = Notification.query.filter_by(user_id=g.user.id, is_read=False).count()

    return jsonify({
        "restaurant": {
            **restaurant.to_dict(detail=True),
            "menu": None,
            "deals": None,
        },
        "stats": {
            "today_orders": len(today_orders),
            "today_revenue": sum(o.total for o in today_orders),
            "month_orders": len(month_orders),
            "month_revenue": month_revenue,
            "total_orders": len(valid),
            "avg_order_value": round(month_revenue / len(month_orders)) if month_orders else 0,
            "pending_orders": len(pending),
            "new_orders": sum(1 for o in valid if o.status == "placed"),
            "rating": round(restaurant.rating, 1),
            "rating_count": restaurant.rating_count,
            "menu_count": len(menu),
            "available_items": sum(1 for i in menu if i.is_available),
            "active_offers": sum(1 for d in offers if d.is_active and (not d.valid_until or d.valid_until > now)),
            "month_offer_funded": month_offer_funded,
            "repeat_customer_rate": repeat_rate,
            "month_customers": len({o.user_id for o in month_orders}),
        },
        "revenue_trend": trend,
        "top_items": top_items,
        "recent_orders": [_partner_order(o) for o in orders[:6]],
        "menu": [i.to_dict() for i in menu],
        "offers": [d.to_dict() for d in offers],
        "unread_notifications": unread,
    })


@partner_bp.get("/partner/orders")
@auth_required(roles=["partner"])
def partner_orders():
    restaurant, err = _require_restaurant()
    if err:
        return err
    status = (request.args.get("status") or "all").lower()
    query = Order.query.filter_by(restaurant_id=restaurant.id)
    if status == "active":
        query = query.filter(Order.status.in_(["placed", "preparing", "out_for_delivery"]))
    elif status != "all":
        query = query.filter(Order.status == status)
    orders = query.order_by(Order.placed_at.desc()).limit(80).all()
    return jsonify({"orders": [_partner_order(o) for o in orders]})


@partner_bp.put("/partner/orders/<int:order_id>/status")
@auth_required(roles=["partner"])
def update_order_status(order_id):
    restaurant, err = _require_restaurant()
    if err:
        return err
    order = db.session.get(Order, order_id)
    if not order or order.restaurant_id != restaurant.id:
        return jsonify({"error": "Order not found."}), 404
    data = request.get_json(silent=True) or {}
    new_status = data.get("status")
    allowed = STATUS_FLOW.get(order.status, [])
    if new_status not in allowed:
        return jsonify({"error": f"Can't move an order from '{order.status}' to '{new_status}'."}), 400
    order.status = new_status
    if new_status == "delivered":
        order.delivered_at = utcnow()
    elif new_status == "cancelled":
        order.payment_status = "refunded"
    labels = {"preparing": "is being prepared 👨‍🍳", "out_for_delivery": "is on its way 🛵", "delivered": "was delivered. Enjoy! 🎉", "cancelled": "was cancelled."}
    db.session.add(Notification(
        user_id=order.user_id, title=f"Order {order.order_no} update",
        body=f"Your order from {restaurant.name} {labels.get(new_status, new_status)}",
        icon="truck" if new_status == "out_for_delivery" else "package",
    ))
    db.session.commit()
    return jsonify({"message": f"Order marked as {STATUS_LABELS.get(new_status, new_status)}.", "order": _partner_order(order)})


# ---------------------------------------------------------------------------
# Menu management
# ---------------------------------------------------------------------------
def _clean_tags(tags):
    if isinstance(tags, list):
        return ",".join(str(t).strip() for t in tags if str(t).strip())[:250]
    return ",".join(t.strip() for t in str(tags or "").split(",") if t.strip())[:250]


def _clean_meals(meals):
    if isinstance(meals, list):
        return ",".join(str(m).strip() for m in meals if str(m).strip())
    return ",".join(m.strip() for m in str(meals or "lunch,dinner").split(",") if m.strip())


def _int_field(data, key, default, lo, hi, label):
    val = data.get(key, default)
    try:
        val = int(val)
    except (TypeError, ValueError):
        raise ValueError(f"{label} must be a whole number.")
    if val < lo or val > hi:
        raise ValueError(f"{label} must be between {lo} and {hi}.")
    return val


@partner_bp.post("/partner/menu")
@auth_required(roles=["partner"])
def create_menu_item():
    restaurant, err = _require_restaurant()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if len(name) < 2 or len(name) > 100:
        return jsonify({"error": "Item name must be between 2 and 100 characters.", "fields": {"name": "2–100 characters."}}), 400
    try:
        price = _int_field(data, "price", None, 20, 3000, "Price")
        mrp = _int_field(data, "mrp", price, 20, 4000, "MRP") if data.get("mrp") not in (None, "") else price
        calories = _int_field(data, "calories", 350, 50, 2000, "Calories")
        protein = _int_field(data, "protein", 10, 0, 120, "Protein")
        spice = _int_field(data, "spice_level", 1, 0, 3, "Spice level")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    if mrp < price:
        mrp = price
    item = MenuItem(
        restaurant_id=restaurant.id, name=name,
        description=(data.get("description") or "").strip()[:500] or "Freshly made at " + restaurant.name + ".",
        price=price, mrp=mrp, image=(data.get("image") or DEFAULT_FOOD_IMAGE).strip(),
        category=(data.get("category") or "Recommended").strip()[:50],
        is_veg=bool(data.get("is_veg", True)), is_vegan=bool(data.get("is_vegan", False)),
        spice_level=spice, calories=calories, protein=protein, rating=round(float(data.get("rating") or 4.3), 1),
        is_bestseller=bool(data.get("is_bestseller", False)), is_available=bool(data.get("is_available", True)),
        tags=_clean_tags(data.get("tags")), meal_types=_clean_meals(data.get("meal_types")),
    )
    db.session.add(item)
    db.session.commit()
    return jsonify({"message": f"{item.name} added to your menu.", "item": item.to_dict()}), 201


@partner_bp.put("/partner/menu/<int:item_id>")
@auth_required(roles=["partner"])
def update_menu_item(item_id):
    restaurant, err = _require_restaurant()
    if err:
        return err
    item = db.session.get(MenuItem, item_id)
    if not item or item.restaurant_id != restaurant.id:
        return jsonify({"error": "Menu item not found."}), 404
    data = request.get_json(silent=True) or {}
    try:
        if "name" in data:
            name = (data.get("name") or "").strip()
            if len(name) < 2:
                return jsonify({"error": "Item name is too short.", "fields": {"name": "Too short."}}), 400
            item.name = name[:100]
        if "description" in data:
            item.description = (data.get("description") or "").strip()[:500]
        if "price" in data:
            item.price = _int_field(data, "price", item.price, 20, 3000, "Price")
        if "mrp" in data and data.get("mrp") not in (None, ""):
            item.mrp = _int_field(data, "mrp", item.mrp, 20, 4000, "MRP")
        if item.mrp is not None and item.mrp < item.price:
            item.mrp = item.price
        if "image" in data and (data.get("image") or "").strip():
            item.image = data["image"].strip()
        if "category" in data:
            item.category = (data.get("category") or "Recommended").strip()[:50] or "Recommended"
        if "calories" in data:
            item.calories = _int_field(data, "calories", item.calories, 50, 2000, "Calories")
        if "protein" in data:
            item.protein = _int_field(data, "protein", item.protein, 0, 120, "Protein")
        if "spice_level" in data:
            item.spice_level = _int_field(data, "spice_level", item.spice_level, 0, 3, "Spice level")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    for key in ("is_veg", "is_vegan", "is_bestseller", "is_available"):
        if key in data:
            setattr(item, key, bool(data.get(key)))
    if "tags" in data:
        item.tags = _clean_tags(data.get("tags"))
    if "meal_types" in data:
        item.meal_types = _clean_meals(data.get("meal_types"))
    db.session.commit()
    return jsonify({"message": f"{item.name} updated.", "item": item.to_dict()})


@partner_bp.delete("/partner/menu/<int:item_id>")
@auth_required(roles=["partner"])
def delete_menu_item(item_id):
    restaurant, err = _require_restaurant()
    if err:
        return err
    item = db.session.get(MenuItem, item_id)
    if not item or item.restaurant_id != restaurant.id:
        return jsonify({"error": "Menu item not found."}), 404
    # Soft-remove: existing orders keep their snapshot, and the item is hidden from students.
    item.is_available = False
    db.session.commit()
    return jsonify({"message": f"{item.name} is now hidden from students. Re-enable it anytime from the menu list.", "item": item.to_dict()})


# ---------------------------------------------------------------------------
# Partner offers
# ---------------------------------------------------------------------------
def _generate_offer_code(title, discount_type, value):
    letters = re.sub(r"[^A-Z]", "", (title or "OFFER").upper())
    letters = letters[:5] or "CAMPUS"
    if discount_type == "flat":
        letters = letters[:4] or "FLAT"
    for _ in range(40):
        code = f"{letters}{value}{random.randint(10, 99)}"
        if not Deal.query.filter(db.func.upper(Deal.code) == code).first():
            return code
    return "PARTNER" + str(random.randint(1000, 9999))


@partner_bp.post("/partner/offers")
@auth_required(roles=["partner"])
def create_offer():
    restaurant, err = _require_restaurant()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if len(title) < 4 or len(title) > 90:
        return jsonify({"error": "Offer title must be between 4 and 90 characters.", "fields": {"title": "4–90 characters."}}), 400
    discount_type = data.get("discount_type") or "percent"
    if discount_type not in ("percent", "flat"):
        return jsonify({"error": "Discount type must be percent or flat."}), 400
    try:
        value = int(data.get("discount_value"))
        min_order = int(data.get("min_order") or 0)
        max_discount = int(data.get("max_discount") or (100 if discount_type == "percent" else value))
        valid_days = int(data.get("valid_days") or 14)
    except (TypeError, ValueError):
        return jsonify({"error": "Discount, minimum order and validity must be numbers."}), 400
    if discount_type == "percent" and not (5 <= value <= 40):
        return jsonify({"error": "Percentage discount must be between 5% and 40%.", "fields": {"discount_value": "5–40%."}}), 400
    if discount_type == "flat" and not (10 <= value <= 300):
        return jsonify({"error": "Flat discount must be between ₹10 and ₹300.", "fields": {"discount_value": "₹10–₹300."}}), 400
    if not (0 <= min_order <= 5000):
        return jsonify({"error": "Minimum order must be between ₹0 and ₹5,000."}), 400
    if valid_days < 1 or valid_days > 60:
        return jsonify({"error": "Validity must be between 1 and 60 days."}), 400
    now = utcnow()
    deal = Deal(
        title=title, subtitle=(data.get("subtitle") or "").strip()[:200] or f"{value}{'%' if discount_type == 'percent' else ' off'} on orders above ₹{min_order}",
        description=(data.get("description") or "").strip()[:600] or f"Exclusive student offer from {restaurant.name}.",
        code=_generate_offer_code(title, discount_type, value), discount_type=discount_type, discount_value=value,
        min_order=min_order, max_discount=max_discount, restaurant_id=restaurant.id, campus=restaurant.campus,
        image=restaurant.image, badge="Partner offer", gradient="orange", valid_until=now + timedelta(days=valid_days),
        is_active=True, created_at=now,
    )
    db.session.add(deal)
    db.session.commit()
    return jsonify({"message": f"Offer '{deal.title}' is live with code {deal.code}.", "offer": deal.to_dict()}), 201


@partner_bp.put("/partner/offers/<int:offer_id>")
@auth_required(roles=["partner"])
def update_offer(offer_id):
    restaurant, err = _require_restaurant()
    if err:
        return err
    deal = db.session.get(Deal, offer_id)
    if not deal or deal.restaurant_id != restaurant.id:
        return jsonify({"error": "Offer not found."}), 404
    data = request.get_json(silent=True) or {}
    if "is_active" in data:
        deal.is_active = bool(data.get("is_active"))
    if "title" in data:
        title = (data.get("title") or "").strip()
        if len(title) < 4:
            return jsonify({"error": "Offer title is too short."}), 400
        deal.title = title[:90]
    for key in ("subtitle", "description"):
        if key in data:
            setattr(deal, key, (data.get(key) or "").strip()[:600])
    if "discount_value" in data:
        try:
            value = int(data.get("discount_value"))
        except (TypeError, ValueError):
            return jsonify({"error": "Discount must be a number."}), 400
        if deal.discount_type == "percent" and not (5 <= value <= 40):
            return jsonify({"error": "Percentage discount must be between 5% and 40%."}), 400
        if deal.discount_type == "flat" and not (10 <= value <= 300):
            return jsonify({"error": "Flat discount must be between ₹10 and ₹300."}), 400
        deal.discount_value = value
    for key in ("min_order", "max_discount"):
        if key in data:
            try:
                setattr(deal, key, max(0, int(data.get(key))))
            except (TypeError, ValueError):
                return jsonify({"error": f"{key} must be a number."}), 400
    if "valid_days" in data:
        try:
            days = int(data.get("valid_days"))
        except (TypeError, ValueError):
            return jsonify({"error": "Validity must be a number."}), 400
        deal.valid_until = utcnow() + timedelta(days=max(1, min(60, days)))
    db.session.commit()
    return jsonify({"message": "Offer updated.", "offer": deal.to_dict()})


@partner_bp.delete("/partner/offers/<int:offer_id>")
@auth_required(roles=["partner"])
def delete_offer(offer_id):
    restaurant, err = _require_restaurant()
    if err:
        return err
    deal = db.session.get(Deal, offer_id)
    if not deal or deal.restaurant_id != restaurant.id:
        return jsonify({"error": "Offer not found."}), 404
    db.session.delete(deal)
    db.session.commit()
    return jsonify({"message": "Offer removed."})
