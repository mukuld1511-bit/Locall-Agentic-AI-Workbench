import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

def create_formal_project_report():
    doc = docx.Document()

    # Standard A4 Setup with professional 1-inch margins
    for section in doc.sections:
        section.page_width = Inches(8.27)
        section.page_height = Inches(11.69)
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)

    # Sharp Formal Palette
    INK = RGBColor(15, 23, 42)          # Sharp near-black slate
    GREY = RGBColor(100, 116, 139)      # Slate grey
    BODY = RGBColor(51, 65, 85)         # Crisp slate charcoal
    BORDER = "CBD5E1"
    BG = "FAFAFA"
    
    # Crisp technical sans-serif
    F = 'Segoe UI'

    # ── XML & Cell Helpers ───────────────────────────────────────────────────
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

    # ── Text & Typography Helpers ─────────────────────────────────────────────
    def blank(pts=0):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(pts)
        p.paragraph_format.space_after = Pt(0)
        return p

    def big(text, size=24, color=INK, align=WD_ALIGN_PARAGRAPH.CENTER, after=6, before=0):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(size); r.font.bold = True; r.font.color.rgb = color
        return p

    def label(text, size=10, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4, before=0):
        p = doc.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(size); r.font.color.rgb = color
        return p

    def main_heading(text, size=24, before=6, after=4):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(size); r.font.bold = True; r.font.color.rgb = INK
        return p

    def divider(after=8):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(after)
        r = p.add_run("─" * 46)
        r.font.name = F; r.font.size = Pt(7.5); r.font.color.rgb = GREY

    def body(text, after=6):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(10); r.font.color.rgb = BODY
        return p

    def body_bold_inline(parts, after=6):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        for text, is_b in parts:
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(10)
            r.font.color.rgb = INK if is_b else BODY
            r.font.bold = is_b
        return p

    def pointer_subhead(num_tag, title_text, text_body, after=6):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        
        r_tag = p.add_run(num_tag + " " + title_text + " — ")
        r_tag.font.name = F; r_tag.font.size = Pt(10); r_tag.font.bold = True; r_tag.font.color.rgb = INK
        
        r_body = p.add_run(text_body)
        r_body.font.name = F; r_body.font.size = Pt(10); r_body.font.color.rgb = BODY
        return p

    def fig_caption(text):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(8)
        r = p.add_run(text)
        r.font.name = F; r.font.size = Pt(8.5); r.font.italic = True; r.font.color.rgb = GREY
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

    def callout_box(title, paragraphs_list, accent="2563EB", bg="F8FAFC"):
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
        r0.font.name = F; r0.font.bold = True; r0.font.size = Pt(9.5); r0.font.color.rgb = INK
        
        for p_txt in paragraphs_list:
            p = c.add_paragraph()
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.2
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(p_txt)
            r.font.name = F; r.font.size = Pt(9); r.font.color.rgb = BODY
        blank(2)

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 1 ─ MINIMALIST COVER PAGE (PROJECT - 01 + CENTERED PIET LOGO)
    # ══════════════════════════════════════════════════════════════════════════
    blank(10)

    p_proj = doc.add_paragraph()
    p_proj.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_proj.paragraph_format.space_before = Pt(0)
    p_proj.paragraph_format.space_after = Pt(16)
    r_proj = p_proj.add_run("PROJECT - 01")
    r_proj.font.name = F; r_proj.font.size = Pt(14); r_proj.font.bold = True
    r_proj.font.color.rgb = RGBColor(14, 116, 144)

    piet_logo_file = "piet_main_logo.png" if os.path.exists("piet_main_logo.png") else "piet_logo.png"
    if os.path.exists(piet_logo_file):
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_logo.paragraph_format.space_before = Pt(0)
        p_logo.paragraph_format.space_after = Pt(18)
        p_logo.add_run().add_picture(piet_logo_file, width=Inches(1.8))

    big("Local LLM-Based Sovereign\nIndustrial AI Workbench", size=26, align=WD_ALIGN_PARAGRAPH.CENTER, after=6)
    label("Air-Gapped Autonomous Multi-Model Decision Support and Diagnostics for Mission-Critical Infrastructure", size=10, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=12)

    p_line = doc.add_paragraph()
    p_line.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_line.paragraph_format.space_before = Pt(0)
    p_line.paragraph_format.space_after = Pt(14)
    r_l = p_line.add_run("─" * 40)
    r_l.font.name = F; r_l.font.size = Pt(8); r_l.font.color.rgb = RGBColor(203, 213, 225)

    p_nm = doc.add_paragraph()
    p_nm.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_nm.paragraph_format.space_before = Pt(0); p_nm.paragraph_format.space_after = Pt(2)
    r_nm = p_nm.add_run("Mukul")
    r_nm.font.name = F; r_nm.font.size = Pt(13); r_nm.font.bold = True; r_nm.font.color.rgb = INK

    p_rl = doc.add_paragraph()
    p_rl.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_rl.paragraph_format.space_before = Pt(0); p_rl.paragraph_format.space_after = Pt(2)
    r_rl = p_rl.add_run("Roll No. 28240613  |  B.Tech. CSE (AI & ML)")
    r_rl.font.name = F; r_rl.font.size = Pt(9.5); r_rl.font.color.rgb = GREY

    p_inst = doc.add_paragraph()
    p_inst.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_inst.paragraph_format.space_before = Pt(0); p_inst.paragraph_format.space_after = Pt(22)
    r_inst = p_inst.add_run("Panipat Institute of Engineering and Technology (PIET)")
    r_inst.font.name = F; r_inst.font.size = Pt(9.5); r_inst.font.bold = True; r_inst.font.color.rgb = INK

    sig_tbl = doc.add_table(rows=1, cols=2)
    sig_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for ci in range(2):
        c = sig_tbl.cell(0, ci)
        c.width = Inches(3.13)
        clear_cell_borders(c)

    c_hod = sig_tbl.cell(0, 0)
    p_h = c_hod.paragraphs[0]
    p_h.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_h.paragraph_format.space_before = Pt(0); p_h.paragraph_format.space_after = Pt(2)
    p_h.paragraph_format.line_spacing = 1.15
    r_line = p_h.add_run("____________________________________\n")
    r_line.font.name = F; r_line.font.size = Pt(9); r_line.font.color.rgb = GREY
    r_hn = p_h.add_run("Prof. (Dr.) Devendra\n")
    r_hn.font.name = F; r_hn.font.bold = True; r_hn.font.size = Pt(9.5); r_hn.font.color.rgb = INK
    r_hd = p_h.add_run("Head of Department (HOD)\nDepartment of CSE (AI & ML)")
    r_hd.font.name = F; r_hd.font.size = Pt(8.5); r_hd.font.color.rgb = GREY

    c_sup = sig_tbl.cell(0, 1)
    p_s = c_sup.paragraphs[0]
    p_s.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_s.paragraph_format.space_before = Pt(0); p_s.paragraph_format.space_after = Pt(2)
    p_s.paragraph_format.line_spacing = 1.15
    r_line = p_s.add_run("____________________________________\n")
    r_line.font.name = F; r_line.font.size = Pt(9); r_line.font.color.rgb = GREY
    r_sn = p_s.add_run("Dr. Richa Chaudhary\n")
    r_sn.font.name = F; r_sn.font.bold = True; r_sn.font.size = Pt(9.5); r_sn.font.color.rgb = INK
    r_sd = p_s.add_run("Lab Incharge | Project Supervisor\nDepartment of CSE (AI & ML)")
    r_sd.font.name = F; r_sd.font.size = Pt(8.5); r_sd.font.color.rgb = GREY

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 2 ─ 1. INTRODUCTION
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("1. Introduction", size=24, before=6)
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

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 3 ─ 2. CHALLENGES IN EXISTING SYSTEM
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("2. Challenges in Existing System", size=24, before=6)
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

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 4 ─ 3. PROPOSED SYSTEM
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("3. Proposed System", size=24, before=6)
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
    p = c0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("OPERATOR CONSOLE AND SCADA TELEMETRY BUS\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Real-Time Telemetry Feeds (100ms)  |  Natural Language Inquiries  |  Scanned P and ID Blueprints")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    c1 = t_flow1.cell(1, 0).merge(t_flow1.cell(1, 1))
    clear_cell_borders(c1)
    p = c1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = GREY

    c2 = t_flow1.cell(2, 0).merge(t_flow1.cell(2, 1))
    set_cell_box(c2, bg="EFF6FF", border="2563EB", top_pad=60, bot_pad=60)
    p = c2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("STAGE 1: 500M RESIDENT INTENT ROUTER (0.42 GB VRAM)\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Sub-35ms Intent Classification  |  Dynamic VRAM Swapping Dispatch  |  Zero GPU Memory Leaks")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    c3a, c3b = t_flow1.cell(3, 0), t_flow1.cell(3, 1)
    clear_cell_borders(c3a); clear_cell_borders(c3b)
    p = c3a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Code and Telemetry Diagnostics]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    p = c3b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [P and ID and Visual Inspection]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    c4a, c4b = t_flow1.cell(4, 0), t_flow1.cell(4, 1)
    set_cell_box(c4a, bg="F8FAFC", border="94A3B8", top_pad=50, bot_pad=50)
    p = c4a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("STAGE 2A: REASONING LLM\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = INK
    r2 = p.add_run("3B Code and Math LLM (Q4_K_M)\nHot-Swapped into VRAM (380ms)\nPython Sandbox and SQL Synthesis")
    r2.font.name = F; r2.font.size = Pt(8); r2.font.color.rgb = BODY

    set_cell_box(c4b, bg="F8FAFC", border="94A3B8", top_pad=50, bot_pad=50)
    p = c4b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("STAGE 2B: MULTIMODAL VISION LLM\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = INK
    r2 = p.add_run("3B Qwen2.5-VL Multimodal (Q4_K_M)\nHot-Swapped into VRAM (390ms)\nP and ID Valve OCR and Defect Flags")
    r2.font.name = F; r2.font.size = Pt(8); r2.font.color.rgb = BODY

    c5a, c5b = t_flow1.cell(5, 0), t_flow1.cell(5, 1)
    clear_cell_borders(c5a); clear_cell_borders(c5b)
    p = c5a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("│")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    p = c5b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("│")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    c6 = t_flow1.cell(6, 0).merge(t_flow1.cell(6, 1))
    clear_cell_borders(c6)
    p = c6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = GREY

    c7 = t_flow1.cell(7, 0).merge(t_flow1.cell(7, 1))
    set_cell_box(c7, bg="FEF2F2", border="DC2626", top_pad=60, bot_pad=60)
    p = c7.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("STAGE 3: DETERMINISTIC AST SAFETY CAGE AND 4-TIER RBAC GATE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("AST Token Whitelist  |  Drop and Trip Blocked (Fail-Closed)  |  Cryptographic Clearance Gate")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    c8 = t_flow1.cell(8, 0).merge(t_flow1.cell(8, 1))
    clear_cell_borders(c8)
    p = c8.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = GREY

    c9 = t_flow1.cell(9, 0).merge(t_flow1.cell(9, 1))
    set_cell_box(c9, bg="F0FDF4", border="16A34A", top_pad=60, bot_pad=60)
    p = c9.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("STAGE 4: 3D DIGITAL TWIN SYNCHRONIZATION AND FORENSIC LEDGER\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Three.js WebGL Parametric CAD Twin (60 FPS)  |  Append-Only SHA-256 Chained Hash Ledger")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    fig_caption("Figure 1: Tri-Model Local LLM Orchestration, Dynamic VRAM Swapping Pool, and Deterministic AST Safety Interlock Flowchart.")

    body_bold_inline([
        ("Deterministic Safety Assurance: ", True),
        ("Stochastic language models are mathematically decoupled from direct physical actuation. Generated control recommendations "
         "are intercepted by a deterministic Abstract Syntax Tree (AST) lexical parser. A 4-tier Role-Based Access Control (RBAC) gateway "
         "validates operator cryptographic credentials, guaranteeing that syntactically non-conforming or unauthorized actions are "
         "rejected prior to PLC/DCS command dispatch [3, 8].", False)
    ])

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 5 ─ 4. SYSTEM ARCHITECTURE
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("4. System Architecture", size=24, before=6)
    divider()

    body(
        "The system architecture is organized into five decoupled, fail-safe layers with strict process isolation. "
        "If the neural inference layer reloads or encounters an exception, low-level telemetry ingestion and physical safety interlocks "
        "continue executing without interruption [3, 6]:"
    )

    t_stack = doc.add_table(rows=9, cols=1)
    t_stack.alignment = WD_TABLE_ALIGNMENT.CENTER

    layers = [
        ("LAYER 5 ── CRYPTOGRAPHIC AUDIT AND COMPLIANCE LEDGER",
         "Append-Only SHA-256 Chained Hash Log  |  Forensic Non-Repudiation  |  Zero-Egress Air-Gap Guarantee",
         "F1F5F9", "334155"),
        ("LAYER 4 ── PREDICTIVE DIAGNOSTIC AND RUL ENGINE",
         "FFT Spectral Harmonics (1X/2X)  |  ISO 10816-3 Severity Zones  |  Automated Maintenance Work Orders",
         "F8FAFC", "475569"),
        ("LAYER 3 ── DETERMINISTIC SAFETY POLICY AND RBAC CAGE",
         "Python AST Lexical Inspection  |  Fail-Closed Trip Interlocks  |  4-Tier Cryptographic Access Control",
         "FEF2F2", "DC2626"),
        ("LAYER 2 ── DYNAMIC VRAM MODEL MANAGER AND INFERENCE CORE",
         "llama.cpp C++ Engine (42 tok/s)  |  Q4_K_M 4-Bit Quantization  |  Sub-400ms Hot Model Swapping",
         "EFF6FF", "2563EB"),
        ("LAYER 1 ── AIR-GAPPED INDUSTRIAL TELEMETRY BUS",
         "100ms Modbus and OPC-UA Data Bridge  |  Hardware Sensor Normalization  |  P and ID Blueprint Ingestion",
         "F8FAFC", "64748B")
    ]

    for idx, (title_l, desc_l, bg_l, bdr_l) in enumerate(layers):
        row_box = idx * 2
        c = t_stack.cell(row_box, 0)
        set_cell_box(c, bg=bg_l, border=bdr_l, top_pad=50, bot_pad=50)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(title_l + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
        r2 = p.add_run(desc_l)
        r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

        if idx < 4:
            row_arr = row_box + 1
            ca = t_stack.cell(row_arr, 0)
            clear_cell_borders(ca)
            pa = ca.paragraphs[0]; pa.alignment = WD_ALIGN_PARAGRAPH.CENTER
            pa.paragraph_format.space_before = Pt(1); pa.paragraph_format.space_after = Pt(1)
            ra = pa.add_run("▲")
            ra.font.name = F; ra.font.bold = True; ra.font.size = Pt(8.5); ra.font.color.rgb = GREY

    fig_caption("Figure 2: Sovereign Five-Layer Modular System Architecture and Process Isolation Hierarchy.")

    callout_box(
        "The Fail-Closed Process Isolation Principle",
        [
            "In safety-instrumented environments, software systems must strictly adhere to the 'fail-closed' (default-deny) paradigm [3, 8].",
            "In the event that Layer 2 (Neural Inference) encounters an unhandled CUDA kernel exception or memory reset, Layer 1 (Industrial Telemetry Bus) "
            "and Layer 3 (Deterministic Safety Cage) persist execution across isolated operating system processes.",
            "Critical telemetry ingestion and physical trip monitoring remain uninterrupted throughout dynamic model weight transitions."
        ],
        accent="DC2626", bg="FEF2F2"
    )

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 6 ─ 5. TECHNOLOGIES AND TOOLS USED
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("5. Technologies and Tools Used", size=24, before=6)
    divider()

    tbl = doc.add_table(rows=7, cols=3)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(["Layer / Subsystem", "Technologies and Frameworks", "Engineering Justification"]):
        c = tbl.cell(0, i); cell_bg(c); cell_border(c)
        p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(5); p.paragraph_format.space_after = Pt(5)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = INK

    rows = [
        ("LLM Inference Core", "llama.cpp, GGUF, CUDA 12.1, PyTorch",
         "High-throughput C++ inference engine executing 4-bit quantized tensors at 42 tokens/sec on single edge GPUs, eliminating Python Global Interpreter Lock (GIL) overhead [4]."),
        ("Backend Orchestrator", "Python 3.10+, FastAPI, Uvicorn, WebSockets",
         "Asynchronous event loop multiplexes 100ms SCADA streams to frontend clients with sub-5ms socket latency."),
        ("Signal Processing", "NumPy, SciPy, Butterworth DSP",
         "Vectorized 8,192-point FFT computes spectral harmonics in 3.8ms, well inside the 100ms SCADA refresh cycle [7]."),
        ("Desktop Shell", "Electron 28, React 19, TypeScript, Tailwind",
         "Native cross-platform application optimized for continuous 24/7 mission-critical operations across high-density multi-display industrial consoles."),
        ("3D Digital Twin", "Three.js, React Three Fiber, WebGL",
         "Hardware-accelerated parametric CAD models rendering dynamic rotational kinetics, thermodynamic shaders, and particle-based combustion simulations [9]."),
        ("Security and Audit", "SQLite, Python AST, SHA-256 hashlib",
         "Zero-dependency local persistence. AST lexical validation filters destructive operations, while cryptographic hash chaining ensures audit trail non-repudiation [8].")
    ]
    for ri, (a, b, c_text) in enumerate(rows, 1):
        for ci, txt in enumerate([a, b, c_text]):
            c = tbl.cell(ri, ci); cell_border(c)
            p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.line_spacing = 1.2
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(9); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK

    blank(8)
    pointer_subhead(
        "5.1", "Cross-Platform Workstation Compatibility",
        "Empirically validated across Windows 10 and 11 platforms utilizing commodity NVIDIA RTX 3060, 4060, and 4090 GPU architectures [4]."
    )
    pointer_subhead(
        "5.2", "Native Enterprise Server Deployment",
        "Natively deployable across Linux Enterprise and NVIDIA DGX environments without requiring containerization or virtualization overhead."
    )
    pointer_subhead(
        "5.3", "Zero-Egress Air-Gap Verification",
        "Corroborated via deep packet inspection (Wireshark) to produce zero egress TCP/UDP packets, fulfilling defense air-gap compliance mandates [6]."
    )

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 7 ─ 6. PROPOSED MODEL : METHODOLOGY USED
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("6. Proposed Model : Methodology Used", size=24, before=6)
    divider()

    callout_box(
        "Fast Fourier Transform (FFT) Spectral Signal Decomposition",
        [
            "Piezoelectric industrial accelerometers capture composite dynamic mechanical waveforms. An 8,192-point Fast Fourier Transform (FFT) "
            "decomposes continuous time-domain signals into discrete spectral harmonics for automated heuristic evaluation [1, 7]:",
            "• 1X Fundamental Harmonic (Shaft RPM, 24.75 Hz): Quantifies dynamic rotor mass unbalance resulting from impeller erosion or asymmetric fouling.",
            "• 2X Harmonic (49.50 Hz): Diagnoses angular and parallel mechanical shaft misalignment across the driver-driven coupling assembly.",
            "• High-Frequency Non-Synchronous Peaks (BPFO / BPFI): Identifies incipient micro-spalling on rolling-element bearing raceways weeks prior to thermodynamic anomaly manifestation."
        ],
        accent="2563EB", bg="EFF6FF"
    )

    t_flow2 = doc.add_table(rows=7, cols=1)
    t_flow2.alignment = WD_TABLE_ALIGNMENT.CENTER

    phases = [
        ("PHASE 1: 100ms TELEMETRY AND FFT SIGNAL DECOMPOSITION",
         "Continuous Ingestion: Pump 301A, Compressor 102, Blower 401, Turbo 205\n8,192-point Fast Fourier Transform (FFT)  |  1X/2X Harmonics  |  ISO 10816-3 Zone Classification",
         "F8FAFC", "475569"),
        ("PHASE 2: AIR-GAPPED MULTI-MODEL LOCAL LLM REASONING",
         "500M Router Latency <35ms  |  Dynamic VRAM Swapping (<400ms)  |  3B Reasoning and 3B Vision Models\nZero Internet Dependencies  |  100% On-Premise Execution on Standard 8GB VRAM Workstation",
         "EFF6FF", "2563EB"),
        ("PHASE 3: DETERMINISTIC AST SAFETY AND RBAC INTERLOCK",
         "Abstract Syntax Tree Command Parser  |  Blocked Command Blacklist (DROP, rm, unverified trips)\n4-Tier Cryptographic Authorization: Grade 1 (View) ➔ Grade 2 (Tune) ➔ Grade 3 (Trip) ➔ Admin",
         "FEF2F2", "DC2626"),
        ("PHASE 4: 3D DIGITAL TWIN SYNCHRONIZATION AND FORENSIC LEDGER",
         "WebGL Three.js CAD Rendering (Rotational Speed, Thermal Shading, Vibration Wobble at 60 FPS)\nSHA-256 Cryptographic Hash Chain: Immutable, Non-Repudiable Forensic Audit Log",
         "F0FDF4", "16A34A")
    ]

    for idx, (title_p, desc_p, bg_c, bdr_c) in enumerate(phases):
        row_box = idx * 2
        c = t_flow2.cell(row_box, 0)
        set_cell_box(c, bg=bg_c, border=bdr_c, top_pad=50, bot_pad=50)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(title_p + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
        r2 = p.add_run(desc_p)
        r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

        if idx < 3:
            row_arr = row_box + 1
            ca = t_flow2.cell(row_arr, 0)
            clear_cell_borders(ca)
            pa = ca.paragraphs[0]; pa.alignment = WD_ALIGN_PARAGRAPH.CENTER
            pa.paragraph_format.space_before = Pt(1); pa.paragraph_format.space_after = Pt(1)
            ra = pa.add_run("▼")
            ra.font.name = F; ra.font.bold = True; ra.font.size = Pt(9); ra.font.color.rgb = GREY

    fig_caption("Figure 3: Four-Phase Continuous Closed-Loop Industrial Diagnostic and Supervisory Methodology Flowchart.")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 8 ─ 7. FEATURES OF PROPOSED SOLUTION: LIGHTWEIGHT AND COST-EFFECTIVE
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("7. Features of Proposed Solution: Lightweight and Cost-Effective", size=22, before=6)
    divider()

    body(
        "The primary technical bottleneck in decentralized industrial AI deployment is computational resource contention: orchestrating "
        "three heterogeneous deep neural networks on standard 8 GB edge hardware without provoking Out-Of-Memory faults or introducing "
        "operational latency. The Sovereign Workbench establishes technical and operational feasibility through two complementary architectural strategies [4]:"
    )

    pointer_subhead(
        "7.1", "Reduced-Precision 4-Bit Quantization and Tensor Compression",
        "Standard deep learning tensors store weights as 32-bit floating-point values. Through 4-bit integer quantization "
        "(Q4_K_M within the open GGUF standard), model parameters are compressed by ~84% with under 0.8% loss in reasoning perplexity. "
        "The inference pipeline leverages optimized C++ CUDA kernels (llama.cpp), achieving sustained throughput of 42 tokens/second "
        "on commodity hardware (NVIDIA RTX 3060, 8 GB VRAM) while completely eliminating Python Global Interpreter Lock (GIL) bottlenecks [4]."
    )

    # Embed VRAM Donut Chart
    vram_chart = "extracted_user_images/image1.png" if os.path.exists("extracted_user_images/image1.png") else "chart_vram_donut.png"
    embed_image(vram_chart, width_in=3.2, caption="Figure 4: Consumer 8 GB VRAM Memory Allocation Breakdown (6.84 GB Measured Peak).")

    callout_box(
        "Consumer 8 GB VRAM Hardware Budget Allocation",
        [
            "• 500M Resident Transformer Router (Pinned in VRAM): 0.42 GB",
            "• 3B Reasoning / Vision Model (Q4_K_M GGUF, hot-swapped): 2.15 GB",
            "• Context Window and Dynamic KV Cache (4,096 tokens): 1.85 GB",
            "• WebGL Three.js 3D Digital Twin and Display Framebuffers: 1.12 GB",
            "• Operating System and CUDA Driver Headroom: 1.30 GB",
            "• Total Peak Measured Allocation: 6.84 GB (retaining a 1.16 GB operational buffer on standard 8 GB commodity hardware) [4]."
        ],
        accent="16A34A", bg="F0FDF4"
    )

    pointer_subhead(
        "7.2", "Economic Viability and Operational Capital Amortization",
        "Enterprise industrial AI deployments typically incur excessive capital expenditure exceeding $40,000 per workstation cluster, "
        "accompanied by ongoing cloud egress and software subscription overhead. The Sovereign Workbench executes bare-metal on "
        "commercial commodity components ($300 GPU tier) with zero recurring subscription liabilities. In heavy continuous refining operations, "
        "an unscheduled trip of a primary turbomachinery train results in throughput losses exceeding $450,000 per hour. By diagnosing "
        "sub-surface mechanical raceway degradation 14 to 21 days prior to functional failure, the architecture fully amortizes "
        "implementation costs through the prevention of a single unplanned shutdown [1, 10]."
    )

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 9 ─ 8. SUBSYSTEM: INTENT CLASSIFIER AND ROUTING
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("8. Subsystem: Intent Classifier and Routing", size=24, before=6)
    divider()

    body(
        "An essential requirement in edge multi-agent systems is the rapid, deterministic dispatch of operator queries and "
        "telemetry alarms to specialized downstream inference subsystems [4]. Cloud architectures introduce unacceptable network "
        "latency of 1.5 to 3.0 seconds. Conversely, activating a 3B or 7B parameter model for routine lexical classification "
        "induces computational thrashing and saturates GPU memory bandwidth."
    )
    body(
        "To resolve this bottleneck, the workbench incorporates an ultra-lightweight 500M-parameter intent classification network. "
        "This model remains permanently resident in GPU VRAM (0.42 GB footprint), evaluating queries and dispatching tasks in 32.4 milliseconds."
    )

    callout_box(
        "Mathematical Intent Softmax Formulation",
        [
            "P(Intent = k | x) = exp(w_k^T * h + b_k) / Sum_j exp(w_j^T * h + b_j)",
            "Where w_k and b_k represent the learned projection weights and bias for intent class k.",
            "If max_k P(Intent = k | x) < 0.75 (high ambiguity), the request is automatically escalated to the human operator "
            "for manual disambiguation, enforcing fail-safe deterministic control."
        ],
        accent="2563EB", bg="EFF6FF"
    )

    tbl_intent = doc.add_table(rows=5, cols=3)
    tbl_intent.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(["Intent Class", "Sample Trigger Query", "Downstream Action"]):
        c = tbl_intent.cell(0, i); cell_bg(c); cell_border(c)
        p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(9); r.font.bold = True; r.font.color.rgb = INK

    intent_rows = [
        ("DIAGNOSTIC_QUERY", "'Why is Crude Pump 301A vibrating at 4.2 mm/s?'",
         "Dispatches 100ms FFT DSP pipeline and routes to 3B Code and Math Reasoning LLM [1, 7]."),
        ("BLUEPRINT_INSPECT", "'Inspect CDU-301 P and ID for bypass valves.'",
         "Initiates zero-copy dynamic swap: stages 3B Qwen2.5-VL Multimodal Vision model into active VRAM [5]."),
        ("SAFETY_CONTROL", "'Execute emergency shutdown proof test on Compressor 102.'",
         "Routes directly to 4-Tier RBAC Gateway and Deterministic AST Safety Cage [3, 8]."),
        ("CODE_SANDBOX", "'Compute remaining wall thickness under API 510 formula.'",
         "Dispatches Python script to Sovereign Studio isolated local execution sandbox [2].")
    ]
    for ri, (a, b, c_txt) in enumerate(intent_rows, 1):
        for ci, txt in enumerate([a, b, c_txt]):
            c = tbl_intent.cell(ri, ci); cell_border(c)
            p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(3); p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(8.5); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK

    fig_caption("Table 1: Autonomous Dispatch Map for Sub-35ms Task Triage Across Subsystems.")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 10 ─ 9. SUBSYSTEM: DYNAMIC VRAM SWAPPING
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("9. Subsystem: Dynamic VRAM Swapping", size=24, before=6)
    divider()

    body(
        "To accommodate three distinct deep neural architectures within an 8 GB edge GPU boundary, the workbench incorporates a "
        "zero-copy memory-mapped (mmap) swapping mechanism. Inactive weight tensors are retained in host RAM and streamed over the "
        "PCIe Gen4 interface in sub-400ms intervals [4]:"
    )

    tbl_swap = doc.add_table(rows=5, cols=3)
    tbl_swap.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(["Operational State", "Active Neural Weights and Buffers", "VRAM Allocation"]):
        c = tbl_swap.cell(0, i); cell_bg(c); cell_border(c)
        p = c.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(9); r.font.bold = True; r.font.color.rgb = INK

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
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(8.5); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK

    fig_caption("Table 2: Dynamic VRAM State Transitions and Hardware Budget Allocation.")

    callout_box(
        "4-Bit Affine Quantization Formulation (Q4_K_M GGUF)",
        [
            "Quantization:   q = round((W - m) / s),   where q in [0, 15] (4-bit integer)",
            "Dequantization: W_hat = s * q + m",
            "Reduces tensor memory by 84% while maintaining 99.2% benchmark reasoning accuracy [4].",
            "llama.cpp C++ CUDA kernels stream 42 tokens/second directly to operators without Python GIL overhead."
        ],
        accent="2563EB", bg="EFF6FF"
    )

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 11 ─ 10. SUBSYSTEM: AST SAFETY AND RBAC GATEWAY
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("10. Subsystem: AST Safety and RBAC Gateway", size=24, before=6)
    divider()

    body(
        "To mitigate stochastic hallucination hazards, all computational code payloads synthesized by neural inference engines "
        "are intercepted by an Abstract Syntax Tree (AST) lexical analyzer and evaluated by a 4-tier cryptographic clearance gateway "
        "prior to hardware dispatch [3, 8]:"
    )

    # Diagram 4: Gatekeeper Decision Flowchart
    t_gate = doc.add_table(rows=8, cols=2)
    t_gate.alignment = WD_TABLE_ALIGNMENT.CENTER

    cg0 = t_gate.cell(0, 0).merge(t_gate.cell(0, 1))
    set_cell_box(cg0, bg="F1F5F9", border="475569", top_pad=50, bot_pad=50)
    p = cg0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("PROPOSED ACTION / AI REMEDIATION COMMAND\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Generated by Reasoning LLM, Vision Inspector, or Natural Language Operator Instruction")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    cg1 = t_gate.cell(1, 0).merge(t_gate.cell(1, 1))
    clear_cell_borders(cg1)
    p = cg1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = GREY

    cg2 = t_gate.cell(2, 0).merge(t_gate.cell(2, 1))
    set_cell_box(cg2, bg="FFFFFF", border="334155", top_pad=50, bot_pad=50)
    p = cg2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("DECISION GATE 1: ABSTRACT SYNTAX TREE (AST) INSPECTION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Character-by-character syntax decomposition; blocks DROP, rm, shell exec and unverified trips")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    cg3a, cg3b = t_gate.cell(3, 0), t_gate.cell(3, 1)
    clear_cell_borders(cg3a); clear_cell_borders(cg3b)
    p = cg3a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Syntax Whitelisted]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    p = cg3b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Forbidden Token / Unknown Syntax]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    cg4a, cg4b = t_gate.cell(4, 0), t_gate.cell(4, 1)
    set_cell_box(cg4a, bg="EFF6FF", border="2563EB", top_pad=50, bot_pad=50)
    p = cg4a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("DECISION GATE 2: RBAC CLEARANCE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = INK
    r2 = p.add_run("Verify Operator Clearance Tier\nRequirement: User Level >= Action Risk\nGrade 1 (Read) ➔ Admin (Override)")
    r2.font.name = F; r2.font.size = Pt(8); r2.font.color.rgb = BODY

    set_cell_box(cg4b, bg="FEF2F2", border="DC2626", top_pad=50, bot_pad=50)
    p = cg4b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("COMMAND REJECTED AND ISOLATED\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9); r.font.color.rgb = INK
    r2 = p.add_run("Fail-Closed Interlock Engaged\n0% Unsafe Commands Executed\nForensic Incident Logged to Ledger")
    r2.font.name = F; r2.font.size = Pt(8); r2.font.color.rgb = BODY

    cg5a, cg5b = t_gate.cell(5, 0), t_gate.cell(5, 1)
    clear_cell_borders(cg5a); clear_cell_borders(cg5b)
    p = cg5a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Clearance Authorized]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(8); r.font.color.rgb = GREY

    p = cg5b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("")

    cg6 = t_gate.cell(6, 0).merge(t_gate.cell(6, 1))
    set_cell_box(cg6, bg="F0FDF4", border="16A34A", top_pad=50, bot_pad=50)
    p = cg6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("DECISION GATE 3: ACTUATION AND FORENSIC CRYPTOGRAPHIC SEAL\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = INK
    r2 = p.add_run("Command Dispatched to SCADA / PLC Bus  |  SHA-256 Hash Chained  |  Tamper-Proof Audit Sealed")
    r2.font.name = F; r2.font.size = Pt(8.5); r2.font.color.rgb = BODY

    fig_caption("Figure 5: Deterministic AST Syntax and Cryptographic RBAC Clearance Decision Gate.")

    callout_box(
        "Cryptographic Chained Hash Formulation",
        [
            "Block_n Hash = SHA-256( Hash_{n-1}  ||  Timestamp  ||  UserID  ||  ActionType  ||  Payload  ||  Status )",
            "Guarantees forensic non-repudiation and absolute post-incident traceability under API 670 and IEC 61511 [2, 3]."
        ],
        accent="16A34A", bg="F0FDF4"
    )

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 12 ─ 11. EXPERIMENTAL RESULTS AND BENCHMARKS
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("11. Results and Benchmarks", size=24, before=6)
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
        r = p.add_run(h); r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = INK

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
            p.paragraph_format.line_spacing = 1.2
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt); r.font.name = F; r.font.size = Pt(9); r.font.color.rgb = BODY
            if ci == 0: r.font.bold = True; r.font.color.rgb = INK

    fig_caption("Table 3: Empirical Performance Benchmarks Evaluated Against Certified Industrial Standards.")

    # Embed Benchmark Bar Chart
    bm_chart = "extracted_user_images/image2.png" if os.path.exists("extracted_user_images/image2.png") else "chart_benchmarks_bar.png"
    embed_image(bm_chart, width_in=4.6, caption="Figure 6: Benchmark Metrics Compared Against Maximum Certified Operational Limits.")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 13 ─ 12. SYSTEM SHOWCASE: CONTROL ROOM AND 3D DIGITAL TWIN
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("12. System Showcase: Control Room and Digital Twin", size=22, before=4)
    divider(after=8)

    embed_image("extracted_user_images/image3.png", width_in=5.9, caption="Figure 7: Industrial Supervisory Console and SCADA Dashboard Interface — Real-time multi-sensor telemetry streaming and ISO 10816-3 vibration alarm triage.")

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

    fig_caption("Figure 8: Interactive 3D WebGL Digital Twin — Real-time parametric equipment models rendering rotational kinetics, thermodynamic shaders, and operational state transitions [9].")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 14 ─ 13. SYSTEM SHOWCASE: VISION AND CODE SANDBOX
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("13. System Showcase: Vision and Code Sandbox", size=22, before=4)
    divider(after=8)

    embed_image("extracted_user_images/image8.png", width_in=5.9, caption="Figure 9: Multimodal Piping and Instrumentation Diagram (P and ID) Schematic Analysis (Qwen2.5-VL) — Automated extraction of engineering tags, valve topologies, and structural defect flags [5].")

    blank(4)

    embed_image("extracted_user_images/image9.png", width_in=5.9, caption="Figure 10: Sandboxed Deterministic Python Execution Environment (Sovereign Studio) — Isolated computational runtime executing remaining wall-thickness and stress-life formulations under API 510 [2].")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 15 ─ 14. SYSTEM SHOWCASE: ROLE-BASED ACCESS CONTROL
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("14. System Showcase: Role-Based Access Control", size=22, before=4)
    divider(after=8)

    embed_image("extracted_user_images/image10.png", width_in=3.4, caption="Figure 11: Cryptographic Role-Based Access Control (RBAC) Authentication Gateway — Tiered operator credential verification and clearance enforcement [8].")

    blank(4)

    embed_image("extracted_user_images/image11.png", width_in=5.9, caption="Figure 12: Administrative RBAC Credential Provisioning Interface — Local SQLite registry managing multi-tier operator clearances and access permissions [8].")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 16 ─ 15. SYSTEM SHOWCASE: SAFETY INTERLOCKS AND AUDIT LEDGER
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("15. System Showcase: Safety Interlocks and Audit Ledger", size=22, before=4)
    divider(after=8)

    embed_image("extracted_user_images/image12.png", width_in=5.9, caption="Figure 13: Deterministic Abstract Syntax Tree (AST) Safety Interlock — Real-time lexical analysis intercepting non-whitelisted and hazardous command strings [3].")

    blank(4)

    embed_image("extracted_user_images/image13.png", width_in=5.9, caption="Figure 14: Cryptographic SHA-256 Append-Only Audit Ledger — Cryptographically chained, immutable forensic log recording supervisory actions and system state transitions [2, 3].")

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 17 ─ 16. REFERENCES
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("16. References", size=24, before=6)
    divider()

    refs = [
        "[1]  ISO 10816-3:2009 — Mechanical vibration evaluation of industrial machines by non-rotating part measurements. International Organization for Standardization.",
        "[2]  API Standard 670 (5th ed., 2014) — Machinery Protection Systems. American Petroleum Institute.",
        "[3]  IEC 61511 (2016) — Functional safety: Safety instrumented systems for the process industry. International Electrotechnical Commission.",
        "[4]  Gerganov, G. et al. (2023) — llama.cpp: Efficient quantized LLM inference in C and C++. github.com/ggerganov/llama.cpp",
        "[5]  Bai, J. et al. (2024) — Qwen2.5-VL: Vision-Language Multimodal Foundation Models. arXiv:2409.12191.",
        "[6]  NIST SP 800-82 Rev 3 (2023) — Guide to Industrial Control Systems Security. National Institute of Standards and Technology.",
        "[7]  Randall, R. B. and Antoni, J. (2011) — Rolling element bearing diagnostics: A tutorial. Mechanical Systems and Signal Processing, 25(2), 485–520.",
        "[8]  Sandhu, R. S. et al. (1996) — Role-based access control models. IEEE Computer, 29(2), 38–47.",
        "[9]  Grieves, M. and Vickers, J. (2017) — Digital Twin: Mitigating unpredictable behavior in complex systems. Springer.",
        "[10] Mangalore Refinery and Petrochemicals Limited (MRPL, 2024) — Process Safety and SCADA Integrity Specifications. MRPL Technical Manual.",
        "[11] Sovereign Industrial AI Workbench — Official Open-Source Codebase and Architecture: https://github.com/mukuld1511-bit/Locall-Agentic-AI-Workbench (2026)."
    ]
    for ref in refs:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.line_spacing = 1.25
        p.paragraph_format.left_indent = Inches(0.3)
        p.paragraph_format.first_line_indent = Inches(-0.3)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(ref)
        r.font.name = F; r.font.size = Pt(9.5); r.font.color.rgb = BODY

    doc.add_page_break()

    # ══════════════════════════════════════════════════════════════════════════
    # PAGE 18 ─ 17. VOTE OF THANKS
    # ══════════════════════════════════════════════════════════════════════════
    main_heading("17. Vote of Thanks", size=24, before=6)
    divider()

    body(
        "I express my deepest gratitude to Dr. Richa Chaudhary, Lab Incharge | Project Supervisor, Department of "
        "Computer Science and Engineering (AI & ML), for her invaluable guidance, rigorous academic standards, "
        "and continuous encouragement throughout the design and development of this project."
    )
    body(
        "Her insights into machine learning methodology, emphasis on safety-critical engineering principles, "
        "and patient mentorship were instrumental in transforming an exploratory concept into a production-grade, "
        "mathematically grounded air-gapped industrial system. Her commitment to academic excellence provided "
        "constant inspiration at every stage."
    )
    body(
        "I also extend my sincere appreciation to the faculty, laboratory staff, and leadership of the "
        "Department of CSE (AI & ML) at Panipat Institute of Engineering and Technology (PIET) "
        "for providing the computing infrastructure and supportive academic environment that made this work possible."
    )

    blank(30)

    p_nm = doc.add_paragraph()
    p_nm.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_nm.paragraph_format.space_before = Pt(0); p_nm.paragraph_format.space_after = Pt(2)
    r_nm = p_nm.add_run("Mukul")
    r_nm.font.name = F; r_nm.font.size = Pt(15); r_nm.font.bold = True; r_nm.font.color.rgb = INK

    p_info = doc.add_paragraph()
    p_info.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_info.paragraph_format.space_before = Pt(0); p_info.paragraph_format.space_after = Pt(0)
    r_info = p_info.add_run("B.Tech CSE (AI & ML)  |  Roll No. 28240613\nPanipat Institute of Engineering and Technology")
    r_info.font.name = F; r_info.font.size = Pt(10); r_info.font.color.rgb = GREY

    output_path = "Sovereign_Industrial_AI_Workbench_Report_Final.docx"
    doc.save(output_path)
    print(f"Successfully generated and saved formal report: {output_path}")

if __name__ == "__main__":
    create_formal_project_report()
