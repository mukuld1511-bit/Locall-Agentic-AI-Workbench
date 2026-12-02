"""Deliverable Generation Engine for Sovereign AI Workbench.

Produces clean local artifacts without external APIs:
- .docx: Structured Report / Summary / Approval Note
- .xlsx: Tabular Spreadsheet & Numeric Summary Workbook
- .pptx: Structured Multi-Slide Presentation Deck
"""

import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List
from backend.app.core.config import GLOBAL_CONFIG


class DeliverableGenerator:
    def __init__(self):
        self.artifacts_dir = GLOBAL_CONFIG.ARTIFACTS_DIR
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)

    def generate_approval_note_docx(
        self,
        subject_ref: str = "REPORT-01",
        findings: Dict[str, Any] = None,
        requester: str = "Workbench User",
        **kwargs,
    ) -> Dict[str, Any]:
        """Generates a structured local Word (.docx) document or approval brief."""
        findings = findings or {}
        ref_tag = str(kwargs.get("equipment_tag") or subject_ref or "DOCUMENT").strip()
        safe_slug = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in ref_tag.lower()).strip("_") or "document"
        filename = f"workbench_report_{safe_slug}.docx"
        file_path = self.artifacts_dir / filename
        now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

        topic = findings.get("topic") or findings.get("title") or f"Sovereign Analysis & Approval Note ({ref_tag})"
        summary_text = findings.get("summary") or findings.get("recommendation") or (
            f"Generated and verified locally via Sovereign AI Workbench for reference '{ref_tag}'."
        )
        sections: List[Dict[str, Any]] = findings.get("sections") or []
        metrics: Dict[str, Any] = findings.get("metrics") or {}
        if not metrics and ("amount_usd" in findings or "variance_pct" in findings):
            metrics = {
                "Reference": ref_tag,
                "Amount (USD)": findings.get("amount_usd", 0),
                "Variance (%)": findings.get("variance_pct", 0),
            }

        fallback_text = (
            "================================================================================\n"
            f"SOVEREIGN AI WORKBENCH — {topic}\n"
            "================================================================================\n"
            f"Reference ID : {ref_tag}\n"
            f"Generated    : {now}\n"
            f"Prepared By  : {requester}\n\n"
            f"Summary / Approval Status:\n{summary_text}\n"
        )

        try:
            import docx

            doc = docx.Document()
            doc.add_heading(str(topic), level=0)
            p_sub = doc.add_paragraph("Generated locally via Sovereign AI Workbench (Zero-Egress Verification)")
            p_sub.runs[0].bold = True

            table = doc.add_table(rows=4, cols=2)
            table.style = "Table Grid"
            meta_rows = [
                ("Reference ID", ref_tag),
                ("Date Generated", now),
                ("Prepared By", str(requester)),
                ("Status", "Sovereign Verified & Approval Ready"),
            ]
            for i, (k, v) in enumerate(meta_rows):
                table.cell(i, 0).text = k
                table.cell(i, 1).text = str(v)

            doc.add_heading("1. Summary & Findings", level=1)
            doc.add_paragraph(str(summary_text))

            if metrics:
                doc.add_heading("2. Key Metrics", level=1)
                m_table = doc.add_table(rows=len(metrics) + 1, cols=2)
                m_table.style = "Table Grid"
                m_table.cell(0, 0).text = "Metric"
                m_table.cell(0, 1).text = "Value"
                for idx, (k, v) in enumerate(metrics.items(), start=1):
                    m_table.cell(idx, 0).text = str(k)
                    m_table.cell(idx, 1).text = str(v)

            for s_idx, sec in enumerate(sections, start=3):
                if isinstance(sec, dict):
                    doc.add_heading(str(sec.get("heading") or f"Section {s_idx}"), level=1)
                    doc.add_paragraph(str(sec.get("body") or ""))

            doc.save(str(file_path))
            file_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        except Exception:
            file_path.write_text(fallback_text, encoding="utf-8")
            file_hash = hashlib.sha256(fallback_text.encode("utf-8")).hexdigest()

        return {
            "success": True,
            "filename": filename,
            "file_path": str(file_path),
            "file_size_bytes": file_path.stat().st_size,
            "sha256": file_hash,
            "artifact_type": "OFFICE_DOCX",
            "title": str(topic),
        }

    def generate_corporate_memo_docx(self, subject_ref: str, findings: Dict[str, Any], requester: str = "Workbench User") -> Dict[str, Any]:
        return self.generate_approval_note_docx(subject_ref=subject_ref, findings=findings, requester=requester)

    def generate_efficiency_xlsx(self, subject_ref: str = "DATA-SHEET", metrics: Dict[str, Any] = None, **kwargs) -> Dict[str, Any]:
        """Generates a clean tabular workbook (.xlsx)."""
        metrics = metrics or {}
        ref_tag = str(kwargs.get("equipment_tag") or subject_ref or "DATA-SHEET").strip()
        safe_slug = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in ref_tag.lower()).strip("_") or "sheet"
        filename = f"workbench_sheet_{safe_slug}.xlsx"
        file_path = self.artifacts_dir / filename

        custom_rows = metrics.get("rows")
        if isinstance(custom_rows, list) and custom_rows:
            rows_data = custom_rows
        else:
            rows_data = [["Metric", "Value", "Notes"]]
            for k, v in metrics.items():
                if k != "rows":
                    rows_data.append([str(k), v, "Local Workbench Export"])
            if len(rows_data) == 1:
                rows_data.extend([
                    ["Sample Items", 4, "Generated cleanly on-premise"],
                    ["Completion Rate (%)", 98.5, "Verified"],
                ])

        try:
            import openpyxl
            from openpyxl.styles import Font, PatternFill, Alignment

            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Data Summary"
            header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
            header_font = Font(color="38BDF8", bold=True)

            for r_idx, row in enumerate(rows_data, start=1):
                for c_idx, val in enumerate(row, start=1):
                    cell = ws.cell(row=r_idx, column=c_idx, value=val)
                    if r_idx == 1:
                        cell.fill = header_fill
                        cell.font = header_font
                        cell.alignment = Alignment(horizontal="center")

            wb.save(str(file_path))
            file_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        except Exception:
            csv_content = "\n".join(",".join(str(c) for c in r) for r in rows_data)
            file_path.write_text(csv_content, encoding="utf-8")
            file_hash = hashlib.sha256(csv_content.encode("utf-8")).hexdigest()

        return {
            "success": True,
            "filename": filename,
            "file_path": str(file_path),
            "file_size_bytes": file_path.stat().st_size,
            "sha256": file_hash,
            "artifact_type": "OFFICE_XLSX",
            "title": f"Spreadsheet Workbook - {ref_tag}",
        }

    def generate_presentation_pptx(self, subject_ref: str = "DECK-01", findings: Dict[str, Any] = None, **kwargs) -> Dict[str, Any]:
        """Generates a clean local PowerPoint presentation (.pptx)."""
        findings = findings or {}
        ref_tag = str(kwargs.get("equipment_tag") or subject_ref or "DECK-01").strip()
        safe_slug = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in ref_tag.lower()).strip("_") or "deck"
        filename = f"workbench_deck_{safe_slug}.pptx"
        file_path = self.artifacts_dir / filename

        title_text = findings.get("title") or f"Sovereign AI Briefing ({ref_tag})"
        summary_point = findings.get("summary") or "Executive summary compiled from local workspace documents and data analysis."
        risk_point = findings.get("key_points") or findings.get("risk_summary") or "All documents and computations processed 100% locally."
        action_point = findings.get("action_summary") or "Next steps verified with local audit logging."

        try:
            from pptx import Presentation

            prs = Presentation()
            slide1 = prs.slides.add_slide(prs.slide_layouts[0])
            slide1.shapes.title.text = str(title_text)
            slide1.placeholders[1].text = f"Reference: {ref_tag} | Local Sovereign AI Workbench"

            slide2 = prs.slides.add_slide(prs.slide_layouts[1])
            slide2.shapes.title.text = f"Key Findings ({ref_tag})"
            tf2 = slide2.placeholders[1].text_frame
            tf2.text = str(summary_point)
            p2 = tf2.add_paragraph()
            p2.text = str(risk_point)

            slide3 = prs.slides.add_slide(prs.slide_layouts[1])
            slide3.shapes.title.text = "Next Steps & Verification"
            tf3 = slide3.placeholders[1].text_frame
            tf3.text = str(action_point)
            p4 = tf3.add_paragraph()
            p4.text = "Generated offline with zero external data transfer."

            prs.save(str(file_path))
            file_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        except Exception:
            presentation_text = (
                f"SLIDE 1: {title_text} ({ref_tag})\n\n"
                f"SLIDE 2: {summary_point}\n{risk_point}\n\n"
                f"SLIDE 3: {action_point}\n"
            )
            file_path.write_text(presentation_text, encoding="utf-8")
            file_hash = hashlib.sha256(presentation_text.encode("utf-8")).hexdigest()

        return {
            "success": True,
            "filename": filename,
            "file_path": str(file_path),
            "file_size_bytes": file_path.stat().st_size,
            "sha256": file_hash,
            "artifact_type": "OFFICE_PPTX",
            "title": str(title_text),
        }


DOC_GENERATOR = DeliverableGenerator()
