import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  KeyRound,
  Mail,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../../lib/supabaseBrowser';
import {
  ConfirmActionModal,
  EmptyStateBlock,
  StatusInline,
  formatDateTimeDhaka,
  formatMoney,
  type PayAdminModuleId,
  type PayOpsCustomer,
  type PayOpsMerchant,
  type PayOpsOverviewResponse,
  type PayOpsSystemSettings,
  type ToastItem,
} from './types';

interface PayAdminOpsViewsProps {
  activeModule: PayAdminModuleId;
  adminEmail: string;
  overview: PayOpsOverviewResponse;
  onRefresh: () => Promise<void>;
  onToast: (kind: ToastItem['kind'], message: string) => void;
  onInspectCustomer: (customer: PayOpsCustomer) => void;
  onRetryEmailJob?: (jobId: string) => Promise<void>;
}

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const cardCls =
  'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const PayAdminOpsViews: React.FC<PayAdminOpsViewsProps> = ({
  activeModule,
  adminEmail,
  overview,
  onRefresh,
  onToast,
  onInspectCustomer,
  onRetryEmailJob,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone?: 'danger' | 'primary' | 'success';
    onConfirm: () => Promise<void>;
  } | null>(null);

  // One-time revealed merchant API key modal
  const [revealedKey, setRevealedKey] = useState<{ businessName: string; apiKey: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Merchant creation form
  const [showMerchantForm, setShowMerchantForm] = useState(false);
  const [merchantForm, setMerchantForm] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    phone: '',
    feePercent: String(overview.systemSettings.platformFeePercent ?? 2.5),
    settlementMethod: 'NPSB Bank Transfer',
    settlementAccount: '',
    webhookUrl: '',
  });

  // Agent creation form
  const [showAgentForm, setShowAgentForm] = useState(false);
  const [agentForm, setAgentForm] = useState({
    agentName: '',
    provider: 'bKash' as 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Bank',
    walletNumber: '',
    accountType: 'Agent' as 'Agent' | 'Merchant' | 'Personal',
    dailyLimitBdt: '250000',
    commissionPercent: '1.2',
    notes: '',
  });

  // Deposit creation form
  const [showDepositForm, setShowDepositForm] = useState(false);
  const [depositForm, setDepositForm] = useState({
    merchantOrCustomer: '',
    contact: '',
    provider: 'NPSB Bank Transfer',
    reference: '',
    amountBdt: '',
    note: '',
  });

  // Withdrawal creation form
  const [showWithdrawalForm, setShowWithdrawalForm] = useState(false);
  const [withdrawalForm, setWithdrawalForm] = useState({
    beneficiaryName: '',
    beneficiaryType: 'merchant' as 'merchant' | 'agent' | 'partner',
    provider: 'bKash',
    accountNumber: '',
    amountBdt: '',
    feeBdt: '0',
    note: '',
  });
  const [payoutRefMap, setPayoutRefMap] = useState<Record<string, string>>({});

  // Provider edits
  const [providerDrafts, setProviderDrafts] = useState<
    Record<string, { enabled: boolean; displayLabel: string; accountNumberDisplay: string; feePercent: string; instructions: string }>
  >({});

  // Reports filters
  const [reportRange, setReportRange] = useState<'today' | '7d' | '30d' | 'custom'>('30d');
  const [reportFrom, setReportFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10));
  const [reportTo, setReportTo] = useState(() => new Date().toISOString().slice(0, 10));

  // Notification composer
  const [notifForm, setNotifForm] = useState({
    channel: 'dashboard' as 'dashboard' | 'email',
    recipient: '',
    title: '',
    message: '',
  });

  // Admin add form
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminForm, setAdminForm] = useState({
    email: '',
    displayName: '',
    role: 'operations' as 'superadmin' | 'finance' | 'operations' | 'support',
  });

  // System settings draft
  const [settingsDraft, setSettingsDraft] = useState<PayOpsSystemSettings>(overview.systemSettings);

  // Test data cleanup state
  const [cleanupPreview, setCleanupPreview] = useState<{
    count: number;
    preservedRealCount: number;
    candidates: Array<{ type: string; id: string; label: string; reason: string; amount?: number; status?: string }>;
  } | null>(null);
  const [cleanupConfirmed, setCleanupConfirmed] = useState(false);

  const apiCall = async (url: string, init?: RequestInit) => {
    const headers = await getAdminAuthHeaders(adminEmail.trim(), {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined),
    });
    const res = await fetch(url, { ...init, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data;
  };

  // ================= 4. MERCHANTS =================
  if (activeModule === 'merchants') {
    const q = search.trim().toLowerCase();
    const list = overview.merchants.filter(
      (m) =>
        !q ||
        [m.businessName, m.ownerName, m.email, m.phone, m.id, m.status].join(' ').toLowerCase().includes(q)
    );

    const createMerchant = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('create-merchant');
      try {
        await apiCall('/api/admin/pay-ops/merchants', {
          method: 'POST',
          body: JSON.stringify({
            ...merchantForm,
            feePercent: Number(merchantForm.feePercent) || 0,
          }),
        });
        setShowMerchantForm(false);
        setMerchantForm({
          businessName: '',
          ownerName: '',
          email: '',
          phone: '',
          feePercent: String(overview.systemSettings.platformFeePercent ?? 2.5),
          settlementMethod: 'NPSB Bank Transfer',
          settlementAccount: '',
          webhookUrl: '',
        });
        onToast('success', 'Merchant account registered.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message || 'Could not register merchant.');
      } finally {
        setBusy(null);
      }
    };

    const patchMerchant = async (m: PayOpsMerchant, patch: Record<string, unknown>, label: string) => {
      setBusy(`m-${m.id}`);
      try {
        await apiCall(`/api/admin/pay-ops/merchants/${encodeURIComponent(m.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        onToast('success', label);
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message || 'Could not update merchant.');
      } finally {
        setBusy(null);
      }
    };

    const generateKey = async (m: PayOpsMerchant) => {
      setBusy(`key-${m.id}`);
      try {
        const res = await apiCall(`/api/admin/pay-ops/merchants/${encodeURIComponent(m.id)}/api-key`, {
          method: 'POST',
        });
        setRevealedKey({ businessName: m.businessName, apiKey: res.apiKey });
        onToast('success', 'New API key generated. Copy it now — it will not be shown again.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message || 'Could not generate API key.');
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant name, email, ID…"
              className={`${inputCls} pl-8`}
            />
          </div>
          <button type="button" onClick={() => setShowMerchantForm((v) => !v)} className={primaryBtnCls}>
            <Plus className="h-3.5 w-3.5" />
            {showMerchantForm ? 'Close Form' : 'Add Merchant'}
          </button>
        </div>

        {showMerchantForm ? (
          <form onSubmit={createMerchant} className={`${cardCls} p-5 space-y-4`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Register Merchant Account</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input required placeholder="Business name *" value={merchantForm.businessName} onChange={(e) => setMerchantForm((p) => ({ ...p, businessName: e.target.value }))} className={inputCls} />
              <input placeholder="Owner name" value={merchantForm.ownerName} onChange={(e) => setMerchantForm((p) => ({ ...p, ownerName: e.target.value }))} className={inputCls} />
              <input required type="email" placeholder="Business email *" value={merchantForm.email} onChange={(e) => setMerchantForm((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
              <input placeholder="Phone / WhatsApp" value={merchantForm.phone} onChange={(e) => setMerchantForm((p) => ({ ...p, phone: e.target.value }))} className={inputCls} />
              <input type="number" step="0.1" min="0" max="25" placeholder="Fee %" value={merchantForm.feePercent} onChange={(e) => setMerchantForm((p) => ({ ...p, feePercent: e.target.value }))} className={inputCls} />
              <input placeholder="Settlement method" value={merchantForm.settlementMethod} onChange={(e) => setMerchantForm((p) => ({ ...p, settlementMethod: e.target.value }))} className={inputCls} />
              <input placeholder="Settlement account" value={merchantForm.settlementAccount} onChange={(e) => setMerchantForm((p) => ({ ...p, settlementAccount: e.target.value }))} className={inputCls} />
              <input type="url" placeholder="Webhook URL (https://…)" value={merchantForm.webhookUrl} onChange={(e) => setMerchantForm((p) => ({ ...p, webhookUrl: e.target.value }))} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowMerchantForm(false)} className={secondaryBtnCls}>Cancel</button>
              <button type="submit" disabled={busy === 'create-merchant'} className={primaryBtnCls}>
                {busy === 'create-merchant' ? 'Saving…' : 'Save Merchant'}
              </button>
            </div>
          </form>
        ) : null}

        {list.length === 0 ? (
          <EmptyStateBlock
            icon={<Building2 className="h-5 w-5" />}
            title="No merchants registered yet"
            description="Register external or partner merchants here to manage KYC verification, transaction fees, webhooks, and hashed API keys."
            action={
              <button type="button" onClick={() => setShowMerchantForm(true)} className={primaryBtnCls}>
                <Plus className="h-3.5 w-3.5" /> Register First Merchant
              </button>
            }
          />
        ) : (
          <div className={`${cardCls} overflow-hidden`}>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Merchant</th>
                    <th className="px-4 py-3 font-medium">Status / KYC</th>
                    <th className="px-4 py-3 font-medium text-right">Fee</th>
                    <th className="px-4 py-3 font-medium">Settlement</th>
                    <th className="px-4 py-3 font-medium">API Key</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {list.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{m.businessName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.email} · {m.phone || 'No phone'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <StatusInline status={m.status} />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.kycVerified ? 'KYC Verified' : 'KYC Pending'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {m.feePercent}%
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div>{m.settlementMethod}</div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{m.settlementAccount || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {m.hasApiKey ? m.apiKeyPrefix || 'Active' : 'Not issued'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {m.status !== 'approved' ? (
                            <button type="button" disabled={busy === `m-${m.id}`} onClick={() => patchMerchant(m, { status: 'approved', kycVerified: true }, `${m.businessName} approved.`)} className={secondaryBtnCls}>
                              Approve
                            </button>
                          ) : (
                            <button type="button" disabled={busy === `m-${m.id}`} onClick={() => patchMerchant(m, { status: 'suspended' }, `${m.businessName} suspended.`)} className={secondaryBtnCls}>
                              Suspend
                            </button>
                          )}
                          <button type="button" disabled={busy === `key-${m.id}`} onClick={() => generateKey(m)} className={secondaryBtnCls}>
                            <KeyRound className="h-3 w-3" /> Key
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({
                                title: 'Delete Merchant Account',
                                description: `Permanently delete ${m.businessName}? Any issued API key will stop working immediately.`,
                                confirmLabel: 'Delete',
                                onConfirm: async () => {
                                  await apiCall(`/api/admin/pay-ops/merchants/${encodeURIComponent(m.id)}`, { method: 'DELETE' });
                                  onToast('success', 'Merchant removed.');
                                  await onRefresh();
                                },
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                            title="Delete merchant"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {list.map((m) => (
                <div key={m.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{m.businessName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{m.email}</div>
                    </div>
                    <StatusInline status={m.status} />
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <span>Fee: {m.feePercent}%</span>
                    <span>{m.kycVerified ? 'KYC Verified' : 'KYC Pending'}</span>
                    <span>{m.hasApiKey ? m.apiKeyPrefix : 'No key'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {m.status !== 'approved' ? (
                      <button type="button" onClick={() => patchMerchant(m, { status: 'approved', kycVerified: true }, `${m.businessName} approved.`)} className={secondaryBtnCls}>Approve</button>
                    ) : (
                      <button type="button" onClick={() => patchMerchant(m, { status: 'suspended' }, `${m.businessName} suspended.`)} className={secondaryBtnCls}>Suspend</button>
                    )}
                    <button type="button" onClick={() => generateKey(m)} className={secondaryBtnCls}>Generate Key</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {revealedKey ? (
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1320] p-5 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">API Key Generated — {revealedKey.businessName}</h3>
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                    Copy this key now. For security, only a SHA-256 hash is stored and it cannot be viewed again.
                  </p>
                </div>
                <button type="button" onClick={() => { setRevealedKey(null); setCopiedKey(false); }} className="text-slate-400 hover:text-slate-600">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5">
                <code className="min-w-0 flex-1 break-all font-mono text-xs text-slate-900 dark:text-sky-300">{revealedKey.apiKey}</code>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(revealedKey.apiKey).catch(() => {});
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className={secondaryBtnCls}
                >
                  {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => { setRevealedKey(null); setCopiedKey(false); }} className={primaryBtnCls}>Done</button>
              </div>
            </div>
          </div>
        ) : null}

        <ConfirmActionModal
          open={Boolean(confirmModal)}
          title={confirmModal?.title || ''}
          description={confirmModal?.description || ''}
          confirmLabel={confirmModal?.confirmLabel}
          tone={confirmModal?.tone || 'danger'}
          onCancel={() => setConfirmModal(null)}
          onConfirm={async () => {
            if (!confirmModal) return;
            const fn = confirmModal.onConfirm;
            setConfirmModal(null);
            try { await fn(); } catch (err: any) { onToast('error', err.message); }
          }}
        />
      </div>
    );
  }

  // ================= 5. AGENTS =================
  if (activeModule === 'agents') {
    const createAgent = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('create-agent');
      try {
        await apiCall('/api/admin/pay-ops/agents', {
          method: 'POST',
          body: JSON.stringify({
            ...agentForm,
            dailyLimitBdt: Number(agentForm.dailyLimitBdt) || 250000,
            commissionPercent: Number(agentForm.commissionPercent) || 0,
          }),
        });
        setShowAgentForm(false);
        setAgentForm({ agentName: '', provider: 'bKash', walletNumber: '', accountType: 'Agent', dailyLimitBdt: '250000', commissionPercent: '1.2', notes: '' });
        onToast('success', 'Agent account added.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    const toggleAgentStatus = async (id: string, status: 'active' | 'paused' | 'suspended') => {
      setBusy(`ag-${id}`);
      try {
        await apiCall(`/api/admin/pay-ops/agents/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        onToast('success', `Agent marked ${status}.`);
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="text-xs text-slate-600 dark:text-slate-300">
            Manage authorized bKash, Nagad, Rocket, Upay, and bank collection agent accounts.
          </div>
          <button type="button" onClick={() => setShowAgentForm((v) => !v)} className={primaryBtnCls}>
            <Plus className="h-3.5 w-3.5" /> {showAgentForm ? 'Close Form' : 'Add Agent Account'}
          </button>
        </div>

        {showAgentForm ? (
          <form onSubmit={createAgent} className={`${cardCls} p-5 space-y-4`}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">New Payment Agent</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input required placeholder="Agent label / name *" value={agentForm.agentName} onChange={(e) => setAgentForm((p) => ({ ...p, agentName: e.target.value }))} className={inputCls} />
              <select value={agentForm.provider} onChange={(e) => setAgentForm((p) => ({ ...p, provider: e.target.value as any }))} className={inputCls}>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="Upay">Upay</option>
                <option value="Bank">Bank</option>
              </select>
              <input required placeholder="Wallet / account number *" value={agentForm.walletNumber} onChange={(e) => setAgentForm((p) => ({ ...p, walletNumber: e.target.value }))} className={inputCls} />
              <select value={agentForm.accountType} onChange={(e) => setAgentForm((p) => ({ ...p, accountType: e.target.value as any }))} className={inputCls}>
                <option value="Agent">Agent</option>
                <option value="Merchant">Merchant</option>
                <option value="Personal">Personal</option>
              </select>
              <input type="number" min="0" placeholder="Daily limit (BDT)" value={agentForm.dailyLimitBdt} onChange={(e) => setAgentForm((p) => ({ ...p, dailyLimitBdt: e.target.value }))} className={inputCls} />
              <input type="number" step="0.1" min="0" max="20" placeholder="Commission %" value={agentForm.commissionPercent} onChange={(e) => setAgentForm((p) => ({ ...p, commissionPercent: e.target.value }))} className={inputCls} />
            </div>
            <input placeholder="Operational notes (optional)" value={agentForm.notes} onChange={(e) => setAgentForm((p) => ({ ...p, notes: e.target.value }))} className={inputCls} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAgentForm(false)} className={secondaryBtnCls}>Cancel</button>
              <button type="submit" disabled={busy === 'create-agent'} className={primaryBtnCls}>Save Agent</button>
            </div>
          </form>
        ) : null}

        {overview.agents.length === 0 ? (
          <EmptyStateBlock
            icon={<Smartphone className="h-5 w-5" />}
            title="No agent accounts configured"
            description="Add your bKash, Nagad, Rocket, Upay, or bank collection agents to track limits, commissions, and active status."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {overview.agents.map((a) => (
              <div key={a.id} className={`${cardCls} p-4 space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{a.agentName}</div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{a.provider} · {a.accountType}</div>
                  </div>
                  <StatusInline status={a.status} />
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 font-mono text-xs tabular-nums text-slate-900 dark:text-sky-300">
                  {a.walletNumber}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  <span>Limit: {formatMoney(a.dailyLimitBdt)}/day</span>
                  <span>Comm: {a.commissionPercent}%</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                  <div className="flex gap-1.5">
                    {a.status !== 'active' ? (
                      <button type="button" onClick={() => toggleAgentStatus(a.id, 'active')} className={secondaryBtnCls}>Activate</button>
                    ) : (
                      <button type="button" onClick={() => toggleAgentStatus(a.id, 'paused')} className={secondaryBtnCls}>Pause</button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmModal({
                        title: 'Remove Agent Account',
                        description: `Delete agent account ${a.agentName} (${a.provider} ${a.walletNumber})?`,
                        confirmLabel: 'Remove',
                        onConfirm: async () => {
                          await apiCall(`/api/admin/pay-ops/agents/${encodeURIComponent(a.id)}`, { method: 'DELETE' });
                          onToast('success', 'Agent removed.');
                          await onRefresh();
                        },
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <ConfirmActionModal open={Boolean(confirmModal)} title={confirmModal?.title || ''} description={confirmModal?.description || ''} confirmLabel={confirmModal?.confirmLabel} tone={confirmModal?.tone} onCancel={() => setConfirmModal(null)} onConfirm={async () => { if (!confirmModal) return; const fn = confirmModal.onConfirm; setConfirmModal(null); try { await fn(); } catch (err: any) { onToast('error', err.message); } }} />
      </div>
    );
  }

  // ================= 6. CUSTOMERS =================
  if (activeModule === 'customers') {
    const q = search.trim().toLowerCase();
    const list = overview.customers.filter(
      (c) => !q || [c.name, c.phone, c.email, c.address].join(' ').toLowerCase().includes(q)
    );
    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer name, phone, email…" className={`${inputCls} pl-8`} />
          </div>
          <div className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {list.length} real customer profile(s)
          </div>
        </div>

        {list.length === 0 ? (
          <EmptyStateBlock icon={<Users className="h-5 w-5" />} title="No customer profiles found" description="Customer records are automatically aggregated from real orders and verified payment requests." />
        ) : (
          <div className={`${cardCls} overflow-hidden`}>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Contact</th>
                    <th className="px-4 py-3 font-medium text-right">Txns</th>
                    <th className="px-4 py-3 font-medium text-right">Total Paid</th>
                    <th className="px-4 py-3 font-medium text-right">Pending</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Last Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {list.map((c) => (
                    <tr
                      key={c.key}
                      onClick={() => onInspectCustomer(c)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {[c.phone, c.email].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{c.totalTransactions}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatMoney(c.totalPaidBdt)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {c.pendingAmountBdt > 0 ? formatMoney(c.pendingAmountBdt) : '—'}
                      </td>
                      <td className="px-4 py-3"><StatusInline status={c.status} /></td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDateTimeDhaka(c.lastActivityAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {list.map((c) => (
                <button key={c.key} type="button" onClick={() => onInspectCustomer(c)} className="block w-full p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-900/40">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{c.name}</div>
                    <StatusInline status={c.status} />
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">{[c.phone, c.email].filter(Boolean).join(' · ') || 'No contact'}</div>
                  <div className="mt-2 flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400">Paid: {formatMoney(c.totalPaidBdt)}</span>
                    <span className="text-slate-500">{c.totalTransactions} txns</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ================= 8. DEPOSITS =================
  if (activeModule === 'deposits') {
    const createDeposit = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('create-deposit');
      try {
        await apiCall('/api/admin/pay-ops/deposits', {
          method: 'POST',
          body: JSON.stringify({ ...depositForm, amountBdt: Number(depositForm.amountBdt) }),
        });
        setShowDepositForm(false);
        setDepositForm({ merchantOrCustomer: '', contact: '', provider: 'NPSB Bank Transfer', reference: '', amountBdt: '', note: '' });
        onToast('success', 'Deposit request logged.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Track manual deposit requests. Approval requires explicit funds-received confirmation.
          </p>
          <button type="button" onClick={() => setShowDepositForm((v) => !v)} className={primaryBtnCls}>
            <Plus className="h-3.5 w-3.5" /> {showDepositForm ? 'Close' : 'Record Deposit'}
          </button>
        </div>

        {showDepositForm ? (
          <form onSubmit={createDeposit} className={`${cardCls} p-5 space-y-3`}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input required placeholder="Merchant / Customer name *" value={depositForm.merchantOrCustomer} onChange={(e) => setDepositForm((p) => ({ ...p, merchantOrCustomer: e.target.value }))} className={inputCls} />
              <input placeholder="Contact phone or email" value={depositForm.contact} onChange={(e) => setDepositForm((p) => ({ ...p, contact: e.target.value }))} className={inputCls} />
              <input required placeholder="Provider (bKash, Bank…)" value={depositForm.provider} onChange={(e) => setDepositForm((p) => ({ ...p, provider: e.target.value }))} className={inputCls} />
              <input required placeholder="Bank / TrxID reference *" value={depositForm.reference} onChange={(e) => setDepositForm((p) => ({ ...p, reference: e.target.value }))} className={inputCls} />
              <input required type="number" min="1" placeholder="Amount (BDT) *" value={depositForm.amountBdt} onChange={(e) => setDepositForm((p) => ({ ...p, amountBdt: e.target.value }))} className={inputCls} />
              <input placeholder="Note" value={depositForm.note} onChange={(e) => setDepositForm((p) => ({ ...p, note: e.target.value }))} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowDepositForm(false)} className={secondaryBtnCls}>Cancel</button>
              <button type="submit" disabled={busy === 'create-deposit'} className={primaryBtnCls}>Submit Deposit</button>
            </div>
          </form>
        ) : null}

        {overview.deposits.length === 0 ? (
          <EmptyStateBlock icon={<ArrowDownLeft className="h-5 w-5" />} title="No deposit requests recorded" description="Record inbound settlement or wallet top-up deposits here for dual-check verification." />
        ) : (
          <div className="space-y-3">
            {overview.deposits.map((d) => (
              <div key={d.id} className={`${cardCls} p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between`}>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{d.id}</span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <StatusInline status={d.status} />
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{d.merchantOrCustomer}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {d.provider} · Ref: {d.reference} · {formatDateTimeDhaka(d.createdAt)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">{formatMoney(d.amountBdt)}</span>
                  {d.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            title: 'Confirm Deposit Funds Received',
                            description: `Confirm ${formatMoney(d.amountBdt)} (Ref: ${d.reference}) has cleared in our statement and approve this deposit?`,
                            confirmLabel: 'Confirm & Approve',
                            tone: 'success',
                            onConfirm: async () => {
                              await apiCall(`/api/admin/pay-ops/deposits/${encodeURIComponent(d.id)}/review`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'approve', fundsConfirmed: true }),
                              });
                              onToast('success', 'Deposit approved.');
                              await onRefresh();
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiCall(`/api/admin/pay-ops/deposits/${encodeURIComponent(d.id)}/review`, {
                              method: 'POST',
                              body: JSON.stringify({ action: 'reject', note: 'Reference not matched' }),
                            });
                            onToast('info', 'Deposit rejected.');
                            await onRefresh();
                          } catch (err: any) { onToast('error', err.message); }
                        }}
                        className={secondaryBtnCls}
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
        <ConfirmActionModal open={Boolean(confirmModal)} title={confirmModal?.title || ''} description={confirmModal?.description || ''} confirmLabel={confirmModal?.confirmLabel} tone={confirmModal?.tone} onCancel={() => setConfirmModal(null)} onConfirm={async () => { if (!confirmModal) return; const fn = confirmModal.onConfirm; setConfirmModal(null); try { await fn(); } catch (err: any) { onToast('error', err.message); } }} />
      </div>
    );
  }

  // ================= 9. WITHDRAWALS =================
  if (activeModule === 'withdrawals') {
    const createWithdrawal = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('create-withdrawal');
      try {
        await apiCall('/api/admin/pay-ops/withdrawals', {
          method: 'POST',
          body: JSON.stringify({
            ...withdrawalForm,
            amountBdt: Number(withdrawalForm.amountBdt),
            feeBdt: Number(withdrawalForm.feeBdt) || 0,
          }),
        });
        setShowWithdrawalForm(false);
        setWithdrawalForm({ beneficiaryName: '', beneficiaryType: 'merchant', provider: 'bKash', accountNumber: '', amountBdt: '', feeBdt: '0', note: '' });
        onToast('success', 'Withdrawal request created.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    const updateStatus = async (id: string, status: 'processing' | 'paid' | 'rejected') => {
      const ref = (payoutRefMap[id] || '').trim();
      if (status === 'paid' && !ref) {
        onToast('warning', 'Enter the payout transaction reference before marking as Paid.');
        return;
      }
      setBusy(`wd-${id}`);
      try {
        await apiCall(`/api/admin/pay-ops/withdrawals/${encodeURIComponent(id)}/status`, {
          method: 'POST',
          body: JSON.stringify({ status, payoutReference: ref }),
        });
        onToast('success', `Withdrawal updated to ${status}.`);
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <p className="text-xs text-slate-600 dark:text-slate-300">Process outbound settlements. A disbursement reference is required to mark Paid.</p>
          <button type="button" onClick={() => setShowWithdrawalForm((v) => !v)} className={primaryBtnCls}>
            <Plus className="h-3.5 w-3.5" /> {showWithdrawalForm ? 'Close' : 'New Withdrawal'}
          </button>
        </div>
        {showWithdrawalForm ? (
          <form onSubmit={createWithdrawal} className={`${cardCls} p-5 space-y-3`}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input required placeholder="Beneficiary name *" value={withdrawalForm.beneficiaryName} onChange={(e) => setWithdrawalForm((p) => ({ ...p, beneficiaryName: e.target.value }))} className={inputCls} />
              <select value={withdrawalForm.beneficiaryType} onChange={(e) => setWithdrawalForm((p) => ({ ...p, beneficiaryType: e.target.value as any }))} className={inputCls}>
                <option value="merchant">Merchant</option>
                <option value="agent">Agent</option>
                <option value="partner">Partner</option>
              </select>
              <input required placeholder="Provider (bKash, Bank…)" value={withdrawalForm.provider} onChange={(e) => setWithdrawalForm((p) => ({ ...p, provider: e.target.value }))} className={inputCls} />
              <input required placeholder="Destination account *" value={withdrawalForm.accountNumber} onChange={(e) => setWithdrawalForm((p) => ({ ...p, accountNumber: e.target.value }))} className={inputCls} />
              <input required type="number" min="1" placeholder="Amount (BDT) *" value={withdrawalForm.amountBdt} onChange={(e) => setWithdrawalForm((p) => ({ ...p, amountBdt: e.target.value }))} className={inputCls} />
              <input type="number" min="0" placeholder="Fee (BDT)" value={withdrawalForm.feeBdt} onChange={(e) => setWithdrawalForm((p) => ({ ...p, feeBdt: e.target.value }))} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowWithdrawalForm(false)} className={secondaryBtnCls}>Cancel</button>
              <button type="submit" disabled={busy === 'create-withdrawal'} className={primaryBtnCls}>Create Withdrawal</button>
            </div>
          </form>
        ) : null}

        {overview.withdrawals.length === 0 ? (
          <EmptyStateBlock icon={<ArrowUpRight className="h-5 w-5" />} title="No withdrawal requests" description="Merchant, agent, and partner payout requests will appear here with reference tracking." />
        ) : (
          <div className="space-y-3">
            {overview.withdrawals.map((w) => (
              <div key={w.id} className={`${cardCls} p-4 space-y-3`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{w.id}</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <StatusInline status={w.status} />
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{w.beneficiaryName} ({w.beneficiaryType})</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {w.provider} · {w.accountNumber} · Net {formatMoney(w.netAmountBdt)} (Fee {formatMoney(w.feeBdt)})
                      {w.payoutReference ? ` · Ref: ${w.payoutReference}` : ''}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">{formatMoney(w.amountBdt)}</div>
                </div>
                {w.status === 'pending' || w.status === 'processing' ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      placeholder="Payout TrxID / Bank Ref (required for Paid)…"
                      value={payoutRefMap[w.id] || ''}
                      onChange={(e) => setPayoutRefMap((p) => ({ ...p, [w.id]: e.target.value }))}
                      className={`${inputCls} flex-1`}
                    />
                    <div className="flex gap-2 shrink-0">
                      {w.status === 'pending' ? (
                        <button type="button" onClick={() => updateStatus(w.id, 'processing')} className={secondaryBtnCls}>Mark Processing</button>
                      ) : null}
                      <button type="button" onClick={() => updateStatus(w.id, 'paid')} className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">Confirm Paid</button>
                      <button type="button" onClick={() => updateStatus(w.id, 'rejected')} className={secondaryBtnCls}>Reject</button>
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ================= 10. GATEWAY SETTINGS =================
  if (activeModule === 'gateway-settings') {
    const saveProvider = async (id: string, fallback: typeof overview.providers[number]) => {
      const draft = providerDrafts[id] || {
        enabled: fallback.enabled,
        displayLabel: fallback.displayLabel,
        accountNumberDisplay: fallback.accountNumberDisplay,
        feePercent: String(fallback.feePercent),
        instructions: fallback.instructions,
      };
      setBusy(`prov-${id}`);
      try {
        await apiCall(`/api/admin/pay-ops/providers/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...draft, feePercent: Number(draft.feePercent) || 0 }),
        });
        onToast('success', `${fallback.name} settings saved.`);
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2`}>
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>API secrets are managed strictly via server environment variables and are never exposed or stored in browser forms.</span>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {overview.providers.map((p) => {
            const draft = providerDrafts[p.id] || {
              enabled: p.enabled,
              displayLabel: p.displayLabel,
              accountNumberDisplay: p.accountNumberDisplay,
              feePercent: String(p.feePercent),
              instructions: p.instructions,
            };
            const setField = (k: keyof typeof draft, v: string | boolean) =>
              setProviderDrafts((prev) => ({ ...prev, [p.id]: { ...draft, [k]: v } }));

            return (
              <div key={p.id} className={`${cardCls} p-4 space-y-3`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</h3>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.supportsAutoVerify ? 'Automated verification' : 'Manual statement verification'}
                      {p.envSecretName ? ` · Env: ${p.envConfigured ? 'Configured' : 'Not set'}` : ''}
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={(e) => setField('enabled', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-sky-600"
                    />
                    {draft.enabled ? 'Enabled' : 'Disabled'}
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Display Label</label>
                    <input value={draft.displayLabel} onChange={(e) => setField('displayLabel', e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Fee (%)</label>
                    <input type="number" step="0.1" min="0" max="20" value={draft.feePercent} onChange={(e) => setField('feePercent', e.target.value)} className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Account / Routing Display</label>
                  <input value={draft.accountNumberDisplay} onChange={(e) => setField('accountNumberDisplay', e.target.value)} className={inputCls} placeholder="Shown to customers (optional)" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">Customer Payment Instructions</label>
                  <input value={draft.instructions} onChange={(e) => setField('instructions', e.target.value)} className={inputCls} />
                </div>
                <div className="flex justify-end">
                  <button type="button" disabled={busy === `prov-${p.id}`} onClick={() => saveProvider(p.id, p)} className={secondaryBtnCls}>
                    <Save className="h-3.5 w-3.5" /> {busy === `prov-${p.id}` ? 'Saving…' : 'Save Provider'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ================= 11. API MANAGEMENT =================
  if (activeModule === 'api-management') {
    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4`}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Merchant API Keys & Webhooks</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Keys are stored exclusively as SHA-256 hashes. Issue or rotate keys inside Merchant Management.
          </p>
          {overview.merchants.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">No merchants registered yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Merchant</th>
                    <th className="py-2 pr-4">Key Prefix</th>
                    <th className="py-2 pr-4">Webhook Endpoint</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {overview.merchants.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{m.businessName}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">{m.hasApiKey ? m.apiKeyPrefix : 'Not issued'}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">{m.webhookUrl || '—'}</td>
                      <td className="py-2.5"><StatusInline status={m.hasApiKey ? 'active' : 'pending'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`${cardCls} p-4`}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">API & Integration Logs ({overview.apiLogs.length})</h3>
          {overview.apiLogs.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">No API key or webhook events logged yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {overview.apiLogs.slice(0, 40).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{log.method} {log.endpoint}</span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{log.detail}</span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {log.statusCode} · {formatDateTimeDhaka(log.at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================= 12. COMMISSIONS =================
  if (activeModule === 'commissions') {
    const s = overview.stats;
    const netPlatform = Math.max(0, s.platformRevenueBdt - s.agentCommissionBdt);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Verified Payment Volume', value: formatMoney(s.totalRevenueBdt), sub: `${s.successfulCount} settled transaction(s)` },
            { label: 'Platform Fee Revenue', value: formatMoney(s.platformRevenueBdt), sub: `Rate: ${overview.systemSettings.platformFeePercent}%` },
            { label: 'Agent Commission Pool', value: formatMoney(s.agentCommissionBdt), sub: `Rate: ${overview.systemSettings.agentCommissionPercent}%` },
            { label: 'Net Platform Margin', value: formatMoney(netPlatform), sub: 'After estimated agent payouts' },
          ].map((k) => (
            <div key={k.label} className={`${cardCls} p-4`}>
              <div className="text-xs text-slate-500 dark:text-slate-400">{k.label}</div>
              <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{k.value}</div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{k.sub}</div>
            </div>
          ))}
        </div>

        <div className={`${cardCls} p-4`}>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Percent className="h-4 w-4 text-sky-500" />
            Configured Provider & Merchant Fee Schedules
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Entity / Provider</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4 text-right">Fee / Commission Rate</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overview.providers.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{p.name}</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">Gateway Provider</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{p.feePercent}%</td>
                    <td className="py-2.5"><StatusInline status={p.enabled ? 'active' : 'paused'} /></td>
                  </tr>
                ))}
                {overview.agents.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{a.agentName} ({a.provider})</td>
                    <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">Collection Agent</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{a.commissionPercent}%</td>
                    <td className="py-2.5"><StatusInline status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 13. REPORTS =================
  if (activeModule === 'reports') {
    const now = new Date();
    let fromDate = reportFrom;
    let toDate = reportTo;
    if (reportRange === 'today') {
      fromDate = now.toISOString().slice(0, 10);
      toDate = fromDate;
    } else if (reportRange === '7d') {
      fromDate = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
      toDate = now.toISOString().slice(0, 10);
    } else if (reportRange === '30d') {
      fromDate = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
      toDate = now.toISOString().slice(0, 10);
    }

    const filteredTxns = overview.transactions.filter((t) => {
      const day = (t.createdAt || '').slice(0, 10);
      if (!day) return true;
      return day >= fromDate && day <= toDate;
    });

    const settled = filteredTxns.filter((t) => t.status === 'paid');
    const volume = settled.reduce((a, t) => a + (t.receivedAmount || t.expectedAmount), 0);

    const exportCsv = async () => {
      setBusy('export-csv');
      try {
        const headers = await getAdminAuthHeaders(adminEmail.trim());
        const res = await fetch(
          `/api/admin/pay-ops/reports/export?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`,
          { headers }
        );
        if (!res.ok) throw new Error('Could not export CSV report.');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dslink-pay-report-${fromDate}-to-${toDate}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        onToast('success', 'CSV report downloaded.');
      } catch (err: any) {
        onToast('error', err.message || 'CSV export failed.');
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between`}>
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'today', label: 'Daily (Today)' },
              { id: '7d', label: 'Weekly (7D)' },
              { id: '30d', label: 'Monthly (30D)' },
              { id: 'custom', label: 'Custom Range' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReportRange(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  reportRange === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {reportRange === 'custom' ? (
              <div className="flex items-center gap-2">
                <input type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)} className={`${inputCls} w-auto`} />
                <span className="text-xs text-slate-400">to</span>
                <input type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)} className={`${inputCls} w-auto`} />
              </div>
            ) : null}
          </div>

          <button type="button" disabled={busy === 'export-csv'} onClick={exportCsv} className={primaryBtnCls}>
            <Download className="h-3.5 w-3.5" /> {busy === 'export-csv' ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className={`${cardCls} p-4`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Transactions</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{filteredTxns.length}</div>
          </div>
          <div className={`${cardCls} p-4`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Paid Volume</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatMoney(volume)}</div>
          </div>
          <div className={`${cardCls} p-4`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Settled Count</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{settled.length}</div>
          </div>
          <div className={`${cardCls} p-4`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending / Review</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {filteredTxns.filter((t) => t.status === 'pending' || t.status === 'under_review').length}
            </div>
          </div>
        </div>

        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Invoice / Ref</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredTxns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                      No transactions recorded between {fromDate} and {toDate}.
                    </td>
                  </tr>
                ) : (
                  filteredTxns.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{formatDateTimeDhaka(t.createdAt)}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-900 dark:text-white">{t.invoiceNumber || t.requestRef}</td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200">{t.customerName}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{t.provider}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatMoney(t.receivedAmount || t.expectedAmount, t.currency)}</td>
                      <td className="px-4 py-2.5"><StatusInline status={t.status} /></td>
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

  // ================= 14. NOTIFICATIONS =================
  if (activeModule === 'notifications') {
    const sendNotification = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('send-notif');
      try {
        await apiCall('/api/admin/pay-ops/notifications/send', {
          method: 'POST',
          body: JSON.stringify(notifForm),
        });
        setNotifForm({ channel: 'dashboard', recipient: '', title: '', message: '' });
        onToast('success', notifForm.channel === 'email' ? 'Email notification dispatched.' : 'Dashboard alert posted.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    const markAllRead = async () => {
      try {
        await apiCall('/api/admin/pay-ops/notifications/read-all', { method: 'POST' });
        onToast('success', 'All notifications marked as read.');
        await onRefresh();
      } catch (err: any) { onToast('error', err.message); }
    };

    return (
      <div className="space-y-4">
        <form onSubmit={sendNotification} className={`${cardCls} p-4 space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Send Notification</h3>
            <button type="button" onClick={markAllRead} className={secondaryBtnCls}>Mark all read</button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select value={notifForm.channel} onChange={(e) => setNotifForm((p) => ({ ...p, channel: e.target.value as any }))} className={inputCls}>
              <option value="dashboard">In-Dashboard Notice</option>
              <option value="email">Transactional Email (Resend)</option>
            </select>
            <input required placeholder="Notification title *" value={notifForm.title} onChange={(e) => setNotifForm((p) => ({ ...p, title: e.target.value }))} className={inputCls} />
            <input
              type="email"
              required={notifForm.channel === 'email'}
              disabled={notifForm.channel !== 'email'}
              placeholder={notifForm.channel === 'email' ? 'Recipient email *' : 'Broadcast to admins'}
              value={notifForm.recipient}
              onChange={(e) => setNotifForm((p) => ({ ...p, recipient: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input required placeholder="Message body *" value={notifForm.message} onChange={(e) => setNotifForm((p) => ({ ...p, message: e.target.value }))} className={`${inputCls} flex-1`} />
            <button type="submit" disabled={busy === 'send-notif'} className={primaryBtnCls}>
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={`${cardCls} p-4 space-y-2`}>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Bell className="h-4 w-4 text-sky-500" /> Dashboard Alerts ({overview.notifications.length})
            </div>
            {overview.notifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No dashboard alerts yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overview.notifications.slice(0, 30).map((n) => (
                  <div key={n.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-semibold ${n.read ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-white'}`}>{n.title}</span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">{formatDateTimeDhaka(n.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`${cardCls} p-4 space-y-2`}>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Mail className="h-4 w-4 text-sky-500" /> Outbound Email Jobs ({overview.emailJobs.length})
            </div>
            {overview.emailJobs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No queued email jobs.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overview.emailJobs.slice(0, 25).map((job) => (
                  <div key={job.id} className="flex items-start justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">{job.recipientEmail}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{job.type} · <StatusInline status={job.status} /></div>
                    </div>
                    {job.status !== 'sent' && onRetryEmailJob ? (
                      <button type="button" onClick={() => onRetryEmailJob(job.id)} className={secondaryBtnCls}>
                        <RotateCcw className="h-3 w-3" /> Retry
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ================= 15. ADMIN MANAGEMENT =================
  if (activeModule === 'admins') {
    const addAdmin = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy('add-admin');
      try {
        await apiCall('/api/admin/pay-ops/admins', {
          method: 'POST',
          body: JSON.stringify(adminForm),
        });
        setShowAdminForm(false);
        setAdminForm({ email: '', displayName: '', role: 'operations' });
        onToast('success', 'Administrator account added.');
        await onRefresh();
      } catch (err: any) {
        onToast('error', err.message);
      } finally {
        setBusy(null);
      }
    };

    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <p className="text-xs text-slate-600 dark:text-slate-300">Manage authorized administrators and operational role assignments.</p>
          <button type="button" onClick={() => setShowAdminForm((v) => !v)} className={primaryBtnCls}>
            <Plus className="h-3.5 w-3.5" /> Add Admin
          </button>
        </div>

        {showAdminForm ? (
          <form onSubmit={addAdmin} className={`${cardCls} p-4 grid grid-cols-1 gap-3 sm:grid-cols-4`}>
            <input required type="email" placeholder="Admin email *" value={adminForm.email} onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
            <input placeholder="Display name" value={adminForm.displayName} onChange={(e) => setAdminForm((p) => ({ ...p, displayName: e.target.value }))} className={inputCls} />
            <select value={adminForm.role} onChange={(e) => setAdminForm((p) => ({ ...p, role: e.target.value as any }))} className={inputCls}>
              <option value="superadmin">Super Admin</option>
              <option value="finance">Finance</option>
              <option value="operations">Operations</option>
              <option value="support">Support</option>
            </select>
            <button type="submit" disabled={busy === 'add-admin'} className={primaryBtnCls}>Save Admin</button>
          </form>
        ) : null}

        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Administrator</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overview.adminAccounts.map((a) => (
                  <tr key={a.email}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{a.displayName}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{a.email}</div>
                    </td>
                    <td className="px-4 py-3 capitalize font-medium text-slate-700 dark:text-slate-200">
                      {a.role}{a.isPrimaryOwner ? ' · Owner' : ''}
                    </td>
                    <td className="px-4 py-3"><StatusInline status={a.active ? 'active' : 'suspended'} /></td>
                    <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                      {a.isPrimaryOwner ? 'Protected primary owner' : (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiCall('/api/admin/pay-ops/admins', {
                                method: 'PATCH',
                                body: JSON.stringify({ email: a.email, active: !a.active }),
                              });
                              onToast('success', `${a.email} ${!a.active ? 'activated' : 'suspended'}.`);
                              await onRefresh();
                            } catch (err: any) { onToast('error', err.message); }
                          }}
                          className={secondaryBtnCls}
                        >
                          {a.active ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 16. ACTIVITY LOGS =================
  if (activeModule === 'activity-logs') {
    const q = search.trim().toLowerCase();
    const logs = overview.activityLogs.filter(
      (l) => !q || [l.actor, l.action, l.target, l.detail].join(' ').toLowerCase().includes(q)
    );
    return (
      <div className="space-y-4">
        <div className={`${cardCls} p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter logs by actor, action, target…" className={`${inputCls} pl-8`} />
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500">{logs.length} event(s)</span>
        </div>

        {logs.length === 0 ? (
          <EmptyStateBlock icon={<Activity className="h-5 w-5" />} title="No activity events yet" description="Approvals, rejections, settings updates, merchant changes, and exports are logged automatically." />
        ) : (
          <div className={`${cardCls} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                    <th className="px-4 py-3 font-medium">Actor</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                    <th className="px-4 py-3 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap">{formatDateTimeDhaka(l.at)}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">{l.actor}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-white whitespace-nowrap">{l.action}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{l.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ================= 17. SYSTEM SETTINGS + TEST DATA CLEANUP =================
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save-settings');
    try {
      await apiCall('/api/admin/pay-ops/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsDraft),
      });
      onToast('success', 'System settings updated.');
      await onRefresh();
    } catch (err: any) {
      onToast('error', err.message);
    } finally {
      setBusy(null);
    }
  };

  const scanTestRecords = async () => {
    setBusy('scan-cleanup');
    try {
      const data = await apiCall('/api/admin/pay-ops/cleanup/preview');
      setCleanupPreview({
        count: data.count || 0,
        preservedRealCount: data.preservedRealCount || 0,
        candidates: data.candidates || [],
      });
      setCleanupConfirmed(false);
    } catch (err: any) {
      onToast('error', err.message);
    } finally {
      setBusy(null);
    }
  };

  const executeCleanup = async () => {
    if (!cleanupConfirmed) return;
    setBusy('exec-cleanup');
    try {
      const data = await apiCall('/api/admin/pay-ops/cleanup/execute', {
        method: 'POST',
        body: JSON.stringify({ confirmed: true }),
      });
      onToast('success', data.removedCount > 0 ? `Removed ${data.removedCount} confirmed test record(s) with backup.` : 'No confirmed test records remain.');
      setCleanupPreview(null);
      setCleanupConfirmed(false);
      await onRefresh();
    } catch (err: any) {
      onToast('error', err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={saveSettings} className={`${cardCls} p-5 space-y-4`}>
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Settings className="h-4 w-4 text-sky-500" />
          Branding, Defaults & Security Rules
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Brand Name</label>
            <input value={settingsDraft.brandName} onChange={(e) => setSettingsDraft((p) => ({ ...p, brandName: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Support Email</label>
            <input type="email" value={settingsDraft.supportEmail} onChange={(e) => setSettingsDraft((p) => ({ ...p, supportEmail: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Support Phone</label>
            <input value={settingsDraft.supportPhone} onChange={(e) => setSettingsDraft((p) => ({ ...p, supportPhone: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Platform Fee (%)</label>
            <input type="number" step="0.1" min="0" max="25" value={settingsDraft.platformFeePercent} onChange={(e) => setSettingsDraft((p) => ({ ...p, platformFeePercent: Number(e.target.value) || 0 }))} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Agent Commission (%)</label>
            <input type="number" step="0.1" min="0" max="25" value={settingsDraft.agentCommissionPercent} onChange={(e) => setSettingsDraft((p) => ({ ...p, agentCommissionPercent: Number(e.target.value) || 0 }))} className={inputCls} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-500">Auto-Expire Link (Hours)</label>
            <input type="number" min="1" max="720" value={settingsDraft.autoExpireHours} onChange={(e) => setSettingsDraft((p) => ({ ...p, autoExpireHours: Number(e.target.value) || 72 }))} className={inputCls} />
          </div>
        </div>
        <div className="flex flex-wrap gap-5 pt-1 text-xs text-slate-700 dark:text-slate-200">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={settingsDraft.requireFundsConfirmation} onChange={(e) => setSettingsDraft((p) => ({ ...p, requireFundsConfirmation: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
            Require funds-received confirmation before manual approval
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={settingsDraft.allowResubmitAfterReject} onChange={(e) => setSettingsDraft((p) => ({ ...p, allowResubmitAfterReject: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-sky-600" />
            Allow customer TrxID resubmission after soft rejection
          </label>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={busy === 'save-settings'} className={primaryBtnCls}>
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>
      </form>

      {/* Safe Backup-Protected Test Data Cleanup */}
      <div className={`${cardCls} p-5 space-y-3`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Database className="h-4 w-4 text-amber-500" />
              Production Test-Data Cleanup Utility
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Scans strictly for confirmed test labels, test domains, and dummy test phones. Creates a timestamped backup before removing anything and always preserves genuine production payment records.
            </p>
          </div>
          <button type="button" disabled={busy === 'scan-cleanup'} onClick={scanTestRecords} className={secondaryBtnCls}>
            <RefreshCw className="h-3.5 w-3.5" /> {busy === 'scan-cleanup' ? 'Scanning…' : 'Scan for Test Data'}
          </button>
        </div>

        {cleanupPreview ? (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
              <span className={cleanupPreview.count > 0 ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-emerald-700 dark:text-emerald-400 font-semibold'}>
                Confirmed test records found: {cleanupPreview.count}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Real production payment records protected: {cleanupPreview.preservedRealCount}
              </span>
            </div>

            {cleanupPreview.count === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Database is clean. Zero confirmed test orders or test payment requests remain.
              </div>
            ) : (
              <>
                <ul className="max-h-48 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {cleanupPreview.candidates.map((c) => (
                    <li key={`${c.type}-${c.id}`} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-800 dark:text-slate-200">{c.type} · {c.id} · {c.label}</span>
                      <span className="text-slate-500 text-[11px]">{c.reason}</span>
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={cleanupConfirmed} onChange={(e) => setCleanupConfirmed(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-rose-600" />
                  Create a backup first and permanently remove these confirmed test records
                </label>
                <button type="button" disabled={!cleanupConfirmed || busy === 'exec-cleanup'} onClick={executeCleanup} className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
                  {busy === 'exec-cleanup' ? 'Cleaning…' : 'Back Up & Remove Test Records'}
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
