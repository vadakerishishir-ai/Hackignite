import db from "../config/db.js";
import { URGENCY_LEVELS } from "../config/db.js";
import {
  computeSlaDeadline, enrichTicket, enrichTickets, getAlertSummary,
  isValidUrgency, normalizeCategory, normalizeUrgency, toIso
} from "../services/slaService.js";

const VALID_STATUSES = ["Open", "In Progress", "Pending", "Resolved", "Closed"];
const SLA_STATES = ["ON_TRACK", "APPROACHING_BREACH", "OVERDUE", "RESOLVED", "NO_SLA"];

function addHistory(ticketId, action, details) {
  db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)").run(ticketId, action, details);
}

export function createTicket(req, res, next) {
  try {
    const { customer_email, category, urgency, sentiment, summary, order_id, requested_action, sla_deadline } = req.body || {};
    if (!customer_email || !summary) {
      return res.status(400).json({ success: false, message: "customer_email and summary are required" });
    }
    if (urgency !== undefined && !isValidUrgency(urgency)) {
      return res.status(400).json({ success: false, message: `urgency must be one of: ${URGENCY_LEVELS.join(", ")}` });
    }
    let deadline = null;
    if (sla_deadline) {
      deadline = toIso(sla_deadline);
      if (!deadline) return res.status(400).json({ success: false, message: "sla_deadline must be a valid date" });
    }
    const cat = normalizeCategory(category);
    const urg = normalizeUrgency(urgency);
    const createdAt = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO tickets (customer_email, category, urgency, sentiment, summary, order_id, requested_action, created_at, sla_deadline)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(customer_email, cat, urg, sentiment || "Neutral", summary, order_id || null, requested_action || null, createdAt, deadline || computeSlaDeadline(cat, urg, createdAt));
    const id = Number(result.lastInsertRowid);
    addHistory(id, "Ticket created", "Ticket created manually");
    res.status(201).json({ success: true, message: "Ticket created", data: enrichTicket(db.prepare("SELECT * FROM tickets WHERE id = ?").get(id)) });
  } catch (error) { next(error); }
}

/** GET /api/tickets?sla_state=OVERDUE&status=Open - every ticket carries live SLA fields. */
export function getTickets(req, res, next) {
  try {
    const { sla_state, status } = req.query;
    if (sla_state && !SLA_STATES.includes(String(sla_state).toUpperCase())) {
      return res.status(400).json({ success: false, message: `sla_state must be one of: ${SLA_STATES.join(", ")}` });
    }
    let tickets = enrichTickets(db.prepare("SELECT * FROM tickets ORDER BY created_at DESC, id DESC").all());
    if (status) tickets = tickets.filter(t => t.status === status);
    if (sla_state) tickets = tickets.filter(t => t.sla_state === String(sla_state).toUpperCase());
    res.json({ success: true, count: tickets.length, data: tickets });
  } catch (error) { next(error); }
}

/** GET /api/tickets/alerts/summary - same payload as GET /api/sla/alerts. */
export function getSlaAlertSummary(req, res, next) {
  try {
    res.json({ success: true, data: getAlertSummary() });
  } catch (error) { next(error); }
}

export function getTicketById(req, res, next) {
  try {
    const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    const emails = db.prepare("SELECT id, sender, subject, body, received_at, thread_status, message_id, in_reply_to FROM emails WHERE ticket_id = ? ORDER BY id").all(ticket.id);
    res.json({ success: true, data: { ...enrichTicket(ticket), emails } });
  } catch (error) { next(error); }
}

export function updateTicket(req, res, next) {
  try {
    const existing = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Ticket not found" });
    const allowed = ["category", "urgency", "sentiment", "summary", "order_id", "requested_action", "status", "sla_deadline", "reply_draft"];
    const body = { ...(req.body || {}) };

    if (body.status !== undefined && !VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({ success: false, message: `Status must be one of: ${VALID_STATUSES.join(", ")}` });
    }
    if (body.urgency !== undefined) {
      if (!isValidUrgency(body.urgency)) {
        return res.status(400).json({ success: false, message: `urgency must be one of: ${URGENCY_LEVELS.join(", ")}` });
      }
      body.urgency = normalizeUrgency(body.urgency);
    }
    if (body.category !== undefined) body.category = normalizeCategory(body.category);
    if (body.sla_deadline !== undefined && body.sla_deadline !== null) {
      body.sla_deadline = toIso(body.sla_deadline);
      if (!body.sla_deadline) return res.status(400).json({ success: false, message: "sla_deadline must be a valid date or null" });
    }
    // Changing category/urgency re-derives the deadline from the ticket's creation time, unless one was given.
    if ((body.category !== undefined || body.urgency !== undefined) && body.sla_deadline === undefined) {
      body.sla_deadline = computeSlaDeadline(body.category ?? existing.category, body.urgency ?? existing.urgency, existing.created_at);
    }

    const updates = Object.entries(body).filter(([key, value]) => allowed.includes(key) && value !== undefined);
    if (!updates.length) return res.status(400).json({ success: false, message: "No valid ticket fields supplied" });
    const setClause = updates.map(([key]) => `${key} = ?`).join(", ");
    db.prepare(`UPDATE tickets SET ${setClause}, updated_at = ? WHERE id = ?`)
      .run(...updates.map(([, value]) => value), new Date().toISOString(), req.params.id);
    addHistory(req.params.id, "Ticket updated", updates.map(([key]) => key).join(", "));
    res.json({ success: true, message: "Ticket updated", data: enrichTicket(db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id)) });
  } catch (error) { next(error); }
}

export function updateTicketStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) return res.status(400).json({ success: false, message: `Status must be one of: ${VALID_STATUSES.join(", ")}` });
    const result = db.prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?")
      .run(status, new Date().toISOString(), req.params.id);
    if (!result.changes) return res.status(404).json({ success: false, message: "Ticket not found" });
    addHistory(req.params.id, "Status changed", `Status changed to ${status}`);
    res.json({ success: true, message: "Ticket status updated" });
  } catch (error) { next(error); }
}

/** PATCH /api/tickets/:id/resolve - resolves the ticket and stops SLA monitoring. */
export function resolveTicket(req, res, next) {
  try {
    const result = db.prepare("UPDATE tickets SET status = 'Resolved', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), req.params.id);
    if (!result.changes) return res.status(404).json({ success: false, message: "Ticket not found" });
    addHistory(req.params.id, "Status changed", "Status changed to Resolved (SLA monitoring stopped)");
    res.json({ success: true, message: "Ticket resolved successfully", data: enrichTicket(db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id)) });
  } catch (error) { next(error); }
}

export function getTicketHistory(req, res, next) {
  try {
    const ticket = db.prepare("SELECT id FROM tickets WHERE id = ?").get(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    const history = db.prepare("SELECT * FROM ticket_history WHERE ticket_id = ? ORDER BY id DESC").all(req.params.id);
    res.json({ success: true, count: history.length, data: history });
  } catch (error) { next(error); }
}
