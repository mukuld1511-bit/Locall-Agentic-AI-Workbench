import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Activity,
  Bot,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Shield,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Unlock,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  FactoryZoneId,
  LiveMachineState,
  OllamaModelInfo,
  SMART_MACHINES,
  SmartMachineSpec,
  WorkflowStatus,
  ZONE_CAMERA_PRESETS,
} from '../factory/smartFactoryCatalog';
import {
  buildSmartFactoryScene,
  SmartFactoryRuntime,
  stepSmartFactoryAnimations,
} from '../factory/smartFactoryScene';
import { RichMarkdown } from './RichMarkdown';

export interface MachineCanvasProps {
  machineId?: string;
  status?: string;
  rpm?: number;
  plantStatusMap?: Record<string, any>;
  activeWorkflow?: WorkflowStatus | null;
  ollamaModels?: OllamaModelInfo[];
  apiBaseUrl?: string;
  authHeadersProvider?: () => Record<string, string>;
  onPlantStatesUpdated?: (updates: Record<string, any>) => void;
  height?: number;
  fullHeight?: boolean;
  theme?: 'light' | 'dark';
  clearanceRole?: string;
  onSelectMachine?: (machineId: string) => void;
  onExecuteCommand?: (cmd: string) => void;
  onMachineControlAction?: (machineId: string, action: string, promptText: string, params?: Record<string, any>) => void;
  onOpenDiagnostics?: (machineId: string) => void;
  onOpenReplay?: (machineId: string) => void;
  onOpenWorkOrder?: (machineId: string) => void;
}

interface ToolTraceItem {
  tool: string;
  arguments: Record<string, any>;
  ok: boolean;
  denied: boolean;
  result: any;
}

interface CopilotMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  decision?: 'ALLOW' | 'DENY' | 'INFO' | 'ERROR';
  engine?: string;
  timingMs?: number;
  toolTrace?: ToolTraceItem[];
}

const DEFAULT_STATES: Record<string, LiveMachineState> = Object.fromEntries(
  SMART_MACHINES.map((spec) => [
    spec.id,
    {
      id: spec.id,
      tag: spec.tag,
      name: spec.name,
      unit: spec.unit,
      kind: spec.kind,
      status: 'RUNNING',
      rpm: spec.kind === 'cnc' ? 8400 : 480,
      temperature_c: spec.kind === 'cnc' ? 54.6 : 34.0,
      pressure_bar: 6.0,
      vibration_mms: 0.7,
      power_kw: spec.kind === 'cnc' ? 16.4 : 3.2,
      health_index: 96.0,
      active_bay: 'A1',
      pos_x: -10.8,
      pos_z: -2.0,
      waypoint_name: 'ASRS_DOCK',
      belt_speed_mps: 0.85,
      diverter_mode: 'AUTO',
      laser_scan_active: true,
      pose_name: 'AUTO_TEND',
      joint_base_deg: 85,
      joint_shoulder_deg: -14,
      joint_elbow_deg: 36,
      joint_wrist_deg: 0,
      gripper_open: true,
      spindle_rpm: 8400,
      feed_rate_mm_min: 2400,
      door_open: false,
      coolant_active: true,
      loaded_part: 'Aluminum 6061 Billet',
      laser_power_w: 1850,
      chuck_rpm: 45,
      fume_extractor_on: true,
      pallet_count: 4,
      cycle_rate_ppm: 12,
      chiller_rpm: 1480,
      total_facility_kw: 45.1,
      grid_mode: 'GRID_SYNC',
      battery_soc_pct: 88,
    } as LiveMachineState,
  ])
);

function getHeadlineMetric(s: LiveMachineState | undefined): string {
  if (!s) return 'RUNNING';
  if (s.status === 'STOPPED' || s.status === 'TRIPPED') return s.status;
  switch (s.kind) {
    case 'cnc':
      return `${s.spindle_rpm ?? s.rpm} RPM · ${s.temperature_c ?? 54}°C`;
    case 'laser':
      return `${s.laser_power_w ?? 0}W · ${s.chuck_rpm ?? 0} RPM`;
    case 'amr':
      return `${s.waypoint_name ?? 'IDLE'} (${(s.pos_x ?? 0).toFixed(1)}, ${(s.pos_z ?? 0).toFixed(1)})`;
    case 'robot_arm':
      return `${s.pose_name || 'CUSTOM'} · ${Math.round(s.joint_base_deg ?? 0)}°`;
    case 'asrs':
      return `Bay ${s.active_bay || 'A1'} · ${s.holding_item ? 'LOADED' : 'READY'}`;
    case 'conveyor':
      return `${(s.belt_speed_mps ?? 0).toFixed(1)} m/s · ${s.diverter_mode || 'AUTO'}`;
    case 'palletizer':
      return `${s.pallet_count ?? 0}/12 Crates · ${s.cycle_rate_ppm ?? 0}/m`;
    case 'utility':
      return `${(s.total_facility_kw ?? 45).toFixed(1)} kW · ${s.grid_mode || 'GRID'}`;
  }
}

export const ThreeMachineCanvas: React.FC<MachineCanvasProps> = ({
  machineId,
  plantStatusMap,
  activeWorkflow: externalWorkflow,
  ollamaModels: externalModels,
  apiBaseUrl = 'http://127.0.0.1:8088',
  authHeadersProvider,
  onPlantStatesUpdated,
  height = 640,
  fullHeight = false,
  clearanceRole = 'ADMIN',
  onSelectMachine,
  onOpenDiagnostics,
  onOpenReplay,
  onOpenWorkOrder,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const labelLayerRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [selectedId, setSelectedId] = useState<string>(machineId || 'CNC_MILL_01');
  const [activeZone, setActiveZone] = useState<FactoryZoneId>('ALL');
  const [showLabels, setShowLabels] = useState(true);
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [promptInput, setPromptInput] = useState('');
  const [lastRoutedEngine, setLastRoutedEngine] = useState<string>('Organizer-500M → 80B/70B (256K)');
  const [executionMode, setExecutionMode] = useState<'POLICY_GUARDED' | 'AUTONOMOUS_FREE'>('AUTONOMOUS_FREE');
  const [localStates, setLocalStates] = useState<Record<string, LiveMachineState>>(DEFAULT_STATES);
  const [workflow, setWorkflow] = useState<WorkflowStatus | null>(externalWorkflow || null);
  const [messages, setMessages] = useState<CopilotMsg[]>([
    {
      id: 'init',
      role: 'assistant',
      decision: 'INFO',
      text: 'Autonomous Microfactory Local LLM Agent ready. Ask me in natural English or Hinglish to calculate machining parameters in Python, inspect SQLite DB records, move AMR/Robot joints to custom coordinates, or compose full multi-step production pipelines.',
    },
  ]);

  const statesRef = useRef<Record<string, LiveMachineState>>(localStates);
  statesRef.current = localStates;
  const selectedIdRef = useRef<string>(selectedId);
  selectedIdRef.current = selectedId;
  const showLabelsRef = useRef<boolean>(showLabels);
  showLabelsRef.current = showLabels;

  const cameraGoalRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(0, 17.5, 22.5),
    target: new THREE.Vector3(0, 1.5, -0.5),
  });

  // Sync external states & models
  useEffect(() => {
    if (machineId && SMART_MACHINES.some((m) => m.id === machineId)) {
      setSelectedId(machineId);
    }
  }, [machineId]);

  useEffect(() => {
    if (plantStatusMap && Object.keys(plantStatusMap).length > 0) {
      setLocalStates((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(plantStatusMap)) {
          if (prev[k] && v && typeof v === 'object') {
            next[k] = { ...prev[k], ...(v as Partial<LiveMachineState>) };
          }
        }
        return next;
      });
    }
  }, [plantStatusMap]);

  useEffect(() => {
    if (externalWorkflow) setWorkflow(externalWorkflow);
  }, [externalWorkflow]);

  useEffect(() => {
    fetch(`${apiBaseUrl}/api/llm/models`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.default_model) {
          setLastRoutedEngine(`Organizer-500M → ${d.default_model}`);
        }
      })
      .catch(() => {});
  }, [apiBaseUrl, externalModels]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const selectedSpec: SmartMachineSpec = useMemo(
    () => SMART_MACHINES.find((m) => m.id === selectedId) || SMART_MACHINES[4],
    [selectedId]
  );
  const selectedLive = localStates[selectedSpec.id] || DEFAULT_STATES[selectedSpec.id];
  const facilityKw = localStates.UTILITY_GRID_01?.total_facility_kw ?? 45.1;

  const flyToZone = (zoneId: FactoryZoneId) => {
    setActiveZone(zoneId);
    const preset = ZONE_CAMERA_PRESETS.find((z) => z.id === zoneId) || ZONE_CAMERA_PRESETS[0];
    cameraGoalRef.current = {
      active: true,
      pos: new THREE.Vector3(...preset.cameraPos),
      target: new THREE.Vector3(...preset.target),
    };
  };

  const focusMachine = (id: string) => {
    setSelectedId(id);
    onSelectMachine?.(id);
    const spec = SMART_MACHINES.find((m) => m.id === id);
    if (!spec) return;
    const live = statesRef.current[id];
    const wx = id === 'AMR_SHUTTLE_01' ? (live?.pos_x ?? spec.position[0]) : spec.position[0];
    const wz = id === 'AMR_SHUTTLE_01' ? (live?.pos_z ?? spec.position[2]) : spec.position[2];
    cameraGoalRef.current = {
      active: true,
      pos: new THREE.Vector3(wx + spec.focusOffset[0], spec.focusOffset[1], wz + spec.focusOffset[2]),
      target: new THREE.Vector3(wx, 1.35, wz),
    };
  };

  // Three.js WebGL2 Hardware Renderer Setup (Zero DOM Thrash!)
  useEffect(() => {
    const container = containerRef.current;
    const labelLayer = labelLayerRef.current;
    if (!container || !labelLayer) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    scene.fog = new THREE.FogExp2(0x0f172a, 0.0082);

    let vpW = Math.max(container.clientWidth, 400);
    let vpH = Math.max(container.clientHeight, 400);

    const camera = new THREE.PerspectiveCamera(44, vpW / vpH, 0.1, 120);
    camera.position.set(0.6, 18.2, 23.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(vpW, vpH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x334155, 1.05);
    scene.add(hemi);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.05);
    dirLight.position.set(14, 24, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.025;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 70;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 16;
    dirLight.shadow.camera.bottom = -16;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
    rimLight.position.set(-16, 14, -14);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 4;
    controls.maxDistance = 48;
    controls.target.set(0.6, 1.4, -0.4);
    controls.update();

    const stopFly = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', stopFly);

    const runtime: SmartFactoryRuntime = buildSmartFactoryScene(scene);

    // Create 8 floating label DOM pills once (GPU transform-only updates!)
    labelLayer.innerHTML = '';
    const pillEls = runtime.labels.map((lbl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'pointer-events-auto absolute top-0 left-0 px-2 py-0.5 rounded-md border border-slate-300 bg-white/90 text-slate-900 shadow-sm text-[10px] font-mono font-bold flex items-center gap-1.5 cursor-pointer will-change-transform hover:bg-white transition-colors';
      btn.style.transform = 'translate3d(-999px,-999px,0)';
      const dot = document.createElement('span');
      dot.className = 'w-2 h-2 rounded-full bg-emerald-500 shrink-0';
      const txt = document.createElement('span');
      txt.textContent = lbl.tag;
      btn.append(dot, txt);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        focusMachine(lbl.id);
      });
      labelLayer.appendChild(btn);
      return { id: lbl.id, anchor: lbl.anchor, el: btn, dot, txt, lastX: -999, lastY: -999, lastStatus: '', lastSel: false };
    });

    // Raycast click-to-select machine in 3D
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPtrDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPtrUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(runtime.pickables, true);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.machineId;
        if (hitId) focusMachine(hitId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPtrDown);
    renderer.domElement.addEventListener('pointerup', onPtrUp);

    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r || r.width < 10 || r.height < 10) return;
      vpW = r.width;
      vpH = r.height;
      camera.aspect = vpW / vpH;
      camera.updateProjectionMatrix();
      renderer.setSize(vpW, vpH);
    });
    ro.observe(container);

    const projVec = new THREE.Vector3();
    let rafId = 0;
    let lastT = performance.now();
    const startT = lastT;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(Math.max((now - lastT) / 1000, 0.001), 0.05);
      const elapsed = (now - startT) / 1000;
      lastT = now;

      if (cameraGoalRef.current.active) {
        const camAlpha = 1 - Math.exp(-5.8 * dt);
        camera.position.lerp(cameraGoalRef.current.pos, camAlpha);
        controls.target.lerp(cameraGoalRef.current.target, camAlpha);
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.06) {
          cameraGoalRef.current.active = false;
        }
      }
      controls.update();

      stepSmartFactoryAnimations(runtime, dt, elapsed, statesRef.current, selectedIdRef.current);

      // Update cached GPU-only transforms ONLY when position moves >0.5px
      const visibleLabels = showLabelsRef.current;
      for (const p of pillEls) {
        if (!visibleLabels) {
          if (p.lastX !== -9999) {
            p.el.style.transform = 'translate3d(-9999px,-9999px,0)';
            p.lastX = -9999;
          }
          continue;
        }
        p.anchor.getWorldPosition(projVec);
        projVec.project(camera);
        if (projVec.z > 1) {
          if (p.lastX !== -9999) {
            p.el.style.transform = 'translate3d(-9999px,-9999px,0)';
            p.lastX = -9999;
          }
          continue;
        }
        const sx = Math.round((projVec.x * 0.5 + 0.5) * vpW);
        const sy = Math.round((-projVec.y * 0.5 + 0.5) * vpH);
        if (Math.abs(sx - p.lastX) > 0.5 || Math.abs(sy - p.lastY) > 0.5) {
          p.el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          p.lastX = sx;
          p.lastY = sy;
        }
        const live = statesRef.current[p.id];
        const st = live?.status || 'RUNNING';
        const isSel = selectedIdRef.current === p.id;
        if (st !== p.lastStatus || isSel !== p.lastSel) {
          p.lastStatus = st;
          p.lastSel = isSel;
          p.dot.className = `w-2 h-2 rounded-full shrink-0 ${
            st === 'RUNNING' ? 'bg-emerald-500' : st === 'THROTTLED' ? 'bg-amber-500' : 'bg-rose-500'
          }`;
          p.el.style.borderColor = isSel ? '#0284c7' : '#cbd5e1';
          p.el.style.boxShadow = isSel ? '0 0 0 2px rgba(2,132,199,0.35)' : '';
        }
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', stopFly);
      renderer.domElement.removeEventListener('pointerdown', onPtrDown);
      renderer.domElement.removeEventListener('pointerup', onPtrUp);
      controls.dispose();
      runtime.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Direct backend actuator call from inspector buttons/sliders
  const sendDirectControl = async (id: string, action: string, params: Record<string, any> = {}, note?: string) => {
    const hdrs = authHeadersProvider ? authHeadersProvider() : {};
    try {
      const r = await fetch(`${apiBaseUrl}/api/machinery/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...hdrs },
        body: JSON.stringify({
          machine_id: id,
          action,
          command_text: note || `${action} on ${id}`,
          parameters: params,
          execution_mode: executionMode,
        }),
      });
      const d = await r.json();
      if (d?.updated_states) {
        setLocalStates((prev) => ({ ...prev, ...d.updated_states }));
        onPlantStatesUpdated?.(d.updated_states);
      }
      if (!r.ok) {
        setMessages((prev) => [
          ...prev,
          { id: `${Date.now()}`, role: 'assistant', decision: 'DENY', text: d.message || d.reason || 'Blocked by Policy' },
        ]);
      }
    } catch {}
  };

  // Send free-form request to the Local Ollama Tool-Calling Agent
  const handleSendPrompt = async (customPrompt?: string) => {
    const text = (customPrompt ?? promptInput).trim();
    if (!text || isSending) return;
    if (!customPrompt) setPromptInput('');
    const userMsg: CopilotMsg = { id: `u_${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    const hdrs = authHeadersProvider ? authHeadersProvider() : {};
    const histPayload = messages
      .filter((m) => m.id !== 'init')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }));

    try {
      const r = await fetch(`${apiBaseUrl}/api/machinery/copilot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...hdrs },
        body: JSON.stringify({
          prompt: text,
          focused_asset_id: selectedSpec.id,
          execution_mode: executionMode,
          history: histPayload,
        }),
      });
      const d = await r.json();
      if (d?.plant_states) {
        setLocalStates((prev) => ({ ...prev, ...d.plant_states }));
        onPlantStatesUpdated?.(d.plant_states);
      } else if (d?.updated_states) {
        setLocalStates((prev) => ({ ...prev, ...d.updated_states }));
        onPlantStatesUpdated?.(d.updated_states);
      }
      if (d?.active_workflow) {
        setWorkflow(d.active_workflow);
      }
      const orgPrefix = d?.organizer_model ? 'Organizer-500M → ' : '';
      const routeLabel = d?.route_role ? `${orgPrefix}${d.route_role.toUpperCase()} · ${d?.llm_engine || '80B'}` : d?.llm_engine || lastRoutedEngine;
      if (routeLabel) setLastRoutedEngine(routeLabel);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: d?.human_reply || 'Completed.',
          decision: d?.denied ? 'DENY' : d?.decision === 'ERROR' ? 'ERROR' : 'ALLOW',
          engine: routeLabel,
          timingMs: d?.timing_ms,
          toolTrace: d?.tool_trace || [],
        },
      ]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'assistant', decision: 'ERROR', text: `Copilot request failed: ${e.message}` },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const cancelWorkflow = async () => {
    const hdrs = authHeadersProvider ? authHeadersProvider() : {};
    const r = await fetch(`${apiBaseUrl}/api/machinery/workflow/cancel`, { method: 'POST', headers: hdrs });
    if (r.ok) setWorkflow(await r.json());
  };

  return (
    <div
      className="relative w-full overflow-hidden flex bg-[#eef4fa] font-mono select-none"
      style={{ height: fullHeight ? '100%' : `${height}px` }}
    >
      {/* ─── 3D VIEWPORT AREA ─── */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div ref={containerRef} className="w-full h-full" />
        <div ref={labelLayerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />

        {/* TOP LEFT: Zone Presets & Power Load */}
        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[75%]">
          <div className="px-2.5 py-1 bg-black text-[#00F0FF] border-2 border-black text-[10px] font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_#000]">
            <Cpu className="w-3.5 h-3.5" />
            <span>Industry 4.0 CNC & Robotic Cell</span>
          </div>
          {ZONE_CAMERA_PRESETS.map((z) => (
            <button
              key={z.id}
              onClick={() => flyToZone(z.id)}
              className={`px-2 py-1 border-2 border-black text-[10px] font-bold cursor-pointer transition-all shadow-[2px_2px_0px_#000] ${
                activeZone === z.id ? 'bg-[#FFE600] text-black' : 'bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              {z.label}
            </button>
          ))}
          <button
            onClick={() => setShowLabels((v) => !v)}
            className="px-2 py-1 border-2 border-black bg-white text-slate-800 hover:bg-slate-100 text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-[2px_2px_0px_#000]"
          >
            {showLabels ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>Tags</span>
          </button>
          <div className="px-2 py-1 border-2 border-black bg-emerald-100 text-emerald-950 text-[10px] font-black flex items-center gap-1 shadow-[2px_2px_0px_#000]">
            <Zap className="w-3 h-3" />
            <span>{facilityKw.toFixed(1)} kW</span>
          </div>
          {!copilotOpen && (
            <button
              onClick={() => setCopilotOpen(true)}
              className="px-2.5 py-1 border-2 border-black bg-[#00F0FF] text-black text-[10px] font-black cursor-pointer flex items-center gap-1 shadow-[2px_2px_0px_#000]"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Open LLM Agent</span>
            </button>
          )}
        </div>

        {/* ACTIVE WORKFLOW PROGRESS BANNER */}
        {workflow && workflow.status === 'RUNNING' && (
          <div className="absolute top-14 left-3 z-20 px-3 py-2 bg-slate-900 text-white border-2 border-black shadow-[3px_3px_0px_#00F0FF] text-[11px] flex items-center gap-3 max-w-lg">
            <Loader2 className="w-4 h-4 text-[#00F0FF] animate-spin shrink-0" />
            <div className="min-w-0">
              <div className="font-black text-[#00F0FF] uppercase truncate">
                {workflow.name || 'LLM Workflow'} · Step {workflow.current_step_idx}/{workflow.total_steps}
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {workflow.step_logs?.[workflow.step_logs.length - 1]?.note || 'Orchestrating machine handoff...'}
              </div>
            </div>
            <button
              onClick={cancelWorkflow}
              className="px-2 py-0.5 bg-[#FF3366] text-white border border-black font-black text-[10px] cursor-pointer"
            >
              Abort
            </button>
          </div>
        )}

        {/* BOTTOM LEFT: Selected Machine Actuator & Free-DOF Inspector */}
        <div className="absolute bottom-3 left-3 z-20 w-[340px] max-w-[92%] bg-white/95 border-2 border-black shadow-[4px_4px_0px_#000] p-2.5 text-[11px] space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 bg-black text-[#FFE600] font-black text-[10px]">{selectedSpec.tag}</span>
                <span
                  className={`px-1.5 py-0.5 border border-black font-black text-[9px] ${
                    selectedLive.status === 'RUNNING'
                      ? 'bg-emerald-200 text-emerald-950'
                      : selectedLive.status === 'THROTTLED'
                        ? 'bg-amber-200 text-amber-950'
                        : 'bg-rose-200 text-rose-950'
                  }`}
                >
                  {selectedLive.status}
                </span>
                <span className="text-[10px] font-bold text-slate-600">{selectedLive.power_kw ?? 0} kW</span>
              </div>
              <div className="font-black text-slate-900 truncate mt-0.5">{selectedSpec.name}</div>
              <div className="text-[10px] text-slate-500">{getHeadlineMetric(selectedLive)}</div>
            </div>
            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => sendDirectControl(selectedSpec.id, selectedLive.status === 'RUNNING' ? 'STOP' : 'START')}
                title={selectedLive.status === 'RUNNING' ? 'Stop' : 'Start'}
                className={`p-1.5 border border-black cursor-pointer ${
                  selectedLive.status === 'RUNNING' ? 'bg-rose-100 hover:bg-rose-200 text-rose-900' : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                }`}
              >
                {selectedLive.status === 'RUNNING' ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                onClick={() => sendDirectControl(selectedSpec.id, 'HOME')}
                title="Home"
                className="p-1.5 border border-black bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Machine-specific interactive DOF controls */}
          {selectedSpec.kind === 'robot_arm' && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-1.5 border border-slate-200 text-[10px]">
              <label className="flex flex-col">
                <span className="font-bold">Base ({Math.round(selectedLive.joint_base_deg ?? 0)}°)</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={Math.round(selectedLive.joint_base_deg ?? 0)}
                  onChange={(e) => sendDirectControl('ROBOT_ARM_01', 'SET_CUSTOM', { joint_base_deg: Number(e.target.value) })}
                />
              </label>
              <label className="flex flex-col">
                <span className="font-bold">Shoulder ({Math.round(selectedLive.joint_shoulder_deg ?? -22)}°)</span>
                <input
                  type="range"
                  min={-45}
                  max={85}
                  value={Math.round(selectedLive.joint_shoulder_deg ?? -22)}
                  onChange={(e) => sendDirectControl('ROBOT_ARM_01', 'SET_CUSTOM', { joint_shoulder_deg: Number(e.target.value) })}
                />
              </label>
              <button
                onClick={() => sendDirectControl('ROBOT_ARM_01', 'SET_CUSTOM', { gripper_open: !(selectedLive.gripper_open ?? true) })}
                className="col-span-2 py-1 border border-black bg-[#FFE600] font-black text-[10px] cursor-pointer"
              >
                {selectedLive.gripper_open === false ? 'Open Gripper Jaws' : 'Close Gripper Jaws'}
              </button>
            </div>
          )}

          {selectedSpec.kind === 'cnc' && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-1.5 border border-slate-200 text-[10px]">
              <label className="col-span-2 flex flex-col">
                <span className="font-bold">Spindle ({selectedLive.spindle_rpm ?? selectedLive.rpm} RPM) · Prog: {selectedLive.active_program}</span>
                <input
                  type="range"
                  min={0}
                  max={18000}
                  step={500}
                  value={selectedLive.spindle_rpm ?? selectedLive.rpm ?? 8400}
                  onChange={(e) => sendDirectControl('CNC_MILL_01', 'SET_CUSTOM', { spindle_rpm: Number(e.target.value) })}
                />
              </label>
              <button
                onClick={() => sendDirectControl('CNC_MILL_01', 'SET_CUSTOM', { door_open: !selectedLive.door_open })}
                className="py-1 border border-black bg-white hover:bg-slate-100 font-bold cursor-pointer"
              >
                {selectedLive.door_open ? 'Close Door' : 'Open Door'}
              </button>
              <button
                onClick={() => sendDirectControl('CNC_MILL_01', 'SET_CUSTOM', { coolant_active: !selectedLive.coolant_active })}
                className="py-1 border border-black bg-sky-100 hover:bg-sky-200 font-bold cursor-pointer"
              >
                Coolant: {selectedLive.coolant_active ? 'ON' : 'OFF'}
              </button>
            </div>
          )}

          {selectedSpec.kind === 'amr' && (
            <div className="flex flex-wrap gap-1 bg-slate-50 p-1.5 border border-slate-200 text-[9px]">
              {['ASRS_DOCK', 'INFEED_CONV', 'CNC_LOAD', 'LASER_BAY', 'PACK_DOCK', 'CHARGER'].map((wp) => (
                <button
                  key={wp}
                  onClick={() => sendDirectControl('AMR_SHUTTLE_01', 'SET_CUSTOM', { waypoint_name: wp })}
                  className={`px-1.5 py-0.5 border border-black font-bold cursor-pointer ${
                    selectedLive.waypoint_name === wp ? 'bg-[#00F0FF] text-black' : 'bg-white hover:bg-slate-100'
                  }`}
                >
                  {wp.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}

          {selectedSpec.kind === 'asrs' && (
            <div className="flex flex-wrap gap-1 bg-slate-50 p-1.5 border border-slate-200 text-[9px]">
              {['A1', 'A2', 'A3', 'B1', 'B2', 'C1'].map((bay) => (
                <button
                  key={bay}
                  onClick={() => sendDirectControl('ASRS_RACK_01', 'SET_CUSTOM', { target_bay: bay, shuttle_action: 'PICK' })}
                  className={`px-2 py-0.5 border border-black font-bold cursor-pointer ${
                    selectedLive.active_bay === bay ? 'bg-[#FFE600] text-black' : 'bg-white hover:bg-slate-100'
                  }`}
                >
                  Bay {bay}
                </button>
              ))}
            </div>
          )}

          {selectedSpec.kind === 'laser' && (
            <div className="bg-slate-50 p-1.5 border border-slate-200 text-[10px]">
              <label className="flex flex-col">
                <span className="font-bold">Laser Resonator Power ({selectedLive.laser_power_w ?? 0} W)</span>
                <input
                  type="range"
                  min={0}
                  max={4000}
                  step={100}
                  value={selectedLive.laser_power_w ?? 0}
                  onChange={(e) => sendDirectControl('LASER_CELL_01', 'SET_CUSTOM', { laser_power_w: Number(e.target.value) })}
                />
              </label>
            </div>
          )}

          {selectedSpec.kind === 'palletizer' && (
            <div className="flex gap-1.5 bg-slate-50 p-1.5 border border-slate-200 text-[10px]">
              <button
                onClick={() => sendDirectControl('PACK_GANTRY_01', 'SET_CUSTOM', { add_crate: true })}
                className="flex-1 py-1 border border-black bg-emerald-200 font-black cursor-pointer"
              >
                + Stack Crate ({selectedLive.pallet_count ?? 0}/12)
              </button>
              <button
                onClick={() => sendDirectControl('PACK_GANTRY_01', 'SET_CUSTOM', { clear_pallet: true })}
                className="px-2 py-1 border border-black bg-white font-bold cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          {selectedSpec.kind === 'utility' && (
            <div className="flex gap-1 bg-slate-50 p-1.5 border border-slate-200 text-[9px]">
              {['GRID_SYNC', 'ECO_PEAK_SHAVE', 'ISLAND_BATTERY'].map((gm) => (
                <button
                  key={gm}
                  onClick={() => sendDirectControl('UTILITY_GRID_01', 'SET_CUSTOM', { grid_mode: gm })}
                  className={`flex-1 py-1 border border-black font-bold cursor-pointer ${
                    selectedLive.grid_mode === gm ? 'bg-[#00F0FF] text-black' : 'bg-white'
                  }`}
                >
                  {gm.split('_')[0]}
                </button>
              ))}
            </div>
          )}

          {/* Diagnostics / Trip / CMMS Modal Triggers */}
          <div className="flex gap-1.5 pt-1 border-t border-slate-200">
            <button
              onClick={() => onOpenDiagnostics?.(selectedSpec.id)}
              className="flex-1 py-1 border border-black bg-slate-100 hover:bg-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Activity className="w-3 h-3" />
              <span>FFT Diag</span>
            </button>
            <button
              onClick={() => onOpenReplay?.(selectedSpec.id)}
              className="flex-1 py-1 border border-black bg-slate-100 hover:bg-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sliders className="w-3 h-3" />
              <span>Replay</span>
            </button>
            <button
              onClick={() => onOpenWorkOrder?.(selectedSpec.id)}
              className="flex-1 py-1 border border-black bg-slate-100 hover:bg-slate-200 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              <span>CMMS</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─── RIGHT PANEL: SYSTEM-WIDE LOCAL LLM TOOL AGENT ─── */}
      {copilotOpen && (
        <div className="w-[375px] shrink-0 h-full bg-white border-l-2 border-black flex flex-col z-30">
          {/* Header + Model + Execution Mode Switch */}
          <div className="p-2.5 bg-slate-900 text-white border-b-2 border-black space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-[#00F0FF] text-black border border-black flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-black text-xs uppercase tracking-wide">Local LLM Tool Agent</div>
                  <div className="text-[10px] text-slate-400">Clearance: {clearanceRole} · Multi-Step & Code</div>
                </div>
              </div>
              <button
                onClick={() => setCopilotOpen(false)}
                className="px-1.5 py-0.5 border border-slate-600 text-[10px] hover:bg-slate-800 cursor-pointer"
              >
                Hide
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <div
                className="flex-1 bg-slate-800 border border-slate-600 text-[#00F0FF] px-2 py-1 text-[10px] font-bold truncate"
                title="Custom Fine-Tuned Organizer-500M routes requests to 4 Heavy High-Context Workers (General / Coding / Vision / Document · 80B-70B)"
              >
                {lastRoutedEngine}
              </div>

              <button
                onClick={() =>
                  setExecutionMode((m) => (m === 'AUTONOMOUS_FREE' ? 'POLICY_GUARDED' : 'AUTONOMOUS_FREE'))
                }
                title="Switch between Unconstrained Free LLM Execution and Strict RBAC Policy Guarded Mode"
                className={`px-2 py-1 border text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                  executionMode === 'AUTONOMOUS_FREE'
                    ? 'bg-[#00E676] text-black border-[#00E676]'
                    : 'bg-[#FFE600] text-black border-[#FFE600]'
                }`}
              >
                {executionMode === 'AUTONOMOUS_FREE' ? <Unlock className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                <span>{executionMode === 'AUTONOMOUS_FREE' ? 'Free Lab' : 'RBAC Guard'}</span>
              </button>
            </div>
          </div>

          {/* Suggested Complex Multi-Tool Prompts */}
          <div className="p-2 bg-[#F4F0EA] border-b border-black space-y-1">
            <div className="text-[9px] font-black uppercase text-slate-600 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-600" />
              <span>Focused Suggestions ({selectedSpec.tag})</span>
            </div>
            <div className="flex flex-col gap-1">
              {selectedSpec.quickPrompts.map((qp, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendPrompt(qp)}
                  disabled={isSending}
                  className="text-left px-2 py-1 bg-white hover:bg-[#00F0FF]/20 border border-black text-[10px] text-slate-800 truncate cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>

          {/* Agent Conversation & Live Tool Trace Stream */}
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-2.5 space-y-2.5 bg-slate-50 text-[11px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-2 border-2 border-black shadow-[2px_2px_0px_#000] ${
                  m.role === 'user'
                    ? 'bg-[#FFE600]/30 ml-5'
                    : m.decision === 'DENY'
                      ? 'bg-rose-50 mr-2'
                      : 'bg-white mr-2'
                }`}
              >
                {m.role === 'assistant' && m.toolTrace && m.toolTrace.length > 0 && (
                  <details className="mb-1.5 bg-slate-900 text-slate-100 p-1.5 text-[9px] border border-black">
                    <summary className="cursor-pointer font-bold text-[#00F0FF] flex items-center gap-1">
                      <Terminal className="w-3 h-3 inline" />
                      <span>
                        {m.toolTrace.length} Tool Call{m.toolTrace.length > 1 ? 's' : ''} executed ({m.engine} · {m.timingMs}ms)
                      </span>
                    </summary>
                    <div className="mt-1 space-y-1 max-h-36 overflow-y-auto">
                      {m.toolTrace.map((t, i) => (
                        <div key={i} className="border-t border-slate-700 pt-1">
                          <div className="font-bold">
                            {t.ok ? '✓' : '✕'} {t.tool}
                          </div>
                          <div className="text-slate-400 break-all">{JSON.stringify(t.arguments)}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                {m.role === 'user' ? (
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-900">{m.text}</div>
                ) : (
                  <RichMarkdown text={m.text} compact />
                )}
                {m.role === 'assistant' && m.engine && !m.toolTrace?.length && (
                  <div className="mt-1 text-[9px] text-slate-400 font-bold">
                    {m.engine} {m.timingMs ? `· ${m.timingMs}ms` : ''}
                  </div>
                )}
              </div>
            ))}
            {isSending && (
              <div className="p-2 border-2 border-black bg-slate-900 text-[#00F0FF] flex items-center gap-2 text-[10px] font-bold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Auto-routing heavy model & planning tools...</span>
              </div>
            )}
          </div>

          {/* Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendPrompt();
            }}
            className="p-2 border-t-2 border-black bg-white flex gap-1.5"
          >
            <input
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask LLM anything (workflow, math, SQL, pose)..."
              className="flex-1 px-2.5 py-1.5 border-2 border-black bg-[#F4F0EA] text-[11px] outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !promptInput.trim()}
              className="px-3 py-1.5 border-2 border-black bg-black text-[#00F0FF] font-black text-xs cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
