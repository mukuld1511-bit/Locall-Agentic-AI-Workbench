"""Model Manager Service for Sovereign Industrial AI Workbench.

Key Capabilities:
- Automatic local-memory budget enforcement based on detected hardware and safety reserve.
- Model Swapping & Eviction: Evicts idle specialist workers when VRAM budget would be exceeded.
- Worker Reuse: Consecutive steps utilizing the same model reuse the resident instance (0ms load overhead).
- Concurrency Control: Mutex locks prevent simultaneous conflicting loads/unloads.
- Latency & Resource Accounting: Measures load_ms, inference_ms, unload_ms for performance monitoring.
- Audit Trail: Emits structured audit records for all model lifecycle transitions.
"""

import threading
import time
from typing import Any, Dict, List, Optional
from backend.app.core.config import GLOBAL_CONFIG
from backend.app.audit.audit_service import AUDIT
from model_manager.registry import REGISTRY, WorkerModelDefinition
from model_manager.adapters.base import WorkerInferenceResponse



def _normalize_adapter_response(
    response,
    worker_type,
):
    """
    Convert every adapter response into WorkerInferenceResponse.

    This prevents adapters returning dictionaries from breaking
    the ModelManager state/audit layer.
    """

    if isinstance(
        response,
        WorkerInferenceResponse,
    ):
        return response

    if isinstance(
        response,
        dict,
    ):

        content = response.get(
            "content",
            response.get(
                "text",
                response.get(
                    "response",
                    response.get(
                        "answer",
                        "",
                    ),
                ),
            ),
        )

        tokens = response.get(
            "tokens_generated",
            response.get(
                "completion_tokens",
                response.get(
                    "tokens",
                    0,
                ),
            ),
        )

        status = response.get(
            "status",
            "success",
        )

        error = response.get(
            "error_message",
            response.get(
                "error",
                "",
            ),
        )

        try:
            tokens = int(tokens or 0)
        except Exception:
            tokens = 0

        return WorkerInferenceResponse(
            worker_type=worker_type,
            status=str(status or "success"),
            content=str(content or ""),
            tokens_generated=tokens,
            error_message=str(error or ""),
        )

    # Generic compatible object.
    return WorkerInferenceResponse(
        worker_type=worker_type,
        status=str(
            getattr(
                response,
                "status",
                "success",
            ) or "success"
        ),
        content=str(
            getattr(
                response,
                "content",
                "",
            ) or ""
        ),
        tokens_generated=int(
            getattr(
                response,
                "tokens_generated",
                getattr(
                    response,
                    "tokens",
                    0,
                ),
            ) or 0
        ),
        error_message=str(
            getattr(
                response,
                "error_message",
                "",
            ) or ""
        ),
    )



def normalize_worker_response(
    response,
    worker_type: str,
):
    from model_manager.adapters.base import WorkerInferenceResponse

    if isinstance(
        response,
        WorkerInferenceResponse,
    ):
        return response

    if isinstance(
        response,
        dict,
    ):

        return WorkerInferenceResponse(
            worker_type=worker_type,
            status=str(
                response.get(
                    "status",
                    "success",
                )
            ),
            content=str(
                response.get(
                    "content",
                    response.get(
                        "text",
                        response.get(
                            "response",
                            "",
                        ),
                    ),
                )
                or ""
            ),
            tokens_generated=int(
                response.get(
                    "tokens_generated",
                    response.get(
                        "tokens",
                        response.get(
                            "completion_tokens",
                            0,
                        ),
                    ),
                )
                or 0
            ),
            error_message=str(
                response.get(
                    "error_message",
                    response.get(
                        "error",
                        "",
                    ),
                )
                or ""
            ),
        )

    return WorkerInferenceResponse(
        worker_type=worker_type,
        status=str(
            getattr(
                response,
                "status",
                "success",
            )
            or "success"
        ),
        content=str(
            getattr(
                response,
                "content",
                "",
            )
            or ""
        ),
        tokens_generated=int(
            getattr(
                response,
                "tokens_generated",
                getattr(
                    response,
                    "tokens",
                    0,
                ),
            )
            or 0
        ),
        error_message=str(
            getattr(
                response,
                "error_message",
                "",
            )
            or ""
        ),
    )


class ModelManager:
    def __init__(self):
        self.registry = REGISTRY
        self.vram_budget_mb = GLOBAL_CONFIG.VRAM_BUDGET_MB - GLOBAL_CONFIG.VRAM_RESERVE_MB  # e.g. configured active memory budget
        self.lock = threading.RLock()
        self.active_workers: Dict[str, WorkerModelDefinition] = {}
        self.model_states: Dict[str, str] = {
            w["worker_type"]: "UNLOADED" for w in self.registry.list_workers()
        }
        self.metrics = {
            "swaps_count": 0,
            "reuses_count": 0,
            "total_load_time_ms": 0.0,
            "total_inference_time_ms": 0.0,
        }
        # Pre-warm organizer by default (essential lightweight controller)
        self.load_worker("organizer")
        self.sync_live_workers()

    def _set_model_state(self, worker_type: str, state: str) -> None:
        """Sets model state in state machine (UNLOADED -> LOADING -> READY -> RUNNING -> IDLE -> UNLOADING -> UNLOADED)."""
        worker = self.registry.get_worker(worker_type)
        key = worker.worker_type if worker else worker_type.lower()
        self.model_states[key] = state

    def get_model_state(self, worker_type: str) -> str:
        """Returns the current state machine state of a model."""
        with self.lock:
            worker = self.registry.get_worker(worker_type)
            key = worker.worker_type if worker else worker_type.lower()
            return self.model_states.get(key, "UNLOADED")

    def sync_live_workers(self) -> None:
        """Synchronize active_workers and model_states with adapter & live Ollama /api/ps residency."""
        with self.lock:
            for w in self.registry._models.values():
                loaded = bool(w.adapter and w.adapter.is_loaded())
                if loaded:
                    self.active_workers[w.worker_type] = w
                    if self.model_states.get(w.worker_type) in (None, "UNLOADED", "UNLOADING"):
                        self.model_states[w.worker_type] = "READY"
                else:
                    self.active_workers.pop(w.worker_type, None)
                    if self.model_states.get(w.worker_type) != "LOADING":
                        self.model_states[w.worker_type] = "UNLOADED"

    def get_current_vram_used(self) -> int:
        with self.lock:
            total_mb = 0
            seen_ollama_models = set()
            for w in self.active_workers.values():
                adapter = w.adapter
                if adapter and hasattr(adapter, "get_resident_ollama_entry"):
                    entry = adapter.get_resident_ollama_entry()
                    if entry:
                        tag = str(entry.get("name") or entry.get("model") or w.worker_type)
                        if tag in seen_ollama_models:
                            continue
                        seen_ollama_models.add(tag)
                    total_mb += adapter.get_live_vram_mb()
                else:
                    total_mb += w.vram_required_mb
            return total_mb

    def is_loaded(self, worker_type: str) -> bool:
        with self.lock:
            worker = self.registry.get_worker(worker_type)
            if not worker or not worker.adapter:
                return False
            return worker.adapter.is_loaded()

    def load_worker(self, worker_type: str, warmup: bool = False) -> bool:
        """Loads worker into memory, swapping out idle workers if VRAM budget exceeded."""
        with self.lock:
            worker = self.registry.get_worker(worker_type)
            if not worker or not worker.adapter:
                return False

            canonical_type = worker.worker_type

            if worker.adapter.is_loaded():
                if canonical_type not in self.active_workers:
                    current_vram = self.get_current_vram_used()
                    live_vram = (
                        worker.adapter.get_live_vram_mb()
                        if hasattr(worker.adapter, "get_live_vram_mb")
                        else 0
                    )
                    required_vram = live_vram if live_vram > 0 else worker.vram_required_mb
                    if (current_vram + required_vram) > self.vram_budget_mb:
                        evicted = self._evict_workers_for_budget(required_vram)
                        if not evicted and (self.get_current_vram_used() + required_vram) > self.vram_budget_mb:
                            self._set_model_state(canonical_type, "UNLOADED")
                            return False
                self.active_workers[canonical_type] = worker
                self.metrics["reuses_count"] += 1
                self._set_model_state(canonical_type, "READY")
                return True

            # State transition: LOADING
            self._set_model_state(canonical_type, "LOADING")

            # Check if loading exceeds budget
            current_vram = self.get_current_vram_used()
            required_vram = worker.vram_required_mb

            if (current_vram + required_vram) > self.vram_budget_mb:
                # Need to evict idle worker(s), prioritizing non-organizer models
                evicted = self._evict_workers_for_budget(required_vram)
                if not evicted and (self.get_current_vram_used() + required_vram) > self.vram_budget_mb:
                    # Could not free enough memory
                    self._set_model_state(canonical_type, "UNLOADED")
                    return False

            # Perform load
            start_load = time.time()
            if hasattr(worker.adapter, "get_resident_ollama_entry"):
                success = worker.adapter.load(worker.file_path, warmup=warmup)
            else:
                success = worker.adapter.load(worker.file_path)
            load_latency = (time.time() - start_load) * 1000.0

            if success:
                self.active_workers[canonical_type] = worker
                self.metrics["total_load_time_ms"] += load_latency
                self._set_model_state(canonical_type, "READY")
                AUDIT.log_event(
                    event_type="MODEL_LOADED",
                    action="load_worker",
                    status="SUCCESS",
                    resource=f"model:{worker.model_name}",
                    details={
                        "worker_type": canonical_type,
                        "vram_mb": worker.vram_required_mb,
                        "load_latency_ms": round(load_latency, 2),
                        "total_vram_used_mb": self.get_current_vram_used(),
                        "state": "READY",
                    },
                )
                return True
            else:
                self._set_model_state(canonical_type, "UNLOADED")
                return False

    def unload_worker(self, worker_type: str, evict_ollama: bool = False) -> bool:
        """Unloads worker from memory."""
        with self.lock:
            worker = self.registry.get_worker(worker_type)
            if not worker or not worker.adapter or not worker.adapter.is_loaded():
                if worker:
                    self._set_model_state(worker.worker_type, "UNLOADED")
                return True

            canonical_type = worker.worker_type

            # State transition: UNLOADING
            self._set_model_state(canonical_type, "UNLOADING")

            start_unload = time.time()
            if hasattr(worker.adapter, "get_resident_ollama_entry"):
                worker.adapter.unload(evict_ollama=evict_ollama)
            else:
                worker.adapter.unload()
            unload_latency = (time.time() - start_unload) * 1000.0

            if canonical_type in self.active_workers:
                del self.active_workers[canonical_type]

            # State transition: UNLOADED
            self._set_model_state(canonical_type, "UNLOADED")

            AUDIT.log_event(
                event_type="MODEL_UNLOADED",
                action="unload_worker",
                status="SUCCESS",
                resource=f"model:{worker.model_name}",
                details={
                    "worker_type": canonical_type,
                    "freed_vram_mb": worker.vram_required_mb,
                    "unload_latency_ms": round(unload_latency, 2),
                    "remaining_vram_mb": self.get_current_vram_used(),
                    "state": "UNLOADED",
                },
            )
            return True

    def _evict_workers_for_budget(self, required_vram: int) -> bool:
        """Evicts resident non-organizer workers until required VRAM is available."""
        # Candidates for eviction: any active worker that is NOT the organizer
        eviction_candidates = [
            wt for wt in self.active_workers.keys() if wt != "organizer"
        ]
        
        for candidate in eviction_candidates:
            self.unload_worker(candidate)
            self.metrics["swaps_count"] += 1
            if (self.get_current_vram_used() + required_vram) <= self.vram_budget_mb:
                return True
        return (self.get_current_vram_used() + required_vram) <= self.vram_budget_mb

    def run_worker(
        self,
        worker_type: str,
        prompt: str,
        system_prompt: Optional[str] = None,
        request_id: Optional[str] = None,
        **kwargs,
    ) -> WorkerInferenceResponse:
        """Routes task to worker, ensuring model is loaded, tracking latency and audit trail."""
        worker_type = worker_type.lower()
        with self.lock:
            # Step 1: Ensure worker is loaded
            if not self.is_loaded(worker_type):
                loaded = self.load_worker(worker_type)
                if not loaded:
                    return WorkerInferenceResponse(
                        worker_type=worker_type,
                        status="error",
                        content="",
                        error_message=f"Model Manager failed to load worker '{worker_type}' due to memory constraints.",
                    )

            worker = self.registry.get_worker(worker_type)
            if not worker or not worker.adapter:
                return WorkerInferenceResponse(
                    worker_type=worker_type,
                    status="error",
                    content="",
                    error_message=f"Worker '{worker_type}' not found in registry.",
                )

            # Step 2: Inference execution
            AUDIT.log_event(
                event_type="MODEL_SELECTED",
                action="run_worker",
                status="RUNNING",
                resource=f"model:{worker.model_name}",
                request_id=request_id,
                details={"worker_type": worker_type},
            )

            canonical_type = worker.worker_type
            self._set_model_state(canonical_type, "RUNNING")

            start_infer = time.time()
            try:
                raw_resp = worker.adapter.generate(
                    prompt,
                    system_prompt,
                    **kwargs,
                )

                resp = _normalize_adapter_response(
                    raw_resp,
                    canonical_type,
                )
            finally:
                self._set_model_state(canonical_type, "IDLE")
            infer_latency = (time.time() - start_infer) * 1000.0

            self.metrics["total_inference_time_ms"] += infer_latency

            AUDIT.log_event(
                event_type="MODEL_INFERENCE_COMPLETE",
                action="run_worker",
                status="SUCCESS" if resp.status == "success" else "FAILED",
                resource=f"model:{worker.model_name}",
                request_id=request_id,
                details={
                    "worker_type": worker_type,
                    "latency_ms": round(infer_latency, 2),
                    "tokens": resp.tokens_generated,
                },
            )

            return resp

    def get_system_status(self) -> Dict[str, Any]:
        """Returns comprehensive hardware and model state for UI & health checks."""
        with self.lock:
            current_vram = self.get_current_vram_used()
            return {
                "target_device": GLOBAL_CONFIG.TARGET_DEVICE,
                "vram_budget_mb": self.vram_budget_mb + GLOBAL_CONFIG.VRAM_RESERVE_MB,
                "vram_active_limit_mb": self.vram_budget_mb,
                "vram_current_used_mb": current_vram,
                "vram_headroom_mb": max(0, self.vram_budget_mb - current_vram),
                "active_workers": list(self.active_workers.keys()),
                "metrics": self.metrics,
                "workers": self.registry.list_workers(),
            }


MODEL_MGR = ModelManager()
