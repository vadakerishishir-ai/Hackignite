import {
  Incident,
  PriorityLevel,
  RawEmailInput,
  SlaStatus,
  SentimentTone,
  Ticket,
  TicketCategory,
  TicketStatus,
} from '../types/mailmind';

export const SLA_HOURS_BY_CATEGORY: Record<TicketCategory, number> = {
  'Bug Report': 6,
  'Delivery Complaint': 18,
  'Refund Request': 24,
  'Billing & Invoice': 24,
  'General Inquiry': 48,
  Spam: 72,
};

export const PRIORITY_RANK: Record<PriorityLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export const BOARD_COLUMNS: TicketStatus[] = [
  'New',
  'In Progress',
  'Waiting for Customer',
  'Resolved',
];

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Refund Request',
  'Bug Report',
  'Delivery Complaint',
  'Billing & Invoice',
  'General Inquiry',
  'Spam',
];

export function computeEmailHash(email: string, subject: string, body: string): string {
  const normalized = `${email}|${subject}|${body}`
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export interface AnalysisResult {
  category: TicketCategory;
  confidence: number;
  priority: PriorityLevel;
  sentiment: SentimentTone;
  orderId: string;
  amount: string;
  explainability: string;
  reasonSummary: string;
  suggestedAction: string;
  slaHours: number;
}

interface CategoryRule {
  category: TicketCategory;
  patterns: { regex: RegExp; weight: number; reason: string }[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'Spam',
    patterns: [
      { regex: /\b(win a prize|crypto giveaway|free seo|unsubscribe now|click to claim|lottery|airdrop)\b/i, weight: 5, reason: 'Promotional/spam signature' },
      { regex: /\b(limited offer|100% free|guaranteed roi|act now)\b/i, weight: 3, reason: 'Marketing solicitation pattern' },
    ],
  },
  {
    category: 'Refund Request',
    patterns: [
      { regex: /\b(deducted twice|double charge|double payment|charged twice|duplicate charge)\b/i, weight: 5, reason: 'Duplicate payment / double debit signal' },
      { regex: /\b(refund|money back|chargeback|reversal|reimburse|cancel and refund)\b/i, weight: 4, reason: 'Explicit refund request' },
    ],
  },
  {
    category: 'Bug Report',
    patterns: [
      { regex: /\b(error\s*50[0234]|http\s*500|stack trace|exception|gateway timeout|checkout fail)\b/i, weight: 5, reason: 'Production HTTP/server error' },
      { regex: /\b(crash|bug|broken|not loading|login failed|account blocked|unable to login|freeze)\b/i, weight: 4, reason: 'Functional failure or lockout' },
    ],
  },
  {
    category: 'Delivery Complaint',
    patterns: [
      { regex: /\b(not arrived|never arrived|missing package|lost package|not delivered)\b/i, weight: 5, reason: 'Unfulfilled shipment reported' },
      { regex: /\b(delivery|delayed|shipping|tracking|courier|dispatched|transit|hub|eta)\b/i, weight: 3, reason: 'Logistics or shipping delay' },
    ],
  },
  {
    category: 'Billing & Invoice',
    patterns: [
      { regex: /\b(gst invoice|tax invoice|vat invoice|credit note|billing statement)\b/i, weight: 5, reason: 'Tax/GST invoice request' },
      { regex: /\b(invoice|receipt|billing|subscription|renewal|gst|tax)\b/i, weight: 3, reason: 'Billing or invoice inquiry' },
    ],
  },
];

export function analyzeEmail(raw: RawEmailInput): AnalysisResult {
  const subject = raw.subject || '';
  const body = raw.body || '';
  const combined = `${subject} ${body}`;
  const text = combined.toLowerCase();
  const signals: string[] = [];

  // Weighted multi-signal scoring for high classification accuracy
  let bestCategory: TicketCategory = 'General Inquiry';
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    const matchedReasons: string[] = [];
    for (const p of rule.patterns) {
      if (p.regex.test(text)) {
        score += p.weight;
        matchedReasons.push(p.reason);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
      signals.length = 0;
      signals.push(...matchedReasons);
    }
  }

  if (bestScore === 0) {
    signals.push('General product or support inquiry');
  }

  const category = bestCategory;
  const confidence =
    bestScore >= 5 ? 96 : bestScore >= 3 ? 91 : bestScore > 0 ? 88 : 85;

  let sentiment: SentimentTone = 'Neutral';
  if (/(unacceptable|angry|immediately|still waiting|blocked|twice|urgent|broken|fail|terrible|worst)/.test(text)) {
    sentiment = 'Frustrated';
    signals.push('Frustrated customer tone');
  } else if (/(thank|thanks|appreciate|love|great|please|curious|available)/.test(text)) {
    sentiment = 'Positive';
  }

  let priority: PriorityLevel = 'Low';
  if (category === 'Spam') {
    priority = 'Low';
  } else if (/(deducted twice|double charge|double payment|account blocked|error\s*50[0234]|immediately|critical|checkout fail|gateway timeout|unauthorized)/.test(text)) {
    priority = 'Critical';
    signals.push('Critical SLA trigger');
  } else if (/(refund|not arrived|delayed|crash|still waiting|urgent|unable to login|missing package)/.test(text)) {
    priority = 'High';
    signals.push('High customer impact');
  } else if (/(invoice|gst|order|update|billing|tracking)/.test(text)) {
    priority = 'Medium';
  }

  const orderMatch = combined.match(/(?:#|ord[-_]?|acc[-_]?|inv[-_]?)([a-z0-9-]{3,12})/i);
  const amountMatch = combined.match(/((?:[₹$€£]|INR|USD)\s?\d[\d,]*(?:\.\d{1,2})?)/i);
  const orderId = orderMatch ? orderMatch[1].toUpperCase() : 'N/A';
  const amount = amountMatch ? amountMatch[1].trim() : 'N/A';

  let reasonSummary = 'Standard customer inquiry queued under normal response SLA.';
  let suggestedAction = 'Review details and respond with requested product or account information.';

  if (category === 'Spam') {
    reasonSummary = 'Automated promotional or phishing keywords matched known spam patterns.';
    suggestedAction = 'Auto-archived to Resolved; no customer reply needed.';
  } else if (priority === 'Critical' && category === 'Refund Request') {
    reasonSummary =
      'Duplicate payment or blocked account detected with potential financial impact and high customer frustration.';
    suggestedAction =
      'Escalate to the payment support team, verify gateway ledger for duplicate charge, and issue immediate refund.';
  } else if (priority === 'Critical' && category === 'Bug Report') {
    reasonSummary =
      'Production checkout or server error (Error 500 / timeout) is blocking active customer transactions.';
    suggestedAction =
      'Link to active Checkout/Gateway Incident, notify engineering on-call, and send status update.';
  } else if (category === 'Delivery Complaint') {
    reasonSummary =
      'Order fulfillment is delayed past expected delivery window; customer is requesting tracking verification.';
    suggestedAction =
      'Check courier tracking API for shipment status and provide updated ETA or replacement option.';
  } else if (category === 'Billing & Invoice') {
    reasonSummary =
      'Customer requires a tax/GST invoice or billing clarification for a completed order.';
    suggestedAction =
      'Generate and attach PDF invoice from billing portal and confirm tax registration details.';
  }

  const slaHours = priority === 'Critical' ? 4 : SLA_HOURS_BY_CATEGORY[category];

  return {
    category,
    confidence,
    priority,
    sentiment,
    orderId,
    amount,
    explainability: signals.join(' • '),
    reasonSummary,
    suggestedAction,
    slaHours,
  };
}

export function generateReplyDraft(ticket: {
  id: string;
  senderName: string;
  category: TicketCategory;
  priority: PriorityLevel;
  orderId: string;
}): string {
  const firstName = (ticket.senderName || 'Customer').split(' ')[0];
  if (ticket.category === 'Spam') {
    return 'Marked as Spam automatically — no reply required.';
  }
  const orderClause = ticket.orderId !== 'N/A' ? ` regarding #${ticket.orderId}` : '';

  if (ticket.category === 'Refund Request') {
    return `Hi ${firstName},\n\nThank you for alerting us${orderClause}. We have prioritized your ${ticket.category.toLowerCase()} (${ticket.id}) as ${ticket.priority} and escalated it to our payments team to verify the transaction.\n\nWe will confirm your refund status shortly.\n\nBest regards,\nMailMind Support`;
  }
  if (ticket.category === 'Bug Report') {
    return `Hi ${firstName},\n\nThank you for reporting the technical issue${orderClause}. Our engineering and support teams are actively investigating this under ticket ${ticket.id} (${ticket.priority} priority).\n\nWe will follow up as soon as the checkout service is confirmed healthy.\n\nBest regards,\nMailMind Support`;
  }
  return `Hi ${firstName},\n\nThank you for reaching out${orderClause}. Your ${ticket.category.toLowerCase()} (${ticket.id}) has been reviewed and assigned ${ticket.priority} priority.\n\nA support specialist is handling your request and will update you shortly.\n\nBest regards,\nMailMind Support`;
}

export function getSampleEmails(): RawEmailInput[] {
  const now = Date.now();
  return [
    {
      senderName: 'Rohan Kulkarni',
      senderEmail: 'rohan.k@gmail.com',
      subject: 'Payment deducted twice #ORD-9921',
      body: '₹2,499 was deducted twice from my card and my account is blocked. Please resolve immediately!',
      timestamp: now - 1000 * 60 * 195,
      sourceType: 'Demo',
    },
    {
      senderName: 'Rohan Kulkarni',
      senderEmail: 'rohan.k@gmail.com',
      subject: 'Follow-up #ORD-9921',
      body: 'Still waiting on my ₹2,499 double payment refund. This is unacceptable!',
      timestamp: now - 1000 * 60 * 35,
      sourceType: 'Demo',
    },
    {
      senderName: 'Rohan Kulkarni',
      senderEmail: 'rohan.k@gmail.com',
      subject: 'Payment deducted twice #ORD-9921',
      body: '₹2,499 was deducted twice from my card and my account is blocked. Please resolve immediately!',
      timestamp: now - 1000 * 60 * 10,
      sourceType: 'Demo',
    },
    {
      senderName: 'Meera Nair',
      senderEmail: 'meera@techcorp.in',
      subject: 'Checkout Error 500 crash #ACC-4410',
      body: 'Getting Error 500 on checkout invoice #ACC-4410 when confirming payment.',
      timestamp: now - 1000 * 60 * 255,
      sourceType: 'Demo',
    },
    {
      senderName: 'Siddharth Rao',
      senderEmail: 'siddharth@cloudops.co',
      subject: 'Checkout Error 500 during payment #ORD-8814',
      body: 'Our team hit Error 500 crash on checkout page for order #ORD-8814 (₹4,900). Urgent!',
      timestamp: now - 1000 * 60 * 95,
      sourceType: 'Demo',
    },
    {
      senderName: 'Kabir Verma',
      senderEmail: 'kabir@outlook.com',
      subject: 'Order #ORD-7740 delayed',
      body: 'Order #ORD-7740 worth ₹1,200 has not arrived even after 5 days of shipping.',
      timestamp: now - 1000 * 60 * 110,
      sourceType: 'Demo',
    },
    {
      senderName: 'Neha Sharma',
      senderEmail: 'neha.s@retailmail.com',
      subject: 'Courier tracking stuck for #ORD-7798',
      body: 'Delivery for #ORD-7798 (₹1,850) is delayed at the Mumbai hub since Monday.',
      timestamp: now - 1000 * 60 * 65,
      sourceType: 'Demo',
    },
    {
      senderName: 'Priya Menon',
      senderEmail: 'priya@design.co',
      subject: 'Product color inquiry',
      body: 'Hi team, is the ergonomic desk mat available in ocean blue or slate?',
      timestamp: now - 1000 * 60 * 80,
      sourceType: 'Demo',
    },
    {
      senderName: 'Arjun Patel',
      senderEmail: 'arjun@finops.io',
      subject: 'GST invoice #ORD-5532',
      body: 'Please send the updated GST invoice for order #ORD-5532 totaling ₹8,500.',
      timestamp: now - 1000 * 60 * 440,
      sourceType: 'Demo',
    },
    {
      senderName: 'Promo Deals',
      senderEmail: 'offers@win.biz',
      subject: 'Win a prize! Free SEO',
      body: 'Crypto giveaway! Click to claim your free SEO audit or unsubscribe now.',
      timestamp: now - 1000 * 60 * 20,
      sourceType: 'Demo',
    },
  ];
}

export function calculateSla(ticket: Ticket, nowMs = Date.now()): SlaStatus {
  if (ticket.status === 'Resolved') {
    return {
      label: 'Resolved',
      shortLabel: 'Resolved',
      tone: 'resolved',
      atRisk: false,
      overdue: false,
      remainingMs: 0,
    };
  }

  const diff = ticket.slaDeadline - nowMs;
  const abs = Math.abs(diff);
  const hours = String(Math.floor(abs / 3600000)).padStart(2, '0');
  const mins = String(Math.floor((abs % 3600000) / 60000)).padStart(2, '0');
  const secs = String(Math.floor((abs % 60000) / 1000)).padStart(2, '0');

  if (diff <= 0) {
    return {
      label: `Overdue +${hours}:${mins}:${secs}`,
      shortLabel: `+${hours}h ${mins}m overdue`,
      tone: 'breach',
      atRisk: true,
      overdue: true,
      remainingMs: diff,
    };
  }

  if (diff < 2 * 3600000) {
    return {
      label: `Due in ${hours}:${mins}:${secs}`,
      shortLabel: `${hours}h ${mins}m left`,
      tone: 'warn',
      atRisk: true,
      overdue: false,
      remainingMs: diff,
    };
  }

  return {
    label: `SLA ${hours}:${mins}:${secs}`,
    shortLabel: `${hours}h ${mins}m left`,
    tone: 'ok',
    atRisk: false,
    overdue: false,
    remainingMs: diff,
  };
}

export function detectIncidents(tickets: Ticket[]): Incident[] {
  const nonSpam = tickets.filter((t) => t.category !== 'Spam');
  const incidents: Incident[] = [];

  // Cluster 1: Checkout Error 500 / Payment Gateway Errors
  const checkoutErrors = nonSpam.filter((t) =>
    /(error 500|checkout|gateway|crash)/i.test(`${t.subject} ${t.emails[0]?.body || ''}`)
  );
  if (checkoutErrors.length >= 2) {
    const allResolved = checkoutErrors.every((t) => t.status === 'Resolved');
    incidents.push({
      id: 'INC-201',
      title: 'Checkout Error 500 on Payment Confirmation',
      category: 'Bug Report',
      severity: 'Critical',
      suspectedCause:
        'Upstream payment gateway timeout / HTTP 500 response during invoice confirmation step.',
      status: allResolved ? 'Resolved' : 'Investigating',
      recommendedAction:
        'Page backend payments on-call, inspect checkout-service logs, and apply bulk customer apology update.',
      ticketIds: checkoutErrors.map((t) => t.id),
      affectedCustomers: new Set(checkoutErrors.map((t) => t.senderEmail.toLowerCase())).size,
      detectedAt: Math.min(...checkoutErrors.map((t) => t.createdAt)),
    });
  }

  // Cluster 2: Logistics / Regional Courier Hub Delays
  const deliveryClusters = nonSpam.filter(
    (t) =>
      t.category === 'Delivery Complaint' &&
      /(delayed|not arrived|hub|courier|shipping)/i.test(
        `${t.subject} ${t.emails[0]?.body || ''}`
      )
  );
  if (deliveryClusters.length >= 2) {
    const allResolved = deliveryClusters.every((t) => t.status === 'Resolved');
    incidents.push({
      id: 'INC-202',
      title: 'Regional Courier Hub Fulfillment Delay',
      category: 'Delivery Complaint',
      severity: 'High',
      suspectedCause:
        'Transit backlog reported across multiple shipments routed through regional courier sorting hubs.',
      status: allResolved ? 'Resolved' : 'Monitoring',
      recommendedAction:
        'Request batch manifest scan from logistics partner and notify affected customers with revised ETA.',
      ticketIds: deliveryClusters.map((t) => t.id),
      affectedCustomers: new Set(deliveryClusters.map((t) => t.senderEmail.toLowerCase())).size,
      detectedAt: Math.min(...deliveryClusters.map((t) => t.createdAt)),
    });
  }

  // Cluster 3: Duplicate Charge / Double Deduction reports
  const doubleCharges = nonSpam.filter((t) =>
    /(deducted twice|double charge|double payment)/i.test(
      `${t.subject} ${t.emails.map((e) => e.body).join(' ')}`
    )
  );
  if (doubleCharges.length >= 1 && incidents.length < 2) {
    // Only promote to incident when 2+ customers report it, or keep clean threshold >= 2
  }
  if (doubleCharges.length >= 2) {
    const allResolved = doubleCharges.every((t) => t.status === 'Resolved');
    incidents.push({
      id: 'INC-203',
      title: 'Duplicate Card Authorization on Checkout',
      category: 'Refund Request',
      severity: 'Critical',
      suspectedCause: 'Idempotency key retry misfire causing duplicate capture on slow networks.',
      status: allResolved ? 'Resolved' : 'Mitigating',
      recommendedAction:
        'Audit idempotency middleware and batch-refund duplicate captures flagged in ledger.',
      ticketIds: doubleCharges.map((t) => t.id),
      affectedCustomers: new Set(doubleCharges.map((t) => t.senderEmail.toLowerCase())).size,
      detectedAt: Math.min(...doubleCharges.map((t) => t.createdAt)),
    });
  }

  return incidents;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseUploadedEmailFile(fileName: string, rawText: string): RawEmailInput[] {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('The uploaded file is empty.');
  }

  const lower = fileName.toLowerCase();

  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    if (!arr.length) {
      throw new Error('JSON file contains no email records.');
    }
    return arr.map((item) => ({
      senderName: String(item.senderName || item.sender || item.name || 'Customer').trim(),
      senderEmail: String(item.senderEmail || item.email || item.from || 'customer@mail.com').trim(),
      subject: String(item.subject || '(No Subject)').trim(),
      body: String(item.body || item.message || item.content || '').trim(),
      timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now(),
      sourceType: 'JSON',
    }));
  }

  if (lower.endsWith('.csv')) {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('CSV must contain a header row and at least one email row.');
    }
    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
    const out: RawEmailInput[] = [];

    for (let i = 1; i < lines.length; i += 1) {
      const cols = splitCsvLine(lines[i]);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = (cols[idx] || '').replace(/^"|"$/g, '').trim();
      });

      const email = row.senderemail || row.email || row.from || '';
      const subject = row.subject || 'CSV Imported Support Request';
      const body = row.body || row.message || row.content || '';
      if (!email && !body) continue;

      out.push({
        senderName: row.sendername || row.sender || row.name || (email.split('@')[0] || 'Customer'),
        senderEmail: email || 'customer@mail.com',
        subject,
        body: body || subject,
        sourceType: 'CSV',
      });
    }
    if (!out.length) {
      throw new Error('No valid email rows found in CSV.');
    }
    return out;
  }

  if (lower.endsWith('.eml') || lower.endsWith('.txt')) {
    const fromHeader = trimmed.match(/^From:\s*(.+)$/im)?.[1] || '';
    const emailMatch = fromHeader.match(/([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/) ||
      trimmed.match(/([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/);
    const senderEmail = emailMatch ? emailMatch[1] : 'eml-sender@mail.com';
    const rawName = fromHeader.replace(/<[^>]+>/g, '').replace(senderEmail, '').replace(/["']/g, '').trim();
    const subject = trimmed.match(/^Subject:\s*(.+)$/im)?.[1]?.trim() || fileName.replace(/\.[^.]+$/, '');

    // Strip headers if blank line separates headers and body
    const splitParts = trimmed.split(/\r?\n\r?\n/);
    const bodyText = splitParts.length > 1 ? splitParts.slice(1).join('\n\n').trim() : trimmed;

    return [
      {
        senderName: rawName || senderEmail.split('@')[0],
        senderEmail,
        subject,
        body: bodyText.slice(0, 2000),
        sourceType: 'EML',
      },
    ];
  }

  throw new Error(`Unsupported file "${fileName}". Please upload .CSV, .JSON, or .EML.`);
}
