import db from "../config/db.js";
import { enrichTickets } from "../services/slaService.js";

export function getStats(req, res, next) {
  try {
    const totalEmails = db.prepare("SELECT COUNT(*) AS count FROM emails").get().count;
    const totalTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets").get().count;
    const openTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE status = 'Open'").get().count;
    const resolvedTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE status = 'Resolved'").get().count;
    // Live SLA breakdown (same rules as /api/sla/alerts): Resolved/Closed stop monitoring, Spam has no SLA.
    const sla = enrichTickets(db.prepare("SELECT status, sla_deadline FROM tickets").all());
    const countState = state => sla.filter(t => t.sla_state === state).length;
    const overdueTickets = countState("OVERDUE");
    const approachingBreach = countState("APPROACHING_BREACH");
    const onTrack = countState("ON_TRACK");
    const noSla = countState("NO_SLA");
    const duplicatesSuppressed = db.prepare("SELECT COUNT(*) AS count FROM emails WHERE thread_status = 'DUPLICATE'").get().count;
    const followUps = db.prepare("SELECT COUNT(*) AS count FROM emails WHERE thread_status = 'FOLLOW_UP'").get().count;
    res.json({ success: true, data: { totalEmails, totalTickets, openTickets, resolvedTickets, overdueTickets, approachingBreach, onTrack, noSla, duplicatesSuppressed, followUps } });
  } catch (error) { next(error); }
}

export function getCategories(req, res, next) {
  try {
    const data = db.prepare("SELECT category, COUNT(*) AS count FROM tickets GROUP BY category ORDER BY count DESC").all();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export function getPriority(req, res, next) {
  try {
    const data = db.prepare("SELECT urgency, COUNT(*) AS count FROM tickets GROUP BY urgency ORDER BY count DESC").all();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export function getSentiment(req, res, next) {
  try {
    const data = db.prepare("SELECT sentiment, COUNT(*) AS count FROM tickets GROUP BY sentiment ORDER BY count DESC").all();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}
