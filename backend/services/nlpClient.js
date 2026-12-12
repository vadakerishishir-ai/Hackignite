const NLP_URL = () => (process.env.NLP_SERVICE_URL || "http://127.0.0.1:5001").replace(/\/$/, "");
const TIMEOUT = () => Number(process.env.NLP_TIMEOUT_MS) || 15000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT());
  try {
    const res = await fetch(`${NLP_URL()}${path}`, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `NLP service responded with ${res.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls the Python ML engine: POST /process-email
 * `replyToTicketId` (optional) = id of the open ticket named by the email's In-Reply-To header.
 */
export function analyzeEmail(email, existingTickets = [], replyToTicketId = null) {
  return request("/process-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: {
        sender: email.sender,
        subject: email.subject,
        body: email.body,
        ...(replyToTicketId != null && { in_reply_to_ticket_id: replyToTicketId })
      },
      existing_tickets: existingTickets
    })
  });
}

/** Calls the Python ML engine: GET /health */
export async function nlpHealth() {
  try {
    const data = await request("/health");
    return { online: true, ...data };
  } catch (error) {
    return { online: false, error: error.message };
  }
}
