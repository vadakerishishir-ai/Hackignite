# HackIgnite backend (Node.js + Express + SQLite)

See the project-level `../README.md` for architecture, the full API, SLA behaviour and setup.

Quick start: `cp .env.example .env && npm install && npm run dev` (start `../ml-engine` first: `python app.py`).
The SQLite database is created automatically at `database/hackignite.db`.

Bulk CSV test: `curl -X POST http://localhost:5000/api/emails/bulk-upload -F "file=@sample_emails.csv"`
SLA demo data:  `curl -X POST http://localhost:5000/api/sla/seed`
