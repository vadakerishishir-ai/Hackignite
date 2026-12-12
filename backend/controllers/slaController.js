import db from "../config/db.js";
import { checkSLA, enrichTickets, getAlertSummary, getSlaConfig, updateSlaConfig } from "../services/slaService.js";
import { seedSampleData } from "../services/seedService.js";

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

/** GET /api/sla/config - all deadlines (hours) plus the warning threshold. */
export function getConfig(req, res, next) {
  try {
    res.json({ success: true, data: getSlaConfig() });
  } catch (error) { next(error); }
}

/** PUT /api/sla/config - body: { warningThresholdMinutes?, rules?: [{ category, urgency, deadline_hours }] } */
export function putConfig(req, res, next) {
  try {
    const data = updateSlaConfig(req.body || {});
    res.json({ success: true, message: "SLA configuration updated", data });
  } catch (error) {
    // Validation problems are the caller's fault; anything else is a real server error.
    if (/must be|Invalid|Provide|cannot be configured/.test(error.message)) {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/** GET /api/sla/alerts - on track / warnings / overdue escalations / resolved / no-SLA. */
export function getAlerts(req, res, next) {
  try {
    res.json({ success: true, data: getAlertSummary() });
  } catch (error) { next(error); }
}

export function getTicketSla(req, res, next) {
  try {
    const ticket = db.prepare("SELECT id, created_at, sla_deadline, status FROM tickets WHERE id = ?").get(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found" });
    const sla = checkSLA(ticket.sla_deadline, ticket.status);
    // `sla_status` keeps the original response shape; `sla` carries the full live evaluation.
    const sla_status = !ticket.sla_deadline ? "Not assigned" : sla.state === "OVERDUE" ? "Overdue" : "Within SLA";
    res.json({ success: true, data: { ...ticket, sla_status, sla_state: sla.state, sla } });
  } catch (error) { next(error); }
}

/** POST /api/sla/seed - load the demo dataset (additive; repeated runs are caught as duplicates). */
export function seed(req, res, next) {
  try {
    const actions = seedSampleData();
    res.json({ success: true, message: "Sample dataset processed", processedCount: actions.length, actions });
  } catch (error) { next(error); }
}
