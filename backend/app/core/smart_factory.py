"""Smart Robotic Microfactory Digital Twin & Physics State Engine.

Replaces the legacy oil-refinery catalog with an 8-station Industry 4.0
programmable manufacturing cell engineered for real local LLM tool-calling,
kinematic control, multi-step production workflows, and live 3D simulation.
"""

from __future__ import annotations

import copy
import math
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# Waypoints & Named Kinematic Poses
# ---------------------------------------------------------------------------

FLOOR_WAYPOINTS: Dict[str, Tuple[float, float]] = {
    "ASRS_DOCK": (-10.8, -2.0),
    "INFEED_CONV": (-5.2, 4.4),
    "CNC_LOAD": (-1.6, -1.5),
    "ROBOT_CELL": (-0.6, 1.8),
    "LASER_BAY": (4.8, -1.5),
    "PACK_DOCK": (9.8, 3.6),
    "CHARGER": (-11.6, 5.8),
}

ROBOT_POSES: Dict[str, Dict[str, Any]] = {
    "HOME": {"joint_base_deg": 85.0, "joint_shoulder_deg": -14.0, "joint_elbow_deg": 36.0, "joint_wrist_deg": 0.0, "gripper_open": True},
    "PICK_CONV": {"joint_base_deg": -148.0, "joint_shoulder_deg": 34.0, "joint_elbow_deg": 38.0, "joint_wrist_deg": -18.0, "gripper_open": False},
    "PICK_AMR": {"joint_base_deg": 107.0, "joint_shoulder_deg": 36.0, "joint_elbow_deg": 34.0, "joint_wrist_deg": -12.0, "gripper_open": False},
    "LOAD_CNC": {"joint_base_deg": 85.0, "joint_shoulder_deg": 42.0, "joint_elbow_deg": 24.0, "joint_wrist_deg": -8.0, "gripper_open": True},
    "UNLOAD_CNC": {"joint_base_deg": 85.0, "joint_shoulder_deg": 42.0, "joint_elbow_deg": 24.0, "joint_wrist_deg": -8.0, "gripper_open": False},
    "LOAD_LASER": {"joint_base_deg": 41.0, "joint_shoulder_deg": 38.0, "joint_elbow_deg": 32.0, "joint_wrist_deg": -10.0, "gripper_open": True},
    "PLACE_PACK": {"joint_base_deg": -8.0, "joint_shoulder_deg": 34.0, "joint_elbow_deg": 40.0, "joint_wrist_deg": -14.0, "gripper_open": True},
}

AMR_PATROL_ROUTE: List[str] = ["ASRS_DOCK", "CNC_LOAD", "LASER_BAY", "PACK_DOCK", "INFEED_CONV"]

ASRS_BAY_COORDS: Dict[str, Tuple[int, int]] = {
    f"{row}{col}": (r_idx, c_idx)
    for r_idx, row in enumerate(["A", "B", "C"])
    for c_idx, col in enumerate([1, 2, 3])
}


def _initial_machines() -> Dict[str, Dict[str, Any]]:
    return {
        "ASRS_RACK_01": {
            "id": "ASRS_RACK_01",
            "tag": "ASRS-01",
            "name": "Automated Vertical Storage & Retrieval Twin-Mast (Bay A1-C3)",
            "unit": "Zone 1 · Smart Inventory Mezzanine",
            "kind": "asrs",
            "status": "RUNNING",
            "rpm": 420,
            "temperature_c": 29.5,
            "pressure_bar": 6.2,
            "vibration_mms": 0.45,
            "flow_rate_m3h": 0.0,
            "power_kw": 3.8,
            "health_index": 98.4,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "active_bay": "A1",
            "elevator_y": 1.2,
            "shuttle_ext": 0.0,
            "shuttle_timer": 0.0,
            "auto_cycle": True,
            "holding_item": None,
            "inventory": {
                "A1": {"item": "Aluminum 6061 Billet", "qty": 8},
                "A2": {"item": "Titanium Ti-6Al-4V Blank", "qty": 4},
                "A3": {"item": "Copper Thermal Heatsink", "qty": 6},
                "B1": {"item": "4140 Alloy Shaft Stock", "qty": 5},
                "B2": {"item": "Aerospace Pump Flange", "qty": 3},
                "B3": {"item": "EV Busbar Extrusion", "qty": 7},
                "C1": {"item": "Machined Valve Housing", "qty": 2},
                "C2": {"item": "Carbide Tool Cartridge", "qty": 4},
                "C3": {"item": "Empty Dispatch Tote", "qty": 6},
            },
            "risk_level": "LOW",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_1",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "AMR_SHUTTLE_01": {
            "id": "AMR_SHUTTLE_01",
            "tag": "AMR-01",
            "name": "Autonomous Mobile LiDAR Material Shuttle",
            "unit": "Zone 2 · Shopfloor AGV Fleet",
            "kind": "amr",
            "status": "RUNNING",
            "rpm": 320,
            "temperature_c": 34.2,
            "pressure_bar": 1.0,
            "vibration_mms": 0.62,
            "flow_rate_m3h": 0.0,
            "power_kw": 1.4,
            "health_index": 96.8,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "pos_x": -10.8,
            "pos_z": -2.0,
            "target_x": -1.6,
            "target_z": -1.5,
            "waypoint_name": "CNC_LOAD",
            "auto_patrol": True,
            "patrol_idx": 1,
            "patrol_pause": 0.0,
            "heading_deg": 90.0,
            "speed_mps": 1.8,
            "battery_pct": 91.5,
            "carrying_part": "Aluminum 6061 Billet",
            "risk_level": "LOW",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_1",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "INFEED_CONV_01": {
            "id": "INFEED_CONV_01",
            "tag": "CONV-01",
            "name": "Smart Indexed Conveyor & Optical Vision QC Gate",
            "unit": "Zone 2 · Vision Inspection Line",
            "kind": "conveyor",
            "status": "RUNNING",
            "rpm": 640,
            "temperature_c": 31.8,
            "pressure_bar": 5.5,
            "vibration_mms": 0.71,
            "flow_rate_m3h": 85.0,
            "power_kw": 2.1,
            "health_index": 97.2,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "belt_speed_mps": 0.85,
            "diverter_mode": "AUTO",
            "active_part": "Aluminum 6061 Billet",
            "part_progress": 0.2,
            "parts_inspected": 42,
            "defects_rejected": 1,
            "vision_confidence": 99.4,
            "laser_scan_active": True,
            "risk_level": "LOW",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_1",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "ROBOT_ARM_01": {
            "id": "ROBOT_ARM_01",
            "tag": "ARM-01",
            "name": "6-DOF Articulated Servo Pick-&-Place Manipulator",
            "unit": "Zone 3 · Robotic Workcell Core",
            "kind": "robot_arm",
            "status": "RUNNING",
            "rpm": 540,
            "temperature_c": 38.4,
            "pressure_bar": 6.0,
            "vibration_mms": 0.55,
            "flow_rate_m3h": 0.0,
            "power_kw": 4.2,
            "health_index": 95.9,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "pose_name": "AUTO_TEND",
            "joint_base_deg": 85.0,
            "joint_shoulder_deg": -14.0,
            "joint_elbow_deg": 36.0,
            "joint_wrist_deg": 0.0,
            "gripper_open": True,
            "holding_part": None,
            "cycle_count": 128,
            "risk_level": "MEDIUM",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_2",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "CNC_MILL_01": {
            "id": "CNC_MILL_01",
            "tag": "CNC-01",
            "name": "5-Axis High-Speed CNC Machining Center",
            "unit": "Zone 4 · Precision Subtraction Cell",
            "kind": "cnc",
            "status": "RUNNING",
            "rpm": 8400,
            "spindle_rpm": 8400,
            "feed_rate_mm_min": 2400,
            "temperature_c": 54.6,
            "pressure_bar": 14.5,
            "vibration_mms": 1.65,
            "flow_rate_m3h": 42.0,
            "power_kw": 16.4,
            "health_index": 93.1,
            "iso_severity_zone": "CLASS_B_GOOD",
            "axis_x": 0.0,
            "axis_y": 0.0,
            "axis_z": 120.0,
            "door_open": False,
            "coolant_active": True,
            "loaded_part": "Aluminum 6061 Billet",
            "active_program": "OP10_HOUSING_POCKET.NC",
            "job_progress_pct": 35.0,
            "tool_wear_pct": 14.2,
            "cutting_force_n": 310.0,
            "risk_level": "HIGH",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_2",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "LASER_CELL_01": {
            "id": "LASER_CELL_01",
            "tag": "LSR-01",
            "name": "4kW Fiber-Laser Welding & Surface Engraving Gantry",
            "unit": "Zone 5 · Laser Joining & Metrology",
            "kind": "laser",
            "status": "RUNNING",
            "rpm": 45,
            "chuck_rpm": 45,
            "laser_power_w": 1850,
            "temperature_c": 62.0,
            "pressure_bar": 4.2,
            "vibration_mms": 0.38,
            "flow_rate_m3h": 180.0,
            "power_kw": 9.5,
            "health_index": 94.7,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "gantry_x": 0.0,
            "gantry_y": 0.0,
            "fume_extractor_on": True,
            "loaded_part": "Copper Thermal Heatsink",
            "seam_progress_pct": 52.0,
            "risk_level": "HIGH",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_2",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "PACK_GANTRY_01": {
            "id": "PACK_GANTRY_01",
            "tag": "PCK-01",
            "name": "4-Post Vacuum Palletizer & Outfeed Crate Gantry",
            "unit": "Zone 6 · Packaging & Dispatch Bay",
            "kind": "palletizer",
            "status": "RUNNING",
            "rpm": 380,
            "temperature_c": 30.4,
            "pressure_bar": 6.0,
            "vibration_mms": 0.52,
            "flow_rate_m3h": 0.0,
            "power_kw": 2.9,
            "health_index": 97.6,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "pallet_count": 4,
            "cycle_rate_ppm": 12,
            "gantry_x": 0.0,
            "gantry_y": 0.4,
            "gantry_z": 0.0,
            "vacuum_kpa": -68.0,
            "loaded_part": "Finished Pump Housing",
            "risk_level": "LOW",
            "min_clearance": "GRADE_1",
            "emergency_stop_role": "GRADE_1",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
        "UTILITY_GRID_01": {
            "id": "UTILITY_GRID_01",
            "tag": "PWR-01",
            "name": "Smart Chiller, Coolant Loop & 400V Microgrid Pack",
            "unit": "Zone 6 · Plant Utilities & Thermal Loop",
            "kind": "utility",
            "status": "RUNNING",
            "rpm": 1480,
            "chiller_rpm": 1480,
            "temperature_c": 21.4,
            "coolant_temp_c": 21.4,
            "pressure_bar": 4.8,
            "vibration_mms": 0.92,
            "flow_rate_m3h": 145.0,
            "coolant_flow_lpm": 145.0,
            "power_kw": 4.8,
            "total_facility_kw": 45.1,
            "health_index": 98.0,
            "iso_severity_zone": "CLASS_A_EXCELLENT",
            "grid_mode": "GRID_SYNC",
            "battery_soc_pct": 88.0,
            "risk_level": "CRITICAL",
            "min_clearance": "GRADE_2",
            "emergency_stop_role": "GRADE_3",
            "required_permission": "EQUIPMENT_OVERRIDE_SIM",
        },
    }


SIMULATED_MACHINERY: Dict[str, Dict[str, Any]] = _initial_machines()
FACTORY_LOCK = threading.RLock()

WORKFLOW_STATE: Dict[str, Any] = {
    "workflow_id": None,
    "name": None,
    "status": "IDLE",  # IDLE, RUNNING, COMPLETED, FAILED, CANCELLED
    "current_step_idx": 0,
    "total_steps": 0,
    "steps": [],
    "step_logs": [],
    "started_at": None,
    "updated_at": None,
}
_WORKFLOW_CANCEL = threading.Event()
_SIM_THREAD_STARTED = False


def get_machine(machine_id: str) -> Optional[Dict[str, Any]]:
    with FACTORY_LOCK:
        return SIMULATED_MACHINERY.get(machine_id)


def get_all_machines_snapshot() -> Dict[str, Any]:
    with FACTORY_LOCK:
        return {
            "machinery": [copy.deepcopy(v) for v in SIMULATED_MACHINERY.values()],
            "plant_states": {k: copy.deepcopy(v) for k, v in SIMULATED_MACHINERY.items()},
            "active_workflow": copy.deepcopy(WORKFLOW_STATE),
        }


def resolve_machine_id(raw: str) -> Optional[str]:
    """Resolve exact ID, tag (CNC-01), or loose partial name into a machine ID."""
    if not raw:
        return None
    key = raw.strip().upper().replace(" ", "_")
    if key in SIMULATED_MACHINERY:
        return key
    for mid, m in SIMULATED_MACHINERY.items():
        if key == m["tag"].upper() or key == m["tag"].upper().replace("-", "_"):
            return mid
    lower = raw.lower()
    aliases = {
        "asrs": "ASRS_RACK_01", "rack": "ASRS_RACK_01", "storage": "ASRS_RACK_01", "inventory": "ASRS_RACK_01",
        "amr": "AMR_SHUTTLE_01", "agv": "AMR_SHUTTLE_01", "shuttle": "AMR_SHUTTLE_01", "rover": "AMR_SHUTTLE_01",
        "conveyor": "INFEED_CONV_01", "belt": "INFEED_CONV_01", "vision": "INFEED_CONV_01", "qc": "INFEED_CONV_01",
        "robot": "ROBOT_ARM_01", "arm": "ROBOT_ARM_01", "gripper": "ROBOT_ARM_01", "manipulator": "ROBOT_ARM_01",
        "cnc": "CNC_MILL_01", "mill": "CNC_MILL_01", "spindle": "CNC_MILL_01",
        "laser": "LASER_CELL_01", "weld": "LASER_CELL_01", "engrave": "LASER_CELL_01",
        "pack": "PACK_GANTRY_01", "pallet": "PACK_GANTRY_01", "crate": "PACK_GANTRY_01", "gantry": "PACK_GANTRY_01",
        "chiller": "UTILITY_GRID_01", "grid": "UTILITY_GRID_01", "power": "UTILITY_GRID_01", "utility": "UTILITY_GRID_01", "coolant": "UTILITY_GRID_01",
    }
    for k, mid in aliases.items():
        if k in lower:
            return mid
    return None


def _recompute_power_and_thermal(m: Dict[str, Any]) -> None:
    kind = m["kind"]
    status = m["status"]
    if status in ("STOPPED", "TRIPPED"):
        m["power_kw"] = 0.2 if status == "STOPPED" else 0.0
        return

    if kind == "cnc":
        sp = float(m.get("spindle_rpm", m.get("rpm", 0)))
        m["rpm"] = int(sp)
        m["power_kw"] = round(1.8 + (sp / 18000.0) * 24.0, 2)
        m["vibration_mms"] = round(0.4 + (sp / 18000.0) * 2.9, 2)
        m["cutting_force_n"] = round(60.0 + (float(m.get("feed_rate_mm_min", 1500)) / 6000.0) * 620.0, 1) if sp > 0 else 0.0
    elif kind == "laser":
        lp = float(m.get("laser_power_w", 0))
        m["rpm"] = int(m.get("chuck_rpm", m.get("rpm", 0)))
        m["power_kw"] = round(1.2 + (lp / 1000.0) * 4.6, 2)
    elif kind == "robot_arm":
        m["power_kw"] = round(1.1 + (float(m.get("rpm", 400)) / 1000.0) * 4.5, 2)
    elif kind == "amr":
        spd = float(m.get("speed_mps", 1.5))
        dist = math.hypot(float(m.get("target_x", 0)) - float(m.get("pos_x", 0)), float(m.get("target_z", 0)) - float(m.get("pos_z", 0)))
        m["power_kw"] = round(0.6 + spd * 0.9 if dist > 0.1 else 0.35, 2)
    elif kind == "conveyor":
        bs = float(m.get("belt_speed_mps", 0.8))
        m["rpm"] = int(bs * 750)
        m["power_kw"] = round(0.5 + bs * 1.9, 2)
    elif kind == "asrs":
        m["power_kw"] = round(0.8 + (float(m.get("rpm", 400)) / 800.0) * 4.2, 2)
    elif kind == "palletizer":
        rate = float(m.get("cycle_rate_ppm", 10))
        m["rpm"] = int(rate * 32)
        m["power_kw"] = round(0.7 + (rate / 24.0) * 4.4, 2)
    elif kind == "utility":
        cr = float(m.get("chiller_rpm", m.get("rpm", 1200)))
        m["rpm"] = int(cr)
        m["coolant_flow_lpm"] = round((cr / 1500.0) * 145.0, 1)
        m["flow_rate_m3h"] = m["coolant_flow_lpm"]
        m["power_kw"] = round(1.0 + (cr / 3600.0) * 9.0, 2)


def validate_physical_limits(m: Dict[str, Any], params: Dict[str, Any]) -> Optional[str]:
    """Return safety violation string if parameters exceed safe physical equipment envelope."""
    kind = m["kind"]
    if kind == "cnc":
        sp = params.get("spindle_rpm", params.get("rpm"))
        if isinstance(sp, (int, float)) and (sp < 0 or sp > 24000):
            return f"CNC spindle speed {sp} RPM exceeds 24,000 RPM ceramic bearing ceiling."
        t = params.get("temperature_c")
        if isinstance(t, (int, float)) and t > 140.0:
            return f"CNC spindle temperature {t}°C exceeds thermal shutdown limit (140°C)."
    elif kind == "laser":
        lp = params.get("laser_power_w")
        if isinstance(lp, (int, float)) and (lp < 0 or lp > 6000):
            return f"Fiber laser power {lp}W exceeds 6,000W optical resonator ceiling."
    elif kind == "robot_arm":
        for j, (lo, hi) in [
            ("joint_base_deg", (-180, 180)),
            ("joint_shoulder_deg", (-75, 95)),
            ("joint_elbow_deg", (-120, 120)),
            ("joint_wrist_deg", (-180, 180)),
        ]:
            val = params.get(j)
            if isinstance(val, (int, float)) and (val < lo or val > hi):
                return f"Robot joint {j}={val}° outside hardware mechanical stop [{lo}°, {hi}°]."
    elif kind == "amr":
        tx, tz = params.get("target_x", params.get("pos_x")), params.get("target_z", params.get("pos_z"))
        if isinstance(tx, (int, float)) and (tx < -16.0 or tx > 16.0):
            return f"AMR X coordinate {tx}m is outside factory floor perimeter [-16, 16]."
        if isinstance(tz, (int, float)) and (tz < -10.5 or tz > 10.5):
            return f"AMR Z coordinate {tz}m is outside factory floor perimeter [-10.5, 10.5]."
    return None


def apply_machine_command(
    machine_id: str,
    action: str = "SET_CUSTOM",
    params: Optional[Dict[str, Any]] = None,
    bypass_limits: bool = False,
) -> Tuple[bool, str, Dict[str, Any]]:
    """Apply either standard action or free-form kinematic/process parameters to a machine."""
    mid = resolve_machine_id(machine_id) or machine_id
    with FACTORY_LOCK:
        m = SIMULATED_MACHINERY.get(mid)
        if not m:
            return False, f"Unknown machine '{machine_id}'. Available: {', '.join(SIMULATED_MACHINERY.keys())}", {}

        act = (action or "SET_CUSTOM").upper()
        p = dict(params or {})

        if not bypass_limits:
            err = validate_physical_limits(m, p)
            if err:
                return False, err, copy.deepcopy(m)

        # Standard convenience actions
        if act in ("STOP", "EMERGENCY_SHUTDOWN", "TRIP"):
            m["status"] = "TRIPPED" if act == "TRIP" else "STOPPED"
            m["rpm"] = 0
            if m["kind"] == "cnc":
                m["spindle_rpm"] = 0
                m["feed_rate_mm_min"] = 0
            elif m["kind"] == "laser":
                m["laser_power_w"] = 0
                m["chuck_rpm"] = 0
            elif m["kind"] == "conveyor":
                m["belt_speed_mps"] = 0.0
            elif m["kind"] == "palletizer":
                m["cycle_rate_ppm"] = 0
            elif m["kind"] == "utility":
                m["chiller_rpm"] = 0
        elif act == "START":
            m["status"] = "RUNNING"
            if m["kind"] == "cnc":
                m["spindle_rpm"] = p.get("spindle_rpm", m.get("spindle_rpm") or 8400)
                m["door_open"] = p.get("door_open", False)
            elif m["kind"] == "laser":
                m["laser_power_w"] = p.get("laser_power_w", m.get("laser_power_w") or 1850)
                m["chuck_rpm"] = p.get("chuck_rpm", m.get("chuck_rpm") or 45)
            elif m["kind"] == "conveyor":
                m["belt_speed_mps"] = p.get("belt_speed_mps", m.get("belt_speed_mps") or 0.9)
            elif m["kind"] == "palletizer":
                m["cycle_rate_ppm"] = p.get("cycle_rate_ppm", m.get("cycle_rate_ppm") or 12)
            elif m["kind"] == "utility":
                m["chiller_rpm"] = p.get("chiller_rpm", m.get("chiller_rpm") or 1480)
            elif m.get("rpm", 0) == 0:
                m["rpm"] = 480
        elif act == "THROTTLE":
            m["status"] = "THROTTLED"
            if m["kind"] == "cnc":
                m["spindle_rpm"] = max(1200, int((m.get("spindle_rpm") or 6000) * 0.55))
            elif m["kind"] == "laser":
                m["laser_power_w"] = max(400, int((m.get("laser_power_w") or 1800) * 0.55))
            elif m["kind"] == "conveyor":
                m["belt_speed_mps"] = round(max(0.25, float(m.get("belt_speed_mps", 0.85)) * 0.5), 2)
            else:
                m["rpm"] = max(120, int((m.get("rpm") or 500) * 0.55))
        elif act == "BOOST":
            m["status"] = "RUNNING"
            if m["kind"] == "cnc":
                m["spindle_rpm"] = min(20000, int((m.get("spindle_rpm") or 8000) * 1.35))
            elif m["kind"] == "laser":
                m["laser_power_w"] = min(5000, int((m.get("laser_power_w") or 1800) * 1.35))
            elif m["kind"] == "conveyor":
                m["belt_speed_mps"] = round(min(2.4, float(m.get("belt_speed_mps", 0.85)) * 1.5), 2)
            elif m["kind"] == "utility":
                m["chiller_rpm"] = min(3200, int((m.get("chiller_rpm") or 1480) * 1.4))
            else:
                m["rpm"] = min(6000, max(300, int((m.get("rpm") or 400) * 1.4)))
        elif act in ("COOLING_FLUSH", "COOL"):
            if m["kind"] == "cnc":
                m["coolant_active"] = True
            elif m["kind"] == "utility":
                m["chiller_rpm"] = max(2400, int(m.get("chiller_rpm", 1480)))
            m["temperature_c"] = round(max(22.0, float(m.get("temperature_c", 40.0)) - 12.0), 1)
        elif act == "HOME":
            m["status"] = "RUNNING"
            if m["kind"] == "robot_arm":
                p.update(ROBOT_POSES["HOME"])
                p["pose_name"] = "HOME"
            elif m["kind"] == "amr":
                tx, tz = FLOOR_WAYPOINTS["CHARGER"]
                p.update({"target_x": tx, "target_z": tz, "waypoint_name": "CHARGER", "auto_patrol": False})
            elif m["kind"] == "cnc":
                p.update({"axis_x": 0.0, "axis_y": 0.0, "axis_z": 160.0, "spindle_rpm": 0})
            elif m["kind"] == "laser":
                p.update({"gantry_x": 0.0, "gantry_y": 0.0, "laser_power_w": 0})

        # Special domain helpers inside free-form params
        if m["kind"] == "amr":
            wp = p.get("waypoint_name") or p.get("waypoint")
            if isinstance(wp, str) and wp.upper().replace(" ", "_") in FLOOR_WAYPOINTS:
                key = wp.upper().replace(" ", "_")
                tx, tz = FLOOR_WAYPOINTS[key]
                m["target_x"], m["target_z"], m["waypoint_name"] = tx, tz, key
                m["auto_patrol"] = False
                m["status"] = "RUNNING"
            elif any(k in p for k in ("target_x", "target_z", "pos_x", "pos_z")):
                m["auto_patrol"] = False
                if "waypoint_name" not in p:
                    m["waypoint_name"] = "CUSTOM"

        if m["kind"] == "robot_arm":
            pose = p.get("pose_name") or p.get("pose")
            if isinstance(pose, str) and pose.upper().replace(" ", "_") in ROBOT_POSES:
                key = pose.upper().replace(" ", "_")
                m.update(ROBOT_POSES[key])
                m["pose_name"] = key
                m["status"] = "RUNNING"
                m["cycle_count"] = int(m.get("cycle_count", 0)) + 1
            elif any(k in p for k in ("joint_base_deg", "joint_shoulder_deg", "joint_elbow_deg", "joint_wrist_deg")):
                if "pose_name" not in p:
                    m["pose_name"] = "CUSTOM"

        if m["kind"] == "asrs":
            bay = p.get("target_bay") or p.get("bay")
            if isinstance(bay, str) and bay.upper() in ASRS_BAY_COORDS:
                bkey = bay.upper()
                r_idx, c_idx = ASRS_BAY_COORDS[bkey]
                m["active_bay"] = bkey
                m["elevator_y"] = round(0.7 + r_idx * 1.25, 2)
                m["shuttle_ext"] = 0.9
                m["shuttle_timer"] = 1.4
                m["auto_cycle"] = False
                shuttle_act = str(p.get("shuttle_action", "")).upper()
                slot = m["inventory"].get(bkey)
                if shuttle_act == "PICK" and slot and slot.get("qty", 0) > 0:
                    slot["qty"] -= 1
                    m["holding_item"] = slot["item"]
                elif shuttle_act == "STORE" and m.get("holding_item"):
                    if slot:
                        slot["qty"] += 1
                    m["holding_item"] = None

        if m["kind"] == "palletizer":
            if p.pop("add_crate", False):
                m["pallet_count"] = min(12, int(m.get("pallet_count", 0)) + 1)
            if p.pop("clear_pallet", False):
                m["pallet_count"] = 0

        # Apply any arbitrary continuous/custom parameters provided by the LLM
        ignored = {"waypoint", "pose", "bay", "shuttle_action"}
        for k, v in p.items():
            if k in ignored:
                continue
            if k == "status" and isinstance(v, str):
                m["status"] = v.upper()
            elif k in m or k in ("spindle_rpm", "laser_power_w", "job_progress_pct", "seam_progress_pct", "active_program", "loaded_part", "holding_part", "carrying_part", "diverter_mode", "grid_mode"):
                m[k] = v

        # Auto-wake if active velocity/power params were applied without STOP
        if act == "SET_CUSTOM" and "status" not in p:
            if any(k in p for k in ("spindle_rpm", "laser_power_w", "target_x", "target_z", "joint_base_deg", "belt_speed_mps", "chiller_rpm", "active_bay", "cycle_rate_ppm")):
                m["status"] = "RUNNING"

        _recompute_power_and_thermal(m)
        return True, f"{m['tag']} ({m['id']}) updated cleanly.", copy.deepcopy(m)


def transfer_workpiece(from_machine: str, to_machine: str, item_name: Optional[str] = None) -> Tuple[bool, str, Dict[str, Any]]:
    """Physically hand off a manufactured workpiece between two factory stations."""
    src_id = resolve_machine_id(from_machine) or from_machine
    dst_id = resolve_machine_id(to_machine) or to_machine
    with FACTORY_LOCK:
        src = SIMULATED_MACHINERY.get(src_id)
        dst = SIMULATED_MACHINERY.get(dst_id)
        if not src or not dst:
            return False, f"Invalid transfer endpoints: {from_machine} -> {to_machine}", {}

        part = item_name
        for field in ("holding_item", "carrying_part", "holding_part", "loaded_part", "active_part"):
            if src.get(field):
                if not part:
                    part = str(src[field])
                src[field] = None
                break
        if not part:
            part = "Machined Assembly Part"

        if dst["kind"] == "amr":
            dst["carrying_part"] = part
        elif dst["kind"] == "robot_arm":
            dst["holding_part"] = part
            dst["gripper_open"] = False
        elif dst["kind"] in ("cnc", "laser"):
            dst["loaded_part"] = part
            if dst["kind"] == "cnc":
                dst["job_progress_pct"] = 0.0
            else:
                dst["seam_progress_pct"] = 0.0
        elif dst["kind"] == "conveyor":
            dst["active_part"] = part
            dst["part_progress"] = 0.05
        elif dst["kind"] == "palletizer":
            dst["loaded_part"] = part
            dst["pallet_count"] = min(12, int(dst.get("pallet_count", 0)) + 1)
        elif dst["kind"] == "asrs":
            dst["holding_item"] = part

        return True, f"Transferred '{part}' from {src['tag']} -> {dst['tag']}.", {
            src_id: copy.deepcopy(src),
            dst_id: copy.deepcopy(dst),
        }


# ---------------------------------------------------------------------------
# Multi-Step Production Workflow Runner (Driven by Local LLM Tool Plans)
# ---------------------------------------------------------------------------

def start_production_workflow(name: str, steps: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Launch a background timed multi-step workflow across factory stations."""
    if not steps:
        return {"started": False, "error": "Workflow has no steps."}

    _WORKFLOW_CANCEL.set()
    time.sleep(0.06)
    _WORKFLOW_CANCEL.clear()

    wf_id = f"WF-{uuid.uuid4().hex[:6].upper()}"
    now = datetime.now(timezone.utc).isoformat()
    with FACTORY_LOCK:
        WORKFLOW_STATE.update({
            "workflow_id": wf_id,
            "name": name or "LLM Autonomous Production Pipeline",
            "status": "RUNNING",
            "current_step_idx": 0,
            "total_steps": len(steps),
            "steps": copy.deepcopy(steps),
            "step_logs": [],
            "started_at": now,
            "updated_at": now,
        })

    def _runner():
        for idx, step in enumerate(steps):
            if _WORKFLOW_CANCEL.is_set():
                with FACTORY_LOCK:
                    WORKFLOW_STATE["status"] = "CANCELLED"
                    WORKFLOW_STATE["updated_at"] = datetime.now(timezone.utc).isoformat()
                return

            with FACTORY_LOCK:
                WORKFLOW_STATE["current_step_idx"] = idx + 1
                WORKFLOW_STATE["updated_at"] = datetime.now(timezone.utc).isoformat()

            op = str(step.get("operation", "command")).lower()
            note = str(step.get("note") or step.get("description") or f"Step {idx + 1}")
            delay_s = max(0.3, min(8.0, float(step.get("delay_sec", 1.4))))

            if op == "transfer" or ("from_machine" in step and "to_machine" in step):
                ok, msg, _ = transfer_workpiece(
                    str(step.get("from_machine", "")),
                    str(step.get("to_machine", "")),
                    step.get("item_name"),
                )
            else:
                mid = str(step.get("machine_id", "CNC_MILL_01"))
                act = str(step.get("action", "SET_CUSTOM"))
                prm = step.get("params") if isinstance(step.get("params"), dict) else {}
                ok, msg, _ = apply_machine_command(mid, act, prm, bypass_limits=bool(step.get("bypass_limits", False)))

            with FACTORY_LOCK:
                WORKFLOW_STATE["step_logs"].append({
                    "step": idx + 1,
                    "note": note,
                    "ok": ok,
                    "result": msg,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                })
                WORKFLOW_STATE["updated_at"] = datetime.now(timezone.utc).isoformat()

            # Wait in small slices so cancellation is responsive
            slept = 0.0
            while slept < delay_s and not _WORKFLOW_CANCEL.is_set():
                time.sleep(0.15)
                slept += 0.15

        with FACTORY_LOCK:
            if not _WORKFLOW_CANCEL.is_set():
                WORKFLOW_STATE["status"] = "COMPLETED"
                WORKFLOW_STATE["updated_at"] = datetime.now(timezone.utc).isoformat()

    threading.Thread(target=_runner, daemon=True).start()
    return {"started": True, "workflow_id": wf_id, "total_steps": len(steps), "name": WORKFLOW_STATE["name"]}


def cancel_production_workflow() -> Dict[str, Any]:
    _WORKFLOW_CANCEL.set()
    with FACTORY_LOCK:
        WORKFLOW_STATE["status"] = "CANCELLED"
        WORKFLOW_STATE["updated_at"] = datetime.now(timezone.utc).isoformat()
        return copy.deepcopy(WORKFLOW_STATE)


# ---------------------------------------------------------------------------
# Background Continuous Physics Simulation Tick
# ---------------------------------------------------------------------------

def step_simulation_once(dt: float = 0.25) -> None:
    with FACTORY_LOCK:
        # 1. Move AMR smoothly toward target waypoint (with autonomous dock patrol when active)
        amr = SIMULATED_MACHINERY.get("AMR_SHUTTLE_01")
        if amr and amr["status"] == "RUNNING":
            dx = float(amr["target_x"]) - float(amr["pos_x"])
            dz = float(amr["target_z"]) - float(amr["pos_z"])
            dist = math.hypot(dx, dz)
            step = float(amr.get("speed_mps", 1.8)) * dt
            if dist > 0.05:
                ratio = min(1.0, step / dist)
                amr["pos_x"] = round(float(amr["pos_x"]) + dx * ratio, 3)
                amr["pos_z"] = round(float(amr["pos_z"]) + dz * ratio, 3)
                amr["heading_deg"] = round(math.degrees(math.atan2(dx, dz)), 1)
                amr["battery_pct"] = round(max(12.0, float(amr.get("battery_pct", 90.0)) - 0.02 * dt), 2)
            elif amr.get("waypoint_name") == "CHARGER":
                amr["battery_pct"] = round(min(100.0, float(amr.get("battery_pct", 90.0)) + 0.35 * dt), 2)
            elif amr.get("auto_patrol"):
                pause = float(amr.get("patrol_pause", 0.0)) + dt
                if pause >= 1.5:
                    idx = (int(amr.get("patrol_idx", 0)) + 1) % len(AMR_PATROL_ROUTE)
                    next_wp = AMR_PATROL_ROUTE[idx]
                    tx, tz = FLOOR_WAYPOINTS[next_wp]
                    amr["patrol_idx"] = idx
                    amr["patrol_pause"] = 0.0
                    amr["waypoint_name"] = next_wp
                    amr["target_x"], amr["target_z"] = tx, tz
                    amr["carrying_part"] = "Aluminum 6061 Billet" if next_wp in ("CNC_LOAD", "LASER_BAY") else None
                else:
                    amr["patrol_pause"] = round(pause, 2)
            _recompute_power_and_thermal(amr)

        # 1b. ASRS stacker shuttle fork retraction & optional live bay inspection cycle
        asrs = SIMULATED_MACHINERY.get("ASRS_RACK_01")
        if asrs and asrs["status"] == "RUNNING":
            st = float(asrs.get("shuttle_timer", 0.0))
            if st > 0:
                st = max(0.0, st - dt)
                asrs["shuttle_timer"] = round(st, 2)
                if st <= 0.0:
                    asrs["shuttle_ext"] = 0.0
            elif asrs.get("auto_cycle"):
                pause = float(asrs.get("cycle_pause", 0.0)) + dt
                if pause >= 3.2:
                    cycle_bays = ["A1", "B2", "A3", "C1", "B3", "A2"]
                    cur = str(asrs.get("active_bay", "A1"))
                    next_bay = cycle_bays[(cycle_bays.index(cur) + 1) % len(cycle_bays)] if cur in cycle_bays else "A1"
                    r_idx, _ = ASRS_BAY_COORDS[next_bay]
                    asrs["active_bay"] = next_bay
                    asrs["elevator_y"] = round(0.7 + r_idx * 1.25, 2)
                    asrs["shuttle_ext"] = 0.85
                    asrs["shuttle_timer"] = 1.25
                    asrs["cycle_pause"] = 0.0
                else:
                    asrs["cycle_pause"] = round(pause, 2)

        # 2. Advance CNC cutting progress & thermal load
        cnc = SIMULATED_MACHINERY.get("CNC_MILL_01")
        util = SIMULATED_MACHINERY.get("UTILITY_GRID_01")
        chiller_ok = bool(util and util["status"] == "RUNNING" and int(util.get("chiller_rpm", 0)) > 400)
        if cnc:
            if cnc["status"] == "RUNNING" and int(cnc.get("spindle_rpm", 0)) > 0:
                rate = (float(cnc.get("feed_rate_mm_min", 2000)) / 2400.0) * 3.5 * dt
                prog = (float(cnc.get("job_progress_pct", 0.0)) + rate)
                cnc["job_progress_pct"] = round(0.0 if prog >= 100.0 else prog, 1)
                target_t = 54.0 if (cnc.get("coolant_active") and chiller_ok) else 89.0
                cnc["temperature_c"] = round(float(cnc["temperature_c"]) + (target_t - float(cnc["temperature_c"])) * 0.08, 1)
            else:
                cnc["temperature_c"] = round(max(24.0, float(cnc["temperature_c"]) - 0.35 * dt), 1)

        # 3. Advance Laser progress
        lsr = SIMULATED_MACHINERY.get("LASER_CELL_01")
        if lsr:
            if lsr["status"] == "RUNNING" and int(lsr.get("laser_power_w", 0)) > 0:
                prog = float(lsr.get("seam_progress_pct", 0.0)) + 4.0 * dt
                lsr["seam_progress_pct"] = round(0.0 if prog >= 100.0 else prog, 1)
                target_t = 62.0 if chiller_ok else 95.0
                lsr["temperature_c"] = round(float(lsr["temperature_c"]) + (target_t - float(lsr["temperature_c"])) * 0.08, 1)
            else:
                lsr["temperature_c"] = round(max(24.0, float(lsr["temperature_c"]) - 0.35 * dt), 1)

        # 4. Conveyor part progression
        conv = SIMULATED_MACHINERY.get("INFEED_CONV_01")
        if conv and conv["status"] == "RUNNING" and float(conv.get("belt_speed_mps", 0)) > 0:
            p = float(conv.get("part_progress", 0.0)) + float(conv["belt_speed_mps"]) * 0.14 * dt
            if p >= 1.0:
                p = 0.0
                conv["parts_inspected"] = int(conv.get("parts_inspected", 0)) + 1
            conv["part_progress"] = round(p, 3)

        # 5. Sum facility microgrid power draw
        if util:
            total_kw = sum(float(m.get("power_kw", 0.0)) for mid, m in SIMULATED_MACHINERY.items() if mid != "UTILITY_GRID_01")
            util["total_facility_kw"] = round(total_kw + float(util.get("power_kw", 0.0)), 2)


def start_factory_sim_loop() -> None:
    global _SIM_THREAD_STARTED
    if _SIM_THREAD_STARTED:
        return
    _SIM_THREAD_STARTED = True

    def _loop():
        while True:
            try:
                step_simulation_once(0.25)
            except Exception:
                pass
            time.sleep(0.25)

    threading.Thread(target=_loop, daemon=True).start()

