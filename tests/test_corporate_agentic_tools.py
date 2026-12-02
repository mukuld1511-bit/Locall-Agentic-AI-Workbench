"""Tests for Scratch-Built Corporate Agentic Tools (Mail, Calendar, Tasks, Directory, DLP & RBAC)."""

import sqlite3
import tempfile
import unittest
from pathlib import Path

from tools.corporate.calendar_engine import SovereignCalendarEngine
from tools.corporate.directory_engine import DIRECTORY_ENGINE
from tools.corporate.mail_engine import SovereignMailEngine
from tools.corporate.tasks_engine import SovereignTasksEngine
from tools.gateway import TOOL_GATEWAY


class TestScratchCorporateAgenticTools(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.mail = SovereignMailEngine(db_path=root / "ops.db", mailbox_dir=root / "mailbox")
        self.cal = SovereignCalendarEngine(db_path=root / "ops.db", cal_dir=root / "cal")
        self.tasks = SovereignTasksEngine(db_path=root / "ops.db")

    def tearDown(self):
        self.tmp.cleanup()

    def test_mail_seed_draft_send_and_dlp_quarantine(self):
        inbox = self.mail.list_emails(folder="INBOX")
        self.assertTrue(inbox["ok"])
        self.assertGreaterEqual(inbox["count"], 4)

        # Internal send succeeds & generates SHA-256 sealed RFC-5322 .eml file
        sent = self.mail.send_email(
            to_addrs="cfo@apexcorp.local",
            subject="Q4 Sign-Off Confirmed",
            body="Budget variance checked via Python sandbox.",
            sender="manager_202@apexcorp.local",
            sender_name="Priya Sharma",
        )
        self.assertTrue(sent["ok"])
        self.assertEqual(sent["dlp_status"], "INTERNAL_CLEARED")
        self.assertTrue(Path(sent["eml_path"]).exists())

        # External domain send MUST be blocked & quarantined under Zero-Egress DLP
        blocked = self.mail.send_email(
            to_addrs="leaker@gmail.com",
            subject="Sensitive Data",
            body="Export attempt",
            sender="manager_202@apexcorp.local",
        )
        self.assertFalse(blocked["ok"])
        self.assertTrue(blocked["denied"])
        self.assertIn("QUARANTINE", blocked["reason"])

    def test_calendar_free_slots_and_ics_booking(self):
        slots = self.cal.find_free_slots("2026-12-15", duration_minutes=60)
        self.assertTrue(slots["ok"])
        self.assertGreater(len(slots["free_slots"]), 5)

        first = slots["free_slots"][0]
        booked = self.cal.schedule_meeting(
            title="Board Security Sync",
            start_iso=first["start_iso"],
            end_iso=first["end_iso"],
            attendees=["secops@apexcorp.local", "legal@apexcorp.local"],
            organizer="admin@apexcorp.local",
            agenda="Verify SOC2 controls",
        )
        self.assertTrue(booked["ok"])
        self.assertTrue(Path(booked["ics_path"]).exists())
        self.assertIn("BEGIN:VEVENT", Path(booked["ics_path"]).read_text(encoding="utf-8"))

    def test_tasks_and_expense_threshold_policy(self):
        t = self.tasks.create_task(
            title="Rotate Audit Keys",
            assignee="Vikram Nair",
            department="Information Security",
            priority="HIGH",
        )
        self.assertTrue(t["ok"])
        upd = self.tasks.update_task_status(t["task_id"], "IN_PROGRESS", "Started key ceremony")
        self.assertTrue(upd["ok"])
        self.assertEqual(upd["task"]["status"], "IN_PROGRESS")

        # Claim > $5,000 from Grade 2 triggers EXECUTIVE APPROVAL
        exp = self.tasks.submit_expense_claim(
            employee_name="Priya Sharma",
            department="Engineering",
            category="Compute",
            amount_usd=12500.0,
            description="Private rack expansion",
            user_role="GRADE_2",
        )
        self.assertTrue(exp["ok"])
        self.assertTrue(exp["requires_executive_signoff"])
        self.assertEqual(exp["status"], "PENDING_EXECUTIVE_APPROVAL")

    def test_directory_and_corporate_sql_safety(self):
        staff = DIRECTORY_ENGINE.search_directory(query="Verma")
        self.assertTrue(staff["ok"])
        self.assertGreaterEqual(staff["count"], 1)

        ok_sql = DIRECTORY_ENGINE.query_sql("SELECT dept_code, variance_pct FROM quarterly_financials LIMIT 3")
        self.assertTrue(ok_sql["ok"])
        self.assertEqual(ok_sql["count"], 3)

        bad_sql = DIRECTORY_ENGINE.query_sql("DROP TABLE departments")
        self.assertFalse(bad_sql["ok"])

    def test_gateway_rbac_for_corporate_mail(self):
        # GRADE_1 Associate CANNOT call email_send (read/draft only)
        res_g1 = TOOL_GATEWAY.execute_tool(
            tool_name="email_send",
            arguments={"to": "cfo@apexcorp.local", "subject": "Hi", "body": "Test"},
            user_id="usr_analyst_101",
            role="GRADE_1",
        )
        self.assertFalse(res_g1["success"])
        self.assertEqual(res_g1["decision"], "DENY")

        # GRADE_1 CAN list inbox cleanly
        res_list = TOOL_GATEWAY.execute_tool(
            tool_name="email_list",
            arguments={"folder": "INBOX"},
            user_id="usr_analyst_101",
            role="GRADE_1",
        )
        self.assertTrue(res_list["success"])


if __name__ == "__main__":
    unittest.main()
