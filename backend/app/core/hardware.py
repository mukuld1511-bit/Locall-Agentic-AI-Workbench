"""Automatic local hardware detection module for Sovereign Industrial AI Workbench.

Detects available GPU/CPU, VRAM capacity, system RAM, and computes memory budgets automatically at startup.
No user or administrator manual hardware configuration is required.
"""

import os
import subprocess
import platform
import ctypes
from dataclasses import dataclass, field
from typing import Dict, Any, Optional


@dataclass
class HardwareProfile:
    device_name: str
    device_type: str  # "cuda" or "cpu"
    total_vram_mb: int
    usable_vram_mb: int
    system_ram_mb: int
    free_vram_mb: int = 0
    used_vram_mb: int = 0
    driver_version: str = "N/A"
    compute_cap: str = "N/A"
    system_ram_free_mb: int = 0
    cpu_cores: int = 1
    cpu_threads: int = 1
    cpu_model: str = "Unknown CPU"
    hardware_tier: str = "CONSUMER_MAINSTREAM_8GB"
    cuda_available: bool = True
    is_auto_detected: bool = True
    detection_source: str = "auto"
    telemetry: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "device_name": self.device_name,
            "device_type": self.device_type,
            "total_vram_mb": self.total_vram_mb,
            "usable_vram_mb": self.usable_vram_mb,
            "free_vram_mb": self.free_vram_mb,
            "used_vram_mb": self.used_vram_mb,
            "system_ram_mb": self.system_ram_mb,
            "system_ram_free_mb": self.system_ram_free_mb,
            "driver_version": self.driver_version,
            "compute_cap": self.compute_cap,
            "cpu_cores": self.cpu_cores,
            "cpu_threads": self.cpu_threads,
            "cpu_model": self.cpu_model,
            "hardware_tier": self.hardware_tier,
            "cuda_available": self.cuda_available,
            "is_auto_detected": self.is_auto_detected,
            "detection_source": self.detection_source,
            "telemetry": self.telemetry,
        }


def _classify_hardware_tier(vram_mb: int, has_cuda: bool) -> str:
    """Classifies detected hardware into sovereign operational tiers."""
    if not has_cuda or vram_mb < 3000:
        return "CPU_ONLY"
    elif vram_mb < 5000:
        return "ULTRA_LOW_4GB"
    elif vram_mb < 7000:
        return "CONSUMER_LOW_6GB"
    elif vram_mb < 11000:
        return "CONSUMER_MAINSTREAM_8GB"
    elif vram_mb < 22000:
        return "PROSUMER_12_16GB"
    else:
        return "ENTERPRISE_24GB_PLUS"


def get_live_hardware_telemetry() -> Dict[str, Any]:
    """Returns sub-second live telemetry for GPU, VRAM, RAM, CPU, thermals, power and active GPU processes."""
    import time
    t0 = time.time()
    
    device_name = "Host System"
    device_type = "cpu"
    driver_version = "N/A"
    compute_cap = "N/A"
    vram_total_mb = 0
    vram_free_mb = 0
    vram_used_mb = 0
    gpu_temp_c = None
    power_draw_w = None
    gpu_utilization_pct = None
    active_processes = []
    has_cuda = False

    # 1. Query nvidia-smi for GPU properties, thermals, power and utilization
    try:
        smi_out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,driver_version,compute_cap,temperature.gpu,power.draw,utilization.gpu",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=1.5,
        ).decode("utf-8").strip()

        if smi_out:
            first_line = smi_out.split("\n")[0]
            parts = [p.strip() for p in first_line.split(",")]
            if len(parts) >= 1 and parts[0]:
                device_name = parts[0]
                device_type = "cuda"
                has_cuda = True
            if len(parts) >= 2 and parts[1] != "[N/A]":
                driver_version = parts[1]
            if len(parts) >= 3 and parts[2] != "[N/A]":
                compute_cap = parts[2]
            if len(parts) >= 4 and parts[3] != "[N/A]":
                try:
                    gpu_temp_c = float(parts[3])
                except Exception:
                    pass
            if len(parts) >= 5 and parts[4] != "[N/A]":
                try:
                    power_draw_w = float(parts[4])
                except Exception:
                    pass
            if len(parts) >= 6 and parts[5] != "[N/A]":
                try:
                    gpu_utilization_pct = float(parts[5])
                except Exception:
                    pass
    except Exception:
        pass

    # 2. Get exact physical VRAM using torch.cuda.mem_get_info() or nvidia-smi memory query
    if has_cuda or device_type == "cuda":
        try:
            import torch
            if torch.cuda.is_available():
                free_bytes, total_bytes = torch.cuda.mem_get_info(0)
                vram_total_mb = int(total_bytes // (1024 * 1024))
                vram_free_mb = int(free_bytes // (1024 * 1024))
                vram_used_mb = max(0, vram_total_mb - vram_free_mb)
        except Exception:
            pass

    # If torch didn't populate VRAM, attempt nvidia-smi memory query (for standard GPUs)
    if vram_total_mb == 0:
        try:
            smi_mem = subprocess.check_output(
                [
                    "nvidia-smi",
                    "--query-gpu=memory.total,memory.free,memory.used",
                    "--format=csv,noheader,nounits",
                ],
                stderr=subprocess.DEVNULL,
                timeout=1.5,
            ).decode("utf-8").strip()
            if smi_mem:
                m_parts = [p.strip() for p in smi_mem.split("\n")[0].split(",")]
                if len(m_parts) >= 3 and m_parts[0] != "[N/A]":
                    vram_total_mb = int(float(m_parts[0]))
                    vram_free_mb = int(float(m_parts[1]))
                    vram_used_mb = int(float(m_parts[2]))
        except Exception:
            pass

    # 3. Active GPU compute processes
    try:
        apps_out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-compute-apps=pid,process_name,used_gpu_memory",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=1.5,
        ).decode("utf-8").strip()
        if apps_out:
            for line in apps_out.split("\n"):
                aparts = [p.strip() for p in line.split(",")]
                if len(aparts) >= 3:
                    try:
                        active_processes.append({
                            "pid": int(aparts[0]),
                            "name": aparts[1],
                            "used_memory_mb": int(float(aparts[2]))
                        })
                    except Exception:
                        pass
    except Exception:
        pass

    # 4. System RAM and CPU metrics
    ram_total_mb = 16384
    ram_used_mb = 4096
    ram_free_mb = 12288
    ram_util_pct = 25.0
    cpu_util_pct = 0.0

    try:
        import psutil
        vm = psutil.virtual_memory()
        ram_total_mb = int(vm.total // (1024 * 1024))
        ram_used_mb = int(vm.used // (1024 * 1024))
        ram_free_mb = int(vm.available // (1024 * 1024))
        ram_util_pct = round(vm.percent, 1)
        cpu_util_pct = round(psutil.cpu_percent(interval=None), 1)
    except Exception:
        pass

    vram_util_pct = round((vram_used_mb / vram_total_mb * 100), 1) if vram_total_mb > 0 else 0.0

    return {
        "device_name": device_name,
        "device_type": device_type,
        "driver_version": driver_version,
        "compute_cap": compute_cap,
        "vram_total_mb": vram_total_mb,
        "vram_used_mb": vram_used_mb,
        "vram_free_mb": vram_free_mb,
        "vram_utilization_pct": vram_util_pct,
        "gpu_temp_c": gpu_temp_c,
        "power_draw_w": power_draw_w,
        "gpu_utilization_pct": gpu_utilization_pct,
        "ram_total_mb": ram_total_mb,
        "ram_used_mb": ram_used_mb,
        "ram_free_mb": ram_free_mb,
        "ram_utilization_pct": ram_util_pct,
        "cpu_utilization_pct": cpu_util_pct,
        "active_processes": active_processes,
        "timestamp": time.time(),
        "latency_ms": round((time.time() - t0) * 1000, 1),
    }


def detect_local_hardware() -> HardwareProfile:
    """Automatically detects local workstation hardware without user input."""
    # Run live telemetry probe
    telemetry = get_live_hardware_telemetry()
    
    device_name = telemetry.get("device_name") or "Local Workstation GPU"
    device_type = telemetry.get("device_type") or "cuda"
    total_vram = telemetry.get("vram_total_mb") or 8192
    free_vram = telemetry.get("vram_free_mb") or 7168
    used_vram = telemetry.get("vram_used_mb") or 1024
    driver_ver = telemetry.get("driver_version") or "N/A"
    compute_cap = telemetry.get("compute_cap") or "N/A"
    has_cuda = (device_type == "cuda")
    detection_source = "nvidia-smi+torch" if has_cuda else "host"

    # Secondary check: Apple Silicon MPS or CPU fallback if no CUDA
    if not has_cuda:
        try:
            import torch
            if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                device_name = f"Apple Silicon Unified Memory ({platform.machine()})"
                device_type = "mps"
                has_cuda = False
                total_vram = 16384
                free_vram = 12288
                used_vram = 4096
                compute_cap = "Apple-Metal-MPS"
                detection_source = "torch.mps"
        except Exception:
            pass

    # Detect System RAM
    sys_ram_total = telemetry.get("ram_total_mb") or 32768
    sys_ram_free = telemetry.get("ram_free_mb") or 16384

    # Non-GPU fallback: If no CUDA / MPS found, accurately profile as CPU-only host
    if not has_cuda and detection_source != "torch.mps":
        cpu_clean_name = os.environ.get("PROCESSOR_IDENTIFIER") or platform.processor() or "Local CPU"
        device_name = f"Host CPU ({cpu_clean_name.split(',')[0].strip()})"
        device_type = "cpu"
        total_vram = 0
        free_vram = 0
        used_vram = 0
        driver_ver = "N/A (CPU Mode)"
        compute_cap = "Host-x86_64"
        detection_source = "cpu_host"

    # Compute usable VRAM budget with strict safety headroom (minimum 1024MB reserve)
    if has_cuda or detection_source == "torch.mps":
        os_reserve = 1151 if total_vram >= 8000 else 1024
        usable_vram = max(1024, total_vram - os_reserve)
    else:
        # CPU Mode: 50% of available system RAM is reserved for worker models
        usable_vram = max(2048, sys_ram_total // 2)

    # Detect CPU cores, threads and processor name
    cpu_threads = os.cpu_count() or 4
    cpu_cores = max(1, cpu_threads // 2)
    cpu_model = os.environ.get("PROCESSOR_IDENTIFIER") or platform.processor() or "Local Workstation CPU"

    hardware_tier = _classify_hardware_tier(total_vram, has_cuda)

    return HardwareProfile(
        device_name=device_name,
        device_type=device_type,
        total_vram_mb=total_vram,
        usable_vram_mb=usable_vram,
        system_ram_mb=sys_ram_total,
        free_vram_mb=free_vram,
        used_vram_mb=used_vram,
        driver_version=driver_ver,
        compute_cap=compute_cap,
        system_ram_free_mb=sys_ram_free,
        cpu_cores=cpu_cores,
        cpu_threads=cpu_threads,
        cpu_model=cpu_model,
        hardware_tier=hardware_tier,
        cuda_available=has_cuda,
        is_auto_detected=True,
        detection_source=detection_source,
        telemetry=telemetry,
    )


AUTO_HARDWARE = detect_local_hardware()
