"""Restaurant discovery, details and campus deals."""
from flask import Blueprint, jsonify, request
from sqlalchemy import or_

from extensions import db
from models import Deal, MenuItem, Restaurant, utcnow
from services.auth import active_subscription_for, optional_user

restaurants_bp = Blueprint("restaurants", __name__)


def _pass_for_optional_user():
    user = optional_user()
    if user and user.role == "student":
        return active_subscription_for(user.id)
    return None


@restaurants_bp.get("/restaurants")
def list_restaurants():
    q = (request.args.get("search") or "").strip()
    category = (request.args.get("category") or "").strip()
    max_price = request.args.get("max_price", type=int)
    min_rating = request.args.get("min_rating", type=float)
    veg = (request.args.get("veg") or "").lower() in ("1", "true", "yes")
    offers = (request.args.get("offers") or "").lower() in ("1", "true", "yes")
    sort = (request.args.get("sort") or "recommended").lower()

    query = Restaurant.query.filter(Restaurant.is_active == True, Restaurant.is_approved == True)  # noqa: E712
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            Restaurant.name.ilike(like),
            Restaurant.cuisine.ilike(like),
            Restaurant.tags.ilike(like),
            Restaurant.area.ilike(like),
            Restaurant.description.ilike(like),
            Restaurant.menu_items.any(MenuItem.name.ilike(like)),
        ))
    if category and category.lower() != "all":
        like = f"%{category}%"
        query = query.filter(or_(Restaurant.cuisine.ilike(like), Restaurant.tags.ilike(like), Restaurant.name.ilike(like)))
    if max_price:
        query = query.filter(Restaurant.price_for_two <= max_price)
    if min_rating:
        query = query.filter(Restaurant.rating >= min_rating)
    if veg:
        query = query.filter(Restaurant.is_veg == True)  # noqa: E712
    if offers:
        now = utcnow()
        query = query.filter(or_(
            Restaurant.is_promo == True,  # noqa: E712
            Restaurant.deals.any((Deal.is_active == True) & (Deal.valid_until > now)),  # noqa: E712
        ))

    if sort == "rating":
        query = query.order_by(Restaurant.rating.desc(), Restaurant.rating_count.desc())
    elif sort == "delivery":
        query = query.order_by(Restaurant.delivery_time.asc(), Restaurant.rating.desc())
    elif sort == "price_low":
        query = query.order_by(Restaurant.price_for_two.asc(), Restaurant.rating.desc())
    elif sort == "price_high":
        query = query.order_by(Restaurant.price_for_two.desc(), Restaurant.rating.desc())
    elif sort == "popular":
        query = query.order_by(Restaurant.rating_count.desc())
    else:
        query = query.order_by(Restaurant.is_promo.desc(), Restaurant.rating.desc(), Restaurant.rating_count.desc())

    restaurants = query.all()
    sub = _pass_for_optional_user()
    now = utcnow()
    return jsonify({
        "restaurants": [r.to_dict(active_pass=sub) for r in restaurants],
        "count": len(restaurants),
        "filters": {"search": q, "category": category or "all", "sort": sort},
        "applied_pass": sub.plan.name if sub else None,
        "deals_available": Deal.query.filter(Deal.is_active == True, Deal.valid_until > now).count(),  # noqa: E712
    })


@restaurants_bp.get("/restaurants/<int:restaurant_id>")
def restaurant_detail(restaurant_id):
    restaurant = db.session.get(Restaurant, restaurant_id)
    if not restaurant or not restaurant.is_approved or not restaurant.is_active:
        return jsonify({"error": "Restaurant not found or currently unavailable."}), 404
    sub = _pass_for_optional_user()
    data = restaurant.to_dict(detail=True, active_pass=sub)
    # Sort menu: Recommended first, then categories alphabetically, bestsellers first
    data["menu"].sort(key=lambda i: (0 if i["category"] == "Recommended" else 1, i["category"], 0 if i["is_bestseller"] else 1, -i["rating"]))
    data["categories"] = sorted({i["category"] for i in data["menu"]}, key=lambda c: (0 if c == "Recommended" else 1, c))
    data["active_pass_plan"] = sub.plan.name if sub else None
    data["active_pass_percent"] = sub.plan.discount_percent if sub else 0
    return jsonify({"restaurant": data, "deals": data.get("deals", [])})


@restaurants_bp.get("/deals")
def list_deals():
    now = utcnow()
    query = Deal.query.filter(Deal.is_active == True, Deal.valid_until > now)  # noqa: E712
    restaurant_id = request.args.get("restaurant_id", type=int)
    if restaurant_id:
        query = query.filter(or_(Deal.restaurant_id == restaurant_id, Deal.restaurant_id.is_(None)))
    deals = query.order_by(Deal.is_sponsored.desc(), Deal.id.asc()).all()
    return jsonify({"deals": [d.to_dict() for d in deals], "count": len(deals)})
