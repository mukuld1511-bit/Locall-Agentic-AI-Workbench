"""Watertight Corporate RBAC & Zero-Trust Policy API Integration Tests."""

import os
import unittest
import uuid

os.environ["SKIP_ORGANIZER_WARMUP"] = "1"

from fastapi.testclient import TestClient
from backend.api_server import app


class TestRBACWatertight(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

        def login(username: str, password: str):
            r = cls.client.post("/api/auth/login", json={"username": username, "password": password})
            data = r.json()
            assert data.get("success"), f"Login failed for {username}: {data}"
            return {"Authorization": f"Bearer {data['session_id']}", "Content-Type": "application/json"}

        cls.op_headers = login("analyst_101", "demo123")      # GRADE_1
        cls.eng_headers = login("manager_202", "demo123")     # GRADE_2
        cls.supt_headers = login("director_303", "demo123")   # GRADE_3
        cls.admin_headers = login("admin", "admin123")        # ADMIN

    def test_01_unauthenticated_rejects(self):
        """Unauthenticated requests with fake token must fail closed with 401."""
        fake_headers = {"Authorization": "Bearer fake_malicious_token_xyz"}
        r = self.client.post("/api/files/write", json={"path": "test.txt", "content": "hack"}, headers=fake_headers)
        self.assertEqual(r.status_code, 401)

    def test_02_analyst_terminal_blocked(self):
        """Grade 1 Associate MUST be blocked from running terminal commands."""
        r = self.client.post("/api/terminal/run", json={"command": "whoami"}, headers=self.op_headers)
        res = r.json()
        self.assertFalse(res.get("success", False))
        self.assertIn("PERMISSION DENIED", res.get("stderr", ""))

    def test_03_analyst_sandbox_blocked(self):
        """Grade 1 Associate MUST be blocked from running sandbox code."""
        r = self.client.post("/api/sandbox/exec", json={"code": "print('hello')", "language": "python"}, headers=self.op_headers)
        res = r.json()
        self.assertFalse(res.get("success", False))
        self.assertIn("PERMISSION DENIED", res.get("stderr", ""))

    def test_04_analyst_file_write_blocked(self):
        """Grade 1 Associate MUST be blocked from modifying workspace files."""
        r = self.client.post("/api/files/write", json={"path": "src/dummy.txt", "content": "tamper"}, headers=self.op_headers)
        self.assertEqual(r.status_code, 403)
        self.assertIn("PERMISSION DENIED", r.json().get("error", ""))

    def test_05_analyst_mail_send_blocked_but_draft_allowed(self):
        """Grade 1 Associate can save mail drafts but CANNOT dispatch active emails."""
        r_send = self.client.post(
            "/api/mail/send",
            json={"to": "cfo@apexcorp.local", "subject": "Unauth", "body": "Test"},
            headers=self.op_headers,
        )
        self.assertEqual(r_send.status_code, 403)
        self.assertTrue(r_send.json().get("denied"))

        r_draft = self.client.post(
            "/api/mail/draft",
            json={"to": "cfo@apexcorp.local", "subject": "Draft Note", "body": "Prepared by Grade 1 Analyst"},
            headers=self.op_headers,
        )
        self.assertEqual(r_draft.status_code, 200)
        self.assertTrue(r_draft.json().get("ok"))

    def test_06_analyst_db_custom_query_blocked(self):
        """Grade 1 Associate MUST be blocked from executing custom SQL queries."""
        r = self.client.post("/api/db/demo/query", json={"query": "SELECT * FROM departments"}, headers=self.op_headers)
        self.assertEqual(r.status_code, 403)
        self.assertIn("SECURITY POLICY VIOLATION", r.json().get("error", ""))

    def test_07_analyst_file_read_allowed(self):
        """Grade 1 Associate is allowed to read workspace files."""
        r = self.client.post("/api/files/read", json={"path": "package.json"}, headers=self.op_headers)
        self.assertEqual(r.status_code, 200)
        self.assertIn("content", r.json())

    def test_08_path_traversal_blocked(self):
        """Directory traversal escaping workspace MUST be blocked."""
        r = self.client.post("/api/files/read", json={"path": "../../etc/passwd"}, headers=self.eng_headers)
        self.assertEqual(r.status_code, 403)
        self.assertIn("escapes allowed workspace", r.json().get("error", ""))

    def test_09_manager_sandbox_terminal_and_external_mail_dlp_blocked(self):
        """Grade 2 Manager CAN run sandbox/terminal, and external email MUST be blocked by Zero-Egress DLP."""
        r_box = self.client.post("/api/sandbox/exec", json={"code": "print('MANAGER_SAFE_CALC')", "language": "python"}, headers=self.eng_headers)
        self.assertTrue(r_box.json().get("success", False))
        self.assertIn("MANAGER_SAFE_CALC", r_box.json().get("stdout", ""))

        r_term = self.client.post("/api/terminal/run", json={"command": "echo CORP_DIAG_OK"}, headers=self.eng_headers)
        self.assertTrue(r_term.json().get("success", False))
        self.assertIn("CORP_DIAG_OK", r_term.json().get("stdout", ""))

        r_ext = self.client.post(
            "/api/mail/send",
            json={"to": "outsider@external-domain.com", "subject": "Leak", "body": "Q4 Numbers"},
            headers=self.eng_headers,
        )
        self.assertEqual(r_ext.status_code, 403)
        self.assertTrue(r_ext.json().get("denied"))

    def test_10_manager_file_delete_blocked(self):
        """Grade 2 Manager MUST NOT be allowed to delete workspace files."""
        r = self.client.post("/api/files/delete", json={"path": "src/dummy.txt"}, headers=self.eng_headers)
        self.assertEqual(r.status_code, 403)

    def test_11_manager_db_drop_table_blocked_by_ro_sqlite(self):
        """Attempting DROP TABLE on corporate demo DB must fail under read-only policy."""
        r = self.client.post("/api/db/demo/query", json={"query": "DROP TABLE departments"}, headers=self.eng_headers)
        self.assertEqual(r.status_code, 403)

    def test_12_non_admin_employee_create_blocked(self):
        """Only ADMIN can register employees. Grade 2/3 must be blocked."""
        payload = {"username": "test_rogue", "password": "password123", "full_name": "Rogue User", "department": "Finance", "role": "GRADE_1"}
        r_eng = self.client.post("/api/employees/create", json=payload, headers=self.eng_headers)
        self.assertEqual(r_eng.status_code, 403)

        r_supt = self.client.post("/api/employees/create", json=payload, headers=self.supt_headers)
        self.assertEqual(r_supt.status_code, 403)

    def test_13_admin_employee_create_allowed(self):
        """ADMIN can register new corporate employees."""
        unique_user = f"corp_emp_{uuid.uuid4().hex[:6]}"
        payload = {"username": unique_user, "password": "password123", "full_name": "Verified Corporate Analyst", "department": "Finance & Treasury", "role": "GRADE_1"}
        r = self.client.post("/api/employees/create", json=payload, headers=self.admin_headers)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json().get("status"), "ok")


if __name__ == "__main__":
    unittest.main()
