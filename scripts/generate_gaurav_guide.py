import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def create_gaurav_project_guide():
    doc = docx.Document()

    # Standard clean margins for a 2-3 page document
    for section in doc.sections:
        section.top_margin = Inches(0.5)
        section.bottom_margin = Inches(0.5)
        section.left_margin = Inches(0.55)
        section.right_margin = Inches(0.55)
        section.page_width = Inches(8.5)
        section.page_height = Inches(11.0)

    # Colors
    HEX_NAVY = "0F172A"       # Primary dark navy
    HEX_BLUE = "1D4ED8"       # Bright blue
    HEX_CYAN = "0284C7"       # Tech cyan
    HEX_AMBER = "D97706"      # Highlight amber
    HEX_GREEN = "059669"      # Emerald green
    HEX_LIGHT_BG = "F8FAFC"   # Table row light
    HEX_CARD_BG = "F1F5F9"    # Card background
    HEX_BORDER = "CBD5E1"     # Border

    def set_cell_bg(cell, hex_code):
        shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_code}"/>')
        cell._tc.get_or_add_tcPr().append(shading)

    def set_cell_margins(cell, top=80, bottom=80, left=120, right=120):
        tcPr = cell._tc.get_or_add_tcPr()
        tcMar = parse_xml(f'''
            <w:tcMar {nsdecls("w")}>
                <w:top w:w="{top}" w:type="dxa"/>
                <w:bottom w:w="{bottom}" w:type="dxa"/>
                <w:left w:w="{left}" w:type="dxa"/>
                <w:right w:w="{right}" w:type="dxa"/>
            </w:tcMar>
        ''')
        tcPr.append(tcMar)

    def set_table_borders(table, color="CBD5E1", sz="4", val="single"):
        tblPr = table._tbl.tblPr
        tblBorders = parse_xml(f'''
            <w:tblBorders {nsdecls("w")}>
                <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:left w:val="none"/>
                <w:right w:val="none"/>
                <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:insideV w:val="none"/>
            </w:tblBorders>
        ''')
        tblPr.append(tblBorders)

    # -------------------------------------------------------------
    # HEADER BANNER (Cover Block)
    # -------------------------------------------------------------
    head_tbl = doc.add_table(rows=1, cols=1)
    head_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    head_tbl.autofit = False
    head_tbl.columns[0].width = Inches(7.4)

    cell = head_tbl.cell(0, 0)
    set_cell_bg(cell, HEX_NAVY)
    set_cell_margins(cell, top=140, bottom=140, left=180, right=180)

    p0 = cell.paragraphs[0]
    p0.paragraph_format.space_before = Pt(0)
    p0.paragraph_format.space_after = Pt(2)
    r0 = p0.add_run("SOVEREIGN INDUSTRIAL AGENTIC AI WORKBENCH\n")
    r0.bold = True
    r0.font.name = "Arial"
    r0.font.size = Pt(15)
    r0.font.color.rgb = RGBColor(248, 250, 252)

    r0_sub = p0.add_run("Project Guide For Gaurav: A to Z Mota-Mota Idea (Simple Hindi + English)")
    r0_sub.font.name = "Arial"
    r0_sub.font.size = Pt(10.5)
    r0_sub.font.color.rgb = RGBColor(56, 189, 248)

    p_meta = cell.add_paragraph()
    p_meta.paragraph_format.space_before = Pt(4)
    p_meta.paragraph_format.space_after = Pt(0)
    r_meta = p_meta.add_run("B.Tech Final/Major Project • Panipat Institute of Engineering & Technology (PIET) • Mukul Dhankhar")
    r_meta.font.name = "Arial"
    r_meta.font.size = Pt(8.5)
    r_meta.font.color.rgb = RGBColor(203, 213, 225)

    # -------------------------------------------------------------
    # SECTION 1: ASAL ME PROJECT HAI KYA? (ELEVATOR PITCH)
    # -------------------------------------------------------------
    p_s1 = doc.add_paragraph()
    p_s1.paragraph_format.space_before = Pt(12)
    p_s1.paragraph_format.space_after = Pt(3)
    r_s1 = p_s1.add_run("1. ASAL ME YEH PROJECT HAI KYA? (The 2-Minute Explanation)")
    r_s1.bold = True
    r_s1.font.name = "Arial"
    r_s1.font.size = Pt(11)
    r_s1.font.color.rgb = RGBColor(15, 23, 42)

    p_b1 = doc.add_paragraph()
    p_b1.paragraph_format.space_before = Pt(0)
    p_b1.paragraph_format.space_after = Pt(4)
    p_b1.paragraph_format.line_spacing = 1.15
    p_b1.add_run(
        "Gaurav bhai, simple shabdon me samjho: Yeh ek aisa AI System (Workbench) hai jo badi-badi factories, "
        "oil refineries (jaise MRPL refinery), power plants aur heavy machinery ke liye banaya gaya hai. "
        "Aam tor par jab hum ChatGPT ya Claude use karte hain, toh hamara data America ke cloud servers par jata hai. "
        "Lekin refinery ya army jaise sensitive places par internet ya cloud allow nahi hota (Air-Gapped environment). "
        "Agar refinery ka live pressure/temperature data internet par gaya, toh cyber attack se poora plant blast ho sakta hai.\n\n"
        "Humne ek aisa COMPLETE AI SOFTWARE banaya hai jo:\n"
        "1. 100% Offline (Zero Internet/Zero Cloud) chalta hai ek aam 8GB graphics card (GPU) par.\n"
        "2. Factory ki machinery (blower, motor, turbine) ka live sensor data padhta hai.\n"
        "3. Real-time 3D me factory ka Digital Twin (Three.js WebGL) screen par ghumta hua dikhata hai with real aag (flames) aur sparks.\n"
        "4. Blueprint (P&ID diagram images) ko dekh kar samajh leta hai (Vision AI).\n"
        "5. Bol kar (English/Hindi/Hinglish) machine control karne ki command sunta hai aur deterministic safety check ke baad hi execute karta hai."
    )

    # -------------------------------------------------------------
    # SECTION 2: PROBLEM VS SOLUTION TABLE
    # -------------------------------------------------------------
    p_s2 = doc.add_paragraph()
    p_s2.paragraph_format.space_before = Pt(8)
    p_s2.paragraph_format.space_after = Pt(3)
    r_s2 = p_s2.add_run("2. ASLI DIKKAT KYA THI AUR HUMNE KYA SOLVE KIYA?")
    r_s2.bold = True
    r_s2.font.name = "Arial"
    r_s2.font.size = Pt(11)
    r_s2.font.color.rgb = RGBColor(15, 23, 42)

    tbl_comp = doc.add_table(rows=5, cols=3)
    tbl_comp.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl_comp.autofit = False
    set_table_borders(tbl_comp)

    c_widths = [Inches(1.8), Inches(2.7), Inches(2.9)]
    for row in tbl_comp.rows:
        for idx, w in enumerate(c_widths):
            row.cells[idx].width = w

    headers = ["Aspect / Parameter", "Aam Duniya (Cloud AI / ChatGPT)", "Hamara Project (Sovereign Workbench)"]
    for i, h in enumerate(headers):
        c = tbl_comp.cell(0, i)
        set_cell_bg(c, HEX_NAVY)
        set_cell_margins(c, top=50, bottom=50, left=70, right=70)
        p = c.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(255, 255, 255)

    rows_data = [
        ("Internet / Cloud Dependency", "Internet zaroori hai. Open router / OpenAI API calls hoti hain.", "100% Air-Gapped. Bina Wi-Fi, bina cable ke local PC par chalta hai."),
        ("Hardware Cost", "Companies ko $40,000 (35 lakh Rs) ke supercomputers chahiye.", "Normal $300 ke graphics card (8 GB RTX 3060) par chalta hai."),
        ("Speed / Latency", "Request server par jati hai, 2 se 3 second lagte hain.", "Sub-40ms me turant classification aur 42 tokens/sec speed."),
        ("Safety in Factories", "AI jhooth bol sakta hai (hallucination) aur galat valve khol sakta hai.", "Deterministic 4-Tier RBAC + Python AST interlock jo bina clearance kuch allow nahi karta.")
    ]

    for r_idx, r_data in enumerate(rows_data, start=1):
        bg = HEX_LIGHT_BG if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(r_data):
            cell_item = tbl_comp.cell(r_idx, c_idx)
            set_cell_bg(cell_item, bg)
            set_cell_margins(cell_item, top=40, bottom=40, left=70, right=70)
            p = cell_item.paragraphs[0]
            r = p.add_run(val)
            r.font.size = Pt(8.0)
            r.font.name = "Arial"
            if c_idx == 0:
                r.bold = True
                r.font.color.rgb = RGBColor(15, 23, 42)
            else:
                r.font.color.rgb = RGBColor(51, 65, 85)

    # -------------------------------------------------------------
    # PAGE BREAK FOR PAGE 2
    # -------------------------------------------------------------
    doc.add_page_break()

    # -------------------------------------------------------------
    # SECTION 3: 4 BADE AI MODELS KAISE KAAM KARTE HAIN?
    # -------------------------------------------------------------
    p_s3 = doc.add_paragraph()
    p_s3.paragraph_format.space_before = Pt(4)
    p_s3.paragraph_format.space_after = Pt(3)
    r_s3 = p_s3.add_run("3. ISME KAUN-SE NEURAL NETWORKS (AI MODELS) HAIN?")
    r_s3.bold = True
    r_s3.font.name = "Arial"
    r_s3.font.size = Pt(11)
    r_s3.font.color.rgb = RGBColor(15, 23, 42)

    p_b3 = doc.add_paragraph()
    p_b3.paragraph_format.space_before = Pt(0)
    p_b3.paragraph_format.space_after = Pt(4)
    p_b3.paragraph_format.line_spacing = 1.15
    p_b3.add_run(
        "Gaurav, agar koi teacher ya external viva me pooche: 'Isme AI kahan hai aur kaun-sa model use kiya hai?' "
        "toh yeh 4 models confidently batane hain:\n\n"
        "• Model 1: 500M Intent Router (Traffic Police AI):\n"
        "  Yeh ek chhota 500 Million parameters ka transformer model hai jo hamesha GPU memory (0.42 GB) me baitha rehta hai. "
        "  Jaise hi user kuch bolta hai ya likhta hai, yeh 32 millisecond me pata laga leta hai ki user chahta kya hai—kya use "
        "  image dikhani hai, math calculate karna hai, ya machine ghumani hai?\n\n"
        "• Model 2: Qwen2.5 3B / Coder 3B (Reasoning & Math Engine):\n"
        "  Yeh code aur logic likhne wala model hai. Factory ke vibration data ka Fourier Transform (FFT math) calculate karke "
        "  batata hai ki motor kab kharab hone wali hai (Remaining Useful Life).\n\n"
        "• Model 3: Qwen2.5-VL 3B (Multimodal Vision Transformer):\n"
        "  Yeh aankh (Eye) hai project ki! Factory ke engineering drawings, scanned P&ID blueprints, aur machinery ki photo "
        "  dekh kar batata hai ki kaun-sa pipe kahan ja raha hai aur kahan leak ya defect hai.\n\n"
        "• The Secret Trick: Dynamic VRAM Swapping:\n"
        "  Agar saare models ek sath chalayen toh 28 GB memory chahiye. Lekin hamare paas sirf 8 GB card hai. "
        "  Toh humne software me aisi technique banayi hai jo zaroorat padne par 380 millisecond me model ko swap kar leti hai "
        "  (bina crash hue!)."
    )

    # -------------------------------------------------------------
    # SECTION 4: 5 MAIN FEATURES JO SCREEN PAR DIKHTE HAIN
    # -------------------------------------------------------------
    p_s4 = doc.add_paragraph()
    p_s4.paragraph_format.space_before = Pt(8)
    p_s4.paragraph_format.space_after = Pt(3)
    r_s4 = p_s4.add_run("4. 5 JABARDAST FEATURES JO SCREEN PAR LIVE CHALTE HAIN")
    r_s4.bold = True
    r_s4.font.name = "Arial"
    r_s4.font.size = Pt(11)
    r_s4.font.color.rgb = RGBColor(15, 23, 42)

    features = [
        ("1. 3D Digital Twin (Three.js WebGL):", "Screen par 3D machine ghumti hai. Agar factory me temperature badhega toh 3D blower me asli aag (fire flames) aur sparks dikhne lagte hain! Live sensor ke sath 60 FPS par sync hota hai."),
        ("2. Multilingual Voice Control:", "Aap mic dabakar bol sakte ho: 'Blower ki speed 20% badha do' (Hindi ya Hinglish ya English)—system automatically samajh kar execute kar deta hai."),
        ("3. 4-Tier RBAC Gatekeeper (Safety):", "Har koi machine nahi chala sakta. 4 roles hain: Viewer, Operator, Safety Engineer, aur Director. Galat banda command dega toh red alert aayega aur block ho jayega."),
        ("4. SHA-256 Tamper-Proof Audit Ledger:", "Blockchain jaisa forensic record! Kisne kab kaun-si machine touch ki, sabka digital cryptographic hash save hota hai taaki koi jhooth na bol sake."),
        ("5. Native Desktop + Linux DGX Ready:", "Yeh Electron desktop app hai jo Windows par bhi 1-click me chalti hai aur Linux / NVIDIA DGX server par bhi natively deploy ho sakti hai (Zero Docker dependency).")
    ]

    for title, desc in features:
        p_f = doc.add_paragraph()
        p_f.paragraph_format.space_before = Pt(2)
        p_f.paragraph_format.space_after = Pt(2)
        r_ft = p_f.add_run(f"{title} ")
        r_ft.bold = True
        r_ft.font.name = "Arial"
        r_ft.font.size = Pt(8.8)
        r_ft.font.color.rgb = RGBColor(14, 116, 144)
        r_fd = p_f.add_run(desc)
        r_fd.font.name = "Arial"
        r_fd.font.size = Pt(8.5)
        r_fd.font.color.rgb = RGBColor(30, 41, 59)

    # -------------------------------------------------------------
    # PAGE BREAK FOR PAGE 3
    # -------------------------------------------------------------
    doc.add_page_break()

    # -------------------------------------------------------------
    # SECTION 5: TECH STACK MATRIX
    # -------------------------------------------------------------
    p_s5 = doc.add_paragraph()
    p_s5.paragraph_format.space_before = Pt(4)
    p_s5.paragraph_format.space_after = Pt(3)
    r_s5 = p_s5.add_run("5. TECH STACK (Viva me puchhe ki kis language/framework me banaya hai):")
    r_s5.bold = True
    r_s5.font.name = "Arial"
    r_s5.font.size = Pt(11)
    r_s5.font.color.rgb = RGBColor(15, 23, 42)

    tbl_tech = doc.add_table(rows=6, cols=3)
    tbl_tech.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl_tech.autofit = False
    set_table_borders(tbl_tech)

    t_widths = [Inches(1.8), Inches(2.4), Inches(3.2)]
    for row in tbl_tech.rows:
        for idx, w in enumerate(t_widths):
            row.cells[idx].width = w

    t_headers = ["Layer", "Technology Used", "Iska Kaam Kya Hai?"]
    for i, h in enumerate(t_headers):
        c = tbl_tech.cell(0, i)
        set_cell_bg(c, HEX_NAVY)
        set_cell_margins(c, top=40, bottom=40, left=60, right=60)
        p = c.paragraphs[0]
        r = p.add_run(h)
        r.bold = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(255, 255, 255)

    tech_data = [
        ("AI Models & Weights", "llama.cpp, GGUF 4-Bit, PyTorch", "Models ko local graphics card par fast chalana bina internet."),
        ("Backend Server", "FastAPI (Python 3.11), Uvicorn", "APIs, telemetry sensor streams, aur model router handle karna."),
        ("Frontend & UI", "React 18, Vite, Tailwind CSS", "Modern responsive dark theme console aur dashboard."),
        ("Desktop Software", "Electron.js", "Website ko ek single .exe desktop software me pack karna."),
        ("3D Engine", "Three.js (WebGL)", "Browser me 3D plant machinery, aag, plasma aur animations dikhana.")
    ]

    for r_idx, r_data in enumerate(tech_data, start=1):
        bg = HEX_LIGHT_BG if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(r_data):
            cell_item = tbl_tech.cell(r_idx, c_idx)
            set_cell_bg(cell_item, bg)
            set_cell_margins(cell_item, top=35, bottom=35, left=60, right=60)
            p = cell_item.paragraphs[0]
            r = p.add_run(val)
            r.font.size = Pt(8.0)
            r.font.name = "Arial"
            if c_idx == 0:
                r.bold = True
                r.font.color.rgb = RGBColor(15, 23, 42)
            else:
                r.font.color.rgb = RGBColor(51, 65, 85)

    # -------------------------------------------------------------
    # SECTION 6: VIVA TOP 5 QUESTIONS FOR GAURAV
    # -------------------------------------------------------------
    p_s6 = doc.add_paragraph()
    p_s6.paragraph_format.space_before = Pt(10)
    p_s6.paragraph_format.space_after = Pt(3)
    r_s6 = p_s6.add_run("6. VIVA CHEAT SHEET: TOP 5 QUESTIONS JO TEACHER POOCH SAKTE HAIN")
    r_s6.bold = True
    r_s6.font.name = "Arial"
    r_s6.font.size = Pt(11)
    r_s6.font.color.rgb = RGBColor(15, 23, 42)

    qa_list = [
        ("Q1: Tumhara project baaki normal AI chatbot se alag kaise hai?", 
         "Ans: Normal chatbot cloud pe chalta hai aur sirf text batata hai. Hamara project 100% offline air-gapped chalta hai, 3D digital twin me live machinery dikhata hai, aur seedha factory ke sensors se juda hai."),
        
        ("Q2: Air-Gapped ka matlab kya hota hai?", 
         "Ans: Air-Gapped ka matlab hai computer ka internet, Wi-Fi ya LAN cable se koi connection nahi hai. Zero cloud, taaki data leak ya hacking ka koi chance na rahe."),

        ("Q3: Tumhare paas 8GB GPU tha toh itne bade models kaise chalaye?", 
         "Ans: Humne do cheezein ki: Pehla, 4-bit GGUF quantization (size 84% kam ho gaya). Doosra, Dynamic VRAM Swapping—ek 500M ka router hamesha rehta hai aur 3B models zaroorat padne par 380ms me load ho jate hain."),

        ("Q4: Agar AI ne galti se factory me galat command bhej di toh plant blast ho jayega?", 
         "Ans: Nahi! Hamare paas deterministic Python AST Interlock aur 4-Tier RBAC safety gate hai. AI ki command pehle security filter se pass hoti hai, tabhi physical machine tak jati hai."),

        ("Q5: Isme vision kaise kaam karta hai?", 
         "Ans: Isme Qwen2.5-VL Multimodal Vision Transformer model hai jo factory ke blueprint aur diagrams ko pixel-by-pixel scan karke leakage aur valve detect karta hai.")
    ]

    for q, a in qa_list:
        p_q = doc.add_paragraph()
        p_q.paragraph_format.space_before = Pt(3)
        p_q.paragraph_format.space_after = Pt(1)
        r_q = p_q.add_run(f"• {q}\n")
        r_q.bold = True
        r_q.font.name = "Arial"
        r_q.font.size = Pt(8.5)
        r_q.font.color.rgb = RGBColor(29, 78, 216)
        
        r_a = p_q.add_run(f"   {a}")
        r_a.font.name = "Arial"
        r_a.font.size = Pt(8.2)
        r_a.font.color.rgb = RGBColor(30, 41, 59)

    # Footer note
    p_foot = doc.add_paragraph()
    p_foot.paragraph_format.space_before = Pt(8)
    p_foot.paragraph_format.space_after = Pt(0)
    p_foot.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_ft = p_foot.add_run("Created by Mukul Dhankhar for Gaurav | Sovereign Industrial AI Workbench Guide")
    r_ft.font.size = Pt(7.5)
    r_ft.font.italic = True
    r_ft.font.color.rgb = RGBColor(100, 116, 139)

    out_file = "Gaurav_Project_Guide_Sovereign_AI_Workbench.docx"
    doc.save(out_file)
    print(f"SUCCESSFULLY GENERATED: {out_file}")

if __name__ == "__main__":
    create_gaurav_project_guide()
