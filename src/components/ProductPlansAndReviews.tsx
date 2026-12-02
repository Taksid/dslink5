import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  MessageCircle,
  ShieldAlert,
  Star,
} from 'lucide-react';
import {
  DSLINK_SUPPORT_WHATSAPP_DISPLAY,
  EligibleServicePlan,
  buildKitEligibilityWhatsAppUrl,
  getEligiblePlansForProduct,
  getProductReviews,
  isAccessoryProductId,
} from '../lib/servicePlans';
import { formatBdt, formatBdtBn } from '../lib/pricingConfig';

interface RoamUnlimitedKitCheckProps {
  productName?: string;
  language: string;
  onNavigate?: (path: string) => void;
}

export const RoamUnlimitedKitEligibilityCheck: React.FC<RoamUnlimitedKitCheckProps> = ({
  productName,
  language,
  onNavigate,
}) => {
  const isBn = language === 'bn';
  const [open, setOpen] = useState(false);
  const [kitId, setKitId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    referenceId: string;
    kitId: string;
    whatsappUrl: string;
  } | null>(null);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = kitId.trim();
    if (!cleaned || cleaned.length < 4) {
      setError(
        isBn
          ? 'অনুগ্রহ করে আপনার সঠিক Kit ID লিখুন (যেমন: KIT00123456)।'
          : 'Please enter a valid Kit ID (e.g. KIT00123456).'
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    const whatsappUrl = buildKitEligibilityWhatsAppUrl({
      kitId: cleaned,
      productName,
      lang: language,
    });

    try {
      const res = await fetch('/api/roam-unlimited/kit-eligibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          kitId: cleaned,
          productName: productName || 'Starlink Kit',
        }),
      });
      const data = await res.json().catch(() => ({}));
      const refId =
        typeof data?.referenceId === 'string' && data.referenceId
          ? data.referenceId
          : `DSL-CHK-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      setSubmittedRef({
        referenceId: refId,
        kitId: cleaned,
        whatsappUrl,
      });
    } catch {
      setSubmittedRef({
        referenceId: `DSL-CHK-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        kitId: cleaned,
        whatsappUrl,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="roam-unlimited-kit-check-toggle"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isBn ? 'কিটের যোগ্যতা যাচাই করুন' : 'Verify kit eligibility'}</span>
        </button>

        <a
          href={buildKitEligibilityWhatsAppUrl({ kitId, productName, lang: language })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>WhatsApp ({DSLINK_SUPPORT_WHATSAPP_DISPLAY})</span>
        </a>
      </div>

      {open && (
        <div
          data-testid="roam-unlimited-kit-check-panel"
          className="rounded-lg border border-slate-700/90 bg-[#04070c] p-3.5 space-y-3"
        >
          <div className="space-y-1">
            <div className="text-xs font-semibold text-white">
              {isBn
                ? 'পুরোনো কিটের Roam Unlimited যোগ্যতা যাচাই (Kit ID)'
                : 'Verify Older Kit Eligibility for Roam Unlimited (Kit ID)'}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isBn
                ? 'আপনার Kit ID দিন। DSLink সাপোর্ট টিম নিশ্চিত না করা পর্যন্ত কোনো পুরোনো কিটকে যোগ্য হিসেবে দেখানো হয় না।'
                : 'Enter your Kit ID. No older kit is shown as eligible until DSLink Support returns a confirmed verification result.'}
            </p>
          </div>

          <form onSubmit={handleVerifySubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={kitId}
              onChange={(e) => {
                setKitId(e.target.value);
                if (error) setError(null);
              }}
              placeholder={isBn ? 'Kit ID লিখুন (যেমন: KIT00123456)' : 'Enter Kit ID (e.g. KIT00123456)'}
              aria-label="Kit ID"
              className="flex-1 min-w-0 min-h-[40px] rounded-md border border-slate-700 bg-[#0b0f17] px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-3.5 py-2 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{isBn ? 'কিটের যোগ্যতা যাচাই করুন' : 'Verify kit eligibility'}</span>
            </button>
          </form>

          {error && (
            <p role="alert" className="text-xs text-rose-300 font-medium">
              {error}
            </p>
          )}

          {submittedRef && (
            <div
              role="status"
              data-testid="roam-unlimited-kit-check-pending"
              className="rounded-md border border-amber-400/40 bg-amber-950/30 p-3 space-y-2 text-xs"
            >
              <div className="flex items-start gap-2 text-amber-200 font-semibold">
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isBn
                    ? `যাচাই অপেক্ষমাণ (${submittedRef.referenceId}) — এখনো যোগ্যতা নিশ্চিত হয়নি`
                    : `Verification Pending (${submittedRef.referenceId}) — Not Yet Confirmed Eligible`}
                </span>
              </div>
              <p className="text-[11px] text-slate-200 leading-relaxed">
                {isBn
                  ? `Kit ID "${submittedRef.kitId}"-এর জন্য যাচাই অনুরোধ তৈরি হয়েছে। নিশ্চিত ফলাফল জানতে নিচের বাটনে চাপ দিয়ে DSLink সাপোর্টে পাঠান।`
                  : `Verification request logged for Kit ID "${submittedRef.kitId}". Send this Kit ID to DSLink Support below to receive a confirmed eligibility result.`}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <a
                  href={submittedRef.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-semibold text-xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'WhatsApp-এ যাচাই পাঠান' : 'Send on WhatsApp'}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="/support"
                  onClick={(e) => {
                    if (onNavigate && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate('/support');
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  <span>{isBn ? 'DSLink সাপোর্ট পেজ' : 'DSLink Support Page'}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface EligiblePlansSectionProps {
  productId: string;
  productName: string;
  kitPriceBdt: number;
  isRental?: boolean;
  language: string;
  selectedPlanId?: string;
  onSelectPlan?: (planId: string) => void;
  onNavigate?: (path: string) => void;
}

export const EligiblePlansSection: React.FC<EligiblePlansSectionProps> = ({
  productId,
  productName,
  kitPriceBdt,
  isRental = false,
  language,
  selectedPlanId,
  onSelectPlan,
  onNavigate,
}) => {
  const isBn = language === 'bn';
  const eligiblePlans: EligibleServicePlan[] = getEligiblePlansForProduct(productId);
  const accessoryOnly = isAccessoryProductId(productId);

  const formatMoney = (amount: number) => (isBn ? formatBdtBn(amount) : formatBdt(amount));

  return (
    <section
      aria-labelledby="eligible-plans-heading"
      data-testid="product-eligible-plans-section"
      className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <h2 id="eligible-plans-heading" className="text-lg sm:text-xl font-bold text-white">
            {isBn ? 'প্রযোজ্য প্ল্যান' : 'Eligible Plans'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            {isBn
              ? `${productName}-এর জন্য শুধুমাত্র প্রযোজ্য মাসিক প্ল্যান নিচে দেখানো হয়েছে। কিটের এককালীন দাম এবং মাসিক প্ল্যান ফি সম্পূর্ণ আলাদা।`
              : `Only monthly plans eligible for ${productName} are shown below. One-time hardware kit price and monthly plan fee are billed separately.`}
          </p>
        </div>

        {/* Clear Separation: One-Time Hardware Price vs Monthly Plan Fee */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="rounded-lg border border-slate-700 bg-[#04070c] px-3 py-1.5">
            <span className="text-slate-400">
              {isRental
                ? isBn
                  ? 'এককালীন অ্যাক্টিভেশন ফি: '
                  : 'One-time activation fee: '
                : isBn
                ? 'কিটের এককালীন দাম: '
                : 'One-time kit price: '}
            </span>
            <strong className="font-mono text-white tabular-nums">{formatMoney(kitPriceBdt)}</strong>
          </div>
          <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3 py-1.5 text-cyan-200">
            {isBn ? 'মাসিক প্ল্যান ফি আলাদাভাবে প্রযোজ্য' : 'Monthly plan fee billed separately'}
          </div>
        </div>
      </div>

      {eligiblePlans.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#04070c] p-4 text-xs sm:text-sm text-slate-300">
          {accessoryOnly
            ? isBn
              ? 'এই অ্যাক্সেসরিটির জন্য আলাদা কোনো মাসিক Starlink সার্ভিস প্ল্যান প্রয়োজন নেই। শুধু এককালীন হার্ডওয়্যার দাম প্রযোজ্য।'
              : 'No separate monthly Starlink service plan is required for this accessory. Only the one-time hardware price applies.'
            : isBn
            ? 'এই পণ্যের জন্য আলাদা কোনো মাসিক প্ল্যান নেই।'
            : 'No separate monthly service plan applies to this product.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {eligiblePlans.map((plan) => {
            const isSelected = Boolean(selectedPlanId && selectedPlanId === plan.id);
            const planTitle = isBn ? plan.nameBn : plan.nameEn;
            const planDescription = isBn ? plan.descriptionBn : plan.descriptionEn;
            const tierSummary = isBn ? plan.tierSummaryBn : plan.tierSummaryEn;
            const priceSuffix = isBn ? plan.priceSuffixBn : plan.priceSuffixEn;
            const badgeText = isBn ? plan.badgeBn : plan.badgeEn;

            return (
              <div
                key={plan.id}
                data-testid={`eligible-plan-card-${plan.id}`}
                className={`rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-cyan-400 bg-[#0e1726] ring-1 ring-cyan-400/40'
                    : 'border-slate-800 bg-[#04070c]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                          {planTitle}
                        </h3>
                        {plan.isNew && badgeText && (
                          <span
                            data-testid={`plan-new-badge-${plan.id}`}
                            className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-400 text-[#04131a]"
                          >
                            {badgeText}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        {isBn ? 'মাসিক প্ল্যান ফি' : 'Monthly plan fee'}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-cyan-300">
                        {formatMoney(plan.monthlyFeeBdt)}
                        <span className="text-xs font-normal text-slate-400">
                          {isBn ? ' / মাস' : ' / month'}
                        </span>
                      </div>
                      {priceSuffix && (
                        <div className="text-[11px] text-slate-400">{priceSuffix}</div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {planDescription}
                  </p>

                  {tierSummary && (
                    <div className="rounded-md border border-slate-800 bg-[#0b0f17] px-3 py-2 text-[11px] sm:text-xs font-mono text-slate-300">
                      {tierSummary}
                    </div>
                  )}
                </div>

                {plan.requiresOlderKitIdVerification && (
                  <RoamUnlimitedKitEligibilityCheck
                    productName={productName}
                    language={language}
                    onNavigate={onNavigate}
                  />
                )}

                {onSelectPlan && (
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      {isBn
                        ? 'কিটের সাথে ঐচ্ছিকভাবে নির্বাচন করুন'
                        : 'Optional add-on with kit order'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectPlan(isSelected ? '' : plan.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                        isSelected
                          ? 'bg-cyan-400/20 border border-cyan-400/60 text-cyan-200'
                          : 'border border-slate-700 bg-[#0b0f17] hover:border-cyan-400 text-slate-200 hover:text-white'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isBn ? 'নির্বাচিত' : 'Selected'}</span>
                        </>
                      ) : (
                        <span>{isBn ? 'প্ল্যান নির্বাচন করুন' : 'Select Plan'}</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

interface ProductReviewsSectionProps {
  productId: string;
  language: string;
}

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  productId,
  language,
}) => {
  const isBn = language === 'bn';
  const reviews = getProductReviews(productId);

  return (
    <section
      aria-labelledby="product-reviews-heading"
      data-testid="product-reviews-section"
      className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <h2 id="product-reviews-heading" className="text-lg sm:text-xl font-bold text-white">
          {isBn ? 'রিভিউ' : 'Reviews'}
        </h2>
        <span className="text-xs font-mono text-slate-400">
          {reviews.length > 0
            ? isBn
              ? `${reviews.length}টি রিভিউ`
              : `${reviews.length} reviews`
            : isBn
            ? '০টি রিভিউ'
            : '0 reviews'}
        </span>
      </div>

      {reviews.length === 0 ? (
        <p data-testid="product-reviews-empty" className="text-sm text-slate-300 py-3">
          {isBn ? 'এখনো কোনো রিভিউ নেই' : 'No reviews yet'}
        </p>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-lg border border-slate-800 bg-[#04070c] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm text-white">{review.authorName}</div>
                <div
                  className="flex items-center gap-0.5 text-amber-400"
                  aria-label={`${review.rating} out of 5 stars`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{review.comment}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
