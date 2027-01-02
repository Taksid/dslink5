import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';
import { formatMoney } from './payAdmin/types';

interface Props {
  adminEmail: string;
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const AdminOwnerDashboard: React.FC<Props> = ({ adminEmail }) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningPeriod, setRunningPeriod] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch('/api/business/owner-dashboard', { headers, cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not load owner dashboard.');
      setData(json);
    } catch (e: any) {
      setError(e.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  useEffect(() => {
    load();
  }, [load]);

  const runSupervisor = async (period: 'daily' | 'weekly' | 'monthly' | 'audit') => {
    setRunningPeriod(period);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/supervisor/run', {
        method: 'POST',
        headers,
        body: JSON.stringify({ period }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Supervisor run failed.');
      setNotice(`${period.toUpperCase()} AI Supervisor report generated.`);
      await load();
    } catch (e: any) {
      setError(e.message || 'Could not run AI Supervisor.');
    } finally {
      setRunningPeriod(null);
    }
  };

  const downloadBackup = async () => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch('/api/business/backup', { headers });
      if (!res.ok) throw new Error('Backup download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dslink-business-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message || 'Backup export failed.');
    }
  };

  const markNotificationsRead = async () => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      await fetch('/api/business/notifications/read-all', { method: 'POST', headers });
      await load();
    } catch {
      // ignore
    }
  };

  const k = data?.kpis || {};
  const kpiCards = [
    { label: 'Total Verified Sales', value: formatMoney(k.totalSalesBdt || 0), sub: `${k.verifiedPayments || 0} verified payments` },
    { label: 'New Orders (Today)', value: String(k.newOrders || 0), sub: `${k.pendingOrders || 0} pending · ${k.confirmedOrders || 0} confirmed` },
    { label: 'Delivered Orders', value: String(k.deliveredOrders || 0), sub: `Available stock: ${k.availableStock || 0}` },
    { label: 'Pending Payments', value: String(k.pendingPayments || 0), sub: 'Manual verification queue' },
    { label: 'New Leads / Active', value: `${k.newLeads || 0} / ${k.activeCustomers || 0}`, sub: 'Open inquiries / unique customers' },
    { label: 'Conversations (WA / FB / Web)', value: `${k.waConversations || 0} / ${k.fbConversations || 0} / ${k.webConversations || 0}`, sub: 'Live unified inbox threads' },
    { label: 'Employees On Duty / Absent', value: `${k.employeesOnDuty || 0} / ${k.absentEmployees || 0}`, sub: `${k.totalEmployees || 0} / 3 active human seats` },
    { label: 'Tasks (Pend / Done / Late)', value: `${k.pendingTasks || 0} / ${k.completedTasks || 0} / ${k.overdueTasks || 0}`, sub: `${k.customerComplaints || 0} open complaint(s)` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Owner Business Dashboard &amp; AI Supervisor</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Real production metrics only — supervised by your existing DSLink Free AI Agent.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={Boolean(runningPeriod)} onClick={() => runSupervisor('daily')} className={primaryBtnCls}>
            <Sparkles className="h-3.5 w-3.5" /> {runningPeriod === 'daily' ? 'Auditing…' : 'Run Daily AI Audit'}
          </button>
          <button type="button" disabled={Boolean(runningPeriod)} onClick={() => runSupervisor('weekly')} className={secondaryBtnCls}>Weekly Report</button>
          <button type="button" disabled={Boolean(runningPeriod)} onClick={() => runSupervisor('monthly')} className={secondaryBtnCls}>Monthly Report</button>
          <button type="button" onClick={downloadBackup} className={secondaryBtnCls}><Download className="h-3.5 w-3.5" /> Backup JSON</button>
          <button type="button" disabled={loading} onClick={load} className={secondaryBtnCls}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((c) => (
          <div key={c.label} className={`${cardCls} p-4`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">{c.label}</div>
            <div className="mt-1.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">{c.value}</div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{c.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Employee Performance Table */}
        <div className={`${cardCls} xl:col-span-2 overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-sky-500" /> Human Employee Performance (3-Seat Team)
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Seat / Name</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Chats</th>
                  <th className="px-4 py-2.5 text-right">Avg Resp</th>
                  <th className="px-4 py-2.5 text-right">Orders</th>
                  <th className="px-4 py-2.5 text-right">Calls</th>
                  <th className="px-4 py-2.5 text-right">Tasks (Done/Pend)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {(data?.employeePerformance || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No real employees configured yet. Add your 3 team members under Team &amp; Attendance.
                    </td>
                  </tr>
                ) : (
                  (data?.employeePerformance || []).map((e: any) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">#{e.seatNumber} {e.name}</td>
                      <td className="px-4 py-3">
                        <span className={`font-medium ${['Present', 'Working'].includes(e.todayStatus) ? 'text-emerald-600 dark:text-emerald-400' : e.todayStatus === 'Late' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {e.todayStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{e.assignedChats}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{e.avgResponseSec !== null ? `${e.avgResponseSec}s` : '—'}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{e.ordersCreated}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{e.callsLogged}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{e.tasksDone} / {e.tasksPending}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Owner Notifications */}
        <div className={`${cardCls} overflow-hidden flex flex-col`}>
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Bell className="h-4 w-4 text-amber-500" /> Owner Alerts
            </div>
            <button type="button" onClick={markNotificationsRead} className="text-[11px] font-medium text-sky-600 hover:underline dark:text-sky-400">
              Mark all read
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {(data?.notifications || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No owner alerts right now.</div>
            ) : (
              (data?.notifications || []).map((n: any) => (
                <div key={n.id} className={`p-3.5 text-xs ${n.read ? 'opacity-65' : ''}`}>
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    {n.severity === 'urgent' ? <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0" /> : <CheckCircle2 className="h-3.5 w-3.5 text-sky-500 shrink-0" />}
                    <span className="truncate">{n.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">{n.body}</p>
                  <div className="mt-1 font-mono text-[10px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Supervisor Reports & Audit Logs */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-500" /> AI Supervisor Reports
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {(data?.recentReports || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Click &ldquo;Run Daily AI Audit&rdquo; to generate a live report from real records.</div>
            ) : (
              (data?.recentReports || []).map((r: any) => (
                <div key={r.id} className="p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold uppercase text-sky-600 dark:text-sky-400">{r.period} · {r.id}</span>
                    <span className="font-mono text-[10px] text-slate-400">{new Date(r.generatedAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{r.summary}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
            <Activity className="h-4 w-4 text-sky-500" /> Recent Business Audit Log
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {(data?.auditLogs || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No audit entries yet.</div>
            ) : (
              (data?.auditLogs || []).map((l: any) => (
                <div key={l.id} className="px-4 py-2.5 text-xs flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white">{l.action} <span className="font-mono text-[10px] text-slate-400">({l.actorRole})</span></div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{l.detail}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">{new Date(l.at).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
