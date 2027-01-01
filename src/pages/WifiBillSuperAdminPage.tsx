import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import {
  getWifiSuperAdminToken,
  setWifiSuperAdminToken,
  useWifiBillWebSocket,
  wifiBillingApi,
} from '../lib/wifiBillingApi';
import {
  formatBdTaka,
  type SaaSSubscriptionInvoice,
  type WifiAuditLog,
  type WifiMerchantPublic,
  type WifiPaymentTransaction,
  type WifiRouterPublic,
  type WifiSupportTicket,
} from '../lib/wifiBillingTypes';
import { testConnection } from '../lib/firebase';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

const AdminSeoPreviewCard = lazy(() =>
  import('../components/AdminSeoPreviewCard').then((m) => ({
    default: m.AdminSeoPreviewCard,
  }))
);

interface WifiBillSuperAdminPageProps {
  onNavigate: (path: string) => void;
  embedded?: boolean;
}

export const WifiBillSuperAdminPage: React.FC<WifiBillSuperAdminPageProps> = ({
  onNavigate,
  embedded = false,
}) => {
  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState(false);
  const [authenticated, setAuthenticated] = useState(Boolean(getWifiSuperAdminToken()));
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [firestoreCheckStatus, setFirestoreCheckStatus] = useState<string | null>(null);

  const [tab, setTab] = useState<'merchants' | 'routers' | 'transactions' | 'invoices' | 'tickets' | 'settings' | 'audit'>('merchants');
  const [overview, setOverview] = useState<{
    summary: any;
    merchants: WifiMerchantPublic[];
    routers: WifiRouterPublic[];
    payments: WifiPaymentTransaction[];
    saasInvoices: SaaSSubscriptionInvoice[];
    tickets: WifiSupportTicket[];
    auditLogs: WifiAuditLog[];
    platformSettings: any;
  } | null>(null);

  const [settingsForm, setSettingsForm] = useState({
    dslinkPayEnabled: true,
    dslinkPayFeePercent: 2,
    defaultTrialMonths: 3,
    seoTitle: '',
    seoDescription: '',
    superAdminContactEmail: '',
    supportWhatsapp: '',
  });
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});

  const loadOverview = useCallback(async () => {
    try {
      const data = await wifiBillingApi.getSuperAdminOverview();
      setOverview(data);
      if (data.platformSettings) setSettingsForm(data.platformSettings);
      setAuthenticated(true);
    } catch (err: any) {
      if (err?.status === 401) {
        setAuthenticated(false);
        setWifiSuperAdminToken(null);
      }
    }
  }, []);

  useEffect(() => {
    wifiBillingApi
      .getAdminAuthStatus()
      .then((res) => setNeedsFirstRunSetup(Boolean(res.needsFirstRunSetup)))
      .catch(() => {});
    if (getWifiSuperAdminToken()) {
      loadOverview();
    }
  }, [loadOverview]);

  useWifiBillWebSocket(getWifiSuperAdminToken(), () => {
    loadOverview();
  });

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      if (needsFirstRunSetup) {
        await wifiBillingApi.claimSuperAdmin(passwordInput);
      } else {
        await wifiBillingApi.loginSuperAdmin(passwordInput);
      }
      setPasswordInput('');
      await loadOverview();
    } catch (err: any) {
      setAuthError(err?.message || 'Super-Admin authentication failed.');
    }
  };

  if (!authenticated || !overview) {
    return (
      <div
        className={
          embedded
            ? 'rounded-xl border border-slate-800 bg-[#04070c] text-slate-100 font-sans py-10 px-4 flex items-center justify-center'
            : 'min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip'
        }
      >
        {!embedded && <SiteHeader sectionLabel="WiFi Super-Admin" onNavigate={onNavigate} />}

        <main className={embedded ? 'w-full flex items-center justify-center' : 'flex-1 flex items-center justify-center p-6'}>
          <form
            onSubmit={handleAuthSubmit}
            className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 space-y-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">DevSpark Soft Super-Admin</h1>
                <p className="text-xs text-slate-400">
                  {needsFirstRunSetup
                    ? 'First-run claim: set your Super-Admin console password'
                    : 'Sign in with Super-Admin credentials'}
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
                {authError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                {needsFirstRunSetup ? 'Create Password (min 8 chars) *' : 'Super-Admin Password *'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-100 text-sm"
              />
            </div>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold cursor-pointer transition-colors"
            >
              {needsFirstRunSetup ? 'Claim Super-Admin Console' : 'Unlock Super-Admin Panel'}
            </button>
          </form>
        </main>

        {!embedded && <Footer />}
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? 'rounded-xl border border-slate-800 bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-hidden'
          : 'min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip'
      }
    >
      {!embedded && <SiteHeader sectionLabel="WiFi Super-Admin" onNavigate={onNavigate} />}

      <div className="bg-[#070b12] border-b border-slate-800 px-4 sm:px-6 py-3">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs font-mono text-cyan-400">
            DevSpark Soft Super-Admin Control Panel
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                const res = await wifiBillingApi.adminRunMaintenance();
                setNotice(
                  `Maintenance completed: ${res.stats.expiredCustomers} expired customers, ${res.stats.terminatedSessions} closed sessions, ${res.stats.graceMerchants} grace, ${res.stats.suspendedMerchants} suspended.`
                );
                await loadOverview();
              }}
              className="min-h-[38px] px-3.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run Expiry Cleanup</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWifiSuperAdminToken(null);
                setAuthenticated(false);
              }}
              className="min-h-[38px] px-3 rounded-lg border border-slate-700 bg-[#0b0f17] text-slate-200 hover:border-cyan-400/60 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-[1400px] w-full mx-auto p-4 sm:p-6 space-y-6">
        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-700 dark:text-emerald-300 flex justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="font-bold cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Merchants', val: overview.summary.totalMerchants, sub: `${overview.summary.trialMerchants} trial · ${overview.summary.activeMerchants} paid` },
            { label: 'Suspended', val: overview.summary.suspendedMerchants, sub: 'Overdue accounts' },
            { label: 'Connected Routers', val: `${overview.summary.onlineRouters}/${overview.summary.totalRouters}`, sub: 'MikroTik & OpenWrt' },
            { label: 'DSLink Pay Gross', val: formatBdTaka(overview.summary.totalDslinkPayGrossBdt), sub: `${overview.summary.totalTransactions} tx total` },
            { label: '2% Gateway Fees', val: formatBdTaka(overview.summary.totalDslinkPayFeesBdt), sub: 'Platform fee ledger' },
            { label: 'SaaS Subscriptions', val: formatBdTaka(overview.summary.totalSaaSSubRevenueBdt), sub: `${overview.summary.openTickets} open tickets` },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-4 space-y-1">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</div>
              <div className="text-xl font-bold font-mono tabular-nums">{k.val}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.sub}</div>
            </div>
          ))}
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          {[
            { id: 'merchants' as const, label: `Merchants (${overview.merchants.length})` },
            { id: 'invoices' as const, label: `SaaS Invoices (${overview.saasInvoices.length})` },
            { id: 'routers' as const, label: `Routers (${overview.routers.length})` },
            { id: 'transactions' as const, label: `Gateway Transactions (${overview.payments.length})` },
            { id: 'tickets' as const, label: `Support Tickets (${overview.tickets.length})` },
            { id: 'settings' as const, label: 'Platform & SEO Settings' },
            { id: 'audit' as const, label: 'Platform Audit Logs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-cyan-400 text-[#04131a]'
                  : 'bg-[#0b0f17] border border-slate-800 text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'merchants' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="py-3 px-4">Business &amp; Subdomain</th>
                  <th className="py-3 px-4">Owner / Contact</th>
                  <th className="py-3 px-4">Plan &amp; Status</th>
                  <th className="py-3 px-4">DSLink Pay</th>
                  <th className="py-3 px-4">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.merchants.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold">{m.businessName}</div>
                      <div className="font-mono text-[11px] text-sky-600 dark:text-sky-400">{m.portalDomain}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{m.ownerName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{m.email} · {m.mobile}</div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div>{m.planId} · <strong>{m.status.toUpperCase()}</strong></div>
                      <div className="text-[11px] text-slate-500">Next renewal: {m.nextRenewalAt.slice(0, 10)}</div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div>Bal: {formatBdTaka(m.dslinkPayBalanceBdt)}</div>
                      <div className="text-[11px] text-slate-500">Fees: {formatBdTaka(m.dslinkPayTotalFeesBdt)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await wifiBillingApi.adminUpdateMerchant(m.id, { status: 'active' });
                            await loadOverview();
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await wifiBillingApi.adminUpdateMerchant(m.id, { extendTrialDays: 30 });
                            await loadOverview();
                          }}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                        >
                          +30d Trial
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await wifiBillingApi.adminUpdateMerchant(m.id, { status: 'suspended' });
                            await loadOverview();
                          }}
                          className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-600 font-semibold cursor-pointer"
                        >
                          Suspend
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'invoices' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] divide-y divide-slate-100 dark:divide-slate-800">
            {overview.saasInvoices.map((inv) => (
              <div key={inv.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold font-mono">{inv.invoiceNumber} — {inv.merchantName}</div>
                  <div className="text-slate-500">
                    {inv.planName} · {formatBdTaka(inv.amountBdt)} · Status: {inv.status.toUpperCase()} {inv.trxId ? `· TrxID: ${inv.trxId}` : ''}
                  </div>
                </div>
                {inv.status !== 'paid' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await wifiBillingApi.adminApproveSaasInvoice(inv.id);
                      setNotice(`Activated subscription invoice ${inv.invoiceNumber}.`);
                      await loadOverview();
                    }}
                    className="min-h-[36px] px-4 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Confirm Payment &amp; Activate Plan
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'routers' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="py-3 px-4">Router</th>
                  <th className="py-3 px-4">Vendor &amp; Host</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Diagnostic</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.routers.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold">{r.name}</td>
                    <td className="py-3 px-4 font-mono">{r.vendor.toUpperCase()} · {r.host}:{r.apiPort}</td>
                    <td className="py-3 px-4 font-mono uppercase">{r.status}</td>
                    <td className="py-3 px-4 text-slate-500">{r.lastError || r.routerIdentity || 'Tested'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'transactions' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="py-3 px-4">TrxID</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Gross</th>
                  <th className="py-3 px-4">2% Fee</th>
                  <th className="py-3 px-4">Merchant Net</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono font-bold">{p.trxId}</td>
                    <td className="py-3 px-4 uppercase">{p.method}</td>
                    <td className="py-3 px-4 font-mono">{formatBdTaka(p.netPayableBdt)}</td>
                    <td className="py-3 px-4 font-mono">{formatBdTaka(p.dslinkPayFeeBdt)}</td>
                    <td className="py-3 px-4 font-mono">{formatBdTaka(p.merchantNetBdt)}</td>
                    <td className="py-3 px-4 font-mono uppercase">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'tickets' && (
          <div className="space-y-4">
            {overview.tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-3 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{t.ticketNumber} · {t.merchantName}: {t.subject}</span>
                  <span className="uppercase font-mono">{t.status}</span>
                </div>
                {t.messages.map((m) => (
                  <div key={m.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900">
                    <strong>{m.senderName}:</strong> {m.text}
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyTexts[t.id] || ''}
                    onChange={(e) => setReplyTexts({ ...replyTexts, [t.id]: e.target.value })}
                    placeholder="Official DevSpark Soft response..."
                    className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = replyTexts[t.id];
                      if (!txt) return;
                      await wifiBillingApi.adminReplyTicket(t.id, txt, 'resolved');
                      setReplyTexts({ ...replyTexts, [t.id]: '' });
                      await loadOverview();
                    }}
                    className="px-4 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Reply &amp; Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await wifiBillingApi.adminUpdateSettings(settingsForm);
                  setNotice('Platform & SEO settings saved.');
                  await loadOverview();
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-6 space-y-4 text-xs"
              >
                <h2 className="text-base font-bold">Platform &amp; SEO Settings</h2>
                <div>
                  <label className="block font-semibold mb-1">SEO Title</label>
                  <input type="text" value={settingsForm.seoTitle} onChange={(e) => setSettingsForm({ ...settingsForm, seoTitle: e.target.value })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Description</label>
                  <textarea rows={2} value={settingsForm.seoDescription} onChange={(e) => setSettingsForm({ ...settingsForm, seoDescription: e.target.value })} className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">DSLink Pay Fee (%)</label>
                    <input type="number" step="0.5" value={settingsForm.dslinkPayFeePercent} onChange={(e) => setSettingsForm({ ...settingsForm, dslinkPayFeePercent: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Default Free Trial (Months)</label>
                    <input type="number" min={1} value={settingsForm.defaultTrialMonths} onChange={(e) => setSettingsForm({ ...settingsForm, defaultTrialMonths: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                  </div>
                </div>
                <button type="submit" className="min-h-[42px] px-5 rounded-lg bg-sky-600 text-white font-bold cursor-pointer">
                  Save Platform Settings
                </button>
              </form>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-6 space-y-4 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Database className="w-4 h-4 text-sky-500" />
                  <span>Cloud &amp; Firestore Connectivity Check</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  Verify client Firebase Firestore security rules &amp; read connectivity for synchronized DSLink collections.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await testConnection();
                      setFirestoreCheckStatus('Firestore connection verified cleanly.');
                    } catch (err: any) {
                      setFirestoreCheckStatus(`Firestore check notice: ${err?.message || 'Checked'}`);
                    }
                  }}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verify Firestore Connection</span>
                </button>
                {firestoreCheckStatus && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 font-mono">{firestoreCheckStatus}</div>
                )}
              </div>
            </div>

            <Suspense
              fallback={
                <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-xs font-mono text-slate-400">
                  Loading SEO &amp; OpenGraph preview card...
                </div>
              }
            >
              <AdminSeoPreviewCard
                defaultRoutePath="/wifibill"
                controlledTitle={settingsForm.seoTitle}
                controlledDescription={settingsForm.seoDescription}
                onTitleChange={(nextTitle) =>
                  setSettingsForm((prev) => ({ ...prev, seoTitle: nextTitle }))
                }
                onDescriptionChange={(nextDescription) =>
                  setSettingsForm((prev) => ({ ...prev, seoDescription: nextDescription }))
                }
              />
            </Suspense>
          </div>
        )}

        {tab === 'audit' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {overview.auditLogs.map((log) => (
              <div key={log.id} className="p-3.5 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{log.action}</span>{' '}
                  <span>— {log.details}</span>
                </div>
                <span className="font-mono text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </main>

      {!embedded && <Footer />}
    </div>
  );
};

export default WifiBillSuperAdminPage;
