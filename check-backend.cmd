@echo off
cd /d "%~dp0"

echo Checking Night Reader backend...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/health' -TimeoutSec 5; Write-Host 'Backend OK'; Write-Host ('Mode: ' + $r.mode); Write-Host ('OpenAI configured: ' + $r.openAiConfigured); Write-Host 'Phone URL: http://192.168.1.61:8787'; } catch { Write-Host 'Backend is NOT running or is blocked.'; Write-Host 'Run start-night-reader.cmd first, and allow Node.js in Windows Firewall.'; exit 1 }"

echo.
pause
