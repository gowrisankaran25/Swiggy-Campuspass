"""Student checkout, quotes and order history."""
from flask import Blueprint, g, jsonify, request

from extensions import db
from models import Notification, Order, Restaurant, RewardTransaction, utcnow
from services.auth import active_subscription_for, auth_required, verified_required
from services.order_service import create_order_from_quote
from services.pricing import PricingError, calculate_quote, load_cart_items

orders_bp = Blueprint("orders", __name__)

ACTIVE_STATUSES = ("placed", "preparing", "out_for_delivery")
PAYMENT_METHODS = ("UPI sandbox", "Card sandbox", "Cash on delivery")


def _get_restaurant(restaurant_id):
    restaurant = db.session.get(Restaurant, restaurant_id)
    if not restaurant or not restaurant.is_active or not restaurant.is_approved:
        raise PricingError("This restaurant is currently unavailable.")
    return restaurant


@orders_bp.post("/orders/quote")
@verified_required
def quote_order():
    data = request.get_json(silent=True) or {}
    try:
        restaurant = _get_restaurant(data.get("restaurant_id"))
        items = load_cart_items(restaurant.id, data.get("items"))
        quote = calculate_quote(
            g.user, restaurant, items,
            coupon_code=data.get("coupon_code"),
            use_points=data.get("use_points") or 0,
        )
    except PricingError as exc:
        return jsonify({"error": str(exc)}), 400
    quote["payment_note"] = "Sandbox payment — no real money is charged."
    return jsonify({"quote": quote})


@orders_bp.post("/orders")
@verified_required
def place_order():
    data = request.get_json(silent=True) or {}
    address = (data.get("address") or g.user.address or "").strip()
    payment_method = data.get("payment_method") or "UPI sandbox"
    if len(address) < 10:
        return jsonify({"error": "Add a complete delivery address (hostel/block, room number, campus).", "fields": {"address": "Address is too short."}}), 400
    if payment_method not in PAYMENT_METHODS:
        return jsonify({"error": "Choose a valid payment method.", "fields": {"payment_method": "Invalid payment method."}}), 400
    try:
        restaurant = _get_restaurant(data.get("restaurant_id"))
        items = load_cart_items(restaurant.id, data.get("items"))
        quote = calculate_quote(
            g.user, restaurant, items,
            coupon_code=data.get("coupon_code"),
            use_points=data.get("use_points") or 0,
        )
    except PricingError as exc:
        return jsonify({"error": str(exc)}), 400

    if g.user.role != "student":
        return jsonify({"error": "Only student accounts can place orders."}), 403

    order = create_order_from_quote(
        g.user, restaurant, quote, items,
        address=address,
        campus=(data.get("campus") or g.user.campus or "Anna University, Guindy"),
        payment_method=payment_method,
        special_instructions=(data.get("special_instructions") or "").strip()[:200],
        award=True,
    )
    db.session.add(Notification(
        user_id=g.user.id, title="Order confirmed! 🍽️",
        body=f"{restaurant.name} is preparing your order {order.order_no}. Estimated delivery in {restaurant.delivery_time} mins.",
        icon="shopping-bag",
    ))
    db.session.commit()
    return jsonify({
        "message": f"Order placed! {restaurant.name} will start preparing it shortly.",
        "order": order.to_dict(detail=True),
        "quote": quote,
        "savings_message": f"You saved ₹{order.savings} on this order.",
    }), 201


@orders_bp.get("/orders")
@auth_required(roles=["student"])
def list_orders():
    status = (request.args.get("status") or "all").lower()
    query = Order.query.filter_by(user_id=g.user.id)
    if status == "active":
        query = query.filter(Order.status.in_(ACTIVE_STATUSES + ("group_open",)))
    elif status in ("delivered", "cancelled"):
        query = query.filter(Order.status == status)
    orders = query.order_by(Order.placed_at.desc(), Order.id.desc()).all()
    counts = {
        "all": Order.query.filter_by(user_id=g.user.id).count(),
        "active": Order.query.filter(Order.user_id == g.user.id, Order.status.in_(ACTIVE_STATUSES)).count(),
        "delivered": Order.query.filter_by(user_id=g.user.id, status="delivered").count(),
        "cancelled": Order.query.filter_by(user_id=g.user.id, status="cancelled").count(),
    }
    return jsonify({"orders": [o.to_dict(detail=True) for o in orders], "counts": counts})


@orders_bp.get("/orders/<int:order_id>")
@auth_required()
def order_detail(order_id):
    order = db.session.get(Order, order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    allowed = order.user_id == g.user.id or g.user.role == "admin"
    if g.user.role == "partner" and g.user.restaurant and order.restaurant_id == g.user.restaurant.id:
        allowed = True
    if not allowed:
        return jsonify({"error": "You don't have access to this order."}), 403
    return jsonify({"order": order.to_dict(detail=True)})


@orders_bp.post("/orders/<int:order_id>/cancel")
@auth_required(roles=["student"])
def cancel_order(order_id):
    order = db.session.get(Order, order_id)
    if not order or order.user_id != g.user.id:
        return jsonify({"error": "Order not found."}), 404
    if order.group_order_id:
        return jsonify({"error": "Group orders can't be cancelled individually. Ask the group owner to contact support."}), 400
    if order.status not in ("placed", "preparing"):
        return jsonify({"error": f"This order is already {order.status.replace('_', ' ')} and can't be cancelled."}), 400
    order.status = "cancelled"
    order.payment_status = "refunded"
    if order.points_earned:
        g.user.reward_points = max(0, (g.user.reward_points or 0) - order.points_earned)
        g.user.lifetime_points = max(0, (g.user.lifetime_points or 0) - order.points_earned)
        db.session.add(RewardTransaction(
            user_id=g.user.id, points=-order.points_earned, type="refund",
            title=f"Order cancelled · {order.order_no}",
        ))
        order.points_earned = 0
    db.session.add(Notification(
        user_id=g.user.id, title="Order cancelled",
        body=f"{order.order_no} was cancelled and your sandbox payment has been refunded.",
        icon="x-circle",
    ))
    db.session.commit()
    return jsonify({"message": "Order cancelled. Refund initiated to your sandbox payment method.", "order": order.to_dict(detail=True)})
