"""CampusAI meal recommendation API."""
from flask import Blueprint, g, jsonify, request

from services.ai_engine import recommend_meals
from services.auth import auth_required

ai_bp = Blueprint("ai", __name__)


@ai_bp.post("/ai/recommend")
@auth_required(roles=["student"])
def recommend():
    data = request.get_json(silent=True) or {}
    try:
        result = recommend_meals(g.user, data, seed=data.get("seed") or 0)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    result["generated_for"] = g.user.name
    return jsonify(result)
