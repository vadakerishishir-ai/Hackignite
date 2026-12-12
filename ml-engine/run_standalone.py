from nlp_engine import process_email

open_tickets = []

def ingest_and_print(label, email_payload):
    result = process_email(email_payload, open_tickets)

    print(f"\n{'='*55}")
    print(f"TEST: {label}")
    print(f"{'='*55}")
    print(f"Category   : {result['classification']['category']} ({result['classification']['confidence']}%)")
    print(f"Tags       : {', '.join(result['classification']['reasoning_tags'])}")
    print(f"Sentiment  : {result['sentiment']['label']} ({result['sentiment']['confidence']}%)")
    print(f"Urgency    : {result['urgency']['final_urgency']} (Escalated: {result['urgency']['escalated']})")
    if result['urgency']['escalation_reasons']:
        print(f"Esc Reason : {', '.join(result['urgency']['escalation_reasons'])}")
    print(f"SLA Target : {result['sla_hours']} hours")
    print(f"Order IDs  : {result['extracted_info']['order_ids']}")
    print(f"Threading  : {result['threading']['status']} -> {result['threading']['match_reason']}")

    if result["threading"]["status"] == "NEW_TICKET":
        new_id = f"TKT-{101 + len(open_tickets)}"
        open_tickets.append({
            "id": new_id,
            "sender_email": result["extracted_info"]["sender_email"],
            "subject": email_payload["subject"],
            "body": email_payload["body"],
            "order_ids": result["extracted_info"]["order_ids"],
            "urgency": result["urgency"]["final_urgency"]
        })
        print(f"Action     : Created {new_id}")
    elif result["threading"]["status"] == "FOLLOW_UP":
        for t in open_tickets:
            if t["id"] == result["threading"]["matched_ticket_id"]:
                t["urgency"] = result["urgency"]["final_urgency"]
        print(f"Action     : Appended to {result['threading']['matched_ticket_id']} & updated urgency")
    else:
        print(f"Action     : Suppressed duplicate of {result['threading']['matched_ticket_id']}")


if __name__ == "__main__":
    ingest_and_print("1. Initial Refund Email", {
        "sender": "Ananya Rao <ananya.rao@gmail.com>",
        "subject": "Damaged headphones received - ORD-7782",
        "body": "Hi, my order ORD-7782 arrived with a broken headband. I paid ₹2499 and want a full refund."
    })

    ingest_and_print("2. Exact Duplicate Email", {
        "sender": "ananya.rao@gmail.com",
        "subject": "Damaged headphones received - ORD-7782",
        "body": "Hi, my order ORD-7782 arrived with a broken headband. I paid ₹2499 and want a full refund."
    })

    ingest_and_print("3. Unseen Follow-Up (Different Subject)", {
        "sender": "ananya.rao@gmail.com",
        "subject": "Still no reply?? Very disappointed!",
        "body": "It has been 2 days and nobody has processed my refund for ORD-7782. This is unacceptable!"
    })

    print("\n--- INTERACTIVE MODE (Type 'exit' to quit) ---")
    while True:
        sender = input("\nSender Email: ").strip()
        if sender.lower() == "exit":
            break
        subject = input("Subject     : ").strip()
        body = input("Body        : ").strip()
        ingest_and_print("Custom Email", {"sender": sender, "subject": subject, "body": body})
