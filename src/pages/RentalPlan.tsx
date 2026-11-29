import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  HelpCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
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
    'Starlink Standard 4X Rental kit in Bangladesh with BDT 3,000 one-time activation fee',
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

  // Checkout Address Form State -> Routes to dedicated white DSLink Pay (/pay/<secure-token>)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [registeredAddress, setRegisteredAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [agreePolicies, setAgreePolicies] = useState(true);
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
  const totalPayableNow =
    activationRule === 'on_activation' ? shippingFee : rentalKitPrice + shippingFee;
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

  const getOrCreateRentalIdempotencyKey = (): string => {
    const fp = [
      'starlink-rental-kit',
      selectedPlanId || 'unselected',
      phone.replace(/[^0-9]/g, ''),
      district.trim().toLowerCase(),
      registeredAddress.trim().toLowerCase().slice(0, 40),
    ].join('|');
    const storageKey = `dslink_rental_idem_${fp}`;
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing && existing.length >= 12) return existing;
      const fresh = `RNTL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(storageKey, fresh);
      return fresh;
    } catch {
      return `RNTL-${fp.slice(0, 56)}`;
    }
  };

  const handleRentalBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setPlanChoiceError(null);

    if (selectedPlanId !== 'residential-lite' && selectedPlanId !== 'residential') {
      const msg =
        'Please choose your monthly plan (Residential Lite or Residential) before placing your rental order.';
      setPlanChoiceError(msg);
      setSubmitError(msg);
      const chooserEl = document.getElementById('rental-plan-chooser');
      if (chooserEl) {
        chooserEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (!agreePolicies) {
      setSubmitError(
        t3(
          'অর্ডার সাবমিট করতে নীতিমালা সম্মতি বক্সে টিক (✓) দিন।',
          'အော်ဒါတင်ရန် စည်းကမ်းချက် သဘောတူညီချက်ကို အမှန်ခြစ်ပေးပါ။',
          'Please agree to the Legal & Policy terms before continuing.'
        )
      );
      return;
    }

    if (!fullName.trim() || !phone.trim() || !registeredAddress.trim()) {
      setSubmitError(
        t3(
          'অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং ডেলিভারি/নিবন্ধিত ঠিকানা লিখুন।',
          'ကျေးဇူးပြု၍ အမည်၊ ဖုန်းနံပါတ်နှင့် လိပ်စာကို ဖြည့်စွက်ပါ။',
          'Please enter your name, mobile number, and delivery address.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const checkoutIdempotencyKey = getOrCreateRentalIdempotencyKey();
      const chosenPlan = RESIDENTIAL_RENTAL_PLANS.find((p) => p.id === selectedPlanId)!;
      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: 'starlink-rental-kit',
          variantId: 'starlink-rental-kit',
          servicePlanId: chosenPlan.id,
          selectedPlanId: chosenPlan.id,
          servicePlanName: chosenPlan.nameEn,
          monthlyPlanFeeBdt: chosenPlan.subFee,
          quantity: 1,
          countryCode: 'BD',
          currency,
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          district: district.trim() || 'Dhaka',
          address: `${registeredAddress.trim()}${notes ? ` | Note: ${notes.trim()}` : ''}`,
          shippingAddress: {
            fullName: fullName.trim(),
            phone: phone.trim(),
            houseFlat: registeredAddress.trim(),
            roadStreet: registeredAddress.trim(),
            area: district.trim() || 'Dhaka',
            cityDistrict: district.trim() || 'Dhaka',
            stateDivision: 'Bangladesh',
            postalCode: '1200',
            countryCode: 'BD',
            landmarkNote: notes.trim() || undefined,
          },
          paymentMethod: 'dslink_pay',
          requireDeliveryAddress: true,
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
        throw new Error(data?.error || 'Could not create DSLink Pay link for your rental kit.');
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
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
      <SiteHeader
        sectionLabel={t3('রেন্টাল কিট অর্ডার', 'Starlink ငှားရမ်းခြင်း', 'Rental Kit Checkout')}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8"
      >
        {/* Main Hero with Assigned /rental Artwork + Separate Heading & Links */}
        <section
          data-testid="rental-hero-section"
          className="space-y-6 border-b border-slate-800 pb-6"
        >
          <div className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#05080f] shadow-2xl">
            <picture>
              <source
                type="image/webp"
                srcSet={RENTAL_HERO_WEBP_SRCSET}
                sizes="(max-width: 1200px) 100vw, 1200px"
              />
              <img
                src={RENTAL_HERO_JPG}
                alt="DEVSPARK LINK (DSLink) Starlink Kits Rental in Bangladesh — Starlink Standard 4X Rental with ৳3,000 one-time activation fee"
                width={1671}
                height={941}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-auto aspect-[1671/941] object-contain block"
              />
            </picture>
          </div>

          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                STARLINK STANDARD 4X RENTAL · {formattedPriceEn} ONE-TIME ACTIVATION FEE · BANGLADESH ONLY
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                <a
                  href="/Legal"
                  onClick={(e) => navigateTo(e, '/Legal')}
                  className="inline-flex items-center gap-1 min-h-[44px] text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  <span>{t3('বিস্তারিত নীতিমালা', 'မူဝါဒများ', 'Legal & Policies')}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href="/support"
                  onClick={(e) => navigateTo(e, '/support')}
                  className="inline-flex items-center gap-1 min-h-[44px] text-slate-200 hover:text-cyan-200 underline underline-offset-4"
                >
                  <span>{t3('সাপোর্ট', 'အကူအညီ', 'Support')}</span>
                </a>
              </div>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight text-balance break-words">
              {t3(
                `Starlink Standard 4X Rental — ${formattedPriceBn} এককালীন অ্যাক্টিভেশন ফি (বাংলাদেশ)`,
                `Starlink Standard 4X Rental in Bangladesh — ${formattedPriceEn} One-time activation fee`,
                `Starlink Standard 4X Rental in Bangladesh — ${formattedPriceEn} One-time activation fee`
              )}
            </h1>
            <p className="text-sm text-slate-200 max-w-3xl leading-relaxed">
              {t3(
                `বাংলাদেশে Starlink Standard 4X Rental-এর এককালীন অ্যাক্টিভেশন ফি মাত্র ${formattedPriceBn} টাকা (কিটের মালিকানা হস্তান্তর হয় না)। অর্ডার সম্পন্ন করতে নিচে আপনার মাসিক প্ল্যান (Residential Lite অথবা Residential) নির্বাচন করুন।`,
                `Starlink Standard 4X Rental — ${formattedPriceEn} one-time activation fee (hardware ownership is not transferred). Available in Bangladesh only. Choose Residential Lite or Residential monthly plan below.`,
                `Available in Bangladesh with a ${formattedPriceEn} one-time activation fee (hardware ownership is not transferred). Fixed location only, no roaming, and no COD. Choose either Residential Lite or Residential below to place your rental order.`
              )}
            </p>
          </div>
        </section>

        {/* Step 1: Starlink Standard 4X Rental Offer & Mandatory Rental Terms */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-semibold text-white">
              {t3('১. Starlink Standard 4X Rental — এককালীন অ্যাক্টিভেশন ফি ও শর্তাবলি', '၁။ Starlink Standard 4X Rental Terms', '1. Starlink Standard 4X Rental & Key Terms')}
            </h2>
            <span className="text-xs font-mono text-amber-300">
              <strong className="text-white">{formattedPriceEn}</strong> · One-time activation fee · Bangladesh Only
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-[4px] border border-white bg-[#121216] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-center sm:items-stretch">
              <div className="w-full max-w-[180px] sm:w-40 aspect-square shrink-0 rounded-[4px] bg-[#141418] border border-white/10 p-2 flex items-center justify-center">
                <img
                  src={activeKit.image}
                  alt={activeKit.imageAlt}
                  className="w-full h-full object-contain"
                  loading="eager"
                />
              </div>

              <div className="min-w-0 flex-1 flex flex-col justify-between space-y-3 w-full">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
                      One-time activation fee
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                      <span>Bangladesh Only</span>
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                    {activeKit.title}
                  </h3>
                  <p className="text-xs text-neutral-300">
                    {language === 'bn' ? activeKit.shortTagBn : activeKit.shortTagEn}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="text-neutral-400">
                      {t3('এককালীন অ্যাক্টিভেশন ফি', 'တစ်ကြိမ်ကြေး', 'One-time activation fee')}
                    </div>
                    <div className="text-lg font-bold text-white tabular-nums font-mono">
                      {t3(formattedPriceBn, formattedPriceEn, formattedPriceEn)}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-400">
                      {t3('নির্বাচিত মাসিক প্ল্যান', 'လစဉ်ကြေး', 'Selected Monthly Plan')}
                    </div>
                    <div className="text-xs font-medium text-neutral-200 mt-0.5">
                      {activePlan
                        ? `${activePlan.nameEn} (${formatBdt(activePlan.subFee)}/month)`
                        : 'Choose Residential Lite or Residential below'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-[4px] border border-amber-400/30 bg-[#0d0c09] p-4 sm:p-5 space-y-2.5">
              <div className="text-xs font-mono uppercase tracking-wider text-amber-300">
                Mandatory Rental Terms (Bangladesh Only)
              </div>
              <ul className="space-y-2 text-xs text-neutral-200">
                {(language === 'bn' ? RENTAL_TERMS_SUMMARY.bn : RENTAL_TERMS_SUMMARY.en).map(
                  (term) => (
                    <li key={term} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      <span>{term}</span>
                    </li>
                  )
                )}
              </ul>
            </div>
          </div>
        </section>

        {/* Step 2: Choose your monthly plan (Required, initially unselected) */}
        <section
          id="rental-plan-chooser"
          data-testid="rental-plan-chooser"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                Choose your monthly plan
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Required for Standard 4X Rental in Bangladesh — select either Residential Lite or Residential before placing your order.
              </p>
            </div>
            <a
              href="/Legal/subscription-policy"
              onClick={(e) => navigateTo(e, '/Legal/subscription-policy')}
              className="text-xs text-neutral-400 hover:text-white underline underline-offset-4"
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
                      : 'border-white/15 bg-[#0b0b0e] hover:border-white/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white leading-snug">
                        {planName(plan)}
                      </h3>
                      <p className="text-xs text-neutral-400 mt-1">{planSummary(plan)}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold font-mono tabular-nums text-white">
                        ৳{plan.subFee.toLocaleString('en-US')}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        {t3('/মাস', '/လ', '/month')}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
                    <span>
                      {t3('স্পিড:', 'မြန်နှုန်း:', 'Speed:')}{' '}
                      <strong className="text-white">{plan.speed}</strong>
                    </span>
                    <span className={active ? 'text-cyan-300 font-bold' : 'text-neutral-400'}>
                      {active
                        ? t3('✓ নির্বাচিত', '✓ ရွေးချယ်ထားသည်', '✓ Selected')
                        : t3('নির্বাচন করুন', 'ရွေးချယ်ရန်', 'Select plan')}
                    </span>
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
            onSubmit={handleRentalBooking}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Left Column: Customer Details + Submit */}
            <div className="lg:col-span-7 min-w-0 space-y-5">
              {/* Customer Details */}
              <div className="rounded-[4px] border border-white/15 bg-[#0b0b0e] p-4 sm:p-6 space-y-4">
                <h3 className="text-sm font-semibold text-white">
                  {t3('গ্রাহকের তথ্য ও ঠিকানা', 'ဝယ်ယူသူ အချက်အလက်နှင့် လိပ်စာ', 'Customer & Delivery Details')}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-fullname" className="block text-xs font-medium text-slate-200">
                      {t3('পূর্ণ নাম *', 'အမည်အပြည့်အစုံ *', 'Full Name *')}
                    </label>
                    <input
                      id="rental-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t3('আপনার নাম লিখুন', 'သင့်အမည်', 'Your full name')}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-phone" className="block text-xs font-medium text-slate-200">
                      {t3('মোবাইল / WhatsApp *', 'ဖုန်း / WhatsApp *', 'Mobile / WhatsApp *')}
                    </label>
                    <input
                      id="rental-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+880 1XXX-XXXXXX"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-email" className="block text-xs font-medium text-slate-200">
                      {t3('ইমেইল (ঐচ্ছিক)', 'အီးမေးလ် (စိတ်ကြိုက်)', 'Email (Optional)')}
                    </label>
                    <input
                      id="rental-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="rental-country" className="block text-xs font-medium text-slate-200">
                      {t3('ডেলিভারি দেশ (শুধুমাত্র বাংলাদেশ)', 'Delivery Country (Bangladesh Only)', 'Delivery Country (Bangladesh Only)')}
                    </label>
                    <input
                      id="rental-country"
                      type="text"
                      readOnly
                      value="Bangladesh (BD Only · Fixed Location · No COD)"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 cursor-not-allowed"
                    />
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

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="rental-district" className="block text-xs font-medium text-slate-200">
                    {t3('জেলা / শহর *', 'ခရိုင် / မြို့ *', 'District / City *')}
                  </label>
                  <input
                    id="rental-district"
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Dhaka"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rental-address" className="block text-xs font-medium text-slate-200">
                    {t3('সম্পূর্ণ ঠিকানা *', 'လိပ်စာအပြည့်အစုံ *', 'Full Delivery & Service Address *')}
                  </label>
                  <textarea
                    id="rental-address"
                    rows={2}
                    required
                    value={registeredAddress}
                    onChange={(e) => setRegisteredAddress(e.target.value)}
                    placeholder={t3(
                      'বাসা, রোড, এলাকা ও থানা লিখুন',
                      'အိမ်နံပါတ်၊ လမ်း၊ ရပ်ကွက်၊ မြို့နယ် ဖြည့်စွက်ပါ',
                      'House, road, area & postal code'
                    )}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rental-notes" className="block text-xs font-medium text-slate-200">
                    {t3('অতিরিক্ত নোট (ঐচ্ছিক)', 'အပိုမှတ်ချက် (စိတ်ကြိုက်)', 'Delivery Notes (Optional)')}
                  </label>
                  <input
                    id="rental-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t3('ডেলিভারি সময় বা নির্দেশনা', 'ပို့ဆောင်မှု မှတ်ချက်', 'Preferred delivery time or note')}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-lg bg-[#04070c] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {/* Rental Shipping & Subscription Notice */}
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/25 p-4 text-xs sm:text-sm text-cyan-100 space-y-1.5 leading-relaxed">
                <p className="font-semibold text-white">{RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}</p>
                <p className="text-xs text-slate-300">
                  রেন্টাল কিটের জন্য ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য নয়। পরবর্তী ধাপে DSLink Pay পেজে MFS (Bangla QR) বা ব্যাংক ট্রান্সফারের মাধ্যমে অগ্রিম পরিশোধ করুন।
                </p>
              </div>

              {/* Policy Consent & Continue to DSLink Pay */}
              <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-4 sm:p-5 space-y-4">
                <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-slate-200 leading-relaxed">
                  <input
                    type="checkbox"
                    checked={agreePolicies}
                    onChange={(e) => setAgreePolicies(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-cyan-400 rounded shrink-0 cursor-pointer"
                  />
                  <span>
                    {t3(
                      'আমি প্রযোজ্য শর্তাবলি পড়েছি ও সম্মত হয়েছি। বিস্তারিত দেখুন:',
                      'သက်ဆိုင်ရာ စည်းကမ်းချက်များကို သဘောတူပါသည်။ အသေးစိတ်ကြည့်ရန်:',
                      'I agree to the applicable terms. Read full details on:'
                    )}{' '}
                    <a
                      href="/Legal"
                      onClick={(e) => navigateTo(e, '/Legal')}
                      className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200"
                    >
                      {t3('লিগ্যাল ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒ', 'Legal & Policies')}
                    </a>{' '}
                    ·{' '}
                    <a
                      href="/support"
                      onClick={(e) => navigateTo(e, '/support')}
                      className="text-cyan-300 underline underline-offset-4 hover:text-cyan-200"
                    >
                      {t3('সাপোর্ট পেজ', 'အကူအညီ', 'Support')}
                    </a>
                  </span>
                </label>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-400/50 bg-red-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-red-100"
                  >
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="rental-submit-button"
                  disabled={submitting || !carrierSupported}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-lg bg-cyan-400 text-[#04131a] hover:bg-cyan-300 disabled:opacity-60 font-bold text-sm transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'পেমেন্ট লিংক তৈরি হচ্ছে...'
                    : `পেমেন্টে এগিয়ে যান · Continue to DSLink Pay (${formattedTotalEn})`}
                </button>
              </div>
            </div>

            {/* Right Column: Clean Compact Order Summary Showing Activation Fee and Monthly Plan Separately */}
            <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-20 space-y-4">
              <div className="rounded-[4px] border border-white/20 bg-[#0b0b0e] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    {t3('অর্ডার সামারি', 'အော်ဒါ အကျဉ်းချုပ်', 'Order Summary')}
                  </h3>
                  <ShieldCheck className="w-4 h-4 text-neutral-400 shrink-0" />
                </div>

                <dl className="space-y-3 text-xs sm:text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-neutral-400 shrink-0">
                      {t3('কিট মডেল', 'စက်မော်ဒယ်', 'Kit Variant')}
                    </dt>
                    <dd className="text-right text-white font-medium min-w-0">
                      {activeKit.title}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-neutral-400 shrink-0">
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

                  <div className="border-t border-white/10 pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-neutral-400">
                        One-time activation fee
                      </dt>
                      <dd
                        data-testid="rental-summary-activation-fee"
                        className="text-white font-semibold tabular-nums font-mono"
                      >
                        {formatBdt(rentalKitPrice)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <dt className="text-neutral-400">
                        {t3('ডেলিভারি / শিপিং ফি', 'ပို့ဆောင်ခ', 'Shipping Fee')} ({countryCode})
                      </dt>
                      <dd className="text-white font-semibold tabular-nums font-mono">
                        {shippingFee === 0 ? '৳0 (FREE)' : formatBdt(shippingFee)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <dt className="text-neutral-400">
                        Recurring monthly plan fee
                      </dt>
                      <dd
                        data-testid="rental-summary-monthly-fee"
                        className="text-neutral-200 font-mono tabular-nums"
                      >
                        {activePlan
                          ? `৳${monthlyRecurringTotal.toLocaleString('en-US')}/month (billed on activation)`
                          : 'Select Residential Lite or Residential'}
                      </dd>
                    </div>
                  </div>

                  <div className="border-t border-white/15 pt-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-white font-semibold">
                        Total Due Today (BDT)
                      </dt>
                      <dd className="text-right">
                        <div
                          data-testid="rental-summary-due-today"
                          className="text-lg font-bold text-white tabular-nums font-mono"
                        >
                          {formattedTotalEn}
                        </div>
                        {currency !== 'BDT' && (
                          <div className="text-[11px] font-mono text-neutral-400 tabular-nums">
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

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <dt className="text-neutral-400">
                      {t3('পেমেন্ট মাধ্যম', 'ငွေပေးချေမှု', 'Payment Gateway')}
                    </dt>
                    <dd className="text-white font-medium">DSLink Pay (Prepaid Only · No COD)</dd>
                  </div>
                </dl>
              </div>

                {/* Concise Legal, Ownership & Global Delivery Note */}
                <div className="rounded-[4px] border border-white/12 bg-[#0b0b0e] p-4 text-xs text-neutral-400 space-y-2 leading-relaxed">
                  <p className="text-neutral-300">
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
                  <p className="text-[11px] text-neutral-400 pt-1 border-t border-white/10">
                    <strong className="text-white block mb-0.5">
                      {t3(
                        GLOBAL_DELIVERY_COPY.headlineBn,
                        GLOBAL_DELIVERY_COPY.headlineMy,
                        GLOBAL_DELIVERY_COPY.headlineEn
                      )}
                    </strong>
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
                      className="text-white font-semibold underline underline-offset-4 hover:text-neutral-300"
                    >
                      {t3('বিস্তারিত নীতিমালা (/Legal)', 'မူဝါဒအသေးစိတ်', 'Full Legal Policies')}
                    </a>
                    <a
                      href="/kits"
                      onClick={(e) => navigateTo(e, '/kits')}
                      className="text-white font-semibold underline underline-offset-4 hover:text-neutral-300"
                    >
                      {t3('কিট কিনুন (Standard / Mini)', 'စက်ဝယ်ယူရန်', 'Buy Purchase Kits')}
                    </a>
                    <a
                      href="/support"
                      onClick={(e) => navigateTo(e, '/support')}
                      className="text-white font-semibold underline underline-offset-4 hover:text-neutral-300"
                    >
                      {t3('সাপোর্ট ও সাহায্য', 'အကူအညီ', 'Support & Help')}
                    </a>
                  </div>
                </div>
              </aside>
            </form>
        </section>

        {/* CUSTOMER RENTAL ACTIVATION & SINGLE SUBSCRIPTION PAYMENT LAUNCHER */}
        <section className="rounded-xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-white">
              রেন্টাল কিট হাতে পেয়েছেন? অ্যাক্টিভেশন ও মাসিক সাবস্ক্রিপশন পেমেন্ট শুরু করুন
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              কিট ডেলিভারির পর আপনার রেন্টাল অর্ডার নম্বর দিয়ে একই নির্ধারিত সাবস্ক্রিপশন পেমেন্ট লিংক খুলুন।
            </p>
          </div>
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
        </section>
      </main>

      <Footer />
    </div>
  );
};
