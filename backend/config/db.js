import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.join(currentDir, "../database");
fs.mkdirSync(databaseDir, { recursive: true });

const db = new Database(path.join(databaseDir, "hackignite.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_email TEXT,
  category TEXT DEFAULT 'Unclassified',
  urgency TEXT DEFAULT 'Medium',
  sentiment TEXT DEFAULT 'Neutral',
  confidence REAL,
  summary TEXT,
  order_id TEXT,
  requested_action TEXT,
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT,
  sla_deadline TEXT,
  reply_draft TEXT
);

CREATE TABLE IF NOT EXISTS emails (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ticket_id INTEGER,
  thread_status TEXT,
  processing_status TEXT NOT NULL DEFAULT 'Pending',
  FOREIGN KEY(ticket_id) REFERENCES tickets(id)
);

CREATE TABLE IF NOT EXISTS ticket_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  details TEXT,
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sla_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  urgency TEXT NOT NULL,
  deadline_hours INTEGER NOT NULL CHECK(deadline_hours > 0),
  UNIQUE(category, urgency)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

// Lightweight migration so an older database from the standalone backend keeps working.
function addColumnIfMissing(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumnIfMissing("emails", "thread_status", "TEXT");
addColumnIfMissing("emails", "processing_status", "TEXT NOT NULL DEFAULT 'Pending'");
// Email headers used for threading (Message-ID duplicate detection / In-Reply-To follow-ups).
addColumnIfMissing("emails", "message_id", "TEXT");
addColumnIfMissing("emails", "in_reply_to", "TEXT");
db.exec(`
CREATE INDEX IF NOT EXISTS idx_emails_message_id ON emails(message_id);
CREATE INDEX IF NOT EXISTS idx_emails_ticket_id ON emails(ticket_id);
CREATE INDEX IF NOT EXISTS idx_tickets_customer ON tickets(customer_email);
`);

// SLA rules use the exact labels produced by the ML engine (nlp_engine.py):
//   categories: Bug Report | Refund Request | General Inquiry | Spam   (+ Unclassified fallback)
//   urgency:    Low | Medium | High | Critical
// Defaults follow the SLA spec and the ML engine's SLA_HOURS: Bug 4h, Refund 24h, Inquiry 48h, Spam = no SLA.
// The table is category x urgency so any cell can be tightened later (PATCH /api/sla/rules/:id or PUT /api/sla/config).
export const SLA_CATEGORIES = ["Bug Report", "Refund Request", "General Inquiry", "Unclassified"];
// Categories that never get a deadline (from the SLA module: Spam => "No SLA").
export const NO_SLA_CATEGORIES = ["Spam"];
export const URGENCY_LEVELS = ["Low", "Medium", "High", "Critical"];
const DEFAULT_HOURS = { "Bug Report": 4, "Refund Request": 24, "General Inquiry": 48, Unclassified: 24 };

// Older databases were seeded with a Spam SLA; spam is now "No SLA".
db.prepare("DELETE FROM sla_rules WHERE category = 'Spam'").run();

const upsertRule = db.prepare(`
  INSERT INTO sla_rules (category, urgency, deadline_hours) VALUES (?, ?, ?)
  ON CONFLICT(category, urgency) DO UPDATE SET deadline_hours = excluded.deadline_hours
`);
const seedRule = db.prepare("INSERT OR IGNORE INTO sla_rules (category, urgency, deadline_hours) VALUES (?, ?, ?)");

db.transaction(() => {
  // One-time upgrade: the first integrated version seeded urgency-scaled hours (e.g. Refund/High = 12h).
  // If the table still holds exactly those untouched defaults, switch it to the flat per-category defaults.
  const migrated = db.prepare("SELECT value FROM settings WHERE key = 'sla_rules_version'").get();
  if (!migrated) {
    const OLD_FACTOR = { Low: 2, Medium: 1, High: 0.5, Critical: 0.25 };
    const oldDefault = (category, urgency) => category === "Bug Report"
      ? { Low: 24, Medium: 12, High: 8, Critical: 4 }[urgency]
      : Math.max(1, Math.round(DEFAULT_HOURS[category] * OLD_FACTOR[urgency]));
    const rows = db.prepare("SELECT category, urgency, deadline_hours FROM sla_rules").all();
    const untouchedOldDefaults = rows.length > 0 && rows.every(r =>
      DEFAULT_HOURS[r.category] !== undefined && r.deadline_hours === oldDefault(r.category, r.urgency));
    if (untouchedOldDefaults) {
      for (const category of SLA_CATEGORIES) for (const urgency of URGENCY_LEVELS) upsertRule.run(category, urgency, DEFAULT_HOURS[category]);
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('sla_rules_version', '2')").run();
  }
  for (const category of SLA_CATEGORIES) {
    for (const urgency of URGENCY_LEVELS) seedRule.run(category, urgency, DEFAULT_HOURS[category]);
  }
})();

console.log("HackIgnite database connected successfully!");
export default db;
