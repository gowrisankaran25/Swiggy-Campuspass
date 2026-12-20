"""Smart Group Ordering: shared carts, live bill splits and combined checkout."""
from datetime import timedelta
import random
import re

from flask import Blueprint, g, jsonify, request

from extensions import db
from models import (
    GroupItem,
    GroupMember,
    GroupOrder,
    MenuItem,
    Notification,
    Restaurant,
    User,
    utcnow,
)
from services.auth import auth_required, verified_required
from services.order_service import finalize_group
from services.pricing import serialize_group

groups_bp = Blueprint("groups", __name__)

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _new_code(title=""):
    for _ in range(30):
        prefix = re.sub(r"[^A-Z]", "", title.upper())[:3] or "CP"
        code = prefix + "".join(random.choice(CODE_ALPHABET) for _ in range(3))
        if not GroupOrder.query.filter_by(code=code).first():
            return code
    return "GRP" + "".join(random.choice(CODE_ALPHABET) for _ in range(4))


def _member_for(group, user_id):
    return GroupMember.query.filter_by(group_id=group.id, user_id=user_id).first()


def _ensure_open(group):
    status = group.effective_status()
    if status == "expired":
        raise ValueError("This group order has expired. Ask the owner to start a new one.")
    if status != "open":
        raise ValueError("This group order is already " + status + " and can't be edited.")


@groups_bp.get("/groups")
@auth_required(roles=["student"])
def list_groups():
    now = utcnow()
    mine = (
        GroupOrder.query.filter(GroupOrder.members.any(GroupMember.user_id == g.user.id))
        .order_by(GroupOrder.created_at.desc())
        .limit(20)
        .all()
    )
    open_groups = (
        GroupOrder.query.filter(
            GroupOrder.status == "open",
            GroupOrder.expires_at > now,
            ~GroupOrder.members.any(GroupMember.user_id == g.user.id),
        )
        .order_by(GroupOrder.expires_at.asc())
        .limit(12)
        .all()
    )
    return jsonify({
        "my_groups": [serialize_group(gr, g.user.id) for gr in mine],
        "open_groups": [serialize_group(gr, g.user.id) for gr in open_groups],
        "server_time": now.isoformat() + "Z",
    })


@groups_bp.post("/groups")
@verified_required
def create_group():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if len(title) < 3 or len(title) > 70:
        return jsonify({"error": "Give your group a name between 3 and 70 characters.", "fields": {"title": "3–70 characters."}}), 400
    try:
        restaurant_id = int(data.get("restaurant_id"))
        max_members = int(data.get("max_members") or 5)
        expires_in = int(data.get("expires_in_minutes") or 60)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid group settings."}), 400
    if max_members < 2 or max_members > 8:
        return jsonify({"error": "Group size must be between 2 and 8 students.", "fields": {"max_members": "Choose 2–8."}}), 400
    if expires_in < 15 or expires_in > 480:
        return jsonify({"error": "Group expiry must be between 15 minutes and 8 hours.", "fields": {"expires_in_minutes": "Choose 15–480 minutes."}}), 400
    restaurant = db.session.get(Restaurant, restaurant_id)
    if not restaurant or not restaurant.is_active or not restaurant.is_approved:
        return jsonify({"error": "Choose an available restaurant for your group."}), 400

    now = utcnow()
    group = GroupOrder(
        code=_new_code(title), title=title, owner_id=g.user.id, restaurant_id=restaurant.id,
        campus=g.user.campus or "Guindy Campus, Chennai", max_members=max_members, status="open",
        expires_at=now + timedelta(minutes=expires_in), created_at=now, expire_after_minutes=expires_in,
    )
    db.session.add(group)
    db.session.flush()
    db.session.add(GroupMember(
        group_id=group.id, user_id=g.user.id, is_owner=True, avatar_color=g.user.avatar_color, joined_at=now,
    ))
    db.session.commit()
    return jsonify({
        "message": f"Group created! Share code {group.code} with your friends.",
        "group": serialize_group(group, g.user.id),
    }), 201


@groups_bp.post("/groups/join")
@verified_required
def join_group():
    data = request.get_json(silent=True) or {}
    code = (data.get("code") or "").strip().upper()
    if not code:
        return jsonify({"error": "Enter the invite code.", "fields": {"code": "Required."}}), 400
    group = GroupOrder.query.filter(db.func.upper(GroupOrder.code) == code).first()
    if not group:
        return jsonify({"error": "No group found with that code. Check it with your friend.", "fields": {"code": "Invalid code."}}), 404
    if _member_for(group, g.user.id):
        return jsonify({"message": "You're already part of this group.", "group": serialize_group(group, g.user.id)})
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    if len(group.members) >= group.max_members:
        return jsonify({"error": "This group is already full."}), 400
    db.session.add(GroupMember(
        group_id=group.id, user_id=g.user.id, avatar_color=g.user.avatar_color, joined_at=utcnow(),
    ))
    if group.owner_id != g.user.id:
        db.session.add(Notification(
            user_id=group.owner_id, title="A friend joined your group order 🎉",
            body=f"{g.user.name} joined {group.title}. They can now add their own picks.",
            icon="users",
        ))
    db.session.commit()
    return jsonify({
        "message": f"You joined {group.title}! Add your picks before the timer runs out.",
        "group": serialize_group(group, g.user.id),
    })


@groups_bp.get("/groups/<int:group_id>")
@auth_required(roles=["student"])
def group_detail(group_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    return jsonify({"group": serialize_group(group, g.user.id)})


@groups_bp.post("/groups/<int:group_id>/items")
@verified_required
def add_group_item(group_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    member = _member_for(group, g.user.id)
    if not member:
        return jsonify({"error": "Join this group with its invite code before adding items."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    data = request.get_json(silent=True) or {}
    try:
        menu_item_id = int(data.get("menu_item_id"))
        qty = int(data.get("qty") or 1)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid item."}), 400
    if qty < 1 or qty > 10:
        return jsonify({"error": "Quantity must be between 1 and 10."}), 400
    menu_item = db.session.get(MenuItem, menu_item_id)
    if not menu_item or menu_item.restaurant_id != group.restaurant_id:
        return jsonify({"error": "That item isn't on this group's restaurant menu."}), 400
    if not menu_item.is_available:
        return jsonify({"error": f"{menu_item.name} is currently unavailable."}), 400

    existing = GroupItem.query.filter_by(
        group_id=group.id, member_id=member.id, menu_item_id=menu_item.id, price=menu_item.price
    ).first()
    if existing:
        if existing.qty + qty > 10:
            return jsonify({"error": "You can add up to 10 of the same item."}), 400
        existing.qty += qty
    else:
        db.session.add(GroupItem(
            group_id=group.id, member_id=member.id, menu_item_id=menu_item.id, name=menu_item.name,
            price=menu_item.price, qty=qty, image=menu_item.image, is_veg=menu_item.is_veg,
        ))
    db.session.commit()
    return jsonify({"message": f"{menu_item.name} added to your picks.", "group": serialize_group(group, g.user.id)})


@groups_bp.put("/groups/<int:group_id>/items/<int:item_id>")
@verified_required
def update_group_item(group_id, item_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    member = _member_for(group, g.user.id)
    item = db.session.get(GroupItem, item_id)
    if not member or not item or item.group_id != group.id or item.member_id != member.id:
        return jsonify({"error": "You can only change items you added."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    data = request.get_json(silent=True) or {}
    try:
        qty = int(data.get("qty"))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid quantity."}), 400
    if qty <= 0:
        db.session.delete(item)
    elif qty > 10:
        return jsonify({"error": "You can add up to 10 of the same item."}), 400
    else:
        item.qty = qty
    db.session.commit()
    return jsonify({"group": serialize_group(group, g.user.id)})


@groups_bp.delete("/groups/<int:group_id>/items/<int:item_id>")
@verified_required
def delete_group_item(group_id, item_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    member = _member_for(group, g.user.id)
    item = db.session.get(GroupItem, item_id)
    if not member or not item or item.group_id != group.id or item.member_id != member.id:
        return jsonify({"error": "You can only remove items you added."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    db.session.delete(item)
    db.session.commit()
    return jsonify({"group": serialize_group(group, g.user.id)})


@groups_bp.post("/groups/<int:group_id>/demo-friends")
@verified_required
def add_demo_friends(group_id):
    """Demo helper: adds up to two campus friends (with picks) and auto-pays their demo share."""
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    if group.owner_id != g.user.id:
        return jsonify({"error": "Only the group owner can use the demo helper."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    slots = group.max_members - len(group.members)
    if slots <= 0:
        return jsonify({"error": "Your group is already full."}), 400
    existing_ids = {m.user_id for m in group.members if m.user_id}
    candidates = (
        User.query.filter(User.role == "student", User.is_active == True, User.is_verified == True,  # noqa: E712
                          ~User.id.in_(existing_ids or [-1]))
        .order_by(User.id.asc()).limit(8).all()
    )
    menu = [i for i in group.restaurant.menu_items if i.is_available]
    if not candidates or not menu:
        return jsonify({"error": "No demo friends or menu items are available right now."}), 400
    take = min(2, slots, len(candidates))
    rng = random.Random(group.id * 97 + g.user.id * 13)
    added = []
    for idx in range(take):
        friend = candidates[idx]
        member = GroupMember(
            group_id=group.id, user_id=friend.id, avatar_color=friend.avatar_color,
            is_demo=True, joined_at=utcnow(),
        )
        db.session.add(member)
        db.session.flush()
        picks = rng.sample(menu, k=min(len(menu), 2 if idx % 2 else 1))
        for mi in picks:
            db.session.add(GroupItem(
                group_id=group.id, member_id=member.id, menu_item_id=mi.id, name=mi.name,
                price=mi.price, qty=1, image=mi.image, is_veg=mi.is_veg,
            ))
        added.append(friend.name.split()[0])
    db.session.commit()
    return jsonify({
        "message": f"Demo friends {', '.join(added)} joined and picked their meals. They'll pay their own share when you settle.",
        "group": serialize_group(group, g.user.id),
    })


@groups_bp.post("/groups/<int:group_id>/checkout")
@verified_required
def checkout_group(group_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    if group.owner_id != g.user.id:
        return jsonify({"error": "Only the group owner can place the combined order."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    empty = [m.display_name().split()[0] for m in group.members if not m.items]
    if empty:
        return jsonify({"error": f"Waiting on {', '.join(empty)} to add at least one item before the order can be placed."}), 400

    breakdown, orders = finalize_group(group, award=True, commit=False)
    db.session.add(Notification(
        user_id=group.owner_id, title="Group order placed! 🎉",
        body=f"{group.title} was placed at {group.restaurant.name}. Total ₹{breakdown['total']} — everyone's share is settled in sandbox mode.",
        icon="users",
    ))
    for o in orders:
        if o.user_id != group.owner_id:
            db.session.add(Notification(
                user_id=o.user_id, title="Your group order is confirmed 🍽️",
                body=f"{group.title} at {group.restaurant.name}. Your share was ₹{o.total} — paid via the owner's sandbox checkout.",
                icon="shopping-bag",
            ))
    db.session.commit()
    return jsonify({
        "message": f"Group order placed! You saved ₹{breakdown['savings']} together with group perks.",
        "group": serialize_group(group, g.user.id),
        "orders": [o.to_dict(detail=True) for o in orders],
        "breakdown": breakdown,
    })


@groups_bp.post("/groups/<int:group_id>/cancel")
@verified_required
def cancel_group(group_id):
    group = db.session.get(GroupOrder, group_id)
    if not group:
        return jsonify({"error": "Group order not found."}), 404
    if group.owner_id != g.user.id:
        return jsonify({"error": "Only the group owner can cancel this group."}), 403
    try:
        _ensure_open(group)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    group.status = "cancelled"
    db.session.commit()
    return jsonify({"message": "Group order cancelled.", "group": serialize_group(group, g.user.id)})
