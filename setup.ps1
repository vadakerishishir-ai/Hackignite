# One-time setup (Windows PowerShell)
Write-Host "== ML engine ==" -ForegroundColor Cyan
Set-Location "$PSScriptRoot\ml-engine"
python -m venv venv
& .\venv\Scripts\python.exe -m pip install -r requirements.txt
& .\venv\Scripts\python.exe train_models.py   # retrains models for YOUR scikit-learn version
Write-Host "== Backend ==" -ForegroundColor Cyan
Set-Location "$PSScriptRoot\backend"
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
Write-Host "Setup complete. Run .\start.ps1" -ForegroundColor Green
