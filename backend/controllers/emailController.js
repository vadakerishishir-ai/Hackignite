import db from "../config/db.js";
import { parse } from "csv-parse/sync";
import { insertEmail, processStoredEmail } from "../services/ticketService.js";
import { enrichTicket, toIso } from "../services/slaService.js";

/** Optional email headers accepted on ingest: messageId, inReplyTo, receivedAt (camelCase or snake_case). */
function readHeaders(source = {}) {
  return {
    messageId: String(source.messageId ?? source.message_id ?? "").trim() || null,
    inReplyTo: String(source.inReplyTo ?? source.in_reply_to ?? "").trim() || null,
    receivedAt: source.receivedAt ?? source.received_at ?? null
  };
}

function summarize(result) {
  const a = result.analysis;
  const ticket = result.ticketId ? db.prepare("SELECT * FROM tickets WHERE id = ?").get(result.ticketId) : null;
  const sla = ticket ? enrichTicket(ticket) : null;
  return {
    outcome: result.outcome,
    ticketId: result.ticketId,
    ...(result.escalated !== undefined && { escalated: result.escalated }),
    ...(result.warning && { warning: result.warning }),
    ...(sla && { slaDeadline: sla.sla_deadline, slaState: sla.sla_state, sla: sla.sla }),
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
  const headers = readHeaders(req.body);
  if (headers.receivedAt && !toIso(headers.receivedAt)) {
    return res.status(400).json({ success: false, message: "receivedAt must be a valid date" });
  }
  const email = insertEmail({ sender: sender.trim(), subject: subject.trim(), body: body.trim(), ...headers });
  const result = await processStoredEmail(email);
  res.status(201).json({
    success: true,
    message: "Email received and processed",
    data: {
      emailId: email.id, sender: email.sender, subject: email.subject, body: email.body, receivedAt: email.receivedAt,
      messageId: email.messageId, inReplyTo: email.inReplyTo, ...summarize(result)
    }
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

  // Remove the old placeholder whenever it was replaced - including when the NLP service is still down
  // and a brand-new fallback ticket was created (otherwise orphan tickets pile up).
  if (oldTicketId && oldTicketId !== result.ticketId) {
    const stillLinked = db.prepare("SELECT COUNT(*) AS c FROM emails WHERE ticket_id = ?").get(oldTicketId).c;
    if (!stillLinked) db.prepare("DELETE FROM tickets WHERE id = ?").run(oldTicketId);
  }
  if (result.outcome === "FALLBACK_TICKET") {
    return res.status(503).json({ success: false, message: result.warning });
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
    // Optional CSV columns: messageId, inReplyTo, receivedAt.
    for (const [index, record] of records.entries()) {
      const sender = record.sender?.trim();
      const subject = record.subject?.trim();
      const body = record.body?.trim();
      if (!sender || !subject || !body) {
        errors.push({ row: index + 2, message: "Sender, subject and body are required" });
        continue;
      }
      const extra = readHeaders(record);
      if (extra.receivedAt && !toIso(extra.receivedAt)) {
        errors.push({ row: index + 2, message: "receivedAt must be a valid date" });
        continue;
      }
      try {
        const email = insertEmail({ sender, subject, body, ...extra });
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
