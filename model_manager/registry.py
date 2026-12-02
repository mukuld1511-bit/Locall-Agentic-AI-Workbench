"""Model Registry Configuration & Metadata Store for Sovereign Corporate Operations.

Manages definitions for the 500M Organizer and open-weight specialist workers.
DO NOT hardcode filenames in business logic: swapping models requires editing this
registry or updating configuration files, not touching workflow or policy engines.
"""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
from model_manager.adapters.base import BaseModelAdapter
from model_manager.adapters.mock_dev_adapter import MockDevAdapter
from model_manager.adapters.llama_cpp_adapter import LlamaCppAdapter
from model_manager.adapters.transformers_organizer_adapter import TransformersOrganizerAdapter


@dataclass
class WorkerModelDefinition:
    worker_type: str  # organizer, general, coding, vision, document
    model_name: str
    file_path: Optional[str] = None
    checksum_sha256: Optional[str] = None
    license: str = "Apache-2.0"
    capabilities: List[str] = field(default_factory=list)
    vram_required_mb: int = 2048
    ram_required_mb: int = 4096
    adapter_type: str = "mock"  # mock, llama_cpp, vllm
    endpoint: Optional[str] = None
    adapter: Optional[BaseModelAdapter] = None


class ModelRegistry:
    def __init__(self):
        self._models: Dict[str, WorkerModelDefinition] = {}
        self._init_default_registry()

    def _init_default_registry(self) -> None:
        """Initializes default registry profiles for the Custom 500M Organizer and 4 heavy high-context specialist workers."""
        # 0. Custom Fine-Tuned Organizer Model (trained safetensors router/planner)
        organizer_path = "/home/piet/sih-workbench/organizer/models/organizer-final"

        import os
        if os.path.isdir(organizer_path):
            organizer_adapter = TransformersOrganizerAdapter(
                "organizer",
                "Organizer-500M-Corporate-v1",
                organizer_path,
            )
        else:
            organizer_adapter = MockDevAdapter(
                worker_type="organizer",
                model_name="Organizer-500M-Corporate-v1",
                vram_mb=1200,
                ram_mb=2048,
            )

        self.register_worker(
            WorkerModelDefinition(
                worker_type="organizer",
                model_name="Organizer-500M-Corporate-v1",
                file_path=organizer_path,
                checksum_sha256=None,
                license="Local deployment artifact (Custom SFT)",
                capabilities=[
                    "intent_classification",
                    "workflow_decomposition",
                    "4_worker_auto_routing",
                    "tool_selection",
                    "verification",
                    "recovery",
                ],
                vram_required_mb=1200,
                ram_required_mb=2048,
                adapter=organizer_adapter,
            )
        )

        # 1. General Reasoning & Executive Assistant Worker (Qwen3-Next-80B-A3B · 256K Context)
        self.register_worker(
            WorkerModelDefinition(
                worker_type="general",
                model_name="Qwen3-Next-80B-A3B-Instruct-Q4_K_M",
                file_path="models/qwen3-next-80b/qwen3-next-80b-a3b-instruct-q4_k_m.gguf",
                checksum_sha256="a1b2c3d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef",
                license="Apache-2.0",
                capabilities=["256k_context", "reasoning", "corporate_agentic_tools", "tool_calling", "synthesis"],
                vram_required_mb=50000,
                ram_required_mb=65536,
                adapter=LlamaCppAdapter(
                    worker_type="general",
                    model_name="qwen3-next:80b",
                    endpoint="http://127.0.0.1:11434",
                    vram_mb=50000,
                ),
            )
        )

        # 2. Coding & Financial Analytics Sandbox Worker (Qwen3-Coder-Next-80B-A3B · 256K Context)
        self.register_worker(
            WorkerModelDefinition(
                worker_type="coding",
                model_name="Qwen3-Coder-Next-80B-A3B-Q4_K_M",
                file_path="models/qwen3-coder-next/qwen3-coder-next-q4_k_m.gguf",
                checksum_sha256="724fb256bec1ff062b2f65e4569e871ad2e95ab2a3989723d1769c54294730b7",
                license="Apache-2.0",
                capabilities=["256k_context", "python_sandbox", "financial_modeling", "sql_analytics", "debugging"],
                vram_required_mb=52000,
                ram_required_mb=65536,
                adapter=LlamaCppAdapter(
                    worker_type="coding",
                    model_name="qwen3-coder-next",
                    endpoint="http://127.0.0.1:11434",
                    vram_mb=52000,
                ),
            )
        )

        # 3. Vision / Multimodal Document & Chart Worker (Qwen2.5-VL-72B-Instruct · 125K Context)
        self.register_worker(
            WorkerModelDefinition(
                worker_type="vision",
                model_name="Qwen2.5-VL-72B-Instruct-Q4_K_M",
                file_path="models/Qwen2.5-VL-72B-Instruct-GGUF/Qwen2.5-VL-72B-Instruct-Q4_K_M.gguf",
                checksum_sha256="d4e5f678901234567890abcdef1234567890abcdef1234567890abcdef123456",
                license="Qwen Research",
                capabilities=["125k_context", "chart_analysis", "slide_inspection", "scanned_doc_ocr", "visual_qa"],
                vram_required_mb=48900,
                ram_required_mb=65536,
                adapter=LlamaCppAdapter(
                    worker_type="vision",
                    model_name="qwen2.5vl:72b",
                    endpoint="http://127.0.0.1:11434",
                    vram_mb=48900,
                    mmproj_path="models/Qwen2.5-VL-72B-Instruct-GGUF/mmproj-Qwen2.5-VL-72B-Instruct-Q8_0.gguf",
                    media_path="runtime/vision-media",
                ),
            )
        )

        # 4. Document / Long-Context RAG & Legal Compliance Worker (Llama-3.3-70B-Instruct · 128K Context)
        self.register_worker(
            WorkerModelDefinition(
                worker_type="document",
                model_name="Llama-3.3-70B-Instruct-Q4_K_M",
                file_path="models/llama-3.3-70b/llama-3.3-70b-instruct-q4_k_m.gguf",
                checksum_sha256="e5f678901234567890abcdef1234567890abcdef1234567890abcdef12345678",
                license="Llama 3.3 Community",
                capabilities=["128k_context", "rag_synthesis", "nda_contract_review", "table_extraction", "soc2_compliance"],
                vram_required_mb=43000,
                ram_required_mb=65536,
                adapter=LlamaCppAdapter(
                    worker_type="document",
                    model_name="llama3.3:70b",
                    endpoint="http://127.0.0.1:11434",
                    vram_mb=43000,
                ),
            )
        )

    def register_worker(self, definition: WorkerModelDefinition) -> None:
        self._models[definition.worker_type] = definition

    def remove_worker(self, worker_type: str) -> bool:
        wt = worker_type.lower().strip()
        aliases = {"code": "coding", "doc": "document", "rag": "document", "vlm": "vision", "reasoning": "general"}
        mapped = aliases.get(wt, wt)
        if mapped in self._models:
            del self._models[mapped]
            return True
        return False


    def get_worker(self, worker_type: str) -> Optional[WorkerModelDefinition]:
        wt = worker_type.lower().strip()
        # Capability mapping aliases
        aliases = {
            "code": "coding",
            "doc": "document",
            "rag": "document",
            "vlm": "vision",
            "reasoning": "general",
        }
        mapped = aliases.get(wt, wt)
        return self._models.get(mapped)

    def list_workers(self) -> List[Dict[str, Any]]:
        workers: List[Dict[str, Any]] = []
        for defn in self._models.values():
            adapter = defn.adapter
            resident_entry = (
                adapter.get_resident_ollama_entry()
                if adapter and hasattr(adapter, "get_resident_ollama_entry")
                else None
            )
            loaded = adapter.is_loaded() if adapter else False
            live_vram = (
                adapter.get_live_vram_mb()
                if adapter and hasattr(adapter, "get_live_vram_mb")
                else (defn.vram_required_mb if loaded else 0)
            )
            workers.append(
                {
                    "worker_type": defn.worker_type,
                    "model_name": defn.model_name,
                    "capabilities": defn.capabilities,
                    "vram_required_mb": defn.vram_required_mb,
                    "live_vram_mb": live_vram,
                    "active_ollama_model": resident_entry.get("name") if resident_entry else None,
                    "ram_required_mb": defn.ram_required_mb,
                    "license": defn.license,
                    "is_loaded": loaded,
                }
            )
        return workers


REGISTRY = ModelRegistry()



