import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { BrandLogoStrip } from '../components/BrandLogo';
import { FullFrameArtworkHero } from '../components/ResponsiveMarketingImage';
import { ProductReviewsSection } from '../components/ProductPlansAndReviews';
import { useGeoLanguage } from '../lib/geoLanguage';
import {
  GLOBAL_DELIVERY_COPY,
  RENTAL_TERMS_SUMMARY,
  formatBdt,
  formatBdtBn,
  useCentralPricing,
} from '../lib/pricingConfig';
import { useGlobalCurrency } from '../lib/currencyConfig';
import {
  DEFAULT_RENTAL_SHIPPING_FEE_BDT,
  RENTAL_SHIPPING_EXCLUSION_NOTICE_BN,
  RENTAL_SUBSCRIPTION_PLANS,
} from '../lib/dslinkPayRules';
import {
  RENTAL_HERO_JPG,
  RENTAL_HERO_WEBP_SRCSET,
} from '../lib/productMedia';
import {
  CustomerOrderFieldErrors,
  CustomerOrderFieldKey,
  focusFirstInvalidOrderField,
  getOrCreateOrderIdempotencyKey,
  validateCustomerOrderFields,
} from '../lib/orderFormValidation';

interface RentalPlanPageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

interface RentalServicePlan {
  id: 'residential-lite' | 'residential';
  nameBn: string;
  nameMy: string;
  nameEn: string;
  speed: string;
  subFee: number;
  summaryBn: string;
  summaryMy: string;
  summaryEn: string;
}

const RESIDENTIAL_RENTAL_PLANS: RentalServicePlan[] = [
  {
    id: 'residential-lite',
    nameBn: 'Residential Lite',
    nameMy: 'Residential Lite',
    nameEn: 'Residential Lite',
    speed: '50–150 Mbps',
    subFee: 4200,
    summaryBn: 'ফিক্সড লোকেশন রেসিডেন্সিয়াল · মাসিক সাবস্ক্রিপশন আলাদাভাবে প্রযোজ্য',
    summaryMy: 'လစဉ် Subscription ကြေး သီးခြားပေးရမည်',
    summaryEn: 'Fixed-location Bangladesh Residential Lite · monthly fee billed separately',
  },
  {
    id: 'residential',
    nameBn: 'Residential',
    nameMy: 'Residential',
    nameEn: 'Residential',
    speed: '150–250+ Mbps',
    subFee: 6000,
    summaryBn: 'সর্বোচ্চ ৫ টিবি/মাস · মাসিক সাবস্ক্রিপশন আলাদাভাবে প্রযোজ্য',
    summaryMy: 'လစဉ် Subscription ကြေး သီးခြားပေးရမည်',
    summaryEn: 'Standard Residential (up to 5 TB/month) · monthly fee billed separately',
  },
];

const RENTAL_KIT_MODEL = {
  id: 'starlink-rental-kit',
  title: 'Starlink Standard 4X Rental',
  hardwareLabel: 'One-time activation fee · Available in Bangladesh',
  shortTagBn: 'ফিক্সড লোকেশন Residential রেন্টাল কিট (সর্বোচ্চ ৫ টিবি/মাস · কোনো রোমিং বা COD নেই)',
  shortTagEn: 'Fixed-location Bangladesh rental kit (up to 5 TB/month · no travel/roaming · no COD)',
  image: '/assets/catalog/starlink-standard-4x-rental-kit.jpg',
  imageAlt:
    'Starlink Standard 4X Rental kit in Bangladesh — ৳4,200 activation + ৳2,800 shipping = ৳7,000 total advance payment (advance only, no COD)',
};

export const RentalPlanPage: React.FC<RentalPlanPageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t3 } = useGeoLanguage();
  const { rentalKitPrice } = useCentralPricing();
  const { currency, formatPrice } = useGlobalCurrency();
  // Both monthly plan options are unselected initially; one valid choice is required before order placement
  const [selectedPlanId, setSelectedPlanId] = useState<'residential-lite' | 'residential' | ''>('');
  const [planChoiceError, setPlanChoiceError] = useState<string | null>(null);

  // 3 Mandatory Customer Fields ONLY (Name, Mobile Number, Full Delivery Address)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [registeredAddress, setRegisteredAddress] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CustomerOrderFieldErrors>({});
  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const addressRef = useRef<HTMLTextAreaElement | null>(null);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Server-configured rental shipping & activation fee rule
  const [rentalShippingFeeBdt, setRentalShippingFeeBdt] = useState<number>(DEFAULT_RENTAL_SHIPPING_FEE_BDT);
  const [activationRule, setActivationRule] = useState<'upfront' | 'on_activation'>('upfront');

  // Existing Rental Customer Activation -> Single Shared Subscription Payment Request
  const [activationOrderId, setActivationOrderId] = useState('');
  const [activationPlanId, setActivationPlanId] = useState<string>(RENTAL_SUBSCRIPTION_PLANS[0].id);
  const [activationBillingPeriod, setActivationBillingPeriod] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [activationLoading, setActivationLoading] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.success || !data?.rules) return;
        if (typeof data.rules.bangladeshRentalShippingBdt === 'number') {
          setRentalShippingFeeBdt(data.rules.bangladeshRentalShippingBdt);
        }
        if (data.rules.rentalActivationCollectionRule === 'on_activation') {
          setActivationRule('on_activation');
        } else {
          setActivationRule('upfront');
        }
      })
      .catch(() => {
        // Keep safe defaults
      });
    return () => {
      active = false;
    };
  }, []);

  const activeKit = RENTAL_KIT_MODEL;
  const activePlan =
    RESIDENTIAL_RENTAL_PLANS.find((p) => p.id === selectedPlanId) || null;
  const monthlyRecurringTotal = activePlan ? activePlan.subFee : 0;
  const countryCode = 'BD';
  const carrierSupported = true;
  const shippingFee = rentalShippingFeeBdt;
  const totalPayableNow = rentalKitPrice + shippingFee;
  const formattedPriceEn = formatBdt(rentalKitPrice);
  const formattedPriceBn = formatBdtBn(rentalKitPrice);
  const formattedTotalEn = formatBdt(totalPayableNow);
  const formattedTotalBn = formatBdtBn(totalPayableNow);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const navigateTo = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else if (path === '/' && onBackToMainSite) {
      onBackToMainSite();
    } else {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleRentalBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setSubmitError(null);
    setPlanChoiceError(null);

    const validation = validateCustomerOrderFields({
      fullName,
      phone,
      address: registeredAddress,
      countryCode: 'BD',
    });
    setFieldErrors(validation.errors);

    const missingPlan =
      selectedPlanId !== 'residential-lite' && selectedPlanId !== 'residential';
    if (missingPlan) {
      setPlanChoiceError('একটি সার্ভিস প্যাকেজ নির্বাচন করুন');
    }

    if (missingPlan && !validation.valid) {
      const chooserEl = document.getElementById('rental-plan-chooser');
      if (chooserEl) {
        chooserEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (missingPlan) {
      const chooserEl = document.getElementById('rental-plan-chooser');
      if (chooserEl) {
        chooserEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (!validation.valid) {
      focusFirstInvalidOrderField(validation.firstInvalidField, {
        fullName: fullNameRef.current,
        phone: phoneRef.current,
        address: addressRef.current,
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const cleanName = fullName.trim();
      const cleanPhone = validation.normalizedPhone;
      const cleanAddress = registeredAddress.trim();
      const chosenPlan = RESIDENTIAL_RENTAL_PLANS.find((p) => p.id === selectedPlanId)!;
      const checkoutIdempotencyKey = getOrCreateOrderIdempotencyKey({
        scope: 'rental',
        countryCode: 'BD',
        itemsSignature: `starlink-rental-kit:1:${chosenPlan.id}`,
        fullName: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
      });

      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: 'starlink-rental-kit',
          variantId: 'starlink-rental-kit',
          servicePlanId: chosenPlan.id,
          selectedPlanId: chosenPlan.id,
          servicePlanName: chosenPlan.nameEn,
          servicePlanFeeBdt: chosenPlan.subFee,
          monthlyPlanFeeBdt: chosenPlan.subFee,
          quantity: 1,
          countryCode: 'BD',
          currency,
          fullName: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          checkoutIdempotencyKey,
          items: [
            {
              productId: 'starlink-rental-kit',
              variantId: 'starlink-rental-kit',
              name: activeKit.title,
              quantity: 1,
              servicePlanId: chosenPlan.id,
              servicePlanName: chosenPlan.nameEn,
              monthlyPlanFeeBdt: chosenPlan.subFee,
            },
          ],
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.paymentRequest?.payPath) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          const srvErrors: CustomerOrderFieldErrors = {
            ...(data.fieldErrors.fullName ? { fullName: String(data.fieldErrors.fullName) } : {}),
            ...(data.fieldErrors.phone ? { phone: String(data.fieldErrors.phone) } : {}),
            ...(data.fieldErrors.address ? { address: String(data.fieldErrors.address) } : {}),
          };
          setFieldErrors(srvErrors);
          const firstKey: CustomerOrderFieldKey | null = srvErrors.fullName
            ? 'fullName'
            : srvErrors.phone
            ? 'phone'
            : srvErrors.address
            ? 'address'
            : null;
          focusFirstInvalidOrderField(firstKey, {
            fullName: fullNameRef.current,
            phone: phoneRef.current,
            address: addressRef.current,
          });
          return;
        }
        throw new Error(data?.error || 'DSLink Pay লিংক তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }

      const targetPayPath = String(data.paymentRequest.payPath);
      if (onNavigate) {
        onNavigate(targetPayPath);
      } else {
        window.location.assign(targetPayPath);
      }
    } catch (err: any) {
      setSubmitError(
        err?.message || 'চেকআউট শুরু করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন বা WhatsApp +880 1326-370218-এ যোগাযোগ করুন।'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleStartRentalActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activationLoading) return;
    setActivationError(null);
    const cleanedOrderId = activationOrderId.trim().toUpperCase().replace(/^#/, '');
    if (!cleanedOrderId) {
      setActivationError('অনুগ্রহ করে আপনার রেন্টাল অর্ডার নম্বর লিখুন (যেমন: DS-123456)।');
      return;
    }
    setActivationLoading(true);
    try {
      const res = await fetch(
        `/api/rental/orders/${encodeURIComponent(cleanedOrderId)}/start-activation`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planId: activationPlanId,
            billingPeriod: activationBillingPeriod.trim() || new Date().toISOString().slice(0, 7),
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.paymentRequest?.payPath) {
        throw new Error(data?.error || 'রেন্টাল অর্ডারটি পাওয়া যায়নি বা অ্যাক্টিভেশন লিংক তৈরি হয়নি।');
      }
      const payPath = String(data.paymentRequest.payPath);
      if (onNavigate) {
        onNavigate(payPath);
      } else {
        window.location.assign(payPath);
      }
    } catch (err: any) {
      setActivationError(err?.message || 'অ্যাক্টিভেশন লিংক খুলতে সমস্যা হয়েছে।');
    } finally {
      setActivationLoading(false);
    }
  };

  const planName = (p: RentalServicePlan) =>
    language === 'my' ? p.nameMy : language === 'en' ? p.nameEn : p.nameBn;
  const planSummary = (p: RentalServicePlan) =>
    language === 'my' ? p.summaryMy : language === 'en' ? p.summaryEn : p.summaryBn;

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={t3('রেন্টাল কিট অর্ডার', 'Starlink ငှားရမ်းခြင်း', 'Rental Kit Checkout')}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 space-y-5 sm:space-y-8 min-w-0"
      >
        {/* Full-Frame Uncropped /rental Hero Banner */}
        <FullFrameArtworkHero
          testId="rental-hero-section"
          imgSrc={RENTAL_HERO_JPG}
          webpSrcSet={RENTAL_HERO_WEBP_SRCSET}
          sizes="(max-width: 1200px) 100vw, 1200px"
          alt="DEVSPARK LINK (DSLink) Starlink Kits Rental in Bangladesh — Starlink Standard 4X Rental: ৳4,200 activation + ৳2,800 shipping = ৳7,000 advance"
          width={1671}
          height={941}
          layoutMode="integrated-dock"
          heading="Starlink Standard 4X Rental"
          description={t3(
            `${formattedPriceBn} অ্যাক্টিভেশন + ৳২,৮০০ শিপিং = ${formattedTotalBn} অগ্রিম · কোনো COD নেই`,
            `${formattedPriceEn} Activation + ৳2,800 Shipping = ${formattedTotalEn} Advance · No COD`,
            `${formattedPriceEn} Activation + ৳2,800 Shipping = ${formattedTotalEn} Advance · No COD`
          )}
        />

        {/* 3 Visual Rental Pricing Cards */}
        <section aria-label="Rental advance breakdown" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-xl font-bold text-white">
              {t3('অগ্রিম খরচের হিসাব', 'ကြိုတင်ငွေပေးချေမှု', 'Advance Breakdown')}
            </h2>
            <span className="text-[11px] font-semibold text-amber-300">
              Advance Only · No COD · BD Only
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-3 sm:p-4 text-center">
              <div className="text-[11px] text-slate-400">
                {t3('শিপিং', 'ပို့ဆောင်ခ', 'Shipping')}
              </div>
              <div className="text-base sm:text-2xl font-mono font-bold text-white tabular-nums mt-0.5">
                {formatBdt(shippingFee)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-3 sm:p-4 text-center">
              <div className="text-[11px] text-slate-400">
                {t3('অ্যাক্টিভেশন', 'အသက်သွင်းခ', 'Activation')}
              </div>
              <div className="text-base sm:text-2xl font-mono font-bold text-white tabular-nums mt-0.5">
                {formatBdt(rentalKitPrice)}
              </div>
            </div>
            <div className="rounded-xl border border-cyan-400/50 bg-cyan-500/10 p-3 sm:p-4 text-center">
              <div className="text-[11px] text-cyan-200 font-semibold">
                {t3('মোট অগ্রিম', 'စုစုပေါင်း', 'Advance')}
              </div>
              <div className="text-base sm:text-2xl font-mono font-extrabold text-cyan-300 tabular-nums mt-0.5">
                {formattedTotalEn}
              </div>
            </div>
          </div>

          {/* Expandable Rental Terms (preserves full approved wording) */}
          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
            <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-xs sm:text-sm font-semibold text-slate-200 hover:text-white">
              <span>{t3('রেন্টাল শর্তাবলি দেখুন', 'ငှားရမ်းခြင်း စည်းကမ်းချက်များ', 'Rental Terms & Details')}</span>
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
            </summary>
            <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 shrink-0 rounded-lg bg-[#111827] p-1 flex items-center justify-center">
                  <img
                    src={activeKit.image}
                    alt={activeKit.imageAlt}
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>
                <p className="text-xs text-slate-300">
                  {language === 'bn' ? activeKit.shortTagBn : activeKit.shortTagEn}
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {(language === 'bn' ? RENTAL_TERMS_SUMMARY.bn : RENTAL_TERMS_SUMMARY.en).map(
                  (term) => (
                    <li key={term} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />
                      <span>{term}</span>
                    </li>
                  )
                )}
              </ul>
            </div>
          </details>
        </section>

        {/* Step 2: Choose your monthly plan (Required, initially unselected) */}
        <section
          id="rental-plan-chooser"
          data-testid="rental-plan-chooser"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-white">
              {t3('মাসিক প্ল্যান নির্বাচন করুন', 'လစဉ်ပက်ကေ့ချ် ရွေးချယ်ရန်', 'Choose Monthly Plan')}
            </h2>
            <a
              href="/Legal/subscription-policy"
              onClick={(e) => navigateTo(e, '/Legal/subscription-policy')}
              className="text-xs text-slate-400 hover:text-white underline underline-offset-4"
            >
              {t3('প্যাকেজ নীতিমালা', 'Subscription မူဝါဒ', 'Subscription Policy')}
            </a>
          </div>

          <div
            role="radiogroup"
            aria-label="Choose your monthly plan"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {RESIDENTIAL_RENTAL_PLANS.map((plan) => {
              const active = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`rental-plan-option-${plan.id}`}
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setPlanChoiceError(null);
                    setSubmitError(null);
                  }}
                  className={`min-w-0 text-left rounded-xl border p-4 sm:p-5 transition-colors cursor-pointer space-y-3 ${
                    active
                      ? 'border-cyan-400 bg-[#0e1726] ring-1 ring-cyan-400/50'
                      : 'border-slate-800 bg-[#0b0f17] hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white leading-snug">
                        {planName(plan)}
                      </h3>
                      <div className="text-xs font-mono text-slate-400 mt-0.5">{plan.speed}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold font-mono tabular-nums text-white">
                        ৳{plan.subFee.toLocaleString('en-US')}
                        <span className="text-xs font-normal text-slate-400">{t3('/মাস', '/လ', '/mo')}</span>
                      </div>
                      <span className={`text-[11px] font-semibold ${active ? 'text-cyan-300' : 'text-slate-500'}`}>
                        {active ? t3('✓ নির্বাচিত', '✓ ရွေးချယ်ထားသည်', '✓ Selected') : t3('নির্বাচন', 'ရွေးချယ်ရန်', 'Select')}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {planChoiceError && (
            <div
              role="alert"
              data-testid="rental-plan-error"
              className="rounded-lg border border-amber-400/50 bg-amber-950/40 px-4 py-3 text-xs sm:text-sm text-amber-100"
            >
              {planChoiceError}
            </div>
          )}
        </section>

        {/* Step 3: Delivery Details -> Dedicated White DSLink Pay */}
        <section id="rental-checkout" className="space-y-4">
          <h2 className="text-base sm:text-lg font-semibold text-white">
            {t3(
              '৩. ডেলিভারি তথ্য ও DSLink Pay চেকআউট',
              '၃။ ပို့ဆောင်ရန် အချက်အလက်နှင့် DSLink Pay ငွေပေးချေမှု',
              '3. Delivery Details & DSLink Pay Checkout'
            )}
          </h2>

          <form
            noValidate
            onSubmit={handleRentalBooking}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Left Column: Strictly 3 Mandatory Customer Fields + Continue Pay */}
            <div className="lg:col-span-7 min-w-0 space-y-5">
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
                <h3 className="text-sm font-semibold text-white">
                  {t3('ডেলিভারি তথ্য', 'ပို့ဆောင်ရန် အချက်အလက်', 'Delivery Details')}
                </h3>

                <div className="space-y-4">
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-fullname" className="block text-xs font-semibold text-slate-200">
                      কাস্টমারের নাম *
                    </label>
                    <input
                      ref={fullNameRef}
                      id="rental-fullname"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={fieldErrors.fullName ? 'rental-fullname-error' : undefined}
                      placeholder="আপনার পূর্ণ নাম লিখুন"
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-[#04070c] border text-sm text-white placeholder:text-slate-400 focus:outline-none transition-colors ${
                        fieldErrors.fullName
                          ? 'border-red-400 focus:border-red-400'
                          : 'border-slate-600 focus:border-cyan-400'
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p
                        id="rental-fullname-error"
                        role="alert"
                        data-testid="rental-error-fullName"
                        className="text-xs font-semibold text-red-300 flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{fieldErrors.fullName}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-phone" className="block text-xs font-semibold text-slate-200">
                      মোবাইল নম্বর *
                    </label>
                    <input
                      ref={phoneRef}
                      id="rental-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (fieldErrors.phone) {
                          setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={fieldErrors.phone ? 'rental-phone-error' : undefined}
                      placeholder="01XXXXXXXXX"
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-lg bg-[#04070c] border text-sm font-mono text-white placeholder:text-slate-400 focus:outline-none transition-colors ${
                        fieldErrors.phone
                          ? 'border-red-400 focus:border-red-400'
                          : 'border-slate-600 focus:border-cyan-400'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p
                        id="rental-phone-error"
                        role="alert"
                        data-testid="rental-error-phone"
                        className="text-xs font-semibold text-red-300 flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{fieldErrors.phone}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="rental-address" className="block text-xs font-semibold text-slate-200">
                      সম্পূর্ণ ডেলিভারি ঠিকানা *
                    </label>
                    <textarea
                      ref={addressRef}
                      id="rental-address"
                      name="address"
                      rows={3}
                      autoComplete="street-address"
                      value={registeredAddress}
                      onChange={(e) => {
                        setRegisteredAddress(e.target.value);
                        if (fieldErrors.address) {
                          setFieldErrors((prev) => ({ ...prev, address: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.address)}
                      aria-describedby={fieldErrors.address ? 'rental-address-error' : undefined}
                      placeholder="বাসা/ফ্ল্যাট, রোড, এলাকা, থানা ও জেলা লিখুন"
                      className={`w-full px-3.5 py-2.5 rounded-lg bg-[#04070c] border text-sm text-white placeholder:text-slate-400 focus:outline-none transition-colors resize-y ${
                        fieldErrors.address
                          ? 'border-red-400 focus:border-red-400'
                          : 'border-slate-600 focus:border-cyan-400'
                      }`}
                    />
                    {fieldErrors.address && (
                      <p
                        id="rental-address-error"
                        role="alert"
                        data-testid="rental-error-address"
                        className="text-xs font-semibold text-red-300 flex items-center gap-1.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{fieldErrors.address}</span>
                      </p>
                    )}
                  </div>
                </div>

                <CompactShippingNotice
                  countryCode={countryCode}
                  isRental
                  onInquiryClick={() => {
                    if (onNavigate) onNavigate('/worldwide-delivery');
                    else window.location.href = '/worldwide-delivery';
                  }}
                />
              </div>

              {/* Compact Rental Advance Notice */}
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-3.5 py-2.5 text-xs text-cyan-100">
                {RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-400/50 bg-red-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-red-100"
                >
                  {submitError}
                </div>
              )}

              {/* SINGLE PAYMENT CTA: Continue Pay */}
              <button
                type="submit"
                data-testid="rental-submit-button"
                disabled={submitting || !carrierSupported}
                className="w-full min-h-[52px] py-3.5 px-5 rounded-lg bg-cyan-400 text-[#04131a] hover:bg-cyan-300 disabled:opacity-60 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'DSLink Pay খুলছে...'
                    : `Continue Pay (${formattedTotalEn})`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Right Column: Clean Compact Order Summary Showing Activation Fee and Monthly Plan Separately */}
            <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-20 space-y-4">
              <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    {t3('অর্ডার সামারি', 'အော်ဒါ အကျဉ်းချုပ်', 'Order Summary')}
                  </h3>
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                </div>

                <dl className="space-y-3 text-xs sm:text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-400 shrink-0">
                      {t3('কিট মডেল', 'စက်မော်ဒယ်', 'Kit Variant')}
                    </dt>
                    <dd className="text-right text-white font-medium min-w-0">
                      {activeKit.title}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-400 shrink-0">
                      {t3('মাসিক প্ল্যান', 'လစဉ်ပက်ကေ့ချ်', 'Selected Monthly Plan')}
                    </dt>
                    <dd
                      data-testid="rental-summary-selected-plan"
                      className={`text-right font-medium min-w-0 ${
                        activePlan ? 'text-cyan-300' : 'text-amber-300'
                      }`}
                    >
                      {activePlan
                        ? `${planName(activePlan)} (৳${monthlyRecurringTotal.toLocaleString('en-US')}/month)`
                        : 'Required — Choose above'}
                    </dd>
                  </div>

                  <div className="border-t border-slate-800/70 pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-400">
                        Activation Charge
                      </dt>
                      <dd
                        data-testid="rental-summary-activation-fee"
                        className="text-white font-semibold tabular-nums font-mono"
                      >
                        {formatBdt(rentalKitPrice)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <dt className="text-slate-400">
                        {t3('শিপিং ফি', 'ပို့ဆောင်ခ', 'Shipping Fee')} ({countryCode})
                      </dt>
                      <dd className="text-white font-semibold tabular-nums font-mono">
                        {formatBdt(shippingFee)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <dt className="text-slate-400">
                        Recurring monthly plan fee
                      </dt>
                      <dd
                        data-testid="rental-summary-monthly-fee"
                        className="text-slate-200 font-mono tabular-nums"
                      >
                        {activePlan
                          ? `৳${monthlyRecurringTotal.toLocaleString('en-US')}/month (billed separately)`
                          : 'Select Residential Lite or Residential'}
                      </dd>
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-white font-semibold">
                        Total Advance Payment (BDT)
                      </dt>
                      <dd className="text-right">
                        <div
                          data-testid="rental-summary-due-today"
                          className="text-lg font-bold text-white tabular-nums font-mono"
                        >
                          {formattedTotalEn}
                        </div>
                        {currency !== 'BDT' && (
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            ≈ {formatPrice(totalPayableNow)} ({currency})
                          </div>
                        )}
                      </dd>
                    </div>
                    {activePlan && (
                      <div className="flex items-center justify-between gap-3 text-xs text-cyan-200">
                        <dt>Recurring Monthly Fee</dt>
                        <dd className="font-mono font-semibold tabular-nums">
                          ৳{monthlyRecurringTotal.toLocaleString('en-US')}/month
                        </dd>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800/70">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-400">
                        {t3('পেমেন্ট মাধ্যম', 'ငွေပေးချေမှု', 'Payment Gateway')}
                      </dt>
                      <dd className="text-white font-medium text-right">
                        DSLink Pay (Prepaid Only · No COD)
                      </dd>
                    </div>
                    <BrandLogoStrip
                      brands={['bkash', 'nagad', 'rocket', 'upay']}
                      genericMethods={[
                        { id: 'bangla-qr', label: 'Bangla QR' },
                        { id: 'bank-transfer', label: 'NPSB Bank' },
                      ]}
                      size="xs"
                      surface="dark"
                      ariaLabel="Rental Prepaid Payment Methods"
                    />
                  </div>
                </dl>
              </div>

                {/* Collapsible Ownership, Delivery & Policy Info */}
                <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
                  <summary className="flex items-center justify-between gap-2 px-4 py-3 cursor-pointer list-none text-xs font-semibold text-slate-300 hover:text-white">
                    <span>{t3('মালিকানা ও ডেলিভারি তথ্য', 'ပိုင်ဆိုင်မှုနှင့် ပို့ဆောင်မှု', 'Ownership & Policy Info')}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
                  </summary>
                  <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 text-xs text-slate-400 space-y-2 leading-relaxed">
                    <p className="text-slate-300">
                      {t3(
                        GLOBAL_DELIVERY_COPY.rentalOwnershipNoteBn,
                        GLOBAL_DELIVERY_COPY.rentalOwnershipNoteMy,
                        GLOBAL_DELIVERY_COPY.rentalOwnershipNoteEn
                      )}
                    </p>
                    <p>
                      {t3(
                        GLOBAL_DELIVERY_COPY.subscriptionSeparateBn,
                        GLOBAL_DELIVERY_COPY.subscriptionSeparateMy,
                        GLOBAL_DELIVERY_COPY.subscriptionSeparateEn
                      )}
                    </p>
                    <p className="text-[11px] pt-1 border-t border-slate-800/70">
                      {t3(
                        GLOBAL_DELIVERY_COPY.disclaimerBn,
                        GLOBAL_DELIVERY_COPY.disclaimerMy,
                        GLOBAL_DELIVERY_COPY.disclaimerEn
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href="/Legal"
                        onClick={(e) => navigateTo(e, '/Legal')}
                        className="text-cyan-300 font-semibold hover:text-cyan-200"
                      >
                        {t3('নীতিমালা', 'မူဝါဒ', 'Legal')}
                      </a>
                      <a
                        href="/kits"
                        onClick={(e) => navigateTo(e, '/kits')}
                        className="text-cyan-300 font-semibold hover:text-cyan-200"
                      >
                        {t3('সব কিট', 'စက်များ', 'All Kits')}
                      </a>
                      <a
                        href="/support"
                        onClick={(e) => navigateTo(e, '/support')}
                        className="text-cyan-300 font-semibold hover:text-cyan-200"
                      >
                        {t3('সাপোর্ট', 'အကူအညီ', 'Support')}
                      </a>
                    </div>
                  </div>
                </details>
              </aside>
            </form>
        </section>

        {/* Collapsible Post-Delivery Activation Launcher */}
        <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
          <summary className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 cursor-pointer list-none text-xs sm:text-sm font-bold text-white">
            <span>{t3('রেন্টাল কিট হাতে পেয়েছেন? মাসিক বিল পেমেন্ট খুলুন', 'အသက်သွင်းရန် / လစဉ်ဘေလ်ပေးဆောင်ရန်', 'Already Have a Rental Kit? Pay Monthly Bill')}</span>
            <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
          </summary>
          <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-3">
            <form
              onSubmit={handleStartRentalActivation}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
            <div>
              <label htmlFor="rental-act-order-id" className="block text-xs font-semibold text-slate-200 mb-1">
                Rental Order ID *
              </label>
              <input
                id="rental-act-order-id"
                type="text"
                required
                value={activationOrderId}
                onChange={(e) => setActivationOrderId(e.target.value)}
                placeholder="DS-123456"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#04070c] border border-slate-600 text-sm font-mono text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor="rental-act-plan" className="block text-xs font-semibold text-slate-200 mb-1">
                Subscription Plan
              </label>
              <select
                id="rental-act-plan"
                value={activationPlanId}
                onChange={(e) => setActivationPlanId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#04070c] border border-slate-600 text-xs sm:text-sm text-white outline-none focus:border-cyan-400"
              >
                {RENTAL_SUBSCRIPTION_PLANS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (৳{p.monthlyFeeBdt.toLocaleString('en-US')}/mo)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rental-act-period" className="block text-xs font-semibold text-slate-200 mb-1">
                Billing Period
              </label>
              <input
                id="rental-act-period"
                type="text"
                value={activationBillingPeriod}
                onChange={(e) => setActivationBillingPeriod(e.target.value)}
                placeholder="2026-11"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#04070c] border border-slate-600 text-sm font-mono text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={activationLoading}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              {activationLoading ? 'খুলছে...' : 'সাবস্ক্রিপশন পেমেন্ট খুলুন'}
            </button>
          </form>
            {activationError && (
              <p role="alert" className="text-xs text-rose-300">
                {activationError}
              </p>
            )}
          </div>
        </details>

        {/* Product Reviews Section */}
        <ProductReviewsSection productId="starlink-rental-kit" language={language} />
      </main>

      <Footer />
    </div>
  );
};
