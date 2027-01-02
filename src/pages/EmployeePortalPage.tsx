import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  MessageSquare,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { AdminUnifiedInbox } from '../components/AdminUnifiedInbox';

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const EmployeePortalPage: React.FC = () => {
  // Server-verified Bearer token kept strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [employee, setEmployee] = useState<any | null>(null);
  const [shift, setShift] = useState<any | null>(null);
  const [todayAtt, setTodayAtt] = useState<any | null>(null);
  const [pbx, setPbx] = useState<any | null>(null);
  const [tab, setTab] = useState<'attendance' | 'tasks' | 'inbox' | 'calling'>('attendance');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveDate, setLeaveDate] = useState(new Date().toISOString().slice(0, 10));
  const [evidenceDraft, setEvidenceDraft] = useState<Record<string, { writtenReport: string; orderId: string; callRecordId: string; conversationRef: string }>>({});
  const [callForm, setCallForm] = useState({ customerName: '', customerPhone: '', outcome: 'answered', durationSeconds: 60, notes: '' });

  const authHeaders = useCallback(async (extra?: Record<string, string>) => {
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(extra || {}),
    };
  }, [token]);

  const loadWorkspace = useCallback(async () => {
    if (!token) return;
    try {
      const h = { Authorization: `Bearer ${token}` };
      const [meRes, tRes, cRes] = await Promise.all([
        fetch('/api/employee/me', { headers: h, cache: 'no-store' }),
        fetch('/api/business/tasks', { headers: h, cache: 'no-store' }),
        fetch('/api/business/calls', { headers: h, cache: 'no-store' }),
      ]);
      if (meRes.status === 401) {
        setToken(null);
        setEmployee(null);
        return;
      }
      const me = await meRes.json().catch(() => ({}));
      const t = await tRes.json().catch(() => ({}));
      const c = await cRes.json().catch(() => ({}));
      setEmployee(me.employee || null);
      setShift(me.shift || null);
      setTodayAtt(me.todayAttendance || null);
      setPbx(me.pbx || null);
      setTasks(t.tasks || []);
      setCalls(c.calls || []);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    document.title = 'DSLink Employee Workspace';
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow, noarchive';
  }, []);

  useEffect(() => {
    if (token) loadWorkspace();
  }, [token, loadWorkspace]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch('/api/employee/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Sign in failed.');
      setToken(json.accessToken);
      setEmployee(json.employee);
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials.');
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/employee/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    }
    setToken(null);
    setEmployee(null);
  };

  const runAttAction = async (action: string, extra?: Record<string, any>) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/business/attendance/action', {
        method: 'POST',
        headers: await authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action, ...(extra || {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Action failed.');
      setNotice(`Attendance updated: ${json.record.status}`);
      await loadWorkspace();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const submitEvidence = async (taskId: string) => {
    const draft = evidenceDraft[taskId] || { writtenReport: '', orderId: '', callRecordId: '', conversationRef: '' };
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/business/tasks/${taskId}/submit-evidence`, {
        method: 'POST',
        headers: await authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(draft),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Submission failed.');
      setNotice(`Evidence submitted for ${taskId} — Status: ${json.task.status}`);
      await loadWorkspace();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const recordCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/business/calls/log', {
        method: 'POST',
        headers: await authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(callForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Call log failed.');
      setCallForm({ customerName: '', customerPhone: '', outcome: 'answered', durationSeconds: 60, notes: '' });
      setNotice(`Call recorded: ${json.call.id}`);
      await loadWorkspace();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  if (!token || !employee) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#070b12] flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className={`${cardCls} w-full max-w-sm p-6 space-y-4`}>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-xs">DS</div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 dark:text-white">DSLink Employee Portal</h1>
              <p className="text-[11px] text-slate-500">Sales &amp; Support Team Sign-In</p>
            </div>
          </div>
          {error ? <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
          <input required type="email" placeholder="Employee Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          <input required type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          <button type="submit" className={`${primaryBtnCls} w-full`}>Sign In to Workspace</button>
          <p className="text-[11px] text-center text-slate-500">Accounts are provisioned by the DSLink Owner in Admin → Team &amp; Attendance.</p>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#070b12] text-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold">{employee.name} <span className="font-mono text-[11px] text-sky-600">Seat #{employee.seatNumber}</span></div>
          <div className="text-[11px] text-slate-500">{employee.roleTitle} · Today: <strong>{todayAtt?.status || 'Not Checked In'}</strong></div>
        </div>
        <button type="button" onClick={handleLogout} className={secondaryBtnCls}><LogOut className="h-3.5 w-3.5" /> Sign Out</button>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6 space-y-5">
        {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
        {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div> : null}

        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
          {[
            { id: 'attendance', label: 'Attendance & Leave', icon: Clock },
            { id: 'tasks', label: `My Tasks (${tasks.length})`, icon: ClipboardList },
            { id: 'inbox', label: 'Unified Inbox', icon: MessageSquare },
            { id: 'calling', label: 'Company Calling', icon: Phone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id as any)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${tab === t.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'attendance' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className={`${cardCls} p-5 space-y-3 text-xs`}>
              <h2 className="text-sm font-semibold flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-sky-500" /> Shift Clock-In / Out</h2>
              <p className="text-slate-500">Assigned Shift: <strong>{shift?.name || '—'}</strong> ({shift?.startTime}–{shift?.endTime})</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => runAttAction('check_in')} className={primaryBtnCls}>Check In</button>
                <button type="button" onClick={() => runAttAction('start_working')} className={secondaryBtnCls}>Mark Working</button>
                <button type="button" onClick={() => runAttAction('break_start')} className={secondaryBtnCls}>Start Break</button>
                <button type="button" onClick={() => runAttAction('break_end')} className={secondaryBtnCls}>End Break</button>
                <button type="button" onClick={() => runAttAction('check_out')} className={secondaryBtnCls}>Check Out</button>
              </div>
            </div>
            <div className={`${cardCls} p-5 space-y-3 text-xs`}>
              <h2 className="text-sm font-semibold">Request Leave</h2>
              <input type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className={inputCls} />
              <textarea rows={2} placeholder="Reason for leave..." value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} className={inputCls} />
              <button type="button" onClick={() => runAttAction('request_leave', { date: leaveDate, reason: leaveReason })} className={primaryBtnCls}>Submit Leave Request</button>
            </div>
          </div>
        ) : null}

        {tab === 'tasks' ? (
          <div className="space-y-3">
            {tasks.length === 0 ? (
              <div className={`${cardCls} p-8 text-center text-xs text-slate-500`}>No tasks assigned yet.</div>
            ) : (
              tasks.map((t) => {
                const draft = evidenceDraft[t.id] || { writtenReport: '', orderId: '', callRecordId: '', conversationRef: '' };
                return (
                  <div key={t.id} className={`${cardCls} p-4 text-xs space-y-2.5`}>
                    <div className="flex items-center justify-between gap-2">
                      <div><span className="font-mono text-sky-600 font-bold mr-2">{t.id}</span><strong>{t.title}</strong></div>
                      <span className="font-mono uppercase text-[11px]">{t.status}</span>
                    </div>
                    {t.description ? <p className="text-slate-500">{t.description}</p> : null}
                    {t.aiReview ? <div className="text-indigo-600 dark:text-indigo-300"><strong>AI Supervisor:</strong> {t.aiReview.feedback}</div> : null}
                    {!['approved', 'completed'].includes(t.status) ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                        <input placeholder="Order ID (if applicable)" value={draft.orderId} onChange={(e) => setEvidenceDraft({ ...evidenceDraft, [t.id]: { ...draft, orderId: e.target.value } })} className={inputCls} />
                        <input placeholder="Call Record ID (if applicable)" value={draft.callRecordId} onChange={(e) => setEvidenceDraft({ ...evidenceDraft, [t.id]: { ...draft, callRecordId: e.target.value } })} className={inputCls} />
                        <input placeholder="Conversation Ref (if applicable)" value={draft.conversationRef} onChange={(e) => setEvidenceDraft({ ...evidenceDraft, [t.id]: { ...draft, conversationRef: e.target.value } })} className={inputCls} />
                        <textarea rows={2} placeholder="Written completion report (required, min 10 chars)..." value={draft.writtenReport} onChange={(e) => setEvidenceDraft({ ...evidenceDraft, [t.id]: { ...draft, writtenReport: e.target.value } })} className={`${inputCls} sm:col-span-3`} />
                        <div className="sm:col-span-3 flex justify-end">
                          <button type="button" onClick={() => submitEvidence(t.id)} className={primaryBtnCls}><CheckCircle2 className="h-3.5 w-3.5" /> Submit Work Evidence</button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : null}

        {tab === 'inbox' ? (
          <AdminUnifiedInbox adminEmail={employee.email} customAuthHeader={authHeaders} isEmployee />
        ) : null}

        {tab === 'calling' ? (
          <div className="space-y-4">
            <div className={`${cardCls} p-4 text-xs`}>
              <strong>Official Company PBX Status:</strong> {pbx?.configured ? `Active (${pbx.callerId})` : 'PBX credentials not configured yet. Log manual verified call records below.'}
            </div>
            <form onSubmit={recordCall} className={`${cardCls} p-4 grid grid-cols-1 gap-2 sm:grid-cols-4`}>
              <input required placeholder="Customer Name" value={callForm.customerName} onChange={(e) => setCallForm({ ...callForm, customerName: e.target.value })} className={inputCls} />
              <input required placeholder="Customer Phone" value={callForm.customerPhone} onChange={(e) => setCallForm({ ...callForm, customerPhone: e.target.value })} className={inputCls} />
              <select value={callForm.outcome} onChange={(e) => setCallForm({ ...callForm, outcome: e.target.value })} className={inputCls}>
                <option value="answered">Answered</option>
                <option value="no_answer">No Answer</option>
                <option value="callback_requested">Callback Requested</option>
                <option value="order_confirmed">Order Confirmed</option>
                <option value="complaint">Complaint</option>
              </select>
              <button type="submit" className={primaryBtnCls}>Log Call</button>
              <input placeholder="Call notes..." value={callForm.notes} onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })} className={`${inputCls} sm:col-span-4`} />
            </form>
            <div className={`${cardCls} divide-y divide-slate-100 dark:divide-slate-800 text-xs`}>
              {calls.length === 0 ? <div className="p-6 text-center text-slate-500">No calls logged yet.</div> : calls.map((c) => (
                <div key={c.id} className="p-3 flex justify-between">
                  <span>{c.customerName} ({c.customerPhone}) — {c.outcome}</span>
                  <span className="font-mono text-slate-400">{c.durationSeconds}s</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};
