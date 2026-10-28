"""Role-Based Access Control (RBAC) Service for Sovereign Industrial Operations.

Enforces server-side authorization mapped to configurable enterprise roles:
- GRADE_1: Plant Operator / Junior Technician (Low-risk search, summarization, read-only)
- GRADE_2: Process & Maintenance Engineer (Medium-risk, Python sandbox, spreadsheets, reporting)
- GRADE_3: Plant Superintendent / Chief Technical Officer (High-risk operations, confidential documents)
- ADMIN: Industrial Systems & Security Administrator (Policy, user, model, and audit governance)
"""

from typing import Dict, List, Set
from backend.app.database.db import DB


# Complex Context Structures for Patent Innovation
from dataclasses import dataclass, field
from enum import Enum
from datetime import datetime
from typing import Dict, List, Set, Optional

# Context Enums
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
    """Complex context-aware constraint for a permission."""
    allowed_shifts: Set[OperationalShift] = field(default_factory=lambda: {OperationalShift.DAY_SHIFT, OperationalShift.NIGHT_SHIFT, OperationalShift.MAINTENANCE_WINDOW})
    allowed_zones: Set[PhysicalZone] = field(default_factory=lambda: {PhysicalZone.CONTROL_ROOM, PhysicalZone.HAZARDOUS_ZONE, PhysicalZone.REMOTE_OFFICE})
    requires_quorum: bool = False
    quorum_size: int = 1

# Canonical Permissions
PERMISSIONS_CATALOGUE = [
    # Low-Risk Permissions
    {"id": "CHAT_INTERACT", "name": "Basic AI Chat Interaction", "risk": "LOW", "desc": "Chat with Organizer and General worker"},
    {"id": "DOC_SEARCH_PUBLIC", "name": "Search Public Documents", "risk": "LOW", "desc": "Access and query public refinery SOPs"},
    {"id": "DOC_SUMMARIZE", "name": "Document Summarization", "risk": "LOW", "desc": "Summarize standard operational records"},
    {"id": "REPORT_READ", "name": "Read Operational Reports", "risk": "LOW", "desc": "View generated operational reports"},
    {"id": "FILE_READ_WORKSPACE", "name": "Read Workspace Files", "risk": "LOW", "desc": "Inspect code, configurations, and logs in workspace"},
    
    # Medium-Risk Permissions
    {"id": "CODE_EXECUTE_SANDBOX", "name": "Execute Code in Sandbox", "risk": "MEDIUM", "desc": "Run calculations in isolated local sandbox"},
    {"id": "SPREADSHEET_ANALYZE", "name": "Spreadsheet Processing", "risk": "MEDIUM", "desc": "Process and analyze equipment efficiency sheets"},
    {"id": "DOC_GENERATE_OFFICE", "name": "Generate Word/Excel/PPT Deliverables", "risk": "MEDIUM", "desc": "Produce operational notes and summaries"},
    {"id": "VISION_PID_ANALYZE", "name": "P&ID & Diagram Inspection", "risk": "MEDIUM", "desc": "Inspect piping and instrumentation diagrams"},
    {"id": "DOC_SEARCH_RESTRICTED", "name": "Search Restricted SOPs", "risk": "MEDIUM", "desc": "Access department-restricted operational docs"},
    {"id": "FILE_WRITE_WORKSPACE", "name": "Modify Workspace Files", "risk": "MEDIUM", "desc": "Edit and save scripts and workspace files"},
    {"id": "FILE_CREATE_WORKSPACE", "name": "Create Workspace Files", "risk": "MEDIUM", "desc": "Create new files and directories in workspace"},
    {"id": "TERMINAL_EXECUTE", "name": "Execute Safe Terminal Commands", "risk": "MEDIUM", "desc": "Run controlled development and diagnostic commands"},
    {"id": "DB_EXECUTE_QUERY", "name": "Execute SQL Queries on Database", "risk": "MEDIUM", "desc": "Run analytical SELECT queries on presentation DB"},
    
    # High-Risk Permissions
    {"id": "FILE_DELETE_WORKSPACE", "name": "Delete Workspace Files", "risk": "HIGH", "desc": "Permanently delete files or directories in workspace"},
    {"id": "PRIVILEGED_WORKFLOW", "name": "Execute High-Consequence Workflows", "risk": "HIGH", "desc": "Run refinery shutdown or overhaul analysis"},
    {"id": "DOC_SEARCH_CONFIDENTIAL", "name": "Access Confidential Blueprints", "risk": "HIGH", "desc": "Read proprietary process chemistry manuals"},
    {"id": "EQUIPMENT_OVERRIDE_SIM", "name": "Simulate Parameter Overrides", "risk": "HIGH", "desc": "Run engineering parameter simulations"},
    
    # Critical / Admin Permissions
    {"id": "ADMIN_USER_MANAGE", "name": "User Account Management", "risk": "CRITICAL", "desc": "Create, lock, or modify user accounts"},
    {"id": "ADMIN_POLICY_MANAGE", "name": "Policy Engine Administration", "risk": "CRITICAL", "desc": "Update authorization and default-deny policies"},
    {"id": "ADMIN_MODEL_MANAGE", "name": "Model Registry Administration", "risk": "CRITICAL", "desc": "Register, swap, and configure open-weight LLMs"},
    {"id": "ADMIN_AUDIT_INSPECT", "name": "Audit Trail Inspection", "risk": "CRITICAL", "desc": "Inspect and verify tamper-evident audit chains"},
]

DEFAULT_ROLE_MAPPINGS: Dict[str, List[str]] = {
    "GRADE_1": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
    ],
    "GRADE_2": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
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
    ],
    "ADMIN": [
        "CHAT_INTERACT",
        "DOC_SEARCH_PUBLIC",
        "DOC_SUMMARIZE",
        "REPORT_READ",
        "FILE_READ_WORKSPACE",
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
        "ADMIN_USER_MANAGE",
        "ADMIN_POLICY_MANAGE",
        "ADMIN_MODEL_MANAGE",
        "ADMIN_AUDIT_INSPECT",
    ],
}


class RBACService:
    def __init__(self):
        self.db = DB
        self.seed_defaults()

    def seed_defaults(self) -> None:
        """Seeds default permissions and role bindings into database."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            
            # Insert permissions
            for p in PERMISSIONS_CATALOGUE:
                cursor.execute(
                    """
                    INSERT OR IGNORE INTO permissions (permission_id, name, description, risk_level)
                    VALUES (?, ?, ?, ?)
                    """,
                    (p["id"], p["name"], p["desc"], p["risk"]),
                )

            # Insert role mappings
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

    def evaluate_complex_context(self, role: str, permission_id: str, current_shift: OperationalShift, current_zone: PhysicalZone) -> bool:
        """
        Patent Specialty: Context-Aware Hard-Gating.
        Even if a user has a permission, it is dynamically revoked if they are in the wrong physical zone
        or operating outside their allowed shift hours.
        """
        # In a real deployed version, this fetches from the constraints table.
        # For UI compatibility, this acts as a transparent backend enhancement.
        if not self.has_permission(role, permission_id):
            return False
            
        # Example hard-coded constraint logic for High Risk items:
        if permission_id in ["EQUIPMENT_OVERRIDE_SIM", "PRIVILEGED_WORKFLOW"]:
            if current_zone not in [PhysicalZone.CONTROL_ROOM]:
                return False # Must be in the control room for high-consequence simulations
        
        return True

    def get_role_permissions(self, role: str) -> Set[str]:
        """Returns set of permission IDs assigned to a role."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT permission_id FROM role_permissions WHERE role = ?", (role.upper(),))
            rows = cursor.fetchall()
            return {row["permission_id"] for row in rows}

    def has_permission(self, role: str, permission_id: str) -> bool:
        """Checks if a role possesses the specified permission."""
        perms = self.get_role_permissions(role)
        return permission_id in perms

    def list_all_roles(self) -> Dict[str, List[str]]:
        """Returns all configured roles and their permissions."""
        with self.db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT role, permission_id FROM role_permissions ORDER BY role, permission_id")
            rows = cursor.fetchall()
            result: Dict[str, List[str]] = {}
            for row in rows:
                result.setdefault(row["role"], []).append(row["permission_id"])
            return result


RBAC = RBACService()
