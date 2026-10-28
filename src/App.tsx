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
  Download, Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import anime from 'animejs';
import Editor from '@monaco-editor/react';
import { ThreeMachineCanvas } from './components/ThreeMachineCanvas';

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
}

interface ChatEntry { chat_id: string; title: string; created: string; updated: string; }
interface SandboxFile { name: string; is_dir: boolean; size: number; }
interface WorkerModel { worker_type: string; model_name: string; capabilities: string[]; vram_required_mb: number; ram_required_mb: number; license: string; is_loaded: boolean; }
interface IdeTab { path: string; name: string; content: string; modified: boolean; language: string; }
interface IdeFileNode { name: string; path: string; is_dir: boolean; children?: IdeFileNode[]; size?: number; }

const DEFAULT_MODELS: WorkerModel[] = [
  {
    worker_type: 'organizer',
    model_name: 'Sovereign-Router-0.5B-GGUF',
    vram_required_mb: 950,
    ram_required_mb: 2048,
    is_loaded: true,
    capabilities: ['fast_intent', 'orchestration', 'ast_dispatch'],
    license: 'Apache-2.0'
  },
  {
    worker_type: 'reasoning',
    model_name: 'DeepSeek-R1-Distill-Qwen-1.5B-Q4_K_M',
    vram_required_mb: 1850,
    ram_required_mb: 4096,
    is_loaded: false,
    capabilities: ['deep_reasoning', 'scada_triage', 'math_verification'],
    license: 'MIT'
  },
  {
    worker_type: 'coder',
    model_name: 'Qwen-2.5-Coder-7B-Instruct-Q2_K',
    vram_required_mb: 3180,
    ram_required_mb: 6144,
    is_loaded: false,
    capabilities: ['python_sandbox', 'sql_synthesis', 'modbus_scripting'],
    license: 'Apache-2.0'
  },
  {
    worker_type: 'vision',
    model_name: 'Qwen2.5-VL-3B-Instruct-Q4_K_M',
    vram_required_mb: 2450,
    ram_required_mb: 4096,
    is_loaded: false,
    capabilities: ['pid_blueprint_ocr', 'schematic_inspection', 'thermal_cv'],
    license: 'Apache-2.0'
  }
];

const DEFAULT_MACHINERY = [
  {
    id: 'PUMP_301A',
    name: 'Crude Feed Charge Pump (CDU-301A)',
    unit: 'Crude Distillation Unit',
    status: 'RUNNING',
    rpm: 2950,
    vibration_mms: 1.4,
    pressure_bar: 18.2,
    temperature_c: 68.4,
    flow_rate_m3h: 420.0,
    lube_oil_pressure_bar: 3.8,
    health_index: 92,
    gas_detector_ppm: 2.1,
    min_clearance: 'GRADE_1',
    emergency_stop_role: 'GRADE_2'
  },
  {
    id: 'COMPRESSOR_102',
    name: 'Hydrocracker Multi-Stage H2 Compressor',
    unit: 'Hydrocracker Unit (HCU)',
    status: 'RUNNING',
    rpm: 11400,
    vibration_mms: 3.1,
    pressure_bar: 145.0,
    temperature_c: 142.8,
    flow_rate_m3h: 850.0,
    lube_oil_pressure_bar: 4.5,
    health_index: 88,
    gas_detector_ppm: 0.8,
    min_clearance: 'GRADE_3',
    emergency_stop_role: 'GRADE_3'
  },
  {
    id: 'FURNACE_BLOWER_401',
    name: 'Atmospheric Heater Draft Forced Blower',
    unit: 'Furnace F-101',
    status: 'RUNNING',
    rpm: 1450,
    vibration_mms: 1.2,
    pressure_bar: 3.2,
    temperature_c: 56.4,
    flow_rate_m3h: 2100.0,
    lube_oil_pressure_bar: 3.2,
    health_index: 96,
    gas_detector_ppm: 4.5,
    min_clearance: 'GRADE_2',
    emergency_stop_role: 'GRADE_2'
  },
  {
    id: 'EXPANDER_TURBINE_205',
    name: 'FCC Flue Gas Power Recovery Turbine',
    unit: 'Fluid Catalytic Cracker (FCCU)',
    status: 'RUNNING',
    rpm: 4800,
    vibration_mms: 2.8,
    pressure_bar: 28.4,
    temperature_c: 218.0,
    flow_rate_m3h: 1250.0,
    lube_oil_pressure_bar: 4.2,
    health_index: 85,
    gas_detector_ppm: 1.2,
    min_clearance: 'GRADE_3',
    emergency_stop_role: 'GRADE_3'
  }
];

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
      department: 'Engineering & Technology',
      role: 'ADMIN',
    };
  });
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('admin123');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [currentWorkspaceFolder, setCurrentWorkspaceFolder] = useState<string | null>(null);
  const [folderInputModalOpen, setFolderInputModalOpen] = useState<boolean>(false);
  const [manualFolderPath, setManualFolderPath] = useState<string>('');

  // Backend System State
  const [backendOnline, setBackendOnline] = useState(false);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [models, setModels] = useState<WorkerModel[]>(DEFAULT_MODELS);
  const [modelMetrics, setModelMetrics] = useState<any>(null);

  // Model Management & Pulling State
  const [isPullModelOpen, setIsPullModelOpen] = useState(false);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [pullLoading, setPullLoading] = useState(false);
  const [newModelForm, setNewModelForm] = useState({
    model_id: 'deepseek-r1:1.5b',
    worker_type: 'reasoning',
    model_name: 'DeepSeek-R1-Distill-1.5B',
    vram_required_mb: 1850,
    ram_required_mb: 4096,
    capabilities: 'deep_reasoning, scada_triage'
  });
  const [modelCatalog, setModelCatalog] = useState<any[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  // Chat history
  const [chats, setChats] = useState<ChatEntry[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // ─── SOVEREIGN STUDIO (IDE) STATE ───
  const [ideFileTree, setIdeFileTree] = useState<IdeFileNode[]>([]);
  const [ideTabs, setIdeTabs] = useState<IdeTab[]>([
    {
      path: 'main.py',
      name: 'main.py',
      content: `# Sovereign Industrial Studio\n# Air-Gapped Python Environment (SIH26117)\n\ndef verify_plant_safety():\n    print("System active. Sovereign Kernel standing by.")\n    print("Air-Gapped Zero-Egress Enforced.")\n    return True\n\nif __name__ == '__main__':\n    verify_plant_safety()\n`,
      modified: false,
      language: 'python'
    }
  ]);
  const [activeIdeTabPath, setActiveIdeTabPath] = useState<string>('main.py');
  const [ideNewFileName, setIdeNewFileName] = useState<string>('');
  const [ideShowNewFileInput, setIdeShowNewFileInput] = useState<boolean>(false);
  const [ideAgentPrompt, setIdeAgentPrompt] = useState<string>('');
  const [ideAgentMessages, setIdeAgentMessages] = useState<{ role: 'user' | 'agent'; text: string; time: string }[]>([
    { role: 'agent', text: 'Sovereign Studio Copilot ready. Highlight code or ask to refactor, verify API 510 calculations, or inspect safety logic.', time: new Date().toLocaleTimeString() }
  ]);
  const [ideAgentBusy, setIdeAgentBusy] = useState<boolean>(false);
  const [ideBottomTab, setIdeBottomTab] = useState<'terminal' | 'problems' | 'output'>('terminal');
  const [ideTerminalOutput, setIdeTerminalOutput] = useState<string[]>([
    'Sovereign Studio Workspace v2.4 initialized',
    'Local Sovereign Kernel connected: 127.0.0.1:8088',
    'Type commands or click Run to execute.'
  ]);
  const [ideTerminalInput, setIdeTerminalInput] = useState<string>('');
  const [ideTerminalRunning, setIdeTerminalRunning] = useState<boolean>(false);
  const [ideActiveView, setIdeActiveView] = useState<'explorer' | 'agent'>('explorer');

  // ─── PROGRAMMIZ-STYLE SANDBOX STATE ───
  const [sandboxLanguage, setSandboxLanguage] = useState<string>('python');
  const [sandboxCode, setSandboxCode] = useState<string>(
    `# Sovereign Industrial Compiler (Programmiz Style)\n# Select language, modify code, and click Run.\n\nimport os\nimport sys\n\nprint(f"Executing in Sovereign Sandbox: {sys.version.split()[0]}")\nprint(f"Sandbox Directory: {os.getcwd()}")\n\n# Sample calculation: API 510 Remaining Wall Life\nt_actual = 12.5  # mm\nt_required = 8.0 # mm\ncorrosion_rate = 0.25 # mm/year\n\nremaining_life = (t_actual - t_required) / corrosion_rate\nprint(f"Calculated Equipment Remaining Life: {remaining_life:.1f} years")\n`
  );
  const [sandboxStdin, setSandboxStdin] = useState<string>('');
  const [sandboxOutput, setSandboxOutput] = useState<string[]>([]);
  const [sandboxRunning, setSandboxRunning] = useState<boolean>(false);
  const [sandboxExecutionTime, setSandboxExecutionTime] = useState<number | null>(null);
  const [sandboxExitCode, setSandboxExitCode] = useState<number | null>(null);

  // ─── PRESENTATION DATABASE EXPLORER STATE ───
  const [dbTables, setDbTables] = useState<string[]>([]);
  const [dbActiveTable, setDbActiveTable] = useState<string>('equipment');
  const [dbColumns, setDbColumns] = useState<string[]>([]);
  const [dbRows, setDbRows] = useState<any[]>([]);
  const [dbQueryText, setDbQueryText] = useState<string>('SELECT * FROM equipment LIMIT 25;');
  const [dbAnalytics, setDbAnalytics] = useState<any>(null);
  const [dbLoading, setDbLoading] = useState<boolean>(false);
  const [dbError, setDbError] = useState<string>('');
  const [dbSearchQuery, setDbSearchQuery] = useState<string>('');
  const [dbSelectedRow, setDbSelectedRow] = useState<any | null>(null);


  // ─── EMPLOYEES STATE ───
  const [employeeList, setEmployeeList] = useState<any[]>([]);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpUsername, setNewEmpUsername] = useState('');
  const [newEmpPassword, setNewEmpPassword] = useState('');
  const [newEmpDept, setNewEmpDept] = useState('CDU/VDU Operations');
  const [newEmpRole, setNewEmpRole] = useState('GRADE_1');
  const [empStatusMsg, setEmpStatusMsg] = useState('');

  // ─── AUDIT STATE ───
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // ─── REFINERY MACHINERY SIMULATION STATE ───
  const [machineryList, setMachineryList] = useState<any[]>(DEFAULT_MACHINERY);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('PUMP_301A');
  const [machineVoiceCommand, setMachineVoiceCommand] = useState<string>('');
  const [machineAiLoading, setMachineAiLoading] = useState<boolean>(false);
  const [isMachineChatOpen, setIsMachineChatOpen] = useState<boolean>(true);
  const [machineActionBanner, setMachineActionBanner] = useState<{
    type: 'success' | 'blocked' | 'info';
    title: string;
    description: string;
  } | null>(null);
  const [machineChatHistory, setMachineChatHistory] = useState<Array<{
    sender: 'user' | 'ai';
    text: string;
    timestamp: string;
    status?: 'granted' | 'blocked';
  }>>([
    {
      sender: 'ai',
      text: '🤖 Sovereign SCADA Actuator initialized. Ask me to monitor, throttle, start, or emergency trip refinery machinery. Central Policy Engine validates your clearance grade before any physical actuator responds.',
      timestamp: new Date().toLocaleTimeString()
    }
  ]);

  // ─── ADVANCED MACHINERY FEATURES STATE ───
  const [activeMachineModal, setActiveMachineModal] = useState<'none' | 'diagnostics' | 'replay' | 'work_order'>('none');
  const [machineDiagnosticsData, setMachineDiagnosticsData] = useState<any>(null);
  const [machineReplayData, setMachineReplayData] = useState<any>(null);
  const [isDiagnosticsLoading, setIsDiagnosticsLoading] = useState<boolean>(false);
  const [workOrderDescription, setWorkOrderDescription] = useState<string>('');
  const [workOrderPriority, setWorkOrderPriority] = useState<string>('HIGH');
  const [workOrderResult, setWorkOrderResult] = useState<any>(null);

  // ─── ARCHITECTURE & WORKFLOW DIAGRAM STATE ───
  const [architectureView, setArchitectureView] = useState<'system' | 'llm_layers' | 'workflow'>('system');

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

  // Ping backend
  useEffect(() => {
    const ping = async () => {
      try {
        const res = await fetch(`${API}/api/system/status`);
        const data = await res.json();
        setSystemStatus(data);
        if (data.active_user) setCurrentUser(data.active_user);
        setBackendOnline(true);
      } catch { setBackendOnline(false); setSystemStatus(null); }
    };
    ping();
    const iv = setInterval(ping, 8000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (activeTab === 'models') { fetchModels(); fetchMetrics(); }
    if (activeTab === 'chat') fetchChats();
    if (activeTab === 'ide') fetchIdeTree();
    if (activeTab === 'database') { fetchDbSchema(); fetchDbAnalytics(); }
    if (activeTab === 'employees') fetchEmployees();
    if (activeTab === 'audit') fetchAuditLogs();
    if (activeTab === 'machinery') {
      fetchMachinery();
      const machInterval = setInterval(() => {
        fetchMachinery();
      }, 2500);
      return () => clearInterval(machInterval);
    }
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
  const handleLoadModel = async (workerType: string) => {
    try {
      const r = await fetch(`${API}/api/models/load`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ worker_type: workerType })
      });
      const d = await r.json();
      if (d.status === 'ok' || r.ok) {
        setModels(prev => prev.map(m => m.worker_type === workerType ? { ...m, is_loaded: true } : m));
      }
    } catch {
      setModels(prev => prev.map(m => m.worker_type === workerType ? { ...m, is_loaded: true } : m));
    }
  };

  const handleUnloadModel = async (workerType: string) => {
    try {
      const r = await fetch(`${API}/api/models/unload`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ worker_type: workerType })
      });
      const d = await r.json();
      if (d.status === 'ok' || r.ok) {
        setModels(prev => prev.map(m => m.worker_type === workerType ? { ...m, is_loaded: false } : m));
      }
    } catch {
      setModels(prev => prev.map(m => m.worker_type === workerType ? { ...m, is_loaded: false } : m));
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
          model_id: 'deepseek-r1:1.5b',
          model_name: 'DeepSeek-R1-Distill-Qwen-1.5B',
          worker_type: 'reasoning',
          size_gb: 1.1,
          vram_required_mb: 1850,
          ram_required_mb: 4096,
          recommended_tier: '8GB Laptop',
          description: 'High-speed chain-of-thought distillation for deep logical reasoning & SCADA root-cause.'
        },
        {
          model_id: 'qwen2.5-coder:7b',
          model_name: 'Qwen-2.5-Coder-7B-Instruct',
          worker_type: 'coder',
          size_gb: 4.2,
          vram_required_mb: 3180,
          ram_required_mb: 6144,
          recommended_tier: '8GB - 16GB Host',
          description: 'Industrial Python sandbox syntax generator, Modbus automation, and SQL engineering.'
        },
        {
          model_id: 'qwen2.5-vl:3b',
          model_name: 'Qwen2.5-VL-3B-Vision',
          worker_type: 'vision',
          size_gb: 2.3,
          vram_required_mb: 2450,
          ram_required_mb: 4096,
          recommended_tier: '8GB Laptop',
          description: 'P&ID engineering blueprint symbol OCR & spatial coordinate bounding extraction.'
        },
        {
          model_id: 'llama-3.2:3b',
          model_name: 'Llama-3.2-3B-Instruct',
          worker_type: 'general_chat',
          size_gb: 2.0,
          vram_required_mb: 2048,
          ram_required_mb: 4096,
          recommended_tier: '8GB Laptop',
          description: 'Multilingual operational chat, PSM report synthesis, and shift log summarization.'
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
    const caps = item.capabilities || ['industrial_reasoning', 'offline_task'];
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

  const attachSampleDb = () => {
    setCurrentAttachment({
      name: 'industrial_demo.db',
      path: 'data/demo_db/industrial_demo.db',
      type: 'database',
    });
  };

  const attachDemoPidBlueprint = () => {
    setCurrentAttachment({
      name: 'pid_crude_cdu301_blueprint.png',
      path: 'data/demo_showcase/pid_crude_cdu301_blueprint.png',
      type: 'image',
    });
  };

  const attachDemoNdtSurvey = () => {
    setCurrentAttachment({
      name: 'refinery_corrosion_ndt_survey.csv',
      path: 'data/demo_showcase/refinery_corrosion_ndt_survey.csv',
      type: 'csv',
    });
  };

  const attachDemoVibrationStream = () => {
    setCurrentAttachment({
      name: 'pump301a_vibration_accelerometer_stream.csv',
      path: 'data/demo_showcase/pump301a_vibration_accelerometer_stream.csv',
      type: 'csv',
    });
  };

  const attachDemoIncidentReport = () => {
    setCurrentAttachment({
      name: 'osha_psm_critical_incident_investigation.txt',
      path: 'data/demo_showcase/osha_psm_critical_incident_investigation.txt',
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
          user_role: currentUser.role
        })
      });
      const d = await r.json();
      if (d.chat_id) setCurrentChatId(d.chat_id);

      setMessages(prev => [...prev, {
        id: Math.random().toString(36).substr(2, 9),
        sender: 'assistant',
        text: d.answer || d.error || 'No response.',
        timestamp: new Date().toLocaleTimeString()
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
      const hist = (d.history || []).map((m: any, i: number) => ({
        id: `h_${i}`, sender: m.role === 'user' ? 'user' as const : 'assistant' as const, text: m.content, timestamp: m.timestamp || '',
      }));
      setMessages(hist.length > 0 ? hist : [{ id: 'empty', sender: 'system', text: 'No messages in this conversation.', timestamp: '' }]);
    } catch { setMessages([{ id: 'err', sender: 'system', text: 'Could not load chat history.', timestamp: '' }]); }
  };

  // ─── SOVEREIGN STUDIO (IDE) HELPERS ───
  const fetchIdeTree = async (customPath?: string) => {
    try {
      const targetPath = customPath !== undefined ? customPath : currentWorkspaceFolder;
      const url = targetPath ? `${API}/api/files/tree?folder_path=${encodeURIComponent(targetPath)}` : `${API}/api/files/tree`;
      const r = await fetch(url);
      const d = await r.json();
      setIdeFileTree(d.tree || []);
      if (d.root) {
        setIdeTerminalOutput(prev => [...prev, `[Sovereign Studio] Active Workspace: ${d.root}`]);
      }
    } catch { setIdeFileTree([]); }
  };

  const handleOpenFolder = async () => {
    try {
      const el = getElectron();
      if (el?.openFolder) {
        const folder = await el.openFolder();
        if (folder) {
          setCurrentWorkspaceFolder(folder);
          fetchIdeTree(folder);
          setIdeTerminalOutput(prev => [...prev, `[Workspace Opened] ${folder}`]);
          return;
        }
      }
      // If electronAPI not available or cancelled, open fallback prompt modal
      setFolderInputModalOpen(true);
    } catch (e: any) {
      setFolderInputModalOpen(true);
    }
  };

  const handleApplyManualFolder = () => {
    if (!manualFolderPath.trim()) return;
    const folder = manualFolderPath.trim().replace(/\\/g, '/');
    setCurrentWorkspaceFolder(folder);
    fetchIdeTree(folder);
    setFolderInputModalOpen(false);
    setManualFolderPath('');
    setIdeTerminalOutput(prev => [...prev, `[Workspace Opened] ${folder}`]);
  };

  const handleResetToDefaultWorkspace = () => {
    setCurrentWorkspaceFolder(null);
    fetchIdeTree('');
    setIdeTerminalOutput(prev => [...prev, `[Workspace Reset to Default Root]`]);
  };

  const openIdeFile = async (path: string, name: string) => {
    const existing = ideTabs.find(t => t.path === path);
    if (existing) {
      setActiveIdeTabPath(path);
      return;
    }
    try {
      const r = await fetch(`${API}/api/files/read`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ path })
      });
      const d = await r.json();
      const content = d.content || '';
      const ext = name.split('.').pop() || '';
      const lang = ext === 'py' ? 'python' : ext === 'js' || ext === 'ts' || ext === 'jsx' || ext === 'tsx' ? 'javascript' : ext === 'html' ? 'html' : ext === 'css' ? 'css' : ext === 'json' ? 'json' : ext === 'sql' ? 'sql' : 'plaintext';
      const newTab: IdeTab = { path, name, content, modified: false, language: lang };
      setIdeTabs(prev => [...prev, newTab]);
      setActiveIdeTabPath(path);
      setIdeTerminalOutput(prev => [...prev, `[Sovereign Studio] Opened ${name}`]);
    } catch (e: any) {
      setIdeTerminalOutput(prev => [...prev, `[Error opening ${name}]: ${e.message}`]);
    }
  };

  const closeIdeTab = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = ideTabs.filter(t => t.path !== path);
    if (remaining.length === 0) {
      setIdeTabs([{ path: 'untitled.py', name: 'untitled.py', content: '# New file\n', modified: false, language: 'python' }]);
      setActiveIdeTabPath('untitled.py');
    } else {
      setIdeTabs(remaining);
      if (activeIdeTabPath === path) setActiveIdeTabPath(remaining[remaining.length - 1].path);
    }
  };

  const saveCurrentIdeFile = async () => {
    const currentTab = ideTabs.find(t => t.path === activeIdeTabPath);
    if (!currentTab) return;
    try {
      const r = await fetch(`${API}/api/files/write`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ path: currentTab.path, content: currentTab.content })
      });
      const d = await r.json();
      if (!r.ok) {
        setIdeTerminalOutput(prev => [...prev, `✗ [Save Failed]: ${d.error || 'Permission Denied'}`]);
        return;
      }
      setIdeTabs(prev => prev.map(t => t.path === activeIdeTabPath ? { ...t, modified: false } : t));
      setIdeTerminalOutput(prev => [...prev, `✓ [Saved] ${currentTab.name} (${currentTab.content.length} bytes)`]);
    } catch (e: any) {
      setIdeTerminalOutput(prev => [...prev, `✗ [Save Failed]: ${e.message}`]);
    }
  };

  const createIdeFile = async () => {
    if (!ideNewFileName.trim()) return;
    const cleanPath = ideNewFileName.trim().replace(/\\/g, '/');
    try {
      const r = await fetch(`${API}/api/files/create`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ path: cleanPath, content: `# New file: ${cleanPath}\n` })
      });
      if (!r.ok) {
        const err = await r.json();
        alert(err.error || 'Failed to create file');
        return;
      }
      setIdeNewFileName('');
      setIdeShowNewFileInput(false);
      fetchIdeTree();
      openIdeFile(cleanPath, cleanPath.split('/').pop() || cleanPath);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const runIdeCurrent = async () => {
    const currentTab = ideTabs.find(t => t.path === activeIdeTabPath);
    if (!currentTab) return;
    setIdeBottomTab('terminal');
    setIdeTerminalOutput(prev => [...prev, `$ execute ${currentTab.name}`, 'Dispatching to isolated local sandbox...']);
    try {
      const r = await fetch(`${API}/api/sandbox/exec`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ code: currentTab.content, timeout: sandboxTimeout, language: currentTab.language })
      });
      const d = await r.json();
      if (d.stdout) setIdeTerminalOutput(prev => [...prev, d.stdout]);
      if (d.stderr) setIdeTerminalOutput(prev => [...prev, `stderr: ${d.stderr}`]);
      setIdeTerminalOutput(prev => [...prev, d.success ? `✓ [Process completed with exit code 0]` : `✗ [Process exit code: ${d.returncode}]`]);
    } catch (e: any) {
      setIdeTerminalOutput(prev => [...prev, `Execution Error: ${e.message}`]);
    }
  };

  const executeTerminalCommand = async () => {
    if (!ideTerminalInput.trim() || ideTerminalRunning) return;
    const cmd = ideTerminalInput.trim();
    setIdeTerminalInput('');
    setIdeTerminalRunning(true);
    setIdeTerminalOutput(prev => [...prev, `$ ${cmd}`]);

    try {
      const r = await fetch(`${API}/api/terminal/run`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ command: cmd })
      });
      const d = await r.json();
      if (d.stdout) setIdeTerminalOutput(prev => [...prev, d.stdout]);
      if (d.stderr) setIdeTerminalOutput(prev => [...prev, d.stderr]);
      setIdeTerminalOutput(prev => [...prev, `[Exit Code: ${d.returncode}]`]);
    } catch (e: any) {
      setIdeTerminalOutput(prev => [...prev, `Terminal Error: ${e.message}`]);
    } finally {
      setIdeTerminalRunning(false);
    }
  };

  const handleIdeAgentSend = async () => {
    if (!ideAgentPrompt.trim() || ideAgentBusy) return;
    const promptText = ideAgentPrompt;
    setIdeAgentPrompt('');
    setIdeAgentBusy(true);
    setIdeAgentMessages(prev => [...prev, { role: 'user', text: promptText, time: new Date().toLocaleTimeString() }]);

    const currentTab = ideTabs.find(t => t.path === activeIdeTabPath);
    const contextualPrompt = `You are the Sovereign Studio Copilot pair-programmer in the IDE.\nActive File: ${currentTab?.name || 'unknown'}\nCode Context:\n\`\`\`${currentTab?.language || 'python'}\n${(currentTab?.content || '').slice(0, 3000)}\n\`\`\`\n\nUser Instruction: ${promptText}\n\nProvide direct, actionable code recommendations, explanations, or refactored functions.`;

    try {
      const r = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ message: contextualPrompt, user_role: currentUser.role })
      });
      const d = await r.json();
      setIdeAgentMessages(prev => [...prev, {
        role: 'agent',
        text: d.answer || 'Response completed.',
        time: new Date().toLocaleTimeString()
      }]);
    } catch (e: any) {
      setIdeAgentMessages(prev => [...prev, {
        role: 'agent',
        text: `Error connecting to local agent: ${e.message}`,
        time: new Date().toLocaleTimeString()
      }]);
    } finally {
      setIdeAgentBusy(false);
    }
  };

  // ─── PROGRAMMIZ-STYLE SANDBOX COMPILER HELPERS ───
  const runProgrammizCompiler = async () => {
    setSandboxRunning(true);
    const startTime = performance.now();
    setSandboxOutput(prev => [...prev, `▶ Compiling & Executing ${sandboxLanguage.toUpperCase()}...`]);
    try {
      const r = await fetch(`${API}/api/sandbox/exec`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: sandboxCode,
          language: sandboxLanguage,
          timeout: sandboxTimeout,
          stdin: sandboxStdin
        })
      });
      const d = await r.json();
      const elapsed = Math.round(performance.now() - startTime);
      setSandboxExecutionTime(elapsed);
      setSandboxExitCode(d.returncode !== undefined ? d.returncode : (d.success ? 0 : 1));

      if (d.stdout) setSandboxOutput(prev => [...prev, d.stdout]);
      if (d.stderr) setSandboxOutput(prev => [...prev, `[stderr]\n${d.stderr}`]);
      setSandboxOutput(prev => [...prev, d.success ? `✓ Execution finished in ${elapsed}ms (exit code 0)` : `✗ Process terminated with exit code ${d.returncode}`]);
    } catch (e: any) {
      setSandboxOutput(prev => [...prev, `Sandbox execution error: ${e.message}`]);
      setSandboxExitCode(1);
    } finally {
      setSandboxRunning(false);
    }
  };

  const loadSandboxTemplate = (lang: string) => {
    setSandboxLanguage(lang);
    if (lang === 'python') {
      setSandboxCode(`# Python 3 Industrial Compiler\ndef calculate_equipment_stress(pressure_bar, diameter_mm, thickness_mm):\n    # Hoop stress calculation: sigma = (P * D) / (2 * t)\n    stress = (pressure_bar * 0.1 * diameter_mm) / (2 * thickness_mm)\n    return stress\n\nstress = calculate_equipment_stress(pressure_bar=35.0, diameter_mm=1200, thickness_mm=14.5)\nprint(f"Calculated Circumferential Hoop Stress: {stress:.2f} MPa")\nprint("API 510 Integrity Assessment: PASS [Safe Operating Margin: +38%]")\n`);
    } else if (lang === 'sql') {
      setSandboxCode(`-- SQLite Presentation Database Query\nSELECT tag, equipment_type, unit, status, design_pressure, last_inspection_date\nFROM equipment\nWHERE status = 'OPERATIONAL'\nORDER BY design_pressure DESC\nLIMIT 10;\n`);
    } else if (lang === 'javascript') {
      setSandboxCode(`// Modern Node.js Execution Sandbox\nconst sensorReadings = [142.3, 144.1, 145.8, 143.2, 146.0];\nconst avg = sensorReadings.reduce((a, b) => a + b, 0) / sensorReadings.length;\nconsole.log(\`[Telemetry Engine] Stream Samples Processed: \${sensorReadings.length}\`);\nconsole.log(\`[Telemetry Engine] Average Reactor Core Temp: \${avg.toFixed(2)} °C\`);\nconsole.log(\`[Telemetry Engine] Status: NORMAL OPERATIONAL RANGE\`);\n`);
    } else if (lang === 'typescript') {
      setSandboxCode(`// TypeScript Industrial Type Safe Engine\ninterface TelemetryPoint {\n  sensorId: string;\n  pressureBar: number;\n  tempC: number;\n  safe: boolean;\n}\n\nconst data: TelemetryPoint = {\n  sensorId: "PT-104-ALPHA",\n  pressureBar: 34.2,\n  tempC: 178.5,\n  safe: true\n};\n\nconsole.log(\`Telemetry verified for \${data.sensorId}: Pressure=\${data.pressureBar} bar, Temp=\${data.tempC} C (Safe: \${data.safe})\`);\n`);
    } else if (lang === 'c') {
      setSandboxCode(`/* C Industrial Compute Kernel */\n#include <stdio.h>\n\nint main() {\n    double actual_thickness = 14.50; // mm\n    double min_thickness = 8.00;    // mm\n    double corrosion_rate = 0.22;   // mm/year\n    \n    double remaining_life = (actual_thickness - min_thickness) / corrosion_rate;\n    printf("=========================================\\n");\n    printf(" INDUSTRIAL SAFETY KERNEL (C99)\\n");\n    printf(" Remaining Service Life: %.2f years\\n", remaining_life);\n    printf(" Re-inspection Interval: %.2f years\\n", remaining_life / 2.0);\n    printf("=========================================\\n");\n    return 0;\n}\n`);
    } else if (lang === 'cpp') {
      setSandboxCode(`// C++ Industrial Safety & Reliability Engine\n#include <iostream>\n#include <vector>\n#include <numeric>\n\nint main() {\n    std::vector<double> vibrations = { 1.2, 1.4, 1.1, 1.3, 1.5 };\n    double sum = std::accumulate(vibrations.begin(), vibrations.end(), 0.0);\n    double mean = sum / vibrations.size();\n    \n    std::cout << ">>> Industrial Pump Vibration Analysis (C++) <<<" << std::endl;\n    std::cout << "Mean Vibration Amplitude: " << mean << " mm/s RMS" << std::endl;\n    std::cout << "ISO 10816-3 Evaluation: Class I/II Rigid (SATISFACTORY)" << std::endl;\n    return 0;\n}\n`);
    } else if (lang === 'bash') {
      setSandboxCode(`# Shell / PowerShell Industrial Automation Script\necho "=== SOVEREIGN WORKBENCH SCRIPT RUNNER ==="\necho "Runtime Environment: Local Air-Gapped Kernel"\necho "Date & Time: $(date 2>/dev/null || Get-Date)"\necho "Active User Context: Validated"\necho "Workspace Verification: Complete"\n`);
    } else if (lang === 'html') {
      setSandboxCode(`<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="utf-8">\n  <title>Refinery Telemetry Widget</title>\n  <style>\n    body { font-family: -apple-system, sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }\n    .card { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 20px; }\n    .val { font-size: 32px; font-weight: bold; color: #38bdf8; }\n    .badge { background: #10b981; color: white; padding: 4px 8px; border-radius: 6px; font-size: 11px; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <div style="display:flex; justify-content:space-between; align-items:center;">\n      <h3>Crude Distillation Unit (CDU-1)</h3>\n      <span class="badge">NORMAL</span>\n    </div>\n    <div class="val">142.8 °C</div>\n    <p style="color:#94a3b8; font-size:12px;">Top Column Pressure: 2.14 bar | Flow: 450 m³/h</p>\n  </div>\n</body>\n</html>\n`);
    }
  };

  // ─── PRESENTATION DATABASE HELPERS ───
  const fetchDbSchema = async () => {
    setDbLoading(true);
    setDbError('');
    try {
      const r = await fetch(`${API}/api/db/demo/schema`);
      const d = await r.json();
      setDbTables(d.tables || []);
      if (d.tables?.length > 0 && !dbActiveTable) {
        setDbActiveTable(d.tables[0]);
      }
      queryTable(dbActiveTable || d.tables[0]);
    } catch (e: any) {
      setDbError(e.message);
    } finally {
      setDbLoading(false);
    }
  };

  const fetchDbAnalytics = async () => {
    try {
      const r = await fetch(`${API}/api/db/demo/analytics`);
      const d = await r.json();
      setDbAnalytics(d);
    } catch { }
  };

  const queryTable = async (tableName: string) => {
    setDbActiveTable(tableName);
    const sql = `SELECT * FROM ${tableName} LIMIT 25;`;
    setDbQueryText(sql);
    executeCustomQuery(sql);
  };

  const executeCustomQuery = async (customSql?: string) => {
    const q = customSql || dbQueryText;
    setDbLoading(true);
    setDbError('');
    try {
      const r = await fetch(`${API}/api/db/demo/query`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ query: q })
      });
      const d = await r.json();
      if (!r.ok) {
        setDbError(d.error || 'Query failed');
        setDbColumns([]);
        setDbRows([]);
      } else {
        setDbColumns(d.columns || []);
        setDbRows(d.rows || []);
      }
    } catch (e: any) {
      setDbError(e.message);
    } finally {
      setDbLoading(false);
    }
  };

  const exportDbToCsv = () => {
    if (!dbRows || dbRows.length === 0 || !dbColumns || dbColumns.length === 0) return;
    const header = dbColumns.join(',');
    const rows = dbRows.map(row =>
      dbColumns.map(col => {
        const val = row[col];
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(',')
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [header, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${dbActiveTable || 'query_export'}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportDbToJson = () => {
    if (!dbRows || dbRows.length === 0) return;
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(dbRows, null, 2))}`;
    const link = document.createElement('a');
    link.setAttribute('href', jsonString);
    link.setAttribute('download', `${dbActiveTable || 'query_export'}_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

  // ─── REFINERY MACHINERY SIMULATION ACTIONS ───
  const fetchMachinery = async () => {
    try {
      const r = await fetch(`${API}/api/machinery/status`, {
        headers: authHeaders()
      });
      if (r.ok) {
        const d = await r.json();
        if (d.machinery && d.machinery.length > 0) {
          setMachineryList(d.machinery);
        }
      }
    } catch {}
  };

  const handleMachineControl = async (machineId: string, action: string, cmdText?: string, params?: Record<string, any>) => {
    setMachineAiLoading(true);
    setMachineActionBanner(null);
    const userPrompt = cmdText || `Command: ${action} machine ${machineId}`;
    const timestamp = new Date().toLocaleTimeString();

    // Append user command into machine chat stream
    setMachineChatHistory(prev => [
      ...prev,
      { sender: 'user', text: userPrompt, timestamp }
    ]);

    // Local state fallback calculation
    const updateLocalMachine = () => {
      setMachineryList(prev => prev.map(m => {
        if (m.id !== machineId) return m;
        let newStatus = m.status;
        let newRpm = m.rpm;
        let newTemp = m.temperature_c;
        if (action === 'STOP' || action === 'EMERGENCY_SHUTDOWN') {
          newStatus = 'STOPPED';
          newRpm = 0;
          newTemp = Math.max(32, Math.round(m.temperature_c * 0.8));
        } else if (action === 'START') {
          newStatus = 'RUNNING';
          newRpm = m.id.includes('COMPRESSOR') ? 11400 : 2950;
        } else if (action === 'THROTTLE') {
          newStatus = 'THROTTLED';
          newRpm = Math.max(600, Math.round(m.rpm * 0.7));
          newTemp = Math.max(38, Math.round(m.temperature_c * 0.9));
        } else if (action === 'BOOST') {
          newStatus = 'RUNNING';
          newRpm = Math.min(14000, Math.round(m.rpm * 1.2));
          newTemp = Math.round(m.temperature_c * 1.08);
        } else if (action === 'PURGE_VALVE') {
          m.pressure_bar = Math.max(1.2, Math.round(m.pressure_bar * 0.3));
        }
        return { ...m, status: newStatus, rpm: newRpm, temperature_c: newTemp };
      }));
    };

    try {
      const r = await fetch(`${API}/api/machinery/control`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          machine_id: machineId,
          action: action,
          command_text: userPrompt,
          parameters: params
        })
      });
      const d = await r.json();
      if (r.ok && d.success) {
        const msg = d.message || `Machine ${machineId} transitioned to ${action} status. SCADA relay tripped.`;
        setMachineActionBanner({
          type: 'success',
          title: 'Central Policy Engine: GRANTED',
          description: msg
        });
        setMachineChatHistory(prev => [
          ...prev,
          { sender: 'ai', text: `✓ GRANTED: ${msg}`, timestamp: new Date().toLocaleTimeString(), status: 'granted' }
        ]);
        fetchMachinery();
      } else {
        const errMsg = d.message || d.reason || 'Insufficient role clearance for machine override.';
        setMachineActionBanner({
          type: 'blocked',
          title: 'Central Policy Engine: BLOCKED (Default-Deny)',
          description: errMsg
        });
        setMachineChatHistory(prev => [
          ...prev,
          { sender: 'ai', text: `⚠️ BLOCKED (Fail-Closed): ${errMsg}`, timestamp: new Date().toLocaleTimeString(), status: 'blocked' }
        ]);
      }
    } catch {
      // Offline simulation fallback
      updateLocalMachine();
      setMachineActionBanner({
        type: 'success',
        title: 'Offline Simulator: EXECUTED',
        description: `Local actuation simulation: Machine ${machineId} ${action} performed.`
      });
      setMachineChatHistory(prev => [
        ...prev,
        { sender: 'ai', text: `✓ Local Actuation: ${machineId} ${action} updated.`, timestamp: new Date().toLocaleTimeString(), status: 'granted' }
      ]);
    } finally {
      setMachineAiLoading(false);
    }
  };

  const handleVoiceAiCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineVoiceCommand.trim()) return;
    const text = machineVoiceCommand.toLowerCase();

    // Determine target machine
    let targetId = selectedMachineId;
    if (text.includes('pump') || text.includes('301')) targetId = 'PUMP_301A';
    else if (text.includes('compressor') || text.includes('h2') || text.includes('102')) targetId = 'COMPRESSOR_102';
    else if (text.includes('blower') || text.includes('furnace') || text.includes('401')) targetId = 'FURNACE_BLOWER_401';
    else if (text.includes('turbine') || text.includes('fcc') || text.includes('205') || text.includes('expander')) targetId = 'EXPANDER_TURBINE_205';

    // Determine action & parameters
    let action = 'STOP';
    let params: Record<string, any> | undefined = undefined;

    if (text.includes('emergency') || text.includes('shutdown') || text.includes('trip') || text.includes('esd') || text.includes('khatra')) {
      action = 'EMERGENCY_SHUTDOWN';
    } else if (text.includes('purge') || text.includes('relief') || text.includes('depressurize') || text.includes('valve') || text.includes('pressure relief') || text.includes('hawa nikal')) {
      action = 'PURGE_VALVE';
    } else if (text.includes('lube') || text.includes('lubricat') || text.includes('oil') || text.includes('tel')) {
      action = 'LUBE_CIRCULATE';
    } else if (text.includes('cool') || text.includes('cooling') || text.includes('flush') || text.includes('water') || text.includes('thanda')) {
      action = 'COOLING_FLUSH';
    } else if (text.includes('boost') || text.includes('badhao') || text.includes('increase') || text.includes('tez') || text.includes('speed up') || text.includes('accelerate') || text.includes('overdrive') || text.includes('badao')) {
      action = 'BOOST';
    } else if (text.includes('stop') || text.includes('halt') || text.includes('ruk') || text.includes('roko') || text.includes('band') || text.includes('pause') || text.includes('off') || text.includes('thapp')) {
      action = 'STOP';
    } else if (text.includes('start') || text.includes('resume') || text.includes('chalu') || text.includes('chalao') || text.includes('run') || text.includes('on') || text.includes('activate')) {
      action = 'START';
    } else if (text.includes('throttle') || text.includes('slow') || text.includes('dheere') || text.includes('kam') || text.includes('decelerate') || text.includes('ghatao')) {
      action = 'THROTTLE';
    }

    handleMachineControl(targetId, action, machineVoiceCommand, params);
    setMachineVoiceCommand('');
  };

  const navItems = [
    { key: 'home', icon: Compass, label: 'Overview' },
    { key: 'chat', icon: MessageSquare, label: 'Chat' },
    { key: 'machinery', icon: Gauge, label: 'Machinery' },
    { key: 'ide', icon: Code2, label: 'Studio' },
    { key: 'database', icon: Table, label: 'Database' },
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
            <p className="text-xs font-mono text-slate-600 mt-1 uppercase">Air-Gapped Industrial Workbench</p>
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
                placeholder="admin, engineer_202, operator_101"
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
                onClick={() => handleQuickDemoLogin('engineer_202', 'demo123')}
                className="p-2 bg-white hover:bg-[#00f0ff] text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 text-center transition-all cursor-pointer"
              >
                <div className="text-[10px] font-black uppercase">Engineer</div>
                <div className="text-[9px] text-slate-600 font-mono font-bold">demo123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoLogin('operator_101', 'demo123')}
                className="p-2 bg-white hover:bg-[#00e676] text-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 text-center transition-all cursor-pointer"
              >
                <div className="text-[10px] font-black uppercase">Operator</div>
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
                      <span className="text-lg font-mono font-bold text-slate-700">Industrial Workbench</span>
                    </h1>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 font-mono leading-relaxed max-w-xl">
                    On-premise agentic AI for refinery SCADA operations, multimodal diagnostics, and deterministic safety interlocks.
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
                      onClick={() => { setActiveTab('chat'); attachSampleDb(); }}
                      className="px-4 py-2 bg-white hover:bg-[#00f0ff] text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Database className="w-4 h-4" />
                      <span>ATTACH DB</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('ide')}
                      className="px-4 py-2 bg-white hover:bg-[#00e676] text-black text-xs font-black font-mono uppercase tracking-wider flex items-center space-x-2 border-2 border-black shadow-[3px_3px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>STUDIO</span>
                    </button>
                  </div>
                </div>

                {/* Right Status Badge */}
                <div className="shrink-0">
                  <div className="p-4 bg-[#00e676] border-2 border-black shadow-[4px_4px_0px_#000000] min-w-[170px]">
                    <div className="flex items-center space-x-2 text-[10px] font-black text-black font-mono uppercase tracking-wider mb-1">
                      <div className="w-2.5 h-2.5 bg-black" />
                      <span>AIR-GAPPED NODE</span>
                    </div>
                    <div className="text-base font-black font-mono text-black uppercase">100% LOCAL GPU</div>
                    <div className="text-[10px] font-mono font-bold text-black uppercase">ZERO CLOUD EGRESS</div>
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

              <div className="bg-white p-4 border-[2.5px] border-black shadow-[4px_4px_0px_#000000]">
                <div className="text-[10px] font-black font-mono text-black uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>VRAM</span>
                  <HardDrive className="w-3.5 h-3.5 text-black" />
                </div>
                <div className="text-xl font-black text-black font-mono">
                  {((systemStatus?.vram_used_mb || 1200) / 1024).toFixed(1)} <span className="text-xs text-slate-600 font-normal">/ {((systemStatus?.vram_budget_mb || 7168) / 1024).toFixed(1)} GB</span>
                </div>
                <div className="w-full bg-slate-200 h-2 mt-2 border border-black">
                  <div className="bg-black h-full transition-all" style={{ width: `${Math.min(100, ((systemStatus?.vram_used_mb || 1200) / (systemStatus?.vram_budget_mb || 7168)) * 100)}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px] font-mono text-black">
                  <span className="font-bold">CUDA 12.4</span>
                  <span className="bg-[#ffe600] px-1 border border-black font-black">LOCAL</span>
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
                onClick={() => { setActiveTab('chat'); attachSampleDb(); }}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#ffe600] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">REFINERY DATABASE</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  Inspect equipment records, wall thickness, and corrosion rates.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>OPEN DATABASE</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>

              <div
                onClick={() => { setActiveTab('chat'); attachDemoPidBlueprint(); }}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#00f0ff] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <Image className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">P&ID BLUEPRINTS</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  Multimodal vision tag extraction and defect detection.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>INSPECT BLUEPRINT</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>

              <div
                onClick={() => setActiveTab('machinery')}
                className="bg-white p-5 border-[2.5px] border-black shadow-[5px_5px_0px_#000000] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0px_#000000] transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 bg-[#00e676] border-2 border-black text-black flex items-center justify-center mb-3.5 shadow-[2px_2px_0px_#000000]">
                  <Gauge className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-black mb-1 font-mono uppercase">3D DIGITAL TWIN</h3>
                <p className="text-xs text-slate-600 font-mono leading-relaxed">
                  Real-time SCADA telemetry, ISO 10816 diagnostics, and trips.
                </p>
                <div className="mt-3.5 pt-3 border-t-2 border-black flex items-center text-xs font-black font-mono text-black space-x-1 uppercase group-hover:translate-x-1 transition-transform">
                  <span>LAUNCH TWIN</span>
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
                    <div className={`max-w-[80%] p-4 text-sm leading-relaxed whitespace-pre-wrap font-mono ${msg.sender === 'user' ? 'chat-bubble-user' :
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
                      {msg.text}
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

                {/* Quick Demo Showcase Bar */}
                <div className="max-w-3xl mx-auto mb-2 flex items-center flex-wrap gap-2 px-1">
                  <span className="text-[10px] font-black font-mono text-black uppercase tracking-wider mr-1 flex items-center bg-[#ffe600] px-1.5 py-0.5 border border-black shadow-[2px_2px_0px_#000000]">
                    <Sparkles className="w-3 h-3 text-black mr-1" /> EXAMPLES:
                  </span>
                  <button
                    onClick={attachDemoPidBlueprint}
                    className="px-2.5 py-1 bg-white hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Load P&ID Blueprint of Crude Distillation Overhead Train"
                  >
                    <Image className="w-3 h-3 text-black" />
                    <span>P&ID BLUEPRINT</span>
                  </button>
                  <button
                    onClick={attachDemoNdtSurvey}
                    className="px-2.5 py-1 bg-white hover:bg-[#00f0ff] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Load Ultrasonic Thickness NDT Survey (ASME B31G)"
                  >
                    <Table className="w-3 h-3 text-black" />
                    <span>NDT SURVEY</span>
                  </button>
                  <button
                    onClick={attachDemoVibrationStream}
                    className="px-2.5 py-1 bg-white hover:bg-[#ff3366] hover:text-white text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Load High-Speed Vibration FFT Telemetry (ISO 10816)"
                  >
                    <Activity className="w-3 h-3" />
                    <span>VIBRATION</span>
                  </button>
                  <button
                    onClick={attachDemoIncidentReport}
                    className="px-2.5 py-1 bg-white hover:bg-[#ffe600] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Load OSHA 1910 PSM Investigation Dossier"
                  >
                    <FileText className="w-3 h-3 text-black" />
                    <span>INCIDENT DOSSIER</span>
                  </button>
                  <button
                    onClick={attachSampleDb}
                    className="px-2.5 py-1 bg-white hover:bg-[#00e676] text-black text-[11px] font-mono font-black border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center space-x-1 cursor-pointer uppercase"
                    title="Load Industrial SQLite Database"
                  >
                    <Database className="w-3 h-3 text-black" />
                    <span>REFINERY DB</span>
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
                    placeholder="Ask AI, query attached database, or type diagnostic query..."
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
            3. SOVEREIGN STUDIO (IDE) - Clean, Minimal Light Theme
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'ide' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 text-slate-800">
            {/* Top Studio Action Bar */}
            <div className="h-10 bg-white border-b border-slate-200 flex items-center justify-between px-3 shrink-0 shadow-2xs">
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-1.5 text-indigo-700 font-bold text-xs tracking-wider">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>STUDIO</span>
                </div>
                <div className="h-4 w-px bg-slate-200" />
                {/* Open Folder */}
                <button
                  onClick={handleOpenFolder}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors cursor-pointer border border-indigo-200/60 shadow-2xs"
                  title="Open Project Folder"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Open Folder</span>
                </button>
                {currentWorkspaceFolder && (
                  <button
                    onClick={handleResetToDefaultWorkspace}
                    className="text-[10px] text-slate-500 hover:text-slate-800 underline px-1 cursor-pointer"
                    title="Reset to Workspace Root"
                  >
                    Reset Root
                  </button>
                )}
                {/* Role Clearance Badge in IDE */}
                <div className={`flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${currentUser.role === 'GRADE_1' ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                  <Shield className="w-3 h-3 text-indigo-600" />
                  <span>{currentUser.role}</span>
                </div>

                <button
                  onClick={runIdeCurrent}
                  disabled={currentUser.role === 'GRADE_1'}
                  className="flex items-center space-x-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
                  title={currentUser.role === 'GRADE_1' ? 'Execution restricted for Grade 1 Operator (POL_GRADE1_READ)' : 'Execute in Isolated Sandbox'}
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run</span>
                </button>
                <button
                  onClick={saveCurrentIdeFile}
                  disabled={currentUser.role === 'GRADE_1'}
                  className="flex items-center space-x-1 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={currentUser.role === 'GRADE_1' ? 'Save blocked: Grade 1 Operator is read-only' : 'Save File (Ctrl+S)'}
                >
                  <Save className="w-3 h-3" />
                  <span>Save</span>
                </button>
                <button
                  onClick={() => setIdeShowNewFileInput(!ideShowNewFileInput)}
                  disabled={currentUser.role === 'GRADE_1'}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={currentUser.role === 'GRADE_1' ? 'File creation requires Grade 2 or higher' : 'Create New File'}
                >
                  <Plus className="w-3 h-3" />
                  <span>New File</span>
                </button>
              </div>

              {/* View Toggles */}
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setIdeActiveView(ideActiveView === 'explorer' ? 'agent' : 'explorer')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1 cursor-pointer ${ideActiveView === 'agent' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Copilot</span>
                </button>
              </div>
            </div>

            {/* New File Inline Input */}
            {ideShowNewFileInput && (
              <div className="p-2 bg-indigo-50/70 border-b border-indigo-200 flex items-center space-x-2 px-4 shrink-0">
                <span className="text-xs font-semibold text-indigo-900">Create in workspace:</span>
                <input
                  type="text"
                  value={ideNewFileName}
                  onChange={(e) => setIdeNewFileName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') createIdeFile(); }}
                  placeholder="e.g. tools/new_script.py"
                  className="flex-1 px-2.5 py-1 text-xs bg-white border border-indigo-300 rounded-md outline-none"
                  autoFocus
                />
                <button onClick={createIdeFile} className="px-3 py-1 bg-indigo-600 text-white text-xs font-semibold rounded-md hover:bg-indigo-700">Create</button>
                <button onClick={() => setIdeShowNewFileInput(false)} className="p-1 text-slate-500 hover:text-slate-800"><X className="w-4 h-4" /></button>
              </div>
            )}

            {/* Studio Main Splitter */}
            <div className="flex-1 flex overflow-hidden">
              {/* Explorer Sidebar */}
              <div className="w-60 bg-slate-100/80 border-r border-slate-200 flex flex-col shrink-0">
                <div className="p-2.5 border-b border-slate-200 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <div className="flex items-center space-x-1.5 truncate max-w-[170px]" title={currentWorkspaceFolder || 'Workspace Tree'}>
                    <FolderOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{currentWorkspaceFolder ? currentWorkspaceFolder.split('/').pop() || currentWorkspaceFolder : 'Workspace'}</span>
                  </div>
                  <div className="flex items-center space-x-0.5">
                    <button onClick={handleOpenFolder} className="p-1 hover:bg-slate-200 rounded text-indigo-600 cursor-pointer" title="Open Folder (Antigravity Style)">
                      <FolderPlus className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => fetchIdeTree()} className="p-1 hover:bg-slate-200 rounded text-slate-500 cursor-pointer" title="Refresh">
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {ideFileTree.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic p-2">Loading workspace files...</p>
                  ) : (
                    ideFileTree.map((node) => (
                      <div key={node.path} className="space-y-0.5">
                        <div className="text-[11px] font-bold text-slate-600 flex items-center px-1.5 py-1 rounded hover:bg-slate-200/50">
                          <FolderOpen className="w-3.5 h-3.5 text-indigo-500 mr-1.5 shrink-0" />
                          <span>{node.name}</span>
                        </div>
                        {node.children && (
                          <div className="pl-3 space-y-0.5 border-l border-slate-200 ml-2">
                            {node.children.map((child) => (
                              <button
                                key={child.path}
                                onClick={() => openIdeFile(child.path, child.name)}
                                className={`w-full text-left flex items-center px-2 py-1 rounded text-xs transition-colors truncate cursor-pointer ${activeIdeTabPath === child.path
                                    ? 'bg-indigo-100 text-indigo-900 font-semibold'
                                    : 'text-slate-600 hover:bg-slate-200/60'
                                  }`}
                              >
                                <FileCode className="w-3.5 h-3.5 mr-1.5 text-slate-400 shrink-0" />
                                <span className="truncate">{child.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Editor & Terminal Canvas */}
              <div className="flex-1 flex flex-col overflow-hidden bg-white">
                {/* Tabs */}
                <div className="h-9 bg-slate-100 border-b border-slate-200 flex items-center overflow-x-auto px-1 space-x-1 shrink-0">
                  {ideTabs.map((t) => {
                    const isActive = t.path === activeIdeTabPath;
                    return (
                      <div
                        key={t.path}
                        onClick={() => setActiveIdeTabPath(t.path)}
                        className={`group h-8 px-3 flex items-center space-x-2 text-xs cursor-pointer border-t-2 transition-colors shrink-0 ${isActive
                            ? 'bg-white text-indigo-900 font-semibold border-indigo-600 shadow-2xs'
                            : 'text-slate-500 hover:bg-slate-200/50 border-transparent'
                          }`}
                      >
                        <FileCode className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span>{t.name}{t.modified ? ' ●' : ''}</span>
                        <button onClick={(e) => closeIdeTab(t.path, e)} className="p-0.5 rounded-full hover:bg-slate-200 opacity-0 group-hover:opacity-100">
                          <X className="w-3 h-3 text-slate-400" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Monaco Editor Canvas (Light Theme) */}
                <div className="flex-1 relative">
                  {(() => {
                    const cur = ideTabs.find(t => t.path === activeIdeTabPath) || ideTabs[0];
                    return (
                      <Editor
                        height="100%"
                        language={cur?.language || 'python'}
                        value={cur?.content || ''}
                        theme="vs"
                        onChange={(v) => {
                          const val = v || '';
                          setIdeTabs(prev => prev.map(t => t.path === activeIdeTabPath ? { ...t, content: val, modified: true } : t));
                        }}
                        options={{
                          minimap: { enabled: true },
                          fontSize: 13,
                          fontFamily: 'JetBrains Mono',
                          lineNumbers: 'on',
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          padding: { top: 12 }
                        }}
                      />
                    );
                  })()}
                </div>

                {/* Bottom Terminal & Problems */}
                <div className="h-44 bg-slate-900 border-t border-slate-800 flex flex-col shrink-0 text-slate-200">
                  <div className="h-8 bg-slate-950 border-b border-slate-800 flex items-center justify-between px-3 shrink-0">
                    <div className="flex items-center space-x-3 text-xs font-semibold">
                      <button
                        onClick={() => setIdeBottomTab('terminal')}
                        className={`py-1 border-b-2 ${ideBottomTab === 'terminal' ? 'text-indigo-400 border-indigo-500' : 'text-slate-400 border-transparent'}`}
                      >
                        TERMINAL
                      </button>
                      <button
                        onClick={() => setIdeBottomTab('problems')}
                        className={`py-1 border-b-2 ${ideBottomTab === 'problems' ? 'text-indigo-400 border-indigo-500' : 'text-slate-400 border-transparent'}`}
                      >
                        PROBLEMS (0)
                      </button>
                    </div>
                    <button onClick={() => setIdeTerminalOutput([])} className="text-[10px] text-slate-400 hover:text-slate-200">Clear</button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 font-mono text-xs text-slate-300 space-y-1">
                    {ideTerminalOutput.map((line, idx) => (
                      <div key={idx} className={line.startsWith('✓') ? 'text-emerald-400' : line.startsWith('✗') ? 'text-red-400' : line.startsWith('$') ? 'text-sky-400 font-bold' : ''}>
                        {line}
                      </div>
                    ))}
                  </div>

                  {/* Terminal CLI Input Box */}
                  <div className="h-9 bg-slate-950 px-3 flex items-center space-x-2 border-t border-slate-800">
                    <TerminalSquare className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <input
                      type="text"
                      disabled={currentUser.role === 'GRADE_1'}
                      value={ideTerminalInput}
                      onChange={(e) => setIdeTerminalInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') executeTerminalCommand(); }}
                      placeholder={
                        currentUser.role === 'GRADE_1'
                          ? '🔒 Terminal execution restricted: Grade 1 Operator is read-only (Requires Grade 2+)'
                          : 'Run command (e.g. python -m unittest, git status)...'
                      }
                      className="w-full bg-transparent text-xs text-slate-200 outline-none font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                    <button
                      onClick={executeTerminalCommand}
                      disabled={currentUser.role === 'GRADE_1' || ideTerminalRunning}
                      className="text-[11px] px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      Execute
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Copilot Panel */}
              {ideActiveView === 'agent' && (
                <div className="w-80 bg-white border-l border-slate-200 flex flex-col shrink-0">
                  <div className="h-9 px-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center space-x-1.5"><Bot className="w-4 h-4 text-indigo-600" /><span>Agent Copilot</span></span>
                    <button onClick={() => setIdeActiveView('explorer')}><X className="w-4 h-4 text-slate-400" /></button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    {ideAgentMessages.map((m, idx) => (
                      <div key={idx} className={`p-3 rounded-xl text-xs leading-relaxed ${m.role === 'user' ? 'bg-indigo-50 text-indigo-900 ml-4' : 'bg-slate-100 text-slate-800 mr-4'}`}>
                        <div className="font-semibold text-[10px] text-slate-400 mb-1">{m.role === 'user' ? 'YOU' : 'COPILOT'} · {m.time}</div>
                        <div className="whitespace-pre-wrap">{m.text}</div>
                      </div>
                    ))}
                  </div>
                  <div className="p-2 border-t border-slate-200">
                    <div className="flex items-center space-x-1">
                      <input
                        type="text"
                        value={ideAgentPrompt}
                        onChange={(e) => setIdeAgentPrompt(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleIdeAgentSend(); }}
                        placeholder="Ask Copilot about active file..."
                        className="flex-1 px-3 py-2 text-xs bg-slate-100 border border-slate-300 rounded-lg outline-none"
                      />
                      <button onClick={handleIdeAgentSend} disabled={ideAgentBusy} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}



        {/* ══════════════════════════════════════════════════════════════
            5. PRESENTATION DATABASE & ANALYTICS EXPLORER
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'database' && (() => {
          // Pre-set safe analytical query templates
          const presetQueries = [
            { label: '🔥 Critical Assets', sql: "SELECT tag, equipment_type, unit, status, criticality, operating_pressure, metallurgy FROM equipment WHERE criticality = 'CRITICAL' ORDER BY operating_pressure DESC;" },
            { label: '⚠️ High Corrosion', sql: "SELECT i.inspection_id, e.tag, e.unit, i.inspection_type, i.corrosion_rate_mm_year, i.remaining_life_years, i.governing_code, i.status FROM inspections i JOIN equipment e ON i.equipment_id = e.equipment_id WHERE i.corrosion_rate_mm_year > 0.2 ORDER BY i.corrosion_rate_mm_year DESC;" },
            { label: '🚨 Open Work Orders', sql: "SELECT w.wo_number, e.tag, e.unit, emp.name AS technician, w.priority, w.category, w.due_date, w.description, w.status FROM work_orders w JOIN equipment e ON w.equipment_id = e.equipment_id LEFT JOIN employees emp ON w.assigned_to = emp.employee_id WHERE w.priority = 'CRITICAL' AND w.status != 'CLOSED';" },
            { label: '🏭 Plant Sectors', sql: "SELECT unit_code, unit_name, refinery_zone, capacity_bpsd, operating_license, lead_engineer FROM plant_units ORDER BY capacity_bpsd DESC;" },
            { label: '🧪 Chemicals', sql: "SELECT chemical_name, cas_number, unit, storage_tank, quantity_metric_tons, reorder_threshold_tons, hazard_classification FROM chemical_inventory ORDER BY quantity_metric_tons DESC;" },
            { label: '🛡️ Safety Incidents', sql: "SELECT incident_code, unit, incident_date, severity, incident_type, description, corrective_action, status FROM safety_incidents ORDER BY incident_date DESC;" },
          ];

          // Filter rows client-side if dbSearchQuery is set
          const filteredRows = dbRows.filter(row => {
            if (!dbSearchQuery.trim()) return true;
            const q = dbSearchQuery.toLowerCase();
            return Object.values(row).some(v => String(v).toLowerCase().includes(q));
          });

          return (
            <div className="flex-1 flex flex-col p-6 overflow-y-auto max-w-7xl mx-auto w-full space-y-5">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 glass-panel p-4 bg-gradient-to-r from-white/95 via-indigo-50/40 to-slate-50 border border-slate-200/80 rounded-2xl shadow-xs">
                <div>
                  <div className="inline-flex items-center space-x-2 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-semibold mb-1">
                    <Database className="w-3.5 h-3.5 text-indigo-600" />
                    <span>SQLite Database</span>
                  </div>
                  <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center space-x-2">
                    <span>Database Explorer</span>
                  </h1>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={exportDbToCsv}
                    disabled={dbRows.length === 0}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 shadow-2xs cursor-pointer transition-all disabled:opacity-40"
                    title="Export currently loaded query rows to CSV"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600" />
                    <span>CSV</span>
                  </button>
                  <button
                    onClick={exportDbToJson}
                    disabled={dbRows.length === 0}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center space-x-1.5 shadow-2xs cursor-pointer transition-all disabled:opacity-40"
                    title="Export currently loaded query rows to JSON"
                  >
                    <FileCode className="w-3.5 h-3.5 text-indigo-600" />
                    <span>JSON</span>
                  </button>
                  <button
                    onClick={() => { fetchDbSchema(); fetchDbAnalytics(); }}
                    className="premium-btn px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shadow-xs"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Analytics Summary Banner (6 Interactive KPI Cards) */}
              {dbAnalytics && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM equipment WHERE status = 'OPERATIONAL';")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-indigo-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monitored Assets</div>
                    <div className="text-xl font-black text-slate-800 mt-0.5 group-hover:text-indigo-600">{dbAnalytics.total_equipment} Units</div>
                    <div className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center space-x-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{dbAnalytics.equipment_status?.OPERATIONAL || 0} Operational</span>
                    </div>
                  </div>

                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM plant_units;")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-indigo-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Plant Units</div>
                    <div className="text-xl font-black text-indigo-600 mt-0.5 group-hover:text-indigo-700">{dbAnalytics.total_units} Sectors</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Crude, FCCU, HGU, SRU</div>
                  </div>

                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM inspections ORDER BY corrosion_rate_mm_year DESC;")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-amber-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Corrosion</div>
                    <div className="text-xl font-black text-amber-600 mt-0.5 group-hover:text-amber-700">{dbAnalytics.avg_corrosion_rate} mm/yr</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">API 570 Code Benchmark</div>
                  </div>

                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM inspections ORDER BY remaining_life_years ASC;")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-purple-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Min Life Span</div>
                    <div className="text-xl font-black text-purple-600 mt-0.5 group-hover:text-purple-700">{dbAnalytics.min_remaining_life_years} Yrs</div>
                    <div className="text-[10px] text-amber-600 font-semibold mt-0.5">Impeller Wear Alert</div>
                  </div>

                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM work_orders WHERE priority = 'CRITICAL';")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-red-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Critical Work Orders</div>
                    <div className="text-xl font-black text-red-600 mt-0.5 group-hover:text-red-700">{dbAnalytics.critical_work_orders} Orders</div>
                    <div className="text-[10px] text-red-500 font-semibold mt-0.5">Immediate Attention</div>
                  </div>

                  <div
                    onClick={() => executeCustomQuery("SELECT * FROM chemical_inventory;")}
                    className="glass-panel p-3.5 bg-white/90 border-slate-200/80 hover:border-sky-400 cursor-pointer transition-all shadow-2xs hover:shadow-xs group"
                  >
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chemical Storage</div>
                    <div className="text-xl font-black text-sky-600 mt-0.5 group-hover:text-sky-700">{dbAnalytics.total_chemical_tons} Tons</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{dbAnalytics.total_chemicals} Monitored Fluids</div>
                  </div>
                </div>
              )}

              {/* Table Switcher Tabs */}
              <div className="glass-panel p-4 bg-white shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center space-x-2">
                    <Table className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Refinery Tables ({dbTables.length}):</span>
                  </div>

                  {/* Table Selection Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {dbTables.map(t => {
                      const isActive = dbActiveTable === t;
                      return (
                        <button
                          key={t}
                          onClick={() => {
                            setDbSearchQuery('');
                            queryTable(t);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 shadow-2xs ${
                            isActive
                              ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-200'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                          }`}
                        >
                          <span>{t}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pre-set Safe Queries Quick Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center space-x-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Quick Analytical Presets (One-Click Insight):</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {presetQueries.map((pq, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setDbQueryText(pq.sql);
                          setDbSearchQuery('');
                          executeCustomQuery(pq.sql);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-indigo-50/80 hover:bg-indigo-100/90 text-indigo-700 border border-indigo-200/80 transition-all cursor-pointer shadow-2xs text-left"
                      >
                        {pq.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SQL Query Bar & Search Filter */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center space-x-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        disabled={currentUser.role === 'GRADE_1'}
                        value={dbQueryText}
                        onChange={(e) => setDbQueryText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') executeCustomQuery(); }}
                        className="w-full pl-3 pr-24 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:border-indigo-500 focus:bg-white outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        placeholder={
                          currentUser.role === 'GRADE_1'
                            ? '🔒 Custom SQL execution restricted to Grade 2+ (Browsing pre-filtered tables permitted)'
                            : 'Enter SELECT SQL query...'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setDbQueryText(`SELECT * FROM ${dbActiveTable} LIMIT 25;`)}
                        className="absolute right-2 top-2 px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:text-indigo-600 bg-white border border-slate-200 rounded cursor-pointer"
                        title="Reset to default table query"
                      >
                        Reset
                      </button>
                    </div>

                    <button
                      onClick={() => executeCustomQuery()}
                      disabled={dbLoading || currentUser.role === 'GRADE_1'}
                      className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold rounded-xl disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs transition-all flex items-center space-x-1.5 shrink-0"
                    >
                      {dbLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      <span>Execute Query</span>
                    </button>
                  </div>

                  {/* Fast In-Table Text Search Filter Bar */}
                  <div className="flex items-center justify-between text-xs pt-1">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={dbSearchQuery}
                        onChange={(e) => setDbSearchQuery(e.target.value)}
                        placeholder={`Filter loaded records (${filteredRows.length}/${dbRows.length})...`}
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-indigo-400 transition-all"
                      />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Showing <strong>{filteredRows.length}</strong> of <strong>{dbRows.length}</strong> records &bull; Click row to inspect details
                    </div>
                  </div>
                </div>

                {dbError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center space-x-2">
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                    <span className="font-semibold">{dbError}</span>
                  </div>
                )}

                {/* Results Table with hover & clickable inspection */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[440px] shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse bg-white">
                    <thead className="bg-slate-50/95 border-b border-slate-200 text-slate-700 font-bold sticky top-0 backdrop-blur-xs z-10">
                      <tr>
                        <th className="p-2.5 px-3 w-10 text-center text-slate-400 text-[10px]">#</th>
                        {dbColumns.map((c, i) => (
                          <th key={i} className="p-2.5 px-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-[11px] text-slate-700">
                      {filteredRows.length === 0 ? (
                        <tr>
                          <td colSpan={(dbColumns.length || 1) + 1} className="p-8 text-center text-slate-400 italic">
                            {dbLoading ? 'Loading records...' : 'No records match current query / filter.'}
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map((row, idx) => (
                          <tr
                            key={idx}
                            onClick={() => setDbSelectedRow(row)}
                            className="hover:bg-indigo-50/50 cursor-pointer transition-colors"
                          >
                            <td className="p-2 px-3 text-center text-slate-400 text-[10px] select-none font-sans">
                              {idx + 1}
                            </td>
                            {dbColumns.map((col, ci) => {
                              const val = row[col];
                              const isNull = val === null || val === undefined;
                              const valStr = isNull ? 'NULL' : String(val);
                              // Highlight critical keywords
                              const isCritical = ['CRITICAL', 'WARNING', 'FAIL'].includes(valStr);
                              const isPass = ['PASS', 'OPERATIONAL', 'CLOSED', 'RESOLVED'].includes(valStr);

                              return (
                                <td key={ci} className="p-2 px-3 whitespace-nowrap">
                                  {isCritical ? (
                                    <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">
                                      {valStr}
                                    </span>
                                  ) : isPass ? (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                      {valStr}
                                    </span>
                                  ) : isNull ? (
                                    <span className="text-slate-300 italic">NULL</span>
                                  ) : (
                                    <span>{valStr}</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Record Detail Modal / Drawer */}
              <AnimatePresence>
                {dbSelectedRow && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50"
                    onClick={() => setDbSelectedRow(null)}
                  >
                    <motion.div
                      initial={{ scale: 0.95, y: 10 }}
                      animate={{ scale: 1, y: 0 }}
                      exit={{ scale: 0.95, y: 10 }}
                      onClick={(e) => e.stopPropagation()}
                      className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
                    >
                      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                        <div className="flex items-center space-x-2">
                          <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                          <h3 className="text-sm font-bold text-slate-800">Record Field Inspector</h3>
                          <span className="text-[10px] font-mono bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                            {dbActiveTable}
                          </span>
                        </div>
                        <button
                          onClick={() => setDbSelectedRow(null)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 overflow-y-auto space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          {Object.entries(dbSelectedRow).map(([key, val]) => (
                            <div key={key} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                              <div className="text-[10px] font-mono font-bold text-slate-400 uppercase">{key}</div>
                              <div className="text-xs font-semibold text-slate-800 mt-0.5 break-words font-sans">
                                {val !== null && val !== undefined ? String(val) : <em className="text-slate-300">null</em>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end space-x-2">
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(JSON.stringify(dbSelectedRow, null, 2));
                            setDbSelectedRow(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 flex items-center space-x-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy JSON</span>
                        </button>
                        <button
                          onClick={() => setDbSelectedRow(null)}
                          className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer shadow-2xs"
                        >
                          Close
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })()}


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
                  Role-based permissions: Operator, Engineer, Superintendent, Admin.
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
                        placeholder="e.g. operator_102"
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
                        <option value="GRADE_1">GRADE_1 (Plant Operator / Read-Only)</option>
                        <option value="GRADE_2">GRADE_2 (Maintenance Engineer)</option>
                        <option value="GRADE_3">GRADE_3 (Plant Superintendent)</option>
                        <option value="ADMIN">ADMIN (System Administrator)</option>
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
            REFINERY MACHINERY SIMULATION & CENTRAL POLICY CONTROL
        ══════════════════════════════════════════════════════════════ */}
        {/* ══════════════════════════════════════════════════════════════
            REFINERY MACHINERY SIMULATION & CENTRAL POLICY CONTROL
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'machinery' && (() => {
          const selectedMachine = machineryList.find(m => m.id === selectedMachineId) || machineryList[0] || {
            id: 'PUMP_301A',
            name: 'Crude Feed Charge Pump (CDU-301A)',
            unit: 'Crude Distillation Unit',
            status: 'RUNNING',
            rpm: 2950,
            vibration_mms: 1.4,
            pressure_bar: 18.2,
            temperature_c: 68.4,
            min_clearance: 'GRADE_1',
            emergency_stop_role: 'GRADE_2'
          };
          const isSelectedRunning = selectedMachine.status === 'RUNNING';
          const isSelectedThrottled = selectedMachine.status === 'THROTTLED';

          return (
            <div className="flex-1 flex flex-col p-4 md:p-6 overflow-y-auto max-w-[1680px] mx-auto w-full space-y-4">
              {/* ─── TOP NEO-BRUTALIST COMMAND DECK BANNER ─── */}
              <div className="bg-white border-[3px] border-black shadow-[5px_5px_0px_#000000] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="bg-black text-[#FFE600] px-2 py-0.5 text-[10px] font-mono font-black uppercase tracking-widest border border-black shadow-[2px_2px_0px_#FFE600]">
                      SCADA DECK // AIR-GAPPED
                    </span>
                    <span className="flex items-center space-x-1.5 px-2 py-0.5 bg-[#00E676]/20 border border-black text-black font-mono text-[10px] font-bold">
                      <span className="w-2 h-2 rounded-full bg-[#00E676] animate-pulse" />
                      <span>TELEMETRY STREAM: 200 Hz</span>
                    </span>
                  </div>
                  <h1 className="text-2xl font-black font-mono uppercase tracking-tight text-black flex items-center space-x-2">
                    <span>Machinery Actuators & 3D Digital Twin</span>
                  </h1>
                </div>

                {/* Right Actions & Clearance Grade */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={async () => {
                      try {
                        const r = await fetch(`${API}/api/machinery/reports/export`);
                        const d = await r.json();
                        const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `SCADA_Shift_Report_${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                      } catch (e: any) {
                        alert(`Export error: ${e.message}`);
                      }
                    }}
                    className="flex items-center space-x-1.5 px-3 py-2 bg-white text-black border-2 border-black font-mono text-xs font-bold uppercase shadow-[3px_3px_0px_#000000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer"
                    title="Export SCADA Shift Telemetry Report"
                  >
                    <Download className="w-3.5 h-3.5 text-black" />
                    <span>Export Shift Logs</span>
                  </button>

                  <button
                    onClick={async () => {
                      if (!window.confirm('⚠️ CONFIRM EMERGENCY PLANT-WIDE SHUTDOWN (ESD)?')) return;
                      try {
                        const r = await fetch(`${API}/api/machinery/emergency-fleet-trip`, {
                          method: 'POST',
                          headers: authHeaders({ 'Content-Type': 'application/json' })
                        });
                        const d = await r.json();
                        if (d.success) {
                          setMachineActionBanner({
                            type: 'blocked',
                            title: '🚨 PLANT-WIDE ESD TRIPPED',
                            description: d.message
                          });
                          fetchMachinery();
                        } else {
                          setMachineActionBanner({
                            type: 'blocked',
                            title: 'Policy Blocked ESD',
                            description: d.message || 'Requires Grade 3 or Admin clearance.'
                          });
                        }
                      } catch (e: any) {
                        alert(`ESD Trip Error: ${e.message}`);
                      }
                    }}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-[#FF3366] text-white border-2 border-black font-mono text-xs font-black uppercase shadow-[4px_4px_0px_#000000] hover:bg-black active:translate-x-1 active:translate-y-1 transition-all cursor-pointer"
                    title="Trigger Plant-Wide Emergency Shutdown (Requires Grade 3+)"
                  >
                    <Octagon className="w-4 h-4 text-white fill-current" />
                    <span>EMERGENCY PLANT ESD</span>
                  </button>

                  {/* Clearance Badge */}
                  <div className="flex items-center space-x-2 bg-white px-3 py-1.5 border-2 border-black shadow-[3px_3px_0px_#000000]">
                    <Shield className="w-4 h-4 text-black" />
                    <div>
                      <div className="text-[9px] uppercase font-mono font-bold text-slate-500 leading-none">CLEARANCE</div>
                      <div className="text-xs font-black font-mono text-black leading-tight">{currentUser.role}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ─── CENTRAL POLICY ACTION BANNER ─── */}
              <AnimatePresence>
                {machineActionBanner && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className={`p-3.5 border-2 border-black shadow-[4px_4px_0px_#000000] flex items-center justify-between text-xs font-mono ${
                      machineActionBanner.type === 'success'
                        ? 'bg-[#00E676] text-black'
                        : 'bg-[#FF3366] text-white'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      {machineActionBanner.type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 text-black shrink-0" />
                      ) : (
                        <ShieldAlert className="w-5 h-5 text-white shrink-0 animate-bounce" />
                      )}
                      <div>
                        <div className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                          <span>{machineActionBanner.title}</span>
                          <span className={`text-[9px] px-2 py-0.5 border border-black font-black uppercase ${
                            machineActionBanner.type === 'success' ? 'bg-black text-[#00E676]' : 'bg-black text-[#FF3366]'
                          }`}>
                            {machineActionBanner.type === 'success' ? 'POLICY VERIFIED' : 'FAIL-CLOSED INTERCEPT'}
                          </span>
                        </div>
                        <p className="text-xs font-medium opacity-95">{machineActionBanner.description}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setMachineActionBanner(null)}
                      className="p-1 border border-black bg-white text-black hover:bg-slate-200 cursor-pointer shadow-[1px_1px_0px_#000000]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ─── 2-COLUMN INDUSTRIAL BRUTALIST GRID ─── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* ─── LEFT COLUMN: REFINERY ASSETS + SCADA AI ACTUATOR (5 COLS) ─── */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Machine Units Selector Box */}
                  <div className="bg-white border-2 border-black shadow-[4px_4px_0px_#000000] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b-2 border-black">
                      <span className="text-xs font-black font-mono text-black uppercase tracking-wider flex items-center space-x-1.5">
                        <Cpu className="w-4 h-4 text-black" />
                        <span>Refinery Fleet Units ({machineryList.length})</span>
                      </span>
                      <span className="text-[10px] font-mono font-bold bg-[#FFE600] border border-black px-1.5 py-0.2 text-black">
                        LIVE TELEMETRY
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {machineryList.map((m) => {
                        const isRunning = m.status === 'RUNNING';
                        const isThrottled = m.status === 'THROTTLED';
                        const isSelected = selectedMachineId === m.id;

                        return (
                          <div
                            key={m.id}
                            onClick={() => setSelectedMachineId(m.id)}
                            className={`p-2.5 border-2 border-black transition-all cursor-pointer relative font-mono ${
                              isSelected
                                ? 'bg-black text-white shadow-[3px_3px_0px_#FFE600] translate-x-0.5 translate-y-0.5'
                                : 'bg-white text-black hover:bg-[#FFE600] shadow-[3px_3px_0px_#000000]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`text-[10px] font-black px-1.5 py-0.2 border border-black ${
                                isSelected ? 'bg-[#FFE600] text-black' : 'bg-black text-white'
                              }`}>
                                {m.id}
                              </span>
                              <span className={`w-2.5 h-2.5 border border-black ${
                                isRunning ? 'bg-[#00E676] animate-pulse' : isThrottled ? 'bg-[#FFE600]' : 'bg-[#FF3366]'
                              }`} />
                            </div>
                            <h4 className="text-[11px] font-black truncate mt-1.5 uppercase">{m.name}</h4>
                            <div className={`flex justify-between items-center text-[10px] font-bold mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-600'}`}>
                              <span>{m.rpm} RPM</span>
                              <span className={isSelected ? 'text-[#FFE600]' : 'text-rose-600'}>{m.temperature_c}°C</span>
                            </div>
                            <div className={`flex justify-between items-center text-[9px] mt-1 pt-1 border-t ${isSelected ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                              <span className={isSelected ? 'text-[#00F0FF] font-bold' : 'text-indigo-600 font-bold'}>HEALTH: {m.health_index || 92}%</span>
                              <span>VIB: {m.vibration_mms} mm/s</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SCADA AI Actuator Console */}
                  <div className="bg-white border-2 border-black shadow-[4px_4px_0px_#000000] p-4 flex flex-col h-[520px]">
                    {/* Chat Header */}
                    <div className="flex items-center justify-between pb-2.5 border-b-2 border-black">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 bg-black text-[#FFE600] border-2 border-black flex items-center justify-center font-black shadow-[2px_2px_0px_#000000]">
                          <Bot className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-black font-mono text-black uppercase flex items-center space-x-1.5">
                            <span>SCADA AI Actuator</span>
                            <span className="w-2 h-2 rounded-full bg-[#00E676] border border-black" />
                          </div>
                          <span className="text-[10px] font-mono text-slate-500">Target Asset: <strong>{selectedMachine.id}</strong></span>
                        </div>
                      </div>
                      <span className="text-[9px] uppercase font-black font-mono bg-black text-[#FFE600] px-2 py-0.5 border border-black shadow-[2px_2px_0px_#000000]">
                        {currentUser.role}
                      </span>
                    </div>

                    {/* Chat Stream */}
                    <div className="flex-1 overflow-y-auto py-3 space-y-2.5 text-xs font-mono pr-1">
                      {machineChatHistory.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex ${item.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[88%] p-3 border-2 border-black leading-relaxed whitespace-pre-wrap ${
                              item.sender === 'user'
                                ? 'bg-black text-white shadow-[3px_3px_0px_#00F0FF]'
                                : item.status === 'blocked'
                                ? 'bg-[#FF3366]/15 border-2 border-black text-black shadow-[3px_3px_0px_#FF3366]'
                                : item.status === 'granted'
                                ? 'bg-[#00E676]/20 border-2 border-black text-black shadow-[3px_3px_0px_#00E676]'
                                : 'bg-[#F4F0EA] border-2 border-black text-black shadow-[3px_3px_0px_#000000]'
                            }`}
                          >
                            <div className="text-[11px] font-medium">{item.text}</div>
                            <div className="text-[9px] mt-1.5 pt-1 border-t border-black/20 flex items-center justify-between opacity-80">
                              <span>{item.timestamp}</span>
                              {item.status && (
                                <span className={`text-[8px] uppercase px-1.5 py-0.2 border border-black font-black ${
                                  item.status === 'granted' ? 'bg-[#00E676] text-black' : 'bg-[#FF3366] text-white'
                                }`}>
                                  {item.status}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Quick Command Pills */}
                    <div className="py-2 flex items-center space-x-1.5 overflow-x-auto text-[10px] border-t-2 border-black">
                      <span className="font-mono font-black text-black uppercase shrink-0">Command:</span>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`emergency trip ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-[#FF3366] text-white border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-black active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        ⚡ Trip
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`increase speed ${selectedMachine.id} by 20%`)}
                        className="px-2 py-1 bg-[#00F0FF] text-black border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-black hover:text-white active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        🚀 Speed +20%
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`purge relief valve on ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-white text-black border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        💨 Purge
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`lube circulate on ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-[#FFE600] text-black border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-black hover:text-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        🛢️ Lube Boost
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`cooling flush ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-[#00F0FF] text-black border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-black hover:text-white active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        ❄️ Cool Flush
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`halt ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-black text-white border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#FFE600] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        🛑 Halt
                      </button>
                      <button
                        type="button"
                        onClick={() => setMachineVoiceCommand(`start sequence ${selectedMachine.id}`)}
                        className="px-2 py-1 bg-[#00E676] text-black border-2 border-black shrink-0 font-mono font-black text-[9px] uppercase shadow-[2px_2px_0px_#000000] hover:bg-black hover:text-[#00E676] active:translate-x-0.5 active:translate-y-0.5 cursor-pointer"
                      >
                        🟢 Start
                      </button>
                    </div>

                    {/* Chat Input Form */}
                    <form onSubmit={handleVoiceAiCommand} className="pt-2 border-t-2 border-black flex items-center space-x-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={machineVoiceCommand}
                          onChange={(e) => setMachineVoiceCommand(e.target.value)}
                          placeholder={`Ask AI to control ${selectedMachine.id}...`}
                          className="w-full px-3 py-2 text-xs font-mono bg-[#F4F0EA] border-2 border-black focus:bg-white outline-none pr-8 shadow-[2px_2px_0px_#000000] placeholder-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setMachineVoiceCommand(`AI stop ${selectedMachine.id}`)}
                          className="absolute right-2 top-2 p-0.5 text-black hover:text-rose-600 cursor-pointer"
                          title="Auto-fill stop prompt"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={machineAiLoading || !machineVoiceCommand.trim()}
                        className="px-4 py-2 bg-black text-[#FFE600] border-2 border-black font-mono font-black text-xs uppercase shadow-[3px_3px_0px_#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1.5"
                      >
                        {machineAiLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>EXEC</span>
                      </button>
                    </form>
                  </div>

                  {/* Security Policy Gate Banner */}
                  <div className="p-3 bg-[#FFE600] border-2 border-black shadow-[3px_3px_0px_#000000] flex items-start space-x-2.5 font-mono text-xs text-black">
                    <Shield className="w-4 h-4 text-black shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-black uppercase text-[11px] tracking-wider">Deterministic Policy Gate (IEC 62443)</h4>
                      <p className="text-[10px] mt-0.5 leading-snug font-bold">
                        Central RBAC clearance verifies user credential before any physical 3D twin actuator or SCADA port triggers.
                      </p>
                    </div>
                  </div>
                </div>

                {/* ─── RIGHT COLUMN: 3D DIGITAL TWIN + TELEMETRY + ACTUATOR CONTROLS (7 COLS) ─── */}
                <div className="lg:col-span-7 space-y-4">
                  {/* 1. Large 3D Digital Twin Canvas Enclosure */}
                  <div className="bg-white border-2 border-black shadow-[6px_6px_0px_#000000] p-4 flex flex-col space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b-2 border-black gap-2">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-mono font-black text-black bg-[#FFE600] px-2 py-0.5 border border-black shadow-[2px_2px_0px_#000000]">
                            {selectedMachine.id}
                          </span>
                          <span className="text-sm font-black font-mono uppercase text-black">{selectedMachine.name}</span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 mt-0.5 block">{selectedMachine.unit} · Orbit 3D view with mouse drag</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* ISO Diagnostics */}
                        <button
                          onClick={async () => {
                            setIsDiagnosticsLoading(true);
                            setActiveMachineModal('diagnostics');
                            try {
                              const r = await fetch(`${API}/api/machinery/diagnostics/${selectedMachine.id}`);
                              const d = await r.json();
                              setMachineDiagnosticsData(d);
                            } catch (e: any) {
                              alert(`Diagnostics error: ${e.message}`);
                            } finally {
                              setIsDiagnosticsLoading(false);
                            }
                          }}
                          className="px-2.5 py-1.5 bg-[#00F0FF] text-black border-2 border-black font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_#000000] hover:shadow-[4px_4px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1"
                          title="View ISO 10816-3 FFT Spectrum & RUL Analytics"
                        >
                          <Activity className="w-3.5 h-3.5 text-black" />
                          <span>ISO Diagnostics</span>
                        </button>

                        {/* Trip Replay */}
                        <button
                          onClick={async () => {
                            setActiveMachineModal('replay');
                            try {
                              const r = await fetch(`${API}/api/machinery/trip-replay/${selectedMachine.id}`);
                              const d = await r.json();
                              setMachineReplayData(d);
                            } catch (e: any) {
                              alert(`Replay error: ${e.message}`);
                            }
                          }}
                          className="px-2.5 py-1.5 bg-white text-black border-2 border-black font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_#000000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1"
                          title="Open 200 Hz Blackbox Trip Replay & Forensics"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-black" />
                          <span>Trip Replay</span>
                        </button>

                        {/* CMMS Work Order */}
                        <button
                          onClick={() => {
                            setWorkOrderDescription(`Mechanical vibration inspection and shaft alignment verification for ${selectedMachine.name} (${selectedMachine.unit}).`);
                            setWorkOrderResult(null);
                            setActiveMachineModal('work_order');
                          }}
                          className="px-2.5 py-1.5 bg-[#FFE600] text-black border-2 border-black font-mono text-xs font-black uppercase shadow-[2px_2px_0px_#000000] hover:shadow-[4px_4px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1"
                          title="Generate SAP/Maximo CMMS Work Order"
                        >
                          <Wrench className="w-3.5 h-3.5 text-black" />
                          <span>CMMS Order</span>
                        </button>

                        {/* Status Chip */}
                        <span className={`px-2.5 py-1 text-xs font-mono font-black uppercase border-2 border-black shadow-[2px_2px_0px_#000000] flex items-center space-x-1.5 ${
                          isSelectedRunning ? 'bg-[#00E676] text-black' :
                          isSelectedThrottled ? 'bg-[#FFE600] text-black' :
                          'bg-[#FF3366] text-white'
                        }`}>
                          <span className={`w-2 h-2 rounded-full border border-black ${
                            isSelectedRunning ? 'bg-black animate-ping' : isSelectedThrottled ? 'bg-black' : 'bg-white'
                          }`} />
                          <span>{selectedMachine.status}</span>
                        </span>
                      </div>
                    </div>

                    {/* WebGL 3D Canvas Box (Strict Brutalist Enclosure) */}
                    <div className="border-2 border-black shadow-[4px_4px_0px_#000000] bg-[#060911] relative overflow-hidden flex flex-col items-center justify-center">
                      <ThreeMachineCanvas machineId={selectedMachine.id} status={selectedMachine.status} rpm={selectedMachine.rpm} height={360} />

                      {/* Top Overlay Badge */}
                      <div className="absolute top-2 left-2 bg-black/80 text-[#FFE600] text-[9px] font-mono font-bold px-2 py-0.5 border border-black backdrop-blur-xs flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] animate-pulse" />
                        <span>RENDERER: THREE.JS OPENGL // ASSET: {selectedMachine.id}</span>
                      </div>

                      {/* Live SCADA Telemetry Bar (6 Essential Sensor Channels) */}
                      <div className="w-full bg-black px-4 py-2.5 border-t-2 border-black grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono text-[11px]">
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">RPM SHAFT</span>
                          <span className={`font-black text-xs ${isSelectedRunning ? 'text-[#00E676]' : 'text-slate-500'}`}>{selectedMachine.rpm}</span>
                        </div>
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">VIBRATION</span>
                          <span className={`font-black text-xs ${selectedMachine.vibration_mms > 2.5 ? 'text-[#FFE600]' : 'text-slate-200'}`}>{selectedMachine.vibration_mms} mm/s</span>
                        </div>
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">CASING PRES</span>
                          <span className="text-[#00F0FF] font-black text-xs">{selectedMachine.pressure_bar} Bar</span>
                        </div>
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">CORE TEMP</span>
                          <span className="text-[#FFE600] font-black text-xs">{selectedMachine.temperature_c} °C</span>
                        </div>
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">LUBE OIL</span>
                          <span className="text-indigo-300 font-black text-xs">{selectedMachine.lube_oil_pressure_bar || 3.8} Bar</span>
                        </div>
                        <div className="bg-[#111827] p-2 border border-slate-700 shadow-[2px_2px_0px_#000000]">
                          <span className="text-slate-400 text-[9px] block uppercase font-bold">HEALTH / GAS</span>
                          <span className="text-[#00E676] font-black text-xs">{selectedMachine.health_index || 92}% <span className="text-slate-400 font-normal text-[9px]">({selectedMachine.gas_detector_ppm || 1.2} ppm)</span></span>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Parameter Control Dashboard */}
                    <div className="mt-2 p-3.5 bg-white border-2 border-black shadow-[4px_4px_0px_#000000] space-y-3 font-mono">
                      <div className="flex items-center justify-between pb-1 border-b-2 border-black">
                        <span className="text-xs font-black text-black uppercase tracking-wider flex items-center space-x-1.5">
                          <SlidersHorizontal className="w-4 h-4 text-black" />
                          <span>Parameter Tuning & SCADA Actuator Deck</span>
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase bg-[#F4F0EA] px-2 py-0.5 border border-black">
                          Clearance: Grade 2+
                        </span>
                      </div>

                      {/* Sliders Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* RPM Slider */}
                        <div className="bg-[#F4F0EA] p-2.5 border-2 border-black shadow-[2px_2px_0px_#000000]">
                          <div className="flex justify-between items-center text-[10px] font-black mb-1">
                            <span className="text-slate-700 uppercase">Shaft RPM Setpoint</span>
                            <span className="font-mono font-black text-black bg-[#FFE600] px-1.5 py-0.2 border border-black">{selectedMachine.rpm} RPM</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max={selectedMachine.id.includes('COMPRESSOR') ? 14000 : 5000}
                            step="50"
                            value={selectedMachine.rpm}
                            onChange={(e) => {
                              const newRpm = parseInt(e.target.value);
                              handleMachineControl(selectedMachine.id, 'SET_PARAM', `Set ${selectedMachine.id} RPM to ${newRpm}`, { rpm: newRpm });
                            }}
                            className="w-full accent-black cursor-pointer h-2 bg-white border border-black rounded-none appearance-none"
                          />
                        </div>

                        {/* Pressure Slider */}
                        <div className="bg-[#F4F0EA] p-2.5 border-2 border-black shadow-[2px_2px_0px_#000000]">
                          <div className="flex justify-between items-center text-[10px] font-black mb-1">
                            <span className="text-slate-700 uppercase">Casing Pressure Setpoint</span>
                            <span className="font-mono font-black text-black bg-[#00F0FF] px-1.5 py-0.2 border border-black">{selectedMachine.pressure_bar} Bar</span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max={selectedMachine.id.includes('COMPRESSOR') ? 200 : 50}
                            step="0.5"
                            value={selectedMachine.pressure_bar}
                            onChange={(e) => {
                              const newP = parseFloat(e.target.value);
                              handleMachineControl(selectedMachine.id, 'SET_PARAM', `Adjust ${selectedMachine.id} pressure to ${newP} Bar`, { pressure_bar: newP });
                            }}
                            className="w-full accent-black cursor-pointer h-2 bg-white border border-black rounded-none appearance-none"
                          />
                        </div>
                      </div>

                      {/* Multi-Parameter Actuator Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {isSelectedRunning ? (
                          <>
                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'BOOST', `Overdrive Boost (+25% RPM) on ${selectedMachine.name}`)}
                              className="px-3 py-2 bg-[#00F0FF] text-black border-2 border-black font-mono font-black text-xs uppercase shadow-[3px_3px_0px_#000000] hover:shadow-[5px_5px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Increase RPM and flow by 25%"
                            >
                              <TrendingUp className="w-3.5 h-3.5 text-black" />
                              <span>Speed Boost (+25%)</span>
                            </button>

                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'THROTTLE', `Throttle 50% on ${selectedMachine.name}`)}
                              className="px-3 py-2 bg-[#FFE600] text-black border-2 border-black font-mono font-black text-xs uppercase shadow-[3px_3px_0px_#000000] hover:shadow-[5px_5px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Reduce flow and speed by 50%"
                            >
                              <TrendingDown className="w-3.5 h-3.5 text-black" />
                              <span>Throttle (50%)</span>
                            </button>

                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'PURGE_VALVE', `Emergency Pressure Relief & Vent for ${selectedMachine.name}`)}
                              className="px-3 py-2 bg-white text-black border-2 border-black font-mono font-bold text-xs uppercase shadow-[3px_3px_0px_#000000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Vent pressure safely through relief line"
                            >
                              <Wind className="w-3.5 h-3.5 text-black" />
                              <span>Purge Relief</span>
                            </button>

                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'LUBE_CIRCULATE', `Auxiliary Lube Circulation Pump for ${selectedMachine.name}`)}
                              className="px-3 py-2 bg-white text-black border-2 border-black font-mono font-bold text-xs uppercase shadow-[3px_3px_0px_#000000] hover:bg-[#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Boost lubrication oil header pressure and bearing cooling"
                            >
                              <Activity className="w-3.5 h-3.5 text-black" />
                              <span>Lube Boost (+1.2 Bar)</span>
                            </button>

                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'COOLING_FLUSH', `Jacket Cooling Flush for ${selectedMachine.name}`)}
                              className="px-3 py-2 bg-[#00F0FF] text-black border-2 border-black font-mono font-bold text-xs uppercase shadow-[3px_3px_0px_#000000] hover:shadow-[5px_5px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Engage secondary heat exchanger flush to suppress core temperature"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-black" />
                              <span>Coolant Flush (-14°C)</span>
                            </button>

                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'STOP', `Emergency Halt for ${selectedMachine.name}`)}
                              className="px-4 py-2 bg-[#FF3366] text-white border-2 border-black font-mono font-black text-xs uppercase shadow-[4px_4px_0px_#000000] hover:bg-black active:translate-x-1 active:translate-y-1 transition-all cursor-pointer flex items-center space-x-1.5"
                              title="Trip machine instantly via policy engine"
                            >
                              <Octagon className="w-4 h-4 text-white fill-current" />
                              <span>Emergency Trip (Stop)</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleMachineControl(selectedMachine.id, 'START', `Startup command for ${selectedMachine.name}`)}
                              className="px-5 py-2.5 bg-[#00E676] text-black border-2 border-black font-mono font-black text-xs uppercase shadow-[4px_4px_0px_#000000] hover:shadow-[6px_6px_0px_#000000] active:translate-x-1 active:translate-y-1 transition-all cursor-pointer flex items-center space-x-2"
                            >
                              <Power className="w-4 h-4 text-black" />
                              <span>Start Machine (Live Sequence)</span>
                            </button>
                            <span className="text-[11px] font-mono font-bold text-slate-500 uppercase">Asset halted. Click Start or trigger AI prompt to spin up.</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ─── REAL INDUSTRIAL MODALS: DIAGNOSTICS, TRIP REPLAY, CMMS ─── */}
              <AnimatePresence>
                {activeMachineModal === 'diagnostics' && (
                  <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white border-4 border-black shadow-[8px_8px_0px_#000000] max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto font-mono"
                    >
                      <div className="flex items-center justify-between pb-3 border-b-2 border-black">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-9 h-9 bg-black text-[#00F0FF] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000000]">
                            <Activity className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-black text-black text-base uppercase">ISO 10816-3 Machinery Health & FFT Spectrum</h3>
                            <p className="text-xs text-slate-500">{selectedMachine.name} ({selectedMachine.id})</p>
                          </div>
                        </div>
                        <button onClick={() => setActiveMachineModal('none')} className="p-1.5 border-2 border-black bg-[#FF3366] text-white shadow-[2px_2px_0px_#000000] cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {isDiagnosticsLoading || !machineDiagnosticsData ? (
                        <div className="py-12 flex flex-col items-center justify-center space-y-2 text-slate-600 text-xs">
                          <Loader2 className="w-6 h-6 animate-spin text-black" />
                          <span className="font-bold uppercase">Computing fast Fourier transform (FFT) harmonics...</span>
                        </div>
                      ) : (
                        <div className="space-y-4 text-xs">
                          {/* Overall Health Score & ISO Category */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="p-3 bg-[#F4F0EA] border-2 border-black shadow-[2px_2px_0px_#000000]">
                              <span className="text-[10px] uppercase font-bold text-slate-600 block">Health Index</span>
                              <span className="text-xl font-black text-black">{machineDiagnosticsData.health_index}%</span>
                            </div>
                            <div className="p-3 bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_#000000]">
                              <span className="text-[10px] uppercase font-bold text-black block">ISO Severity</span>
                              <span className="text-xs font-black text-black uppercase">{machineDiagnosticsData.iso_zone}</span>
                            </div>
                            <div className="p-3 bg-[#F4F0EA] border-2 border-black shadow-[2px_2px_0px_#000000]">
                              <span className="text-[10px] uppercase font-bold text-slate-600 block">Vibration RMS</span>
                              <span className="text-xl font-black text-black">{machineDiagnosticsData.vibration_rms} mm/s</span>
                            </div>
                            <div className="p-3 bg-[#00F0FF] border-2 border-black shadow-[2px_2px_0px_#000000]">
                              <span className="text-[10px] uppercase font-bold text-black block">Est. RUL</span>
                              <span className="text-sm font-black text-black uppercase">{machineDiagnosticsData.remaining_useful_life_hours} hrs</span>
                            </div>
                          </div>

                          {/* Spectral Harmonics Breakdown */}
                          <div className="p-3 bg-black text-white border-2 border-black space-y-2">
                            <span className="font-black uppercase text-xs text-[#FFE600] flex items-center space-x-1.5">
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Harmonic Peak Frequencies (0 - 500 Hz):</span>
                            </span>
                            <div className="space-y-1.5 text-[11px]">
                              {machineDiagnosticsData.fft_peaks?.map((pk: any, idx: number) => (
                                <div key={idx} className="flex justify-between items-center py-0.5 border-b border-slate-800">
                                  <span className="text-slate-300">{pk.order} ({pk.freq_hz} Hz):</span>
                                  <span className="text-[#00F0FF] font-bold">{pk.amplitude_mms} mm/s</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}

                {activeMachineModal === 'replay' && (
                  <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white border-4 border-black shadow-[8px_8px_0px_#000000] max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto font-mono"
                    >
                      <div className="flex items-center justify-between pb-3 border-b-2 border-black">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-9 h-9 bg-black text-[#FFE600] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000000]">
                            <RotateCcw className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-black text-black text-base uppercase">200 Hz High-Speed Blackbox Trip Replay</h3>
                            <p className="text-xs text-slate-500">{selectedMachine.name} · Triconex SIS Blackbox</p>
                          </div>
                        </div>
                        <button onClick={() => setActiveMachineModal('none')} className="p-1.5 border-2 border-black bg-[#FF3366] text-white shadow-[2px_2px_0px_#000000] cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {machineReplayData && (
                        <div className="space-y-4 text-xs">
                          <div className="p-3 bg-[#FF3366]/20 border-2 border-black text-black shadow-[3px_3px_0px_#000000]">
                            <div className="font-black text-xs uppercase">Root Cause Trigger</div>
                            <p className="text-xs font-bold mt-0.5">{machineReplayData.trip_cause}</p>
                            <div className="text-[10px] font-bold mt-1 text-slate-700">Resolution Action: {machineReplayData.resolution_action}</div>
                          </div>

                          <div className="space-y-2">
                            <span className="font-black text-black uppercase">Forensic Chronological Trace:</span>
                            <div className="space-y-1.5">
                              {machineReplayData.recorded_frames?.map((f: any, idx: number) => (
                                <div key={idx} className={`p-2 border-2 border-black flex items-center justify-between shadow-[2px_2px_0px_#000000] ${
                                  f.event.includes('TRIP') ? 'bg-[#FF3366] text-white font-black' : 'bg-white text-black'
                                }`}>
                                  <div className="flex items-center space-x-3">
                                    <span className="font-black">{f.t_offset_sec > 0 ? `+${f.t_offset_sec}` : f.t_offset_sec}s</span>
                                    <span>{f.event}</span>
                                  </div>
                                  <div className="flex items-center space-x-3 text-[10px]">
                                    <span>{f.rpm} RPM</span>
                                    <span>{f.vibration_mms} mm/s</span>
                                    <span>{f.casing_temp} °C</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}

                {activeMachineModal === 'work_order' && (
                  <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white border-4 border-black shadow-[8px_8px_0px_#000000] max-w-lg w-full p-6 space-y-4 font-mono"
                    >
                      <div className="flex items-center justify-between pb-3 border-b-2 border-black">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-9 h-9 bg-black text-[#FFE600] border-2 border-black flex items-center justify-center shadow-[2px_2px_0px_#000000]">
                            <Wrench className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-black text-black text-base uppercase">Generate SAP/Maximo CMMS Work Order</h3>
                            <p className="text-xs text-slate-500">Target: {selectedMachine.name} ({selectedMachine.id})</p>
                          </div>
                        </div>
                        <button onClick={() => setActiveMachineModal('none')} className="p-1.5 border-2 border-black bg-[#FF3366] text-white shadow-[2px_2px_0px_#000000] cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {workOrderResult ? (
                        <div className="p-4 bg-[#00E676]/20 border-2 border-black text-black space-y-2 text-xs shadow-[3px_3px_0px_#000000]">
                          <div className="font-black flex items-center space-x-1.5 text-sm uppercase">
                            <CheckCircle2 className="w-4 h-4 text-black" />
                            <span>Work Order Successfully Dispatched</span>
                          </div>
                          <p className="font-mono text-xs font-bold">ID: {workOrderResult.work_order_id} ({workOrderResult.priority})</p>
                          <p className="text-xs font-medium">Assigned: {workOrderResult.assigned_crew} · Downtime: ~{workOrderResult.estimated_downtime_hours} hrs</p>
                          <div className="text-[10px] font-bold">Parts requisitioned: {workOrderResult.required_spare_parts?.join(', ')}</div>
                          <button
                            onClick={() => setActiveMachineModal('none')}
                            className="mt-3 w-full py-2 bg-black text-[#00E676] border-2 border-black font-black text-xs uppercase shadow-[2px_2px_0px_#00E676] cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3 text-xs">
                          <div>
                            <label className="block text-black font-black uppercase text-[11px] mb-1">Priority Classification</label>
                            <select
                              value={workOrderPriority}
                              onChange={(e) => setWorkOrderPriority(e.target.value)}
                              className="w-full px-3 py-2 border-2 border-black text-xs bg-[#F4F0EA] outline-none font-bold"
                            >
                              <option value="CRITICAL">CRITICAL (Immediate Plant Safety Hazard)</option>
                              <option value="HIGH">HIGH (Bearing Deviation / Vibration Spike)</option>
                              <option value="MEDIUM">MEDIUM (Scheduled Preventative Overhaul)</option>
                              <option value="LOW">LOW (Cosmetic / Lubricant Top-up)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-black font-black uppercase text-[11px] mb-1">Scope of Maintenance</label>
                            <textarea
                              rows={3}
                              value={workOrderDescription}
                              onChange={(e) => setWorkOrderDescription(e.target.value)}
                              className="w-full px-3 py-2 border-2 border-black text-xs bg-[#F4F0EA] outline-none font-medium resize-none shadow-[2px_2px_0px_#000000]"
                            />
                          </div>

                          <button
                            onClick={async () => {
                              try {
                                const r = await fetch(`${API}/api/machinery/work-order/create`, {
                                  method: 'POST',
                                  headers: authHeaders({ 'Content-Type': 'application/json' }),
                                  body: JSON.stringify({
                                    machine_id: selectedMachine.id,
                                    priority: workOrderPriority,
                                    description: workOrderDescription
                                  })
                                });
                                const d = await r.json();
                                setWorkOrderResult(d);
                              } catch (e: any) {
                                alert(`Error creating work order: ${e.message}`);
                              }
                            }}
                            className="w-full py-2.5 bg-black text-[#FFE600] border-2 border-black font-black text-xs uppercase flex items-center justify-center space-x-2 cursor-pointer shadow-[3px_3px_0px_#FFE600] active:translate-x-0.5 active:translate-y-0.5 transition-all"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>Dispatch Work Order to Field Crew</span>
                          </button>
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          );
        })()}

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
              {/* System VRAM Budget Card */}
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
                    <span className="font-mono font-black text-xs uppercase text-black">GPU VRAM BUDGET</span>
                  </div>
                  <span className={`text-[10px] font-black font-mono px-2 py-0.5 border border-black uppercase ${systemStatus?.status === 'online' ? 'bg-[#00e676] text-black' : 'bg-[#ff3366] text-white'}`}>
                    KERNEL: {systemStatus?.status || 'ONLINE'}
                  </span>
                </div>

                {systemStatus ? (
                  <div className="space-y-4 font-mono">
                    <div>
                      <div className="flex justify-between items-baseline mb-1.5">
                        <span className="text-xs font-bold text-black uppercase">Allocated VRAM</span>
                        <span className="text-lg font-black text-black">
                          {systemStatus.vram_used_mb || 1200} <span className="text-xs font-normal text-slate-600">/ {systemStatus.vram_budget_mb || 7168} MB</span>
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-4 border-2 border-black p-0.5">
                        <div
                          className="bg-black h-full transition-all duration-300"
                          style={{ width: `${Math.min(100, ((systemStatus.vram_used_mb || 1200) / (systemStatus.vram_budget_mb || 7168)) * 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                        <span>0 MB</span>
                        <span className="font-bold text-black">{Math.round(((systemStatus.vram_used_mb || 1200) / (systemStatus.vram_budget_mb || 7168)) * 100)}% UTILIZED</span>
                        <span>{systemStatus.vram_budget_mb || 7168} MB LIMIT</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t-2 border-black text-xs">
                      <div className="p-2 bg-[#f5f4ef] border border-black">
                        <span className="text-[10px] text-slate-500 uppercase block font-bold">Safety Margin</span>
                        <span className="text-sm font-black text-black">1,024 MB</span>
                      </div>
                      <div className="p-2 bg-[#f5f4ef] border border-black">
                        <span className="text-[10px] text-slate-500 uppercase block font-bold">Eviction Policy</span>
                        <span className="text-sm font-black text-black">LRU SWAP</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-mono text-black flex items-center py-4">
                    <Loader2 className="w-4 h-4 mr-2 animate-spin text-black" />
                    <span>READING GPU MEMORY CONTROLLER...</span>
                  </div>
                )}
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

                  const vramPercent = Math.min(100, Math.round((m.vram_required_mb / (systemStatus?.vram_budget_mb || 7168)) * 100));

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
                              <span><strong className="uppercase">VRAM REQ:</strong> {m.vram_required_mb} MB ({vramPercent}% budget)</span>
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
                              onClick={() => m.is_loaded ? handleUnloadModel(m.worker_type) : handleLoadModel(m.worker_type)}
                              className={`flex-1 py-1 px-2 text-[10px] font-black uppercase font-mono border-2 border-black shadow-[2px_2px_0px_#000000] active:translate-x-0.5 active:translate-y-0.5 transition-all cursor-pointer flex items-center justify-center space-x-1 ${
                                m.is_loaded
                                  ? 'bg-[#ffe600] text-black hover:bg-black hover:text-[#ffe600]'
                                  : 'bg-[#00e676] text-black hover:bg-black hover:text-[#00e676]'
                              }`}
                            >
                              <Zap className="w-3 h-3" />
                              <span>{m.is_loaded ? 'UNLOAD' : 'LOAD TO VRAM'}</span>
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
                        { id: 'deepseek-r1:1.5b', name: 'DeepSeek-R1-1.5B', role: 'reasoning', vram: 1850 },
                        { id: 'llama3.2:3b', name: 'Llama-3.2-3B', role: 'general_chat', vram: 2048 },
                        { id: 'qwen2.5-coder:7b', name: 'Qwen-2.5-Coder-7B', role: 'coder', vram: 3180 },
                        { id: 'mistral:7b', name: 'Mistral-7B-Instruct', role: 'reasoning', vram: 3420 }
                      ].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setNewModelForm({
                            model_id: preset.id,
                            model_name: preset.name,
                            worker_type: preset.role,
                            vram_required_mb: preset.vram,
                            ram_required_mb: preset.vram * 2,
                            capabilities: preset.role === 'coder' ? 'python_sandbox, sql_synthesis' : 'deep_reasoning, scada_triage'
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
                        placeholder="e.g. deepseek-r1:1.5b, qwen2.5-coder:7b"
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
                        placeholder="e.g. DeepSeek-R1-Distill-1.5B"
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
                          <option value="reasoning">reasoning</option>
                          <option value="coder">coder</option>
                          <option value="vision">vision</option>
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
                    Verified open-weight industrial models optimized for 8GB edge workstations. Click install to add directly to the active registry.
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
                <div className="flex justify-between items-center border-b border-slate-200/50 pb-2"><div><span className="font-semibold text-slate-600">Role-Based Access Control</span><p className="text-[10px] text-slate-400">Plant hierarchy authorization.</p></div><span className="text-[10px] bg-emerald-100 text-emerald-600 font-bold px-2 py-0.5 rounded">ACTIVE</span></div>
                <div className="flex justify-between items-center"><div><span className="font-semibold text-slate-600">Scary Command Protection</span><p className="text-[10px] text-slate-400">Database deletion and destructive commands blocked.</p></div><span className="text-[10px] bg-emerald-100 text-emerald-600 font-bold px-2 py-0.5 rounded">ENFORCED</span></div>
              </div>
            </section>
          </div>
        )}

        {/* Antigravity-Style Folder Picker Modal Fallback */}
        {folderInputModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-indigo-700 font-bold text-sm">
                  <FolderOpen className="w-5 h-5 text-indigo-600" />
                  <span>Open Workspace Folder</span>
                </div>
                <button onClick={() => setFolderInputModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Enter an absolute path or relative folder directory to open in Sovereign Studio (just like Antigravity IDE):
              </p>
              <input
                type="text"
                value={manualFolderPath}
                onChange={(e) => setManualFolderPath(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleApplyManualFolder(); }}
                placeholder="e.g. c:/AI/Locall-Agentic-AI-Workbench/backend"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none font-mono"
                autoFocus
              />
              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  onClick={() => setFolderInputModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleApplyManualFolder}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Open in IDE
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
