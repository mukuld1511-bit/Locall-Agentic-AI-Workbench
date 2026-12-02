export type FactoryZoneId =
  | 'ALL'
  | 'ASRS_LOGISTICS'
  | 'ROBOT_CNC_CELL'
  | 'LASER_PACK_LINE'
  | 'UTILITIES';

export interface ZoneCameraPreset {
  id: FactoryZoneId;
  label: string;
  cameraPos: [number, number, number];
  target: [number, number, number];
}

export const ZONE_CAMERA_PRESETS: ZoneCameraPreset[] = [
  {
    id: 'ALL',
    label: 'Full Floor',
    cameraPos: [0.6, 18.2, 23.8],
    target: [0.6, 1.4, -0.4],
  },
  {
    id: 'ASRS_LOGISTICS',
    label: 'AS/RS & AMR',
    cameraPos: [-11.5, 9.5, 11.5],
    target: [-8.5, 1.8, -0.5],
  },
  {
    id: 'ROBOT_CNC_CELL',
    label: 'Robot & CNC',
    cameraPos: [-2.8, 7.2, 8.8],
    target: [-0.3, 1.8, -1.8],
  },
  {
    id: 'LASER_PACK_LINE',
    label: 'Laser & Pack',
    cameraPos: [10.5, 8.2, 11.2],
    target: [7.8, 1.6, -0.5],
  },
  {
    id: 'UTILITIES',
    label: 'Chiller & Grid',
    cameraPos: [15.5, 6.8, 6.5],
    target: [11.4, 1.6, -4.4],
  },
];

export interface SmartMachineSpec {
  id: string;
  tag: string;
  name: string;
  unit: string;
  kind: 'asrs' | 'amr' | 'conveyor' | 'robot_arm' | 'cnc' | 'laser' | 'palletizer' | 'utility';
  zone: FactoryZoneId;
  position: [number, number, number];
  focusOffset: [number, number, number];
  labelHeight: number;
  quickPrompts: string[];
}

export const SMART_MACHINES: SmartMachineSpec[] = [
  {
    id: 'ASRS_RACK_01',
    tag: 'ASRS-01',
    name: 'Automated Storage & Retrieval Rack',
    unit: 'Zone 1 · Inventory Mezzanine',
    kind: 'asrs',
    zone: 'ASRS_LOGISTICS',
    position: [-11.0, 0, -6.0],
    focusOffset: [5.5, 4.8, 7.5],
    labelHeight: 5.3,
    quickPrompts: [
      'Pick a Titanium Ti-6Al-4V Blank from Bay A2 on ASRS_RACK_01',
      'Inspect all inventory bays inside ASRS_RACK_01',
      'Move shuttle to Bay B2 and transfer part to AMR_SHUTTLE_01',
    ],
  },
  {
    id: 'AMR_SHUTTLE_01',
    tag: 'AMR-01',
    name: 'Autonomous Mobile LiDAR Shuttle',
    unit: 'Zone 2 · Shopfloor AGV',
    kind: 'amr',
    zone: 'ASRS_LOGISTICS',
    position: [-10.8, 0, -2.0],
    focusOffset: [4.2, 3.6, 5.2],
    labelHeight: 2.1,
    quickPrompts: [
      'Drive AMR_SHUTTLE_01 to CNC_LOAD waypoint at speed 2.2 m/s',
      'Navigate AMR to coordinates x=4.5, z=-1.5 near Laser Bay',
      'Send AMR_SHUTTLE_01 to CHARGER dock',
    ],
  },
  {
    id: 'INFEED_CONV_01',
    tag: 'CONV-01',
    name: 'Indexed Conveyor & Vision QC Gate',
    unit: 'Zone 2 · Vision Inspection',
    kind: 'conveyor',
    zone: 'ASRS_LOGISTICS',
    position: [-4.8, 0, 4.4],
    focusOffset: [4.0, 4.2, 6.2],
    labelHeight: 3.1,
    quickPrompts: [
      'Set INFEED_CONV_01 belt speed to 1.6 m/s and diverter_mode PASS',
      'Inspect vision QC statistics and switch diverter to REJECT',
      'Pause conveyor belt cleanly',
    ],
  },
  {
    id: 'ROBOT_ARM_01',
    tag: 'ARM-01',
    name: '6-DOF Articulated Manipulator',
    unit: 'Zone 3 · Robotic Cell Core',
    kind: 'robot_arm',
    zone: 'ROBOT_CNC_CELL',
    position: [-0.6, 0, 1.8],
    focusOffset: [4.5, 3.8, 5.5],
    labelHeight: 4.1,
    quickPrompts: [
      'Rotate ROBOT_ARM_01 base to -62°, shoulder 40°, elbow 36° and close gripper',
      'Move robot arm to LOAD_CNC pose and load Aluminum Billet into CNC_MILL_01',
      'Return ROBOT_ARM_01 to HOME pose with open gripper',
    ],
  },
  {
    id: 'CNC_MILL_01',
    tag: 'CNC-01',
    name: '5-Axis High-Speed CNC Mill',
    unit: 'Zone 4 · Precision Cell',
    kind: 'cnc',
    zone: 'ROBOT_CNC_CELL',
    position: [0.0, 0, -4.8],
    focusOffset: [4.8, 4.4, 7.2],
    labelHeight: 4.3,
    quickPrompts: [
      'Use Python to calculate optimal RPM for 12mm carbide cutter at Vc=260 m/min in aluminum, then run CNC_MILL_01 with coolant on',
      'Open CNC safety door, unload part to ROBOT_ARM_01, and close door',
      'Run custom program OP20_PUMP_IMPELLER at 14000 RPM and feed 3200 mm/min',
    ],
  },
  {
    id: 'LASER_CELL_01',
    tag: 'LSR-01',
    name: '4kW Fiber-Laser Weld & Engrave Gantry',
    unit: 'Zone 5 · Laser Joining',
    kind: 'laser',
    zone: 'LASER_PACK_LINE',
    position: [6.4, 0, -4.2],
    focusOffset: [4.5, 4.2, 6.8],
    labelHeight: 4.2,
    quickPrompts: [
      'Set LASER_CELL_01 to 3200W laser power, chuck 80 RPM, gantry_x=90 mm with fume extractor active',
      'Drop laser power to 0W and pause weld chuck',
      'Check LASER_CELL_01 temperature and create maintenance check if needed',
    ],
  },
  {
    id: 'PACK_GANTRY_01',
    tag: 'PCK-01',
    name: '4-Post Vacuum Palletizer Gantry',
    unit: 'Zone 6 · Dispatch Outfeed',
    kind: 'palletizer',
    zone: 'LASER_PACK_LINE',
    position: [9.8, 0, 3.2],
    focusOffset: [4.6, 4.4, 6.8],
    labelHeight: 4.3,
    quickPrompts: [
      'Stack 2 more finished crates onto PACK_GANTRY_01 pallet',
      'Run full 5-step pipeline: ASRS A1 billet -> AMR -> Robot -> CNC 9000 RPM -> Palletizer crate',
      'Clear outbound pallet count back to 0 for new batch',
    ],
  },
  {
    id: 'UTILITY_GRID_01',
    tag: 'PWR-01',
    name: 'Smart Chiller & 400V Microgrid',
    unit: 'Zone 6 · Thermal & Energy',
    kind: 'utility',
    zone: 'UTILITIES',
    position: [11.6, 0, -4.5],
    focusOffset: [4.8, 3.8, 6.2],
    labelHeight: 3.6,
    quickPrompts: [
      'Analyze total_facility_kw across all machines and switch grid_mode to ECO_PEAK_SHAVE',
      'Boost chiller_rpm to 2800 to drop coolant & CNC temperatures',
      'Switch facility microgrid to ISLAND_BATTERY backup mode',
    ],
  },
];

export interface LiveMachineState {
  id: string;
  tag: string;
  name: string;
  unit: string;
  kind: SmartMachineSpec['kind'];
  status: string;
  rpm: number;
  temperature_c: number;
  pressure_bar: number;
  vibration_mms: number;
  power_kw: number;
  health_index: number;
  // Kind-specific fields
  active_bay?: string;
  elevator_y?: number;
  shuttle_ext?: number;
  holding_item?: string | null;
  inventory?: Record<string, { item: string; qty: number }>;
  pos_x?: number;
  pos_z?: number;
  target_x?: number;
  target_z?: number;
  waypoint_name?: string;
  heading_deg?: number;
  speed_mps?: number;
  battery_pct?: number;
  carrying_part?: string | null;
  belt_speed_mps?: number;
  diverter_mode?: string;
  active_part?: string | null;
  part_progress?: number;
  parts_inspected?: number;
  defects_rejected?: number;
  vision_confidence?: number;
  laser_scan_active?: boolean;
  pose_name?: string;
  joint_base_deg?: number;
  joint_shoulder_deg?: number;
  joint_elbow_deg?: number;
  joint_wrist_deg?: number;
  gripper_open?: boolean;
  holding_part?: string | null;
  cycle_count?: number;
  spindle_rpm?: number;
  feed_rate_mm_min?: number;
  axis_x?: number;
  axis_y?: number;
  axis_z?: number;
  door_open?: boolean;
  coolant_active?: boolean;
  loaded_part?: string | null;
  active_program?: string;
  job_progress_pct?: number;
  tool_wear_pct?: number;
  laser_power_w?: number;
  gantry_x?: number;
  gantry_y?: number;
  gantry_z?: number;
  chuck_rpm?: number;
  fume_extractor_on?: boolean;
  seam_progress_pct?: number;
  pallet_count?: number;
  cycle_rate_ppm?: number;
  vacuum_kpa?: number;
  chiller_rpm?: number;
  coolant_temp_c?: number;
  coolant_flow_lpm?: number;
  total_facility_kw?: number;
  grid_mode?: string;
  battery_soc_pct?: number;
}

export interface WorkflowStatus {
  workflow_id: string | null;
  name: string | null;
  status: string;
  current_step_idx: number;
  total_steps: number;
  step_logs?: Array<{ step: number; note: string; ok: boolean; result: string }>;
}

export interface OllamaModelInfo {
  name: string;
  size_gb: number;
  parameter_size?: string;
  quantization?: string;
  local?: boolean;
}

