"""FastAPI routes for the Smart Microfactory Digital Twin & Local LLM Agent."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.app.audit.audit_service import AUDIT
from backend.app.core.llm_factory_agent import (
    list_ollama_models,
    run_system_agent,
    select_default_model,
)
from backend.app.core.smart_factory import (
    SIMULATED_MACHINERY,
    apply_machine_command,
    cancel_production_workflow,
    get_all_machines_snapshot,
    get_machine,
    resolve_machine_id,
    start_factory_sim_loop,
    start_production_workflow,
)

ROOT_DIR = Path(__file__).resolve().parents[3]
DEMO_DB_PATH = ROOT_DIR / "data" / "demo_db" / "industrial_demo.db"

router = APIRouter()


class MachineControlRequest(BaseModel):
    machine_id: str
    action: str = "SET_CUSTOM"
    command_text: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = None
    execution_mode: Optional[str] = "POLICY_GUARDED"


class MachineryCopilotRequest(BaseModel):
    prompt: str
    focused_asset_id: Optional[str] = None
    plant_states: Optional[Dict[str, Any]] = None
    asset_meta: Optional[Dict[str, Any]] = None
    model: Optional[str] = None
    execution_mode: Optional[str] = "POLICY_GUARDED"
    history: Optional[List[Dict[str, str]]] = None


class WorkflowLaunchRequest(BaseModel):
    name: str
    steps: List[Dict[str, Any]]


def create_factory_router(get_auth_user: Callable[[Request], Optional[Dict[str, Any]]]) -> APIRouter:
    """Bind auth resolver and return Smart Microfactory APIRouter."""
    r = APIRouter()

    @r.get("/api/llm/models")
    def get_local_llm_models():
        models = list_ollama_models()
        return {
            "default_model": select_default_model(),
            "models": models,
        }

    @r.get("/api/machinery/status")
    def get_machinery_status(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        snap = get_all_machines_snapshot()
        return {
            **snap,
            "user_role": user["role"],
            "policy_mode": "DEFAULT-DENY / AGENTIC-TOOLS",
            "ollama_models": list_ollama_models(),
            "default_model": select_default_model(),
        }

    @r.post("/api/machinery/control")
    def control_machinery(req: MachineControlRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})

        role = str(user.get("role", "GRADE_1")).upper()
        hierarchy = {"GRADE_1": 1, "GRADE_2": 2, "GRADE_3": 3, "ADMIN": 4}
        rank = hierarchy.get(role, 1)
        mid = resolve_machine_id(req.machine_id) or req.machine_id
        machine = get_machine(mid)
        if not machine:
            return JSONResponse(status_code=404, content={"error": f"Machine '{req.machine_id}' not found."})

        act = req.action.upper()
        free_lab = (req.execution_mode or "").upper() == "AUTONOMOUS_FREE" and rank >= 3

        if not free_lab:
            if mid == "UTILITY_GRID_01" and act in ("STOP", "EMERGENCY_SHUTDOWN", "TRIP") and rank < 3:
                reason = f"Role '{role}' lacks Grade 3/Admin clearance to cut Facility Chiller & 400V Microgrid ({mid})."
                AUDIT.log_event("MACHINERY_COMMAND_BLOCKED", f"machinery_{act.lower()}", "BLOCKED", user["user_id"], role, resource=f"machinery:{mid}", decision="DENY", details={"reason": reason})
                return JSONResponse(status_code=403, content={"success": False, "decision": "DENY", "message": f"🚨 SOVEREIGN POLICY BLOCKED: {reason}", "reason": reason, "machine": machine})
            if act in ("STOP", "EMERGENCY_SHUTDOWN"):
                req_rank = hierarchy.get(machine.get("emergency_stop_role", "GRADE_1"), 1)
                if rank < req_rank:
                    reason = f"Clearance {role} insufficient to halt {machine['name']} (requires {machine.get('emergency_stop_role')})."
                    AUDIT.log_event("MACHINERY_COMMAND_BLOCKED", f"machinery_{act.lower()}", "BLOCKED", user["user_id"], role, resource=f"machinery:{mid}", decision="DENY", details={"reason": reason})
                    return JSONResponse(status_code=403, content={"success": False, "decision": "DENY", "message": f"🚨 SOVEREIGN POLICY BLOCKED: {reason}", "reason": reason, "machine": machine})

        ok, msg, updated = apply_machine_command(mid, act, req.parameters, bypass_limits=free_lab)
        if not ok:
            AUDIT.log_event("MACHINERY_LIMIT_BLOCKED", f"machinery_{act.lower()}", "BLOCKED", user["user_id"], role, resource=f"machinery:{mid}", decision="DENY", details={"reason": msg})
            return JSONResponse(status_code=403, content={"success": False, "decision": "DENY", "message": f"🚨 SAFETY ENVELOPE BLOCKED: {msg}", "reason": msg, "machine": updated or machine})

        AUDIT.log_event(
            event_type="MACHINERY_COMMAND_EXECUTED",
            action=f"machinery_{act.lower()}",
            status="SUCCESS",
            user_id=user["user_id"],
            role=role,
            resource=f"machinery:{mid}",
            decision="ALLOW",
            details={"command": req.command_text or act, "parameters": req.parameters or {}, "status": updated.get("status")},
        )
        return {
            "success": True,
            "decision": "ALLOW",
            "message": f"✅ ACTUATOR: {msg}",
            "machine": updated,
            "updated_states": {mid: updated},
        }

    @r.post("/api/machinery/copilot")
    def plant_ai_copilot(req: MachineryCopilotRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return run_system_agent(
            prompt=req.prompt,
            user=user,
            db_path=DEMO_DB_PATH,
            model_name=req.model,
            execution_mode=req.execution_mode or "POLICY_GUARDED",
            focused_machine_id=req.focused_asset_id,
            history=req.history,
        )

    @r.post("/api/machinery/workflow")
    def launch_factory_workflow(req: WorkflowLaunchRequest, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return start_production_workflow(req.name, req.steps)

    @r.post("/api/machinery/workflow/cancel")
    def stop_factory_workflow(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        return cancel_production_workflow()

    @r.get("/api/machinery/diagnostics/{machine_id}")
    def get_machine_diagnostics(machine_id: str, request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        mid = resolve_machine_id(machine_id) or machine_id
        machine = get_machine(mid)
        if not machine:
            return JSONResponse(status_code=404, content={"error": f"Machine '{machine_id}' not found."})

        rpm = float(machine.get("rpm", 0) or 0)
        vib = float(machine.get("vibration_mms", 0.5) or 0.5)
        temp = float(machine.get("temperature_c", 28.0) or 28.0)
        zone = "ZONE_A_EXCELLENT" if vib < 1.4 else "ZONE_B_GOOD" if vib < 2.8 else "ZONE_C_ALERT" if vib < 4.5 else "ZONE_D_TRIP"
        f_hz = round(max(1.0, rpm / 60.0), 1)
        health = max(20.0, round(100.0 - (vib * 6.5) - max(0.0, temp - 70.0) * 0.7, 1))
        return {
            "machine_id": mid,
            "name": machine["name"],
            "unit": machine["unit"],
            "operational_status": machine["status"],
            "health_index": health,
            "health_score": health,
            "iso_zone": zone,
            "vibration_rms": vib,
            "remaining_useful_life_hours": int(health * 120),
            "fft_peaks": [
                {"order": "1X Fundamental", "freq_hz": f_hz, "amplitude_mms": round(vib * 0.65, 2)},
                {"order": "2X Alignment Harmonic", "freq_hz": round(f_hz * 2, 1), "amplitude_mms": round(vib * 0.22, 2)},
                {"order": "BPFO Spindle Bearing", "freq_hz": round(f_hz * 5.4, 1), "amplitude_mms": round(vib * 0.08, 2)},
            ],
        }

    @r.get("/api/machinery/trip-replay/{machine_id}")
    def get_machine_trip_replay(machine_id: str):
        mid = resolve_machine_id(machine_id) or machine_id
        machine = get_machine(mid) or next(iter(SIMULATED_MACHINERY.values()))
        rpm = int(machine.get("rpm", 1200) or 1200)
        temp = float(machine.get("temperature_c", 42.0) or 42.0)
        return {
            "machine_id": mid,
            "machine_name": machine["name"],
            "trip_cause": f"ISO-10218 Torque / Thermal Spike Guard on {machine['tag']}",
            "resolution_action": "Verify axis home offsets, coolant flowrate, and servo brake engagement",
            "recorded_frames": [
                {"t_offset_sec": -3.0, "rpm": rpm, "vibration_mms": 0.9, "casing_temp": round(temp - 2.0, 1), "event": "Nominal Autonomous Cycle"},
                {"t_offset_sec": -2.0, "rpm": rpm, "vibration_mms": 2.4, "casing_temp": round(temp + 3.0, 1), "event": "Cutting Load Spike Detected"},
                {"t_offset_sec": -1.0, "rpm": int(rpm * 0.6), "vibration_mms": 4.2, "casing_temp": round(temp + 7.5, 1), "event": "SIL-3 INTERLOCK TRIP INITIATED"},
                {"t_offset_sec": 0.0, "rpm": 0, "vibration_mms": 0.1, "casing_temp": round(temp + 1.0, 1), "event": "Servos Safe-Torque-Off Engaged"},
            ],
        }

    @r.post("/api/machinery/work-order/create")
    def create_maintenance_work_order(req: Dict[str, Any], request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        import sqlite3
        raw_mid = str(req.get("machine_id", "CNC_MILL_01"))
        mid = resolve_machine_id(raw_mid) or "CNC_MILL_01"
        machine = get_machine(mid) or next(iter(SIMULATED_MACHINERY.values()))
        prio = str(req.get("priority", "HIGH")).upper()
        wo_id = f"WO-{mid[:4]}-{uuid.uuid4().hex[:6].upper()}"
        desc = req.get("description") or f"Preventative servo & spindle inspection on {machine['name']}."
        with sqlite3.connect(DEMO_DB_PATH) as conn:
            c = conn.cursor()
            c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='work_orders'")
            if c.fetchone():
                c.execute(
                    "INSERT INTO work_orders (order_number, equipment_tag, priority, status, description, created_at) VALUES (?, ?, ?, ?, ?, datetime('now'))",
                    (wo_id, mid, prio, "OPEN", desc),
                )
                conn.commit()
        AUDIT.log_event("CMMS_WORK_ORDER_CREATED", "create_work_order", "SUCCESS", user["user_id"], user["role"], resource=f"cmms:{wo_id}", decision="ALLOW", details={"machine_id": mid, "priority": prio})
        return {
            "success": True,
            "work_order_id": wo_id,
            "equipment_id": mid,
            "equipment_name": machine["name"],
            "priority": prio,
            "status": "DISPATCHED_TO_CREW",
            "description": desc,
            "assigned_crew": "Robotics & Mechatronics Response Cell A",
            "estimated_downtime_hours": 2.5,
            "required_spare_parts": ["HSK-A63 Spindle Drawbar", "Harmonic Drive Flexspline", "Optical Encoder Scale"],
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    @r.get("/api/machinery/fleet-overview")
    def get_fleet_overview():
        snap = get_all_machines_snapshot()
        units = list(snap["plant_states"].values())
        return {
            "fleet_total_assets": len(units),
            "assets_active": sum(1 for u in units if u["status"] == "RUNNING"),
            "fleet_total_kw": round(sum(float(u.get("power_kw", 0.0)) for u in units), 1),
            "overall_health_pct": round(sum(float(u.get("health_index", 95.0)) for u in units) / max(1, len(units)), 1),
            "units": units,
        }

    @r.post("/api/machinery/emergency-fleet-trip")
    def emergency_fleet_trip(request: Request):
        user = get_auth_user(request)
        if not user:
            return JSONResponse(status_code=401, content={"error": "Unauthorized session."})
        role = str(user.get("role", "GRADE_1")).upper()
        if role not in ("GRADE_3", "ADMIN"):
            return JSONResponse(status_code=403, content={"success": False, "message": f"🚨 SOVEREIGN POLICY BLOCKED: Role {role} cannot trigger Cell-Wide E-Stop."})
        cancel_production_workflow()
        for mid in list(SIMULATED_MACHINERY.keys()):
            apply_machine_command(mid, "EMERGENCY_SHUTDOWN", {}, bypass_limits=True)
        return {"success": True, "message": f"🚨 CELL E-STOP EXECUTED across {len(SIMULATED_MACHINERY)} machines."}

    @r.get("/api/machinery/reports/export")
    def export_compliance_report():
        snap = get_all_machines_snapshot()
        return {
            "dossier_title": "Sovereign Smart Microfactory Autonomous Agent Dossier",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "facility": "Industry 4.0 Robotic CNC & Assembly Cell",
            "machinery_status": snap["machinery"],
        }

    return r

