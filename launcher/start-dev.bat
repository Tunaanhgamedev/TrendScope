@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

echo ==============================================================
echo   TrendScope — Che do Phat trien (FastAPI :8000 + Vite :5173)
echo ==============================================================

start "TrendScope Backend (:8000)" cmd /k ".venv\Scripts\python.exe -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000"
start "TrendScope Frontend (:5173)" cmd /k "npm --prefix frontend run dev"
start "" "http://localhost:5173"
