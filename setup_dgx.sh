#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# SOVEREIGN AGENTIC WORKBENCH — NVIDIA DGX & SPARK CLUSTER SETUP SCRIPT
# Automated Deployment for Ubuntu 22.04+ / Debian / NVIDIA DGX A100/H100/Spark
# ═══════════════════════════════════════════════════════════════════════════

set -euo pipefail

# Text Colors
C_RESET="\033[0m"
C_BOLD="\033[1m"
C_GREEN="\033[32m"
C_CYAN="\033[36m"
C_YELLOW="\033[33m"
C_RED="\033[31m"
C_MAGENTA="\033[35m"

print_header() {
    echo -e "\n${C_BOLD}${C_CYAN}═══════════════════════════════════════════════════════════════════${C_RESET}"
    echo -e "${C_BOLD}${C_CYAN}  $1${C_RESET}"
    echo -e "${C_BOLD}${C_CYAN}═══════════════════════════════════════════════════════════════════${C_RESET}"
}

print_header "SOVEREIGN WORKBENCH // DGX SPARK ENVIRONMENT INITIALIZATION"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ─── 1. VERIFY NVIDIA HARDWARE & CUDA ───
print_header "[STEP 1/7] Probing DGX Hardware & NVIDIA Accelerator Topology"
if command -v nvidia-smi &> /dev/null; then
    echo -e "${C_GREEN}✓ NVIDIA Management Library detected.${C_RESET}"
    nvidia-smi --query-gpu=index,name,memory.total,driver_version --format=csv,noheader
    GPU_COUNT=$(nvidia-smi -L | wc -l)
    echo -e "${C_GREEN}✓ Found ${GPU_COUNT} active GPU device(s) on host.${C_RESET}"
else
    echo -e "${C_YELLOW}⚠ WARNING: nvidia-smi not found. Proceeding with CPU/Fallback configuration.${C_RESET}"
    GPU_COUNT=0
fi

# ─── 2. SYSTEM DEPENDENCIES & OPENJDK (FOR APACHE SPARK) ───
print_header "[STEP 2/7] Installing System Packages & OpenJDK for Spark"
if command -v apt-get &> /dev/null; then
    echo -e "${C_CYAN}[*] Updating package cache and installing runtime tools...${C_RESET}"
    sudo apt-get update -y
    sudo apt-get install -y \
        build-essential \
        cmake \
        git \
        curl \
        wget \
        python3-dev \
        python3-pip \
        python3-venv \
        openjdk-17-jdk \
        libopenblas-dev \
        libsqlite3-dev \
        pkg-config \
        htop \
        iotop
    echo -e "${C_GREEN}✓ System packages and OpenJDK 17 installed.${C_RESET}"
else
    echo -e "${C_YELLOW}[!] Non-apt environment detected. Ensure Python 3.10+, OpenJDK 17+, and GCC are present.${C_RESET}"
fi

# Export JAVA_HOME for PySpark
export JAVA_HOME=$(readlink -f /usr/bin/java | sed "s:/bin/java::")
echo -e "${C_GREEN}✓ JAVA_HOME set to: ${JAVA_HOME}${C_RESET}"

# ─── 3. NODE.JS & FRONTEND TOOLCHAIN ───
print_header "[STEP 3/7] Verifying Node.js (v18+) & NPM for Web Engine"
if ! command -v node &> /dev/null || [ "$(node -v | cut -d'.' -f1 | tr -d 'v')" -lt 18 ]; then
    echo -e "${C_YELLOW}[*] Node.js 18+ not detected. Installing Node.js LTS via NodeSource...${C_RESET}"
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi
echo -e "${C_GREEN}✓ Node.js version: $(node -v) | NPM version: $(npm -v)${C_RESET}"

# ─── 4. PYTHON VIRTUAL ENVIRONMENT (.venv-dgx) ───
print_header "[STEP 4/7] Setting up Isolated Python Environment (.venv-dgx)"
if [ ! -d ".venv-dgx" ]; then
    echo -e "${C_CYAN}[*] Creating virtual environment at .venv-dgx...${C_RESET}"
    python3 -m venv .venv-dgx
fi
source .venv-dgx/bin/activate
pip install --upgrade pip setuptools wheel

# ─── 5. INSTALL PYTORCH WITH CUDA 12 & DGX DEPENDENCIES ───
print_header "[STEP 5/7] Installing PyTorch (CUDA 12.4) & PySpark Requirements"
echo -e "${C_CYAN}[*] Installing PyTorch with CUDA 12.4 acceleration...${C_RESET}"
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124

echo -e "${C_CYAN}[*] Installing requirements-dgx.txt...${C_RESET}"
pip install -r requirements-dgx.txt

# Compile llama-cpp-python with CUDA support if GPUs are present
if [ "$GPU_COUNT" -gt 0 ]; then
    echo -e "${C_CYAN}[*] Compiling llama-cpp-python with GGML_CUDA acceleration...${C_RESET}"
    CMAKE_ARGS="-DGGML_CUDA=on" pip install llama-cpp-python --upgrade --force-reinstall --no-cache-dir || {
        echo -e "${C_YELLOW}⚠ Fast GGUF CUDA compile fallback: standard PyTorch/vLLM will serve inference.${C_RESET}"
    }
fi

# ─── 6. BUILD PRODUCTION FRONTEND ───
print_header "[STEP 6/7] Compiling Sovereign Brutalist Web Engine & 3D SCADA"
echo -e "${C_CYAN}[*] Installing npm dependencies...${C_RESET}"
npm install --silent

echo -e "${C_CYAN}[*] Building production Vite bundle...${C_RESET}"
npx vite build

# ─── 7. INITIALIZE DIRECTORIES & PERMISSIONS ───
print_header "[STEP 7/7] Preparing Runtime Directories & Actuator Cages"
mkdir -p data/demo_db data/spark_warehouse data/spark_events data/artifacts logs models runtime/sandbox

# Seed SQLite database if missing
if [ ! -f "data/demo_db/industrial_demo.db" ]; then
    echo -e "${C_CYAN}[*] Initializing factory SCADA demo database...${C_RESET}"
    python3 desktop_gui/create_demo_db.py || true
fi

chmod +x start_dgx.sh || true

print_header "🎉 SETUP COMPLETE! READY FOR DGX SPARK INFERENCE & SCADA"
echo -e "${C_BOLD}${C_GREEN}System is fully configured for DGX cluster execution.${C_RESET}"
echo -e ""
echo -e "To launch the entire platform, run:"
echo -e "  ${C_BOLD}${C_CYAN}./start_dgx.sh${C_RESET}"
echo -e ""
echo -e "Endpoints when running:"
echo -e "  • Web GUI:         ${C_BOLD}http://localhost:3000${C_RESET} (or http://<DGX-IP>:3000)"
echo -e "  • REST / SCADA API: ${C_BOLD}http://localhost:8088${C_RESET} (Docs: http://<DGX-IP>:8088/docs)"
echo -e "  • Spark UI:        ${C_BOLD}http://localhost:4040${C_RESET}"
echo -e "═══════════════════════════════════════════════════════════════════"
