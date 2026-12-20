"""Order creation & group settlement shared by API routes and the demo seeder."""
from datetime import timedelta

from extensions import db
from models import (
    GroupMember,
    GroupOrder,
    Order,
    OrderItem,
    RewardRedemption,
    RewardTransaction,
    User,
    utcnow,
)
from services.auth import active_subscription_for
from services.pricing import calculate_group_breakdown
from services.rewards import award_points


def generate_order_no():
    base = utcnow().strftime("%y%m%d")
    last = Order.query.filter(Order.order_no.like(f"CP{base}%")).order_by(Order.order_no.desc()).first()
    seq = 1
    if last:
        try:
            seq = int(last.order_no[-4:]) + 1
        except ValueError:
            seq = Order.query.count() + 1
    return f"CP{base}{seq:04d}"


def create_order_from_quote(
    user,
    restaurant,
    quote,
    items,
    *,
    address="",
    campus=None,
    payment_method="UPI sandbox",
    special_instructions="",
    placed_at=None,
    status="placed",
    group_order_id=None,
    award=True,
    commit=False,
    payment_status=None,
):
    """Persist an order from a calculated quote. `items` = [(MenuItem, qty)]."""
    ts = placed_at or utcnow()
    eta = restaurant.delivery_time or 30
    coupon = quote.get("coupon") or {}
    is_cancelled = status == "cancelled"
    delivered_at = ts + timedelta(minutes=eta) if status == "delivered" else None
    points_earned = 0 if is_cancelled else quote.get("points_earned", 0)

    order = Order(
        order_no=generate_order_no(),
        user_id=user.id,
        restaurant_id=restaurant.id,
        status=status,
        subtotal=quote["subtotal"],
        offer_discount=quote["offer_discount"],
        pass_discount=quote["pass_discount"],
        coupon_discount=quote["coupon_discount"],
        reward_discount=quote["reward_discount"],
        delivery_fee=quote["delivery_fee"],
        delivery_fee_original=quote["delivery_fee_original"],
        tax=quote["tax"],
        platform_fee=quote["platform_fee"],
        total=quote["total"],
        savings=quote["savings"],
        coupon_code=coupon.get("code") if coupon else None,
        payment_method=payment_method,
        payment_status=payment_status or ("refunded" if is_cancelled else "paid"),
        address=address or user.address or "",
        campus=campus or user.campus or "Anna University, Guindy",
        placed_at=ts,
        eta_minutes=eta,
        delivered_at=delivered_at,
        group_order_id=group_order_id,
        special_instructions=special_instructions,
        points_earned=points_earned,
    )
    db.session.add(order)
    db.session.flush()

    for item, qty in items:
        db.session.add(OrderItem(
            order_id=order.id,
            menu_item_id=item.id,
            name=item.name,
            price=item.price,
            qty=qty,
            image=item.image,
            is_veg=item.is_veg,
        ))

    if not is_cancelled:
        # Consume a redeemed reward coupon, if one was used.
        if coupon.get("kind") == "reward":
            redemption = db.session.get(RewardRedemption, coupon.get("id"))
            if redemption and not redemption.is_used:
                redemption.is_used = True
                redemption.used_at = ts
        # Redeem points used at checkout.
        used = quote.get("points_used", 0)
        if used:
            user.reward_points = max(0, (user.reward_points or 0) - used)
            db.session.add(RewardTransaction(
                user_id=user.id, points=-used, type="redemption",
                title=f"Points used on order {order.order_no}", created_at=ts,
            ))
        # Award order points.
        if award and points_earned:
            tx = award_points(user, points_earned, "order", f"Order at {restaurant.name} · {order.order_no}")
            if tx:
                tx.created_at = ts
        # Subscription usage & savings tracking.
        if quote.get("pass_active"):
            sub = active_subscription_for(user.id)
            if sub:
                sub.orders_used = (sub.orders_used or 0) + 1
                sub.savings_total = (sub.savings_total or 0) + quote.get("pass_discount", 0) + (
                    quote.get("delivery_fee_original", 0) - quote.get("delivery_fee", 0)
                )

    if commit:
        db.session.commit()
    return order


def finalize_group(group: GroupOrder, placed_at=None, award=True, commit=False):
    """Settle every member's share and convert a group order into individual orders."""
    breakdown = calculate_group_breakdown(group)
    rows = {r["member_id"]: r for r in breakdown["members"]}
    ts = placed_at or utcnow()
    restaurant = group.restaurant
    eta = restaurant.delivery_time or 30
    created_orders = []

    for member in group.members:
        row = rows.get(member.id, {})
        member.amount_due = row.get("total", 0)
        member.paid = True
        if row.get("item_count", 0) <= 0 or not member.user_id:
            continue
        user = member.user or db.session.get(User, member.user_id)
        total = row["total"]
        sub = active_subscription_for(user.id)
        multiplier = sub.plan.reward_multiplier if sub and sub.is_valid() else 1
        points_earned = max(1, int(total // 20)) * max(1, multiplier)
        discount_pct = breakdown["group_discount_percent"]
        order = Order(
            order_no=generate_order_no(),
            user_id=user.id,
            restaurant_id=restaurant.id,
            status="delivered" if ts < utcnow() - timedelta(minutes=eta) else "placed",
            subtotal=row["subtotal"],
            offer_discount=0,
            pass_discount=0,
            coupon_discount=row["discount_share"],
            reward_discount=0,
            delivery_fee=row["fee_share"],
            delivery_fee_original=breakdown["delivery_fee_original"],
            tax=row["tax_share"],
            platform_fee=row["platform_fee_share"],
            total=total,
            savings=row["discount_share"] + max(0, breakdown["delivery_fee_original"] - breakdown["delivery_fee"]),
            coupon_code=f"GROUP{discount_pct}" if discount_pct else None,
            payment_method="UPI sandbox · group split",
            payment_status="paid",
            address=user.address or "",
            campus=group.campus or user.campus,
            placed_at=ts,
            eta_minutes=eta,
            delivered_at=(ts + timedelta(minutes=eta)) if ts < utcnow() - timedelta(minutes=eta) else None,
            group_order_id=group.id,
            points_earned=points_earned,
        )
        db.session.add(order)
        db.session.flush()
        member.order_id = order.id
        for gi in member.items:
            db.session.add(OrderItem(
                order_id=order.id,
                menu_item_id=gi.menu_item_id,
                name=gi.name,
                price=gi.price,
                qty=gi.qty,
                image=gi.image,
                is_veg=gi.is_veg,
            ))
        if award and points_earned:
            award_points(user, points_earned, "order", f"Group order at {restaurant.name} · {order.order_no}")
        created_orders.append(order)

    group.status = "ordered"
    group.ordered_at = ts
    if commit:
        db.session.commit()
    return breakdown, created_orders
