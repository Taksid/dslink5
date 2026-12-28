import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';
import { formatBdt } from '../lib/pricingConfig';
import type {
  CancellationRequestRecord,
  ChristmasClaimRecord,
  KitInventoryItem,
  KitPoolType,
  RefundRecord,
  RentalCommitmentRecord,
} from '../lib/christmasOffer2026';

interface AdminRentalChristmasPanelProps {
  adminEmail: string;
}

type SubTabId =
  | 'christmas'
  | 'rental'
  | 'inventory'
  | 'commitments'
  | 'cancellations'
  | 'refunds'
  | 'audit';

interface OverviewResponse {
  success: boolean;
  summary: {
    rentalOrdersCount: number;
    rentalPaidCount: number;
    christmasClaimsCount: number;
    christmasPaidAwaitingAllocation: number;
    availableFreeKits: number;
    availableRentalKits: number;
    activeCommitmentsCount: number;
    pendingCancellationsCount: number;
    pendingRefundsCount: number;
  };
  rentalOrders: any[];
  christmasClaims: Array<
    ChristmasClaimRecord & {
      orderStatus?: string;
      paymentStatus?: string;
      paidAmountBdt?: number;
    }
  >;
  kitInventory: KitInventoryItem[];
  commitments: RentalCommitmentRecord[];
  cancellationRequests: CancellationRequestRecord[];
  refundRecords: RefundRecord[];
  auditLogs: Array<{
    id: string;
    action: string;
    actor: string;
    targetId: string;
    details: Record<string, any>;
    createdAt: string;
  }>;
}

export const AdminRentalChristmasPanel: React.FC<AdminRentalChristmasPanelProps> = ({
  adminEmail,
}) => {
  const [subTab, setSubTab] = useState<SubTabId>('christmas');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Add Kit Serial form
  const [newSerial, setNewSerial] = useState('');
  const [newModel, setNewModel] = useState('Starlink Standard 4X');
  const [newPool, setNewPool] = useState<KitPoolType>('christmas_2026');
  const [newNotes, setNewNotes] = useState('');

  // Refund form
  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('Bank Transfer / MFS');

  // Inline action inputs keyed by orderId / claimId
  const [trackingByOrder, setTrackingByOrder] = useState<Record<string, { carrier: string; tracking: string }>>({});
  const [serialByOrder, setSerialByOrder] = useState<Record<string, string>>({});
  const [verifyRefByOrder, setVerifyRefByOrder] = useState<Record<string, string>>({});

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/admin/rental-christmas/overview', {
        headers: { ...headers, 'x-admin-email': adminEmail },
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Failed to load Rental & Christmas 2026 operations data.');
        return;
      }
      setData(json as OverviewResponse);
    } catch {
      setError('Network error while loading operations overview.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const callAdminAction = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, any>,
    successMsg: string
  ) => {
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders();
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Action failed.');
        return false;
      }
      setNotice(successMsg);
      await fetchOverview();
      return true;
    } catch {
      setError('Network error while performing action.');
      return false;
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callAdminAction(
      '/api/admin/kit-inventory',
      'POST',
      {
        serialNumber: newSerial.trim(),
        model: newModel.trim(),
        pool: newPool,
        notes: newNotes.trim(),
      },
      `Serial ${newSerial.trim().toUpperCase()} added to inventory.`
    );
    if (ok) {
      setNewSerial('');
      setNewNotes('');
    }
  };

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callAdminAction(
      '/api/admin/rental-christmas/refunds',
      'POST',
      {
        orderId: refundOrderId.trim(),
        amountBdt: Number(refundAmount),
        reason: refundReason.trim(),
        method: refundMethod.trim(),
      },
      `Refund record created for ${refundOrderId.trim().toUpperCase()}.`
    );
    if (ok) {
      setRefundOrderId('');
      setRefundAmount('');
      setRefundReason('');
    }
  };

  const q = search.trim().toLowerCase();
  const matchSearch = (...fields: unknown[]) =>
    !q || fields.some((f) => String(f || '').toLowerCase().includes(q));

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Rental Kits & Christmas Special Offer 2026</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Rental advance: ৳7,000 (৳4,200 activation + ৳2,800 shipping, no COD). Christmas 2026: Free Standard 4X kit with 3-month advance on Residential Lite / Residential.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchOverview}
          disabled={loading}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
          {[
            { label: 'Christmas Claims', value: summary.christmasClaimsCount, sub: `${summary.christmasPaidAwaitingAllocation} awaiting kit` },
            { label: 'Free Kit Stock', value: summary.availableFreeKits, sub: 'Serial-tracked' },
            { label: 'Rental Orders', value: summary.rentalOrdersCount, sub: `${summary.rentalPaidCount} paid` },
            { label: 'Active Commitments', value: summary.activeCommitmentsCount, sub: '3-month tracking' },
            { label: 'Cancellations / Refunds', value: `${summary.pendingCancellationsCount} / ${summary.pendingRefundsCount}`, sub: 'Pending review' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-white/15 bg-[#0b0f17] p-4">
              <div className="text-[11px] text-slate-400 uppercase tracking-wider">{stat.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
                {stat.value}
              </div>
              <div className="text-[11px] text-cyan-300 mt-0.5">{stat.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* Feedback banners */}
      {error && (
        <div role="alert" className="rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-500/50 bg-emerald-950/40 p-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-navigation + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'christmas', label: 'Christmas Offers & Allocation' },
              { id: 'rental', label: 'Rental Kit Orders' },
              { id: 'inventory', label: 'Kit Serial Inventory' },
              { id: 'commitments', label: '3-Month Commitments' },
              { id: 'cancellations', label: 'Cancellation Requests' },
              { id: 'refunds', label: 'Refunds' },
              { id: 'audit', label: 'Audit Logs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                subTab === t.id
                  ? 'bg-[#e6c982] text-[#09100e]'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, phone, serial..."
            className="w-full min-h-[38px] pl-9 pr-3 rounded-lg bg-[#04070c] border border-slate-700 focus:border-cyan-400 text-xs text-white outline-none"
          />
        </div>
      </div>

      {/* ================= CHRISTMAS OFFERS & ALLOCATION ================= */}
      {subTab === 'christmas' && (
        <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[920px]">
            <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">Claim / Order</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Plan / Advance</th>
                <th className="p-3.5">Payment & Kit</th>
                <th className="p-3.5">Shipping & Activation</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.christmasClaims || [])
                .filter((c) => matchSearch(c.id, c.orderId, c.customerName, c.phone, c.email, c.allocatedSerial))
                .map((c) => {
                  const tr = trackingByOrder[c.orderId] || { carrier: c.shippingCarrier || 'Steadfast', tracking: c.trackingNumber || '' };
                  const serialDraft = serialByOrder[c.orderId] || c.allocatedSerial || '';
                  const verifyRef = verifyRefByOrder[c.orderId] || '';
                  return (
                    <tr key={c.id} className="align-top hover:bg-white/[0.02]">
                      <td className="p-3.5 font-mono">
                        <div className="text-white font-bold">{c.orderId}</div>
                        <div className="text-[11px] text-[#e6c982]">{c.id}</div>
                        <div className="text-[11px] text-slate-400">{formatDate(c.createdAt)}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-white">{c.customerName}</div>
                        <div className="font-mono text-slate-300">{c.phone}</div>
                        <div className="text-slate-400">{c.email}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 max-w-[200px]">{c.district} — {c.address}</div>
                      </td>
                      <td className="p-3.5 font-mono tabular-nums">
                        <div className="text-white font-semibold">{c.planName}</div>
                        <div className="text-slate-300">Kit: <span className="text-[#f0d89d] font-bold">৳0</span></div>
                        <div className="text-slate-300">3-mo: {formatBdt(c.serviceAdvanceBdt)}</div>
                        <div className="text-slate-300">Ship: {formatBdt(c.shippingFeeBdt)}</div>
                        <div className="text-white font-bold">Total: {formatBdt(c.totalPayableBdt)}</div>
                      </td>
                      <td className="p-3.5 space-y-1">
                        <div className={c.paymentVerified ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                          {c.paymentVerified ? 'Payment Verified' : 'Awaiting Payment'}
                        </div>
                        <div className="text-slate-300">Status: <span className="text-white">{c.status}</span></div>
                        <div className="font-mono text-cyan-300">
                          Serial: {c.allocatedSerial || 'Not allocated'}
                        </div>
                        {c.commitmentEndAt && (
                          <div className="text-[11px] text-slate-400">
                            Commitment ends: {formatDate(c.commitmentEndAt)}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 space-y-1.5">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Carrier"
                            value={tr.carrier}
                            onChange={(e) =>
                              setTrackingByOrder((p) => ({ ...p, [c.orderId]: { ...tr, carrier: e.target.value } }))
                            }
                            className="w-24 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] text-white"
                          />
                          <input
                            type="text"
                            placeholder="Tracking #"
                            value={tr.tracking}
                            onChange={(e) =>
                              setTrackingByOrder((p) => ({ ...p, [c.orderId]: { ...tr, tracking: e.target.value } }))
                            }
                            className="w-28 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] font-mono text-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            callAdminAction(
                              `/api/admin/rental-christmas/orders/${encodeURIComponent(c.orderId)}/shipping`,
                              'POST',
                              { carrier: tr.carrier, trackingNumber: tr.tracking, shippingStatus: 'Shipped' },
                              `Shipping updated for ${c.orderId}.`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Truck className="w-3 h-3" aria-hidden="true" />
                          <span>Save Shipping</span>
                        </button>
                      </td>
                      <td className="p-3.5 space-y-2 min-w-[200px]">
                        {!c.paymentVerified && (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              placeholder="TrxID ref"
                              value={verifyRef}
                              onChange={(e) => setVerifyRefByOrder((p) => ({ ...p, [c.orderId]: e.target.value }))}
                              className="w-24 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] font-mono text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                callAdminAction(
                                  `/api/admin/rental-christmas/orders/${encodeURIComponent(c.orderId)}/verify-payment`,
                                  'POST',
                                  { reference: verifyRef },
                                  `Payment verified for ${c.orderId}.`
                                )
                              }
                              className="rounded bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Verify Paid
                            </button>
                          </div>
                        )}
                        {c.paymentVerified && !c.allocatedSerial && (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              placeholder="Serial (opt)"
                              value={serialDraft}
                              onChange={(e) => setSerialByOrder((p) => ({ ...p, [c.orderId]: e.target.value }))}
                              className="w-24 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] font-mono text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                callAdminAction(
                                  `/api/admin/christmas-offers/${encodeURIComponent(c.id)}/allocate-kit`,
                                  'POST',
                                  { serialNumber: serialDraft || undefined },
                                  `Free kit allocated for ${c.orderId}.`
                                )
                              }
                              className="rounded bg-[#e6c982] hover:bg-[#f0d89d] text-[#09100e] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Allocate Free Kit
                            </button>
                          </div>
                        )}
                        {c.paymentVerified && c.status !== 'active' && c.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/orders/${encodeURIComponent(c.orderId)}/activate`,
                                'POST',
                                { kitSerial: serialDraft || undefined },
                                `Activated ${c.orderId} and started 3-month commitment.`
                              )
                            }
                            className="rounded bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            Activate & Start 3-Mo
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {(data?.christmasClaims || []).length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No Christmas Special Offer 2026 claims yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ================= RENTAL KIT ORDERS ================= */}
      {subTab === 'rental' && (
        <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">Order ID</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Plan & Advance</th>
                <th className="p-3.5">Payment / Status</th>
                <th className="p-3.5">Shipping & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.rentalOrders || [])
                .filter((o) => matchSearch(o.orderId, o.customerName, o.phone, o.kitSerial))
                .map((o) => {
                  const tr = trackingByOrder[o.orderId] || { carrier: o.shippingCarrier || 'Steadfast', tracking: o.trackingNumber || '' };
                  const serialDraft = serialByOrder[o.orderId] || o.kitSerial || '';
                  return (
                    <tr key={o.orderId} className="align-top hover:bg-white/[0.02]">
                      <td className="p-3.5 font-mono">
                        <div className="text-white font-bold">{o.orderId}</div>
                        <div className="text-[11px] text-slate-400">{formatDate(o.createdAt)}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-white">{o.customerName || o.fullName}</div>
                        <div className="font-mono text-slate-300">{o.customerPhone || o.phone}</div>
                        <div className="text-[11px] text-slate-400">{o.address}</div>
                      </td>
                      <td className="p-3.5 font-mono tabular-nums">
                        <div className="text-white font-semibold">{o.servicePlanName || '—'}</div>
                        <div className="text-slate-300">Total Advance: {formatBdt(o.orderTotalBdt || o.totalAmount || 7000)}</div>
                        <div className="text-slate-400 text-[11px]">Activation ৳4,200 + Shipping ৳2,800</div>
                      </td>
                      <td className="p-3.5 space-y-1">
                        <div className={o.paymentStatus === 'Paid' ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                          {o.paymentStatus || 'Awaiting Payment'}
                        </div>
                        <div className="text-slate-300">Fulfillment: {o.fulfillmentStatus || 'Pending'}</div>
                        <div className="font-mono text-cyan-300">Serial: {o.kitSerial || '—'}</div>
                      </td>
                      <td className="p-3.5 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          <input
                            type="text"
                            placeholder="Tracking #"
                            value={tr.tracking}
                            onChange={(e) =>
                              setTrackingByOrder((p) => ({ ...p, [o.orderId]: { ...tr, tracking: e.target.value } }))
                            }
                            className="w-28 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] font-mono text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/orders/${encodeURIComponent(o.orderId)}/shipping`,
                                'POST',
                                { carrier: tr.carrier, trackingNumber: tr.tracking, shippingStatus: 'Shipped' },
                                `Shipping saved for ${o.orderId}.`
                              )
                            }
                            className="rounded bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            Save Shipping
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {o.paymentStatus !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() =>
                                callAdminAction(
                                  `/api/admin/rental-christmas/orders/${encodeURIComponent(o.orderId)}/verify-payment`,
                                  'POST',
                                  {},
                                  `Rental payment verified for ${o.orderId}.`
                                )
                              }
                              className="rounded bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                            >
                              Verify Paid
                            </button>
                          )}
                          {o.paymentStatus === 'Paid' && o.fulfillmentStatus !== 'Active' && (
                            <>
                              <input
                                type="text"
                                placeholder="Kit Serial"
                                value={serialDraft}
                                onChange={(e) => setSerialByOrder((p) => ({ ...p, [o.orderId]: e.target.value }))}
                                className="w-24 rounded bg-[#04070c] border border-slate-700 px-2 py-1 text-[11px] font-mono text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  callAdminAction(
                                    `/api/admin/rental-christmas/orders/${encodeURIComponent(o.orderId)}/activate`,
                                    'POST',
                                    { kitSerial: serialDraft || undefined },
                                    `Activated rental order ${o.orderId}.`
                                  )
                                }
                                className="rounded bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                              >
                                Activate Kit
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              {(data?.rentalOrders || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    No rental kit orders recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ================= KIT SERIAL INVENTORY ================= */}
      {subTab === 'inventory' && (
        <div className="space-y-4">
          <form onSubmit={handleAddInventory} className="rounded-xl border border-white/15 bg-[#0b0f17] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Serial Number *</label>
              <input
                type="text"
                required
                value={newSerial}
                onChange={(e) => setNewSerial(e.target.value)}
                placeholder="KIT001234567"
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs font-mono text-white outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Model</label>
              <input
                type="text"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Pool</label>
              <select
                value={newPool}
                onChange={(e) => setNewPool(e.target.value as KitPoolType)}
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs text-white outline-none"
              >
                <option value="christmas_2026">Christmas 2026 (Free)</option>
                <option value="rental">Rental</option>
                <option value="purchase">Purchase</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Notes</label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Serial</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Serial</th>
                  <th className="p-3.5">Model / Pool</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Assigned Order</th>
                  <th className="p-3.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(data?.kitInventory || [])
                  .filter((k) => matchSearch(k.serialNumber, k.model, k.pool, k.assignedOrderId, k.status))
                  .map((k) => (
                    <tr key={k.id}>
                      <td className="p-3.5 font-mono font-bold text-white">{k.serialNumber}</td>
                      <td className="p-3.5">
                        <div className="text-slate-200">{k.model}</div>
                        <div className="text-[11px] text-[#e6c982]">{k.pool}</div>
                      </td>
                      <td className="p-3.5 font-semibold text-cyan-300">{k.status}</td>
                      <td className="p-3.5 font-mono text-slate-300">
                        {k.assignedOrderId || '—'}
                        {k.assignedCustomerName ? ` (${k.assignedCustomerName})` : ''}
                      </td>
                      <td className="p-3.5 text-slate-400">{formatDate(k.updatedAt)}</td>
                    </tr>
                  ))}
                {(data?.kitInventory || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      No kit serial numbers added yet. Add serials above to enable free kit allocation.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= 3-MONTH COMMITMENTS ================= */}
      {subTab === 'commitments' && (
        <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">Order / Type</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Plan</th>
                <th className="p-3.5">Serial</th>
                <th className="p-3.5">Start → End</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.commitments || [])
                .filter((c) => matchSearch(c.orderId, c.customerName, c.phone, c.kitSerial, c.planName))
                .map((c) => (
                  <tr key={c.id}>
                    <td className="p-3.5 font-mono">
                      <div className="text-white font-bold">{c.orderId}</div>
                      <div className="text-[11px] text-[#e6c982]">{c.orderType}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="text-white font-semibold">{c.customerName}</div>
                      <div className="font-mono text-slate-400">{c.phone}</div>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums text-slate-200">
                      {c.planName} ({formatBdt(c.monthlyFeeBdt)}/mo)
                    </td>
                    <td className="p-3.5 font-mono text-cyan-300">{c.kitSerial || '—'}</td>
                    <td className="p-3.5 font-mono text-slate-300">
                      {formatDate(c.startedAt)} → <span className="text-white font-semibold">{formatDate(c.endsAt)}</span>
                      <div className="text-[11px] text-slate-400">{c.commitmentMonths} months</div>
                    </td>
                    <td className="p-3.5 font-semibold text-emerald-300">{c.status}</td>
                  </tr>
                ))}
              {(data?.commitments || []).length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No active commitments yet. Activate a paid Christmas 2026 or Rental order to start tracking.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ================= CANCELLATION REQUESTS ================= */}
      {subTab === 'cancellations' && (
        <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">Order / Type</th>
                <th className="p-3.5">Customer & Reason</th>
                <th className="p-3.5">Commitment Eligibility</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(data?.cancellationRequests || [])
                .filter((r) => matchSearch(r.orderId, r.customerName, r.phone, r.reason))
                .map((r) => (
                  <tr key={r.id}>
                    <td className="p-3.5 font-mono">
                      <div className="text-white font-bold">{r.orderId}</div>
                      <div className="text-[11px] text-slate-400">{r.orderType}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-white">{r.customerName} ({r.phone})</div>
                      <div className="text-slate-300 mt-0.5">{r.reason}</div>
                    </td>
                    <td className="p-3.5">
                      <span className={r.eligibleForCancellation ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                        {r.eligibleForCancellation ? 'Eligible' : 'Within 3-mo commitment'}
                      </span>
                      {r.commitmentEndAt && (
                        <div className="text-[11px] text-slate-400">Ends {formatDate(r.commitmentEndAt)}</div>
                      )}
                    </td>
                    <td className="p-3.5 font-semibold text-white">{r.status}</td>
                    <td className="p-3.5">
                      {r.status === 'pending' && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/cancellations/${encodeURIComponent(r.id)}/decision`,
                                'POST',
                                { decision: 'approved', forceOverride: !r.eligibleForCancellation },
                                `Cancellation approved for ${r.orderId}.`
                              )
                            }
                            className="rounded bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            {r.eligibleForCancellation ? 'Approve' : 'Override Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/cancellations/${encodeURIComponent(r.id)}/decision`,
                                'POST',
                                { decision: 'rejected' },
                                `Cancellation rejected for ${r.orderId}.`
                              )
                            }
                            className="rounded bg-red-500/80 hover:bg-red-500 text-white font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              {(data?.cancellationRequests || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    No cancellation requests submitted.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ================= REFUNDS ================= */}
      {subTab === 'refunds' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateRefund} className="rounded-xl border border-white/15 bg-[#0b0f17] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Order ID *</label>
              <input
                type="text"
                required
                value={refundOrderId}
                onChange={(e) => setRefundOrderId(e.target.value)}
                placeholder="DSL-XXXXXX"
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs font-mono text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Amount (BDT) *</label>
              <input
                type="number"
                required
                min={1}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs font-mono text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Method</label>
              <input
                type="text"
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs text-white outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Reason *</label>
              <input
                type="text"
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Approved cancellation / duplicate payment"
                className="w-full min-h-[40px] rounded-lg bg-[#04070c] border border-slate-700 px-3 text-xs text-white outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
              >
                Create Refund
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Refund / Order</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Reason / Method</th>
                  <th className="p-3.5">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(data?.refundRecords || []).map((r) => (
                  <tr key={r.id}>
                    <td className="p-3.5 font-mono">
                      <div className="text-white font-bold">{r.orderId}</div>
                      <div className="text-[11px] text-slate-400">{r.id}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="text-white font-semibold">{r.customerName}</div>
                      <div className="font-mono text-slate-400">{r.phone}</div>
                    </td>
                    <td className="p-3.5 font-mono font-bold tabular-nums text-white">{formatBdt(r.amountBdt)}</td>
                    <td className="p-3.5 text-slate-300">
                      <div>{r.reason}</div>
                      <div className="text-[11px] text-slate-400">{r.method}</div>
                    </td>
                    <td className="p-3.5 space-x-1.5">
                      <span className="font-semibold text-cyan-300 mr-2">{r.status}</span>
                      {r.status !== 'processed' && r.status !== 'rejected' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/refunds/${encodeURIComponent(r.id)}`,
                                'PATCH',
                                { status: 'processed' },
                                `Refund ${r.id} marked processed.`
                              )
                            }
                            className="rounded bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            Mark Processed
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              callAdminAction(
                                `/api/admin/rental-christmas/refunds/${encodeURIComponent(r.id)}`,
                                'PATCH',
                                { status: 'rejected' },
                                `Refund ${r.id} rejected.`
                              )
                            }
                            className="rounded bg-red-500/80 hover:bg-red-500 text-white font-bold px-2.5 py-1 text-[11px] cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {(data?.refundRecords || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      No refund records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= AUDIT LOGS ================= */}
      {subTab === 'audit' && (
        <div className="rounded-xl border border-white/15 bg-[#0b0f17] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="border-b border-white/10 text-slate-400 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">Timestamp</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Target</th>
                <th className="p-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono text-[11px]">
              {(data?.auditLogs || []).map((log) => (
                <tr key={log.id}>
                  <td className="p-3 text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="p-3 text-cyan-300">{log.action}</td>
                  <td className="p-3 text-slate-200">{log.actor}</td>
                  <td className="p-3 text-white">{log.targetId}</td>
                  <td className="p-3 text-slate-400 break-all">{JSON.stringify(log.details)}</td>
                </tr>
              ))}
              {(data?.auditLogs || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400 font-sans">
                    No campaign audit logs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminRentalChristmasPanel;
