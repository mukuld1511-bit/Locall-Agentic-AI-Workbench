import React, { useEffect, useState } from 'react';
import {
  Mail, Calendar, CheckSquare, Wrench, Users, FileText,
  Send, Plus, RefreshCw, ShieldAlert, CheckCircle2,
  Clock, Sparkles, Search, Download, AlertTriangle,
  Star, Play, ChevronRight, Lock
} from 'lucide-react';

interface CorporateWorkspaceProps {
  apiBase: string;
  authHeaders: (extra?: Record<string, string>) => Record<string, string>;
  currentUser: {
    user_id: string;
    username: string;
    full_name: string;
    department: string;
    role: string;
  };
  onAskCopilot: (prompt: string) => void;
}

export const CorporateWorkspace: React.FC<CorporateWorkspaceProps> = ({
  apiBase,
  authHeaders,
  currentUser,
  onAskCopilot,
}) => {
  const [subTab, setSubTab] = useState<'mail' | 'calendar' | 'tasks' | 'tools' | 'directory'>('mail');
  const [overview, setOverview] = useState<any>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Mail state
  const [mailFolder, setMailFolder] = useState<'INBOX' | 'SENT' | 'DRAFTS' | 'QUARANTINE'>('INBOX');
  const [mailSearch, setMailSearch] = useState('');
  const [emails, setEmails] = useState<any[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<any>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [composeForm, setComposeForm] = useState({ to: 'cfo@apexcorp.local', subject: '', body: '', priority: 'NORMAL' });

  // Calendar state
  const [events, setEvents] = useState<any[]>([]);
  const [slotDate, setSlotDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [freeSlots, setFreeSlots] = useState<any[]>([]);
  const [newMeeting, setNewMeeting] = useState({
    title: '',
    start_iso: '',
    end_iso: '',
    attendees: 'cfo@apexcorp.local, legal@apexcorp.local',
    location: 'Boardroom A (On-Prem)',
    agenda: '',
    send_invites: true,
  });

  // Tasks & Expenses state
  const [tasks, setTasks] = useState<any[]>([]);
  const [newTask, setNewTask] = useState({ title: '', assignee: 'Priya Sharma', department: 'Finance & Treasury', priority: 'HIGH', description: '' });
  const [newExpense, setNewExpense] = useState({ category: 'Infrastructure', amount_usd: '3200', description: 'Local cluster storage upgrade' });

  // Agentic Tools state
  const [toolCatalog, setToolCatalog] = useState<any[]>([]);
  const [selectedTool, setSelectedTool] = useState<any>(null);
  const [toolArgsJson, setToolArgsJson] = useState('{}');
  const [toolResult, setToolResult] = useState<any>(null);
  const [toolRunning, setToolRunning] = useState(false);

  // Directory & Artifacts state
  const [dirQuery, setDirQuery] = useState('');
  const [directoryRows, setDirectoryRows] = useState<any[]>([]);
  const [artifacts, setArtifacts] = useState<any[]>([]);

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 5000);
  };

  const fetchOverview = async () => {
    try {
      const r = await fetch(`${apiBase}/api/corporate/overview`, { headers: authHeaders() });
      if (r.ok) setOverview(await r.json());
    } catch {}
  };

  const fetchEmails = async (folder = mailFolder, q = mailSearch) => {
    try {
      const params = new URLSearchParams({ folder });
      if (q.trim()) params.set('q', q.trim());
      const r = await fetch(`${apiBase}/api/mail/list?${params.toString()}`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setEmails(d.emails || []);
      }
    } catch {}
  };

  const openEmail = async (emailId: string) => {
    try {
      const r = await fetch(`${apiBase}/api/mail/${emailId}`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setSelectedEmail(d.email);
        setIsComposing(false);
        fetchEmails();
        fetchOverview();
      }
    } catch {}
  };

  const handleMailDispatch = async (asDraft: boolean) => {
    try {
      const endpoint = asDraft ? '/api/mail/draft' : '/api/mail/send';
      const r = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(composeForm),
      });
      const d = await r.json();
      if (!r.ok || d.denied || d.ok === false) {
        showMsg('err', d.error || d.reason || 'Policy blocked email operation.');
        fetchEmails('QUARANTINE');
        return;
      }
      showMsg('ok', asDraft ? `Draft ${d.email_id} saved (.eml SHA-256 sealed).` : `Email ${d.email_id} dispatched internally!`);
      setIsComposing(false);
      setComposeForm({ to: 'cfo@apexcorp.local', subject: '', body: '', priority: 'NORMAL' });
      fetchEmails(asDraft ? 'DRAFTS' : 'SENT');
      setMailFolder(asDraft ? 'DRAFTS' : 'SENT');
      fetchOverview();
    } catch (e: any) {
      showMsg('err', e.message);
    }
  };

  const toggleStar = async (ev: React.MouseEvent, email: any) => {
    ev.stopPropagation();
    await fetch(`${apiBase}/api/mail/${email.email_id}/action`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ is_starred: !email.is_starred }),
    });
    fetchEmails();
  };

  const fetchCalendar = async () => {
    try {
      const [er, sr] = await Promise.all([
        fetch(`${apiBase}/api/calendar/events`, { headers: authHeaders() }),
        fetch(`${apiBase}/api/calendar/slots?date_str=${slotDate}&duration_minutes=60`, { headers: authHeaders() }),
      ]);
      if (er.ok) setEvents((await er.json()).events || []);
      if (sr.ok) setFreeSlots((await sr.json()).free_slots || []);
    } catch {}
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await fetch(`${apiBase}/api/calendar/schedule`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(newMeeting),
      });
      const d = await r.json();
      if (!r.ok || d.ok === false) {
        showMsg('err', d.error || 'Could not schedule meeting.');
        return;
      }
      showMsg('ok', `Scheduled ${d.event_id} (.ics created)${d.invite_email?.ok ? ' & invited attendees via mail!' : ''}`);
      setNewMeeting({ ...newMeeting, title: '', agenda: '' });
      fetchCalendar();
      fetchOverview();
    } catch (e: any) {
      showMsg('err', e.message);
    }
  };

  const fetchTasks = async () => {
    try {
      const r = await fetch(`${apiBase}/api/tasks/list`, { headers: authHeaders() });
      if (r.ok) setTasks((await r.json()).tasks || []);
    } catch {}
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await fetch(`${apiBase}/api/tasks/create`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(newTask),
      });
      const d = await r.json();
      if (!r.ok || d.ok === false) {
        showMsg('err', d.error || 'Task creation blocked by RBAC policy.');
        return;
      }
      showMsg('ok', `Created task ${d.task_id}`);
      setNewTask({ ...newTask, title: '', description: '' });
      fetchTasks();
      fetchOverview();
    } catch (e: any) {
      showMsg('err', e.message);
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: string) => {
    const r = await fetch(`${apiBase}/api/tasks/${taskId}/status`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      fetchTasks();
      fetchOverview();
    }
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`${apiBase}/api/expenses/submit`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        employee_name: currentUser.full_name,
        department: currentUser.department,
        category: newExpense.category,
        amount_usd: Number(newExpense.amount_usd || 0),
        description: newExpense.description,
      }),
    });
    const d = await r.json();
    if (!r.ok || d.ok === false) {
      showMsg('err', d.error || 'Expense submission blocked.');
      return;
    }
    showMsg(
      d.requires_executive_signoff ? 'err' : 'ok',
      `${d.expense_id}: ${d.status} — ${d.policy_note}`
    );
  };

  const fetchTools = async () => {
    try {
      const r = await fetch(`${apiBase}/api/tools/catalog`, { headers: authHeaders() });
      if (r.ok) {
        const d = await r.json();
        setToolCatalog(d.tools || []);
        if (!selectedTool && d.tools?.length) {
          selectToolForTest(d.tools[0]);
        }
      }
    } catch {}
  };

  const selectToolForTest = (t: any) => {
    setSelectedTool(t);
    setToolResult(null);
    const defaults: Record<string, any> = {
      email_list: { folder: 'INBOX', limit: 5 },
      email_read: { email_id: 'MAIL-1001' },
      email_compose_draft: { to: 'cfo@apexcorp.local', subject: 'Q4 Draft Review', body: 'Prepared from Sovereign Workbench.' },
      email_send: { to: 'cfo@apexcorp.local', subject: 'Q4 Sign-Off Ready', body: 'Budget variance verified locally.' },
      calendar_list: {},
      calendar_find_slots: { date_str: slotDate, duration_minutes: 60 },
      task_list: {},
      directory_search: { query: 'Finance' },
      query_corporate_db: { sql: 'SELECT dept_code, fiscal_quarter, allocated_budget_usd, actual_spend_usd, variance_pct, status FROM quarterly_financials LIMIT 6' },
      rag_search: { query: 'expense approval threshold NDA' },
      sandbox_exec: { code: 'rev = 10550000\ncost = 3695600\nprint(f"Operating Margin: {((rev-cost)/rev)*100:.2f}%")' },
      doc_generate: { artifact_format: 'docx', subject_ref: 'Q4-EXEC-REVIEW', data: { department: 'Corporate Platform & AI', amount_usd: 95000, variance_pct: 7.9 } },
    };
    setToolArgsJson(JSON.stringify(defaults[t.name] || {}, null, 2));
  };

  const handleRunTool = async () => {
    if (!selectedTool) return;
    setToolRunning(true);
    try {
      const parsedArgs = JSON.parse(toolArgsJson || '{}');
      const r = await fetch(`${apiBase}/api/tools/execute`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ tool_name: selectedTool.name, arguments: parsedArgs }),
      });
      const d = await r.json();
      setToolResult(d);
      fetchOverview();
    } catch (e: any) {
      setToolResult({ success: false, error: e.message });
    } finally {
      setToolRunning(false);
    }
  };

  const fetchDirectoryAndArtifacts = async () => {
    try {
      const [dr, ar] = await Promise.all([
        fetch(`${apiBase}/api/directory/search?q=${encodeURIComponent(dirQuery)}`, { headers: authHeaders() }),
        fetch(`${apiBase}/api/artifacts/list`, { headers: authHeaders() }),
      ]);
      if (dr.ok) setDirectoryRows((await dr.json()).employees || []);
      if (ar.ok) setArtifacts((await ar.json()).artifacts || []);
    } catch {}
  };

  useEffect(() => {
    fetchOverview();
    fetchEmails();
    fetchCalendar();
    fetchTasks();
    fetchTools();
    fetchDirectoryAndArtifacts();
  }, []);

  useEffect(() => {
    if (subTab === 'mail') fetchEmails(mailFolder, mailSearch);
    if (subTab === 'calendar') fetchCalendar();
    if (subTab === 'tasks') fetchTasks();
    if (subTab === 'tools') fetchTools();
    if (subTab === 'directory') fetchDirectoryAndArtifacts();
  }, [subTab, mailFolder, slotDate]);

  return (
    <div className="flex-1 flex flex-col p-5 overflow-hidden max-w-7xl mx-auto w-full space-y-4 font-mono">
      {/* Header + Live Counters */}
      <div className="bg-white border-[3px] border-black shadow-[5px_5px_0px_#000000] p-4 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center space-x-2">
            <span className="bg-[#ffe600] border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase">
              SCRATCH-BUILT CORPORATE SUITE
            </span>
            <span className="text-[10px] font-bold text-slate-600 uppercase">
              Zero Cloud SaaS · RFC-5322 Mail · RFC-5545 Calendar · RBAC & DLP Enforced
            </span>
          </div>
          <h1 className="text-xl font-black text-black uppercase mt-1">
            Corporate Operations & Agentic Tools Hub
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-2.5 py-1 bg-[#f5f4ef] border-2 border-black font-black">
            UNREAD MAIL: <span className="text-[#ff3366]">{overview?.mail?.unread_count ?? 0}</span>
          </div>
          <div className="px-2.5 py-1 bg-[#f5f4ef] border-2 border-black font-black">
            MEETINGS: <span className="text-black">{overview?.upcoming_meetings_count ?? 0}</span>
          </div>
          <div className="px-2.5 py-1 bg-[#f5f4ef] border-2 border-black font-black">
            OPEN TASKS: <span className="text-black">{overview?.open_tasks_count ?? 0}</span>
          </div>
          <div className="px-2.5 py-1 bg-[#00e676] border-2 border-black font-black">
            TOOLS: {overview?.registered_tools_count ?? toolCatalog.length}
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3 border-2 border-black shadow-[3px_3px_0px_#000000] text-xs font-black flex items-center justify-between ${
            statusBanner.type === 'ok' ? 'bg-[#00e676] text-black' : 'bg-[#ff3366] text-white'
          }`}
        >
          <span className="flex items-center space-x-2">
            {statusBanner.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            <span>{statusBanner.text}</span>
          </span>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'mail', icon: Mail, label: 'Corporate Mail' },
            { key: 'calendar', icon: Calendar, label: 'Calendar & Slots' },
            { key: 'tasks', icon: CheckSquare, label: 'Tasks & Expenses' },
            { key: 'tools', icon: Wrench, label: `Agentic Tools (${toolCatalog.length})` },
            { key: 'directory', icon: Users, label: 'Directory & Artifacts' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSubTab(tab.key as any)}
              className={`px-3.5 py-2 border-2 border-black text-xs font-black uppercase flex items-center space-x-2 cursor-pointer transition-all ${
                subTab === tab.key
                  ? 'bg-black text-[#ffe600] shadow-[3px_3px_0px_#ffe600]'
                  : 'bg-white text-black hover:bg-[#ffe600] shadow-[2px_2px_0px_#000000]'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            fetchOverview();
            fetchEmails();
            fetchCalendar();
            fetchTasks();
            fetchTools();
            fetchDirectoryAndArtifacts();
          }}
          className="px-3 py-2 bg-white hover:bg-[#00f0ff] border-2 border-black text-xs font-black uppercase shadow-[2px_2px_0px_#000000] flex items-center space-x-1 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Sync</span>
        </button>
      </div>

      {/* Main Content Panel */}
      <div className="flex-1 min-h-0 bg-white border-[3px] border-black shadow-[6px_6px_0px_#000000] overflow-hidden flex flex-col">
        {/* ═══ 1. CORPORATE MAIL ═══ */}
        {subTab === 'mail' && (
          <div className="flex-1 flex min-h-0">
            {/* Folder Sidebar */}
            <div className="w-56 border-r-2 border-black bg-[#f5f4ef] p-3 flex flex-col space-y-2 shrink-0">
              <button
                onClick={() => { setIsComposing(true); setSelectedEmail(null); }}
                className="w-full py-2.5 bg-[#ffe600] hover:bg-black hover:text-[#ffe600] text-black border-2 border-black font-black text-xs uppercase shadow-[3px_3px_0px_#000000] cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Compose Mail</span>
              </button>

              {(['INBOX', 'SENT', 'DRAFTS', 'QUARANTINE'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => { setMailFolder(f); setSelectedEmail(null); setIsComposing(false); }}
                  className={`w-full text-left px-3 py-2 border-2 border-black text-xs font-black uppercase flex items-center justify-between cursor-pointer ${
                    mailFolder === f ? 'bg-black text-[#ffe600]' : 'bg-white text-black hover:bg-[#ffe600]/40'
                  }`}
                >
                  <span>{f}</span>
                  {f === 'INBOX' && (overview?.mail?.unread_count || 0) > 0 && (
                    <span className="bg-[#ff3366] text-white px-1.5 text-[10px]">{overview.mail.unread_count}</span>
                  )}
                </button>
              ))}

              <div className="mt-auto p-2.5 bg-white border-2 border-black text-[10px] space-y-1">
                <div className="font-black text-black uppercase flex items-center space-x-1">
                  <Lock className="w-3 h-3" />
                  <span>Zero-Egress DLP</span>
                </div>
                <p className="text-slate-600 leading-snug">
                  Internal <code>@apexcorp.local</code> cleared. External domains are automatically quarantined.
                </p>
              </div>
            </div>

            {/* Email List */}
            <div className="w-80 border-r-2 border-black flex flex-col min-h-0 shrink-0">
              <div className="p-2.5 border-b-2 border-black flex items-center space-x-1.5 bg-white">
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  value={mailSearch}
                  onChange={(e) => setMailSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchEmails(mailFolder, mailSearch)}
                  placeholder="Search subject/sender..."
                  className="w-full text-xs outline-none bg-transparent"
                />
              </div>
              <div className="flex-1 overflow-y-auto divide-y-2 divide-black/15">
                {emails.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">No messages in {mailFolder}.</div>
                ) : (
                  emails.map((em) => (
                    <div
                      key={em.email_id}
                      onClick={() => openEmail(em.email_id)}
                      className={`p-3 cursor-pointer transition-colors ${
                        selectedEmail?.email_id === em.email_id
                          ? 'bg-[#ffe600]/40 border-l-4 border-l-black'
                          : em.is_read
                          ? 'bg-white hover:bg-slate-50'
                          : 'bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-black text-black truncate max-w-[170px]">
                          {em.sender_name || em.sender}
                        </span>
                        <div className="flex items-center space-x-1">
                          {em.priority === 'HIGH' && (
                            <span className="bg-[#ff3366] text-white px-1 font-bold">HIGH</span>
                          )}
                          <button onClick={(e) => toggleStar(e, em)} className="cursor-pointer">
                            <Star className={`w-3.5 h-3.5 ${em.is_starred ? 'fill-[#ffe600] text-black' : 'text-slate-400'}`} />
                          </button>
                        </div>
                      </div>
                      <div className={`text-xs mt-1 truncate ${em.is_read ? 'font-bold text-slate-700' : 'font-black text-black'}`}>
                        {em.subject}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1 line-clamp-2">{em.preview}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Email Reader or Composer */}
            <div className="flex-1 p-5 overflow-y-auto bg-[#faf9f5]">
              {isComposing ? (
                <div className="space-y-3 max-w-2xl">
                  <div className="flex items-center justify-between border-b-2 border-black pb-2">
                    <h2 className="text-sm font-black uppercase">Compose Corporate Email (RFC-5322 .eml)</h2>
                    <span className="text-[10px] bg-black text-[#ffe600] px-2 py-0.5 font-bold">
                      FROM: {currentUser.username}@apexcorp.local
                    </span>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase block mb-1">To (Try external email to test DLP block)</label>
                    <input
                      value={composeForm.to}
                      onChange={(e) => setComposeForm({ ...composeForm, to: e.target.value })}
                      className="w-full p-2 bg-white border-2 border-black text-xs"
                      placeholder="cfo@apexcorp.local"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase block mb-1">Subject</label>
                      <input
                        value={composeForm.subject}
                        onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
                        className="w-full p-2 bg-white border-2 border-black text-xs"
                        placeholder="Q4 Budget Variance & Sign-off"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase block mb-1">Priority</label>
                      <select
                        value={composeForm.priority}
                        onChange={(e) => setComposeForm({ ...composeForm, priority: e.target.value })}
                        className="w-full p-2 bg-white border-2 border-black text-xs"
                      >
                        <option value="NORMAL">NORMAL</option>
                        <option value="HIGH">HIGH</option>
                        <option value="LOW">LOW</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase block mb-1">Message Body</label>
                    <textarea
                      rows={8}
                      value={composeForm.body}
                      onChange={(e) => setComposeForm({ ...composeForm, body: e.target.value })}
                      className="w-full p-2.5 bg-white border-2 border-black text-xs"
                      placeholder="Write your message..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleMailDispatch(false)}
                      className="px-4 py-2 bg-black hover:bg-[#00e676] text-white hover:text-black border-2 border-black text-xs font-black uppercase shadow-[3px_3px_0px_#000000] flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Email</span>
                    </button>
                    <button
                      onClick={() => handleMailDispatch(true)}
                      className="px-4 py-2 bg-white hover:bg-[#ffe600] text-black border-2 border-black text-xs font-black uppercase shadow-[3px_3px_0px_#000000] cursor-pointer"
                    >
                      Save Draft (.eml)
                    </button>
                  </div>
                </div>
              ) : selectedEmail ? (
                <div className="space-y-4">
                  <div className="bg-white border-2 border-black p-4 shadow-[3px_3px_0px_#000000]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-2">
                      <span className="bg-[#ffe600] border border-black px-2 py-0.5 text-[10px] font-black">
                        {selectedEmail.email_id} · {selectedEmail.folder}
                      </span>
                      <span className="bg-[#00e676] border border-black px-2 py-0.5 text-[10px] font-black">
                        {selectedEmail.dlp_status}
                      </span>
                    </div>
                    <h2 className="text-base font-black text-black mt-2">{selectedEmail.subject}</h2>
                    <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                      <div><strong>From:</strong> {selectedEmail.sender_name} &lt;{selectedEmail.sender}&gt;</div>
                      <div><strong>To:</strong> {(selectedEmail.recipients || []).join(', ')}</div>
                      <div><strong>Date:</strong> {new Date(selectedEmail.created_at).toLocaleString()}</div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200 whitespace-pre-wrap text-xs text-slate-800 leading-relaxed bg-[#faf9f5] p-3 border border-black/20">
                      {selectedEmail.body}
                    </div>
                    <div className="mt-3 text-[10px] text-slate-500 break-all">
                      <strong>RFC-5322 Seal:</strong> <code>{selectedEmail.sha256_seal}</code>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        onAskCopilot(
                          `Read email ${selectedEmail.email_id} ("${selectedEmail.subject}"), perform any required budget/policy/calendar checks using your tools, create an action task, and reply concisely to ${selectedEmail.sender}.`
                        )
                      }
                      className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#ffe600] border-2 border-black text-xs font-black uppercase shadow-[3px_3px_0px_#000000] flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Triage & Reply with AI Agent</span>
                    </button>
                    <button
                      onClick={() => {
                        setComposeForm({
                          to: selectedEmail.sender,
                          subject: `Re: ${selectedEmail.subject}`,
                          body: `\n\n--- On ${selectedEmail.created_at}, ${selectedEmail.sender} wrote:\n${selectedEmail.body}`,
                          priority: 'NORMAL',
                        });
                        setIsComposing(true);
                      }}
                      className="px-3.5 py-2 bg-white hover:bg-[#ffe600] border-2 border-black text-xs font-black uppercase shadow-[2px_2px_0px_#000000] cursor-pointer"
                    >
                      Manual Reply
                    </button>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
                  <Mail className="w-8 h-8 text-black" />
                  <p className="font-bold uppercase">Select an email to inspect or click Compose Mail</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══ 2. CORPORATE CALENDAR ═══ */}
        {subTab === 'calendar' && (
          <div className="flex-1 p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between border-b-2 border-black pb-2">
                <h2 className="text-sm font-black uppercase">Upcoming Corporate Meetings ({events.length})</h2>
                <button
                  onClick={() => onAskCopilot('Check my calendar for tomorrow, find open 60-minute slots, and schedule a Q4 Executive Sync with cfo@apexcorp.local and send invites.')}
                  className="px-3 py-1 bg-[#00f0ff] border-2 border-black text-[10px] font-black uppercase shadow-[2px_2px_0px_#000000] cursor-pointer flex items-center space-x-1"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Auto-Book via AI Agent</span>
                </button>
              </div>
              <div className="space-y-3">
                {events.map((ev) => (
                  <div key={ev.event_id} className="p-3.5 bg-[#f5f4ef] border-2 border-black shadow-[3px_3px_0px_#000000] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="bg-black text-[#ffe600] px-2 py-0.5 text-[10px] font-black">{ev.event_id}</span>
                      <span className="text-[10px] font-black text-emerald-700 bg-[#00e676] px-1.5 border border-black">{ev.status}</span>
                    </div>
                    <div className="text-sm font-black text-black">{ev.title}</div>
                    <div className="text-xs text-slate-700 flex items-center space-x-2">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{ev.start_iso} → {ev.end_iso}</span>
                      <span>·</span>
                      <span>{ev.location}</span>
                    </div>
                    <div className="text-[10px] text-slate-600">
                      <strong>Attendees:</strong> {(ev.attendees || []).join(', ')}
                    </div>
                    {ev.agenda && <div className="text-[11px] text-slate-700 italic">Agenda: {ev.agenda}</div>}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-[#f5f4ef] border-2 border-black shadow-[4px_4px_0px_#000000] space-y-3">
                <h3 className="text-xs font-black uppercase border-b-2 border-black pb-1.5">Free Working-Hour Slots</h3>
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="w-full p-1.5 bg-white border-2 border-black text-xs"
                />
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {freeSlots.slice(0, 8).map((sl, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setNewMeeting({ ...newMeeting, start_iso: sl.start_iso, end_iso: sl.end_iso })}
                      className="p-1.5 bg-white hover:bg-[#ffe600] border border-black text-[10px] font-bold cursor-pointer"
                    >
                      {sl.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleScheduleMeeting} className="p-4 bg-white border-2 border-black shadow-[4px_4px_0px_#000000] space-y-2.5">
                <h3 className="text-xs font-black uppercase border-b-2 border-black pb-1.5">Schedule Corporate Meeting (.ics)</h3>
                <input
                  required
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
                  placeholder="Meeting Title"
                  className="w-full p-2 border-2 border-black text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={newMeeting.start_iso}
                    onChange={(e) => setNewMeeting({ ...newMeeting, start_iso: e.target.value })}
                    placeholder="2026-12-02T11:00"
                    className="p-2 border-2 border-black text-[11px]"
                  />
                  <input
                    value={newMeeting.end_iso}
                    onChange={(e) => setNewMeeting({ ...newMeeting, end_iso: e.target.value })}
                    placeholder="2026-12-02T12:00"
                    className="p-2 border-2 border-black text-[11px]"
                  />
                </div>
                <input
                  value={newMeeting.attendees}
                  onChange={(e) => setNewMeeting({ ...newMeeting, attendees: e.target.value })}
                  placeholder="Attendees (@apexcorp.local)"
                  className="w-full p-2 border-2 border-black text-xs"
                />
                <input
                  value={newMeeting.agenda}
                  onChange={(e) => setNewMeeting({ ...newMeeting, agenda: e.target.value })}
                  placeholder="Agenda notes..."
                  className="w-full p-2 border-2 border-black text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-black hover:bg-[#ffe600] text-white hover:text-black border-2 border-black text-xs font-black uppercase cursor-pointer"
                >
                  Create Meeting & Issue Invite
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ═══ 3. TASKS & EXPENSE APPROVALS ═══ */}
        {subTab === 'tasks' && (
          <div className="flex-1 p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-sm font-black uppercase border-b-2 border-black pb-2">
                Active Corporate Action Items ({tasks.length})
              </h2>
              <div className="space-y-2.5">
                {tasks.map((t) => (
                  <div key={t.task_id} className="p-3.5 bg-[#f5f4ef] border-2 border-black shadow-[3px_3px_0px_#000000] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="bg-black text-[#ffe600] px-1.5 py-0.5 text-[10px] font-black">{t.task_id}</span>
                        <span className={`px-1.5 py-0.5 text-[10px] font-black border border-black ${
                          t.priority === 'CRITICAL' ? 'bg-[#ff3366] text-white' : t.priority === 'HIGH' ? 'bg-[#ffe600] text-black' : 'bg-white text-black'
                        }`}>{t.priority}</span>
                        <span className="text-[10px] text-slate-600">{t.department} · Owner: {t.assignee}</span>
                      </div>
                      <div className="text-xs font-black text-black">{t.title}</div>
                      {t.description && <div className="text-[11px] text-slate-600">{t.description}</div>}
                    </div>

                    <select
                      value={t.status}
                      onChange={(e) => handleUpdateTaskStatus(t.task_id, e.target.value)}
                      className="p-1.5 bg-white border-2 border-black text-[11px] font-black cursor-pointer shrink-0"
                    >
                      <option value="TODO">TODO</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="IN_REVIEW">IN_REVIEW</option>
                      <option value="DONE">DONE</option>
                      <option value="BLOCKED">BLOCKED</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <form onSubmit={handleCreateTask} className="p-4 bg-white border-2 border-black shadow-[4px_4px_0px_#000000] space-y-2.5">
                <h3 className="text-xs font-black uppercase border-b-2 border-black pb-1.5">Create Corporate Task</h3>
                <input
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="Task title"
                  className="w-full p-2 border-2 border-black text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={newTask.assignee}
                    onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                    placeholder="Assignee"
                    className="p-2 border-2 border-black text-xs"
                  />
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                    className="p-2 border-2 border-black text-xs"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Task notes..."
                  className="w-full p-2 border-2 border-black text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-black hover:bg-[#00e676] text-white hover:text-black border-2 border-black text-xs font-black uppercase cursor-pointer"
                >
                  Create Ticket
                </button>
              </form>

              <form onSubmit={handleSubmitExpense} className="p-4 bg-[#f5f4ef] border-2 border-black shadow-[4px_4px_0px_#000000] space-y-2.5">
                <h3 className="text-xs font-black uppercase border-b-2 border-black pb-1.5 flex items-center justify-between">
                  <span>Expense Requisition</span>
                  <span className="text-[9px] text-amber-800">&gt;$5K = GRADE_3 Sign-Off</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={newExpense.category}
                    onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                    placeholder="Category"
                    className="p-2 bg-white border-2 border-black text-xs"
                  />
                  <input
                    type="number"
                    value={newExpense.amount_usd}
                    onChange={(e) => setNewExpense({ ...newExpense, amount_usd: e.target.value })}
                    placeholder="USD"
                    className="p-2 bg-white border-2 border-black text-xs font-bold"
                  />
                </div>
                <input
                  value={newExpense.description}
                  onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                  placeholder="Justification"
                  className="w-full p-2 bg-white border-2 border-black text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-[#ffe600] hover:bg-black text-black hover:text-[#ffe600] border-2 border-black text-xs font-black uppercase cursor-pointer"
                >
                  Submit Claim (Policy Checked)
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ═══ 4. AGENTIC TOOLS REGISTRY & GATEWAY TESTER ═══ */}
        {subTab === 'tools' && (
          <div className="flex-1 flex min-h-0">
            <div className="w-1/2 border-r-2 border-black p-4 overflow-y-auto space-y-2.5">
              <div className="text-xs font-black uppercase border-b-2 border-black pb-1.5 flex items-center justify-between">
                <span>Registered Scratch Corporate Tools</span>
                <span className="text-[10px] bg-black text-[#ffe600] px-1.5">RBAC & POLICY GATED</span>
              </div>
              {toolCatalog.map((tool) => (
                <div
                  key={tool.name}
                  onClick={() => selectToolForTest(tool)}
                  className={`p-3 border-2 border-black cursor-pointer transition-all ${
                    selectedTool?.name === tool.name
                      ? 'bg-[#ffe600] shadow-[3px_3px_0px_#000000]'
                      : 'bg-white hover:bg-[#f5f4ef]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-black">{tool.name}</span>
                    <div className="flex items-center space-x-1 text-[9px] font-black">
                      <span className="px-1.5 py-0.5 bg-black text-[#00f0ff] uppercase">{tool.category || 'corp'}</span>
                      <span className={`px-1.5 py-0.5 border border-black ${
                        tool.risk_level === 'LOW' ? 'bg-[#00e676] text-black' : 'bg-white text-black'
                      }`}>{tool.risk_level}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-700 mt-1">{tool.description}</p>
                  <div className="text-[9px] text-slate-500 mt-1">
                    Permissions: <code>{(tool.required_permissions || []).join(', ')}</code>
                  </div>
                </div>
              ))}
            </div>

            <div className="w-1/2 p-4 overflow-y-auto bg-[#faf9f5] space-y-3">
              {selectedTool ? (
                <>
                  <div className="flex items-center justify-between border-b-2 border-black pb-2">
                    <h3 className="text-sm font-black uppercase">Direct Tool Gateway Sandbox: {selectedTool.name}</h3>
                    <span className="text-[10px] font-bold bg-black text-white px-2 py-0.5">Role: {currentUser.role}</span>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase block mb-1">JSON Arguments Payload</label>
                    <textarea
                      rows={6}
                      value={toolArgsJson}
                      onChange={(e) => setToolArgsJson(e.target.value)}
                      className="w-full p-2.5 bg-black text-[#00e676] border-2 border-black text-xs font-mono"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleRunTool}
                      disabled={toolRunning}
                      className="px-4 py-2 bg-[#00e676] hover:bg-black hover:text-[#00e676] text-black border-2 border-black text-xs font-black uppercase shadow-[3px_3px_0px_#000000] flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{toolRunning ? 'Executing...' : 'Execute via Tool Gateway'}</span>
                    </button>
                    <button
                      onClick={() => onAskCopilot(`Use tool ${selectedTool.name} with realistic arguments and summarize the corporate outcome.`)}
                      className="px-3.5 py-2 bg-white hover:bg-[#ffe600] border-2 border-black text-xs font-black uppercase cursor-pointer flex items-center space-x-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Run in AI Chat</span>
                    </button>
                  </div>
                  {toolResult && (
                    <div className={`p-3 border-2 border-black text-[11px] overflow-x-auto ${toolResult.success ? 'bg-white' : 'bg-[#ff3366]/10 border-[#ff3366]'}`}>
                      <div className="font-black uppercase mb-1 flex items-center justify-between">
                        <span>{toolResult.success ? '✓ GATEWAY EXECUTION ALLOWED' : '✗ POLICY / GATEWAY BLOCKED'}</span>
                        {toolResult.latency_ms && <span>{toolResult.latency_ms}ms</span>}
                      </div>
                      <pre className="whitespace-pre-wrap break-words text-[10.5px] text-slate-800">
                        {JSON.stringify(toolResult, null, 2)}
                      </pre>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-slate-500">Select a tool on the left to test it directly.</div>
              )}
            </div>
          </div>
        )}

        {/* ═══ 5. DIRECTORY & GENERATED ARTIFACTS ═══ */}
        {subTab === 'directory' && (
          <div className="flex-1 p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black uppercase">Corporate Directory (@apexcorp.local)</h2>
                <div className="flex items-center space-x-2">
                  <input
                    value={dirQuery}
                    onChange={(e) => setDirQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchDirectoryAndArtifacts()}
                    placeholder="Filter staff or dept..."
                    className="px-2.5 py-1 border-2 border-black text-xs bg-white"
                  />
                  <button onClick={fetchDirectoryAndArtifacts} className="px-2.5 py-1 bg-[#ffe600] border-2 border-black text-xs font-black cursor-pointer">
                    Find
                  </button>
                </div>
              </div>
              <div className="border-2 border-black overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-black text-[#ffe600] uppercase text-[10px]">
                    <tr>
                      <th className="p-2">Name</th>
                      <th className="p-2">Corporate Email</th>
                      <th className="p-2">Department</th>
                      <th className="p-2">Title</th>
                      <th className="p-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/15">
                    {directoryRows.map((emp, idx) => (
                      <tr key={idx} className="hover:bg-[#f5f4ef]">
                        <td className="p-2 font-black">{emp.name}</td>
                        <td className="p-2 text-[11px] font-mono">{emp.email}</td>
                        <td className="p-2">{emp.department}</td>
                        <td className="p-2 text-slate-600">{emp.title}</td>
                        <td className="p-2">
                          <button
                            onClick={() => {
                              setSubTab('mail');
                              setIsComposing(true);
                              setComposeForm({ to: emp.email, subject: '', body: '', priority: 'NORMAL' });
                            }}
                            className="px-2 py-0.5 bg-[#00f0ff] border border-black text-[10px] font-black uppercase cursor-pointer"
                          >
                            Email
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-black uppercase border-b-2 border-black pb-1.5">Generated Office Artifacts (.docx/.xlsx/.pptx)</h2>
              <div className="space-y-2">
                {artifacts.length === 0 ? (
                  <p className="text-xs text-slate-500">No documents generated yet. Ask AI to generate an Executive Approval Note or Briefing!</p>
                ) : (
                  artifacts.map((art, idx) => (
                    <div key={idx} className="p-2.5 bg-[#f5f4ef] border-2 border-black flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate flex items-center space-x-1">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{art.filename}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">{(art.size_bytes / 1024).toFixed(1)} KB</div>
                      </div>
                      <a
                        href={`${apiBase}/api/artifacts/download/${encodeURIComponent(art.filename)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 bg-black text-[#ffe600] text-[10px] font-black uppercase flex items-center space-x-1 shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        <span>Get</span>
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
