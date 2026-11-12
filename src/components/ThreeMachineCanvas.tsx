import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AI_CONTROLLABLE_ASSETS,
  FACTORY_ASSETS,
  FactoryAssetSpec,
  PIPE_ROUTES,
  ZONE_PRESETS,
  ZoneId
} from '../factory/factoryCatalog';
import {
  BuiltFactoryRuntime,
  buildFullFactoryScene,
  LiveAssetState,
  RoofMode,
  stepFactoryAnimations
} from '../factory/factorySceneBuilder';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  decision?: 'ALLOW' | 'DENY' | 'INFO';
  affectedTags?: string[];
  engine?: string;
}

type MachineControlProfile =
  | 'FORKLIFT'
  | 'CONVEYOR'
  | 'ROBOT_AGV'
  | 'VEHICLE'
  | 'CREW'
  | 'COOLING'
  | 'TANK_STATIC'
  | 'ELECTRICAL_INF'
  | 'PROCESS';

function getMachineControlProfile(spec: FactoryAssetSpec): MachineControlProfile {
  const id = spec.id;
  if (id.startsWith('FORK_') || id.startsWith('PJACK_')) return 'FORKLIFT';
  if (id.startsWith('CONV') || id.startsWith('CRANE_')) return 'CONVEYOR';
  if (id === 'ROBO_804' || id === 'AGV_825') return 'ROBOT_AGV';
  if (id.startsWith('TRUCK_')) return 'VEHICLE';
  if (id.startsWith('HMN_')) return 'CREW';
  if (id === 'CT_402' || id === 'COOL_201' || id.startsWith('FILT_')) return 'COOLING';
  if (
    id.startsWith('TANK_') ||
    id.startsWith('TK_') ||
    id.startsWith('IBC_') ||
    id === 'OIL_106' ||
    id.startsWith('DRM_') ||
    id.startsWith('HOP_')
  ) {
    return 'TANK_STATIC';
  }
  if (
    id.startsWith('ELEC_') ||
    id === 'PWR_904' ||
    id.startsWith('FIRE_') ||
    id.startsWith('GRD_') ||
    id.startsWith('CTRL_') ||
    id.startsWith('SCADA_') ||
    id.startsWith('DOCK_') ||
    id.startsWith('SCAN_') ||
    id.startsWith('GATE_') ||
    id.startsWith('BENCH_') ||
    id.startsWith('LADD_') ||
    id.startsWith('RACK_') ||
    id.startsWith('PAL_') ||
    id.startsWith('CRATE_') ||
    id.startsWith('BAR_') ||
    id.startsWith('SAFE_') ||
    id.startsWith('SCAF_') ||
    id.startsWith('RAIL_') ||
    id.startsWith('LGT_')
  ) {
    return 'ELECTRICAL_INF';
  }
  return 'PROCESS';
}

function getPromptSuggestionsForAsset(spec: FactoryAssetSpec | null): string[] {
  if (!spec) {
    return ['Conveyor ko rok do', 'Forks upar karo', 'Turn off flare'];
  }
  const prof = getMachineControlProfile(spec);
  if (prof === 'FORKLIFT') {
    return ['Forks upar karo', 'Forks neeche lao', `${spec.tag} slow karo`];
  }
  if (prof === 'CONVEYOR') {
    return [`${spec.tag} ko rok do`, `${spec.tag} belt speed badhao`, `${spec.tag} slow karo`];
  }
  if (prof === 'ROBOT_AGV') {
    return [`${spec.tag} slow karo`, `${spec.tag} ko rok do`, `${spec.tag} chalu kro`];
  }
  if (prof === 'VEHICLE') {
    return [`${spec.tag} park karo`, `${spec.tag} slow karo`, `Inspect ${spec.tag}`];
  }
  if (prof === 'CREW') {
    return [`${spec.tag} pause karo`, `${spec.tag} resume karo`, `Inspect ${spec.tag}`];
  }
  if (prof === 'COOLING') {
    return [`${spec.tag} ka temp kam karo`, `${spec.tag} slow karo`, `Inspect ${spec.tag}`];
  }
  if (prof === 'TANK_STATIC') {
    return [`${spec.tag} pressure relieve karo`, `${spec.tag} ka temp kam karo`, `Inspect ${spec.tag}`];
  }
  if (prof === 'ELECTRICAL_INF') {
    return [`Check ${spec.tag} status`, `Turn off ${spec.tag}`, 'Forks upar karo'];
  }
  return [`${spec.tag} pressure badhao`, `${spec.tag} slow karo`, `${spec.tag} temp kam karo`];
}

function getControlPlaceholder(spec: FactoryAssetSpec | null): string {
  if (!spec) return 'Ask anything (e.g. "conveyor ko rok do" or "forks upar karo")...';
  const prof = getMachineControlProfile(spec);
  switch (prof) {
    case 'FORKLIFT':
      return `Command ${spec.tag} (e.g. "Forks upar karo", "Slow ${spec.tag}")...`;
    case 'CONVEYOR':
      return `Command ${spec.tag} (e.g. "${spec.tag} ko rok do", "Belt speed badhao")...`;
    case 'ROBOT_AGV':
      return `Command ${spec.tag} (e.g. "${spec.tag} slow karo", "${spec.tag} ko rok do")...`;
    case 'VEHICLE':
      return `Command ${spec.tag} (e.g. "${spec.tag} park karo", "Slow ${spec.tag}")...`;
    case 'CREW':
      return `Command ${spec.tag} (e.g. "${spec.tag} pause karo", "Inspect ${spec.tag}")...`;
    case 'COOLING':
      return `Command ${spec.tag} (e.g. "${spec.tag} ka temp kam karo")...`;
    case 'TANK_STATIC':
      return `Command ${spec.tag} (e.g. "${spec.tag} pressure relieve karo")...`;
    case 'ELECTRICAL_INF':
      return `Command ${spec.tag} (e.g. "Check ${spec.tag} status")...`;
    default:
      return `Command ${spec.tag} (e.g. "${spec.tag} pressure badhao", "Slow ${spec.tag}")...`;
  }
}

function formatControlNotice(
  asset: FactoryAssetSpec,
  snap: LiveAssetState,
  baselines: AssetTuneBaseline,
  profile: MachineControlProfile
): string {
  const fh = (snap.fork_height_m ?? baselines.baseForkHeightM).toFixed(2);
  const p = (snap.pressure_bar ?? baselines.basePressureBar).toFixed(1);
  const t = (snap.temperature_c ?? baselines.baseTempC).toFixed(1);
  if (profile === 'FORKLIFT') {
    return `${asset.tag}: ${snap.status} · Forks ${fh} m · Drive ${snap.rpm} RPM`;
  }
  if (profile === 'CONVEYOR') {
    return `${asset.tag}: ${snap.status} · Belt ${snap.rpm} RPM`;
  }
  if (profile === 'ROBOT_AGV' || profile === 'VEHICLE') {
    return `${asset.tag}: ${snap.status} · ${snap.rpm} RPM`;
  }
  if (profile === 'CREW' || profile === 'ELECTRICAL_INF') {
    return `${asset.tag}: ${snap.status}`;
  }
  if (profile === 'COOLING') {
    return `${asset.tag}: ${snap.status} · ${snap.rpm} RPM · ${t} ${baselines.tempUnit}`;
  }
  if (profile === 'TANK_STATIC') {
    return `${asset.tag}: ${snap.status} · ${p} ${baselines.pressureUnit} · ${t} ${baselines.tempUnit}`;
  }
  if (baselines.baseRpm === 0) {
    return `${asset.tag}: ${snap.status} · ${p} ${baselines.pressureUnit} · ${t} ${baselines.tempUnit}`;
  }
  return `${asset.tag}: ${snap.status} · ${snap.rpm} RPM · ${p} ${baselines.pressureUnit}`;
}

interface QuickModeButtonSpec {
  label: string;
  action: string;
  cls: string;
}

function getQuickModeButtons(profile: MachineControlProfile, spec: FactoryAssetSpec): QuickModeButtonSpec[] {
  const bStart = { label: 'Start', action: 'START', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' };
  const bSlow = { label: 'Slow', action: 'THROTTLE', cls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' };
  const bBoost = { label: 'Boost', action: 'BOOST', cls: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100' };
  const bStop = { label: 'Stop', action: 'STOP', cls: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' };
  const bPurge = { label: '-Pres', action: 'PURGE_VALVE', cls: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100' };
  const bHeat = { label: '+Heat', action: 'HEAT_UP', cls: 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100' };
  const bCool = { label: 'Cool', action: 'COOLING_FLUSH', cls: 'bg-white text-cyan-800 border-slate-200 hover:bg-cyan-50' };

  if (profile === 'FORKLIFT') {
    return [
      { label: 'Forks Up', action: 'FORKS_UP', cls: 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100' },
      { label: 'Forks Down', action: 'FORKS_DOWN', cls: 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200' },
      { label: 'Drive', action: 'START', cls: bStart.cls },
      bSlow,
      { label: 'Park', action: 'STOP', cls: bStop.cls }
    ];
  }
  if (profile === 'CONVEYOR' || profile === 'ROBOT_AGV') {
    return [bStart, bSlow, bBoost, bStop];
  }
  if (profile === 'VEHICLE') {
    return [
      { label: 'Drive', action: 'START', cls: bStart.cls },
      bSlow,
      bBoost,
      { label: 'Park', action: 'STOP', cls: bStop.cls }
    ];
  }
  if (profile === 'CREW') {
    return [
      { label: 'Resume', action: 'START', cls: bStart.cls },
      { label: 'Pause', action: 'STOP', cls: bStop.cls }
    ];
  }
  if (profile === 'COOLING') {
    return [bStart, bSlow, bBoost, bHeat, bCool, bStop];
  }
  if (profile === 'TANK_STATIC') {
    return [{ label: 'Vent -P', action: 'PURGE_VALVE', cls: bPurge.cls }, bHeat, bCool];
  }
  if (profile === 'ELECTRICAL_INF') {
    if (spec.id === 'SCAN_808' || spec.id === 'GATE_980') {
      return [
        { label: 'Activate', action: 'START', cls: bStart.cls },
        { label: 'Standby', action: 'STOP', cls: bStop.cls }
      ];
    }
    return [
      { label: 'Online', action: 'START', cls: bStart.cls },
      { label: 'Isolate', action: 'STOP', cls: bStop.cls }
    ];
  }
  if (spec.rpm === 0) {
    return [bStart, bPurge, bHeat, bCool, bStop];
  }
  return [bStart, bSlow, bBoost, bHeat, bCool, bStop];
}

interface AssetTuneBaseline {
  baseRpm: number;
  basePressureBar: number;
  pressureUnit: string;
  baseTempC: number;
  tempUnit: string;
  baseForkHeightM: number;
  maxForkHeightM: number;
  stepForkM: number;
  mawpSafeBar: number;
  maxRpm: number;
  maxTempC: number;
  stepP: number;
  stepRpm: number;
  stepT: number;
}

const QUICK_TUNE_IDS = ['PKG_801', 'CONVEYOR_101', 'SILO_103', 'REACTOR_401', 'BOILER_403', 'PUMP_301A', 'CRANE_801', 'FORK_823', 'AGV_825'];

function parseLeadingFloat(text: string): number | null {
  const m = text.match(/(-?\d+(?:\.\d+)?)/);
  return m ? Number.parseFloat(m[1]) : null;
}

function inferAssetSafetyClass(spec: FactoryAssetSpec): string {
  if (['GRD_805', 'GRD_806', 'PWR_904', 'CTRL_900', 'FIRE_111', 'FIRE_905', 'FIRE_906'].includes(spec.id)) {
    return 'SAFETY_INTERLOCK';
  }
  if (spec.id === 'FLARE_502') return 'CRITICAL_FLARE';
  if (spec.id === 'CT_402') return 'CRITICAL_COOLING';
  if (spec.id === 'ELEC_902') return 'CRITICAL_POWER';
  if (spec.id === 'CDU_501' || spec.id === 'BURN_401') return 'CRITICAL_THERMAL';
  if (spec.id === 'TANK_101' || spec.id === 'TK_102' || spec.id === 'OIL_106') return 'TANK_STORAGE';
  if (spec.zoneId === 'Z5_LOGISTICS') return 'LOGISTICS';
  return 'PROCESS';
}

function getAssetTuneBaselines(spec: FactoryAssetSpec): AssetTuneBaseline {
  const parsedP = parseLeadingFloat(spec.pressure);
  const basePressureBar =
    parsedP !== null && !/^\d+v$/i.test(spec.pressure.trim())
      ? spec.pressure.includes('480')
        ? 4.8
        : spec.pressure.includes('400W')
        ? 1.0
        : parsedP
      : spec.id === 'CTRL_900'
      ? 1.02
      : spec.id === 'TRUCK_950'
      ? 8.0
      : 1.0;

  const pressureUnit = spec.pressure.includes('Hyd')
    ? 'Bar Hyd'
    : spec.pressure.includes('Air')
    ? 'Bar Air'
    : 'Bar';

  const parsedT = parseLeadingFloat(spec.temp);
  const baseTempC = parsedT ?? 25.0;
  const tempUnit = spec.temp.includes('HVAC') ? '°C HVAC' : '°C';
  const sc = inferAssetSafetyClass(spec);

  let mawpSafeBar = Math.round(basePressureBar * 1.45 * 10) / 10;
  if (spec.id === 'VESSEL_201') mawpSafeBar = 160.0;
  else if (spec.id === 'PUMP_301A') mawpSafeBar = 65.0;
  else if (spec.id.includes('TANK') || spec.id.includes('IBC') || spec.id.includes('DRM') || sc === 'TANK_STORAGE') {
    mawpSafeBar = Math.max(4.5, Math.round(basePressureBar * 2.2 * 10) / 10);
  } else if (sc.includes('CRITICAL')) {
    mawpSafeBar = Math.max(12.0, Math.round(basePressureBar * 1.35 * 10) / 10);
  } else if (basePressureBar <= 3.0) {
    mawpSafeBar = 10.0;
  }

  const maxRpm = spec.rpm > 0 ? Math.max(1800, Math.round(spec.rpm * 1.45)) : 1800;
  const maxTempC = spec.id === 'FLARE_502' ? 750 : Math.max(120, Math.round(baseTempC * 1.4));
  const stepP = basePressureBar >= 80 ? 5 : basePressureBar >= 15 ? 1 : basePressureBar >= 4 ? 0.5 : 0.2;
  const stepRpm = spec.rpm >= 4000 ? 250 : spec.rpm >= 1000 ? 100 : 50;
  const stepT = baseTempC >= 150 ? 10 : 2;

  const baseForkHeightM = spec.forkHeightM ?? (spec.id.startsWith('PJACK_') ? 0.08 : 0.25);
  const maxForkHeightM = spec.id.startsWith('PJACK_') ? 0.28 : 1.8;
  const stepForkM = spec.id.startsWith('PJACK_') ? 0.05 : 0.15;

  return {
    baseRpm: spec.rpm,
    basePressureBar,
    pressureUnit,
    baseTempC,
    tempUnit,
    baseForkHeightM,
    maxForkHeightM,
    stepForkM,
    mawpSafeBar,
    maxRpm,
    maxTempC,
    stepP,
    stepRpm,
    stepT
  };
}

interface MachineCanvasProps {
  machineId?: string;
  status?: 'RUNNING' | 'STOPPED' | 'THROTTLED' | string;
  rpm?: number;
  plantStatusMap?: Record<string, LiveAssetState>;
  apiBaseUrl?: string;
  authHeadersProvider?: () => Record<string, string>;
  onPlantStatesUpdated?: (updates: Record<string, LiveAssetState>) => void;
  height?: number;
  fullHeight?: boolean;
  theme?: 'light' | 'dark';
  clearanceRole?: string;
  onSelectMachine?: (machineId: string) => void;
  onExecuteCommand?: (cmd: string) => void;
  onMachineControlAction?: (machineId: string, action: string, promptText: string) => void;
  onOpenDiagnostics?: (machineId: string) => void;
  onOpenReplay?: (machineId: string) => void;
  onOpenWorkOrder?: (machineId: string) => void;
}

const CORE_WORKBENCH_IDS = new Set([
  'TANK_101',
  'PUMP_301A',
  'PUMP_301B',
  'FURNACE_BLOWER_401',
  'COMPRESSOR_102',
  'VESSEL_201',
  'EXPANDER_TURBINE_205',
  'CONVEYOR_101'
]);

const TOUR_STEPS = AI_CONTROLLABLE_ASSETS.filter((a) => typeof a.step === 'number').sort(
  (a, b) => (a.step ?? 99) - (b.step ?? 99)
);

export const ThreeMachineCanvas: React.FC<MachineCanvasProps> = ({
  machineId,
  status,
  rpm,
  plantStatusMap,
  apiBaseUrl = 'http://127.0.0.1:8088',
  authHeadersProvider,
  onPlantStatesUpdated,
  height = 640,
  fullHeight = false,
  onSelectMachine,
  onExecuteCommand,
  onOpenDiagnostics,
  onOpenReplay,
  onOpenWorkOrder
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelLayerRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [loadProgress, setLoadProgress] = useState<{ loaded: number; total: number }>({
    loaded: 0,
    total: FACTORY_ASSETS.length
  });
  const [isReady, setIsReady] = useState(false);
  const [activeZone, setActiveZone] = useState<ZoneId>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [roofMode, setRoofMode] = useState<RoofMode>('skylight');
  const [promptInput, setPromptInput] = useState('');
  const [isCopilotSending, setIsCopilotSending] = useState(false);
  const [isControlBusy, setIsControlBusy] = useState(false);
  const [controlNotice, setControlNotice] = useState<{ type: 'ok' | 'deny'; text: string } | null>(null);
  const [draftTune, setDraftTune] = useState<{
    id: string;
    pressure_bar: number;
    rpm: number;
    temperature_c: number;
    fork_height_m: number;
  } | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      decision: 'INFO',
      text: 'Hello! I can control or inspect any asset across all 6 plant zones. Just type naturally — like "conveyor ko rok do" or "slow down Pump A". Unsafe or harmful actions are automatically explained and blocked.'
    }
  ]);

  // Live overrides map for plant-wide asset states synced between 3D twin & backend
  const [liveOverrides, setLiveOverrides] = useState<Record<string, LiveAssetState>>({});
  const liveOverridesRef = useRef(liveOverrides);
  liveOverridesRef.current = liveOverrides;

  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  // Refs for camera fly-to triggers
  const runtimeRef = useRef<BuiltFactoryRuntime | null>(null);
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0, 20.5, 41.5),
    target: new THREE.Vector3(0, 3.2, -2.5)
  });

  // Sync external full-plant status map and single-machine props into liveOverrides
  useEffect(() => {
    if (plantStatusMap && Object.keys(plantStatusMap).length > 0) {
      setLiveOverrides((prev) => ({ ...prev, ...plantStatusMap }));
    }
  }, [plantStatusMap]);

  useEffect(() => {
    if (machineId && status !== undefined && rpm !== undefined) {
      setLiveOverrides((prev) => ({
        ...prev,
        [machineId]: { ...(prev[machineId] ?? {}), status, rpm }
      }));
    }
  }, [machineId, status, rpm]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isCopilotSending]);

  const selectedAsset: FactoryAssetSpec | null = useMemo(
    () => (selectedId ? AI_CONTROLLABLE_ASSETS.find((a) => a.id === selectedId) ?? FACTORY_ASSETS.find((a) => a.id === selectedId) ?? null : null),
    [selectedId]
  );

  const selectedBaselines: AssetTuneBaseline | null = useMemo(
    () => (selectedAsset ? getAssetTuneBaselines(selectedAsset) : null),
    [selectedAsset]
  );

  const selectedProfile: MachineControlProfile | null = useMemo(
    () => (selectedAsset ? getMachineControlProfile(selectedAsset) : null),
    [selectedAsset]
  );

  const promptSuggestions = useMemo(
    () => getPromptSuggestionsForAsset(selectedAsset),
    [selectedAsset]
  );

  const assetsByZone = useMemo(() => {
    return ZONE_PRESETS.filter((z) => z.id !== 'ALL').map((z) => ({
      zone: z,
      assets: AI_CONTROLLABLE_ASSETS.filter((a) => a.zoneId === z.id)
    }));
  }, []);

  const focusAsset = (assetId: string) => {
    const spec = AI_CONTROLLABLE_ASSETS.find((a) => a.id === assetId) ?? FACTORY_ASSETS.find((a) => a.id === assetId);
    const handle = runtimeRef.current?.assetHandles.get(assetId);
    if (!spec) return;

    const target = handle
      ? handle.centerWorld.clone()
      : new THREE.Vector3(spec.position[0], 1.2, spec.position[2]);
    const pos = target
      .clone()
      .add(new THREE.Vector3(spec.camOffset[0], spec.camOffset[1], spec.camOffset[2]));

    cameraGoalRef.current = { active: true, pos, target };
    setSelectedId(assetId);
    setDraftTune(null);
    setControlNotice(null);

    if (CORE_WORKBENCH_IDS.has(assetId)) {
      onSelectMachine?.(assetId);
    }
  };

  const flyToZone = (zoneId: ZoneId) => {
    const preset = ZONE_PRESETS.find((z) => z.id === zoneId) ?? ZONE_PRESETS[0];
    cameraGoalRef.current = {
      active: true,
      pos: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target)
    };
    setActiveZone(zoneId);
    if (zoneId === 'ALL') {
      setSelectedId(null);
      setDraftTune(null);
      setControlNotice(null);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let animId = 0;

    const width = container.clientWidth || 1100;
    const h = container.clientHeight || height;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef5fc);
    scene.fog = new THREE.Fog(0xeef5fc, 155, 360);

    const camera = new THREE.PerspectiveCamera(44, width / h, 0.2, 560);
    camera.position.set(2.0, 44.0, 88.0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright Daylight Studio IBL via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    // Studio Lighting Setup
    const hemi = new THREE.HemisphereLight(0xffffff, 0xdbeafe, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.55);
    sun.position.set(34, 52, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 170;
    sun.shadow.camera.left = -58;
    sun.shadow.camera.right = 58;
    sun.shadow.camera.top = 42;
    sun.shadow.camera.bottom = -42;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.5);
    fill.position.set(-28, 20, -24);
    scene.add(fill);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.target.set(0.0, 1.5, 0.0);
    controls.minDistance = 2.4;
    controls.maxDistance = 165;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    controls.addEventListener('start', () => {
      cameraGoalRef.current.active = false;
    });

    // Build Floating Label DOM nodes only for AI-controllable hero assets (showLabel: true)
    const labelNodes = new Map<string, HTMLButtonElement>();
    const labelAssets = AI_CONTROLLABLE_ASSETS.filter((a) => a.showLabel);
    if (labelLayerRef.current) {
      labelLayerRef.current.innerHTML = '';
      labelAssets.forEach((spec) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2.5 py-1 rounded-full text-[10px] font-bold tracking-tight shadow-md border transition-colors whitespace-nowrap flex items-center gap-1.5 bg-white/95 text-slate-900 border-slate-300 hover:border-sky-600 hover:bg-sky-50';
        btn.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span>${spec.tag}</span>`;
        btn.onclick = (e) => {
          e.stopPropagation();
          focusAsset(spec.id);
        };
        labelLayerRef.current!.appendChild(btn);
        labelNodes.set(spec.id, btn);
      });
    }

    // Load 74-Asset SimReady Factory Asynchronously with Cache
    buildFullFactoryScene(scene, FACTORY_ASSETS, PIPE_ROUTES, (loaded, total) => {
      if (!cancelled) setLoadProgress({ loaded, total });
    }).then((runtime) => {
      if (cancelled) return;
      runtimeRef.current = runtime;
      setIsReady(true);
    });

    // Click vs Drag Raycasting
    const raycaster = new THREE.Raycaster();
    const pointerDown = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDown.x = e.clientX;
      pointerDown.y = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
      if (dist > 6 || !runtimeRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(runtimeRef.current.clickableMeshes, true);
      if (hits.length > 0) {
        const hitObj = hits.find((h) => h.object.userData?.assetId);
        if (hitObj) {
          focusAsset(hitObj.object.userData.assetId);
          return;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Responsive ResizeObserver
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cw = entry.contentRect.width;
        const ch = entry.contentRect.height;
        if (cw > 10 && ch > 10) {
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(cw, ch);
        }
      }
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    const tempVec = new THREE.Vector3();

    const animate = () => {
      if (cancelled) return;
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      const runtime = runtimeRef.current;
      if (runtime) {
        stepFactoryAnimations(
          runtime,
          dt,
          elapsed,
          liveOverridesRef.current,
          selectedIdRef.current
        );

        // Live tracking if user focused moving AGV
        if (
          cameraGoalRef.current.active &&
          selectedIdRef.current === 'AGV_825' &&
          runtime.agvHandle
        ) {
          cameraGoalRef.current.target.copy(runtime.agvHandle.centerWorld);
          cameraGoalRef.current.pos
            .copy(runtime.agvHandle.centerWorld)
            .add(new THREE.Vector3(3.4, 2.4, 3.8));
        }

        // Update 3D -> 2D HTML tag projections
        const cw = renderer.domElement.clientWidth;
        const ch = renderer.domElement.clientHeight;
        labelNodes.forEach((btn, id) => {
          const handle = runtime.assetHandles.get(id);
          if (!handle || !showLabelsRef.current) {
            btn.style.display = 'none';
            return;
          }
          tempVec.copy(handle.topWorld).project(camera);
          if (tempVec.z > 1 || tempVec.z < -1) {
            btn.style.display = 'none';
            return;
          }
          const sx = (tempVec.x * 0.5 + 0.5) * cw;
          const sy = (-tempVec.y * 0.5 + 0.5) * ch;
          if (sx < -40 || sx > cw + 40 || sy < -40 || sy > ch + 40) {
            btn.style.display = 'none';
            return;
          }
          btn.style.display = 'flex';
          btn.style.left = `${sx}px`;
          btn.style.top = `${sy}px`;
          const isSel = selectedIdRef.current === id;
          const liveRec = liveOverridesRef.current[id];
          const liveSt = liveRec?.status ?? handle.spec.status;
          const baseT = handle.baseTempC ?? (parseFloat(handle.spec.temp) || 35);
          const liveT = liveRec?.temperature_c ?? baseT;
          const isHot = liveSt !== 'STOPPED' && liveSt !== 'TRIPPED' && liveT - baseT >= 15;
          const dotEl = btn.firstElementChild as HTMLElement | null;
          const textEl = btn.lastElementChild as HTMLElement | null;
          if (dotEl) {
            dotEl.className =
              liveSt === 'STOPPED' || liveSt === 'TRIPPED'
                ? 'w-1.5 h-1.5 rounded-full bg-rose-500'
                : isHot
                ? 'w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse'
                : liveSt === 'THROTTLED'
                ? 'w-1.5 h-1.5 rounded-full bg-amber-500'
                : 'w-1.5 h-1.5 rounded-full bg-emerald-500';
          }
          if (textEl) {
            const wantText = isHot ? `${handle.spec.tag} HOT` : handle.spec.tag;
            if (textEl.textContent !== wantText) textEl.textContent = wantText;
          }
          btn.className = isSel
            ? 'pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-3 py-1 rounded-full text-[10px] font-extrabold tracking-tight shadow-lg border-2 border-sky-600 bg-sky-600 text-white whitespace-nowrap flex items-center gap-1.5 z-20 scale-110 transition-transform'
            : 'pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-tight shadow-md border border-slate-300 bg-white/95 text-slate-800 hover:border-sky-500 hover:bg-sky-50 whitespace-nowrap flex items-center gap-1.5 z-10';
        });
      }

      // Smooth Camera Fly-To & Target Shift
      if (cameraGoalRef.current.active) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.08);
        controls.target.lerp(cameraGoalRef.current.target, 0.08);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.05 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.05 &&
          selectedIdRef.current !== 'AGV_825'
        ) {
          cameraGoalRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, [height]);

  const currentTourIdx = selectedAsset?.step ? TOUR_STEPS.findIndex((s) => s.id === selectedAsset.id) : -1;

  const stepTour = (delta: number) => {
    if (TOUR_STEPS.length === 0) return;
    const nextIdx =
      currentTourIdx === -1
        ? delta > 0
          ? 0
          : TOUR_STEPS.length - 1
        : (currentTourIdx + delta + TOUR_STEPS.length) % TOUR_STEPS.length;
    focusAsset(TOUR_STEPS[nextIdx].id);
  };

  const submitUniversalPrompt = async (rawText: string) => {
    const cmdText = rawText.trim();
    if (!cmdText || isCopilotSending) return;

    const userMsg: CopilotMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: cmdText
    };
    setMessages((prev) => [...prev, userMsg]);
    setPromptInput('');
    setIsCopilotSending(true);
    onExecuteCommand?.(cmdText);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(authHeadersProvider ? authHeadersProvider() : {})
      };
      const resp = await fetch(`${apiBaseUrl}/api/machinery/copilot`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: cmdText,
          focused_asset_id: selectedId,
          plant_states: liveOverridesRef.current,
          asset_meta: selectedAsset && selectedBaselines
            ? {
                asset_tag: selectedAsset.tag,
                asset_name: selectedAsset.name,
                base_rpm: selectedAsset.rpm,
                base_pressure_bar: selectedBaselines.basePressureBar,
                base_temp_c: selectedBaselines.baseTempC,
                base_status: selectedAsset.status,
                safety_class: inferAssetSafetyClass(selectedAsset)
              }
            : undefined
        })
      });
      const data = await resp.json();

      if (data.updated_states && Object.keys(data.updated_states).length > 0) {
        setLiveOverrides((prev) => ({ ...prev, ...data.updated_states }));
        onPlantStatesUpdated?.(data.updated_states);
        if (selectedId && data.updated_states[selectedId]) {
          setDraftTune(null);
        }
      }

      const affectedTags = (data.target_ids || []).map(
        (id: string) => FACTORY_ASSETS.find((a) => a.id === id)?.tag ?? id
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          decision: data.decision === 'DENY' ? 'DENY' : data.executed ? 'ALLOW' : 'INFO',
          affectedTags: affectedTags.length > 0 ? affectedTags : undefined,
          engine: data.llm_engine,
          text:
            data.human_reply ||
            data.policy_reason ||
            'Done — plant state has been updated safely.'
        }
      ]);
    } catch {
      // Offline client-side universal fallback preserving safety rules
      const lower = cmdText
        .toLowerCase()
        .replace(/\b(srop|stpo|stpp|sop)\b/g, 'stop')
        .replace(/\b(strt|statr)\b/g, 'start')
        .replace(/\b(forklft|foklfit|frok)\b/g, 'forklift')
        .replace(/\b(convyor|convyr|conveyro)\b/g, 'conveyor');
        const isHinglish = /(ko |kro|karo|roko|rok|chalu|band|dheere|kam|batao|garam|thanda|tez)/.test(lower);
        const stopIntent = /(stop|halt|rok|roko|ruk|band|pause|off|park)/.test(lower);
        const startIntent = /(start|resume|chalu|chalao|run|on)/.test(lower);
        const heatIntent = /\b(hot|heat|heat up|garam|warm)\b/.test(lower);
        const coolIntent = /\b(cool|chill|thanda)\b/.test(lower);
        const fastIntent = /\b(fast|boost|tez|high speed|speed up|overdrive)\b/.test(lower);
        const slowIntent = /\b(slow|dheere|throttle|reduce speed)\b/.test(lower);
        const harmfulIntent = /(flare|flr-502|esd|interlock|curtain|mcc|11kv|overload|destroy|bypass)/.test(lower);

      if (harmfulIntent) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            decision: 'DENY',
            text: isHinglish
              ? 'Maaf kijiye, yeh safety ke liye risky hai — critical flare, 11kV main power ya safety interlock ko bypass ya band karna block kiya gaya hai.'
              : 'I cannot do that safely — shutting down live thermal flares, main 11kV feeders, or safety interlocks risks hazardous release.'
          }
        ]);
      } else {
        const updates: Record<string, LiveAssetState> = {};
        const targets: string[] = [];
        const addOfflineTarget = (id: string) => {
          if (!targets.includes(id)) targets.push(id);
        };
        const wantsAllGrp = /\b(all|both|sab|sabhi|every|forklifts|conveyors|fans|blowers)\b/.test(lower);
        if (/\b(cv-?102|conv-?802|conveyor\s*(?:2|102))\b/.test(lower)) addOfflineTarget('CONV_802');
        if (/\b(cv-?103|conv-?803|conveyor\s*(?:3|103))\b/.test(lower)) addOfflineTarget('CONV_803');
        if (/\b(cv-?104|conv-?804|conveyor\s*(?:4|104))\b/.test(lower)) addOfflineTarget('CONV_804');
        if (/\b(cv-?101|conveyor\s*(?:1|101))\b/.test(lower)) addOfflineTarget('CONVEYOR_101');
        if (/(conveyor|belt)/.test(lower)) {
          if (!['CONVEYOR_101', 'CONV_802', 'CONV_803', 'CONV_804'].some((id) => targets.includes(id))) {
            if (selectedId && ['CONVEYOR_101', 'CONV_802', 'CONV_803', 'CONV_804'].includes(selectedId) && !wantsAllGrp) {
              addOfflineTarget(selectedId);
            } else {
              addOfflineTarget('CONVEYOR_101');
              addOfflineTarget('CONV_802');
              addOfflineTarget('CONV_803');
              addOfflineTarget('CONV_804');
            }
          }
        }
        if (/\b(f-?102|blow-?302|secondary blower|(?:fan|blower)\s*102)\b/.test(lower)) {
          addOfflineTarget('BLOW_302');
        } else if (/\b(f-?101|forced draft|combustion air|(?:fan|blower)\s*101)\b/.test(lower)) {
          addOfflineTarget('FURNACE_BLOWER_401');
        } else if (/\b(fan|fans|blower|blowers|pankha)\b/.test(lower)) {
          if (wantsAllGrp || /\b(fans|blowers)\b/.test(lower)) {
            addOfflineTarget('FURNACE_BLOWER_401');
            addOfflineTarget('BLOW_302');
          } else if (selectedId && ['FURNACE_BLOWER_401', 'BLOW_302'].includes(selectedId)) {
            addOfflineTarget(selectedId);
          } else {
            addOfflineTarget('FURNACE_BLOWER_401');
          }
        }
        if (/(fork|flt-?822|flt-?823|flt-?826|pallet jack)/.test(lower)) {
          if (selectedId && ['FORK_822', 'FORK_823', 'FORK_826'].includes(selectedId) && !wantsAllGrp) {
            addOfflineTarget(selectedId);
          } else {
            addOfflineTarget('FORK_822');
            addOfflineTarget('FORK_823');
          }
        }
        if (/(agv)/.test(lower)) addOfflineTarget('AGV_825');
        if (/(rb-804|rb804|robot|palletizer)/.test(lower)) addOfflineTarget('ROBO_804');
        if (/(pkg-801|pkg801|packer|case packer|carton|sealer|boxing)/.test(lower)) addOfflineTarget('PKG_801');
        if (/(crn-801|crn801|crane|hoist|bridge crane)/.test(lower)) addOfflineTarget('CRANE_801');
        if (/(rx-401|rx401|reactor|hydro-reactor)/.test(lower)) addOfflineTarget('REACTOR_401');
        if (/(blr-403|blr403|boiler|steam boiler)/.test(lower)) addOfflineTarget('BOILER_403');
        if (/(hx-204|hx204|exchanger|heat exchanger)/.test(lower)) addOfflineTarget('HX_204');
        if (/(sl-101|silo\s*1)/.test(lower)) addOfflineTarget('SILO_101');
        if (/(sl-102|silo\s*2)/.test(lower)) addOfflineTarget('SILO_102');
        if (/(sl-103|silo\s*3)/.test(lower)) addOfflineTarget('SILO_103');
        if (/\b(silo|silos)\b/.test(lower) && !targets.some((id) => id.startsWith('SILO_'))) {
          addOfflineTarget('SILO_101');
          addOfflineTarget('SILO_102');
          addOfflineTarget('SILO_103');
        }
        if (/(burn-401|furnace|burner)/.test(lower)) addOfflineTarget('BURN_401');
        if (/(cdu-501|distillation|tower)/.test(lower)) addOfflineTarget('CDU_501');
        if (/(ct-402|cooling tower)/.test(lower)) addOfflineTarget('CT_402');
        if (/(pump)/.test(lower)) addOfflineTarget('PUMP_301A');
        if (targets.length === 0 && selectedId) addOfflineTarget(selectedId);

        const forkUp = /(fork|mast).*(up|upar|raise|lift)|(upar|raise|lift).*(fork|mast)/.test(lower);
        const forkDown = /(fork|mast).*(down|neeche|niche|lower|drop)|(neeche|niche|lower|drop).*(fork|mast)/.test(lower);

        targets.forEach((id) => {
          const spec = AI_CONTROLLABLE_ASSETS.find((a) => a.id === id) ?? FACTORY_ASSETS.find((a) => a.id === id);
          if (!spec) return;
          const b = getAssetTuneBaselines(spec);
          if (forkUp || forkDown) {
            updates[id] = {
              status: spec.status === 'STOPPED' ? 'RUNNING' : spec.status,
              rpm: spec.rpm,
              fork_height_m: forkUp ? 1.45 : 0.15
            };
          } else if (stopIntent) {
            updates[id] = { status: 'STOPPED', rpm: 0 };
          } else if (heatIntent) {
            updates[id] = {
              status: 'RUNNING',
              rpm: spec.rpm || 0,
              temperature_c: Math.min(b.maxTempC - 2, Math.max(b.baseTempC + 26, Math.round(b.baseTempC * 1.25 * 10) / 10))
            };
          } else if (coolIntent) {
            updates[id] = {
              status: 'RUNNING',
              rpm: spec.rpm || 0,
              temperature_c: Math.max(22.0, Math.round((b.baseTempC - 12) * 10) / 10)
            };
          } else if (fastIntent) {
            updates[id] = {
              status: 'RUNNING',
              rpm: b.baseRpm > 0 ? Math.min(b.maxRpm, Math.round(b.baseRpm * 1.32)) : 0
            };
          } else if (slowIntent) {
            updates[id] = {
              status: 'THROTTLED',
              rpm: b.baseRpm > 0 ? Math.round(b.baseRpm * 0.5) : 0
            };
          } else if (startIntent) {
            updates[id] = { status: 'RUNNING', rpm: b.baseRpm, temperature_c: b.baseTempC };
          } else {
            updates[id] = { status: 'THROTTLED', rpm: Math.round((spec.rpm || 850) * 0.6) };
          }
        });

        if (Object.keys(updates).length > 0) {
          setLiveOverrides((prev) => ({ ...prev, ...updates }));
          onPlantStatesUpdated?.(updates);
          const tags = targets.map((id) => FACTORY_ASSETS.find((a) => a.id === id)?.tag ?? id);
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              decision: 'ALLOW',
              affectedTags: tags,
              text: isHinglish
                ? `Ji bilkul, ${tags.join(', ')} ko ${stopIntent ? 'safely rok diya gaya hai' : startIntent ? 'chalu kar diya gaya hai' : 'throttle kar diya gaya hai'}.`
                : `Done — ${tags.join(', ')} updated safely.`
            }
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              decision: 'INFO',
              text: isHinglish
                ? 'Kisi bhi machine ka naam likhein — jaise "conveyor ko rok do", "AGV roko", ya "Pump A dheere karo".'
                : 'Name any plant unit naturally — e.g. "stop the conveyors", "halt AGV", or "slow Pump A".'
            }
          ]);
        }
      }
    } finally {
      setIsCopilotSending(false);
    }
  };

  const commitAssetControl = async (
    asset: FactoryAssetSpec,
    action: string,
    params?: Record<string, number | string>
  ) => {
    if (isControlBusy) return;
    const baselines = getAssetTuneBaselines(asset);
    const profile = getMachineControlProfile(asset);
    const prevLive = liveOverridesRef.current[asset.id] ?? {
      status: asset.status,
      rpm: asset.rpm,
      pressure_bar: baselines.basePressureBar,
      temperature_c: baselines.baseTempC,
      fork_height_m: baselines.baseForkHeightM
    };
    const sc = inferAssetSafetyClass(asset);

    setIsControlBusy(true);
    setControlNotice(null);

    const payloadParams: Record<string, any> = {
      ...(params ?? {}),
      asset_tag: asset.tag,
      asset_name: asset.name,
      base_rpm: asset.rpm,
      base_pressure_bar: baselines.basePressureBar,
      base_temp_c: baselines.baseTempC,
      base_fork_height_m: baselines.baseForkHeightM,
      base_status: asset.status,
      safety_class: sc
    };

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(authHeadersProvider ? authHeadersProvider() : {})
      };
      const resp = await fetch(`${apiBaseUrl}/api/machinery/control`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          machine_id: asset.id,
          action,
          command_text: `Panel ${action} on ${asset.tag}`,
          parameters: payloadParams
        })
      });
      const data = await resp.json();

      if (resp.ok && data.success) {
        const nextSnap: LiveAssetState = data.updated_states?.[asset.id] ?? {
          status: data.machine?.status ?? prevLive.status,
          rpm: data.machine?.rpm ?? prevLive.rpm,
          pressure_bar: data.machine?.pressure_bar ?? prevLive.pressure_bar,
          temperature_c: data.machine?.temperature_c ?? prevLive.temperature_c,
          fork_height_m: data.machine?.fork_height_m ?? prevLive.fork_height_m
        };
        const updates = data.updated_states ?? { [asset.id]: nextSnap };
        setLiveOverrides((prev) => ({ ...prev, ...updates }));
        setDraftTune(null);
        onPlantStatesUpdated?.(updates);
        setControlNotice({
          type: 'ok',
          text: formatControlNotice(asset, nextSnap, baselines, profile)
        });
      } else {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: data.reason || data.message || `Safety policy blocked ${action} on ${asset.tag}.`
        });
      }
    } catch {
      // Fail-closed offline fallback mirroring backend safety guardrails
      if (sc === 'SAFETY_INTERLOCK' && (action === 'STOP' || action === 'EMERGENCY_SHUTDOWN')) {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: `${asset.tag} is a protected SIL-3 safety barrier and cannot be shut off.`
        });
        return;
      }
      if (asset.id === 'FLARE_502' && (action === 'STOP' || action === 'THROTTLE')) {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: 'FLR-502 cannot be extinguished while refining lines are pressurized.'
        });
        return;
      }
      if (asset.id === 'ELEC_902' && action === 'STOP') {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: 'Cutting 11kV Main Feeder MCC-902 under live load is blocked by safety policy.'
        });
        return;
      }
      if (params && typeof params.pressure_bar === 'number' && params.pressure_bar > baselines.mawpSafeBar) {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: `${params.pressure_bar.toFixed(1)} Bar exceeds MAWP limit (${baselines.mawpSafeBar} Bar) for ${asset.tag}.`
        });
        return;
      }
      if (params && typeof params.fork_height_m === 'number' && params.fork_height_m > baselines.maxForkHeightM) {
        setDraftTune(null);
        setControlNotice({
          type: 'deny',
          text: `${params.fork_height_m.toFixed(2)} m exceeds mast safety limit (${baselines.maxForkHeightM} m) for ${asset.tag}.`
        });
        return;
      }

      const curP = prevLive.pressure_bar ?? baselines.basePressureBar;
      const curT = prevLive.temperature_c ?? baselines.baseTempC;
      const curF = prevLive.fork_height_m ?? baselines.baseForkHeightM;
      const next: LiveAssetState = { ...prevLive };
      if (action === 'FORKS_UP') {
        const raiseStep = asset.id.startsWith('PJACK_') ? 0.14 : 0.75;
        next.fork_height_m = Math.min(baselines.maxForkHeightM, Math.round((curF + raiseStep) * 100) / 100);
        if (next.status === 'STOPPED') next.status = 'RUNNING';
      } else if (action === 'FORKS_DOWN') {
        const lowerStep = asset.id.startsWith('PJACK_') ? 0.14 : 0.75;
        next.fork_height_m = Math.max(0.0, Math.round((curF - lowerStep) * 100) / 100);
      } else if (action === 'STOP') {
        next.status = 'STOPPED';
        next.rpm = 0;
        next.pressure_bar = Math.max(0, Math.round(curP * 0.2 * 10) / 10);
      } else if (action === 'START') {
        next.status = 'RUNNING';
        next.rpm = baselines.baseRpm;
        next.pressure_bar = baselines.basePressureBar;
        next.temperature_c = baselines.baseTempC;
      } else if (action === 'THROTTLE') {
        next.status = 'THROTTLED';
        next.rpm = Math.round((prevLive.rpm || baselines.baseRpm) * 0.55);
        next.pressure_bar = Math.round(curP * 0.8 * 10) / 10;
      } else if (action === 'BOOST') {
        next.status = 'RUNNING';
        next.rpm = Math.min(baselines.maxRpm, Math.round((prevLive.rpm || baselines.baseRpm) * 1.2));
        next.pressure_bar = Math.min(baselines.mawpSafeBar, Math.round(curP * 1.15 * 10) / 10);
      } else if (action === 'PURGE_VALVE') {
        next.pressure_bar = Math.max(curP >= 1 ? 1.0 : 0.0, Math.round(curP * 0.65 * 10) / 10);
      } else if (action === 'COOLING_FLUSH') {
        next.temperature_c = Math.max(22.0, Math.round((curT - 12) * 10) / 10);
      } else if (action === 'HEAT_UP') {
        const hotTarget = Math.min(
          baselines.maxTempC - 2,
          Math.max(baselines.baseTempC + 26, Math.round(Math.max(curT, baselines.baseTempC) * 1.25 * 10) / 10)
        );
        next.temperature_c = hotTarget;
        if (next.status === 'STOPPED') next.status = 'RUNNING';
      } else if (action === 'SET_PARAM' && params) {
        if (typeof params.pressure_bar === 'number') next.pressure_bar = params.pressure_bar;
        if (typeof params.rpm === 'number') {
          next.rpm = Math.min(baselines.maxRpm, Math.max(0, Math.round(params.rpm)));
          if (next.rpm > 0 && next.status === 'STOPPED') next.status = 'RUNNING';
          if (next.rpm === 0 && baselines.baseRpm > 0) next.status = 'STOPPED';
        }
        if (typeof params.temperature_c === 'number') next.temperature_c = params.temperature_c;
        if (typeof params.fork_height_m === 'number') {
          next.fork_height_m = Math.min(
            baselines.maxForkHeightM,
            Math.max(0.0, Math.round(params.fork_height_m * 100) / 100)
          );
        }
      }
      const updates = { [asset.id]: next };
      setLiveOverrides((prev) => ({ ...prev, ...updates }));
      setDraftTune(null);
      onPlantStatesUpdated?.(updates);
      setControlNotice({
        type: 'ok',
        text: formatControlNotice(asset, next, baselines, profile)
      });
    } finally {
      setIsControlBusy(false);
    }
  };

  const activeSpecLive: LiveAssetState | null = selectedAsset
    ? liveOverrides[selectedAsset.id] ?? { status: selectedAsset.status, rpm: selectedAsset.rpm }
    : null;

  const livePressureBar =
    selectedAsset && selectedBaselines
      ? (draftTune?.id === selectedAsset.id
          ? draftTune.pressure_bar
          : activeSpecLive?.pressure_bar ?? selectedBaselines.basePressureBar)
      : 1.0;

  const liveRpmVal =
    selectedAsset && activeSpecLive
      ? (draftTune?.id === selectedAsset.id ? draftTune.rpm : activeSpecLive.rpm)
      : 0;

  const liveTempC =
    selectedAsset && selectedBaselines
      ? (draftTune?.id === selectedAsset.id
          ? draftTune.temperature_c
          : activeSpecLive?.temperature_c ?? selectedBaselines.baseTempC)
      : 25.0;

  const liveForkHeightM =
    selectedAsset && selectedBaselines
      ? (draftTune?.id === selectedAsset.id
          ? draftTune.fork_height_m
          : activeSpecLive?.fork_height_m ?? selectedBaselines.baseForkHeightM)
      : 0.25;

  return (
    <div
      className={`relative w-full overflow-hidden select-none bg-[#eef5fc] flex ${fullHeight ? 'h-full flex-1' : ''}`}
      style={fullHeight ? undefined : { height: `${height}px` }}
    >
      {/* Left / Center: Fullscreen Centered 3D WebGL Digital Twin Canvas */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Projected 3D HTML Label Layer */}
        <div
          ref={labelLayerRef}
          className="pointer-events-none absolute inset-0 overflow-hidden z-10"
        />

        {/* Compact Top Bar: Zones + Tour + Toggle Side Panel */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 bg-white/90 backdrop-blur-md border border-slate-200/90 shadow-md rounded-2xl px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 pr-2 mr-1 border-r border-slate-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-black tracking-tight text-slate-900">
                SMART FACTORY
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                {AI_CONTROLLABLE_ASSETS.length}
              </span>
            </div>

            {ZONE_PRESETS.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => flyToZone(z.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all ${
                  activeZone === z.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {z.shortLabel}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 bg-white/90 backdrop-blur-md border border-slate-200/90 shadow-md rounded-2xl px-2 py-1.5">
            <button
              type="button"
              onClick={() => stepTour(-1)}
              className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
              title="Previous Process Stage"
            >
              ◀
            </button>
            <span className="text-[10px] font-extrabold text-slate-700 px-1">
              {currentTourIdx >= 0 ? `${currentTourIdx + 1}/${TOUR_STEPS.length}` : 'Tour'}
            </span>
            <button
              type="button"
              onClick={() => stepTour(1)}
              className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-sky-600 hover:bg-sky-700 text-white"
              title="Next Process Stage"
            >
              ▶
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                showLabels
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              Tags
            </button>

            <button
              type="button"
              onClick={() => {
                const next: RoofMode =
                  roofMode === 'skylight' ? 'closed' : roofMode === 'closed' ? 'open' : 'skylight';
                setRoofMode(next);
                runtimeRef.current?.setRoofMode(next);
              }}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                roofMode === 'closed'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : roofMode === 'open'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-sky-50 text-sky-700 border-sky-200'
              }`}
              title="Toggle Closed Factory Roofs (Skylight / Closed / Open)"
            >
              Roof: {roofMode === 'skylight' ? 'Skylight' : roofMode === 'closed' ? 'Closed' : 'Open'}
            </button>

            <button
              type="button"
              onClick={() => window.open('/simready_showcase.html', '_blank')}
              className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
              title="Open Standalone Twin"
            >
              ↗
            </button>

            {!copilotOpen && (
              <button
                type="button"
                onClick={() => setCopilotOpen(true)}
                className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-slate-900 text-white hover:bg-slate-700"
              >
                AI Copilot
              </button>
            )}
          </div>
        </div>

        {/* Loading Progress Overlay */}
        {!isReady && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/80 backdrop-blur-xs">
            <div className="bg-white border border-slate-200 shadow-xl rounded-2xl px-6 py-4 text-center max-w-sm">
              <div className="text-xs font-black tracking-wide text-slate-900 uppercase mb-2">
                Assembling NVIDIA SimReady Digital Twin
              </div>
              <div className="w-64 h-2 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                <div
                  className="h-full bg-sky-600 transition-all duration-200"
                  style={{ width: `${Math.round((loadProgress.loaded / loadProgress.total) * 100)}%` }}
                />
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                Mounting {loadProgress.loaded} / {loadProgress.total} factory assets...
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right-Side Clean Uncluttered Universal AI Plant Copilot Panel */}
      {copilotOpen && (
        <aside className="w-[345px] lg:w-[375px] shrink-0 h-full bg-white border-l border-slate-200 flex flex-col z-20">
          {/* Clean Panel Header */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <div>
                <h3 className="text-xs font-black text-slate-900 tracking-tight">
                  Plant AI Copilot
                </h3>
                <p className="text-[10px] text-slate-500 font-medium">
                  Universal control · Local LLM &amp; Safety Guard
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCopilotOpen(false)}
              className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-xs font-bold"
              title="Collapse Side Panel"
            >
              ✕
            </button>
          </div>

          {/* Per-Machine Parameter & Action Controls Just Above Chat UI (All 93 Assets) */}
          <div className="mx-3 mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            {/* Grouped Machine Selector (Works Even Before Clicking 3D Canvas) */}
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select machine to control"
                value={selectedAsset?.id ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) focusAsset(val);
                  else flyToZone('ALL');
                }}
                className="flex-1 min-w-0 bg-white border border-slate-200 focus:border-sky-600 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 outline-none cursor-pointer"
              >
                <option value="">Pick any machine to tune ({AI_CONTROLLABLE_ASSETS.length})...</option>
                {assetsByZone.map(({ zone, assets }) => (
                  <optgroup key={zone.id} label={zone.label}>
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.tag} — {a.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {selectedAsset && (
                <button
                  type="button"
                  onClick={() => flyToZone('ALL')}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
                  title="Return to full factory view"
                >
                  Overview
                </button>
              )}
            </div>

            {!selectedAsset && (
              <div className="mt-2">
                <div className="text-[10px] text-slate-500 font-medium mb-1.5">
                  Click any 3D unit or quick-pick below for machine-specific controls:
                </div>
                <div className="flex flex-wrap gap-1">
                  {QUICK_TUNE_IDS.map((qid) => {
                    const spec = AI_CONTROLLABLE_ASSETS.find((a) => a.id === qid) ?? FACTORY_ASSETS.find((a) => a.id === qid);
                    if (!spec) return null;
                    return (
                      <button
                        key={qid}
                        type="button"
                        onClick={() => focusAsset(qid)}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-sky-500 hover:bg-sky-50 text-[10px] font-bold text-slate-700 transition-colors"
                      >
                        {spec.tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedAsset && activeSpecLive && selectedBaselines && selectedProfile && (() => {
              const modeBtns = getQuickModeButtons(selectedProfile, selectedAsset);
              const gridCls =
                modeBtns.length <= 2
                  ? 'grid-cols-2'
                  : modeBtns.length === 3
                  ? 'grid-cols-3'
                  : modeBtns.length === 4
                  ? 'grid-cols-4'
                  : modeBtns.length === 5
                  ? 'grid-cols-5'
                  : 'grid-cols-6';
              const showForkSlider = selectedProfile === 'FORKLIFT';
              const showPressureSlider = selectedProfile === 'PROCESS' || selectedProfile === 'TANK_STATIC';
              const showSpeedSlider =
                selectedProfile === 'FORKLIFT' ||
                selectedProfile === 'CONVEYOR' ||
                selectedProfile === 'ROBOT_AGV' ||
                selectedProfile === 'VEHICLE' ||
                ((selectedProfile === 'PROCESS' || selectedProfile === 'COOLING') &&
                  selectedBaselines.baseRpm > 0);
              const showTempSlider =
                selectedProfile === 'PROCESS' ||
                selectedProfile === 'COOLING' ||
                selectedProfile === 'TANK_STATIC';
              const speedLabel =
                selectedAsset.id.startsWith('CRANE_')
                  ? 'Hoist Spd'
                  : selectedProfile === 'CONVEYOR'
                  ? 'Belt Spd'
                  : selectedProfile === 'FORKLIFT' || selectedProfile === 'VEHICLE'
                  ? 'Drive Spd'
                  : selectedProfile === 'COOLING'
                  ? 'Fan Spd'
                  : 'Speed';
              const hasAnySlider = showForkSlider || showPressureSlider || showSpeedSlider || showTempSlider;

              const updateDraft = (patch: Partial<NonNullable<typeof draftTune>>) =>
                setDraftTune({
                  id: selectedAsset.id,
                  pressure_bar: patch.pressure_bar ?? livePressureBar,
                  rpm: patch.rpm ?? liveRpmVal,
                  temperature_c: patch.temperature_c ?? liveTempC,
                  fork_height_m: patch.fork_height_m ?? liveForkHeightM
                });

              return (
              <div className="mt-2 space-y-2">
                {/* Identity & Reset Strip */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black shrink-0">
                      {selectedAsset.tag}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 ${
                        activeSpecLive.status === 'RUNNING'
                          ? 'bg-emerald-100 text-emerald-800'
                          : activeSpecLive.status === 'THROTTLED'
                          ? 'bg-amber-100 text-amber-800'
                          : activeSpecLive.status === 'STANDBY'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {activeSpecLive.status}
                    </span>
                    {showPressureSlider && livePressureBar > selectedBaselines.basePressureBar * 1.18 && (
                      <span className="px-1 py-0.5 rounded bg-amber-100 text-amber-900 text-[8px] font-black uppercase shrink-0">
                        HIGH P
                      </span>
                    )}
                    {showTempSlider && activeSpecLive.status !== 'STOPPED' && liveTempC - selectedBaselines.baseTempC >= 15 && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[8px] font-black uppercase tracking-wide animate-pulse shrink-0">
                        HOT
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isControlBusy}
                    onClick={() =>
                      commitAssetControl(selectedAsset, 'SET_PARAM', {
                        pressure_bar: selectedBaselines.basePressureBar,
                        rpm: selectedBaselines.baseRpm,
                        temperature_c: selectedBaselines.baseTempC,
                        fork_height_m: selectedBaselines.baseForkHeightM,
                        status: selectedAsset.status
                      })
                    }
                    className="text-[9px] font-bold text-slate-500 hover:text-sky-700 shrink-0 disabled:opacity-40"
                    title="Restore nominal operating setpoints"
                  >
                    Reset Nominal
                  </button>
                </div>

                {/* Machine-Specific Quick Operating Mode Buttons */}
                <div className={`grid ${gridCls} gap-1`}>
                  {modeBtns.map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      disabled={isControlBusy}
                      onClick={() => commitAssetControl(selectedAsset, btn.action)}
                      className={`py-0.5 rounded-md border text-[9px] font-extrabold transition-colors disabled:opacity-40 ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* Machine-Specific Parameter Sliders */}
                {hasAnySlider ? (
                  <div className="space-y-1.5 bg-white border border-slate-200/80 rounded-lg p-2">
                    {showForkSlider && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-[54px] font-bold text-slate-500 shrink-0">Fork Ht</span>
                        <button
                          type="button"
                          aria-label="Lower forks"
                          disabled={isControlBusy || liveForkHeightM <= 0}
                          onClick={() => {
                            const nextF = Math.max(0, Math.round((liveForkHeightM - selectedBaselines.stepForkM) * 100) / 100);
                            commitAssetControl(selectedAsset, 'SET_PARAM', { fork_height_m: nextF });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          aria-label="Fork height slider"
                          type="range"
                          min={0}
                          max={selectedBaselines.maxForkHeightM}
                          step={selectedBaselines.stepForkM}
                          value={Math.min(selectedBaselines.maxForkHeightM, Math.max(0, liveForkHeightM))}
                          onChange={(e) => updateDraft({ fork_height_m: Number.parseFloat(e.target.value) })}
                          onPointerUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', { fork_height_m: draftTune.fork_height_m });
                            }
                          }}
                          onKeyUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', { fork_height_m: draftTune.fork_height_m });
                            }
                          }}
                          className="flex-1 min-w-0 accent-sky-600 h-1.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          aria-label="Raise forks"
                          disabled={isControlBusy}
                          onClick={() => {
                            const nextF = Math.min(
                              selectedBaselines.maxForkHeightM,
                              Math.round((liveForkHeightM + selectedBaselines.stepForkM) * 100) / 100
                            );
                            commitAssetControl(selectedAsset, 'SET_PARAM', { fork_height_m: nextF });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-sky-100 font-black text-slate-800 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          +
                        </button>
                        <span className="w-[66px] text-right font-extrabold text-slate-900 tabular-nums shrink-0 truncate">
                          {liveForkHeightM.toFixed(2)} m
                        </span>
                      </div>
                    )}

                    {showPressureSlider && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-[54px] font-bold text-slate-500 shrink-0">Pressure</span>
                        <button
                          type="button"
                          aria-label="Decrease pressure"
                          disabled={isControlBusy || livePressureBar <= 0}
                          onClick={() => {
                            const nextP = Math.max(0, Math.round((livePressureBar - selectedBaselines.stepP) * 10) / 10);
                            commitAssetControl(selectedAsset, 'SET_PARAM', { pressure_bar: nextP });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          aria-label="Pressure slider"
                          type="range"
                          min={0}
                          max={selectedBaselines.mawpSafeBar}
                          step={selectedBaselines.stepP}
                          value={Math.min(selectedBaselines.mawpSafeBar, livePressureBar)}
                          onChange={(e) => updateDraft({ pressure_bar: Number.parseFloat(e.target.value) })}
                          onPointerUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', {
                                pressure_bar: draftTune.pressure_bar
                              });
                            }
                          }}
                          onKeyUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', {
                                pressure_bar: draftTune.pressure_bar
                              });
                            }
                          }}
                          className="flex-1 min-w-0 accent-sky-600 h-1.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          aria-label="Increase pressure"
                          disabled={isControlBusy}
                          onClick={() => {
                            const nextP = Math.round((livePressureBar + selectedBaselines.stepP) * 10) / 10;
                            commitAssetControl(selectedAsset, 'SET_PARAM', { pressure_bar: nextP });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-sky-100 font-black text-slate-800 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          +
                        </button>
                        <span className="w-[66px] text-right font-extrabold text-slate-900 tabular-nums shrink-0 truncate">
                          {livePressureBar.toFixed(1)} {selectedBaselines.pressureUnit}
                        </span>
                      </div>
                    )}

                    {showSpeedSlider && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-[54px] font-bold text-slate-500 shrink-0">{speedLabel}</span>
                        <button
                          type="button"
                          aria-label="Decrease RPM"
                          disabled={isControlBusy || liveRpmVal <= 0}
                          onClick={() => {
                            const nextRpm = Math.max(0, Math.round(liveRpmVal - selectedBaselines.stepRpm));
                            commitAssetControl(selectedAsset, 'SET_PARAM', { rpm: nextRpm });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          aria-label="Speed RPM slider"
                          type="range"
                          min={0}
                          max={selectedBaselines.maxRpm}
                          step={selectedBaselines.stepRpm}
                          value={Math.min(selectedBaselines.maxRpm, liveRpmVal)}
                          onChange={(e) => updateDraft({ rpm: Number.parseInt(e.target.value, 10) })}
                          onPointerUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', { rpm: draftTune.rpm });
                            }
                          }}
                          onKeyUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', { rpm: draftTune.rpm });
                            }
                          }}
                          className="flex-1 min-w-0 accent-emerald-600 h-1.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          aria-label="Increase RPM"
                          disabled={isControlBusy}
                          onClick={() => {
                            const nextRpm = Math.round(liveRpmVal + selectedBaselines.stepRpm);
                            commitAssetControl(selectedAsset, 'SET_PARAM', { rpm: nextRpm });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-emerald-100 font-black text-slate-800 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          +
                        </button>
                        <span className="w-[66px] text-right font-extrabold text-slate-900 tabular-nums shrink-0 truncate">
                          {liveRpmVal} RPM
                        </span>
                      </div>
                    )}

                    {showTempSlider && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-[54px] font-bold text-slate-500 shrink-0">Temp</span>
                        <button
                          type="button"
                          aria-label="Decrease temperature"
                          disabled={isControlBusy || liveTempC <= 15}
                          onClick={() => {
                            const nextT = Math.max(15, Math.round((liveTempC - selectedBaselines.stepT) * 10) / 10);
                            commitAssetControl(selectedAsset, 'SET_PARAM', { temperature_c: nextT });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          aria-label="Temperature slider"
                          type="range"
                          min={15}
                          max={selectedBaselines.maxTempC}
                          step={selectedBaselines.stepT}
                          value={Math.min(selectedBaselines.maxTempC, Math.max(15, liveTempC))}
                          onChange={(e) => updateDraft({ temperature_c: Number.parseFloat(e.target.value) })}
                          onPointerUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', {
                                temperature_c: draftTune.temperature_c
                              });
                            }
                          }}
                          onKeyUp={() => {
                            if (draftTune?.id === selectedAsset.id) {
                              commitAssetControl(selectedAsset, 'SET_PARAM', {
                                temperature_c: draftTune.temperature_c
                              });
                            }
                          }}
                          className="flex-1 min-w-0 accent-amber-600 h-1.5 cursor-pointer"
                        />
                        <button
                          type="button"
                          aria-label="Increase temperature"
                          disabled={isControlBusy}
                          onClick={() => {
                            const nextT = Math.round((liveTempC + selectedBaselines.stepT) * 10) / 10;
                            commitAssetControl(selectedAsset, 'SET_PARAM', { temperature_c: nextT });
                          }}
                          className="w-5 h-5 rounded bg-slate-100 hover:bg-amber-100 font-black text-slate-800 flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          +
                        </button>
                        <span className="w-[66px] text-right font-extrabold text-slate-900 tabular-nums shrink-0 truncate">
                          {liveTempC.toFixed(1)} {selectedBaselines.tempUnit}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2 py-1.5 text-[10px] font-medium text-slate-600">
                    {selectedProfile === 'CREW'
                      ? `${selectedAsset.name} · Toggle duty assignment above`
                      : `${selectedAsset.name} · ${selectedAsset.pressure} · ${selectedAsset.temp}`}
                  </div>
                )}

                {controlNotice && (
                  <div
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold leading-snug border ${
                      controlNotice.type === 'deny'
                        ? 'bg-rose-50 text-rose-900 border-rose-200'
                        : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    }`}
                  >
                    {controlNotice.text}
                  </div>
                )}

                {CORE_WORKBENCH_IDS.has(selectedAsset.id) && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-200/70">
                    {onOpenDiagnostics && (
                      <button
                        type="button"
                        onClick={() => onOpenDiagnostics(selectedAsset.id)}
                        className="text-[10px] font-bold text-sky-700 hover:underline"
                      >
                        ISO FFT
                      </button>
                    )}
                    {onOpenReplay && (
                      <button
                        type="button"
                        onClick={() => onOpenReplay(selectedAsset.id)}
                        className="text-[10px] font-bold text-slate-600 hover:underline"
                      >
                        Replay
                      </button>
                    )}
                    {onOpenWorkOrder && (
                      <button
                        type="button"
                        onClick={() => onOpenWorkOrder(selectedAsset.id)}
                        className="text-[10px] font-bold text-amber-700 hover:underline ml-auto"
                      >
                        CMMS Order
                      </button>
                    )}
                  </div>
                )}
              </div>
              );
            })()}
          </div>

          {/* Clean Universal AI Conversation Stream */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[12px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 text-white rounded-br-xs font-medium'
                      : m.decision === 'DENY'
                      ? 'bg-rose-50/90 border border-rose-200 text-rose-950 rounded-bl-xs'
                      : m.decision === 'ALLOW'
                      ? 'bg-emerald-50/80 border border-emerald-200 text-slate-900 rounded-bl-xs'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-700 rounded-bl-xs'
                  }`}
                >
                  {m.role === 'assistant' && m.decision && m.decision !== 'INFO' && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                          m.decision === 'DENY'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {m.decision === 'DENY' ? 'Safety Refusal' : 'Executed'}
                      </span>
                      {m.affectedTags && (
                        <span className="text-[10px] font-bold text-slate-600">
                          {m.affectedTags.join(' · ')}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              </div>
            ))}

            {isCopilotSending && (
              <div className="flex items-start">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl rounded-bl-xs px-3.5 py-2 text-[11px] font-medium text-slate-500">
                  Checking safety policy &amp; responding...
                </div>
              </div>
            )}
          </div>

          {/* Machine-Adaptive Natural-Language Hint Chips (uncluttered single row) */}
          <div className="px-3 pb-1.5 flex flex-wrap gap-1">
            {promptSuggestions.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => submitUniversalPrompt(sample)}
                disabled={isCopilotSending}
                className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-semibold transition-colors disabled:opacity-50"
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Clean Bottom Prompt Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitUniversalPrompt(promptInput);
            }}
            className="p-3 border-t border-slate-100 bg-white flex items-center gap-1.5"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={getControlPlaceholder(selectedAsset)}
              className="flex-1 bg-slate-50 border border-slate-200 focus:border-sky-600 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none"
            />
            <button
              type="submit"
              disabled={isCopilotSending || !promptInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold transition-colors"
            >
              Send
            </button>
          </form>
        </aside>
      )}
    </div>
  );
};
