# STEP-BY-STEP GUIDE: FILING AN INDIAN PATENT (IPO)

---

## 1. Statutory Context & Section 3(k) Compliance
Under **Section 3(k)** of the Indian Patents Act, 1970, *"a mathematical or business method or a computer programme per se or algorithms"* are not patentable.

### How Our Draft Satisfies IPO Guidelines for Computer-Related Inventions (CRIs):
1. **Technical Contribution / Technical Effect**: The invention is NOT an abstract algorithm. It directly interfaces with **physical SCADA hardware, rotating industrial equipment, and sensors (tri-axial accelerometers)**.
2. **Hardware Interworking**: The claims define physical computing processors, isolated local GPU memory structures, physical serial memory swappers, and fail-closed physical trip interlocks.
3. **Problem Solved**: Prevention of physical industrial disaster (overpressure, equipment blowout) and hardware protection (zero-OOM memory exhaustion on edge GPUs).

---

## 2. Forms Required for Indian Patent Filing

| Form No. | Name / Purpose | When to File |
| :--- | :--- | :--- |
| **Form 1** | Application for Grant of Patent (Applicant details, Inventor details, Title, Category) | Day 1 |
| **Form 2** | Complete (or Provisional) Specification (The specification drafted in `INDIAN_PATENT_APPLICATION_SPECIFICATION.md`) | Day 1 |
| **Form 3** | Statement and Undertaking under Section 8 (Declaration of any foreign filings) | Day 1 (or within 6 months) |
| **Form 5** | Declaration as to Inventorship (Affirming that Mukul Dhankhar et al. are the true and first inventors) | Day 1 (or within 1 month) |
| **Form 9** | *(Optional but Recommended)* Request for Early Publication (Publishes within 1 month instead of waiting 18 months) | With filing or later |
| **Form 18** or **Form 18A** | Request for Examination (Form 18A for Expedited Examination if applicant is a Startup, Female Inventor, or Educational Institution) | Day 1 or within 48 months |
| **Form 28** | Proof of status as a Natural Person / Startup / Small Entity (to claim 80% government fee concession) | Day 1 |

---

## 3. Official Government Fee Structure (E-Filing Portal)

| Action | Natural Person / Startup / Small Entity | Large Entity (Corporation) |
| :--- | :--- | :--- |
| **Form 1 + Form 2 Filing** | **₹1,600** (up to 30 pages & 10 claims) | ₹8,000 |
| **Form 9 (Early Publication)** | **₹2,500** | ₹12,500 |
| **Form 18 (Normal Examination)** | **₹4,000** | ₹20,000 |
| **Form 18A (Expedited Examination)** | **₹8,000** | ₹60,000 |
| **Total Estimated Govt Fee (Standard)** | **₹5,600 – ₹8,100** | ₹28,000 – ₹40,500 |

*Note: As an individual student/inventor or DPIIT-registered startup, you receive an **80% fee discount**.*

---

## 4. Step-by-Step E-Filing Procedure on IP India Portal

### Step 1: Register on IP India E-Filing Portal
- Visit: **https://ipindiaonline.gov.in/epatentfiling/goForLogin/doLogin**
- You will need a **Class 3 Digital Signature Certificate (DSC)** to create an applicant account and digitally sign forms online.
- Alternatively, you can file through a Registered Indian Patent Agent.

### Step 2: Upload Application Forms
1. **Form 1**: Fill applicant details, inventor details, priority date (if any).
2. **Form 2**: Upload the PDF of `INDIAN_PATENT_APPLICATION_SPECIFICATION.md`:
   - Title
   - Field of Invention
   - Background & Prior Art
   - Summary of Invention
   - Brief Description of Drawings
   - Detailed Description with Reference Numerals
   - Claims (Claims 1 to 6)
   - Abstract
3. **Formal Drawings (Figures 1 to 5)**:
   - Export figures as clean line-diagram PDFs conforming to IPO rules (margins: top 4cm, left 2.5cm, right 1.5cm, bottom 1cm, sheets numbered).
   - Use the figures already in the project:
     - `Figure_1_Architecture.png`
     - `Figure_2_Intent_Router.png`
     - `Figure_3_AST_Safety_Cage.png`
     - `Figure_4_Contextual_RBAC.png`
     - `chart_vram_donut.png` (for Figure 5: VRAM Allocation)

### Step 3: Digital Signing & Payment
- Sign all documents with the Class 3 DSC.
- Pay the official fees through the Bharatkosh / IP India gateway.
- You will instantly receive an **Application Number** (e.g., `2026110XXXXX`) and an official filing receipt.

### Step 4: Examination & Grant (FER Response)
- Once Form 18/18A is filed, an IPO Patent Examiner will inspect the specification and issue a **First Examination Report (FER)** within 6 to 18 months (or 2 to 4 months under expedited track).
- You or your patent attorney will file a written response to the FER addressing any cited prior art.
- Upon satisfaction of the Controller, the patent is **Granted** and published in the official Patent Office Journal with a 20-year term from the filing date!
