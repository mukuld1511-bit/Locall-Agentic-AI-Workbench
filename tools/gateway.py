"""Tool Gateway Service for Sovereign AI Workbench.

Acts as the single deterministic execution boundary between the Organizer / LLM Specialists
and the 7 genuine scratch-built local tools:
1. document_analyzer   (.pdf, .docx, .pptx, .txt, .md, .json, code, raw text)
2. spreadsheet_analyzer (.csv, .tsv, .xlsx schema + numeric statistics)
3. vision_inspector     (.png, .jpg, .webp image telemetry & visual inspection)
4. python_sandbox       (isolated air-gapped Python analytics runner)
5. knowledge_search     (local RBAC-filtered RAG knowledge retrieval)
6. document_generator   (.docx, .xlsx, .pptx artifact creation)
7. mail_assistant       (local RFC-5322 .eml mailbox + Zero-Egress domain DLP)

Every invocation checks schemas, Policy Engine + RBAC permissions, and logs a SHA-256 audit event.
"""

import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from backend.app.audit.audit_service import AUDIT
from backend.app.database.db import DB
from backend.app.policy.policy_engine import POLICY
from tools.corporate.mail_engine import MAIL_ENGINE
from tools.documents.doc_analyzer import DOCUMENT_ANALYZER
from tools.documents.doc_generator import DOC_GENERATOR
from tools.file_tools.file_ops import safe_file_read, safe_file_write
from tools.registry import TOOL_REGISTRY, ToolDefinition
from tools.sandbox.sandbox_runner import SANDBOX
from tools.spreadsheets.spreadsheet_ops import SPREADSHEET_OPS
from tools.vision.vision_engine import VISION_ENGINE


class ToolGateway:
    def __init__(self):
        self.registry = TOOL_REGISTRY
        # Keep the public registry crisp (exact 7 genuine tools) while supporting internal workflow/test aliases
        self.registry._tools.clear()
        self._register_core_tools()

    def _register_core_tools(self) -> None:
        """Register the 7 core scratch-built agentic tools."""

        # 1. Multi-Format Document & Text Analyzer
        self.registry.register(
            ToolDefinition(
                name="document_analyzer",
                description=(
                    "Parse and analyze local documents (.pdf, .docx, .pptx, .xlsx, .csv, .txt, .md, .json, code) "
                    "or pasted text. Extracts structure, headings, page/word counts, emails/URLs/dates/numbers, and matching lines."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "file_path": {"type": "string", "description": "Workspace relative or authorized file path (optional if text supplied)"},
                        "text": {"type": "string", "description": "Raw text or snippet to analyze when file_path is omitted"},
                        "query": {"type": "string", "description": "Optional keyword/clause to search inside the document"},
                        "max_chars": {"type": "integer", "description": "Max extracted text length (default 8000)"},
                    },
                    "required": [],
                },
                output_schema={"type": "object", "properties": {"extracted_text": {"type": "string"}, "word_count": {"type": "integer"}}},
                required_permissions=["CHAT_INTERACT"],
                risk_level="LOW",
                audit_category="DOCUMENT_ANALYSIS",
                category="analysis",
                implementation=lambda file_path=None, text=None, query=None, max_chars=8000, **kw: DOCUMENT_ANALYZER.analyze(
                    file_path=file_path, text=text, query=query, max_chars=int(max_chars)
                ),
            )
        )

        # 2. Spreadsheet & Data Table Analyzer
        self.registry.register(
            ToolDefinition(
                name="spreadsheet_analyzer",
                description=(
                    "Inspect local .csv, .tsv, or .xlsx files to extract columns, row counts, missing values, "
                    "numeric column statistics (sum/avg/min/max), and filtered sample rows."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "file_path": {"type": "string", "description": "Path to .csv, .tsv, or .xlsx file inside workspace"},
                        "filter_text": {"type": "string", "description": "Optional keyword filter across rows"},
                        "limit_rows": {"type": "integer", "description": "Number of sample rows to return (default 12)"},
                    },
                    "required": ["file_path"],
                },
                output_schema={"type": "object", "properties": {"columns": {"type": "array"}, "numeric_stats": {"type": "object"}}},
                required_permissions=["SPREADSHEET_ANALYZE"],
                risk_level="LOW",
                audit_category="SPREADSHEET_ANALYSIS",
                category="data",
                implementation=lambda file_path, filter_text=None, limit_rows=12, **kw: SPREADSHEET_OPS.parse_sheet(
                    file_path=file_path, filter_text=filter_text, limit_rows=int(limit_rows)
                ),
            )
        )

        # 3. Vision & Image Inspector
        self.registry.register(
            ToolDefinition(
                name="vision_inspector",
                description=(
                    "Inspect local .png, .jpg, or .webp images, charts, screenshots, and scanned pages "
                    "to extract resolution, orientation, brightness, metadata, and layout cues on-premise."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "image_path": {"type": "string", "description": "Path to image file (.png/.jpg/.webp)"},
                        "diagram_type": {"type": "string", "description": "Optional visual label (e.g. chart, screenshot, diagram)"},
                    },
                    "required": ["image_path"],
                },
                output_schema={"type": "object", "properties": {"resolution": {"type": "string"}, "extracted_components": {"type": "array"}}},
                required_permissions=["VISION_ANALYZE"],
                risk_level="LOW",
                audit_category="VISION_INSPECTION",
                category="vision",
                implementation=lambda image_path, diagram_type="general_image", **kw: VISION_ENGINE.analyze_diagram(
                    image_path=image_path, diagram_type=diagram_type
                ),
            )
        )

        # 4. Isolated Python Analytics Sandbox
        self.registry.register(
            ToolDefinition(
                name="python_sandbox",
                description=(
                    "Run Python calculations, statistics, CSV/JSON transformations, or verification code "
                    "in an air-gapped local sandbox (requires Grade 2+ role)."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "code": {"type": "string", "description": "Self-contained Python script to run"},
                    },
                    "required": ["code"],
                },
                output_schema={"type": "object", "properties": {"stdout": {"type": "string"}, "exit_code": {"type": "integer"}}},
                required_permissions=["CODE_EXECUTE_SANDBOX"],
                risk_level="MEDIUM",
                audit_category="SANDBOX_EXECUTION",
                category="compute",
                timeout_seconds=15,
                implementation=lambda code, **kw: SANDBOX.execute_python(code),
            )
        )

        # 5. Local RAG Knowledge Search
        self.registry.register(
            ToolDefinition(
                name="knowledge_search",
                description=(
                    "Search the local indexed knowledge base and uploaded documents with RBAC sensitivity filtering."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Search query or topic"},
                        "top_k": {"type": "integer", "description": "Maximum passages to return (default 3)"},
                    },
                    "required": ["query"],
                },
                output_schema={"type": "object", "properties": {"results": {"type": "array"}}},
                required_permissions=["CHAT_INTERACT"],
                risk_level="LOW",
                audit_category="KNOWLEDGE_SEARCH",
                category="retrieval",
                implementation=self._exec_rag_search,
            )
        )

        # 6. Multi-Format Document Generator
        self.registry.register(
            ToolDefinition(
                name="document_generator",
                description=(
                    "Build downloadable local artifacts: Word reports (.docx), Excel workbooks (.xlsx), "
                    "or PowerPoint presentations (.pptx) stored in data/artifacts/."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "artifact_format": {"type": "string", "description": "docx, xlsx, or pptx"},
                        "subject_ref": {"type": "string", "description": "Short reference slug or report code"},
                        "data": {"type": "object", "description": "Content object with title, summary, sections, or rows"},
                    },
                    "required": ["artifact_format", "subject_ref"],
                },
                output_schema={"type": "object", "properties": {"file_path": {"type": "string"}, "sha256": {"type": "string"}}},
                required_permissions=["DOC_GENERATE_OFFICE"],
                risk_level="LOW",
                audit_category="DOCUMENT_GENERATION",
                category="creation",
                implementation=self._exec_doc_generate,
            )
        )

        # 7. Scratch Local Mail Assistant (.eml + DLP)
        self.registry.register(
            ToolDefinition(
                name="mail_assistant",
                description=(
                    "Manage the local scratch mailbox (.eml + DLP guard): action='list' (read inbox/sent/drafts), "
                    "'read' (open email_id), 'draft' (save draft), or 'send' (Grade 2+ internal dispatch with DLP)."
                ),
                input_schema={
                    "type": "object",
                    "properties": {
                        "action": {"type": "string", "description": "list, read, draft, or send (default list)"},
                        "folder": {"type": "string", "description": "INBOX, SENT, DRAFTS, QUARANTINE, or ALL (for list)"},
                        "unread_only": {"type": "boolean"},
                        "search_query": {"type": "string"},
                        "email_id": {"type": "string", "description": "Target email_id (for read)"},
                        "to": {"type": "string", "description": "Recipient address (for draft/send)"},
                        "subject": {"type": "string", "description": "Email subject (for draft/send)"},
                        "body": {"type": "string", "description": "Email body text (for draft/send)"},
                        "priority": {"type": "string", "description": "NORMAL, HIGH, or URGENT"},
                    },
                    "required": ["action"],
                },
                output_schema={"type": "object", "properties": {"ok": {"type": "boolean"}}},
                required_permissions=["MAIL_READ_DRAFT"],
                risk_level="LOW",
                audit_category="LOCAL_MAIL",
                category="communication",
                implementation=self._exec_mail_assistant,
            )
        )

    def _exec_doc_generate(
        self,
        artifact_format: str = "docx",
        subject_ref: str = "REPORT-01",
        data: Optional[Dict[str, Any]] = None,
        requester: str = "Workbench User",
        **kw,
    ) -> Dict[str, Any]:
        fmt = str(artifact_format).lower().strip()
        payload = data or kw.get("findings") or {}
        if "xlsx" in fmt or "excel" in fmt or "sheet" in fmt:
            return DOC_GENERATOR.generate_efficiency_xlsx(subject_ref, payload)
        if "pptx" in fmt or "slide" in fmt or "presentation" in fmt or "deck" in fmt:
            return DOC_GENERATOR.generate_presentation_pptx(subject_ref, payload)
        return DOC_GENERATOR.generate_approval_note_docx(subject_ref, payload, requester)

    def _exec_rag_search(self, query: str, top_k: int = 3, user_role: str = "GRADE_1", **kw) -> Dict[str, Any]:
        from rag.engine import RAG_ENGINE
        return RAG_ENGINE.search(query, role=user_role, top_k=int(top_k))

    def _exec_mail_assistant(
        self,
        action: str = "list",
        folder: str = "INBOX",
        unread_only: bool = False,
        search_query: Optional[str] = None,
        email_id: Optional[str] = None,
        to: Optional[str] = None,
        subject: Optional[str] = None,
        body: Optional[str] = None,
        cc: Optional[str] = None,
        reply_to_id: Optional[str] = None,
        priority: str = "NORMAL",
        requester: str = "admin",
        limit: int = 25,
        **kw,
    ) -> Dict[str, Any]:
        act = str(action or "list").lower().strip()
        if act == "list":
            return MAIL_ENGINE.list_emails(folder=folder, unread_only=bool(unread_only), search_query=search_query, limit=int(limit))
        if act == "read":
            if not email_id:
                return {"ok": False, "error": "email_id is required when action='read'."}
            return MAIL_ENGINE.read_email(email_id=email_id, mark_read=True)
        sender_addr = f"{requester}@apexcorp.local" if "@" not in str(requester) else str(requester)
        if act == "draft":
            if not to or not subject or not body:
                return {"ok": False, "error": "to, subject, and body are required when action='draft'."}
            return MAIL_ENGINE.compose_draft(
                to_addrs=to, subject=subject, body=body, sender=sender_addr, reply_to_id=reply_to_id, priority=priority
            )
        if act == "send":
            if not to or not subject or not body:
                return {"ok": False, "error": "to, subject, and body are required when action='send'."}
            return MAIL_ENGINE.send_email(
                to_addrs=to,
                subject=subject,
                body=body,
                cc_addrs=cc,
                reply_to_id=reply_to_id,
                priority=priority,
                sender=sender_addr,
                sender_name=str(requester),
            )
        return {"ok": False, "error": f"Unknown mail action '{act}'. Use list, read, draft, or send."}

    def _resolve_tool_and_args(
        self, tool_name: str, arguments: Dict[str, Any]
    ) -> tuple[Optional[ToolDefinition], str, str, Dict[str, Any]]:
        """Map legacy/workflow tool aliases onto the 7 core tools while preserving policy semantics."""
        direct = self.registry.get_tool(tool_name)
        args = dict(arguments or {})

        if direct:
            policy_tool = tool_name
            if tool_name == "mail_assistant":
                act = str(args.get("action") or "list").lower().strip()
                policy_tool = "email_send" if act == "send" else "email_list"
            return direct, tool_name, policy_tool, args

        alias_map = {
            "sandbox_exec": ("python_sandbox", "sandbox_exec", {}),
            "rag_search": ("knowledge_search", "rag_search", {}),
            "doc_search": ("knowledge_search", "doc_search", {}),
            "doc_generate": ("document_generator", "doc_generate", {}),
            "spreadsheet_read": ("spreadsheet_analyzer", "spreadsheet_read", {}),
            "vision_analyze": ("vision_inspector", "vision_analyze", {}),
            "ocr": ("document_analyzer", "ocr", {}),
            "file_read": ("document_analyzer", "file_read", {}),
            "email_list": ("mail_assistant", "email_list", {"action": "list"}),
            "email_read": ("mail_assistant", "email_read", {"action": "read"}),
            "email_compose_draft": ("mail_assistant", "email_compose_draft", {"action": "draft"}),
            "email_send": ("mail_assistant", "email_send", {"action": "send"}),
        }
        if tool_name in alias_map:
            canonical_name, policy_name, extra = alias_map[tool_name]
            merged = {**extra, **args}
            return self.registry.get_tool(canonical_name), canonical_name, policy_name, merged

        # Keep protected file_write gate for security tests without exposing it as an unconstrained chat tool
        if tool_name == "file_write":
            virtual_write = ToolDefinition(
                name="file_write",
                description="Write inside authorized data/artifacts directory.",
                input_schema={"type": "object", "properties": {"file_path": {"type": "string"}, "content": {"type": "string"}}, "required": ["file_path", "content"]},
                output_schema={"type": "object", "properties": {"success": {"type": "boolean"}}},
                required_permissions=["FILE_WRITE_WORKSPACE"],
                risk_level="MEDIUM",
                audit_category="FILE_SYSTEM",
                implementation=lambda file_path, content, **kw: safe_file_write(file_path, content),
            )
            return virtual_write, "file_write", "file_write", args

        return None, tool_name, tool_name, args

    def execute_tool(
        self,
        tool_name: str,
        arguments: Dict[str, Any],
        user_id: str,
        role: str,
        request_id: Optional[str] = None,
        data_sensitivity: str = "PUBLIC_INTERNAL",
    ) -> Dict[str, Any]:
        """Validate schema, enforce RBAC + Policy Engine, execute tool cleanly, and log SHA-256 audit."""
        tool, canonical_name, policy_tool, exec_args = self._resolve_tool_and_args(tool_name, arguments)
        if not tool:
            AUDIT.log_event(
                event_type="TOOL_NOT_FOUND",
                action=f"tool_exec:{tool_name}",
                status="FAILED",
                user_id=user_id,
                role=role,
                request_id=request_id,
                details={"error": f"Tool '{tool_name}' is not registered"},
            )
            return {"success": False, "error": f"Tool '{tool_name}' does not exist in registry."}

        for req in tool.input_schema.get("required", []):
            if req not in exec_args:
                return {"success": False, "error": f"Schema validation error: Missing required parameter '{req}'."}

        policy_eval = POLICY.evaluate(
            user_id=user_id,
            role=role,
            action=policy_tool,
            resource=f"tool:{policy_tool}",
            tool=policy_tool,
            data_sensitivity=data_sensitivity,
            request_id=request_id,
        )

        if policy_eval.decision != "ALLOW":
            AUDIT.log_event(
                event_type="TOOL_POLICY_BLOCKED",
                action=f"tool_exec:{tool_name}",
                status="BLOCKED",
                user_id=user_id,
                role=role,
                tool=canonical_name,
                decision=policy_eval.decision,
                request_id=request_id,
                details={"reason": policy_eval.reason, "risk_level": policy_eval.risk_level},
            )
            return {
                "success": False,
                "error": f"Policy Denied: {policy_eval.reason}",
                "decision": policy_eval.decision,
                "requires_approval": policy_eval.requires_human_approval,
            }

        start_time = time.time()
        try:
            kwargs = {**exec_args, "user_id": user_id, "user_role": role, "requester": user_id}
            result = tool.implementation(**kwargs) if tool.implementation else {"success": False, "error": "Tool implementation missing"}
            latency_ms = (time.time() - start_time) * 1000.0
            ok_flag = bool(result.get("ok", result.get("success", True)))

            AUDIT.log_event(
                event_type="TOOL_EXECUTED",
                action=f"tool_exec:{canonical_name}",
                status="SUCCESS" if ok_flag else "BLOCKED" if result.get("denied") else "FAILED",
                user_id=user_id,
                role=role,
                tool=canonical_name,
                request_id=request_id,
                details={"latency_ms": round(latency_ms, 2), "risk_level": tool.risk_level},
            )

            self._record_tool_call(
                request_id=request_id,
                user_id=user_id,
                role=role,
                tool_name=canonical_name,
                arguments=exec_args,
                status="SUCCESS" if ok_flag else "FAILED",
                output=result,
                duration_ms=latency_ms,
                risk_level=tool.risk_level,
            )

            return {
                "success": ok_flag,
                "tool_name": canonical_name,
                "output": result,
                "latency_ms": round(latency_ms, 2),
                "error": result.get("reason") or result.get("error") if not ok_flag else None,
            }
        except Exception as exc:
            latency_ms = (time.time() - start_time) * 1000.0
            AUDIT.log_event(
                event_type="TOOL_EXECUTION_ERROR",
                action=f"tool_exec:{canonical_name}",
                status="FAILED",
                user_id=user_id,
                role=role,
                tool=canonical_name,
                request_id=request_id,
                details={"error": str(exc), "latency_ms": round(latency_ms, 2)},
            )
            self._record_tool_call(
                request_id=request_id,
                user_id=user_id,
                role=role,
                tool_name=canonical_name,
                arguments=exec_args,
                status="FAILED",
                output=str(exc),
                duration_ms=latency_ms,
                risk_level=tool.risk_level,
            )
            return {"success": False, "error": f"Tool execution failed: {str(exc)}"}

    def _record_tool_call(
        self,
        request_id: Optional[str],
        user_id: str,
        role: str,
        tool_name: str,
        arguments: Dict[str, Any],
        status: str,
        output: Any,
        duration_ms: float,
        risk_level: str,
    ) -> None:
        try:
            call_id = f"call_{uuid.uuid4().hex[:10]}"
            now = datetime.now(timezone.utc).isoformat()
            with DB.get_connection() as conn:
                cursor = conn.cursor()
                cursor.execute(
                    """
                    INSERT INTO tool_calls (call_id, request_id, user_id, role, tool_name, arguments, status, output, duration_ms, risk_level, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        call_id,
                        request_id,
                        user_id,
                        role,
                        tool_name,
                        json.dumps(arguments, default=str),
                        status,
                        json.dumps(output, default=str) if isinstance(output, (dict, list)) else str(output)[:500],
                        duration_ms,
                        risk_level,
                        now,
                    ),
                )
                conn.commit()
        except Exception:
            pass


TOOL_GATEWAY = ToolGateway()
