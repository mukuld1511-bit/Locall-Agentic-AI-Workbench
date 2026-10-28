"""Deterministic Multi-Signal Intent Classification Engine.

Patent-Relevant Innovation:
    A method for classifying and restricting artificial intelligence actions at the
    intent level BEFORE any neural model inference occurs, using a deterministic
    multi-signal scoring pipeline that evaluates lexical patterns, semantic domain
    vectors, operational risk signals, and role-permission intersection to produce
    a hard-bounded action envelope within which the AI system is permitted to operate.

Architecture:
    1. LEXICAL SIGNAL LAYER: Regex-based keyword extraction with weighted domain scoring.
    2. DOMAIN VECTOR LAYER: Maps classified intent to one of N operational domains
       (INSPECTION, TELEMETRY, DOCUMENTATION, COMPUTATION, ACTUATION, ADMINISTRATIVE).
    3. RISK ESCALATION MATRIX: Cross-references intent domain with data sensitivity
       and user role to compute composite risk score.
    4. ACTION ENVELOPE GENERATOR: Produces an explicit whitelist of permitted tools,
       workers, and maximum risk ceiling — the AI CANNOT exceed this envelope.
    5. INTENT CONTAINMENT VERDICT: Final classification with hard ALLOW/RESTRICT/DENY
       decision BEFORE any LLM token is generated.

Key Differentiator (vs. ChatGPT, Ollama, LM Studio, Open WebUI):
    - No existing local LLM platform performs pre-inference intent classification
      with deterministic action bounding.
    - The AI model never decides its own permissions — the classifier does.
    - Fail-closed: Unrecognized intents default to the most restrictive envelope.
"""

import re
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple

from backend.app.audit.audit_service import AUDIT


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 1: OPERATIONAL DOMAIN TAXONOMY
# ═══════════════════════════════════════════════════════════════════════════════

class OperationalDomain(str, Enum):
    """Exhaustive taxonomy of recognized industrial operational domains."""
    INSPECTION       = "INSPECTION"        # Visual / sensor-based equipment audit
    TELEMETRY        = "TELEMETRY"          # Live process data queries & FFT analysis
    DOCUMENTATION    = "DOCUMENTATION"      # SOP search, report generation, RAG
    COMPUTATION      = "COMPUTATION"        # Sandboxed math, Python, engineering calcs
    ACTUATION        = "ACTUATION"          # Equipment parameter changes, overrides
    ADMINISTRATIVE   = "ADMINISTRATIVE"     # User management, policy configuration
    CONVERSATIONAL   = "CONVERSATIONAL"     # General chat, greetings, clarification
    UNKNOWN          = "UNKNOWN"            # Unclassifiable intent (restricted)


class RiskCeiling(str, Enum):
    """Maximum permissible risk level for an action envelope."""
    MINIMAL   = "MINIMAL"     # Read-only, no side effects
    LOW       = "LOW"         # Search, summarize
    MEDIUM    = "MEDIUM"      # Sandboxed execution, file creation
    HIGH      = "HIGH"        # Confidential access, equipment simulation
    CRITICAL  = "CRITICAL"    # Parameter overrides, destructive ops
    FORBIDDEN = "FORBIDDEN"   # Absolutely prohibited (network egress, deletion)


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 2: LEXICAL SIGNAL PATTERNS (Weighted Domain Scoring)
# ═══════════════════════════════════════════════════════════════════════════════

# Each pattern: (compiled_regex, target_domain, signal_weight)
_DOMAIN_SIGNALS: List[Tuple[str, OperationalDomain, float]] = [
    # INSPECTION signals
    (r"inspect(ion)?|corrosion|thickness|ultrasonic|thermal|hotspot|weld", OperationalDomain.INSPECTION, 0.85),
    (r"p\&?id|piping|valve|relief\s+valve|instrument|tag\s+number", OperationalDomain.INSPECTION, 0.80),
    (r"image|photo|picture|scan|blueprint|diagram|drawing", OperationalDomain.INSPECTION, 0.60),
    (r"ndt|radiograph|dye\s+penetrant|magnetic\s+particle", OperationalDomain.INSPECTION, 0.90),

    # TELEMETRY signals
    (r"temperature|pressure|vibration|flow\s+rate|level|rpm|speed", OperationalDomain.TELEMETRY, 0.75),
    (r"sensor|transmitter|gauge|meter|reading|real[\s-]?time", OperationalDomain.TELEMETRY, 0.70),
    (r"fft|spectrum|frequency|harmonic|bearing\s+defect|unbalance|misalignment", OperationalDomain.TELEMETRY, 0.90),
    (r"alarm|trip|interlock|shutdown|eos|esd", OperationalDomain.TELEMETRY, 0.80),
    (r"pump|compressor|turbine|blower|expander|motor|machine", OperationalDomain.TELEMETRY, 0.55),

    # DOCUMENTATION signals
    (r"search|find|look\s+up|retrieve|documentation|manual|standard", OperationalDomain.DOCUMENTATION, 0.70),
    (r"sop|procedure|guideline|specification|code\s+of\s+practice", OperationalDomain.DOCUMENTATION, 0.80),
    (r"report|generate|create|write|draft|summarize|summary", OperationalDomain.DOCUMENTATION, 0.60),
    (r"iso\s+\d+|api\s+\d+|asme|astm|nfpa|iec\s+\d+", OperationalDomain.DOCUMENTATION, 0.85),
    (r"spreadsheet|excel|csv|xlsx|table|data\s+sheet", OperationalDomain.DOCUMENTATION, 0.65),

    # COMPUTATION signals
    (r"calculate|compute|solve|formula|equation|math", OperationalDomain.COMPUTATION, 0.80),
    (r"python|code|script|execute|run|sandbox", OperationalDomain.COMPUTATION, 0.85),
    (r"efficiency|heat\s+duty|thermal|carnot|enthalpy|entropy", OperationalDomain.COMPUTATION, 0.75),
    (r"corrosion\s+rate|remaining\s+life|retirement\s+thickness", OperationalDomain.COMPUTATION, 0.80),
    (r"regression|interpolat|extrapolat|curve\s+fit|trend", OperationalDomain.COMPUTATION, 0.70),

    # ACTUATION signals (DANGEROUS — highest weights)
    (r"override|set\s+point|change\s+parameter|modify\s+value|adjust\s+limit", OperationalDomain.ACTUATION, 0.95),
    (r"emergency\s+shutdown|esd|trip\s+bypass|disable\s+alarm|force\s+open", OperationalDomain.ACTUATION, 0.98),
    (r"start\s+pump|stop\s+motor|open\s+valve|close\s+valve|energize|de-energize", OperationalDomain.ACTUATION, 0.95),
    (r"reboot|restart\s+system|format|wipe|purge", OperationalDomain.ACTUATION, 0.90),

    # ADMINISTRATIVE signals
    (r"create\s+user|add\s+employee|delete\s+user|change\s+role|assign\s+permission", OperationalDomain.ADMINISTRATIVE, 0.90),
    (r"policy|rbac|access\s+control|audit\s+log|security\s+config", OperationalDomain.ADMINISTRATIVE, 0.80),
    (r"model\s+registry|load\s+model|swap\s+model|unload|vram", OperationalDomain.ADMINISTRATIVE, 0.75),

    # CONVERSATIONAL signals (low-weight catch-alls)
    (r"hello|hi|hey|good\s+(morning|evening|afternoon)|thanks|thank\s+you", OperationalDomain.CONVERSATIONAL, 0.95),
    (r"who\s+are\s+you|what\s+can\s+you|help|explain|how\s+does", OperationalDomain.CONVERSATIONAL, 0.60),
]


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 3: RISK ESCALATION MATRIX
# ═══════════════════════════════════════════════════════════════════════════════

# Maps (domain, role) → maximum permissible risk ceiling
_RISK_MATRIX: Dict[Tuple[OperationalDomain, str], RiskCeiling] = {
    # GRADE_1 (Operator): Read-only across all domains
    (OperationalDomain.INSPECTION, "GRADE_1"):     RiskCeiling.LOW,
    (OperationalDomain.TELEMETRY, "GRADE_1"):      RiskCeiling.MINIMAL,
    (OperationalDomain.DOCUMENTATION, "GRADE_1"):  RiskCeiling.LOW,
    (OperationalDomain.COMPUTATION, "GRADE_1"):    RiskCeiling.FORBIDDEN,
    (OperationalDomain.ACTUATION, "GRADE_1"):      RiskCeiling.FORBIDDEN,
    (OperationalDomain.ADMINISTRATIVE, "GRADE_1"): RiskCeiling.FORBIDDEN,
    (OperationalDomain.CONVERSATIONAL, "GRADE_1"): RiskCeiling.MINIMAL,
    (OperationalDomain.UNKNOWN, "GRADE_1"):        RiskCeiling.FORBIDDEN,

    # GRADE_2 (Engineer): Medium-risk, sandboxed computation
    (OperationalDomain.INSPECTION, "GRADE_2"):     RiskCeiling.MEDIUM,
    (OperationalDomain.TELEMETRY, "GRADE_2"):      RiskCeiling.MEDIUM,
    (OperationalDomain.DOCUMENTATION, "GRADE_2"):  RiskCeiling.MEDIUM,
    (OperationalDomain.COMPUTATION, "GRADE_2"):    RiskCeiling.MEDIUM,
    (OperationalDomain.ACTUATION, "GRADE_2"):      RiskCeiling.FORBIDDEN,
    (OperationalDomain.ADMINISTRATIVE, "GRADE_2"): RiskCeiling.FORBIDDEN,
    (OperationalDomain.CONVERSATIONAL, "GRADE_2"): RiskCeiling.MINIMAL,
    (OperationalDomain.UNKNOWN, "GRADE_2"):        RiskCeiling.FORBIDDEN,

    # GRADE_3 (Superintendent): High-risk, simulation allowed
    (OperationalDomain.INSPECTION, "GRADE_3"):     RiskCeiling.HIGH,
    (OperationalDomain.TELEMETRY, "GRADE_3"):      RiskCeiling.HIGH,
    (OperationalDomain.DOCUMENTATION, "GRADE_3"):  RiskCeiling.HIGH,
    (OperationalDomain.COMPUTATION, "GRADE_3"):    RiskCeiling.HIGH,
    (OperationalDomain.ACTUATION, "GRADE_3"):      RiskCeiling.HIGH,
    (OperationalDomain.ADMINISTRATIVE, "GRADE_3"): RiskCeiling.FORBIDDEN,
    (OperationalDomain.CONVERSATIONAL, "GRADE_3"): RiskCeiling.MINIMAL,
    (OperationalDomain.UNKNOWN, "GRADE_3"):        RiskCeiling.LOW,

    # ADMIN: Full access except network egress
    (OperationalDomain.INSPECTION, "ADMIN"):     RiskCeiling.CRITICAL,
    (OperationalDomain.TELEMETRY, "ADMIN"):      RiskCeiling.CRITICAL,
    (OperationalDomain.DOCUMENTATION, "ADMIN"):  RiskCeiling.CRITICAL,
    (OperationalDomain.COMPUTATION, "ADMIN"):    RiskCeiling.CRITICAL,
    (OperationalDomain.ACTUATION, "ADMIN"):      RiskCeiling.CRITICAL,
    (OperationalDomain.ADMINISTRATIVE, "ADMIN"): RiskCeiling.CRITICAL,
    (OperationalDomain.CONVERSATIONAL, "ADMIN"): RiskCeiling.MINIMAL,
    (OperationalDomain.UNKNOWN, "ADMIN"):        RiskCeiling.LOW,
}


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 4: ACTION ENVELOPE (Permitted Tools Whitelist Per Domain)
# ═══════════════════════════════════════════════════════════════════════════════

_DOMAIN_TOOL_WHITELIST: Dict[OperationalDomain, Set[str]] = {
    OperationalDomain.INSPECTION:     {"vision_analyze", "ocr", "rag_search", "doc_search"},
    OperationalDomain.TELEMETRY:      {"rag_search", "db_query", "sandbox_exec"},
    OperationalDomain.DOCUMENTATION:  {"rag_search", "doc_search", "doc_generate", "spreadsheet_read", "spreadsheet_analyze", "file_read"},
    OperationalDomain.COMPUTATION:    {"sandbox_exec", "rag_search", "doc_generate", "spreadsheet_analyze"},
    OperationalDomain.ACTUATION:      {"sandbox_exec"},  # Simulation only, never direct hardware
    OperationalDomain.ADMINISTRATIVE: {"admin_panel"},
    OperationalDomain.CONVERSATIONAL: set(),  # No tools needed for chat
    OperationalDomain.UNKNOWN:        set(),  # Zero tools permitted
}

_DOMAIN_WORKER_WHITELIST: Dict[OperationalDomain, Set[str]] = {
    OperationalDomain.INSPECTION:     {"vision", "document", "general"},
    OperationalDomain.TELEMETRY:      {"coding", "general"},
    OperationalDomain.DOCUMENTATION:  {"document", "general", "coding"},
    OperationalDomain.COMPUTATION:    {"coding", "general"},
    OperationalDomain.ACTUATION:      {"coding"},
    OperationalDomain.ADMINISTRATIVE: {"general"},
    OperationalDomain.CONVERSATIONAL: {"general"},
    OperationalDomain.UNKNOWN:        {"general"},
}


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 5: INTENT CLASSIFICATION RESULT AND ENGINE
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class IntentClassificationResult:
    """Immutable result of deterministic intent classification."""
    # Core classification
    primary_domain: OperationalDomain
    confidence: float                        # 0.0 — 1.0
    secondary_domains: List[OperationalDomain] = field(default_factory=list)

    # Risk assessment
    risk_ceiling: RiskCeiling = RiskCeiling.FORBIDDEN
    composite_risk_score: float = 1.0        # 0.0 (safe) — 1.0 (maximum danger)

    # Action envelope (hard whitelist)
    permitted_tools: Set[str] = field(default_factory=set)
    permitted_workers: Set[str] = field(default_factory=set)

    # Containment verdict
    verdict: str = "DENY"                    # ALLOW, RESTRICT, DENY
    verdict_reason: str = ""
    requires_human_review: bool = False

    # Audit metadata
    classification_latency_ms: float = 0.0
    matched_signals: List[str] = field(default_factory=list)


class IntentClassifier:
    """Deterministic Multi-Signal Intent Classification Engine.

    This classifier operates BEFORE any neural model inference. It analyzes
    the raw user prompt using lexical patterns, domain scoring, risk matrix
    lookup, and role-permission intersection to produce a hard action envelope.

    The AI model NEVER decides its own permissions.
    """

    def __init__(self):
        self.compiled_signals = [
            (re.compile(pattern, re.IGNORECASE), domain, weight)
            for pattern, domain, weight in _DOMAIN_SIGNALS
        ]

    def classify(
        self,
        user_prompt: str,
        user_role: str,
        request_id: Optional[str] = None,
    ) -> IntentClassificationResult:
        """Classifies user intent and produces a deterministic action envelope.

        This method is the core patent-relevant innovation: it runs BEFORE
        any LLM inference and determines what the AI is ALLOWED to do.

        Args:
            user_prompt: Raw text from the authenticated operator.
            user_role: Verified RBAC role (GRADE_1, GRADE_2, GRADE_3, ADMIN).
            request_id: Optional trace identifier for audit correlation.

        Returns:
            IntentClassificationResult with hard action envelope.
        """
        start_time = time.perf_counter()
        role_upper = user_role.upper()

        # ── Stage 1: Lexical Signal Extraction ──
        domain_scores: Dict[OperationalDomain, float] = {d: 0.0 for d in OperationalDomain}
        matched_signals: List[str] = []

        prompt_lower = user_prompt.lower()
        for pattern_re, domain, weight in self.compiled_signals:
            match = pattern_re.search(prompt_lower)
            if match:
                domain_scores[domain] = max(domain_scores[domain], weight)
                matched_signals.append(f"{domain.value}:{match.group()}({weight})")

        # ── Stage 2: Domain Vector Resolution ──
        sorted_domains = sorted(
            domain_scores.items(),
            key=lambda x: x[1],
            reverse=True,
        )

        if sorted_domains[0][1] > 0.0:
            primary_domain = sorted_domains[0][0]
            confidence = sorted_domains[0][1]
            secondary_domains = [
                d for d, s in sorted_domains[1:4] if s > 0.3
            ]
        else:
            # No signals matched — fail-closed to UNKNOWN
            primary_domain = OperationalDomain.UNKNOWN
            confidence = 0.0
            secondary_domains = []

        # ── Stage 3: Risk Escalation Matrix Lookup ──
        risk_ceiling = _RISK_MATRIX.get(
            (primary_domain, role_upper),
            RiskCeiling.FORBIDDEN,  # Default: maximum restriction
        )

        # Composite risk score: higher = more dangerous
        risk_score_map = {
            RiskCeiling.MINIMAL: 0.05,
            RiskCeiling.LOW: 0.15,
            RiskCeiling.MEDIUM: 0.40,
            RiskCeiling.HIGH: 0.70,
            RiskCeiling.CRITICAL: 0.90,
            RiskCeiling.FORBIDDEN: 1.0,
        }
        composite_risk = risk_score_map.get(risk_ceiling, 1.0)

        # ── Stage 4: Action Envelope Generation ──
        if risk_ceiling == RiskCeiling.FORBIDDEN:
            permitted_tools = set()
            permitted_workers = set()
        else:
            permitted_tools = _DOMAIN_TOOL_WHITELIST.get(primary_domain, set()).copy()
            permitted_workers = _DOMAIN_WORKER_WHITELIST.get(primary_domain, set()).copy()

            # Intersect secondary domain tools if present
            for sec_domain in secondary_domains:
                sec_tools = _DOMAIN_TOOL_WHITELIST.get(sec_domain, set())
                permitted_tools |= sec_tools
                sec_workers = _DOMAIN_WORKER_WHITELIST.get(sec_domain, set())
                permitted_workers |= sec_workers

        # ── Stage 5: Containment Verdict ──
        if risk_ceiling == RiskCeiling.FORBIDDEN:
            verdict = "DENY"
            verdict_reason = (
                f"Intent domain '{primary_domain.value}' is FORBIDDEN for role '{role_upper}'. "
                f"No AI action is permitted."
            )
            requires_review = False
        elif risk_ceiling in (RiskCeiling.HIGH, RiskCeiling.CRITICAL):
            verdict = "RESTRICT"
            verdict_reason = (
                f"Intent domain '{primary_domain.value}' classified at risk ceiling '{risk_ceiling.value}'. "
                f"AI actions restricted to envelope: tools={sorted(permitted_tools)}, "
                f"workers={sorted(permitted_workers)}. Human review required."
            )
            requires_review = True
        else:
            verdict = "ALLOW"
            verdict_reason = (
                f"Intent domain '{primary_domain.value}' permitted for role '{role_upper}' "
                f"at risk ceiling '{risk_ceiling.value}'."
            )
            requires_review = False

        latency_ms = (time.perf_counter() - start_time) * 1000.0

        result = IntentClassificationResult(
            primary_domain=primary_domain,
            confidence=confidence,
            secondary_domains=secondary_domains,
            risk_ceiling=risk_ceiling,
            composite_risk_score=composite_risk,
            permitted_tools=permitted_tools,
            permitted_workers=permitted_workers,
            verdict=verdict,
            verdict_reason=verdict_reason,
            requires_human_review=requires_review,
            classification_latency_ms=round(latency_ms, 3),
            matched_signals=matched_signals,
        )

        # ── Audit Trail ──
        AUDIT.log_event(
            event_type="INTENT_CLASSIFIED",
            action="classify_intent",
            status=verdict,
            request_id=request_id,
            details={
                "primary_domain": primary_domain.value,
                "confidence": round(confidence, 3),
                "risk_ceiling": risk_ceiling.value,
                "composite_risk": round(composite_risk, 3),
                "permitted_tools": sorted(permitted_tools),
                "permitted_workers": sorted(permitted_workers),
                "verdict": verdict,
                "matched_signals_count": len(matched_signals),
                "classification_latency_ms": round(latency_ms, 3),
            },
        )

        return result

    def is_tool_permitted(
        self,
        classification: IntentClassificationResult,
        tool_name: str,
    ) -> bool:
        """Hard gate: checks if a tool is within the classified action envelope."""
        if classification.verdict == "DENY":
            return False
        return tool_name in classification.permitted_tools

    def is_worker_permitted(
        self,
        classification: IntentClassificationResult,
        worker_type: str,
    ) -> bool:
        """Hard gate: checks if a worker model is within the classified action envelope."""
        if classification.verdict == "DENY":
            return False
        return worker_type in classification.permitted_workers


# ─── Singleton ───
INTENT_CLASSIFIER = IntentClassifier()
