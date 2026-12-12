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
`);

// Lightweight migration so an older database from the standalone backend keeps working.
function addColumnIfMissing(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumnIfMissing("emails", "thread_status", "TEXT");
addColumnIfMissing("emails", "processing_status", "TEXT NOT NULL DEFAULT 'Pending'");

// SLA rules use the exact labels produced by the ML engine (nlp_engine.py):
//   categories: Bug Report | Refund Request | General Inquiry | Spam   (+ Unclassified fallback)
//   urgency:    Low | Medium | High | Critical
// Base hours mirror the ML engine's SLA_HOURS, tightened as urgency rises.
export const SLA_CATEGORIES = ["Bug Report", "Refund Request", "General Inquiry", "Spam", "Unclassified"];
export const URGENCY_LEVELS = ["Low", "Medium", "High", "Critical"];
const BASE_HOURS = { "Bug Report": 4, "Refund Request": 24, "General Inquiry": 48, Spam: 72, Unclassified: 24 };
const URGENCY_FACTOR = { Low: 2, Medium: 1, High: 0.5, Critical: 0.25 };

const seedRule = db.prepare("INSERT OR IGNORE INTO sla_rules (category, urgency, deadline_hours) VALUES (?, ?, ?)");
db.transaction(() => {
  for (const category of SLA_CATEGORIES) {
    for (const urgency of URGENCY_LEVELS) {
      // Bug Report / Critical stays at the ML engine's 4h target; other combos scale from base.
      const hours = category === "Bug Report"
        ? { Low: 24, Medium: 12, High: 8, Critical: 4 }[urgency]
        : Math.max(1, Math.round(BASE_HOURS[category] * URGENCY_FACTOR[urgency]));
      seedRule.run(category, urgency, hours);
    }
  }
})();

console.log("HackIgnite database connected successfully!");
export default db;
