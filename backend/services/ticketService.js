import db from "../config/db.js";
import { analyzeEmail } from "./nlpClient.js";
import { computeSlaDeadline, normalizeCategory, normalizeUrgency, toIso } from "./slaService.js";

// Re-exported so existing imports (`import { computeSlaDeadline } from "../services/ticketService.js"`) keep working.
export { computeSlaDeadline };

const OPEN_STATUSES = ["Open", "In Progress", "Pending"];
const OPEN_PLACEHOLDERS = OPEN_STATUSES.map(() => "?").join(",");
const URGENCY_RANK = { Low: 0, Medium: 1, High: 2, Critical: 3 };

function addHistory(ticketId, action, details) {
  db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)").run(ticketId, action, details);
}

export function extractSenderEmail(sender) {
  const m = String(sender).match(/[\w.+-]+@[\w.-]+\.\w+/);
  return (m ? m[0] : String(sender)).toLowerCase();
}

/** Stores a raw email. `receivedAt` defaults to now; `messageId` / `inReplyTo` are optional email headers. */
export function insertEmail({ sender, subject, body, receivedAt, messageId = null, inReplyTo = null }) {
  const received = toIso(receivedAt) || new Date().toISOString();
  const result = db.prepare(`
    INSERT INTO emails (sender, subject, body, received_at, message_id, in_reply_to)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(sender, subject, body, received, messageId || null, inReplyTo || null);
  return {
    id: Number(result.lastInsertRowid), sender, subject, body,
    receivedAt: received, messageId: messageId || null, inReplyTo: inReplyTo || null
  };
}

/** Accepts either a fresh email object (camelCase) or a row read from the `emails` table (snake_case). */
function normalizeEmail(email) {
  return {
    id: email.id,
    sender: email.sender,
    subject: email.subject,
    body: email.body,
    messageId: email.messageId ?? email.message_id ?? null,
    inReplyTo: email.inReplyTo ?? email.in_reply_to ?? null,
    receivedAt: toIso(email.receivedAt ?? email.received_at) || new Date().toISOString()
  };
}

function linkEmail(emailId, ticketId, threadStatus, processingStatus) {
  db.prepare("UPDATE emails SET ticket_id = ?, thread_status = ?, processing_status = ? WHERE id = ?")
    .run(ticketId, threadStatus, processingStatus, emailId);
}

/** The open ticket an email replies to (via its In-Reply-To header), or null. */
function findReplyTargetTicketId(inReplyTo) {
  if (!inReplyTo) return null;
  const row = db.prepare(`
    SELECT t.id FROM emails e JOIN tickets t ON t.id = e.ticket_id
    WHERE e.message_id = ? AND t.status IN (${OPEN_PLACEHOLDERS})
    ORDER BY e.id DESC LIMIT 1
  `).get(inReplyTo, ...OPEN_STATUSES);
  return row?.id ?? null;
}

/**
 * Builds the `existing_tickets` payload the ML engine expects, from the DB.
 * Only OPEN tickets from the same sender are sent (plus the ticket named by In-Reply-To, if any).
 * One entry per linked email (latest 5) so duplicates/follow-ups can match any earlier message in the thread.
 */
function buildExistingTickets(senderEmail, replyToTicketId = null) {
  const tickets = db.prepare(`
    SELECT id, customer_email, urgency, order_id FROM tickets
    WHERE (lower(customer_email) = ? OR id = ?) AND status IN (${OPEN_PLACEHOLDERS})
  `).all(senderEmail.toLowerCase(), replyToTicketId ?? -1, ...OPEN_STATUSES);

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

/** Fallback when the ML service is unreachable: still create a ticket so no email is lost. */
function createFallbackTicket(email, reason) {
  const senderEmail = extractSenderEmail(email.sender);
  const result = db.prepare(`
    INSERT INTO tickets (customer_email, category, urgency, sentiment, summary, requested_action, status, created_at, sla_deadline)
    VALUES (?, 'Unclassified', 'Medium', 'Neutral', ?, 'Review manually', 'Open', ?, ?)
  `).run(senderEmail, email.subject, email.receivedAt, computeSlaDeadline("Unclassified", "Medium", email.receivedAt));
  const ticketId = Number(result.lastInsertRowid);
  addHistory(ticketId, "Ticket created", `Created from email ${email.id} WITHOUT classification (${reason}). Use POST /api/emails/${email.id}/reprocess once the NLP service is up.`);
  linkEmail(email.id, ticketId, "NEW_TICKET", "Fallback");
  return ticketId;
}

/**
 * Full pipeline for one stored email:
 *   email -> (Message-ID duplicate?) -> Python ML engine -> (DUPLICATE | FOLLOW_UP | NEW_TICKET) -> ticket + history + SLA.
 * `email` = { id, sender, subject, body, receivedAt?, messageId?, inReplyTo? }  (or a raw `emails` row)
 */
export async function processStoredEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  const senderEmail = extractSenderEmail(email.sender);

  // ---- Same Message-ID seen before => exact duplicate (no ML needed) ----
  if (email.messageId) {
    const prior = db.prepare(
      "SELECT ticket_id FROM emails WHERE message_id = ? AND id != ? AND ticket_id IS NOT NULL ORDER BY id LIMIT 1"
    ).get(email.messageId, email.id);
    if (prior) {
      linkEmail(email.id, prior.ticket_id, "DUPLICATE", "Processed");
      addHistory(prior.ticket_id, "Duplicate email suppressed", `Email ${email.id} repeats Message-ID ${email.messageId}.`);
      return { outcome: "DUPLICATE", ticketId: prior.ticket_id };
    }
  }

  const replyToTicketId = findReplyTargetTicketId(email.inReplyTo);

  let analysis;
  try {
    analysis = await analyzeEmail(email, buildExistingTickets(senderEmail, replyToTicketId), replyToTicketId);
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
        if (escalated && (!deadline || escalated < deadline)) deadline = escalated;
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

  // ---- New ticket: deadline = received time + SLA hours (null for Spam) ----
  const deadline = computeSlaDeadline(classification.category, urgency.final_urgency, email.receivedAt, sla_hours);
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
    email.receivedAt,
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

/**
 * Ingest an email that is ALREADY classified (category + urgency supplied), bypassing the ML engine.
 * Used by the sample-data seeder. Applies the SLA module's rules:
 *   1. duplicate  -> same Message-ID, or same sender+subject+body on an open ticket
 *   2. follow-up  -> In-Reply-To matches an open ticket, or "Re: <subject>" from the same sender
 *   3. otherwise  -> new ticket with deadline = receivedAt + SLA hours
 */
export function ingestPreclassified(payload) {
  const {
    messageId = null, inReplyTo = null,
    sender = "unknown@example.com", subject = "No subject", body = ""
  } = payload;
  if (!payload.category) throw new Error("category is required for pre-classified emails");
  const receivedAt = toIso(payload.receivedAt);
  if (!receivedAt) throw new Error("A valid receivedAt is required for pre-classified emails");

  const category = normalizeCategory(payload.category);
  const urgency = normalizeUrgency(payload.urgency);
  const senderEmail = extractSenderEmail(sender);

  const email = insertEmail({ sender, subject, body, receivedAt, messageId, inReplyTo });

  // 1. Duplicate prevention
  const duplicate = db.prepare(`
    SELECT t.id FROM emails e JOIN tickets t ON t.id = e.ticket_id
    WHERE e.id != ? AND (
      (? IS NOT NULL AND e.message_id = ?) OR
      (lower(e.sender) = lower(?) AND e.subject = ? AND e.body = ? AND t.status IN (${OPEN_PLACEHOLDERS}))
    )
    ORDER BY e.id LIMIT 1
  `).get(email.id, messageId, messageId, sender, subject, body, ...OPEN_STATUSES);
  if (duplicate) {
    linkEmail(email.id, duplicate.id, "DUPLICATE", "Processed");
    addHistory(duplicate.id, "Duplicate email suppressed", `Email ${email.id} duplicates this ticket.`);
    return { action: "DUPLICATE_PREVENTED", ticketId: duplicate.id, emailId: email.id };
  }

  // 2. Follow-up detection
  let followUpId = findReplyTargetTicketId(inReplyTo);
  if (!followUpId && /^re:/i.test(subject)) {
    const cleanSubject = subject.replace(/^re:\s*/i, "").trim().toLowerCase();
    const row = db.prepare(`
      SELECT t.id FROM emails e JOIN tickets t ON t.id = e.ticket_id
      WHERE e.id != ? AND lower(t.customer_email) = ? AND lower(trim(e.subject)) = ?
        AND t.status IN (${OPEN_PLACEHOLDERS})
      ORDER BY e.id DESC LIMIT 1
    `).get(email.id, senderEmail, cleanSubject, ...OPEN_STATUSES);
    followUpId = row?.id ?? null;
  }
  if (followUpId) {
    const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(followUpId);
    const raised = (URGENCY_RANK[urgency] ?? 0) > (URGENCY_RANK[ticket.urgency] ?? 0);
    db.prepare("UPDATE tickets SET urgency = ?, updated_at = ? WHERE id = ?")
      .run(raised ? urgency : ticket.urgency, new Date().toISOString(), followUpId);
    linkEmail(email.id, followUpId, "FOLLOW_UP", "Processed");
    addHistory(followUpId, "Follow-up received", `Email ${email.id}: ${inReplyTo ? "In-Reply-To header" : "Re: subject"} matched this ticket.`);
    if (raised) addHistory(followUpId, "Urgency escalated", `${ticket.urgency} -> ${urgency}.`);
    return { action: "FOLLOW_UP_UPDATED", ticketId: followUpId, emailId: email.id };
  }

  // 3. New ticket
  const result = db.prepare(`
    INSERT INTO tickets (customer_email, category, urgency, sentiment, summary, requested_action, status, created_at, sla_deadline)
    VALUES (?, ?, ?, 'Neutral', ?, NULL, 'Open', ?, ?)
  `).run(senderEmail, category, urgency, subject, receivedAt, computeSlaDeadline(category, urgency, receivedAt));
  const ticketId = Number(result.lastInsertRowid);
  linkEmail(email.id, ticketId, "NEW_TICKET", "Processed");
  addHistory(ticketId, "Ticket created", `Created from pre-classified email ${email.id}. Category: ${category}, urgency: ${urgency}.`);
  return { action: "CREATED", ticketId, emailId: email.id };
}

/** Kept from the original backend: create a ticket from an email + ready-made classification. */
export function createTicketFromEmail(email, classification = {}) {
  const createdAt = new Date().toISOString();
  const category = normalizeCategory(classification.category);
  const urgency = normalizeUrgency(classification.urgency);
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
