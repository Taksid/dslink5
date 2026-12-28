import React, { useEffect, useState } from 'react';
import {
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { PromotionalCoverHero } from '../components/ResponsiveMarketingImage';
import { RoamUnlimitedKitEligibilityCheck } from '../components/ProductPlansAndReviews';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { formatBdt, formatBdtBn, useCentralPricing } from '../lib/pricingConfig';
import { addItemToCart } from '../lib/cartStore';
import { SHIPPING_COUNTRIES } from '../lib/shippingConfig';

interface RoamingPackage {
  id: string;
  name: string;
  nameBn?: string;
  tier: string;
  monthlyPriceBdt: number;
  dataCap: string;
  coverage: string;
  eligibleFor90DayGuarantee: boolean;
  isNew?: boolean;
  requiresOlderKitIdVerification?: boolean;
  description: string;
  descriptionBn?: string;
}

interface RoamingGuaranteePageProps {
  initialSection?: 'roaming' | 'refund';
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

export const RoamingGuaranteePage: React.FC<RoamingGuaranteePageProps> = ({
  initialSection = 'roaming',
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t } = useGeoLanguage();
  const isBn = language === 'bn';
  const { formatPrice } = useGlobalCurrency();
  const { standard4xPrice, miniKitPrice } = useCentralPricing();

  const [packages, setPackages] = useState<RoamingPackage[]>([]);
  const [addedId, setAddedId] = useState<string | null>(null);

  // Eligibility + Refund Claim state
  const [kitType, setKitType] = useState<'purchase' | 'rental'>('purchase');
  const [roamingPackageId, setRoamingPackageId] = useState('roam-30-days');
  const [activationDate, setActivationDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [eligibilityResult, setEligibilityResult] = useState<any | null>(null);
  const [checkingElig, setCheckingElig] = useState(false);

  const [orderId, setOrderId] = useState('');
  const [kitSerial, setKitSerial] = useState('');
  const [countryCode, setCountryCode] = useState('MM');
  const [restrictionReport, setRestrictionReport] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<Array<{ name: string; mimeType: string; sizeBytes: number }>>([]);
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState<any | null>(null);

  // Track refund
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackedRefunds, setTrackedRefunds] = useState<any[]>([]);
  const [trackSearched, setTrackSearched] = useState(false);
  const [refundWorkbenchTab, setRefundWorkbenchTab] = useState<'eligibility' | 'claim' | 'track'>(
    initialSection === 'refund' ? 'claim' : 'eligibility'
  );

  useEffect(() => {
    window.scrollTo(0, 0);

    fetch('/api/roaming/packages')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.packages)) {
          setPackages(data.packages);
          if (data.packages[0]?.id) setRoamingPackageId(data.packages[0].id);
        }
      })
      .catch(() => {});
  }, [initialSection]);

  const handleCheckEligibility = async () => {
    setCheckingElig(true);
    setEligibilityResult(null);
    try {
      const res = await fetch('/api/refunds/check-eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kitType, roamingPackageId, activationDate }),
      });
      const data = await res.json();
      setEligibilityResult(data);
    } catch {
      setEligibilityResult({ eligible: false, reason: 'Unable to check eligibility right now.' });
    } finally {
      setCheckingElig(false);
    }
  };

  const handleEvidenceSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'application/pdf']);
    setEvidenceFiles(
      files
        .filter((f) => allowed.has(f.type) && f.size <= 5 * 1024 * 1024)
        .map((f) => ({ name: f.name, mimeType: f.type, sizeBytes: f.size }))
    );
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    setClaimSuccess(null);
    setClaimSubmitting(true);
    try {
      const res = await fetch('/api/refunds/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          kitSerial,
          kitType,
          roamingPackageId,
          activationDate,
          countryCode,
          restrictionReport,
          customerName,
          customerEmail,
          customerPhone,
          evidenceFiles,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setClaimError(data?.error || 'Refund claim submission failed.');
      } else {
        setClaimSuccess(data.claim);
        setTrackOrderId(data.claim.orderId);
      }
    } catch {
      setClaimError('Network error submitting refund claim.');
    } finally {
      setClaimSubmitting(false);
    }
  };

  const handleTrackRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackSearched(true);
    try {
      const res = await fetch(`/api/refunds/claims?orderId=${encodeURIComponent(trackOrderId.trim())}`);
      const data = await res.json();
      setTrackedRefunds(Array.isArray(data?.claims) ? data.claims : []);
    } catch {
      setTrackedRefunds([]);
    }
  };

  const handleBundleAddToCart = (pkg: RoamingPackage, kitId: 'starlink-standard-4x' | 'starlink-mini-kit') => {
    addItemToCart({
      productId: kitId,
      name:
        kitId === 'starlink-mini-kit'
          ? 'Starlink Mini Kit (Purchase)'
          : 'Starlink Standard Kit 4X (Purchase)',
      category: 'purchase',
      quantity: 1,
      roamingPackageId: pkg.id,
    });
    setAddedId(`${pkg.id}-${kitId}`);
    setTimeout(() => setAddedId(null), 2000);
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel="Roaming & 90-Day Guarantee"
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1100px] mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6 min-w-0"
      >
        <PromotionalCoverHero
          mediaKey="maritime-ocean-roaming"
          overlayZone="top-left"
          testId="roaming-hero-section"
          heading={
            initialSection === 'refund'
              ? t('refund.title', '90-Day Roaming Money-Back Guarantee')
              : 'Starlink Roaming & 90-Day Guarantee'
          }
          description={
            <>
              Standard 4X ({formatPrice(standard4xPrice)}) · Mini ({formatPrice(miniKitPrice)}) · Monthly plans billed separately.
            </>
          }
        />

        {/* Roaming Packages Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-white" />
              <span>
                {isBn ? 'প্রযোজ্য Starlink রোমিং প্ল্যান' : 'Available Starlink Roaming Packages'}
              </span>
            </h2>
            <span className="text-xs text-slate-400">
              {isBn
                ? 'কিটের এককালীন দাম আলাদা · মাসিক প্ল্যান ফি আলাদাভাবে প্রযোজ্য'
                : 'One-time kit price separate · Monthly subscription billed separately'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {packages.map((pkg) => {
              const title = isBn && pkg.nameBn ? pkg.nameBn : pkg.name;
              const desc = isBn && pkg.descriptionBn ? pkg.descriptionBn : pkg.description;
              const monthlyLabel = isBn
                ? formatBdtBn(pkg.monthlyPriceBdt)
                : formatBdt(pkg.monthlyPriceBdt);

              return (
                <div
                  key={pkg.id}
                  data-testid={`roaming-pkg-card-${pkg.id}`}
                  className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      {pkg.tier}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white">{title}</h3>
                      {pkg.isNew && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-400 text-[#04131a]">
                          {isBn ? 'নতুন' : 'New'}
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-mono font-bold text-white tabular-nums">
                      {monthlyLabel}
                      <span className="text-xs font-normal text-slate-400">
                        {isBn ? ' / মাস' : ' /month'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{desc}</p>
                    <div className="pt-2 space-y-1 text-[11px] text-slate-400 border-t border-slate-800/70">
                      <div>
                        <strong className="text-slate-200">{isBn ? 'ডেটা:' : 'Data:'}</strong> {pkg.dataCap}
                      </div>
                      <div>
                        <strong className="text-slate-200">{isBn ? 'কভারেজ:' : 'Coverage:'}</strong> {pkg.coverage}
                      </div>
                      {pkg.eligibleFor90DayGuarantee && (
                        <div className="text-emerald-300 font-medium pt-0.5">
                          ✓ 90-Day Money-Back Eligible (Purchase Only)
                        </div>
                      )}
                    </div>

                    {pkg.requiresOlderKitIdVerification && (
                      <RoamUnlimitedKitEligibilityCheck
                        productName={title}
                        language={language}
                        onNavigate={onNavigate}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800/70">
                    <button
                      type="button"
                      onClick={() => handleBundleAddToCart(pkg, 'starlink-standard-4x')}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-[11px] cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {addedId === `${pkg.id}-starlink-standard-4x` ? 'Added!' : '+ Standard 4X'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBundleAddToCart(pkg, 'starlink-mini-kit')}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2.5 rounded-xl border border-slate-700 hover:border-cyan-400/60 hover:bg-white/5 text-white font-semibold text-[11px] cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {addedId === `${pkg.id}-starlink-mini-kit` ? 'Added!' : '+ Mini Kit'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 90-Day Roaming Money-Back Policy (Collapsible) */}
        <section id="money-back-guarantee" className="space-y-4">
          <details className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 text-xs">
            <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{t('refund.title', '90-Day Roaming Money-Back Guarantee Rules')}</span>
              </span>
              <span className="text-[11px] font-mono text-cyan-300">Eligible &amp; Exclusions</span>
            </summary>
            <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
              <p className="text-slate-300 leading-relaxed">
                Applies <strong className="text-white">exclusively to outright-purchased Starlink Kits</strong> paired with an eligible DSLink roaming package if official country/regional roaming restrictions prevent operation within 90 days of activation.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3.5 space-y-1.5">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Eligible Claims</span>
                  </div>
                  <ul className="space-y-1 text-slate-300 list-disc pl-4">
                    <li>Purchased Standard Kit 4X or Mini Kit from DSLink.</li>
                    <li>Paired with an eligible DSLink Roaming Package.</li>
                    <li>Submitted within 90 calendar days with restriction evidence.</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-3.5 space-y-1.5">
                  <div className="font-semibold text-amber-200 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Exclusions &amp; Compliance</span>
                  </div>
                  <ul className="space-y-1 text-slate-300 list-disc pl-4">
                    <li>
                      <strong className="text-white">Rental Kits are strictly NOT eligible.</strong>
                    </li>
                    <li>DSLink does not circumvent local laws or Starlink policies.</li>
                    <li>Hardware must be returned undamaged upon approval.</li>
                  </ul>
                </div>
              </div>
            </div>
          </details>

          {/* Option-First Workbench Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            {[
              { id: 'eligibility', label: '1. Check Eligibility' },
              { id: 'claim', label: '2. Submit Claim' },
              { id: 'track', label: '3. Track Claim' },
            ].map((tab) => {
              const active = refundWorkbenchTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRefundWorkbenchTab(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-400 text-[#04131a]'
                      : 'border border-slate-800 bg-[#0b0f17] text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {refundWorkbenchTab === 'eligibility' && (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs max-w-xl">
              <h3 className="text-base font-bold text-white">Check 90-Day Eligibility</h3>
              <label className="block space-y-1.5">
                <span className="text-slate-300 block">Kit Ownership Type</span>
                <select
                  value={kitType}
                  onChange={(e) => setKitType(e.target.value as 'purchase' | 'rental')}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                >
                  <option value="purchase">Purchased Kit (Eligible if paired with Roaming)</option>
                  <option value="rental">Rental Kit (NOT Eligible)</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-slate-300 block">Roaming Package</span>
                <select
                  value={roamingPackageId}
                  onChange={(e) => setRoamingPackageId(e.target.value)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="none">No Roaming Package</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-slate-300 block">Roaming Activation Date</span>
                <input
                  type="date"
                  value={activationDate}
                  onChange={(e) => setActivationDate(e.target.value)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-sm outline-none"
                />
              </label>

              <button
                type="button"
                onClick={handleCheckEligibility}
                disabled={checkingElig}
                className="w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
              >
                {checkingElig ? 'Calculating...' : 'Verify 90-Day Eligibility'}
              </button>

              {eligibilityResult && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    eligibilityResult.eligible
                      ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    {eligibilityResult.eligible ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{eligibilityResult.eligible ? 'Eligible for Refund Claim' : 'Not Eligible'}</span>
                  </div>
                  <p className="mt-1 leading-relaxed">{eligibilityResult.reason}</p>
                </div>
              )}
            </div>
          )}

          {refundWorkbenchTab === 'claim' && (
            <form
              onSubmit={handleSubmitRefund}
              className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 space-y-4 text-xs"
            >
              <h3 className="text-base font-bold text-white">Submit 90-Day Roaming Refund Claim</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">Purchase Order ID *</span>
                  <input
                    type="text"
                    required
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="DS-123456"
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-sm outline-none"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">KIT Serial Number</span>
                  <input
                    type="text"
                    value={kitSerial}
                    onChange={(e) => setKitSerial(e.target.value)}
                    placeholder="KIT00123456"
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-sm outline-none"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">Country Experiencing Restriction *</span>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                  >
                    {SHIPPING_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">Customer Full Name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">Phone / WhatsApp *</span>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-sm outline-none"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-slate-300 block">Email Address</span>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-slate-300 block">Restriction Report &amp; Account Notice *</span>
                <textarea
                  required
                  rows={3}
                  value={restrictionReport}
                  onChange={(e) => setRestrictionReport(e.target.value)}
                  placeholder="Starlink app message, location, roaming plan ID, and date stopped."
                  className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-slate-300 block">
                  Evidence (JPG, PNG, WEBP, PDF — max 5 MB)
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
                  onChange={handleEvidenceSelect}
                  className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border file:border-slate-700 file:bg-white/10 file:text-white"
                />
              </div>

              {claimError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-red-200">
                  {claimError}
                </div>
              )}
              {claimSuccess && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-emerald-200 space-y-1">
                  <div className="font-bold text-white">Refund Claim Submitted — #{claimSuccess.id}</div>
                  <p>
                    Verified within 90-day window (Day {claimSuccess.daysSinceActivation} of 90). Our team will review your evidence and contact you.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={claimSubmitting || kitType === 'rental'}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {kitType === 'rental'
                  ? 'Rental Kits Excluded'
                  : claimSubmitting
                  ? 'Submitting...'
                  : 'Submit 90-Day Refund Claim'}
              </button>
            </form>
          )}

          {refundWorkbenchTab === 'track' && (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 max-w-xl">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Search className="w-4 h-4 text-cyan-400" />
                <span>Track Existing Refund Claim</span>
              </h3>
              <form onSubmit={handleTrackRefund} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  placeholder="Order ID (e.g. DS-123456)"
                  className="flex-1 bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-xs outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
                >
                  Track
                </button>
              </form>
              {trackSearched && trackedRefunds.length === 0 && (
                <p className="text-xs text-slate-400">No refund claims found for that Order ID.</p>
              )}
              {trackedRefunds.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-800 bg-[#04070c] p-3 space-y-1 text-xs">
                  <div className="flex justify-between font-mono">
                    <span className="text-white font-bold">#{r.id}</span>
                    <span className="text-emerald-300">{r.status}</span>
                  </div>
                  <p className="text-slate-400">
                    Order #{r.orderId} · Country: {r.countryCode} · Day {r.daysSinceActivation}/90
                  </p>
                  {r.adminNotes && <p className="text-slate-300">Note: {r.adminNotes}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default RoamingGuaranteePage;
