import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';
import { formatMoney } from './payAdmin/types';

interface IntegrationRow {
  id: string;
  name: string;
  category: string;
  configured: boolean;
  statusLabel: string;
  missingEnvVars: string[];
  requiredFields: Array<{ envVar: string; set: boolean; purpose: string }>;
  docsUrl: string;
  whereToGet: string;
}

interface AdminApiConfigPanelProps {
  adminEmail: string;
  mode: 'api-config' | 'reports';
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const AdminApiConfigPanel: React.FC<AdminApiConfigPanelProps> = ({ adminEmail, mode }) => {
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      if (mode === 'api-config') {
        const res = await fetch('/api/admin/automation/integrations', { headers, cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not load integrations.');
        setIntegrations(data.integrations || []);
      } else {
        const res = await fetch('/api/admin/automation/reports/summary', { headers, cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not load analytics.');
        setSummary(data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const exportCsv = async () => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch('/api/admin/automation/reports/export', { headers });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dslink-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not export analytics CSV.');
    }
  };

  if (mode === 'reports') {
    const m = summary?.metrics || {};
    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Reports &amp; Business Analytics</h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Live operational metrics aggregated strictly from real DSLink production records.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={exportCsv} className={secondaryBtnCls}><Download className="h-3.5 w-3.5" /> Export CSV</button>
            <button type="button" disabled={loading} onClick={loadData} className={secondaryBtnCls}><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          </div>
        </div>
        {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Verified Revenue', value: formatMoney(m.totalRevenueBdt || 0), sub: `${m.paidCount || 0} paid record(s)` },
            { label: 'Pending Review Value', value: formatMoney(m.pendingValueBdt || 0), sub: `${m.pendingCount || 0} pending record(s)` },
            { label: 'Total Payment Records', value: String(m.totalPaymentRecords || 0), sub: `${m.failedCount || 0} failed / cancelled` },
            { label: 'Connected Integrations', value: `${m.integrationsConfigured || 0} / ${m.integrationsTotal || 0}`, sub: `${m.optOutsCount || 0} opt-out phone(s)` },
          ].map((k) => (
            <div key={k.label} className={`${cardCls} p-4`}>
              <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{k.value}</div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">{k.sub}</div>
            </div>
          ))}
        </div>

        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-900 dark:text-white">
            <BarChart3 className="h-4 w-4 text-sky-500" /> Revenue by Payment Provider
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Provider</th>
                  <th className="px-5 py-2.5 font-medium text-right">Records</th>
                  <th className="px-5 py-2.5 font-medium text-right">Paid Volume (BDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {(summary?.byProvider || []).length === 0 ? (
                  <tr><td colSpan={3} className="px-5 py-8 text-center text-slate-500">No transaction records yet.</td></tr>
                ) : (
                  (summary?.byProvider || []).map((row: any) => (
                    <tr key={row.provider}>
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{row.provider}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{row.count}</td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatMoney(row.volumeBdt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">API &amp; System Configuration</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Live server-side environment verification. Secrets are never exposed to the browser and must be added in server environment settings.
          </p>
        </div>
        <button type="button" disabled={loading} onClick={loadData} className={secondaryBtnCls}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Re-check Status
        </button>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {integrations.map((item) => (
          <div key={item.id} className={`${cardCls} p-4 space-y-3`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.name}</h3>
                </div>
                <p className={`mt-0.5 text-xs font-medium ${item.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {item.statusLabel}
                </p>
              </div>
              {item.configured ? <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" /> : <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />}
            </div>

            {item.requiredFields.length > 0 ? (
              <ul className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs">
                {item.requiredFields.map((f) => (
                  <li key={f.envVar} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <code className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">{f.envVar}</code>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{f.purpose}</p>
                    </div>
                    <span className={`shrink-0 text-[11px] font-medium ${f.set ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {f.set ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Set</span> : 'Missing'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="min-w-0 flex-1">{item.whereToGet}</span>
              <a href={item.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-sky-600 hover:underline dark:text-sky-400 shrink-0">
                Docs <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
