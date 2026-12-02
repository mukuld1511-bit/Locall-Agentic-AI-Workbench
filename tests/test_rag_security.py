"""Tests for Pre-Retrieval RAG Access Control and Document Filtering (Corporate KB)."""

import unittest
from rag.engine import RAG_ENGINE


class TestRAGSecurity(unittest.TestCase):
    def test_grade_1_cannot_retrieve_confidential_soc2_doc(self):
        res = RAG_ENGINE.search(
            query="SOC2 incident response CC6.1 audit escalation",
            role="GRADE_1",
            user_id="usr_analyst_101",
        )
        self.assertTrue(res["success"])
        for r in res["results"]:
            self.assertEqual(r["classification"], "PUBLIC_INTERNAL")
        self.assertGreater(res["security_metrics"]["docs_excluded_by_security_filter"], 0)

    def test_grade_3_can_retrieve_confidential_soc2_doc(self):
        res = RAG_ENGINE.search(
            query="SOC2 incident response CC6.1 audit escalation",
            role="GRADE_3",
            user_id="usr_director_303",
        )
        self.assertTrue(res["success"])
        classifications = [r["classification"] for r in res["results"]]
        self.assertIn("CONFIDENTIAL", classifications)

    def test_highly_confidential_excluded_from_standard_rag(self):
        res = RAG_ENGINE.search(
            query="Project Helios M&A valuation compensation committee",
            role="GRADE_3",
            user_id="usr_director_303",
        )
        for r in res["results"]:
            self.assertNotEqual(r["classification"], "HIGHLY_CONFIDENTIAL")


if __name__ == "__main__":
    unittest.main()
