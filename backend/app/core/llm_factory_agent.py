"""System-Wide Agentic LLM Orchestrator (Custom 500M Organizer + 7 Genuine Local Tools).

Routes user prompts through the custom fine-tuned Organizer-500M model (extracting
user-facing pre-routing intent + execution plan) and dispatches to local Ollama
specialists backed by 7 genuinely useful, scratch-built air-gapped tools:
1. document_analyzer    (.pdf, .docx, .pptx, .txt, .md, .json, code, raw text)
2. spreadsheet_analyzer (.csv, .tsv, .xlsx column schema & numeric statistics)
3. vision_inspector     (.png, .jpg, .webp visual dimensions, orientation & telemetry)
4. python_sandbox       (isolated local Python calculation & data processing)
5. knowledge_search     (local RBAC-filtered RAG knowledge & indexed docs search)
6. document_generator   (builds downloadable .docx, .xlsx, .pptx files locally)
7. mail_assistant       (local RFC-5322 .eml inbox, reader, drafts & DLP send)
"""

from __future__ import annotations

import ast
import json
import os
import re
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests

from backend.app.audit.audit_service import AUDIT
from backend.app.core.config import GLOBAL_CONFIG
from backend.app.policy.policy_engine import POLICY
from model_manager.manager import MODEL_MGR
from tools.corporate.mail_engine import MAIL_ENGINE
from tools.gateway import TOOL_GATEWAY

OLLAMA_BASE_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")

ROUTE_MODEL_PREFERENCES: Dict[str, List[str]] = {
    "general": [
        "qwen3-next:80b",
        "qwen2.5:72b",
        "llama3.3:70b",
        "qwen3:32b",
    ],
    "coding": [
        "qwen3-coder-next",
        "qwen2.5-coder:32b",
        "qwen3-coder:30b",
        "qwen3-next:80b",
        "qwen2.5:72b",
    ],
    "document": [
        "llama3.3:70b",
        "qwen3-next:80b",
        "qwen2.5:72b",
        "llama3.1:70b",
        "qwen3:32b",
    ],
    "vision": [
        "qwen2.5vl:72b",
        "qwen3-vl:32b",
        "qwen3-vl:30b",
        "qwen3-next:80b",
        "qwen2.5:72b",
    ],
}

PREFERRED_DEFAULT_MODELS = [
    "qwen3-next:80b",
    "qwen2.5:72b",
    "qwen2.5-coder:32b",
    "qwen3-coder-next",
    "llama3.3:70b",
    "qwen2.5vl:72b",
    "qwen3-vl:32b",
    "qwen3:32b",
    "deepseek-r1:70b",
    "llama3.1:70b",
]


def get_model_context_window(model_name: str) -> int:
    default_ctx = int(os.environ.get("OLLAMA_NUM_CTX", "32768") or "32768")
    low = (model_name or "").lower()
    if any(k in low for k in ("qwen3-next", "qwen3-coder", "qwen3-vl", "qwen3.5", "llama3.3", "llama3.1", "qwen2.5vl")):
        return min(default_ctx, 32768)
    if "qwen3:" in low:
        return min(default_ctx, 32768)
    return min(default_ctx, 32768)


_TOOL_TRIGGER_KEYWORDS = (
    "document", "analyze", "analyser", "analyzer", "pdf", "docx", "txt", "md", "file",
    "extract", "summarize", "spreadsheet", "csv", "xlsx", "excel", "table", "stats",
    "image", "chart", "screenshot", "diagram", "visual", "vision", "ocr", "inspect",
    "python", "calculate", "compute", "script", "sandbox", "code", "variance", "average",
    "knowledge", "search", "rag", "policy", "lookup", "find",
    "generate", "create doc", "report", "pptx", "slide", "deck", "workbook", "memo",
    "email", "mail", "inbox", "draft", "reply", "send ", "mailbox", "unread",
)


def _needs_agent_tools(
    prompt: str,
    organizer_steps: Optional[List[Dict[str, Any]]] = None,
    organizer_tools: Optional[List[str]] = None,
) -> bool:
    """Bind the 7 genuine local agentic tools when the prompt involves actionable tasks or files."""
    p_low = f" {(prompt or '').lower()} "
    if any(kw in p_low for kw in _TOOL_TRIGGER_KEYWORDS):
        return True
    if organizer_tools:
        return True
    for st in (organizer_steps or []):
        if st.get("tool"):
            return True
    return False


ORGANIZER_MODEL_LABEL = "Organizer-500M-Workbench-v1"
ORGANIZER_SYSTEM_PROMPT = (
    "You are the Sovereign AI Workbench Organizer (500M Router & Planner). "
    "Understand the user's request cleanly, break it into practical steps, "
    "and dispatch it to the best local specialist worker (vision, coding, document, general) "
    "and scratch-built local tools (document_analyzer, spreadsheet_analyzer, vision_inspector, "
    "python_sandbox, knowledge_search, document_generator, mail_assistant). "
    "Never use external cloud APIs."
)
_ORGANIZER_LOAD_LOCK = threading.Lock()
_WORKER_ROLE_MAP = {
    "code": "coding",
    "coding": "coding",
    "coder": "coding",
    "vision": "vision",
    "vlm": "vision",
    "document": "document",
    "doc": "document",
    "rag": "document",
    "general": "general",
    "reasoning": "general",
    "mail": "general",
    "email": "general",
}


def warmup_custom_organizer() -> bool:
    """Ensure the custom 500M Organizer safetensors model is loaded & resident."""
    with _ORGANIZER_LOAD_LOCK:
        if MODEL_MGR.is_loaded("organizer"):
            return True
        return bool(MODEL_MGR.load_worker("organizer"))


def _extract_organizer_json(text: str) -> Optional[Dict[str, Any]]:
    raw = (text or "").strip()
    if not raw:
        return None
    start = raw.find("{")
    end = raw.rfind("}")
    if start < 0 or end <= start:
        return None
    snippet = raw[start:end + 1]
    for candidate in (snippet, snippet + "}", snippet + "]}"):
        try:
            obj = json.loads(candidate)
            if isinstance(obj, dict):
                return obj
        except Exception:
            continue
    return None


def _keyword_fallback_route(prompt: str, attachment_type: Optional[str] = None) -> str:
    att = (attachment_type or "").lower().strip()
    if att == "image":
        return "vision"
    if att in ("document", "spreadsheet", "database", "csv"):
        return "document"
    if att == "code":
        return "coding"
    low = (prompt or "").lower()
    if any(w in low for w in ("chart", "slide", "screenshot", "image", "photo", "ocr", "visual", "diagram")):
        return "vision"
    if any(w in low for w in ("python", "code", "script", "calculate", "formula", "regression", "function", "debug", "sandbox")):
        return "coding"
    if any(w in low for w in ("pdf", "docx", "xlsx", "csv", "document", "summarize", "analyze doc", "policy", "knowledge", "rag", "report")):
        return "document"
    return "general"


def run_custom_organizer_router(
    prompt: str,
    attachment_type: Optional[str] = None,
    focused_machine_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Run custom Organizer-500M to classify intent, draft plan, and route to 1 of 4 local specialists."""
    clean_prompt = (prompt or "").strip()
    att = (attachment_type or "").lower().strip()
    visual_cues = ("chart", "diagram", "image", "photo", "screenshot", "slide", "scan", "ocr", "visual")
    has_visual_cue = (att == "image") or any(vc in clean_prompt.lower() for vc in visual_cues)

    org_t0 = time.monotonic()
    raw_content = ""
    parsed: Optional[Dict[str, Any]] = None
    org_used = False
    task_type = ""
    steps: List[Dict[str, Any]] = []
    raw_workers: List[str] = []
    org_tools: List[str] = []

    try:
        warmup_custom_organizer()
        org_prompt = clean_prompt
        if att:
            org_prompt += f"\n[Attachment Type: {att}]"
        res = MODEL_MGR.run_worker(
            worker_type="organizer",
            prompt=org_prompt,
            system_prompt=ORGANIZER_SYSTEM_PROMPT,
            temperature=0.0,
            max_tokens=220,
        )
        raw_content = str(getattr(res, "content", "") or "")
        parsed = getattr(res, "structured_data", None) or _extract_organizer_json(raw_content)
        if getattr(res, "status", "") == "success":
            org_used = True
            if parsed:
                task_type = str(parsed.get("task_type") or "")
                raw_steps = parsed.get("plan") or parsed.get("steps") or []
                if isinstance(raw_steps, list):
                    for s in raw_steps:
                        if isinstance(s, dict):
                            w_raw = str(s.get("worker") or s.get("model") or "").lower().strip()
                            w_mapped = _WORKER_ROLE_MAP.get(w_raw)
                            if w_mapped:
                                raw_workers.append(w_mapped)
                            t_raw = str(s.get("tool") or "").strip()
                            if t_raw and t_raw not in org_tools:
                                org_tools.append(t_raw)
                            steps.append({
                                "step": s.get("step", len(steps) + 1),
                                "action": s.get("action") or s.get("description") or "",
                                "worker": w_raw or w_mapped or "general",
                                **({"tool": t_raw} if t_raw else {}),
                            })
                if not raw_workers and parsed.get("model"):
                    w = _WORKER_ROLE_MAP.get(str(parsed.get("model")).lower().strip())
                    if w:
                        raw_workers.append(w)
                for tl in (parsed.get("tools") or []):
                    tstr = str(tl).strip()
                    if tstr and tstr not in org_tools:
                        org_tools.append(tstr)
    except Exception:
        org_used = False

    org_ms = int((time.monotonic() - org_t0) * 1000)

    if att == "image":
        chosen_role = "vision"
    elif att in ("document", "spreadsheet", "database", "csv"):
        chosen_role = "document"
    elif att == "code":
        chosen_role = "coding"
    elif raw_workers:
        eligible = [w for w in raw_workers if (w != "vision" or has_visual_cue)]
        if raw_workers[0] == "vision" and has_visual_cue:
            chosen_role = "vision"
        elif raw_workers[0] == "vision" and not has_visual_cue:
            if "document" in eligible:
                chosen_role = "document"
            elif "coding" in eligible and _keyword_fallback_route(clean_prompt, attachment_type) == "coding":
                chosen_role = "coding"
            else:
                chosen_role = _keyword_fallback_route(clean_prompt, attachment_type)
        elif eligible:
            chosen_role = eligible[0]
        else:
            chosen_role = _keyword_fallback_route(clean_prompt, attachment_type)
    else:
        chosen_role = _keyword_fallback_route(clean_prompt, attachment_type)

    org_msg = ""
    if org_used:
        if parsed:
            org_msg = str(parsed.get("response") or parsed.get("message") or parsed.get("final_response") or "").strip()
        if not org_msg and raw_content and "{" in raw_content:
            pre_brace = raw_content.split("{", 1)[0].strip()
            if pre_brace and len(pre_brace) > 4:
                org_msg = pre_brace
    if not org_msg:
        role_label = {
            "general": "General Reasoning Specialist (Qwen3-Next-80B)",
            "coding": "Code & Python Analytics Specialist (Qwen2.5-Coder / Qwen3-Coder)",
            "vision": "Vision & Chart Inspector (Qwen-VL)",
            "document": "Document & Knowledge Specialist (Qwen3-Next / Llama-3.3)",
        }.get(chosen_role, f"{chosen_role.upper()} Specialist")
        org_msg = f"Analyzed request and routed execution plan to {role_label}."

    if not steps:
        steps = [
            {"step": 1, "action": "Classify intent & validate local policy boundaries", "worker": "organizer"},
            {"step": 2, "action": f"Execute local tools via {chosen_role} specialist", "worker": chosen_role},
            {"step": 3, "action": "Verify output & log SHA-256 audit entry", "worker": chosen_role},
        ]

    return {
        "route_role": chosen_role,
        "organizer_model": ORGANIZER_MODEL_LABEL if org_used else "keyword_fallback",
        "organizer_active": org_used,
        "organizer_task_type": task_type or f"workbench_{chosen_role}",
        "organizer_message": org_msg,
        "organizer_steps": steps[:6],
        "organizer_tools": org_tools[:7],
        "organizer_raw_workers": raw_workers,
        "organizer_latency_ms": org_ms,
        "organizer_plan": steps[:6],
    }


def classify_worker_route(
    prompt: str,
    attachment_type: Optional[str] = None,
    focused_machine_id: Optional[str] = None,
) -> str:
    return run_custom_organizer_router(
        prompt=prompt,
        attachment_type=attachment_type,
        focused_machine_id=focused_machine_id,
    )["route_role"]


def list_ollama_models() -> List[Dict[str, Any]]:
    try:
        res = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=3)
        if res.status_code != 200:
            return []
        raw_models = res.json().get("models", [])
    except Exception:
        return []

    rank_map = {name: i for i, name in enumerate(PREFERRED_DEFAULT_MODELS)}
    parsed: List[Dict[str, Any]] = []
    for item in raw_models:
        name = str(item.get("name", ""))
        details = item.get("details") or {}
        parsed.append({
            "name": name,
            "size_gb": round(float(item.get("size", 0)) / 1e9, 1),
            "parameter_size": details.get("parameter_size", ""),
            "quantization": details.get("quantization_level", ""),
            "family": details.get("family", ""),
            "context_window": get_model_context_window(name),
            "local": ":cloud" not in name,
        })
    parsed.sort(key=lambda m: (0 if m["local"] else 1, rank_map.get(m["name"], 99), -m["size_gb"]))
    return parsed


def select_routed_model(
    prompt: str = "",
    requested_model: Optional[str] = None,
    attachment_type: Optional[str] = None,
    focused_machine_id: Optional[str] = None,
    route_role_override: Optional[str] = None,
) -> Tuple[str, str, int]:
    route_role = route_role_override or classify_worker_route(
        prompt, attachment_type=attachment_type, focused_machine_id=focused_machine_id
    )
    models = list_ollama_models()
    available = {m["name"] for m in models if m.get("local", True)}

    if requested_model and requested_model in available:
        return route_role, requested_model, get_model_context_window(requested_model)

    for cand in ROUTE_MODEL_PREFERENCES.get(route_role, PREFERRED_DEFAULT_MODELS):
        if cand in available:
            return route_role, cand, get_model_context_window(cand)

    for pref in PREFERRED_DEFAULT_MODELS:
        if pref in available:
            return route_role, pref, get_model_context_window(pref)

    if models:
        mname = models[0]["name"]
        return route_role, mname, get_model_context_window(mname)

    fallback = ROUTE_MODEL_PREFERENCES.get(route_role, ["qwen3-next:80b"])[0]
    return route_role, fallback, get_model_context_window(fallback)


def select_default_model(requested_model: Optional[str] = None) -> str:
    _, model_name, _ = select_routed_model("", requested_model=requested_model)
    return model_name


# ---------------------------------------------------------------------------
# 7 Genuine Scratch-Built Agentic Tools (Ollama Function-Calling Schemas)
# ---------------------------------------------------------------------------

WORKBENCH_AGENT_TOOLS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "document_analyzer",
            "description": "Parse and analyze a local file (.pdf, .docx, .pptx, .txt, .md, .json, code) or inline text: extracts structure, headings, page/word metrics, entities, and keyword matches.",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_path": {"type": "string", "description": "Workspace relative file path (e.g. data/demo_showcase/...)"},
                    "text": {"type": "string", "description": "Raw text to analyze when file_path is omitted"},
                    "query": {"type": "string", "description": "Optional search keyword or clause to highlight"},
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "spreadsheet_analyzer",
            "description": "Inspect a local .csv, .tsv, or .xlsx spreadsheet to compute row count, columns, missing values, numeric min/max/avg/sum statistics, and sample rows.",
            "parameters": {
                "type": "object",
                "properties": {
                    "file_path": {"type": "string", "description": "Path to local CSV or XLSX file"},
                    "filter_text": {"type": "string", "description": "Optional keyword filter"},
                    "limit_rows": {"type": "integer", "description": "Max preview rows (default 12)"},
                },
                "required": ["file_path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "vision_inspector",
            "description": "Inspect a local image, chart, diagram, or screenshot (.png, .jpg, .webp) for dimensions, orientation, brightness, and visual structure.",
            "parameters": {
                "type": "object",
                "properties": {
                    "image_path": {"type": "string", "description": "Workspace image path"},
                    "diagram_type": {"type": "string", "description": "chart, diagram, screenshot, or general_image"},
                },
                "required": ["image_path"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "python_sandbox",
            "description": "Execute self-contained Python calculations, statistics, JSON/text transforms, or verification logic inside the air-gapped local sandbox.",
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {"type": "string", "description": "Python code that prints results clearly"},
                },
                "required": ["code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "knowledge_search",
            "description": "Search the local indexed knowledge base and uploaded documents with RBAC sensitivity filtering.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Keywords or topic"},
                    "top_k": {"type": "integer", "description": "Results count (default 3)"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "document_generator",
            "description": "Create downloadable Word reports (.docx), Excel workbooks (.xlsx), or PowerPoint decks (.pptx) inside data/artifacts/.",
            "parameters": {
                "type": "object",
                "properties": {
                    "artifact_format": {"type": "string", "description": "docx, xlsx, or pptx"},
                    "subject_ref": {"type": "string", "description": "Short reference slug"},
                    "data": {"type": "object", "description": "Title, summary, sections, or table rows"},
                },
                "required": ["artifact_format", "subject_ref"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "mail_assistant",
            "description": "Use the scratch local .eml mailbox: action='list' (inbox/drafts/sent), 'read' (by email_id), 'draft' (save draft), or 'send' (Grade 2+ internal dispatch with DLP).",
            "parameters": {
                "type": "object",
                "properties": {
                    "action": {"type": "string", "description": "list, read, draft, or send"},
                    "folder": {"type": "string", "description": "INBOX, DRAFTS, SENT, QUARANTINE, or ALL"},
                    "unread_only": {"type": "boolean"},
                    "email_id": {"type": "string"},
                    "to": {"type": "string"},
                    "subject": {"type": "string"},
                    "body": {"type": "string"},
                },
                "required": ["action"],
            },
        },
    },
]

# Backward-compatible symbol alias
CORPORATE_AGENT_TOOLS = WORKBENCH_AGENT_TOOLS
TOOL_NAMES = {t["function"]["name"] for t in WORKBENCH_AGENT_TOOLS}


def _check_security_precheck(
    tool_name: str,
    args: Dict[str, Any],
    user: Dict[str, Any],
    execution_mode: str,
) -> Optional[str]:
    """Run deterministic policy + sandbox safety checks before invoking a tool."""
    role = str(user.get("role", "GRADE_1")).upper()
    if tool_name in ("python_sandbox", "sandbox_exec"):
        code = str(args.get("code", "")).lower()
        if any(bad in code for bad in ("rm -rf", "shutil.rmtree", "os.remove", "subprocess", "socket.")):
            return "Sandbox execution cannot invoke host filesystem deletion or network primitives."

    if execution_mode.upper() == "AUTONOMOUS_FREE" and role in ("ADMIN", "GRADE_3"):
        return None

    policy_action = tool_name
    if tool_name == "mail_assistant":
        act = str(args.get("action") or "list").lower().strip()
        policy_action = "email_send" if act == "send" else "email_list"

    eval_res = POLICY.evaluate(
        user_id=user.get("user_id", "usr_unknown"),
        role=role,
        action=policy_action,
        resource=f"tool:{policy_action}",
        tool=policy_action,
    )
    if eval_res.decision != "ALLOW":
        return eval_res.reason
    return None


def _execute_tool(
    name: str,
    args: Dict[str, Any],
    user: Dict[str, Any],
    db_path: Path,
    execution_mode: str,
) -> Dict[str, Any]:
    """Execute one agentic tool call through the ToolGateway with policy & SHA-256 audit."""
    deny = _check_security_precheck(name, args, user, execution_mode)
    role = str(user.get("role", "GRADE_1")).upper()
    user_id = str(user.get("user_id", "usr_admin"))
    if deny:
        AUDIT.log_event(
            event_type="LLM_TOOL_DENIED",
            action=name,
            status="BLOCKED",
            user_id=user_id,
            role=role,
            resource=f"tool:{name}",
            decision="DENY",
            details={"args": args, "reason": deny},
        )
        return {"ok": False, "denied": True, "reason": deny}

    norm_args = dict(args or {})
    if name in ("python_sandbox", "sandbox_exec"):
        code = str(norm_args.get("code", "")).strip()
        if not code:
            return {"ok": False, "error": "Empty Python code."}
        try:
            tree = ast.parse(code)
            if tree.body and isinstance(tree.body[-1], ast.Expr):
                lines = code.splitlines()
                start_line = tree.body[-1].lineno - 1
                expr_src = "\n".join(lines[start_line:])
                if "print(" not in expr_src:
                    prefix = "\n".join(lines[:start_line])
                    code = (prefix + "\n" if prefix else "") + f"__res = ({expr_src})\nprint(__res)"
        except Exception:
            pass
        norm_args["code"] = code

    gw_res = TOOL_GATEWAY.execute_tool(
        tool_name=name,
        arguments=norm_args,
        user_id=user_id,
        role=role,
    )
    if gw_res.get("success"):
        out = gw_res.get("output") or {}
        if isinstance(out, dict):
            return {"ok": True, **out}
        return {"ok": True, "output": out}
    return {
        "ok": False,
        "denied": gw_res.get("decision") == "DENY",
        "reason": gw_res.get("error") or "Tool execution failed.",
    }


def _normalize_tool_name(raw_name: str) -> Optional[str]:
    if raw_name in TOOL_NAMES:
        return raw_name
    low = (raw_name or "").lower().strip()
    aliases = {
        "ocr": "document_analyzer",
        "file_read": "document_analyzer",
        "analyze_document": "document_analyzer",
        "doc_analyzer": "document_analyzer",
        "read_document": "document_analyzer",
        "spreadsheet_read": "spreadsheet_analyzer",
        "spreadsheet_analyze": "spreadsheet_analyzer",
        "parse_csv": "spreadsheet_analyzer",
        "vision_analyze": "vision_inspector",
        "analyze_image": "vision_inspector",
        "sandbox_exec": "python_sandbox",
        "run_python": "python_sandbox",
        "python": "python_sandbox",
        "rag_search": "knowledge_search",
        "doc_search": "knowledge_search",
        "search_knowledge": "knowledge_search",
        "doc_generate": "document_generator",
        "generate_doc": "document_generator",
        "email_list": "mail_assistant",
        "email_read": "mail_assistant",
        "email_compose_draft": "mail_assistant",
        "email_send": "mail_assistant",
        "mail": "mail_assistant",
    }
    if low in aliases:
        return aliases[low]
    if "doc" in low and ("analy" in low or "read" in low or "parse" in low or "pdf" in low):
        return "document_analyzer"
    if "sheet" in low or "csv" in low or "xlsx" in low or "excel" in low:
        return "spreadsheet_analyzer"
    if "vision" in low or "image" in low or "chart" in low:
        return "vision_inspector"
    if "python" in low or "sandbox" in low or "compute" in low:
        return "python_sandbox"
    if "rag" in low or "knowledge" in low or "search" in low:
        return "knowledge_search"
    if "gen" in low or "docx" in low or "pptx" in low or "report" in low:
        return "document_generator"
    if "mail" in low or "email" in low or "inbox" in low:
        return "mail_assistant"
    return None


def _extract_content_tool_calls(content: str) -> List[Dict[str, Any]]:
    text = (content or "").strip()
    if not text:
        return []
    candidates: List[str] = []
    for m in re.finditer(r"<tool_call>\s*(\{[\s\S]*?\}|\[[\s\S]*?\])\s*</tool_call>", text):
        candidates.append(m.group(1))
    for m in re.finditer(r"```(?:json)?\s*(\{[\s\S]*?\}|\[[\s\S]*?\])\s*```", text):
        candidates.append(m.group(1))
    if not candidates and (text.startswith("{") or text.startswith("[")):
        candidates.append(text)

    calls: List[Dict[str, Any]] = []
    for raw in candidates:
        try:
            obj = json.loads(raw)
        except Exception:
            continue
        items = obj if isinstance(obj, list) else (obj.get("tool_calls") if isinstance(obj, dict) and isinstance(obj.get("tool_calls"), list) else [obj])
        for it in items:
            if not isinstance(it, dict):
                continue
            fn = it.get("function") if isinstance(it.get("function"), dict) else it
            tname = _normalize_tool_name(str(fn.get("name", "")))
            if not tname:
                continue
            raw_args = fn.get("arguments") or fn.get("params") or fn.get("parameters") or {}
            if isinstance(raw_args, str):
                try:
                    raw_args = json.loads(raw_args)
                except Exception:
                    raw_args = {}
            calls.append({"name": tname, "arguments": raw_args if isinstance(raw_args, dict) else {}})
    return calls


def _build_workspace_snapshot() -> Dict[str, Any]:
    showcase_dir = GLOBAL_CONFIG.DATA_DIR / "demo_showcase"
    docs_dir = GLOBAL_CONFIG.DOCS_STORAGE_DIR
    files: List[str] = []
    for base in (showcase_dir, docs_dir):
        if base.exists():
            for p in sorted(base.iterdir()):
                if p.is_file():
                    try:
                        files.append(str(p.relative_to(GLOBAL_CONFIG.BASE_DIR)))
                    except Exception:
                        files.append(str(p))
    mail_sum = MAIL_ENGINE.get_summary()
    return {
        "local_datetime": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "available_workspace_files": files[:16],
        "mailbox_summary": mail_sum,
    }


def run_system_agent(
    prompt: str,
    user: Dict[str, Any],
    db_path: Path,
    model_name: Optional[str] = None,
    execution_mode: str = "POLICY_GUARDED",
    focused_machine_id: Optional[str] = None,
    history: Optional[List[Dict[str, str]]] = None,
    attachment_type: Optional[str] = None,
) -> Dict[str, Any]:
    """Run Organizer-500M -> Local Ollama Specialists with the 7 genuine scratch agentic tools."""
    t0 = time.monotonic()
    org_meta = run_custom_organizer_router(
        prompt=prompt,
        attachment_type=attachment_type,
        focused_machine_id=focused_machine_id,
    )
    route_role, chosen_model, ctx_window = select_routed_model(
        prompt=prompt,
        requested_model=model_name,
        attachment_type=attachment_type,
        focused_machine_id=focused_machine_id,
        route_role_override=org_meta["route_role"],
    )
    use_agent_tools = _needs_agent_tools(
        prompt,
        organizer_steps=org_meta.get("organizer_steps"),
        organizer_tools=org_meta.get("organizer_tools"),
    )

    if use_agent_tools:
        snap = _build_workspace_snapshot()
        step_strs = [f"{s.get('step', idx + 1)}. {s.get('action', '')}" for idx, s in enumerate(org_meta.get("organizer_steps") or [])]
        org_step_summary = f"\nOrganizer Plan ({org_meta['organizer_model']}): " + " -> ".join(step_strs) if step_strs else ""

        system_prompt = (
            f"You are Sovereign AI (Routed by {org_meta['organizer_model']} to {route_role.upper()} · {chosen_model} · {ctx_window // 1024}K Context), "
            "a clean local agentic assistant running 100% on-premise.\n"
            f"User: {user.get('full_name', 'User')} ({user.get('username', 'user')}) | Role: {user.get('role', 'ADMIN')} | Mode: {execution_mode}{org_step_summary}\n"
            f"Workspace Files & Mailbox:\n{json.dumps(snap)}\n\n"
            "RULES:\n"
            "1. Call your genuine local tools (`document_analyzer`, `spreadsheet_analyzer`, `vision_inspector`, `python_sandbox`, `knowledge_search`, `document_generator`, `mail_assistant`) whenever reading files, tables, images, running math/code, searching docs, generating deliverables, or checking/drafting local mail.\n"
            "2. Never fabricate tool results or file contents — inspect first with the tool.\n"
            "3. Match the user's language (English or crisp Hinglish) with structured Markdown."
        )
    else:
        system_prompt = (
            f"You are Sovereign AI (Routed by {org_meta['organizer_model']} to {route_role.upper()} · {chosen_model} · {ctx_window // 1024}K Context), "
            "a helpful local AI assistant running 100% on-premise via Ollama.\n"
            "Deliver clear, concise, accurate responses in Markdown, matching the user's language (English or natural Hinglish)."
        )

    messages: List[Dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for item in (history or [])[-12:]:
        r = item.get("role")
        c = item.get("content")
        if r in ("user", "assistant") and c:
            messages.append({"role": r, "content": str(c)})
    messages.append({"role": "user", "content": prompt})

    tool_trace: List[Dict[str, Any]] = []
    final_reply = ""
    any_denied = False
    deny_reason = ""
    max_turns = 5 if use_agent_tools else 1

    for _turn in range(max_turns):
        payload: Dict[str, Any] = {
            "model": chosen_model,
            "messages": messages,
            "stream": False,
            "keep_alive": "15m",
            "options": {
                "temperature": 0.2 if use_agent_tools else 0.35,
                "num_predict": 2048,
                "num_ctx": ctx_window,
            },
        }
        if use_agent_tools:
            payload["tools"] = WORKBENCH_AGENT_TOOLS

        try:
            resp = requests.post(f"{OLLAMA_BASE_URL}/api/chat", json=payload, timeout=180)
            if resp.status_code != 200:
                return {
                    "executed": False,
                    "denied": False,
                    "decision": "ERROR",
                    "human_reply": f"Local Ollama HTTP {resp.status_code}: {resp.text[:200]}",
                    "llm_engine": chosen_model,
                    "route_role": route_role,
                    "organizer_model": org_meta["organizer_model"],
                    "organizer_active": org_meta["organizer_active"],
                    "organizer_plan": org_meta,
                    "context_window": ctx_window,
                    "tool_trace": tool_trace,
                    "timing_ms": int((time.monotonic() - t0) * 1000),
                }
            data = resp.json()
        except Exception as exc:
            return {
                "executed": False,
                "denied": False,
                "decision": "ERROR",
                "human_reply": f"Could not reach local Ollama engine at {OLLAMA_BASE_URL}: {exc}",
                "llm_engine": chosen_model,
                "route_role": route_role,
                "organizer_model": org_meta["organizer_model"],
                "organizer_active": org_meta["organizer_active"],
                "organizer_plan": org_meta,
                "context_window": ctx_window,
                "tool_trace": tool_trace,
                "timing_ms": int((time.monotonic() - t0) * 1000),
            }

        msg = data.get("message") or {}
        raw_content = str(msg.get("content") or "").strip()
        content = re.sub(r"<think>[\s\S]*?</think>", "", raw_content).strip() or raw_content
        native_calls = msg.get("tool_calls") or []

        parsed_calls: List[Dict[str, Any]] = []
        if native_calls:
            for tc in native_calls:
                fn = tc.get("function") or {}
                tname = _normalize_tool_name(str(fn.get("name", "")))
                if tname:
                    raw_args = fn.get("arguments") or {}
                    if isinstance(raw_args, str):
                        try:
                            raw_args = json.loads(raw_args)
                        except Exception:
                            raw_args = {}
                    parsed_calls.append({"name": tname, "arguments": raw_args})
        else:
            parsed_calls = _extract_content_tool_calls(content) or _extract_content_tool_calls(raw_content)

        if not parsed_calls:
            final_reply = content
            break

        messages.append(msg if native_calls else {"role": "assistant", "content": content})

        for call in parsed_calls:
            tname = call["name"]
            targs = call["arguments"]
            res = _execute_tool(tname, targs, user, db_path, execution_mode)
            if res.get("denied"):
                any_denied = True
                deny_reason = str(res.get("reason", ""))
            tool_trace.append({
                "tool": tname,
                "arguments": targs,
                "ok": bool(res.get("ok")),
                "denied": bool(res.get("denied")),
                "result": res,
            })
            messages.append({
                "role": "tool",
                "tool_name": tname,
                "content": json.dumps(res, default=str)[:8000],
            })

    if not final_reply:
        if tool_trace:
            ok_steps = [f"{t['tool']} -> {'OK' if t['ok'] else 'BLOCKED'}" for t in tool_trace]
            final_reply = f"Executed via `{route_role}` (`{chosen_model}`): " + ", ".join(ok_steps)
        else:
            final_reply = "Request processed locally."

    any_ok = any(t["ok"] for t in tool_trace)
    return {
        "executed": any_ok,
        "denied": any_denied and not any_ok,
        "decision": "DENY" if (any_denied and not any_ok) else "ALLOW",
        "policy_reason": deny_reason or None,
        "action": tool_trace[-1]["tool"] if tool_trace else "CHAT",
        "updated_states": {},
        "human_reply": final_reply,
        "llm_engine": chosen_model,
        "route_role": route_role,
        "organizer_model": org_meta["organizer_model"],
        "organizer_active": org_meta["organizer_active"],
        "organizer_plan": org_meta,
        "context_window": ctx_window,
        "execution_mode": execution_mode,
        "tool_trace": tool_trace,
        "timing_ms": int((time.monotonic() - t0) * 1000),
    }
