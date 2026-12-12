# Member 3 — Python ML & NLP Engine (PS01 Smart Email Triage)

## Setup (Windows PowerShell)
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Option A: Run Standalone (No Backend Required)
```powershell
python generate_dataset.py
python train_models.py
python run_standalone.py
```

## Option B: Run as Flask API (For Member 2 Node.js Integration)
Terminal 1:
```powershell
python generate_dataset.py
python train_models.py
python app.py
```
Terminal 2 (Optional API Test):
```powershell
.\venv\Scripts\Activate.ps1
python test_client.py
```
