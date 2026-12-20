"""Public metadata: colleges, cuisines and platform constants."""
from flask import Blueprint, jsonify

from constants import AI_GOALS, COLLEGES, CUISINES, DIET_OPTIONS, MEAL_TYPES

meta_bp = Blueprint("meta", __name__)


@meta_bp.get("/meta")
def get_meta():
    return jsonify({
        "colleges": COLLEGES,
        "cuisines": CUISINES,
        "diet_options": DIET_OPTIONS,
        "meal_types": MEAL_TYPES,
        "ai_goals": AI_GOALS,
        "demo_mode": True,
        "integration_notice": (
            "CampusPass is an independent prototype built for the Swiggy Food for Thought Challenge 2.0. "
            "It is not integrated with Swiggy's live services; payments, delivery tracking and maps are simulated."
        ),
        "demo_accounts": [
            {"role": "student", "label": "Aarav Sharma · Student", "email": "aarav@campuspass.in", "password": "demo1234"},
            {"role": "partner", "label": "Madras Tiffin House · Partner", "email": "partner@campuspass.in", "password": "demo1234"},
            {"role": "admin", "label": "CampusPass Ops · Admin", "email": "admin@campuspass.in", "password": "demo1234"},
        ],
    })
