"""Scratch-Built Sovereign Corporate Email Engine (RFC-5322 .eml + SQLite + DLP Firewall).

Implements an air-gapped corporate mail store completely from scratch using Python's
standard library (email.message.EmailMessage, sqlite3, hashlib). Every composed draft and
dispatched email persists both in SQLite metadata and as a real SHA-256 stamped .eml file
inside data/mailbox/.

Includes deterministic Data Loss Prevention (DLP) & Zero-Egress domain boundary validation:
- Internal corporate domains (@apexcorp.local, @corp.local, @internal.local) are cleared.
- External internet domains are quarantined/blocked unless explicitly permitted.
"""

from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formatdate, make_msgid
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
OPS_DB_PATH = ROOT_DIR / "data" / "corporate_ops.db"
MAILBOX_DIR = ROOT_DIR / "data" / "mailbox"

INTERNAL_DOMAINS = ("apexcorp.local", "corp.local", "internal.local", "sovereign.local", "workspace.local")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _utc_iso(dt: Optional[datetime] = None) -> str:
    return (dt or _utc_now()).isoformat()


def _normalize_recipients(raw: Any) -> List[str]:
    if not raw:
        return []
    if isinstance(raw, list):
        items = raw
    else:
        items = str(raw).replace(";", ",").split(",")
    cleaned: List[str] = []
    for item in items:
        addr = str(item).strip()
        if not addr:
            continue
        if "@" not in addr:
            addr = f"{addr.lower()}@apexcorp.local"
        cleaned.append(addr.lower())
    return cleaned


def _check_dlp_domains(recipients: List[str]) -> tuple[bool, List[str]]:
    external: List[str] = []
    for addr in recipients:
        domain = addr.split("@", 1)[-1].lower()
        if domain not in INTERNAL_DOMAINS:
            external.append(addr)
    return (len(external) == 0, external)


class SovereignMailEngine:
    def __init__(self, db_path: Path = OPS_DB_PATH, mailbox_dir: Path = MAILBOX_DIR):
        self.db_path = db_path
        self.mailbox_dir = mailbox_dir
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        for folder in ("inbox", "sent", "drafts", "archive", "quarantine"):
            (self.mailbox_dir / folder).mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_initial_mailbox()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(str(self.db_path))
        c.row_factory = sqlite3.Row
        return c

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.execute("""
            CREATE TABLE IF NOT EXISTS corporate_emails (
                email_id TEXT PRIMARY KEY,
                thread_id TEXT NOT NULL,
                folder TEXT NOT NULL DEFAULT 'INBOX',
                sender TEXT NOT NULL,
                sender_name TEXT NOT NULL DEFAULT '',
                recipients TEXT NOT NULL,
                cc_recipients TEXT NOT NULL DEFAULT '[]',
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                priority TEXT NOT NULL DEFAULT 'NORMAL',
                is_read INTEGER NOT NULL DEFAULT 0,
                is_starred INTEGER NOT NULL DEFAULT 0,
                in_reply_to TEXT,
                attachments_json TEXT NOT NULL DEFAULT '[]',
                eml_path TEXT,
                sha256_seal TEXT,
                dlp_status TEXT NOT NULL DEFAULT 'INTERNAL_CLEARED',
                created_at TEXT NOT NULL
            )
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_mail_folder ON corporate_emails(folder)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_mail_created ON corporate_emails(created_at DESC)")
            conn.commit()

    def _write_eml(
        self,
        email_id: str,
        folder: str,
        sender: str,
        recipients: List[str],
        cc_list: List[str],
        subject: str,
        body: str,
        in_reply_to: Optional[str] = None,
        dlp_status: str = "INTERNAL_CLEARED",
    ) -> tuple[str, str]:
        msg = EmailMessage()
        msg["Message-ID"] = make_msgid(idstring=email_id, domain="apexcorp.local")
        msg["Date"] = formatdate(usegmt=True)
        msg["From"] = sender
        msg["To"] = ", ".join(recipients) if recipients else "undisclosed@apexcorp.local"
        if cc_list:
            msg["Cc"] = ", ".join(cc_list)
        msg["Subject"] = subject
        if in_reply_to:
            msg["In-Reply-To"] = in_reply_to
            msg["References"] = in_reply_to
        msg["X-Sovereign-Mail-Engine"] = "Scratch-RFC5322-v1"
        msg["X-DLP-Status"] = dlp_status
        msg.set_content(body)

        raw_bytes = msg.as_bytes()
        sha = hashlib.sha256(raw_bytes).hexdigest()
        msg["X-Sovereign-SHA256"] = sha

        folder_dir = self.mailbox_dir / folder.lower()
        folder_dir.mkdir(parents=True, exist_ok=True)
        eml_file = folder_dir / f"{email_id}.eml"
        eml_file.write_bytes(msg.as_bytes())
        return str(eml_file), sha

    def _seed_initial_mailbox(self) -> None:
        with self._conn() as conn:
            count = conn.execute("SELECT COUNT(*) FROM corporate_emails").fetchone()[0]
            if count > 0:
                return

            now = _utc_now()
            seed_items = [
                {
                    "email_id": "MAIL-1001",
                    "thread_id": "THR-FIN-Q4",
                    "folder": "INBOX",
                    "sender": "cfo@apexcorp.local",
                    "sender_name": "Ananya Verma (CFO)",
                    "recipients": ["admin@apexcorp.local", "director_303@apexcorp.local"],
                    "subject": "Urgent: Q4 Operating Budget Variance & ENG Cost Overrun Sign-Off",
                    "priority": "HIGH",
                    "is_read": 0,
                    "is_starred": 1,
                    "body": (
                        "Hi Team,\n\n"
                        "Our Q4 finance close indicates Corporate Platform & AI (ENG) is at +7.9% spend variance "
                        "($1,295,000 actual vs $1,200,000 allocated) and Information Security (SEC) is at +5.8% ($489,200 vs $462,500).\n\n"
                        "Please review the Q4 budget ledger, compute net variance across all departments, and confirm by EOD tomorrow "
                        "whether we should approve the $95,000 ENG GPU infrastructure variance and schedule a 30-minute CFO alignment call.\n\n"
                        "Regards,\nAnanya Verma\nChief Financial Officer"
                    ),
                    "created_at": _utc_iso(now - timedelta(hours=2)),
                },
                {
                    "email_id": "MAIL-1002",
                    "thread_id": "THR-SEC-SOC2",
                    "folder": "INBOX",
                    "sender": "secops@apexcorp.local",
                    "sender_name": "Vikram Nair (VP InfoSec)",
                    "recipients": ["admin@apexcorp.local", "manager_202@apexcorp.local"],
                    "subject": "SOC2 Type II Audit Evidence & Swift Logistics Expired NDA Hold",
                    "priority": "HIGH",
                    "is_read": 0,
                    "is_starred": 1,
                    "body": (
                        "Hello,\n\n"
                        "Ahead of Friday's Sentinel Cyber Assurance walkthrough, our vendor audit flagged Swift Logistics & Facilities (VND-05) "
                        "with an EXPIRED NDA and missing SOC2 attestation. Invoice INV-2026-444 ($8,200) is placed on HOLD.\n\n"
                        "Action needed:\n"
                        "1. Confirm we block non-compliant external email exports under CORP-STD-MAIL-02.\n"
                        "2. Notify Legal (Rohan Deshmukh) to issue Mutual NDA v2.4.\n"
                        "3. Track remediation in the SOC2 board readiness task list.\n\n"
                        "Best,\nVikram Nair"
                    ),
                    "created_at": _utc_iso(now - timedelta(hours=4)),
                },
                {
                    "email_id": "MAIL-1003",
                    "thread_id": "THR-SLS-FINCORE",
                    "folder": "INBOX",
                    "sender": "sales@apexcorp.local",
                    "sender_name": "Neha Gupta (VP Enterprise Sales)",
                    "recipients": ["admin@apexcorp.local", "director_303@apexcorp.local"],
                    "subject": "FinCore Analytics Renewal Pricing & Executive Steering Invite",
                    "priority": "HIGH",
                    "is_read": 0,
                    "is_starred": 0,
                    "body": (
                        "Hi Leadership,\n\n"
                        "FinCore Analytics Ltd ($285,000 ARR, renewal 2027-01-15) is requesting an 8% multi-year volume discount in exchange "
                        "for a 3-year commit ($786,600 total contract value). Can Finance verify margin impact and can we book an internal "
                        "deal-desk review slot tomorrow afternoon?\n\n"
                        "Thanks,\nNeha Gupta"
                    ),
                    "created_at": _utc_iso(now - timedelta(hours=7)),
                },
                {
                    "email_id": "MAIL-1004",
                    "thread_id": "THR-HR-Q1",
                    "folder": "INBOX",
                    "sender": "hr@apexcorp.local",
                    "sender_name": "Priya Kapoor (People Ops)",
                    "recipients": ["admin@apexcorp.local", "manager_202@apexcorp.local"],
                    "subject": "Q1 Corporate Onboarding Cohort & RBAC Provisioning List",
                    "priority": "NORMAL",
                    "is_read": 1,
                    "is_starred": 0,
                    "body": (
                        "Hi Admin & Engineering Leads,\n\n"
                        "We have 6 incoming analysts & engineers joining on January 5. Please ensure standard GRADE_1 read-only "
                        "provisioning initially, followed by Security Compliance training before enabling GRADE_2 mail send permissions.\n\n"
                        "Warm regards,\nPriya Kapoor"
                    ),
                    "created_at": _utc_iso(now - timedelta(days=1)),
                },
                {
                    "email_id": "MAIL-1005",
                    "thread_id": "THR-EXEC-BRIEF",
                    "folder": "SENT",
                    "sender": "admin@apexcorp.local",
                    "sender_name": "System Administrator",
                    "recipients": ["director_303@apexcorp.local"],
                    "subject": "Air-Gapped Sovereign AI Workbench Migration Status",
                    "priority": "NORMAL",
                    "is_read": 1,
                    "is_starred": 0,
                    "body": (
                        "Dr. Rao,\n\n"
                        "All local inference nodes and our scratch-built mail, calendar, and compliance engines are running 100% on-premise "
                        "with zero external cloud egress and full SHA-256 hash chaining.\n\n"
                        "Best,\nCISO Office"
                    ),
                    "created_at": _utc_iso(now - timedelta(days=2)),
                },
                {
                    "email_id": "MAIL-1006",
                    "thread_id": "THR-BRD-DRAFT",
                    "folder": "DRAFTS",
                    "sender": "admin@apexcorp.local",
                    "sender_name": "System Administrator",
                    "recipients": ["cfo@apexcorp.local", "secops@apexcorp.local"],
                    "subject": "Draft: Q4 Sovereign Security & Budget Consolidation Summary",
                    "priority": "NORMAL",
                    "is_read": 1,
                    "is_starred": 0,
                    "body": (
                        "Draft executive summary covering Q4 department spend variance, vendor NDA compliance holds, "
                        "and SOC2 Type II control verification.\n[Pending CFO review before distribution]"
                    ),
                    "created_at": _utc_iso(now - timedelta(hours=12)),
                },
            ]

            for item in seed_items:
                eml_path, sha = self._write_eml(
                    email_id=item["email_id"],
                    folder=item["folder"],
                    sender=item["sender"],
                    recipients=item["recipients"],
                    cc_list=[],
                    subject=item["subject"],
                    body=item["body"],
                )
                conn.execute(
                    """
                    INSERT INTO corporate_emails (
                        email_id, thread_id, folder, sender, sender_name, recipients,
                        cc_recipients, subject, body, priority, is_read, is_starred,
                        in_reply_to, attachments_json, eml_path, sha256_seal, dlp_status, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, NULL, '[]', ?, ?, 'INTERNAL_CLEARED', ?)
                    """,
                    (
                        item["email_id"],
                        item["thread_id"],
                        item["folder"],
                        item["sender"],
                        item["sender_name"],
                        json.dumps(item["recipients"]),
                        item["subject"],
                        item["body"],
                        item["priority"],
                        item["is_read"],
                        item["is_starred"],
                        eml_path,
                        sha,
                        item["created_at"],
                    ),
                )
            conn.commit()

    def _row_to_dict(self, r: sqlite3.Row, include_body: bool = False) -> Dict[str, Any]:
        d = dict(r)
        try:
            d["recipients"] = json.loads(d.get("recipients") or "[]")
        except Exception:
            d["recipients"] = []
        try:
            d["cc_recipients"] = json.loads(d.get("cc_recipients") or "[]")
        except Exception:
            d["cc_recipients"] = []
        d["is_read"] = bool(d.get("is_read"))
        d["is_starred"] = bool(d.get("is_starred"))
        if not include_body:
            body = d.get("body", "")
            d["preview"] = (body[:140] + "...") if len(body) > 140 else body
            del d["body"]
        return d

    def get_summary(self) -> Dict[str, Any]:
        with self._conn() as conn:
            inbox_total = conn.execute("SELECT COUNT(*) FROM corporate_emails WHERE folder='INBOX'").fetchone()[0]
            unread = conn.execute("SELECT COUNT(*) FROM corporate_emails WHERE folder='INBOX' AND is_read=0").fetchone()[0]
            sent = conn.execute("SELECT COUNT(*) FROM corporate_emails WHERE folder='SENT'").fetchone()[0]
            drafts = conn.execute("SELECT COUNT(*) FROM corporate_emails WHERE folder='DRAFTS'").fetchone()[0]
            quarantine = conn.execute("SELECT COUNT(*) FROM corporate_emails WHERE folder='QUARANTINE'").fetchone()[0]
        return {
            "inbox_total": inbox_total,
            "unread_count": unread,
            "sent_count": sent,
            "drafts_count": drafts,
            "quarantine_count": quarantine,
        }

    def list_emails(
        self,
        folder: Optional[str] = "INBOX",
        unread_only: bool = False,
        search_query: Optional[str] = None,
        limit: int = 25,
    ) -> Dict[str, Any]:
        sql = "SELECT * FROM corporate_emails WHERE 1=1"
        params: List[Any] = []
        if folder and folder.upper() != "ALL":
            sql += " AND folder = ?"
            params.append(folder.upper())
        if unread_only:
            sql += " AND is_read = 0"
        if search_query:
            q = f"%{search_query.strip()}%"
            sql += " AND (subject LIKE ? OR body LIKE ? OR sender LIKE ? OR sender_name LIKE ? OR recipients LIKE ?)"
            params.extend([q, q, q, q, q])
        sql += " ORDER BY created_at DESC LIMIT ?"
        params.append(int(limit))

        with self._conn() as conn:
            rows = conn.execute(sql, params).fetchall()
        emails = [self._row_to_dict(r, include_body=False) for r in rows]
        return {
            "ok": True,
            "folder": (folder or "ALL").upper(),
            "count": len(emails),
            "summary": self.get_summary(),
            "emails": emails,
        }

    def read_email(self, email_id: str, mark_read: bool = True) -> Dict[str, Any]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM corporate_emails WHERE email_id = ?", (email_id.strip(),)).fetchone()
            if not row:
                return {"ok": False, "error": f"Email '{email_id}' not found."}
            if mark_read and not row["is_read"]:
                conn.execute("UPDATE corporate_emails SET is_read = 1 WHERE email_id = ?", (row["email_id"],))
                conn.commit()
                row = conn.execute("SELECT * FROM corporate_emails WHERE email_id = ?", (row["email_id"],)).fetchone()
            thread_rows = conn.execute(
                "SELECT email_id, sender, sender_name, subject, created_at, folder FROM corporate_emails WHERE thread_id = ? ORDER BY created_at ASC",
                (row["thread_id"],),
            ).fetchall()
        data = self._row_to_dict(row, include_body=True)
        data["thread_messages"] = [dict(tr) for tr in thread_rows]
        return {"ok": True, "email": data}

    def compose_draft(
        self,
        to_addrs: Any,
        subject: str,
        body: str,
        sender: str = "admin@apexcorp.local",
        sender_name: str = "Corporate User",
        cc_addrs: Any = None,
        reply_to_id: Optional[str] = None,
        priority: str = "NORMAL",
    ) -> Dict[str, Any]:
        recipients = _normalize_recipients(to_addrs)
        cc_list = _normalize_recipients(cc_addrs)
        if not subject.strip():
            subject = "(No Subject)"
        email_id = f"MAIL-{uuid.uuid4().hex[:6].upper()}"
        thread_id = f"THR-{uuid.uuid4().hex[:6].upper()}"

        if reply_to_id:
            with self._conn() as conn:
                orig = conn.execute("SELECT thread_id FROM corporate_emails WHERE email_id = ?", (reply_to_id,)).fetchone()
                if orig:
                    thread_id = orig["thread_id"]

        eml_path, sha = self._write_eml(
            email_id=email_id,
            folder="DRAFTS",
            sender=sender,
            recipients=recipients,
            cc_list=cc_list,
            subject=subject.strip(),
            body=body,
            in_reply_to=reply_to_id,
            dlp_status="DRAFT_UNSENT",
        )
        now_iso = _utc_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO corporate_emails (
                    email_id, thread_id, folder, sender, sender_name, recipients,
                    cc_recipients, subject, body, priority, is_read, is_starred,
                    in_reply_to, attachments_json, eml_path, sha256_seal, dlp_status, created_at
                ) VALUES (?, ?, 'DRAFTS', ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, '[]', ?, ?, 'DRAFT_UNSENT', ?)
                """,
                (
                    email_id,
                    thread_id,
                    sender,
                    sender_name,
                    json.dumps(recipients),
                    json.dumps(cc_list),
                    subject.strip(),
                    body,
                    priority.upper(),
                    reply_to_id,
                    eml_path,
                    sha,
                    now_iso,
                ),
            )
            conn.commit()
        return {
            "ok": True,
            "status": "DRAFT_SAVED",
            "email_id": email_id,
            "folder": "DRAFTS",
            "recipients": recipients,
            "subject": subject.strip(),
            "eml_path": eml_path,
            "sha256_seal": sha,
        }

    def send_email(
        self,
        to_addrs: Any,
        subject: str,
        body: str,
        sender: str = "admin@apexcorp.local",
        sender_name: str = "Corporate User",
        cc_addrs: Any = None,
        reply_to_id: Optional[str] = None,
        draft_id: Optional[str] = None,
        priority: str = "NORMAL",
        allow_external: bool = False,
    ) -> Dict[str, Any]:
        recipients = _normalize_recipients(to_addrs)
        cc_list = _normalize_recipients(cc_addrs)
        if not recipients:
            return {"ok": False, "error": "At least one recipient email address is required."}

        all_targets = recipients + cc_list
        internal_ok, external_addrs = _check_dlp_domains(all_targets)
        if not internal_ok and not allow_external:
            # Quarantine attempt under Zero-Egress Air-Gap Policy
            q_id = f"MAIL-Q-{uuid.uuid4().hex[:5].upper()}"
            eml_path, sha = self._write_eml(
                email_id=q_id,
                folder="QUARANTINE",
                sender=sender,
                recipients=recipients,
                cc_list=cc_list,
                subject=subject,
                body=body,
                in_reply_to=reply_to_id,
                dlp_status="BLOCKED_EXTERNAL_DLP",
            )
            with self._conn() as conn:
                conn.execute(
                    """
                    INSERT INTO corporate_emails (
                        email_id, thread_id, folder, sender, sender_name, recipients,
                        cc_recipients, subject, body, priority, is_read, is_starred,
                        in_reply_to, attachments_json, eml_path, sha256_seal, dlp_status, created_at
                    ) VALUES (?, ?, 'QUARANTINE', ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, '[]', ?, ?, 'BLOCKED_EXTERNAL_DLP', ?)
                    """,
                    (
                        q_id, f"THR-{uuid.uuid4().hex[:6].upper()}", sender, sender_name,
                        json.dumps(recipients), json.dumps(cc_list), subject, body,
                        priority.upper(), reply_to_id, eml_path, sha, _utc_iso(),
                    ),
                )
                conn.commit()
            return {
                "ok": False,
                "denied": True,
                "reason": (
                    f"Zero-Egress DLP Policy blocked outbound email to external domain(s): {', '.join(external_addrs)}. "
                    f"Message moved to QUARANTINE ({q_id}). Only internal @apexcorp.local recipients are permitted."
                ),
                "quarantine_id": q_id,
            }

        email_id = draft_id or f"MAIL-{uuid.uuid4().hex[:6].upper()}"
        thread_id = f"THR-{uuid.uuid4().hex[:6].upper()}"
        if reply_to_id:
            with self._conn() as conn:
                orig = conn.execute("SELECT thread_id, subject FROM corporate_emails WHERE email_id = ?", (reply_to_id,)).fetchone()
                if orig:
                    thread_id = orig["thread_id"]
                    if not subject.strip():
                        subject = f"Re: {orig['subject']}"

        dlp_status = "INTERNAL_CLEARED" if internal_ok else "EXTERNAL_APPROVED"
        eml_path, sha = self._write_eml(
            email_id=email_id,
            folder="SENT",
            sender=sender,
            recipients=recipients,
            cc_list=cc_list,
            subject=subject.strip() or "(No Subject)",
            body=body,
            in_reply_to=reply_to_id,
            dlp_status=dlp_status,
        )
        now_iso = _utc_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO corporate_emails (
                    email_id, thread_id, folder, sender, sender_name, recipients,
                    cc_recipients, subject, body, priority, is_read, is_starred,
                    in_reply_to, attachments_json, eml_path, sha256_seal, dlp_status, created_at
                ) VALUES (?, ?, 'SENT', ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, '[]', ?, ?, ?, ?)
                """,
                (
                    email_id,
                    thread_id,
                    sender,
                    sender_name,
                    json.dumps(recipients),
                    json.dumps(cc_list),
                    subject.strip() or "(No Subject)",
                    body,
                    priority.upper(),
                    reply_to_id,
                    eml_path,
                    sha,
                    dlp_status,
                    now_iso,
                ),
            )
            conn.commit()

        return {
            "ok": True,
            "status": "SENT",
            "email_id": email_id,
            "thread_id": thread_id,
            "folder": "SENT",
            "recipients": recipients,
            "subject": subject.strip() or "(No Subject)",
            "dlp_status": dlp_status,
            "eml_path": eml_path,
            "sha256_seal": sha,
            "sent_at": now_iso,
        }

    def update_email(
        self,
        email_id: str,
        folder: Optional[str] = None,
        is_read: Optional[bool] = None,
        is_starred: Optional[bool] = None,
    ) -> Dict[str, Any]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM corporate_emails WHERE email_id = ?", (email_id,)).fetchone()
            if not row:
                return {"ok": False, "error": f"Email '{email_id}' not found."}
            updates: List[str] = []
            params: List[Any] = []
            if folder:
                updates.append("folder = ?")
                params.append(folder.upper())
            if is_read is not None:
                updates.append("is_read = ?")
                params.append(1 if is_read else 0)
            if is_starred is not None:
                updates.append("is_starred = ?")
                params.append(1 if is_starred else 0)
            if updates:
                params.append(email_id)
                conn.execute(f"UPDATE corporate_emails SET {', '.join(updates)} WHERE email_id = ?", params)
                conn.commit()
            updated = conn.execute("SELECT * FROM corporate_emails WHERE email_id = ?", (email_id,)).fetchone()
        return {"ok": True, "email": self._row_to_dict(updated, include_body=False)}


MAIL_ENGINE = SovereignMailEngine()
