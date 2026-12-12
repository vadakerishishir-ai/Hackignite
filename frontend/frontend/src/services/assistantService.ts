import { Incident, Ticket } from '../types/mailmind';
import { calculateSla } from './mailMindEngine';

export interface AssistantReply {
  text: string;
  modeLabel: 'Local Rule-Based Analysis (Simulated AI)';
}

export function answerAssistantQuery(
  query: string,
  tickets: Ticket[],
  incidents: Incident[],
  stats: { mergedCount: number; duplicateCount: number }
): AssistantReply {
  const q = query.trim().toLowerCase();
  const openTickets = tickets.filter((t) => t.status !== 'Resolved');
  const criticalTickets = openTickets.filter((t) => t.priority === 'Critical');
  const overdueTickets = openTickets.filter((t) => calculateSla(t).overdue);
  const atRiskTickets = openTickets.filter((t) => calculateSla(t).atRisk);

  if (!tickets.length) {
    return {
      text: 'Your inbox is currently empty. Import emails (CSV, JSON, EML) or load the demo dataset from Overview or Inbox so I can analyze live tickets, SLAs, and incidents.',
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    };
  }

  // Check if user asks about a specific ticket ID
  const idMatch = q.match(/tkt-\d+/i);
  if (idMatch) {
    const ticket = tickets.find((t) => t.id.toLowerCase() === idMatch[0].toLowerCase());
    if (ticket) {
      const sla = calculateSla(ticket);
      return {
        text: `${ticket.id} ("${ticket.subject}") is classified as ${ticket.priority} priority (${ticket.category}, ${ticket.confidence}% confidence).\n\nWhy: ${ticket.reasonSummary}\nSignals: ${ticket.explainability}\nSLA: ${sla.label}\nSuggested next action: ${ticket.suggestedAction}`,
        modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
      };
    }
  }

  if (/(critical|why.*critical|priority)/.test(q)) {
    if (!criticalTickets.length) {
      return {
        text: `There are currently 0 open Critical tickets out of ${openTickets.length} open tickets.`,
        modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
      };
    }
    const details = criticalTickets
      .slice(0, 3)
      .map((t) => `• ${t.id} (${t.senderName}): ${t.reasonSummary}`)
      .join('\n');
    return {
      text: `${criticalTickets.length} open ticket(s) are classified as Critical based on financial impact, account lockouts, production Error 500 signals, or follow-up escalation:\n\n${details}`,
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    };
  }

  if (/(overdue|sla|breach|risk)/.test(q)) {
    if (!atRiskTickets.length) {
      return {
        text: `All ${openTickets.length} open tickets are currently within SLA targets (0 overdue, 0 due within 2 hours).`,
        modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
      };
    }
    const list = atRiskTickets
      .slice(0, 4)
      .map((t) => `• ${t.id} — ${t.subject} (${calculateSla(t).label})`)
      .join('\n');
    return {
      text: `${overdueTickets.length} overdue and ${atRiskTickets.length} total SLA-at-risk ticket(s):\n\n${list}`,
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    };
  }

  if (/(duplicate|merge|follow-up|followup|dedup)/.test(q)) {
    const multiThread = tickets.filter((t) => t.emails.length > 1);
    return {
      text: `Deduplication & Thread Merging Summary:\n• Exact duplicates blocked via FNV-1a content hash: ${stats.duplicateCount}\n• Customer follow-ups merged into existing threads: ${stats.mergedCount}\n• Threads with multiple messages: ${multiThread.map((t) => `${t.id} (${t.emails.length} msgs)`).join(', ') || 'None'}`,
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    };
  }

  if (/(incident|recurring|cluster|pattern|common)/.test(q)) {
    if (!incidents.length) {
      return {
        text: 'No multi-customer incident clusters have crossed the threshold yet. When 2+ customers report the same underlying issue (e.g., Checkout Error 500 or courier delays), MailMind groups them on the Incidents page.',
        modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
      };
    }
    const incList = incidents
      .map(
        (inc) =>
          `• ${inc.id}: ${inc.title} (${inc.severity}) — ${inc.ticketIds.length} related tickets (${inc.ticketIds.join(', ')})`
      )
      .join('\n');
    return {
      text: `Detected ${incidents.length} recurring issue cluster(s):\n\n${incList}`,
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    };
  }

  // Default: summarize inbox
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;
  return {
    text: `Inbox Summary:\n• Total tickets: ${tickets.length} (${openTickets.length} open, ${resolvedCount} resolved)\n• Critical open: ${criticalTickets.length}\n• SLA at risk / overdue: ${atRiskTickets.length} (${overdueTickets.length} overdue)\n• Active incidents: ${incidents.length}\n• Duplicates blocked: ${stats.duplicateCount} | Follow-ups merged: ${stats.mergedCount}`,
    modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
  };
}
