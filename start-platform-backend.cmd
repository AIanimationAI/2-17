@echo off
cd /d "%~dp0"

echo Starting 2.17 backend for the static platform...
echo.
echo The OpenAI key must be in backend\.env as OPENAI_API_KEY.
echo The key is never stored in the frontend.
echo.

if not exist backend\node_modules (
  echo Installing backend dependencies first...
  pushd backend
  call npm.cmd install
  popd
)

start "2.17 Backend" cmd /k "npm.cmd run backend"

echo.
echo Backend should open on:
echo http://127.0.0.1:8787/health
echo.
echo Then refresh platform\index.html with Ctrl+F5.
pause
