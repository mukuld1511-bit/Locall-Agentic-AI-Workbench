"""Local OCR & Text Extraction Wrapper backed by LocalDocumentAnalyzer.

Delegates local .pdf, .docx, .pptx, .xlsx, .csv, .txt, and .md parsing to
tools.documents.doc_analyzer.DOCUMENT_ANALYZER without duplicating extraction logic.
"""

from pathlib import Path
from typing import Any, Dict

from tools.documents.doc_analyzer import DOCUMENT_ANALYZER


class LocalOCREngine:
    def process_document(self, file_path: str, query: str = "") -> Dict[str, Any]:
        """Extract text and structured fields from a local file via DOCUMENT_ANALYZER."""
        res = DOCUMENT_ANALYZER.analyze(file_path=file_path, query=query)
        if not res.get("success"):
            return res
        meta = res.get("metadata", {})
        stats = res.get("statistics", {})
        return {
            "success": True,
            "file_path": str(file_path),
            "extracted_text": res.get("extracted_text", ""),
            "structured_fields": {
                "source_file": meta.get("file_name") or Path(str(file_path)).name,
                "format": meta.get("format"),
                "word_count": stats.get("word_count"),
                "char_count": stats.get("char_count"),
                "line_count": stats.get("line_count"),
                "headings": res.get("headings", []),
                "entities": res.get("entities", {}),
                "status": res.get("status", "ANALYZED_LOCAL"),
            },
        }


OCR_ENGINE = LocalOCREngine()
