"""Scratch-Built Corporate Tasks, Kanban Tickets & Expense/Requisition Approval Engine.

Persisted cleanly in local SQLite (`data/corporate_ops.db`) with policy-aware approval gating.
"""

from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
OPS_DB_PATH = ROOT_DIR / "data" / "corporate_ops.db"

VALID_TASK_STATUSES = ("TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "BLOCKED")


def _utc_iso(dt: Optional[datetime] = None) -> str:
    return (dt or datetime.now(timezone.utc)).isoformat()


class SovereignTasksEngine:
    def __init__(self, db_path: Path = OPS_DB_PATH):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_tasks()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(str(self.db_path))
        c.row_factory = sqlite3.Row
        return c

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.execute("""
            CREATE TABLE IF NOT EXISTS corporate_tasks (
                task_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                assignee TEXT NOT NULL DEFAULT 'Unassigned',
                department TEXT NOT NULL DEFAULT 'General Corporate',
                priority TEXT NOT NULL DEFAULT 'MEDIUM',
                status TEXT NOT NULL DEFAULT 'TODO',
                due_date TEXT,
                created_by TEXT NOT NULL DEFAULT 'admin',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """)
            conn.execute("""
            CREATE TABLE IF NOT EXISTS corporate_expenses (
                expense_id TEXT PRIMARY KEY,
                employee_name TEXT NOT NULL,
                department TEXT NOT NULL,
                category TEXT NOT NULL,
                amount_usd REAL NOT NULL,
                description TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'APPROVED',
                requires_executive_signoff INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """)
            conn.commit()

    def _seed_tasks(self) -> None:
        with self._conn() as conn:
            count = conn.execute("SELECT COUNT(*) FROM corporate_tasks").fetchone()[0]
            if count > 0:
                return
            now = datetime.now(timezone.utc)
            seeds = [
                (
                    "TASK-301",
                    "Approve Q4 ENG Infrastructure Budget Variance (+7.9%)",
                    "Evaluate $95,000 GPU cluster spend variance against ROI targets and sign off CFO deck.",
                    "Ananya Verma",
                    "Finance & Treasury",
                    "HIGH",
                    "IN_REVIEW",
                    (now + timedelta(days=1)).strftime("%Y-%m-%d"),
                    "cfo",
                ),
                (
                    "TASK-302",
                    "Resolve Vendor NDA Hold for Swift Logistics (VND-05)",
                    "Issue Mutual NDA v2.4 and unblock pending $8,200 invoice INV-2026-444.",
                    "Rohan Deshmukh",
                    "Legal & General Counsel",
                    "CRITICAL",
                    "TODO",
                    (now + timedelta(days=2)).strftime("%Y-%m-%d"),
                    "secops",
                ),
                (
                    "TASK-303",
                    "Compile SOC2 Type II Evidence Package for Sentinel Auditors",
                    "Export SHA-256 ledger logs, DLP quarantine proofs, and RBAC permission matrices.",
                    "Vikram Nair",
                    "Information Security & Compliance",
                    "HIGH",
                    "IN_PROGRESS",
                    (now + timedelta(days=3)).strftime("%Y-%m-%d"),
                    "admin",
                ),
                (
                    "TASK-304",
                    "Model FinCore 3-Year 8% Multi-Year Discount Margin",
                    "Run Python margin simulation for $786,600 TCV deal and reply to Neha Gupta.",
                    "Priya Sharma",
                    "Enterprise Sales & Deal Desk",
                    "MEDIUM",
                    "TODO",
                    (now + timedelta(days=4)).strftime("%Y-%m-%d"),
                    "sales",
                ),
            ]
            for tid, title, desc, assignee, dept, prio, status, due, creator in seeds:
                ts = _utc_iso(now)
                conn.execute(
                    """
                    INSERT INTO corporate_tasks (
                        task_id, title, description, assignee, department,
                        priority, status, due_date, created_by, notes, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
                    """,
                    (tid, title, desc, assignee, dept, prio, status, due, creator, ts, ts),
                )
            conn.commit()

    def list_tasks(
        self,
        status: Optional[str] = None,
        priority: Optional[str] = None,
        department: Optional[str] = None,
        limit: int = 30,
    ) -> Dict[str, Any]:
        sql = "SELECT * FROM corporate_tasks WHERE 1=1"
        params: List[Any] = []
        if status and status.upper() != "ALL":
            sql += " AND status = ?"
            params.append(status.upper())
        if priority and priority.upper() != "ALL":
            sql += " AND priority = ?"
            params.append(priority.upper())
        if department:
            sql += " AND department LIKE ?"
            params.append(f"%{department.strip()}%")
        sql += " ORDER BY CASE priority WHEN 'CRITICAL' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END, created_at DESC LIMIT ?"
        params.append(int(limit))
        with self._conn() as conn:
            rows = conn.execute(sql, params).fetchall()
            open_cnt = conn.execute("SELECT COUNT(*) FROM corporate_tasks WHERE status != 'DONE'").fetchone()[0]
        return {
            "ok": True,
            "count": len(rows),
            "open_count": open_cnt,
            "tasks": [dict(r) for r in rows],
        }

    def create_task(
        self,
        title: str,
        description: str = "",
        assignee: str = "Unassigned",
        department: str = "Operations",
        priority: str = "MEDIUM",
        due_date: Optional[str] = None,
        created_by: str = "admin",
    ) -> Dict[str, Any]:
        task_id = f"TASK-{uuid.uuid4().hex[:5].upper()}"
        prio = priority.upper() if priority.upper() in ("LOW", "MEDIUM", "HIGH", "CRITICAL") else "MEDIUM"
        now_iso = _utc_iso()
        due = due_date or (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%d")
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO corporate_tasks (
                    task_id, title, description, assignee, department,
                    priority, status, due_date, created_by, notes, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'TODO', ?, ?, '', ?, ?)
                """,
                (task_id, title.strip(), description.strip(), assignee, department, prio, due, created_by, now_iso, now_iso),
            )
            conn.commit()
        return {
            "ok": True,
            "task_id": task_id,
            "title": title.strip(),
            "assignee": assignee,
            "department": department,
            "priority": prio,
            "status": "TODO",
            "due_date": due,
        }

    def update_task_status(self, task_id: str, status: str, notes: Optional[str] = None) -> Dict[str, Any]:
        st = status.upper().strip()
        if st not in VALID_TASK_STATUSES:
            return {"ok": False, "error": f"Invalid status '{status}'. Allowed: {', '.join(VALID_TASK_STATUSES)}"}
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM corporate_tasks WHERE task_id = ?", (task_id.strip(),)).fetchone()
            if not row:
                return {"ok": False, "error": f"Task '{task_id}' not found."}
            new_notes = f"{row['notes']}\n{notes}".strip() if notes else row["notes"]
            conn.execute(
                "UPDATE corporate_tasks SET status = ?, notes = ?, updated_at = ? WHERE task_id = ?",
                (st, new_notes, _utc_iso(), task_id.strip()),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM corporate_tasks WHERE task_id = ?", (task_id.strip(),)).fetchone()
        return {"ok": True, "task": dict(updated)}

    def submit_expense_claim(
        self,
        employee_name: str,
        department: str,
        category: str,
        amount_usd: float,
        description: str,
        user_role: str = "GRADE_2",
    ) -> Dict[str, Any]:
        amt = float(amount_usd)
        if amt <= 0:
            return {"ok": False, "error": "Expense amount must be positive."}
        exp_id = f"EXP-{uuid.uuid4().hex[:5].upper()}"
        high_value = amt > 5000.0
        exec_ok = user_role.upper() in ("GRADE_3", "ADMIN")
        status = "APPROVED" if (not high_value or exec_ok) else "PENDING_EXECUTIVE_APPROVAL"
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO corporate_expenses (
                    expense_id, employee_name, department, category,
                    amount_usd, description, status, requires_executive_signoff, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (exp_id, employee_name, department, category, amt, description, status, 1 if high_value else 0, _utc_iso()),
            )
            conn.commit()
        return {
            "ok": True,
            "expense_id": exp_id,
            "amount_usd": round(amt, 2),
            "status": status,
            "requires_executive_signoff": high_value and not exec_ok,
            "policy_note": "Amounts above $5,000 require GRADE_3 Director or ADMIN sign-off per CORP-POL-EXP-01." if high_value else "Auto-cleared under threshold ($5,000).",
        }


TASKS_ENGINE = SovereignTasksEngine()
