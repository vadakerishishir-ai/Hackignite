# Starts the Python ML engine (5001) and Node backend (5000) in two windows.
$root = $PSScriptRoot
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root\ml-engine'; .\venv\Scripts\python.exe app.py"
Write-Host "Waiting for ML engine to load models..."
for ($i = 0; $i -lt 40; $i++) {
  try { Invoke-RestMethod http://127.0.0.1:5001/health | Out-Null; break } catch { Start-Sleep 1 }
}
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root\backend'; npm run dev"
Write-Host "Backend: http://localhost:5000   Health check: http://localhost:5000/api/health" -ForegroundColor Green
