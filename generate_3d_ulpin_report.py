"""
generate_3d_ulpin_report.py
Generates the comprehensive, publication-grade, formal project report:
"3D-ULPIN: AI-Powered 3D Cadastral and Volumetric Land Registry System"
Adhering strictly to all institutional and typographical guidelines established:
- Minimal Cover Page with Centered PIET Logo, PROJECT - 03 badge, formal supervisors block
- Single sequential numbered Center-Aligned Headings (1. to 24.)
- 100% Justified body paragraphs, bulletins, callouts, table text, references, vote of thanks
- Strictly 'Department of CSE (AI & ML)' and 'B.Tech. CSE (AI & ML)'
- Supervisor title: 'Dr. Richa Chaudhary \n Lab Incharge | Project Supervisor'
- Use 'and' in general English; use '|' instead of '/'
- Embedded extracted diagrams and figures with justified captions directly beneath
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def build_ulpin_report():
    doc = docx.Document()

    # ── Page Geometry ─────────────────────────────────────────────────────────
    for s in doc.sections:
        s.top_margin    = Inches(0.85)
        s.bottom_margin = Inches(0.85)
        s.left_margin   = Inches(0.9)
        s.right_margin  = Inches(0.9)
        s.header_distance = Inches(0.4)
        s.footer_distance = Inches(0.4)
        s.different_first_page_header_footer = True

        # Running Header
        hdr = s.header
        hp = hdr.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hp.paragraph_format.space_after = Pt(2)
        hrun = hp.add_run("3D-ULPIN: AI-Powered 3D Cadastral and Volumetric Land Registry System  |  Institutional Project Report")
        hrun.font.name = "Calibri"
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = RGBColor(100, 116, 139)

        # Running Footer
        ftr = s.footer
        fp = ftr.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        fp.paragraph_format.space_after = Pt(0)
        frun = fp.add_run("Panipat Institute of Engineering and Technology  •  Department of CSE (AI & ML)  •  Academic Session 2026")
        frun.font.name = "Calibri"
        frun.font.size = Pt(8.5)
        frun.font.color.rgb = RGBColor(148, 163, 184)

    # ── Color Palette & Typography ────────────────────────────────────────────
    NAVY       = RGBColor(15, 23, 42)      # #0F172A Primary Headings
    STEEL      = RGBColor(30, 41, 59)      # #1E293B Secondary / Subpoints
    BODY_COLOR = RGBColor(51, 65, 85)      # #334155 Body Text
    GREY       = RGBColor(100, 116, 139)   # #64748B Captions / Meta
    ACCENT     = RGBColor(14, 116, 144)    # #0E7490 Teal / Cadastral Blue
    LINE_HEX   = "0E7490"
    F          = "Calibri"

    # ── XML & Table Utilities ─────────────────────────────────────────────────
    def set_cell_box(cell, bg="F8FAFC", border="94A3B8", top_pad=80, bot_pad=80, l_pad=140, r_pad=140):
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

    # ── Text Helpers ──────────────────────────────────────────────────────────
    def blank(pts=0):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(pts)
        p.paragraph_format.space_after = Pt(0)
        return p

    def add_h1(text):
        """Strictly Center-Aligned Single-Numbered Heading followed by colored rule"""
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        r.font.name = F
        r.font.size = Pt(17)
        r.font.bold = True
        r.font.color.rgb = NAVY

        # Horizontal Divider Line
        div_table = doc.add_table(rows=1, cols=1)
        div_table.alignment = WD_TABLE_ALIGNMENT.CENTER
        c = div_table.cell(0, 0)
        c.width = Inches(6.7)
        tc = c._tc
        tcPr = tc.get_or_add_tcPr()
        ns = nsdecls("w")
        tcPr.append(parse_xml(
            f'<w:tcBorders {ns}>'
            f'<w:top w:val="single" w:sz="12" w:space="0" w:color="{LINE_HEX}"/>'
            f'<w:bottom w:val="none"/><w:left w:val="none"/><w:right w:val="none"/>'
            f'</w:tcBorders>'
        ))
        c.paragraphs[0].paragraph_format.space_before = Pt(0)
        c.paragraphs[0].paragraph_format.space_after = Pt(6)

    def para(text, before=0, after=4, bold_prefix=None):
        """Strictly Justified Body Paragraph with 1.15 line spacing"""
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            r0 = p.add_run(bold_prefix)
            r0.font.name = F
            r0.font.size = Pt(10.5)
            r0.font.bold = True
            r0.font.color.rgb = STEEL
        r = p.add_run(text)
        r.font.name = F
        r.font.size = Pt(10.5)
        r.font.color.rgb = BODY_COLOR
        return p

    def sub_point(num_str, title_str, body_str):
        """Subpoint item (e.g. 2.1, 2.2) with bold title and strictly justified text"""
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(5)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15

        r_num = p.add_run(f"{num_str} {title_str} — ")
        r_num.font.name = F
        r_num.font.size = Pt(10.5)
        r_num.font.bold = True
        r_num.font.color.rgb = STEEL

        r_body = p.add_run(body_str)
        r_body.font.name = F
        r_body.font.size = Pt(10.5)
        r_body.font.color.rgb = BODY_COLOR
        return p

    def callout_box(title, text, bg="F8FAFC", border="0E7490"):
        """Callout container with strictly justified text"""
        t = doc.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = t.cell(0, 0)
        cell.width = Inches(6.7)
        set_cell_box(cell, bg=bg, border=border, top_pad=90, bot_pad=90, l_pad=140, r_pad=140)

        cp = cell.paragraphs[0]
        cp.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after = Pt(2)
        r_title = cp.add_run(f"{title}\n")
        r_title.font.name = F
        r_title.font.size = Pt(10.5)
        r_title.font.bold = True
        r_title.font.color.rgb = NAVY

        r_text = cp.add_run(text)
        r_text.font.name = F
        r_text.font.size = Pt(10)
        r_text.font.color.rgb = BODY_COLOR
        doc.add_paragraph().paragraph_format.space_after = Pt(4)

    def add_fig_image(img_path, width_in=5.6, caption_text=""):
        """Embeds figure centered, with strictly justified formal caption directly below"""
        if os.path.exists(img_path):
            ip = doc.add_paragraph()
            ip.alignment = WD_ALIGN_PARAGRAPH.CENTER
            ip.paragraph_format.space_before = Pt(4)
            ip.paragraph_format.space_after = Pt(3)
            ir = ip.add_run()
            ir.add_picture(img_path, width=Inches(width_in))

        if caption_text:
            cp = doc.add_paragraph()
            cp.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            cp.paragraph_format.space_before = Pt(2)
            cp.paragraph_format.space_after = Pt(6)
            cpr = cp.add_run(caption_text)
            cpr.font.name = F
            cpr.font.size = Pt(9.5)
            cpr.font.italic = True
            cpr.font.color.rgb = GREY

    # =========================================================================
    # PAGE 1: MINIMAL COVER PAGE (PROJECT - 03)
    # =========================================================================
    blank(10)

    # Centered PIET Logo
    logo_path = "piet_main_logo.png" if os.path.exists("piet_main_logo.png") else "piet_logo.png"
    if os.path.exists(logo_path):
        lp = doc.add_paragraph()
        lp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        lp.paragraph_format.space_before = Pt(0)
        lp.paragraph_format.space_after = Pt(12)
        lr = lp.add_run()
        lr.add_picture(logo_path, width=Inches(1.8))

    # Project Badge
    bp = doc.add_paragraph()
    bp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    bp.paragraph_format.space_before = Pt(0)
    bp.paragraph_format.space_after = Pt(8)
    br = bp.add_run("PROJECT - 03")
    br.font.name = F
    br.font.size = Pt(11)
    br.font.bold = True
    br.font.color.rgb = ACCENT

    # Main Project Title
    tp = doc.add_paragraph()
    tp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tp.paragraph_format.space_before = Pt(4)
    tp.paragraph_format.space_after = Pt(6)
    tr = tp.add_run("3D-ULPIN: AI-POWERED 3D CADASTRAL AND VOLUMETRIC LAND REGISTRY SYSTEM")
    tr.font.name = F
    tr.font.size = Pt(19)
    tr.font.bold = True
    tr.font.color.rgb = NAVY

    # Subtitle / Domain Specification
    stp = doc.add_paragraph()
    stp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    stp.paragraph_format.space_before = Pt(0)
    stp.paragraph_format.space_after = Pt(14)
    strun = stp.add_run(
        "Automated LoD-1 / LoD-2 Spatial Digital Twin Reconstruction for DILRMP and ISO 19152 LADM Modernization\n"
        "Multi-Modal Vision AI, Satellite Vectorization, Topological Mesh Extrusion, and Cryptographic Title Certification"
    )
    strun.font.name = F
    strun.font.size = Pt(10.5)
    strun.font.color.rgb = GREY

    blank(10)

    # Candidate Submission Block
    sb = doc.add_paragraph()
    sb.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sb.paragraph_format.space_before = Pt(6)
    sb.paragraph_format.space_after = Pt(2)
    sbr1 = sb.add_run("Submitted By:\n")
    sbr1.font.name = F
    sbr1.font.size = Pt(10.5)
    sbr1.font.bold = True
    sbr1.font.color.rgb = STEEL

    sbr2 = sb.add_run(
        "Harsh Tiwari (Roll No. 28240572)  |  Prateek Singh Bisht (Roll No. 28240591)\n"
        "Ayush Arya (Roll No. 28240618)  |  Rishabh (Roll No. 28240579)\n"
        "B.Tech. CSE (AI & ML)\n"
    )
    sbr2.font.name = F
    sbr2.font.size = Pt(10.5)
    sbr2.font.color.rgb = BODY_COLOR

    blank(12)

    # Supervisor Block - Two Columns (Left: HOD, Right: Lab Incharge | Project Supervisor)
    t_sup = doc.add_table(rows=1, cols=2)
    t_sup.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell_l = t_sup.cell(0, 0)
    cell_r = t_sup.cell(0, 1)
    cell_l.width = Inches(3.35)
    cell_r.width = Inches(3.35)
    clear_cell_borders(cell_l)
    clear_cell_borders(cell_r)

    p_l = cell_l.paragraphs[0]
    p_l.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_l.paragraph_format.space_after = Pt(2)
    rl = p_l.add_run(
        "____________________________________\n"
        "Prof. (Dr.) Devendra Prasad\n"
        "Head of Department (HOD)\n"
        "Department of CSE (AI & ML)\n"
    )
    rl.font.name = F
    rl.font.size = Pt(10)
    rl.font.bold = True
    rl.font.color.rgb = NAVY

    p_r = cell_r.paragraphs[0]
    p_r.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_r.paragraph_format.space_after = Pt(2)
    rr = p_r.add_run(
        "____________________________________\n"
        "Dr. Richa Chaudhary\n"
        "Lab Incharge | Project Supervisor\n"
        "Department of CSE (AI & ML)\n"
    )
    rr.font.name = F
    rr.font.size = Pt(10)
    rr.font.bold = True
    rr.font.color.rgb = NAVY

    blank(10)

    # Institute Footer Block
    ip = doc.add_paragraph()
    ip.alignment = WD_ALIGN_PARAGRAPH.CENTER
    ip.paragraph_format.space_before = Pt(4)
    ip.paragraph_format.space_after = Pt(0)
    irun = ip.add_run(
        "Department of CSE (AI & ML)\n"
        "Panipat Institute of Engineering and Technology\n"
        "Affiliated to Kurukshetra University, Kurukshetra, Haryana"
    )
    irun.font.name = F
    irun.font.size = Pt(10.5)
    irun.font.bold = True
    irun.font.color.rgb = STEEL

    doc.add_page_break()

    # =========================================================================
    # PAGE 2: 1. INTRODUCTION
    # =========================================================================
    add_h1("1. Introduction")

    para(
        "Modern cadastral administration systems worldwide remain fundamentally anchored to two-dimensional surface parcel "
        "boundaries, traditionally registered as Khasra and Plot maps. While conventional 2D cadastral surveys suffice for agricultural "
        "tracts and single-story rural layouts, high-density urban environments present multi-story residential towers, commercial "
        "mixed-use developments, underground transit networks, and subterranean utility corridors that all share an identical 2D land footprint. "
        "Subjecting modern vertical urban developments to legacy 2D cadastre generates severe legal ambiguity, horizontal-only property "
        "tax misallocations, overlapping multi-story ownership disputes, and underground infrastructure rupture hazards during excavations."
    )

    para(
        "Under the mandate of the Digital India Land Records Modernization Programme (DILRMP) and the international ISO 19152 Land "
        "Administration Domain Model (LADM), land administration is directed to transition into volumetric 3D spatial digital twins. "
        "High-density urban metropolises including Delhi-NCR, Mumbai, and Bengaluru serve as the primary operational testbed for this system. "
        "The fundamental computer science and geospatial breakthrough achieved by this project is solving the Volumetric Cadastral "
        "Parcelization Problem: transforming raw, uncalibrated 2D satellite imagery and OpenStreetMap vectors into certified, mathematically "
        "non-overlapping 3D volumetric parcels identified by cryptographically unique 3D Unique Land Parcel Identification Numbers (3D-ULPIN), "
        "visualized seamlessly on standard consumer web browsers."
    )

    callout_box(
        "Core Engineering Focus: Overcoming the 2D Cadastral Deficit in Dense Urban Strata",
        "Traditional land records assign a single parcel identification code to an entire ground footprint. In a thirty-story residential high-rise "
        "accommodating over one hundred families, existing cadastral records are vertically blind, unable to establish where Unit 402 concludes and "
        "Unit 502 commences. This project engineers an end-to-end Autonomous Spatial AI and Volumetric Cadastre Engine: a fine-tuned YOLOv8-seg neural "
        "detector and Douglas-Peucker polygon regularizer extract orthogonal building boundaries from satellite imagery; multimodal vision models "
        "and digital elevation estimators compute true architectural heights; and a volumetric strata engine mathematically extrudes and partitions parcels "
        "into certified 3D unit meshes with guaranteed topological non-overlap integrity."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 3: 2. CHALLENGES IN EXISTING SYSTEM
    # =========================================================================
    add_h1("2. Challenges in Existing System")

    sub_point(
        "2.1", "Vertical Ambiguity and Single Footprint Deficit",
        "In high-density vertical towers, hundreds of independent strata units, commercial retail spaces, and common facility areas "
        "occupy the identical two-dimensional latitude-longitude boundary. Existing 2D Khasra maps are mathematically incapable of recording vertical "
        "ownership demarcations, producing systemic registration ambiguity, title duplication, and prolonged judicial gridlock."
    )

    sub_point(
        "2.2", "Subsurface Blind Spots and Utility Collision Risks",
        "Conventional cadastral registers omit subterranean spatial rights entirely. Subsurface municipal infrastructure—such as high-pressure "
        "gas mains, potable water trunk conduits, high-voltage electrical feeders, and stormwater channels—routinely traverses beneath private parcels. "
        "Lacking three-dimensional clearance telemetry between building foundations and underground corridors, excavation projects frequently cause catastrophic strikes."
    )

    sub_point(
        "2.3", "Topological Overlaps and Out-of-Bounds Incursions",
        "Spatial geometry in cadastral registries requires absolute legal certainty. If an automated AI engine extrudes building units that self-intersect, "
        "protrude past the registered perimeter of the parent land parcel, or produce unallocated phantom volumes, resulting property deeds become legally void. "
        "Resolving this requires an automated compile-time 3D Boolean validation engine enforcing zero-overlap guarantees."
    )

    sub_point(
        "2.4", "Multi-Source Sensor Heterogeneity and Digitization Noise",
        "Reconstructing cadastral twins requires fusing disparate geospatial datasets: high-resolution satellite raster tiles (ESRI, Mapbox), vector boundary "
        "graphs (OpenStreetMap Overpass), digital elevation models (DEM/DSM), and architectural CAD floor plans. Discrepancies in coordinate reference systems, "
        "optical satellite off-nadir tilt angles, and digitization artifacts cause severe spatial distortion if not dynamically normalized."
    )

    sub_point(
        "2.5", "High Latency and Astronomical Cost of Physical Cadastral Surveys",
        "Traditional manual 3D surveying relies on Total Stations, airborne LiDAR flights, and terrestrial laser scanners costing upwards of ₹50,00,000 per urban ward. "
        "Scaling physical volumetric surveys across nationwide urban agglomerations is logistically and economically unfeasible without an autonomous satellite reconstruction pipeline."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 4: 3. PROPOSED SYSTEM
    # =========================================================================
    add_h1("3. Proposed System")

    para(
        "Rather than relying on labor-intensive field surveys or cumbersome disconnected desktop GIS software suites, 3D-ULPIN orchestrates an "
        "automated, web-native volumetric cadastre pipeline governed by deterministic topological validation gates. The system automates the ingestion "
        "of heterogeneous coordinates, runs real-time computer vision inference, executes vertical strata slicing, and issues verifiable digital deeds."
    )

    # Visual Flowchart Box
    callout_box(
        "Autonomous End-to-End Spatial AI Pipeline Flowchart",
        "[OPERATOR CONSOLE & UNIVERSAL GEOSPATIAL INGESTION WORKBENCH]\n"
        "Decimal Degrees  •  Directional DMS  •  Landmark Presets  •  Architectural CAD Blueprints\n"
        "                                           │\n"
        "                                           ▼\n"
        "[STAGE 1: MULTI-SOURCE GEOSPATIAL VECTORIZATION & DEM NORMALIZATION]\n"
        "ESRI / Mapbox Satellite Tiles  •  Overpass Vector Boundary Engine  •  DEM/DSM Delta Analysis\n"
        "                      │                                           │\n"
        "                      ▼                                           ▼\n"
        "[STAGE 2A: YOLOV8-SEG & OPENCV]              [STAGE 2B: MULTIMODAL VISION AI]\n"
        "Building Footprint Segmentation (42ms)        Architectural Typology & Facade Styles\n"
        "Douglas-Peucker Smoothing (ε=0.0001)          Roof Profile & Floor Count Classification\n"
        "                      │                                           │\n"
        "                      └─────────────────────┬─────────────────────┘\n"
        "                                            ▼\n"
        "[STAGE 3: VOLUMETRIC EXTRUSION & TOPOLOGICAL VALIDATION CAGE]\n"
        "3.5m Floor Slicing  •  CAD Unit Partitioning  •  3D Boolean Non-Overlap Verification\n"
        "Parent Boundary Containment Confirmation  •  Subsurface Utility Clearance Buffers\n"
        "                                            │\n"
        "                                            ▼\n"
        "[STAGE 4: 3D CADASTRE DIGITAL TWIN STUDIO & TITLE CERTIFICATION]\n"
        "Deck.gl v9 + Three.js WebGL (60 FPS)  •  Strata Slicing & Subterranean X-Ray Viewports\n"
        "Cryptographic 3D-ULPIN Generation  •  SHA-256 Sealed Ownership Deed PDF Export"
    )

    para(
        "The Volumetric Cadastral Guarantee: No spatial parcel can enter the official registry without successfully passing through automated 3D Boolean validation. "
        "The topological validation engine verifies three core invariants: (1) Zero Volumetric Overlap between adjacent unit polyhedra; (2) Absolute Parent "
        "Boundary Containment with zero exterior leakage; and (3) Subsurface Utility Clearance ensuring foundation structures respect statutory buffer envelopes.",
        bold_prefix="Topological Certification Safeguards: "
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 5: 4. FEASIBILITY: VOLUMETRIC STRATA AND LOD-2 GEOMETRY
    # =========================================================================
    add_h1("4. Feasibility: Volumetric Strata and LOD-2 Geometry")

    para(
        "Technical feasibility is achieved through hardware-accelerated WebGL 2.0 / WebGPU client pipelines and PostGIS 3D spatial indexing. "
        "Rather than transmitting bulky multi-gigabyte point clouds across consumer networks, the architecture generates and streams lightweight "
        "GeoJSON-3D vector geometries and parametric extrusion meshes directly to the client graphics buffer. PostGIS 3D spatial indexing "
        "(ST_3DIntersects, ST_Extrude, and 3D R-Trees) enables sub-10 millisecond query execution across millions of urban parcels."
    )

    # Embedded Figure from Page 5
    img_p5 = "extracted_ulpin_images/page_5_img_1.png"
    add_fig_image(
        img_p5,
        width_in=5.6,
        caption_text="Figure 1: End-to-End Pipeline Processing Latency Budget Breakdown (Measured Peak Execution: 2.12s against 2.50s Upper Bound)."
    )

    sub_point("4.1", "Geodetic Coordinate Parsing and Geocoding", "Normalizes diverse coordinate inputs into standard WGS84 EPSG:4326 in 35 ms.")
    sub_point("4.2", "Satellite Tile Ingestion and Overpass Query", "Fetches multi-spectral raster imagery and OpenStreetMap boundary vectors in 380 ms.")
    sub_point("4.3", "YOLOv8-Seg Footprint Extraction", "Infers pixel-level footprint masks and executes Douglas-Peucker vertex orthogonalization in 190 ms.")
    sub_point("4.4", "Multimodal Architectural Inference", "Evaluates facade features, roof structures, and floor numbers in 980 ms.")
    sub_point("4.5", "DEM/DSM Elevation Sampling and Height Extrusion", "Computes true physical elevation profiles and story heights in 140 ms.")
    sub_point("4.6", "Volumetric Strata Slicing and 3D-ULPIN Geohashing", "Partitions internal unit volumes and assigns 7-character base32 geohashes in 95 ms.")
    sub_point("4.7", "3D Topological Non-Overlap Validation", "Executes 3D Boolean intersection analysis and boundary containment checks in 68 ms.")
    sub_point("4.8", "WebGL Mesh Serialization and Client Streaming", "Serializes optimized parametric geometries for 60 FPS client rendering in 232 ms.")

    doc.add_page_break()

    # =========================================================================
    # PAGE 6: 5. OPERATIONAL AND ECONOMIC FEASIBILITY
    # =========================================================================
    add_h1("5. Operational and Economic Feasibility")

    para(
        "The 3D-ULPIN platform operates entirely as a cloud-native SaaS and on-premise containerized Docker deployment, eliminating the requirement "
        "for expensive proprietary GIS desktop licenses (such as ArcGIS Pro or AutoCAD 3D). Traditional airborne LiDAR surveys require expenditures "
        "of ₹30,000 to ₹50,000 per square kilometer in addition to protracted flight clearance permissions and manual post-processing workflows. "
        "In contrast, 3D-ULPIN executes automated volumetric building reconstruction at a computational expenditure below ₹2.50 per parcel, "
        "rendering nationwide DILRMP 3D modernizations economically sustainable across all municipal tiers."
    )

    # Feasibility Comparative Table
    t_feas = doc.add_table(rows=6, cols=3)
    t_feas.alignment = WD_TABLE_ALIGNMENT.CENTER
    feas_headers = ["Feasibility Dimension", "Traditional Airborne LiDAR / Total Station", "3D-ULPIN Autonomous Spatial Pipeline"]
    feas_rows = [
        ("Survey Capital Expenditure", "₹30,000 to ₹50,000 per sq. km plus specialized hardware", "Sub-₹2.50 per parcel using open satellite data feeds"),
        ("Operational Turnaround Time", "14 to 28 days per urban ward with manual data cleaning", "2.12 seconds per building parcel end-to-end"),
        ("Software Licensing Burden", "Prohibitive annual proprietary CAD / GIS workstation seats", "Open-source WebGL, Python, PostGIS container stack"),
        ("Municipal Scalability", "Restricted to selective Tier-1 municipal pilot zones", "Instantly deployable across nationwide urban local bodies"),
        ("Topological Enforcement", "Post-hoc human audit prone to geometric sliver oversights", "Automated non-bypassable 3D Boolean validation engine")
    ]

    for col_idx, h in enumerate(feas_headers):
        c = t_feas.cell(0, col_idx)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=70, bot_pad=70, l_pad=100, r_pad=100)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, data in enumerate(feas_rows):
        bg_col = "F8FAFC" if row_idx % 2 == 0 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = t_feas.cell(row_idx + 1, col_idx)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=60, bot_pad=60, l_pad=100, r_pad=100)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(9.5); r.font.color.rgb = BODY_COLOR

    blank(4)
    para(
        "By amortizing cloud computation across municipal property registrations, urban administrative bodies recover initial deployment costs "
        "within weeks of active operation through enhanced property tax identification and expedited building clearance certifications.",
        bold_prefix="Economic Amortization: "
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 7: 6. PROPOSED MODEL : METHODOLOGY USED
    # =========================================================================
    add_h1("6. Proposed Model : Methodology Used")

    para(
        "The mathematical foundation of the platform expands India's standard 14-digit Bhu-Aadhaar / ULPIN into a discrete, vertically indexed "
        "volumetric spatial token. The composite 3D-ULPIN token is formulated as:"
    )

    callout_box(
        "Mathematical Formulation of the 3D-ULPIN Spatial Token",
        "ULPIN-3D = PARCEL_ID - BLDG_UUID - F{FLOOR} - U{UNIT} - H_geohash(Lat, Lon, Z_centroid)\n\n"
        "Where H_geohash represents a 7-character base32 geodetic hash encoding the precise 3D centroid of the property unit. "
        "This formulation establishes an internationally unambiguous, cryptographically verifiable spatial key for every residential flat, "
        "commercial unit, and subterranean basement across India."
    )

    sub_point(
        "Phase 1:", "Multi-Modal Ingestion and Geodetic Coordinate Parsing",
        "Validates input coordinates against EPSG:4326 boundaries, converts directional DMS inputs into decimal floats, and queries high-resolution "
        "satellite raster tiles alongside OpenStreetMap Overpass vector graphs."
    )

    sub_point(
        "Phase 2:", "AI Footprint Segmentation and Height Stratification",
        "Executes YOLOv8-seg neural mask prediction, applies Douglas-Peucker polygon orthogonalization (tolerance ε=0.0001), runs multimodal vision "
        "typology classification, and samples DEM/DSM elevation models to compute vertical extrusion boundaries."
    )

    sub_point(
        "Phase 3:", "Volumetric Extrusion and 3D Topological Interlock",
        "Extrudes 2D contours into 3D polyhedra, slices vertical floors at standard 3.5m intervals, ingests architectural CAD unit layouts, "
        "and enforces non-bypassable 3D Boolean non-overlap checks alongside subsurface utility clearance telemetry."
    )

    sub_point(
        "Phase 4:", "3D WebGL Studio and Title Certification",
        "Renders hardware-accelerated Three.js and Deck.gl viewports at 60 FPS, facilitates strata slicing and subterranean inspection, and issues "
        "tamper-proof SHA-256 sealed title deed certificates in official PDF and GeoJSON-3D formats."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 8: 7. TECHNOLOGIES AND TOOLS USED
    # =========================================================================
    add_h1("7. Technologies and Tools Used")

    para(
        "Every software component is selected for high-throughput spatial processing, mathematical precision, and real-time 3D browser rendering:"
    )

    t_tech = doc.add_table(rows=7, cols=3)
    t_tech.alignment = WD_TABLE_ALIGNMENT.CENTER
    tech_headers = ["Architectural Layer", "Technologies Deployed", "Engineering Rationale and Justification"]
    tech_rows = [
        ("Frontend 3D Studio", "React 18, TypeScript 5.4, Vite, Vanilla CSS", "Ultra-fast HMR, strict compile-time type safety, zero runtime CSS overhead, and modular UI state management."),
        ("3D Geospatial Engine", "Deck.gl v9, Three.js, React Three Fiber, MapLibre GL", "Hardware-accelerated WebGL/WebGPU graphics pipeline capable of rendering dense urban polyhedra at a steady 60 FPS."),
        ("Cloud API and Orchestrator", "Python 3.10+, FastAPI, Uvicorn, AsyncIO", "Asynchronous non-blocking architecture multiplexing heavy spatial computation, AI inference jobs, and telemetry polling."),
        ("AI and Computer Vision", "YOLOv8-Seg (PyTorch), OpenCV, Shapely, Gemini Vision", "Fine-tuned neural segmentation for building footprints, Douglas-Peucker polygon repair, and multimodal architectural classification."),
        ("Spatial Database and GIS", "PostgreSQL 15+, PostGIS 3.3+, Supabase", "Native 3D spatial indexing (ST_3DIntersects, ST_Contains, ST_Extrude) with sub-10 millisecond query execution latency."),
        ("Certificate and Exporters", "ReportLab PDF, QRCodegen, GeoJSON-3D, CityJSON", "Automated issuance of tamper-proof ownership title deeds with SHA-256 signatures and standardized OGC 3D GIS data exports.")
    ]

    for col_idx, h in enumerate(tech_headers):
        c = t_tech.cell(0, col_idx)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=70, bot_pad=70, l_pad=100, r_pad=100)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, data in enumerate(tech_rows):
        bg_col = "F8FAFC" if row_idx % 2 == 0 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = t_tech.cell(row_idx + 1, col_idx)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=60, bot_pad=60, l_pad=100, r_pad=100)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(9.5); r.font.color.rgb = BODY_COLOR

    blank(4)
    sub_point("7.1", "Containerized Deployment", "Packaged with multi-stage Dockerfiles for cloud deployment on Render and AWS ECS.")
    sub_point("7.2", "On-Premise GovTech Suitability", "Operates entirely air-gapped within State Data Centers (SDCs) and National Informatics Centre (NIC) infrastructure.")
    sub_point("7.3", "Standards Alignment", "Directly conforms to DILRMP Bhu-Aadhaar guidelines, ISO 19152 (LADM), and OGC CityGML / CityJSON standards.")

    doc.add_page_break()

    # =========================================================================
    # PAGE 9: 8. SYSTEM ARCHITECTURE
    # =========================================================================
    add_h1("8. System Architecture")

    para(
        "The 3D-ULPIN architecture is partitioned into five decoupled, fail-safe operational layers. Each layer maintains strict process isolation, "
        "ensuring that external network latency or client rendering workloads never compromise core cadastral database integrity:"
    )

    callout_box(
        "Five-Layer Modular Cadastral Architecture",
        "[LAYER 5 ── OFFICIAL 3D CADASTRAL CERTIFICATE & COMPLIANCE EXPORTER]\n"
        "SHA-256 Title Deed PDF  •  QR Code Verification Hash  •  CityJSON & GeoJSON-3D Exporters\n"
        "                                      ▲\n"
        "                                      │\n"
        "[LAYER 4 ── VOLUMETRIC STRATA & SUBSURFACE UTILITY ENGINE]\n"
        "Vertical Floor Slicing (3.5m)  •  CAD Unit Partitioning  •  Subsurface Utility Distance Telemetry\n"
        "                                      ▲\n"
        "                                      │\n"
        "[LAYER 3 ── 3D TOPOLOGICAL VALIDATION & NON-OVERLAP CAGE]\n"
        "3D Boolean Intersections  •  Parent Boundary Containment  •  Subsurface Safety Buffers\n"
        "                                      ▲\n"
        "                                      │\n"
        "[LAYER 2 ── SPATIAL AI & MULTIMODAL ARCHITECTURAL INFERENCE CORE]\n"
        "YOLOv8-Seg Footprint Extractor  •  Multimodal Vision Engine  •  DEM/DSM Height Estimation\n"
        "                                      ▲\n"
        "                                      │\n"
        "[LAYER 1 ── MULTI-SOURCE GEOSPATIAL & SATELLITE INGESTION BUS]\n"
        "Universal Geocoding (DD, DMS, Presets)  •  ESRI Satellite Tiles  •  OSM Overpass Vector Engine"
    )

    para(
        "The system enforces the 'Fail-Safe Cadastre' operational doctrine. In public land administration, automated services must never crash "
        "or return undefined geometry due to third-party network timeouts. If external multimodal vision endpoints become temporarily unavailable, "
        "the ingestion bus automatically triggers deterministic OpenCV contour extraction fused with OSM ground-truth vectors and DEM/DSM elevation "
        "rasters, ensuring 100% operational uptime.",
        bold_prefix="Fail-Safe Cadastre Principle: "
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 10: 9. SUBSYSTEM: UNIVERSAL GEOCODING AND COORDINATE INGESTION
    # =========================================================================
    add_h1("9. Subsystem: Universal Geocoding and Coordinate Ingestion")

    para(
        "A critical operational challenge in modernizing cadastral administration is the heterogeneity of spatial coordinates submitted by citizens, "
        "surveyors, and legacy revenue documents. Input data routinely spans Decimal Degrees, Directional Degrees, Degrees-Minutes-Seconds (DMS), "
        "or landmark nomenclature strings (such as 'Lodha World One' or 'DLF Cyber City'). 3D-ULPIN implements a robust, fault-tolerant Universal "
        "Coordinate Parser that evaluates inputs using regular expression grammar trees and projects all data into standard WGS84 EPSG:4326."
    )

    callout_box(
        "Geodetic Transformation Formulation",
        "To convert spherical geographic latitude φ and longitude λ into metric Cartesian coordinates (X, Y) for planar extrusion:\n\n"
        "X = R · λ · cos((φ1 + φ2) / 2),    Y = R · φ\n\n"
        "Where R = 6,378,137 meters represents the WGS84 equatorial Earth radius."
    )

    t_geo = doc.add_table(rows=5, cols=3)
    t_geo.alignment = WD_TABLE_ALIGNMENT.CENTER
    geo_headers = ["Ingestion Channel", "Trigger Query Format", "Downstream Pipeline Execution"]
    geo_rows = [
        ("DECIMAL_DEGREES", "28.4947, 77.0886", "Validates range limits (lat [-90, 90], lon [-180, 180]); queries satellite imagery and Overpass vectors."),
        ("DIRECTIONAL_DMS", "28°29'40.9\"N, 77°05'18.9\"E", "Parses directional tokens into standardized floating-point decimal coordinates for geodetic extrusion."),
        ("LANDMARK_PRESET", "DLF Cyber City, Gurugram", "Resolves spatial centroid through internal landmark dictionaries and geocoding engines."),
        ("CAD_FLOORPLAN", "GeoJSON / DXF Architectural Blueprint", "Extracts internal unit partitions, wall vectors, and scales them directly to building footprint.")
    ]

    for col_idx, h in enumerate(geo_headers):
        c = t_geo.cell(0, col_idx)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=70, bot_pad=70, l_pad=100, r_pad=100)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, data in enumerate(geo_rows):
        bg_col = "F8FAFC" if row_idx % 2 == 0 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = t_geo.cell(row_idx + 1, col_idx)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=60, bot_pad=60, l_pad=100, r_pad=100)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(9.5); r.font.color.rgb = BODY_COLOR

    doc.add_page_break()

    # =========================================================================
    # PAGE 11: 10. SUBSYSTEM: OPERATIONAL VELOCITY
    # =========================================================================
    add_h1("10. Subsystem: Operational Velocity")

    para(
        "Traditional field surveying incurs severe schedule delays caused by physical site access restrictions, adverse weather, and labor shortages. "
        "3D-ULPIN processes urban building envelopes dynamically from satellite imagery feeds, providing municipal registrars with verified 3D twins in seconds."
    )

    callout_box(
        "Comparative Survey Performance Metrics",
        "• Manual Field Survey (Total Station / Ground Survey Team): 14 to 28 days per commercial tower.\n"
        "• Airborne LiDAR Flight and Point Cloud Filtering: 3 to 6 weeks (₹45,000 / sq. km expenditure).\n"
        "• 3D-ULPIN Autonomous Satellite AI Reconstruction: 2.12 seconds (Sub-₹2.50 computational cost per parcel).\n"
        "• Efficiency Acceleration Factor: Over 10,000x faster cadastral onboarding, delivering instant volumetric property deeds."
    )

    para(
        "By achieving real-time execution speeds below 2.50 seconds, municipal registrars can generate 3D property records interactively "
        "during deed registration appointments, eliminating years of administrative backlog across urban revenue departments.",
        bold_prefix="Real-Time Registration Impact: "
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 12: 11. SUBSYSTEM: AI FOOTPRINT EXTRACTION AND HEIGHT STRATIFICATION
    # =========================================================================
    add_h1("11. Subsystem: AI Footprint Extraction and Height Stratification")

    para(
        "Extracting crisp, orthogonal building contours from satellite raster tiles is challenging due to cast shadows, tree canopy occlusions, "
        "and oblique aerial perspective angles. Standard computer vision thresholding generates irregular boundaries that violate cadastral standards. "
        "3D-ULPIN resolves this through a fine-tuned YOLOv8-seg neural network coupled with Douglas-Peucker contour orthogonalization."
    )

    callout_box(
        "Mathematical Height Stratification Formulation",
        "Total building height H_total is calculated by combining DEM/DSM surface elevation differences with story height heuristics:\n\n"
        "H_total = max( H_DSM - H_DEM,  N_floors * h_story ),   where h_story = 3.5 meters\n\n"
        "Each individual floor k in [1, N_floors] is strictly bounded by vertical elevations:\n"
        "Z_min^(k) = Z_ground + (k - 1) * h_story,    Z_max^(k) = Z_ground + k * h_story"
    )

    sub_point("11.1", "CSPDarknet53 Neural Backbone", "Extracts multi-scale visual features from 512x512 satellite tiles within 42 milliseconds.")
    sub_point("11.2", "Douglas-Peucker Regularization", "Reduces vertex jitter and snaps angles to orthogonal 90-degree corners with tolerance ε=0.0001.")
    sub_point("11.3", "Shapely Topological Repair", "Corrects self-intersecting boundary loops and outputs clean planar GeoJSON polygons.")

    doc.add_page_break()

    # =========================================================================
    # PAGE 13: 12. SUBSYSTEM: STRATA PARTITIONING AND CAD BLUEPRINT INTEGRATION
    # =========================================================================
    add_h1("12. Subsystem: Strata Partitioning and CAD Blueprint Integration")

    para(
        "Once the overall volumetric envelope is established, the platform parcelizes interior space into distinct ownership units (such as Unit 1402). "
        "The system supports two complementary modes: algorithmic quadrant partitioning for automated estimation, and authentic CAD floor plan "
        "ingestion through the PlanParser module for certified deed registration."
    )

    callout_box(
        "Mathematical Unit Centroid and Volume Formulation",
        "For any 3D unit polyhedron U_i defined by a 2D base polygon with vertices (x_j, y_j) and vertical elevation limits [Z_min, Z_max]:\n\n"
        "Area_2D = 0.5 * | ∑ (x_j * y_{j+1} - x_{j+1} * y_j) |\n"
        "Volume_3D = Area_2D * (Z_max - Z_min)\n"
        "Centroid_Z = (Z_min + Z_max) / 2"
    )

    callout_box(
        "Standardized Strata Hierarchy JSON Data Contract",
        "{\n"
        "  \"unit_id\": \"UNIT_F14_U02\",\n"
        "  \"floor_index\": 14,\n"
        "  \"unit_number\": \"1402\",\n"
        "  \"vertical_bounds\": { \"z_min\": 49.0, \"z_max\": 52.5 },\n"
        "  \"built_up_area_sqm\": 142.60,\n"
        "  \"volume_cum\": 499.10,\n"
        "  \"ulpin_3d\": \"PARCEL_DLF_001-BLDG_A-F14-U02-ttnfv19\",\n"
        "  \"owner\": \"Rajesh Kumar Sharma\",\n"
        "  \"property_tax_status\": \"Assessed - Current\"\n"
        "}"
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 14: 13. SUBSYSTEM: 3D TOPOLOGICAL VALIDATION AND SUBSURFACE UTILITIES
    # =========================================================================
    add_h1("13. Subsystem: 3D Topological Validation and Subsurface Utilities")

    para(
        "In property law, overlapping deed boundaries invalidate legal titles. Conventional GIS platforms frequently produce micro-overlaps, "
        "sliver gaps, and unverified subsurface encroachments. 3D-ULPIN introduces a strict, non-bypassable spatial validation engine."
    )

    callout_box(
        "3D Topological Non-Overlap Validation Rules",
        "• Unit Non-Intersection: Vol(U_i ∩ U_j) = 0 for all units i ≠ j (Strict Zero Collision Invariant)\n"
        "• Boundary Containment: Polygon_2D(U_i) ⊆ Parcel_boundary (Zero Exterior Spillage Invariant)\n"
        "• Subsurface Clearance: Distance(Basement_envelope, Utility_corridor) >= delta_buffer"
    )

    t_util = doc.add_table(rows=5, cols=3)
    t_util.alignment = WD_TABLE_ALIGNMENT.CENTER
    util_headers = ["Subsurface Utility Infrastructure", "Nominal Burial Depth", "Mandatory Safety Clearance Buffer"]
    util_rows = [
        ("Potable Water Trunk Mains", "-2.5m to -3.5m", "2.0 meters statutory clearance buffer"),
        ("High-Voltage Electrical Conduits", "-1.5m to -2.2m", "3.0 meters statutory clearance buffer"),
        ("Natural Gas Distribution Lines", "-1.8m to -2.8m", "4.0 meters statutory clearance buffer"),
        ("Stormwater / Drainage Culverts", "-4.0m to -6.5m", "2.5 meters statutory clearance buffer")
    ]

    for col_idx, h in enumerate(util_headers):
        c = t_util.cell(0, col_idx)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=70, bot_pad=70, l_pad=100, r_pad=100)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, data in enumerate(util_rows):
        bg_col = "F8FAFC" if row_idx % 2 == 0 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = t_util.cell(row_idx + 1, col_idx)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=60, bot_pad=60, l_pad=100, r_pad=100)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(9.5); r.font.color.rgb = BODY_COLOR

    doc.add_page_break()

    # =========================================================================
    # PAGE 15: 14. SUBSYSTEM: 3D-ULPIN CRYPTOGRAPHIC FORMULATION AND TITLE CERTIFICATION
    # =========================================================================
    add_h1("14. Subsystem: 3D-ULPIN Cryptographic Formulation and Title Certification")

    para(
        "Property fraud and fraudulent double-selling of residential apartments persist because registry documents lack cryptographic binding "
        "to physical three-dimensional volumes. 3D-ULPIN eliminates title fraud through automated SHA-256 certificate generation."
    )

    callout_box(
        "Cryptographic Title Verification Formulation",
        "Hash_cert = SHA-256( ParcelID || BldgID || FloorIdx || UnitID || Lat || Lon || Z_min || Z_max || Area || Timestamp )\n\n"
        "• Embedded directly into a scannable QR Code on the official title deed PDF.\n"
        "• Instant mobile verification for banking institutions, buyers, and municipal registrars.\n"
        "• Altering even a single millimeter in unit boundaries or modifying ownership records invalidates the cryptographic signature."
    )

    sub_point("14.1", "GeoJSON-3D Exporter", "Outputs standard GeoJSON enriched with 3D coordinate vertices [x, y, z] and volumetric metadata.")
    sub_point("14.2", "CityJSON Exporter", "Generates OGC-compliant JSON encodings structured for LoD-1 and LoD-2 municipal digital twin platforms.")
    sub_point("14.3", "Wavefront OBJ / GLTF Exporter", "Exports fully textured 3D mesh assets ready for Cesium, Unreal Engine, and WebGL visualization.")

    doc.add_page_break()

    # =========================================================================
    # PAGE 16: 15. OPERATIONAL SCENARIOS IN DENSE METROPOLISES
    # =========================================================================
    add_h1("15. Operational Scenarios in Dense Metropolises")

    sub_point(
        "15.1", "High-Rise Urban Tower Stratification (Lodha World One, Mumbai)",
        "Evaluated on a 76-floor, 280-meter residential skyscraper (18.9950° N, 72.8258° E). The pipeline ingested curved satellite footprints, "
        "stratified 76 discrete vertical levels, allocated 304 individual unit meshes with unique 3D-ULPIN identifiers, and confirmed 100% non-overlap integrity."
    )

    sub_point(
        "15.2", "Multi-Building Commercial Society Mapping (DLF Cyber City, Gurugram)",
        "Executed across a dense commercial office park (28.4947, 77.0886). The system identified twelve interconnected towers, retrieved vector "
        "boundaries, extruded individual building envelopes, and enabled floor isolation for municipal property tax assessment."
    )

    sub_point(
        "15.3", "Subsurface Utility Clearance and Excavation Mitigation (Central Vista, New Delhi)",
        "Tested along high-density subterranean utility corridors (28.6143° N, 77.1994° E). Evaluated a proposed basement expansion, instantly "
        "flagged a 1.2m clearance violation against a potable water trunk main (statutory minimum: 2.0m), and prevented excavation rupture."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 17: 16. DECISION GATES AND CORE GUARANTEES
    # =========================================================================
    add_h1("16. Decision Gates and Core Guarantees")

    callout_box(
        "Deterministic 3D Topological Verification Flowchart",
        "[PROPOSED 3D PARCEL REGISTRATION OR INGESTION QUERY]\n"
        "User Lat/Lon Coordinates  •  Satellite Optical Tile  •  Scanned Architectural Floor Plan\n"
        "                                         │\n"
        "                                         ▼\n"
        "[DECISION GATE 1: GEODETIC VALIDITY & FOOTPRINT REGULARITY]\n"
        "EPSG:4326 Coordinate Boundary Verification  •  Douglas-Peucker Orthogonal Smoothing\n"
        "                     │                                       │\n"
        "                     ▼ [Whitelisted]                         ▼ [Geometric Noise]\n"
        "[DECISION GATE 2: TOPOLOGICAL INTEGRITY]    [FALLBACK HEURISTIC ENGAGED]\n"
        "3D Boolean Non-Overlap Verification         Snap to Nearest Valid OSM Boundary\n"
        "Parent Parcel Containment Confirmation      Log Geometry Warning to Audit Trail\n"
        "                     │ [100% Valid]\n"
        "                     ▼\n"
        "[DECISION GATE 3: 3D-ULPIN ALLOCATION & CRYPTOGRAPHIC SEAL]\n"
        "7-Character Geohash Spatial Binding  •  SHA-256 Title Certificate Issued\n"
        "Hardware-Accelerated WebGL Digital Twin Deployed to Registry Canvas"
    )

    sub_point("16.1", "True 3D Volumetric Property Identity", "Assigns discrete, vertically indexed 3D-ULPIN tokens to every apartment, office, and basement.")
    sub_point("16.2", "Deterministic Topological Integrity", "Guarantees 0% volumetric overlap between adjacent units and enforces strict parcel containment.")
    sub_point("16.3", "Subsurface Infrastructure Protection", "Visualizes subterranean networks and alerts authorities to hazardous clearance violations.")
    sub_point("16.4", "Consumer Browser Accessibility", "High-performance WebGL graphics pipeline enables fluid 60 FPS inspection without specialized GIS hardware.")
    sub_point("16.5", "National Standards Alignment", "Fully compliant with DILRMP Bhu-Aadhaar, ISO 19152 (LADM), and OGC CityJSON specifications.")

    doc.add_page_break()

    # =========================================================================
    # PAGE 18: 17. GOVERNANCE, LEGAL AND ECONOMIC IMPACT
    # =========================================================================
    add_h1("17. Governance, Legal and Economic Impact")

    para(
        "Over 66% of all civil litigation pending across Indian judicial courts stems from land and property boundary disputes, tying up approximately "
        "₹1.5 lakh crore in locked economic capital. In high-rise urban developments, conflicting claims over common areas, terrace rights, and vertical "
        "floor boundaries generate decades of litigation. By establishing mathematically verifiable, immutable 3D volumetric boundaries, 3D-ULPIN "
        "provides conclusive legal certainty that eliminates property boundary disputes at the source."
    )

    para(
        "Municipal corporations lose thousands of crores annually due to unassessed vertical expansions, illegal additional stories, and concealed "
        "commercial utilization of residential basements. 3D-ULPIN provides Urban Local Bodies (ULBs) with an automated spatial audit instrument. "
        "By cross-referencing satellite-derived 3D building envelopes against approved municipal building plans, municipal authorities can automatically "
        "detect unauthorized constructions and dramatically expand municipal property tax revenue collections.",
        bold_prefix="Transparent Municipal Taxation: "
    )

    para(
        "By delivering an open-source, sovereign digital twin engine conforming to Digital India and Smart Cities directives, the nation achieves "
        "complete technological independence in spatial land administration, eliminating reliance on foreign proprietary GIS platforms.",
        bold_prefix="National Sovereign Spatial Infrastructure: "
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 19: 18. RESULTS AND BENCHMARKS
    # =========================================================================
    add_h1("18. Results and Benchmarks")

    para(
        "Empirical performance measurements collected across simulated high-density urban cadastral workloads demonstrate that 3D-ULPIN meets or exceeds all certified targets:"
    )

    t_bench = doc.add_table(rows=8, cols=4)
    t_bench.alignment = WD_TABLE_ALIGNMENT.CENTER
    bench_headers = ["Performance Benchmark", "Measured Value", "Certified Cadastral Target", "Compliance Status"]
    bench_rows = [
        ("End-to-End Reconstruction Latency", "2.12 seconds", "< 5.0 seconds (Real-Time Service)", "Target Exceeded"),
        ("Footprint Intersection Over Union (IoU)", "88.4%", "> 80.0% (Cadastral Quality Standard)", "Target Exceeded"),
        ("YOLOv8-Seg Inference Latency", "42 milliseconds", "< 100 milliseconds (GPU Real-Time)", "Target Exceeded"),
        ("Topological Non-Overlap Accuracy", "100.0%", "100.0% (Zero Collision Invariant)", "Certified Compliant"),
        ("Parent Boundary Containment Rate", "100.0%", "100.0% (Zero Exterior Spillage)", "Certified Compliant"),
        ("Subsurface Utility Distance Accuracy", "± 0.15 meters", "< ± 0.50 meters (Safety Tolerance)", "Target Exceeded"),
        ("Client 3D Viewport Rendering Rate", "60 FPS", "> 30 FPS (Fluid WebGL Interaction)", "Target Exceeded")
    ]

    for col_idx, h in enumerate(bench_headers):
        c = t_bench.cell(0, col_idx)
        set_cell_box(c, bg="0E7490", border="0E7490", top_pad=70, bot_pad=70, l_pad=90, r_pad=90)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(h)
        r.font.name = F; r.font.size = Pt(9.5); r.font.bold = True; r.font.color.rgb = RGBColor(255, 255, 255)

    for row_idx, data in enumerate(bench_rows):
        bg_col = "F8FAFC" if row_idx % 2 == 0 else "FFFFFF"
        for col_idx, text in enumerate(data):
            c = t_bench.cell(row_idx + 1, col_idx)
            set_cell_box(c, bg=bg_col, border="CBD5E1", top_pad=50, bot_pad=50, l_pad=90, r_pad=90)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            r = p.add_run(text)
            r.font.name = F; r.font.size = Pt(9.5)
            if col_idx == 3:
                r.font.bold = True
                r.font.color.rgb = RGBColor(16, 185, 129)
            else:
                r.font.color.rgb = BODY_COLOR

    blank(4)
    # Embedded Figure from Page 19
    img_p19 = "extracted_ulpin_images/page_19_img_1.png"
    add_fig_image(
        img_p19,
        width_in=5.4,
        caption_text="Figure 2: Measured Benchmark Performance vs. Certified Cadastral Safety Limits across Seven Critical Operational Metrics."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 20: 19. SYSTEM SHOWCASE: INGESTION WORKBENCH AND DIGITAL TWIN STUDIO
    # =========================================================================
    add_h1("19. System Showcase: Ingestion Workbench and Digital Twin Studio")

    para(
        "The operator console integrates real-time universal geocoding with hardware-accelerated 3D WebGL digital twin exploration:"
    )

    img_p20_1 = "extracted_ulpin_images/page_20_img_1.jpeg"
    add_fig_image(
        img_p20_1,
        width_in=5.4,
        caption_text="Figure 3: Main Ingestion Workbench HUD and Search Interface — Demonstrating universal coordinate parsing and preset landmark resolution."
    )

    img_p20_2 = "extracted_ulpin_images/page_20_img_2.png"
    add_fig_image(
        img_p20_2,
        width_in=5.4,
        caption_text="Figure 4: Interactive 3D WebGL Digital Twin Viewport — Three.js and Deck.gl canvas displaying extruded polyhedra, contextual surroundings, and telemetry HUD."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 21: 20. SYSTEM SHOWCASE: STRATA SLICING AND CAD BLUEPRINT INGESTION
    # =========================================================================
    add_h1("20. System Showcase: Strata Slicing and CAD Blueprint Ingestion")

    para(
        "Interactive floor-by-floor vertical strata isolation enables municipal officers to inspect individual property units and upload architectural floor plans:"
    )

    img_p21_1 = "extracted_ulpin_images/page_21_img_1.png"
    add_fig_image(
        img_p21_1,
        width_in=5.4,
        caption_text="Figure 5: Interactive Strata Floor Slicing and X-Ray Visualization Mode — Demonstrating vertical floor isolation and volumetric unit breakdown."
    )

    img_p21_2 = "extracted_ulpin_images/page_21_img_2.png"
    add_fig_image(
        img_p21_2,
        width_in=5.4,
        caption_text="Figure 6: Architectural CAD Floor Plan Ingestion Modal — Rendering uploaded architectural blueprints decomposed into certified residential unit boundaries."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 22: 21. SYSTEM SHOWCASE: SUBTERRANEAN INFRASTRUCTURE AND UTILITIES
    # =========================================================================
    add_h1("21. System Showcase: Subterranean Infrastructure and Utilities")

    para(
        "Subsurface spatial visualization renders underground utility conduits beneath the parcel and computes real-time foundation safety clearances:"
    )

    img_p22_1 = "extracted_ulpin_images/page_22_img_1.jpeg"
    add_fig_image(
        img_p22_1,
        width_in=5.4,
        caption_text="Figure 7: Subterranean Utility Network 3D Visualizer — Translucent ground view illustrating potable water trunk lines, gas mains, and power conduits."
    )

    img_p22_2 = "extracted_ulpin_images/page_22_img_2.jpeg"
    add_fig_image(
        img_p22_2,
        width_in=5.4,
        caption_text="Figure 8: Subsurface Safety Clearance and Buffer Telemetry HUD — Real-time proximity analysis confirming safe foundation buffer margins."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 23: 22. SYSTEM SHOWCASE: TITLE CERTIFICATE AND 3D GIS EXPORTERS
    # =========================================================================
    add_h1("22. System Showcase: Title Certificate and 3D GIS Exporters")

    para(
        "Automated cryptographic title deed generation couples with real-time location ingestion and multi-format 3D GIS data export pipelines:"
    )

    img_p23_1 = "extracted_ulpin_images/page_23_img_1.jpeg"
    add_fig_image(
        img_p23_1,
        width_in=5.4,
        caption_text="Figure 9: Real-Time Location Ingestion Console — High-precision geodetic coordinate mapping and satellite raster tile retrieval."
    )

    img_p23_2 = "extracted_ulpin_images/page_23_img_2.jpeg"
    add_fig_image(
        img_p23_2,
        width_in=5.4,
        caption_text="Figure 10: 3D-ULPIN Generator Pipeline and Multi-Format Exporters — Issuing SHA-256 sealed title deeds and standardized OGC 3D data formats."
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 24: 23. REFERENCES
    # =========================================================================
    add_h1("23. References")

    refs = [
        "[1] Department of Land Resources (DoLR), Ministry of Rural Development, Government of India (2021) — Digital India Land Records Modernization Programme (DILRMP) and Bhu-Aadhaar Guidelines.",
        "[2] International Organization for Standardization (2012) — ISO 19152:2012: Geographic Information — Land Administration Domain Model (LADM). ISO, Geneva, Switzerland.",
        "[3] Biljecki, F., Stoter, J., Ledoux, H., Zlatanova, S., and Çöltekin, A. (2015) — Applications of 3D city models: State of the art review. ISPRS International Journal of Geo-Information, 4(4), 2842–2889.",
        "[4] Douglas, D. H., and Peucker, T. K. (1973) — Algorithms for the reduction of the number of points required to represent a digitized line or its caricature. Cartographica, 10(2), 112–122.",
        "[5] Open Geospatial Consortium (OGC) (2020) — OGC City Geography Markup Language (CityGML) Part 1: Conceptual Model Standard v3.0.",
        "[6] Jocher, G., Chaurasia, A., and Qiu, J. (2023) — Ultralytics YOLOv8: Real-Time Object Detection and Instance Segmentation. Ultralytics Research.",
        "[7] Google DeepMind (2024) — Gemini 2.5: Multimodal Foundation Models for Spatial Reasoning and Architectural Vision. Google Research Technical Report.",
        "[8] Ramsey, P. et al. (2023) — PostGIS: Spatial and Geographic Objects for PostgreSQL. Open Source Geospatial Foundation.",
        "[9] Uber Technologies (2024) — deck.gl: Large-scale WebGL-powered Geospatial Data Visualization Framework. Open Visualization Foundation.",
        "[10] OpenStreetMap Contributors (2024) — Overpass API: High-Throughput Spatial Query Engine for OSM Geometries. OpenStreetMap Foundation.",
        "[11] 3D-ULPIN System Architecture and Implementation Repository (2026) — Official Open-Source Project Codebase. https://github.com/harsh3011dev-oops/3D-ULPIN-MVP."
    ]

    for r_text in refs:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.15
        r = p.add_run(r_text)
        r.font.name = F
        r.font.size = Pt(9.5)
        r.font.color.rgb = BODY_COLOR

    doc.add_page_break()

    # =========================================================================
    # PAGE 25: 24. VOTE OF THANKS
    # =========================================================================
    add_h1("24. Vote of Thanks")

    para(
        "We express our deepest institutional gratitude and heartfelt appreciation to our project supervisor, Dr. Richa Chaudhary, Department of "
        "Computer Science and Engineering (AI & ML), for her invaluable mentorship, rigorous academic standards, and continuous guidance throughout "
        "the architecture and development of this project. Her expertise in machine learning methodologies, insistence on geometric rigor in spatial "
        "validation, and constructive critiques were instrumental in elevating an exploratory concept into a production-grade, mathematically certified "
        "3D volumetric cadastral system. Her unwavering dedication to technical excellence served as our guiding benchmark at every development milestone."
    )

    para(
        "We extend our sincere appreciation to Prof. (Dr.) Devendra Prasad, Head of Department (CSE AI & ML), for his visionary leadership, "
        "encouragement of cutting-edge research, and for cultivating an academic ecosystem dedicated to solving high-impact national challenges. "
        "We also convey our gratitude to the esteemed faculty members, laboratory staff, and administrative leadership of the Department of "
        "CSE (AI & ML) at Panipat Institute of Engineering and Technology (PIET) for providing state-of-the-art computational infrastructure "
        "and supportive research facilities that made this endeavor a reality."
    )

    blank(8)

    # Sign-off Block
    so = doc.add_paragraph()
    so.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    so.paragraph_format.space_before = Pt(6)
    so.paragraph_format.space_after = Pt(2)
    sor1 = so.add_run("Project Research and Development Team:\n")
    sor1.font.name = F
    sor1.font.size = Pt(10.5)
    sor1.font.bold = True
    sor1.font.color.rgb = STEEL

    sor2 = so.add_run(
        "Harsh Tiwari (Roll No. 28240572)  |  Prateek Singh Bisht (Roll No. 28240591)\n"
        "Ayush Arya (Roll No. 28240618)  |  Rishabh (Roll No. 28240579)\n"
        "Department of CSE (AI & ML)\n"
        "Panipat Institute of Engineering and Technology, Panipat, Haryana"
    )
    sor2.font.name = F
    sor2.font.size = Pt(10)
    sor2.font.color.rgb = BODY_COLOR

    # ── Save Document ─────────────────────────────────────────────────────────
    output_filename = "3D_ULPIN_Project_Report_Final.docx"
    doc.save(output_filename)
    print(f"Successfully generated and saved formal 3D-ULPIN report: {output_filename}")

if __name__ == "__main__":
    build_ulpin_report()
