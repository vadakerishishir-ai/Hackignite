import os
import re
import joblib
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Load trained ML models once at startup
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "models")
category_model = joblib.load(os.path.join(MODEL_DIR, "category_model.pkl"))
urgency_model = joblib.load(os.path.join(MODEL_DIR, "urgency_model.pkl"))
sentiment_model = joblib.load(os.path.join(MODEL_DIR, "sentiment_model.pkl"))

URGENCY_LADDER = ["Low", "Medium", "High", "Critical"]

SLA_HOURS = {
    "Bug Report": 4,
    "Refund Request": 24,
    "General Inquiry": 48,
    "Spam": 72
}

def normalize_subject(subject: str) -> str:
    """Strips Re:, Fwd:, FW: prefixes for thread matching."""
    return re.sub(r"^(re|fwd|fw)\s*:\s*", "", subject.strip(), flags=re.IGNORECASE).strip().lower()

def get_reasoning_tags(pipeline, text: str, top_n: int = 3):
    """Extracts top TF-IDF terms from the email that influenced the ML model."""
    vectorizer = pipeline.named_steps["tfidf"]
    vec = vectorizer.transform([text])
    feature_names = vectorizer.get_feature_names_out()
    scores = vec.toarray()[0]
    top_indices = np.argsort(scores)[::-1]
    tags = [feature_names[i] for i in top_indices if scores[i] > 0][:top_n]
    return tags if tags else ["general_context"]

def extract_information(sender: str, subject: str, body: str, category: str):
    """Task 3: Extracts sender details, IDs, amounts, summary, and requested action."""
    full_text = f"{subject} {body}"

    email_match = re.search(r"[\w\.+-]+@[\w\.-]+\.\w+", sender)
    sender_email = email_match.group(0).lower() if email_match else sender.lower()
    sender_name = re.sub(r"<.*?>", "", sender).strip()
    if "@" in sender_name:
        sender_name = sender_email.split("@")[0].replace(".", " ").title()

    order_ids = list(set(re.findall(r"\b(?:ORD|ORDER|INV)[-#]?\d{3,10}\b", full_text, re.IGNORECASE)))
    account_ids = list(set(re.findall(r"\b(?:ACC|ACCT|USR|ID)[-#]?\d{3,10}\b", full_text, re.IGNORECASE)))
    amounts = list(set(re.findall(r"(?:₹|\$|INR|USD)\s?\d+(?:,\d+)*(?:\.\d{1,2})?", full_text, re.IGNORECASE)))

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body.strip()) if len(s.strip()) > 10]
    issue_summary = sentences[0] if sentences else subject.strip()

    action_map = {
        "Bug Report": "Investigate bug, reproduce issue, and assign to engineering",
        "Refund Request": "Verify order/payment and initiate refund review",
        "General Inquiry": "Provide information and respond to customer query",
        "Spam": "Auto-archive and suppress from priority queue"
    }

    return {
        "sender_name": sender_name,
        "sender_email": sender_email,
        "order_ids": order_ids,
        "account_ids": account_ids,
        "amounts": amounts,
        "issue_summary": issue_summary[:180],
        "requested_action": action_map.get(category, "Review manually")
    }

def match_thread_or_duplicate(new_email: dict, extracted: dict, existing_tickets: list, reply_to_ticket_id=None):
    """Tasks 4 & 5: Duplicate detection and context-aware email threading."""
    if not existing_tickets:
        return {"status": "NEW_TICKET", "matched_ticket_id": None, "similarity_score": 0.0, "match_reason": None}

    new_text = f"{new_email['subject']} {new_email['body']}"
    new_norm_sub = normalize_subject(new_email["subject"])
    new_sender = extracted["sender_email"]
    new_orders = set(o.upper() for o in extracted["order_ids"])

    best_match = None
    best_score = 0.0
    match_reason = None

    for ticket in existing_tickets:
        t_sender = (ticket.get("sender_email") or "").lower()
        # An In-Reply-To header pointing at this ticket is a strong signal, even from another address.
        is_reply = reply_to_ticket_id is not None and ticket["id"] == reply_to_ticket_id
        if t_sender != new_sender and not is_reply:
            continue

        t_text = f"{ticket.get('subject', '')} {ticket.get('body', '')}"
        t_norm_sub = normalize_subject(ticket.get("subject", ""))
        t_orders = set(o.upper() for o in (ticket.get("order_ids") or []))

        tfidf = TfidfVectorizer(stop_words="english").fit_transform([new_text, t_text])
        sim = float(cosine_similarity(tfidf[0:1], tfidf[1:2])[0][0])

        if sim >= 0.85:
            return {
                "status": "DUPLICATE",
                "matched_ticket_id": ticket["id"],
                "similarity_score": round(sim, 3),
                "match_reason": "High semantic similarity (>= 0.85) from same sender"
            }

        shared_order = bool(new_orders & t_orders)
        same_subject = (new_norm_sub == t_norm_sub and len(new_norm_sub) > 3)

        if is_reply or shared_order or same_subject or sim >= 0.35:
            effective_score = max(sim, 0.9 if is_reply else 0.75 if shared_order else 0.65 if same_subject else sim)
            if effective_score > best_score:
                best_score = effective_score
                best_match = ticket["id"]
                if is_reply:
                    match_reason = "Matched In-Reply-To header of an open ticket"
                elif shared_order:
                    match_reason = f"Matched Order ID {list(new_orders & t_orders)[0]} from same sender"
                elif same_subject:
                    match_reason = "Matched normalized email subject thread"
                else:
                    match_reason = f"Contextual body similarity ({round(sim, 2)})"

    if best_match:
        return {
            "status": "FOLLOW_UP",
            "matched_ticket_id": best_match,
            "similarity_score": round(best_score, 3),
            "match_reason": match_reason
        }

    return {"status": "NEW_TICKET", "matched_ticket_id": None, "similarity_score": 0.0, "match_reason": None}

def apply_urgency_escalation(base_urgency: str, sentiment: str, thread_status: str, existing_ticket=None):
    """Task 6: Escalates urgency on follow-ups, angry sentiment, or repeated pings."""
    escalated = False
    reasons = []
    final_urgency = base_urgency

    if thread_status == "FOLLOW_UP" and existing_ticket:
        prev_urg = existing_ticket.get("urgency", "Low")
        if prev_urg not in URGENCY_LADDER:
            prev_urg = "Low"
        idx = max(URGENCY_LADDER.index(base_urgency), URGENCY_LADDER.index(prev_urg))

        if idx < len(URGENCY_LADDER) - 1:
            idx += 1
            escalated = True
            reasons.append("Customer sent a follow-up on an unresolved thread")

        if sentiment == "Negative" and idx < len(URGENCY_LADDER) - 1:
            idx += 1
            escalated = True
            reasons.append("Negative sentiment detected in follow-up")

        final_urgency = URGENCY_LADDER[idx]

    return {
        "base_urgency": base_urgency,
        "final_urgency": final_urgency,
        "escalated": escalated,
        "escalation_reasons": reasons
    }

def process_email(email_payload: dict, existing_tickets: list = None):
    """Main entry point combining all 6 Member 3 tasks."""
    existing_tickets = existing_tickets or []
    sender = email_payload.get("sender") or "unknown@example.com"
    subject = email_payload.get("subject") or ""
    body = email_payload.get("body") or ""
    combined_text = f"{subject}. {body}".strip()

    # 1. Classification
    cat_pred = category_model.predict([combined_text])[0]
    cat_conf = float(np.max(category_model.predict_proba([combined_text])))
    reasoning_tags = get_reasoning_tags(category_model, combined_text)

    # 2. Urgency & Sentiment
    urg_pred = urgency_model.predict([combined_text])[0]
    sent_pred = sentiment_model.predict([combined_text])[0]
    sent_conf = float(np.max(sentiment_model.predict_proba([combined_text])))

    if cat_pred == "Spam":
        urg_pred = "Low"

    # 3. Information Extraction
    extracted = extract_information(sender, subject, body, cat_pred)

    # 4 & 5. Duplicate Detection & Thread Matching
    thread_result = match_thread_or_duplicate(
        {"subject": subject, "body": body}, extracted, existing_tickets,
        reply_to_ticket_id=email_payload.get("in_reply_to_ticket_id")
    )

    matched_ticket = next(
        (t for t in existing_tickets if t["id"] == thread_result["matched_ticket_id"]), None
    )

    # 6. Urgency Escalation
    escalation = apply_urgency_escalation(urg_pred, sent_pred, thread_result["status"], matched_ticket)

    sla_hours = 4 if (cat_pred == "Bug Report" and escalation["final_urgency"] == "Critical") else SLA_HOURS.get(cat_pred, 48)

    return {
        "classification": {
            "category": cat_pred,
            "confidence": round(cat_conf * 100, 2),
            "reasoning_tags": reasoning_tags
        },
        "sentiment": {
            "label": sent_pred,
            "confidence": round(sent_conf * 100, 2)
        },
        "urgency": escalation,
        "sla_hours": sla_hours,
        "extracted_info": extracted,
        "threading": thread_result
    }
