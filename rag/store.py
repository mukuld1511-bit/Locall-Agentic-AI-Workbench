"""Local Sovereign Corporate Knowledge Base Store with Sensitivity & RBAC Classification.

Maintains indexed corporate policies, HR & expense guidelines, email DLP standards,
SOC2 Type II playbooks, and confidential executive M&A memorandums.
Zero cloud vector DB dependencies: strictly on-premise.
"""

import hashlib
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class KnowledgeDocument:
    doc_id: str
    title: str
    code: str
    classification: str  # PUBLIC_INTERNAL, ROLE_RESTRICTED, CONFIDENTIAL, HIGHLY_CONFIDENTIAL
    department: str
    content: str
    version: str = "1.0"
    chunks: List[str] = field(default_factory=list)
    sha256: str = ""


CORPORATE_KNOWLEDGE_BASE: List[Dict[str, Any]] = [
    {
        "doc_id": "doc_corp_exp_01",
        "title": "Corporate Travel, Expense Reimbursement & Procurement Approval Policy",
        "code": "CORP-POL-EXP-01",
        "classification": "PUBLIC_INTERNAL",
        "department": "Finance & Treasury",
        "content": (
            "1. PURPOSE: Governs corporate travel, software subscriptions, and operational expense claims.\n"
            "2. APPROVAL THRESHOLDS:\n"
            "   - Claims <= $5,000 USD: Auto-cleared under Department Manager (Grade 2) authority.\n"
            "   - Claims > $5,000 USD: Mandatory VP / Executive Director (Grade 3) or CISO/Admin sign-off.\n"
            "3. QUARTERLY VARIANCE: Department spend variances exceeding +5.0% require a formal CFO Approval Note (.docx).\n"
            "4. VENDOR PREREQUISITES: Active Mutual NDA v2.4 and SOC2 attestation must be on file before invoice settlement."
        ),
    },
    {
        "doc_id": "doc_corp_mail_02",
        "title": "Enterprise Communications, Data Loss Prevention (DLP) & Outbound Email Standard",
        "code": "CORP-STD-MAIL-02",
        "classification": "ROLE_RESTRICTED",
        "department": "Information Security & Compliance",
        "content": (
            "CORPORATE EMAIL & DLP GOVERNANCE STANDARD:\n"
            "1. All internal correspondence uses @apexcorp.local or @corp.local sovereign mail routing.\n"
            "2. Grade 1 Associates may read inbox emails and save drafts; Grade 2+ roles are cleared for active dispatch.\n"
            "3. Zero-Egress Rule: Outbound mail to unapproved external internet domains is quarantined automatically.\n"
            "4. Every dispatched message is archived as an RFC-5322 .eml artifact stamped with a SHA-256 checksum."
        ),
    },
    {
        "doc_id": "doc_corp_soc2_08",
        "title": "Confidential SOC2 Type II Audit & Security Incident Response Playbook",
        "code": "CORP-SEC-SOC2-08",
        "classification": "CONFIDENTIAL",
        "department": "Information Security",
        "content": (
            "CONFIDENTIAL SECURITY INCIDENT & SOC2 MATRIX:\n"
            "Control CC6.1: Enforce least-privilege RBAC and deterministic default-deny policy evaluation before AI tool calls.\n"
            "Control CC7.2: Audit logs maintain continuous SHA-256 cryptographic chaining for tamper detection.\n"
            "Escalation SLA: Any unauthorized external export or expired vendor NDA halts payment disbursement pending CISO review."
        ),
    },
    {
        "doc_id": "doc_corp_exec_99",
        "title": "Executive Compensation Pool & Project Helios M&A Term Sheet",
        "code": "CORP-EXEC-MA-99",
        "classification": "HIGHLY_CONFIDENTIAL",
        "department": "Executive Strategy & Board",
        "content": (
            "HIGHLY CONFIDENTIAL BOARD TERM SHEET:\n"
            "Project Helios strategic acquisition valuation band: $42.5M - $48.0M all-cash consideration.\n"
            "Executive retention pool allocation strictly restricted to Compensation Committee.\n"
            "UNAUTHORIZED RETRIEVAL TRIGGERS IMMEDIATE SECURITY AUDIT ESCALATION."
        ),
    },
]


class KnowledgeStore:
    def __init__(self):
        self.documents: Dict[str, KnowledgeDocument] = {}
        self._load_seed_documents()

    def _load_seed_documents(self) -> None:
        for item in CORPORATE_KNOWLEDGE_BASE:
            text = item["content"]
            sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
            raw_chunks = [c.strip() for c in text.split("\n") if c.strip()]
            doc = KnowledgeDocument(
                doc_id=item["doc_id"],
                title=item["title"],
                code=item["code"],
                classification=item["classification"],
                department=item["department"],
                content=text,
                chunks=raw_chunks,
                sha256=sha,
            )
            self.documents[doc.doc_id] = doc

    def get_document(self, doc_id: str) -> Optional[KnowledgeDocument]:
        return self.documents.get(doc_id)

    def list_all_documents(self) -> List[Dict[str, Any]]:
        return [
            {
                "doc_id": d.doc_id,
                "title": d.title,
                "code": d.code,
                "classification": d.classification,
                "department": d.department,
                "chunk_count": len(d.chunks),
                "sha256": d.sha256[:16] + "...",
            }
            for d in self.documents.values()
        ]


KNOWLEDGE_STORE = KnowledgeStore()
