"""Spreadsheet Processing & Data Table Analyzer (CSV, TSV, XLSX).

Parses local CSV/TSV/XLSX files strictly on-premise with zero external upload.
Computes schema columns, missing values, unique counts, and numeric stats (min/max/avg/sum).
"""

import csv
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.app.core.config import GLOBAL_CONFIG


class LocalSpreadsheetOps:
    def _resolve_sheet_path(self, file_path: str) -> Path:
        p = Path(str(file_path or "").strip())
        if not p.is_absolute():
            p = (GLOBAL_CONFIG.BASE_DIR / p).resolve()
        else:
            p = p.resolve()
        return p

    def parse_sheet(
        self,
        file_path: str,
        filter_text: Optional[str] = None,
        limit_rows: int = 12,
    ) -> Dict[str, Any]:
        """Parse a local CSV/TSV/XLSX file and compute schema + numeric statistics."""
        p = self._resolve_sheet_path(file_path)
        if not p.exists() or not p.is_file():
            return {"success": False, "error": f"Spreadsheet not found: {file_path}"}

        headers: List[str] = []
        rows: List[List[Any]] = []
        sheets: List[str] = []
        ext = p.suffix.lower()

        if ext in (".csv", ".tsv"):
            delim = "\t" if ext == ".tsv" else ","
            with open(p, mode="r", encoding="utf-8", errors="replace") as f:
                raw = list(csv.reader(f, delimiter=delim))
                if raw:
                    headers = [str(h).strip() for h in raw[0]]
                    rows = raw[1:]
        elif ext in (".xlsx", ".xls"):
            try:
                import openpyxl
                wb = openpyxl.load_workbook(p, data_only=True)
                sheets = list(wb.sheetnames)
                ws = wb.active
                all_rows = [list(r) for r in ws.iter_rows(values_only=True)]
                if all_rows:
                    headers = [str(h or f"col_{i}") for i, h in enumerate(all_rows[0])]
                    rows = all_rows[1:]
            except Exception as exc:
                return {"success": False, "error": f"XLSX parse error: {exc}"}
        else:
            return {"success": False, "error": f"Unsupported spreadsheet extension '{ext}'. Use .csv, .tsv, or .xlsx."}

        if not headers:
            return {"success": False, "error": f"Spreadsheet '{p.name}' has no header row."}

        if filter_text and filter_text.strip():
            fq = filter_text.strip().lower()
            rows = [r for r in rows if any(fq in str(c or "").lower() for c in r)]

        numeric_stats: Dict[str, Dict[str, float]] = {}
        missing_counts: Dict[str, int] = {}
        for col_idx, col_name in enumerate(headers):
            nums: List[float] = []
            nulls = 0
            for r in rows:
                val = r[col_idx] if col_idx < len(r) else None
                if val is None or str(val).strip() == "":
                    nulls += 1
                    continue
                cleaned = str(val).strip().replace(",", "").replace("$", "").replace("%", "")
                try:
                    nums.append(float(cleaned))
                except ValueError:
                    continue
            missing_counts[col_name] = nulls
            if nums:
                numeric_stats[col_name] = {
                    "count": len(nums),
                    "sum": round(sum(nums), 2),
                    "avg": round(sum(nums) / len(nums), 2),
                    "min": round(min(nums), 2),
                    "max": round(max(nums), 2),
                }

        preview_rows = [
            {headers[i]: (r[i] if i < len(r) else "") for i in range(len(headers))}
            for r in rows[:max(1, min(int(limit_rows), 50))]
        ]

        return {
            "success": True,
            "file_path": str(p),
            "file_name": p.name,
            "sheets": sheets or [p.name],
            "row_count": len(rows),
            "columns": headers,
            "missing_counts": missing_counts,
            "numeric_stats": numeric_stats,
            "sample_rows": preview_rows,
            "status": "ANALYZED_ON_PREMISE",
        }

    def parse_corporate_sheet(self, file_path: str) -> Dict[str, Any]:
        return self.parse_sheet(file_path=file_path)

    def parse_sensor_data(self, file_path: str) -> Dict[str, Any]:
        return self.parse_sheet(file_path=file_path)


SPREADSHEET_OPS = LocalSpreadsheetOps()
