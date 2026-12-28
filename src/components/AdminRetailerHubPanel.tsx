import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  ShieldCheck,
  Package,
  Zap,
  Wallet,
  CreditCard,
  RefreshCw,
  Copy,
  Check,
  Printer,
  Image as ImageIcon,
  X,
  AlertCircle,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';

export type AdminRetailerSubTab =
  | 'applications'
  | 'accounts'
  | 'orders'
  | 'activation-queue'
  | 'commission-ledger'
  | 'payout-requests';

interface AdminRetailerHubPanelProps {
  adminEmail: string;
  initialSubTab?: AdminRetailerSubTab;
}

const formatMinor = (minor: number, currency: 'BDT' | 'USD' = 'BDT') => {
  const val = (Number(minor || 0) / 100);
  if (currency === 'USD') {
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `৳${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
};

export const AdminRetailerHubPanel: React.FC<AdminRetailerHubPanelProps> = ({
  adminEmail,
  initialSubTab = 'applications',
}) => {
  const [subTab, setSubTab] = useState<AdminRetailerSubTab>(initialSubTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);

  const [data, setData] = useState<{
    applications: any[];
    activeAccounts: any[];
    orders: any[];
    activationQueue: any[];
    ledger: any[];
    payouts: any[];
    emailJobs: any[];
  }>({
    applications: [],
    activeAccounts: [],
    orders: [],
    activationQueue: [],
    ledger: [],
    payouts: [],
    emailJobs: [],
  });

  // Action draft states
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [trackingDraft, setTrackingDraft] = useState<Record<string, { courier: string; tracking: string }>>({});
  const [activationDraft, setActivationDraft] = useState<
    Record<string, { status: string; emailTriggered: boolean; note: string }>
  >({});
  const [payoutRefDraft, setPayoutRefDraft] = useState<Record<string, string>>({});

  // Photo viewer modal & Branded Label viewer modal (iframe-safe, never calls window.open)
  const [photoModal, setPhotoModal] = useState<{ fileName: string; dataUrl: string } | null>(null);
  const [labelModalHtml, setLabelModalHtml] = useState<string | null>(null);

  // Steadfast Courier booking & pickup workflow state (Bangladesh orders only)
  const [steadfastBusyId, setSteadfastBusyId] = useState<string | null>(null);
  const [steadfastModal, setSteadfastModal] = useState<{
    orderId: string;
    orderRef: string;
    configured: boolean;
    preview: any;
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    note: string;
  } | null>(null);

  // Ledger filters
  const [ledgerCurrencyFilter, setLedgerCurrencyFilter] = useState<'ALL' | 'BDT' | 'USD'>('ALL');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>('ALL');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadData = async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch('/api/admin/retailer-hub/overview', {
        headers,
        cache: 'no-store',
      });
      const text = await res.text();
      let json: any = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }
      if (!res.ok || !json?.success) {
        setError(
          json?.error || `Could not load Retailer Hub overview (HTTP ${res.status}).`
        );
      } else {
        setData({
          applications: json.applications || [],
          activeAccounts: json.activeAccounts || [],
          orders: json.orders || [],
          activationQueue: json.activationQueue || [],
          ledger: json.ledger || [],
          payouts: json.payouts || [],
          emailJobs: json.emailJobs || [],
        });
      }
    } catch (err: any) {
      setError(`Network error loading Retailer Hub data (${err?.message || 'retry'}).`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [adminEmail]);

  const handleApplicationAction = async (
    id: string,
    action: 'request_details' | 'verify' | 'approve' | 'resend_invite' | 'reject' | 'suspend' | 'reactivate'
  ) => {
    setError(null);
    setStatusMsg(null);
    setLastInviteUrl(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(`/api/admin/retailer-hub/applications/${encodeURIComponent(id)}/action`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          action,
          note: noteById[id] || '',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Application action failed.');
        return;
      }
      setStatusMsg(
        `Updated ${json.application?.businessName || id} (${json.application?.reference || ''}) → ${json.application?.status}`
      );
      if (json.setPasswordUrl) {
        setLastInviteUrl(json.setPasswordUrl);
      }
      await loadData();
    } catch {
      setError('Network error updating retailer application.');
    }
  };

  const handleViewPhoto = async (id: string) => {
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(`/api/admin/retailer-hub/applications/${encodeURIComponent(id)}/photo`, {
        headers,
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Storefront photo unavailable.');
        return;
      }
      setPhotoModal({
        fileName: json.fileName || 'storefront-photo',
        dataUrl: json.dataUrl,
      });
    } catch {
      setError('Failed to fetch private storefront photo.');
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    payload: {
      courierName?: string;
      trackingNumber?: string;
      fulfillmentStatus?: string;
      paymentStatus?: string;
    }
  ) => {
    setError(null);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(`/api/admin/retailer-hub/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Failed to update retailer order.');
        return;
      }
      setStatusMsg(
        `Order ${json.order.orderRef} updated · Fulfillment: ${json.order.fulfillmentStatus} · Payment: ${json.order.paymentStatus} · Commission: ${json.order.commissionStatus}`
      );
      await loadData();
    } catch {
      setError('Network error updating retailer order.');
    }
  };

  const handleOpenParcelLabel = async (orderId: string) => {
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(`/api/admin/retailer-hub/orders/${encodeURIComponent(orderId)}/label`, {
        headers,
      });
      if (!res.ok) {
        setError('Could not load branded parcel label.');
        return;
      }
      const html = await res.text();
      setLabelModalHtml(html);
    } catch {
      setError('Network error loading parcel label.');
    }
  };

  const handleOpenSteadfastPreview = async (orderId: string, orderRef: string) => {
    setError(null);
    setStatusMsg(null);
    setSteadfastBusyId(orderId);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(`/api/admin/steadfast/orders/${encodeURIComponent(orderId)}/preview`, {
        headers,
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not load Steadfast booking preview.');
        return;
      }
      setSteadfastModal({
        orderId,
        orderRef,
        configured: Boolean(json.configured),
        preview: json.preview,
        recipientName: json.preview?.recipientName || '',
        recipientPhone: json.preview?.normalizedPhone || '',
        recipientAddress: json.preview?.recipientAddress || '',
        note: `DSLink Order ${orderRef}`,
      });
    } catch {
      setError('Network error loading Steadfast booking preview.');
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleBookSteadfast = async () => {
    if (!steadfastModal) return;
    setError(null);
    setStatusMsg(null);
    setSteadfastBusyId(steadfastModal.orderId);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/steadfast/orders/${encodeURIComponent(steadfastModal.orderId)}/book`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            recipientName: steadfastModal.recipientName,
            recipientPhone: steadfastModal.recipientPhone,
            recipientAddress: steadfastModal.recipientAddress,
            note: steadfastModal.note,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Steadfast consignment booking failed.');
      } else {
        setStatusMsg(
          `Steadfast booked: CID #${json.shipment?.consignmentId || 'N/A'} · Tracking: ${json.shipment?.trackingCode || 'pending'} · COD: ৳${json.shipment?.codAmountBdt ?? 0}`
        );
        setSteadfastModal(null);
        await loadData();
      }
    } catch {
      setError('Network error booking Steadfast consignment.');
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleSteadfastAction = async (
    orderId: string,
    endpoint: 'sync-status' | 'reconcile' | 'pickup',
    payload?: Record<string, any>
  ) => {
    setError(null);
    setStatusMsg(null);
    setSteadfastBusyId(orderId);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(
        `/api/admin/steadfast/orders/${encodeURIComponent(orderId)}/${endpoint}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload || {}),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || `Steadfast ${endpoint} failed.`);
      } else {
        setStatusMsg(
          `Steadfast updated (${json.shipment?.milestone || 'ok'}) · Tracking: ${json.shipment?.trackingCode || 'N/A'}`
        );
        await loadData();
      }
    } catch {
      setError(`Network error running Steadfast ${endpoint}.`);
    } finally {
      setSteadfastBusyId(null);
    }
  };

  const handleActivationUpdate = async (order: any) => {
    setError(null);
    setStatusMsg(null);
    const draft = activationDraft[order.id] || {
      status: order.activationStatus || 'awaiting_review',
      emailTriggered: Boolean(order.officialStarlinkEmailTriggered),
      note: order.activationNote || '',
    };
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(`/api/admin/activation-queue/${encodeURIComponent(order.id)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          activationStatus: draft.status,
          officialStarlinkEmailTriggered: draft.emailTriggered,
          note: draft.note,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not update activation status.');
        return;
      }
      setStatusMsg(
        `Activation Queue updated for ${json.order.orderRef} → ${json.order.activationStatus}`
      );
      await loadData();
    } catch {
      setError('Network error updating Activation Queue.');
    }
  };

  const handlePayoutDecision = async (payoutId: string, status: 'paid' | 'failed') => {
    setError(null);
    setStatusMsg(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), {
        'Content-Type': 'application/json',
      });
      const res = await fetch(`/api/admin/retailer-hub/payouts/${encodeURIComponent(payoutId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          status,
          providerReference: status === 'paid' ? payoutRefDraft[payoutId] || '' : '',
          adminNote: payoutRefDraft[payoutId] || (status === 'failed' ? 'Payout transfer failed — funds released back to available balance.' : 'Paid by DSLink Finance'),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Could not update payout status.');
        return;
      }
      setStatusMsg(
        `Payout ${json.payout.payoutRef} marked ${json.payout.status}${status === 'failed' ? ' (reserved funds released back to available balance)' : ''}.`
      );
      await loadData();
    } catch {
      setError('Network error updating payout.');
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      setTimeout(() => setCopiedUrl(null), 2500);
    } catch {
      // fallback ignore
    }
  };

  const filteredLedger = useMemo(() => {
    return data.ledger.filter((entry) => {
      if (ledgerCurrencyFilter !== 'ALL' && entry.currency !== ledgerCurrencyFilter) return false;
      if (ledgerTypeFilter !== 'ALL' && entry.type !== ledgerTypeFilter) return false;
      return true;
    });
  }, [data.ledger, ledgerCurrencyFilter, ledgerTypeFilter]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar covering all 6 required admin screens */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b0f17] p-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'applications', label: `Retailer Applications (${data.applications.length})`, icon: Users },
              { id: 'accounts', label: `Retailer Accounts (${data.activeAccounts.length})`, icon: ShieldCheck },
              { id: 'orders', label: `Retailer Orders (${data.orders.length})`, icon: Package },
              { id: 'activation-queue', label: `Activation Queue (${data.activationQueue.length})`, icon: Zap },
              { id: 'commission-ledger', label: `Commission Ledger (${data.ledger.length})`, icon: Wallet },
              { id: 'payout-requests', label: `Payout Requests (${data.payouts.length})`, icon: CreditCard },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  subTab === t.id
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'bg-[#04070c] text-slate-200 border border-slate-800 hover:border-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-700 bg-[#04070c] text-xs font-semibold text-slate-200 hover:border-cyan-400 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/35 p-3.5 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-300" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5 text-xs text-emerald-200 space-y-2">
          <div className="font-semibold">{statusMsg}</div>
          {lastInviteUrl && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#04070c] border border-emerald-500/35 p-2.5 font-mono text-[11px] text-cyan-200">
              <span className="break-all flex-1">Single-use Set Password Link: {lastInviteUrl}</span>
              <button
                type="button"
                onClick={() => handleCopy(lastInviteUrl)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-400 text-[#04131a] font-bold cursor-pointer shrink-0"
              >
                {copiedUrl === lastInviteUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl === lastInviteUrl ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 1. RETAILER APPLICATIONS */}
      {subTab === 'applications' && (
        <div className="space-y-3">
          {data.applications.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-center text-xs text-slate-400">
              No retailer applications submitted yet. Applications from /retailer and all 249 country pages appear here automatically.
            </div>
          ) : (
            data.applications.map((app) => (
              <div
                key={app.id}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-cyan-300">{app.reference}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-100 font-semibold uppercase text-[10px]">
                        {app.status}
                      </span>
                      <span className="text-slate-400">
                        {app.countryName} ({app.countryIso2}) · {app.region}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">
                      {app.businessName} — {app.contactName}
                    </h3>
                    <div className="text-slate-300 space-y-0.5">
                      <div>
                        Email: <span className="font-mono text-white">{app.email}</span> · Phone: <span className="font-mono">{app.phone}</span> · WhatsApp: <span className="font-mono">{app.whatsapp}</span>
                      </div>
                      <div>
                        Channel: {app.salesChannel} · Volume: {app.expectedVolume} · Address: {app.businessAddress}
                      </div>
                      {app.websiteOrSocial && <div>Website / Social: {app.websiteOrSocial}</div>}
                      {app.adminNotes && <div className="text-amber-200">Note: {app.adminNotes}</div>}
                    </div>
                  </div>
                  {app.hasStorefrontPhoto && (
                    <button
                      type="button"
                      onClick={() => handleViewPhoto(app.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 text-cyan-200 font-semibold cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Private Storefront Photo</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-800">
                  <input
                    type="text"
                    placeholder="Optional admin note / detail request message..."
                    value={noteById[app.id] || ''}
                    onChange={(e) => setNoteById((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    className="flex-1 bg-[#04070c] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs outline-none focus:border-cyan-400"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(app.id, 'request_details')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold cursor-pointer hover:bg-amber-500/30"
                    >
                      Request Details
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(app.id, 'verify')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-white font-bold cursor-pointer hover:bg-slate-700"
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(app.id, 'approve')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-extrabold cursor-pointer"
                    >
                      Approve &amp; Send Set-Password Link
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(app.id, 'resend_invite')}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-bold cursor-pointer hover:bg-cyan-500/30"
                    >
                      Resend Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(app.id, 'reject')}
                      className="px-2.5 py-1.5 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 font-bold cursor-pointer hover:bg-red-500/30"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. RETAILER ACCOUNTS */}
      {subTab === 'accounts' && (
        <div className="space-y-3">
          {data.activeAccounts.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-center text-xs text-slate-400">
              No active retailer accounts yet. Approve an application and have the retailer finish password setup.
            </div>
          ) : (
            data.activeAccounts.map((acc) => (
              <div
                key={acc.id}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-cyan-300">{acc.reference}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        acc.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-red-500/20 text-red-300 border border-red-500/40'
                      }`}
                    >
                      {acc.status}
                    </span>
                    <span className="text-slate-400">{acc.countryName}</span>
                  </div>
                  <div className="text-sm font-bold text-white">
                    {acc.businessName} ({acc.contactName})
                  </div>
                  <div className="font-mono text-slate-300">
                    {acc.email} · {acc.phone}
                  </div>
                  {acc.balances && (
                    <div className="flex flex-wrap gap-4 pt-1 font-mono text-[11px]">
                      <span className="text-amber-300">
                        BDT Pending: {formatMinor(acc.balances.BDT?.pendingMinor || 0, 'BDT')}
                      </span>
                      <span className="text-emerald-300">
                        BDT Available: {formatMinor(acc.balances.BDT?.availableMinor || 0, 'BDT')}
                      </span>
                      <span className="text-cyan-300">
                        USD Available: {formatMinor(acc.balances.USD?.availableMinor || 0, 'USD')}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplicationAction(acc.id, 'resend_invite')}
                    className="px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 text-cyan-200 font-bold cursor-pointer"
                  >
                    Reset / Resend Password Link
                  </button>
                  {acc.status === 'active' ? (
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(acc.id, 'suspend')}
                      className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-950/30 text-red-200 font-bold cursor-pointer"
                    >
                      Suspend Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplicationAction(acc.id, 'reactivate')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#04131a] font-extrabold cursor-pointer"
                    >
                      Reactivate Account
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. RETAILER ORDERS */}
      {subTab === 'orders' && (
        <div className="space-y-3">
          {data.orders.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-center text-xs text-slate-400">
              No retailer or activation-mode orders recorded yet.
            </div>
          ) : (
            data.orders.map((ord) => {
              const draft = trackingDraft[ord.id] || {
                courier: ord.courierName || (ord.countryIso2 === 'BD' ? 'Steadfast' : 'DHL Express'),
                tracking: ord.trackingNumber || '',
              };
              return (
                <div key={ord.id} className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-cyan-300">{ord.orderRef}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[10px] uppercase">
                          {ord.orderMode}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[10px] uppercase">
                          Source: {ord.orderSource}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white">
                        {ord.productName} ({ord.sku}) · {ord.countryName}
                      </div>
                      <div className="text-slate-300">
                        Retailer: <strong className="text-white">{ord.retailerBusinessName}</strong> · Customer: {ord.customerName} ({ord.customerPhone})
                      </div>
                      <div className="text-slate-400">Delivery: {ord.deliveryAddress}</div>
                      <div className="flex flex-wrap gap-4 font-mono pt-1">
                        <span>Customer Total: <strong className="text-white">{formatMinor(ord.pricing?.customerTotalMinor || 0, ord.currency)}</strong></span>
                        <span>Commission: <strong className="text-emerald-300">{formatMinor(ord.pricing?.commissionMinor || 0, ord.currency)}</strong> ({ord.commissionStatus})</span>
                        <span>Activation: <strong className="text-cyan-300">{ord.activationStatus}</strong></span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenParcelLabel(ord.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/50 bg-cyan-950/30 text-cyan-200 font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Branded Parcel Label</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2 border-t border-slate-800 items-center">
                    <input
                      type="text"
                      placeholder="Courier"
                      value={draft.courier}
                      onChange={(e) =>
                        setTrackingDraft((p) => ({ ...p, [ord.id]: { ...draft, courier: e.target.value } }))
                      }
                      className="md:col-span-2 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Tracking Number"
                      value={draft.tracking}
                      onChange={(e) =>
                        setTrackingDraft((p) => ({ ...p, [ord.id]: { ...draft, tracking: e.target.value } }))
                      }
                      className="md:col-span-3 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                    />
                    <select
                      value={ord.fulfillmentStatus}
                      onChange={(e) =>
                        handleOrderUpdate(ord.id, {
                          fulfillmentStatus: e.target.value,
                          courierName: draft.courier,
                          trackingNumber: draft.tracking,
                        })
                      }
                      className="md:col-span-2 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    >
                      {['pending', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'].map((s) => (
                        <option key={s} value={s}>
                          Fulfillment: {s}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ord.paymentStatus}
                      onChange={(e) =>
                        handleOrderUpdate(ord.id, {
                          paymentStatus: e.target.value,
                          courierName: draft.courier,
                          trackingNumber: draft.tracking,
                        })
                      }
                      className="md:col-span-3 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    >
                      {['unpaid', 'pending_verification', 'paid', 'refunded'].map((s) => (
                        <option key={s} value={s}>
                          Payment: {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handleOrderUpdate(ord.id, {
                          courierName: draft.courier,
                          trackingNumber: draft.tracking,
                        })
                      }
                      className="md:col-span-2 px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-extrabold cursor-pointer"
                    >
                      Save Tracking
                    </button>
                  </div>

                  {/* Bangladesh Steadfast Courier Integration vs International DHL/FedEx */}
                  {String(ord.countryIso2 || '').toUpperCase() === 'BD' ? (
                    <div className="rounded-lg border border-sky-500/30 bg-sky-950/20 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5 text-[11px]">
                        <div className="font-bold text-sky-200">
                          Steadfast Courier (Bangladesh Local Delivery)
                          {ord.steadfast?.milestone ? ` · ${ord.steadfast.milestone}` : ''}
                        </div>
                        {ord.steadfast ? (
                          <div className="font-mono text-slate-300">
                            CID #{ord.steadfast.consignmentId || 'pending'} · Code:{' '}
                            {ord.steadfast.trackingCode || 'pending'} · COD: ৳
                            {ord.steadfast.codAmountBdt ?? 0} · Ref: {ord.steadfast.merchantInvoice}
                          </div>
                        ) : (
                          <div className="text-slate-400">
                            Not booked yet. Review recipient &amp; server-derived COD before booking.
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!ord.steadfast || ord.steadfast.bookingState === 'timeout_pending_reconcile' ? (
                          <>
                            <button
                              type="button"
                              disabled={steadfastBusyId === ord.id}
                              onClick={() => handleOpenSteadfastPreview(ord.id, ord.orderRef)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#04131a] font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              {ord.steadfast?.bookingState === 'timeout_pending_reconcile'
                                ? 'Review & Retry Book'
                                : 'Book Steadfast'}
                            </button>
                            {ord.steadfast?.bookingState === 'timeout_pending_reconcile' && (
                              <button
                                type="button"
                                disabled={steadfastBusyId === ord.id}
                                onClick={() => handleSteadfastAction(ord.id, 'reconcile')}
                                className="px-2.5 py-1.5 rounded-lg border border-amber-400/50 bg-amber-950/40 text-amber-200 font-bold cursor-pointer"
                              >
                                Reconcile Invoice
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={steadfastBusyId === ord.id}
                              onClick={() => handleSteadfastAction(ord.id, 'sync-status')}
                              className="px-2.5 py-1.5 rounded-lg border border-sky-400/50 bg-sky-950/40 text-sky-200 font-bold cursor-pointer"
                            >
                              Sync Status
                            </button>
                            <button
                              type="button"
                              disabled={steadfastBusyId === ord.id}
                              onClick={() =>
                                handleSteadfastAction(ord.id, 'pickup', {
                                  stage: 'Pickup Requested',
                                  note: 'Pickup scheduled in Steadfast Merchant Portal (portal.packzy.com)',
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/40 text-cyan-200 font-bold cursor-pointer"
                            >
                              Mark Pickup Requested
                            </button>
                            <button
                              type="button"
                              disabled={steadfastBusyId === ord.id}
                              onClick={() =>
                                handleSteadfastAction(ord.id, 'pickup', {
                                  stage: 'Picked Up',
                                  note: 'Confirmed handed over to Steadfast rider',
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-emerald-400/40 bg-emerald-950/40 text-emerald-200 font-bold cursor-pointer"
                            >
                              Confirm Picked Up
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      International destination ({ord.countryName}) — fulfill via DHL Express / FedEx.
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. ACTIVATION QUEUE */}
      {subTab === 'activation-queue' && (
        <div className="space-y-3">
          {data.activationQueue.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-center text-xs text-slate-400">
              Activation Queue is clear. Only Option A (Kit + Activation) and Bangladesh Rental orders enter this queue — Kit Only orders skip it automatically.
            </div>
          ) : (
            data.activationQueue.map((ord) => {
              const draft = activationDraft[ord.id] || {
                status: ord.activationStatus || 'awaiting_review',
                emailTriggered: Boolean(ord.officialStarlinkEmailTriggered),
                note: ord.activationNote || '',
              };
              return (
                <div key={ord.id} className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-cyan-300 mr-2">{ord.orderRef}</span>
                      <span className="px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/40 text-cyan-200 font-semibold uppercase text-[10px]">
                        {ord.orderMode}
                      </span>
                    </div>
                    <div className="font-mono text-slate-300">
                      Fulfillment: <strong className="text-white">{ord.fulfillmentStatus}</strong> · Activation: <strong className="text-emerald-300">{ord.activationStatus}</strong>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-300">
                    <div>Product &amp; Plan: <strong className="text-white">{ord.productName}</strong> — {ord.selectedPlanName || 'Residential Plan'}</div>
                    <div>Customer Starlink Email: <strong className="font-mono text-cyan-200">{ord.starlinkSetupEmail || ord.customerEmail}</strong></div>
                    <div>Service Address: <span className="text-white">{ord.serviceAddress || ord.deliveryAddress}</span></div>
                    <div>Customer: {ord.customerName} ({ord.customerPhone})</div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2 border-t border-slate-800 items-center">
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setActivationDraft((p) => ({ ...p, [ord.id]: { ...draft, status: e.target.value } }))
                      }
                      className="md:col-span-3 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    >
                      <option value="awaiting_review">awaiting_review</option>
                      <option value="in_setup">in_setup</option>
                      <option value="needs_information">needs_information</option>
                      <option value="setup_complete">setup_complete</option>
                    </select>
                    <label className="md:col-span-4 flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.emailTriggered}
                        onChange={(e) =>
                          setActivationDraft((p) => ({
                            ...p,
                            [ord.id]: { ...draft, emailTriggered: e.target.checked },
                          }))
                        }
                      />
                      <span>Official Starlink setup email triggered</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Activation note..."
                      value={draft.note}
                      onChange={(e) =>
                        setActivationDraft((p) => ({ ...p, [ord.id]: { ...draft, note: e.target.value } }))
                      }
                      className="md:col-span-3 bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleActivationUpdate(ord)}
                      className="md:col-span-2 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-extrabold cursor-pointer"
                    >
                      Update Status
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 5. COMMISSION LEDGER */}
      {subTab === 'commission-ledger' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={ledgerCurrencyFilter}
              onChange={(e) => setLedgerCurrencyFilter(e.target.value as 'ALL' | 'BDT' | 'USD')}
              className="bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-1.5 text-white"
            >
              <option value="ALL">All Currencies</option>
              <option value="BDT">BDT Only</option>
              <option value="USD">USD Only</option>
            </select>
            <select
              value={ledgerTypeFilter}
              onChange={(e) => setLedgerTypeFilter(e.target.value)}
              className="bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-1.5 text-white"
            >
              <option value="ALL">All Ledger Event Types</option>
              <option value="commission_pending">commission_pending</option>
              <option value="commission_released">commission_released</option>
              <option value="refund_reversal">refund_reversal</option>
              <option value="payout_reserved">payout_reserved</option>
              <option value="payout_released_failed">payout_released_failed</option>
            </select>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0b0f17]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Retailer ID</th>
                  <th className="p-3">Event Type</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Audit Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      No commission ledger entries matching the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((entry) => (
                    <tr key={entry.id}>
                      <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3 font-mono text-slate-300">{entry.retailerId}</td>
                      <td className="p-3 font-mono text-cyan-300">{entry.type}</td>
                      <td
                        className={`p-3 font-mono font-bold whitespace-nowrap ${
                          entry.amountMinor >= 0 ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {entry.amountMinor >= 0 ? '+' : ''}
                        {formatMinor(entry.amountMinor, entry.currency)}
                      </td>
                      <td className="p-3 text-slate-200">{entry.note}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. PAYOUT REQUESTS */}
      {subTab === 'payout-requests' && (
        <div className="space-y-3">
          {data.payouts.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 text-center text-xs text-slate-400">
              No retailer payout requests yet.
            </div>
          ) : (
            data.payouts.map((pay) => (
              <div
                key={pay.id}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-cyan-300">{pay.payoutRef}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-white uppercase font-bold text-[10px]">
                      {pay.status}
                    </span>
                    <span className="text-slate-400">{pay.method}</span>
                  </div>
                  <div className="text-sm font-bold text-white">
                    {pay.retailerBusinessName} —{' '}
                    <span className="font-mono text-emerald-300">
                      {formatMinor(pay.amountMinor, pay.currency)}
                    </span>
                  </div>
                  <div className="font-mono text-slate-300">Destination: {pay.accountDetails}</div>
                  {pay.providerReference && (
                    <div className="font-mono text-emerald-200">Reference: {pay.providerReference}</div>
                  )}
                  {pay.adminNote && <div className="text-slate-400">Note: {pay.adminNote}</div>}
                </div>

                {pay.status === 'processing' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="TrxID / Bank Ref or Failure Reason"
                      value={payoutRefDraft[pay.id] || ''}
                      onChange={(e) =>
                        setPayoutRefDraft((prev) => ({ ...prev, [pay.id]: e.target.value }))
                      }
                      className="bg-[#04070c] border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handlePayoutDecision(pay.id, 'paid')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-extrabold cursor-pointer"
                    >
                      Mark Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePayoutDecision(pay.id, 'failed')}
                      className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-950/30 text-red-200 font-bold cursor-pointer"
                    >
                      Mark Failed (Release Funds)
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Private Storefront Photo Viewer Modal */}
      {photoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#0b0f17] border border-slate-700 rounded-xl max-w-xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white truncate">
                Private Storefront Photo — {photoModal.fileName}
              </div>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={photoModal.dataUrl}
              alt={photoModal.fileName}
              className="w-full max-h-[65vh] object-contain rounded-lg bg-[#04070c] border border-slate-800"
            />
          </div>
        </div>
      )}

      {/* Branded Parcel Label Modal (iframe-safe) */}
      {labelModalHtml && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#0b0f17] border border-slate-700 rounded-xl max-w-2xl w-full h-[80vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div className="text-sm font-bold text-white">
                Retailer-Branded Parcel Label &amp; Packing Slip
              </div>
              <button
                type="button"
                onClick={() => setLabelModalHtml(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              title="Retailer Parcel Label"
              srcDoc={labelModalHtml}
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}
      {/* Steadfast Booking Review Modal (Server-Derived COD & Recipient Check) */}
      {steadfastModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setSteadfastModal(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl border border-slate-700 bg-[#0b0f17] p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-white text-sm">
                Book Steadfast Consignment — {steadfastModal.orderRef}
              </div>
              <button
                type="button"
                onClick={() => setSteadfastModal(null)}
                className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!steadfastModal.configured && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-amber-200">
                Server env vars <code>STEADFAST_API_KEY</code> and <code>STEADFAST_API_SECRET</code> must be set before live booking.
              </div>
            )}

            {!steadfastModal.preview?.eligible && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-rose-200">
                {steadfastModal.preview?.reason || 'Order is not eligible for Steadfast booking.'}
              </div>
            )}

            <div className="rounded-lg border border-slate-800 bg-[#04070c] p-3 space-y-1 font-mono">
              <div>
                Merchant Invoice: <strong className="text-cyan-300">{steadfastModal.preview?.merchantInvoice}</strong>
              </div>
              <div>
                Server-Derived COD Amount:{' '}
                <strong className="text-emerald-300">
                  ৳{Number(steadfastModal.preview?.codAmountBdt || 0).toLocaleString('en-US')}
                </strong>{' '}
                ({steadfastModal.preview?.codAmountBdt === 0 ? 'Fully Prepaid' : 'Collect on Delivery'})
              </div>
              <div className="text-[11px] text-slate-400">
                Pickup workflow: Arrange pickup in Steadfast Merchant Portal (portal.packzy.com) and confirm in DSLink Admin.
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">Recipient Name</span>
                <input
                  type="text"
                  value={steadfastModal.recipientName}
                  onChange={(e) =>
                    setSteadfastModal((m) => (m ? { ...m, recipientName: e.target.value } : m))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">11-Digit BD Phone (01XXXXXXXXX)</span>
                <input
                  type="text"
                  value={steadfastModal.recipientPhone}
                  onChange={(e) =>
                    setSteadfastModal((m) => (m ? { ...m, recipientPhone: e.target.value } : m))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-white font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">Delivery Address</span>
                <textarea
                  rows={2}
                  value={steadfastModal.recipientAddress}
                  onChange={(e) =>
                    setSteadfastModal((m) => (m ? { ...m, recipientAddress: e.target.value } : m))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">Courier Note</span>
                <input
                  type="text"
                  value={steadfastModal.note}
                  onChange={(e) =>
                    setSteadfastModal((m) => (m ? { ...m, note: e.target.value } : m))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-white"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSteadfastModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !steadfastModal.preview?.eligible ||
                  !steadfastModal.configured ||
                  steadfastBusyId === steadfastModal.orderId
                }
                onClick={handleBookSteadfast}
                className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-[#04131a] font-extrabold cursor-pointer"
              >
                {steadfastBusyId === steadfastModal.orderId ? 'Booking...' : 'Confirm & Book Steadfast'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRetailerHubPanel;
