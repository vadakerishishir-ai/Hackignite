import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from nlp_engine import process_email

app = Flask(__name__)
CORS(app)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "Member 3 Python ML Engine"}), 200


@app.route("/process-email", methods=["POST"])
def handle_process_email():
    data = request.get_json(silent=True)
    if not data or not isinstance(data.get("email"), dict):
        return jsonify({"error": "Missing 'email' object in request body"}), 400

    existing_tickets = data.get("existing_tickets") or []
    if not isinstance(existing_tickets, list):
        return jsonify({"error": "'existing_tickets' must be a list"}), 400

    try:
        result = process_email(data["email"], existing_tickets)
    except Exception as exc:  # keep the API alive; Node falls back gracefully
        app.logger.exception("process_email failed")
        return jsonify({"error": f"ML processing failed: {exc}"}), 500
    return jsonify(result), 200


if __name__ == "__main__":
    port = int(os.environ.get("ML_PORT", 5001))
    # debug reloader disabled: it would load all models twice
    # Bound to localhost by default (the Node backend talks to 127.0.0.1); set ML_HOST=0.0.0.0 to expose it.
    app.run(host=os.environ.get("ML_HOST", "127.0.0.1"), port=port, debug=False)
