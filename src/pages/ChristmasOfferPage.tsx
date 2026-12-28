import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { BrandLogoStrip } from '../components/BrandLogo';
import {
  CHRISTMAS_OFFER_2026,
  calculateChristmasOfferBreakdown,
  type ChristmasEligiblePlanId,
} from '../lib/christmasOffer2026';
import { formatBdt } from '../lib/pricingConfig';

interface ChristmasOfferPageProps {
  onNavigate?: (path: string) => void;
}

const BD_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  "Cox's Bazar",
  'Bogura',
  'Jashore',
  'Other',
];

export const ChristmasOfferPage: React.FC<ChristmasOfferPageProps> = ({ onNavigate }) => {
  const [selectedPlanId, setSelectedPlanId] = useState<ChristmasEligiblePlanId>('residential-lite');
  const [shippingFeeBdt, setShippingFeeBdt] = useState<number>(CHRISTMAS_OFFER_2026.defaultShippingFeeBdt);
  const [availableFreeKits, setAvailableFreeKits] = useState<number | null>(null);

  // Checkout form fields (no coupon, no promo code, no client order ID)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Cancellation request form (after 3-month commitment)
  const [cancelOrderId, setCancelOrderId] = useState('');
  const [cancelPhone, setCancelPhone] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelResult, setCancelResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = 'Christmas Special Offer 2026 — Free Starlink Standard 4X Kit | DSLink';
    let active = true;
    fetch('/api/christmas-offer/config', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.success || !data?.offer) return;
        if (typeof data.offer.shippingFeeBdt === 'number') {
          setShippingFeeBdt(data.offer.shippingFeeBdt);
        }
        if (typeof data.offer.availableFreeKits === 'number') {
          setAvailableFreeKits(data.offer.availableFreeKits);
        }
      })
      .catch(() => {
        // Keep authoritative default constants
      });
    return () => {
      active = false;
    };
  }, []);

  const breakdown = calculateChristmasOfferBreakdown(selectedPlanId, shippingFeeBdt)!;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setOrderError(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = 'Please enter your full name.';
    const cleanPhoneDigits = phone.replace(/[^0-9]/g, '');
    if (!/^(01[3-9]\d{8}|8801[3-9]\d{8})$/.test(cleanPhoneDigits)) {
      nextErrors.phone = 'Enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address for claim verification and invoice.';
    }
    if (address.trim().length < 8) {
      nextErrors.address = 'Enter your complete delivery address in Bangladesh.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/christmas-offer/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: selectedPlanId,
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          district,
          address: address.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors);
        }
        setOrderError(
          data?.error || 'Could not process your Christmas Offer claim. Please check your details.'
        );
        return;
      }

      const payPath = String(data?.paymentRequest?.payPath || '');
      if (!payPath) {
        setOrderError('Payment link could not be generated. Please retry.');
        return;
      }

      if (onNavigate) {
        onNavigate(payPath);
      } else {
        window.location.assign(payPath);
      }
    } catch {
      setOrderError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancellationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cancelSubmitting) return;
    setCancelResult(null);

    const oid = cancelOrderId.trim().toUpperCase();
    if (!oid || !cancelPhone.trim() || cancelReason.trim().length < 5) {
      setCancelResult({
        ok: false,
        message: 'Please enter your Order ID, registered mobile number, and reason.',
      });
      return;
    }

    setCancelSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(oid)}/cancellation-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cancelPhone.trim(),
          reason: cancelReason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setCancelResult({
          ok: false,
          message: data?.error || 'Unable to submit cancellation request.',
        });
        return;
      }
      setCancelResult({
        ok: true,
        message: data?.message || 'Cancellation request submitted for admin review.',
      });
      setCancelReason('');
    } catch {
      setCancelResult({ ok: false, message: 'Network error. Please retry.' });
    } finally {
      setCancelSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader onNavigate={onNavigate} />

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] space-y-8 sm:space-y-10">
        {/* Campaign Hero — Native DSLink Card with Original Hardware Photo */}
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8 p-4 sm:p-6 lg:p-8 items-center">
            <div className="md:col-span-5 lg:col-span-4">
              <ProductImageFrame
                productId="starlink-standard-4x-bd-residential"
                productName="Starlink Standard 4X Kit"
                alt="Original Starlink Standard 4X Bangladesh Residential hardware kit"
                aspectClass="aspect-[16/10] md:aspect-square"
                paddingClass="p-3 sm:p-5"
                sizes="(max-width: 768px) 92vw, 400px"
                eager
                className="rounded-lg"
              />
            </div>

            <div className="md:col-span-7 lg:col-span-8 min-w-0 space-y-4">
              <p className="text-xs font-medium text-cyan-300 tracking-wide">
                {CHRISTMAS_OFFER_2026.brandLine} · {CHRISTMAS_OFFER_2026.tagline}
              </p>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.12] text-balance">
                Christmas Special Offer 2026
                <span className="block text-cyan-300 mt-1 text-xl sm:text-2xl lg:text-3xl">
                  Free Starlink Standard 4X Kit
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Choose <strong className="text-white">Residential Lite</strong> or{' '}
                <strong className="text-white">Residential</strong> and pay 3 months of service
                bills in advance. The original Standard 4X hardware kit is{' '}
                <strong className="font-mono tabular-nums text-cyan-300">৳0</strong> under this
                promotion — no coupon or promo code needed.
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <a
                  href="#christmas-checkout"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] text-[#04131a] font-bold text-sm sm:text-base transition-[background-color,transform] whitespace-nowrap"
                >
                  <span>Order Now</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                {availableFreeKits !== null && availableFreeKits > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {availableFreeKits} serial-tracked kits ready for allocation
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Plan Selector & Checkout */}
        <section id="christmas-checkout" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left: Eligible Plan Selection + Conditions */}
          <div className="lg:col-span-7 space-y-8 min-w-0">
            <div className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  1. Select an Eligible Plan
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Offer applies strictly to Residential Lite and Residential plans ONLY. 3 months
                  service billed in advance; Standard 4X hardware is ৳0.
                </p>
              </div>

              <div role="radiogroup" aria-label="Eligible Christmas 2026 Plans" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {CHRISTMAS_OFFER_2026.eligiblePlans.map((plan) => {
                  const active = selectedPlanId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`christmas-plan-${plan.id}`}
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left rounded-xl border p-5 transition-colors cursor-pointer space-y-3 ${
                        active
                          ? 'border-cyan-400 bg-[#0d1622] ring-1 ring-cyan-400/40'
                          : 'border-slate-800 bg-[#0b0f17] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-white">{plan.name}</h3>
                          <p className="text-xs text-slate-400 mt-0.5">{plan.speedLabel}</p>
                        </div>
                        <span className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-semibold">
                          {active ? 'Selected' : 'Select'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{plan.description}</p>

                      <div className="pt-3 border-t border-white/10 space-y-1 font-mono tabular-nums text-xs">
                        <div className="flex justify-between text-slate-300">
                          <span>Monthly Rate</span>
                          <span>{formatBdt(plan.monthlyFeeBdt)}/mo</span>
                        </div>
                        <div className="flex justify-between text-slate-300">
                          <span>Standard 4X Kit</span>
                          <span className="text-cyan-300 font-bold">৳0 (FREE)</span>
                        </div>
                        <div className="flex justify-between text-white font-bold text-sm pt-1">
                          <span>3-Month Advance</span>
                          <span>{formatBdt(plan.threeMonthServiceBdt)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Offer Conditions */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>Offer Conditions & 3-Month Commitment</span>
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                {CHRISTMAS_OFFER_2026.conditions.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Server-Validated Checkout Form */}
          <div className="lg:col-span-5 min-w-0">
            <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-6 lg:sticky lg:top-20 space-y-5">
              <div className="border-b border-white/10 pb-3.5">
                <h2 className="text-lg font-bold text-white">2. Complete Your Claim</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Order ID is generated automatically. Eligibility is verified on the server.
                </p>
              </div>

              {orderError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/50 bg-red-950/40 p-3 text-xs text-red-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{orderError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitOrder} noValidate className="space-y-4 text-xs">
                <div>
                  <label htmlFor="xmas-full-name" className="block text-slate-200 font-semibold mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="xmas-full-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3.5 text-sm text-white outline-none"
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-red-300">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="xmas-phone" className="block text-slate-200 font-semibold mb-1.5">
                    Mobile Number (Bangladesh) *
                  </label>
                  <input
                    id="xmas-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3.5 text-sm font-mono text-white outline-none"
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-red-300">{fieldErrors.phone}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="xmas-email" className="block text-slate-200 font-semibold mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="xmas-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3.5 text-sm text-white outline-none"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-300">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="xmas-district" className="block text-slate-200 font-semibold mb-1.5">
                    District *
                  </label>
                  <select
                    id="xmas-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3.5 text-sm text-white outline-none"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="xmas-address" className="block text-slate-200 font-semibold mb-1.5">
                    Full Delivery Address *
                  </label>
                  <textarea
                    id="xmas-address"
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Flat, Road, Area, Thana, District"
                    className="w-full rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3.5 py-2.5 text-sm text-white outline-none resize-y"
                  />
                  {fieldErrors.address && (
                    <p className="mt-1 text-xs text-red-300">{fieldErrors.address}</p>
                  )}
                </div>

                {/* Transparent Breakdown */}
                <div className="rounded-lg border border-slate-800 bg-[#04070c] p-4 space-y-2.5 font-mono tabular-nums text-xs">
                  <div className="flex justify-between gap-2 text-slate-200">
                    <span>Starlink Standard 4X Kit</span>
                    <span className="text-cyan-300 font-bold">
                      ৳0 (FREE · <span className="line-through text-slate-400 font-normal">{formatBdt(breakdown.referenceHardwarePriceBdt)}</span>)
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-slate-200">
                    <span>
                      {breakdown.planName} ({formatBdt(breakdown.monthlyFeeBdt)} × 3 mo)
                    </span>
                    <span>{formatBdt(breakdown.serviceAdvanceTotalBdt)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-slate-200">
                    <span>Shipping Fee (Bangladesh)</span>
                    <span>
                      {breakdown.shippingFeeBdt === 0 ? '৳0 (FREE)' : formatBdt(breakdown.shippingFeeBdt)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2.5 border-t border-slate-800">
                    <span>Total Advance Payable</span>
                    <span>{formatBdt(breakdown.totalPayableBdt)} BDT</span>
                  </div>
                  <p className="font-sans text-[11px] text-slate-400 pt-1">
                    Advance online payment only · No Cash on Delivery (COD) · No coupon required.
                  </p>
                  <div className="pt-2 border-t border-slate-800/80 font-sans">
                    <BrandLogoStrip
                      brands={['bkash', 'nagad', 'rocket', 'upay']}
                      genericMethods={[
                        { id: 'bangla-qr', label: 'Bangla QR' },
                        { id: 'bank-transfer', label: 'NPSB Bank' },
                      ]}
                      size="xs"
                      surface="dark"
                      ariaLabel="Eligible Advance Payment Methods"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="christmas-submit-order"
                  className="w-full min-h-[50px] rounded-lg bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] disabled:opacity-60 text-[#04131a] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-[background-color,transform] cursor-pointer"
                >
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Opening DSLink Pay...'
                      : `Order Now — Pay ${formatBdt(breakdown.totalPayableBdt)}`}
                  </span>
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Cancellation Request Section (After 3-Month Commitment) */}
        <section
          aria-labelledby="cancellation-request-heading"
          className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 id="cancellation-request-heading" className="text-lg sm:text-xl font-bold text-white">
              Request Cancellation (After 3-Month Commitment)
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Already on the Christmas Special Offer 2026 plan? Once your 3-month minimum service
              commitment is complete, submit a cancellation request below.
            </p>
          </div>

          <form onSubmit={handleCancellationSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-3">
              <label htmlFor="cxl-order-id" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Order ID
              </label>
              <input
                id="cxl-order-id"
                type="text"
                value={cancelOrderId}
                onChange={(e) => setCancelOrderId(e.target.value)}
                placeholder="DSL-XXXXXX"
                className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3 text-sm font-mono text-white outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="cxl-phone" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Registered Mobile
              </label>
              <input
                id="cxl-phone"
                type="tel"
                value={cancelPhone}
                onChange={(e) => setCancelPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3 text-sm font-mono text-white outline-none"
              />
            </div>
            <div className="md:col-span-4">
              <label htmlFor="cxl-reason" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Reason
              </label>
              <input
                id="cxl-reason"
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancellation"
                className="w-full min-h-[44px] rounded-lg bg-[#04070c] border border-slate-600 focus:border-cyan-400 px-3 text-sm text-white outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={cancelSubmitting}
                className="w-full min-h-[44px] rounded-lg border border-slate-600 hover:border-white bg-white/5 hover:bg-white/10 text-white font-semibold text-xs px-4 transition-colors cursor-pointer disabled:opacity-50"
              >
                {cancelSubmitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>

          {cancelResult && (
            <div
              role="status"
              className={`rounded-lg border p-3 text-xs flex items-start gap-2 ${
                cancelResult.ok
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  : 'border-red-500/40 bg-red-950/30 text-red-200'
              }`}
            >
              {cancelResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{cancelResult.message}</span>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default ChristmasOfferPage;
