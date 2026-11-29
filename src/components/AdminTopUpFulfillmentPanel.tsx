import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  TOP_UP_PAYMENT_METHOD_IDS,
  TopUpAdminConfig,
  TopUpPaymentMethodId,
  SupportChatThread,
  StarlinkTopUpFulfillmentStatus,
  getStarlinkFulfillmentStatusMeta,
} from '../lib/topUpConfig';

interface MethodDiagnostic {
  id: TopUpPaymentMethodId;
  displayLabel: string;
  enabled: boolean;
  isConfigured: boolean;
  available: boolean;
  configNote: string;
  accountDetails: string;
  instructionsEn: string;
  instructionsBn: string;
}

interface TopUpOrderRow {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string;
  starlinkAccountEmail?: string;
  customerWhatsapp: string;
  starlinkKitNumber?: string;
  kitNumber: string;
  kitOrigin?: 'dslink' | 'external';
  countryCode?: string;
  packageName: string;
  packageVariantLabel?: string;
  billingMode?: 'one_time' | 'monthly';
  currency: 'BDT' | 'USD';
  subtotalAmount: number;
  discountCreditAmount: number;
  serviceFeeAmount?: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  dslinkPayStatus?: string;
  submittedMethod?: string | null;
  submittedTrxId?: string | null;
  starlinkTopUpStatus?: StarlinkTopUpFulfillmentStatus;
  starlinkFulfillmentNotes?: string;
  publicAccessToken?: string;
  createdAt: string;
}

interface PackageItem {
  id: string;
  name: string;
  monthlyFee: number;
  active: boolean;
}

interface AdminTopUpFulfillmentPanelProps {
  adminHeaders: Record<string, string>;
}

export const AdminTopUpFulfillmentPanel: React.FC<AdminTopUpFulfillmentPanelProps> = ({
  adminHeaders,
}) => {
  const [subTab, setSubTab] = useState<'queue' | 'methods' | 'offer' | 'chat'>('queue');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [config, setConfig] = useState<TopUpAdminConfig | null>(null);
  const [methodDiagnostics, setMethodDiagnostics] = useState<MethodDiagnostic[]>([]);
  const [orders, setOrders] = useState<TopUpOrderRow[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [chatThreads, setChatThreads] = useState<SupportChatThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState<string>('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/top-up/overview', {
        headers: adminHeaders,
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setConfig(data.topUpConfig);
        setMethodDiagnostics(data.methodDiagnostics || []);
        setOrders(data.topUpOrders || []);
        setPackages(data.packages || []);
        setChatThreads(data.chatThreads || []);
        if (!selectedThreadId && data.chatThreads?.[0]?.id) {
          setSelectedThreadId(data.chatThreads[0].id);
        }
      } else {
        setFeedback({ type: 'err', msg: data?.error || 'Failed to load Top-Up overview.' });
      }
    } catch {
      setFeedback({ type: 'err', msg: 'Network error loading Top-Up overview.' });
    } finally {
      setLoading(false);
    }
  }, [adminHeaders, selectedThreadId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/top-up/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...adminHeaders },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setConfig(data.topUpConfig);
        setMethodDiagnostics(data.methodDiagnostics || []);
        setFeedback({ type: 'ok', msg: 'Top-Up configuration saved and applied live.' });
      } else {
        setFeedback({ type: 'err', msg: data?.error || 'Failed to save configuration.' });
      }
    } catch {
      setFeedback({ type: 'err', msg: 'Network error saving configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleFulfillmentTransition = async (
    invoiceId: string,
    status: StarlinkTopUpFulfillmentStatus
  ) => {
    setUpdatingOrderId(invoiceId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/top-up/fulfillment/${encodeURIComponent(invoiceId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminHeaders },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setFeedback({
          type: 'ok',
          msg: `Updated Starlink fulfillment status to "${status}".`,
        });
        await loadOverview();
      } else {
        setFeedback({ type: 'err', msg: data?.error || 'Failed to update fulfillment status.' });
      }
    } catch {
      setFeedback({ type: 'err', msg: 'Network error updating fulfillment status.' });
    } finally {
      setUpdatingOrderId('');
    }
  };

  const handleSendChatReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !replyText.trim()) return;
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/support-chat/threads/${encodeURIComponent(selectedThreadId)}/reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...adminHeaders },
          body: JSON.stringify({ text: replyText.trim() }),
        }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        setReplyText('');
        await loadOverview();
      } else {
        setFeedback({ type: 'err', msg: data?.error || 'Failed to send chat reply.' });
      }
    } catch {
      setFeedback({ type: 'err', msg: 'Network error sending chat reply.' });
    }
  };

  const activeThread = chatThreads.find((t) => t.id === selectedThreadId) || chatThreads[0] || null;

  return (
    <div className="space-y-6 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Zap className="h-5 w-5 text-cyan-400" />
            Starlink Top-Up Fulfillment, Payment Methods & 15-Min Support Chat
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track DSLink payment verification independently from Starlink top-up fulfillment (Queued → Processing → Completed), configure methods & 10% offer rules, and reply to customer chat.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'queue', label: `Fulfillment Queue (${orders.length})`, icon: ShieldCheck },
          { id: 'methods', label: 'Payment Methods', icon: Settings },
          { id: 'offer', label: '10% Offer & Monthly Rules', icon: CheckCircle2 },
          { id: 'chat', label: `Customer Chat (${chatThreads.length})`, icon: MessageCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as any)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-cyan-400 text-slate-950'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-red-500/40 bg-red-950/40 text-red-200'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* TAB 1: Fulfillment Queue */}
      {subTab === 'queue' && (
        <div className="rounded-xl border border-slate-800 bg-[#0b111c] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Order / Invoice</th>
                  <th className="px-4 py-3">Customer & Kit</th>
                  <th className="px-4 py-3">Package & Total</th>
                  <th className="px-4 py-3">DSLink Payment</th>
                  <th className="px-4 py-3">Starlink Fulfillment</th>
                  <th className="px-4 py-3 text-right">Queue Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No Starlink Top-Up orders yet. Orders created from /top-up-starlink will appear here.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => {
                    const fulMeta = getStarlinkFulfillmentStatusMeta(
                      ord.starlinkTopUpStatus || 'awaiting_payment'
                    );
                    const isPaid = ord.status === 'paid';
                    return (
                      <tr key={ord.id} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono font-bold text-cyan-300">{ord.invoiceNumber}</div>
                          <div className="text-[11px] text-slate-400">
                            {ord.billingMode === 'monthly' ? 'Monthly (29th)' : 'One-Time'} ·{' '}
                            {ord.kitOrigin === 'external' ? 'External Kit' : 'DSLink Kit'}
                          </div>
                          <a
                            href={`/invoice/${encodeURIComponent(ord.id)}${
                              ord.publicAccessToken
                                ? `?token=${encodeURIComponent(ord.publicAccessToken)}`
                                : ''
                            }`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-block text-[11px] underline text-slate-300 hover:text-cyan-300"
                          >
                            Open Invoice
                          </a>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold text-white">{ord.customerName}</div>
                          <div className="text-[11px] text-slate-400">
                            Starlink: {ord.starlinkAccountEmail || ord.customerEmail}
                          </div>
                          <div className="font-mono text-[11px] text-slate-300">
                            Kit: {ord.starlinkKitNumber || ord.kitNumber} ({ord.countryCode || 'BD'})
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top tabular-nums">
                          <div className="font-semibold text-white">{ord.packageName}</div>
                          <div className="font-mono text-cyan-300 font-bold">
                            {ord.currency} {ord.totalAmount.toLocaleString()}
                          </div>
                          {ord.discountCreditAmount > 0 && (
                            <div className="text-[11px] text-emerald-300">
                              10% Off: -{ord.discountCreditAmount}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${
                              isPaid
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : ord.status === 'under_review'
                                ? 'bg-blue-500/20 text-blue-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {isPaid
                              ? 'Verified / Paid'
                              : ord.status === 'under_review'
                              ? 'Under Review'
                              : 'Pending Payment'}
                          </span>
                          {ord.submittedTrxId && (
                            <div className="mt-1 font-mono text-[11px] text-slate-300">
                              TrxID: {ord.submittedTrxId}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${
                              ord.starlinkTopUpStatus === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : ord.starlinkTopUpStatus === 'processing'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : ord.starlinkTopUpStatus === 'queued'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {fulMeta.labelEn}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          {!isPaid ? (
                            <span className="text-[11px] text-slate-500">
                              Verify payment first
                            </span>
                          ) : (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {(['queued', 'processing', 'completed'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={
                                    updatingOrderId === ord.id || ord.starlinkTopUpStatus === st
                                  }
                                  onClick={() => handleFulfillmentTransition(ord.id, st)}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer transition ${
                                    ord.starlinkTopUpStatus === st
                                      ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                                      : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Payment Methods Configuration */}
      {subTab === 'methods' && config && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {TOP_UP_PAYMENT_METHOD_IDS.map((id) => {
              const method = config.paymentMethods[id];
              const diag = methodDiagnostics.find((d) => d.id === id);
              return (
                <div
                  key={id}
                  className="rounded-xl border border-slate-800 bg-[#0b111c] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{method.displayLabel}</div>
                      <div className="text-[11px] mt-0.5">
                        {diag?.isConfigured ? (
                          <span className="text-emerald-300 font-medium">● Live & Configured</span>
                        ) : (
                          <span className="text-amber-300 font-medium">
                            ● Needs Configuration: {diag?.configNote}
                          </span>
                        )}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={method.enabled}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            paymentMethods: {
                              ...config.paymentMethods,
                              [id]: { ...method, enabled: e.target.checked },
                            },
                          })
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                      Enabled
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Account / Merchant Details
                    </label>
                    <input
                      type="text"
                      value={method.accountDetails}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          paymentMethods: {
                            ...config.paymentMethods,
                            [id]: { ...method, accountDetails: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Customer Instructions (Bangla)
                    </label>
                    <textarea
                      rows={2}
                      value={method.instructionsBn}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          paymentMethods: {
                            ...config.paymentMethods,
                            [id]: { ...method, instructionsBn: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Payment Method Settings'}
          </button>
        </div>
      )}

      {/* TAB 3: 10% Offer & Future Monthly Rules */}
      {subTab === 'offer' && config && (
        <div className="rounded-xl border border-slate-800 bg-[#0b111c] p-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.tenPercentOfferEnabled}
                onChange={(e) =>
                  setConfig({ ...config, tenPercentOfferEnabled: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-cyan-400"
              />
              <div>
                <div className="text-sm font-bold text-white">Enable 10% Top-Up Offer</div>
                <div className="text-xs text-slate-400">
                  Server automatically applies 10% off eligible Starlink packages on /top-up-starlink.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={config.applyTenPercentToFutureMonthly}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    applyTenPercentToFutureMonthly: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-cyan-400"
              />
              <div>
                <div className="text-sm font-bold text-white">
                  Apply 10% Offer to Future Monthly Invoices
                </div>
                <div className="text-xs text-slate-400">
                  When OFF, only the initial top-up receives 10% off and later 29th monthly invoices bill at regular catalog rate.
                </div>
              </div>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Separate Service Fee (BDT)
              </label>
              <input
                type="number"
                min={0}
                value={config.serviceFeeBdt}
                onChange={(e) =>
                  setConfig({ ...config, serviceFeeBdt: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Separate Service Fee (USD)
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={config.serviceFeeUsd}
                onChange={(e) =>
                  setConfig({ ...config, serviceFeeUsd: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-200 mb-2">
              Packages Eligible for 10% Top-Up Discount
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {packages.map((pkg) => {
                const checked = config.eligiblePackageIds.includes(pkg.id);
                return (
                  <label
                    key={pkg.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? Array.from(new Set([...config.eligiblePackageIds, pkg.id]))
                          : config.eligiblePackageIds.filter((id) => id !== pkg.id);
                        setConfig({ ...config, eligiblePackageIds: next });
                      }}
                      className="h-4 w-4 accent-cyan-400"
                    />
                    <span>{pkg.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveConfig}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Offer & Billing Rules'}
          </button>
        </div>
      )}

      {/* TAB 4: Support Chat & Hours */}
      {subTab === 'chat' && config && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b111c] p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Clock className="h-4 w-4 text-cyan-400" />
              Support Chat Hours & Away Mode
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.supportChat.forceAway}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supportChat: { ...config.supportChat, forceAway: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-amber-400"
              />
              Force Away Mode (show configured away message immediately)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Open Hour (Asia/Dhaka 0-23)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={config.supportChat.openHourDhaka}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      supportChat: {
                        ...config.supportChat,
                        openHourDhaka: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Close Hour (Asia/Dhaka 1-24)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={config.supportChat.closeHourDhaka}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      supportChat: {
                        ...config.supportChat,
                        closeHourDhaka: Number(e.target.value) || 24,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Away Message (Bangla)
              </label>
              <textarea
                rows={3}
                value={config.supportChat.awayMessageBn}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    supportChat: { ...config.supportChat, awayMessageBn: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveConfig}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Save Chat Settings
            </button>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b111c] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-white">Customer Chat Threads</div>
              <select
                value={selectedThreadId}
                onChange={(e) => setSelectedThreadId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              >
                {chatThreads.length === 0 ? (
                  <option value="">No chat threads yet</option>
                ) : (
                  chatThreads.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.customerName} {t.orderRef ? `(${t.orderRef})` : ''} — {t.messages.length} msgs
                    </option>
                  ))
                )}
              </select>
            </div>

            {activeThread ? (
              <>
                <div className="max-h-64 overflow-y-auto space-y-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3">
                  {activeThread.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg px-3 py-2 text-xs ${
                        m.sender === 'support'
                          ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-100 ml-8'
                          : m.sender === 'system'
                          ? 'bg-slate-900 text-slate-400 italic'
                          : 'bg-slate-800 text-white mr-8'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase opacity-75 mb-0.5">
                        {m.sender}
                      </div>
                      <div>{m.text}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleSendChatReply} className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to customer..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </button>
                </form>
              </>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                Customer support messages sent from /top-up-starlink will appear here.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTopUpFulfillmentPanel;
