"""Student dashboard aggregation."""
import calendar
from datetime import datetime

from flask import Blueprint, g, jsonify

from extensions import db
from models import Deal, Notification, Order, utcnow
from services.ai_engine import recommend_meals
from services.auth import active_subscription_for, auth_required

dashboard_bp = Blueprint("dashboard", __name__)


def _last_six_months():
    now = utcnow()
    buckets = []
    for i in range(5, -1, -1):
        total = now.year * 12 + (now.month - 1) - i
        year, month0 = divmod(total, 12)
        month = month0 + 1
        buckets.append((year, month, datetime(year, month, 1), calendar.month_abbr[month]))
    return buckets


@dashboard_bp.get("/dashboard/student")
@auth_required(roles=["student"])
def student_dashboard():
    user = g.user
    now = utcnow()
    all_orders = Order.query.filter_by(user_id=user.id).order_by(Order.placed_at.desc()).all()
    valid_orders = [o for o in all_orders if o.status != "cancelled"]
    month_start = datetime(now.year, now.month, 1)

    month_orders = [o for o in valid_orders if o.placed_at >= month_start]
    month_spend = sum(o.total for o in month_orders)
    month_savings = sum(o.savings or 0 for o in month_orders)
    all_time_spend = sum(o.total for o in valid_orders)
    all_time_savings = sum(o.savings or 0 for o in valid_orders)

    # 6-month spend & savings trend
    monthly_trend = []
    for year, month, _, label in _last_six_months():
        bucket = [o for o in valid_orders if o.placed_at.year == year and o.placed_at.month == month]
        monthly_trend.append({
            "label": label,
            "year": year,
            "month": month,
            "spend": sum(o.total for o in bucket),
            "savings": sum(o.savings or 0 for o in bucket),
            "orders": len(bucket),
        })

    sub = active_subscription_for(user.id)
    recent_orders = [o.to_dict(detail=True) for o in all_orders[:4]]

    # Favourite cuisines
    cuisine_counts = {}
    for o in valid_orders:
        if o.restaurant and o.restaurant.cuisine:
            primary_cuisine = o.restaurant.cuisine.split(",")[0].strip()
            cuisine_counts[primary_cuisine] = cuisine_counts.get(primary_cuisine, 0) + 1
    total_for_cuisine = sum(cuisine_counts.values()) or 1
    fav_cuisines = [
        {"name": name, "orders": count, "percent": round(count * 100 / total_for_cuisine)}
        for name, count in sorted(cuisine_counts.items(), key=lambda kv: kv[1], reverse=True)[:3]
    ]

    # Budget-aware AI picks
    per_meal_budget = max(90, min(400, round((user.monthly_budget or 5000) / 30 * 0.85)))
    if now.hour < 11:
        meal_type = "breakfast"
    elif now.hour < 16:
        meal_type = "lunch"
    elif now.hour < 19:
        meal_type = "snacks"
    else:
        meal_type = "dinner"
    try:
        ai = recommend_meals(user, {
            "budget": per_meal_budget, "meal_type": meal_type,
            "diet": user.diet_preference or "any", "goal": "value", "cuisine": "any",
        }, seed=(now.timetuple().tm_yday % 9) + 1)
        ai_picks = ai["picks"][:3]
    except ValueError:
        ai_picks = []

    deals = (
        Deal.query.filter(Deal.is_active == True, Deal.valid_until > now)  # noqa: E712
        .order_by(Deal.is_sponsored.desc(), Deal.id.asc()).limit(3).all()
    )
    budget = user.monthly_budget or 5000
    budget_pct = round(month_spend * 100 / budget) if budget else 0

    return jsonify({
        "stats": {
            "month_spend": month_spend,
            "month_savings": month_savings,
            "month_orders": len(month_orders),
            "total_orders": len(valid_orders),
            "total_spend": all_time_spend,
            "total_savings": all_time_savings,
            "reward_points": user.reward_points or 0,
            "lifetime_points": user.lifetime_points or 0,
            "tier": user.tier(),
            "active_orders": sum(1 for o in valid_orders if o.status in ("placed", "preparing", "out_for_delivery")),
        },
        "budget": {
            "monthly": budget,
            "spent": month_spend,
            "remaining": max(0, budget - month_spend),
            "percent_used": min(100, budget_pct),
            "per_meal_budget": per_meal_budget,
            "is_over": month_spend > budget,
        },
        "monthly_trend": monthly_trend,
        "recent_orders": recent_orders,
        "active_subscription": sub.to_dict() if sub else None,
        "recommendations": ai_picks,
        "ai_context": {"meal_type": meal_type, "budget": per_meal_budget},
        "top_deals": [d.to_dict() for d in deals],
        "favourite_cuisines": fav_cuisines,
        "unread_notifications": Notification.query.filter_by(user_id=user.id, is_read=False).count(),
        "month_label": calendar.month_name[now.month] + " " + str(now.year),
    })
