import db from "../config/db.js";
import { parse } from "csv-parse/sync";
import { processStoredEmail } from "../services/ticketService.js";

function storeEmail(sender, subject, body) {
  const receivedAt = new Date().toISOString();
  const result = db.prepare("INSERT INTO emails (sender, subject, body, received_at) VALUES (?, ?, ?, ?)")
    .run(sender, subject, body, receivedAt);
  return { id: Number(result.lastInsertRowid), sender, subject, body, receivedAt };
}

function summarize(result) {
  const a = result.analysis;
  return {
    outcome: result.outcome,
    ticketId: result.ticketId,
    ...(result.escalated !== undefined && { escalated: result.escalated }),
    ...(result.warning && { warning: result.warning }),
    ...(a && {
      category: a.classification.category,
      confidence: a.classification.confidence,
      urgency: a.urgency.final_urgency,
      sentiment: a.sentiment.label,
      slaHours: a.sla_hours,
      threading: a.threading
    })
  };
}

export async function ingestEmail(req, res) {
  const { sender, subject, body } = req.body || {};
  if (!sender?.trim() || !subject?.trim() || !body?.trim()) {
    return res.status(400).json({ success: false, message: "Sender, subject and body are required" });
  }
  const email = storeEmail(sender.trim(), subject.trim(), body.trim());
  const result = await processStoredEmail(email);
  res.status(201).json({
    success: true,
    message: "Email received and processed",
    data: { emailId: email.id, sender: email.sender, subject: email.subject, body: email.body, receivedAt: email.receivedAt, ...summarize(result) }
  });
}

export function getEmails(req, res, next) {
  try {
    const emails = db.prepare("SELECT * FROM emails ORDER BY id DESC").all();
    res.json({ success: true, count: emails.length, data: emails });
  } catch (error) { next(error); }
}

/** Re-run the pipeline for an email that fell back to "Unclassified" (e.g. NLP was offline). */
export async function reprocessEmail(req, res) {
  const email = db.prepare("SELECT * FROM emails WHERE id = ?").get(req.params.id);
  if (!email) return res.status(404).json({ success: false, message: "Email not found" });
  if (email.processing_status !== "Fallback") {
    return res.status(400).json({ success: false, message: "Only emails processed without ML classification can be reprocessed" });
  }
  // The placeholder ticket created by the fallback is removed (its history cascades) and replaced.
  const oldTicketId = email.ticket_id;
  db.prepare("UPDATE emails SET ticket_id = NULL WHERE id = ?").run(email.id);
  const result = await processStoredEmail(email);
  if (result.outcome === "FALLBACK_TICKET") {
    return res.status(503).json({ success: false, message: result.warning });
  }
  if (oldTicketId && oldTicketId !== result.ticketId) {
    const stillLinked = db.prepare("SELECT COUNT(*) AS c FROM emails WHERE ticket_id = ?").get(oldTicketId).c;
    if (!stillLinked) db.prepare("DELETE FROM tickets WHERE id = ?").run(oldTicketId);
  }
  res.json({ success: true, message: "Email reprocessed", data: { emailId: email.id, ...summarize(result) } });
}

export async function bulkUploadEmails(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "Please upload a CSV file using field name 'file'" });
    const records = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true });
    if (!records.length) return res.status(400).json({ success: false, message: "CSV file contains no records" });

    const required = ["sender", "subject", "body"];
    const headers = Object.keys(records[0] || {});
    const missing = required.filter(key => !headers.includes(key));
    if (missing.length) return res.status(400).json({ success: false, message: `Missing CSV columns: ${missing.join(", ")}` });

    let successful = 0;
    const errors = [];
    const tickets = [];
    // Sequential on purpose: each email must see tickets created by the previous ones
    // so duplicates / follow-ups inside the same CSV are detected.
    for (const [index, record] of records.entries()) {
      const sender = record.sender?.trim();
      const subject = record.subject?.trim();
      const body = record.body?.trim();
      if (!sender || !subject || !body) {
        errors.push({ row: index + 2, message: "Sender, subject and body are required" });
        continue;
      }
      try {
        const email = storeEmail(sender, subject, body);
        const result = await processStoredEmail(email);
        tickets.push({ row: index + 2, emailId: email.id, ...summarize(result) });
        successful++;
      } catch (err) {
        errors.push({ row: index + 2, message: err.message });
      }
    }
    res.json({ success: true, message: "Bulk email upload completed", totalRecords: records.length, successful, failed: errors.length, errors, results: tickets });
  } catch (error) {
    if (error.code === "CSV_INVALID_RECORD_LENGTH" || error.code === "CSV_RECORD_INCONSISTENT_COLUMNS") {
      return res.status(400).json({ success: false, message: "CSV rows have inconsistent columns" });
    }
    next(error);
  }
}
