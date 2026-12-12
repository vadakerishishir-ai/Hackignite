import db from "../config/db.js";
import { analyzeEmail } from "./nlpClient.js";

const OPEN_STATUSES = ["Open", "In Progress", "Pending"];
const URGENCY_RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 };

function addHistory(ticketId, action, details) {
  db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)").run(ticketId, action, details);
}

/** SLA deadline (ISO string) from the sla_rules table; falls back to the ML engine's suggestion. */
export function computeSlaDeadline(category, urgency, fromIso, fallbackHours = 24) {
  const rule = db.prepare("SELECT deadline_hours FROM sla_rules WHERE category = ? AND urgency = ?").get(category, urgency);
  const hours = rule?.deadline_hours ?? fallbackHours;
  return new Date(new Date(fromIso).getTime() + hours * 3600 * 1000).toISOString();
}

/**
 * Builds the `existing_tickets` payload the ML engine expects, from the DB.
 * Only OPEN tickets from the same sender are sent (the engine only matches same-sender threads anyway).
 * One entry per linked email (latest 5) so duplicates/follow-ups can match any earlier message in the thread.
 */
function buildExistingTickets(senderEmail) {
  const tickets = db.prepare(`
    SELECT id, customer_email, urgency, order_id FROM tickets
    WHERE lower(customer_email) = ? AND status IN (${OPEN_STATUSES.map(() => "?").join(",")})
  `).all(senderEmail.toLowerCase(), ...OPEN_STATUSES);

  const entries = [];
  for (const t of tickets) {
    const orderIds = (t.order_id || "").split(",").map(o => o.trim()).filter(Boolean);
    const emails = db.prepare("SELECT subject, body FROM emails WHERE ticket_id = ? ORDER BY id DESC LIMIT 5").all(t.id);
    for (const e of emails) {
      entries.push({
        id: t.id,
        sender_email: t.customer_email,
        subject: e.subject,
        body: e.body,
        order_ids: orderIds,
        urgency: t.urgency
      });
    }
  }
  return entries;
}

function extractSenderEmail(sender) {
  const m = sender.match(/[\w.+-]+@[\w.-]+\.\w+/);
  return (m ? m[0] : sender).toLowerCase();
}

function linkEmail(emailId, ticketId, threadStatus, processingStatus) {
  db.prepare("UPDATE emails SET ticket_id = ?, thread_status = ?, processing_status = ? WHERE id = ?")
    .run(ticketId, threadStatus, processingStatus, emailId);
}

/** Fallback when the ML service is unreachable: still create a ticket so no email is lost. */
function createFallbackTicket(email, reason) {
  const now = new Date().toISOString();
  const senderEmail = extractSenderEmail(email.sender);
  const result = db.prepare(`
    INSERT INTO tickets (customer_email, category, urgency, sentiment, summary, requested_action, status, created_at, sla_deadline)
    VALUES (?, 'Unclassified', 'Medium', 'Neutral', ?, 'Review manually', 'Open', ?, ?)
  `).run(senderEmail, email.subject, now, computeSlaDeadline("Unclassified", "Medium", now));
  const ticketId = Number(result.lastInsertRowid);
  addHistory(ticketId, "Ticket created", `Created from email ${email.id} WITHOUT classification (${reason}). Use POST /api/emails/${email.id}/reprocess once the NLP service is up.`);
  linkEmail(email.id, ticketId, "NEW_TICKET", "Fallback");
  return ticketId;
}

/**
 * Full pipeline for one stored email:
 *   email -> Python ML engine -> (DUPLICATE | FOLLOW_UP | NEW_TICKET) -> ticket + history + SLA.
 * `email` = { id, sender, subject, body }
 */
export async function processStoredEmail(email) {
  const senderEmail = extractSenderEmail(email.sender);
  let analysis;
  try {
    analysis = await analyzeEmail(email, buildExistingTickets(senderEmail));
  } catch (error) {
    const reason = error.name === "AbortError" ? "NLP request timed out" : error.message;
    console.error(`NLP failure for email ${email.id}: ${reason}`);
    const ticketId = createFallbackTicket(email, reason);
    return { outcome: "FALLBACK_TICKET", ticketId, warning: `NLP service unavailable (${reason}); ticket created as Unclassified` };
  }

  const { classification, sentiment, urgency, sla_hours, extracted_info: info, threading } = analysis;
  const now = new Date().toISOString();

  // ---- Duplicate: don't create or change anything except linking the email ----
  if (threading.status === "DUPLICATE") {
    const ticketId = threading.matched_ticket_id;
    linkEmail(email.id, ticketId, "DUPLICATE", "Processed");
    addHistory(ticketId, "Duplicate email suppressed", `Email ${email.id} duplicates this ticket (similarity ${threading.similarity_score}). ${threading.match_reason}`);
    return { outcome: "DUPLICATE", ticketId, analysis };
  }

  // ---- Follow-up: append to the thread and apply escalation ----
  if (threading.status === "FOLLOW_UP") {
    const ticketId = threading.matched_ticket_id;
    const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(ticketId);
    if (ticket) {
      const newUrgency = urgency.final_urgency;
      const raised = (URGENCY_RANK[newUrgency] ?? 0) > (URGENCY_RANK[ticket.urgency] ?? 0);
      const finalUrgency = raised ? newUrgency : ticket.urgency;

      // Keep the earlier of the existing deadline and the one for the escalated urgency.
      let deadline = ticket.sla_deadline;
      if (raised) {
        const escalated = computeSlaDeadline(ticket.category, finalUrgency, ticket.created_at, sla_hours);
        if (!deadline || escalated < deadline) deadline = escalated;
      }
      const orderIds = new Set((ticket.order_id || "").split(",").map(o => o.trim()).filter(Boolean));
      info.order_ids.forEach(o => orderIds.add(o.toUpperCase()));

      db.prepare("UPDATE tickets SET urgency = ?, sentiment = ?, sla_deadline = ?, order_id = ?, updated_at = ? WHERE id = ?")
        .run(finalUrgency, sentiment.label, deadline, [...orderIds].join(", ") || null, now, ticketId);
      linkEmail(email.id, ticketId, "FOLLOW_UP", "Processed");
      addHistory(ticketId, "Follow-up received", `Email ${email.id}: ${threading.match_reason}`);
      if (raised) {
        addHistory(ticketId, "Urgency escalated", `${ticket.urgency} -> ${finalUrgency}. ${urgency.escalation_reasons.join("; ")}`);
      }
      return { outcome: "FOLLOW_UP", ticketId, escalated: raised, analysis };
    }
    // matched ticket vanished: fall through and create a new one
  }

  // ---- New ticket ----
  const deadline = computeSlaDeadline(classification.category, urgency.final_urgency, now, sla_hours);
  const result = db.prepare(`
    INSERT INTO tickets (customer_email, category, urgency, sentiment, confidence, summary, order_id, requested_action, status, created_at, sla_deadline)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)
  `).run(
    info.sender_email,
    classification.category,
    urgency.final_urgency,
    sentiment.label,
    classification.confidence,
    info.issue_summary || email.subject,
    info.order_ids.map(o => o.toUpperCase()).join(", ") || null,
    info.requested_action,
    now,
    deadline
  );
  const ticketId = Number(result.lastInsertRowid);
  linkEmail(email.id, ticketId, "NEW_TICKET", "Processed");
  addHistory(
    ticketId,
    "Ticket created",
    `Created from email ${email.id}. Category: ${classification.category} (${classification.confidence}%), urgency: ${urgency.final_urgency}, sentiment: ${sentiment.label}, tags: ${classification.reasoning_tags.join(", ")}`
  );
  return { outcome: "NEW_TICKET", ticketId, analysis };
}

/** Kept from the original backend: create a ticket from an email + ready-made classification. */
export function createTicketFromEmail(email, classification = {}) {
  const createdAt = new Date().toISOString();
  const category = classification.category || "Unclassified";
  const urgency = classification.urgency || "Medium";
  const ticket = db.prepare(`
    INSERT INTO tickets
    (customer_email, category, urgency, sentiment, confidence, summary, order_id, requested_action, status, created_at, sla_deadline)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)
  `).run(
    email.sender, category, urgency,
    classification.sentiment || "Neutral",
    classification.confidence ?? null,
    classification.summary || email.subject,
    classification.order_id || null,
    classification.requested_action || null,
    createdAt,
    computeSlaDeadline(category, urgency, createdAt)
  );
  const ticketId = Number(ticket.lastInsertRowid);
  db.prepare("UPDATE emails SET ticket_id = ? WHERE id = ?").run(ticketId, email.id);
  addHistory(ticketId, "Ticket created", `Created from email ${email.id}`);
  return ticketId;
}
