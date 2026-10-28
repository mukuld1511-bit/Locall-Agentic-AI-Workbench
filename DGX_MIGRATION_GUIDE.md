# 🚀 NVIDIA DGX & SPARK CLUSTER MIGRATION GUIDE
### Sovereign Industrial Agentic AI Workbench // Linux Multi-GPU & Big Data Deployment

This document provides exact step-by-step terminal commands to shift this repository from your local workstation to an **NVIDIA DGX Station / DGX Spark Cluster** via GitHub.

---

## 📋 Table of Contents
1. [Phase 1: Commit & Push to GitHub (From Current Machine)](#phase-1-commit--push-to-github-from-current-machine)
2. [Phase 2: Shift & Deploy on DGX Spark (On the DGX Machine)](#phase-2-shift--deploy-on-dgx-spark-on-the-dgx-machine)
3. [Phase 3: Launching the Platform](#phase-3-launching-the-platform)
4. [Alternative: Docker & NVIDIA Container Toolkit](#alternative-docker--nvidia-container-toolkit)
5. [Verification & Hardware Sanity Checks](#verification--hardware-sanity-checks)
6. [Port Forwarding & Remote Access](#port-forwarding--remote-access)

---

## Phase 1: Commit & Push to GitHub (From Current Machine)

On your current Windows PowerShell terminal:

```powershell
# 1. Verify working tree status
git status

# 2. Stage all clean source files, DGX scripts, and configs
git add .

# 3. Create a clean migration commit
git commit -m "feat(dgx): add turnkey setup, launcher, spark gateway, and docker for DGX Spark shift"

# 4. Push to your GitHub repository
git push origin main
```

*(Note: `.gitignore` has been pre-configured to automatically exclude heavy `.docx`, `.pdf`, `.zip`, `.pyc`, and local temporary files to guarantee a fast, lightweight transfer below GitHub limits).*

---

## Phase 2: Shift & Deploy on DGX Spark (On the DGX Machine)

Connect to your DGX Spark instance via SSH:

```bash
ssh <your-username>@<dgx-ip-address>
```

Once inside your DGX terminal, clone and run the automated setup:

```bash
# 1. Clone the repository from GitHub
git clone https://github.com/mukuld1511-bit/Locall-Agentic-AI-Workbench.git

# 2. Enter the project root
cd Locall-Agentic-AI-Workbench

# 3. Grant execution permissions to DGX scripts
chmod +x setup_dgx.sh start_dgx.sh

# 4. Run the automated DGX Spark setup script
./setup_dgx.sh
```

### What `setup_dgx.sh` Does Automatically:
* Probes NVIDIA GPUs via `nvidia-smi` and maps CUDA device indices.
* Installs `build-essential`, `cmake`, `openjdk-17-jdk` (for Apache Spark), and native system libs.
* Creates an isolated Python virtual environment at `.venv-dgx`.
* Installs PyTorch 2.4+ with CUDA 12.4 acceleration.
* Installs all dependencies from `requirements-dgx.txt` (FastAPI, PySpark, Transformers, etc.).
* Compiles `llama-cpp-python` with `GGML_CUDA=on` to utilize DGX Tensor Cores.
* Installs Node 20 LTS and compiles the production React / Vite frontend bundle.
* Seeds factory SCADA databases and prepares directory structures.

---

## Phase 3: Launching the Platform

To start the full Sovereign Agentic AI Workbench on DGX:

```bash
./start_dgx.sh
```

### Active Services:
| Component | URL / Port | Description |
|---|---|---|
| **Sovereign Web Deck** | `http://<DGX-IP>:3000` | Neo-Brutalist SCADA console & Three.js 3D Twin |
| **Sovereign REST API** | `http://<DGX-IP>:8088` | Multi-worker FastAPI kernel & Modbus actuators |
| **API Documentation** | `http://<DGX-IP>:8088/docs` | Interactive OpenAPI / Swagger UI |
| **Apache Spark UI** | `http://<DGX-IP>:4040` | Live distributed job execution & DAG graph |

*(To stop services at any time, simply press `Ctrl+C` in the terminal).*

---

## Alternative: Docker & NVIDIA Container Toolkit

If your DGX prefers containerized deployments with Docker:

```bash
# Ensure NVIDIA Container Toolkit is enabled
docker compose -f docker-compose.dgx.yml up --build -d

# View live container logs
docker logs -f sovereign_dgx_spark

# Stop container
docker compose -f docker-compose.dgx.yml down
```

---

## Verification & Hardware Sanity Checks

### 1. Test GPU Allocation on DGX
```bash
source .venv-dgx/bin/activate
python3 -c "import torch; print('CUDA Available:', torch.cuda.is_available(), '| Device Count:', torch.cuda.device_count(), '| Name:', torch.cuda.get_device_name(0))"
```

### 2. Test Apache Spark Gateway
```bash
python3 -c "from backend.app.core.spark_gateway import SPARK; SPARK.initialize_session(); print(SPARK.get_spark_status())"
```

### 3. Check Live API Health
```bash
curl -s http://localhost:8088/api/spark/status | jq .
curl -s http://localhost:8088/api/models | jq .
```

---

## Port Forwarding & Remote Access

If your DGX is behind a strict institutional firewall without public port exposure:

```bash
# On your local machine, open an SSH tunnel:
ssh -L 3000:localhost:3000 -L 8088:localhost:8088 -L 4040:localhost:4040 <user>@<dgx-ip>
```
Now, simply navigate to `http://localhost:3000` in your local laptop browser to interact with the full DGX-backed workbench!
