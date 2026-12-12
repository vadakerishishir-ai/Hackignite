import db from "../config/db.js";

export function getRules(req, res, next) {
  try {
    res.json({ success: true, data: db.prepare("SELECT * FROM sla_rules ORDER BY category, urgency").all() });
  } catch (error) { next(error); }
}

export function updateRule(req, res, next) {
  try {
    const { deadline_hours } = req.body || {};
    if (!Number.isInteger(deadline_hours) || deadline_hours < 1) {
      return res.status(400).json({ success: false, message: "deadline_hours must be a positive integer" });
    }
    const result = db.prepare("UPDATE sla_rules SET deadline_hours = ? WHERE id = ?").run(deadline_hours, req.params.id);
    if (!result.changes) return res.status(404).json({ success: false, message: "SLA rule not found" });
    res.json({ success: true, message: "SLA rule updated" });
  } catch (error) { next(error); }
}

export function getTicketSla(req, res, next) {
  try {
    const ticket = db.prepare("SELECT id, created_at, sla_deadline, status FROM tickets WHERE id = ?").get(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    if (!ticket.sla_deadline) return res.json({ success: true, data: { ...ticket, sla_status: "Not assigned" } });
    const overdue = new Date(ticket.sla_deadline).getTime() < Date.now() && !["Resolved", "Closed"].includes(ticket.status);
    res.json({ success: true, data: { ...ticket, sla_status: overdue ? "Overdue" : "Within SLA" } });
  } catch (error) { next(error); }
}
