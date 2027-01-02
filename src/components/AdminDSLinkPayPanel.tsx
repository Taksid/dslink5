import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Link2,
  PackageCheck,
  RefreshCw,
  Search,
  Send,
  TrendingUp,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';
import {
  DSLinkInvoiceRecord,
  DSLinkPayConfigDiagnostics,
  DSLinkPayCurrency,
  DSLinkPayEmailJob,
  DSLinkPayRequestAdmin,
  DSLinkPayType,
  formatPayAmount,
} from '../lib/dslinkPayConfig';
import { RENTAL_SUBSCRIPTION_PLANS, RentalSubscriptionPlanConfig } from '../lib/dslinkPayRules';
import { PayAdminPendingView, type UnifiedPendingItem } from './payAdmin/PayAdminPendingView';
import { PayAdminOpsViews } from './payAdmin/PayAdminOpsViews';
import {
  EmptyStateBlock,
  PAY_ADMIN_MODULES,
  StatusInline,
  ToastStack,
  formatDateTimeDhaka,
  formatMoney,
  type PayAdminModuleId,
  type PayOpsCustomer,
  type PayOpsOverviewResponse,
  type PayOpsTransaction,
  type ToastItem,
} from './payAdmin/types';

interface AdminOrderWithPay {
  orderId: string;
  draftId?: string;
  invoiceNumber?: string;
  latestInvoiceRevision?: number;
  customerName: string;
  phone: string;
  email: string;
  countryCode: string;
  countryName?: string;
  currency: DSLinkPayCurrency;
  productName: string;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  paidAmount: number;
  remainingBalanceAmount: number;
  paidAmountBdt: number;
  remainingBalanceBdt: number;
  codAvailable: boolean;
  isRentalOrder: boolean;
  subscriptionPaymentStatus?: string;
  activeSubscriptionPlan?: string;
  subscriptionBillingPeriod?: string;
  deliveredAt?: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  status: string;
  createdAt: string;
  paymentRequests: DSLinkPayRequestAdmin[];
}

interface AdminDSLinkPayPanelProps {
  adminEmail: string;
  onNavigate?: (path: string) => void;
  activeSubModule?: PayAdminModuleId;
  onSelectSubModule?: (mod: PayAdminModuleId) => void;
}

const cardCls =
  'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';

export const AdminDSLinkPayPanel: React.FC<AdminDSLinkPayPanelProps> = ({
  adminEmail,
  activeSubModule,
  onSelectSubModule,
}) => {
  const [internalModule, setInternalModule] = useState<PayAdminModuleId>('dashboard');
  const currentModule = activeSubModule ?? internalModule;
  const setModule = useCallback(
    (mod: PayAdminModuleId) => {
      if (onSelectSubModule) onSelectSubModule(mod);
      else setInternalModule(mod);
    },
    [onSelectSubModule]
  );

  // Core data from existing DSLink Pay API + new unified Pay Ops API
  const [orders, setOrders] = useState<AdminOrderWithPay[]>([]);
  const [requests, setRequests] = useState<DSLinkPayRequestAdmin[]>([]);
  const [pendingPayments, setPendingPayments] = useState<DSLinkPayRequestAdmin[]>([]);
  const [, setInvoices] = useState<DSLinkInvoiceRecord[]>([]);
  const [, setEmailJobs] = useState<DSLinkPayEmailJob[]>([]);
  const [diagnostics, setDiagnostics] = useState<DSLinkPayConfigDiagnostics | null>(null);
  const [rentalPlans, setRentalPlans] = useState<readonly RentalSubscriptionPlanConfig[]>(
    RENTAL_SUBSCRIPTION_PLANS
  );
  const [overview, setOverview] = useState<PayOpsOverviewResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Payment link creator & quote updater state
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [paymentType, setPaymentType] = useState<DSLinkPayType>('full');
  const [advanceAmountInput, setAdvanceAmountInput] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('72');
  const [staffNote, setStaffNote] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(RENTAL_SUBSCRIPTION_PLANS[0].id);
  const [billingPeriod, setBillingPeriod] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [creating, setCreating] = useState(false);
  const [latestCreated, setLatestCreated] = useState<DSLinkPayRequestAdmin | null>(null);
  const [quoteTotalInput, setQuoteTotalInput] = useState('');
  const [quoteReasonInput, setQuoteReasonInput] = useState('');
  const [updatingQuote, setUpdatingQuote] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Transaction table controls
  const [txnSearch, setTxnSearch] = useState('');
  const [txnStatusFilter, setTxnStatusFilter] = useState('ALL');
  const [txnProviderFilter, setTxnProviderFilter] = useState('ALL');
  const [txnSort, setTxnSort] = useState<'newest' | 'oldest' | 'amount_desc' | 'amount_asc'>('newest');
  const [txnPage, setTxnPage] = useState(1);
  const [selectedTxnIds, setSelectedTxnIds] = useState<string[]>([]);
  const PAGE_SIZE = 12;

  // Drawers & modals
  const [drawerTxn, setDrawerTxn] = useState<PayOpsTransaction | null>(null);
  const [drawerCustomer, setDrawerCustomer] = useState<PayOpsCustomer | null>(null);
  const [loadingProofId, setLoadingProofId] = useState<string | null>(null);
  const [viewingProof, setViewingProof] = useState<{
    fileName: string;
    mimeType: string;
    signedUrl: string;
    status: string;
  } | null>(null);

  const pushToast = useCallback((kind: ToastItem['kind'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const fetchAllData = useCallback(async () => {
    const email = adminEmail.trim();
    if (!email) return;
    setLoading(true);
    try {
      const headers = await getAdminAuthHeaders(email);
      const [payRes, opsRes] = await Promise.all([
        fetch('/api/admin/dslink-pay/orders', { headers, cache: 'no-store' }),
        fetch('/api/admin/pay-ops/overview', { headers, cache: 'no-store' }),
      ]);
      const payData = await payRes.json().catch(() => ({}));
      const opsData = await opsRes.json().catch(() => ({}));

      if (payRes.ok && payData?.success) {
        const nextOrders: AdminOrderWithPay[] = payData.orders || [];
        setOrders(nextOrders);
        setRequests(payData.paymentRequests || []);
        setPendingPayments(payData.pendingPayments || []);
        setInvoices(payData.invoices || []);
        setEmailJobs(payData.emailJobs || []);
        if (payData.diagnostics) setDiagnostics(payData.diagnostics);
        if (Array.isArray(payData.rentalPlans) && payData.rentalPlans.length > 0) {
          setRentalPlans(payData.rentalPlans);
        }
        setSelectedOrderId((prev) => {
          if (prev && nextOrders.some((o) => o.orderId === prev)) return prev;
          const firstUnpaid = nextOrders.find((o) => o.remainingBalanceAmount > 0);
          return firstUnpaid?.orderId || nextOrders[0]?.orderId || '';
        });
      } else {
        pushToast('error', payData?.error || 'Could not load DSLink Pay orders.');
      }

      if (opsRes.ok && opsData?.success) {
        setOverview(opsData as PayOpsOverviewResponse);
      } else {
        pushToast('error', opsData?.error || 'Could not load DSLink Pay operations overview.');
      }
    } catch {
      pushToast('error', 'Network error while refreshing DSLink Pay data.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail, pushToast]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.orderId === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    if (selectedOrder.isRentalOrder && paymentType === 'advance') setPaymentType('full');
    if (!selectedOrder.isRentalOrder && paymentType === 'subscription') setPaymentType('full');
  }, [selectedOrder, paymentType]);

  const selectedPlan = useMemo(
    () => rentalPlans.find((p) => p.id === selectedPlanId) || rentalPlans[0],
    [rentalPlans, selectedPlanId]
  );

  const previewCurrency: DSLinkPayCurrency =
    paymentType === 'subscription' ? 'BDT' : selectedOrder?.currency || 'BDT';

  const previewRequestedAmount = useMemo(() => {
    if (!selectedOrder) return 0;
    if (paymentType === 'subscription') return selectedPlan?.monthlyFeeBdt || 6000;
    if (paymentType === 'full' || paymentType === 'remaining') {
      return selectedOrder.remainingBalanceAmount;
    }
    const parsed = Number(advanceAmountInput);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [selectedOrder, paymentType, advanceAmountInput, selectedPlan]);

  // Handlers preserving existing DSLink Pay backend contracts
  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleViewProof = async (proofId: string) => {
    setLoadingProofId(proofId);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(`/api/admin/dslink-pay/proofs/${encodeURIComponent(proofId)}/signed-url`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.signedUrl) {
        pushToast('error', data?.error || 'Could not load signed URL for payment proof.');
        return;
      }
      setViewingProof({
        fileName: data.fileName || 'payment-proof',
        mimeType: data.mimeType || 'image/png',
        signedUrl: data.signedUrl,
        status: data.status || 'pending_verification',
      });
    } catch {
      pushToast('error', 'Network error while requesting proof signed URL.');
    } finally {
      setLoadingProofId(null);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (paymentType !== 'subscription' && selectedOrder.remainingBalanceAmount <= 0) {
      pushToast('warning', 'This order is already paid in full.');
      return;
    }
    setCreating(true);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/admin/dslink-pay/requests', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderId: selectedOrder.orderId,
          paymentType,
          ...(paymentType === 'advance' ? { amount: previewRequestedAmount } : {}),
          ...(paymentType === 'subscription' ? { planId: selectedPlanId, billingPeriod } : {}),
          expiresInHours: Number(expiresInHours) || 72,
          note: staffNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.paymentRequest) {
        pushToast('error', data?.error || 'Could not create payment link.');
        return;
      }
      setLatestCreated(data.paymentRequest);
      pushToast('success', `Payment link created for order #${selectedOrder.orderId}.`);
      setAdvanceAmountInput('');
      setStaffNote('');
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error creating payment request.');
    } finally {
      setCreating(false);
    }
  };

  const handleOrderRequestAction = async (
    reqItem: DSLinkPayRequestAdmin,
    action: 'verify' | 'reject' | 'cancel' | 'reissue',
    extra?: { verifiedAmount?: number; reason?: string }
  ) => {
    setBusyId(reqItem.id);
    try {
      let payload: Record<string, unknown> = {};
      if (action === 'verify') {
        payload = {
          confirmFundsReceived: true,
          fundsReceivedConfirmed: true,
          verifiedAmount: extra?.verifiedAmount || reqItem.requestedAmount,
        };
      } else if (action === 'reject') {
        payload = { reason: extra?.reason || '' };
      } else if (action === 'cancel') {
        payload = { reason: extra?.reason || 'Cancelled by DSLink administrator.' };
      }
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(
        `/api/admin/dslink-pay/requests/${encodeURIComponent(reqItem.id)}/${action}`,
        { method: 'POST', headers, body: JSON.stringify(payload) }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || `Action "${action}" failed.`);
        return;
      }
      if (action === 'reissue' && data.paymentRequest) setLatestCreated(data.paymentRequest);
      pushToast('success', data.message || `Payment request updated (${action}).`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error executing payment action.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStandaloneReview = async (
    item: UnifiedPendingItem,
    action: 'verify' | 'reject' | 'cancel',
    payload: { confirmFundsReceived?: boolean; verifiedAmount?: number; reason?: string }
  ) => {
    setBusyId(item.id);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(
        `/api/admin/pay-ops/standalone-requests/${encodeURIComponent(item.id)}/review`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ action, ...payload }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not update payment status.');
        return;
      }
      pushToast('success', data.message || `Payment marked ${data.status}.`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error reviewing standalone payment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmOrder = async (orderId: string) => {
    setBusyId(`confirm-${orderId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/dslink-pay/orders/${encodeURIComponent(orderId)}/confirm`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not confirm order.');
        return;
      }
      pushToast('success', `Order #${orderId} confirmed and invoice emailed.`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error confirming order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueInvoice = async (orderId: string, resendOnly = false) => {
    setBusyId(`inv-${orderId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/dslink-pay/orders/${encodeURIComponent(orderId)}/issue-invoice`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ resendOnly }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not issue invoice.');
        return;
      }
      pushToast('success', `Invoice ${data.invoiceNumber} ${resendOnly ? 'resent' : 'issued'}.`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error issuing invoice.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkRentalDelivered = async (orderId: string) => {
    setBusyId(`del-${orderId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/dslink-pay/orders/${encodeURIComponent(orderId)}/mark-delivered`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ planId: selectedPlanId, billingPeriod }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not mark delivered.');
        return;
      }
      pushToast('success', `Rental order #${orderId} marked delivered.`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error marking order delivered.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateQuote = async () => {
    if (!selectedOrder || updatingQuote) return;
    const parsedTotal = Number(quoteTotalInput);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      pushToast('warning', 'Enter a valid total amount greater than zero.');
      return;
    }
    setUpdatingQuote(true);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/dslink-pay/orders/${encodeURIComponent(selectedOrder.orderId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          totalAmount: parsedTotal,
          reason: quoteReasonInput.trim() || 'Updated finalized quote by DSLink admin',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not update quote.');
        return;
      }
      if (data.paymentRequest) setLatestCreated(data.paymentRequest);
      pushToast('success', `Order #${selectedOrder.orderId} quote updated.`);
      setQuoteTotalInput('');
      setQuoteReasonInput('');
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error updating quote.');
    } finally {
      setUpdatingQuote(false);
    }
  };

  const handleRetryEmailJob = async (jobId: string) => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/dslink-pay/email-jobs/${encodeURIComponent(jobId)}/retry`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        pushToast('error', data?.error || 'Could not retry email job.');
        return;
      }
      pushToast('success', `Email job ${jobId} retried.`);
      await fetchAllData();
    } catch {
      pushToast('error', 'Network error retrying email job.');
    }
  };

  const handleExportTransactionsCsv = async () => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch('/api/admin/pay-ops/reports/export', { headers });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dslink-pay-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast('success', 'Transactions CSV exported.');
    } catch {
      pushToast('error', 'Could not export CSV.');
    }
  };

  // Unified transaction filtering, sorting, pagination
  const allTxns = useMemo(() => overview?.transactions || [], [overview]);
  const providersList = useMemo(
    () => Array.from(new Set(allTxns.map((t) => t.provider).filter(Boolean))).sort(),
    [allTxns]
  );

  const filteredTxns = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    const list = allTxns.filter((t) => {
      if (txnStatusFilter !== 'ALL' && t.status !== txnStatusFilter) return false;
      if (txnProviderFilter !== 'ALL' && t.provider !== txnProviderFilter) return false;
      if (!q) return true;
      return [t.id, t.orderId, t.invoiceNumber, t.requestRef, t.customerName, t.customerPhone, t.customerEmail, t.reference, t.provider, t.purpose]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...list];
    if (txnSort === 'newest') sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    else if (txnSort === 'oldest') sorted.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    else if (txnSort === 'amount_desc') sorted.sort((a, b) => (b.expectedAmount || 0) - (a.expectedAmount || 0));
    else if (txnSort === 'amount_asc') sorted.sort((a, b) => (a.expectedAmount || 0) - (b.expectedAmount || 0));
    return sorted;
  }, [allTxns, txnSearch, txnStatusFilter, txnProviderFilter, txnSort]);

  const totalPages = Math.max(1, Math.ceil(filteredTxns.length / PAGE_SIZE));
  const pagedTxns = useMemo(() => {
    const safePage = Math.min(txnPage, totalPages);
    return filteredTxns.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  }, [filteredTxns, txnPage, totalPages]);

  // Real 14-day revenue bar chart series
  const revenueSeries = useMemo(() => {
    const days: Array<{ key: string; label: string; total: number; count: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      days.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        total: 0,
        count: 0,
      });
    }
    const map = new Map(days.map((x) => [x.key, x]));
    for (const t of allTxns) {
      if (t.status !== 'paid') continue;
      const dayKey = (t.verifiedAt || t.createdAt || '').slice(0, 10);
      const bucket = map.get(dayKey);
      if (bucket) {
        bucket.total += t.receivedAmount || t.expectedAmount;
        bucket.count += 1;
      }
    }
    return days;
  }, [allTxns]);
  const maxDailyRev = Math.max(1, ...revenueSeries.map((d) => d.total));

  const activeMeta = PAY_ADMIN_MODULES.find((m) => m.id === currentModule) || PAY_ADMIN_MODULES[0];
  const pendingCountLive = useMemo(() => {
    const ids = new Set<string>();
    for (const r of pendingPayments) {
      if (r.status === 'under_review' || (r.isDraftOnly && r.status === 'pending')) ids.add(r.id);
    }
    for (const t of allTxns) {
      if (t.status === 'under_review') ids.add(t.id);
    }
    return ids.size;
  }, [pendingPayments, allTxns]);

  const openCustomerDrawerByContact = (item: { customerName: string; customerPhone: string; customerEmail: string }) => {
    const match = overview?.customers.find(
      (c) =>
        (item.customerEmail && c.email.toLowerCase() === item.customerEmail.toLowerCase()) ||
        (item.customerPhone && c.phone.replace(/\D+/g, '') === item.customerPhone.replace(/\D+/g, '')) ||
        c.name.toLowerCase() === item.customerName.toLowerCase()
    );
    if (match) {
      setDrawerCustomer(match);
    } else {
      pushToast('info', 'No aggregated profile history available for this customer yet.');
    }
  };

  const openInvoiceForItem = (item: UnifiedPendingItem) => {
    if (item.source === 'order_linked' && item.rawOrderRequest?.orderId) {
      handleIssueInvoice(item.rawOrderRequest.orderId, true);
    } else if (item.rawTransaction) {
      setDrawerTxn(item.rawTransaction);
    }
  };

  return (
    <div className="space-y-5">
      {/* Module Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {activeMeta.label}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {activeMeta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingCountLive > 0 && currentModule !== 'pending' ? (
            <button
              type="button"
              onClick={() => setModule('pending')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5" />
              {pendingCountLive} Pending Review
            </button>
          ) : null}
          <button
            type="button"
            disabled={loading}
            onClick={fetchAllData}
            className={secondaryBtnCls}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Loading Skeleton on first load */}
      {loading && !overview ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardCls} p-4 space-y-2`}>
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-7 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : null}

      {/* ================= 1. DASHBOARD ================= */}
      {currentModule === 'dashboard' && overview ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className={`${cardCls} p-4`}>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Revenue</span>
                <Wallet className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatMoney(overview.stats.totalRevenueBdt)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {overview.stats.successfulCount} settled transaction(s)
              </div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Pending Verification</span>
                <Clock className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {pendingCountLive}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {formatMoney(overview.stats.pendingAmountBdt)} awaiting check
              </div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Transactions</span>
                <CreditCard className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {overview.stats.totalTransactions}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {overview.stats.failedCount} failed / cancelled
              </div>
            </div>

            <div className={`${cardCls} p-4`}>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Today's Volume</span>
                <TrendingUp className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatMoney(overview.stats.todayRevenueBdt)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {overview.stats.todayTransactions} txn(s) today
              </div>
            </div>
          </div>

          {/* Pending Alert Strip */}
          {pendingCountLive > 0 ? (
            <div className="flex flex-col gap-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <span className="font-semibold">{pendingCountLive} manual payment(s)</span> are waiting for statement verification and approval.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModule('pending')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
              >
                Open Pending Queue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {/* Revenue Chart (Real 14-day data) */}
            <div className={`${cardCls} p-5 xl:col-span-2`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Verified Revenue (Last 14 Days)</h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Settled payments in BDT derived from live ledger</p>
                </div>
                <button type="button" onClick={() => setModule('reports')} className={secondaryBtnCls}>
                  Full Report
                </button>
              </div>
              <div className="mt-5 flex h-44 items-end gap-1.5">
                {revenueSeries.map((day) => {
                  const pct = day.total > 0 ? Math.max(8, Math.round((day.total / maxDailyRev) * 100)) : 3;
                  return (
                    <div key={day.key} className="group flex flex-1 flex-col items-center gap-1.5 min-w-0">
                      <div className="relative flex h-36 w-full items-end">
                        <div
                          title={`${day.label}: ${formatMoney(day.total)} (${day.count} paid)`}
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-t transition-colors ${
                            day.total > 0
                              ? 'bg-sky-500 group-hover:bg-sky-400 dark:bg-sky-500/85'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      </div>
                      <span className="truncate text-[10px] font-mono tabular-nums text-slate-400 hidden sm:block">
                        {day.label.split(' ')[1]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Operational Snapshot */}
            <div className={`${cardCls} p-5 space-y-3`}>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Operational Summary</h2>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {[
                  { label: 'Active Kit Orders', value: overview.stats.totalOrders, mod: 'payments' as PayAdminModuleId },
                  { label: 'Customer Profiles', value: overview.customers.length, mod: 'customers' as PayAdminModuleId },
                  { label: 'Approved Merchants', value: overview.stats.activeMerchants, mod: 'merchants' as PayAdminModuleId },
                  { label: 'Active Agents', value: overview.stats.activeAgents, mod: 'agents' as PayAdminModuleId },
                  { label: 'Pending Deposits', value: overview.stats.pendingDeposits, mod: 'deposits' as PayAdminModuleId },
                  { label: 'Pending Withdrawals', value: overview.stats.pendingWithdrawals, mod: 'withdrawals' as PayAdminModuleId },
                  { label: 'Email Config', value: diagnostics?.emailApiConfigured ? 'Ready' : 'Not set', mod: 'notifications' as PayAdminModuleId },
                  { label: 'Card Gateway', value: diagnostics?.stripeEnabled && diagnostics?.stripeSecretConfigured ? 'Enabled' : 'Manual Mode', mod: 'gateway-settings' as PayAdminModuleId },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-600 dark:text-slate-300">{row.label}</dt>
                    <dd>
                      <button
                        type="button"
                        onClick={() => setModule(row.mod)}
                        className="font-mono font-semibold tabular-nums text-slate-900 hover:text-sky-600 dark:text-white dark:hover:text-sky-400"
                      >
                        {row.value}
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Recent Transactions */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Transactions</h2>
              <button type="button" onClick={() => setModule('transactions')} className="text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400">
                View all →
              </button>
            </div>
            {allTxns.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">No transactions recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Reference / Invoice</th>
                      <th className="px-5 py-2.5 font-medium">Customer</th>
                      <th className="px-5 py-2.5 font-medium">Provider</th>
                      <th className="px-5 py-2.5 font-medium text-right">Amount</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                      <th className="px-5 py-2.5 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {allTxns.slice(0, 7).map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setDrawerTxn(t)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50"
                      >
                        <td className="px-5 py-3 font-mono font-medium text-slate-900 dark:text-white">{t.invoiceNumber || t.requestRef}</td>
                        <td className="px-5 py-3 text-slate-700 dark:text-slate-200">{t.customerName}</td>
                        <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{t.provider}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatMoney(t.receivedAmount || t.expectedAmount, t.currency)}
                        </td>
                        <td className="px-5 py-3"><StatusInline status={t.status} /></td>
                        <td className="px-5 py-3 text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatDateTimeDhaka(t.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ================= 3. PENDING PAYMENTS ================= */}
      {currentModule === 'pending' && overview ? (
        <PayAdminPendingView
          orderPendingRequests={pendingPayments}
          overviewTransactions={allTxns}
          busyId={busyId}
          loadingProofId={loadingProofId}
          onRefresh={fetchAllData}
          onVerifyOrderLinked={(req, amt) => handleOrderRequestAction(req, 'verify', { verifiedAmount: amt })}
          onRejectOrderLinked={(req, reason) => handleOrderRequestAction(req, 'reject', { reason })}
          onCancelOrderLinked={(req, reason) => handleOrderRequestAction(req, 'cancel', { reason })}
          onReviewStandalone={handleStandaloneReview}
          onViewProof={handleViewProof}
          onViewInvoice={openInvoiceForItem}
          onViewCustomer={(item) => openCustomerDrawerByContact(item)}
          onViewDetails={(item) => {
            if (item.rawTransaction) {
              setDrawerTxn(item.rawTransaction);
            } else {
              const matched = allTxns.find((t) => t.id === item.id);
              if (matched) setDrawerTxn(matched);
            }
          }}
        />
      ) : null}

      {/* ================= 2. PAYMENT MANAGEMENT ================= */}
      {currentModule === 'payments' ? (
        <div className="space-y-4">
          {/* Payment Link Creator */}
          <form onSubmit={handleCreateRequest} className={`${cardCls} p-5 space-y-4`}>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Link2 className="h-4 w-4 text-sky-500" />
              Issue Order Payment Link
            </div>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                There are currently no kit orders in the queue. All confirmed test orders were removed during production cleanup. New customer orders will appear here automatically.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-slate-500">Order</label>
                    <select value={selectedOrderId} onChange={(e) => setSelectedOrderId(e.target.value)} className={inputCls}>
                      {orders.map((o) => (
                        <option key={o.orderId} value={o.orderId}>
                          #{o.orderId} · {o.customerName} · Due {formatPayAmount(o.remainingBalanceAmount, o.currency)} {o.currency}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Payment Type</label>
                    <select value={paymentType} onChange={(e) => setPaymentType(e.target.value as DSLinkPayType)} className={inputCls}>
                      <option value="full">Full Balance</option>
                      <option value="remaining">Remaining Balance</option>
                      {!selectedOrder?.isRentalOrder ? <option value="advance">Advance Deposit</option> : null}
                      {selectedOrder?.isRentalOrder ? <option value="subscription">Monthly Subscription</option> : null}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Expires (Hours)</label>
                    <input type="number" min="1" max="720" value={expiresInHours} onChange={(e) => setExpiresInHours(e.target.value)} className={inputCls} />
                  </div>
                </div>

                {paymentType === 'advance' ? (
                  <div className="max-w-xs">
                    <label className="mb-1 block text-[11px] text-slate-500">Advance Amount ({previewCurrency})</label>
                    <input type="number" step="0.01" min="1" value={advanceAmountInput} onChange={(e) => setAdvanceAmountInput(e.target.value)} className={inputCls} />
                  </div>
                ) : null}

                {paymentType === 'subscription' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-lg">
                    <select value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)} className={inputCls}>
                      {rentalPlans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — ৳{p.monthlyFeeBdt}/mo</option>
                      ))}
                    </select>
                    <input type="month" value={billingPeriod} onChange={(e) => setBillingPeriod(e.target.value)} className={inputCls} />
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input placeholder="Internal note shown on payment request (optional)" value={staffNote} onChange={(e) => setStaffNote(e.target.value)} className={`${inputCls} flex-1`} />
                  <button type="submit" disabled={creating || !selectedOrder} className={primaryBtnCls}>
                    <Send className="h-3.5 w-3.5" />
                    {creating ? 'Creating…' : `Create Link (${formatMoney(previewRequestedAmount, previewCurrency)})`}
                  </button>
                </div>

                {selectedOrder ? (
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={busyId === `confirm-${selectedOrder.orderId}`} onClick={() => handleConfirmOrder(selectedOrder.orderId)} className={secondaryBtnCls}>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Confirm Order
                    </button>
                    <button type="button" disabled={busyId === `inv-${selectedOrder.orderId}`} onClick={() => handleIssueInvoice(selectedOrder.orderId, false)} className={secondaryBtnCls}>
                      <FileText className="h-3.5 w-3.5" /> Issue PDF Invoice
                    </button>
                    <button type="button" disabled={busyId === `inv-${selectedOrder.orderId}`} onClick={() => handleIssueInvoice(selectedOrder.orderId, true)} className={secondaryBtnCls}>
                      <Download className="h-3.5 w-3.5" /> Resend Invoice
                    </button>
                    {selectedOrder.isRentalOrder ? (
                      <button type="button" disabled={busyId === `del-${selectedOrder.orderId}`} onClick={() => handleMarkRentalDelivered(selectedOrder.orderId)} className={secondaryBtnCls}>
                        <PackageCheck className="h-3.5 w-3.5 text-sky-500" /> Mark Rental Delivered
                      </button>
                    ) : null}
                    <div className="flex items-center gap-1.5 ml-auto">
                      <input type="number" step="0.01" placeholder={`New total (${selectedOrder.currency})`} value={quoteTotalInput} onChange={(e) => setQuoteTotalInput(e.target.value)} className={`${inputCls} w-36`} />
                      <input placeholder="Reason" value={quoteReasonInput} onChange={(e) => setQuoteReasonInput(e.target.value)} className={`${inputCls} w-36 hidden sm:block`} />
                      <button type="button" disabled={updatingQuote} onClick={handleUpdateQuote} className={secondaryBtnCls}>Update Quote</button>
                    </div>
                  </div>
                ) : null}

                {latestCreated ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs">
                    <span className="font-mono text-emerald-900 dark:text-emerald-200 truncate">{latestCreated.payUrl}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleCopy('latest', latestCreated.payUrl)} className={secondaryBtnCls}>
                        {copiedId === 'latest' ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        Copy
                      </button>
                      <a href={latestCreated.payUrl} target="_blank" rel="noreferrer" className={secondaryBtnCls}>
                        <ExternalLink className="h-3 w-3" /> Open
                      </a>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </form>

          {/* All Order Payment Requests + Production Transactions summary */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Payment Requests & Records ({allTxns.length})
              </h2>
              <button type="button" onClick={handleExportTransactionsCsv} className={secondaryBtnCls}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
            {allTxns.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No payment requests found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Invoice / ID</th>
                      <th className="px-4 py-2.5 font-medium">Customer</th>
                      <th className="px-4 py-2.5 font-medium">Provider</th>
                      <th className="px-4 py-2.5 font-medium text-right">Expected</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {allTxns.map((t) => {
                      const linkedReq = requests.find((r) => r.id === t.id);
                      return (
                        <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-white">{t.invoiceNumber || t.requestRef}</td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800 dark:text-slate-200">{t.customerName}</div>
                            <div className="font-mono text-[11px] text-slate-500">{t.reference || 'No TrxID'}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{t.provider}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatMoney(t.expectedAmount, t.currency)}</td>
                          <td className="px-4 py-3"><StatusInline status={t.status} /></td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {t.status === 'under_review' ? (
                                <button type="button" onClick={() => setModule('pending')} className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400">Review</button>
                              ) : null}
                              {linkedReq && (t.status === 'expired' || t.status === 'cancelled') ? (
                                <button type="button" onClick={() => handleOrderRequestAction(linkedReq, 'reissue')} className={secondaryBtnCls}>Reissue</button>
                              ) : null}
                              <button type="button" onClick={() => setDrawerTxn(t)} className={secondaryBtnCls}>Details</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ================= 7. TRANSACTIONS LEDGER ================= */}
      {currentModule === 'transactions' ? (
        <div className="space-y-4">
          <div className={`${cardCls} p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between`}>
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[210px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={txnSearch}
                  onChange={(e) => { setTxnSearch(e.target.value); setTxnPage(1); }}
                  placeholder="Search ID, customer, TrxID, email…"
                  className={`${inputCls} pl-8`}
                />
              </div>
              <select value={txnStatusFilter} onChange={(e) => { setTxnStatusFilter(e.target.value); setTxnPage(1); }} className={`${inputCls} w-auto`}>
                <option value="ALL">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="under_review">Under Review</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select value={txnProviderFilter} onChange={(e) => { setTxnProviderFilter(e.target.value); setTxnPage(1); }} className={`${inputCls} w-auto`}>
                <option value="ALL">All Providers</option>
                {providersList.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select value={txnSort} onChange={(e) => setTxnSort(e.target.value as any)} className={`${inputCls} w-auto`}>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="amount_desc">Highest Amount</option>
                <option value="amount_asc">Lowest Amount</option>
              </select>
            </div>
            <button type="button" onClick={handleExportTransactionsCsv} className={secondaryBtnCls}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>

          {filteredTxns.length === 0 ? (
            <EmptyStateBlock icon={<CreditCard className="h-5 w-5" />} title="No matching transactions" description="Try adjusting your search query, status, or provider filters." />
          ) : (
            <div className={`${cardCls} overflow-hidden`}>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-9 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={pagedTxns.length > 0 && pagedTxns.every((t) => selectedTxnIds.includes(t.id))}
                          onChange={(e) =>
                            setSelectedTxnIds(
                              e.target.checked ? pagedTxns.map((t) => t.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="px-3 py-3 font-medium">Invoice / ID</th>
                      <th className="px-3 py-3 font-medium">Customer</th>
                      <th className="px-3 py-3 font-medium">Provider / Ref</th>
                      <th className="px-3 py-3 font-medium text-right">Amount</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {pagedTxns.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedTxnIds.includes(t.id)}
                            onChange={(e) =>
                              setSelectedTxnIds((prev) =>
                                e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-3 cursor-pointer" onClick={() => setDrawerTxn(t)}>
                          <div className="font-mono font-semibold text-slate-900 dark:text-white">{t.invoiceNumber || t.requestRef}</div>
                          <div className="font-mono text-[11px] text-slate-500">{t.id}</div>
                        </td>
                        <td className="px-3 py-3">
                          <button type="button" onClick={() => openCustomerDrawerByContact(t)} className="text-left font-medium text-slate-800 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-400">
                            {t.customerName}
                          </button>
                          <div className="font-mono text-[11px] text-slate-500">{t.customerPhone || t.customerEmail || '—'}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-slate-700 dark:text-slate-300">{t.provider}</div>
                          <div className="font-mono text-[11px] text-slate-500">{t.reference || '—'}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatMoney(t.receivedAmount || t.expectedAmount, t.currency)}
                        </td>
                        <td className="px-3 py-3"><StatusInline status={t.status} /></td>
                        <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums text-slate-500">{formatDateTimeDhaka(t.submittedAt || t.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
                {pagedTxns.map((t) => (
                  <button key={t.id} type="button" onClick={() => setDrawerTxn(t)} className="block w-full p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{t.invoiceNumber || t.requestRef}</span>
                      <StatusInline status={t.status} />
                    </div>
                    <div className="mt-1 text-xs text-slate-700 dark:text-slate-200">{t.customerName} · {t.provider}</div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(t.receivedAmount || t.expectedAmount, t.currency)}</span>
                      <span className="text-[11px] text-slate-500">{formatDateTimeDhaka(t.createdAt)}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  {selectedTxnIds.length > 0 ? `${selectedTxnIds.length} selected · ` : ''}
                  Page {Math.min(txnPage, totalPages)} of {totalPages} ({filteredTxns.length} records)
                </span>
                <div className="flex gap-2">
                  <button type="button" disabled={txnPage <= 1} onClick={() => setTxnPage((p) => Math.max(1, p - 1))} className={secondaryBtnCls}>Previous</button>
                  <button type="button" disabled={txnPage >= totalPages} onClick={() => setTxnPage((p) => Math.min(totalPages, p + 1))} className={secondaryBtnCls}>Next</button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* ================= OTHER 13 MODULES ================= */}
      {overview && !['dashboard', 'payments', 'pending', 'transactions'].includes(currentModule) ? (
        <PayAdminOpsViews
          activeModule={currentModule}
          adminEmail={adminEmail}
          overview={overview}
          onRefresh={fetchAllData}
          onToast={pushToast}
          onInspectCustomer={(c) => setDrawerCustomer(c)}
          onRetryEmailJob={handleRetryEmailJob}
        />
      ) : null}

      {/* ================= TRANSACTION DETAILS DRAWER ================= */}
      {drawerTxn ? (
        <div className="fixed inset-0 z-[110] flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] p-5 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">{drawerTxn.invoiceNumber || drawerTxn.requestRef}</div>
                <div className="mt-1 flex items-center gap-2"><StatusInline status={drawerTxn.status} /> <span className="font-mono text-[11px] text-slate-500">{drawerTxn.id}</span></div>
              </div>
              <button type="button" onClick={() => setDrawerTxn(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <dl className="space-y-3 text-xs">
              {[
                ['Customer', drawerTxn.customerName],
                ['Phone', drawerTxn.customerPhone || '—'],
                ['Email', drawerTxn.customerEmail || '—'],
                ['Purpose', drawerTxn.purpose],
                ['Provider', drawerTxn.provider],
                ['TrxID / Reference', drawerTxn.reference || '—'],
                ['Expected Amount', formatMoney(drawerTxn.expectedAmount, drawerTxn.currency)],
                ['Received Amount', drawerTxn.receivedAmount > 0 ? formatMoney(drawerTxn.receivedAmount, drawerTxn.currency) : '—'],
                ['Created', formatDateTimeDhaka(drawerTxn.createdAt)],
                ['Submitted', formatDateTimeDhaka(drawerTxn.submittedAt)],
                ['Verified', formatDateTimeDhaka(drawerTxn.verifiedAt)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800/70 pb-2">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">{k}</dt>
                  <dd className="text-right font-medium text-slate-900 dark:text-slate-100 break-all">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Review History</div>
              {drawerTxn.reviewHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No review events logged.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {drawerTxn.reviewHistory.map((h, i) => (
                    <li key={i} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-2.5">
                      <div className="font-medium capitalize text-slate-900 dark:text-white">{h.action} · {h.actor}</div>
                      <div className="font-mono text-[11px] text-slate-500">{formatDateTimeDhaka(h.at)}</div>
                      {h.note ? <div className="mt-1 text-slate-600 dark:text-slate-300">{h.note}</div> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button type="button" onClick={() => { openCustomerDrawerByContact(drawerTxn); setDrawerTxn(null); }} className={`${secondaryBtnCls} w-full`}>
              <User className="h-3.5 w-3.5" /> View Customer History
            </button>
          </div>
        </div>
      ) : null}

      {/* ================= CUSTOMER HISTORY DRAWER ================= */}
      {drawerCustomer ? (
        <div className="fixed inset-0 z-[115] flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{drawerCustomer.name}</h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">{[drawerCustomer.phone, drawerCustomer.email].filter(Boolean).join(' · ') || 'No contact'}</p>
              </div>
              <button type="button" onClick={() => setDrawerCustomer(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">Total Paid</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatMoney(drawerCustomer.totalPaidBdt)}</div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="text-slate-500">Pending</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-amber-700 dark:text-amber-400">{formatMoney(drawerCustomer.pendingAmountBdt)}</div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Payment History ({drawerCustomer.transactions.length})</div>
              {drawerCustomer.transactions.map((t) => (
                <div key={t.id} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{t.invoiceNumber || t.id}</span>
                    <StatusInline status={t.status} />
                  </div>
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="text-slate-500">{t.provider}{t.reference ? ` · ${t.reference}` : ''}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(t.amount, t.currency)}</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">{formatDateTimeDhaka(t.createdAt)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ================= PRIVATE PROOF VIEWER MODAL ================= */}
      {viewingProof ? (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1320] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{viewingProof.fileName}</div>
                <div className="text-[11px] text-slate-500">{viewingProof.mimeType} · {viewingProof.status}</div>
              </div>
              <button type="button" onClick={() => setViewingProof(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex max-h-[70vh] items-center justify-center overflow-auto bg-slate-100 dark:bg-slate-950 p-4">
              {viewingProof.mimeType.startsWith('image/') ? (
                <img src={viewingProof.signedUrl} alt={viewingProof.fileName} className="max-h-[65vh] rounded object-contain" />
              ) : (
                <a href={viewingProof.signedUrl} target="_blank" rel="noreferrer" className={primaryBtnCls}>
                  <ExternalLink className="h-3.5 w-3.5" /> Open Proof File
                </a>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
};
