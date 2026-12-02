"""Scratch-Built Corporate Employee Directory, Vendor Registry & Safe SQL Analytics Engine."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
CORP_DEMO_DB = ROOT_DIR / "data" / "demo_db" / "corporate_demo.db"


class CorporateDirectoryEngine:
    def __init__(self, db_path: Path = CORP_DEMO_DB):
        self.db_path = db_path
        self._ensure_db()

    def _ensure_db(self) -> None:
        if not self.db_path.exists():
            from desktop_gui.create_demo_db import create_db
            create_db()

    def _ro_conn(self) -> sqlite3.Connection:
        self._ensure_db()
        uri = f"file:{self.db_path.resolve()}?mode=ro"
        conn = sqlite3.connect(uri, uri=True)
        conn.row_factory = sqlite3.Row
        return conn

    def search_directory(self, query: Optional[str] = None, department: Optional[str] = None) -> Dict[str, Any]:
        sql = "SELECT employee_code, name, email, department, grade, title, office_location, manager_name FROM employees WHERE active = 1"
        params: List[Any] = []
        if query:
            q = f"%{query.strip()}%"
            sql += " AND (name LIKE ? OR email LIKE ? OR title LIKE ? OR department LIKE ? OR employee_code LIKE ?)"
            params.extend([q, q, q, q, q])
        if department:
            sql += " AND department LIKE ?"
            params.append(f"%{department.strip()}%")
        sql += " ORDER BY name ASC LIMIT 25"
        with self._ro_conn() as conn:
            rows = [dict(r) for r in conn.execute(sql, params).fetchall()]
        return {"ok": True, "count": len(rows), "employees": rows}

    def query_sql(self, sql: str) -> Dict[str, Any]:
        q = str(sql or "").strip()
        if not q.lower().startswith("select"):
            return {"ok": False, "error": "Only read-only SELECT queries are permitted via query_corporate_db."}
        forbidden = ("drop ", "delete ", "truncate ", "alter ", "insert ", "update ", "attach ", "pragma ")
        if any(bad in q.lower() for bad in forbidden):
            return {"ok": False, "error": "SQL write or schema modification keywords are blocked by Corporate Policy."}
        try:
            with self._ro_conn() as conn:
                cur = conn.execute(q)
                cols = [d[0] for d in (cur.description or [])]
                rows = cur.fetchmany(40)
            return {
                "ok": True,
                "columns": cols,
                "rows": [dict(zip(cols, r)) for r in rows],
                "count": len(rows),
            }
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    def list_tables(self) -> List[str]:
        with self._ro_conn() as conn:
            return [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()]


DIRECTORY_ENGINE = CorporateDirectoryEngine()
