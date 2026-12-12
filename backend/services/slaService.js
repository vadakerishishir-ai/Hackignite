import db, { NO_SLA_CATEGORIES, URGENCY_LEVELS } from "../config/db.js";

/**
 * SLA engine (ported from the standalone email-management-system `sla.js`).
 *
 *   Deadline = received time + SLA hours   (hours come from the `sla_rules` table: category x urgency)
 *   State    = ON_TRACK | APPROACHING_BREACH | OVERDUE | RESOLVED | NO_SLA
 *
 * Spam has no SLA. Resolved / Closed tickets stop being monitored.
 */

export const STOPPED_STATUSES = ["Resolved", "Closed"];

// Accepts the labels used by the ML engine AND the older SLA-module labels / aliases.
const CATEGORY_ALIASES = {
  bug: "Bug Report",
  bugs: "Bug Report",
  "bug report": "Bug Report",
  "bug reports": "Bug Report",
  "critical bug": "Bug Report",
  refund: "Refund Request",
  "refund request": "Refund Request",
  "refund requests": "Refund Request",
  inquiry: "General Inquiry",
  inquiries: "General Inquiry",
  "general inquiry": "General Inquiry",
  "general inquiries": "General Inquiry",
  spam: "Spam",
  unclassified: "Unclassified"
};

export function normalizeCategory(category) {
  const raw = String(category ?? "").trim();
  if (!raw) return "Unclassified";
  return CATEGORY_ALIASES[raw.toLowerCase()] ?? raw;
}

export function normalizeUrgency(urgency, fallback = "Medium") {
  const raw = String(urgency ?? "").trim().toLowerCase();
  return URGENCY_LEVELS.find(level => level.toLowerCase() === raw) ?? fallback;
}

export function isValidUrgency(urgency) {
  const raw = String(urgency ?? "").trim().toLowerCase();
  return URGENCY_LEVELS.some(level => level.toLowerCase() === raw);
}

/** Returns an ISO-8601 string, or null when the value isn't a valid date. Also accepts SQLite's "YYYY-MM-DD HH:MM:SS" (UTC). */
export function toIso(value) {
  if (value === undefined || value === null || value === "") return null;
  let v = value;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(v)) {
    v = `${v.replace(" ", "T")}Z`;
  }
  const date = new Date(v);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// ---------------------------------------------------------------- warning threshold

export function getWarningThresholdMinutes() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'sla_warning_minutes'").get();
  const stored = Number(row?.value);
  if (stored > 0) return stored;
  const fromEnv = Number(process.env.SLA_WARNING_MINUTES);
  return fromEnv > 0 ? fromEnv : 60;
}

export function setWarningThresholdMinutes(minutes) {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error("warningThresholdMinutes must be a positive number.");
  }
  db.prepare(`
    INSERT INTO settings (key, value) VALUES ('sla_warning_minutes', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(String(minutes));
  return minutes;
}

// ---------------------------------------------------------------- deadlines

/**
 * SLA deadline (ISO string) = fromIso + hours from `sla_rules`.
 * Returns null for categories without an SLA (Spam). Falls back to `fallbackHours`
 * (e.g. the ML engine's suggestion) when no rule matches.
 */
export function computeSlaDeadline(category, urgency, fromIso, fallbackHours = 24) {
  const cat = normalizeCategory(category);
  if (NO_SLA_CATEGORIES.includes(cat)) return null;

  const start = toIso(fromIso);
  if (!start) throw new Error("Invalid timestamp for SLA calculation");

  const rule = db
    .prepare("SELECT deadline_hours FROM sla_rules WHERE category = ? AND urgency = ?")
    .get(cat, normalizeUrgency(urgency));
  const hours = rule?.deadline_hours ?? fallbackHours;
  return new Date(new Date(start).getTime() + hours * 3600 * 1000).toISOString();
}

function formatDuration(ms) {
  const totalMinutes = Math.max(1, Math.round(Math.abs(ms) / 60000));
  if (totalMinutes < 60) return `${totalMinutes} minute${totalMinutes === 1 ? "" : "s"}`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const hourText = `${hours} hour${hours === 1 ? "" : "s"}`;
  return mins === 0 ? hourText : `${hourText} ${mins} minute${mins === 1 ? "" : "s"}`;
}

/** Evaluates a deadline: On track / Warning / Breached / Resolved / No SLA. */
export function checkSLA(deadline, ticketStatus, now = Date.now(), warningMinutes = getWarningThresholdMinutes()) {
  if (STOPPED_STATUSES.includes(ticketStatus)) {
    return {
      state: "RESOLVED", badge: "Resolved", timeText: "SLA monitoring stopped",
      alert: false, escalated: false, message: "Ticket resolved. SLA monitoring stopped."
    };
  }

  if (deadline === null || deadline === undefined) {
    return {
      state: "NO_SLA", badge: "No SLA", timeText: "No deadline",
      alert: false, escalated: false, message: "No SLA applicable for this category."
    };
  }

  const remainingMs = new Date(deadline).getTime() - now;
  if (Number.isNaN(remainingMs)) {
    return {
      state: "NO_SLA", badge: "No SLA", timeText: "Invalid deadline",
      alert: false, escalated: false, message: "Ticket has an invalid SLA deadline."
    };
  }

  if (remainingMs <= 0) {
    return {
      state: "OVERDUE", badge: "Breached", timeText: `${formatDuration(remainingMs)} overdue`,
      alert: true, escalated: true, message: "The deadline has passed. Escalate the ticket."
    };
  }

  if (remainingMs <= warningMinutes * 60 * 1000) {
    return {
      state: "APPROACHING_BREACH", badge: "Warning", timeText: `${formatDuration(remainingMs)} remaining`,
      alert: true, escalated: false, message: "Approaching breach: alert support employee."
    };
  }

  return {
    state: "ON_TRACK", badge: "On track", timeText: `${formatDuration(remainingMs)} remaining`,
    alert: false, escalated: false, message: "The ticket is within its SLA deadline."
  };
}

/** Adds live SLA fields to a ticket row. */
export function enrichTicket(ticket, now = Date.now(), warningMinutes = getWarningThresholdMinutes()) {
  const sla = checkSLA(ticket.sla_deadline, ticket.status, now, warningMinutes);
  return { ...ticket, sla_state: sla.state, sla };
}

export function enrichTickets(tickets) {
  const now = Date.now();
  const warningMinutes = getWarningThresholdMinutes();
  return tickets.map(t => enrichTicket(t, now, warningMinutes));
}

/** Dashboard summary: on track, warnings, overdue escalations, resolved, no SLA. */
export function getAlertSummary() {
  const tickets = enrichTickets(db.prepare("SELECT * FROM tickets ORDER BY sla_deadline IS NULL, sla_deadline, id").all());
  const by = state => tickets.filter(t => t.sla_state === state);
  return {
    total: tickets.length,
    onTrack: by("ON_TRACK").length,
    warnings: by("APPROACHING_BREACH"),
    overdueEscalations: by("OVERDUE"),
    resolved: by("RESOLVED").length,
    noSla: by("NO_SLA").length
  };
}

// ---------------------------------------------------------------- configuration

export function getSlaConfig() {
  const rules = db.prepare("SELECT * FROM sla_rules ORDER BY category, urgency").all();
  const deadlinesHours = {};
  for (const rule of rules) {
    (deadlinesHours[rule.category] ??= {})[rule.urgency] = rule.deadline_hours;
  }
  return {
    warningThresholdMinutes: getWarningThresholdMinutes(),
    noSlaCategories: NO_SLA_CATEGORIES,
    deadlinesHours,
    rules
  };
}

/**
 * Update SLA settings at runtime. All input is validated first, then applied atomically.
 * `rules`: [{ category, urgency, deadline_hours }]
 */
export function updateSlaConfig({ warningThresholdMinutes, rules } = {}) {
  if (warningThresholdMinutes === undefined && rules === undefined) {
    throw new Error("Provide warningThresholdMinutes and/or rules.");
  }
  if (warningThresholdMinutes !== undefined
    && (typeof warningThresholdMinutes !== "number" || !Number.isFinite(warningThresholdMinutes) || warningThresholdMinutes <= 0)) {
    throw new Error("warningThresholdMinutes must be a positive number.");
  }

  const cleanRules = [];
  if (rules !== undefined) {
    if (!Array.isArray(rules) || !rules.length) throw new Error("rules must be a non-empty array.");
    for (const rule of rules) {
      const category = normalizeCategory(rule?.category);
      if (NO_SLA_CATEGORIES.includes(category)) throw new Error(`"${category}" has no SLA and cannot be configured.`);
      if (!isValidUrgency(rule?.urgency)) throw new Error(`Invalid urgency "${rule?.urgency}". Use one of: ${URGENCY_LEVELS.join(", ")}.`);
      if (!Number.isInteger(rule?.deadline_hours) || rule.deadline_hours < 1) {
        throw new Error(`Invalid deadline_hours for "${category}". Use a positive integer.`);
      }
      cleanRules.push({ category, urgency: normalizeUrgency(rule.urgency), hours: rule.deadline_hours });
    }
  }

  const upsert = db.prepare(`
    INSERT INTO sla_rules (category, urgency, deadline_hours) VALUES (?, ?, ?)
    ON CONFLICT(category, urgency) DO UPDATE SET deadline_hours = excluded.deadline_hours
  `);
  db.transaction(() => {
    for (const r of cleanRules) upsert.run(r.category, r.urgency, r.hours);
    if (warningThresholdMinutes !== undefined) setWarningThresholdMinutes(warningThresholdMinutes);
  })();

  return getSlaConfig();
}
