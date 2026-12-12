import db from "../config/db.js";

export function getStats(req, res, next) {
  try {
    const totalEmails = db.prepare("SELECT COUNT(*) AS count FROM emails").get().count;
    const totalTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets").get().count;
    const openTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE status = 'Open'").get().count;
    const resolvedTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE status = 'Resolved'").get().count;
    const now = new Date().toISOString();
    const overdueTickets = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE sla_deadline IS NOT NULL AND sla_deadline < ? AND status NOT IN ('Resolved','Closed')").get(now).count;
    const duplicatesSuppressed = db.prepare("SELECT COUNT(*) AS count FROM emails WHERE thread_status = 'DUPLICATE'").get().count;
    const followUps = db.prepare("SELECT COUNT(*) AS count FROM emails WHERE thread_status = 'FOLLOW_UP'").get().count;
    res.json({ success: true, data: { totalEmails, totalTickets, openTickets, resolvedTickets, overdueTickets, duplicatesSuppressed, followUps } });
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
