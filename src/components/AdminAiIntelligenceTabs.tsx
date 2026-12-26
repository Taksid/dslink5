import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  Flame,
  RefreshCw,
  Sparkles,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';

interface AdminAiIntelligenceTabsProps {
  mode: 'ai-analytics' | 'crm-leads' | 'ai-learning';
  adminHeaders: () => Record<string, string>;
}

const LEAD_STATUSES = [
  'New Lead',
  'Interested',
  'Qualified',
  'Follow-up Required',
  'Converted',
  'Lost',
];

export const AdminAiIntelligenceTabs: React.FC<AdminAiIntelligenceTabsProps> = ({
  mode,
  adminHeaders,
}) => {
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  // Analytics state
  const [analytics, setAnalytics] = useState<any>(null);
  const [liveThreads, setLiveThreads] = useState<any[]>([]);

  // CRM Leads state
  const [leads, setLeads] = useState<any[]>([]);
  const [leadStatusFilter, setLeadStatusFilter] = useState('ALL');

  // AI Learning / Gaps state
  const [gaps, setGaps] = useState<any[]>([]);
  const [gapDrafts, setGapDrafts] = useState<Record<string, string>>({});

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ai-support/analytics', {
        headers: adminHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) {
          setAnalytics(json.analytics);
          setLiveThreads(json.liveThreads || []);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const loadLeads = async () => {
    setLoading(true);
    try {
      const qs = leadStatusFilter !== 'ALL' ? `?status=${encodeURIComponent(leadStatusFilter)}` : '';
      const res = await fetch(`/api/admin/crm/leads${qs}`, {
        headers: adminHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) setLeads(json.leads || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadGaps = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ai-learning/gaps', {
        headers: adminHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) {
          setGaps(json.gaps || []);
          const init: Record<string, string> = {};
          for (const g of json.gaps || []) {
            init[g.id] = g.suggestedAnswer || '';
          }
          setGapDrafts(init);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setNotice('');
    if (mode === 'ai-analytics') loadAnalytics();
    if (mode === 'crm-leads') loadLeads();
    if (mode === 'ai-learning') loadGaps();
  }, [mode, leadStatusFilter]);

  const handleUpdateLeadStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/admin/crm/leads/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...adminHeaders() },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setNotice(`Lead updated to "${status}".`);
      await loadLeads();
    }
  };

  const handleDeleteLead = async (id: string) => {
    const res = await fetch(`/api/admin/crm/leads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    if (res.ok) {
      setNotice('Lead deleted.');
      await loadLeads();
    }
  };

  const handleExportLeadsCsv = () => {
    const headers = ['ID', 'Name', 'Phone', 'Email', 'Product', 'Qty', 'Location', 'Budget', 'Intent', 'Status', 'CreatedAt'];
    const esc = (v: any) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [headers.join(',')];
    for (const l of leads) {
      rows.push(
        [l.id, l.name, l.phone, l.email, l.interestedProduct, l.quantity, l.deliveryLocation, l.budget, l.purchaseIntent, l.status, l.createdAt]
          .map(esc)
          .join(','),
      );
    }
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dslink-crm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApproveGap = async (gap: any) => {
    const answer = (gapDrafts[gap.id] || '').trim();
    if (!answer) {
      setNotice('Enter a verified answer before approving to the Knowledge Base.');
      return;
    }
    const res = await fetch(`/api/admin/ai-learning/gaps/${encodeURIComponent(gap.id)}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...adminHeaders() },
      body: JSON.stringify({ answer }),
    });
    if (res.ok) {
      setNotice('Approved and added to the Knowledge Base.');
      await loadGaps();
    }
  };

  const handleDismissGap = async (gapId: string) => {
    const res = await fetch(`/api/admin/ai-learning/gaps/${encodeURIComponent(gapId)}/dismiss`, {
      method: 'POST',
      headers: adminHeaders(),
    });
    if (res.ok) {
      setNotice('Gap dismissed.');
      await loadGaps();
    }
  };

  if (mode === 'ai-analytics') {
    const cards = analytics
      ? [
          { label: 'Total Conversations', value: analytics.totalConversations, accent: 'text-white' },
          { label: 'Active Conversations', value: analytics.activeConversations, accent: 'text-cyan-300' },
          { label: 'AI Resolved', value: analytics.aiResolved, accent: 'text-emerald-300' },
          { label: 'Unresolved', value: analytics.unresolved, accent: 'text-amber-300' },
          { label: 'Open Tickets', value: analytics.openTickets, accent: 'text-amber-300' },
          { label: 'Escalated Tickets', value: analytics.escalatedTickets, accent: 'text-rose-300' },
          { label: 'Avg Response Time', value: analytics.avgResponseMs ? `${analytics.avgResponseMs}ms` : '—', accent: 'text-cyan-300' },
          { label: 'Avg First Token', value: analytics.avgFirstTokenMs ? `${analytics.avgFirstTokenMs}ms` : '—', accent: 'text-emerald-300' },
          { label: 'AI Resolution Rate', value: `${analytics.aiResolutionRate}%`, accent: 'text-emerald-300' },
          { label: 'CSAT Rating', value: analytics.csatCount ? `${analytics.csatAverage}/5 (${analytics.csatCount})` : 'No ratings', accent: 'text-yellow-300' },
          { label: 'New / Active Leads', value: analytics.newLeadsCount, accent: 'text-cyan-300' },
          { label: 'Converted Leads', value: analytics.convertedLeadsCount, accent: 'text-emerald-300' },
        ]
      : [];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>AI Support Metrics &amp; Live Conversation Monitor</span>
          </h3>
          <button
            type="button"
            onClick={loadAnalytics}
            className="px-3 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/15 text-xs font-bold text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {cards.map((c) => (
            <div key={c.label} className="rounded-xl border border-white/15 bg-[#0b0b0e] p-3">
              <div className="text-[11px] text-neutral-400">{c.label}</div>
              <div className={`text-lg font-mono font-bold mt-1 tabular-nums ${c.accent}`}>
                {c.value}
              </div>
            </div>
          ))}
        </div>

        {analytics?.agentPerformance?.length > 0 && (
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4 space-y-2">
            <div className="text-xs font-bold text-white">Human Agent Performance</div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-neutral-400 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">Agent</th>
                    <th className="py-2 pr-3">Assigned</th>
                    <th className="py-2 pr-3">Active</th>
                    <th className="py-2 pr-3">Resolved</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.agentPerformance.map((row: any) => (
                    <tr key={row.name} className="border-b border-white/5 text-neutral-200">
                      <td className="py-2 pr-3 font-semibold">{row.name}</td>
                      <td className="py-2 pr-3 font-mono">{row.assigned}</td>
                      <td className="py-2 pr-3 font-mono text-amber-300">{row.active}</td>
                      <td className="py-2 pr-3 font-mono text-emerald-300">{row.resolved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4 space-y-2">
          <div className="text-xs font-bold text-white">Recent Live Website Conversations</div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {liveThreads.map((t) => (
              <div
                key={t.conversationId}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-black/40 border border-white/10 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white">
                    {t.customerName}{' '}
                    <span className="font-mono text-[10px] text-neutral-400">
                      ({t.conversationId})
                    </span>
                  </div>
                  <div className="text-neutral-400 truncate max-w-md">{t.lastMessage || 'No messages yet'}</div>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-neutral-400">{t.messageCount} msgs</span>
                  {t.staffTakeoverActive ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                      Human Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      AI Active
                    </span>
                  )}
                </div>
              </div>
            ))}
            {liveThreads.length === 0 && (
              <p className="text-xs text-neutral-500 py-4 text-center">No active chat conversations yet.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'crm-leads') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-400" />
            <span>Sales CRM Leads ({leads.length})</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={leadStatusFilter}
              onChange={(e) => setLeadStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/15 text-xs text-white"
            >
              <option value="ALL">All Statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportLeadsCsv}
              disabled={leads.length === 0}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs">
            {notice}
          </div>
        )}

        <div className="rounded-xl border border-white/15 bg-[#0b0b0e] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-neutral-400 border-b border-white/15 bg-black/40">
              <tr>
                <th className="py-2.5 px-3">Lead</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">Interest</th>
                <th className="py-2.5 px-3">Intent</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="border-b border-white/5 text-neutral-200">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      {l.name}
                      {l.highIntent && (
                        <span title="High Purchase Intent" className="inline-flex">
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500">{l.id}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px]">
                    <div>{l.phone || '—'}</div>
                    <div className="text-neutral-400">{l.email || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px]">
                    <div className="font-semibold text-cyan-300">
                      {l.interestedProduct} × {l.quantity}
                    </div>
                    <div className="text-neutral-400">
                      {l.deliveryLocation || 'Location TBD'} {l.budget ? `· Budget: ${l.budget}` : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 uppercase text-[10px] font-bold">
                    <span
                      className={
                        l.purchaseIntent === 'high'
                          ? 'text-amber-300'
                          : l.purchaseIntent === 'medium'
                          ? 'text-cyan-300'
                          : 'text-neutral-400'
                      }
                    >
                      {l.purchaseIntent}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      value={l.status}
                      onChange={(e) => handleUpdateLeadStatus(l.id, e.target.value)}
                      className="px-2 py-1 rounded bg-black border border-white/15 text-[11px] text-white"
                    >
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteLead(l.id)}
                      className="p-1.5 rounded bg-white/5 hover:bg-rose-900/60 text-rose-300 cursor-pointer"
                      title="Delete Lead"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-500">
                    Leads captured naturally from AI sales conversations will appear here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>AI Learning &amp; Knowledge Base Gaps</span>
          </h3>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Unanswered questions are queued here for admin review. Nothing enters the Knowledge Base without explicit approval.
          </p>
        </div>
        <button
          type="button"
          onClick={loadGaps}
          className="px-3 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/15 text-xs font-bold text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs">
          {notice}
        </div>
      )}

      <div className="space-y-3">
        {gaps.map((g) => (
          <div
            key={g.id}
            className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">{g.query}</div>
                <div className="text-[11px] text-neutral-400">
                  {g.category} · Asked {g.occurrences}× · Status:{' '}
                  <span className="font-semibold text-amber-300">{g.status}</span>
                </div>
              </div>
              <span className="font-mono text-[10px] text-neutral-500">{g.id}</span>
            </div>
            {g.status === 'open' && (
              <>
                <textarea
                  rows={2}
                  value={gapDrafts[g.id] ?? ''}
                  onChange={(e) =>
                    setGapDrafts((prev) => ({ ...prev, [g.id]: e.target.value }))
                  }
                  placeholder="Write verified answer to promote into Knowledge Base..."
                  className="w-full px-3 py-2 rounded-lg bg-black border border-white/15 text-xs text-white"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleDismissGap(g.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Dismiss</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveGap(g)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve to KB</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
        {gaps.length === 0 && (
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] py-10 text-center text-xs text-neutral-500">
            No knowledge gaps flagged yet. Queries with low RAG confidence appear here automatically.
          </div>
        )}
      </div>
    </div>
  );
};
