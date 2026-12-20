"""Swiggy CampusPass — Flask REST API entry point.

Run locally:
    python app.py
The database is created and seeded automatically on first run.
"""
import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from extensions import cors, db

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def create_app(config_override=None, auto_seed=True):
    app = Flask(__name__)
    db_path = (BASE_DIR / "database" / "campuspass.db").as_posix()
    app.config.update(
        SECRET_KEY=os.environ.get("SECRET_KEY", "campuspass-demo-secret-change-in-production"),
        SQLALCHEMY_DATABASE_URI=os.environ.get("DATABASE_URL", f"sqlite:///{db_path}"),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        JSON_SORT_KEYS=False,
        MAX_CONTENT_LENGTH=2 * 1024 * 1024,
    )
    if config_override:
        app.config.update(config_override)

    (BASE_DIR / "database").mkdir(parents=True, exist_ok=True)
    db.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": os.environ.get("CORS_ORIGINS", "*")}})

    # Blueprints
    from routes.admin import admin_bp
    from routes.ai import ai_bp
    from routes.auth import auth_bp
    from routes.dashboard import dashboard_bp
    from routes.groups import groups_bp
    from routes.meta import meta_bp
    from routes.orders import orders_bp
    from routes.partner import partner_bp
    from routes.restaurants import restaurants_bp
    from routes.rewards import rewards_bp
    from routes.subscriptions import subscriptions_bp

    for bp in (meta_bp, auth_bp, restaurants_bp, orders_bp, subscriptions_bp, ai_bp, groups_bp,
               rewards_bp, dashboard_bp, partner_bp, admin_bp):
        app.register_blueprint(bp, url_prefix="/api")

    @app.get("/api/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "Swiggy CampusPass API (prototype)",
            "demo_mode": True,
            "swiggy_integration": "simulated — no live Swiggy APIs are used",
        })

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "The requested resource was not found."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_err):
        return jsonify({"error": "Method not allowed for this endpoint."}), 405

    @app.errorhandler(413)
    def too_large(_err):
        return jsonify({"error": "Request payload is too large."}), 413

    @app.errorhandler(Exception)
    def unhandled(err):
        if isinstance(err, HTTPException):
            return jsonify({"error": err.description or "Request failed."}), err.code
        db.session.rollback()
        app.logger.exception("Unhandled error: %s", err)
        return jsonify({"error": "Something went wrong on our side. Please try again."}), 500

    # Single-service deployment: when a production React build exists at
    # ../frontend/dist, serve it from Flask with SPA history fallback.
    frontend_dist = (BASE_DIR.parent / "frontend" / "dist").resolve()
    if (frontend_dist / "index.html").exists():
        from flask import send_from_directory

        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def serve_spa(path):
            if path.startswith("api/") or path == "api":
                return jsonify({"error": "The requested resource was not found."}), 404
            candidate = (frontend_dist / path).resolve()
            if path and candidate.is_file() and frontend_dist in candidate.parents:
                return send_from_directory(
                    frontend_dist, path, max_age=31536000 if path.startswith("assets/") else 3600
                )
            response = send_from_directory(frontend_dist, "index.html", max_age=0)
            response.headers["Cache-Control"] = "no-cache"
            return response

    with app.app_context():
        from models import User
        from services.seed import seed_database
        db.create_all()
        if auto_seed and User.query.count() == 0:
            seed_database()

    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host="127.0.0.1", port=port, debug=debug, use_reloader=False)
