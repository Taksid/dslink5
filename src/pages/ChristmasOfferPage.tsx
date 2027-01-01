import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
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

  // Cancellation request form (after 6-month commitment)
  const [cancelOrderId, setCancelOrderId] = useState('');
  const [cancelPhone, setCancelPhone] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelResult, setCancelResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = 'New Year Offer — Free Starlink Kit on 6-Month Pack (Bangladesh Home Only) | DSLink';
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
          data?.error || 'Could not process your New Year Offer claim. Please check your details.'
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

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] space-y-6 sm:space-y-10 min-w-0"
      >
        {/* Campaign Hero — Compact Option-First Card */}
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 p-4 sm:p-6 items-center">
            <div className="md:col-span-4 lg:col-span-3">
              <ProductImageFrame
                productId="starlink-standard-4x-bd-residential"
                productName="Starlink Standard 4X Kit"
                alt="Original Starlink Standard 4X Bangladesh Residential hardware kit"
                aspectClass="aspect-[16/10] md:aspect-square"
                paddingClass="p-3"
                sizes="(max-width: 768px) 92vw, 320px"
                eager
                className="rounded-lg"
              />
            </div>

            <div className="md:col-span-8 lg:col-span-9 min-w-0 space-y-3.5">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  New Year Offer · Only Bangladesh · Home Use Only
                </div>
                <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight leading-tight mt-0.5">
                  Free Starlink Kit with 6-Month Pack
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  6 মাসের হোম প্যাক নিলে Starlink Standard 4X কিট সম্পূর্ণ ফ্রি — শুধুমাত্র বাংলাদেশের ভেতরে বাসায় (Home) ব্যবহারের জন্য।
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 font-mono tabular-nums">
                <div className="rounded-lg bg-[#04070c] px-3 py-2">
                  <div className="text-[10px] text-slate-400">Kit Price</div>
                  <div className="text-sm sm:text-base font-bold text-cyan-300">
                    ৳0 <span className="text-[10px] text-slate-500 line-through font-normal">৳25,000</span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#04070c] px-3 py-2">
                  <div className="text-[10px] text-slate-400 truncate">Res. Lite · 6 Mo</div>
                  <div className="text-sm sm:text-base font-bold text-white">৳25,200</div>
                </div>
                <div className="rounded-lg bg-[#04070c] px-3 py-2">
                  <div className="text-[10px] text-slate-400 truncate">Residential · 6 Mo</div>
                  <div className="text-sm sm:text-base font-bold text-white">৳36,000</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#christmas-checkout"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors whitespace-nowrap"
                >
                  <span>Order Now</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                {availableFreeKits !== null && availableFreeKits > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {availableFreeKits} kits ready
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Plan Selector & Checkout */}
        <section id="christmas-checkout" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left: Eligible Plan Selection + Conditions */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  1. Select Eligible Home Plan (BD Only)
                </h2>
                <span className="text-[11px] font-mono text-cyan-300">
                  Kit ৳0 · 6-Mo Pack
                </span>
              </div>

              <div role="radiogroup" aria-label="Eligible New Year Offer Plans (Bangladesh Home Only)" className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-2.5 ${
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
                        <span className={`text-xs font-mono uppercase tracking-wider font-semibold ${active ? 'text-cyan-300' : 'text-slate-500'}`}>
                          {active ? '✓ Selected' : 'Select'}
                        </span>
                      </div>

                      <div className="pt-2.5 border-t border-slate-800/70 space-y-1 font-mono tabular-nums text-xs">
                        <div className="flex justify-between text-slate-400">
                          <span>Monthly</span>
                          <span>{formatBdt(plan.monthlyFeeBdt)}/mo</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Standard 4X Kit</span>
                          <span className="text-cyan-300 font-bold">৳0</span>
                        </div>
                        <div className="flex justify-between text-white font-bold text-sm pt-1">
                          <span>6-Mo Advance</span>
                          <span>{formatBdt(plan.sixMonthServiceBdt)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Offer Conditions */}
            <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
              <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-xs sm:text-sm font-bold text-white">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span>Offer Conditions · Bangladesh Only (Home) &amp; 6-Month Commitment</span>
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
              </summary>
              <div className="px-4 pb-4 pt-2 border-t border-slate-800/80">
                <ul className="space-y-2 text-xs text-slate-300">
                  {CHRISTMAS_OFFER_2026.conditions.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          </div>

          {/* Right: Server-Validated Checkout Form */}
          <div className="lg:col-span-5 min-w-0">
            <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-5 lg:sticky lg:top-20 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
                <h2 className="text-base sm:text-lg font-bold text-white">2. Complete Claim</h2>
                <span className="text-[11px] font-mono text-slate-400">No COD · No Coupon</span>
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
                      {breakdown.planName} ({formatBdt(breakdown.monthlyFeeBdt)} × 6 mo)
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

        {/* Collapsible Cancellation Request (After 6-Month Commitment) */}
        <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
          <summary className="flex items-center justify-between gap-2 px-5 py-4 cursor-pointer list-none text-sm sm:text-base font-bold text-white">
            <span>Request Cancellation (After 6-Month Commitment)</span>
            <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
          </summary>
          <div className="px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-4">
            <form onSubmit={handleCancellationSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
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
                  className="w-full min-h-[44px] rounded-lg border border-slate-600 hover:border-cyan-400 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {cancelSubmitting ? 'Submitting...' : 'Submit'}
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
          </div>
        </details>
      </main>

      <Footer />
    </div>
  );
};

export default ChristmasOfferPage;
