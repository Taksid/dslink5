import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Mail,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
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
  getDSLinkPayStatusMeta,
} from '../lib/dslinkPayConfig';
import { RENTAL_SUBSCRIPTION_PLANS, RentalSubscriptionPlanConfig } from '../lib/dslinkPayRules';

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
}

export const AdminDSLinkPayPanel: React.FC<AdminDSLinkPayPanelProps> = ({
  adminEmail,
  onNavigate,
}) => {
  const [orders, setOrders] = useState<AdminOrderWithPay[]>([]);
  const [requests, setRequests] = useState<DSLinkPayRequestAdmin[]>([]);
  const [pendingPayments, setPendingPayments] = useState<DSLinkPayRequestAdmin[]>([]);
  const [invoices, setInvoices] = useState<DSLinkInvoiceRecord[]>([]);
  const [emailJobs, setEmailJobs] = useState<DSLinkPayEmailJob[]>([]);
  const [diagnostics, setDiagnostics] = useState<DSLinkPayConfigDiagnostics | null>(null);
  const [rentalPlans, setRentalPlans] = useState<readonly RentalSubscriptionPlanConfig[]>(
    RENTAL_SUBSCRIPTION_PLANS
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Staff payment request creator state
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [paymentType, setPaymentType] = useState<DSLinkPayType>('full');
  const [advanceAmountInput, setAdvanceAmountInput] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('72');
  const [staffNote, setStaffNote] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(RENTAL_SUBSCRIPTION_PLANS[0].id);
  const [billingPeriod, setBillingPeriod] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [creating, setCreating] = useState(false);
  const [latestCreated, setLatestCreated] = useState<DSLinkPayRequestAdmin | null>(null);

  // Action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [fundsConfirmedMap, setFundsConfirmedMap] = useState<Record<string, boolean>>({});
  const [verifiedAmountMap, setVerifiedAmountMap] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [quoteTotalInput, setQuoteTotalInput] = useState('');
  const [quoteReasonInput, setQuoteReasonInput] = useState('');
  const [updatingQuote, setUpdatingQuote] = useState(false);
  const [selectedRevisionMap, setSelectedRevisionMap] = useState<Record<string, number>>({});
  const [loadingProofId, setLoadingProofId] = useState<string | null>(null);
  const [viewingProof, setViewingProof] = useState<{
    fileName: string;
    mimeType: string;
    signedUrl: string;
    status: string;
  } | null>(null);

  const handleViewPaymentProof = async (proofId: string) => {
    const email = adminEmail.trim();
    if (!email || !proofId) return;
    setLoadingProofId(proofId);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(email);
      const res = await fetch(`/api/admin/dslink-pay/proofs/${encodeURIComponent(proofId)}/signed-url`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.signedUrl) {
        setError(data?.error || 'Could not load signed URL for payment proof.');
        return;
      }
      setViewingProof({
        fileName: data.fileName || 'payment-proof',
        mimeType: data.mimeType || 'image/png',
        signedUrl: data.signedUrl,
        status: data.status || 'pending_verification',
      });
    } catch {
      setError('Network error while requesting payment proof signed URL.');
    } finally {
      setLoadingProofId(null);
    }
  };

  const fetchDSLinkPayData = useCallback(async () => {
    const email = adminEmail.trim();
    if (!email) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(email);
      const res = await fetch('/api/admin/dslink-pay/orders', {
        headers,
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not load DSLink Pay orders.');
        return;
      }
      const nextOrders: AdminOrderWithPay[] = data.orders || [];
      setOrders(nextOrders);
      setRequests(data.paymentRequests || []);
      setPendingPayments(data.pendingPayments || []);
      setInvoices(data.invoices || []);
      setEmailJobs(data.emailJobs || []);
      if (data.diagnostics) setDiagnostics(data.diagnostics);
      if (Array.isArray(data.rentalPlans) && data.rentalPlans.length > 0) {
        setRentalPlans(data.rentalPlans);
      }
      setSelectedOrderId((prev) => {
        if (prev && nextOrders.some((o) => o.orderId === prev)) return prev;
        const firstUnpaid = nextOrders.find((o) => o.remainingBalanceAmount > 0);
        return firstUnpaid?.orderId || nextOrders[0]?.orderId || '';
      });
    } catch {
      setError('Failed to connect to DSLink Pay admin API.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  useEffect(() => {
    fetchDSLinkPayData();
  }, [fetchDSLinkPayData]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.orderId === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrder) return;
    if (selectedOrder.isRentalOrder && paymentType === 'advance') {
      setPaymentType('full');
    }
    if (!selectedOrder.isRentalOrder && paymentType === 'subscription') {
      setPaymentType('full');
    }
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

  const handleCopyLink = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setError(null);
    setNotice(null);

    if (paymentType !== 'subscription' && selectedOrder.remainingBalanceAmount <= 0) {
      setError('এই অর্ডারটি ইতিমধ্যে সম্পূর্ণ পরিশোধিত।');
      return;
    }

    setCreating(true);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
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
        setError(data?.error || 'Could not create DSLink Pay link.');
        return;
      }
      setLatestCreated(data.paymentRequest);
      setNotice(
        data.message ||
          `অর্ডার #${selectedOrder.orderId}-এর জন্য DSLink Pay লিংক তৈরি হয়েছে (${formatPayAmount(
            data.paymentRequest.requestedAmount,
            data.paymentRequest.currency
          )} ${data.paymentRequest.currency})।`
      );
      setAdvanceAmountInput('');
      setStaffNote('');
      await fetchDSLinkPayData();
    } catch {
      setError('Network error while creating payment request.');
    } finally {
      setCreating(false);
    }
  };

  const handleRequestAction = async (
    reqItem: DSLinkPayRequestAdmin,
    action: 'verify' | 'reject' | 'cancel' | 'expire' | 'reissue'
  ) => {
    setError(null);
    setNotice(null);

    const reasonInput = (reasonMap[reqItem.id] || '').trim();
    if (action === 'verify' && !fundsConfirmedMap[reqItem.id]) {
      setError('Please confirm funds have been received before approving this manual payment.');
      return;
    }
    if (action === 'reject' && !reasonInput) {
      setError('Please enter a rejection reason so the customer knows why to resubmit.');
      return;
    }

    setBusyId(reqItem.id);
    try {
      let payload: Record<string, unknown> = {};
      if (action === 'verify') {
        const rawAmt = verifiedAmountMap[reqItem.id];
        const parsedAmt =
          rawAmt !== undefined && rawAmt.trim() !== '' ? Number(rawAmt) : reqItem.requestedAmount;
        payload = {
          confirmFundsReceived: true,
          verifiedAmount: Number.isFinite(parsedAmt) && parsedAmt > 0 ? parsedAmt : reqItem.requestedAmount,
        };
      } else if (action === 'reject') {
        payload = { reason: reasonInput };
      } else if (action === 'cancel') {
        payload = { reason: reasonInput || 'পেমেন্ট রিকোয়েস্ট DSLink টিম দ্বারা বাতিল করা হয়েছে।' };
      }
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/requests/${encodeURIComponent(reqItem.id)}/${action}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || `Action "${action}" failed.`);
        return;
      }
      if (action === 'reissue' && data.paymentRequest) {
        setLatestCreated(data.paymentRequest);
      }
      setNotice(
        data.message ||
          `Payment request #${reqItem.requestRef} updated (${action}).`
      );
      await fetchDSLinkPayData();
    } catch {
      setError('Network error executing payment action.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkRentalDelivered = async (order: AdminOrderWithPay) => {
    setError(null);
    setNotice(null);
    setBusyId(`deliver-${order.orderId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/orders/${encodeURIComponent(order.orderId)}/mark-delivered`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            planId: selectedPlanId,
            billingPeriod,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not mark rental order delivered.');
        return;
      }
      if (data.subscriptionPaymentRequest) {
        setLatestCreated(data.subscriptionPaymentRequest);
      }
      setNotice(
        data.subscriptionReused
          ? `Order #${order.orderId} marked Delivered and reused existing subscription payment link.`
          : `Order #${order.orderId} marked Delivered and issued single subscription payment link.`
      );
      await fetchDSLinkPayData();
    } catch {
      setError('Network error marking order delivered.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryEmail = async (jobId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(`email-${jobId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/email-jobs/${encodeURIComponent(jobId)}/retry`,
        {
          method: 'POST',
          headers,
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Email retry failed.');
        return;
      }
      setNotice(`Email job ${jobId} retried (status: ${data.emailJob?.status || 'updated'}).`);
      await fetchDSLinkPayData();
    } catch {
      setError('Network error retrying email.');
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueOrResendInvoice = async (
    orderId: string,
    opts?: { resendOnly?: boolean; revision?: number }
  ) => {
    setError(null);
    setNotice(null);
    const key = `invoice-${orderId}-${opts?.resendOnly ? 'resend' : 'issue'}`;
    setBusyId(key);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/orders/${encodeURIComponent(orderId)}/issue-invoice`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            resendOnly: Boolean(opts?.resendOnly),
            ...(opts?.revision ? { revision: opts.revision } : {}),
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not issue or resend invoice PDF.');
        return;
      }
      setNotice(
        data.reusedExistingRevision
          ? `Resent existing invoice ${data.invoiceNumber} (Rev #${data.revision}) to customer & admin without creating a new revision.`
          : `Issued invoice ${data.invoiceNumber} (Rev #${data.revision}) and emailed PDF to customer & admin.`
      );
      await fetchDSLinkPayData();
    } catch {
      setError('Network error issuing/resending invoice.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmOrder = async (orderId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(`confirm-order-${orderId}`);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/orders/${encodeURIComponent(orderId)}/confirm`,
        {
          method: 'POST',
          headers,
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not confirm order.');
        return;
      }
      setNotice(
        `Order #${orderId} confirmed and invoice ${data.invoiceNumber} (Rev #${data.revision}) emailed to customer & admin.`
      );
      await fetchDSLinkPayData();
    } catch {
      setError('Network error confirming order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateOrderQuote = async () => {
    if (!selectedOrder || updatingQuote) return;
    const parsedTotal = Number(quoteTotalInput);
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setError('অনুগ্রহ করে সঠিক নতুন মোট পরিমাণ (Total Amount) লিখুন।');
      return;
    }
    setError(null);
    setNotice(null);
    setUpdatingQuote(true);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/dslink-pay/orders/${encodeURIComponent(selectedOrder.orderId)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            totalAmount: parsedTotal,
            reason: quoteReasonInput.trim() || 'Finalized quote updated by DSLink staff',
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not update order quote.');
        return;
      }
      if (data.paymentRequest) {
        setLatestCreated(data.paymentRequest);
      }
      setNotice(
        `Order #${selectedOrder.orderId} quote updated to ${formatPayAmount(parsedTotal, selectedOrder.currency)} ${selectedOrder.currency}; previous active link revoked and new link issued.`
      );
      setQuoteTotalInput('');
      setQuoteReasonInput('');
      await fetchDSLinkPayData();
    } catch {
      setError('Network error updating order quote.');
    } finally {
      setUpdatingQuote(false);
    }
  };

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'ALL') return requests;
    if (statusFilter === 'reconciliation') return requests.filter((r) => Boolean(r.reconciliationRequired));
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const underReviewList = useMemo(
    () => pendingPayments.filter((r) => r.status === 'under_review'),
    [pendingPayments]
  );
  const rentalOrders = useMemo(() => orders.filter((o) => o.isRentalOrder), [orders]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-4">
          <div className="text-slate-300">চূড়ান্ত অর্ডার (Final Orders)</div>
          <div className="text-2xl font-mono font-bold text-white mt-1 tabular-nums">
            {orders.length}
          </div>
        </div>
        <div className="rounded-xl border border-amber-400/50 bg-[#0b0f17] p-4">
          <div className="text-amber-200">Pending Payments (TrxID জমা)</div>
          <div className="text-2xl font-mono font-bold text-amber-300 mt-1 tabular-nums">
            {underReviewList.length}
          </div>
        </div>
        <div className="rounded-xl border border-cyan-400/40 bg-[#0b0f17] p-4">
          <div className="text-cyan-200">সক্রিয় পেমেন্ট লিংক</div>
          <div className="text-2xl font-mono font-bold text-cyan-300 mt-1 tabular-nums">
            {requests.filter((r) => r.status === 'pending').length}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-400/40 bg-[#0b0f17] p-4">
          <div className="text-emerald-200">নিশ্চিতকৃত (Paid)</div>
          <div className="text-2xl font-mono font-bold text-emerald-300 mt-1 tabular-nums">
            {requests.filter((r) => r.status === 'paid').length}
          </div>
        </div>
      </div>

      {/* CONFIGURATION DIAGNOSTICS STRIP */}
      {diagnostics && (
        <section className="rounded-xl border border-slate-700 bg-[#0b0f17] p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>DSLink Pay Configuration Diagnostics</span>
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              <span
                className={`px-2 py-0.5 rounded border ${
                  diagnostics.stripeEnabled && diagnostics.stripeSecretConfigured
                    ? 'border-emerald-400/50 text-emerald-200 bg-emerald-950/30'
                    : 'border-slate-600 text-slate-300 bg-slate-900'
                }`}
              >
                Stripe: {diagnostics.stripeEnabled ? 'ENABLED' : 'DISABLED (PROD SAFE)'}
              </span>
              <span
                className={`px-2 py-0.5 rounded border ${
                  diagnostics.emailApiConfigured
                    ? 'border-emerald-400/50 text-emerald-200 bg-emerald-950/30'
                    : 'border-amber-400/50 text-amber-200 bg-amber-950/30'
                }`}
              >
                Email API: {diagnostics.emailApiConfigured ? 'CONFIGURED' : 'MISSING RESEND_API_KEY'}
              </span>
              <span className="px-2 py-0.5 rounded border border-slate-700 text-slate-200 bg-[#04070c]">
                Rental Ship: ৳{diagnostics.rentalShippingFeeBdt} ({diagnostics.rentalActivationCollectionRule})
              </span>
              <span className="px-2 py-0.5 rounded border border-slate-700 text-slate-200 bg-[#04070c]">
                Intl Ship: ${diagnostics.internationalShippingUsd.toFixed(2)} USD
              </span>
            </div>
          </div>
          {diagnostics.warnings.length > 0 && (
            <ul className="list-disc pl-5 space-y-1 text-amber-200/90">
              {diagnostics.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/50 bg-rose-950/35 p-4 text-xs sm:text-sm text-rose-100 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/50 bg-emerald-950/30 p-4 text-xs sm:text-sm text-emerald-100 flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* DEDICATED PENDING PAYMENTS QUEUE (Submitted TrxIDs + Checkout Drafts) */}
      <section className="rounded-2xl border border-amber-400/45 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-300" aria-hidden="true" />
              <span>Pending Payments — যাচাই অপেক্ষমাণ পেমেন্ট ({underReviewList.length})</span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              গ্রাহক TrxID জমা দেওয়ার পর এখানে দেখা যাবে। Confirm করলে চূড়ান্ত অর্ডার তৈরি/আপডেট হবে এবং Confirmation ইমেইল পাঠানো হবে।
            </p>
          </div>
          <button
            type="button"
            onClick={fetchDSLinkPayData}
            disabled={loading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-600 bg-[#04070c] hover:border-cyan-400 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-300 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>রিফ্রেশ</span>
          </button>
        </div>

        {underReviewList.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-300 py-2">
            এই মুহূর্তে যাচাইয়ের জন্য কোনো জমাকৃত TrxID নেই।
          </p>
        ) : (
          <div className="space-y-3">
            {underReviewList.map((pr) => {
              const isBusy = busyId === pr.id;
              const verifiedInputVal =
                verifiedAmountMap[pr.id] !== undefined
                  ? verifiedAmountMap[pr.id]
                  : String(pr.requestedAmount);
              const parsedVerified = Number(verifiedInputVal);
              const hasMismatch =
                Number.isFinite(parsedVerified) &&
                parsedVerified > 0 &&
                Math.abs(parsedVerified - pr.requestedAmount) > 0.005;
              const linkedOrder = orders.find((o) => o.orderId === pr.orderId);
              const customerName = pr.draft?.customerName || linkedOrder?.customerName;
              const customerPhone = pr.draft?.phone || linkedOrder?.phone;
              const customerEmail = pr.draft?.email || linkedOrder?.email;

              return (
                <article
                  key={`pending-${pr.id}`}
                  className="rounded-xl border border-amber-400/35 bg-[#04070c] p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-white">
                          #{pr.orderId || pr.requestRef}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-400/50 text-amber-200 font-bold">
                          পেমেন্ট যাচাই চলছে
                        </span>
                        {pr.paymentPlanMode === 'advance_30' && (
                          <span className="px-2 py-0.5 rounded bg-cyan-950/50 border border-cyan-400/40 text-cyan-200 font-mono">
                            30% ADVANCE
                          </span>
                        )}
                        {pr.invoiceNumber && (
                          <a
                            href={`/api/invoices/${encodeURIComponent(pr.invoiceNumber)}/pdf?adminEmail=${encodeURIComponent(adminEmail.trim())}${pr.invoiceRevision ? `&revision=${pr.invoiceRevision}` : ''}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-cyan-400/40 text-cyan-200 font-mono hover:border-cyan-300"
                          >
                            <Download className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {pr.invoiceNumber}
                              {pr.invoiceRevision ? ` (Rev #${pr.invoiceRevision})` : ''}
                            </span>
                          </a>
                        )}
                      </div>
                      <p className="text-slate-300">{pr.productSummary}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-base font-extrabold text-amber-200">
                        Expected: {formatPayAmount(pr.requestedAmount, pr.currency)} {pr.currency}
                      </div>
                      {pr.submittedAt && (
                        <div className="text-[11px] text-slate-400">
                          Submitted: {new Date(pr.submittedAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-lg border border-slate-800 bg-[#0b0f17] p-3 font-mono">
                    <div>
                      <span className="text-slate-400 block">TrxID / Bank Ref</span>
                      <span className="text-cyan-200 font-bold break-all">{pr.submittedTrxId || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Method / Provider</span>
                      <span className="text-white">{pr.selectedInstitutionName || pr.submittedMethod || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sender Bank</span>
                      <span className="text-white">{pr.senderBankName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Destination / Currency</span>
                      <span className="text-white">
                        {pr.countryName || pr.countryCode} ({pr.currency})
                      </span>
                    </div>
                  </div>

                  {(customerName || pr.draft) && (
                    <div className="rounded-lg border border-slate-800 bg-[#0b0f17] p-3 text-xs text-slate-300 space-y-1">
                      <div className="font-bold text-slate-100">Customer Details:</div>
                      <div>
                        {customerName || '—'}
                        {customerPhone ? ` · ${customerPhone}` : ''}
                        {customerEmail ? ` · ${customerEmail}` : ''}
                      </div>
                      {pr.draft?.address && <div className="text-slate-400">{pr.draft.address}</div>}
                    </div>
                  )}

                  {Array.isArray(pr.paymentProofs) && pr.paymentProofs.length > 0 && (
                    <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-3 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                        Uploaded Payment Proof ({pr.paymentProofs.length}) · Private Storage
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {pr.paymentProofs.map((proof) => (
                          <button
                            key={proof.id}
                            type="button"
                            disabled={loadingProofId === proof.id}
                            onClick={() => handleViewPaymentProof(proof.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-[#04070c] hover:bg-cyan-950/60 text-cyan-200 font-semibold text-xs cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {loadingProofId === proof.id ? 'Loading…' : `View Proof: ${proof.fileName}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Funds Confirmation + Verified Amount Reconciliation Controls */}
                  <div className="rounded-lg border border-slate-800 bg-[#0b0f17] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(fundsConfirmedMap[pr.id])}
                          onChange={(e) =>
                            setFundsConfirmedMap((prev) => ({ ...prev, [pr.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
                        />
                        <span>Funds received confirmed in merchant account / bank statement</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`verified-amt-${pr.id}`}
                          className="text-slate-300 font-semibold whitespace-nowrap"
                        >
                          Received ({pr.currency}):
                        </label>
                        <input
                          id={`verified-amt-${pr.id}`}
                          type="number"
                          step={pr.currency === 'USD' ? '0.01' : '1'}
                          value={verifiedInputVal}
                          onChange={(e) =>
                            setVerifiedAmountMap((prev) => ({ ...prev, [pr.id]: e.target.value }))
                          }
                          className="w-32 min-h-[36px] px-2.5 py-1 rounded-lg bg-[#04070c] border border-slate-600 font-mono text-white text-xs outline-none"
                        />
                      </div>
                    </div>

                    {hasMismatch && (
                      <div className="rounded-md border border-amber-400/50 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
                        <span>
                          Amount mismatch detected (Expected {formatPayAmount(pr.requestedAmount, pr.currency)}, Received {formatPayAmount(parsedVerified, pr.currency)}) — approving will post the verified amount and flag this order for reconciliation.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isBusy || !fundsConfirmedMap[pr.id]}
                      onClick={() => handleRequestAction(pr, 'verify')}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Approve &amp; Confirm Payment</span>
                    </button>

                    <input
                      type="text"
                      value={reasonMap[pr.id] || ''}
                      onChange={(e) =>
                        setReasonMap((prev) => ({ ...prev, [pr.id]: e.target.value }))
                      }
                      placeholder="Rejection reason (required to reject)..."
                      className="min-h-[42px] px-3 py-1.5 rounded-lg bg-[#0b0f17] border border-slate-700 text-white placeholder:text-slate-400 outline-none flex-1 min-w-[200px]"
                    />

                    <button
                      type="button"
                      disabled={isBusy || !(reasonMap[pr.id] || '').trim()}
                      onClick={() => handleRequestAction(pr, 'reject')}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-400/60 bg-amber-950/30 hover:bg-amber-950/50 text-amber-200 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Reject &amp; Allow Resubmit</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRequestAction(pr, 'cancel')}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 hover:bg-rose-500/30 text-rose-200 font-bold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                  </div>

                  {Array.isArray(pr.reviewHistory) && pr.reviewHistory.length > 0 && (
                    <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                      <div className="font-bold text-slate-300">Review History:</div>
                      {pr.reviewHistory.map((h, i) => (
                        <div key={i} className="font-mono">
                          {new Date(h.at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })} · {h.action} ({h.actor})
                          {h.reference ? ` · Ref: ${h.reference}` : ''}
                          {h.reason ? ` · Reason: ${h.reason}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* STAFF PAYMENT REQUEST CREATOR: "পেমেন্ট রিকোয়েস্ট তৈরি করুন" */}
      <section className="rounded-2xl border border-cyan-400/40 bg-[#0b0f17] p-5 sm:p-6 space-y-5">
        <div className="border-b border-slate-800 pb-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Link2 className="w-5 h-5 text-cyan-300" aria-hidden="true" />
            <span>পেমেন্ট রিকোয়েস্ট তৈরি করুন (Full / Advance / Remaining / Subscription)</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            বিদ্যমান অর্ডারের জন্য পূর্ণ, অগ্রিম, বাকি ব্যালেন্স বা রেন্টাল সাবস্ক্রিপশন DSLink Pay লিংক তৈরি করুন।
          </p>
        </div>

        {orders.length === 0 ? (
          <p className="text-sm text-slate-300">
            এখনো কোনো চূড়ান্ত অর্ডার তৈরি হয়নি। Pending Payments থেকে Confirm করলে অর্ডার এখানে যুক্ত হবে।
          </p>
        ) : (
          <form onSubmit={handleCreateRequest} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label htmlFor="admin-pay-order-select" className="block text-xs font-semibold text-slate-200 mb-1.5">
                  অর্ডার নির্বাচন করুন *
                </label>
                <select
                  id="admin-pay-order-select"
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3 py-2 text-xs sm:text-sm text-white outline-none"
                >
                  {orders.map((o) => (
                    <option key={o.orderId} value={o.orderId}>
                      #{o.orderId} ({o.countryCode}/{o.currency}) — {o.customerName} — বাকি:{' '}
                      {formatPayAmount(o.remainingBalanceAmount, o.currency)} / মোট:{' '}
                      {formatPayAmount(o.totalAmount, o.currency)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'full', label: 'Full', disabled: !selectedOrder || selectedOrder.remainingBalanceAmount <= 0 },
                    {
                      id: 'advance',
                      label: 'Advance',
                      disabled: !selectedOrder || selectedOrder.isRentalOrder || selectedOrder.remainingBalanceAmount <= 1,
                    },
                    {
                      id: 'remaining',
                      label: 'Remaining',
                      disabled: !selectedOrder || selectedOrder.remainingBalanceAmount <= 0,
                    },
                    {
                      id: 'subscription',
                      label: 'Subscription',
                      disabled: !selectedOrder || !selectedOrder.isRentalOrder,
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => setPaymentType(opt.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      paymentType === opt.id
                        ? 'border-cyan-400 bg-cyan-950/40 text-white'
                        : 'border-slate-700 bg-[#04070c] text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {paymentType === 'advance' && selectedOrder && (
                <div>
                  <label htmlFor="admin-pay-advance-amount" className="block text-xs font-semibold text-slate-200 mb-1.5">
                    অগ্রিম পরিমাণ ({selectedOrder.currency}) *
                  </label>
                  <input
                    id="admin-pay-advance-amount"
                    type="number"
                    step={selectedOrder.currency === 'USD' ? '0.01' : '1'}
                    min={selectedOrder.currency === 'USD' ? 0.5 : 1}
                    required
                    value={advanceAmountInput}
                    onChange={(e) => setAdvanceAmountInput(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3 py-2 text-sm font-mono text-white outline-none"
                  />
                </div>
              )}

              {paymentType === 'subscription' && selectedOrder?.isRentalOrder && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-sub-plan" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Subscription Plan (BDT)
                    </label>
                    <select
                      id="admin-sub-plan"
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 px-3 py-2 text-xs text-white outline-none"
                    >
                      {rentalPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ৳{p.monthlyFeeBdt.toLocaleString('en-US')}/mo
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="admin-sub-period" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      Billing Period (YYYY-MM)
                    </label>
                    <input
                      id="admin-sub-period"
                      type="text"
                      value={billingPeriod}
                      onChange={(e) => setBillingPeriod(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 px-3 py-2 text-xs font-mono text-white outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-pay-expiry" className="block text-xs font-semibold text-slate-200 mb-1.5">
                    লিংকের মেয়াদ
                  </label>
                  <select
                    id="admin-pay-expiry"
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 px-3 py-2 text-xs text-white outline-none"
                  >
                    <option value="24">২৪ ঘণ্টা</option>
                    <option value="72">৭২ ঘণ্টা</option>
                    <option value="168">৭ দিন</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="admin-pay-note" className="block text-xs font-semibold text-slate-200 mb-1.5">
                    Internal Staff Note
                  </label>
                  <input
                    id="admin-pay-note"
                    type="text"
                    value={staffNote}
                    onChange={(e) => setStaffNote(e.target.value)}
                    placeholder="Optional note..."
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-700 bg-[#04070c] p-4 space-y-3 text-xs">
              <div className="font-bold text-cyan-200 uppercase">Preview Before Finalizing</div>
              {selectedOrder && (
                <dl className="space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-slate-400">Order</dt>
                    <dd className="text-white font-bold">#{selectedOrder.orderId}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-400">Destination</dt>
                    <dd className="text-white">
                      {selectedOrder.countryCode} ({previewCurrency})
                    </dd>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-800 text-sm">
                    <dt className="text-cyan-200 font-bold">Amount Due</dt>
                    <dd className="text-white font-extrabold">
                      {formatPayAmount(previewRequestedAmount, previewCurrency)} {previewCurrency}
                    </dd>
                  </div>
                </dl>
              )}
              <button
                type="submit"
                disabled={creating || !selectedOrder}
                className="w-full min-h-[46px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-[#04131a] font-extrabold text-sm cursor-pointer"
              >
                {creating ? 'লিংক তৈরি হচ্ছে...' : 'পেমেন্ট রিকোয়েস্ট তৈরি করুন'}
              </button>

              {selectedOrder && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold text-slate-300">
                    Update Finalized Quote (Revokes Old Link &amp; Issues New)
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step={selectedOrder.currency === 'USD' ? '0.01' : '1'}
                      value={quoteTotalInput}
                      onChange={(e) => setQuoteTotalInput(e.target.value)}
                      placeholder={`New total (${selectedOrder.currency})`}
                      className="min-h-[38px] w-1/2 rounded-lg bg-[#0b0f17] border border-slate-700 px-2.5 text-xs font-mono text-white outline-none"
                    />
                    <input
                      type="text"
                      value={quoteReasonInput}
                      onChange={(e) => setQuoteReasonInput(e.target.value)}
                      placeholder="Quote change reason"
                      className="min-h-[38px] w-1/2 rounded-lg bg-[#0b0f17] border border-slate-700 px-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={updatingQuote || !quoteTotalInput.trim()}
                    onClick={handleUpdateOrderQuote}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-400/50 bg-amber-950/30 hover:bg-amber-950/50 text-amber-200 font-bold text-xs cursor-pointer disabled:opacity-50"
                  >
                    {updatingQuote ? 'Updating Quote...' : 'Update Quote, Revoke Old & Reissue Link'}
                  </button>
                </div>
              )}
            </div>
          </form>
        )}

        {latestCreated && (
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/20 p-4 space-y-3">
            <div className="text-sm font-bold text-emerald-200">
              DSLink Pay লিংক প্রস্তুত — #{latestCreated.requestRef} (
              {formatPayAmount(latestCreated.requestedAmount, latestCreated.currency)}{' '}
              {latestCreated.currency})
            </div>
            <div className="rounded-lg bg-[#04070c] border border-slate-700 px-3 py-2 font-mono text-xs text-cyan-200 break-all">
              {latestCreated.payUrl}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopyLink(`latest-${latestCreated.id}`, latestCreated.payUrl)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
              >
                {copiedId === `latest-${latestCreated.id}` ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>লিংক কপি করুন</span>
                  </>
                )}
              </button>
              <a
                href={latestCreated.whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold text-xs"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp-এ শেয়ার করুন</span>
              </a>
              <button
                type="button"
                onClick={() =>
                  onNavigate
                    ? onNavigate(latestCreated.payPath)
                    : window.location.assign(latestCreated.payPath)
                }
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-600 bg-[#04070c] text-white font-semibold text-xs cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                <span>খুলুন</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* RENTAL DELIVERY & SINGLE SUBSCRIPTION LINK SECTION */}
      {rentalOrders.length > 0 && (
        <section className="rounded-2xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-cyan-300" aria-hidden="true" />
            <span>Rental Orders — Delivery &amp; Subscription Billing ({rentalOrders.length})</span>
          </h2>
          <div className="space-y-2.5">
            {rentalOrders.map((ro) => (
              <div
                key={`rental-${ro.orderId}`}
                className="rounded-xl border border-slate-700 bg-[#04070c] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-mono font-bold text-white">
                    #{ro.orderId} · {ro.customerName} ({ro.fulfillmentStatus})
                  </div>
                  <div className="text-slate-300">
                    Subscription: {ro.subscriptionPaymentStatus || 'Not Billed Yet'}
                    {ro.activeSubscriptionPlan ? ` · ${ro.activeSubscriptionPlan} (${ro.subscriptionBillingPeriod})` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === `deliver-${ro.orderId}`}
                  onClick={() => handleMarkRentalDelivered(ro)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer disabled:opacity-50"
                >
                  <PackageCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Mark Delivered &amp; Issue Subscription Link</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ALL PAYMENT REQUESTS HISTORY */}
      <section className="rounded-2xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-300" aria-hidden="true" />
            <span>সকল পেমেন্ট রিকোয়েস্ট ({filteredRequests.length})</span>
          </h2>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'under_review', label: 'Pending Review' },
              { id: 'paid', label: 'Approved / Paid' },
              { id: 'rejected', label: 'Rejected' },
              { id: 'reconciliation', label: 'Reconciliation' },
              { id: 'pending', label: 'Awaiting' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'bg-[#04070c] border border-slate-700 text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredRequests.map((pr) => {
            const meta = getDSLinkPayStatusMeta(pr.status);
            const isBusy = busyId === pr.id;
            return (
              <article
                key={pr.id}
                className="rounded-xl border border-slate-700 bg-[#04070c] p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-white">
                        #{pr.orderId || pr.requestRef}
                      </span>
                      {pr.invoiceNumber && (
                        <span className="px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-950/30 font-mono text-[11px] text-cyan-200">
                          {pr.invoiceNumber}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded border border-slate-600 bg-slate-900 text-slate-200 font-bold">
                        {meta.labelBn}
                      </span>
                      {pr.reconciliationRequired && (
                        <span className="px-2 py-0.5 rounded border border-amber-400/60 bg-amber-950/40 text-amber-200 font-bold">
                          RECONCILIATION FLAGGED
                        </span>
                      )}
                      <span className="font-mono text-slate-400 uppercase">
                        {pr.paymentType} · {pr.countryCode} · {pr.currency}
                      </span>
                    </div>
                    <p className="text-slate-300">{pr.productSummary}</p>
                    {pr.submittedTrxId && (
                      <p className="font-mono text-[11px] text-slate-400">
                        Ref: <span className="text-cyan-200">{pr.submittedTrxId}</span>
                        {pr.selectedInstitutionName ? ` · ${pr.selectedInstitutionName}` : ''}
                        {pr.senderBankName ? ` · Sender Bank: ${pr.senderBankName}` : ''}
                      </p>
                    )}
                    {pr.rejectionReason && (
                      <p className="text-[11px] text-rose-300">Rejection Reason: {pr.rejectionReason}</p>
                    )}
                    {pr.reconciliationNote && (
                      <p className="text-[11px] text-amber-300">{pr.reconciliationNote}</p>
                    )}
                  </div>
                  <div className="font-mono font-extrabold text-sm text-white tabular-nums">
                    {formatPayAmount(pr.requestedAmount, pr.currency)} {pr.currency}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(pr.id, pr.payUrl)}
                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-600 bg-[#0b0f17] text-slate-100 font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                    <span>{copiedId === pr.id ? 'কপি হয়েছে' : 'লিংক কপি করুন'}</span>
                  </button>
                  <a
                    href={pr.whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-emerald-200 font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp-এ শেয়ার করুন</span>
                  </a>
                  {pr.status !== 'paid' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRequestAction(pr, 'reissue')}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-cyan-400/40 text-cyan-200 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reissue</span>
                    </button>
                  )}
                  {(pr.status === 'pending' || pr.status === 'rejected') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRequestAction(pr, 'expire')}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-700 text-slate-300 hover:border-amber-400 cursor-pointer disabled:opacity-50"
                    >
                      <span>Expire</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* AUTOMATIC A4 PDF INVOICES & ORDER CONFIRMATION SECTION */}
      <section className="rounded-2xl border border-cyan-400/35 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyan-300" aria-hidden="true" />
              <span>A4 PDF Invoices &amp; Order Confirmations ({orders.length} Orders · {invoices.length} Invoices)</span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              প্রতিটি ড্রাফট বা অর্ডারের জন্য একটি ইউনিক ইনভয়েস নম্বর ব্যবহৃত হয়। Resend করলে বিদ্যমান PDF রিভিশন পুনরায় পাঠানো হয়।
            </p>
          </div>
        </div>

        {orders.length === 0 ? (
          <p className="text-xs text-slate-400">No finalized orders yet.</p>
        ) : (
          <div className="space-y-2.5">
            {orders.map((ord) => {
              const invRecord = invoices.find(
                (inv) => inv.orderId === ord.orderId || inv.invoiceNumber === ord.invoiceNumber
              );
              const invNo = invRecord?.invoiceNumber || ord.invoiceNumber;
              const revisions = invRecord?.revisions || [];
              const selectedRev =
                selectedRevisionMap[ord.orderId] ||
                invRecord?.latestRevision ||
                ord.latestInvoiceRevision ||
                1;

              return (
                <div
                  key={`inv-order-${ord.orderId}`}
                  className="rounded-xl border border-slate-700 bg-[#04070c] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-white">#{ord.orderId}</span>
                      <span className="text-slate-200 font-semibold">{ord.customerName}</span>
                      <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 font-mono text-[11px] text-cyan-200">
                        {ord.paymentStatus} · {formatPayAmount(ord.paidAmount, ord.currency)} / {formatPayAmount(ord.totalAmount, ord.currency)} {ord.currency}
                      </span>
                      {invNo && (
                        <span className="px-2 py-0.5 rounded border border-emerald-400/40 bg-emerald-950/30 font-mono text-[11px] text-emerald-200">
                          {invNo} (Rev #{selectedRev})
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400">
                      {ord.email || 'No customer email (Admin copy only)'} · {ord.phone}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {revisions.length > 1 && (
                      <select
                        aria-label={`Select invoice revision for order ${ord.orderId}`}
                        value={selectedRev}
                        onChange={(e) =>
                          setSelectedRevisionMap((prev) => ({
                            ...prev,
                            [ord.orderId]: Number(e.target.value),
                          }))
                        }
                        className="min-h-[36px] rounded-lg bg-[#0b0f17] border border-slate-600 px-2.5 text-xs font-mono text-white outline-none"
                      >
                        {revisions.map((r) => (
                          <option key={r.revision} value={r.revision}>
                            Rev #{r.revision} — {r.paymentStatusBadge}
                          </option>
                        ))}
                      </select>
                    )}

                    {invNo && (
                      <a
                        href={`/api/invoices/${encodeURIComponent(invNo)}/pdf?adminEmail=${encodeURIComponent(adminEmail.trim())}&revision=${selectedRev}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/50 bg-cyan-950/30 hover:bg-cyan-950/50 text-cyan-200 font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download PDF</span>
                      </a>
                    )}

                    {invNo && (
                      <button
                        type="button"
                        disabled={busyId === `invoice-${ord.orderId}-resend`}
                        onClick={() =>
                          handleIssueOrResendInvoice(ord.orderId, {
                            resendOnly: true,
                            revision: selectedRev,
                          })
                        }
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/30 hover:bg-emerald-950/50 text-emerald-200 font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Resend Rev #{selectedRev}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === `invoice-${ord.orderId}-issue`}
                      onClick={() =>
                        handleIssueOrResendInvoice(ord.orderId, { resendOnly: false })
                      }
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{invNo ? 'Issue New Revision' : 'Issue Invoice PDF'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === `confirm-order-${ord.orderId}`}
                      onClick={() => handleConfirmOrder(ord.orderId)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-600 bg-[#0b0f17] hover:border-cyan-400 text-slate-200 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                      <span>Send Order Confirmation</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* EMAIL DELIVERY OUTBOX & SAFE RETRY */}
      <section className="rounded-2xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Mail className="w-5 h-5 text-cyan-300" aria-hidden="true" />
          <span>Transactional Email Outbox — Resend REST API ({emailJobs.length})</span>
        </h2>
        {emailJobs.length === 0 ? (
          <p className="text-xs text-slate-400">No transactional emails queued yet.</p>
        ) : (
          <div className="space-y-2">
            {emailJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-xl border border-slate-700 bg-[#04070c] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-white">
                      #{job.orderId || job.ticketId || job.requestRef}
                    </span>
                    {job.recipientRole && (
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                          job.recipientRole === 'admin'
                            ? 'bg-purple-950/60 border border-purple-400/40 text-purple-200'
                            : 'bg-cyan-950/60 border border-cyan-400/40 text-cyan-200'
                        }`}
                      >
                        {job.recipientRole}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded border border-slate-600 bg-slate-900 font-mono text-[11px] text-slate-200">
                      {job.type} · {job.status} (attempts: {job.attempts})
                    </span>
                    {job.invoiceNumber && (
                      <span className="px-2 py-0.5 rounded border border-emerald-400/40 bg-emerald-950/25 font-mono text-[11px] text-emerald-200">
                        {job.invoiceNumber}
                        {job.invoiceRevision ? ` · Rev #${job.invoiceRevision}` : ''}
                      </span>
                    )}
                    {job.attachmentFileName && (
                      <span className="font-mono text-[11px] text-slate-400">
                        📎 {job.attachmentFileName}
                      </span>
                    )}
                  </div>
                  <div className="text-slate-300 truncate">
                    From: <span className="font-mono text-slate-400">{job.senderEmail || 'DevSpark Link <sales@devsparksoft.com.bd>'}</span> → To:{' '}
                    <span className="font-mono text-white">{job.recipientEmail || '(missing customer email)'}</span> — {job.subject}
                  </div>
                  {job.providerMessageId && (
                    <div className="font-mono text-[11px] text-emerald-300">
                      Provider Message ID: {job.providerMessageId}
                    </div>
                  )}
                  {job.lastError && <div className="text-amber-300 text-[11px]">{job.lastError}</div>}
                </div>
                {job.status !== 'sent' && job.status !== 'skipped_missing_email' && (
                  <button
                    type="button"
                    disabled={busyId === `email-${job.id}`}
                    onClick={() => handleRetryEmail(job.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/50 bg-cyan-950/30 hover:bg-cyan-950/50 text-cyan-200 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry Email</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      {viewingProof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Payment Proof Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingProof(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0b0f17] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{viewingProof.fileName}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  Private Signed URL (5-min expiry) · Status: {viewingProof.status}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingProof(null)}
                className="p-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Close proof preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#04070c] max-h-[75vh] overflow-auto flex items-center justify-center">
              {viewingProof.mimeType === 'application/pdf' ? (
                <iframe
                  src={viewingProof.signedUrl}
                  title={viewingProof.fileName}
                  className="w-full h-[65vh] rounded-lg border border-slate-800 bg-white"
                />
              ) : (
                <img
                  src={viewingProof.signedUrl}
                  alt={viewingProof.fileName}
                  className="max-w-full max-h-[68vh] object-contain rounded-lg border border-slate-800"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDSLinkPayPanel;
