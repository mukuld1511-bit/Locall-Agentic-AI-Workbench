#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# SOVEREIGN AGENTIC WORKBENCH — ALL-IN-ONE DGX SPARK & ELECTRON LAUNCHER
# Single-entrypoint: Pull from GitHub and run this single script.
# Handles auto-setup, GPU allocation, Spark runtime, Backend, Frontend & Electron.
# ═══════════════════════════════════════════════════════════════════════════

set -e

# Visual colors
C_RESET="\033[0m"
C_BOLD="\033[1m"
C_GREEN="\033[32m"
C_CYAN="\033[36m"
C_YELLOW="\033[33m"
C_RED="\033[31m"
C_MAGENTA="\033[35m"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

mkdir -p logs data/spark_warehouse data/spark_events

echo -e "${C_BOLD}${C_CYAN}"
cat << "EOF"
  ____                               _              ____   ______  __
 / ___|  _____   _____ _ __ ___(_) __ _ _ __    |  _ \ / ___\ \/ /
 \___ \ / _ \ \ / / _ \ '__/ _ \ |/ _` | '_ \   | | | | |  _ \  / 
  ___) | (_) \ V /  __/ | |  __/ | (_| | | | |  | |_| | |_| |/  \ 
 |____/ \___/ \_/ \___|_|  \___|_|\__, |_| |_|  |____/ \____/_/\_\
                                  |___/                           
      SOVEREIGN INDUSTRIAL AI WORKBENCH // ALL-IN-ONE RUNNER
EOF
echo -e "${C_RESET}"

# ─────────────────────────────────────────────────────────────────────────────
# 1. HARDWARE & CUDA DISCOVERY
# ─────────────────────────────────────────────────────────────────────────────
echo -e "${C_CYAN}[1/6] Scanning Hardware & Acceleration Subsystems...${C_RESET}"
HAS_NVIDIA=false
if command -v nvidia-smi &>/dev/null; then
    HAS_NVIDIA=true
    GPU_COUNT=$(nvidia-smi -L | wc -l)
    GPU_NAMES=$(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader | tr '\n' ' | ')
    echo -e "${C_GREEN}✓ NVIDIA GPU Detected (${GPU_COUNT} devices): ${GPU_NAMES}${C_RESET}"
    export CUDA_VISIBLE_DEVICES=$(seq -s, 0 $((GPU_COUNT-1)))
else
    echo -e "${C_YELLOW}⚠ No NVIDIA GPU detected. Operating in CPU Emulation mode.${C_RESET}"
fi

# ─────────────────────────────────────────────────────────────────────────────
# 2. ENVIRONMENT & RUNTIME AUTO-CONFIGURATION
# ─────────────────────────────────────────────────────────────────────────────
echo -e "${C_CYAN}[2/6] Verifying Python, Spark & Java Runtimes...${C_RESET}"

# Check Java for Apache Spark
if ! command -v java &>/dev/null; then
    echo -e "${C_YELLOW}[*] OpenJDK not detected (required for Apache Spark). Attempting auto-install...${C_RESET}"
    if command -v apt-get &>/dev/null; then
        sudo apt-get update -y && sudo apt-get install -y openjdk-17-jre-headless || true
    fi
fi
if command -v java &>/dev/null; then
    JAVA_LOC=$(readlink -f "$(command -v java)" | sed "s:/bin/java::")
    export JAVA_HOME="${JAVA_HOME:-$JAVA_LOC}"
    echo -e "${C_GREEN}✓ Java Runtime: $(java -version 2>&1 | head -n 1) (JAVA_HOME=${JAVA_HOME})${C_RESET}"
fi

# Check / Setup Python Virtual Environment (.venv-dgx)
VENV_DIR=".venv-dgx"
if [ ! -f "${VENV_DIR}/bin/activate" ]; then
    echo -e "${C_YELLOW}[*] Initial setup: Creating Python virtual environment in ${VENV_DIR}...${C_RESET}"
    
    PYTHON_CMD=""
    for cmd in python3.12 python3.11 python3.10 python3; do
        if command -v "$cmd" &>/dev/null; then
            PYTHON_CMD="$cmd"
            break
        fi
    done

    if [ -z "$PYTHON_CMD" ]; then
        echo -e "${C_RED}[!] Python 3 is required but not found. Please install Python 3.10+.${C_RESET}"
        exit 1
    fi

    "$PYTHON_CMD" -m venv "$VENV_DIR" || {
        echo -e "${C_YELLOW}[*] Installing python3-venv...${C_RESET}"
        sudo apt-get update -y && sudo apt-get install -y python3-venv python3-pip || true
        "$PYTHON_CMD" -m venv "$VENV_DIR"
    }

    echo -e "${C_GREEN}✓ Virtual environment created.${C_RESET}"
    source "${VENV_DIR}/bin/activate"

    echo -e "${C_CYAN}[*] Installing Core & Spark Python Dependencies...${C_RESET}"
    pip install --upgrade pip setuptools wheel

    if [ "$HAS_NVIDIA" = true ]; then
        pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124 || pip install torch
    fi

    if [ -f "requirements-dgx.txt" ]; then
        pip install -r requirements-dgx.txt
    elif [ -f "requirements.txt" ]; then
        pip install -r requirements.txt
    fi
else
    source "${VENV_DIR}/bin/activate"
    echo -e "${C_GREEN}✓ Python virtual environment active (${VENV_DIR}).${C_RESET}"
fi

# Check / Setup Node.js & Dependencies
echo -e "${C_CYAN}[3/6] Verifying Node.js, Frontend Build & Electron...${C_RESET}"
if ! command -v node &>/dev/null; then
    echo -e "${C_YELLOW}[*] Node.js not found. Installing Node.js 20 LTS...${C_RESET}"
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi
echo -e "${C_GREEN}✓ Node.js $(node --version), NPM $(npm --version)${C_RESET}"

if [ ! -d "node_modules" ]; then
    echo -e "${C_YELLOW}[*] Installing Node dependencies (including Electron & Three.js)...${C_RESET}"
    npm install
fi

if [ ! -d "dist" ] || [ ! -f "dist/index.html" ]; then
    echo -e "${C_YELLOW}[*] Building production SCADA frontend...${C_RESET}"
    npm run build
fi
echo -e "${C_GREEN}✓ Production frontend build verified in dist/.${C_RESET}"

# ─────────────────────────────────────────────────────────────────────────────
# 3. PORT HYGIENE & CLEANUP
# ─────────────────────────────────────────────────────────────────────────────
FRONTEND_PORT="${FRONTEND_PORT:-3088}"
echo -e "${C_CYAN}[4/6] Clearing port allocations (8088, ${FRONTEND_PORT})...${C_RESET}"
kill_port() {
    local port=$1
    if command -v lsof &>/dev/null; then
        local pids=$(lsof -t -i :"$port" 2>/dev/null || true)
        if [ -n "$pids" ]; then
            echo -e "${C_YELLOW}[*] Freeing port ${port}...${C_RESET}"
            kill -9 $pids 2>/dev/null || true
        fi
    elif command -v fuser &>/dev/null; then
        fuser -k "${port}/tcp" 2>/dev/null || true
    fi
}
kill_port 8088
kill_port "${FRONTEND_PORT}"

# ─────────────────────────────────────────────────────────────────────────────
# 4. LAUNCH SERVICES (BACKEND & FRONTEND)
# ─────────────────────────────────────────────────────────────────────────────
echo -e "${C_CYAN}[5/6] Starting Sovereign Kernel & Telemetry Server...${C_RESET}"

export PYTHONPATH="$SCRIPT_DIR:${PYTHONPATH:-}"
export PYTHONUNBUFFERED=1
export SPARK_LOCAL_IP="127.0.0.1"

# Launch Backend API Server
python3 -m uvicorn backend.api_server:app \
    --host 0.0.0.0 \
    --port 8088 \
    --workers 1 \
    --log-level info \
    > logs/backend_dgx.log 2>&1 &
BACKEND_PID=$!

# Wait for backend readiness
echo -e "${C_CYAN}[*] Awaiting kernel handshake on port 8088...${C_RESET}"
for i in {1..20}; do
    if curl -s http://127.0.0.1:8088/api/models > /dev/null 2>&1 || curl -s http://127.0.0.1:8088/docs > /dev/null 2>&1; then
        echo -e "${C_GREEN}✓ Sovereign FastAPI Kernel ONLINE (PID: ${BACKEND_PID})${C_RESET}"
        break
    fi
    sleep 0.5
done

# Launch Vite Preview Frontend
echo -e "${C_CYAN}[*] Starting SCADA Deck Web Server on port ${FRONTEND_PORT}...${C_RESET}"
npx vite preview --host 0.0.0.0 --port "${FRONTEND_PORT}" > logs/frontend_dgx.log 2>&1 &
FRONTEND_PID=$!

# Wait for frontend readiness
sleep 1.5

HOST_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "127.0.0.1")

echo -e "\n${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}  🚀 SOVEREIGN WORKBENCH IS READY ON DGX!${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}"
echo -e "  🌐 Web Dashboard:    ${C_CYAN}http://${HOST_IP}:${FRONTEND_PORT}${C_RESET}  (Local: http://localhost:${FRONTEND_PORT})"
echo -e "  ⚡ Backend API:      ${C_CYAN}http://${HOST_IP}:8088${C_RESET}  (Docs: http://${HOST_IP}:8088/docs)"
echo -e "  📊 Apache Spark UI:  ${C_CYAN}http://${HOST_IP}:4040${C_RESET}  (Active during jobs)"
echo -e "  📁 Logs Directory:   ${C_CYAN}logs/backend_dgx.log, logs/frontend_dgx.log${C_RESET}"
echo -e "${C_BOLD}${C_GREEN}═══════════════════════════════════════════════════════════════════${C_RESET}\n"

# Cleanup trap for sub-processes
shutdown() {
    echo -e "\n${C_YELLOW}[*] Gracefully stopping Workbench services...${C_RESET}"
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
    if [ -n "${ELECTRON_PID:-}" ]; then
        kill $ELECTRON_PID 2>/dev/null || true
    fi
    echo -e "${C_GREEN}✓ All services halted safely.${C_RESET}"
    exit 0
}
trap shutdown SIGINT SIGTERM

# ─────────────────────────────────────────────────────────────────────────────
# 5. ELECTRON DESKTOP OR HEADLESS SERVE MODE
# ─────────────────────────────────────────────────────────────────────────────
echo -e "${C_CYAN}[6/6] Checking Display & Desktop Environment...${C_RESET}"

if [ -n "${DISPLAY:-}" ] || [ -n "${WAYLAND_DISPLAY:-}" ]; then
    echo -e "${C_GREEN}✓ Display environment detected (DISPLAY=${DISPLAY:-$WAYLAND_DISPLAY}).${C_RESET}"
    echo -e "${C_BOLD}${C_MAGENTA}Launching Native Electron Desktop App...${C_RESET}"
    
    # Launch Electron in foreground
    npx electron electron/main.cjs --no-sandbox || {
        echo -e "${C_YELLOW}⚠ Electron exited. Keeping Web & Backend services alive in background.${C_RESET}"
        wait
    }
else
    echo -e "${C_YELLOW}⚡ Headless Server detected (No DISPLAY).${C_RESET}"
    echo -e "   The Workbench is serving full Web UI & API over the network."
    echo -e "   • If on remote DGX, forward ports via SSH from your PC:"
    echo -e "     ${C_CYAN}ssh -L 3000:localhost:3000 -L 8088:localhost:8088 user@${HOST_IP}${C_RESET}"
    echo -e "   • If you have X11 forwarding or VNC, connect with: ${C_CYAN}ssh -X user@${HOST_IP}${C_RESET} and re-run."
    echo -e ""
    echo -e "${C_BOLD}${C_MAGENTA}Press [CTRL+C] at any time to halt all cluster services.${C_RESET}"
    wait
fi
