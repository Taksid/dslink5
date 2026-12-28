import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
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
      setError(isBn ? 'সঠিক Kit ID লিখুন' : 'Enter a valid Kit ID');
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
      setSubmittedRef({ referenceId: refId, kitId: cleaned, whatsappUrl });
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
    <div className="pt-2 border-t border-slate-800/80 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="roam-unlimited-kit-check-toggle"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isBn ? 'Kit ID যাচাই করুন' : 'Verify Kit ID'}</span>
        </button>

        <a
          href={buildKitEligibilityWhatsAppUrl({ kitId, productName, lang: language })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white"
        >
          <MessageCircle className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{DSLINK_SUPPORT_WHATSAPP_DISPLAY}</span>
        </a>
      </div>

      {open && (
        <div
          data-testid="roam-unlimited-kit-check-panel"
          className="rounded-lg border border-slate-800 bg-[#04070c] p-3 space-y-2.5"
        >
          <form onSubmit={handleVerifySubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={kitId}
              onChange={(e) => {
                setKitId(e.target.value);
                if (error) setError(null);
              }}
              placeholder={isBn ? 'KIT00123456' : 'KIT00123456'}
              aria-label="Kit ID"
              className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-700 bg-[#0b0f17] px-3 text-xs font-mono text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-3.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{isBn ? 'যাচাই করুন' : 'Verify'}</span>
            </button>
          </form>

          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}

          {submittedRef && (
            <div
              role="status"
              data-testid="roam-unlimited-kit-check-pending"
              className="rounded-md border border-amber-400/40 bg-amber-950/30 p-2.5 space-y-2 text-xs"
            >
              <div className="flex items-center gap-1.5 text-amber-200 font-semibold">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{submittedRef.referenceId} · {isBn ? 'যাচাই অপেক্ষমাণ' : 'Pending Verification'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={submittedRef.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold text-[11px]"
                >
                  <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{isBn ? 'WhatsApp-এ পাঠান' : 'Send on WhatsApp'}</span>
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
                  className="text-[11px] font-semibold text-cyan-300 underline"
                >
                  Support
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

/**
 * Option-first Eligible Plans selector:
 * Clean selectable cards with price + concise tier label, expandable Details toggle for full plan copy.
 */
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
      className="space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="eligible-plans-heading" className="text-base sm:text-lg font-bold text-white">
          {isBn ? 'প্রযোজ্য মাসিক প্ল্যান' : 'Eligible Plans'}
        </h2>
        <span className="text-xs font-mono text-slate-400 tabular-nums">
          {isRental
            ? `${isBn ? 'অ্যাক্টিভেশন' : 'Activation'}: ${formatMoney(kitPriceBdt)}`
            : `${isBn ? 'কিট' : 'Kit'}: ${formatMoney(kitPriceBdt)}`}{' '}
          · {isBn ? 'প্ল্যান আলাদা বিল' : 'Plan billed separately'}
        </span>
      </div>

      {eligiblePlans.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0b0f17] px-4 py-3 text-xs text-slate-300">
          {accessoryOnly
            ? isBn
              ? 'মাসিক প্ল্যান প্রয়োজন নেই।'
              : 'No monthly plan required.'
            : isBn
            ? 'কোনো আলাদা মাসিক প্ল্যান প্রযোজ্য নয়।'
            : 'No monthly service plan applies.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-cyan-400 bg-[#0d1826]'
                    : 'border-slate-800 bg-[#0b0f17]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-white leading-snug">{planTitle}</h3>
                      {plan.isNew && badgeText && (
                        <span
                          data-testid={`plan-new-badge-${plan.id}`}
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-400 text-[#04131a]"
                        >
                          {badgeText}
                        </span>
                      )}
                    </div>
                    {tierSummary && (
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {tierSummary}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="text-base font-bold text-cyan-300">
                      {formatMoney(plan.monthlyFeeBdt)}
                      <span className="text-[11px] font-normal text-slate-400">/mo</span>
                    </div>
                    {priceSuffix && <div className="text-[10px] text-slate-400">{priceSuffix}</div>}
                  </div>
                </div>

                <details className="group text-xs">
                  <summary className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300 cursor-pointer list-none select-none">
                    <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
                    <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-2 text-xs text-slate-300 leading-relaxed">{planDescription}</p>
                </details>

                {plan.requiresOlderKitIdVerification && (
                  <RoamUnlimitedKitEligibilityCheck
                    productName={productName}
                    language={language}
                    onNavigate={onNavigate}
                  />
                )}

                {onSelectPlan && (
                  <button
                    type="button"
                    onClick={() => onSelectPlan(isSelected ? '' : plan.id)}
                    className={`w-full min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'border border-slate-700 bg-[#04070c] hover:border-cyan-400 text-slate-200 hover:text-white'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isBn ? 'নির্বাচিত' : 'Selected'}</span>
                      </>
                    ) : (
                      <span>{isBn ? 'নির্বাচন করুন' : 'Select Plan'}</span>
                    )}
                  </button>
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

  if (reviews.length === 0) {
    return (
      <section
        aria-labelledby="product-reviews-heading"
        data-testid="product-reviews-section"
        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0b0f17] px-4 py-3 text-xs"
      >
        <h2 id="product-reviews-heading" className="font-semibold text-white">
          {isBn ? 'রিভিউ' : 'Reviews'}
        </h2>
        <span data-testid="product-reviews-empty" className="text-slate-400">
          {isBn ? '০টি রিভিউ' : 'No reviews yet'}
        </span>
      </section>
    );
  }

  return (
    <details
      data-testid="product-reviews-section"
      className="group rounded-xl border border-slate-800 bg-[#0b0f17]"
    >
      <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-sm font-bold text-white">
        <span id="product-reviews-heading">
          {isBn ? `রিভিউ (${reviews.length})` : `Reviews (${reviews.length})`}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 space-y-2.5">
        {reviews.map((review) => (
          <article key={review.id} className="rounded-lg border border-slate-800 bg-[#04070c] p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-xs text-white">{review.authorName}</div>
              <div className="flex items-center gap-0.5 text-amber-400" aria-label={`${review.rating} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3 h-3 ${i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`}
                    aria-hidden="true"
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{review.comment}</p>
          </article>
        ))}
      </div>
    </details>
  );
};
