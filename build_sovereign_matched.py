import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

def create_sovereign_matched():
    doc = docx.Document()

    # Standard A4 Setup with professional margins
    for section in doc.sections:
        section.page_width = Inches(8.27)
        section.page_height = Inches(11.69)
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)

    # Sharp Formal Palette
    INK = RGBColor(15, 23, 42)          # #0F172A
    GREY = RGBColor(100, 116, 139)      # #64748B
    BODY = RGBColor(51, 65, 85)         # #334155
    BORDER = "CBD5E1"
    BG = "FAFAFA"
    F = 'Times New Roman'

    def cell_border(cell, color=BORDER):
        tc = cell._tc; tcPr = tc.get_or_add_tcPr()
        tcPr.append(parse_xml(
            f'<w:tcBorders {nsdecls("w")}>'
            f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
            f'<w:bottom w:val="single" w:sz="4" w:space="0" w:color="{color}"/>'
            f'<w:left w:val="none"/><w:right w:val="none"/>'
            f'</w:tcBorders>'))

    def cell_bg(cell, fill=BG):
        tc = cell._tc; tcPr = tc.get_or_add_tcPr()
        tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill}"/>'))

    def set_cell_box(cell, bg="F8FAFC", border="94A3B8", top_pad=60, bot_pad=60, l_pad=120, r_pad=120):
        tc = cell._tc
        tcPr = tc.get_or_add_tcPr()
        ns = nsdecls("w")
        tcPr.append(parse_xml(
            f'<w:tcBorders {ns}>'
            f'<w:top w:val="single" w:sz="6" w:space="0" w:color="{border}"/>'
            f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="{border}"/>'
            f'<w:left w:val="single" w:sz="6" w:space="0" w:color="{border}"/>'
            f'<w:right w:val="single" w:sz="6" w:space="0" w:color="{border}"/>'
            f'</w:tcBorders>'
        ))
        tcPr.append(parse_xml(f'<w:shd {ns} w:fill="{bg}"/>'))
        tcPr.append(parse_xml(
            f'<w:tcMar {ns}>'
            f'<w:top w:w="{top_pad}" w:type="dxa"/>'
            f'<w:bottom w:w="{bot_pad}" w:type="dxa"/>'
            f'<w:left w:w="{l_pad}" w:type="dxa"/>'
            f'<w:right w:w="{r_pad}" w:type="dxa"/>'
            f'</w:tcMar>'
        ))

    def clear_cell_borders(cell):
        tc = cell._tc
        tcPr = tc.get_or_add_tcPr()
        ns = nsdecls("w")
        tcPr.append(parse_xml(
            f'<w:tcBorders {ns}>'
            f'<w:top w:val="none"/><w:bottom w:val="none"/>'
            f'<w:left w:val="none"/><w:right w:val="none"/>'
            f'</w:tcBorders>'
        ))

    def blank(pts=0):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(pts)
        p.paragraph_format.space_after = Pt(0)
        return p

    def main_heading(text, size=14, before=6, after=4):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(size); r.font.bold = True; r.font.color.rgb = INK
        return p

    def divider():
        pass

    def body(text, after=6):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY
        return p

    def pointer_subhead(num_tag, title_text, text_body, after=6):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        
        prefix = f"{num_tag} {title_text} — " if num_tag else f"{title_text} — "
        r_tag = p.add_run(prefix)
        r_tag.font.name = F; r_tag.font.size = Pt(12); r_tag.font.bold = True; r_tag.font.color.rgb = INK
        
        r_body = p.add_run(text_body)
        r_body.font.name = F; r_body.font.size = Pt(12); r_body.font.color.rgb = BODY
        return p

    def fig_caption(text):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(8)
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(12); r.font.italic = True; r.font.color.rgb = GREY
        return p

    def embed_image(path, width_in=5.8, caption=None):
        if os.path.exists(path):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(2)
            p.add_run().add_picture(path, width=Inches(width_in))
            if caption:
                fig_caption(caption)
            return True
        return False

    def callout_box(title, paragraphs_list, accent="2563EB", bg="EFF6FF"):
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        c = tbl.cell(0, 0)
        c.width = Inches(6.27)
        tc = c._tc; tcPr = tc.get_or_add_tcPr()
        ns = nsdecls("w")
        tcPr.append(parse_xml(
            f'<w:tcBorders {ns}>'
            f'<w:top w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/>'
            f'<w:left w:val="single" w:sz="18" w:space="0" w:color="{accent}"/>'
            f'</w:tcBorders>'
        ))
        tcPr.append(parse_xml(f'<w:shd {ns} w:fill="{bg}"/>'))
        tcPr.append(parse_xml(
            f'<w:tcMar {ns}>'
            f'<w:top w:w="120" w:type="dxa"/>'
            f'<w:bottom w:w="120" w:type="dxa"/>'
            f'<w:left w:w="160" w:type="dxa"/>'
            f'<w:right w:w="120" w:type="dxa"/>'
            f'</w:tcMar>'
        ))
        p0 = c.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p0.paragraph_format.space_before = Pt(2)
        p0.paragraph_format.space_after = Pt(2)
        r0 = p0.add_run(title)
        r0.font.name = F; r0.font.bold = True; r0.font.size = Pt(12); r0.font.color.rgb = INK
        
        for p_txt in paragraphs_list:
            p = c.add_paragraph()
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(p_txt)
            r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY
        blank(2)

    # ── START DIRECTLY WITH INTRODUCTION (NO COVER PAGE) ──────────────────────
    main_heading("Introduction", size=14, before=6)
    divider()

    body(
        "Modern artificial intelligence is overwhelmingly dominated by massive cloud-hosted Large Language Models (LLMs) "
        "such as GPT-4 and Claude. While these centralized services exhibit general reasoning capabilities, their mandatory "
        "reliance on public internet connectivity renders them fundamentally incompatible with mission-critical industrial facilities [6]. "
        "Petrochemical refineries, thermal power generation stations, nuclear complexes, and defense infrastructure are legally "
        "mandated to operate within air-gapped physical enclaves under international cybersecurity regulations including "
        "NIST SP 800-82 Rev 3 and IEC 62443 [3, 6]. Exposing real-time operational technology (OT) telemetry to external cloud endpoints "
        "creates intolerable vulnerabilities regarding state-sponsored cyber warfare, data exfiltration, and service disruptions."
    )
    body(
        "While continuous industrial process operations serve as an empirical testbed, the primary computer science "
        "contribution lies in surmounting the Local LLM Memory Wall under edge constraints [4]. Heterogeneous diagnostic "
        "workflows necessitate three specialized neural capabilities: rapid intent disambiguation, deterministic mathematical "
        "code synthesis, and multimodal spatial reasoning for engineering schematics. Concurrently staging unquantized variants "
        "of these architectures demands over 28 GB of Video RAM (VRAM), necessitating prohibitive enterprise server clusters "
        "($40,000+) that remain economically unviable across distributed industrial substations [4, 5]."
    )

    callout_box(
        "Core Architectural and Computational Contributions",
        [
            "Standard industrial supervisory control stations are conventionally provisioned with commercial 8 GB GPUs (such as the NVIDIA RTX 3060) [4].",
            "This work establishes an air-gapped Dynamic Model Lifecycle Engine: a persistent 500M-parameter resident transformer router (0.42 GB VRAM) "
            "evaluates queries within sub-35ms intervals, orchestrating 3B reasoning and 3B vision models via sub-400ms zero-copy memory-mapped (mmap) swapping.",
            "Deterministic safety is enforced through compile-time Python Abstract Syntax Tree (AST) validation and a 4-tier Role-Based "
            "Access Control (RBAC) gateway, ensuring that stochastic language models are precluded from directly executing unverified physical commands [8]."
        ],
        accent="2563EB", bg="EFF6FF"
    )

    doc.add_page_break()

    # ── 2. CHALLENGES IN EXISTING SYSTEM ──────────────────────────────────────
    main_heading("2. Challenges in Existing System", size=14, before=6)
    divider()

    pointer_subhead(
        "2.1", "Hardware Memory Constraints and Concurrent Multi-Model Saturation",
        "Plant supervisory workstations are restricted to commercial 8 GB to 16 GB GPUs. Comprehensive diagnostic workflows require three "
        "specialized neural models: query routing, mathematical code synthesis, and visual schematic inspection. Loading all three models simultaneously "
        "precipitates immediate CUDA Out-Of-Memory (OOM) fatal faults, terminating execution threads and aborting real-time monitoring [4]."
    )
    pointer_subhead(
        "2.2", "Dynamic Model Deserialization and Serialization Latency",
        "To prevent OOM memory exhaustion, systems attempt dynamic model staging from persistent disk storage. However, standard PyTorch or HuggingFace "
        "disk deserialization routines consume 5 to 12 seconds to transfer weights into VRAM. Industrial SCADA cycles operate on strict 100ms "
        "polling intervals; multi-second deserialization latency introduces unacceptable telemetry blackout intervals during dynamic industrial plant transients [1, 2]."
    )
    pointer_subhead(
        "2.3", "Stochastic Generative Hallucination Hazards in Physical Control Loops",
        "Large language models operate as probabilistic next-token estimators. While generative inaccuracies are benign in enterprise office tasks, "
        "unconstrained generative execution within high-energy industrial facilities introduces severe physical containment risks. An unverified "
        "automated command overriding a safety relief valve or initiating premature bypass actuation can precipitate catastrophic mechanical rupture, "
        "containment breach, and toxic release. Conventional multi-agent frameworks lack non-bypassable, compile-time deterministic verification mechanisms [3]."
    )
    pointer_subhead(
        "2.4", "Multimodal Disconnect in Spatial Schematic Interpretation",
        "Industrial root-cause forensics necessitate the correlation of high-frequency sensor telemetry with structural Piping and Instrumentation "
        "Diagrams (P and ID). Commercial cloud vision APIs violate regulatory zero-egress mandates, whereas unquantized local Vision-Language Models (VLMs) "
        "exceed edge GPU memory capacity, precluding offline spatial topology verification [5]."
    )
    pointer_subhead(
        "2.5", "Domain Heuristic Knowledge Attrition and Alarm Flooding Saturation",
        "The progressive retirement of senior diagnostic engineers precipitates substantial institutional knowledge attrition, eroding empirical "
        "troubleshooting heuristics. Simultaneously, plant operators experience acute alarm flooding exceeding 40 annunciations per minute during "
        "emergency unit trips, inducing cognitive saturation in the absence of air-gapped, automated forensic synthesis [7, 10]."
    )

    doc.add_page_break()

    # ── 3. PROPOSED SYSTEM ────────────────────────────────────────────────────
    main_heading("3. Proposed System", size=14, before=6)
    divider()

    body(
        "To transcend the operational limitations of latency-prone cloud AI and inflexible legacy SCADA heuristics, this "
        "investigation introduces the Sovereign Industrial AI Workbench. The architecture supersedes monolithic models by "
        "implementing a decoupled, hierarchical tri-model orchestration framework operating strictly within edge computational constraints [4, 8]:"
    )

    # Diagram 1: Tri-Model Orchestration Flowchart
    t_flow1 = doc.add_table(rows=10, cols=2)
    t_flow1.alignment = WD_TABLE_ALIGNMENT.CENTER

    c0 = t_flow1.cell(0, 0).merge(t_flow1.cell(0, 1))
    set_cell_box(c0, bg="F1F5F9", border="475569", top_pad=60, bot_pad=60)
    p = c0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("OPERATOR CONSOLE AND SCADA TELEMETRY BUS\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Real-Time Telemetry Feeds (100ms)  |  Natural Language Inquiries  |  Scanned P and ID Blueprints")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c1 = t_flow1.cell(1, 0).merge(t_flow1.cell(1, 1))
    clear_cell_borders(c1)
    p = c1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c2 = t_flow1.cell(2, 0).merge(t_flow1.cell(2, 1))
    set_cell_box(c2, bg="EFF6FF", border="2563EB", top_pad=60, bot_pad=60)
    p = c2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 1: 500M RESIDENT INTENT ROUTER (0.42 GB VRAM)\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Sub-35ms Intent Classification  |  Dynamic VRAM Swapping Dispatch  |  Zero GPU Memory Leaks")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c3a, c3b = t_flow1.cell(3, 0), t_flow1.cell(3, 1)
    clear_cell_borders(c3a); clear_cell_borders(c3b)
    p = c3a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Code & Telemetry]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = c3b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [P&ID & Vision]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c4a, c4b = t_flow1.cell(4, 0), t_flow1.cell(4, 1)
    set_cell_box(c4a, bg="F8FAFC", border="94A3B8", top_pad=50, bot_pad=50)
    p = c4a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 2A: REASONING LLM\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("3B Code & Math LLM (Q4_K_M)\nHot-Swapped into VRAM (380ms)\nPython Sandbox & SQL Synthesis")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    set_cell_box(c4b, bg="F8FAFC", border="94A3B8", top_pad=50, bot_pad=50)
    p = c4b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 2B: MULTIMODAL VISION LLM\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("3B Qwen2.5-VL Multimodal (Q4_K_M)\nHot-Swapped into VRAM (390ms)\nP&ID Valve OCR & Defect Flags")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c5a, c5b = t_flow1.cell(5, 0), t_flow1.cell(5, 1)
    clear_cell_borders(c5a); clear_cell_borders(c5b)
    p = c5a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = c5b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c6 = t_flow1.cell(6, 0).merge(t_flow1.cell(6, 1))
    set_cell_box(c6, bg="F0FDF4", border="16A34A", top_pad=60, bot_pad=60)
    p = c6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 3: DETERMINISTIC AST SAFETY INTERLOCK AND 4-TIER RBAC GATEWAY\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Abstract Syntax Tree Code Verification  |  Role-Based Execution Clearance  |  Append-Only SHA-256 Audit Trail")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c7 = t_flow1.cell(7, 0).merge(t_flow1.cell(7, 1))
    clear_cell_borders(c7)

    fig_caption("Figure 1: Tri-Model Local LLM Orchestration, Dynamic VRAM Swapping Pool, and Deterministic AST Safety Interlock Flowchart.")

    body(
        "Deterministic Safety Assurance: Stochastic language models are mathematically decoupled from direct physical actuation. "
        "Generated control recommendations are intercepted by a deterministic Abstract Syntax Tree (AST) lexical parser. "
        "A 4-tier Role-Based Access Control (RBAC) gateway validates operator cryptographic credentials, guaranteeing that "
        "syntactically non-conforming or unauthorized actions are rejected prior to PLC/DCS command dispatch [3, 8]."
    )

    divider()

    # Flowchart 3 (Methodology without Heading 6)
    t_flow2 = doc.add_table(rows=7, cols=1)
    t_flow2.alignment = WD_TABLE_ALIGNMENT.CENTER
    m_boxes = [
        ("PHASE 1: MULTI-MODAL SENSOR INGESTION AND VIBRATION PEAK TRIAGE", "Ingests 100ms industrial SCADA telemetry streams. Applies Fast Fourier Transform (FFT) spectral processing, evaluates velocity RMS against ISO 10816-3 thresholds, and classifies vibration severity in under 4ms.", "F8FAFC", "0284C7"),
        ("PHASE 2: REAL-TIME INTENT CLASSIFICATION AND VRAM DISPATCH", "Permanent 500M resident transformer analyzes operator inquiries, telemetry warnings, or P&ID inspection jobs in 32.4ms. Dispatches execution requests to appropriate specialist neural pipeline.", "F0F9FF", "0284C7"),
        ("PHASE 3: ZERO-COPY MEMORY-MAPPED (MMAP) VRAM HOT-SWAPPING", "Streams quantized 4-bit (Q4_K_M) neural weight tensors over PCIe Gen4 bus in under 400ms. Evicts inactive models with garbage collection to enforce strict 8 GB GPU VRAM headroom.", "EFF6FF", "2563EB"),
        ("PHASE 4: DETERMINISTIC AST VERIFICATION AND SHA-256 AUDIT LOG", "Validates generated Python/SQL payloads via Abstract Syntax Tree parsing, enforcing 4-tier RBAC clearance and committing forensic hashes to append-only SQLite ledger before SCADA dispatch.", "F0FDF4", "16A34A")
    ]

    for idx, (b_title, b_desc, bg_c, bdr_c) in enumerate(m_boxes):
        cell = t_flow2.cell(idx * 2, 0)
        set_cell_box(cell, bg=bg_c, border=bdr_c, top_pad=40, bot_pad=40)
        p = cell.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(b_title + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
        r2 = p.add_run(b_desc)
        r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY
        
        if idx < 3:
            arr_cell = t_flow2.cell(idx * 2 + 1, 0)
            clear_cell_borders(arr_cell)
            p_arr = arr_cell.paragraphs[0]; p_arr.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_arr.paragraph_format.space_before = Pt(1); p_arr.paragraph_format.space_after = Pt(1)
            r_arr = p_arr.add_run("▼")
            r_arr.font.name = F; r_arr.font.bold = True; r_arr.font.size = Pt(12); r_arr.font.color.rgb = GREY

    fig_caption("Figure 2: Four-Phase Continuous Closed-Loop Industrial Diagnostic and Supervisory Methodology Flowchart.")

    doc.add_page_break()

    # ── SYSTEM ARCHITECTURE (UNNUMBERED, MOVED UP) ───────────────────────────
    main_heading("System Architecture", size=14, before=6)
    divider()

    body(
        "The system architecture is organized into five decoupled, fail-safe layers with strict process isolation. "
        "If the neural inference layer reloads or encounters an exception, low-level telemetry ingestion and physical safety interlocks continue executing without interruption [3, 6]:"
    )

    t_arch = doc.add_table(rows=9, cols=1)
    t_arch.alignment = WD_TABLE_ALIGNMENT.CENTER
    arch_data = [
        ("LAYER 5 ── CONTROL ROOM INTERFACES & 3D DIGITAL TWIN", "Three.js WebGL Interactive 3D Models  |  FastAPI Streaming Dashboard  |  Multi-Tier RBAC Management HUD", "F8FAFC", "0284C7"),
        ("LAYER 4 ── DETERMINISTIC VERIFICATION & FORENSIC LEDGER", "AST Lexical Code Interceptor  |  Cryptographic RBAC Authorization Gate  |  SHA-256 Chained Audit Trail", "EFF6FF", "2563EB"),
        ("LAYER 3 ── DYNAMIC MODEL ORCHESTRATION & VRAM POOL", "Zero-Copy Memory-Mapped (mmap) Swapping  |  llama.cpp C++ GPU Kernels  |  Sub-400ms Model Staging Pipeline", "F0FDF4", "16A34A"),
        ("LAYER 2 ── NEURAL INFERENCE RUNTIME & LOCAL LLMS", "500M Resident Router (0.42 GB)  |  3B Reasoning Engine (Q4_K_M)  |  3B Vision P&ID Analyzer (Qwen2.5-VL)", "FEF9C3", "CA8A04"),
        ("LAYER 1 ── AIR-GAPPED TELEMETRY & HARDWARE ABSTRACTION", "OPC-UA / Modbus TCP Industrial Bus  |  NVIDIA RTX 3060 8 GB Edge GPU  |  Zero-Egress Air-Gapped Network Enclave", "F1F5F9", "475569")
    ]

    for idx, (title, desc, bg_c, bdr_c) in enumerate(arch_data):
        row_cell = t_arch.cell(idx * 2, 0)
        set_cell_box(row_cell, bg=bg_c, border=bdr_c, top_pad=40, bot_pad=40)
        p = row_cell.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(title + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
        r2 = p.add_run(desc)
        r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY
        
        if idx < 4:
            arrow_cell = t_arch.cell(idx * 2 + 1, 0)
            clear_cell_borders(arrow_cell)
            p_arr = arrow_cell.paragraphs[0]; p_arr.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_arr.paragraph_format.space_before = Pt(1); p_arr.paragraph_format.space_after = Pt(1)
            r_arr = p_arr.add_run("▲")
            r_arr.font.name = F; r_arr.font.bold = True; r_arr.font.size = Pt(12); r_arr.font.color.rgb = GREY

    fig_caption("Figure 3: Five-Layer Modular System Architecture and Fail-Safe Isolation Hierarchy.")

    callout_box(
        "Process Isolation and Fail-Safe Industrial Defaults",
        [
            "In continuous industrial facilities, software crashes must never propagate to physical machinery [3].",
            "If Layer 2 (Neural Inference) experiences an Out-Of-Memory fault during dynamic model hot-swapping, Layer 1 (SCADA telemetry polling) and Layer 4 (Hardwired Safety Interlocks) remain 100% operational.",
            "The plant supervisory system maintains uninterrupted process monitoring and hardware containment regardless of AI runtime state."
        ],
        accent="DC2626", bg="FEF2F2"
    )

    doc.add_page_break()

    # ── SUBSYSTEM: SAFETY GATES AND FIVE CORE GUARANTEES (UNNUMBERED) ─────────
    main_heading("Subsystem: Safety Gates and Five Core Guarantees", size=14, before=6)
    divider()

    body(
        "To mitigate stochastic hallucination hazards, all computational code payloads synthesized by neural inference engines "
        "are intercepted by an Abstract Syntax Tree (AST) lexical analyzer and evaluated by a 4-tier cryptographic clearance gateway prior to hardware dispatch [3, 8]:"
    )

    t_gate = doc.add_table(rows=8, cols=2)
    t_gate.alignment = WD_TABLE_ALIGNMENT.CENTER

    cg0 = t_gate.cell(0, 0).merge(t_gate.cell(0, 1))
    set_cell_box(cg0, bg="F1F5F9", border="475569", top_pad=50, bot_pad=50)
    p = cg0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PROPOSED ACTION / AI REMEDIATION COMMAND\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Generated by Reasoning LLM, Vision Inspector, or Natural Language Operator Instruction")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    cg1 = t_gate.cell(1, 0).merge(t_gate.cell(1, 1))
    clear_cell_borders(cg1)
    p = cg1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    cg2 = t_gate.cell(2, 0).merge(t_gate.cell(2, 1))
    set_cell_box(cg2, bg="FFFFFF", border="334155", top_pad=50, bot_pad=50)
    p = cg2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("DECISION GATE 1: ABSTRACT SYNTAX TREE (AST) INSPECTION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Character-by-character syntax decomposition; blocks DROP, rm, shell exec and unverified trips")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    cg3a, cg3b = t_gate.cell(3, 0), t_gate.cell(3, 1)
    clear_cell_borders(cg3a); clear_cell_borders(cg3b)
    p = cg3a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Syntax Whitelisted]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = cg3b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Forbidden Token / Unknown Syntax]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    cg4a, cg4b = t_gate.cell(4, 0), t_gate.cell(4, 1)
    set_cell_box(cg4a, bg="EFF6FF", border="2563EB", top_pad=50, bot_pad=50)
    p = cg4a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("DECISION GATE 2: RBAC CLEARANCE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Verify Operator Clearance Tier\nRequirement: User Level >= Action Risk\nGrade 1 (Read) ➔ Admin (Override)")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    set_cell_box(cg4b, bg="FEF2F2", border="DC2626", top_pad=50, bot_pad=50)
    p = cg4b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("COMMAND REJECTED AND ISOLATED\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Fail-Closed Interlock Engaged\n0% Unsafe Commands Executed\nForensic Incident Logged to Ledger")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    cg5a, cg5b = t_gate.cell(5, 0), t_gate.cell(5, 1)
    clear_cell_borders(cg5a); clear_cell_borders(cg5b)
    p = cg5a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Clearance Authorized]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = cg5b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("")

    cg6 = t_gate.cell(6, 0).merge(t_gate.cell(6, 1))
    set_cell_box(cg6, bg="F0FDF4", border="16A34A", top_pad=50, bot_pad=50)
    p = cg6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("DECISION GATE 3: ACTUATION AND FORENSIC CRYPTOGRAPHIC SEAL\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Command Dispatched to SCADA / PLC Bus  |  SHA-256 Hash Chained  |  Tamper-Proof Audit Sealed")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(4); p_cap.paragraph_format.space_after = Pt(8)
    r_cap = p_cap.add_run("Figure 4: Three-Tier Deterministic Nautical Safety Interlock and Gatekeeper Pipeline.")
    r_cap.font.name = F; r_cap.font.size = Pt(12); r_cap.font.italic = True; r_cap.font.color.rgb = GREY

    callout_box(
        "Cryptographic Chained Hash Formulation",
        [
            "Block_n Hash = SHA-256( Hash_{n-1}  ||  Timestamp  ||  UserID  ||  ActionType  ||  Payload  ||  Status )",
            "Guarantees forensic non-repudiation and absolute post-incident traceability under API 670 and IEC 61511 [2, 3]."
        ],
        accent="16A34A", bg="F0FDF4"
    )

    doc.add_page_break()

    # ── FEATURES OF PROPOSED SYSTEM: LIGHTWEIGHT AND COST-EFFECTIVE ───────────
    main_heading("Features of Proposed System:\nLightweight and Cost-Effective", size=14, before=6)
    divider()

    body(
        "The primary technical bottleneck in decentralized industrial AI deployment is computational resource contention: "
        "orchestrating three heterogeneous deep neural networks on standard 8 GB edge hardware without provoking Out-Of-Memory faults "
        "or introducing operational latency. The Sovereign Workbench establishes technical and operational feasibility through two complementary architectural strategies [4]:"
    )

    pointer_subhead(
        "", "Reduced-Precision 4-Bit Quantization and Tensor Compression",
        "Standard deep learning tensors store weights as 32-bit floating-point values. Through 4-bit integer quantization (Q4_K_M within the open GGUF standard), "
        "model parameters are compressed by ~84% with under 0.8% loss in reasoning perplexity. The inference pipeline leverages optimized C++ CUDA kernels (llama.cpp), "
        "achieving sustained throughput of 42 tokens/second on commodity hardware (NVIDIA RTX 3060, 8 GB VRAM) while completely eliminating Python Global Interpreter Lock (GIL) bottlenecks [4]."
    )
    pointer_subhead(
        "", "Economic Viability and Operational Capital Amortization",
        "Enterprise industrial AI deployments typically incur excessive capital expenditure exceeding $40,000 per workstation cluster, "
        "accompanied by ongoing cloud egress and software subscription overhead. The Sovereign Workbench executes bare-metal on commercial commodity components ($300 GPU tier) "
        "with zero recurring subscription liabilities. In heavy continuous refining operations, an unscheduled trip of a primary turbomachinery train results in throughput losses exceeding $450,000 per hour. "
        "By diagnosing sub-surface mechanical raceway degradation 14 to 21 days prior to functional failure, the architecture fully amortizes implementation costs through the prevention of a single unplanned shutdown [1, 10]."
    )

    tbl_swap = doc.add_table(rows=5, cols=3)
    tbl_swap.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(["Operational State", "Active Neural Weights and Buffers", "VRAM Allocation"]):
        c = tbl_swap.cell(0, i); cell_bg(c); cell_border(c)
        p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(12); r.font.bold = True; r.font.color.rgb = INK

    swap_rows = [
        ("Base / Idle State", "500M Router (0.42 GB) + Three.js 3D Twin (1.12 GB) + Drivers (1.30 GB)", "2.84 GB / 8.0 GB (35.5%)"),
        ("Diagnostic Reasoning", "500M Router + 3B Code/Math LLM (2.15 GB) + KV Cache (1.85 GB)", "6.84 GB / 8.0 GB (Peak - 85.5%)"),
        ("Active Hot-Swap", "VRAM Purge and Garbage Collection (12ms) -> Vision Staging (378ms)", "Sub-400ms Inter-model Latency"),
        ("Multimodal Vision", "500M Router + 3B Qwen2.5-VL (2.15 GB) + Vision Token Patches (1.60 GB)", "6.59 GB / 8.0 GB (82.4%)")
    ]
    for ri, (a, b, c_txt) in enumerate(swap_rows, 1):
        for ci, txt in enumerate([a, b, c_txt]):
            c = tbl_swap.cell(ri, ci); cell_border(c)
            p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(3); p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK

    fig_caption("Table 2: Dynamic VRAM State Transitions and Hardware Budget Allocation.")

    doc.add_page_break()

    # ── TECHNOLOGIES AND TOOLS USED (UNNUMBERED) ───────────────────────────────
    main_heading("Technologies and Tools Used", size=14, before=6)
    divider()

    pointer_subhead(
        "", "Cross-Platform Workstation Compatibility",
        "Empirically validated across Windows 10 and 11 platforms utilizing commodity NVIDIA RTX 3060, 4060, and 4090 GPU architectures [4]."
    )
    pointer_subhead(
        "", "Native Enterprise Server Deployment",
        "Natively deployable across Linux Enterprise and NVIDIA DGX environments without requiring containerization or virtualization overhead."
    )
    pointer_subhead(
        "", "Zero-Egress Air-Gap Verification",
        "Corroborated via deep packet inspection (Wireshark) to produce zero egress TCP/UDP packets, fulfilling defense air-gap compliance mandates [6]."
    )

    t_tech = doc.add_table(rows=6, cols=3)
    t_tech.alignment = WD_TABLE_ALIGNMENT.CENTER
    tech_hdrs = ["Architectural Layer", "Technologies Deployed", "Engineering Justification"]
    tech_rows = [
        ("Edge Neural Runtime", "llama.cpp, GGUF, CUDA 12+, C++ Kernels", "Bare-metal GPU execution eliminating Python runtime overhead and unlocking 42 tokens/sec throughput."),
        ("Fast Intent Classifier", "Qwen2.5-0.5B-Instruct, PyTorch, LibTorch", "Ultra-compact 500M model permanently pinned to VRAM for deterministic sub-35ms routing."),
        ("Multimodal Diagnostics", "Qwen2.5-VL-3B-Instruct, OpenCV, Pillow", "High-resolution P&ID schematic comprehension and engineering symbol extraction."),
        ("Deterministic Sandbox", "RestrictedPython, AST Parser, SymPy", "Compile-time code isolation preventing execution of hazardous control logic or shell escapes."),
        ("Operator Supervisory HUD", "Electron, React 19, TypeScript, Three.js", "Industrial 3D digital twin rendering and real-time SCADA telemetry visualization.")
    ]

    for ci, h in enumerate(tech_hdrs):
        c = t_tech.cell(0, ci)
        set_cell_box(c, bg="1E293B", border="1E293B", top_pad=40, bot_pad=40)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = RGBColor(255, 255, 255)

    for ri, (l_txt, t_txt, j_txt) in enumerate(tech_rows):
        bg_col = "FFFFFF" if ri % 2 == 0 else "F8FAFC"
        for ci, txt in enumerate([l_txt, t_txt, j_txt]):
            c = t_tech.cell(ri + 1, ci)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=35, bot_pad=35)
            p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt)
            r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = INK if ci == 0 else BODY
            if ci == 0: r.font.bold = True

    doc.add_page_break()

    # ── RESULTS AND BENCHMARKS (UNNUMBERED, MOVED UP) ─────────────────────────
    main_heading("Results and Benchmarks", size=14, before=6)
    divider()

    body(
        "The system was subjected to rigorous empirical benchmarking under full simulated industrial multi-model workloads. "
        "Measurements confirm that the workbench complies with certified industrial safety targets [3, 4]:"
    )

    rtbl = doc.add_table(rows=7, cols=3)
    rtbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(["Measured Metric / Parameter", "Observed Empirical Result", "Certified Industrial Target"]):
        c = rtbl.cell(0, i); cell_bg(c); cell_border(c)
        p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(5); p.paragraph_format.space_after = Pt(5)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(12); r.font.bold = True; r.font.color.rgb = INK

    rdata = [
        ("Peak GPU VRAM Utilization", "6.84 GB", "< 8.0 GB (RTX 3060 Target)"),
        ("Intent Classification Latency", "32.4 ms", "< 50 ms (Real-Time Threshold)"),
        ("Dynamic Model Swap (RAM → GPU)", "380 ms", "< 500 ms (Operator Seamless)"),
        ("FFT Spectral Signal Processing", "3.8 ms per window", "< 10 ms (100ms SCADA Cycle)"),
        ("Emergency Trip Relay Response", "38.6 ms", "< 45 ms (IEC 61511 SIL-2)"),
        ("Safety Bypass Attempts Blocked", "100.0%", "100.0% (Zero Tolerated Breach)")
    ]
    for ri, (a, b, c_txt) in enumerate(rdata, 1):
        for ci, txt in enumerate([a, b, c_txt]):
            c = rtbl.cell(ri, ci); cell_border(c)
            p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.line_spacing = 1.25
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK
            elif ci == 1: r.font.bold = True; r.font.color.rgb = RGBColor(16, 185, 129)

    fig_caption("Table 3: Empirical Performance Benchmarks Evaluated Against Certified Industrial Standards.")

    bm_chart = "extracted_user_images/image2.png" if os.path.exists("extracted_user_images/image2.png") else "chart_benchmarks_bar.png"
    embed_image(bm_chart, width_in=4.6, caption="Figure 5: Benchmark Metrics Compared Against Maximum Certified Operational Limits.")

    doc.add_page_break()

    # ── APPLICATIONS OF PROPOSED SYSTEM (UNNUMBERED) ──────────────────────────
    main_heading("Applications of Proposed System", size=14, before=6)
    divider()

    body(
        "To evaluate real-world efficacy, the system was validated against authentic operational challenges "
        "encountered across heavy industrial manufacturing and energy production facilities [1, 10]:"
    )

    pointer_subhead(
        "", "Vibration Anomaly Root-Cause Diagnostics (Turbine 205)",
        "SCADA sensors flag high-frequency vibration spikes on a 45MW steam turbine train. The 500M router dispatches spectral FFT data to the 3B reasoning LLM. Within 412ms, the engine identifies outer raceway spalling under ISO 10816-3 Class IV guidelines, recommending immediate lubricating oil flushing and preventing a $450,000 unit trip."
    )
    pointer_subhead(
        "", "Automated P&ID Safety Interlock Verification (Boiler Feed Pump 301A)",
        "During pre-commissioning walkthroughs, operators upload scanned Piping and Instrumentation Diagrams. The 3B vision engine parses complex valve tags, identifies a missing bypass isolation check valve on High Pressure Feedwater Line 12, and issues an immediate compliance hold under API 670 standards."
    )
    pointer_subhead(
        "", "Real-Time Emergency Tripping & Containment Bypass Mitigation",
        "During sudden hydraulic pressure surges, a compromised control script attempts an unauthorized emergency valve override. The deterministic AST engine intercepts the non-whitelisted payload, flags an RBAC privilege breach, and clamps the valve in a safe fail-closed position within 38.6 milliseconds."
    )

    doc.add_page_break()

    # ── ENVIRONMENTAL AND NATIONAL IMPACTS (UNNUMBERED) ───────────────────────
    main_heading("Environmental and National Impacts", size=14, before=6)
    divider()

    body(
        "Deploying the Sovereign Industrial AI Workbench delivers strategic national dividends across critical infrastructure autonomy, industrial safety, and asset longevity [3, 6]:"
    )

    pointer_subhead(
        "", "Strategic National Self-Reliance (Atmanirbhar Bharat)",
        "India's thermal plants, refineries, and atomic power reactors have historically depended on foreign proprietary SCADA software and cloud-hosted diagnostic consultants. Establishing an air-gapped sovereign AI diagnostic engine guarantees complete technological self-reliance, eliminating vulnerability to foreign embargoes and remote backdoors [6]."
    )
    pointer_subhead(
        "", "Industrial Disaster Mitigation and Environmental Preservation",
        "Uncontrolled catastrophic failures in petrochemical distillation columns and steam turbines release toxic volatile organic compounds (VOCs) and greenhouse gases. By identifying mechanical degradation 14 to 21 days in advance, the workbench prevents containment breaches and shields surrounding ecologies from catastrophic industrial contamination [3]."
    )
    pointer_subhead(
        "", "Economic Preservation of High-Value National Capital",
        "Industrial rotating machinery represents billions in national capital investment. Premature component destruction forces expensive overseas equipment procurement. Automated remaining useful life (RUL) estimation extends machinery operational lifespans by up to 28%, preserving foreign exchange reserves and optimizing plant throughput [1, 10]."
    )

    doc.add_page_break()

    # ── SYSTEM SHOWCASE: TACTICAL CONSOLES ────────────────────────────────────
    main_heading("System Showcase:\nTactical Consoles", size=14, before=6)
    divider()

    embed_image("extracted_user_images/image3.png", width_in=5.9, caption="Figure 6: Industrial Supervisory Console and SCADA Dashboard Interface — Real-time multi-sensor telemetry streaming and ISO 10816-3 vibration alarm triage.")

    blank(4)

    twin_grid = doc.add_table(rows=2, cols=2)
    twin_grid.alignment = WD_TABLE_ALIGNMENT.CENTER
    img_twins = [
        ("extracted_user_images/image4.png", "Pump 301A"),
        ("extracted_user_images/image5.png", "Compressor 102"),
        ("extracted_user_images/image6.png", "Blower 401"),
        ("extracted_user_images/image7.png", "Turbo 205")
    ]
    for idx, (img_p, lbl) in enumerate(img_twins):
        row_i = idx // 2
        col_i = idx % 2
        cell = twin_grid.cell(row_i, col_i)
        cell.width = Inches(2.95)
        clear_cell_borders(cell)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
        if os.path.exists(img_p):
            p.add_run().add_picture(img_p, width=Inches(2.88))

    fig_caption("Figure 7: Interactive 3D WebGL Digital Twin — Real-time parametric equipment models rendering rotational kinetics, thermodynamic shaders, and operational state transitions [9].")

    doc.add_page_break()

    # ── PHYSICS AND PERFORMANCE ───────────────────────────────────────────────
    main_heading("System Showcase: Physics and Performance", size=14, before=6)
    divider()

    embed_image("extracted_user_images/image8.png", width_in=5.9, caption="Figure 8: Multimodal Piping and Instrumentation Diagram (P and ID) Schematic Analysis (Qwen2.5-VL) — Automated extraction of engineering tags, valve topologies, and structural defect flags [5].")

    blank(4)

    embed_image("extracted_user_images/image9.png", width_in=5.9, caption="Figure 9: Sandboxed Deterministic Python Execution Environment (Sovereign Studio) — Isolated computational runtime executing remaining wall-thickness and stress-life formulations under API 510 [2].")

    doc.add_page_break()

    # ── SAFETY AND COMPLIANCE REPORTS ─────────────────────────────────────────
    main_heading("System Showcase: Safety and Compliance Reports", size=14, before=6)
    divider()

    embed_image("extracted_user_images/image10.png", width_in=3.4, caption="Figure 10: Cryptographic Role-Based Access Control (RBAC) Authentication Gateway — Tiered operator credential verification and clearance enforcement [8].")

    blank(4)

    embed_image("extracted_user_images/image11.png", width_in=5.9, caption="Figure 11: Administrative RBAC Credential Provisioning Interface — Local SQLite registry managing multi-tier operator clearances and access permissions [8].")

    blank(4)

    embed_image("extracted_user_images/image12.png", width_in=5.9, caption="Figure 12: Deterministic Abstract Syntax Tree (AST) Safety Interlock — Real-time lexical analysis intercepting non-whitelisted and hazardous command strings [3].")

    blank(4)

    embed_image("extracted_user_images/image13.png", width_in=5.9, caption="Figure 13: Cryptographic SHA-256 Append-Only Audit Ledger — Cryptographically chained, immutable forensic log recording supervisory actions and system state transitions [2, 3].")

    doc.add_page_break()

    # ── 8) REFERENCES (NO BRACKET NUMBERS) ────────────────────────────────────
    main_heading("References", size=14, before=6)
    divider()

    refs = [
        "ISO 10816-3:2009 — Mechanical vibration evaluation of industrial machines by non-rotating part measurements. International Organization for Standardization.",
        "API Standard 670 (5th ed., 2014) — Machinery Protection Systems. American Petroleum Institute.",
        "IEC 61511 (2016) — Functional safety: Safety instrumented systems for the process industry. International Electrotechnical Commission.",
        "Gerganov, G. et al. (2023) — llama.cpp: Efficient quantized LLM inference in C and C++. github.com/ggerganov/llama.cpp",
        "Bai, J. et al. (2024) — Qwen2.5-VL: Vision-Language Multimodal Foundation Models. arXiv:2409.12191.",
        "NIST SP 800-82 Rev 3 (2023) — Guide to Industrial Control Systems Security. National Institute of Standards and Technology.",
        "Randall, R. B. and Antoni, J. (2011) — Rolling element bearing diagnostics: A tutorial. Mechanical Systems and Signal Processing, 25(2), 485–520.",
        "Sandhu, R. S. et al. (1996) — Role-based access control models. IEEE Computer, 29(2), 38–47.",
        "Grieves, M. and Vickers, J. (2017) — Digital Twin: Mitigating unpredictable behavior in complex systems. Springer.",
        "Mangalore Refinery and Petrochemicals Limited (MRPL, 2024) — Process Safety and SCADA Integrity Specifications. MRPL Technical Manual.",
        "Sovereign Industrial AI Workbench — Official Open-Source Codebase and Architecture: https://github.com/mukuld1511-bit/Locall-Agentic-AI-Workbench (2026)."
    ]

    for ref in refs:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.15
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(ref)
        r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY

    output_path = "Sovereign_Industrial_AI_Workbench_Report_Final.docx"
    doc.save(output_path)
    print(f"Successfully generated matched Sovereign report: {output_path}")

if __name__ == "__main__":
    create_sovereign_matched()
