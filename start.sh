#!/usr/bin/env bash
cd "$(dirname "$0")"
(cd ml-engine && ./venv/bin/python app.py) & ML=$!
trap "kill $ML 2>/dev/null" EXIT
for i in $(seq 1 40); do curl -sf http://127.0.0.1:5001/health >/dev/null && break; sleep 1; done
cd backend && npm start
