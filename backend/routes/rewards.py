"""Rewards & loyalty routes."""
from flask import Blueprint, g, jsonify, request

from services.auth import auth_required
from services.rewards import claim_challenge, get_rewards_payload, redeem_reward

rewards_bp = Blueprint("rewards", __name__)


@rewards_bp.get("/rewards")
@auth_required(roles=["student"])
def rewards_home():
    return jsonify(get_rewards_payload(g.user))


@rewards_bp.post("/rewards/challenges/<int:challenge_id>/claim")
@auth_required(roles=["student"])
def claim(challenge_id):
    try:
        points = claim_challenge(g.user, challenge_id)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({
        "message": f"Challenge complete! +{points} points added to your wallet.",
        "points_awarded": points,
        "rewards": get_rewards_payload(g.user),
    })


@rewards_bp.post("/rewards/redeem")
@auth_required(roles=["student"])
def redeem():
    data = request.get_json(silent=True) or {}
    try:
        redemption = redeem_reward(g.user, data.get("reward_id") or "")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({
        "message": f"Reward unlocked! Use code {redemption.code} at checkout.",
        "redemption": redemption.to_dict(),
        "rewards": get_rewards_payload(g.user),
    })
