"""FastAPI Routes for Sovereign AI Workbench Tools, Local Mail & Workspace Files."""

from __future__ import annotations

import base64
import re
from pathlib import Path
from typing import Any, Callable, Dict, Optional

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from backend.app.audit.audit_service import AUDIT
from backend.app.core.config import GLOBAL_CONFIG
from backend.app.core.llm_factory_agent import list_ollama_models, select_default_model
from backend.app.policy.policy_engine import POLICY
from tools.corporate.mail_engine import MAIL_ENGINE
from tools.gateway import TOOL_GATEWAY
from tools.registry import TOOL_REGISTRY


class ToolExecuteRequest(BaseModel):
    tool_name: str
    arguments: Dict[str, Any] = {}


class UploadAnalyzeRequest(BaseModel):
    filename: str = "document.txt"
    content_b64: Optional[str] = None
    text: Optional[str] = None
    query: str = ""


class MailSendRequest(BaseModel):
    to: str
    subject: str
    body: str
    cc: Optional[str] = None
    reply_to_id: Optional[str] = None
    draft_id: Optional[str] = None
    priority: str = "NORMAL"


class MailActionRequest(BaseModel):
    folder: Optional[str] = None
    is_read: Optional[bool] = None
    is_starred: Optional[bool] = None


def create_corporate_router(get_auth_user: Callable[[Request], Optional[Dict[str, Any]]]) -> APIRouter:
    r = APIRouter()

    @r.get("/api/llm/models")
    def get_local_llm_models():
        models = list_ollama_models()
        return {"default_model": select_default_model(), "models": models}

    @r.get("/api/workspace/files")
    def get_workspace_files(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        files = []
        for label, directory in (
            ("demo", GLOBAL_CONFIG.DATA_DIR / "demo_showcase"),
            ("uploads", GLOBAL_CONFIG.DATA_DIR / "uploads"),
            ("docs_storage", GLOBAL_CONFIG.DOCS_STORAGE_DIR),
            ("artifacts", GLOBAL_CONFIG.ARTIFACTS_DIR),
        ):
            if directory.exists():
                for p in sorted(directory.glob("*")):
                    if p.is_file():
                        rel = str(p.relative_to(GLOBAL_CONFIG.BASE_DIR))
                        files.append({
                            "name": p.name,
                            "folder": label,
                            "path": rel,
                            "ext": p.suffix.lower(),
                            "size_bytes": p.stat().st_size,
                        })
        return {"files": files}

    @r.get("/api/corporate/overview")
    def get_workbench_overview(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        mail_sum = MAIL_ENGINE.get_summary()
        artifacts_dir = GLOBAL_CONFIG.ARTIFACTS_DIR
        artifacts = [
            {"name": p.name, "size_bytes": p.stat().st_size}
            for p in sorted(artifacts_dir.glob("*"))
            if p.is_file()
        ]
        return {
            "user": user,
            "mail": mail_sum,
            "registered_tools_count": len(TOOL_REGISTRY.list_tools()),
            "artifacts_count": len(artifacts),
            "artifacts": artifacts[-12:],
        }

    # ─── 7-Tool Agentic Catalog, Direct Execution & Genuine File Upload Analyzer ──
    @r.get("/api/tools/catalog")
    def list_registered_tools(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        tools = TOOL_REGISTRY.list_tools()
        return {"tools": tools, "count": len(tools), "user_role": user["role"]}

    @r.post("/api/tools/execute")
    def run_registered_tool(req: ToolExecuteRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return TOOL_GATEWAY.execute_tool(
            tool_name=req.tool_name,
            arguments=req.arguments,
            user_id=user["user_id"],
            role=user["role"],
        )

    @r.post("/api/tools/upload-analyze")
    def upload_and_analyze_file(req: UploadAnalyzeRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        uploads_dir = GLOBAL_CONFIG.DATA_DIR / "uploads"
        uploads_dir.mkdir(parents=True, exist_ok=True)
        raw_name = Path(req.filename or "document.txt").name
        safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", raw_name) or "document.txt"
        target = (uploads_dir / safe_name).resolve()
        if req.content_b64:
            content_bytes = base64.b64decode(req.content_b64.split(",", 1)[-1])
        elif req.text is not None:
            content_bytes = req.text.encode("utf-8")
        else:
            return JSONResponse(status_code=400, content={"success": False, "error": "Supply content_b64 or text."})
        if len(content_bytes) > 25 * 1024 * 1024:
            return JSONResponse(status_code=413, content={"success": False, "error": "File exceeds 25 MB limit."})
        target.write_bytes(content_bytes)
        rel_path = str(target.relative_to(GLOBAL_CONFIG.BASE_DIR))

        ext = target.suffix.lower()
        if ext in (".csv", ".tsv", ".xlsx", ".xls"):
            tool_name = "spreadsheet_analyzer"
            args: Dict[str, Any] = {"file_path": rel_path}
        elif ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp"):
            tool_name = "vision_inspector"
            args = {"image_path": rel_path, "diagram_type": "uploaded_visual"}
        else:
            tool_name = "document_analyzer"
            args = {"file_path": rel_path, **({"query": req.query} if req.query.strip() else {})}

        res = TOOL_GATEWAY.execute_tool(
            tool_name=tool_name,
            arguments=args,
            user_id=user["user_id"],
            role=user["role"],
        )
        return {**res, "uploaded_path": rel_path, "dispatched_tool": tool_name}

    # ─── Scratch-Built Local Mail APIs (.eml + DLP) ────────
    @r.get("/api/mail/list")
    def api_list_emails(
        folder: str = "INBOX",
        unread_only: bool = False,
        q: Optional[str] = None,
        limit: int = 30,
        request: Request = None,
    ):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return MAIL_ENGINE.list_emails(folder=folder, unread_only=unread_only, search_query=q, limit=limit)

    @r.get("/api/mail/{email_id}")
    def api_read_email(email_id: str, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return MAIL_ENGINE.read_email(email_id=email_id, mark_read=True)

    @r.post("/api/mail/draft")
    def api_draft_email(req: MailSendRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return MAIL_ENGINE.compose_draft(
            to_addrs=req.to,
            subject=req.subject,
            body=req.body,
            sender=f"{user['username']}@workspace.local",
            sender_name=user["full_name"],
            reply_to_id=req.reply_to_id,
            priority=req.priority,
        )

    @r.post("/api/mail/send")
    def api_send_email(req: MailSendRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        eval_res = POLICY.evaluate(
            user_id=user["user_id"],
            role=user["role"],
            action="email_send",
            resource=f"mail:{req.to}",
            tool="email_send",
        )
        if eval_res.decision != "ALLOW":
            return JSONResponse(status_code=403, content={"ok": False, "denied": True, "error": eval_res.reason})

        res = MAIL_ENGINE.send_email(
            to_addrs=req.to,
            subject=req.subject,
            body=req.body,
            cc_addrs=req.cc,
            reply_to_id=req.reply_to_id,
            draft_id=req.draft_id,
            priority=req.priority,
            sender=f"{user['username']}@workspace.local",
            sender_name=user["full_name"],
        )
        AUDIT.log_event(
            event_type="LOCAL_MAIL_UI_SEND",
            action="email_send",
            status="SUCCESS" if res.get("ok") else "BLOCKED",
            user_id=user["user_id"],
            role=user["role"],
            resource=f"mail:{res.get('email_id', 'quarantine')}",
            decision="ALLOW" if res.get("ok") else "DENY",
            details={"to": req.to, "subject": req.subject},
        )
        if res.get("denied"):
            return JSONResponse(status_code=403, content=res)
        return res

    @r.post("/api/mail/{email_id}/action")
    def api_email_action(email_id: str, req: MailActionRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return MAIL_ENGINE.update_email(
            email_id=email_id,
            folder=req.folder,
            is_read=req.is_read,
            is_starred=req.is_starred,
        )

    # ─── Generated Artifacts ───────────────────────────────
    @r.get("/api/artifacts/list")
    def api_list_artifacts():
        art_dir = GLOBAL_CONFIG.ARTIFACTS_DIR
        files = [
            {"filename": p.name, "size_bytes": p.stat().st_size, "path": str(p)}
            for p in sorted(art_dir.glob("*"))
            if p.is_file()
        ]
        return {"artifacts": files}

    @r.get("/api/artifacts/download/{filename}")
    def api_download_artifact(filename: str):
        safe_name = Path(filename).name
        target = (GLOBAL_CONFIG.ARTIFACTS_DIR / safe_name).resolve()
        if not target.exists() or target.parent != GLOBAL_CONFIG.ARTIFACTS_DIR.resolve():
            return JSONResponse(status_code=404, content={"error": "Artifact not found."})
        return FileResponse(str(target), filename=safe_name)

    return r
