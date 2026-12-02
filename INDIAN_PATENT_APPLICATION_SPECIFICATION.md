# FORM 2 — COMPLETE SPECIFICATION
### THE PATENTS ACT, 1970 (39 OF 1970)
### & THE PATENTS RULES, 2003

---

## 1. TITLE OF THE INVENTION
**"A SYSTEM AND COMPUTER-IMPLEMENTED METHOD FOR DETERMINISTIC SAFETY-GATED AUTONOMOUS AGENTIC CONTROL IN AIR-GAPPED INDUSTRIAL SCADA ENVIRONMENTS"**

---

## 2. APPLICANT(S) & INVENTOR(S)
- **Applicant Name**: [Applicant / Institution / Startup Name]
- **Nationality**: Indian
- **Address**: [Address, City, State, PIN, India]
- **Inventor(s)**:
  1. Mukul Dhankhar, Indian National
  2. [Co-Inventor Name(s), if applicable]

---

## 3. PREAMBLE TO THE DESCRIPTION
The following specification particularly describes the invention and the manner in which it is to be performed:

---

## 4. FIELD OF THE INVENTION
The present invention relates generally to industrial artificial intelligence and cybersecurity. More particularly, the invention pertains to a system and computer-implemented method for executing multi-model autonomous agentic workflows on constrained, air-gapped hardware while enforcing deterministic, compile-time physical safety gating and contextual role-based actuation limits before executing commands on mission-critical supervisory control and data acquisition (SCADA) networks.

---

## 5. BACKGROUND OF THE INVENTION & PRIOR ART DEFICIENCIES

### 5.1 Background
In heavy process industries—including petroleum refining, petrochemical units, thermal power stations, and chemical processing facilities—supervisory control and data acquisition (SCADA) and distributed control systems (DCS) operate under strict air-gapped network perimeter standards (e.g., ISA/IEC 62443 and NIST SP 800-82). These critical facilities cannot tolerate cloud egress due to national security and catastrophic physical hazard risks (overpressure, toxic leaks, explosion).

Recent advances in Generative Artificial Intelligence and Large Language Models (LLMs) offer unprecedented diagnostic potential. However, deploying modern LLMs in mission-critical industrial environments faces severe, unresolved technical bottlenecks.

### 5.2 Deficiencies in Existing Systems (Prior Art)
1. **Unbounded Hallucination & Lack of Determinism**: Existing frontier LLMs (e.g., GPT-4, Claude, local Ollama/vLLM runtimes) are probabilistic text completion engines. They frequently hallucinate invalid SQL syntax, non-existent database tables, or dangerous system commands (e.g., `rm -rf`, `DROP TABLE`, unauthorized emergency valve shutoff). In industrial SCADA, a single hallucinated output can trigger physical equipment damage or plant shutdown.
2. **Post-Hoc / Self-Policing Authorization**: Conventional AI agents rely on the model itself to enforce permissions via system prompts (e.g., "Do not run destructive commands"). Prompt injection and jailbreaks routinely bypass soft prompt boundaries. The model evaluates its own safety after reasoning, providing zero deterministic guarantees.
3. **Severe Hardware & Memory Bottlenecks at the Edge**: Multi-agent pipelines requiring multimodal vision (P&ID blueprint reading), fast intent dispatch, and deep diagnostic reasoning exceed the memory capacity of localized workstation GPUs (e.g., 8 GB – 12 GB VRAM). Existing cloud-dependent APIs violate air-gap protocols, while concurrent local loading causes Out-of-Memory (OOM) fatal crashes.
4. **Absence of Cryptographic Forensic Traceability**: Existing AI interfaces do not cryptographically interlock AI decisions, operator role verifications, and physical sensor state histories into tamper-evident audit ledgers suitable for post-incident root-cause investigation.

Therefore, an urgent need exists for a localized, sovereign industrial AI architecture that deterministically intercepts and gates AI actions *before* inference and *before* runtime execution, with zero cloud dependency and strict memory footprint bounding.

---

## 6. OBJECTS OF THE INVENTION
1. **Primary Object**: To provide a deterministic, fail-closed safety interceptor that parses AI-synthesized executable instructions via Abstract Syntax Tree (AST) validation to mathematically guarantee zero unauthorized physical actuation or network egress.
2. **Secondary Object**: To provide a pre-inference intent classification and bounding engine that establishes a hard-bounded operational action envelope before neural token generation begins.
3. **Further Object**: To provide a multi-signal Fast Fourier Transform (FFT) spectral vibration decomposition engine executing in sub-5ms latency for rotating industrial machinery diagnostics.
4. **Further Object**: To provide a dynamic serial memory swapper utilizing memory-mapped zero-copy transfers to orchestrate a tri-model agent pipeline within a constrained 6.84 GB VRAM ceiling with zero OOM probability.
5. **Further Object**: To provide a cryptographic append-only Merkle-style SHA-256 audit ledger that immutably binds every sensor event, AI diagnostic hypothesis, and operator approval.

---

## 7. SUMMARY OF THE INVENTION
The present invention discloses a system and computer-implemented method for deterministic safety-gated agentic intelligence in air-gapped industrial infrastructure. The system comprises:

1. **A Pre-Inference Intent Classifier**: Intercepts raw operator queries and telemetry streams. Using a deterministic multi-signal scoring matrix (lexical patterns, domain classification, and credential-bound risk matrix), it generates a hard action envelope defining permitted tools, memory bounds, and risk ceilings *before* any neural model weights are queried.
2. **A Serial Hot-Swap Neural Memory Bus**: Manages a permanently resident lightweight intent router (e.g., 500M parameter model) and dynamically swaps specialized reasoning (3B parameter coder/math model) and multimodal vision models (3B Qwen2.5-VL) into a restricted GPU VRAM budget (under 7.0 GB) using zero-copy memory-mapped transfers.
3. **A Deterministic AST Compile-Time Safety Cage**: A fail-closed lexical and syntactic parser that decomposes all AI-generated code/queries into Abstract Syntax Trees before execution. It enforces an absolute whitelist/blacklist policy, strips dangerous operating system calls, blocks network egress, and validates loop depth bounds.
4. **A Context-Aware 4-Tier Industrial RBAC Engine**: Validates operational permissions across Grade 1 (Operator), Grade 2 (Engineer), Grade 3 (Superintendent), and Admin, enforcing two-person integrity rules for high-risk physical bypasses.
5. **A Tamper-Evident SHA-256 Chained Event Ledger**: Immutably records physical sensor readings, intent verdicts, AST safety verdicts, and cryptographic operator signatures into an append-only block-chained structure.

---

## 8. BRIEF DESCRIPTION OF DRAWINGS
- **Figure 1**: Illustrates the overall end-to-end multi-stage architecture of the Sovereign Industrial AI Workbench.
- **Figure 2**: Illustrates the flow diagram of the Pre-Inference Intent Classification Engine and Action Envelope Generator.
- **Figure 3**: Illustrates the execution flow of the Deterministic AST Compile-Time Safety Cage.
- **Figure 4**: Illustrates the Contextual 4-Tier Role-Based Access Control (RBAC) and Safety Interlock Matrix.
- **Figure 5**: Illustrates the Zero-Copy VRAM Memory Swapping cycle within the 6.84 GB hardware envelope.

---

## 9. DETAILED DESCRIPTION OF THE INVENTION

### 9.1 Pre-Inference Intent Classification & Action Bounding
Referring to Figure 2, the intent classification engine acts as the primary firewall. When an operator inputs a query or SCADA telemetry triggers an alert, the engine executes *before* any generative inference:
1. Lexical Signal Extraction: Analyzes query strings against prioritized industrial keyword dictionaries (e.g., `TRIP`, `BYPASS`, `SETPOINT`, `VIBRATION`, `OCR_TAG`).
2. Domain Vector Mapping: Assigns the task to one of six predetermined operational domains: `INSPECTION`, `TELEMETRY`, `DOCUMENTATION`, `COMPUTATION`, `ACTUATION`, or `ADMINISTRATIVE`.
3. Action Envelope Generation: Yields a runtime-enforced permission structure comprising:
   - `allowed_tools`: An immutable set of permitted tools (e.g., `["fft_analyzer", "sql_readonly"]`).
   - `max_risk_level`: Ceiling score based on user clearance.
   - `require_human_authorization`: Boolean flag triggering mechanical/superintendent sign-off.
If an intent is ambiguous or unclassified, the engine enforces a default **fail-closed** policy, restricting the execution envelope to read-only documentation queries.

### 9.2 Deterministic AST Compile-Time Safety Cage
Referring to Figure 3, when the reasoning agent synthesizes diagnostic code (e.g., Python math routines, telemetry aggregations), the script is intercepted by the AST Safety Cage prior to execution in the sandboxed runtime:
1. Syntax Tree Parsing: Generates an Abstract Syntax Tree using lexical node visitors (`ast.NodeVisitor`).
2. Module Whitelist Enforcement: Validates that imported modules strictly belong to safe engineering libraries (`math`, `numpy`, `scipy`, `pandas`). Any invocation of blacklisted modules (`os`, `sys`, `subprocess`, `socket`, `urllib`, `requests`) triggers an immediate compile-time abort.
3. Call Node Verification: Inspects `ast.Call` nodes. Prohibits dangerous builtins including `eval`, `exec`, `open`, `__import__`, `globals`, and `locals`.
4. Loop Depth & Complexity Bounding: Measures nested loop depth and branching factors to prevent algorithmic denial-of-service or infinite iteration before bytecode emission.

### 9.3 Constrained VRAM Tri-Model Orchestration
Referring to Figure 5, the system runs on standard commercial edge hardware (e.g., 8 GB RTX 3060/4060):
- **Segment 1 (1.15 GB)**: Reserved for OS display driver and desktop window manager.
- **Segment 2 (1.20 GB)**: Permanently resident 500M parameter intent router and contextual RBAC gateway.
- **Segment 3 (3.20 GB)**: On-demand hot-swappable 3B parameter specialist model (Q4_K_M quantization).
- **Segment 4 (0.22 GB)**: Grouped-Query Attention (GQA) Key-Value cache (8,192 token limit).
- **Segment 5 (2.12 GB)**: Guaranteed zero-OOM safety headroom for dynamic activation peaks.
Total active allocation is strictly capped at **4.87 GB**, ensuring zero OOM crashes during peak telemetry spikes.

### 9.4 Spectral Vibration Analytics Engine
The system integrates an 8,192-point Fast Fourier Transform (FFT) signal processing core operating on tri-axial accelerometer streams sampled at 10 kHz across physical plant machinery (crude pumps, wet gas compressors, furnace blowers, turbo expanders). The engine extracts 1X running frequency, 2X misalignment harmonics, and high-frequency Ball Pass Outer/Inner Race (BPFO/BPFI) bearing defect frequencies, correlating findings against ISO 10816-3 severity thresholds.

---

## 10. WE CLAIM:

### Claim 1 (Independent System Claim):
A deterministic safety-gated agentic intelligence system for air-gapped industrial infrastructure, comprising:
- an edge computing processor coupled to an isolated local hardware memory and an air-gapped supervisory control and data acquisition (SCADA) telemetry interface;
- a pre-inference intent classifier executing on said processor, configured to evaluate input operator queries and telemetry events against a multi-signal risk matrix and generate a hard-bounded action envelope defining permitted execution parameters before triggering neural model inference;
- a serial hot-swap memory bus configured to maintain a permanent resident routing model and dynamically load specialized quantized reasoning models into a predetermined physical VRAM ceiling using zero-copy memory transfers;
- an Abstract Syntax Tree (AST) compile-time safety interceptor configured to parse AI-synthesized program instructions into syntax nodes and apply a deterministic whitelist-blacklist validation to abort unauthorized operating system calls, network egress, and unverified physical actuation commands before execution; and
- an append-only cryptographic event ledger configured to record SHA-256 chained hashes of sensor signals, intent classifications, AST verdicts, and operator authorization signatures.

### Claim 2 (Independent Method Claim):
A computer-implemented method for enforcing deterministic safety in an air-gapped industrial agentic AI workbench, the method comprising:
- receiving, via an air-gapped SCADA interface, live industrial telemetry and natural language operator queries;
- classifying, via a pre-inference classifier prior to generating any neural tokens, an operational intent domain and generating a fail-closed action envelope containing an immutable set of permitted tools;
- generating, via an on-demand resident language model bounded within said action envelope, a set of executable diagnostic instructions;
- intercepting said executable diagnostic instructions at a compile-time safety cage and parsing said instructions into an Abstract Syntax Tree (AST);
- verifying said AST against an explicit whitelist of mathematical modules and aborting execution upon identifying blacklisted system alteration or network egress routines; and
- executing permitted instructions within an isolated sandbox and committing an immutable cryptographic hash of the execution event to a local tamper-evident ledger.

### Claim 3 (Dependent Claim - AST Safety):
The system as claimed in claim 1, wherein said AST compile-time safety interceptor is configured to inspect `ast.Call` and `ast.Import` nodes and enforce a compile-time abort upon detecting dynamic evaluation functions comprising `eval`, `exec`, `compile`, or external socket operations.

### Claim 4 (Dependent Claim - Memory Swapping):
The system as claimed in claim 1, wherein said serial hot-swap memory bus constrains total peak GPU VRAM allocation to under 7.0 Gigabytes across a tri-model architecture, maintaining at least 2.0 Gigabytes of guaranteed physical safety headroom to preclude Out-of-Memory (OOM) operating system aborts.

### Claim 5 (Dependent Claim - Spectral Telemetry):
The method as claimed in claim 2, further comprising computing real-time 8,192-point Fast Fourier Transform (FFT) spectral decompositions of rotating machinery vibration signals in sub-5ms latency and classifying mechanical defects against ISO 10816-3 vibration severity standards.

### Claim 6 (Dependent Claim - Contextual RBAC):
The system as claimed in claim 1, further comprising a four-tier Role-Based Access Control (RBAC) engine that interlocks with said AST compile-time safety interceptor to mandate multi-signature authorization for high-risk equipment override and emergency shutdown trip commands.

### Claim 7 (Distributed Physical Multi-Tier Apparatus Claim):
A distributed physical safety interceptor apparatus for industrial critical infrastructure, comprising:
- an edge AI central workstation configured to generate cryptographic intent packets;
- an intermediate physical field gateway device comprising a single-board computer (Raspberry Pi) communicatively coupled to said workstation via an air-gapped local area network and featuring a multi-color visual optical indicator; and
- a plurality of distributed wireless edge microcontrollers (ESP32) physically mounted on industrial machines, each edge microcontroller comprising:
  (a) a dual-channel electromechanical safety relay wired in series with a plant motor contactor;
  (b) a piezoelectric or MEMS vibration transducer sensing dynamic shaft oscillations;
  (c) a multi-color optical status indicator; and
  (d) a haptic vibration actuator;
wherein upon said workstation receiving an operator prompt, said field gateway device receives an access-evaluation token and coordinates the physical state of said plurality of distributed microcontrollers such that:
  (i) an authorized intent command illuminates a green optical indicator on the targeted microcontroller and actuates the corresponding physical relay, while
  (ii) an unauthorized or safety-violating intent command illuminates a red optical indicator across said field gateway and targeted microcontroller without actuating said motor contactor.

### Claim 8 (Fail-Closed Multi-Node Actuation):
The apparatus as claimed in claim 7, wherein each of said plurality of distributed edge microcontrollers operates in a fail-closed normally-energized state, such that wireless communication packet dropouts exceeding a predetermined safety timeout automatically de-energize the relay coils to mechanically arrest machine rotation.

### Claim 9 (Visual and Sensor Interlock Arbitration):
The apparatus as claimed in claim 7, wherein said intermediate field gateway arbitrates multiple concurrent natural language actuation requests across at least three distinct field machinery nodes (crude oil pump, wet gas compressor, and furnace blower) using a prioritized optical signalling sequence (blue routing pulse, green approved steady state, red policy alarm state).

---

## 11. ABSTRACT OF THE INVENTION
A system and computer-implemented method for deterministic safety-gated autonomous agentic intelligence in air-gapped industrial and SCADA environments is disclosed. The system includes a pre-inference intent classifier that evaluates operator queries and telemetry signals against a multi-signal matrix to generate a hard-bounded action envelope before neural token generation begins. An Abstract Syntax Tree (AST) compile-time safety cage intercepts AI-generated diagnostic code, applying node-level whitelist/blacklist validation to mathematically preclude unauthorized OS alterations, network egress, or unverified physical actuator trips. A serial hot-swap memory bus orchestrates a tri-model agent pipeline within a constrained 6.84 GB VRAM budget on edge hardware with zero OOM crash probability. Real-time 8,192-point FFT vibration signal processing is integrated with a tamper-evident SHA-256 Merkle-style event ledger, ensuring certified fail-closed physical safety and complete forensic auditability in critical infrastructure.
