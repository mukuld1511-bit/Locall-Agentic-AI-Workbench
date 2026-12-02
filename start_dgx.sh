#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# SOVEREIGN AGENTIC WORKBENCH — DGX SPARK PLATFORM LAUNCHER
# Starts Multi-Worker Sovereign Kernel & Production SCADA Deck
# ═══════════════════════════════════════════════════════════════════════════

set -euo pipefail

C_RESET="\033[0m"
C_BOLD="\033[1m"
C_GREEN="\033[32m"
C_CYAN="\033[36m"
C_YELLOW="\033[33m"
C_RED="\033[31m"
C_MAGENTA="\033[35m"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

mkdir -p logs

echo -e "${C_BOLD}${C_CYAN}"
cat << "EOF"
  ____                               _              ____   ______  __
 / ___|  _____   _____ _ __ ___(_) __ _ _ __    |  _ \ / ___\ \/ /
 \___ \ / _ \ \ / / _ \ '__/ _ \ |/ _` | '_ \   | | | | |  _ \  / 
  ___) | (_) \ V /  __/ | |  __/ | (_| | | | |  | |_| | |_| |/  \ 
 |____/ \___/ \_/ \___|_|  \___|_|\__, |_| |_|  |____/ \____/_/\_\
                                  |___/                           
       SOVEREIGN INDUSTRIAL AI WORKBENCH // DGX SPARK ENGINE
EOF
echo -e "${C_RESET}"

# ─── ACTIVATE VIRTUAL ENVIRONMENT ───
if [ -f ".venv-dgx/bin/activate" ]; then
    source .venv-dgx/bin/activate
elif [ -f ".venv/bin/activate" ]; then
    source .venv/bin/activate
else
    echo -e "${C_RED}[!] Virtual environment not found. Please run ./setup_dgx.sh first.${C_RESET}"
    exit 1
fi

# ─── CLUSTER & HARDWARE ENVIRONMENT CONFIGURATION ───
export PYTHONPATH="$SCRIPT_DIR:${PYTHONPATH:-}"
export PYTHONUNBUFFERED=1

# Spark local interface binding
export SPARK_LOCAL_IP="127.0.0.1"

# Automatically assign CUDA threads and workers based on GPU presence
if command -v nvidia-smi &> /dev/null; then
    GPU_COUNT=$(nvidia-smi -L | wc -l)
    export CUDA_VISIBLE_DEVICES=$(seq -s, 0 $((GPU_COUNT-1)))
    WORKER_COUNT=$(( GPU_COUNT > 0 ? (GPU_COUNT * 2) : 4 ))
    echo -e "${C_GREEN}✓ Hardware Acceleration: ${GPU_COUNT} GPUs active (CUDA_VISIBLE_DEVICES=${CUDA_VISIBLE_DEVICES})${C_RESET}"
else
    WORKER_COUNT=4
    echo -e "${C_YELLOW}⚠ Running in CPU-only cluster node mode.${C_RESET}"
fi

# Detect Local IP address for LAN access
HOST_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")

# Clean existing processes on ports 8088 and 3088 if lingering
kill_port() {
    local port=$1
    local pid=$(lsof -t -i :"$port" 2>/dev/null || true)
    if [ -n "$pid" ]; then
        echo -e "${C_YELLOW}[*] Reclaiming port $port (Killing PID $pid)...${C_RESET}"
        kill -9 "$pid" 2>/dev/null || true
    fi
}
FRONTEND_PORT="${FRONTEND_PORT:-3088}"
kill_port 8088
kill_port "$FRONTEND_PORT"

# ─── PROCESS SHUTDOWN TRAP ───
cleanup() {
    echo -e "\n${C_BOLD}${C_YELLOW}[*] Shutting down Sovereign Workbench on DGX...${C_RESET}"
    kill 0 2>/dev/null || true
    wait 2>/dev/null || true
    echo -e "${C_GREEN}✓ All services safely stopped.${C_RESET}"
    exit 0
}
trap cleanup SIGINT SIGTERM EXIT

# ─── 1. LAUNCH SOVEREIGN FASTAPI KERNEL ───
echo -e "${C_CYAN}[*] Starting Sovereign Backend Kernel on 0.0.0.0:8088 (Workers: ${WORKER_COUNT})...${C_RESET}"
python3 -m uvicorn backend.api_server:app \
    --host 0.0.0.0 \
    --port 8088 \
    --workers 1 \
    --log-level info \
    > logs/backend_dgx.log 2>&1 &
BACKEND_PID=$!

# Wait for backend health check
echo -e "${C_CYAN}[*] Waiting for backend kernel readiness...${C_RESET}"
for i in {1..20}; do
    if curl -s http://127.0.0.1:8088/api/models > /dev/null 2>&1; then
        echo -e "${C_GREEN}✓ Sovereign Kernel is ONLINE (PID: ${BACKEND_PID})${C_RESET}"
        break
    fi
    sleep 0.5
    if [ "$i" -eq 20 ]; then
        echo -e "${C_YELLOW}⚠ Backend taking longer to initialize. Check logs/backend_dgx.log${C_RESET}"
    fi
done

# ─── 2. LAUNCH PRODUCTION FRONTEND & SCADA DECK ───
echo -e "${C_CYAN}[*] Starting Production Web Server on 0.0.0.0:${FRONTEND_PORT}...${C_RESET}"
npx vite preview --host 0.0.0.0 --port "${FRONTEND_PORT}" > logs/frontend_dgx.log 2>&1 &
FRONTEND_PID=$!

sleep 1.5

echo -e "\n${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}  🚀 SOVEREIGN WORKBENCH IS RUNNING ON DGX SPARK!${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}"
echo -e ""
echo -e "  🌐 ${C_BOLD}Web GUI Console:${C_RESET}     ${C_CYAN}http://${HOST_IP}:${FRONTEND_PORT}${C_RESET}  (Local: http://localhost:${FRONTEND_PORT})"
echo -e "  ⚡ ${C_BOLD}Sovereign REST API:${C_RESET}  ${C_CYAN}http://${HOST_IP}:8088${C_RESET}  (Swagger Docs: http://${HOST_IP}:8088/docs)"
echo -e "  📊 ${C_BOLD}Apache Spark UI:${C_RESET}     ${C_CYAN}http://${HOST_IP}:4040${C_RESET}  (Active during batch jobs)"
echo -e ""
echo -e "  📝 Logs:"
echo -e "     • Backend:  tail -f logs/backend_dgx.log"
echo -e "     • Frontend: tail -f logs/frontend_dgx.log"
echo -e ""
echo -e "${C_BOLD}${C_MAGENTA}Press [CTRL+C] at any time to gracefully halt all cluster services.${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}\n"

# Keep script running and stream logs or wait
wait
