"""Rewards, loyalty challenges, tiers and redemption catalogue."""
from datetime import datetime, timedelta
import secrets

from extensions import db
from models import (
    Challenge,
    ChallengeClaim,
    Order,
    Referral,
    RewardRedemption,
    RewardTransaction,
    User,
    utcnow,
)

# 100 points ≈ ₹20 off. Points are intentionally a slow, sustainable currency.
POINTS_PER_RUPEE = 5  # 5 points = ₹1

TIERS = [
    {"name": "Bronze", "min": 0, "next": 500, "color": "#B87333"},
    {"name": "Silver", "min": 500, "next": 1200, "color": "#7C8A9A"},
    {"name": "Gold", "min": 1200, "next": 2200, "color": "#E0A100"},
    {"name": "Platinum", "min": 2200, "next": None, "color": "#5B5BD6"},
]

REWARD_CATALOG = [
    {
        "id": "snack25",
        "title": "Snack attack",
        "subtitle": "₹25 off your next craving",
        "description": "Valid on any order above ₹99. Perfect for a quick samosa or filter coffee run.",
        "points": 120,
        "discount_value": 25,
        "min_order": 99,
        "icon": "cookie",
        "accent": "orange",
    },
    {
        "id": "meal50",
        "title": "Meal on us",
        "subtitle": "₹50 off a full meal",
        "description": "Valid on any order above ₹149. Stack it with your student deal for a proper saving.",
        "points": 220,
        "discount_value": 50,
        "min_order": 149,
        "icon": "utensils",
        "accent": "green",
    },
    {
        "id": "feast100",
        "title": "Feast mode",
        "subtitle": "₹100 off a big order",
        "description": "Valid on orders above ₹299. Made for hostel-room dinners and study-night pizzas.",
        "points": 400,
        "discount_value": 100,
        "min_order": 299,
        "icon": "pizza",
        "accent": "amber",
    },
    {
        "id": "party150",
        "title": "Group party",
        "subtitle": "₹150 off a group feast",
        "description": "Valid on orders above ₹399. Split the saving with your floor mates.",
        "points": 600,
        "discount_value": 150,
        "min_order": 399,
        "icon": "party",
        "accent": "purple",
    },
]


def tier_info(lifetime_points):
    pts = lifetime_points or 0
    current = TIERS[0]
    nxt = None
    for i, t in enumerate(TIERS):
        if pts >= t["min"]:
            current = t
            nxt = TIERS[i + 1] if i + 1 < len(TIERS) else None
    if nxt:
        span = nxt["min"] - current["min"]
        progress = round(((pts - current["min"]) / span) * 100)
        to_next = nxt["min"] - pts
    else:
        progress = 100
        to_next = 0
    return {
        "tier": current["name"],
        "color": current["color"],
        "next_tier": nxt["name"] if nxt else None,
        "points_to_next": to_next,
        "progress_percent": max(0, min(100, progress)),
    }


def award_points(user, points, tx_type, title, lifetime=True):
    """Credit (or debit) points and log the transaction. Caller commits."""
    points = int(points)
    if points == 0:
        return None
    user.reward_points = max(0, (user.reward_points or 0) + points)
    if points > 0 and lifetime:
        user.lifetime_points = (user.lifetime_points or 0) + points
    tx = RewardTransaction(user_id=user.id, points=points, type=tx_type, title=title)
    db.session.add(tx)
    return tx


def _period(challenge):
    now = utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if challenge.type == "daily":
        return today, now.strftime("%Y-%m-%d"), "Resets at midnight"
    start = today - timedelta(days=today.weekday())
    year, week, _ = now.isocalendar()
    return start, f"{year}-W{week:02d}", "Resets Monday"


def compute_progress(user, challenge):
    start, period_key, reset_label = _period(challenge)
    orders = (
        Order.query.filter(
            Order.user_id == user.id,
            Order.status != "cancelled",
            Order.placed_at >= start,
        )
        .order_by(Order.placed_at.asc())
        .all()
    )
    metric = challenge.metric
    if metric == "orders":
        value = len(orders)
    elif metric == "veg":
        value = 1 if any(o.items and all(i.is_veg for i in o.items) for o in orders) else 0
    elif metric == "budget_lunch":
        value = 1 if any(o.total <= 150 for o in orders) else 0
    elif metric == "explore":
        value = len({o.restaurant_id for o in orders})
    elif metric == "group":
        value = 1 if any(o.group_order_id for o in orders) else 0
    elif metric == "breakfast":
        value = 1 if any(o.placed_at.hour < 11 for o in orders) else 0
    else:
        value = 0
    claimed = ChallengeClaim.query.filter_by(
        user_id=user.id, challenge_id=challenge.id, period_key=period_key
    ).first() is not None
    return {
        "start": start,
        "period_key": period_key,
        "reset_label": reset_label,
        "progress": min(value, challenge.target),
        "raw_progress": value,
        "target": challenge.target,
        "completed": value >= challenge.target,
        "claimed": claimed,
        "claimable": value >= challenge.target and not claimed,
    }


def get_rewards_payload(user):
    challenges = Challenge.query.filter_by(is_active=True).order_by(Challenge.sort_order, Challenge.id).all()
    challenge_data = []
    for ch in challenges:
        prog = compute_progress(user, ch)
        item = ch.to_dict()
        item.update({
            "progress": prog["progress"],
            "target": prog["target"],
            "completed": prog["completed"],
            "claimed": prog["claimed"],
            "claimable": prog["claimable"],
            "reset_label": prog["reset_label"],
            "period_key": prog["period_key"],
        })
        challenge_data.append(item)

    redemptions = (
        RewardRedemption.query.filter_by(user_id=user.id)
        .order_by(RewardRedemption.created_at.desc())
        .limit(20)
        .all()
    )
    history = (
        RewardTransaction.query.filter_by(user_id=user.id)
        .order_by(RewardTransaction.created_at.desc(), RewardTransaction.id.desc())
        .limit(30)
        .all()
    )

    top = (
        User.query.filter_by(role="student", is_active=True)
        .order_by(User.lifetime_points.desc(), User.id.asc())
        .limit(10)
        .all()
    )
    my_rank = User.query.filter(
        User.role == "student", User.is_active == True, User.lifetime_points > (user.lifetime_points or 0)  # noqa: E712
    ).count() + 1
    leaderboard = [
        {
            "rank": idx + 1,
            "id": u.id,
            "name": u.name,
            "initials": u.initials(),
            "avatar_color": u.avatar_color,
            "college": u.college,
            "points": u.lifetime_points,
            "tier": u.tier(),
            "is_me": u.id == user.id,
        }
        for idx, u in enumerate(top)
    ]

    referrals = Referral.query.filter_by(referrer_id=user.id).order_by(Referral.created_at.desc()).all()
    joined_count = sum(1 for r in referrals if r.status == "joined")
    catalog = []
    for r in REWARD_CATALOG:
        c = dict(r)
        c["affordable"] = (user.reward_points or 0) >= r["points"]
        catalog.append(c)

    return {
        "points": user.reward_points,
        "lifetime_points": user.lifetime_points,
        "tier": tier_info(user.lifetime_points),
        "points_per_rupee": POINTS_PER_RUPEE,
        "challenges": challenge_data,
        "catalog": catalog,
        "redemptions": [r.to_dict() for r in redemptions],
        "history": [h.to_dict() for h in history],
        "leaderboard": leaderboard,
        "my_rank": my_rank,
        "referral": {
            "code": user.referral_code,
            "link": f"/register?ref={user.referral_code}",
            "total_referred": len(referrals),
            "joined": joined_count,
            "pending": len(referrals) - joined_count,
            "earned_points": joined_count * 100,
            "referrals": [r.to_dict() for r in referrals],
        },
        "earn_rate_note": "Earn 1 point per ₹20 spent. CampusPass Plus earns 2x and Pro earns 3x.",
    }


def claim_challenge(user, challenge_id):
    challenge = db.session.get(Challenge, challenge_id)
    if not challenge or not challenge.is_active:
        raise ValueError("Challenge not found.")
    prog = compute_progress(user, challenge)
    if prog["claimed"]:
        raise ValueError("You've already claimed this challenge.")
    if not prog["completed"]:
        raise ValueError("Finish the challenge first — you're almost there!")
    claim = ChallengeClaim(
        user_id=user.id, challenge_id=challenge.id, period_key=prog["period_key"]
    )
    db.session.add(claim)
    award_points(user, challenge.reward_points, "challenge", f"Challenge complete · {challenge.title}")
    db.session.commit()
    return challenge.reward_points


def redeem_reward(user, reward_id):
    reward = next((r for r in REWARD_CATALOG if r["id"] == reward_id), None)
    if not reward:
        raise ValueError("Reward not found.")
    if (user.reward_points or 0) < reward["points"]:
        raise ValueError(f"You need {reward['points'] - (user.reward_points or 0)} more points for this reward.")
    code = "CPR-" + secrets.token_hex(3).upper()
    while RewardRedemption.query.filter_by(code=code).first():
        code = "CPR-" + secrets.token_hex(3).upper()
    redemption = RewardRedemption(
        user_id=user.id,
        reward_id=reward["id"],
        title=reward["title"],
        points_cost=reward["points"],
        code=code,
        discount_value=reward["discount_value"],
        min_order=reward["min_order"],
    )
    db.session.add(redemption)
    award_points(user, -reward["points"], "redemption", f"Redeemed · {reward['title']}", lifetime=False)
    db.session.commit()
    return redemption
