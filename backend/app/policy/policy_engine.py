"""Centralized Policy Engine for Sovereign Corporate Operations.

Principle:
- DEFAULT = DENY. No action is permitted unless an explicit policy grants it.
- FAIL-CLOSED: Any evaluation failure or ambiguity results in immediate DENY.
- THE LLM IS NEVER THE FINAL SECURITY AUTHORITY.
- Evaluates:
    * User Identity & Role
    * Requested Action & Tool
    * Target Resource & Data Sensitivity
    * Operation Risk Level (LOW, MEDIUM, HIGH, CRITICAL)
    * Air-Gapped Zero-Egress & DLP Constraints
- Returns:
    * ALLOW
    * DENY
    * APPROVAL_REQUIRED
"""

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from backend.app.core.config import GLOBAL_CONFIG
from backend.app.database.db import DB
from backend.app.rbac.rbac_service import RBAC
from backend.app.audit.audit_service import AUDIT


@dataclass
class PolicyEvaluationResult:
    decision: str  # ALLOW, DENY, APPROVAL_REQUIRED
    reason: str
    risk_level: str
    policy_id: Optional[str] = None
    requires_human_approval: bool = False


class PolicyEngine:
    def __init__(self):
        self.db = DB
        self.seed_core_policies()

    def seed_core_policies(self) -> None:
        """Seeds explicit enterprise policies into database."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            
            # Policy 1: Block all raw database deletion or modification by LLM or standard roles
            cursor.execute(
                """
                INSERT OR IGNORE INTO policies (policy_id, name, role, action, resource, decision, conditions, created_at)
                VALUES ('POL_BLOCK_DB_DELETE', 'Block Database Deletion', '*', 'database_delete', '*', 'DENY', '{"reason": "Direct DB deletion is strictly prohibited"}', datetime('now'))
                """
            )

            # Policy 2: Block external export in air-gapped mode
            cursor.execute(
                """
                INSERT OR IGNORE INTO policies (policy_id, name, role, action, resource, decision, conditions, created_at)
                VALUES ('POL_BLOCK_EXTERNAL_EXPORT', 'Zero-Egress Enforcement', '*', 'external_export', '*', 'DENY', '{"reason": "Air-gapped mode forbids outbound network transmissions"}', datetime('now'))
                """
            )

            # Policy 3: Allow Grade 1 reading public corporate policies and drafts
            cursor.execute(
                """
                INSERT OR IGNORE INTO policies (policy_id, name, role, action, resource, decision, conditions, created_at)
                VALUES ('POL_GRADE1_READ', 'Grade 1 Corporate Reading', 'GRADE_1', 'doc_search', 'classification:PUBLIC_INTERNAL', 'ALLOW', NULL, datetime('now'))
                """
            )

            # Policy 4: Allow Grade 2 and 3 analytics sandbox execution
            cursor.execute(
                """
                INSERT OR IGNORE INTO policies (policy_id, name, role, action, resource, decision, conditions, created_at)
                VALUES ('POL_SANDBOX_EXEC', 'Sandboxed Analytics Execution', 'GRADE_2,GRADE_3', 'sandbox_exec', 'sandbox:python', 'ALLOW', '{"max_timeout_sec": 10}', datetime('now'))
                """
            )

            # Policy 5: Executive override / high-value approval requires Admin or VP review
            cursor.execute(
                """
                INSERT OR REPLACE INTO policies (policy_id, name, role, action, resource, decision, conditions, created_at)
                VALUES ('POL_PARAM_OVERRIDE', 'Executive Override & Capex Approval', 'GRADE_3', 'parameter_override', 'corporate:*', 'APPROVAL_REQUIRED', '{"min_reviewer_role": "ADMIN"}', datetime('now'))
                """
            )
            
            conn.commit()

    def evaluate(
        self,
        user_id: str,
        role: str,
        action: str,
        resource: str,
        tool: Optional[str] = None,
        data_sensitivity: str = "PUBLIC_INTERNAL",
        request_id: Optional[str] = None,
    ) -> PolicyEvaluationResult:
        """Central authorization evaluation. Evaluates Default-Deny, RBAC, and risk level."""
        role_upper = role.upper()

        # Fail-closed guard: unknown role
        if role_upper not in ["GRADE_1", "GRADE_2", "GRADE_3", "ADMIN"]:
            self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "CRITICAL", "Unknown or unauthorized role", request_id)
            return PolicyEvaluationResult("DENY", "Unknown or unauthorized role", "CRITICAL")

        # 1. Absolute Sovereign Prohibition: External Network Egress
        if action in ["external_export", "upload_cloud", "network_send", "curl", "wget"] or tool in ["external_request", "cloud_api"]:
            self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "CRITICAL", "Air-gapped zero-egress violation", request_id)
            return PolicyEvaluationResult("DENY", "Operation denied: Air-gapped zero-egress policy forbids external network egress.", "CRITICAL")

        # 2. Absolute Prohibition: Arbitrary Destructive Host Operations
        if action in ["database_delete", "drop_table", "rm_rf", "system_reboot", "shell_exec_host"]:
            self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "CRITICAL", "Privileged destructive operation prohibited", request_id)
            return PolicyEvaluationResult("DENY", f"Operation '{action}' is strictly prohibited on production infrastructure.", "CRITICAL")

        # 3. Data Sensitivity vs Role Mapping
        # Sensitivity hierarchy: PUBLIC_INTERNAL < ROLE_RESTRICTED < CONFIDENTIAL < HIGHLY_CONFIDENTIAL
        sensitivity_upper = data_sensitivity.upper()
        if sensitivity_upper == "HIGHLY_CONFIDENTIAL":
            if role_upper != "GRADE_3" and role_upper != "ADMIN":
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "HIGH", "Insufficient role for HIGHLY_CONFIDENTIAL data", request_id)
                return PolicyEvaluationResult("DENY", "Access Denied: HIGHLY_CONFIDENTIAL materials require Grade 3 clearance.", "HIGH")
            # For Grade 3, accessing highly confidential data requires approval
            if action in ["download", "export_artifact", "parameter_override", "executive_override"]:
                self._log_audit(user_id, role_upper, action, resource, tool, "APPROVAL_REQUIRED", "HIGH", "High-consequence operation on HIGHLY_CONFIDENTIAL resource", request_id)
                return PolicyEvaluationResult("APPROVAL_REQUIRED", "High-consequence operation requires Executive Director / CISO approval.", "HIGH", requires_human_approval=True)

        elif sensitivity_upper == "CONFIDENTIAL":
            if role_upper not in ["GRADE_3", "ADMIN"]:
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "HIGH", "Insufficient role for CONFIDENTIAL data", request_id)
                return PolicyEvaluationResult("DENY", "Access Denied: CONFIDENTIAL materials require Grade 3 clearance.", "HIGH")

        elif sensitivity_upper == "ROLE_RESTRICTED":
            if role_upper not in ["GRADE_2", "GRADE_3", "ADMIN"]:
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Insufficient role for ROLE_RESTRICTED data", request_id)
                return PolicyEvaluationResult("DENY", "Access Denied: ROLE_RESTRICTED documents require Grade 2 or higher clearance.", "MEDIUM")

        # 4. Tool & Action Permission Checks
        if tool in ("sandbox_exec", "python_sandbox"):
            if not RBAC.has_permission(role_upper, "CODE_EXECUTE_SANDBOX"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks CODE_EXECUTE_SANDBOX permission", request_id)
                return PolicyEvaluationResult("DENY", f"Role '{role_upper}' lacks permission to execute code in sandbox.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Sandboxed execution permitted for role.", "MEDIUM")

        if tool in ("doc_generate", "document_generator"):
            if not RBAC.has_permission(role_upper, "DOC_GENERATE_OFFICE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks DOC_GENERATE_OFFICE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Role '{role_upper}' cannot generate formal office deliverables.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Deliverable generation permitted.", "MEDIUM")

        if tool in ("spreadsheet_read", "spreadsheet_analyze", "spreadsheet_analyzer"):
            if not RBAC.has_permission(role_upper, "SPREADSHEET_ANALYZE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks SPREADSHEET_ANALYZE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Role '{role_upper}' cannot analyze spreadsheet records.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Spreadsheet analysis permitted.", "MEDIUM")

        if tool in ("vision_analyze", "vision_inspector", "ocr", "document_analyzer"):
            # Vision and Document Analysis are permitted locally
            return PolicyEvaluationResult("ALLOW", "Local document/vision inspection permitted.", "LOW")

        if tool in ("rag_search", "doc_search", "knowledge_search", "file_read") or action in ("rag_search", "doc_search", "knowledge_search", "file_read"):
            return PolicyEvaluationResult("ALLOW", "Local document query permitted under sensitivity constraints.", "LOW")

        if tool == "terminal_run" or action == "terminal_run":
            if not RBAC.has_permission(role_upper, "TERMINAL_EXECUTE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "HIGH", "Role lacks TERMINAL_EXECUTE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot execute terminal commands. Restricted to Grade 2 or higher.", "HIGH")
            return PolicyEvaluationResult("ALLOW", "Terminal execution permitted under safety policies.", "MEDIUM")

        if tool == "file_write" or action == "file_write":
            if not RBAC.has_permission(role_upper, "FILE_WRITE_WORKSPACE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks FILE_WRITE_WORKSPACE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot modify files. Grade 1 Associate is read-only.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Workspace file write permitted.", "MEDIUM")

        if tool == "file_create" or action == "file_create":
            if not RBAC.has_permission(role_upper, "FILE_CREATE_WORKSPACE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks FILE_CREATE_WORKSPACE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot create new files. Requires Grade 2 or higher.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Workspace file creation permitted.", "MEDIUM")

        if tool == "file_delete" or action == "file_delete":
            if not RBAC.has_permission(role_upper, "FILE_DELETE_WORKSPACE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "HIGH", "Role lacks FILE_DELETE_WORKSPACE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: File deletion requires Grade 3 (Executive Director) or ADMIN clearance.", "HIGH")
            return PolicyEvaluationResult("ALLOW", "File deletion authorized.", "HIGH")

        if tool in ["email_list", "email_read", "email_compose_draft"]:
            if not RBAC.has_permission(role_upper, "MAIL_READ_DRAFT"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "LOW", "Role lacks MAIL_READ_DRAFT permission", request_id)
                return PolicyEvaluationResult("DENY", f"Role '{role_upper}' lacks permission to access corporate mail.", "LOW")
            return PolicyEvaluationResult("ALLOW", "Corporate mailbox read/draft permitted.", "LOW")

        if tool == "email_send":
            if not RBAC.has_permission(role_upper, "MAIL_SEND_INTERNAL"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks MAIL_SEND_INTERNAL permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot dispatch emails (read/draft only). Requires GRADE_2 or higher.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Corporate internal mail dispatch permitted (subject to DLP).", "MEDIUM")

        if tool in ["calendar_list", "calendar_find_slots", "task_list", "directory_search"]:
            return PolicyEvaluationResult("ALLOW", "Corporate workspace read permitted.", "LOW")

        if tool == "calendar_schedule":
            if not RBAC.has_permission(role_upper, "CALENDAR_MANAGE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks CALENDAR_MANAGE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot book meetings. Requires GRADE_2 or higher.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Calendar meeting scheduling permitted.", "MEDIUM")

        if tool in ["task_create", "task_update", "submit_expense"]:
            if not RBAC.has_permission(role_upper, "TASK_MANAGE"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks TASK_MANAGE permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot modify tasks or expenses. Requires GRADE_2 or higher.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Corporate task/expense workflow permitted.", "MEDIUM")

        if tool in ["db_query", "query_corporate_db"] or action == "db_query":
            if not RBAC.has_permission(role_upper, "DB_EXECUTE_QUERY"):
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Role lacks DB_EXECUTE_QUERY permission", request_id)
                return PolicyEvaluationResult("DENY", f"Access Denied: Role '{role_upper}' cannot execute SQL analytics on corporate database.", "MEDIUM")
            return PolicyEvaluationResult("ALLOW", "Corporate database query permitted in read-only mode.", "LOW")

        # 5. Standard Chat Interaction
        if action == "chat":
            return PolicyEvaluationResult("ALLOW", "Local chat permitted.", "LOW")

        # 6. Admin Actions
        if action.startswith("admin_") or action in ["create_employee", "employee_manage"]:
            if role_upper != "ADMIN":
                self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "CRITICAL", "Administrative privilege escalation attempt blocked", request_id)
                return PolicyEvaluationResult("DENY", "Access Denied: Administrative operations require ADMIN role.", "CRITICAL")
            return PolicyEvaluationResult("ALLOW", "Administrative operation authorized.", "CRITICAL")

        # 7. DEFAULT DENY
        self._log_audit(user_id, role_upper, action, resource, tool, "DENY", "MEDIUM", "Default-deny triggered (no explicit allow rule)", request_id)
        return PolicyEvaluationResult("DENY", "Operation denied by default: No explicit authorization rule matches request.", "MEDIUM")

    def _log_audit(self, user_id: str, role: str, action: str, resource: str, tool: Optional[str], decision: str, risk: str, reason: str, request_id: Optional[str]) -> None:
        AUDIT.log_event(
            event_type="POLICY_DECISION",
            action=action,
            status="SUCCESS" if decision == "ALLOW" else "BLOCKED",
            user_id=user_id,
            role=role,
            resource=resource,
            tool=tool,
            decision=decision,
            request_id=request_id,
            details={"risk_level": risk, "reason": reason},
        )

    def create_approval_request(self, request_id: str, user_id: str, action: str, resource: str, reason: str) -> str:
        """Creates an approval request in the database and records audit trail."""
        import uuid
        approval_id = f"appr_{uuid.uuid4().hex[:8]}"
        now = datetime.now(timezone.utc).isoformat()
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO approvals (approval_id, request_id, user_id, action, resource, reason, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
                """,
                (approval_id, request_id, user_id, action, resource, reason, now),
            )
            conn.commit()

        AUDIT.log_event(
            event_type="APPROVAL_REQUESTED",
            action=action,
            status="PENDING",
            user_id=user_id,
            resource=resource,
            request_id=request_id,
            details={"approval_id": approval_id, "reason": reason},
        )
        return approval_id

    def review_approval(self, approval_id: str, reviewer_id: str, reviewer_role: str, decision: str, comment: str = "") -> Dict[str, Any]:
        """Authorized human reviews (APPROVE / REJECT) a pending high-risk approval."""
        decision_upper = decision.upper()
        if decision_upper not in ["APPROVE", "REJECT", "APPROVED", "REJECTED"]:
            return {"success": False, "error": "Decision must be APPROVE or REJECT."}

        # RBAC validation: Reviewing requires ADMIN or GRADE_3
        if reviewer_role.upper() not in ["ADMIN", "GRADE_3"]:
            return {"success": False, "error": "Insufficient privileges to review approval requests."}

        final_status = "APPROVED" if decision_upper in ["APPROVE", "APPROVED"] else "REJECTED"
        now = datetime.now(timezone.utc).isoformat()

        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM approvals WHERE approval_id = ?", (approval_id,))
            req = cursor.fetchone()
            if not req:
                return {"success": False, "error": "Approval request not found."}
            if req["status"] != "PENDING":
                return {"success": False, "error": f"Approval request already finalized as {req['status']}."}

            cursor.execute(
                """
                UPDATE approvals SET status = ?, reviewer_id = ?, decision_timestamp = ?
                WHERE approval_id = ?
                """,
                (final_status, reviewer_id, now, approval_id),
            )
            conn.commit()

        audit_event = "APPROVAL_APPROVED" if final_status == "APPROVED" else "APPROVAL_REJECTED"
        AUDIT.log_event(
            event_type=audit_event,
            action=req["action"],
            status=final_status,
            user_id=reviewer_id,
            role=reviewer_role,
            resource=req["resource"],
            request_id=req["request_id"],
            details={"approval_id": approval_id, "comment": comment, "original_requester": req["user_id"]},
        )

        return {"success": True, "approval_id": approval_id, "status": final_status, "reviewer_id": reviewer_id}

    def get_pending_approvals(self) -> List[Dict[str, Any]]:
        """Returns all pending human approvals for administrators/superintendents."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM approvals WHERE status = 'PENDING' ORDER BY created_at DESC")
            rows = cursor.fetchall()
            return [dict(r) for r in rows]

    def get_approval_by_request_id(self, request_id: str) -> Optional[Dict[str, Any]]:
        """Finds approval request associated with a specific request_id."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM approvals WHERE request_id = ? ORDER BY created_at DESC LIMIT 1", (request_id,))
            row = cursor.fetchone()
            return dict(row) if row else None


POLICY = PolicyEngine()
