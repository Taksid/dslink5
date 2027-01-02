import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserX,
  Webhook,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';
import { NAMED_AI_TEAM_BY_ID, type NamedAIAgentId } from '../lib/aiOpsTypes';

interface WhatsAppTemplate {
  id: string;
  name: string;
  category: 'welcome' | 'quote' | 'order_confirmation' | 'payment_instructions' | 'tracking' | 'warranty' | 'away' | 'follow_up';
  language: 'bn' | 'en';
  body: string;
  enabled: boolean;
  updatedAt?: string;
}

interface WhatsAppSettings {
  aiAutoReplyEnabled: boolean;
  aiOrderCollectionEnabled: boolean;
  businessHoursEnabled: boolean;
  timezone: string;
  openHour: string;
  closeHour: string;
  activeDays: number[];
  welcomeMessageBn: string;
  welcomeMessageEn: string;
  awayMessageBn: string;
  awayMessageEn: string;
  followUpEnabled: boolean;
  followUpAfterHours: number;
  maxFollowUpsPerOrder: number;
  defaultAgentId: NamedAIAgentId;
  transparentAiDisclosure: boolean;
  templates: WhatsAppTemplate[];
}

interface OptOutEntry {
  phone: string;
  reason: string;
  addedAt: string;
  addedBy: string;
}

interface FollowUpRun {
  id: string;
  at: string;
  eligibleOrders: number;
  skippedOptOuts: number;
  actor: string;
  summary: string;
}

interface AdminWhatsAppControlCenterProps {
  adminEmail: string;
  onOpenAiOps?: () => void;
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const AdminWhatsAppControlCenter: React.FC<AdminWhatsAppControlCenterProps> = ({
  adminEmail,
  onOpenAiOps,
}) => {
  const [tab, setTab] = useState<'overview' | 'templates' | 'opt-outs' | 'ai-tester'>('overview');
  const [settings, setSettings] = useState<WhatsAppSettings | null>(null);
  const [optOuts, setOptOuts] = useState<OptOutEntry[]>([]);
  const [followUpRuns, setFollowUpRuns] = useState<FollowUpRun[]>([]);
  const [webhooks, setWebhooks] = useState<Record<string, string>>({});
  const [waCloudStatus, setWaCloudStatus] = useState<{ configured: boolean; label: string; missing: string[] }>({
    configured: false,
    label: 'Checking…',
    missing: [],
  });
  const [waQrStatus, setWaQrStatus] = useState<{ configured: boolean; label: string }>({
    configured: false,
    label: 'Checking…',
  });
  const [fbStatus, setFbStatus] = useState<{ configured: boolean; label: string; missing: string[] }>({
    configured: false,
    label: 'Checking…',
    missing: [],
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Opt-out form
  const [newOptPhone, setNewOptPhone] = useState('');
  const [newOptReason, setNewOptReason] = useState('');

  // Template creator
  const [newTpl, setNewTpl] = useState({
    name: '',
    category: 'quote' as WhatsAppTemplate['category'],
    language: 'bn' as 'bn' | 'en',
    body: '',
  });

  // Live AI tester state
  const [chatAgent, setChatAgent] = useState<'auto' | NamedAIAgentId>('auto');
  const [chatInput, setChatInput] = useState('Starlink Mini এর দাম কত এবং স্টক আছে কি?');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string; meta?: string }>
  >([]);

  const loadAll = useCallback(async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const [sRes, oRes, iRes] = await Promise.all([
        fetch('/api/admin/automation/whatsapp/settings', { headers, cache: 'no-store' }),
        fetch('/api/admin/automation/whatsapp/opt-outs', { headers, cache: 'no-store' }),
        fetch('/api/admin/automation/integrations', { headers, cache: 'no-store' }),
      ]);
      const sData = await sRes.json().catch(() => ({}));
      const oData = await oRes.json().catch(() => ({}));
      const iData = await iRes.json().catch(() => ({}));

      if (sRes.ok && sData?.success) {
        setSettings(sData.settings);
        setFollowUpRuns(sData.followUpRuns || []);
      }
      if (oRes.ok && oData?.success) {
        setOptOuts(oData.optOuts || []);
      }
      if (iRes.ok && iData?.success) {
        setWebhooks(iData.webhooks || {});
        const list = Array.isArray(iData.integrations) ? iData.integrations : [];
        const cloud = list.find((x: any) => x.id === 'whatsapp-cloud');
        const qr = list.find((x: any) => x.id === 'whatsapp-qr');
        const fb = list.find((x: any) => x.id === 'facebook-messenger');
        if (cloud) setWaCloudStatus({ configured: cloud.configured, label: cloud.statusLabel, missing: cloud.missingEnvVars || [] });
        if (qr) setWaQrStatus({ configured: qr.configured, label: qr.statusLabel });
        if (fb) setFbStatus({ configured: fb.configured, label: fb.statusLabel, missing: fb.missingEnvVars || [] });
      }
    } catch {
      setError('Could not load WhatsApp automation settings.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedUrl(id);
    setTimeout(() => setCopiedUrl((p) => (p === id ? null : p)), 1800);
  };

  const saveSettings = async (override?: WhatsAppSettings) => {
    const payload = override || settings;
    if (!payload) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/automation/whatsapp/settings', {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Save failed');
      setSettings(data.settings);
      setNotice('WhatsApp automation settings saved.');
    } catch (err: any) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const verifyCloudApi = async () => {
    setVerifyMsg(null);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/automation/whatsapp/cloud/verify', { method: 'POST', headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Meta Graph verification failed.');
        return;
      }
      setVerifyMsg(`Live Meta verification succeeded: ${data.verifiedName || 'Verified'} (${data.displayPhoneNumber}) · Quality: ${data.qualityRating || 'N/A'}`);
    } catch {
      setError('Network error reaching verification endpoint.');
    }
  };

  const addOptOut = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/automation/whatsapp/opt-outs', {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: newOptPhone, reason: newOptReason || 'Customer requested opt-out' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed');
      setOptOuts(data.optOuts || []);
      setNewOptPhone('');
      setNewOptReason('');
      setNotice('Phone number added to opt-out list.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const removeOptOut = async (phone: string) => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(`/api/admin/automation/whatsapp/opt-outs/${encodeURIComponent(phone)}`, { method: 'DELETE', headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) setOptOuts(data.optOuts || []);
    } catch {
      // ignore
    }
  };

  const runFollowUpSweep = async () => {
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/automation/jobs/run-followups', { method: 'POST', headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Sweep failed');
      setNotice(data.summary);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const sendTestChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg || chatSending) return;
    setError(null);
    setChatSending(true);
    const nextHistory = [...chatMessages, { role: 'user' as const, content: msg }];
    setChatMessages(nextHistory);
    setChatInput('');
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/automation/ai-agent/test-chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: msg,
          agentId: chatAgent === 'auto' ? undefined : chatAgent,
          history: chatMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'AI agent test failed.');
        return;
      }
      setChatMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: data.reply,
          meta: `${data.agent?.name || 'AI'} (${data.agent?.role || ''}) · ${data.provider} / ${data.model}`,
        },
      ]);
    } catch {
      setError('Network error calling live AI agent tester.');
    } finally {
      setChatSending(false);
    }
  };

  const addTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !newTpl.name.trim() || !newTpl.body.trim()) return;
    const next: WhatsAppSettings = {
      ...settings,
      templates: [
        ...settings.templates,
        {
          id: `tpl-${Date.now()}`,
          name: newTpl.name.trim(),
          category: newTpl.category,
          language: newTpl.language,
          body: newTpl.body.trim(),
          enabled: true,
          updatedAt: new Date().toISOString(),
        },
      ],
    };
    setNewTpl({ name: '', category: 'quote', language: 'bn', body: '' });
    await saveSettings(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            WhatsApp &amp; Messenger Automation Center
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Real connection status, webhook callbacks, message templates, opt-out compliance, and live multi-turn AI testing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onOpenAiOps ? (
            <button type="button" onClick={onOpenAiOps} className={secondaryBtnCls}>
              Open Full AI Operations &amp; QR Pairing
            </button>
          ) : null}
          <button type="button" disabled={loading} onClick={loadAll} className={secondaryBtnCls}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'overview', label: 'Connection & Webhooks' },
          { id: 'templates', label: 'Rules & Templates' },
          { id: 'opt-outs', label: `Opt-Outs & Follow-ups (${optOuts.length})` },
          { id: 'ai-tester', label: 'Live AI Agent Tester' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === t.id
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error ? <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div> : null}
      {verifyMsg ? <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">{verifyMsg}</div> : null}

      {/* TAB 1: CONNECTION & WEBHOOKS */}
      {tab === 'overview' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className={`${cardCls} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">WhatsApp Business Cloud API</span>
                {waCloudStatus.configured ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : <ShieldAlert className="h-4 w-4 text-amber-500" />}
              </div>
              <p className={`text-xs font-medium ${waCloudStatus.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                {waCloudStatus.label}
              </p>
              {waCloudStatus.missing.length > 0 ? (
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-words">
                  Missing: {waCloudStatus.missing.join(', ')}
                </p>
              ) : null}
              <button type="button" onClick={verifyCloudApi} className={secondaryBtnCls}>
                Verify Live Meta API
              </button>
            </div>

            <div className={`${cardCls} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">Direct Multi-Device QR</span>
                {waQrStatus.configured ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <MessageSquare className="h-4 w-4 text-slate-400" />}
              </div>
              <p className={`text-xs font-medium ${waQrStatus.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                {waQrStatus.label}
              </p>
              {onOpenAiOps ? (
                <button type="button" onClick={onOpenAiOps} className={secondaryBtnCls}>
                  Scan / Manage QR Devices
                </button>
              ) : null}
            </div>

            <div className={`${cardCls} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">Facebook Messenger API</span>
                {fbStatus.configured ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : <ShieldAlert className="h-4 w-4 text-amber-500" />}
              </div>
              <p className={`text-xs font-medium ${fbStatus.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                {fbStatus.label}
              </p>
              {fbStatus.missing.length > 0 ? (
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-words">
                  Missing: {fbStatus.missing.join(', ')}
                </p>
              ) : null}
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Webhook className="h-4 w-4 text-sky-500" />
              Official Webhook Callback URLs
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All webhooks verify HMAC-SHA256 signatures and verify tokens server-side using timing-safe comparison.
            </p>
            <div className="space-y-2">
              {Object.entries(webhooks).map(([k, url]) => (
                <div key={k} className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{k.replace(/CallbackUrl/i, '')}</div>
                    <div className="truncate font-mono text-xs text-slate-900 dark:text-sky-300">{url}</div>
                  </div>
                  <button type="button" onClick={() => copy(k, url)} className={secondaryBtnCls}>
                    {copiedUrl === k ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedUrl === k ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: RULES & TEMPLATES */}
      {tab === 'templates' && settings ? (
        <div className="space-y-4">
          <div className={`${cardCls} p-5 space-y-4`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Automation Rules &amp; Business Hours</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={settings.aiAutoReplyEnabled} onChange={(e) => setSettings({ ...settings, aiAutoReplyEnabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
                Enable AI Automatic Replies (Bangla &amp; English)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={settings.aiOrderCollectionEnabled} onChange={(e) => setSettings({ ...settings, aiOrderCollectionEnabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
                Allow AI Sales (Sami) to Collect Order Drafts
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={settings.businessHoursEnabled} onChange={(e) => setSettings({ ...settings, businessHoursEnabled: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
                Enforce Office Hours Away Notice ({settings.timezone})
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={settings.transparentAiDisclosure} onChange={(e) => setSettings({ ...settings, transparentAiDisclosure: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
                Always disclose AI identity when asked
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Open Hour</label>
                <input type="time" value={settings.openHour} onChange={(e) => setSettings({ ...settings, openHour: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Close Hour</label>
                <input type="time" value={settings.closeHour} onChange={(e) => setSettings({ ...settings, closeHour: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Follow-up Delay (Hours)</label>
                <input type="number" min="1" max="168" value={settings.followUpAfterHours} onChange={(e) => setSettings({ ...settings, followUpAfterHours: Number(e.target.value) || 12 })} className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Welcome Message (Bangla)</label>
                <textarea rows={2} value={settings.welcomeMessageBn} onChange={(e) => setSettings({ ...settings, welcomeMessageBn: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">Welcome Message (English)</label>
                <textarea rows={2} value={settings.welcomeMessageEn} onChange={(e) => setSettings({ ...settings, welcomeMessageEn: e.target.value })} className={inputCls} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="button" disabled={saving} onClick={() => saveSettings()} className={primaryBtnCls}>
                <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save Rules'}
              </button>
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-4`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Message Templates ({settings.templates.length})</h3>
            <div className="space-y-2.5">
              {settings.templates.map((tpl) => (
                <div key={tpl.id} className="flex flex-col gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">{tpl.name}</span>
                      <span className="text-slate-400">·</span>
                      <span className="capitalize text-slate-500">{tpl.category.replace('_', ' ')}</span>
                      <span className="text-slate-400">·</span>
                      <span className="uppercase font-mono text-[11px] text-slate-500">{tpl.language}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tpl.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => saveSettings({ ...settings, templates: settings.templates.filter((x) => x.id !== tpl.id) })}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 shrink-0"
                    title="Delete template"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={addTemplate} className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input required placeholder="Template name *" value={newTpl.name} onChange={(e) => setNewTpl((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
                <select value={newTpl.category} onChange={(e) => setNewTpl((p) => ({ ...p, category: e.target.value as any }))} className={inputCls}>
                  <option value="welcome">Welcome</option>
                  <option value="quote">Quote</option>
                  <option value="order_confirmation">Order Confirmation</option>
                  <option value="payment_instructions">Payment Instructions</option>
                  <option value="tracking">Tracking</option>
                  <option value="warranty">Warranty</option>
                  <option value="away">Away</option>
                  <option value="follow_up">Follow-up</option>
                </select>
                <select value={newTpl.language} onChange={(e) => setNewTpl((p) => ({ ...p, language: e.target.value as any }))} className={inputCls}>
                  <option value="bn">Bangla</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input required placeholder="Template body (supports {{name}}, {{orderId}}, {{total}}, {{payUrl}}, {{trackingCode}})…" value={newTpl.body} onChange={(e) => setNewTpl((p) => ({ ...p, body: e.target.value }))} className={`${inputCls} flex-1`} />
                <button type="submit" disabled={saving} className={primaryBtnCls}><Plus className="h-3.5 w-3.5" /> Add Template</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* TAB 3: OPT-OUTS & FOLLOW-UPS */}
      {tab === 'opt-outs' ? (
        <div className="space-y-4">
          <div className={`${cardCls} p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-sky-500" /> Safe Follow-Up Sweep
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Scans real unpaid orders older than {settings?.followUpAfterHours || 12}h and skips all opted-out phone numbers.
              </p>
            </div>
            <button type="button" onClick={runFollowUpSweep} className={primaryBtnCls}>Run Follow-Up Check</button>
          </div>

          <form onSubmit={addOptOut} className={`${cardCls} p-4 flex flex-col gap-2 sm:flex-row`}>
            <input required placeholder="Phone number to opt out (e.g. 017xxxxxxxx)" value={newOptPhone} onChange={(e) => setNewOptPhone(e.target.value)} className={`${inputCls} flex-1`} />
            <input placeholder="Reason (optional)" value={newOptReason} onChange={(e) => setNewOptReason(e.target.value)} className={`${inputCls} flex-1`} />
            <button type="submit" className={secondaryBtnCls}><UserX className="h-3.5 w-3.5" /> Add Opt-Out</button>
          </form>

          <div className={`${cardCls} p-4 space-y-2`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Opted-Out Numbers ({optOuts.length})</h3>
            {optOuts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No opted-out phone numbers recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {optOuts.map((o) => (
                  <div key={o.phone} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">{o.phone}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-slate-500">{o.reason}</span>
                    </div>
                    <button type="button" onClick={() => removeOptOut(o.phone)} className="text-rose-600 hover:underline">Remove</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {followUpRuns.length > 0 ? (
            <div className={`${cardCls} p-4 space-y-2`}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Follow-Up Runs</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {followUpRuns.map((r) => (
                  <div key={r.id} className="py-2 flex flex-wrap justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-200">{r.summary}</span>
                    <span className="font-mono text-[11px] text-slate-400">{new Date(r.at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 4: LIVE AI AGENT TESTER */}
      {tab === 'ai-tester' ? (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Bot className="h-4 w-4 text-sky-500" />
              Live Multi-Turn AI Agent Console
            </div>
            <div className="flex items-center gap-2">
              <select value={chatAgent} onChange={(e) => setChatAgent(e.target.value as any)} className={`${inputCls} w-auto`}>
                <option value="auto">Auto-Route (Intent Classifier)</option>
                {Object.values(NAMED_AI_TEAM_BY_ID).map((a) => (
                  <option key={a.id} value={a.id}>{a.name} — {a.roleTitleEn}</option>
                ))}
              </select>
              <button type="button" onClick={() => setChatMessages([])} className={secondaryBtnCls}>Clear</button>
            </div>
          </div>

          <div className="min-h-[260px] max-h-[420px] overflow-y-auto space-y-3 p-4 bg-slate-50/60 dark:bg-[#080d16]">
            {chatMessages.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                Send a real Bangla or English customer question to test live responses using DSLink&apos;s real pricing catalog and active server AI provider.
              </p>
            ) : (
              chatMessages.map((m, idx) => (
                <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1623] text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.meta ? <span className="mt-1 font-mono text-[10px] text-slate-400">{m.meta}</span> : null}
                </div>
              ))
            )}
          </div>

          <form onSubmit={sendTestChat} className="flex gap-2 border-t border-slate-100 dark:border-slate-800 p-3">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask in Bangla or English (e.g. Starlink Rental offer details, order price, troubleshooting)…"
              className={`${inputCls} flex-1`}
            />
            <button type="submit" disabled={chatSending} className={primaryBtnCls}>
              <Send className="h-3.5 w-3.5" /> {chatSending ? 'Thinking…' : 'Send'}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
};
