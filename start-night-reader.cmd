@echo off
cd /d "%~dp0"

echo Starting Night Reader backend and Expo...
echo.
echo If Windows Firewall asks about Node.js, click Allow access.
echo.

if not exist node_modules (
  echo Installing dependencies first...
  call npm.cmd install
)

if not exist backend\node_modules (
  echo Installing backend dependencies first...
  pushd backend
  call npm.cmd install
  popd
)

start "Night Reader Backend" cmd /k "npm.cmd run backend"

echo Waiting for backend health check...
timeout /t 4 /nobreak >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8787/health' -TimeoutSec 3; if ($r.ok) { Write-Host 'Backend OK:' $r.mode } else { exit 1 } } catch { Write-Host 'Backend is not reachable yet. Check the Backend window.'; exit 1 }"
if errorlevel 1 (
  echo.
  echo Backend did not answer on http://127.0.0.1:8787/health
  echo Look at the "Night Reader Backend" window above.
  echo.
  pause
)

start "Night Reader Expo" cmd /k "npx.cmd expo start -c"
