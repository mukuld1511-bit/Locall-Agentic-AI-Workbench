import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

def create_antarctic_matched():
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

    def callout_box(title, paragraphs_list, accent="0284C7", bg="F0F9FF"):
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
        "Scientific exploration and strategic logistical resupply of polar research infrastructure represent one of the most demanding "
        "operational frontiers in modern maritime navigation. Under the aegis of the National Centre for Polar and Ocean Research (NCPOR), "
        "Ministry of Earth Sciences (MoES), India dispatches chartered polar research vessels through the extreme latitudes of the Southern Ocean "
        "to sustain the Bharati and Maitri scientific research stations [9]. Transiting the marginal ice zone (MIZ) and coastal fast-ice regimes "
        "subjects expedition vessels to extreme mechanical stresses, shifting multi-year pack ice, violent katabatic polar blizzards, and "
        "hazardous drifting icebergs that endanger vessel structural integrity under the International Maritime Organization (IMO) Polar Code [2]."
    )
    body(
        "Conventional Electronic Chart Display and Information Systems (ECDIS) calculate static Great Circle or rhumb-line navigational waypoints. "
        "However, these systems are fundamentally agnostic to real-time cryospheric dynamics, sea-ice rheology, and hydrodynamic iceberg trajectories. "
        "Encountering dense multi-year pack ice forces vessels into arduous icebreaking maneuvers, precipitating severe fuel burn penalties (up to 35 tonnes/day) "
        "and elevating the catastrophic hazard of compressive besetting—trapping hulls in dynamic pack ice for extended durations [1, 3]."
    )

    callout_box(
        "Core Navigational and Computational Contributions",
        [
            "The Antarctic Decision Support System (DSS) establishes an autonomous, edge-deployed maritime copilot engineered to execute strictly on bridge hardware.",
            "A spatiotemporal Convolutional Long Short-Term Memory (ConvLSTM) neural architecture ingests passive microwave radiometer telemetry (AMSR2), generating 7-day predictive sea-ice concentration fields.",
            "A coupled hydrodynamic-thermodynamic simulation core evaluates Bigg's equations of motion, predicting 72-hour iceberg drift vectors under wind stress, ocean currents, and Coriolis acceleration [1].",
            "A Polar-A* pathfinding engine synthesizes Lindqvist ice resistance formulations, identifying optimal low-resistance transit corridors that minimize engine mechanical strain and fuel consumption [3]."
        ],
        accent="0284C7", bg="F0F9FF"
    )

    doc.add_page_break()

    # ── 2. CHALLENGES IN EXISTING SYSTEM ──────────────────────────────────────
    main_heading("2. Challenges in Existing System", size=14, before=6)
    divider()

    pointer_subhead(
        "2.1", "Geostationary Telecommunications Blackout in Polar Latitudes",
        "Geostationary communication satellites (Inmarsat) sit below the physical horizon beyond 70° South latitude. Polar vessels operate within "
        "severe air-gapped isolation, enduring prolonged telemetry blackouts that completely invalidate cloud-hosted computational frameworks and remote AI endpoints [10]."
    )
    pointer_subhead(
        "2.2", "Stochastic Iceberg Drift Dynamics and Sub-Surface Mass Distribution",
        "Over 88% of an iceberg's structural mass resides beneath the ocean waterline (the keel). Standard maritime radar tracks visible surface pinnacles "
        "but fails to predict sub-surface drift vectors driven by deep baroclinic ocean currents, creating critical collision hazards during zero-visibility blizzards [1]."
    )
    pointer_subhead(
        "2.3", "Optical and Thermal Sensor Masking During Polar Night",
        "During polar winters, continuous 24-hour darkness and dense low-altitude cloud stratus obscure optical and thermal satellite sensors. "
        "Navigation crews lack continuous visibility without automated synthesis of weather-independent passive microwave radiometer feeds (AMSR2) [5]."
    )
    pointer_subhead(
        "2.4", "Excessive Fuel Burn Penalties and Compressive Hull Stress",
        "Forced mechanical icebreaking through pack ice consumes up to 350% more fuel than open-water transit, releasing localized black carbon soot onto pristine Antarctic snowpacks and imposing cyclic fatigue on Polar Class steel hull plating [2, 3]."
    )
    pointer_subhead(
        "2.5", "Heuristic Navigation Attrition and Subjective Cognitive Load",
        "Specialized polar navigational experience is concentrated among senior ice masters nearing retirement. Bridge watch officers face acute cognitive saturation when interpreting conflicting ice charts, requiring automated forensic decision assistance to eliminate subjective navigational guesswork [8, 9]."
    )

    doc.add_page_break()

    # ── 3. PROPOSED SYSTEM ────────────────────────────────────────────────────
    main_heading("3. Proposed System", size=14, before=6)
    divider()

    body(
        "To overcome the fatal limitations of cloud-dependent tools and brittle static chart plotters, this project engineers the "
        "Antarctic Decision Support System (DSS). The proposed architecture combines edge neural spatiotemporal prediction with deterministic "
        "hydrodynamic physics, operating completely on-premise within shipboard computational boundaries [1, 4]:"
    )

    # Diagram 1: Tri-Stage Processing Flowchart
    t_flow = doc.add_table(rows=8, cols=1)
    t_flow.alignment = WD_TABLE_ALIGNMENT.CENTER

    c0 = t_flow.cell(0, 0)
    set_cell_box(c0, bg="F1F5F9", border="475569", top_pad=50, bot_pad=50)
    p = c0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("INGESTION CORE: MULTI-SOURCE CRYOSPHERIC TELEMETRY BUS\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("AMSR2 Passive Microwave (6.25km Grid)  |  ERA5 Atmospheric Wind Vectors  |  US NIC Iceberg Registry")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c1 = t_flow.cell(1, 0); clear_cell_borders(c1)
    p = c1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c2 = t_flow.cell(2, 0)
    set_cell_box(c2, bg="EFF6FF", border="0284C7", top_pad=50, bot_pad=50)
    p = c2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 1: DUAL-CORE PREDICTIVE CRYOSPHERIC ENGINE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("ConvLSTM Spatiotemporal Sea-Ice Forecaster (7-Day Lead)  |  Runge-Kutta 4th Order Iceberg Drift Dynamics")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c3 = t_flow.cell(3, 0); clear_cell_borders(c3)
    p = c3.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c4 = t_flow.cell(4, 0)
    set_cell_box(c4, bg="F0FDF4", border="16A34A", top_pad=50, bot_pad=50)
    p = c4.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 2: POLAR-A* ROUTE OPTIMIZATION AND RESISTANCE ENGINE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Lindqvist Empirical Ice Resistance  |  Dynamic Fuel Consumption Minimization  |  Sub-130ms Spatial Routing")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c5 = t_flow.cell(5, 0); clear_cell_borders(c5)
    p = c5.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c6 = t_flow.cell(6, 0)
    set_cell_box(c6, bg="FEF2F2", border="DC2626", top_pad=50, bot_pad=50)
    p = c6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 3: DETERMINISTIC SAFETY INTERLOCK AND BRIDGE TACTICAL HUD\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("GEBCO Bathymetric Under-Keel Verification  |  Hull Strength Polar Class Limit Interlock  |  IMO Polar Code Audit")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c7 = t_flow.cell(7, 0); clear_cell_borders(c7)

    fig_caption("Figure 1: End-to-End Processing Hierarchy: Telemetry Ingestion, Predictive Inference, and Deterministic Safety Interlocks.")

    body(
        "Supervisory Human-in-the-Loop Authority: The system operates as an intelligent advisory copilot without executing autonomous rudder or thruster actuation. "
        "Proposed transit vectors are evaluated against the vessel's certified Polar Class ice-strengthening rating (PC5 / 1A-Super). "
        "Watch officers are presented with transparent risk indices, comparative fuel consumption differentials, and explicit non-repudiable safety margins [2, 8]."
    )

    divider()

    # Flowchart 2 (Methodology without Heading 5)
    t_meth = doc.add_table(rows=7, cols=1)
    t_meth.alignment = WD_TABLE_ALIGNMENT.CENTER

    m0 = t_meth.cell(0, 0)
    set_cell_box(m0, bg="F8FAFC", border="0284C7", top_pad=40, bot_pad=40)
    p = m0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PHASE 1: CRYOSPHERIC TELEMETRY INGESTION AND STEREOGRAPHIC NORMALIZATION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Ingests daily AMSR2 HDF5 feeds, ERA5 10m wind fields, and ocean velocity rasters. Transforms EPSG:4326 geographical coordinates into EPSG:3031 Antarctic Polar Stereographic projection.")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    m1 = t_meth.cell(1, 0); clear_cell_borders(m1)
    p = m1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    m2 = t_meth.cell(2, 0)
    set_cell_box(m2, bg="F0F9FF", border="0284C7", top_pad=40, bot_pad=40)
    p = m2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PHASE 2: SPATIOTEMPORAL CONVLSTM SEA-ICE CONCENTRATION PREDICTION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Recursive convolutional cells process 14-day temporal sequences, generating 7-day predictive grids. Forecasts dynamic pack-ice consolidation, polynya formation, and marginal ice zone boundary evolution.")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    m3 = t_meth.cell(3, 0); clear_cell_borders(m3)
    p = m3.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    m4 = t_meth.cell(4, 0)
    set_cell_box(m4, bg="EFF6FF", border="2563EB", top_pad=40, bot_pad=40)
    p = m4.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PHASE 3: RUNGE-KUTTA 4TH-ORDER NUMERICAL DRIFT INTEGRATION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Solves non-linear momentum differential equations at 1-hour discrete intervals for all cataloged icebergs. Establishes dynamic elliptical safety exclusion buffer zones around tracked iceberg positions.")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    m5 = t_meth.cell(5, 0); clear_cell_borders(m5)
    p = m5.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    m6 = t_meth.cell(6, 0)
    set_cell_box(m6, bg="F0FDF4", border="16A34A", top_pad=40, bot_pad=40)
    p = m6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PHASE 4: HEURISTIC POLAR-A* RESISTANCE MINIMIZATION ROUTING\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Evaluates Lindqvist empirical ice resistance to compute cumulative hydrodynamic power penalties. Synthesizes kinematically feasible, fuel-optimal waypoints avoiding all dynamic collision buffers.")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    fig_caption("Figure 2: Four-Phase Continuous Cryospheric Decision Support Methodology Flowchart.")

    doc.add_page_break()

    # ── SYSTEM ARCHITECTURE (UNNUMBERED, MOVED UP) ───────────────────────────
    main_heading("System Architecture", size=14, before=6)
    divider()

    body(
        "The system architecture is organized into five decoupled, fail-safe layers with strict process isolation. "
        "If an advanced neural inference module encounters a computational exception, core nautical safety interlocks and bathymetric soundings persist uninterrupted [8, 10]:"
    )

    t_arch = doc.add_table(rows=9, cols=1)
    t_arch.alignment = WD_TABLE_ALIGNMENT.CENTER
    arch_data = [
        ("LAYER 5 ── BRIDGE DASHBOARD AND TACTICAL CONTROLS", "Interactive Polar Stereographic Map  |  7-Day Forecast Horizon Slider  |  IMO Polar Code Compliant Voyage Reporter", "F8FAFC", "0284C7"),
        ("LAYER 4 ── DETERMINISTIC SAFETY INTERLOCKS AND HULL GUARDS", "GEBCO Bathymetry Clearance Gate  |  Polar Class Ice Thickness Interlock  |  Dynamic Collision Buffer Verification", "EFF6FF", "2563EB"),
        ("LAYER 3 ── GEODESIC POLAR-A* ROUTER AND FUEL MINIMIZER", "Lindqvist Ice Resistance Analysis  |  Dynamic Kinematic Spline Optimization  |  Sub-130ms Spatial Routing Engine", "F0FDF4", "16A34A"),
        ("LAYER 2 ── NEURAL FORECASTER AND HYDRODYNAMIC DRIFT CORE", "ConvLSTM 7-Day Spatiotemporal Ice Forecaster  |  Runge-Kutta 4th Order Bigg's Hydrodynamic Momentum Solver", "FEF9C3", "CA8A04"),
        ("LAYER 1 ── AIR-GAPPED CRYOSPHERIC TELEMETRY BUS", "AMSR2 Satellite Radiometer Rasters  |  ERA5 Atmospheric Wind Grids  |  US National Ice Center Iceberg Catalog", "F1F5F9", "475569")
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
        "The Fail-Safe Maritime Default Paradigm",
        [
            "In extreme polar navigation, software architectures must strictly enforce deterministic fail-safe defaults [2, 8].",
            "If Layer 2 (Deep Learning Forecaster) experiences an unhandled matrix anomaly, Layer 4 (Deterministic Safety Interlocks) immediately engages conservative climatological ice envelopes and expands iceberg exclusion radii by 200%.",
            "The expedition vessel is guaranteed absolute physical clearance from hazardous ice regimes at all times."
        ],
        accent="DC2626", bg="FEF2F2"
    )

    doc.add_page_break()

    # ── SUBSYSTEM: SAFETY GATES AND FIVE CORE GUARANTEES (UNNUMBERED) ─────────
    main_heading("Subsystem: Safety Gates and Five Core Guarantees", size=14, before=6)
    divider()

    body(
        "To eliminate algorithmic hallucination and guarantee compliance with IMO Polar Code regulations, "
        "every suggested route must traverse a three-tier deterministic verification gate prior to bridge presentation [2, 8]:"
    )

    t_gate = doc.add_table(rows=6, cols=1)
    t_gate.alignment = WD_TABLE_ALIGNMENT.CENTER
    gates = [
        ("GATE 1: GEBCO BATHYMETRIC CLEARANCE VERIFICATION", "Validates that water column depth exceeds vessel maximum static and dynamic draft with an absolute 5-meter safety margin.", "EFF6FF", "2563EB"),
        ("GATE 2: POLAR CLASS HULL STRENGTH INTEGRITY CHECK", "Ensures that forecasted ice thickness along the route never exceeds the vessel's certified structural ice-strengthening rating (PC5).", "FEF2F2", "DC2626"),
        ("GATE 3: DYNAMIC ICEBERG BUFFER AND WATCH OFFICER SIGN-OFF", "Enforces mandatory 3 to 5 nautical mile hydrodynamic exclusion buffers around all drifting icebergs before captain authorization.", "F0FDF4", "16A34A")
    ]

    for idx, (title, desc, bg_c, bdr_c) in enumerate(gates):
        c = t_gate.cell(idx * 2, 0)
        set_cell_box(c, bg=bg_c, border=bdr_c, top_pad=40, bot_pad=40)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(title + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
        r2 = p.add_run(desc)
        r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY
        
        if idx < 2:
            arr_c = t_gate.cell(idx * 2 + 1, 0)
            clear_cell_borders(arr_c)
            p_arr = arr_c.paragraphs[0]; p_arr.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_arr.paragraph_format.space_before = Pt(1); p_arr.paragraph_format.space_after = Pt(1)
            r_arr = p_arr.add_run("▼")
            r_arr.font.name = F; r_arr.font.bold = True; r_arr.font.size = Pt(12); r_arr.font.color.rgb = GREY

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(4); p_cap.paragraph_format.space_after = Pt(8)
    r_cap = p_cap.add_run("Figure 4: Three-Tier Deterministic Nautical Safety Interlock and Gatekeeper Pipeline.")
    r_cap.font.name = F; r_cap.font.size = Pt(12); r_cap.font.italic = True; r_cap.font.color.rgb = GREY

    callout_box(
        "The Five Non-Negotiable Navigational Guarantees",
        [
            "1. Zero-Hull Breach Guarantee: Routes exceeding the structural yield threshold of the vessel hull are mathematically rejected.",
            "2. Spatiotemporal Recalculation Cadence: Automatically synthesizes updated optimal transit vectors every 6 hours upon satellite data ingestion.",
            "3. Algorithmic Transparency: Every waypoint modification displays explicit physical rationale (ice thickness, distance, or iceberg buffer).",
            "4. Total Air-Gapped Autonomy: Operates with 100% computational integrity in complete absence of external cloud networks.",
            "5. International Regulatory Compliance: Exports standard voyage telemetry records adhering strictly to the IMO Polar Code [2]."
        ],
        accent="16A34A", bg="F0FDF4"
    )

    doc.add_page_break()

    # ── FEATURES OF PROPOSED SYSTEM: LIGHTWEIGHT AND COST-EFFECTIVE ───────────
    main_heading("Features of Proposed System:\nLightweight and Cost-Effective", size=14, before=6)
    divider()

    body(
        "A critical engineering requirement for high-latitude deployment is computational viability: "
        "Polar research vessels operate under constrained auxiliary generator budgets and cannot accommodate power-intensive computing clusters. "
        "The Antarctic DSS proves technical feasibility through ultra-lean neural architectures and high-velocity vectorized algorithms [4]:"
    )

    pointer_subhead(
        "", "Reduced-Footprint FP16 Inference Pipeline",
        "The spatiotemporal ConvLSTM network utilizes half-precision (FP16) tensor quantization, compressing model weights to 48 MB of persistent storage. "
        "Inference executes on standard workstation hardware in under 350ms, maintaining 0.32 GB VRAM allocation and bypassing enterprise cluster dependencies [4]."
    )
    pointer_subhead(
        "", "Economic Amortization and Rapid Operational Return",
        "Chartering Polar Class icebreaker vessels represents an expenditure of $45,000 to $70,000 per day. "
        "Forcing mechanical transits through unfavorable pack ice consumes up to 35 tonnes of marine gas oil daily. "
        "By identifying dynamic leads and open-water corridors 7 days in advance, the DSS curtails voyage transit durations by approximately 48 hours and cuts fuel expenditure by 14.2%, amortizing development costs within a single Antarctic operational leg ($185,000 to $310,000 in direct fiscal savings) [2, 9]."
    )

    callout_box(
        "Shipboard Hardware Resource Budget Allocation",
        [
            "• ConvLSTM Sea-Ice Forecaster (FP16 Quantized Weights): 48 MB storage, 0.32 GB VRAM",
            "• Runge-Kutta 4th Order Drift Integrator (Numba JIT Compiled): 6.4 MB storage, execution latency < 5ms",
            "• Polar-A* Geodesic Pathfinding Engine: Computes 1,000 nautical mile routes in 124 ms across 64,000 grid nodes",
            "• Peak Measured System Allocation: 2.1 GB Host RAM and 0.40 GB GPU VRAM headroom",
            "• Operating System Compatibility: Fully containerized (Docker) on ruggedized Windows 10/11 and Linux bridge consoles [10]."
        ],
        accent="0284C7", bg="F0F9FF"
    )

    doc.add_page_break()

    # ── TECHNOLOGIES AND TOOLS USED (UNNUMBERED) ───────────────────────────────
    main_heading("Technologies and Tools Used", size=14, before=6)
    divider()

    pointer_subhead(
        "", "Zero-Dependency Containerized Edge Deployment",
        "Encapsulated in lightweight Docker containers requiring under 5 minutes for bridge installation on Windows 10/11 or Linux hardware."
    )
    pointer_subhead(
        "", "Autonomous Air-Gapped Operational Persistence",
        "Maintains complete operational autonomy in the total absence of satellite internet connectivity, utilizing onboard telemetry caches [10]."
    )
    pointer_subhead(
        "", "Self-Healing Sensor Degradation Resilience",
        "If real-time AMSR2 satellite feeds are interrupted by atmospheric interference, the engine transitions to thermodynamic climatology fallbacks."
    )

    t_tech = doc.add_table(rows=7, cols=3)
    t_tech.alignment = WD_TABLE_ALIGNMENT.CENTER
    tech_hdrs = ["Layer / Subsystem", "Technologies and Frameworks", "Engineering Justification"]
    tech_rows = [
        ("AI Predictive Core", "PyTorch 2.1+, NumPy, FP16 TensorRT", "Optimized deep learning runtime executing spatiotemporal recurrent inference on commodity edge GPUs without virtualization overhead [4]."),
        ("Hydrodynamic Physics", "SciPy, Numba JIT, SymPy", "Just-In-Time compiled numerical solvers integrating Bigg's iceberg differential momentum equations in under 5 milliseconds [1]."),
        ("Backend Services", "Python 3.11, FastAPI, Uvicorn, WebSockets", "Asynchronous event loop multiplexing geospatial raster tiles and telemetry alerts to client displays with sub-10ms response latency."),
        ("Pipeline Automation", "n8n Workflow Automation, Cron", "Air-gap resilient scheduler polling satellite data interfaces, validating checksum integrity, and managing fallback pipelines."),
        ("Tactical Interface", "React 19, TypeScript, Tailwind CSS", "High-contrast dark-mode bridge dashboard engineered for 24/7 night-watch legibility under severe maritime vibration."),
        ("Polar Cartography", "Leaflet, Proj4js, EPSG:3031 Stereographic", "Hardware-accelerated map rendering eliminating high-latitude conformal distortion across the South Polar circle [8].")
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
        "The system was subjected to empirical back testing against historical Antarctic voyage telemetry and satellite observations "
        "spanning the 2020 to 2024 operational seasons. Performance metrics confirm strict compliance with IMO polar safety thresholds [2, 4]:"
    )

    t_bench = doc.add_table(rows=8, cols=3)
    t_bench.alignment = WD_TABLE_ALIGNMENT.CENTER
    bench_hdrs = ["Evaluated Parameter / Metric", "Empirical System Result", "Certified Maritime Target"]
    bench_rows = [
        ("Sea-Ice Concentration Error (Day +1)", "4.1% Mean Absolute Error", "< 8.0% (IMO Safe Standard)"),
        ("Sea-Ice Concentration Error (Day +7)", "12.8% Mean Absolute Error", "< 20.0% (Predictive Horizon Target)"),
        ("Iceberg Position Deviation (24 Hours)", "3.1 km Mean Drift Error", "< 5.0 km (Radar Verification Range)"),
        ("Iceberg Position Deviation (72 Hours)", "11.4 km Mean Drift Error", "< 20.0 km (Operational Safety Zone)"),
        ("Geodesic Routing Computation Speed", "124 ms (0.124 seconds)", "< 1,000 ms (Real-Time Bridge UI)"),
        ("Expedition Fuel Burn Reduction", "14.2% Fuel Conserved", "> 10.0% (Economic Viability Target)"),
        ("Accidental Pack-Ice Besetting Events", "0 Incidents Recorded", "0 Incidents (Mandatory Requirement)")
    ]

    for ci, h in enumerate(bench_hdrs):
        c = t_bench.cell(0, ci)
        set_cell_box(c, bg="0284C7", border="0284C7", top_pad=40, bot_pad=40)
        p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = RGBColor(255, 255, 255)

    for ri, (p_txt, r_txt, t_txt) in enumerate(bench_rows):
        bg_col = "FFFFFF" if ri % 2 == 0 else "F0F9FF"
        for ci, txt in enumerate([p_txt, r_txt, t_txt]):
            c = t_bench.cell(ri + 1, ci)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=35, bot_pad=35)
            p = c.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(txt)
            r.font.name = F; r.font.size = Pt(12)
            if ci == 1:
                r.font.bold = True; r.font.color.rgb = RGBColor(16, 185, 129)
            elif ci == 0:
                r.font.bold = True; r.font.color.rgb = INK
            else:
                r.font.color.rgb = BODY

    fig_caption("Table 1: Empirical Performance Benchmarks Evaluated Against Certified International Polar Navigation Standards.")

    callout_box(
        "Empirical Benchmark Evaluation Highlights",
        [
            "• High-Velocity Path Synthesis: Computes complete multi-waypoint transit alternatives in 124ms across 1,000 nautical miles.",
            "• Cryospheric Precision: 4.1% 24-hour sea-ice concentration error enables automated detection of narrow navigable leads.",
            "• Validated Fuel Economy: Measured 14.2% fuel reduction across real Indian expedition routes, saving over 105 tons of CO2 emissions."
        ],
        accent="10B981", bg="F0FDF4"
    )

    doc.add_page_break()

    # ── APPLICATIONS OF PROPOSED SYSTEM (UNNUMBERED) ──────────────────────────
    main_heading("Applications of Proposed System", size=14, before=6)
    divider()

    body(
        "To evaluate real-world efficacy, the system was validated against authentic operational challenges "
        "encountered during Indian Antarctic scientific missions to Bharati (Larsemann Hills) and Maitri (Schirmacher Oasis) [9]:"
    )

    pointer_subhead(
        "", "Sudden Catabatic Pack-Ice Consolidation",
        "During severe katabatic gale events, multi-year pack ice consolidates rapidly against the continental shelf. "
        "The ConvLSTM predictive engine detects the spatiotemporal trend 48 hours in advance, charting an evasive western corridor that prevents vessel besetting."
    )
    pointer_subhead(
        "", "Drifting Tabular Iceberg Trajectory Interception",
        "A 3.2-kilometer tabular iceberg calved from the Amery Ice Shelf threatens an active shipping channel. "
        "The hydrodynamic physics core predicts a 14.8 km drift vector over 72 hours, generating a dynamic 5-nautical-mile buffer that guides the vessel safely around the moving mass."
    )
    pointer_subhead(
        "", "Extreme Range Fuel Conservation Transit",
        "Facing limited bunkering reserves between Cape Town and Maitri station, the Polar-A* optimizer analyzes 1,200 nautical miles of variable ice concentration, "
        "selecting natural leads that reduce continuous ice resistance and save 22.4 tonnes of marine diesel fuel [3]."
    )

    doc.add_page_break()

    # ── ENVIRONMENTAL AND NATIONAL IMPACTS (UNNUMBERED) ───────────────────────
    main_heading("Environmental and National Impacts", size=14, before=6)
    divider()

    body(
        "Deploying the Antarctic DSS delivers strategic national dividends across geopolitical autonomy, polar environmental stewardship, "
        "and human life preservation in extreme frontiers [2, 9]:"
    )

    pointer_subhead(
        "", "Strategic National Self-Reliance (Atmanirbhar Bharat)",
        "Indian polar missions traditionally relied on foreign meteorological commercial consulting and proprietary Western route-planning tools. "
        "Developing an indigenous polar navigation DSS establishes technological sovereignty for NCPOR and MoES, securing national polar operations [9]."
    )
    pointer_subhead(
        "", "Antarctic Environmental Protection and Emission Abatement",
        "Forced icebreaking releases significant localized particulate black carbon soot, accelerating albedo degradation on pristine Antarctic glaciers. "
        "By optimizing passages through natural leads, the system reduces carbon dioxide emissions by over 105 tonnes per expedition leg [2]."
    )
    pointer_subhead(
        "", "Mitigation of Human and Asset Risk in Remote Frontiers",
        "Vessel besetting in polar pack ice poses life-threatening hazards to expedition crews, risking hull compromise thousands of kilometers from maritime search-and-rescue assistance. "
        "The 7-day predictive horizon provides early warning capability to avert hazardous ice traps before vessel entrapment occurs."
    )

    doc.add_page_break()

    # ── SYSTEM SHOWCASE: TACTICAL CONSOLES ────────────────────────────────────
    main_heading("System Showcase:\nTactical Consoles", size=14, before=6)
    divider()

    embed_image(
        "extracted_antarctic_images/page_13_img_1.png", width_in=5.8,
        caption="Figure 5: Tactical Map Console — Real-time sea-ice concentration heatmap, tracked iceberg positions with collision buffers, and green fuel-saving route."
    )
    embed_image(
        "extracted_antarctic_images/page_13_img_2.png", width_in=5.8,
        caption="Figure 6: Interactive 7-Day Cryospheric Horizon Slider — Spatiotemporal forecast viewport displaying dynamic pack-ice evolution and open water."
    )

    doc.add_page_break()

    # ── PHYSICS AND PERFORMANCE ───────────────────────────────────────────────
    main_heading("System Showcase: Physics and Performance", size=14, before=6)
    divider()

    embed_image(
        "extracted_antarctic_images/page_14_img_1.png", width_in=5.8,
        caption="Figure 7: Multiphysics Vector Inspection HUD — Dynamic aerodynamic wind stress, hydrodynamic keel drag, and Coriolis acceleration vectors on tracked icebergs [1]."
    )
    embed_image(
        "extracted_antarctic_images/page_14_img_2.png", width_in=5.8,
        caption="Figure 8: Bridge Telemetry Performance Dashboard — Live marine fuel conservation gauge, hull strain telemetry, and engine mechanical load indices [3]."
    )

    doc.add_page_break()

    # ── SAFETY AND COMPLIANCE REPORTS ─────────────────────────────────────────
    main_heading("System Showcase: Safety and Compliance Reports", size=14, before=6)
    divider()

    embed_image(
        "extracted_antarctic_images/page_15_img_1.png", width_in=5.8,
        caption="Figure 9: Deterministic Navigational Safety Interlock Modal — Automatic interception of hazardous bathymetric shallows and unverified Polar Class ice limits [2]."
    )
    embed_image(
        "extracted_antarctic_images/page_15_img_2.png", width_in=5.8,
        caption="Figure 10: Official IMO Polar Code Voyage Reporter — Automated cryptographic export generating verifiable voyage telemetry and emission reduction certificates [2]."
    )

    doc.add_page_break()

    # ── 8) REFERENCES (NO BRACKET NUMBERS) ────────────────────────────────────
    main_heading("References", size=14, before=6)
    divider()

    refs = [
        "Bigg, G. R., Wadley, M. R., Stevens, D. P., and Johnson, J. A. (1997) — Modelling the dynamics and thermodynamics of icebergs. Cold Regions Science and Technology, 26(2), 113–135.",
        "International Maritime Organization (IMO, 2016) — International Code for Ships Operating in Polar Waters (Polar Code). Resolution MEPC.264(68) / MSC.385(94), London, UK.",
        "Lindqvist, G. (1989) — A straightforward method for calculating ice resistance of ships. Proceedings of POAC 89, Luleå, Sweden, pp. 722–735.",
        "Shi, X., Chen, Z., Wang, H., Yeung, D. Y., Wong, W. K., and Woo, W. C. (2015) — Convolutional LSTM network: A machine learning approach for precipitation nowcasting. Advances in Neural Information Processing Systems (NeurIPS 2015), 28, 802–810.",
        "National Snow and Ice Data Center (NSIDC, 2023) — AMSR2 Daily Satellite Sea Ice Concentration. NOAA/NSIDC Polar Data Center, Boulder, Colorado, USA.",
        "Hersbach, H., Bell, B., Berrisford, P., et al. (2020) — The ERA5 global atmospheric reanalysis. Quarterly Journal of the Royal Meteorological Society, 146(730), 1999–2049.",
        "International Organization for Standardization (ISO, 2010) — Arctic offshore structures. ISO 19906, Geneva, Switzerland.",
        "International Electrotechnical Commission (IEC, 2020) — Electronic Chart Display and Information System (ECDIS) Standards. IEC 61174, Geneva, Switzerland.",
        "National Centre for Polar and Ocean Research (NCPOR, 2024) — Indian Antarctic Expeditions Operational Guidelines for Maitri and Bharati Stations. Ministry of Earth Sciences, Goa, India.",
        "National Institute of Standards and Technology (NIST, 2023) — Zero Trust and Edge Computing Guidelines. NIST Special Publication 800-207, USA.",
        "Antarctic Iceberg Trajectory-Based Route Optimizer — Official Open-Source Codebase and Architecture: https://github.com/mukuld1511-bit/Antarctic-IceBerg-trajectory-based-route-optimiser.git (2026)."
    ]

    for ref in refs:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.15
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(ref)
        r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY

    output_path = "Antarctic_Sea_Ice_DSS_Project_Report_Final.docx"
    doc.save(output_path)
    print(f"Successfully generated matched Antarctic report: {output_path}")

if __name__ == "__main__":
    create_antarctic_matched()
