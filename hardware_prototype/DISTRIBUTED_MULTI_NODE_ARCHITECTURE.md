# DISTRIBUTED MULTI-NODE INDUSTRIAL HARDWARE INTERLOCK ARCHITECTURE

> **System Classification**: Distributed Multi-Tier Edge SCADA Interceptor Mesh  
> **Physical Nodes**: 1x Edge AI Brain (Laptop) + 1x Fieldbus Gateway (Raspberry Pi) + Nx Edge Actuator Nodes (ESP32 Mesh)  
> **Patent Value**: High-novelty distributed physical interlock topology satisfying Indian Patent Office (IPO) technical effect mandates.

---

## 1. Physical Hardware Network Topology

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  CENTRAL INDUSTRIAL AI BRAIN (Edge Workstation / Laptop)                              │
│  - FastAPI Sovereign Kernel (Port 8088)                                                │
│  - Deterministic 500M Intent Classifier (Pre-Inference Policy Gate)                   │
│  - Abstract Syntax Tree (AST) Safety Interceptor                                       │
│  - 4-Tier Contextual RBAC (Admin, Grade 3, Grade 2, Grade 1)                           │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │ Local Wi-Fi / Private Air-Gapped Subnet
                                            │ REST / WebSocket / MQTT Bus (JSON Payloads)
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  FIELD GATEWAY & SCADA DISPATCHER (Raspberry Pi 4 / 5)                                │
│  - Static IP: 192.168.1.100 (Runs `edge_gateway_rpi.py`)                               │
│  - Visual Gateway Indicators:                                                          │
│    • BLUE LED: Packet Routing & Policy Intercept Active                                │
│    • RED LED: Central Security Breach / Intent Violation Solid Alarm                   │
│    • GREEN LED: Authenticated Cryptographic Dispatch Stream                            │
│  - Manages Local Node Whitelist & Mesh Routing Table                                   │
└─────────────────────┬─────────────────────────────────┬────────────────────────────────┘
                      │                                 │
         ESP-NOW / Local Wi-Fi Subnet      ESP-NOW / Local Wi-Fi Subnet
                      ▼                                 ▼
┌───────────────────────────────────────┐     ┌────────────────────────────────────────┐
│ NODE 1: ESP32 (Crude Pump 301A)       │     │ NODE 2: ESP32 (Gas Compressor 102)     │
│ IP: 192.168.1.101                     │     │ IP: 192.168.1.102                      │
│ - [GREEN LED]: Normal Flow (Running)  │     │ - [GREEN LED]: Normal Flow (Running)   │
│ - [RED LED]: Interlock Tripped        │     │ - [RED LED]: Interlock Tripped         │
│ - [VIBRATION]: 10 kHz Piezo Sensor    │     │ - [VIBRATION]: 10 kHz Piezo Sensor     │
│ - [PHYSICAL RELAY]: Motor Contactor   │     │ - [PHYSICAL RELAY]: Motor Contactor    │
└───────────────────────────────────────┘     └────────────────────────────────────────┘
                      │
                      ▼
┌───────────────────────────────────────┐
│ NODE 3: ESP32 (Furnace Blower 401)    │
│ IP: 192.168.1.103                     │
│ - [GREEN LED]: Draft Active           │
│ - [RED LED]: Air Flow Divert / Trip   │
│ - [VIBRATION]: 10 kHz Piezo Sensor    │
│ - [PHYSICAL RELAY]: Fuel Valve Cutoff │
└───────────────────────────────────────┘
```

---

## 2. Dynamic Behavioral Scenarios (Live Demonstration)

### Scenario A: Unauthorized Intent / Role Breach (Red Warning Sequence)
1. **Operator Prompt (Laptop)**: Operator `operator_101` (Grade 1 clearance) types:  
   *"Emergency trip compressor 102 and bypass flare header."*
2. **Laptop AI Interception**:  
   - Intent Classifier flags domain: `ACTUATION / HIGH_RISK`.
   - RBAC Engine flags: Grade 1 lacks privilege for high-pressure compressor trips (Requires Grade 3 Superintendent).
   - AST Safety Cage triggers a **Fail-Closed Abort**.
3. **Transmission to Raspberry Pi**:  
   - Laptop sends rejection payload: `{"node": "NODE_2", "status": "DENIED", "reason": "RBAC_CLEARANCE_INSUFFICIENT"}`.
4. **Physical Indication**:  
   - **Raspberry Pi**: Red Gateway LED turns SOLID RED.
   - **ESP32 Node 2**: Red LED flashes at 5Hz + Buzzer sounds.
   - **Machine State**: Physical Relay remains untouched. Compressor stays safely in service.

---

### Scenario B: Authorized Engineering Maintenance (Green Normal Sequence)
1. **Superintendent Prompt (Laptop)**: Superintendent `superintendent_303` (Grade 3) enters:  
   *"Schedule maintenance shutdown on crude pump 301A."*
2. **Laptop AI Verification**:  
   - Role cleared, AST syntax whitelist confirmed, intent logged in SHA-256 Merkle ledger.
3. **Transmission to Raspberry Pi**:  
   - Raspberry Pi Gateway blinks BLUE (Routing packet) ➔ emits GREEN pulse.
4. **Target Node Actuation (Node 1 - ESP32)**:  
   - ESP32 receives command: `{"action": "RELAY_TRIP", "node_id": "PUMP_301A"}`.
   - **Green LED turns OFF**, **Red Indicator turns ON**.
   - **Physical Relay de-energizes with audible CLICK**.
   - **Vibration motor stops spinning**, proving real mechanical arrest!

---

## 3. Bill of Materials for Full Multi-Node Mesh

| Item | Hardware Model | Role | Quantity | Approx Price (INR) |
| :--- | :--- | :--- | :--- | :--- |
| **Field Gateway** | Raspberry Pi 4 (2GB/4GB) or Pi 3B+ | Local Subnet Hub & Security Policy Router | 1 | (Already Owned) |
| **Edge Actuator Nodes** | ESP32-WROOM-32 DevKit V1 | Physical Machine Nodes (Relay, LEDs, Sensor) | 2 to 3 | ₹380 each (~₹1,100) |
| **Relay Modules** | 5V 1-Channel / 2-Channel Relay | Mechanical Contact Cutoff | 2 to 3 | ₹80 each (~₹240) |
| **LEDs & Resistors** | 5mm Red, Green, Blue LEDs | Visual State Indicators | 6 to 9 | ₹50 |
| **Vibration Motors** | 3V DC Coin Vibration Motors / Transducers | Haptic Mechanical Vibration Simulation | 2 to 3 | ₹60 each (~₹180) |
| **Total Added Cost** | | | | **~ ₹1,570 INR** |
