import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';

interface Props {
  adminEmail: string;
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

const ALL_PERMS = ['inbox', 'orders', 'payments_view', 'tasks', 'calling', 'satisfaction'];

export const AdminTeamOperations: React.FC<Props> = ({ adminEmail }) => {
  const [tab, setTab] = useState<'employees' | 'shifts' | 'attendance' | 'tasks'>('employees');
  const [employees, setEmployees] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Forms
  const [empForm, setEmpForm] = useState({ name: '', email: '', personalPhoneInternal: '', roleTitle: 'Sales & Support Specialist', password: '', shiftId: 'shift-morning', canCallCustomers: true, permissions: [...ALL_PERMS] });
  const [shiftForm, setShiftForm] = useState({ name: '', kind: 'custom', startTime: '10:00', endTime: '18:00', graceMinutes: 15 });
  const [taskForm, setTaskForm] = useState({ title: '', description: '', type: 'lead_followup', assignedEmployeeId: '', priority: 'medium', deadlineAt: '' });

  const load = useCallback(async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const [eRes, aRes, tRes] = await Promise.all([
        fetch('/api/business/employees', { headers, cache: 'no-store' }),
        fetch('/api/business/attendance', { headers, cache: 'no-store' }),
        fetch('/api/business/tasks', { headers, cache: 'no-store' }),
      ]);
      const e = await eRes.json().catch(() => ({}));
      const a = await aRes.json().catch(() => ({}));
      const t = await tRes.json().catch(() => ({}));
      if (!eRes.ok || !e?.success) throw new Error(e?.error || 'Could not load employees.');
      setEmployees(e.employees || []);
      setShifts(e.shifts || []);
      setAttendance(a.records || []);
      setTasks(t.tasks || []);
      if ((e.employees || []).length > 0 && !taskForm.assignedEmployeeId) {
        setTaskForm((prev) => ({ ...prev, assignedEmployeeId: e.employees[0].id }));
      }
    } catch (err: any) {
      setError(err.message || 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail, taskForm.assignedEmployeeId]);

  useEffect(() => {
    load();
  }, [load]);

  const createEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/employees', { method: 'POST', headers, body: JSON.stringify(empForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not create employee.');
      setNotice(`Employee seat #${json.employee.seatNumber} created for ${json.employee.name}. Share /employee portal URL with them.`);
      setEmpForm({ name: '', email: '', personalPhoneInternal: '', roleTitle: 'Sales & Support Specialist', password: '', shiftId: shifts[0]?.id || 'shift-morning', canCallCustomers: true, permissions: [...ALL_PERMS] });
      await load();
    } catch (err: any) {
      setError(err.message || 'Create failed.');
    }
  };

  const toggleEmployeeActive = async (emp: any) => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/employees/${emp.id}`, { method: 'PUT', headers, body: JSON.stringify({ active: !emp.active }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Update failed.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Update failed.');
    }
  };

  const createShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/shifts', { method: 'POST', headers, body: JSON.stringify(shiftForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not create shift.');
      setShiftForm({ name: '', kind: 'custom', startTime: '10:00', endTime: '18:00', graceMinutes: 15 });
      setNotice(`Shift "${json.shift.name}" added.`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const decideLeave = async (id: string, approve: boolean) => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/attendance/${id}/leave-decision`, { method: 'POST', headers, body: JSON.stringify({ approve }) });
      if (!res.ok) throw new Error('Decision failed.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/tasks', { method: 'POST', headers, body: JSON.stringify(taskForm) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not create task.');
      setTaskForm((prev) => ({ ...prev, title: '', description: '', deadlineAt: '' }));
      setNotice(`Task ${json.task.id} assigned to ${json.task.assignedEmployeeName}.`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const ownerReviewTask = async (id: string, decision: 'approved' | 'changes_requested') => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/tasks/${id}/owner-review`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ decision, note: decision === 'approved' ? 'Approved by Owner' : 'Please provide clearer completion proof.' }),
      });
      if (!res.ok) throw new Error('Review failed.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Review failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Team, Shifts, Attendance &amp; Daily Tasks</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Manage your 3 real human employees (portal login at <code className="font-mono">/employee</code>), real shifts, check-ins, leave approvals, and work evidence.
          </p>
        </div>
        <button type="button" disabled={loading} onClick={load} className={secondaryBtnCls}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div> : null}

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'employees', label: `Employees (${employees.filter((e) => e.active).length}/3)`, icon: Users },
          { id: 'shifts', label: 'Shifts & Holidays', icon: Clock },
          { id: 'attendance', label: 'Attendance & Leave', icon: ShieldCheck },
          { id: 'tasks', label: `Daily Tasks & Evidence (${tasks.length})`, icon: ClipboardList },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === t.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'employees' ? (
        <div className="space-y-4">
          <form onSubmit={createEmployee} className={`${cardCls} p-4 space-y-3`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"><Plus className="h-4 w-4 text-sky-500" /> Add Real Human Employee (Max 3 Active Seats)</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input required placeholder="Full Name" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className={inputCls} />
              <input required type="email" placeholder="Work Login Email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className={inputCls} />
              <input required minLength={8} type="password" placeholder="Initial Password (min 8 chars)" value={empForm.password} onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })} className={inputCls} />
              <input placeholder="Internal Phone (hidden from customers)" value={empForm.personalPhoneInternal} onChange={(e) => setEmpForm({ ...empForm, personalPhoneInternal: e.target.value })} className={inputCls} />
              <input placeholder="Role Title" value={empForm.roleTitle} onChange={(e) => setEmpForm({ ...empForm, roleTitle: e.target.value })} className={inputCls} />
              <select value={empForm.shiftId} onChange={(e) => setEmpForm({ ...empForm, shiftId: e.target.value })} className={inputCls}>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                {ALL_PERMS.map((p) => (
                  <label key={p} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={empForm.permissions.includes(p)}
                      onChange={() => setEmpForm((prev) => ({
                        ...prev,
                        permissions: prev.permissions.includes(p) ? prev.permissions.filter((x) => x !== p) : [...prev.permissions, p],
                      }))}
                    />
                    {p}
                  </label>
                ))}
              </div>
              <button type="submit" className={primaryBtnCls}>Create Employee Account</button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {employees.length === 0 ? (
              <div className={`${cardCls} md:col-span-3 p-8 text-center text-xs text-slate-500`}>No employees created yet. Zero fake accounts are seeded.</div>
            ) : (
              employees.map((e) => (
                <div key={e.id} className={`${cardCls} p-4 space-y-2 text-xs`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Seat #{e.seatNumber} · {e.name}</div>
                      <div className="text-[11px] text-slate-500">{e.email}</div>
                    </div>
                    <span className={`font-semibold ${e.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>{e.active ? e.todayStatus : 'Inactive'}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Shift: {shifts.find((s) => s.id === e.shiftId)?.name || e.shiftId} · Chats: {e.activeChats} · Open Tasks: {e.openTasks}</div>
                  <div className="text-[10px] font-mono text-slate-400">Perms: {(e.permissions || []).join(', ')}</div>
                  <div className="pt-1 flex justify-end">
                    <button type="button" onClick={() => toggleEmployeeActive(e)} className={secondaryBtnCls}>{e.active ? 'Deactivate' : 'Reactivate'}</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'shifts' ? (
        <div className="space-y-4">
          <form onSubmit={createShift} className={`${cardCls} p-4 grid grid-cols-1 gap-3 sm:grid-cols-5`}>
            <input required placeholder="Custom Shift Name" value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} className={inputCls} />
            <input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className={inputCls} />
            <input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className={inputCls} />
            <input type="number" min={0} max={120} placeholder="Grace min" value={shiftForm.graceMinutes} onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: Number(e.target.value) })} className={inputCls} />
            <button type="submit" className={primaryBtnCls}>Add Custom Shift</button>
          </form>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {shifts.map((s) => (
              <div key={s.id} className={`${cardCls} p-4 text-xs space-y-1`}>
                <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                <div className="font-mono text-slate-600 dark:text-slate-300">{s.startTime} – {s.endTime} (Asia/Dhaka)</div>
                <div className="text-[11px] text-slate-500">Grace: {s.graceMinutes}m · Type: {s.kind}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'attendance' ? (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Shift</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Check-In / Out</th>
                  <th className="px-4 py-2.5 text-right">Leave Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {attendance.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No attendance records yet. Employees check in from /employee.</td></tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-mono">{a.date}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{a.employeeName}</td>
                      <td className="px-4 py-3">{a.shiftName}</td>
                      <td className="px-4 py-3 font-semibold">{a.status}{a.leaveReason ? ` — ${a.leaveReason}` : ''}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {a.checkInAt ? new Date(a.checkInAt).toLocaleTimeString() : '—'} / {a.checkOutAt ? new Date(a.checkOutAt).toLocaleTimeString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {a.status === 'Leave Requested' ? (
                          <div className="inline-flex gap-1.5">
                            <button type="button" onClick={() => decideLeave(a.id, true)} className={secondaryBtnCls}>Approve</button>
                            <button type="button" onClick={() => decideLeave(a.id, false)} className={secondaryBtnCls}>Decline</button>
                          </div>
                        ) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'tasks' ? (
        <div className="space-y-4">
          <form onSubmit={createTask} className={`${cardCls} p-4 space-y-3`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Assign Daily Task (Evidence Required)</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input required placeholder="Task Title" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className={`${inputCls} sm:col-span-2`} />
              <select required value={taskForm.assignedEmployeeId} onChange={(e) => setTaskForm({ ...taskForm, assignedEmployeeId: e.target.value })} className={inputCls}>
                <option value="">Select Employee…</option>
                {employees.filter((e) => e.active).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <select value={taskForm.type} onChange={(e) => setTaskForm({ ...taskForm, type: e.target.value })} className={inputCls}>
                <option value="lead_followup">Lead Follow-Up</option>
                <option value="order_confirm">Confirm Order</option>
                <option value="customer_call">Customer Call</option>
                <option value="unpaid_order">Unpaid Order Follow-Up</option>
                <option value="complaint">Resolve Complaint</option>
                <option value="delivery_verify">Verify Delivery</option>
                <option value="record_update">Update Record</option>
              </select>
              <input placeholder="Instructions / details" value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} className={`${inputCls} sm:col-span-2`} />
              <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })} className={inputCls}>
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
              <button type="submit" disabled={!taskForm.assignedEmployeeId} className={primaryBtnCls}>Assign Task</button>
            </div>
          </form>

          <div className="space-y-3">
            {tasks.length === 0 ? (
              <div className={`${cardCls} p-8 text-center text-xs text-slate-500`}>No tasks assigned yet.</div>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className={`${cardCls} p-4 text-xs space-y-2`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400 mr-2">{t.id}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{t.title}</span>
                    </div>
                    <span className="font-mono text-[11px] uppercase text-slate-500">{t.status} · {t.priority}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Assigned to: <strong>{t.assignedEmployeeName}</strong> · Type: {t.type} · Due: {new Date(t.deadlineAt).toLocaleString()}</div>
                  {t.evidence ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-3 space-y-1 text-[11px]">
                      <div><strong>Evidence Report:</strong> {t.evidence.writtenReport}</div>
                      <div className="font-mono text-slate-500">Order: {t.evidence.orderId || '—'} · Call: {t.evidence.callRecordId || '—'} · Chat: {t.evidence.conversationRef || '—'}</div>
                      {t.aiReview ? <div className="text-indigo-700 dark:text-indigo-300"><strong>AI Supervisor Check ({t.aiReview.verdict}):</strong> {t.aiReview.feedback}</div> : null}
                    </div>
                  ) : null}
                  {t.status === 'evidence_submitted' ? (
                    <div className="flex gap-2 justify-end pt-1">
                      <button type="button" onClick={() => ownerReviewTask(t.id, 'changes_requested')} className={secondaryBtnCls}>Request More Proof</button>
                      <button type="button" onClick={() => ownerReviewTask(t.id, 'approved')} className={primaryBtnCls}><CheckCircle2 className="h-3.5 w-3.5" /> Owner Final Approve</button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
