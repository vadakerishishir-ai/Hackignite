# HackIgnite - Member 2 Backend

Node.js + Express + SQLite backend starter for Member 2.

## Requirements
- Node.js (current LTS recommended)
- npm

## Setup
1. Extract this folder.
2. Open PowerShell in this folder.
3. Install packages:
   ```powershell
   npm install
   ```
4. Copy `.env.example` to `.env` (optional; defaults to port 5000).
5. Start:
   ```powershell
   npm run dev
   ```
6. Open `http://localhost:5000`.

The SQLite database is created automatically at `database/hackignite.db`.

## Routes

### Emails
- `POST /api/emails/ingest` - JSON `{ "sender": "...", "subject": "...", "body": "..." }`
- `GET /api/emails` - list stored emails
- `POST /api/emails/bulk-upload` - multipart form-data, file field name `file`, CSV headers `sender,subject,body`

PowerShell CSV test:
```powershell
curl.exe -X POST http://localhost:5000/api/emails/bulk-upload -F "file=@sample_emails.csv"
```

### Tickets
- `POST /api/tickets` - create a ticket; requires `customer_email` and `summary`
- `GET /api/tickets`
- `GET /api/tickets/:id`
- `PATCH /api/tickets/:id` - update allowed fields
- `PATCH /api/tickets/:id/status` - body `{ "status": "In Progress" }`
- `GET /api/tickets/:id/history`

### Dashboard
- `GET /api/dashboard/stats`
- `GET /api/dashboard/categories`
- `GET /api/dashboard/priority`

### SLA scaffolding
- `GET /api/sla/rules`
- `PATCH /api/sla/rules/:id` - body `{ "deadline_hours": 12 }`
- `GET /api/sla/ticket/:id`

## Important integration notes
- This is a standalone backend foundation. NLP classification is not yet connected.
- `services/ticketService.js` provides a basic helper to create a ticket from an email and classification object. Integrate Member 3's Python NLP service before calling it in the email ingestion workflow.
- SLA rules are seeded with simple starter values. Replace/align them with Member 4's actual SLA logic and agreed category/urgency labels.
- Duplicate/follow-up matching is not implemented here; it should use Member 3's matching logic during integration.
- Do not overwrite an existing team's shared database without backing it up. This ZIP creates a new database when run from its own extracted folder.
