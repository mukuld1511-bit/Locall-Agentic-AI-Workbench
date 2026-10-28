import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls

def create_3d_ulpin_matched():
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

    def callout_box(title, paragraphs_list, accent="0E7490", bg="F0F9FF"):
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
        "Modern cadastral systems worldwide rely fundamentally on two-dimensional surface parcel boundaries (Khasra and Plot maps). "
        "While traditional 2D cadastral surveys suffice for agricultural plots and single-story rural layouts, high-density urban environments "
        "present multi-story residential towers, commercial mixed-use developments, transit tunnels, and underground utility corridors that "
        "all share an identical 2D land footprint. Exposing urban municipal governance and registry systems to purely 2D cadastre creates severe "
        "legal ambiguity, horizontal-only property tax assessments, overlapping ownership disputes, and underground infrastructure rupture hazards during excavations."
    )
    body(
        "Under the Digital India Land Records Modernization Programme (DILRMP) and the international ISO 19152 Land Administration "
        "Domain Model (LADM), land administration is mandated to transition into volumetric 3D spatial parcel digital twins. "
        "Urban metropolises like Delhi-NCR, Mumbai, and Bengaluru serve as the evaluation testbed for this project. The core computer science "
        "and geospatial breakthrough is solving the Volumetric Cadastral Parcelization Problem: transforming noisy 2D satellite imagery "
        "and OpenStreetMap data into stratified, mathematically non-overlapping 3D volumetric parcels with cryptographically unique 3D "
        "Unique Land Parcel Identification Numbers (3D-ULPIN), visualized in real time on standard web browsers."
    )

    callout_box(
        "Core Engineering Focus: Overcoming the 2D Cadastral Deficit in Dense Urban Strata",
        [
            "Traditional land records assign one parcel ID to an entire land footprint. In a 30-story residential high-rise with 120 families, existing cadastral records are vertically blind, unable to demarcate where Unit 402 ends and Unit 502 begins.",
            "This project develops an end-to-end Autonomous Spatial AI and Volumetric Cadastre Engine: a fine-tuned YOLOv8-seg neural detector and Douglas-Peucker polygon regularizer extract high-precision building boundaries from satellite imagery.",
            "Multimodal vision models and DEM/DSM elevation estimators determine true architectural heights, while a volumetric strata engine mathematically extrudes and slices parcels into certified 3D unit meshes with sub-millimeter topological non-overlap guarantees."
        ],
        accent="0E7490", bg="F0F9FF"
    )

    doc.add_page_break()

    # ── 2. CHALLENGES IN EXISTING SYSTEM ──────────────────────────────────────
    main_heading("2. Challenges in Existing System", size=14, before=6)
    divider()

    pointer_subhead(
        "2.1", "Vertical Ambiguity and Single Footprint Deficit",
        "In high-density vertical towers, hundreds of independent strata units, penthouses, commercial retail spaces, and common facility areas share the exact same 2D latitude-longitude surface polygon. Current 2D Khasra maps cannot delineate vertical ownership boundaries, creating widespread registration ambiguity, title fraud, and judicial gridlock in municipal courts."
    )
    pointer_subhead(
        "2.2", "Subsurface Blind Spots and Utility Collision Risks",
        "Conventional cadastral databases completely omit subterranean spatial rights. Subsurface infrastructure—such as high-pressure gas conduits, potable water trunk lines, fiber optic ducts, and stormwater culverts—often runs directly beneath private developments. Without volumetric clearance telemetry between building foundation envelopes and subterranean utility corridors, excavation projects routinely cause catastrophic utility strikes."
    )
    pointer_subhead(
        "2.3", "Topological Overlaps and Out-of-Bounds Incursions",
        "Spatial geometry in cadastral systems must satisfy absolute legal certainty. If an automated AI engine extrudes building units that self-intersect, protrude past the legal boundary of the parent land parcel, or leave unallocated phantom volumes, property titles become legally void. Resolving this requires a non-bypassable 3D topological validation engine enforcing zero-overlap guarantees."
    )
    pointer_subhead(
        "2.4", "Multi-Source Sensor Heterogeneity and Digitization Noise",
        "Reconstructing cadastral twins requires fusing disparate geospatial datasets: high-resolution satellite raster tiles (ESRI, Mapbox), vector boundary graphs (OpenStreetMap Overpass), digital elevation models (DEM/DSM), and scanned architectural CAD floor plans. Differences in coordinate reference systems (WGS84 vs UTM), optical satellite off-nadir angles, and digitization artifacts cause severe geometric misalignment if not dynamically normalized."
    )
    pointer_subhead(
        "2.5", "High Latency and Astronomical Cost of Physical Cadastral Surveys",
        "Traditional manual 3D surveying relies on Total Stations, airborne LiDAR flights, and terrestrial laser scanners costing upwards of ₹50,00,000 per urban ward. Scaling physical volumetric surveys across India's 600,000 villages and urban agglomerations is economically and logistically unviable without an autonomous, AI-driven satellite reconstruction pipeline."
    )

    doc.add_page_break()

    # ── 3. PROPOSED SYSTEM ────────────────────────────────────────────────────
    main_heading("3. Proposed System", size=14, before=6)
    divider()

    body(
        "Rather than relying on manual surveying or disconnected GIS desktop software, 3D-ULPIN orchestrates an automated, "
        "web-native volumetric cadastre pipeline governed by deterministic topological validation gates:"
    )

    # Pipeline Flowchart Table
    t_flow = doc.add_table(rows=8, cols=1)
    t_flow.alignment = WD_TABLE_ALIGNMENT.CENTER

    c0 = t_flow.cell(0, 0)
    set_cell_box(c0, bg="F1F5F9", border="475569", top_pad=50, bot_pad=50)
    p = c0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("OPERATOR CONSOLE AND UNIVERSAL GEOSPATIAL INGESTION WORKBENCH\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Decimal Degrees  |  Directional DMS  |  Landmark Presets  |  CAD Floor Plans")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c1 = t_flow.cell(1, 0); clear_cell_borders(c1)
    p = c1.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c2 = t_flow.cell(2, 0)
    set_cell_box(c2, bg="EFF6FF", border="0E7490", top_pad=50, bot_pad=50)
    p = c2.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 1: MULTI-SOURCE GEOSPATIAL VECTORIZATION AND DEM NORMALIZATION\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("ESRI / Mapbox Satellite Tiles  |  Overpass Vector Boundary Engine  |  DEM/DSM Delta Analysis")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c3 = t_flow.cell(3, 0); clear_cell_borders(c3)
    p = c3.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c4 = t_flow.cell(4, 0)
    set_cell_box(c4, bg="F0FDF4", border="16A34A", top_pad=50, bot_pad=50)
    p = c4.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 2: YOLOV8-SEG & MULTIMODAL VISION AI\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Building Segmentation (42ms)  |  Douglas-Peucker Smoothing (ε=0.0001)  |  Facade and Floor Classification")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c5 = t_flow.cell(5, 0); clear_cell_borders(c5)
    p = c5.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    c6 = t_flow.cell(6, 0)
    set_cell_box(c6, bg="F8FAFC", border="0E7490", top_pad=50, bot_pad=50)
    p = c6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("STAGE 3: VOLUMETRIC EXTRUSION AND TOPOLOGICAL VALIDATION CAGE\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("3.5m Floor Slicing  |  CAD Unit Partitioning  |  3D Boolean Non-Overlap Verification  |  Subsurface Utility Buffers")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    c7 = t_flow.cell(7, 0); clear_cell_borders(c7)

    fig_caption("Figure 1: End-to-End Autonomous 3D Cadastral Pipeline, AI Vision Fusion, and Topological Validation Interlock Flowchart.")

    body(
        "The Volumetric Cadastral Guarantee: No spatial unit can be entered into the cadastral registry without passing through automated 3D "
        "Boolean validation. The topological engine checks every extruded polyhedron: (1) Zero Overlap — intersection between any two units equals zero; "
        "(2) Parcel Containment — all internal strata units remain strictly within parent legal bounds; and (3) Subsurface Clearance — foundation envelopes "
        "maintain certified safety buffer margins from underground utility lines."
    )

    divider()

    # Flowchart 2 (Methodology without Heading 6)
    t_meth = doc.add_table(rows=7, cols=1)
    t_meth.alignment = WD_TABLE_ALIGNMENT.CENTER
    m_boxes = [
        ("PHASE 1: MULTI-MODAL INGESTION AND GEODETIC COORDINATE PARSING", "Validates WGS84 EPSG:4326 coordinates, converts directional DMS tokens, and retrieves optical satellite tiles (ESRI/Mapbox) and vector graphs.", "F8FAFC", "0E7490"),
        ("PHASE 2: AI FOOTPRINT SEGMENTATION AND HEIGHT STRATIFICATION", "YOLOv8-Seg mask prediction, Douglas-Peucker polygon orthogonalization, and DEM/DSM elevation sampling to calculate vertical building height.", "F0F9FF", "0E7490"),
        ("PHASE 3: VOLUMETRIC EXTRUSION AND 3D TOPOLOGICAL INTERLOCK", "Extrudes 2D contours into 3D polyhedra, slices 3.5m floors, ingests CAD floor plans, and validates zero-overlap and subsurface clearance rules.", "EFF6FF", "2563EB"),
        ("PHASE 4: 3D WEBGL CADASTRE STUDIO AND TITLE CERTIFICATION", "Three.js and Deck.gl 60 FPS viewport rendering, strata floor inspection, and automated issuance of SHA-256 sealed title deed certificates.", "F0FDF4", "16A34A")
    ]

    for idx, (b_title, b_desc, bg_c, bdr_c) in enumerate(m_boxes):
        cell = t_meth.cell(idx * 2, 0)
        set_cell_box(cell, bg=bg_c, border=bdr_c, top_pad=40, bot_pad=40)
        p = cell.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(b_title + "\n")
        r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
        r2 = p.add_run(b_desc)
        r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY
        
        if idx < 3:
            arr_cell = t_meth.cell(idx * 2 + 1, 0)
            clear_cell_borders(arr_cell)
            p_arr = arr_cell.paragraphs[0]; p_arr.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_arr.paragraph_format.space_before = Pt(1); p_arr.paragraph_format.space_after = Pt(1)
            r_arr = p_arr.add_run("▼")
            r_arr.font.name = F; r_arr.font.bold = True; r_arr.font.size = Pt(12); r_arr.font.color.rgb = GREY

    fig_caption("Figure 2: Four-Phase Continuous Closed-Loop Cadastral Reconstruction Methodology Flowchart.")

    doc.add_page_break()

    # ── SYSTEM ARCHITECTURE (UNNUMBERED, MOVED UP) ───────────────────────────
    main_heading("System Architecture", size=14, before=6)
    divider()

    body(
        "The 3D-ULPIN architecture is partitioned into five decoupled, fail-safe layers. Each layer maintains strict process isolation, "
        "ensuring that third-party API hiccups or high-level client rendering loads never compromise core cadastral data integrity:"
    )

    t_arch = doc.add_table(rows=9, cols=1)
    t_arch.alignment = WD_TABLE_ALIGNMENT.CENTER
    arch_data = [
        ("LAYER 5 ── OFFICIAL 3D CADASTRAL CERTIFICATE AND COMPLIANCE EXPORTER", "SHA-256 Title Certificate PDF  |  QR Code Hash  |  CityJSON and GeoJSON-3D Exports", "F8FAFC", "0E7490"),
        ("LAYER 4 ── VOLUMETRIC STRATA AND SUBSURFACE UTILITY ENGINE", "Vertical Slicing (3.5m Floors)  |  CAD Unit Partitioning  |  Utility Distance Telemetry", "EFF6FF", "2563EB"),
        ("LAYER 3 ── 3D TOPOLOGICAL VALIDATION AND NON-OVERLAP CAGE", "Boolean Spatial Intersections  |  Parent Boundary Containment Verification", "F0FDF4", "16A34A"),
        ("LAYER 2 ── SPATIAL AI AND MULTIMODAL ARCHITECTURAL INFERENCE CORE", "YOLOv8-Seg Footprint Extractor  |  Multimodal Vision AI  |  DEM/DSM Height Estimation", "FEF9C3", "CA8A04"),
        ("LAYER 1 ── MULTI-SOURCE GEOSPATIAL AND SATELLITE INGESTION BUS", "Universal Geocoding (DD, DMS, Presets)  |  ESRI Aerial Tiles  |  OSM Overpass Engine", "F1F5F9", "475569")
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

    fig_caption("Figure 3: 3D-ULPIN Five-Layer Modular System Architecture and Geospatial Data Hierarchy.")

    callout_box(
        "The Fail-Safe Cadastre Principle",
        [
            "In land administration, an automated system must never crash or produce undefined outputs due to external API failures.",
            "If Layer 2 experiences an external API timeout, the pipeline automatically falls back to deterministic OpenCV contour detection combined with OSM ground truth geometries and DEM/DSM elevation rasters.",
            "The system maintains 100% operational continuity regardless of third-party network status."
        ],
        accent="DC2626", bg="FEF2F2"
    )

    doc.add_page_break()

    # ── SUBSYSTEM: SAFETY GATES AND FIVE CORE GUARANTEES (UNNUMBERED) ─────────
    main_heading("Subsystem: Safety Gates and Five Core Guarantees", size=14, before=6)
    divider()

    body(
        "To eliminate spatial ambiguity and guarantee compliance with ISO 19152 and DILRMP regulations, "
        "every suggested 3D parcel must traverse a three-tier deterministic verification gate prior to cadastral registration:"
    )

    t_gate = doc.add_table(rows=8, cols=2)
    t_gate.alignment = WD_TABLE_ALIGNMENT.CENTER

    cg0 = t_gate.cell(0, 0).merge(t_gate.cell(0, 1))
    set_cell_box(cg0, bg="F1F5F9", border="475569", top_pad=50, bot_pad=50)
    p = cg0.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("PROPOSED 3D PARCEL REGISTRATION OR INGESTION QUERY\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("User Lat/Lon Coordinates  |  Satellite Optical Tile  |  Scanned Architectural Floor Plan")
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
    r = p.add_run("DECISION GATE 1: GEODETIC VALIDITY AND FOOTPRINT REGULARITY\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("EPSG:4326 Coordinate Boundary Verification  |  Douglas-Peucker Orthogonal Smoothing")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    cg3a, cg3b = t_gate.cell(3, 0), t_gate.cell(3, 1)
    clear_cell_borders(cg3a); clear_cell_borders(cg3b)
    p = cg3a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Whitelisted Boundary]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = cg3b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [Geometric Noise]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    cg4a, cg4b = t_gate.cell(4, 0), t_gate.cell(4, 1)
    set_cell_box(cg4a, bg="EFF6FF", border="0E7490", top_pad=50, bot_pad=50)
    p = cg4a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("DECISION GATE 2: TOPOLOGICAL INTEGRITY\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("3D Boolean Non-Overlap Verification\nParent Parcel Containment Confirmation\nSubsurface Safety Buffers Evaluated")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    set_cell_box(cg4b, bg="FEF2F2", border="DC2626", top_pad=50, bot_pad=50)
    p = cg4b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("FALLBACK HEURISTIC ENGAGED\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("Snap to Nearest Valid OSM Boundary\nLog Geometry Warning to Audit Trail\nFlag for Manual Surveyor Audit")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    cg5a, cg5b = t_gate.cell(5, 0), t_gate.cell(5, 1)
    clear_cell_borders(cg5a); clear_cell_borders(cg5b)
    p = cg5a.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
    r = p.add_run("▼  [100% Valid]")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = GREY

    p = cg5b.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("")

    cg6 = t_gate.cell(6, 0).merge(t_gate.cell(6, 1))
    set_cell_box(cg6, bg="F0FDF4", border="16A34A", top_pad=50, bot_pad=50)
    p = cg6.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    r = p.add_run("DECISION GATE 3: 3D-ULPIN ALLOCATION AND CRYPTOGRAPHIC SEAL\n")
    r.font.name = F; r.font.bold = True; r.font.size = Pt(12); r.font.color.rgb = INK
    r2 = p.add_run("7-Character Geohash Spatial Binding  |  SHA-256 Title Certificate Issued  |  WebGL Digital Twin Deployed")
    r2.font.name = F; r2.font.size = Pt(12); r2.font.color.rgb = BODY

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(4); p_cap.paragraph_format.space_after = Pt(8)
    r_cap = p_cap.add_run("Figure 4: Three-Tier Deterministic Nautical Safety Interlock and Gatekeeper Pipeline.")
    r_cap.font.name = F; r_cap.font.size = Pt(12); r_cap.font.italic = True; r_cap.font.color.rgb = GREY

    callout_box(
        "Cryptographic Title Verification Formulation",
        [
            "Hash_cert = SHA-256( ParcelID || BldgID || FloorIdx || UnitID || Lat || Lon || Z_min || Z_max || Area || Timestamp )",
            "Embedded directly into a scannable QR Code on the official title deed PDF, enabling instant non-repudiation for banks and registrars."
        ],
        accent="16A34A", bg="F0FDF4"
    )

    doc.add_page_break()

    # ── FEATURES OF PROPOSED SYSTEM: LIGHTWEIGHT AND COST-EFFECTIVE ───────────
    main_heading("Features of Proposed System:\nLightweight and Cost-Effective", size=14, before=6)
    divider()

    body(
        "A critical engineering requirement for scalable cadastral modernization is computational viability and economic sustainability. "
        "3D-ULPIN proves technical and economic feasibility through optimized spatial algorithms, WebGL GPU acceleration, and open satellite data feeds:"
    )

    pointer_subhead(
        "", "Reduced-Footprint WebGL and PostGIS Indexing Pipeline",
        "Modern browsers support WebGL 2.0 and WebGPU through Deck.gl v9 and Three.js. Rather than transmitting multi-gigabyte raw point clouds, the system streams compact GeoJSON-3D vector geometries directly to the client GPU. PostGIS 3D spatial indexing enables sub-10ms queries across millions of urban parcels."
    )
    pointer_subhead(
        "", "Economic Amortization and Sub-₹2.50 Reconstruction",
        "Traditional airborne LiDAR surveys cost ₹30,000–₹50,000 per square kilometer and require weeks of flight permissions and post-processing. 3D-ULPIN achieves automated building reconstruction at a computational expenditure of under ₹2.50 per parcel, making nationwide DILRMP 3D modernizations economically viable across all municipal tiers."
    )

    # Embedded Figure from Page 5
    embed_image(
        "extracted_ulpin_images/page_5_img_1.png", width_in=5.4,
        caption="Figure 5: End-to-End Pipeline Processing Latency Budget Breakdown (Measured Peak: 2.12s / 2.50s Budget)."
    )

    doc.add_page_break()

    # ── TECHNOLOGIES AND TOOLS USED (UNNUMBERED) ───────────────────────────────
    main_heading("Technologies and Tools Used", size=14, before=6)
    divider()

    pointer_subhead(
        "", "Cloud and Containerized Environments",
        "Fully containerized with a multi-stage Dockerfile and deployed on cloud blueprints with automated keep-alive workers."
    )
    pointer_subhead(
        "", "On-Premise GovTech Deployments",
        "Capable of running entirely inside State Data Centers (SDCs) or National Informatics Centre (NIC) air-gapped infrastructure using local PostGIS and on-premise YOLO weights."
    )
    pointer_subhead(
        "", "National Standards Compliance",
        "Conforms directly with DILRMP Bhu-Aadhaar guidelines, ISO 19152 (LADM) 3D Spatial Unit specifications, and OGC CityJSON LoD-1 / LoD-2 standards."
    )

    t_tech = doc.add_table(rows=7, cols=3)
    t_tech.alignment = WD_TABLE_ALIGNMENT.CENTER
    tech_hdrs = ["Layer / Subsystem", "Technologies Deployed", "Engineering Justification"]
    tech_rows = [
        ("Frontend 3D Studio", "React 18, TypeScript 5.4, Vite, Vanilla CSS", "Ultra-fast HMR, strict compile-time type safety, zero runtime CSS overhead, and modular UI state management."),
        ("3D Geospatial Engine", "Deck.gl v9, Three.js, React Three Fiber", "Hardware-accelerated WebGL/WebGPU graphics pipeline capable of rendering dense urban polyhedra at a steady 60 FPS."),
        ("Cloud API and Orchestrator", "Python 3.10+, FastAPI, Uvicorn, AsyncIO", "Asynchronous non-blocking architecture multiplexing heavy spatial computation, AI inference jobs, and telemetry polling."),
        ("AI and Computer Vision", "YOLOv8-Seg (PyTorch), OpenCV, Shapely", "Fine-tuned neural segmentation for building footprints, Douglas-Peucker polygon repair, and multimodal architectural classification."),
        ("Spatial Database and GIS", "PostgreSQL 15+, PostGIS 3.3+, Supabase", "Native 3D spatial indexing (ST_3DIntersects, ST_Contains, ST_Extrude) with sub-10 millisecond query execution latency."),
        ("Certificate and Exporters", "ReportLab PDF, QRCodegen, GeoJSON-3D, CityJSON", "Automated issuance of tamper-proof ownership title deeds with SHA-256 signatures and standardized OGC 3D GIS data exports.")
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
        "Empirical performance measurements collected across simulated high-density urban cadastral workloads "
        "demonstrate that 3D-ULPIN meets or exceeds all certified targets:"
    )

    t_bench = doc.add_table(rows=8, cols=3)
    t_bench.alignment = WD_TABLE_ALIGNMENT.CENTER
    bench_hdrs = ["Measured Cadastral Metric", "Empirical System Result", "Certified Safety Limit"]
    bench_rows = [
        ("End-to-End Reconstruction Latency", "2.12 seconds", "< 5.0 seconds (Real-Time Service)"),
        ("Footprint Intersection Over Union (IoU)", "88.4%", "> 80.0% (Cadastral Standard)"),
        ("YOLOv8-Seg Inference Latency", "42 milliseconds", "< 100 milliseconds (GPU Real-Time)"),
        ("Topological Non-Overlap Accuracy", "100.0%", "100.0% (Zero Collision Invariant)"),
        ("Parent Boundary Containment Rate", "100.0%", "100.0% (Zero Exterior Spillage)"),
        ("Subsurface Utility Distance Accuracy", "± 0.15 meters", "< ± 0.50 meters (Safety Tolerance)"),
        ("Client 3D Viewport Rendering Rate", "60 FPS", "> 30 FPS (Fluid WebGL Interaction)")
    ]

    for ci, h in enumerate(bench_hdrs):
        c = t_bench.cell(0, ci)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=40, bot_pad=40)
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

    fig_caption("Table 1: Measured Benchmark Performance vs. Certified Cadastral Safety Limits across Seven Critical Operational Metrics.")

    embed_image(
        "extracted_ulpin_images/page_19_img_1.png", width_in=5.4,
        caption="Figure 6: Measured Benchmark Performance vs. Certified Cadastral Safety Limits."
    )

    doc.add_page_break()

    # ── APPLICATIONS OF PROPOSED SYSTEM (UNNUMBERED) ──────────────────────────
    main_heading("Applications of Proposed System", size=14, before=6)
    divider()

    body(
        "To evaluate real-world efficacy, 3D-ULPIN was validated across three concrete operational scenarios "
        "in dense urban environments:"
    )

    pointer_subhead(
        "", "High-Rise Urban Tower Stratification (Lodha World One, Mumbai)",
        "Evaluated on a 76-floor, 280-meter residential skyscraper (18.9950° N, 72.8258° E). The pipeline ingested curved satellite footprints, stratified 76 discrete vertical levels, allocated 304 individual unit meshes with unique 3D-ULPIN identifiers, and confirmed 100% non-overlap integrity."
    )
    pointer_subhead(
        "", "Multi-Building Commercial Society Mapping (DLF Cyber City, Gurugram)",
        "Executed across a dense commercial office park (28.4947, 77.0886). The system identified twelve interconnected towers, retrieved vector boundaries, extruded individual building envelopes, and enabled floor isolation for municipal property tax assessment."
    )
    pointer_subhead(
        "", "Subsurface Utility Clearance and Excavation Mitigation (Central Vista, New Delhi)",
        "Tested along high-density subterranean utility corridors (28.6143° N, 77.1994° E). Evaluated a proposed basement expansion, instantly flagged a 1.2m clearance violation against a potable water trunk main (statutory minimum: 2.0m), and prevented excavation rupture."
    )

    doc.add_page_break()

    # ── ENVIRONMENTAL AND NATIONAL IMPACTS (UNNUMBERED) ───────────────────────
    main_heading("Environmental and National Impacts", size=14, before=6)
    divider()

    body(
        "Deploying 3D-ULPIN delivers measurable financial savings, litigation reduction, and urban revenue transformation across the nation:"
    )

    pointer_subhead(
        "", "Resolving Billions in Real Estate Boundary Disputes",
        "Over 66% of all civil cases pending in Indian courts are land and property disputes, tying up approximately ₹1.5 lakh crore in locked capital and judicial resources. In high-rise urban developments, disputes over floor areas, terrace rights, and common facility boundaries cause decades of litigation. By establishing mathematically verifiable, immutable 3D volumetric boundaries, 3D-ULPIN provides conclusive legal certainty that eliminates property boundary disputes at the source."
    )
    pointer_subhead(
        "", "Transparent Municipal Taxation and Vertical Revenue Assessment",
        "Municipal corporations lose thousands of crores annually due to unassessed vertical expansions, illegal additional floors, and disguised commercial use of residential basements. 3D-ULPIN provides urban local bodies (ULBs) with an automated spatial audit tool. By cross-referencing satellite-derived 3D building heights against registered building permissions, municipal authorities can automatically detect unauthorized constructions and dramatically expand municipal property tax revenue."
    )
    pointer_subhead(
        "", "National Sovereign Spatial Infrastructure (Digital India)",
        "Traditional land records in India are fragmented across state-level revenue departments using incompatible legacy formats. 3D-ULPIN establishes a unified, open-standard volumetric digital cadastre that directly accelerates the Prime Minister's Digital India and Smart Cities Mission. By providing an open-source, sovereign digital twin engine, India achieves complete technological independence in spatial land administration."
    )

    doc.add_page_break()

    # ── SYSTEM SHOWCASE: TACTICAL CONSOLES ────────────────────────────────────
    main_heading("System Showcase:\nTactical Consoles", size=14, before=6)
    divider()

    embed_image(
        "extracted_ulpin_images/page_20_img_1.jpeg", width_in=5.4,
        caption="Figure 7: Main Ingestion Workbench HUD and Search Bar — ExplorePage with Universal Search Bar, coordinate parser chips, and preset cards."
    )
    embed_image(
        "extracted_ulpin_images/page_20_img_2.png", width_in=5.4,
        caption="Figure 8: Interactive 3D WebGL Digital Twin Viewport — Three.js / Deck.gl 3D canvas showing the extruded building, realistic surroundings, and telemetry HUD."
    )

    doc.add_page_break()

    # ── PHYSICS AND PERFORMANCE ───────────────────────────────────────────────
    main_heading("System Showcase: Physics and Performance", size=14, before=6)
    divider()

    embed_image(
        "extracted_ulpin_images/page_21_img_1.png", width_in=5.4,
        caption="Figure 9: Interactive Strata Floor Slicing and X-Ray Mode — Strata Slider set to Floor 42 with X-Ray Strata Mode active, showing isolated floor level and unit breakdown."
    )
    embed_image(
        "extracted_ulpin_images/page_21_img_2.png", width_in=5.4,
        caption="Figure 10: Architectural CAD Floor Plan Parser Modal — PlanParser modal showing uploaded GeoJSON/CAD floor plan layout with segmented residential units and room dimensions."
    )

    doc.add_page_break()

    # ── SAFETY AND COMPLIANCE REPORTS ─────────────────────────────────────────
    main_heading("System Showcase: Safety and Compliance Reports", size=14, before=6)
    divider()

    embed_image(
        "extracted_ulpin_images/page_22_img_1.jpeg", width_in=5.4,
        caption="Figure 11: Subterranean Utility Network 3D Visualizer — Translucent ground view showing 3D pipelines for water mains, natural gas conduits, and 33kV electrical lines under the parcel."
    )
    embed_image(
        "extracted_ulpin_images/page_22_img_2.jpeg", width_in=5.4,
        caption="Figure 12: Subsurface Safety Clearance and Buffer Telemetry HUD — Clearance buffer table displaying distance metrics from basement foundation to nearest water/gas pipe."
    )
    embed_image(
        "extracted_ulpin_images/page_23_img_1.jpeg", width_in=5.4,
        caption="Figure 13: Real-Time Geospatial Location Ingestion and Satellite Tile Retrieval."
    )
    embed_image(
        "extracted_ulpin_images/page_23_img_2.jpeg", width_in=5.4,
        caption="Figure 14: 3D-ULPIN Generator Pipeline and Multi-Format 3D GIS Exporters."
    )

    doc.add_page_break()

    # ── 8) REFERENCES (NO BRACKET NUMBERS) ────────────────────────────────────
    main_heading("References", size=14, before=6)
    divider()

    refs = [
        "Department of Land Resources (DoLR), Ministry of Rural Development, Government of India (2021) — Digital India Land Records Modernization Programme (DILRMP) and Bhu-Aadhaar Guidelines.",
        "ISO 19152:2012 — Geographic information — Land Administration Domain Model (LADM). International Organization for Standardization, Geneva, Switzerland.",
        "Biljecki, F., Stoter, J., Ledoux, H., Zlatanova, S., and Çöltekin, A. (2015) — Applications of 3D city models: State of the art review. ISPRS International Journal of Geo-Information, 4(4), 2842–2889.",
        "Douglas, D. H., and Peucker, T. K. (1973) — Algorithms for the reduction of the number of points required to represent a digitized line or its caricature. Cartographica, 10(2), 112–122.",
        "Open Geospatial Consortium (OGC) (2020) — OGC City Geography Markup Language (CityGML) Part 1: Conceptual Model Standard v3.0.",
        "Jocher, G., Chaurasia, A., and Qiu, J. (2023) — Ultralytics YOLOv8: Real-Time Object Detection and Instance Segmentation. https://github.com/ultralytics/ultralytics.",
        "Google DeepMind (2024) — Gemini 2.5: Multimodal Foundation Models for Spatial Reasoning and Architectural Vision. Google Research Technical Report.",
        "Ramsey, P. et al. (2023) — PostGIS: Spatial and Geographic Objects for PostgreSQL. https://postgis.net/.",
        "Uber Technologies (2024) — deck.gl: Large-scale WebGL-powered Geospatial Data Visualization Framework. https://deck.gl/.",
        "OpenStreetMap Contributors (2024) — Overpass API: High-Throughput Spatial Query Engine for OSM Geometries. https://overpass-turbo.eu/.",
        "3D-ULPIN System Architecture and Codebase (2026) — Official Open-Source Repository: https://github.com/harsh3011dev-oops/3D-ULPIN-MVP."
    ]

    for ref in refs:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.15
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(ref)
        r.font.name = F; r.font.size = Pt(12); r.font.color.rgb = BODY

    output_path = "3D_ULPIN_Project_Report_Final.docx"
    doc.save(output_path)
    print(f"Successfully generated matched 3D-ULPIN report: {output_path}")

if __name__ == "__main__":
    create_3d_ulpin_matched()
