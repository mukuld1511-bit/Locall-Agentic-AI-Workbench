import React, { useState, useEffect, useRef } from 'react';
import {
  Send, Code2, MessageSquare, Settings, Terminal, Loader2,
  Box, FolderOpen, Database, Cpu, Activity, RefreshCw,
  Play, Trash2, FileText, Shield, Zap, HardDrive, Wifi, WifiOff,
  ChevronRight, Plus, X, Minus, Square, Maximize2,
  Users, ClipboardList, Wrench, GitBranch, ZoomIn, ZoomOut,
  Sparkles, Bot, Search, Save, Eye, CheckCircle2, SplitSquareVertical,
  Layers, Compass, FileCode, Check, Copy, ChevronDown, CornerDownLeft,
  Paperclip, Image, Upload, AlertTriangle, ShieldAlert, LogIn, LogOut,
  UserCheck, Table, FileSpreadsheet, Lock, ExternalLink, TerminalSquare,
  FolderPlus, Gauge, Radio, Octagon, Flame, Power, Disc,
  Network, GitFork, ArrowDown, Cpu as CpuIcon,
  RotateCcw, SlidersHorizontal, TrendingUp, TrendingDown, Wind,
  Download, Filter, Briefcase, Mail, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import anime from 'animejs';
import { RichMarkdown } from './components/RichMarkdown';
import { CorporateWorkspace } from './components/CorporateWorkspace';

const API = 'http://127.0.0.1:8088';

// Electron IPC helper
const getElectron = () => {
  if (typeof window !== 'undefined' && (window as any).electronAPI) {
    return (window as any).electronAPI;
  }
  try {
    const electron = (window as any).require('electron');
    return electron.ipcRenderer;
  } catch {
    return null;
  }
};

function WindowControls() {
  const [zoomPercent, setZoomPercent] = useState(100);

  const zoomIn = () => {
    const el = getElectron();
    if (el?.zoomIn) el.zoomIn();
    else if (el?.send) el.send('zoom-in');
    setZoomPercent(p => Math.min(p + 10, 200));
  };

  const zoomOut = () => {
    const el = getElectron();
    if (el?.zoomOut) el.zoomOut();
    else if (el?.send) el.send('zoom-out');
    setZoomPercent(p => Math.max(p - 10, 50));
  };

  const zoomReset = () => {
    const el = getElectron();
    if (el?.zoomReset) el.zoomReset();
    else if (el?.send) el.send('zoom-reset');
    setZoomPercent(100);
  };

  const minimize = () => {
    const el = getElectron();
    if (el?.minimize) el.minimize();
    else if (el?.send) el.send('win-minimize');
  };

  const maximize = () => {
    const el = getElectron();
    if (el?.maximize) el.maximize();
    else if (el?.send) el.send('win-maximize');
  };

  const close = () => {
    const el = getElectron();
    if (el?.close) el.close();
    else if (el?.send) el.send('win-close');
    else window.close();
  };

  return (
    <div className="flex items-center space-x-1.5" style={{ WebkitAppRegion: 'no-drag' } as any}>
      <button onClick={zoomOut} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 transition-all cursor-pointer" title="Zoom Out (Ctrl -)">
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <button onClick={zoomReset} className="min-w-[42px] px-1.5 h-7 rounded-md flex items-center justify-center text-[10px] font-mono font-bold text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 transition-all cursor-pointer" title="Reset Zoom (Ctrl 0)">
        {zoomPercent}%
      </button>
      <button onClick={zoomIn} className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 transition-all cursor-pointer" title="Zoom In (Ctrl +)">
        <ZoomIn className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-4 bg-slate-300 mx-1.5" />

      <button onClick={minimize} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 transition-all cursor-pointer" title="Minimize">
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button onClick={maximize} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/80 hover:text-slate-700 transition-all cursor-pointer" title="Maximize">
        <Square className="w-3 h-3" />
      </button>
      <button onClick={close} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-red-500 hover:text-white transition-all cursor-pointer shadow-xs" title="Close Window">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

interface MessageOrganizerMeta {
  model?: string;
  message?: string;
  task_type?: string;
  route_role?: string;
  target_model?: string;
  latency_ms?: number;
  steps?: Array<{ step?: number; action?: string; worker?: string; tool?: string }>;
  tools?: string[];
}

function OrganizerDispatchCard({ organizer }: { organizer: MessageOrganizerMeta }) {
  const [expanded, setExpanded] = useState(true);

  if (!organizer) return null;

  const targetRole = (organizer.route_role || 'general').toUpperCase();
  const targetEngine = organizer.target_model || 'Specialist Worker';

  return (
    <div className="mb-3 border-2 border-black bg-[#0d1218] p-3 text-xs font-mono shadow-[3px_3px_0px_#000000]">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center space-x-2">
          <span className="flex items-center border border-black bg-[#ffe600] px-2 py-0.5 text-[10px] font-black uppercase text-black shadow-[1px_1px_0px_#000000]">
            <Cpu className="mr-1 h-3 w-3 text-black" />
            Organizer-500M
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Pre-Routing Dispatch
          </span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="border border-slate-700 bg-black px-1.5 py-0.5 text-[9px] font-bold text-[#00f0ff]">
            ⚡ {organizer.latency_ms || 35}ms
          </span>
          <span className="border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
            → {targetRole}
          </span>
          <button
            onClick={() => setExpanded(!expanded)}
            className="border border-slate-800 bg-black p-0.5 text-slate-400 hover:text-white"
            title={expanded ? 'Collapse Organizer Card' : 'Expand Organizer Card'}
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Organizer User-Facing Communication */}
      {organizer.message && (
        <div className="mt-2.5 border-l-4 border-y border-r border-slate-800 border-l-[#ffe600] bg-black/85 p-2.5">
          <div className="mb-1 flex items-center justify-between text-[10px] font-black uppercase text-[#ffe600]">
            <span className="flex items-center space-x-1.5">
              <Bot className="h-3 w-3 text-[#ffe600]" />
              <span>Organizer Initial Statement to User</span>
            </span>
            <span className="text-[9px] font-normal text-slate-400">Air-Gapped Sovereign SFT</span>
          </div>
          <p className="select-text font-mono text-[11px] italic leading-relaxed text-amber-100">
            "{organizer.message}"
          </p>
        </div>
      )}

      {/* Expanded Details: Subtask plan & Tool allocation */}
      {expanded && (
        <>
          {organizer.steps && organizer.steps.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                <span className="flex items-center space-x-1">
                  <GitBranch className="h-3 w-3 text-[#00f0ff]" />
                  <span>Decomposed Subtasks & Delegation Plan</span>
                </span>
                {organizer.task_type && (
                  <span className="border border-slate-700 bg-black px-1.5 py-0.5 text-[9px] uppercase text-[#00f0ff]">
                    {organizer.task_type}
                  </span>
                )}
              </div>
              <div className="grid gap-1">
                {organizer.steps.map((st, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex items-center justify-between border border-slate-800 bg-black/60 px-2 py-1.5 text-[10.5px]"
                  >
                    <div className="flex min-w-0 items-center space-x-2">
                      <span className="shrink-0 bg-[#ffe600] px-1 text-[9px] font-black text-black">
                        #{st.step || sIdx + 1}
                      </span>
                      <span className="truncate text-slate-200">{st.action}</span>
                    </div>
                    <div className="ml-2 flex shrink-0 items-center space-x-1.5">
                      {st.tool && (
                        <span className="border border-slate-700 bg-slate-900 px-1 font-mono text-[9px] text-amber-300">
                          tool:{st.tool}
                        </span>
                      )}
                      {st.worker && (
                        <span className="border border-slate-700 bg-black px-1 text-[9px] font-bold uppercase text-[#00f0ff]">
                          {st.worker}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {organizer.tools && organizer.tools.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1 text-[9px]">
              <span className="font-bold uppercase text-slate-400">Tools Bound:</span>
              {organizer.tools.map((t, tidx) => (
                <span key={tidx} className="border border-slate-800 bg-black px-1.5 py-0.5 font-mono text-amber-200">
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between border-t border-dashed border-slate-800 pt-2 text-[9px] uppercase text-slate-500">
            <span className="flex items-center space-x-1">
              <Zap className="h-3 w-3 text-[#00f0ff]" />
              <span>Handoff Complete → Executing Heavy Specialist:</span>
            </span>
            <span className="font-bold text-slate-300">{targetEngine}</span>
          </div>
        </>
      )}
    </div>
  );
}

interface ToolTraceEntry {
  tool: string;
  arguments: Record<string, any>;
  ok: boolean;
  denied: boolean;
  result: any;
}

function AgenticToolTraceCard({ trace }: { trace: ToolTraceEntry[] }) {
  const [open, setOpen] = useState(true);
  if (!trace || trace.length === 0) return null;

  return (
    <div className="mb-3 border-2 border-black bg-white p-2.5 text-xs font-mono shadow-[3px_3px_0px_#000000]">
      <div className="flex items-center justify-between border-b border-black/20 pb-1.5">
        <div className="flex items-center space-x-2">
          <span className="bg-[#00e676] border border-black px-1.5 py-0.5 text-[10px] font-black uppercase text-black flex items-center space-x-1">
            <Wrench className="w-3 h-3" />
            <span>CORPORATE AGENTIC TOOLS ({trace.length})</span>
          </span>
        </div>
        <button
          onClick={() => setOpen(!open)}
          className="text-[10px] font-black px-1.5 py-0.5 border border-black bg-[#f5f4ef] hover:bg-[#ffe600] cursor-pointer"
        >
          {open ? 'HIDE' : 'SHOW'}
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-1.5">
          {trace.map((t, idx) => (
            <div key={idx} className="border border-black bg-[#f5f4ef] p-2 text-[10.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-black">#{idx + 1} · {t.tool}</span>
                <span className={`px-1.5 py-0.5 border border-black text-[9px] font-black uppercase ${
                  t.ok ? 'bg-[#00e676] text-black' : 'bg-[#ff3366] text-white'
                }`}>
                  {t.ok ? 'ALLOWED · OK' : t.denied ? 'DENIED (RBAC/DLP)' : 'FAILED'}
                </span>
              </div>
              {t.arguments && Object.keys(t.arguments).length > 0 && (
                <div className="text-[10px] text-slate-600 mt-0.5 truncate">
                  args: <code>{JSON.stringify(t.arguments)}</code>
                </div>
              )}
              {t.denied && t.result?.reason && (
                <div className="text-[10px] text-[#ff3366] font-bold mt-0.5">{t.result.reason}</div>
              )}
              {t.ok && t.result?.email_id && (
                <div className="text-[10px] text-emerald-800 font-bold mt-0.5">
                  Mail ID: {t.result.email_id} ({t.result.folder || t.result.status})
                </div>
              )}
              {t.ok && t.result?.event_id && (
                <div className="text-[10px] text-emerald-800 font-bold mt-0.5">
                  Meeting Booked: {t.result.event_id} ({t.result.start_iso})
                </div>
              )}
              {t.ok && t.result?.task_id && (
                <div className="text-[10px] text-emerald-800 font-bold mt-0.5">
                  Task: {t.result.task_id}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface Message {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
  attachment?: {
    name: string;
    path: string;
    type: string;
  };
  organizer?: MessageOrganizerMeta;
  tool_trace?: ToolTraceEntry[];
}

interface ChatEntry { chat_id: string; title: string; created: string; updated: string; }
interface SandboxFile { name: string; is_dir: boolean; size: number; }
interface WorkerModel { worker_type: string; model_name: string; capabilities: string[]; vram_required_mb: number; ram_required_mb: number; license: string; is_loaded: boolean; }

const DEFAULT_MODELS: WorkerModel[] = [
  {
    worker_type: 'organizer',
    model_name: 'Organizer-500M-Corporate-v1',
    vram_required_mb: 1200,
    ram_required_mb: 2048,
    is_loaded: true,
    capabilities: ['intent_classification', 'workflow_decomposition', '4_worker_auto_routing', 'tool_selection'],
    license: 'Local deployment artifact (Custom SFT)'
  },
  {
    worker_type: 'general',
    model_name: 'Qwen3-Next-80B-A3B-Instruct-Q4_K_M',
    vram_required_mb: 50000,
    ram_required_mb: 65536,
    is_loaded: true,
    capabilities: ['256k_context', 'tool_calling', 'corporate_agentic_tools', 'reasoning'],
    license: 'Apache-2.0'
  },
  {
    worker_type: 'coding',
    model_name: 'Qwen3-Coder-Next-80B-A3B-Q4_K_M',
    vram_required_mb: 52000,
    ram_required_mb: 65536,
    is_loaded: false,
    capabilities: ['256k_context', 'python_sandbox', 'financial_modeling', 'sql_synthesis'],
    license: 'Apache-2.0'
  },
  {
    worker_type: 'vision',
    model_name: 'Qwen2.5-VL-72B-Instruct-Q4_K_M',
    vram_required_mb: 48900,
    ram_required_mb: 65536,
    is_loaded: false,
    capabilities: ['125k_context', 'chart_ocr', 'slide_inspection', 'visual_qa'],
    license: 'Qwen Research'
  },
  {
    worker_type: 'document',
    model_name: 'Llama-3.3-70B-Instruct-Q4_K_M',
    vram_required_mb: 43000,
    ram_required_mb: 65536,
    is_loaded: false,
    capabilities: ['128k_context', 'rag_synthesis', 'nda_contract_review', 'soc2_compliance'],
    license: 'Llama 3.3 Community'
  }
];

export interface HardwareTelemetry {
  device_name: string;
  device_type: string;
  driver_version: string;
  compute_cap: string;
  vram_total_mb: number;
  vram_used_mb: number;
  vram_free_mb: number;
  vram_utilization_pct: number;
  gpu_temp_c: number | null;
  power_draw_w: number | null;
  gpu_utilization_pct: number | null;
  ram_total_mb: number;
  ram_used_mb: number;
  ram_free_mb: number;
  ram_utilization_pct: number;
  cpu_utilization_pct: number;
  active_processes: Array<{ pid: number; name: string; used_memory_mb: number }>;
  model_vram_used_mb?: number;
  vram_budget_mb?: number;
  timestamp: number;
  latency_ms: number;
}

const VramSparkline = ({
  history,
  height = 54,
  strokeColor = '#000000',
  fillColor = '#00e676',
}: {
  history: Array<{ time: string; vramMb: number; gpuUtil: number }>;
  height?: number;
  strokeColor?: string;
  fillColor?: string;
}) => {
  if (!history || history.length < 2) {
    return (
      <div className="h-12 flex items-center justify-center text-[10px] font-mono text-slate-500 bg-white border border-black">
        <Loader2 className="w-3 h-3 mr-1.5 animate-spin text-black" />
        LIVE VRAM OSCILLOSCOPE CONNECTING...
      </div>
    );
  }

  const vramValues = history.map(h => h.vramMb);
  const minV = Math.min(...vramValues);
  const maxV = Math.max(...vramValues, minV + 50);
  const range = maxV - minV || 1;
  const width = 320;

  const points = history.map((h, i) => {
    const x = (i / (history.length - 1)) * width;
    const y = height - ((h.vramMb - minV) / range) * (height - 12) - 6;
    return `${x},${y}`;
  }).join(' ');

  const currentMb = history[history.length - 1].vramMb;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-12 overflow-visible bg-white border border-black">
        <defs>
          <linearGradient id="vramFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={fillColor} stopOpacity="0.45" />
            <stop offset="100%" stopColor={fillColor} stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <polygon
          fill="url(#vramFillGrad)"
          points={`0,${height} ${points} ${width},${height}`}
        />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {(() => {
          const lastX = width;
          const lastY = height - ((currentMb - minV) / range) * (height - 12) - 6;
          return (
            <circle cx={lastX} cy={lastY} r="4.5" fill={fillColor} stroke="#000000" strokeWidth="2" />
          );
        })()}
      </svg>
      <div className="flex justify-between items-center text-[9px] font-mono text-slate-600 mt-1 font-bold">
        <span>-30s</span>
        <span className="text-black bg-[#ffe600] px-1.5 py-0.5 border border-black">
          PEAK: {maxV.toLocaleString()} MB · LIVE: {currentMb.toLocaleString()} MB
        </span>
        <span>NOW</span>
      </div>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('home');
  const [messages, setMessages] = useState<Message[]>([
    { id: 'init', sender: 'system', text: 'Workbench active. Local air-gapped node ready.', timestamp: new Date().toLocaleTimeString() }
  ]);
  const [input, setInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Active Attachment State
  const [currentAttachment, setCurrentAttachment] = useState<{
    name: string;
    path: string;
    type: string;
    size?: number;
  } | null>(null);

  // User Clearance / RBAC State & Compulsory Login
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('musky_auth') === 'true';
  });
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('musky_user');
    if (saved) {
      try { return JSON.parse(saved); } catch { }
    }
    return {
      user_id: 'usr_admin',
      username: 'admin',
      full_name: 'System Administrator',
      department: 'Information Security & IT',
      role: 'ADMIN',
    };
  });
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('admin123');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Backend System State
  const [backendOnline, setBackendOnline] = useState(false);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [models, setModels] = useState<WorkerModel[]>(DEFAULT_MODELS);
  const [modelMetrics, setModelMetrics] = useState<any>(null);

  // ─── LIVE VRAM & HARDWARE TELEMETRY STATE (1000ms STREAM) ───
  const [liveTelemetry, setLiveTelemetry] = useState<HardwareTelemetry | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<Array<{ time: string; vramMb: number; gpuUtil: number }>>([]);
  const [isTelemetryModalOpen, setIsTelemetryModalOpen] = useState(false);

  // Computed Live Telemetry Values
  const currentLiveVramUsed = liveTelemetry?.vram_used_mb ?? systemStatus?.hardware?.used_vram_mb ?? systemStatus?.vram_used_mb ?? 21800;
  const currentLiveVramTotal = liveTelemetry?.vram_total_mb ?? systemStatus?.hardware?.total_vram_mb ?? systemStatus?.vram_budget_mb ?? 122566;
  const currentLiveVramFree = liveTelemetry?.vram_free_mb ?? Math.max(0, currentLiveVramTotal - currentLiveVramUsed);
  const currentLiveVramPct = currentLiveVramTotal > 0 ? Math.round((currentLiveVramUsed / currentLiveVramTotal) * 100) : 0;
  const currentGpuUtil = liveTelemetry?.gpu_utilization_pct ?? 0;
  const currentGpuTemp = liveTelemetry?.gpu_temp_c ?? 48;
  const currentPower = liveTelemetry?.power_draw_w ? Math.round(liveTelemetry.power_draw_w) : 16;
  const currentRamUsed = liveTelemetry?.ram_used_mb ?? 13200;
  const currentRamTotal = liveTelemetry?.ram_total_mb ?? 122566;
  const currentRamPct = liveTelemetry?.ram_utilization_pct ?? 10.8;
  const currentCpuPct = liveTelemetry?.cpu_utilization_pct ?? 0;

  // Model Management & Pulling State
  const [isPullModelOpen, setIsPullModelOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [pullLoading, setPullLoading] = useState(false);
  const [newModelForm, setNewModelForm] = useState({
    model_id: 'qwen3-next:80b',
    worker_type: 'general',
    model_name: 'Qwen3-Next-80B-A3B-Instruct-Q4_K_M',
    vram_required_mb: 50000,
    ram_required_mb: 65536,
    capabilities: 'tool_calling, autonomous_control, 256k_context'
  });
  const [modelCatalog, setModelCatalog] = useState<any[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  // Chat history
  const [chats, setChats] = useState<ChatEntry[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // ─── EMPLOYEES STATE ───
  const [employeeList, setEmployeeList] = useState<any[]>([]);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpUsername, setNewEmpUsername] = useState('');
  const [newEmpPassword, setNewEmpPassword] = useState('');
  const [newEmpDept, setNewEmpDept] = useState('Finance & Treasury');
  const [newEmpRole, setNewEmpRole] = useState('GRADE_1');
  const [empStatusMsg, setEmpStatusMsg] = useState('');

  // ─── AUDIT STATE ───
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // ─── AGENT & MODEL STATE ───
  const [routedModelLabel, setRoutedModelLabel] = useState<string>('Organizer-500M → 4 Heavy Workers (70B-80B)');
  const [chatExecutionMode, setChatExecutionMode] = useState<'POLICY_GUARDED' | 'AUTONOMOUS_FREE'>('AUTONOMOUS_FREE');
  const [modelBusyWorker, setModelBusyWorker] = useState<string | null>(null);
  const [modelActionError, setModelActionError] = useState<string | null>(null);

  // Settings
  const [maxTokens, setMaxTokens] = useState(2200);
  const [sandboxTimeout, setSandboxTimeout] = useState(30);

  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    const t = setTimeout(scrollToBottom, 60);
    return () => clearTimeout(t);
  }, [messages, isExecuting]);

  // Ping backend & Real-Time Live VRAM/Hardware Telemetry Stream
  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;
    let telemetryInterval: any = null;
    let statusInterval: any = null;

    const processTelemetry = (data: any) => {
      if (!active || !data) return;
      setLiveTelemetry(data);
      const timeLabel = new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' });
      setTelemetryHistory(prev => {
        const next = [...prev, {
          time: timeLabel,
          vramMb: data.vram_used_mb || 0,
          gpuUtil: data.gpu_utilization_pct ?? 0,
        }];
        return next.slice(-30);
      });
    };

    const pollLiveTelemetry = async () => {
      try {
        const res = await fetch(`${API}/api/hardware/telemetry/live`);
        if (res.ok) {
          const data = await res.json();
          processTelemetry(data);
        }
      } catch {}
    };

    const ping = async () => {
      try {
        const res = await fetch(`${API}/api/system/status`);
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          setSystemStatus(data);
          if (data.telemetry) processTelemetry(data.telemetry);
          if (data.active_user) setCurrentUser(data.active_user);
          setBackendOnline(true);
        } else {
          if (active) setBackendOnline(false);
        }
      } catch {
        if (active) setBackendOnline(false);
      }
    };

    // Try EventSource for SSE streaming
    try {
      eventSource = new EventSource(`${API}/api/hardware/telemetry/stream`);
      eventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          processTelemetry(parsed);
        } catch {}
      };
      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
      };
    } catch {}

    ping();
    pollLiveTelemetry();
    telemetryInterval = setInterval(pollLiveTelemetry, 1000);
    statusInterval = setInterval(ping, 2500);

    return () => {
      active = false;
      if (eventSource) eventSource.close();
      if (telemetryInterval) clearInterval(telemetryInterval);
      if (statusInterval) clearInterval(statusInterval);
    };
  }, []);

  useEffect(() => {
    if (activeTab === 'models') {
      fetchModels();
      fetchMetrics();
      const modelsInterval = setInterval(() => {
        fetchModels();
        fetchMetrics();
      }, 2500);
      return () => clearInterval(modelsInterval);
    }
    if (activeTab === 'chat') fetchChats();
    if (activeTab === 'employees') fetchEmployees();
    if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  // Active Session Token State
  const [sessionId, setSessionId] = useState<string | null>(() => {
    return localStorage.getItem('musky_session_id');
  });

  // Helper to attach session authorization token to API requests
  const authHeaders = (extraHeaders: Record<string, string> = {}) => {
    const headers: Record<string, string> = { ...extraHeaders };
    if (sessionId) {
      headers['Authorization'] = `Bearer ${sessionId}`;
    }
    return headers;
  };

  // ─── Compulsory Login & Logout Handlers ───
  const handleLoginSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const r = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword.trim()
        })
      });
      const d = await r.json();
      if (d.success && d.user) {
        setCurrentUser(d.user);
        if (d.session_id) {
          setSessionId(d.session_id);
          localStorage.setItem('musky_session_id', d.session_id);
        }
        setIsAuthenticated(true);
        localStorage.setItem('musky_auth', 'true');
        localStorage.setItem('musky_user', JSON.stringify(d.user));
        setMessages(prev => [...prev, {
          id: Math.random().toString(36).substr(2, 9),
          sender: 'system',
          text: `Welcome, ${d.user.full_name}. Clearance granted: ${d.user.role} (${d.user.department}).`,
          timestamp: new Date().toLocaleTimeString()
        }]);
      } else {
        setLoginError(d.error || 'Invalid credentials. Please check your username and password.');
      }
    } catch (err: any) {
      setLoginError(`Connection error: ${err.message}`);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleQuickDemoLogin = (user: string, pass: string) => {
    setLoginUsername(user);
    setLoginPassword(pass);
    setLoginError('');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setSessionId(null);
    localStorage.removeItem('musky_auth');
    localStorage.removeItem('musky_user');
    localStorage.removeItem('musky_session_id');
    setActiveTab('home');
  };

  const fetchModels = async () => {
    try {
      const r = await fetch(`${API}/api/models`, { headers: authHeaders() });
      const d = await r.json();
      if (d.models && d.models.length > 0) setModels(d.models);
    } catch { }
  };
  const fetchMetrics = async () => { try { const r = await fetch(`${API}/api/models/metrics`, { headers: authHeaders() }); const d = await r.json(); setModelMetrics(d.metrics || null); } catch { setModelMetrics(null); } };
  const fetchChats = async () => { try { const r = await fetch(`${API}/api/chat/list`, { headers: authHeaders() }); const d = await r.json(); setChats(d.chats || []); } catch { setChats([]); } };
  const fetchEmployees = async () => { try { const r = await fetch(`${API}/api/employees`, { headers: authHeaders() }); const d = await r.json(); setEmployeeList(d.employees || []); } catch { setEmployeeList([]); } };
  const fetchAuditLogs = async () => { try { const r = await fetch(`${API}/api/audit/logs`, { headers: authHeaders() }); const d = await r.json(); setAuditLogs(d.logs || []); } catch { setAuditLogs([]); } };

  // ─── MODEL LIFECYCLE & CATALOG ACTIONS ───
  const refreshModelTelemetry = async () => {
    await Promise.all([fetchModels(), fetchMetrics()]);
    try {
      const [sRes, tRes] = await Promise.all([
        fetch(`${API}/api/system/status`),
        fetch(`${API}/api/hardware/telemetry/live`),
      ]);
      if (sRes.ok) setSystemStatus(await sRes.json());
      if (tRes.ok) setLiveTelemetry(await tRes.json());
    } catch { }
  };

  const handleLoadModel = async (workerType: string) => {
    setModelBusyWorker(workerType);
    setModelActionError(null);
    try {
      const r = await fetch(`${API}/api/models/load`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ worker_type: workerType })
      });
      const d = await r.json();
      if (d.models) setModels(d.models);
      if (d.status !== 'ok' || !r.ok) {
        setModelActionError(`Failed to load ${workerType}: ${d.message || 'Insufficient VRAM or Ollama offline'}`);
      }
      await refreshModelTelemetry();
    } catch (err: any) {
      setModelActionError(`Load request failed for ${workerType}: ${err?.message || 'Backend unreachable'}`);
    } finally {
      setModelBusyWorker(null);
    }
  };

  const handleUnloadModel = async (workerType: string) => {
    setModelBusyWorker(workerType);
    setModelActionError(null);
    try {
      const r = await fetch(`${API}/api/models/unload`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ worker_type: workerType })
      });
      const d = await r.json();
      if (d.models) setModels(d.models);
      if (d.status !== 'ok' || !r.ok) {
        setModelActionError(`Failed to unload ${workerType}: ${d.message || 'Backend error'}`);
      }
      await refreshModelTelemetry();
    } catch (err: any) {
      setModelActionError(`Unload request failed for ${workerType}: ${err?.message || 'Backend unreachable'}`);
    } finally {
      setModelBusyWorker(null);
    }
  };

  const handleRemoveModel = async (workerType: string) => {
    if (workerType.toLowerCase() === 'organizer') {
      alert('Cannot remove core sovereign orchestrator.');
      return;
    }
    if (!window.confirm(`Are you sure you want to remove worker '${workerType}'?`)) return;
    try {
      await fetch(`${API}/api/models/remove`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ worker_type: workerType })
      });
    } catch {}
    setModels(prev => prev.filter(m => m.worker_type !== workerType));
  };

  const fetchCatalog = async () => {
    setCatalogLoading(true);
    setIsCatalogOpen(true);
    try {
      const r = await fetch(`${API}/api/models/catalog`, { headers: authHeaders() });
      const d = await r.json();
      if (d.catalog && d.catalog.length > 0) {
        setModelCatalog(d.catalog);
      } else {
        throw new Error('Fallback');
      }
    } catch {
      setModelCatalog([
        {
          model_id: 'qwen3-next:80b',
          model_name: 'Qwen3-Next-80B-A3B-Instruct-Q4_K_M',
          worker_type: 'general',
          size_gb: 50.0,
          vram_required_mb: 50000,
          ram_required_mb: 65536,
          recommended_tier: 'NVIDIA GB10 128GB · 256K Ctx',
          description: 'Qwen3-Next 80B MoE (3B active, hybrid DeltaNet attention) with 256K context & native tools.'
        },
        {
          model_id: 'qwen3-coder-next',
          model_name: 'Qwen3-Coder-Next-80B-A3B-Q4_K_M',
          worker_type: 'coding',
          size_gb: 52.0,
          vram_required_mb: 52000,
          ram_required_mb: 65536,
          recommended_tier: 'NVIDIA GB10 128GB · 256K Ctx',
          description: 'Agentic 80B Qwen3 Coder MoE with 256K context for Python analytics & SQLite financial modeling.'
        },
        {
          model_id: 'llama3.3:70b',
          model_name: 'Llama-3.3-70B-Instruct-Q4_K_M',
          worker_type: 'document',
          size_gb: 43.0,
          vram_required_mb: 43000,
          ram_required_mb: 65536,
          recommended_tier: 'NVIDIA GB10 128GB · 128K Ctx',
          description: 'Meta Llama 3.3 70B 128K-context long-document RAG, NDA & SOC2 compliance specialist.'
        },
        {
          model_id: 'qwen2.5vl:72b',
          model_name: 'Qwen2.5-VL-72B-Instruct-Q4_K_M',
          worker_type: 'vision',
          size_gb: 48.9,
          vram_required_mb: 48900,
          ram_required_mb: 65536,
          recommended_tier: 'NVIDIA GB10 128GB · 125K Ctx',
          description: '72B multimodal executive dashboard, financial chart & scanned contract vision engine (125K context).'
        }
      ]);
    } finally {
      setCatalogLoading(false);
    }
  };

  const handlePullModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelForm.model_id.trim()) return;
    setPullLoading(true);
    try {
      const caps = newModelForm.capabilities.split(',').map(c => c.trim()).filter(Boolean);
      const r = await fetch(`${API}/api/models/pull`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          model_id: newModelForm.model_id,
          worker_type: newModelForm.worker_type,
          model_name: newModelForm.model_name || newModelForm.model_id,
          vram_required_mb: Number(newModelForm.vram_required_mb),
          ram_required_mb: Number(newModelForm.ram_required_mb),
          capabilities: caps
        })
      });
      const d = await r.json();
      if (r.ok && d.status === 'ok') {
        fetchModels();
        setIsPullModelOpen(false);
      } else {
        throw new Error(d.message || 'Pull request failed');
      }
    } catch {
      // Local fallback for offline mode
      const caps = newModelForm.capabilities.split(',').map(c => c.trim()).filter(Boolean);
      setModels(prev => [
        ...prev,
        {
          worker_type: newModelForm.worker_type,
          model_name: newModelForm.model_name || newModelForm.model_id,
          vram_required_mb: Number(newModelForm.vram_required_mb),
          ram_required_mb: Number(newModelForm.ram_required_mb),
          capabilities: caps,
          license: 'Custom / Open-Weight',
          is_loaded: false
        }
      ]);
      setIsPullModelOpen(false);
    } finally {
      setPullLoading(false);
    }
  };

  const handleInstallFromCatalog = (item: any) => {
    const caps = item.capabilities || ['corporate_reasoning', 'offline_task'];
    setModels(prev => {
      if (prev.some(m => m.worker_type === item.worker_type)) return prev;
      return [
        ...prev,
        {
          worker_type: item.worker_type,
          model_name: item.model_name,
          vram_required_mb: item.vram_required_mb || 2048,
          ram_required_mb: item.ram_required_mb || 4096,
          capabilities: caps,
          license: item.license || 'Open-Weight',
          is_loaded: false
        }
      ];
    });
    setIsCatalogOpen(false);
    alert(`✓ Model ${item.model_name} added to worker pool.`);
  };

  const handleAutoTuneHardware = async () => {
    try {
      const r = await fetch(`${API}/api/models/auto-tune`, {
        method: 'POST',
        headers: authHeaders()
      });
      const d = await r.json();
      alert(`⚡ AUTO-TUNE APPLIED: ${d.message || 'Hardware profile loaded successfully.'}`);
      fetchModels();
      fetchMetrics();
    } catch {
      alert('⚡ Host memory mapped for 8GB Unified VRAM budget. LRU worker swapping active.');
    }
  };

  // ─── Clearance Switcher ───
  const switchClearance = async (role: string) => {
    try {
      const r = await fetch(`${API}/api/auth/switch_role`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ role })
      });
      const d = await r.json();
      if (d.user) {
        setCurrentUser(d.user);
        if (d.session_id) {
          setSessionId(d.session_id);
          localStorage.setItem('musky_session_id', d.session_id);
        }
        localStorage.setItem('musky_user', JSON.stringify(d.user));
        setMessages(prev => [...prev, {
          id: Math.random().toString(36).substr(2, 9),
          sender: 'system',
          text: `Role clearance updated to: ${d.user.role} (${d.user.full_name}, ${d.user.department})`,
          timestamp: new Date().toLocaleTimeString()
        }]);
      }
    } catch (e: any) {
      console.error(e);
    }
  };

  // ─── Attachments Handling ───
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      });

      const r = await fetch(`${API}/api/chat/upload`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          filename: file.name,
          base64_data: base64Data
        })
      });

      if (!r.ok) {
        const errData = await r.json().catch(() => ({ detail: r.statusText }));
        throw new Error(errData.detail || `Server returned ${r.status}`);
      }

      const d = await r.json();
      if (d.status === 'ok') {
        setCurrentAttachment({
          name: d.name,
          path: d.path,
          type: d.type,
          size: d.size
        });
      }
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const attachDemoBoardChart = () => {
    setCurrentAttachment({
      name: 'q4_revenue_org_dashboard.png',
      path: 'data/demo_showcase/q4_revenue_org_dashboard.png',
      type: 'image',
    });
  };

  const attachDemoBudgetCsv = () => {
    setCurrentAttachment({
      name: 'q4_enterprise_budget_variance.csv',
      path: 'data/demo_showcase/q4_enterprise_budget_variance.csv',
      type: 'csv',
    });
  };

  const attachDemoVendorSla = () => {
    setCurrentAttachment({
      name: 'vendor_security_sla_ledger.csv',
      path: 'data/demo_showcase/vendor_security_sla_ledger.csv',
      type: 'csv',
    });
  };

  const attachDemoNdaBrief = () => {
    setCurrentAttachment({
      name: 'corporate_nda_compliance_brief.txt',
      path: 'data/demo_showcase/corporate_nda_compliance_brief.txt',
      type: 'document',
    });
  };

  // ─── Chat Actions ───
  const handleSend = async () => {
    if ((!input.trim() && !currentAttachment) || isExecuting) return;
    const msg = input.trim() || (currentAttachment ? `Analyze attached ${currentAttachment.type}: ${currentAttachment.name}` : '');
    const attachedFile = currentAttachment;

    setInput('');
    setCurrentAttachment(null);
    setIsExecuting(true);

    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      sender: 'user',
      text: msg,
      timestamp: new Date().toLocaleTimeString(),
      attachment: attachedFile ? { name: attachedFile.name, path: attachedFile.path, type: attachedFile.type } : undefined
    }]);

    try {
      const r = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          chat_id: currentChatId,
          attachment_path: attachedFile?.path,
          attachment_name: attachedFile?.name,
          attachment_type: attachedFile?.type,
          user_role: currentUser.role,
          execution_mode: chatExecutionMode,
        })
      });
      const d = await r.json();
      if (d.chat_id) setCurrentChatId(d.chat_id);
      if (d.route_role || d.llm_engine) {
        const orgTag = d.organizer_model ? 'Organizer-500M → ' : '';
        setRoutedModelLabel(`${orgTag}${String(d.route_role || 'general').toUpperCase()} · ${d.llm_engine || '80B'}`);
      }

      const organizerMeta: MessageOrganizerMeta | undefined = (d.organizer_model || d.organizer_message || d.organizer_steps || d.route_role) ? {
        model: d.organizer_model || 'Organizer-500M-Corporate-v1',
        message: d.organizer_message,
        task_type: d.organizer_task_type,
        route_role: d.route_role,
        target_model: d.llm_engine,
        latency_ms: d.organizer_latency_ms,
        steps: d.organizer_steps || (Array.isArray(d.organizer_plan) ? d.organizer_plan : []),
        tools: d.organizer_tools,
      } : undefined;

      setMessages(prev => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        sender: 'assistant',
        text: d.answer || d.error || 'No response.',
        timestamp: new Date().toLocaleTimeString(),
        organizer: organizerMeta,
        tool_trace: Array.isArray(d.tool_trace) ? d.tool_trace : undefined,
      }]);
      fetchChats();
    } catch (e: any) {
      setMessages(prev => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        sender: 'system',
        text: `Connection Error: ${e.message}`,
        timestamp: new Date().toLocaleTimeString()
      }]);
    } finally {
      setIsExecuting(false);
      fetchChats();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const newChat = () => {
    setCurrentChatId(null);
    setMessages([{ id: 'new', sender: 'system', text: 'New conversation initialized under active clearance.', timestamp: new Date().toLocaleTimeString() }]);
  };

  const openChat = async (chatId: string) => {
    setCurrentChatId(chatId);
    try {
      const r = await fetch(`${API}/api/chat/history/${chatId}`);
      const d = await r.json();
      const hist = (d.history || []).map((m: any, i: number) => {
        let orgMeta: MessageOrganizerMeta | undefined = undefined;
        if (m.role === 'assistant' && m.model) {
          orgMeta = {
            model: 'Organizer-500M-Corporate-v1',
            target_model: m.model,
            route_role: m.model,
            message: `Dispatched request to local ${m.model} specialist.`,
          };
        }
        return {
          id: `h_${i}`,
          sender: m.role === 'user' ? 'user' as const : 'assistant' as const,
          text: m.content,
          timestamp: m.timestamp || '',
          organizer: orgMeta,
        };
      });
      setMessages(hist.length > 0 ? hist : [{ id: 'empty', sender: 'system', text: 'No messages in this conversation.', timestamp: '' }]);
    } catch { setMessages([{ id: 'err', sender: 'system', text: 'Could not load chat history.', timestamp: '' }]); }
  };

  // ─── EMPLOYEE REGISTRATION ───
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName || !newEmpUsername || !newEmpPassword) {
      setEmpStatusMsg('Please complete all required fields.');
      return;
    }
    try {
      const r = await fetch(`${API}/api/employees/create`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          full_name: newEmpName,
          username: newEmpUsername,
          password: newEmpPassword,
          department: newEmpDept,
          role: newEmpRole
        })
      });
      const d = await r.json();
      if (r.ok) {
        setEmpStatusMsg(`✓ Successfully registered employee: ${newEmpUsername} (${newEmpRole})`);
        setNewEmpName('');
        setNewEmpUsername('');
        setNewEmpPassword('');
        fetchEmployees();
      } else {
        setEmpStatusMsg(`✗ Error: ${d.error || 'Failed to create employee'}`);
      }
    } catch (e: any) {
      setEmpStatusMsg(`✗ Error: ${e.message}`);
    }
  };

  const navItems = [
    { key: 'home', icon: Compass, label: 'Overview' },
    { key: 'chat', icon: MessageSquare, label: 'Chat' },
    { key: 'workspace', icon: Briefcase, label: 'Mail & Tools' },
    { key: 'employees', icon: Users, label: 'RBAC' },
    { key: 'audit', icon: ClipboardList, label: 'Audit' },
    { key: 'models', icon: Database, label: 'Models' },
    { key: 'settings', icon: Settings, label: 'Settings' },
  ];

  // Compulsory Sequential Login Gateway: unauthenticated users cannot enter without logging in
  if (!isAuthenticated) {
    return (
      <div className="flex h-screen w-screen bg-slate-50 text-slate-800 font-sans overflow-hidden select-none relative items-center justify-center p-4">
        <div className="animated-bg"></div>

        {/* Top Header bar on login screen with window controls */}
        <div className="absolute top-0 left-0 right-0 h-11 flex items-center justify-between px-6 z-30" style={{ WebkitAppRegion: 'drag' } as any}>
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 bg-black border border-black flex items-center justify-center text-[#ffe600] shadow-[2px_2px_0px_#000000]">
              <span className="font-mono text-sm font-black leading-none">⚡</span>
            </div>
            <span className="font-mono text-base font-black text-black uppercase tracking-wider">SOVEREIGN.AI</span>
          </div>
          <div style={{ WebkitAppRegion: 'no-drag' } as any}>
            <WindowControls />
          </div>
        </div>

        {/* Strict Brutal Central Login Card */}
        <div className="max-w-md w-full bg-white p-8 relative z-20 border-[3px] border-black shadow-[8px_8px_0px_#000000]">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-black border-2 border-black flex items-center justify-center text-[#ffe600] shadow-[4px_4px_0px_#000000] mx-auto mb-3">
              <span className="font-mono text-2xl font-black leading-none">⚡</span>
            </div>
            <h1 className="font-mono text-2xl font-black text-black uppercase tracking-wider">SOVEREIGN.AI</h1>
            <p className="text-xs font-mono text-slate-600 mt-1 uppercase">Air-Gapped Corporate Workbench</p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-[#ff3366] text-white border-2 border-black text-xs font-bold shadow-[3px_3px_0px_#000000] flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-white" />
              <span>{loginError}</span>
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="text-[11px] font-black text-black uppercase tracking-wider block mb-1 font-mono">
                Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="admin, manager_202, analyst_101"
                className="w-full px-3.5 py-2.5 bg-white border-2 border-black text-xs text-black outline-none font-mono font-bold shadow-[3px_3px_0px_#000000] focus:bg-[#ffe600]/20 transition-all"
                required
              />
            </div>

            <div>
              <label className="text-[11px] font-black text-black uppercase tracking-wider block mb-1 font-mono">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 bg-white border-2 border-black text-xs text-black outline-none font-mono font-bold shadow-[3px_3px_0px_#000000] focus:bg-[#ffe600]/20 transition-all"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 bg-black hover:bg-[#ffe600] text-white hover:text-black font-black text-xs uppercase tracking-wider border-2 border-black shadow-[4px_4px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_#000000] flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-black" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials */}
          <div className="mt-6 pt-4 border-t-2 border-black">
            <div className="text-[10px] font-black font-mono text-slate-500 uppercase tracking-wider text-center mb-2.5">
              Quick Access
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('admin', 'admin123')}
                className="p-2 bg-white hover:bg-[#ffe600] text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 text-center transition-all cursor-pointer"
              >
                <div className="text-[10px] font-black uppercase">Admin</div>
                <div className="text-[9px] text-slate-600 font-mono font-bold">admin123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('manager_202', 'demo123')}
                className="p-2 bg-white hover:bg-[#00f0ff] text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 text-center transition-all cursor-pointer"
              >
                <div className="text-[10px] font-black uppercase">Manager</div>
                <div className="text-[9px] text-slate-600 font-mono font-bold">demo123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('analyst_101', 'demo123')}
                className="p-2 bg-white hover:bg-[#00e676] text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 text-center transition-all cursor-pointer"
              >
                <div className="text-[10px] font-black uppercase">Analyst</div>
                <div className="text-[9px] text-slate-600 font-mono font-bold">demo123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen bg-transparent text-slate-800 font-sans overflow-hidden select-none relative">
      <div className="animated-bg"></div>

      {/* Hidden File Upload Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
        accept="image/*,.db,.sqlite,.sqlite3,.csv,.xlsx,.xls,.pdf,.doc,.docx,.txt,.md,.py,.sql,.json"
      />

      {/* Strict Brutalist Sidebar Navigation */}
      <nav className="w-[66px] bg-white flex flex-col items-center py-4 z-20 space-y-2 shrink-0 border-r-[3px] border-black shadow-[4px_0px_0px_#000000]">
        <div className="mb-2 flex flex-col items-center cursor-pointer group" onClick={() => setActiveTab('home')} title="Sovereign AI Home">
          <div className="w-11 h-11 bg-black border-2 border-black flex items-center justify-center text-[#ffe600] shadow-[3px_3px_0px_#ffe600] group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-all">
            <span className="font-mono text-xl font-black leading-none">⚡</span>
          </div>
        </div>

        <div className="w-10 h-0.5 bg-black mb-1" />

        {navItems.map(item => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`w-11 h-11 border-2 border-black transition-all duration-100 cursor-pointer relative group flex items-center justify-center ${
                isActive
                  ? 'bg-black text-[#ffe600] shadow-[3px_3px_0px_#ffe600] translate-x-0.5'
                  : 'bg-white text-black hover:bg-[#ffe600] hover:shadow-[3px_3px_0px_#000000]'
              }`}
              title={item.label}
            >
              <item.icon className="w-5 h-5" />

              {/* Strict Brutalist Tooltip */}
              <span className="absolute left-[72px] bg-black text-[#ffe600] text-[11px] font-mono font-bold px-3 py-1 border-2 border-black shadow-[3px_3px_0px_#000000] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 uppercase tracking-wider">
                {item.label}
              </span>
            </button>
          );
        })}

        <div className="mt-auto flex flex-col items-center space-y-2 pt-2 border-t-2 border-black w-full">
          <button
            onClick={() => switchClearance(currentUser.role === 'ADMIN' ? 'GRADE_1' : currentUser.role === 'GRADE_1' ? 'GRADE_2' : currentUser.role === 'GRADE_2' ? 'GRADE_3' : 'ADMIN')}
            className="w-10 h-10 bg-[#00f0ff] hover:bg-[#ffe600] text-black flex items-center justify-center text-[11px] font-black font-mono border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer uppercase"
            title={`Clearance: ${currentUser.role}. Click to cycle.`}
          >
            {currentUser.role.replace('GRADE_', 'G')}
          </button>
          <div
            className={`w-3 h-3 border border-black transition-all ${backendOnline ? 'bg-[#00e676]' : 'bg-[#ff3366]'}`}
            title={backendOnline ? 'Sovereign Kernel Online' : 'Kernel Offline'}
          />
        </div>
      </nav>

      {/* Main Workspace Area */}
      <main className="flex-1 flex flex-col relative z-10 h-full overflow-hidden bg-[#f5f4ef]">
        {/* Strict Brutalist Header Bar */}
        <div className="h-12 w-full bg-white flex items-center justify-between px-4 border-b-[3px] border-black shadow-[0px_3px_0px_#000000] shrink-0" style={{ WebkitAppRegion: 'drag' } as any}>
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-2">
              <span className="font-mono text-xl font-black text-black tracking-tight pr-1 uppercase">SOVEREIGN.AI</span>
              <span className="text-black font-black font-mono">/</span>
              <span className="text-xs text-black font-black tracking-wider uppercase font-mono">{navItems.find(n => n.key === activeTab)?.label}</span>
            </span>

            {/* Role Clearance Pill & Selector */}
            <div className="flex items-center space-x-1.5 px-2.5 py-1 bg-white border-2 border-black shadow-[2px_2px_0px_#000000]" style={{ WebkitAppRegion: 'no-drag' } as any}>
              <Shield className="w-3.5 h-3.5 text-black" />
              <span className="text-[10px] font-black font-mono text-black uppercase tracking-wider">{currentUser.role}</span>
              <select
                value={currentUser.role}
                onChange={(e) => switchClearance(e.target.value)}
                className="text-[10px] font-mono bg-white text-black font-bold outline-none cursor-pointer pl-1 border-l border-black ml-1"
                title="Switch Clearance"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="GRADE_3">GRADE 3</option>
                <option value="GRADE_2">GRADE 2</option>
                <option value="GRADE_1">GRADE 1</option>
              </select>
            </div>
          </div>

          <div className="flex items-center space-x-3" style={{ WebkitAppRegion: 'no-drag' } as any}>
            {/* Live Telemetry Ticker HUD */}
            <div
              onClick={() => setIsTelemetryModalOpen(true)}
              className="flex items-center space-x-2 px-2.5 py-1 bg-white hover:bg-[#ffe600] border-2 border-black shadow-[2px_2px_0px_#000000] cursor-pointer transition-all active:translate-x-0.5 active:translate-y-0.5"
              title="Click to open Live VRAM Telemetry & GPU Diagnostics"
              style={{ WebkitAppRegion: 'no-drag' } as any}
            >
              <div className="flex items-center space-x-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00e676] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00e676]"></span>
                </span>
                <span className="text-[10px] font-black font-mono text-black uppercase">LIVE VRAM</span>
              </div>

              <div className="h-3 w-px bg-black" />

              <div className="flex items-center space-x-1.5 font-mono text-[10px] font-black text-black">
                <span>{(currentLiveVramUsed / 1024).toFixed(1)} / {(currentLiveVramTotal / 1024).toFixed(1)} GB</span>
                <div className="w-12 bg-slate-200 h-2 border border-black overflow-hidden hidden sm:block">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentLiveVramPct > 90 ? 'bg-[#ff3366]' : currentLiveVramPct > 75 ? 'bg-[#ffe600]' : 'bg-[#00e676]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(3, currentLiveVramPct))}%` }}
                  />
                </div>
                <span className="text-[9px] text-slate-600 hidden sm:inline">({currentLiveVramPct}%)</span>
              </div>

              {liveTelemetry?.gpu_temp_c !== null && liveTelemetry?.gpu_temp_c !== undefined && (
                <>
                  <div className="h-3 w-px bg-black hidden md:block" />
                  <div className="hidden md:flex items-center space-x-1 font-mono text-[10px] font-bold text-black">
                    <Cpu className="w-3 h-3 text-black" />
                    <span>{liveTelemetry.gpu_utilization_pct ?? 0}%</span>
                    <span className="text-slate-400">·</span>
                    <span className={(liveTelemetry.gpu_temp_c ?? 0) > 75 ? 'text-[#ff3366]' : 'text-black'}>
                      {liveTelemetry.gpu_temp_c}°C
                    </span>
                    {liveTelemetry.power_draw_w && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span>{Math.round(liveTelemetry.power_draw_w)}W</span>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {backendOnline ? (
              <span className="flex items-center space-x-1.5 text-black text-[10px] font-black font-mono bg-[#00e676] px-2.5 py-1 border border-black shadow-[2px_2px_0px_#000000] uppercase">
                <Wifi className="w-3 h-3 text-black" />
                <span>AIR-GAPPED</span>
              </span>
            ) : (
              <span className="flex items-center space-x-1 text-white text-[10px] font-black font-mono bg-[#ff3366] px-2.5 py-1 border border-black shadow-[2px_2px_0px_#000000] uppercase">
                <WifiOff className="w-3 h-3" />
                <span>OFFLINE</span>
              </span>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="flex items-center space-x-1 px-2.5 py-1 bg-white hover:bg-[#ff3366] text-black hover:text-white border-2 border-black text-xs font-black font-mono uppercase shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
              title="Lock Session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>LOCK</span>
            </button>

            <WindowControls />
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════
            1. HOME / OVERVIEW (Filled, Minimal & Aesthetic)
        ══════════════════════════════════════════════════════════════ */}
        {/* ══════════════════════════════════════════════════════════════
            1. HOME / OVERVIEW (Strict Brutalism Architecture)
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'home' && (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto max-w-6xl mx-auto w-full space-y-6">
            {/* Hero Banner */}
            <div className="bg-white p-7 relative overflow-hidden border-[3px] border-black shadow-[6px_6px_0px_#000000]">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-2xl space-y-3">
                  <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 bg-[#ffe600] border-2 border-black text-black text-[11px] font-black font-mono shadow-[2px_2px_0px_#000000] uppercase">
                    <Sparkles className="w-3.5 h-3.5 text-black" />
                    <span>AIR-GAPPED · ZERO EGRESS</span>
                  </div>

                  <div>
                    <h1 className="text-3xl sm:text-4xl font-black text-black tracking-tight flex items-baseline gap-2.5 flex-wrap">
                      <span className="font-mono text-3xl sm:text-4xl font-black text-black uppercase tracking-tight pr-1">
                        SOVEREIGN.AI
                      </span>
                      <span className="text-lg font-mono font-bold text-slate-700">Corporate Workbench</span>
                    </h1>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 font-mono leading-relaxed max-w-xl">
                    On-premise agentic AI for corporate mail, calendar orchestration, financial compliance, and deterministic zero-egress governance.
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setActiveTab('chat')}
                      className="px-4 py-2 bg-black hover:bg-[#ffe600] text-white hover:text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>CHAT</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('workspace')}
                      className="px-4 py-2 bg-[#ffe600] hover:bg-black text-black hover:text-[#ffe600] text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>MAIL & TOOLS</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('models')}
                      className="px-4 py-2 bg-white hover:bg-[#ffe600] text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Database className="w-4 h-4" />
                      <span>MODELS</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('employees')}
                      className="px-4 py-2 bg-white hover:bg-[#00e676] text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>RBAC</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('audit')}
                      className="px-4 py-2 bg-white hover:bg-[#00f0ff] text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <ClipboardList className="w-4 h-4" />
                      <span>AUDIT</span>
                    </button>
                  </div>
                </div>

                {/* Right Status Badge */}
                <div className="shrink-0">
                  <div className="p-4 bg-[#00e676] border-2 border-black shadow-[4px_4px_0px_#000000] min-w-[190px]">
                    <div className="flex items-center space-x-2 text-[10px] font-black text-black font-mono uppercase tracking-wider mb-1">
                      <div className="w-2.5 h-2.5 bg-black" />
                      <span>AIR-GAPPED NODE</span>
                    </div>
                    <div className="text-sm font-black font-mono text-black uppercase truncate max-w-[210px]" title={systemStatus?.hardware?.device_name || 'NVIDIA GB10'}>
                      {systemStatus?.hardware?.device_name || 'NVIDIA GB10'}
                    </div>
                    <div className="text-[10px] font-mono font-bold text-black uppercase">100% LOCAL GPU • ZERO EGRESS</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000]">
                <div className="text-[10px] font-black font-mono text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>CLEARANCE</span>
                  <Shield className="w-3.5 h-3.5 text-black" />
                </div>
                <div className="text-xl font-black font-mono text-black uppercase">{currentUser.role}</div>
                <div className="text-[11px] font-mono text-slate-600 mt-0.5 truncate">{currentUser.username}</div>
              </div>

              <div
                onClick={() => setIsTelemetryModalOpen(true)}
                className="bg-white p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000] cursor-pointer hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[6px_6px_0px_#000000] transition-all group"
                title="Click for Real-Time Oscilloscope & Diagnostics"
              >
                <div className="text-[10px] font-black font-mono text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00e676] animate-pulse" />
                    <span>LIVE VRAM TRACKER</span>
                  </span>
                  <HardDrive className="w-3.5 h-3.5 text-black" />
                </div>
                <div className="text-xl font-black text-black font-mono">
                  {(currentLiveVramUsed / 1024).toFixed(1)}{' '}
                  <span className="text-xs text-slate-600 font-normal">
                    / {(currentLiveVramTotal / 1024).toFixed(1)} GB
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2 mt-2 border border-black overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentLiveVramPct > 90 ? 'bg-[#ff3366]' : currentLiveVramPct > 75 ? 'bg-[#ffe600]' : 'bg-[#00e676]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(3, currentLiveVramPct))}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-black">
                  <span className="font-bold truncate max-w-[120px]" title={systemStatus?.hardware?.device_name || 'NVIDIA GB10'}>
                    {currentGpuUtil}% GPU · {currentGpuTemp}°C
                  </span>
                  <span className="bg-[#00e676] text-black px-1.5 py-0.2 border border-black font-black">
                    {currentLiveVramPct}% LIVE
                  </span>
                </div>
              </div>

              <div className="bg-[#ffe600] p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000]">
                <div className="text-[10px] font-black font-mono text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>POLICY</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-black" />
                </div>
                <div className="text-xl font-black font-mono text-black uppercase">ACTIVE</div>
                <div className="text-[11px] font-mono text-black font-bold mt-0.5 uppercase">FAIL-CLOSED</div>
              </div>

              <div className="bg-white p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000]">
                <div className="text-[10px] font-black font-mono text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>AUDIT</span>
                  <ClipboardList className="w-3.5 h-3.5 text-black" />
                </div>
                <div className="text-xl font-black text-black font-mono">SHA-256</div>
                <div className="text-[11px] font-mono text-slate-600 mt-0.5 uppercase">CHAINED LEDGER</div>
              </div>
            </div>

            {/* Showcase Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div
                onClick={() => setActiveTab('models')}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#ffe600] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">SPECIALIST MODELS & VRAM</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  Manage heavy 70B–80B models, dynamic VRAM swapping, and live residency.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>OPEN MODELS</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>

              <div
                onClick={() => setActiveTab('workspace')}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#00f0ff] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <Mail className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">MAIL, CALENDAR & AGENTIC TOOLS</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  Scratch-built RFC-5322 Corporate Mail, conflict-free meeting scheduler, tasks & DLP guardrails.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>OPEN WORKSPACE</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>

              <div
                onClick={() => setActiveTab('audit')}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#00e676] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">IMMUTABLE AUDIT LEDGER</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  SHA-256 cryptographic chain, zero-egress enforcement, and compliance records.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>VIEW AUDIT LOGS</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          </div>
        )}



        {/* ══════════════════════════════════════════════════════════════
            2. CHAT WITH ATTACHMENTS & POLICY PROTECTION (Strict Brutalism)
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex overflow-hidden">
            {/* Chat List Sidebar */}
            <div className="w-64 bg-white flex flex-col border-r-[3px] border-black shadow-[4px_0px_0px_#000000] overflow-hidden shrink-0">
              <div className="p-3 flex items-center justify-between border-b-2 border-black bg-[#f5f4ef]">
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-black font-mono text-black uppercase tracking-wider">CHATS</span>
                  <span className="text-[10px] bg-black text-[#ffe600] font-mono px-1.5 py-0.2 font-bold">{chats.length}</span>
                </div>
                <button onClick={newChat} className="flex items-center space-x-1 px-2.5 py-1 bg-white hover:bg-[#ffe600] text-xs font-black font-mono text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer" title="Start a New Conversation">
                  <Plus className="w-3.5 h-3.5" />
                  <span>NEW</span>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                {chats.length === 0 ? (
                  <p className="text-[11px] font-mono text-slate-500 uppercase p-3 text-center">[ NO CHATS ]</p>
                ) : chats.map((c: any) => {
                  const id = c.chat_id || c[0];
                  const title = c.title || c[1] || 'New Chat';
                  const date = c.updated_at || c[3] || c.created_at || c[2];
                  const isActive = id === currentChatId;
                  return (
                    <button
                      key={id}
                      onClick={() => openChat(id)}
                      className={`w-full text-left p-2.5 text-xs font-mono transition-all flex flex-col cursor-pointer border-2 border-black ${isActive
                          ? 'bg-[#ffe600] text-black font-black shadow-[3px_3px_0px_#000000] translate-x-0.5'
                          : 'bg-white text-black hover:bg-[#f5f4ef] hover:shadow-[2px_2px_0px_#000000]'
                        }`}
                    >
                      <span className="truncate w-full font-bold uppercase">{title}</span>
                      {date && (
                        <span className="text-[9px] mt-0.5 text-slate-700 font-bold">
                          {new Date(date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chat Main Area */}
            <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto p-4 overflow-hidden">
              <div ref={chatContainerRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-5">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] p-4 text-sm leading-relaxed font-mono ${msg.sender === 'user' ? 'chat-bubble-user whitespace-pre-wrap' :
                        msg.sender === 'system' ? 'bg-[#ffe600] border-2 border-black text-black shadow-[4px_4px_0px_#000000] text-xs font-bold' :
                          'chat-bubble-ai'
                      }`}>
                      {msg.attachment && (
                        <div className="mb-2 p-2 bg-[#00f0ff] border-2 border-black flex items-center space-x-2 text-xs text-black font-black shadow-[2px_2px_0px_#000000]">
                          {msg.attachment.type === 'image' ? <Image className="w-4 h-4 text-black" /> : <Database className="w-4 h-4 text-black" />}
                          <span className="truncate uppercase font-mono">{msg.attachment.name}</span>
                          <span className="text-[10px] bg-black text-white px-1 uppercase font-mono">[{msg.attachment.type}]</span>
                        </div>
                      )}
                      {msg.sender === 'assistant' && msg.organizer && (
                        <OrganizerDispatchCard organizer={msg.organizer} />
                      )}
                      {msg.sender === 'assistant' && msg.tool_trace && msg.tool_trace.length > 0 && (
                        <AgenticToolTraceCard trace={msg.tool_trace} />
                      )}
                      {msg.sender === 'user' ? msg.text : <RichMarkdown text={msg.text} />}
                      {msg.timestamp && <div className={`text-[9px] mt-2 font-mono font-bold ${msg.sender === 'user' ? 'text-[#00f0ff]' : 'text-slate-600'}`}>[{msg.timestamp}]</div>}
                    </div>
                  </div>
                ))}

                {isExecuting && (
                  <div className="flex justify-start">
                    <div className="chat-bubble-ai p-5">
                      <div className="ai-thinking">
                        <div className="ai-thinking-orb"></div>
                        <div className="flex flex-col">
                          <span className="ai-thinking-text">[ REASONING ]</span>
                          <div className="ai-thinking-dots mt-2">
                            <span></span><span></span><span></span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input & Attachment Toolbar */}
              <div className="flex-none p-2 mb-2">
                {/* Active Attachment Chip */}
                {currentAttachment && (
                  <div className="max-w-3xl mx-auto mb-2 flex items-center justify-between p-2 px-3 bg-[#00f0ff] border-2 border-black text-xs text-black font-mono font-bold shadow-[3px_3px_0px_#000000]">
                    <div className="flex items-center space-x-2">
                      {currentAttachment.type === 'image' ? <Image className="w-4 h-4 text-black" /> : <Database className="w-4 h-4 text-black" />}
                      <span className="font-black uppercase">{currentAttachment.name}</span>
                      <span className="text-[10px] bg-black text-white px-1 font-mono">({currentAttachment.type})</span>
                    </div>
                    <button onClick={() => setCurrentAttachment(null)} className="p-1 hover:bg-black hover:text-white border border-black cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Quick Demo Showcase & Auto-Routed Agent Bar */}
                <div className="max-w-3xl mx-auto mb-2 flex items-center flex-wrap gap-2 px-1">
                  <div
                    className="flex items-center gap-1.5 border-2 border-black bg-slate-900 text-[#00F0FF] px-2.5 py-0.5 text-[10px] font-mono font-black shadow-[2px_2px_0px_#000000]"
                    title="Requests are automatically routed across the 4 heavy high-context workers (General / Coding / Vision / Document)"
                  >
                    <Bot className="w-3 h-3 shrink-0" />
                    <span>{routedModelLabel}</span>
                  </div>
                  <button
                    onClick={() => setChatExecutionMode(m => m === 'AUTONOMOUS_FREE' ? 'POLICY_GUARDED' : 'AUTONOMOUS_FREE')}
                    className={`px-2 py-1 text-[10px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] cursor-pointer uppercase ${
                      chatExecutionMode === 'AUTONOMOUS_FREE' ? 'bg-[#00E676] text-black' : 'bg-[#FFE600] text-black'
                    }`}
                    title="Toggle between Free Agent Lab (full tool freedom beyond fixed intents/RBAC gates) and Policy Guarded"
                  >
                    {chatExecutionMode === 'AUTONOMOUS_FREE' ? 'FREE AGENT LAB' : 'RBAC GUARDED'}
                  </button>
                  <span className="text-[10px] font-black font-mono text-black uppercase tracking-wider mr-1 flex items-center bg-[#ffe600] px-1.5 py-0.5 border border-black shadow-[2px_2px_0px_#000000]">
                    <Sparkles className="w-3 h-3 text-black mr-1" /> CORPORATE DEMOS:
                  </span>
                  <button
                    onClick={() => setInput('Check my unread corporate emails, calculate the +7.9% ENG Q4 variance in Python, and draft a concise reply to cfo@apexcorp.local.')}
                    className="px-2.5 py-1 bg-[#00e676] hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Auto-run Corporate Mail + Python Sandbox Agentic Tools"
                  >
                    <Mail className="w-3 h-3 text-black" />
                    <span>TRIAGE INBOX</span>
                  </button>
                  <button
                    onClick={() => setInput('Find an open 60-minute slot on tomorrow calendar and schedule Q4 Budget Alignment with cfo@apexcorp.local and send invites.')}
                    className="px-2.5 py-1 bg-[#00f0ff] hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Auto-run Calendar Slot Finder & ICS Invite Agentic Tool"
                  >
                    <Calendar className="w-3 h-3 text-black" />
                    <span>BOOK MEETING</span>
                  </button>
                  <button
                    onClick={attachDemoBoardChart}
                    className="px-2.5 py-1 bg-white hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Attach Q4 Corporate Revenue & Budget Variance Dashboard Image"
                  >
                    <Image className="w-3 h-3 text-black" />
                    <span>BOARD CHART</span>
                  </button>
                  <button
                    onClick={attachDemoBudgetCsv}
                    className="px-2.5 py-1 bg-white hover:bg-[#00f0ff] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Attach Q4 Departmental Budget & Variance CSV"
                  >
                    <Table className="w-3 h-3 text-black" />
                    <span>Q4 BUDGET CSV</span>
                  </button>
                  <button
                    onClick={attachDemoVendorSla}
                    className="px-2.5 py-1 bg-white hover:bg-[#ff3366] hover:text-white text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Attach Vendor Security & NDA Compliance Ledger CSV"
                  >
                    <Shield className="w-3 h-3" />
                    <span>VENDOR SLA CSV</span>
                  </button>
                  <button
                    onClick={attachDemoNdaBrief}
                    className="px-2.5 py-1 bg-white hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Attach Corporate SOC2 & Mutual NDA Compliance Brief"
                  >
                    <FileText className="w-3 h-3 text-black" />
                    <span>NDA BRIEF</span>
                  </button>
                </div>

                <div className="premium-input-container p-2 px-4 flex items-end relative max-w-3xl mx-auto">
                  {/* Attach Buttons */}
                  <div className="flex items-center space-x-1 mr-2 mb-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 bg-white hover:bg-[#ffe600] border-2 border-black text-black shadow-[2px_2px_0px_#000000] transition-colors cursor-pointer"
                      title="Attach Local File"
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>
                  </div>

                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask AI or type diagnostic query..."
                    className="w-full premium-input resize-none py-3 min-h-[46px] max-h-48 text-sm"
                    rows={1}
                  />

                  <button
                    onClick={handleSend}
                    disabled={(!input.trim() && !currentAttachment) || isExecuting}
                    className="ml-2 mb-2 p-2 rounded-xl text-white premium-btn-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            2B. CORPORATE WORKSPACE (SCRATCH MAIL, CALENDAR, TASKS & TOOLS)
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'workspace' && (
          <CorporateWorkspace
            apiBase={API}
            authHeaders={authHeaders}
            currentUser={currentUser}
            onAskCopilot={(copilotPrompt) => {
              setActiveTab('chat');
              setInput(copilotPrompt);
            }}
          />
        )}

        {/* ══════════════════════════════════════════════════════════════
            6. EMPLOYEES & RBAC CLEARANCE REGISTRY
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'employees' && (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto max-w-6xl mx-auto w-full space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-black text-slate-800 flex items-center space-x-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  <span>Users & Access Control</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Role-based corporate permissions: Associate, Department Manager, Executive Director, CISO/Admin.
                </p>
              </div>
              <button onClick={fetchEmployees} className="premium-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6">
              {/* Registration Form (Only ADMIN can register) */}
              <div className="glass-panel p-5">
                <h3 className="text-sm font-bold text-slate-800 mb-2">New User Account</h3>
                <p className="text-xs text-slate-500 mb-4">Add authorized user credentials.</p>

                {empStatusMsg && (
                  <div className={`p-2.5 mb-3 rounded-lg text-xs ${empStatusMsg.startsWith('✓') ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                    {empStatusMsg}
                  </div>
                )}

                {currentUser.role !== 'ADMIN' ? (
                  <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs space-y-2">
                    <div className="flex items-center space-x-1.5 font-bold">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Administrative Clearance Required</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-amber-800">
                      Creating and provisioning employee credentials requires <strong>ADMIN</strong> clearance. Your current role is <strong>{currentUser.role}</strong>.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleCreateEmployee} className="space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">FULL NAME</label>
                      <input
                        type="text"
                        value={newEmpName}
                        onChange={(e) => setNewEmpName(e.target.value)}
                        placeholder="e.g. J. Doe, PE (Lead Engineer)"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">USERNAME</label>
                      <input
                        type="text"
                        value={newEmpUsername}
                        onChange={(e) => setNewEmpUsername(e.target.value)}
                        placeholder="e.g. analyst_102"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">PASSWORD (PBKDF2-HMAC-SHA256)</label>
                      <input
                        type="password"
                        value={newEmpPassword}
                        onChange={(e) => setNewEmpPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">DEPARTMENT</label>
                      <input
                        type="text"
                        value={newEmpDept}
                        onChange={(e) => setNewEmpDept(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">ROLE CLEARANCE</label>
                      <select
                        value={newEmpRole}
                        onChange={(e) => setNewEmpRole(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none cursor-pointer"
                      >
                        <option value="GRADE_1">GRADE_1 (Associate / Read & Draft)</option>
                        <option value="GRADE_2">GRADE_2 (Department Manager)</option>
                        <option value="GRADE_3">GRADE_3 (VP / Executive Director)</option>
                        <option value="ADMIN">ADMIN (CISO / System Administrator)</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
                    >
                      Register Employee
                    </button>
                  </form>
                )}
              </div>

              {/* Employee Directory Table */}
              <div className="col-span-2 glass-panel p-5 overflow-hidden flex flex-col">
                <h3 className="text-sm font-bold text-slate-800 mb-3">Active Employee Directory</h3>
                <div className="overflow-y-auto max-h-[480px] rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs bg-white">
                    <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Name</th>
                        <th className="p-2.5">Username</th>
                        <th className="p-2.5">Department</th>
                        <th className="p-2.5">Role</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {employeeList.map((emp, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-2.5 font-semibold text-slate-900">{emp.full_name}</td>
                          <td className="p-2.5 font-mono text-[11px]">{emp.username}</td>
                          <td className="p-2.5 text-slate-500">{emp.department}</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${emp.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                                emp.role === 'GRADE_3' ? 'bg-indigo-100 text-indigo-700' :
                                  emp.role === 'GRADE_2' ? 'bg-sky-100 text-sky-700' :
                                    'bg-slate-100 text-slate-700'
                              }`}>
                              {emp.role}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${emp.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                              {emp.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            7. AUDIT TRAIL
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'audit' && (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto max-w-6xl mx-auto w-full space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-black text-slate-800 flex items-center space-x-2">
                  <ClipboardList className="w-5 h-5 text-indigo-600" />
                  <span>Audit Ledger</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Cryptographic SHA-256 audit chain of system actions and events.
                </p>
              </div>
              <button onClick={fetchAuditLogs} className="premium-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            <div className="glass-panel p-4 overflow-hidden">
              <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-[500px]">
                <table className="w-full text-left text-xs bg-white">
                  <thead className="bg-slate-100 text-slate-600 font-bold sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Timestamp</th>
                      <th className="p-2.5">Event Type</th>
                      <th className="p-2.5">User</th>
                      <th className="p-2.5">Role</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Cryptographic Hash</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {auditLogs.length === 0 ? (
                      <tr><td colSpan={6} className="p-4 text-center text-slate-400 italic">No audit records found.</td></tr>
                    ) : (
                      auditLogs.map((log, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-2 text-slate-500 whitespace-nowrap">{new Date(log.timestamp).toLocaleTimeString()}</td>
                          <td className="p-2 font-bold text-slate-800">{log.event_type}</td>
                          <td className="p-2 text-slate-600">{log.user_id}</td>
                          <td className="p-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{log.role || '---'}</span>
                          </td>
                          <td className="p-2">
                            <span className={`px-1.5 py-0.5 rounded font-bold ${log.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                              {log.status}
                            </span>
                          </td>
                          <td className="p-2 text-indigo-600 truncate max-w-xs">{log.event_hash}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            8. MODELS & HARDWARE
        ══════════════════════════════════════════════════════════════ */}
        {/* ══════════════════════════════════════════════════════════════
            8. MODELS & HARDWARE (STRICT BRUTALISM WITH BRAND LOGOS)
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'models' && (
          <div className="flex-1 flex flex-col p-6 max-w-6xl mx-auto w-full overflow-y-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b-[3px] border-black pb-4">
              <div>
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-[#ffe600] border-2 border-black flex items-center justify-center shadow-[3px_3px_0px_#000000]">
                    <Database className="w-5 h-5 text-black" />
                  </div>
                  <div>
                    <h1 className="text-2xl font-black font-mono text-black uppercase tracking-tight">MODELS & VRAM</h1>
                    <p className="text-xs font-mono text-slate-600 font-semibold uppercase">Memory Allocation & Worker Registry</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsPullModelOpen(true)}
                  className="px-3 py-1.5 bg-[#ffe600] hover:bg-black text-black hover:text-[#ffe600] text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-1.5 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                  title="Pull new model from HuggingFace / Ollama or add custom GGUF"
                >
                  <Plus className="w-3.5 h-3.5 mr-0.5" />
                  <span>+ PULL / ADD MODEL</span>
                </button>

                <button
                  onClick={fetchCatalog}
                  className="px-3 py-1.5 bg-[#00f0ff] hover:bg-black text-black hover:text-[#00f0ff] text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-1.5 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                  title="Browse pre-packaged sovereign models catalog"
                >
                  <FolderPlus className="w-3.5 h-3.5 mr-0.5" />
                  <span>CATALOG</span>
                </button>

                <button
                  onClick={handleAutoTuneHardware}
                  className="px-3 py-1.5 bg-black hover:bg-[#ffe600] text-white hover:text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-1.5 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                  title="Auto-tune models for host VRAM"
                >
                  <Zap className="w-3.5 h-3.5 mr-0.5 text-[#ffe600]" />
                  <span>AUTO-TUNE</span>
                </button>

                <button
                  onClick={() => { fetchModels(); fetchMetrics(); }}
                  className="px-3 py-1.5 bg-white hover:bg-black text-black hover:text-white text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-1.5 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-0.5" />
                  <span>REFRESH</span>
                </button>
              </div>
            </div>

            {/* Hardware & VRAM Overview Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* System VRAM Budget Card with Live Oscilloscope */}
              <div className="bg-white p-5 border-[3px] border-black shadow-[6px_6px_0px_#000000] relative">
                <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
                  <div className="flex items-center space-x-2">
                    {/* NVIDIA Logo Badge */}
                    <div className="px-2 py-0.5 bg-[#76B900] text-black font-mono font-black text-xs border border-black flex items-center space-x-1 shadow-[2px_2px_0px_#000000]">
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M7.4 3C4.4 3 2 5.4 2 8.4v7.2C2 18.6 4.4 21 7.4 21h9.2c3 0 5.4-2.4 5.4-5.4V8.4C22 5.4 19.6 3 16.6 3H7.4zm0 2h9.2c1.9 0 3.4 1.5 3.4 3.4v7.2c0 1.9-1.5 3.4-3.4 3.4H7.4C5.5 19 4 17.5 4 15.6V8.4C4 6.5 5.5 5 7.4 5zM9 8v8l7-4-7-4z"/>
                      </svg>
                      <span>NVIDIA CUDA</span>
                    </div>
                    <span className="font-mono font-black text-xs uppercase text-black">LIVE GPU VRAM BUDGET</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="flex items-center space-x-1 text-[10px] font-black font-mono px-2 py-0.5 border border-black uppercase bg-[#00e676] text-black">
                      <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping mr-0.5" />
                      LIVE STREAM
                    </span>
                    <button
                      onClick={() => setIsTelemetryModalOpen(true)}
                      className="text-[10px] font-black font-mono px-2 py-0.5 border border-black uppercase bg-[#ffe600] hover:bg-black hover:text-[#ffe600] text-black transition-colors cursor-pointer"
                    >
                      DIAGNOSTICS
                    </button>
                  </div>
                </div>

                <div className="space-y-4 font-mono">
                  <div>
                    <div className="flex justify-between items-baseline mb-1.5">
                      <span className="text-xs font-bold text-black uppercase">
                        {liveTelemetry?.device_name || systemStatus?.hardware?.device_name || 'NVIDIA GB10'} VRAM
                      </span>
                      <span className="text-lg font-black text-black">
                        {(currentLiveVramUsed / 1024).toFixed(1)}{' '}
                        <span className="text-xs font-normal text-slate-600">
                          / {(currentLiveVramTotal / 1024).toFixed(1)} GB ({currentLiveVramUsed.toLocaleString()} MB)
                        </span>
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-4 border-2 border-black p-0.5">
                      <div
                        className={`h-full transition-all duration-300 ${
                          currentLiveVramPct > 90 ? 'bg-[#ff3366]' : currentLiveVramPct > 75 ? 'bg-[#ffe600]' : 'bg-[#00e676]'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(2, currentLiveVramPct))}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                      <span>0 GB</span>
                      <span className="font-bold text-black">
                        {currentLiveVramPct}% ALLOCATED · {(currentLiveVramFree / 1024).toFixed(1)} GB FREE
                      </span>
                      <span>{(currentLiveVramTotal / 1024).toFixed(0)} GB TOTAL</span>
                    </div>
                  </div>

                  {/* Real-time Oscilloscope Sparkline */}
                  <div className="pt-1">
                    <div className="text-[10px] font-bold text-slate-600 uppercase mb-1 flex items-center justify-between">
                      <span className="flex items-center space-x-1">
                        <Activity className="w-3 h-3 text-black" />
                        <span>Real-Time VRAM Waveform</span>
                      </span>
                      <span className="text-[9px] text-slate-500">1000ms SAMPLING</span>
                    </div>
                    <VramSparkline history={telemetryHistory} height={48} strokeColor="#000000" fillColor="#00e676" />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t-2 border-black text-xs">
                    <div className="p-2 bg-[#f5f4ef] border border-black">
                      <span className="text-[9px] text-slate-500 uppercase block font-bold">GPU Core</span>
                      <span className="text-sm font-black text-black">{currentGpuUtil}%</span>
                    </div>
                    <div className="p-2 bg-[#f5f4ef] border border-black">
                      <span className="text-[9px] text-slate-500 uppercase block font-bold">Thermals</span>
                      <span className={`text-sm font-black ${currentGpuTemp > 75 ? 'text-[#ff3366]' : 'text-black'}`}>
                        {currentGpuTemp}°C
                      </span>
                    </div>
                    <div className="p-2 bg-[#f5f4ef] border border-black">
                      <span className="text-[9px] text-slate-500 uppercase block font-bold">Power Draw</span>
                      <span className="text-sm font-black text-black">{currentPower} W</span>
                    </div>
                    <div className="p-2 bg-[#f5f4ef] border border-black">
                      <span className="text-[9px] text-slate-500 uppercase block font-bold">System RAM</span>
                      <span className="text-sm font-black text-black">{currentRamPct}%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Execution & Swap Metrics Card */}
              <div className="bg-white p-5 border-[3px] border-black shadow-[6px_6px_0px_#000000]">
                <div className="flex items-center justify-between border-b-2 border-black pb-3 mb-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-[#00f0ff] border border-black flex items-center justify-center">
                      <Activity className="w-3.5 h-3.5 text-black" />
                    </div>
                    <span className="font-mono font-black text-xs uppercase text-black">DYNAMIC SWAP ENGINE METRICS</span>
                  </div>
                  <span className="text-[10px] font-black font-mono px-2 py-0.5 bg-[#ffe600] border border-black text-black uppercase">
                    0ms RESIDENT REUSE
                  </span>
                </div>

                {modelMetrics ? (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between items-center p-2 bg-[#f5f4ef] border border-black">
                      <span className="font-bold uppercase text-black">Worker Model Swaps</span>
                      <span className="font-black text-base text-black bg-white px-2 py-0.5 border border-black">{modelMetrics.swaps_count || 0}</span>
                    </div>
                    <div className="flex justify-between items-center p-2 bg-[#f5f4ef] border border-black">
                      <span className="font-bold uppercase text-black">Resident Worker Reuses</span>
                      <span className="font-black text-base text-emerald-700 bg-white px-2 py-0.5 border border-black">{modelMetrics.reuses_count || 0}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 bg-[#f5f4ef] border border-black">
                        <span className="text-[10px] text-slate-500 uppercase block font-bold">Total Load Latency</span>
                        <span className="text-sm font-black text-black">{Math.round(modelMetrics.total_load_time_ms || 0)} ms</span>
                      </div>
                      <div className="p-2 bg-[#f5f4ef] border border-black">
                        <span className="text-[10px] text-slate-500 uppercase block font-bold">Inference Compute</span>
                        <span className="text-sm font-black text-black">{Math.round(modelMetrics.total_inference_time_ms || 0)} ms</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-mono text-black flex items-center py-4">
                    <Loader2 className="w-4 h-4 mr-2 animate-spin text-black" />
                    <span>FETCHING METRICS TELEMETRY...</span>
                  </div>
                )}
              </div>
            </div>

            {/* Registered Specialist Workers Section with High-Fidelity Logos */}
            <div>
              {modelActionError && (
                <div className="mb-3 p-3 bg-rose-100 border-2 border-black shadow-[3px_3px_0px_#000000] flex items-center justify-between text-xs font-mono font-bold text-rose-900">
                  <span>{modelActionError}</span>
                  <button onClick={() => setModelActionError(null)} className="px-2 py-0.5 bg-black text-white text-[10px] uppercase cursor-pointer">DISMISS</button>
                </div>
              )}
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-black font-mono text-black uppercase tracking-wider flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-black" />
                  <span>REGISTERED SPECIALIST WORKERS & LOGOS</span>
                </h2>
                <span className="text-xs font-mono text-black font-bold uppercase bg-[#ffe600] px-2 py-0.5 border border-black">
                  AIR-GAPPED OPEN-WEIGHT LOCAL ARTIFACTS
                </span>
              </div>

              <div className="space-y-3">
                {models.map((m, i) => {
                  // Determine provider logo and badge
                  const nameLower = (m.model_name || '').toLowerCase();
                  const workerLower = (m.worker_type || '').toLowerCase();

                  let providerBadge = {
                    name: 'ALIBABA CLOUD',
                    bg: 'bg-[#ff6600]',
                    color: 'text-white',
                    logoType: 'qwen'
                  };

                  if (nameLower.includes('organizer') || workerLower.includes('organizer') || nameLower.includes('sovereign')) {
                    providerBadge = {
                      name: 'SOVEREIGN CORE',
                      bg: 'bg-black',
                      color: 'text-[#ffe600]',
                      logoType: 'sovereign'
                    };
                  } else if (nameLower.includes('deepseek') || workerLower.includes('reasoning')) {
                    providerBadge = {
                      name: 'DEEPSEEK AI',
                      bg: 'bg-[#0e7490]',
                      color: 'text-white',
                      logoType: 'deepseek'
                    };
                  } else if (nameLower.includes('gemma') || nameLower.includes('google')) {
                    providerBadge = {
                      name: 'GOOGLE DEEPMIND',
                      bg: 'bg-[#4285F4]',
                      color: 'text-white',
                      logoType: 'google'
                    };
                  } else if (nameLower.includes('meta') || nameLower.includes('llama')) {
                    providerBadge = {
                      name: 'META AI',
                      bg: 'bg-[#0081FB]',
                      color: 'text-white',
                      logoType: 'meta'
                    };
                  } else if (nameLower.includes('qwen')) {
                    providerBadge = {
                      name: 'ALIBABA QWEN',
                      bg: 'bg-[#615ced]',
                      color: 'text-white',
                      logoType: 'qwen'
                    };
                  }

                  const vramPercent = Math.min(100, Math.round((m.vram_required_mb / (systemStatus?.vram_budget_mb || systemStatus?.total_vram_mb || 122566)) * 100));

                  return (
                    <div
                      key={i}
                      className="bg-white p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[6px_6px_0px_#000000] transition-all"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start space-x-3.5">
                          {/* Dedicated Brand Logo Avatar */}
                          <div className={`w-12 h-12 border-2 border-black flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#000000] ${
                            providerBadge.logoType === 'sovereign'
                              ? 'bg-black text-[#ffe600]'
                              : providerBadge.logoType === 'deepseek'
                              ? 'bg-[#0e7490] text-white'
                              : providerBadge.logoType === 'google'
                              ? 'bg-white text-[#4285F4]'
                              : providerBadge.logoType === 'qwen'
                              ? 'bg-[#615ced] text-white'
                              : 'bg-black text-white'
                          }`}>
                            {providerBadge.logoType === 'sovereign' && (
                              <span className="font-mono text-xl font-black leading-none">⚡</span>
                            )}
                            {providerBadge.logoType === 'deepseek' && (
                              <span className="font-mono font-black text-sm tracking-tighter">DS-R1</span>
                            )}
                            {providerBadge.logoType === 'google' && (
                              <svg className="w-7 h-7" viewBox="0 0 24 24">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                              </svg>
                            )}
                            {providerBadge.logoType === 'qwen' && (
                              <div className="flex flex-col items-center justify-center">
                                <span className="font-mono font-black text-sm tracking-tighter leading-none">通义</span>
                                <span className="text-[8px] font-mono font-bold uppercase leading-none mt-0.5">QWEN</span>
                              </div>
                            )}
                            {providerBadge.logoType !== 'sovereign' && providerBadge.logoType !== 'deepseek' && providerBadge.logoType !== 'google' && providerBadge.logoType !== 'qwen' && (
                              <Bot className="w-6 h-6" />
                            )}
                          </div>

                          {/* Model Details */}
                          <div className="space-y-1 font-mono">
                            <div className="flex items-center space-x-2 flex-wrap">
                              <span className="text-sm font-black text-black uppercase tracking-tight">{m.model_name}</span>
                              <span className={`text-[9px] font-black px-2 py-0.5 border border-black uppercase ${providerBadge.bg} ${providerBadge.color}`}>
                                {providerBadge.name}
                              </span>
                              <span className={`text-[9px] font-black px-1.5 py-0.5 border border-black uppercase ${m.is_loaded ? 'bg-[#00e676] text-black' : 'bg-[#f5f4ef] text-slate-600'}`}>
                                {m.is_loaded ? '● IN RESIDENCE' : '○ EVICTED / COLD'}
                              </span>
                            </div>

                            <div className="flex items-center space-x-3 text-[11px] text-black flex-wrap">
                              <span><strong className="uppercase">ROLE:</strong> {m.worker_type}</span>
                              <span>•</span>
                              <span><strong className="uppercase">VRAM:</strong> {m.is_loaded && m.live_vram_mb ? `${m.live_vram_mb} MB LIVE` : `${m.vram_required_mb} MB REQ`} ({vramPercent}% budget)</span>
                              {m.is_loaded && m.active_ollama_model && (
                                <>
                                  <span>•</span>
                                  <span className="text-emerald-800 font-bold"><strong className="uppercase">OLLAMA GPU:</strong> {m.active_ollama_model}</span>
                                </>
                              )}
                              <span>•</span>
                              <span><strong className="uppercase">LICENSE:</strong> {m.license}</span>
                            </div>

                            {/* Capabilities tags */}
                            {m.capabilities && m.capabilities.length > 0 && (
                              <div className="flex items-center space-x-1.5 pt-1 flex-wrap gap-y-1">
                                {m.capabilities.map((cap: string, cIdx: number) => (
                                  <span key={cIdx} className="text-[9px] font-bold bg-[#f5f4ef] text-black px-1.5 py-0.5 border border-black uppercase">
                                    {cap}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* VRAM Allocation Visual Bar & Actions */}
                        <div className="w-full md:w-64 shrink-0 font-mono space-y-2">
                          <div>
                            <div className="flex justify-between text-[10px] font-bold text-black uppercase mb-1">
                              <span>VRAM FOOTPRINT</span>
                              <span>{m.vram_required_mb} MB ({vramPercent}%)</span>
                            </div>
                            <div className="w-full bg-slate-200 h-3 border border-black p-0.5">
                              <div
                                className={`h-full transition-all duration-300 ${m.is_loaded ? 'bg-[#00e676]' : 'bg-black'}`}
                                style={{ width: `${vramPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center space-x-1.5 pt-1">
                            <button
                              disabled={modelBusyWorker === m.worker_type}
                              onClick={() => m.is_loaded ? handleUnloadModel(m.worker_type) : handleLoadModel(m.worker_type)}
                              className={`flex-1 py-1 px-2 text-[10px] font-black uppercase font-mono border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center space-x-1 disabled:opacity-60 disabled:cursor-wait ${
                                m.is_loaded
                                  ? 'bg-[#ffe600] text-black hover:bg-black hover:text-[#ffe600]'
                                  : 'bg-[#00e676] text-black hover:bg-black hover:text-[#00e676]'
                              }`}
                            >
                              {modelBusyWorker === m.worker_type ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Zap className="w-3 h-3" />
                              )}
                              <span>
                                {modelBusyWorker === m.worker_type
                                  ? (m.is_loaded ? 'EVICTING...' : 'LOADING TO VRAM...')
                                  : (m.is_loaded ? 'UNLOAD' : 'LOAD TO VRAM')}
                              </span>
                            </button>

                            {m.worker_type.toLowerCase() !== 'organizer' && (
                              <button
                                onClick={() => handleRemoveModel(m.worker_type)}
                                className="py-1 px-2.5 text-[10px] font-black uppercase font-mono bg-white hover:bg-[#ff3366] text-black hover:text-white border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center space-x-1"
                                title={`Delete ${m.model_name}`}
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>REMOVE</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ─── MODAL 1: PULL / ADD CUSTOM MODEL MODAL ─── */}
            {isPullModelOpen && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                <div className="bg-white border-[3px] border-black shadow-[8px_8px_0px_#000000] max-w-lg w-full p-6 space-y-4 font-mono">
                  <div className="flex items-center justify-between pb-3 border-b-2 border-black">
                    <div className="flex items-center space-x-2">
                      <div className="w-7 h-7 bg-[#ffe600] border-2 border-black flex items-center justify-center">
                        <Plus className="w-4 h-4 text-black" />
                      </div>
                      <h3 className="text-base font-black uppercase">PULL / REGISTER MODEL</h3>
                    </div>
                    <button
                      onClick={() => setIsPullModelOpen(false)}
                      className="p-1 hover:bg-[#ff3366] hover:text-white border border-black cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Preset Quick Fill Pills */}
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Quick Presets</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'qwen3-next:80b', name: 'Qwen3-Next-80B (General · 256K)', role: 'general', vram: 50000 },
                        { id: 'qwen3-coder-next', name: 'Qwen3-Coder-Next-80B (Coding · 256K)', role: 'coding', vram: 52000 },
                        { id: 'qwen2.5vl:72b', name: 'Qwen2.5-VL-72B (Vision · 125K)', role: 'vision', vram: 48900 },
                        { id: 'llama3.3:70b', name: 'Llama-3.3-70B (Document · 128K)', role: 'document', vram: 43000 }
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setNewModelForm({
                            model_id: preset.id,
                            model_name: preset.name,
                            worker_type: preset.role,
                            vram_required_mb: preset.vram,
                            ram_required_mb: 65536,
                            capabilities: preset.role === 'coding' ? 'python_sandbox, sql_synthesis, plc_scada' : 'deep_reasoning, tool_calling, scada_triage'
                          })}
                          className="px-2 py-0.5 text-[9px] bg-[#f5f4ef] hover:bg-[#ffe600] border border-black font-bold uppercase transition-all cursor-pointer"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handlePullModel} className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-black mb-1">Model ID / Ollama Tag / GGUF Path</label>
                      <input
                        type="text"
                        value={newModelForm.model_id}
                        onChange={(e) => setNewModelForm({ ...newModelForm, model_id: e.target.value })}
                        placeholder="e.g. qwen3-next:80b, qwen3-coder-next, qwen3:32b"
                        className="w-full px-3 py-2 bg-white border-2 border-black font-mono font-bold shadow-[2px_2px_0px_#000000] outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-black mb-1">Display Model Name</label>
                      <input
                        type="text"
                        value={newModelForm.model_name}
                        onChange={(e) => setNewModelForm({ ...newModelForm, model_name: e.target.value })}
                        placeholder="e.g. Qwen3-Next-80B-A3B-Instruct-Q4_K_M"
                        className="w-full px-3 py-2 bg-white border-2 border-black font-mono font-bold shadow-[2px_2px_0px_#000000] outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-black mb-1">Worker Role</label>
                        <select
                          value={newModelForm.worker_type}
                          onChange={(e) => setNewModelForm({ ...newModelForm, worker_type: e.target.value })}
                          className="w-full px-3 py-2 bg-white border-2 border-black font-mono font-bold shadow-[2px_2px_0px_#000000] outline-none cursor-pointer"
                        >
                          <option value="general">general</option>
                          <option value="reasoning">reasoning</option>
                          <option value="coding">coding</option>
                          <option value="document">document</option>
                          <option value="vision">vision</option>
                          <option value="pro_reasoning">pro_reasoning</option>
                          <option value="organizer">organizer</option>
                          <option value="coder">coder</option>
                          <option value="planner">planner</option>
                          <option value="general_chat">general_chat</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-black mb-1">VRAM Required (MB)</label>
                        <input
                          type="number"
                          value={newModelForm.vram_required_mb}
                          onChange={(e) => setNewModelForm({ ...newModelForm, vram_required_mb: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-white border-2 border-black font-mono font-bold shadow-[2px_2px_0px_#000000] outline-none"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase text-black mb-1">Capabilities (Comma-separated)</label>
                      <input
                        type="text"
                        value={newModelForm.capabilities}
                        onChange={(e) => setNewModelForm({ ...newModelForm, capabilities: e.target.value })}
                        placeholder="e.g. deep_reasoning, scada_triage"
                        className="w-full px-3 py-2 bg-white border-2 border-black font-mono font-bold shadow-[2px_2px_0px_#000000] outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-end space-x-2 pt-3 border-t-2 border-black">
                      <button
                        type="button"
                        onClick={() => setIsPullModelOpen(false)}
                        className="px-4 py-2 bg-white hover:bg-slate-100 text-black border-2 border-black font-bold uppercase shadow-[2px_2px_0px_#000000] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={pullLoading}
                        className="px-5 py-2 bg-black hover:bg-[#ffe600] text-[#ffe600] hover:text-black border-2 border-black font-black uppercase shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                      >
                        {pullLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>PULLING / REGISTERING...</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            <span>PULL / REGISTER</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ─── MODAL 2: PRE-PACKAGED MODEL CATALOG MODAL ─── */}
            {isCatalogOpen && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                <div className="bg-white border-[3px] border-black shadow-[8px_8px_0px_#000000] max-w-2xl w-full p-6 space-y-4 font-mono max-h-[85vh] flex flex-col">
                  <div className="flex items-center justify-between pb-3 border-b-2 border-black shrink-0">
                    <div className="flex items-center space-x-2">
                      <div className="w-7 h-7 bg-[#00f0ff] border-2 border-black flex items-center justify-center">
                        <FolderPlus className="w-4 h-4 text-black" />
                      </div>
                      <h3 className="text-base font-black uppercase">SOVEREIGN MODEL CATALOG</h3>
                    </div>
                    <button
                      onClick={() => setIsCatalogOpen(false)}
                      className="p-1 hover:bg-[#ff3366] hover:text-white border border-black cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 font-bold shrink-0">
                    Verified open-weight corporate LLMs optimized for on-premise enterprise compute. Click install to add directly to the active registry.
                  </p>

                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {catalogLoading ? (
                      <div className="flex items-center justify-center py-8 text-xs">
                        <Loader2 className="w-5 h-5 animate-spin mr-2 text-black" />
                        <span>LOADING SOVEREIGN CATALOG...</span>
                      </div>
                    ) : (
                      modelCatalog.map((item, idx) => (
                        <div key={idx} className="p-3.5 bg-[#f5f4ef] border-2 border-black shadow-[3px_3px_0px_#000000] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center space-x-2">
                              <span className="font-black text-xs text-black uppercase">{item.model_name}</span>
                              <span className="text-[9px] bg-black text-[#ffe600] px-1.5 py-0.2 border border-black font-bold uppercase">{item.worker_type}</span>
                              <span className="text-[9px] bg-[#00f0ff] text-black px-1.5 py-0.2 border border-black font-bold">{item.size_gb} GB</span>
                            </div>
                            <p className="text-[10px] text-slate-600 font-medium leading-relaxed">{item.description}</p>
                            <div className="text-[9px] text-slate-500 font-bold">
                              <span>VRAM REQ: {item.vram_required_mb} MB</span> • <span>TARGET: {item.recommended_tier}</span>
                            </div>
                          </div>

                          <button
                            onClick={() => handleInstallFromCatalog(item)}
                            className="px-3 py-1.5 bg-black hover:bg-[#00e676] text-white hover:text-black border-2 border-black text-xs font-black uppercase shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer shrink-0 flex items-center space-x-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>INSTALL</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="pt-3 border-t-2 border-black flex justify-end shrink-0">
                    <button
                      onClick={() => setIsCatalogOpen(false)}
                      className="px-4 py-2 bg-white hover:bg-slate-100 text-black border-2 border-black font-bold uppercase text-xs shadow-[2px_2px_0px_#000000] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            9. SETTINGS
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'settings' && (
          <div className="flex-1 flex flex-col p-6 max-w-3xl mx-auto w-full overflow-y-auto space-y-4">
            <h1 className="text-lg font-bold flex items-center text-slate-800"><Settings className="w-5 h-5 mr-2 text-indigo-500" />Workbench Settings</h1>
            <section className="glass-panel p-5">
              <h2 className="text-xs font-bold text-slate-700 mb-3 flex items-center"><Zap className="w-3.5 h-3.5 mr-1.5 text-amber-500" />Inference Settings</h2>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Max Tokens</label>
                <div className="flex items-center space-x-3"><input type="range" min="256" max="8192" step="256" value={maxTokens} onChange={(e) => setMaxTokens(Number(e.target.value))} className="flex-1 accent-indigo-500" /><span className="text-xs font-mono font-bold text-indigo-600 w-14 text-right">{maxTokens}</span></div>
              </div>
            </section>
            <section className="glass-panel p-5">
              <h2 className="text-xs font-bold text-slate-700 mb-3 flex items-center"><Shield className="w-3.5 h-3.5 mr-1.5 text-sky-500" />Security Constraints</h2>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center border-b border-slate-200/50 pb-2"><div><span className="font-semibold text-slate-600">Air-Gapped Mode</span><p className="text-[10px] text-slate-400">Zero external network egress enforced.</p></div><span className="text-[10px] bg-emerald-100 text-emerald-600 font-bold px-2 py-0.5 rounded">ACTIVE</span></div>
                <div className="flex justify-between items-center border-b border-slate-200/50 pb-2"><div><span className="font-semibold text-slate-600">Role-Based Access Control</span><p className="text-[10px] text-slate-400">Corporate governance &amp; DLP authorization.</p></div><span className="text-[10px] bg-emerald-100 text-emerald-600 font-bold px-2 py-0.5 rounded">ACTIVE</span></div>
                <div className="flex justify-between items-center"><div><span className="font-semibold text-slate-600">Scary Command Protection</span><p className="text-[10px] text-slate-400">Database deletion and destructive commands blocked.</p></div><span className="text-[10px] bg-emerald-100 text-emerald-600 font-bold px-2 py-0.5 rounded">ENFORCED</span></div>
              </div>
            </section>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            REAL-TIME LIVE HARDWARE TELEMETRY & VRAM OSCILLOSCOPE MODAL
        ══════════════════════════════════════════════════════════════ */}
        {isTelemetryModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="max-w-3xl w-full bg-white border-[3px] border-black shadow-[8px_8px_0px_#000000] p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 border-black pb-3">
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 bg-[#00e676] border-2 border-black shadow-[2px_2px_0px_#000000]">
                    <Activity className="w-5 h-5 text-black" />
                  </div>
                  <div>
                    <h2 className="text-base font-black font-mono text-black uppercase tracking-wider flex items-center space-x-2">
                      <span>LIVE HARDWARE & VRAM TELEMETRY</span>
                      <span className="flex items-center space-x-1 text-[10px] bg-[#00e676] px-1.5 py-0.5 border border-black">
                        <span className="w-1.5 h-1.5 bg-black rounded-full animate-ping" />
                        <span>1000ms STREAM</span>
                      </span>
                    </h2>
                    <p className="text-xs text-slate-600 font-mono">
                      {liveTelemetry?.device_name || systemStatus?.hardware?.device_name || 'NVIDIA GB10'} · Driver: {liveTelemetry?.driver_version || systemStatus?.hardware?.driver_version || '580.173'} · CUDA CC {liveTelemetry?.compute_cap || systemStatus?.hardware?.compute_cap || '12.1'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsTelemetryModalOpen(false)}
                  className="p-1.5 bg-white hover:bg-[#ff3366] text-black hover:text-white border-2 border-black shadow-[2px_2px_0px_#000000] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* VRAM Main Oscilloscope Chart */}
              <div className="p-4 bg-[#f5f4ef] border-2 border-black shadow-[3px_3px_0px_#000000] space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-black text-black uppercase">
                  <div className="flex items-center space-x-1.5">
                    <Gauge className="w-4 h-4 text-black" />
                    <span>REAL-TIME VRAM OSCILLOSCOPE (30-SECOND ROLLING WINDOW)</span>
                  </div>
                  <span className="text-[11px] bg-black text-[#00e676] px-2 py-0.5 font-mono">
                    {currentLiveVramPct}% CAPACITY ALLOCATED
                  </span>
                </div>

                <VramSparkline history={telemetryHistory} height={70} strokeColor="#000000" fillColor="#00e676" />
              </div>

              {/* Key Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                {/* VRAM Used */}
                <div className="p-3 bg-white border-2 border-black shadow-[2px_2px_0px_#000000]">
                  <span className="text-[10px] text-slate-500 font-black uppercase block">VRAM ALLOCATED</span>
                  <div className="text-lg font-black text-black">
                    {(currentLiveVramUsed / 1024).toFixed(1)}{' '}
                    <span className="text-xs text-slate-500 font-normal">/ {(currentLiveVramTotal / 1024).toFixed(1)} GB</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-bold mt-1">
                    {currentLiveVramUsed.toLocaleString()} MB ({currentLiveVramPct}%)
                  </div>
                </div>

                {/* VRAM Free */}
                <div className="p-3 bg-white border-2 border-black shadow-[2px_2px_0px_#000000]">
                  <span className="text-[10px] text-slate-500 font-black uppercase block">FREE VRAM HEADROOM</span>
                  <div className="text-lg font-black text-[#00e676]">
                    {(currentLiveVramFree / 1024).toFixed(1)}{' '}
                    <span className="text-xs text-slate-500 font-normal">GB</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-bold mt-1">
                    {currentLiveVramFree.toLocaleString()} MB available
                  </div>
                </div>

                {/* GPU Core & Thermals */}
                <div className="p-3 bg-white border-2 border-black shadow-[2px_2px_0px_#000000]">
                  <span className="text-[10px] text-slate-500 font-black uppercase block">GPU CORE & TEMP</span>
                  <div className="text-lg font-black text-black flex items-baseline space-x-1.5">
                    <span>{currentGpuUtil}%</span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className={currentGpuTemp > 75 ? 'text-[#ff3366]' : 'text-black'}>{currentGpuTemp}°C</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-bold mt-1">
                    Power: {currentPower}W
                  </div>
                </div>

                {/* System RAM */}
                <div className="p-3 bg-white border-2 border-black shadow-[2px_2px_0px_#000000]">
                  <span className="text-[10px] text-slate-500 font-black uppercase block">SYSTEM RAM</span>
                  <div className="text-lg font-black text-black">
                    {(currentRamUsed / 1024).toFixed(1)}{' '}
                    <span className="text-xs text-slate-500 font-normal">/ {(currentRamTotal / 1024).toFixed(1)} GB</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-bold mt-1">
                    {currentRamPct}% RAM · CPU {currentCpuPct}%
                  </div>
                </div>
              </div>

              {/* Active GPU Compute Processes */}
              <div className="border-2 border-black">
                <div className="bg-black text-[#ffe600] px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center justify-between">
                  <span className="flex items-center space-x-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>ACTIVE GPU COMPUTE PROCESSES ({liveTelemetry?.active_processes?.length || 0})</span>
                  </span>
                  <span className="text-[10px] text-slate-300">NVIDIA CUDA DRIVER PID LEDGER</span>
                </div>

                {liveTelemetry?.active_processes && liveTelemetry.active_processes.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="bg-[#f5f4ef] border-b border-black text-[10px] font-black uppercase text-black">
                        <tr>
                          <th className="px-3 py-1.5">PID</th>
                          <th className="px-3 py-1.5">PROCESS NAME</th>
                          <th className="px-3 py-1.5 text-right">GPU MEMORY USAGE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/10">
                        {liveTelemetry.active_processes.map((proc, idx) => (
                          <tr key={idx} className="hover:bg-[#ffe600]/20">
                            <td className="px-3 py-1.5 font-bold">{proc.pid}</td>
                            <td className="px-3 py-1.5 text-slate-700">{proc.name}</td>
                            <td className="px-3 py-1.5 text-right font-black text-black">
                              {proc.used_memory_mb} MB ({(proc.used_memory_mb / 1024).toFixed(2)} GB)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-3 text-xs font-mono text-slate-500 text-center bg-white">
                    No active non-host compute processes registered.
                  </div>
                )}
              </div>

              {/* Model Residency Breakdown */}
              <div className="border-2 border-black">
                <div className="bg-[#ffe600] text-black px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center justify-between border-b-2 border-black">
                  <span>SPECIALIST WORKER RESIDENCY & VRAM FOOTPRINT</span>
                  <span className="text-[10px]">ORGANIZER 500M + 70B/80B CLUSTER</span>
                </div>
                <div className="p-3 bg-white grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                  {models.map((m, idx) => (
                    <div key={idx} className="p-2 border border-black flex items-center justify-between">
                      <div>
                        <div className="font-black text-black uppercase flex items-center space-x-1.5">
                          <span className={`w-2 h-2 rounded-full ${m.is_loaded ? 'bg-[#00e676]' : 'bg-slate-300'}`} />
                          <span>{m.worker_type}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[190px]">{m.model_name}</div>
                      </div>
                      <div className="text-right">
                        <span className={`text-[9px] font-black px-1.5 py-0.5 border border-black uppercase ${
                          m.is_loaded ? 'bg-[#00e676] text-black' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {m.is_loaded ? 'RESIDENT' : 'COLD'}
                        </span>
                        <div className="text-[10px] font-black text-black mt-0.5">
                          {(m.vram_required_mb / 1024).toFixed(1)} GB
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between pt-2 border-t-2 border-black text-xs font-mono">
                <span className="text-slate-500 text-[11px]">
                  Telemetry Latency: {liveTelemetry?.latency_ms ?? 220}ms · Zero Telemetry Egress
                </span>
                <button
                  onClick={() => setIsTelemetryModalOpen(false)}
                  className="px-4 py-1.5 bg-black hover:bg-[#ffe600] text-white hover:text-black font-black uppercase border-2 border-black shadow-[2px_2px_0px_#000000] cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </main>
    </div>
  );
}
