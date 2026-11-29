import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import Footer from '../components/Footer';
import DSLinkSupportChat, {
  SupportChatAvailabilityPayload,
} from '../components/DSLinkSupportChat';
import { useGeoLanguage } from '../lib/geoLanguage';
import { TOP_UP_FAQ_ITEMS } from '../lib/topUpConfig';
import {
  TOP_UP_STARLINK_HERO_JPG,
  TOP_UP_STARLINK_HERO_NEUTRAL_JPG,
  TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_SRCSET,
  TOP_UP_STARLINK_HERO_WEBP_SRCSET,
} from '../lib/productMedia';

interface TopUpVariantOption {
  id: string;
  name: string;
  dataAllowance: string;
  currency: 'BDT' | 'USD';
  originalAmount: number;
  discountPercent: number;
  discountAmount: number;
  serviceFeeAmount: number;
  finalPayableAmount: number;
}

interface TopUpPackageOption {
  id: string;
  name: string;
  code: string;
  dataAllowance: string;
  tierConfigurable: boolean;
  discountEligible: boolean;
  discountPercent: number;
  currency: 'BDT' | 'USD';
  originalAmount: number;
  discountAmount: number;
  serviceFeeAmount: number;
  finalPayableAmount: number;
  variants: TopUpVariantOption[];
}

interface LivePaymentMethodOption {
  id: string;
  labelEn: string;
  labelBn: string;
  displayLabel: string;
  kind: 'manual' | 'stripe_card';
  accountDetails: string;
  instructionsEn: string;
  instructionsBn: string;
}

interface CountryOption {
  code: string;
  name: string;
  nameBn: string;
}

interface TopUpQuoteResult {
  eligible: boolean;
  countryCode: string;
  currency: 'BDT' | 'USD';
  packageId: string;
  packageName: string;
  packageVariantId: string;
  packageVariantLabel: string;
  dataAllowance: string;
  billingMode: 'one_time' | 'monthly';
  discountEligible: boolean;
  discountPercent: number;
  discountReason: string;
  applyTenPercentToFutureMonthly: boolean;
  originalAmount: number;
  discountAmount: number;
  serviceFeeAmount: number;
  finalPayableAmount: number;
  eligiblePaymentMethods: LivePaymentMethodOption[];
  noConfiguredPaymentMethods: boolean;
}

interface CreatedTopUpOrder {
  orderRef: string;
  invoiceId: string;
  invoiceNumber: string;
  status: string;
  starlinkTopUpStatus: string;
  currency: 'BDT' | 'USD';
  originalAmount: number;
  discountEligible: boolean;
  discountPercent: number;
  discountAmount: number;
  serviceFeeAmount: number;
  finalPayableAmount: number;
  viewInvoicePath: string;
  viewInvoiceUrl: string;
  dslinkPayPath: string | null;
  dslinkPayUrl: string | null;
  whatsappSupportUrl: string;
}

function formatMoney(amount: number, currency: 'BDT' | 'USD' = 'BDT'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'USD') {
    return `$${safe.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `৳${Math.round(safe).toLocaleString('en-US')}`;
}

export const TopUpStarlinkPage: React.FC = () => {
  const { language } = useGeoLanguage();
  // Default Bangla hero & key labels on /top-up-starlink and /bn/top-up-starlink; localized when user selects EN/MY/ZH
  const isBangla =
    language === 'bn' ||
    (typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/en/') &&
      !window.location.pathname.startsWith('/my/') &&
      !window.location.pathname.startsWith('/zh-hans/'));

  const [countryCode, setCountryCode] = useState<string>('BD');
  const [countries, setCountries] = useState<CountryOption[]>([
    { code: 'BD', name: 'Bangladesh', nameBn: 'বাংলাদেশ' },
  ]);
  const [packages, setPackages] = useState<TopUpPackageOption[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<LivePaymentMethodOption[]>([]);
  const [supportChat, setSupportChat] = useState<SupportChatAvailabilityPayload | null>(null);
  const [tenPercentOfferEnabled, setTenPercentOfferEnabled] = useState<boolean>(true);
  const [applyTenPercentFuture, setApplyTenPercentFuture] = useState(false);

  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [billingMode, setBillingMode] = useState<'one_time' | 'monthly'>('one_time');
  const [kitOrigin, setKitOrigin] = useState<'dslink' | 'external'>('external');

  const [customerName, setCustomerName] = useState('');
  const [starlinkAccountEmail, setStarlinkAccountEmail] = useState('');
  const [invoiceEmail, setInvoiceEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [kitOrServiceLineId, setKitOrServiceLineId] = useState('');

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [quote, setQuote] = useState<TopUpQuoteResult | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<CreatedTopUpOrder | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [chatOpen, setChatOpen] = useState(false);

  const idempotencyRef = useMemo(
    () => `topup_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    // Refresh idempotency token whenever package, variant, kit, or billing mode changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedPackageId, selectedVariantId, kitOrServiceLineId, billingMode, countryCode]
  );

  const fetchCatalog = useCallback(async (country: string) => {
    setLoadingCatalog(true);
    try {
      const res = await fetch(
        `/api/top-up/catalog?country=${encodeURIComponent(country)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        const list: TopUpPackageOption[] = data.packages || [];
        setPackages(list);
        setPaymentMethods(data.paymentMethods || []);
        setSupportChat(data.supportChat || null);
        setTenPercentOfferEnabled(
          data.tenPercentOfferEnabled !== undefined ? Boolean(data.tenPercentOfferEnabled) : true
        );
        setApplyTenPercentFuture(Boolean(data.applyTenPercentToFutureMonthly));
        if (Array.isArray(data.countries) && data.countries.length > 0) {
          setCountries(data.countries);
        }
        setSelectedPackageId((prev) => {
          const exists = list.find((p) => p.id === prev);
          const nextPkg = exists || list[0];
          if (nextPkg) {
            setSelectedVariantId((prevVar) => {
              const varExists = nextPkg.variants?.find((v) => v.id === prevVar);
              return varExists?.id || nextPkg.variants?.[0]?.id || '';
            });
            return nextPkg.id;
          }
          return '';
        });
      }
    } catch {
      // Keep graceful error state if offline
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog(countryCode);
  }, [countryCode, fetchCatalog]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) || packages[0] || null,
    [packages, selectedPackageId]
  );

  // Server-side authoritative quote whenever selection changes
  useEffect(() => {
    if (!selectedPackageId) return;
    let cancelled = false;
    const runQuote = async () => {
      setLoadingQuote(true);
      try {
        const res = await fetch('/api/top-up/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            countryCode,
            packageId: selectedPackageId,
            packageVariantId: selectedVariantId,
            billingMode,
          }),
        });
        const data = await res.json();
        if (!cancelled && res.ok && data?.success && data.quote) {
          setQuote(data.quote);
        }
      } catch {
        // Ignore transient quote failure
      } finally {
        if (!cancelled) setLoadingQuote(false);
      }
    };
    runQuote();
    return () => {
      cancelled = true;
    };
  }, [countryCode, selectedPackageId, selectedVariantId, billingMode]);

  const handleSelectPackage = (pkg: TopUpPackageOption) => {
    setSelectedPackageId(pkg.id);
    setSelectedVariantId(pkg.variants?.[0]?.id || '');
    setCreatedOrder(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!customerName.trim() || !starlinkAccountEmail.trim() || !invoiceEmail.trim() || !whatsappNumber.trim() || !kitOrServiceLineId.trim()) {
      setFormError(
        isBangla
          ? 'অনুগ্রহ করে সকল প্রয়োজনীয় তথ্য (নাম, Starlink অ্যাকাউন্ট ইমেইল, ইনভয়েস ইমেইল, WhatsApp নম্বর ও Kit/Service Line ID) পূরণ করুন।'
          : 'Please complete all required fields: name, Starlink account email, invoice email, WhatsApp number, and Kit/Service Line ID.'
      );
      return;
    }
    if (!selectedPackageId) {
      setFormError(isBangla ? 'অনুগ্রহ করে একটি প্যাকেজ বেছে নিন।' : 'Please choose a Starlink package.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/top-up/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          starlinkAccountEmail: starlinkAccountEmail.trim(),
          invoiceEmail: invoiceEmail.trim(),
          whatsappNumber: whatsappNumber.trim(),
          kitOrServiceLineId: kitOrServiceLineId.trim(),
          kitOrigin,
          countryCode,
          packageId: selectedPackageId,
          packageVariantId: selectedVariantId,
          billingMode,
          idempotencyKey: idempotencyRef,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFormError(data?.error || 'Could not create top-up order.');
      } else {
        setCreatedOrder(data);
        const target = document.getElementById('top-up-confirmation');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch {
      setFormError(
        isBangla
          ? 'সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Network error while creating your top-up invoice. Please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeCurrency: 'BDT' | 'USD' = quote?.currency || (countryCode === 'BD' ? 'BDT' : 'USD');
  const displayOriginal = quote?.originalAmount ?? selectedPackage?.originalAmount ?? 0;
  const displayDiscount = quote?.discountAmount ?? selectedPackage?.discountAmount ?? 0;
  const displayFee = quote?.serviceFeeAmount ?? selectedPackage?.serviceFeeAmount ?? 0;
  const displayPayable = quote?.finalPayableAmount ?? selectedPackage?.finalPayableAmount ?? 0;
  const displayDiscountEligible = quote?.discountEligible ?? selectedPackage?.discountEligible ?? false;

  const heroHeadingText = isBangla
    ? 'Starlink টপ-আপ ও বিল পেমেন্ট'
    : 'Starlink Top-Up & Bill Payment';

  const heroDescriptionText = isBangla
    ? 'প্যাকেজ বেছে আপনার পছন্দের মাধ্যমে পেমেন্ট করুন।'
    : 'Choose a package and pay with your preferred method.';

  const activeHeroWebpSrcSet = tenPercentOfferEnabled
    ? TOP_UP_STARLINK_HERO_WEBP_SRCSET
    : TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_SRCSET;
  const activeHeroJpgSrc = tenPercentOfferEnabled
    ? TOP_UP_STARLINK_HERO_JPG
    : TOP_UP_STARLINK_HERO_NEUTRAL_JPG;
  const activeHeroWidth = tenPercentOfferEnabled ? 1672 : 1600;
  const activeHeroHeight = tenPercentOfferEnabled ? 941 : 900;

  return (
    <div className="min-h-screen bg-[#06090f] text-slate-100 flex flex-col pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
      <SiteHeader sectionLabel={isBangla ? 'Starlink টপ-আপ' : 'Top Up Starlink'} />

      <main
        id="main-content"
        className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-12"
      >
        {/* Hero Section — placed directly below SiteHeader with no gap; natural aspect ratio artwork + extended dark-gradient caption dock */}
        <section
          aria-labelledby="topup-hero-heading"
          data-testid="topup-hero-section"
          data-offer-active={tenPercentOfferEnabled ? 'true' : 'false'}
          className="w-full border-b border-slate-800/80 bg-[#05080f]"
        >
          {/* Artwork Container: natural aspect ratio across available width so face, 10% offer badge, and package artwork remain fully visible */}
          <div className="relative mx-auto w-full max-w-6xl overflow-hidden bg-[#05080f]">
            <picture className="block w-full select-none">
              <source
                type="image/webp"
                srcSet={activeHeroWebpSrcSet}
                sizes="(max-width: 1152px) 100vw, 1152px"
              />
              <img
                src={activeHeroJpgSrc}
                alt={
                  tenPercentOfferEnabled
                    ? isBangla
                      ? 'DSLink Starlink টপ-আপ ১০% ছাড় — Residential Lite, Residential, Roam Unlimited ও Global Priority প্যাকেজ'
                      : 'DSLink Top Up Starlink 10% Off — Residential Lite, Residential, Roam Unlimited, and Global Priority packages'
                    : isBangla
                    ? 'DSLink Starlink টপ-আপ ও বিল পেমেন্ট — স্থানীয় পেমেন্ট সাপোর্ট'
                    : 'DSLink Starlink Top-Up and Bill Payment with local payment support'
                }
                width={activeHeroWidth}
                height={activeHeroHeight}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                data-testid="topup-hero-image"
                className="block w-full h-auto aspect-[1672/941]"
              />
            </picture>
            {/* Subtle bottom gradient feather that blends the bottom edge of the artwork into the dark caption area */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-5 sm:h-8 bg-gradient-to-t from-[#05080f] via-[#05080f]/60 to-transparent"
            />
          </div>

          {/* Extended Caption Area at the bottom of the hero on a dark gradient continuing into the section background */}
          <div
            data-testid="topup-hero-caption"
            className="relative z-10 bg-gradient-to-b from-[#05080f] via-[#060a12] to-[#070b13] px-4 sm:px-6 pt-3 pb-6 sm:pt-4 sm:pb-8"
          >
            <div className="mx-auto max-w-6xl">
              <div className="max-w-2xl space-y-2.5 sm:space-y-3.5">
                <h1
                  id="topup-hero-heading"
                  data-testid="topup-hero-heading"
                  className="text-2xl min-[360px]:text-[26px] sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-white leading-[1.18]"
                >
                  {heroHeadingText}
                </h1>

                <p
                  data-testid="topup-hero-description"
                  className="text-sm min-[360px]:text-base sm:text-lg text-slate-200 leading-relaxed"
                >
                  {heroDescriptionText}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1.5">
                  <a
                    href="#packages"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('packages');
                    }}
                    data-testid="topup-primary-cta"
                    className="inline-flex min-h-[46px] sm:min-h-[48px] items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 sm:py-3 text-sm sm:text-base font-bold text-slate-950 shadow-md transition hover:bg-cyan-300 cursor-pointer"
                  >
                    <span>{isBangla ? 'প্যাকেজ ও মূল্য দেখুন' : 'View Packages & Prices'}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    data-testid="topup-chat-cta"
                    className="inline-flex min-h-[46px] sm:min-h-[48px] items-center justify-center gap-2 rounded-lg border border-slate-600 bg-[#0b111c] px-5 py-2.5 sm:py-3 text-sm sm:text-base font-semibold text-white shadow-md transition hover:border-cyan-400/80 hover:bg-slate-900 cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>{isBangla ? 'চ্যাটে সাহায্য নিন' : 'Get Help in Chat'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Below-Hero Section: 3 Informational Notes followed directly by Live Price Summary */}
        <section
          aria-label={isBangla ? 'টপ-আপ তথ্য ও তাৎক্ষণিক মূল্য হিসাব' : 'Top-Up Notes & Live Price Summary'}
          className="border-b border-slate-800/80 bg-[#070b13]"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            {/* Three Informational Notes directly below the hero image */}
            <div
              data-testid="topup-info-notes"
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-slate-200"
            >
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-[#0b111c] p-3.5">
                <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isBangla
                    ? 'DSLink বা অন্য যেকোনো জায়গা থেকে কেনা যোগ্য কিটে প্রযোজ্য'
                    : 'Works with kits bought via DSLink or elsewhere'}
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-[#0b111c] p-3.5">
                <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isBangla
                    ? 'Starlink পাসওয়ার্ড কখনোই চাওয়া হয় না'
                    : 'Never share your Starlink password'}
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-[#0b111c] p-3.5">
                <CalendarClock className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isBangla
                    ? 'এককালীন টপ-আপ অথবা মাসিক ২৯ তারিখের ইনভয়েস'
                    : 'One-time top-up or 29th monthly invoice'}
                </span>
              </div>
            </div>

            {/* Live Price Summary placed directly after the three notes */}
            <div
              data-testid="topup-hero-price-summary"
              className="rounded-2xl border border-slate-800 bg-[#0b111c] p-5 sm:p-6 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-sm sm:text-base font-bold text-white">
                    {isBangla ? 'তাৎক্ষণিক মূল্য হিসাব' : 'Live Top-Up Summary'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {selectedPackage?.name || (isBangla ? 'প্যাকেজ নির্বাচন করুন' : 'Select a package')}
                  </div>
                </div>
                {displayDiscountEligible && (
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 text-xs font-bold text-emerald-300">
                    {isBangla ? '১০% ছাড় সক্রিয়' : '10% Off Applied'}
                  </span>
                )}
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8 space-y-2.5 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{isBangla ? 'মূল প্যাকেজ মূল্য' : 'Original Package Price'}</span>
                    <span className="font-mono font-medium">
                      {formatMoney(displayOriginal, activeCurrency)}
                    </span>
                  </div>
                  {displayDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-300">
                      <span>{isBangla ? 'DSLink ১০% ছাড়' : 'DSLink 10% Discount'}</span>
                      <span className="font-mono font-semibold">
                        - {formatMoney(displayDiscount, activeCurrency)}
                      </span>
                    </div>
                  )}
                  {displayFee > 0 && (
                    <div className="flex items-center justify-between text-slate-300">
                      <span>{isBangla ? 'সার্ভিস ফি' : 'Service Fee'}</span>
                      <span className="font-mono font-medium">
                        + {formatMoney(displayFee, activeCurrency)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-base font-bold text-white">
                    <span>{isBangla ? 'সর্বমোট প্রদেয়' : 'Total Payable'}</span>
                    <span className="font-mono text-xl text-cyan-300">
                      {formatMoney(displayPayable, activeCurrency)}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-col justify-end">
                  <a
                    href="#top-up-order"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('top-up-order');
                    }}
                    className="inline-flex w-full min-h-[46px] items-center justify-center rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-white cursor-pointer"
                  >
                    {isBangla ? 'এই প্যাকেজে অর্ডার করুন' : 'Continue to Top-Up Order'}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Package List Section */}
        <section id="packages" className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                {isBangla ? 'যোগ্য Starlink প্যাকেজ ও মূল্য তালিকা' : 'Eligible Starlink Packages & Live Pricing'}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {isBangla
                  ? 'আপনার দেশ বেছে নিলে শুধুমাত্র সেই দেশের জন্য যোগ্য প্যাকেজ ও ১০% ছাড়ের সঠিক মূল্য দেখা যাবে।'
                  : 'Select your operating country to view eligible Starlink plans and server-verified pricing.'}
              </p>
            </div>

            <div className="w-full sm:w-64">
              <label
                htmlFor="topup-country-filter"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  {isBangla ? 'দেশ নির্বাচন করুন' : 'Operating Country'}
                </span>
              </label>
              <select
                id="topup-country-filter"
                value={countryCode}
                onChange={(e) => {
                  setCountryCode(e.target.value);
                  setCreatedOrder(null);
                }}
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#0b111c] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {isBangla ? `${c.nameBn} (${c.name})` : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Available Payment Methods Strip Near Package Selector */}
          <div
            data-testid="topup-packages-payment-methods"
            className="mb-5 rounded-xl border border-slate-800/90 bg-[#0b111c] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {isBangla ? 'উপলব্ধ পেমেন্ট মাধ্যম:' : 'Available Payment Methods:'}
              </span>
              {paymentMethods.length > 0 ? (
                paymentMethods.map((m) => (
                  <span
                    key={m.id}
                    data-testid={`topup-near-pkg-method-${m.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/90 bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-100"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
                    <span>{isBangla ? m.labelBn || m.displayLabel : m.labelEn || m.displayLabel}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">
                  {isBangla
                    ? 'চ্যাটে সাপোর্ট টিমের সহায়তায় পেমেন্ট'
                    : 'Contact support in chat for payment'}
                </span>
              )}
            </div>
            <a
              href="#payment-methods"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('payment-methods');
              }}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline"
            >
              {isBangla ? 'পেমেন্ট বিবরণ দেখুন' : 'Payment details'}
            </a>
          </div>

          {loadingCatalog ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-44 animate-pulse rounded-xl border border-slate-800 bg-[#0b111c]"
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="topup-package-grid">
              {packages.map((pkg) => {
                const isSelected = selectedPackage?.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleSelectPackage(pkg)}
                    data-testid={`topup-pkg-${pkg.id}`}
                    className={`text-left rounded-xl border p-5 transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-cyan-400 bg-[#0d1929] ring-1 ring-cyan-400/50'
                        : 'border-slate-800 bg-[#0b111c] hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-white">{pkg.name}</h3>
                        {pkg.discountEligible ? (
                          <span className="shrink-0 rounded bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                            {isBangla ? '১০% ছাড়' : `${pkg.discountPercent}% OFF`}
                          </span>
                        ) : (
                          <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                            {isBangla ? 'স্ট্যান্ডার্ড রেট' : 'Standard Rate'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                        {pkg.dataAllowance}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-baseline justify-between gap-2 tabular-nums">
                      <div>
                        {pkg.discountEligible && pkg.discountAmount > 0 && (
                          <div className="text-xs text-slate-400 line-through font-mono">
                            {formatMoney(pkg.originalAmount, pkg.currency)}
                          </div>
                        )}
                        <div className="text-xl font-extrabold font-mono text-cyan-300">
                          {formatMoney(pkg.finalPayableAmount, pkg.currency)}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-cyan-300' : 'text-slate-400'
                        }`}
                      >
                        {isSelected
                          ? isBangla
                            ? 'নির্বাচিত ✓'
                            : 'Selected ✓'
                          : isBangla
                          ? 'বেছে নিন →'
                          : 'Select →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Tier / Variant Selector when package has multiple tiers */}
          {selectedPackage && selectedPackage.variants && selectedPackage.variants.length > 1 && (
            <div className="mt-5 rounded-xl border border-slate-800 bg-[#0b111c] p-4 sm:p-5">
              <div className="text-sm font-bold text-white mb-3">
                {isBangla
                  ? `${selectedPackage.name} — ডেটা টিয়ার নির্বাচন করুন`
                  : `${selectedPackage.name} — Select Data Tier`}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {selectedPackage.variants.map((v) => {
                  const active = selectedVariantId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-lg border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-950/35 text-white'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-sm font-bold text-white">{v.name}</div>
                      <div className="mt-0.5 text-xs text-slate-400">{v.dataAllowance}</div>
                      <div className="mt-2 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                        {formatMoney(v.finalPayableAmount, v.currency)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Live Payment Methods Overview */}
        <section
          id="payment-methods"
          className="border-y border-slate-800/80 bg-[#080d16]"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
            <h2 className="text-2xl font-bold text-white">
              {isBangla ? 'DSLink Pay — অনুমোদিত পেমেন্ট মাধ্যম' : 'DSLink Pay — Available Payment Methods'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {isBangla
                ? 'নির্বাচিত দেশের জন্য বর্তমানে সক্রিয় ও কনফিগার করা পেমেন্ট মাধ্যমগুলো নিচে দেখানো হয়েছে। ম্যানুয়াল পেমেন্টে TrxID/রেফারেন্স জমা দেওয়ার পর আমাদের টিম যাচাই করে নিশ্চিত করে।'
                : 'Only currently configured and destination-eligible payment methods are shown below. Manual channels verify your TrxID/reference before fulfillment begins.'}
            </p>

            {paymentMethods.length === 0 ? (
              <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-950/30 p-5 text-sm text-amber-200">
                {isBangla
                  ? 'এই দেশের জন্য বর্তমানে কোনো অনলাইন পেমেন্ট চ্যানেল সক্রিয় নেই। সাহায্য নিতে চ্যাটে মেসেজ দিন।'
                  : 'No payment method is currently active for the selected country. Please contact DSLink support in chat.'}
              </div>
            ) : (
              <div
                className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                data-testid="topup-payment-methods-list"
              >
                {paymentMethods.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-800 bg-[#0b111c] p-4 flex items-start gap-3"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 border border-cyan-400/25 text-cyan-300">
                      {m.kind === 'stripe_card' ? (
                        <CreditCard className="h-5 w-5" aria-hidden="true" />
                      ) : m.id === 'bank_transfer' ? (
                        <Wallet className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Smartphone className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">{m.displayLabel}</div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {isBangla ? m.instructionsBn : m.instructionsEn}
                      </p>
                      <div className="mt-1.5 text-[11px] font-medium text-cyan-300/90">
                        {m.kind === 'stripe_card'
                          ? isBangla
                            ? 'তাৎক্ষণিক কার্ড ভেরিফিকেশন'
                            : 'Instant card verification'
                          : isBangla
                          ? 'ম্যানুয়াল TrxID/রেফারেন্স যাচাইকরণ'
                          : 'Manual TrxID / reference verification'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Order Form + Live Server-Calculated Breakdown */}
        <section id="top-up-order" className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Order Form */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b111c] p-5 sm:p-7">
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {isBangla ? 'Starlink টপ-আপ অর্ডার ফর্ম' : 'Starlink Top-Up Order Form'}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                {isBangla
                  ? 'অর্ডার জমা দিলে সাথে সাথে আপনার Pending Payment ইনভয়েস ও নিরাপদ DSLink Pay লিংক তৈরি হয়ে যাবে।'
                  : 'Submitting creates your Pending Payment invoice and secure DSLink Pay link immediately.'}
              </p>

              {/* Security reminder: Keep Starlink sign-in on starlink.com */}
              <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-950/25 p-3.5 text-xs text-cyan-100 leading-relaxed">
                <strong className="text-white">
                  {isBangla ? 'নিরাপত্তা নির্দেশনা:' : 'Account Safety:'}
                </strong>{' '}
                {isBangla
                  ? 'DSLink কখনোই আপনার Starlink পাসওয়ার্ড চায় না। প্রয়োজনীয় যেকোনো Starlink সাইন-ইন সরাসরি starlink.com-এই করুন।'
                  : 'DSLink never asks for your Starlink password. Keep any required Starlink sign-in directly on starlink.com.'}{' '}
                <a
                  href="https://www.starlink.com/billing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  starlink.com/billing
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>

              <form onSubmit={handleSubmitOrder} className="mt-5 space-y-4" data-testid="topup-order-form">
                {/* Kit Origin */}
                <div>
                  <span className="block text-xs font-semibold text-slate-200 mb-2">
                    {isBangla ? 'আপনার Starlink কিট কোথা থেকে কেনা বা অ্যাক্টিভেট করা?' : 'Where was your Starlink kit purchased or activated?'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setKitOrigin('dslink')}
                      className={`min-h-[44px] rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        kitOrigin === 'dslink'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {isBangla ? 'DSLink থেকে কেনা / অ্যাক্টিভেটেড' : 'Purchased / Activated via DSLink'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setKitOrigin('external')}
                      className={`min-h-[44px] rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        kitOrigin === 'external'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {isBangla ? 'অন্য কোথাও থেকে কেনা / অ্যাক্টিভেটেড' : 'Purchased / Activated Elsewhere'}
                    </button>
                  </div>
                </div>

                {/* Billing Mode */}
                <div>
                  <span className="block text-xs font-semibold text-slate-200 mb-2">
                    {isBangla ? 'বিলিং ধরন' : 'Billing Mode'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBillingMode('one_time')}
                      className={`min-h-[44px] rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        billingMode === 'one_time'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div>{isBangla ? 'এককালীন টপ-আপ' : 'One-Time Top-Up'}</div>
                      <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                        {isBangla ? 'শুধুমাত্র এই মাসের জন্য' : 'Single top-up only, no recurring invoice'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingMode('monthly')}
                      className={`min-h-[44px] rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        billingMode === 'monthly'
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div>{isBangla ? 'মাসিক বিলিং (প্রতি মাসের ২৯ তারিখ)' : 'Monthly Billing (29th Schedule)'}</div>
                      <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                        {isBangla ? 'প্রথম পেমেন্ট যাচাইয়ের পর চালু হবে' : 'Activates only after verified payment'}
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="topup-name" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'গ্রাহকের নাম *' : 'Customer Name *'}
                    </label>
                    <input
                      id="topup-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={isBangla ? 'আপনার পূর্ণ নাম' : 'Full name'}
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="topup-whatsapp" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'WhatsApp নম্বর *' : 'WhatsApp Number *'}
                    </label>
                    <input
                      id="topup-whatsapp"
                      type="tel"
                      required
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+8801XXXXXXXXX"
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="topup-starlink-email" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'Starlink অ্যাকাউন্ট ইমেইল *' : 'Starlink Account Email *'}
                    </label>
                    <input
                      id="topup-starlink-email"
                      type="email"
                      required
                      value={starlinkAccountEmail}
                      onChange={(e) => setStarlinkAccountEmail(e.target.value)}
                      placeholder="starlink-account@example.com"
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="topup-invoice-email" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'ইনভয়েস ইমেইল *' : 'Invoice Email *'}
                    </label>
                    <input
                      id="topup-invoice-email"
                      type="email"
                      required
                      value={invoiceEmail}
                      onChange={(e) => setInvoiceEmail(e.target.value)}
                      placeholder="billing@example.com"
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="topup-kit-id" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'Kit ID অথবা Service Line ID *' : 'Kit ID or Service Line ID *'}
                    </label>
                    <input
                      id="topup-kit-id"
                      type="text"
                      required
                      value={kitOrServiceLineId}
                      onChange={(e) => setKitOrServiceLineId(e.target.value)}
                      placeholder="KIT3024XXXX / SL-XXXX"
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="topup-pkg-select" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {isBangla ? 'নির্বাচিত প্যাকেজ *' : 'Selected Package *'}
                    </label>
                    <select
                      id="topup-pkg-select"
                      value={selectedPackageId}
                      onChange={(e) => {
                        const pkg = packages.find((p) => p.id === e.target.value);
                        if (pkg) handleSelectPackage(pkg);
                      }}
                      className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    >
                      {packages.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.name} — {formatMoney(pkg.finalPayableAmount, pkg.currency)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {formError && (
                  <div className="rounded-lg border border-red-500/50 bg-red-950/50 px-4 py-3 text-xs sm:text-sm text-red-200">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || paymentMethods.length === 0}
                  data-testid="topup-submit-order-btn"
                  className="w-full min-h-[48px] rounded-lg bg-cyan-400 px-5 py-3 text-sm sm:text-base font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? isBangla
                      ? 'ইনভয়েস তৈরি হচ্ছে...'
                      : 'Creating Pending Invoice...'
                    : isBangla
                    ? `ইনভয়েস তৈরি করুন ও পেমেন্টে যান (${formatMoney(displayPayable, activeCurrency)})`
                    : `Create Pending Invoice & Pay (${formatMoney(displayPayable, activeCurrency)})`}
                </button>
              </form>
            </div>

            {/* Right Sticky Price Breakdown & Created Order Confirmation */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              <div
                className="rounded-2xl border border-slate-800 bg-[#0b111c] p-5 sm:p-6"
                data-testid="topup-price-breakdown"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                  <h3 className="text-base font-bold text-white">
                    {isBangla ? 'মূল্য বিবরণী (সার্ভার যাচাইকৃত)' : 'Server-Verified Price Breakdown'}
                  </h3>
                  {loadingQuote && (
                    <span className="text-xs text-cyan-300">
                      {isBangla ? 'হিসাব হচ্ছে...' : 'Updating...'}
                    </span>
                  )}
                </div>

                <dl className="mt-4 space-y-3 text-sm tabular-nums">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-400">{isBangla ? 'প্যাকেজ' : 'Package'}</dt>
                    <dd className="text-right font-semibold text-white">
                      {quote?.packageName || selectedPackage?.name || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-400">{isBangla ? 'মূল মূল্য' : 'Original Price'}</dt>
                    <dd className="font-mono text-slate-200">
                      {formatMoney(displayOriginal, activeCurrency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-emerald-300">
                      {isBangla ? '১০% ছাড়' : '10% Top-Up Discount'}
                    </dt>
                    <dd className="font-mono font-semibold text-emerald-300">
                      {displayDiscount > 0
                        ? `- ${formatMoney(displayDiscount, activeCurrency)}`
                        : formatMoney(0, activeCurrency)}
                    </dd>
                  </div>
                  {displayFee > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-300">
                        {isBangla ? 'সার্ভিস ফি (আলাদা)' : 'Service Fee (Separate)'}
                      </dt>
                      <dd className="font-mono text-slate-200">
                        + {formatMoney(displayFee, activeCurrency)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 border-t border-slate-800 pt-3 text-base font-extrabold text-white">
                    <dt>{isBangla ? 'সর্বমোট প্রদেয়' : 'Final Payable Amount'}</dt>
                    <dd className="font-mono text-xl text-cyan-300" data-testid="topup-final-payable">
                      {formatMoney(displayPayable, activeCurrency)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-xs text-slate-400 leading-relaxed">
                  {isBangla
                    ? 'এই একই চূড়ান্ত প্রদেয় পরিমাণ আপনার ইমেইল ইনভয়েস, অনলাইন ইনভয়েস, DSLink Pay চেকআউট ও রিসিপ্টে ব্যবহৃত হবে।'
                    : 'This exact saved total is used consistently across your invoice email, invoice view, DSLink Pay checkout, admin panel, and final receipt.'}
                </p>
              </div>

              {/* Order Confirmation Card */}
              {createdOrder && (
                <div
                  id="top-up-confirmation"
                  data-testid="topup-order-confirmation"
                  className="rounded-2xl border border-emerald-400/50 bg-emerald-950/25 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {isBangla
                          ? 'Pending Payment ইনভয়েস তৈরি হয়েছে'
                          : 'Pending Payment Invoice Created'}
                      </h3>
                      <p className="mt-1 text-xs text-slate-200">
                        {isBangla ? 'অর্ডার রেফারেন্স:' : 'Order Reference:'}{' '}
                        <strong className="font-mono text-cyan-300">
                          {createdOrder.invoiceNumber}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-slate-800 bg-[#0b111c] p-2.5">
                      <div className="text-slate-400">DSLink Payment</div>
                      <div className="mt-0.5 font-bold text-amber-300">Pending Payment</div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-[#0b111c] p-2.5">
                      <div className="text-slate-400">Starlink Top-Up</div>
                      <div className="mt-0.5 font-bold text-slate-200">Awaiting Payment</div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {createdOrder.dslinkPayPath && (
                      <a
                        href={createdOrder.dslinkPayPath}
                        data-testid="topup-confirm-pay-link"
                        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
                      >
                        <span>{isBangla ? 'DSLink Pay দিয়ে পেমেন্ট করুন' : 'Pay with DSLink Pay'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    <a
                      href={createdOrder.viewInvoicePath}
                      data-testid="topup-confirm-invoice-link"
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-600 bg-[#0b111c] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-cyan-400"
                    >
                      <FileText className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                      <span>{isBangla ? 'ইনভয়েস দেখুন (View Invoice)' : 'View Invoice'}</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-t border-slate-800/80 bg-[#080d16]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
            <h2 className="text-2xl font-bold text-white">
              {isBangla ? 'কীভাবে কাজ করে' : 'How It Works'}
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  titleBn: 'প্যাকেজ ও কিট তথ্য দিন',
                  titleEn: 'Select Package & Kit Info',
                  descBn: 'যোগ্য Starlink প্যাকেজ বেছে আপনার Starlink অ্যাকাউন্ট ইমেইল ও Kit/Service Line ID দিন।',
                  descEn: 'Choose an eligible Starlink plan and enter your Starlink account email and Kit/Service Line ID.',
                },
                {
                  step: '02',
                  titleBn: '১০% ছাড়সহ ইনভয়েস পান',
                  titleEn: 'Receive 10% Off Invoice',
                  descBn: 'সার্ভার থেকে ১০% ছাড় হিসাব হয়ে আপনার ইমেইলে View Invoice ও DSLink Pay লিংক চলে যাবে।',
                  descEn: 'Server calculates the 10% discount and emails your View Invoice and DSLink Pay links.',
                },
                {
                  step: '03',
                  titleBn: 'স্থানীয় মাধ্যমে পেমেন্ট করুন',
                  titleEn: 'Pay via Local Methods',
                  descBn: 'বিকাশ, নগদ, উপায়, রকেট, ব্যাংক ট্রান্সফার বা সক্রিয় থাকলে কার্ড দিয়ে পেমেন্ট করুন।',
                  descEn: 'Pay using bKash, Nagad, Upay, Rocket, Bank Transfer, or Card when enabled.',
                },
                {
                  step: '04',
                  titleBn: 'ভেরিফিকেশন ও টপ-আপ প্রসেসিং',
                  titleEn: 'Verification & Fulfillment',
                  descBn: 'পেমেন্ট যাচাই হওয়া মাত্র রিসিপ্ট ইস্যু হবে এবং আপনার Starlink টপ-আপ ফুলফিলমেন্ট কিউতে যাবে।',
                  descEn: 'Once verified, your official receipt is issued and your Starlink top-up enters the fulfillment queue.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-800 bg-[#0b111c] p-5"
                >
                  <div className="font-mono text-xs font-bold text-cyan-400">{item.step}</div>
                  <h3 className="mt-2 text-base font-bold text-white">
                    {isBangla ? item.titleBn : item.titleEn}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {isBangla ? item.descBn : item.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Monthly Billing Explanation */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CalendarClock className="h-6 w-6 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-3">
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  {isBangla
                    ? 'মাসিক বিলিং কীভাবে চলে (প্রতি মাসের ২৯ তারিখ, বাংলাদেশ সময়)'
                    : 'How Monthly Billing Works (29th in Asia/Dhaka)'}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {isBangla
                    ? 'আপনি যদি মাসিক বিলিং বেছে নেন, তবে আপনার প্রথম টপ-আপ পেমেন্ট যাচাই হওয়ার পরেই পরবর্তী মাসের রিকারিং বিলিং সক্রিয় হবে। প্রতি মাসের ২৯ তারিখ (ফেব্রুয়ারি মাসে ২৯ তারিখ না থাকলে ২৮ তারিখ), বাংলাদেশ সময় অনুযায়ী নতুন ইনভয়েস ও DSLink Pay লিংক ইমেইল করা হয়। কোনো অটো-ডেবিট করা হয় না—আপনি প্রতি মাসে নিজে পেমেন্ট করবেন।'
                    : 'When you choose Monthly Billing, future monthly invoicing activates only after your first payment is verified. Fresh invoices and DSLink Pay links are issued on the 29th of each month in Asia/Dhaka (or Feb 28 in non-leap years). You pay manually each cycle — no silent auto-charges.'}
                </p>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {isBangla
                    ? applyTenPercentFuture
                      ? 'বর্তমানে কনফিগারেশন অনুযায়ী পরবর্তী মাসিক ইনভয়েসগুলোতেও ১০% ছাড় প্রযোজ্য রয়েছে। এককালীন টপ-আপ বেছে নিলে কোনো মাসিক ইনভয়েস তৈরি হয় না।'
                      : 'এককালীন টপ-আপ বেছে নিলে কোনো মাসিক ইনভয়েস তৈরি হয় না। পরবর্তী মাসিক ইনভয়েসে ১০% ছাড় কেবল তখনই প্রযোজ্য হবে যখন তা অ্যাডমিন কনফিগারেশনে চালু থাকবে।'
                    : applyTenPercentFuture
                    ? 'Per current admin settings, the 10% offer is also configured to apply to subsequent monthly invoices. One-time top-ups stay completely separate.'
                    : 'One-time top-ups stay separate and never generate recurring invoices. Subsequent monthly invoices carry the 10% offer only when enabled by admin configuration.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-12">
          <div className="flex items-center gap-2 mb-5">
            <HelpCircle className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-white">
              {isBangla ? 'সাধারণ প্রশ্নোত্তর (FAQ)' : 'Frequently Asked Questions'}
            </h2>
          </div>

          <div className="space-y-2.5">
            {TOP_UP_FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-[#0b111c] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full min-h-[52px] items-center justify-between gap-3 px-5 py-3.5 text-left text-sm sm:text-base font-semibold text-white hover:bg-slate-900/60 cursor-pointer"
                  >
                    <span>{isBangla ? item.questionBn : item.questionEn}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-cyan-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-800/80 px-5 py-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {isBangla ? item.answerBn : item.answerEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Compact Mobile Sticky Price & Action Bar (<=15% viewport height) */}
      <div
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-700/80 bg-[#070b12]/95 backdrop-blur-md px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] safe-bottom"
        data-testid="topup-mobile-sticky-bar"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            <div className="text-[11px] text-slate-400 truncate">
              {selectedPackage?.name || 'Starlink Top-Up'}
            </div>
            <div className="font-mono text-base font-extrabold text-cyan-300 leading-tight">
              {formatMoney(displayPayable, activeCurrency)}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              data-testid="topup-sticky-chat-btn"
              aria-label={isBangla ? 'চ্যাটে সাহায্য নিন' : 'Get Help in Chat'}
              title={isBangla ? 'চ্যাটে সাহায্য নিন' : 'Get Help in Chat'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-600 bg-slate-900 text-cyan-300 cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">
                {isBangla ? 'চ্যাটে সাহায্য নিন' : 'Get Help in Chat'}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                createdOrder?.dslinkPayPath
                  ? (window.location.href = createdOrder.dslinkPayPath)
                  : scrollToSection('top-up-order')
              }
              className="inline-flex h-10 items-center justify-center rounded-lg bg-cyan-400 px-4 text-xs font-bold text-slate-950 cursor-pointer"
            >
              {createdOrder?.dslinkPayPath
                ? isBangla
                  ? 'পেমেন্ট করুন'
                  : 'Pay Now'
                : isBangla
                ? 'অর্ডার করুন'
                : 'Order Now'}
            </button>
          </div>
        </div>
      </div>

      <DSLinkSupportChat
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        initialStatus={supportChat}
        defaultCustomerName={customerName}
        defaultContact={whatsappNumber || invoiceEmail}
        orderRef={createdOrder?.invoiceNumber}
        preferBangla={isBangla}
      />

      <Footer />
    </div>
  );
};

export default TopUpStarlinkPage;
