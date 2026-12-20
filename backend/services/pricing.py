"""Pricing engine for single orders and group orders.

All amounts are integer rupees. The engine is deliberately transparent so the
checkout UI can explain every rupee saved.
"""
import math

from extensions import db
from models import (
    Deal,
    GroupMember,
    GroupOrder,
    GroupItem,
    MenuItem,
    RewardRedemption,
    Restaurant,
    utcnow,
)
from services.auth import active_subscription_for

TAX_RATE = 0.05
PLATFORM_FEE = 4
OFFER_CAP = 100


class PricingError(ValueError):
    """Raised when a quote cannot be calculated (invalid coupon, empty cart, etc.)."""


def _coupon_for(code, user_id, restaurant_id, base_amount):
    """Validate a coupon code (campaign deal or redeemed reward)."""
    code = (code or "").strip().upper()
    if not code:
        return None, 0
    now = utcnow()

    deal = Deal.query.filter(db.func.upper(Deal.code) == code).first()
    if deal:
        if not deal.is_active:
            raise PricingError("This coupon is no longer active.")
        if deal.valid_until and deal.valid_until < now:
            raise PricingError("This coupon has expired.")
        if deal.restaurant_id and deal.restaurant_id != restaurant_id:
            raise PricingError("This coupon is not valid at this restaurant.")
        if base_amount < (deal.min_order or 0):
            raise PricingError(f"Add items worth ₹{deal.min_order - base_amount} more to use {code}.")
        if deal.discount_type == "percent":
            discount = math.floor(base_amount * deal.discount_value / 100)
            if deal.max_discount:
                discount = min(discount, deal.max_discount)
        else:
            discount = deal.discount_value
        return {"code": code, "kind": "deal", "title": deal.title, "id": deal.id}, min(discount, base_amount)

    redemption = RewardRedemption.query.filter(db.func.upper(RewardRedemption.code) == code).first()
    if redemption:
        if redemption.user_id != user_id:
            raise PricingError("This reward code belongs to another student.")
        if redemption.is_used:
            raise PricingError("This reward code has already been used.")
        if base_amount < (redemption.min_order or 0):
            raise PricingError(f"Add items worth ₹{redemption.min_order - base_amount} more to use this reward.")
        return {"code": code, "kind": "reward", "title": redemption.title, "id": redemption.id}, min(redemption.discount_value, base_amount)

    raise PricingError("That coupon code isn't valid. Check the spelling and try again.")


def load_cart_items(restaurant_id, raw_items, require_available=True):
    """Validate cart items and resolve them against menu items."""
    if not raw_items:
        raise PricingError("Your cart is empty.")
    items = []
    seen = set()
    for raw in raw_items:
        menu_item_id = raw.get("menu_item_id") or raw.get("id")
        qty = raw.get("qty", 1)
        try:
            menu_item_id = int(menu_item_id)
            qty = int(qty)
        except (TypeError, ValueError):
            raise PricingError("Invalid item in cart.")
        if qty < 1 or qty > 20:
            raise PricingError("Item quantity must be between 1 and 20.")
        if menu_item_id in seen:
            continue
        seen.add(menu_item_id)
        menu_item = db.session.get(MenuItem, menu_item_id)
        if not menu_item:
            raise PricingError("An item in your cart is no longer on the menu.")
        if menu_item.restaurant_id != restaurant_id:
            raise PricingError("All items in one order must be from the same restaurant.")
        if require_available and not menu_item.is_available:
            raise PricingError(f"{menu_item.name} is currently unavailable.")
        items.append((menu_item, qty))
    if not items:
        raise PricingError("Your cart is empty.")
    return items


def calculate_quote(user, restaurant, items, coupon_code=None, use_points=0, apply_pass=True):
    """Calculate a fully itemised quote for a student order.

    `items` is a list of (MenuItem, qty) tuples as returned by load_cart_items.
    """
    subtotal = sum(item.price * qty for item, qty in items)
    if subtotal <= 0:
        raise PricingError("Your cart is empty.")

    sub = active_subscription_for(user.id) if apply_pass and user.role == "student" else None
    plan = sub.plan if sub else None

    # 1. Verified-student restaurant offer (always available to verified students)
    offer_pct = restaurant.student_discount_percent or 0
    offer_discount = min(math.floor(subtotal * offer_pct / 100), OFFER_CAP) if offer_pct else 0
    after_offer = subtotal - offer_discount

    # 2. CampusPass extra discount
    pass_pct = plan.discount_percent if plan else 0
    pass_discount = math.floor(after_offer * pass_pct / 100) if pass_pct else 0
    after_pass = after_offer - pass_discount

    # 3. Coupon / redeemed reward
    coupon_info = None
    coupon_discount = 0
    if coupon_code:
        coupon_info, coupon_discount = _coupon_for(coupon_code, user.id, restaurant.id, subtotal)
        coupon_discount = min(coupon_discount, after_pass)
    after_coupon = after_pass - coupon_discount

    # 4. Reward points redeemed at checkout (100 points = ₹20)
    points_available = user.reward_points or 0
    try:
        use_points = int(use_points or 0)
    except (TypeError, ValueError):
        use_points = 0
    use_points = max(0, min(use_points, points_available))
    # Only allow blocks of 5 points (₹1) so totals stay clean
    use_points = (use_points // 5) * 5
    reward_discount = min(use_points // 5, after_coupon)
    if reward_discount < use_points // 5:
        use_points = reward_discount * 5

    taxable = max(0, after_coupon - reward_discount)
    tax = round(taxable * TAX_RATE)

    # 5. Delivery
    delivery_original = restaurant.delivery_fee or 0
    delivery_fee = delivery_original
    free_delivery_reason = None
    if sub and plan and subtotal >= (plan.free_delivery_min or 0):
        delivery_fee = 0
        free_delivery_reason = f"Free delivery with {plan.name}"
    elif delivery_original == 0:
        delivery_fee = 0
        free_delivery_reason = "Free delivery"

    platform_fee = PLATFORM_FEE
    total = taxable + tax + delivery_fee + platform_fee
    delivery_saving = delivery_original - delivery_fee
    savings = offer_discount + pass_discount + coupon_discount + reward_discount + delivery_saving

    multiplier = plan.reward_multiplier if plan else 1
    points_earned = max(1, int(total // 20)) * max(1, multiplier or 1) if total > 0 else 0

    return {
        "restaurant_id": restaurant.id,
        "restaurant_name": restaurant.name,
        "subtotal": subtotal,
        "offer_percent": offer_pct,
        "offer_discount": offer_discount,
        "pass_active": bool(sub),
        "pass_plan": plan.name if plan else None,
        "pass_percent": pass_pct,
        "pass_discount": pass_discount,
        "coupon": coupon_info,
        "coupon_discount": coupon_discount,
        "points_available": points_available,
        "points_used": use_points,
        "reward_discount": reward_discount,
        "taxable": taxable,
        "tax": tax,
        "delivery_fee_original": delivery_original,
        "delivery_fee": delivery_fee,
        "free_delivery_reason": free_delivery_reason,
        "platform_fee": platform_fee,
        "total": total,
        "savings": savings,
        "points_earned": points_earned,
        "items": [
            {
                "menu_item_id": item.id,
                "name": item.name,
                "price": item.price,
                "mrp": item.mrp,
                "qty": qty,
                "image": item.image,
                "is_veg": item.is_veg,
                "line_total": item.price * qty,
            }
            for item, qty in items
        ],
    }


# ---------------------------------------------------------------------------
# Group order pricing
# ---------------------------------------------------------------------------
def _split_int(total, weights, floor_last=False):
    """Split an integer amount proportionally to weights, preserving the sum."""
    weight_sum = sum(weights)
    if weight_sum <= 0:
        return [0 for _ in weights]
    shares = [math.floor(total * w / weight_sum) for w in weights]
    remainder = total - sum(shares)
    order = sorted(range(len(weights)), key=lambda i: (total * weights[i] / weight_sum) - shares[i], reverse=True)
    for i in range(remainder):
        shares[order[i % len(order)]] += 1
    return shares


def calculate_group_breakdown(group: GroupOrder):
    """Live split for a group order. Returns totals + per-member shares."""
    restaurant = group.restaurant
    members = list(group.members)
    member_count = len(members)
    subtotals = [sum(i.price * i.qty for i in m.items) for m in members]
    subtotal = sum(subtotals)

    if member_count >= 3 and subtotal >= 399:
        discount_pct = 10
    elif member_count >= 2 and subtotal >= 299:
        discount_pct = 5
    else:
        discount_pct = 0
    group_discount = min(math.floor(subtotal * discount_pct / 100), 100) if discount_pct else 0

    taxable_total = max(0, subtotal - group_discount)
    tax_total = round(taxable_total * TAX_RATE)

    owner_pass = active_subscription_for(group.owner_id)
    owner_plan = owner_pass.plan if owner_pass else None
    delivery_original = (restaurant.delivery_fee if restaurant else 29) or 0
    delivery_fee = delivery_original
    free_delivery_reason = None
    if owner_plan and subtotal >= (owner_plan.free_delivery_min or 0):
        delivery_fee = 0
        free_delivery_reason = f"Free group delivery with {owner_plan.name}"
    elif delivery_original == 0:
        delivery_fee = 0
        free_delivery_reason = "Free delivery"

    platform_fee_total = PLATFORM_FEE
    fees_total = delivery_fee + platform_fee_total

    discount_shares = _split_int(group_discount, subtotals)
    tax_shares = _split_int(tax_total, subtotals)
    fee_shares = _split_int(fees_total, [1] * member_count) if member_count else []
    delivery_shares = _split_int(delivery_fee, [1] * member_count) if member_count else []
    platform_shares = _split_int(platform_fee_total, [1] * member_count) if member_count else []

    member_rows = []
    total = 0
    for idx, member in enumerate(members):
        sub = subtotals[idx]
        disc = discount_shares[idx] if sub > 0 else 0
        m_tax = tax_shares[idx] if sub > 0 else 0
        fee_share = fee_shares[idx] if sub > 0 else 0
        d_share = delivery_shares[idx] if sub > 0 else 0
        p_share = platform_shares[idx] if sub > 0 else 0
        amount = max(0, sub - disc) + m_tax + fee_share if sub > 0 else 0
        # If a member has no items, they owe nothing. Redistribute their fee share to others.
        total += amount
        member_rows.append({
            "member_id": member.id,
            "name": member.display_name(),
            "subtotal": sub,
            "item_count": sum(i.qty for i in member.items),
            "discount_share": disc,
            "tax_share": m_tax,
            "delivery_share": d_share,
            "platform_fee_share": p_share,
            "fee_share": fee_share,
            "total": amount,
            "paid": member.paid,
            "is_owner": member.is_owner,
            "is_demo": member.is_demo,
        })

    # If some members have no items, their share of fees is redistributed so the
    # combined total still equals subtotal - discount + tax + fees.
    active_rows = [r for r in member_rows if r["subtotal"] > 0]
    if active_rows:
        expected_total = taxable_total + tax_total + fees_total
        diff = expected_total - total
        if diff != 0:
            # Spread any rounding / empty-member difference across active members.
            active_rows[0]["total"] = max(0, active_rows[0]["total"] + diff)
            total = expected_total
    else:
        total = 0

    savings = group_discount + (delivery_original - delivery_fee)
    return {
        "member_count": member_count,
        "ordering_count": len(active_rows),
        "subtotal": subtotal,
        "group_discount_percent": discount_pct,
        "group_discount": group_discount,
        "tax": tax_total,
        "delivery_fee_original": delivery_original,
        "delivery_fee": delivery_fee,
        "free_delivery_reason": free_delivery_reason,
        "platform_fee": platform_fee_total,
        "total": total,
        "savings": savings,
        "per_member_delivery": delivery_shares[0] if member_count else 0,
        "members": member_rows,
    }


def serialize_group(group: GroupOrder, viewer_id=None):
    data = group.to_dict_base()
    breakdown = calculate_group_breakdown(group)
    lookup = {row["member_id"]: row for row in breakdown["members"]}
    for member in data["members"]:
        row = lookup.get(member["id"])
        if row:
            member["total_due"] = row["total"]
            member["discount_share"] = row["discount_share"]
            member["delivery_share"] = row["delivery_share"]
            member["tax_share"] = row["tax_share"]
            member["platform_fee_share"] = row["platform_fee_share"]
        member["is_me"] = bool(viewer_id and member["user_id"] == viewer_id)
    data["breakdown"] = breakdown
    if viewer_id:
        mine = next((m for m in data["members"] if m["user_id"] == viewer_id), None)
        data["my_member_id"] = mine["id"] if mine else None
        data["is_owner"] = group.owner_id == viewer_id
    return data
