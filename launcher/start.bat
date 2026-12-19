@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

echo ==============================================================
echo   TrendScope — Khoi dong ung dung nghien cuu YouTube cuc bo
echo ==============================================================

if not exist ".venv\Scripts\python.exe" (
    echo [1/3] Tao moi truong Python .venv va cai dat thu vien...
    python -m venv .venv
    .venv\Scripts\python.exe -m pip install -r backend\requirements.txt
)

if not exist "frontend\dist\index.html" (
    echo [2/3] Dong goi giao dien React Frontend...
    if not exist "frontend\node_modules" (
        call npm --prefix frontend install
    )
    call npm --prefix frontend run build
)

echo [3/3] Dang mo TrendScope tai http://127.0.0.1:8000 ...
start "" "http://127.0.0.1:8000"
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
pause
