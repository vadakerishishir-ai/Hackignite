#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
(cd ml-engine && python3 -m venv venv && ./venv/bin/pip install -r requirements.txt && ./venv/bin/python train_models.py)
(cd backend && [ -f .env ] || cp .env.example .env; npm install)
echo "Setup complete. Run ./start.sh"
