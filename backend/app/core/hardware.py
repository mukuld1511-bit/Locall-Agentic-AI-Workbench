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


def detect_local_hardware() -> HardwareProfile:
    """Automatically detects local workstation hardware without user input."""
    device_name = "Local Workstation GPU"
    device_type = "cuda"
    total_vram = 8192
    free_vram = 7168
    used_vram = 1024
    driver_ver = "N/A"
    compute_cap = "N/A"
    detection_source = "fallback"
    has_cuda = False
    telemetry: Dict[str, Any] = {}

    # 1. Primary check: nvidia-smi (most accurate for VRAM total, free, used & driver)
    try:
        smi_output = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.free,memory.used,driver_version,compute_cap,temperature.gpu,power.draw",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=3,
        ).decode("utf-8").strip()

        if smi_output:
            first_line = smi_output.split("\n")[0]
            parts = [p.strip() for p in first_line.split(",")]
            if len(parts) >= 4:
                device_name = parts[0]
                total_vram = int(float(parts[1]))
                free_vram = int(float(parts[2]))
                used_vram = int(float(parts[3]))
                if len(parts) >= 5:
                    driver_ver = parts[4]
                if len(parts) >= 6:
                    compute_cap = parts[5]
                if len(parts) >= 7:
                    telemetry["gpu_temp_c"] = float(parts[6])
                if len(parts) >= 8:
                    telemetry["power_draw_w"] = float(parts[7])

                device_type = "cuda"
                has_cuda = True
                detection_source = "nvidia-smi"
    except Exception:
        pass

    # 2. Secondary check: PyTorch CUDA or Apple Silicon MPS
    if not has_cuda:
        try:
            import torch
            if torch.cuda.is_available():
                device_name = torch.cuda.get_device_name(0)
                device_type = "cuda"
                has_cuda = True
                props = torch.cuda.get_device_properties(0)
                total_vram = int(props.total_memory / (1024 * 1024))
                allocated = int(torch.cuda.memory_allocated(0) / (1024 * 1024))
                used_vram = allocated
                free_vram = max(512, total_vram - allocated)
                compute_cap = f"{props.major}.{props.minor}"
                detection_source = "torch.cuda"
            elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                device_name = f"Apple Silicon Unified Memory ({platform.machine()})"
                device_type = "mps"
                has_cuda = False
                # Apple unified memory shares system RAM
                total_vram = 16384
                free_vram = 12288
                used_vram = 4096
                compute_cap = "Apple-Metal-MPS"
                detection_source = "torch.mps"
        except Exception:
            pass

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


    # 3. Compute usable VRAM budget with strict safety headroom (minimum 1024MB reserve)
    # On 8GB GPUs, 8151 - 1151 = 7000 MB (6.84 GB hard cap)
    if has_cuda or detection_source == "torch.mps":
        os_reserve = 1151 if total_vram >= 8000 else 1024
        usable_vram = max(1024, total_vram - os_reserve)
    else:
        # CPU Mode: 50% of available system RAM is reserved for worker models
        usable_vram = max(2048, sys_ram_total // 2)


    # 4. Detect System RAM: try Windows ctypes GlobalMemoryStatusEx or /proc/meminfo
    sys_ram_total = 32768
    sys_ram_free = 16384
    try:
        class MEMORYSTATUSEX(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong),
                ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong),
                ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]
        stat = MEMORYSTATUSEX()
        stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
            sys_ram_total = int(stat.ullTotalPhys / (1024 * 1024))
            sys_ram_free = int(stat.ullAvailPhys / (1024 * 1024))
    except Exception:
        try:
            with open("/proc/meminfo", "r") as f:
                for line in f:
                    if "MemTotal" in line:
                        kb = int(line.split()[1])
                        sys_ram_total = int(kb / 1024)
                    elif "MemAvailable" in line:
                        kb = int(line.split()[1])
                        sys_ram_free = int(kb / 1024)
        except Exception:
            pass

    # 5. Detect CPU cores, threads and processor name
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
