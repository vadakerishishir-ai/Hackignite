import pandas as pd
import random

# Structured base templates for training
DATA_TEMPLATES = [
    # --- BUG REPORTS ---
    ("App crashes immediately after login on Android", "Bug Report", "Critical", "Negative"),
    ("Payment gateway throws 500 internal server error at checkout", "Bug Report", "Critical", "Negative"),
    ("Production server is down and users cannot access dashboard", "Bug Report", "Critical", "Negative"),
    ("Data loss occurred after the latest update, all records disappeared", "Bug Report", "Critical", "Negative"),
    ("Security vulnerability found in password reset endpoint", "Bug Report", "Critical", "Negative"),
    ("Checkout button is frozen and unresponsive on Chrome", "Bug Report", "High", "Negative"),
    ("Unable to upload PDF files, getting timeout error repeatedly", "Bug Report", "High", "Negative"),
    ("Export to CSV feature produces blank corrupted files", "Bug Report", "High", "Negative"),
    ("Search bar is not returning any results for valid keywords", "Bug Report", "Medium", "Neutral"),
    ("Dark mode alignment glitch on the profile settings page", "Bug Report", "Low", "Neutral"),
    ("Minor typo in the footer copyright text on homepage", "Bug Report", "Low", "Neutral"),
    ("Notifications icon badge count does not clear after reading", "Bug Report", "Medium", "Negative"),

    # --- REFUND REQUESTS ---
    ("I was charged twice for my subscription, refund immediately", "Refund Request", "Critical", "Negative"),
    ("Unauthorized debit of ₹4999 from my card, cancel and refund now", "Refund Request", "Critical", "Negative"),
    ("Order arrived completely damaged, I want a full refund", "Refund Request", "High", "Negative"),
    ("Wrong item delivered for order ORD-4421, please process return and refund", "Refund Request", "High", "Negative"),
    ("Cancelled my order 5 days ago but still have not received my money back", "Refund Request", "High", "Negative"),
    ("Product stopped working within two days, requesting a refund", "Refund Request", "High", "Negative"),
    ("Please cancel my annual renewal and refund the charged amount", "Refund Request", "Medium", "Neutral"),
    ("I would like to return this item and get a refund to my bank account", "Refund Request", "Medium", "Neutral"),
    ("Requesting a partial refund for the missing accessory in my package", "Refund Request", "Medium", "Neutral"),
    ("Can I get a refund if I downgrade my plan this month?", "Refund Request", "Low", "Neutral"),

    # --- GENERAL INQUIRIES ---
    ("How do I change my registered email address on my account?", "General Inquiry", "Low", "Neutral"),
    ("What are your customer support working hours?", "General Inquiry", "Low", "Neutral"),
    ("Do you offer student discounts or enterprise pricing plans?", "General Inquiry", "Low", "Positive"),
    ("Can you share the GST invoice for my recent purchase?", "General Inquiry", "Medium", "Neutral"),
    ("Where can I track the shipping status of my order?", "General Inquiry", "Medium", "Neutral"),
    ("Love your platform! Just wanted to ask if you support UPI payments", "General Inquiry", "Low", "Positive"),
    ("Thank you for the quick setup, how can I add team members?", "General Inquiry", "Low", "Positive"),
    ("Is the pro plan compatible with macOS and Linux systems?", "General Inquiry", "Low", "Neutral"),
    ("Need help updating my billing address before next cycle", "General Inquiry", "Medium", "Neutral"),
    ("Great service so far! Do you have an API documentation link?", "General Inquiry", "Low", "Positive"),

    # --- SPAM ---
    ("Congratulations! You won a free iPhone 16 Pro, click here to claim", "Spam", "Low", "Positive"),
    ("Make ₹50,000 per day working from home with crypto trading", "Spam", "Low", "Positive"),
    ("URGENT: Your lottery prize of $1,000,000 is waiting, send bank details", "Spam", "Low", "Neutral"),
    ("Buy cheap followers and boost your Instagram instantly", "Spam", "Low", "Positive"),
    ("Limited time casino bonus! Deposit now and get 500% free credits", "Spam", "Low", "Positive"),
    ("Exclusive hot singles in your area want to chat tonight", "Spam", "Low", "Positive"),
    ("Pre-approved instant loan with zero documents, apply now", "Spam", "Low", "Neutral"),
    ("Click this link to verify your account or win a free gift voucher", "Spam", "Low", "Neutral"),
    ("SEO services guaranteed #1 Google ranking in 24 hours", "Spam", "Low", "Positive"),
    ("Flash sale 99% off luxury watches, act fast before stock ends", "Spam", "Low", "Positive"),
]

PREFIXES = [
    "", "Hi team, ", "Hello support, ", "Dear customer care, ",
    "Please help: ", "Urgent attention needed: ", "Quick question: "
]

SUFFIXES = [
    "", " Please resolve this soon.", " Thanks.", " Looking forward to your reply.",
    " This is very frustrating.", " Kindly check and update."
]

rows = []
random.seed(42)

for text, cat, urg, sent in DATA_TEMPLATES:
    rows.append({"text": text, "category": cat, "urgency": urg, "sentiment": sent})
    for _ in range(8):
        p = random.choice(PREFIXES)
        s = random.choice(SUFFIXES)
        if cat == "Spam" or sent == "Positive":
            s = ""
        rows.append({
            "text": f"{p}{text}{s}".strip(),
            "category": cat,
            "urgency": urg,
            "sentiment": sent
        })

df = pd.DataFrame(rows).drop_duplicates(subset=["text"])
df.to_csv("training_data.csv", index=False)
print(f"Dataset generated successfully: {len(df)} rows saved to training_data.csv")
