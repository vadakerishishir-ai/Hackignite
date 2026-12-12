# HackIgnite – Smart Email Triage (Backend + ML Engine + SLA, integrated)

```
Email (JSON / CSV)  ->  Node API :5000  ->  Python ML engine :5001
                          |   (SQLite)        classify · sentiment · urgency
                          |                   extract · duplicate/follow-up · escalation
                          v
        ticket + history + SLA deadline  ->  live SLA state (On track / Warning / Breached)
```

* `backend/`   – Node.js + Express + SQLite (Member 2) **+ SLA engine (Member 4, now merged in)**
* `ml-engine/` – Flask + scikit-learn NLP service (Member 3)

## Setup & run
**Windows (PowerShell):** `.\setup.ps1` once, then `.\start.ps1`
**Mac/Linux:** `./setup.sh` once, then `./start.sh`

Manual: start `ml-engine` (`python app.py`) first, then `backend` (`npm run dev`).
Check both: `GET http://localhost:5000/api/health`.

## What happens when an email is ingested
`POST /api/emails/ingest` and `POST /api/emails/bulk-upload` run every email through this pipeline:

| Step | Result |
|---|---|
| Same `messageId` already stored | **Duplicate** – linked to the existing ticket, nothing new created (no ML call) |
| ML says `DUPLICATE` | Same – "Duplicate email suppressed" in the ticket history |
| ML says `FOLLOW_UP` (or `inReplyTo` points at an open ticket) | Attached to the ticket, urgency escalated (never lowered), SLA deadline tightened if urgency rose |
| ML says `NEW_TICKET` | Ticket created. **Deadline = email received time + SLA hours** (`null` for Spam) |
| ML engine down | Ticket still created as `Unclassified`; fix later with `POST /api/emails/:id/reprocess` |

Only **open** tickets (`Open / In Progress / Pending`) are matched, so a resolved ticket is never reopened by a new email.

Optional ingest fields (JSON body, or CSV columns): `messageId`, `inReplyTo`, `receivedAt` (ISO date; defaults to now).

## SLA (merged from the standalone `email-management-system`)
* **Rules** live in the `sla_rules` table (category × urgency). Defaults: Bug Report 4h, Refund Request 24h, General Inquiry 48h, Unclassified 24h, **Spam = no SLA**. Edit with `PATCH /api/sla/rules/:id` or `PUT /api/sla/config`.
* **Live state** is added to every ticket (`sla_state` + `sla` object with `badge`, `timeText`, `alert`, `escalated`, `message`):
  `ON_TRACK` · `APPROACHING_BREACH` (≤ warning threshold, default 60 min) · `OVERDUE` (escalate) · `RESOLVED` (monitoring stopped; also for `Closed`) · `NO_SLA`.
* Changing a ticket's `category`/`urgency` re-derives its deadline from its creation time (unless you send `sla_deadline`).

## API
**Emails:** `POST /api/emails/ingest`, `GET /api/emails`, `POST /api/emails/bulk-upload` (CSV `sender,subject,body[,messageId,inReplyTo,receivedAt]`), `POST /api/emails/:id/reprocess`

**Tickets:** `POST/GET /api/tickets` (`?sla_state=OVERDUE&status=Open`), `GET/PATCH /api/tickets/:id`, `PATCH /api/tickets/:id/status`, **`PATCH /api/tickets/:id/resolve`**, `GET /api/tickets/:id/history`, **`GET /api/tickets/alerts/summary`**

**SLA:** `GET /api/sla/rules`, `PATCH /api/sla/rules/:id`, `GET /api/sla/ticket/:id`, **`GET/PUT /api/sla/config`**, **`GET /api/sla/alerts`**, **`POST /api/sla/seed`**

**Dashboard:** `GET /api/dashboard/stats | categories | priority | sentiment` (stats now include `onTrack`, `approachingBreach`, `overdueTickets`, `noSla`)

`PUT /api/sla/config` body: `{ "warningThresholdMinutes": 90, "rules": [{ "category": "Bug Report", "urgency": "Critical", "deadline_hours": 2 }] }`

### Demo
```bash
curl -X POST http://localhost:5000/api/sla/seed      # loads backend/data/sample-emails.json (tickets in every SLA state,
curl http://localhost:5000/api/sla/alerts            #  one follow-up, one duplicate). Re-running it only produces duplicates.
```

## Config (`backend/.env`)
`PORT=5000`, `NLP_SERVICE_URL=http://127.0.0.1:5001`, `NLP_TIMEOUT_MS=15000`, `SLA_WARNING_MINUTES=60`
ML engine: `ML_PORT=5001`, `ML_HOST=127.0.0.1`

## Integration notes (what changed vs. the two original projects)
* The standalone SLA app (in-memory, port 3000, `sla.js` + `server.js`) was ported into `backend/services/slaService.js` and uses the SQLite rules/tickets instead of arrays. Its dataset is `backend/data/sample-emails.json` (the original file was named `". sample-emails.json"`, with a stray leading dot + space, so it could never be found).
* SLA rules: urgency-scaled hours (e.g. Refund/High = 12h) were replaced by flat per-category hours matching the SLA spec and the ML engine's `SLA_HOURS`; the table is still category × urgency so any cell can be tightened. Existing databases are upgraded once, **only if** the rules are still the untouched old defaults; customised rules are kept. Spam rules are removed (Spam has no SLA).
* New ticket deadlines now use the email's **received time**, not the processing time.
* Message-ID / In-Reply-To threading added (`emails.message_id`, `emails.in_reply_to`); the ML engine accepts an `in_reply_to_ticket_id` hint.
* Fixed: sender addresses with `+` (e.g. `john+shop@mail.com`) never matched their own threads (ML regex dropped the `+part`).
* Fixed: repeated failed `reprocess` calls left orphan placeholder tickets behind.
* Fixed: `PATCH /api/tickets/:id` accepted any status/urgency/date string; it is now validated.
* ML engine binds to `127.0.0.1` by default (was `0.0.0.0`).
* Not carried over: the standalone `DELETE /tickets` reset (would wipe a real database – delete `backend/database/` instead) and `versal.json` (Vercel config for the in-memory app; this backend needs a persistent disk for SQLite).

## Known limitation
The model's training data only has 4 categories (Bug Report, Refund Request, General Inquiry, Spam), so delivery-delay emails (see `backend/sample_emails.csv`) tend to land in "Refund Request". Add a "Delivery" category to `ml-engine/generate_dataset.py`, retrain, and add matching rows to `sla_rules`.
