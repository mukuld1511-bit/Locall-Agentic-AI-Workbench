"""Role-Based Access Control (RBAC) Service for Sovereign Corporate Operations.

Enforces server-side authorization mapped to enterprise corporate roles:
- GRADE_1: Corporate Associate / Analyst (Read-only internal docs, inbox read & drafts)
- GRADE_2: Department Manager / Lead (Send internal mail, schedule meetings, create tasks, SQL & Python analytics)
- GRADE_3: VP / Executive Director (High-value approvals, confidential board briefs, privileged workflows)
- ADMIN: CISO / System Administrator (User, policy, model, and audit governance)
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Set
from backend.app.database.db import DB


class OperationalShift(str, Enum):
    DAY_SHIFT = "DAY_SHIFT"
    NIGHT_SHIFT = "NIGHT_SHIFT"
    MAINTENANCE_WINDOW = "MAINTENANCE_WINDOW"


class PhysicalZone(str, Enum):
    CONTROL_ROOM = "CONTROL_ROOM"
    HAZARDOUS_ZONE = "HAZARDOUS_ZONE"
    REMOTE_OFFICE = "REMOTE_OFFICE"
    OUTSIDE_PLANT = "OUTSIDE_PLANT"


@dataclass
class PermissionConstraint:
    allowed_shifts: Set[OperationalShift] = field(
        default_factory=lambda: {OperationalShift.DAY_SHIFT, OperationalShift.NIGHT_SHIFT, OperationalShift.MAINTENANCE_WINDOW}
    )
    allowed_zones: Set[PhysicalZone] = field(
        default_factory=lambda: {PhysicalZone.CONTROL_ROOM, PhysicalZone.HAZARDOUS_ZONE, PhysicalZone.REMOTE_OFFICE}
    )
    requires_quorum: bool = False
    quorum_size: int = 1


PERMISSIONS_CATALOGUE = [
    # Low-Risk Permissions
    {"id": "CHAT_INTERACT", "name": "Basic AI Chat Interaction", "risk": "LOW", "desc": "Chat with Organizer and General corporate worker"},
    {"id": "DOC_SEARCH_PUBLIC", "name": "Search Public Corporate Docs", "risk": "LOW", "desc": "Access and query internal corporate policies & directory"},
    {"id": "DOC_SUMMARIZE", "name": "Document Summarization", "risk": "LOW", "desc": "Summarize corporate briefs, meetings, and records"},
    {"id": "REPORT_READ", "name": "Read Corporate Reports", "risk": "LOW", "desc": "View generated executive notes and financial summaries"},
    {"id": "FILE_READ_WORKSPACE", "name": "Read Workspace Files", "risk": "LOW", "desc": "Inspect authorized reports and artifacts in workspace"},
    {"id": "MAIL_READ_DRAFT", "name": "Read Inbox & Compose Drafts", "risk": "LOW", "desc": "Read corporate mailbox messages and save drafts"},

    # Medium-Risk Permissions
    {"id": "MAIL_SEND_INTERNAL", "name": "Send Internal Corporate Emails", "risk": "MEDIUM", "desc": "Dispatch internal @apexcorp.local emails with DLP checking"},
    {"id": "CALENDAR_MANAGE", "name": "Manage Corporate Calendar & Invites", "risk": "MEDIUM", "desc": "Schedule meetings and issue .ics invites"},
    {"id": "TASK_MANAGE", "name": "Create & Update Corporate Tasks", "risk": "MEDIUM", "desc": "Create tickets and submit standard expense claims"},
    {"id": "CODE_EXECUTE_SANDBOX", "name": "Execute Code in Sandbox", "risk": "MEDIUM", "desc": "Run financial and quantitative calculations in isolated sandbox"},
    {"id": "SPREADSHEET_ANALYZE", "name": "Spreadsheet Processing", "risk": "MEDIUM", "desc": "Process and analyze corporate budget and variance spreadsheets"},
    {"id": "DOC_GENERATE_OFFICE", "name": "Generate Word/Excel/PPT Deliverables", "risk": "MEDIUM", "desc": "Produce executive memos, financial sheets, and board decks"},
    {"id": "VISION_PID_ANALYZE", "name": "Chart & Document Vision Inspection", "risk": "MEDIUM", "desc": "Inspect charts, org diagrams, invoices, and scanned docs"},
    {"id": "DOC_SEARCH_RESTRICTED", "name": "Search Restricted Policies", "risk": "MEDIUM", "desc": "Access department-restricted DLP & governance docs"},
    {"id": "FILE_WRITE_WORKSPACE", "name": "Modify Workspace Files", "risk": "MEDIUM", "desc": "Edit and save deliverables in workspace"},
    {"id": "FILE_CREATE_WORKSPACE", "name": "Create Workspace Files", "risk": "MEDIUM", "desc": "Create new files and artifacts in workspace"},
    {"id": "TERMINAL_EXECUTE", "name": "Execute Safe Terminal Commands", "risk": "MEDIUM", "desc": "Run controlled workspace diagnostic commands"},
    {"id": "DB_EXECUTE_QUERY", "name": "Execute SQL Queries on Corporate DB", "risk": "MEDIUM", "desc": "Run read-only analytical SELECT queries on corporate tables"},

    # High-Risk Permissions
    {"id": "FILE_DELETE_WORKSPACE", "name": "Delete Workspace Files", "risk": "HIGH", "desc": "Permanently delete files or artifacts in workspace"},
    {"id": "PRIVILEGED_WORKFLOW", "name": "Execute Executive Compliance Workflows", "risk": "HIGH", "desc": "Run M&A governance or high-consequence financial sign-off workflows"},
    {"id": "DOC_SEARCH_CONFIDENTIAL", "name": "Access Confidential Board Documents", "risk": "HIGH", "desc": "Read confidential SOC2 & executive briefings"},
    {"id": "EQUIPMENT_OVERRIDE_SIM", "name": "Executive Limit Override / Sign-Off", "risk": "HIGH", "desc": "Authorize high-value approvals & financial capex overrides"},
    {"id": "FINANCE_APPROVE", "name": "Approve High-Value Expenses & Requisitions", "risk": "HIGH", "desc": "Sign off expenses > $5,000 and vendor contract exceptions"},

    # Critical / Admin Permissions
    {"id": "ADMIN_USER_MANAGE", "name": "User Account Management", "risk": "CRITICAL", "desc": "Create, lock, or modify corporate employee accounts"},
    {"id": "ADMIN_POLICY_MANAGE", "name": "Policy Engine Administration", "risk": "CRITICAL", "desc": "Update authorization, DLP, and default-deny policies"},
    {"id": "ADMIN_MODEL_MANAGE", "name": "Model Registry Administration", "risk": "CRITICAL", "desc": "Register, swap, and configure local open-weight LLMs"},
    {"id": "ADMIN_AUDIT_INSPECT", "name": "Audit Trail Inspection", "risk": "CRITICAL", "desc": "Inspect and verify tamper-evident SHA-256 audit chains"},
]

DEFAULT_ROLE_MAPPINGS: Dict[str, List[str]] = {
    "GRADE_1": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
        "MAIL_READ_DRAFT",
    ],
    "GRADE_2": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
        "MAIL_READ_DRAFT",
        "MAIL_SEND_INTERNAL",
        "CALENDAR_MANAGE",
        "TASK_MANAGE",
        "CODE_EXECUTE_SANDBOX",
        "SPREADSHEET_ANALYZE",
        "DOC_GENERATE_OFFICE",
        "VISION_PID_ANALYZE",
        "DOC_SEARCH_RESTRICTED",
        "FILE_WRITE_WORKSPACE",
        "FILE_CREATE_WORKSPACE",
        "TERMINAL_EXECUTE",
        "DB_EXECUTE_QUERY",
    ],
    "GRADE_3": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
        "MAIL_READ_DRAFT",
        "MAIL_SEND_INTERNAL",
        "CALENDAR_MANAGE",
        "TASK_MANAGE",
        "CODE_EXECUTE_SANDBOX",
        "SPREADSHEET_ANALYZE",
        "DOC_GENERATE_OFFICE",
        "VISION_PID_ANALYZE",
        "DOC_SEARCH_RESTRICTED",
        "FILE_WRITE_WORKSPACE",
        "FILE_CREATE_WORKSPACE",
        "TERMINAL_EXECUTE",
        "DB_EXECUTE_QUERY",
        "FILE_DELETE_WORKSPACE",
        "PRIVILEGED_WORKFLOW",
        "DOC_SEARCH_CONFIDENTIAL",
        "EQUIPMENT_OVERRIDE_SIM",
        "FINANCE_APPROVE",
    ],
    "ADMIN": [p["id"] for p in PERMISSIONS_CATALOGUE],
}


class RBACService:
    def __init__(self):
        self.db = DB
        self.seed_defaults()

    def seed_defaults(self) -> None:
        """Seeds default corporate permissions and role bindings into database."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            for p in PERMISSIONS_CATALOGUE:
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO permissions (permission_id, name, description, risk_level)
                    VALUES (?, ?, ?, ?)
                    """,
                    (p["id"], p["name"], p["desc"], p["risk"]),
                )
            for role, perm_ids in DEFAULT_ROLE_MAPPINGS.items():
                for pid in perm_ids:
                    cursor.execute(
                        """
                        INSERT OR IGNORE INTO role_permissions (role, permission_id)
                        VALUES (?, ?)
                        """,
                        (role, pid),
                    )
            conn.commit()

    def evaluate_complex_context(
        self, role: str, permission_id: str, current_shift: OperationalShift, current_zone: PhysicalZone
    ) -> bool:
        if not self.has_permission(role, permission_id):
            return False
        if permission_id in ["EQUIPMENT_OVERRIDE_SIM", "PRIVILEGED_WORKFLOW"]:
            if current_zone not in [PhysicalZone.CONTROL_ROOM]:
                return False
        return True

    def get_role_permissions(self, role: str) -> Set[str]:
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT permission_id FROM role_permissions WHERE role = ?", (role.upper(),))
            rows = cursor.fetchall()
            return {row["permission_id"] for row in rows}

    def has_permission(self, role: str, permission_id: str) -> bool:
        return permission_id in self.get_role_permissions(role)

    def get_all_roles_summary(self) -> Dict[str, List[str]]:
        roles = ["GRADE_1", "GRADE_2", "GRADE_3", "ADMIN"]
        return {r: sorted(list(self.get_role_permissions(r))) for r in roles}


RBAC = RBACService()
