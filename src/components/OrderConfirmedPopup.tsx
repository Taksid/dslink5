import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, X } from 'lucide-react';
import { DSLinkPayCurrency, formatPayAmount } from '../lib/dslinkPayConfig';

interface OrderConfirmationData {
  orderNumber: string;
  invoiceNumber?: string;
  paymentStatus: string;
  paymentStatusLabelBn: string;
  currency: DSLinkPayCurrency;
  orderTotalAmount: number;
  paidAmount: number;
  remainingBalanceAmount: number;
  paymentMethod?: string;
}

interface OrderConfirmedPopupProps {
  onNavigate?: (path: string) => void;
}

export const OrderConfirmedPopup: React.FC<OrderConfirmedPopupProps> = ({ onNavigate }) => {
  const [confirmation, setConfirmation] = useState<OrderConfirmationData | null>(null);
  const [activeRef, setActiveRef] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('checkout_confirmed')?.trim();
    if (!ref) return;

    const seenKey = `dslink_confirmed_seen_${ref}`;
    try {
      if (window.sessionStorage.getItem(seenKey) === '1') {
        // Strip query param cleanly if already shown once for this checkout
        params.delete('checkout_confirmed');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
        return;
      }
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch(`/api/pay/confirmation/${encodeURIComponent(ref)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.success || !data?.confirmation) return;
        setActiveRef(ref);
        setConfirmation(data.confirmation);
        try {
          window.sessionStorage.setItem(seenKey, '1');
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {
        // ignore network errors silently
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const clearQueryParam = () => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('checkout_confirmed')) return;
    params.delete('checkout_confirmed');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  };

  const handleClose = () => {
    if (activeRef) {
      try {
        window.sessionStorage.setItem(`dslink_confirmed_seen_${activeRef}`, '1');
      } catch {
        // ignore
      }
    }
    clearQueryParam();
    setConfirmation(null);
    setActiveRef(null);
  };

  const handleViewOrder = () => {
    const orderNum = confirmation?.orderNumber;
    handleClose();
    const target = orderNum
      ? `/cart?orderId=${encodeURIComponent(orderNum)}`
      : '/kits';
    if (onNavigate) {
      onNavigate(target);
    } else {
      window.location.assign(target);
    }
  };

  if (!confirmation) return null;

  const fmt = (amt: number) => formatPayAmount(amt, confirmation.currency || 'BDT');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dslink-order-confirmed-title"
      data-testid="order-confirmed-popup"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b0f17] text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-300" aria-hidden="true" />
            </span>
            <div>
              <h2 id="dslink-order-confirmed-title" className="text-base sm:text-lg font-extrabold text-white">
                Order Confirmed
              </h2>
              <p className="text-xs text-emerald-300 font-semibold">
                আপনার অর্ডার গ্রহণ করা হয়েছে।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-[#04070c] text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          <dl className="rounded-xl border border-slate-800 bg-[#04070c] divide-y divide-slate-800">
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <dt className="text-slate-400">অর্ডার নম্বর:</dt>
              <dd className="font-mono font-bold text-white" data-testid="popup-order-number">
                {confirmation.orderNumber}
              </dd>
            </div>
            {confirmation.invoiceNumber && (
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-slate-400">ইনভয়েস নম্বর:</dt>
                <dd className="font-mono font-bold text-cyan-300" data-testid="popup-invoice-number">
                  {confirmation.invoiceNumber}
                </dd>
              </div>
            )}
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <dt className="text-slate-400">পেমেন্ট স্ট্যাটাস:</dt>
              <dd className="font-bold text-emerald-300 text-right" data-testid="popup-payment-status">
                {confirmation.paymentStatusLabelBn}
              </dd>
            </div>
            {confirmation.paidAmount > 0 && (
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-slate-400">পরিশোধিত:</dt>
                <dd className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {fmt(confirmation.paidAmount)} {confirmation.currency}
                </dd>
              </div>
            )}
            {confirmation.remainingBalanceAmount > 0 && (
              <div className="px-4 py-3 flex items-center justify-between gap-2">
                <dt className="text-slate-400">বাকি ব্যালেন্স:</dt>
                <dd className="font-mono font-semibold text-amber-300 tabular-nums">
                  {fmt(confirmation.remainingBalanceAmount)} {confirmation.currency}
                </dd>
              </div>
            )}
          </dl>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleViewOrder}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-extrabold text-sm cursor-pointer transition-colors"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>অর্ডার দেখুন</span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-slate-700 bg-[#04070c] hover:border-slate-500 text-slate-200 font-bold text-sm cursor-pointer transition-colors"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
