"""Organizer Controller Service for Sovereign Corporate Operations.

Manages the 500M Organizer Model interface:
1. Receives and classifies corporate requests (Email, Calendar, Tasks, Finance/Excel, Compliance/RAG).
2. Decomposes tasks into structured, machine-readable action steps.
3. Specifies target specialist worker, required tool, and step dependencies.
4. Returns validated user-facing communications without leaking internal prompt mechanisms.
"""

import json
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
from backend.app.audit.audit_service import AUDIT
from backend.app.security.sanitizer import SANITIZER
from model_manager.manager import MODEL_MGR


@dataclass
class WorkflowStepPlan:
    step_number: int
    action_name: str
    worker_type: str  # vision, coding, document, general
    tool_name: Optional[str] = None
    arguments: Dict[str, Any] = field(default_factory=dict)
    depends_on: List[int] = field(default_factory=list)
    risk_level: str = "LOW"


@dataclass
class OrganizerDecomposition:
    task_type: str
    intent_summary: str
    steps: List[WorkflowStepPlan]
    raw_plan_json: str


class OrganizerService:
    def __init__(self):
        self.model_mgr = MODEL_MGR

    def plan_task(
        self,
        user_prompt: str,
        user_role: str,
        evidence_blocks: Optional[List[str]] = None,
        request_id: Optional[str] = None,
    ) -> OrganizerDecomposition:
        """Invokes the 500M Organizer to understand intent and decompose task into structured steps."""
        system_instruction = (
            "You are the Sovereign Corporate Organizer (500M Controller). "
            "Analyze the corporate user request, classify the workflow, and return a structured JSON plan "
            "containing task_type, intent_summary, and execution steps with designated workers (vision, coding, document, general) and corporate tools."
        )

        context = SANITIZER.format_organizer_context(
            system_instruction=system_instruction,
            user_prompt=user_prompt,
            evidence_blocks=evidence_blocks or [],
        )

        AUDIT.log_event(
            event_type="ORGANIZER_PLANNING_STARTED",
            action="plan_task",
            status="RUNNING",
            role=user_role,
            request_id=request_id,
            details={"prompt_preview": user_prompt[:80]},
        )

        organizer_resp = self.model_mgr.run_worker(
            worker_type="organizer",
            prompt=context,
            request_id=request_id,
            temperature=0.0,
        )

        raw_content = organizer_resp.content.strip()
        parsed_json = organizer_resp.structured_data

        if not parsed_json:
            try:
                start_idx = raw_content.find("{")
                end_idx = raw_content.rfind("}")
                if start_idx != -1 and end_idx != -1:
                    parsed_json = json.loads(raw_content[start_idx : end_idx + 1])
                else:
                    parsed_json = self._fallback_heuristic_plan(user_prompt)
            except Exception:
                parsed_json = self._fallback_heuristic_plan(user_prompt)

        steps: List[WorkflowStepPlan] = []
        raw_steps = parsed_json.get("steps") or parsed_json.get("plan") or []
        if not isinstance(raw_steps, list) or len(raw_steps) == 0:
            fallback_plan = self._fallback_heuristic_plan(user_prompt)
            raw_steps = fallback_plan.get("steps", [])
            if not parsed_json.get("task_type"):
                parsed_json["task_type"] = fallback_plan.get("task_type", "corporate_workflow")
        for idx, s in enumerate(raw_steps, start=1):
            w_raw = str(s.get("worker", "general")).lower().strip()
            w_mapped = {"code": "coding", "doc": "document", "rag": "document", "vlm": "vision", "mail": "general"}.get(w_raw, w_raw)
            steps.append(
                WorkflowStepPlan(
                    step_number=s.get("step", idx),
                    action_name=s.get("action", f"Step {idx}"),
                    worker_type=w_mapped if w_mapped in ("vision", "coding", "document", "general") else "general",
                    tool_name=s.get("tool"),
                    arguments=s.get("arguments", {}),
                    depends_on=s.get("depends_on", [idx - 1] if idx > 1 else []),
                    risk_level=s.get("risk_level", "LOW"),
                )
            )

        decomposition = OrganizerDecomposition(
            task_type=parsed_json.get("task_type", "corporate_workflow"),
            intent_summary=parsed_json.get("intent_summary", f"Execute plan for: {user_prompt[:60]}"),
            steps=steps,
            raw_plan_json=json.dumps(parsed_json, indent=2),
        )

        AUDIT.log_event(
            event_type="ORGANIZER_PLAN_PRODUCED",
            action="plan_task",
            status="SUCCESS",
            role=user_role,
            request_id=request_id,
            details={"task_type": decomposition.task_type, "steps_count": len(steps)},
        )

        return decomposition

    def _fallback_heuristic_plan(self, prompt: str) -> Dict[str, Any]:
        """Provides a safe deterministic corporate plan if model output parsing fails."""
        prompt_lower = prompt.lower()
        if any(w in prompt_lower for w in ("email", "mail", "inbox", "reply", "draft")):
            return {
                "task_type": "corporate_email_workflow",
                "intent_summary": "Triage corporate mailbox, evaluate context, and prepare verified communication",
                "steps": [
                    {"step": 1, "action": "List and inspect corporate inbox messages", "worker": "general", "tool": "email_list", "depends_on": []},
                    {"step": 2, "action": "Cross-check corporate DLP & policy rules", "worker": "document", "tool": "rag_search", "depends_on": [1]},
                    {"step": 3, "action": "Compose or dispatch email draft securely", "worker": "general", "tool": "email_compose_draft", "depends_on": [2]},
                ],
            }
        if any(w in prompt_lower for w in ("budget", "variance", "approval", "audit", "expense", "spreadsheet")):
            return {
                "task_type": "corporate_finance_audit",
                "intent_summary": "Perform corporate financial & policy audit and generate executive approval note",
                "steps": [
                    {"step": 1, "action": "Parse corporate financial spreadsheet & policy rules", "worker": "document", "tool": "rag_search", "depends_on": []},
                    {"step": 2, "action": "Run financial variance calculation in Python sandbox", "worker": "coding", "tool": "sandbox_exec", "depends_on": [1]},
                    {"step": 3, "action": "Generate Corporate Executive Approval Note (.docx)", "worker": "document", "tool": "doc_generate", "depends_on": [2]},
                ],
            }
        if any(w in prompt_lower for w in ("chart", "slide", "diagram", "visual")):
            return {
                "task_type": "corporate_visual_review",
                "intent_summary": "Inspect attached corporate chart or presentation slide",
                "steps": [
                    {"step": 1, "action": "Analyze visual KPI layout & chart elements", "worker": "vision", "tool": "vision_analyze", "depends_on": []},
                    {"step": 2, "action": "Synthesize executive summary", "worker": "general", "depends_on": [1]},
                ],
            }
        return {
            "task_type": "corporate_knowledge_inquiry",
            "intent_summary": "Query local corporate knowledge base and formulate verified response",
            "steps": [
                {"step": 1, "action": "Search sovereign corporate policies & directory", "worker": "document", "tool": "rag_search", "depends_on": []},
                {"step": 2, "action": "Synthesize verified corporate response", "worker": "general", "depends_on": [1]},
            ],
        }


ORGANIZER = OrganizerService()
