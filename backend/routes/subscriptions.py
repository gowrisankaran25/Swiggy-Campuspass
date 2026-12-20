"""CampusPass subscription plans and membership management."""
from datetime import timedelta
import secrets

from flask import Blueprint, g, jsonify, request

from extensions import db
from models import Notification, Order, StudentSubscription, SubscriptionPlan, utcnow
from services.auth import active_subscription_for, auth_required, verified_required

subscriptions_bp = Blueprint("subscriptions", __name__)

PAYMENT_METHODS = ("UPI sandbox", "Card sandbox", "Netbanking sandbox")


@subscriptions_bp.get("/subscriptions/plans")
def list_plans():
    plans = SubscriptionPlan.query.filter_by(is_active=True).order_by(SubscriptionPlan.sort_order, SubscriptionPlan.price).all()
    return jsonify({"plans": [p.to_dict() for p in plans]})


def _month_start():
    now = utcnow()
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


@subscriptions_bp.get("/subscriptions/me")
@auth_required(roles=["student"])
def my_subscription():
    now = utcnow()
    current = active_subscription_for(g.user.id)
    history = (
        StudentSubscription.query.filter_by(user_id=g.user.id)
        .order_by(StudentSubscription.started_at.desc())
        .all()
    )
    month_orders = Order.query.filter(
        Order.user_id == g.user.id, Order.status != "cancelled", Order.placed_at >= _month_start()
    ).all()
    week_orders = Order.query.filter(
        Order.user_id == g.user.id, Order.status != "cancelled", Order.placed_at >= now - timedelta(days=7)
    ).all()
    usage = None
    if current:
        orders_used = Order.query.filter(
            Order.user_id == g.user.id, Order.group_order_id.is_(None), Order.status != "cancelled",
            Order.placed_at >= current.started_at, Order.placed_at >= now - timedelta(days=30),
        ).count()
        usage = {
            "orders_used": orders_used,
            "savings_total": current.savings_total or 0,
            "orders_this_month": len(month_orders),
            "savings_this_month": sum(o.savings or 0 for o in month_orders),
            "orders_this_week": len(week_orders),
            "week_savings": sum(o.savings or 0 for o in week_orders),
            "free_deliveries": sum(1 for o in month_orders if (o.delivery_fee_original or 0) > 0 and (o.delivery_fee or 0) == 0),
            "estimated_monthly_savings": (current.savings_total or 0),
        }
    return jsonify({
        "subscription": current.to_dict() if current else None,
        "history": [h.to_dict() for h in history],
        "usage": usage,
        "billing_note": "Prototype billing — all payments run in sandbox mode and no real money is charged.",
    })


@subscriptions_bp.post("/subscriptions/subscribe")
@verified_required
def subscribe():
    data = request.get_json(silent=True) or {}
    try:
        plan_id = int(data.get("plan_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "Choose a CampusPass plan."}), 400
    plan = db.session.get(SubscriptionPlan, plan_id)
    if not plan or not plan.is_active:
        return jsonify({"error": "This plan is not available right now."}), 404
    payment_method = data.get("payment_method") or "UPI sandbox"
    if payment_method not in PAYMENT_METHODS:
        return jsonify({"error": "Choose a valid sandbox payment method."}), 400

    now = utcnow()
    current = active_subscription_for(g.user.id)
    payment_ref = "PAY-" + secrets.token_hex(4).upper()

    if current and current.plan_id == plan.id:
        base = current.expires_at if current.expires_at and current.expires_at > now else now
        current.expires_at = base + timedelta(days=plan.duration_days)
        current.auto_renew = True
        current.payment_method = payment_method
        current.payment_ref = payment_ref
        message = f"{plan.name} renewed! Your pass is now valid for {plan.duration_days} more days."
        subscription = current
    else:
        if current:
            current.status = "cancelled"
        subscription = StudentSubscription(
            user_id=g.user.id, plan_id=plan.id, status="active", started_at=now,
            expires_at=now + timedelta(days=plan.duration_days), auto_renew=True,
            payment_method=payment_method, payment_ref=payment_ref, orders_used=0, savings_total=0,
        )
        db.session.add(subscription)
        message = f"Welcome to CampusPass {plan.name}! Your {plan.duration_days}-day pass is now active."

    db.session.add(Notification(
        user_id=g.user.id, title=f"CampusPass {plan.name} activated 🎉",
        body=f"{plan.discount_percent}% extra off and free delivery above ₹{plan.free_delivery_min} are live. Payment ref {payment_ref} (sandbox).",
        icon="sparkles",
    ))
    db.session.commit()
    return jsonify({
        "message": message,
        "subscription": subscription.to_dict(),
        "payment_ref": payment_ref,
        "sandbox": True,
    }), 201


@subscriptions_bp.post("/subscriptions/auto-renew")
@verified_required
def set_auto_renew():
    data = request.get_json(silent=True) or {}
    current = active_subscription_for(g.user.id)
    if not current:
        return jsonify({"error": "You don't have an active CampusPass."}), 404
    current.auto_renew = bool(data.get("auto_renew"))
    db.session.commit()
    return jsonify({
        "message": "Auto-renew turned on. We'll remind you before charging (sandbox)." if current.auto_renew else "Auto-renew turned off. Your pass stays active until it expires.",
        "subscription": current.to_dict(),
    })
