import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import db from "../config/db.js";
import { ingestPreclassified } from "./ticketService.js";

const DATASET = path.join(path.dirname(fileURLToPath(import.meta.url)), "../data/sample-emails.json");

/**
 * Loads data/sample-emails.json (pre-classified demo emails with timestamps relative to "now")
 * through the duplicate / follow-up / new-ticket rules. Safe to run repeatedly:
 * emails with a Message-ID that already exists are reported as duplicates.
 */
export function seedSampleData() {
  const items = JSON.parse(fs.readFileSync(DATASET, "utf8"));
  const now = Date.now();
  return db.transaction(() =>
    items.map(item => {
      const receivedAt = item.receivedAt || new Date(now + (item.offsetMinutesFromNow || 0) * 60 * 1000).toISOString();
      const outcome = ingestPreclassified({ ...item, receivedAt });
      return { ...outcome, messageId: item.messageId ?? null, subject: item.subject };
    })
  )();
}
