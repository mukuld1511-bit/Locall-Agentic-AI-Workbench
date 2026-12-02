#!/usr/bin/env bash
# ==============================================================================
# Sovereign Industrial AI Workbench - Master Unified Launcher
# Combines Backend (FastAPI :8088), Frontend (Vite :3088), and Desktop GUI
# ==============================================================================
set -e

export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

BACKEND_PORT="${BACKEND_PORT:-8088}"
FRONTEND_PORT="${FRONTEND_PORT:-3088}"
export BACKEND_PORT FRONTEND_PORT

echo "======================================================================"
echo "   Sovereign Industrial AI Workbench (Air-Gapped / Sovereign Edition) "
echo "   Mangalore Refinery and Petrochemicals Limited (MRPL)               "
echo "======================================================================"

# 1. Activate Python Environment
PYTHON_BIN="python3"
if [ -d ".venv" ]; then
    echo "[*] Activating local virtual environment (.venv)..."
    source .venv/bin/activate
    [ -f ".venv/bin/python" ] && PYTHON_BIN=".venv/bin/python"
elif command -v python3 &>/dev/null; then
    echo "[*] Using system Python 3: $(python3 --version)"
else
    echo "[-] Error: Python 3 not found. Please install Python 3.10+."
    exit 1
fi

# 2. Check GPU & CUDA
if command -v nvidia-smi &>/dev/null; then
    echo "[*] NVIDIA GPU Detected:"
    nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader
else
    echo "[!] Notice: No NVIDIA GPU detected. Running in CPU / Emulated Mode."
fi

# 3. Initialize Demo Database if not present
if [ ! -f "data/demo_db/industrial_demo.db" ]; then
    echo "[*] Generating Enriched Industrial Demo Database..."
    "$PYTHON_BIN" desktop_gui/create_demo_db.py
fi

# 4. Clear listening ports (8088, 3088) - Never touch 3000 to avoid clash with other projects
echo "[*] Clearing listening ports ($BACKEND_PORT, $FRONTEND_PORT)..."
fuser -k "${BACKEND_PORT}/tcp" 2>/dev/null || true
fuser -k "${FRONTEND_PORT}/tcp" 2>/dev/null || true
sleep 1

# 5. Start Sovereign FastAPI Backend Daemon
echo "[*] Starting Sovereign FastAPI Backend on http://0.0.0.0:${BACKEND_PORT}..."
"$PYTHON_BIN" backend/api_server.py &
BACKEND_PID=$!

# Wait for backend to report healthy
echo "[*] Waiting for backend initialization..."
for i in {1..25}; do
    if curl -s "http://127.0.0.1:${BACKEND_PORT}/api/system/status" >/dev/null 2>&1; then
        echo "[+] Backend API is online and responding (PID: $BACKEND_PID)!"
        break
    fi
    sleep 1
done

# 6. Start Web Frontend
if [ -f "dist/index.html" ]; then
    echo "[*] Starting production frontend preview on port ${FRONTEND_PORT}..."
    npx vite preview --port "${FRONTEND_PORT}" --host 0.0.0.0 &
    FRONTEND_PID=$!
else
    echo "[*] Starting Vite development server on port ${FRONTEND_PORT}..."
    npm run dev -- --port "${FRONTEND_PORT}" --host 0.0.0.0 &
    FRONTEND_PID=$!
fi

# Wait for frontend to be responsive
echo "[*] Waiting for frontend initialization on port ${FRONTEND_PORT}..."
for i in {1..25}; do
    if curl -s "http://127.0.0.1:${FRONTEND_PORT}" >/dev/null 2>&1; then
        echo "[+] Frontend is online and responding (PID: $FRONTEND_PID)!"
        break
    fi
    sleep 0.5
done

echo "======================================================================"
echo "  Sovereign Industrial AI Workbench is LIVE!                          "
echo "  - Web Dashboard:    http://localhost:${FRONTEND_PORT}               "
echo "  - Backend API:      http://localhost:${BACKEND_PORT}               "
echo "  - API Swagger Docs: http://localhost:${BACKEND_PORT}/docs          "
echo "======================================================================"

# 7. Launch Electron Desktop Application if Display Available
if [ -n "$DISPLAY" ] || [ -n "$WAYLAND_DISPLAY" ]; then
    echo "[*] Launching Sovereign Desktop Application..."
    trap "echo '[*] Shutting down Sovereign Workbench...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true; fuser -k ${BACKEND_PORT}/tcp ${FRONTEND_PORT}/tcp 2>/dev/null || true; exit 0" SIGINT SIGTERM EXIT
    env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron --no-sandbox electron/main.cjs "$@"
else
    echo "[*] Running in background / headless mode. Press Ctrl+C to terminate."
    trap "echo '[*] Shutting down Sovereign Workbench...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true; fuser -k ${BACKEND_PORT}/tcp ${FRONTEND_PORT}/tcp 2>/dev/null || true; exit 0" SIGINT SIGTERM EXIT
    wait
fi
