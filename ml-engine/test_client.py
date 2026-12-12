import requests
import json

API_URL = "http://localhost:5001/process-email"

email_1 = {
    "sender": "Ananya Rao <ananya.rao@gmail.com>",
    "subject": "Damaged headphones received - ORD-7782",
    "body": "Hi, my order ORD-7782 arrived with a broken headband. I paid ₹2499 and want a full refund."
}

res1 = requests.post(API_URL, json={"email": email_1, "existing_tickets": []}).json()
print("\n=== 1. INITIAL EMAIL ===")
print(json.dumps(res1, indent=2))

existing_tickets = [{
    "id": "TKT-101",
    "sender_email": res1["extracted_info"]["sender_email"],
    "subject": email_1["subject"],
    "body": email_1["body"],
    "order_ids": res1["extracted_info"]["order_ids"],
    "urgency": res1["urgency"]["final_urgency"]
}]

email_2 = {
    "sender": "ananya.rao@gmail.com",
    "subject": "Damaged headphones received - ORD-7782",
    "body": "Hi, my order ORD-7782 arrived with a broken headband. I paid ₹2499 and want a full refund."
}

res2 = requests.post(API_URL, json={"email": email_2, "existing_tickets": existing_tickets}).json()
print("\n=== 2. DUPLICATE CHECK ===")
print(json.dumps(res2["threading"], indent=2))

email_3 = {
    "sender": "ananya.rao@gmail.com",
    "subject": "Still no reply?? Very disappointed!",
    "body": "It has been 2 days and nobody has processed my refund for ORD-7782. This is unacceptable!"
}

res3 = requests.post(API_URL, json={"email": email_3, "existing_tickets": existing_tickets}).json()
print("\n=== 3. UNSEEN FOLLOW-UP (THREAD MERGE + ESCALATION) ===")
print("Threading:", json.dumps(res3["threading"], indent=2))
print("Urgency Escalation:", json.dumps(res3["urgency"], indent=2))
