import db from "../config/db.js";
import { computeSlaDeadline } from "../services/ticketService.js";

export function createTicket(req, res, next) {
  try {
    const { customer_email, category, urgency, sentiment, summary, order_id, requested_action, sla_deadline } = req.body || {};
    if (!customer_email || !summary) {
      return res.status(400).json({ success: false, message: "customer_email and summary are required" });
    }
    const cat = category || "Unclassified";
    const urg = urgency || "Medium";
    const createdAt = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO tickets (customer_email, category, urgency, sentiment, summary, order_id, requested_action, created_at, sla_deadline)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(customer_email, cat, urg, sentiment || "Neutral", summary, order_id || null, requested_action || null, createdAt, sla_deadline || computeSlaDeadline(cat, urg, createdAt));
    const id = Number(result.lastInsertRowid);
    db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)")
      .run(id, "Ticket created", "Ticket created manually");
    res.status(201).json({ success: true, message: "Ticket created", data: db.prepare("SELECT * FROM tickets WHERE id = ?").get(id) });
  } catch (error) { next(error); }
}

export function getTickets(req, res, next) {
  try {
    const tickets = db.prepare("SELECT * FROM tickets ORDER BY created_at DESC, id DESC").all();
    res.json({ success: true, count: tickets.length, data: tickets });
  } catch (error) { next(error); }
}

export function getTicketById(req, res, next) {
  try {
    const ticket = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    const emails = db.prepare("SELECT id, sender, subject, body, received_at, thread_status FROM emails WHERE ticket_id = ? ORDER BY id").all(ticket.id);
    res.json({ success: true, data: { ...ticket, emails } });
  } catch (error) { next(error); }
}

export function updateTicket(req, res, next) {
  try {
    const existing = db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Ticket not found" });
    const allowed = ["category", "urgency", "sentiment", "summary", "order_id", "requested_action", "status", "sla_deadline", "reply_draft"];
    const updates = Object.entries(req.body || {}).filter(([key, value]) => allowed.includes(key) && value !== undefined);
    if (!updates.length) return res.status(400).json({ success: false, message: "No valid ticket fields supplied" });
    const setClause = updates.map(([key]) => `${key} = ?`).join(", ");
    db.prepare(`UPDATE tickets SET ${setClause}, updated_at = ? WHERE id = ?`)
      .run(...updates.map(([, value]) => value), new Date().toISOString(), req.params.id);
    db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)")
      .run(req.params.id, "Ticket updated", updates.map(([key]) => key).join(", "));
    res.json({ success: true, message: "Ticket updated", data: db.prepare("SELECT * FROM tickets WHERE id = ?").get(req.params.id) });
  } catch (error) { next(error); }
}

export function updateTicketStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    const valid = ["Open", "In Progress", "Pending", "Resolved", "Closed"];
    if (!valid.includes(status)) return res.status(400).json({ success: false, message: `Status must be one of: ${valid.join(", ")}` });
    const result = db.prepare("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?")
      .run(status, new Date().toISOString(), req.params.id);
    if (!result.changes) return res.status(404).json({ success: false, message: "Ticket not found" });
    db.prepare("INSERT INTO ticket_history (ticket_id, action, details) VALUES (?, ?, ?)")
      .run(req.params.id, "Status changed", `Status changed to ${status}`);
    res.json({ success: true, message: "Ticket status updated" });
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
