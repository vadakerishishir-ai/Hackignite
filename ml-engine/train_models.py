import os
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score

os.makedirs("models", exist_ok=True)
df = pd.read_csv("training_data.csv")

def train_and_save(target_col, model_filename):
    X = df["text"]
    y = df[target_col]

    # Split 80/20 to verify generalization on unseen data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True, max_features=3000)),
        ("clf", LogisticRegression(max_iter=1000, C=20.0, class_weight="balanced"))
    ])

    pipeline.fit(X_train, y_train)
    train_acc = accuracy_score(y_train, pipeline.predict(X_train)) * 100
    test_acc = accuracy_score(y_test, pipeline.predict(X_test)) * 100

    # Retrain on 100% of data before saving for production demo
    pipeline.fit(X, y)
    full_acc = accuracy_score(y, pipeline.predict(X)) * 100

    joblib.dump(pipeline, f"models/{model_filename}")
    print(f"[{target_col.upper()}] Train Acc: {train_acc:.2f}% | Unseen Test Acc: {test_acc:.2f}% | Full Fit: {full_acc:.2f}%")

if __name__ == "__main__":
    print("Training Python ML models...")
    train_and_save("category", "category_model.pkl")
    train_and_save("urgency", "urgency_model.pkl")
    train_and_save("sentiment", "sentiment_model.pkl")
    print("All models saved inside ./models/")
