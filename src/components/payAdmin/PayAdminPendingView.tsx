import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  History,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import type { DSLinkPayRequestAdmin } from '../../lib/dslinkPayConfig';
import {
  ConfirmActionModal,
  EmptyStateBlock,
  StatusInline,
  formatDateTimeDhaka,
  formatMoney,
  type PayOpsTransaction,
} from './types';

export interface UnifiedPendingItem {
  key: string;
  source: 'order_linked' | 'standalone';
  id: string;
  orderId: string;
  requestRef: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  purpose: string;
  provider: string;
  senderBank?: string;
  destinationCountry?: string;
  trxId: string;
  currency: string;
  expectedAmount: number;
  receivedAmount?: number;
  status: string;
  submittedAt?: string;
  createdAt: string;
  proofId?: string;
  note?: string;
  reviewHistory: Array<{
    at: string;
    action: string;
    actor: string;
    reference?: string;
    expectedAmount?: number;
    verifiedAmount?: number;
    note?: string;
  }>;
  rawOrderRequest?: DSLinkPayRequestAdmin;
  rawTransaction?: PayOpsTransaction;
}

interface PayAdminPendingViewProps {
  orderPendingRequests: DSLinkPayRequestAdmin[];
  overviewTransactions: PayOpsTransaction[];
  busyId: string | null;
  loadingProofId: string | null;
  onRefresh: () => void;
  onVerifyOrderLinked: (req: DSLinkPayRequestAdmin, receivedAmount: number) => Promise<void>;
  onRejectOrderLinked: (req: DSLinkPayRequestAdmin, reason: string) => Promise<void>;
  onCancelOrderLinked: (req: DSLinkPayRequestAdmin, reason: string) => Promise<void>;
  onReviewStandalone: (
    item: UnifiedPendingItem,
    action: 'verify' | 'reject' | 'cancel',
    payload: { confirmFundsReceived?: boolean; verifiedAmount?: number; reason?: string }
  ) => Promise<void>;
  onViewProof: (proofId: string) => void;
  onViewInvoice: (item: UnifiedPendingItem) => void;
  onViewCustomer: (item: UnifiedPendingItem) => void;
  onViewDetails: (item: UnifiedPendingItem) => void;
}

export const PayAdminPendingView: React.FC<PayAdminPendingViewProps> = ({
  orderPendingRequests,
  overviewTransactions,
  busyId,
  loadingProofId,
  onRefresh,
  onVerifyOrderLinked,
  onRejectOrderLinked,
  onCancelOrderLinked,
  onReviewStandalone,
  onViewProof,
  onViewInvoice,
  onViewCustomer,
  onViewDetails,
}) => {
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [fundsConfirmedMap, setFundsConfirmedMap] = useState<Record<string, boolean>>({});
  const [receivedMap, setReceivedMap] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [localError, setLocalError] = useState<Record<string, string>>({});
  const [confirmState, setConfirmState] = useState<{
    item: UnifiedPendingItem;
    mode: 'approve_mismatch' | 'cancel';
    receivedAmount?: number;
  } | null>(null);

  const items = useMemo<UnifiedPendingItem[]>(() => {
    const seen = new Set<string>();
    const list: UnifiedPendingItem[] = [];

    for (const r of orderPendingRequests) {
      if (r.status !== 'under_review' && !(r.isDraftOnly && r.status === 'pending')) continue;
      seen.add(r.id);
      list.push({
        key: r.id,
        source: 'order_linked',
        id: r.id,
        orderId: r.orderId || r.draftId || '',
        requestRef: r.requestRef || r.id,
        invoiceNumber: r.invoiceNumber || r.requestRef || '',
        customerName: r.manualCustomerName || r.draft?.customerName || r.senderHint || 'Customer',
        customerPhone: r.draft?.phone || '',
        customerEmail: r.draft?.email || '',
        purpose: r.productSummary || r.manualPaymentPurpose || r.note || 'Starlink Order Payment',
        provider: r.selectedInstitutionName || r.submittedMethod || 'Manual Payment',
        senderBank: r.senderBankName || '',
        destinationCountry: r.countryName || r.countryCode || 'Bangladesh',
        trxId: r.submittedTrxId || '',
        currency: r.currency || 'BDT',
        expectedAmount: Number(r.requestedAmount || 0) || 0,
        receivedAmount: Number(r.verifiedAmount || 0) || undefined,
        status: r.status,
        submittedAt: r.submittedAt,
        createdAt: r.createdAt,
        proofId: r.latestPaymentProof?.id,
        note: r.note,
        reviewHistory: Array.isArray(r.reviewHistory) ? r.reviewHistory : [],
        rawOrderRequest: r,
      });
    }

    for (const t of overviewTransactions) {
      if (seen.has(t.id)) continue;
      if (t.status !== 'under_review') continue;
      list.push({
        key: t.id,
        source: 'standalone',
        id: t.id,
        orderId: t.orderId,
        requestRef: t.requestRef || t.id,
        invoiceNumber: t.invoiceNumber || t.requestRef || '',
        customerName: t.customerName || 'DSLink Subscriber',
        customerPhone: t.customerPhone || '',
        customerEmail: t.customerEmail || '',
        purpose: t.purpose || t.note || 'Subscription Invoice',
        provider: t.provider || t.methodCode || 'Manual Payment',
        destinationCountry: 'Bangladesh',
        trxId: t.reference || '',
        currency: t.currency || 'BDT',
        expectedAmount: Number(t.expectedAmount || 0) || 0,
        receivedAmount: Number(t.receivedAmount || 0) || undefined,
        status: t.status,
        submittedAt: t.submittedAt,
        createdAt: t.createdAt,
        proofId: t.proofId,
        note: t.note,
        reviewHistory: Array.isArray(t.reviewHistory) ? t.reviewHistory : [],
        rawTransaction: t,
      });
    }

    return list.sort((a, b) =>
      (b.submittedAt || b.createdAt || '').localeCompare(a.submittedAt || a.createdAt || '')
    );
  }, [orderPendingRequests, overviewTransactions]);

  const providers = useMemo(
    () => Array.from(new Set(items.map((i) => i.provider).filter(Boolean))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (providerFilter !== 'ALL' && item.provider !== providerFilter) return false;
      if (!q) return true;
      return [
        item.id,
        item.orderId,
        item.invoiceNumber,
        item.requestRef,
        item.customerName,
        item.customerPhone,
        item.customerEmail,
        item.trxId,
        item.provider,
        item.purpose,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, providerFilter]);

  const totalPendingAmount = useMemo(
    () => filtered.reduce((acc, i) => acc + i.expectedAmount, 0),
    [filtered]
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const setItemErr = (key: string, msg: string) => {
    setLocalError((prev) => ({ ...prev, [key]: msg }));
  };

  const clearItemErr = (key: string) => {
    setLocalError((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const executeApprove = async (item: UnifiedPendingItem, receivedAmt: number) => {
    clearItemErr(item.key);
    if (item.source === 'order_linked' && item.rawOrderRequest) {
      await onVerifyOrderLinked(item.rawOrderRequest, receivedAmt);
    } else {
      await onReviewStandalone(item, 'verify', {
        confirmFundsReceived: true,
        verifiedAmount: receivedAmt,
      });
    }
    setFundsConfirmedMap((prev) => ({ ...prev, [item.key]: false }));
  };

  const handleApproveClick = async (item: UnifiedPendingItem) => {
    clearItemErr(item.key);
    if (item.status === 'paid' || item.status === 'verified') {
      setItemErr(item.key, 'This payment has already been approved.');
      return;
    }
    if (!fundsConfirmedMap[item.key]) {
      setItemErr(item.key, 'Confirm funds were received in your bank or MFS statement before approving.');
      return;
    }
    const raw = receivedMap[item.key];
    const parsed = raw !== undefined && raw.trim() !== '' ? Number(raw) : item.expectedAmount;
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setItemErr(item.key, 'Enter a valid received amount greater than zero.');
      return;
    }
    if (Math.abs(parsed - item.expectedAmount) > 0.01) {
      setConfirmState({ item, mode: 'approve_mismatch', receivedAmount: parsed });
      return;
    }
    await executeApprove(item, parsed);
  };

  const handleRejectClick = async (item: UnifiedPendingItem) => {
    clearItemErr(item.key);
    const reason = (reasonMap[item.key] || '').trim();
    if (!reason) {
      setItemErr(item.key, 'Enter a short rejection reason so the customer knows what to correct and resubmit.');
      return;
    }
    if (item.source === 'order_linked' && item.rawOrderRequest) {
      await onRejectOrderLinked(item.rawOrderRequest, reason);
    } else {
      await onReviewStandalone(item, 'reject', { reason });
    }
    setReasonMap((prev) => ({ ...prev, [item.key]: '' }));
  };

  const executeCancel = async (item: UnifiedPendingItem) => {
    clearItemErr(item.key);
    const reason = (reasonMap[item.key] || '').trim() || 'Rejected and cancelled by DSLink administrator.';
    if (item.source === 'order_linked' && item.rawOrderRequest) {
      await onCancelOrderLinked(item.rawOrderRequest, reason);
    } else {
      await onReviewStandalone(item, 'cancel', { reason });
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary & Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pending Payment Verification Queue
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                {filtered.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Verify transaction references directly against your bank or MFS statement before confirming receipt. Total awaiting review:{' '}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatMoney(totalPendingAmount, 'BDT')}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, customer, TrxID…"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>

            {providers.length > 0 ? (
              <select
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="ALL">All Providers</option>
                {providers.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            ) : null}

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <EmptyStateBlock
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />}
          title="Verification queue is clear"
          description={
            items.length === 0
              ? 'There are no manual payments awaiting verification right now. New customer submissions will appear here immediately.'
              : 'No pending payments match your current search or provider filter.'
          }
          action={
            items.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setProviderFilter('ALL');
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Clear filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isBusy = busyId === item.id;
            const rawReceived = receivedMap[item.key];
            const receivedStr = rawReceived !== undefined ? rawReceived : String(item.expectedAmount || '');
            const receivedNum = Number(receivedStr);
            const hasMismatch =
              receivedStr.trim() !== '' &&
              Number.isFinite(receivedNum) &&
              Math.abs(receivedNum - item.expectedAmount) > 0.01;
            const fundsChecked = Boolean(fundsConfirmedMap[item.key]);
            const err = localError[item.key];

            return (
              <article
                key={item.key}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]"
              >
                {/* Card Header */}
                <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                        {item.invoiceNumber || item.requestRef}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <StatusInline status={item.status} />
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        ID: {item.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.purpose}</p>
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Expected Amount
                    </div>
                    <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatMoney(item.expectedAmount, item.currency)}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      Submitted {formatDateTimeDhaka(item.submittedAt || item.createdAt)}
                    </div>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      TrxID / Bank Ref
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="truncate font-mono text-sm font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                        {item.trxId || 'Not provided'}
                      </span>
                      {item.trxId ? (
                        <button
                          type="button"
                          onClick={() => copyText(item.key, item.trxId)}
                          title="Copy transaction reference"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          {copiedKey === item.key ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Payment Provider
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                      {item.provider}
                    </div>
                    {item.senderBank ? (
                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        Sender bank: {item.senderBank}
                      </div>
                    ) : null}
                  </div>

                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Customer Information
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                      {item.customerName}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {[item.customerPhone, item.customerEmail].filter(Boolean).join(' · ') || 'No contact on file'}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Source / Reference
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                      {item.source === 'order_linked' ? `Order #${item.orderId}` : 'Subscriber Invoice'}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {item.destinationCountry || 'Bangladesh'} · {item.currency}
                    </div>
                  </div>
                </div>

                {/* Quick Utility Links */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-[#080d16] px-5 py-2.5">
                  <button
                    type="button"
                    onClick={() => onViewInvoice(item)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="h-3 w-3" />
                    View Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewCustomer(item)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <User className="h-3 w-3" />
                    View Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewDetails(item)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <FileText className="h-3 w-3" />
                    Transaction Details
                  </button>
                  {item.proofId ? (
                    <button
                      type="button"
                      disabled={loadingProofId === item.proofId}
                      onClick={() => onViewProof(item.proofId!)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 whitespace-nowrap"
                    >
                      <Eye className="h-3 w-3" />
                      {loadingProofId === item.proofId ? 'Loading proof…' : 'View Private Proof'}
                    </button>
                  ) : null}
                </div>

                {/* Verification Controls */}
                <div className="space-y-3 border-t border-slate-100 dark:border-slate-800/80 px-5 py-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={fundsChecked}
                        onChange={(e) => {
                          clearItemErr(item.key);
                          setFundsConfirmedMap((prev) => ({ ...prev, [item.key]: e.target.checked }));
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          I confirm the funds were received
                        </span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">
                          in our merchant wallet or bank statement.
                        </span>
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`recv-${item.key}`}
                        className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        Received ({item.currency})
                      </label>
                      <input
                        id={`recv-${item.key}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={receivedStr}
                        onChange={(e) => {
                          clearItemErr(item.key);
                          setReceivedMap((prev) => ({ ...prev, [item.key]: e.target.value }));
                        }}
                        className={`w-32 rounded-lg border px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums focus:outline-none ${
                          hasMismatch
                            ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-200'
                            : 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                        }`}
                      />
                    </div>
                  </div>

                  {hasMismatch ? (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Amount mismatch: received{' '}
                        <span className="font-mono font-semibold">{formatMoney(receivedNum, item.currency)}</span>{' '}
                        vs expected{' '}
                        <span className="font-mono font-semibold">{formatMoney(item.expectedAmount, item.currency)}</span>. You will be asked to confirm before approving.
                      </span>
                    </div>
                  ) : null}

                  {err ? (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApproveClick(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {isBusy ? 'Processing…' : 'Approve & Confirm Payment'}
                    </button>

                    <input
                      type="text"
                      value={reasonMap[item.key] || ''}
                      onChange={(e) => {
                        clearItemErr(item.key);
                        setReasonMap((prev) => ({ ...prev, [item.key]: e.target.value }));
                      }}
                      placeholder="Rejection reason (required for Reject & Allow Resubmit)…"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    />

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRejectClick(item)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 disabled:opacity-50 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reject & Allow Resubmit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmState({ item, mode: 'cancel' })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-50 whitespace-nowrap"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject Payment
                      </button>
                    </div>
                  </div>
                </div>

                {/* Review History */}
                <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#080d16] px-5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <History className="h-3 w-3" />
                    Review History ({item.reviewHistory.length})
                  </div>
                  {item.reviewHistory.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">No review events recorded yet.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {item.reviewHistory.map((ev, idx) => (
                        <li
                          key={`${item.key}-ev-${idx}`}
                          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300"
                        >
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {formatDateTimeDhaka(ev.at)}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-medium capitalize text-slate-800 dark:text-slate-200">
                            {ev.action}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">({ev.actor})</span>
                          {ev.reference ? (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-[11px]">Ref: {ev.reference}</span>
                            </>
                          ) : null}
                          {ev.note ? (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-slate-500 dark:text-slate-400">{ev.note}</span>
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmActionModal
        open={Boolean(confirmState)}
        title={
          confirmState?.mode === 'approve_mismatch'
            ? 'Confirm Amount Mismatch Approval'
            : 'Reject & Cancel Payment'
        }
        description={
          confirmState?.mode === 'approve_mismatch'
            ? `Expected amount is ${formatMoney(confirmState.item.expectedAmount, confirmState.item.currency)} but you entered ${formatMoney(confirmState.receivedAmount || 0, confirmState.item.currency)}. Are you sure you received this exact amount and want to approve ${confirmState.item.invoiceNumber || confirmState.item.id}?`
            : `This will reject and cancel payment ${confirmState?.item.invoiceNumber || confirmState?.item.id}. If you want the customer to submit a corrected TrxID, use "Reject & Allow Resubmit" instead.`
        }
        confirmLabel={confirmState?.mode === 'approve_mismatch' ? 'Approve with Entered Amount' : 'Reject & Cancel'}
        tone={confirmState?.mode === 'approve_mismatch' ? 'success' : 'danger'}
        busy={Boolean(confirmState && busyId === confirmState.item.id)}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          const snap = confirmState;
          setConfirmState(null);
          if (snap.mode === 'approve_mismatch') {
            await executeApprove(snap.item, snap.receivedAmount || snap.item.expectedAmount);
          } else {
            await executeCancel(snap.item);
          }
        }}
      />
    </div>
  );
};
