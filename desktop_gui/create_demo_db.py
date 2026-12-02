from __future__ import annotations

import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "demo_db" / "corporate_demo.db"


def create_db() -> Path:
    """Create and seed the local Corporate Enterprise demo SQLite database."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        try:
            DB_PATH.unlink()
        except Exception:
            pass

    db = sqlite3.connect(DB_PATH)
    cur = db.cursor()

    cur.executescript("""
    PRAGMA foreign_keys = ON;

    -- 1. Corporate Departments & Cost Centers
    CREATE TABLE departments (
        dept_id INTEGER PRIMARY KEY,
        dept_code TEXT UNIQUE NOT NULL,
        dept_name TEXT NOT NULL,
        cost_center TEXT NOT NULL,
        annual_budget_usd REAL NOT NULL,
        headcount INTEGER NOT NULL,
        location TEXT NOT NULL,
        dept_head TEXT NOT NULL
    );

    -- 2. Corporate Directory (Employees)
    CREATE TABLE employees (
        employee_id INTEGER PRIMARY KEY,
        employee_code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        department TEXT NOT NULL,
        grade TEXT NOT NULL,
        title TEXT NOT NULL,
        office_location TEXT NOT NULL,
        manager_name TEXT,
        active INTEGER NOT NULL DEFAULT 1
    );

    -- 3. Quarterly Departmental Financials
    CREATE TABLE quarterly_financials (
        record_id INTEGER PRIMARY KEY,
        fiscal_quarter TEXT NOT NULL,
        dept_code TEXT NOT NULL,
        allocated_budget_usd REAL NOT NULL,
        actual_spend_usd REAL NOT NULL,
        revenue_impact_usd REAL NOT NULL,
        variance_pct REAL NOT NULL,
        status TEXT NOT NULL
    );

    -- 4. Enterprise Vendors & Contracts
    CREATE TABLE vendors_contracts (
        vendor_id INTEGER PRIMARY KEY,
        vendor_code TEXT UNIQUE NOT NULL,
        vendor_name TEXT NOT NULL,
        category TEXT NOT NULL,
        annual_contract_usd REAL NOT NULL,
        nda_status TEXT NOT NULL,
        soc2_certified INTEGER NOT NULL DEFAULT 1,
        renewal_date TEXT NOT NULL,
        risk_rating TEXT NOT NULL,
        account_owner TEXT NOT NULL
    );

    -- 5. Strategic Corporate Initiatives & Projects
    CREATE TABLE corporate_projects (
        project_id INTEGER PRIMARY KEY,
        project_code TEXT UNIQUE NOT NULL,
        project_name TEXT NOT NULL,
        department TEXT NOT NULL,
        sponsor TEXT NOT NULL,
        budget_usd REAL NOT NULL,
        spent_usd REAL NOT NULL,
        status TEXT NOT NULL,
        target_quarter TEXT NOT NULL
    );

    -- 6. Corporate Purchase Orders & Spend Invoices
    CREATE TABLE invoices_expenses (
        invoice_id INTEGER PRIMARY KEY,
        invoice_number TEXT UNIQUE NOT NULL,
        vendor_name TEXT NOT NULL,
        department TEXT NOT NULL,
        amount_usd REAL NOT NULL,
        expense_category TEXT NOT NULL,
        approval_status TEXT NOT NULL,
        submitted_date TEXT NOT NULL,
        notes TEXT
    );
    """)

    departments = [
        (1, "FIN", "Finance & Treasury", "CC-100", 2400000.0, 28, "HQ Floor 12", "Ananya Verma"),
        (2, "SEC", "Information Security & Compliance", "CC-200", 1850000.0, 19, "HQ Floor 9", "Vikram Nair"),
        (3, "LEG", "Legal & General Counsel", "CC-300", 1300000.0, 14, "HQ Floor 14", "Rohan Deshmukh"),
        (4, "ENG", "Corporate Platform & AI", "CC-400", 4800000.0, 62, "Tech Wing B", "Priya Sharma"),
        (5, "SLS", "Enterprise Sales & Deal Desk", "CC-500", 3100000.0, 44, "Client Center", "Neha Gupta"),
        (6, "PPL", "People Operations & HR", "CC-600", 1150000.0, 16, "HQ Floor 5", "Priya Kapoor"),
        (7, "EXC", "Executive Office & Strategy", "CC-010", 1600000.0, 9, "Executive Suite", "Dr. Arvind Rao"),
    ]
    cur.executemany("INSERT INTO departments VALUES (?, ?, ?, ?, ?, ?, ?, ?)", departments)

    employees = [
        (1, "CORP-101", "Ananya Iyer", "analyst_101@apexcorp.local", "Finance & Treasury", "G1", "Financial Operations Analyst", "Bengaluru HQ", "Ananya Verma", 1),
        (2, "CORP-102", "Ananya Verma", "cfo@apexcorp.local", "Finance & Treasury", "G3", "Chief Financial Officer", "Bengaluru HQ", "Dr. Arvind Rao", 1),
        (3, "CORP-201", "Vikram Nair", "secops@apexcorp.local", "Information Security & Compliance", "G3", "VP Information Security", "Bengaluru HQ", "Dr. Arvind Rao", 1),
        (4, "CORP-202", "Priya Sharma", "manager_202@apexcorp.local", "Corporate Platform & AI", "G2", "Senior Engineering Manager", "Bengaluru HQ", "Dr. Arvind Rao", 1),
        (5, "CORP-203", "Rohan Deshmukh", "legal@apexcorp.local", "Legal & General Counsel", "G3", "General Counsel", "Mumbai Legal Hub", "Dr. Arvind Rao", 1),
        (6, "CORP-204", "Priya Kapoor", "hr@apexcorp.local", "People Operations & HR", "G2", "Director of People Operations", "Bengaluru HQ", "Ananya Verma", 1),
        (7, "CORP-205", "Neha Gupta", "sales@apexcorp.local", "Enterprise Sales & Deal Desk", "G3", "VP Enterprise Sales", "Gurugram Office", "Dr. Arvind Rao", 1),
        (8, "CORP-303", "Dr. Arvind Rao", "director_303@apexcorp.local", "Executive Office & Strategy", "G3", "Managing Director & COO", "Executive Suite", "Board of Directors", 1),
        (9, "CORP-001", "System Administrator", "admin@apexcorp.local", "Information Security & Compliance", "ADMIN", "Chief Information Security Officer", "Security Ops Center", "Board Audit Committee", 1),
        (10, "CORP-206", "Kabir Mehta", "kabir.mehta@apexcorp.local", "Enterprise Sales & Deal Desk", "G2", "Senior Deal Desk Lead", "Mumbai Hub", "Neha Gupta", 1),
        (11, "CORP-207", "Meera Krishnan", "meera.k@apexcorp.local", "Finance & Treasury", "G2", "FP&A Controller", "Bengaluru HQ", "Ananya Verma", 1),
        (12, "CORP-208", "Siddharth Joshi", "siddharth.j@apexcorp.local", "Corporate Platform & AI", "G2", "Principal Infrastructure Architect", "Bengaluru HQ", "Priya Sharma", 1),
    ]
    cur.executemany("INSERT INTO employees VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", employees)

    quarterly_financials = [
        (1, "2026-Q4", "FIN", 600000.0, 578400.0, 0.0, -3.6, "UNDER_BUDGET"),
        (2, "2026-Q4", "SEC", 462500.0, 489200.0, 0.0, 5.8, "VARIANCE_REVIEW"),
        (3, "2026-Q4", "LEG", 325000.0, 312000.0, 0.0, -4.0, "ON_TRACK"),
        (4, "2026-Q4", "ENG", 1200000.0, 1295000.0, 2100000.0, 7.9, "APPROVAL_REQUIRED"),
        (5, "2026-Q4", "SLS", 775000.0, 742000.0, 8450000.0, -4.3, "EXCEEDED_REVENUE"),
        (6, "2026-Q4", "PPL", 287500.0, 279000.0, 0.0, -3.0, "ON_TRACK"),
        (7, "2026-Q3", "ENG", 1150000.0, 1138000.0, 1850000.0, -1.0, "ON_TRACK"),
        (8, "2026-Q3", "SLS", 740000.0, 725000.0, 7620000.0, -2.0, "EXCEEDED_REVENUE"),
    ]
    cur.executemany("INSERT INTO quarterly_financials VALUES (?, ?, ?, ?, ?, ?, ?, ?)", quarterly_financials)

    vendors = [
        (1, "VND-01", "FinCore Analytics Ltd", "Enterprise SaaS", 285000.0, "EXECUTED_V2.4", 1, "2027-01-15", "LOW", "Neha Gupta"),
        (2, "VND-02", "Vanguard Legal Partners", "External Counsel", 190000.0, "EXECUTED_V2.3", 1, "2026-12-31", "LOW", "Rohan Deshmukh"),
        (3, "VND-03", "Sentinel Cyber Assurance", "SOC2 Auditors", 145000.0, "EXECUTED_V2.4", 1, "2027-03-01", "LOW", "Vikram Nair"),
        (4, "VND-04", "Apex DataCenter Hosting", "On-Prem Colocation", 540000.0, "PENDING_RENEWAL", 1, "2026-12-20", "MEDIUM", "Siddharth Joshi"),
        (5, "VND-05", "Swift Logistics & Facilities", "Office Operations", 98000.0, "EXPIRED", 0, "2026-12-10", "HIGH", "Priya Kapoor"),
    ]
    cur.executemany("INSERT INTO vendors_contracts VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", vendors)

    projects = [
        (1, "PRJ-HELIOS", "Air-Gapped Sovereign AI Copilot Rollout", "Corporate Platform & AI", "Dr. Arvind Rao", 950000.0, 640000.0, "IN_PROGRESS", "2027-Q1"),
        (2, "PRJ-SOC2", "SOC2 Type II Continuous Compliance Audit", "Information Security & Compliance", "Vikram Nair", 210000.0, 168000.0, "IN_REVIEW", "2026-Q4"),
        (3, "PRJ-FIN-CLOS", "Q4 Financial Close & Board Earnings Deck", "Finance & Treasury", "Ananya Verma", 85000.0, 71000.0, "IN_PROGRESS", "2026-Q4"),
        (4, "PRJ-RENEW-27", "FinCore Enterprise Contract Renewal", "Enterprise Sales & Deal Desk", "Neha Gupta", 45000.0, 29000.0, "AT_RISK", "2026-Q4"),
    ]
    cur.executemany("INSERT INTO corporate_projects VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", projects)

    invoices = [
        (1, "INV-2026-441", "Sentinel Cyber Assurance", "Information Security & Compliance", 36250.0, "Audit Retainer", "APPROVED", "2026-11-18", "Q4 SOC2 Type II penetration verification tranche."),
        (2, "INV-2026-442", "Apex DataCenter Hosting", "Corporate Platform & AI", 45000.0, "Infrastructure", "PENDING_APPROVAL", "2026-11-28", "GPU rack lease & redundant fiber cross-connect."),
        (3, "INV-2026-443", "Vanguard Legal Partners", "Legal & General Counsel", 18400.0, "Legal Advisory", "APPROVED", "2026-11-22", "Mutual NDA v2.4 IP indemnity review."),
        (4, "INV-2026-444", "Swift Logistics & Facilities", "People Operations & HR", 8200.0, "Workspace Operations", "HOLD_NDA_EXPIRED", "2026-11-29", "On hold pending vendor NDA v2.4 signature & SOC2 waiver."),
    ]
    cur.executemany("INSERT INTO invoices_expenses VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", invoices)

    db.commit()
    db.close()
    return DB_PATH


if __name__ == "__main__":
    p = create_db()
    print(f"Created Corporate Demo DB at {p}")
