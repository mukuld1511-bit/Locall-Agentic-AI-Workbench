"""Mock / Development Adapter for Local Testing & Hardware Profiling.

Provides deterministic corporate behavioral simulation of the 500M Organizer and
specialist workers when offline weights or heavy endpoints are unavailable.
"""

import time
import json
from typing import Any, Dict, Generator, Optional
from model_manager.adapters.base import BaseModelAdapter, WorkerInferenceResponse


class MockDevAdapter(BaseModelAdapter):
    def __init__(self, worker_type: str, model_name: str, vram_mb: int, ram_mb: int):
        self.worker_type = worker_type
        self.model_name = model_name
        self.vram_mb = vram_mb
        self.ram_mb = ram_mb
        self._is_loaded = False
        self._load_timestamp = None
        self._total_inferences = 0

    def load(self, model_path: Optional[str] = None, gpu_layers: int = -1) -> bool:
        time.sleep(0.15)
        self._is_loaded = True
        self._load_timestamp = time.time()
        return True

    def unload(self) -> bool:
        time.sleep(0.1)
        self._is_loaded = False
        self._load_timestamp = None
        return True

    def is_loaded(self) -> bool:
        return self._is_loaded

    def generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> WorkerInferenceResponse:
        if not self._is_loaded:
            return WorkerInferenceResponse(
                worker_type=self.worker_type,
                status="error",
                content="",
                error_message=f"Worker {self.worker_type} is not loaded in VRAM",
            )

        start_time = time.time()
        self._total_inferences += 1
        time.sleep(0.05)

        low = prompt.lower()
        if self.worker_type == "organizer":
            if any(w in low for w in ("email", "mail", "inbox", "draft", "reply")):
                plan = {
                    "response": "I will review your corporate mailbox first and prepare compliant actions.",
                    "task_type": "corporate_email_workflow",
                    "steps": [
                        {"step": 1, "action": "List and inspect unread corporate emails", "worker": "general", "tool": "email_list"},
                        {"step": 2, "action": "Verify corporate DLP & approval policies", "worker": "document", "tool": "rag_search"},
                        {"step": 3, "action": "Compose draft reply or follow-up", "worker": "general", "tool": "email_compose_draft"},
                    ],
                }
            elif any(w in low for w in ("budget", "variance", "expense", "spreadsheet", "audit", "approval")):
                plan = {
                    "response": "I will gather corporate financial data, verify policies, and generate an approval brief.",
                    "task_type": "corporate_finance_audit",
                    "steps": [
                        {"step": 1, "action": "Retrieve corporate expense & variance policy", "worker": "document", "tool": "rag_search"},
                        {"step": 2, "action": "Calculate Q4 variance in Python sandbox", "worker": "coding", "tool": "sandbox_exec"},
                        {"step": 3, "action": "Generate formal Executive Approval Note (.docx)", "worker": "document", "tool": "doc_generate"},
                    ],
                }
            elif any(w in low for w in ("chart", "slide", "visual", "diagram")):
                plan = {
                    "response": "I will inspect the corporate visual chart before summarizing KPIs.",
                    "task_type": "corporate_visual_review",
                    "steps": [
                        {"step": 1, "action": "Inspect chart metrics and layout", "worker": "vision", "tool": "vision_analyze"},
                        {"step": 2, "action": "Synthesize executive key findings", "worker": "general"},
                    ],
                }
            else:
                plan = {
                    "response": "I will inspect the local corporate knowledge base and answer accurately.",
                    "task_type": "corporate_knowledge_inquiry",
                    "steps": [
                        {"step": 1, "action": "Search sovereign corporate knowledge base", "worker": "document", "tool": "rag_search"},
                        {"step": 2, "action": "Synthesize verified corporate response", "worker": "general"},
                    ],
                }
            content = json.dumps(plan, indent=2)
            structured = plan

        elif self.worker_type == "vision":
            content = "Vision analysis inspected the Q4 corporate dashboard: Platform & AI spend shows +7.9% variance ($1.295M actual vs $1.20M budget), offset by Enterprise Sales exceeding revenue targets ($8.45M)."
            structured = {"dashboard": "Q4 Corporate Review", "variance_pct": 7.9, "revenue_usd": 8450000}

        elif self.worker_type == "coding":
            content = (
                "allocated = 1200000.0\n"
                "actual = 1295000.0\n"
                "variance_usd = actual - allocated\n"
                "variance_pct = round((variance_usd / allocated) * 100.0, 2)\n"
                "print({'variance_usd': variance_usd, 'variance_pct': variance_pct, 'status': 'APPROVAL_REQUIRED'})\n"
            )
            structured = {"variance_usd": 95000.0, "variance_pct": 7.92, "status": "APPROVAL_REQUIRED"}

        elif self.worker_type == "document":
            content = "Retrieved CORP-POL-EXP-01: Department variances above +5.0% and requisitions over $5,000 require formal CFO / Executive Director sign-off."
            structured = {"policy_code": "CORP-POL-EXP-01", "threshold_pct": 5.0, "threshold_usd": 5000.0}

        else:
            content = (
                "Corporate Executive Synthesis: Q4 Department Variance (+7.9% in Platform & AI) requires formal "
                "approval per CORP-POL-EXP-01, while Sales revenue ($8.45M) offsets the infrastructure variance cleanly."
            )
            structured = {"compliant": True, "requires_cfo_signoff": True}

        latency = (time.time() - start_time) * 1000.0
        return WorkerInferenceResponse(
            worker_type=self.worker_type,
            status="success",
            content=content,
            structured_data=structured,
            tokens_generated=len(content.split()),
            latency_ms=round(latency, 2),
            vram_used_mb=self.vram_mb,
        )

    def stream_generate(self, prompt: str, system_prompt: Optional[str] = None, **kwargs) -> Generator[str, None, None]:
        response = self.generate(prompt, system_prompt, **kwargs)
        for word in response.content.split():
            time.sleep(0.01)
            yield word + " "

    def health(self) -> Dict[str, Any]:
        return {
            "worker_type": self.worker_type,
            "model_name": self.model_name,
            "is_loaded": self._is_loaded,
            "vram_mb": self.vram_mb if self._is_loaded else 0,
            "total_inferences": self._total_inferences,
            "status": "READY" if self._is_loaded else "UNLOADED",
        }
