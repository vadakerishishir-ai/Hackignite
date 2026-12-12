# HackIgnite – Smart Email Triage (Backend + ML Engine, integrated)

```
Email (JSON / CSV)  ->  Node API :5000  ->  Python ML engine :5001
                          |   (SQLite)        classify · sentiment · urgency
                          |                   extract · duplicate/follow-up · escalation
                          v
              ticket + history + SLA deadline
```

* `backend/`   – Node.js + Express + SQLite (Member 2)
* `ml-engine/` – Flask + scikit-learn NLP service (Member 3)

## Setup & run
**Windows (PowerShell):** `.\setup.ps1` once, then `.\start.ps1`
**Mac/Linux:** `./setup.sh` once, then `./start.sh`

Manual: start `ml-engine` (`python app.py`) first, then `backend` (`npm run dev`).
Check both: `GET http://localhost:5000/api/health`.

## What happens when an email is ingested
`POST /api/emails/ingest` and `POST /api/emails/bulk-upload` both run every email through the ML engine:

| ML result | Backend action |
|---|---|
| `NEW_TICKET` | Creates ticket (category, urgency, sentiment, confidence, order IDs, summary, requested action) + SLA deadline from `sla_rules` |
| `FOLLOW_UP` | Attaches email to the existing ticket, applies urgency escalation (never lowers urgency), tightens SLA deadline, logs history |
| `DUPLICATE` | Links email to the existing ticket, creates nothing new, logs "Duplicate email suppressed" |
| ML engine down | Ticket still created as `Unclassified` (email never lost). Fix later with `POST /api/emails/:id/reprocess` |

Only **open** tickets (`Open / In Progress / Pending`) from the **same sender** are sent to the ML engine for matching, so a resolved ticket is never reopened by a new email.

## Integration fixes made
* SLA rules were seeded with `General/Delivery/Refund` × `High/Normal/Low`, which never matched the ML labels. They're now `Bug Report / Refund Request / General Inquiry / Spam / Unclassified` × `Low / Medium / High / Critical`. Edit via `PATCH /api/sla/rules/:id`. (Existing DB files keep old rules – delete `backend/database/` to reseed.)
* Default urgency `Normal` → `Medium` (ML ladder).
* DB rows are converted to the ML engine's `existing_tickets` shape (`sender_email, subject, body, order_ids, urgency`).
* ML engine loads models via absolute paths (works from any directory), no debug reloader, and returns clean errors.
* `dotenv` now loads before other modules, so `.env` settings apply.
* New: `emails.thread_status`, `emails.processing_status`, `/api/health`, `/api/dashboard/sentiment`, ticket detail includes its emails, dashboard shows overdue/duplicate/follow-up counts.

## API (unchanged routes + new)
Emails: `POST /api/emails/ingest`, `GET /api/emails`, `POST /api/emails/bulk-upload` (CSV `sender,subject,body`), **`POST /api/emails/:id/reprocess`**
Tickets: `POST/GET /api/tickets`, `GET/PATCH /api/tickets/:id`, `PATCH /api/tickets/:id/status`, `GET /api/tickets/:id/history`
Dashboard: `GET /api/dashboard/stats | categories | priority | sentiment`
SLA: `GET /api/sla/rules`, `PATCH /api/sla/rules/:id`, `GET /api/sla/ticket/:id`

## Config (`backend/.env`)
`PORT=5000`, `NLP_SERVICE_URL=http://127.0.0.1:5001`, `NLP_TIMEOUT_MS=15000`

## Known limitation
The model's training data only has 4 categories (Bug Report, Refund Request, General Inquiry, Spam), so delivery-delay emails (see `sample_emails.csv`) tend to land in "Refund Request". Add a "Delivery" category to `ml-engine/generate_dataset.py`, retrain, and add matching rows to `sla_rules`.
