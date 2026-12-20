"""CampusAI — a hybrid, budget-aware meal recommender.

The engine combines:
  1. Content-based signals (budget fit, diet, cuisine, meal type, macros, tags, ratings)
  2. Campus popularity (what students actually order, collaborative signal)
  3. Personal history (favourite cuisines, previously ordered items)
  4. A light exploration jitter so "Surprise me" feels fresh.

It is intentionally dependency-free and explainable: every recommendation ships
with the reasons behind its match score.
"""
import math
from datetime import timedelta

from sqlalchemy import func

from extensions import db
from models import MenuItem, Order, OrderItem, Restaurant, User, utcnow
from services.auth import active_subscription_for

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

GOAL_LABELS = {
    "value": "Best value",
    "high_protein": "High protein",
    "healthy": "Healthy & light",
    "comfort": "Comfort food",
    "light": "Light on calories",
}


def _clamp_int(value, default, lo, hi):
    try:
        value = int(value)
    except (TypeError, ValueError):
        value = default
    return max(lo, min(hi, value))


def _csv(value):
    if not value:
        return []
    return [x.strip().lower() for x in str(value).split(",") if x.strip()]


def _campus_popularity():
    rows = (
        db.session.query(OrderItem.menu_item_id, func.coalesce(func.sum(OrderItem.qty), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status != "cancelled")
        .group_by(OrderItem.menu_item_id)
        .all()
    )
    return {menu_item_id: int(qty) for menu_item_id, qty in rows if menu_item_id}


def _user_signals(user):
    """Cuisine affinity and previously ordered items for a student."""
    if not user:
        return {}, set(), {}
    orders = (
        Order.query.filter(Order.user_id == user.id, Order.status != "cancelled")
        .order_by(Order.placed_at.desc())
        .limit(40)
        .all()
    )
    cuisine_counts, item_counts = {}, {}
    for o in orders:
        for c in _csv(o.restaurant.cuisine if o.restaurant else ""):
            cuisine_counts[c] = cuisine_counts.get(c, 0) + 1
        for it in o.items:
            if it.menu_item_id:
                item_counts[it.menu_item_id] = item_counts.get(it.menu_item_id, 0) + 1
    return cuisine_counts, set(item_counts.keys()), item_counts


def _matches_cuisine(item, restaurant, cuisine):
    if not cuisine or cuisine == "any":
        return True
    needle = cuisine.lower()
    haystack = " ".join([
        restaurant.cuisine or "",
        item.name or "",
        item.description or "",
        item.tags or "",
        item.category or "",
    ]).lower()
    aliases = {
        "south indian": ["south indian", "dosa", "idli", "tiffin", "uttapam", "pongal", "vada"],
        "north indian": ["north indian", "paneer", "biryani", "thali", "naan", "dal", "curry", "chole"],
        "burgers": ["burger", "american", "fries"],
        "pizza": ["pizza", "italian", "pasta", "garlic bread"],
        "healthy": ["healthy", "salad", "bowl", "protein", "quinoa", "sprout", "fruit"],
        "chinese": ["chinese", "asian", "noodle", "momo", "wok", "fried rice", "manchurian"],
        "rolls": ["roll", "shawarma", "wrap", "street food"],
        "cafe": ["cafe", "coffee", "sandwich", "pancake", "brownie"],
        "desserts": ["dessert", "brownie", "pancake", "cake", "sweet", "ice cream"],
        "biryani": ["biryani", "dum"],
    }
    terms = aliases.get(needle, [needle])
    return any(t in haystack for t in terms)


def _diet_allowed(item, diet):
    diet = (diet or "any").lower()
    tags = _csv(item.tags)
    if diet == "veg":
        return bool(item.is_veg)
    if diet == "vegan":
        return bool(item.is_vegan)
    if diet == "egg":
        return bool(item.is_veg) or "egg" in tags or "egg" in item.name.lower()
    return True


def _has_allergen(item, avoid_terms):
    if not avoid_terms:
        return False
    haystack = f"{item.name} {item.description} {item.tags}".lower()
    return any(term and term in haystack for term in avoid_terms)


def _score_item(item, restaurant, prefs, context):
    tags = _csv(item.tags)
    text = f"{item.name} {item.description} {item.category} {' '.join(tags)}".lower()
    budget = prefs["budget"]
    goal = prefs["goal"]
    meal_type = prefs["meal_type"]
    cuisine = prefs["cuisine"]
    score = 0.0
    reasons = []

    # Rating + social proof
    score += max(0, (item.rating - 4.0)) * 9
    score += max(0, (restaurant.rating - 4.0)) * 6

    # Budget fit: staying comfortably inside budget is rewarded, with a small
    # nudge for value seekers and a penalty for using the entire budget.
    if item.price <= budget:
        headroom = budget - item.price
        score += 22
        if goal == "value":
            score += min(18, (headroom / max(budget, 1)) * 22)
        else:
            score += min(8, (headroom / max(budget, 1)) * 8)
    elif item.price <= budget * 1.2:
        score += 6
    else:
        score -= 14

    # Meal type alignment
    if meal_type in _csv(item.meal_types):
        score += 18
    else:
        score -= 9

    # Cuisine craving
    if cuisine and cuisine != "any":
        if _matches_cuisine(item, restaurant, cuisine):
            score += 24
        else:
            score -= 16

    # Goal-specific nutrition / mood signals
    protein = item.protein or 0
    calories = item.calories or 0
    if goal == "high_protein":
        score += min(26, protein * 0.95)
        if protein >= 20:
            reasons.append(f"{protein}g protein to keep you full")
    elif goal == "healthy":
        if calories and calories <= 450:
            score += 14
        if any(w in text for w in ["healthy", "salad", "bowl", "grilled", "sprout", "quinoa", "fruit", "oats", "protein"]):
            score += 18
        if any(w in text for w in ["fried", "cheese", "creamy", "butter"]):
            score -= 6
    elif goal == "light":
        if calories and calories <= 350:
            score += 22
            reasons.append(f"Light at {calories} kcal")
        elif calories and calories <= 450:
            score += 10
        if any(w in text for w in ["salad", "soup", "fruit", "grilled", "bowl", "light", "juice"]):
            score += 12
    elif goal == "comfort":
        if any(w in text for w in ["cheese", "biryani", "dosa", "curry", "burger", "pizza", "momo", "pasta", "comfort", "desi", "chole", "thali", "brownie"]):
            score += 20
        if item.is_bestseller:
            score += 8
    elif goal == "value":
        if item.price <= 120:
            score += 10

    if item.is_bestseller:
        score += 8

    # Campus popularity (collaborative filtering signal)
    pop = context["popularity"].get(item.id, 0)
    if pop:
        score += min(14, 4 + math.log1p(pop) * 2.2)
        if pop >= 6:
            reasons.append(f"Ordered {pop}+ times by campus students")

    # Personalisation
    if context["user"]:
        fav = context["fav_cuisines"]
        all_cuisines = _csv(restaurant.cuisine)
        if any(all_cuisines.count(fc) or any(fc in c for c in all_cuisines) for fc in fav):
            score += 7
        if item.id in context["user_items"]:
            score += 3

    # Exploration jitter (deterministic per seed)
    jitter = ((item.id * 37 + context["seed"] * 23 + context["user_id"] * 13) % 11) - 5
    score += jitter

    # Build human-readable explanations (max 4)
    if item.price <= budget:
        reasons.insert(0, f"Fits your ₹{budget} budget at ₹{item.price}")
    else:
        reasons.insert(0, f"₹{item.price - budget} over budget — split it or save it for a treat")
    if cuisine and cuisine != "any" and _matches_cuisine(item, restaurant, cuisine):
        reasons.insert(0, f"Hits your {cuisine.title()} craving")
    if item.is_bestseller:
        reasons.append(f"Bestseller at {restaurant.name}")
    if item.rating >= 4.5:
        reasons.append(f"Rated {item.rating:.1f}★ by students")
    if goal in ("high_protein",) and protein < 20 and protein >= 12:
        reasons.append(f"Decent {protein}g protein")
    if goal in ("healthy", "light") and not any("kcal" in r or "protein" in r for r in reasons):
        if calories and calories <= 450:
            reasons.append(f"Only {calories} kcal")
    if item.price <= 100 and not any("₹" in r for r in reasons[1:]):
        reasons.append("Pocket-friendly under ₹100")
    if restaurant.student_discount_percent:
        reasons.append(f"{restaurant.student_discount_percent}% student deal applied at checkout")

    # De-duplicate while preserving order
    seen, clean = set(), []
    for r in reasons:
        if r not in seen:
            seen.add(r)
            clean.append(r)

    return score, clean[:4]


def _pass_savings(item, restaurant, sub):
    offer = min(math.floor(item.price * (restaurant.student_discount_percent or 0) / 100), 100)
    after_offer = item.price - offer
    pass_save = math.floor(after_offer * (sub.plan.discount_percent if sub else 0) / 100)
    return offer + pass_save


def _pack(item, restaurant, raw_score, top_score, reasons, sub, prefs):
    match = int(round(max(58, min(98, 97 - (top_score - raw_score) * 0.52))))
    data = item.to_dict()
    data.update({
        "restaurant_name": restaurant.name,
        "restaurant_area": restaurant.area,
        "restaurant_cuisine": restaurant.cuisine,
        "restaurant_image": restaurant.image,
        "restaurant_delivery_time": restaurant.delivery_time,
        "restaurant_rating": round(restaurant.rating, 1),
        "restaurant_student_discount": restaurant.student_discount_percent,
        "match_score": match,
        "reasons": reasons,
        "within_budget": item.price <= prefs["budget"],
        "estimated_savings": _pass_savings(item, restaurant, sub),
        "pass_price": max(1, item.price - _pass_savings(item, restaurant, sub)),
        "calories": item.calories,
        "protein": item.protein,
    })
    return data


def recommend_meals(user, raw_prefs=None, seed=0):
    raw_prefs = raw_prefs or {}
    budget = _clamp_int(raw_prefs.get("budget"), 180, 60, 1000)
    meal_type = raw_prefs.get("meal_type") or "lunch"
    if meal_type not in ("breakfast", "lunch", "snacks", "dinner"):
        meal_type = "lunch"
    diet = (raw_prefs.get("diet") or (user.diet_preference if user else "any") or "any").lower()
    if diet not in ("any", "veg", "vegan", "non_veg", "egg"):
        diet = "any"
    goal = raw_prefs.get("goal") or "value"
    if goal not in GOAL_LABELS:
        goal = "value"
    cuisine = (raw_prefs.get("cuisine") or "any").lower()
    avoid_raw = raw_prefs.get("avoid") or (user.allergies if user else "") or ""
    avoid_terms = [t.strip().lower() for t in str(avoid_raw).split(",") if t.strip()]

    prefs = {
        "budget": budget,
        "meal_type": meal_type,
        "diet": diet,
        "goal": goal,
        "cuisine": cuisine,
        "avoid": avoid_terms,
    }

    sub = active_subscription_for(user.id) if user else None
    fav_cuisines, user_items, _ = _user_signals(user)
    context = {
        "popularity": _campus_popularity(),
        "fav_cuisines": fav_cuisines,
        "user_items": user_items,
        "seed": _clamp_int(seed, 0, 0, 10000),
        "user_id": user.id if user else 0,
        "user": user,
    }

    rows = (
        db.session.query(MenuItem, Restaurant)
        .join(Restaurant, Restaurant.id == MenuItem.restaurant_id)
        .filter(MenuItem.is_available == True, Restaurant.is_active == True, Restaurant.is_approved == True)  # noqa: E712
        .all()
    )

    dietary = [(i, r) for i, r in rows if _diet_allowed(i, diet) and not _has_allergen(i, avoid_terms)]
    relaxed_cuisine = False
    pool = [(i, r) for i, r in dietary if i.price <= budget]
    if not pool:
        # Allow a tiny stretch when nothing fits a very tight budget
        pool = [(i, r) for i, r in dietary if i.price <= budget * 1.2]
        pool.sort(key=lambda pair: pair[0].price)
        pool = pool[:12]
    if not pool:
        raise ValueError("No meals match those filters. Try raising your budget or clearing an allergy filter.")

    if cuisine != "any":
        cuisine_pool = [(i, r) for i, r in pool if _matches_cuisine(i, r, cuisine)]
        if cuisine_pool:
            pool = cuisine_pool
        else:
            relaxed_cuisine = True
    if meal_type:
        meal_pool = [(i, r) for i, r in pool if meal_type in _csv(i.meal_types)]
        if meal_pool:
            pool = meal_pool

    scored = []
    for item, restaurant in pool:
        raw, reasons = _score_item(item, restaurant, prefs, context)
        scored.append({"item": item, "restaurant": restaurant, "raw": raw, "reasons": reasons})
    scored.sort(key=lambda x: x["raw"], reverse=True)

    # Keep a little variety: one item per restaurant in the top picks when possible
    top_score = scored[0]["raw"]
    picks_raw, seen_restaurants = [], set()
    for entry in scored:
        if entry["restaurant"].id not in seen_restaurants:
            picks_raw.append(entry)
            seen_restaurants.add(entry["restaurant"].id)
        if len(picks_raw) >= 6:
            break
    if len(picks_raw) < 4:
        for entry in scored:
            if entry not in picks_raw:
                picks_raw.append(entry)
            if len(picks_raw) >= 6:
                break

    picks = [
        _pack(e["item"], e["restaurant"], e["raw"], top_score, e["reasons"], sub, prefs)
        for e in picks_raw
    ]

    # Build a 7-day lunch + dinner plan under 2x per-meal budget per day
    candidates = scored[:14]
    plan = []
    plan_total = 0
    plan_pass_savings = 0
    if candidates:
        n = len(candidates)
        for day_idx, day in enumerate(DAYS):
            lunch = candidates[day_idx % n]
            offset = 1 + (day_idx * 2) % max(1, n - 1) if n > 1 else 0
            dinner = candidates[(day_idx + offset) % n]
            if n > 1 and dinner["item"].id == lunch["item"].id:
                dinner = candidates[(day_idx + offset + 1) % n]
            lunch_pack = _pack(lunch["item"], lunch["restaurant"], lunch["raw"], top_score, lunch["reasons"], sub, prefs)
            dinner_pack = _pack(dinner["item"], dinner["restaurant"], dinner["raw"], top_score, dinner["reasons"], sub, prefs)
            # Keep the day within budget where possible: swap if both are too expensive
            if lunch_pack["price"] + dinner_pack["price"] > budget * 2 and n > 2:
                cheaper = next((c for c in candidates if c["item"].price <= budget and c["item"].id != lunch["item"].id), None)
                if cheaper:
                    dinner = cheaper
                    dinner_pack = _pack(cheaper["item"], cheaper["restaurant"], cheaper["raw"], top_score, cheaper["reasons"], sub, prefs)
            day_total = lunch_pack["price"] + dinner_pack["price"]
            plan_total += day_total
            plan_pass_savings += lunch_pack["estimated_savings"] + dinner_pack["estimated_savings"]
            plan.append({
                "day": day,
                "day_index": day_idx,
                "lunch": lunch_pack,
                "dinner": dinner_pack,
                "day_total": day_total,
                "budget": budget * 2,
                "within_budget": day_total <= budget * 2,
            })

    top_pick = picks[0] if picks else None
    insights = {
        "candidate_count": len(pool),
        "restaurant_count": len({r.id for _, r in pool}),
        "avg_protein": round(sum(i.protein or 0 for i, _ in pool) / max(1, len(pool))),
        "avg_price": round(sum(i.price for i, _ in pool) / max(1, len(pool))),
        "within_budget_count": len([1 for i, _ in pool if i.price <= budget]),
        "plan_total": plan_total,
        "plan_avg_day": round(plan_total / len(plan)) if plan else 0,
        "plan_pass_savings": plan_pass_savings,
        "plan_avg_protein": round(
            sum((d["lunch"]["protein"] or 0) + (d["dinner"]["protein"] or 0) for d in plan) / max(1, len(plan))
        ),
        "relaxed_cuisine": relaxed_cuisine,
        "pass_plan": sub.plan.name if sub else None,
        "goal_label": GOAL_LABELS.get(goal, "Best value"),
        "summary": (
            f"{len(picks)} picks from {len({p['restaurant_id'] for p in picks})} campus kitchens, "
            f"tuned for a ₹{budget} budget per meal and {GOAL_LABELS.get(goal, goal).lower()}."
        ),
    }

    return {
        "preferences": prefs,
        "picks": picks,
        "top_pick": top_pick,
        "plan": plan,
        "insights": insights,
        "engine": {
            "name": "CampusAI Hybrid Recommender",
            "version": "1.2",
            "signals": [
                "Budget fit & value headroom",
                "Diet, cuisine & meal-time match",
                "Protein, calories & goal scoring",
                "Campus order popularity (collaborative)",
                "Personal order history affinity",
                "Ratings, bestseller tags & exploration",
            ],
        },
    }
