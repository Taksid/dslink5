import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { initFacebookSdkAndPixel, trackFacebookEvent } from '../lib/facebookSdk';
import {
  GLOBAL_DELIVERY_COPY,
  formatBdt,
  formatBdtBn,
  useCentralPricing,
} from '../lib/pricingConfig';
import {
  SHIPPING_COUNTRIES,
  calculateShipping,
  isCarrierSupported,
  useSelectedShippingCountry,
} from '../lib/shippingConfig';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { Footer } from '../components/Footer';
import { BrandLogoStrip } from '../components/BrandLogo';
import {
  CustomerOrderFieldErrors,
  focusFirstInvalidOrderField,
  getOrCreateOrderIdempotencyKey,
  normalizePhoneInput,
  validateCustomerOrderFields,
} from '../lib/orderFormValidation';

interface PromosCheckoutProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

const PROMO_PURCHASE_IDS = [
  'starlink-mini-kit',
  'starlink-standard-4x',
  'starlink-standard-4x-bd-residential',
] as const;

type PromoPurchaseId = (typeof PROMO_PURCHASE_IDS)[number];

export function PromosCheckoutPage({ onNavigate }: PromosCheckoutProps) {
  const {
    pricing,
    standard4xPrice,
    miniKitPrice,
    standard4xBdResidentialPrice,
    rentalKitPrice,
  } = useCentralPricing();
  const { countryCode, setCountryCode } = useSelectedShippingCountry();
  const { currency, formatPrice } = useGlobalCurrency();

  const initialProductParam =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('product') || '').toLowerCase()
      : '';
  const requestedRetiredOffer =
    initialProductParam === 'starlink-mini-bd-residential' ||
    initialProductParam === 'starlink-standard-v5' ||
    initialProductParam === 'standard-v5';
  const initialSelected: PromoPurchaseId =
    initialProductParam === 'starlink-standard-4x-bd-residential'
      ? 'starlink-standard-4x-bd-residential'
      : initialProductParam.includes('mini')
      ? 'starlink-mini-kit'
      : 'starlink-standard-4x';

  const [selectedProductId, setSelectedProductId] = useState<PromoPurchaseId>(initialSelected);
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedServicePlanId, setSelectedServicePlanId] = useState<string>('');

  // Strictly 3 mandatory customer fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CustomerOrderFieldErrors>({});

  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const addressInputRef = useRef<HTMLTextAreaElement>(null);
  const submittingRef = useRef(false);

  const selectedProduct =
    pricing.products[selectedProductId] || pricing.products['starlink-standard-4x'];
  const selectedProductName =
    selectedProduct?.name || 'Starlink Standard 4X USA Kit + Roam Unlimited Internet';
  const selectedProductImage =
    selectedProduct?.image || '/assets/catalog/starlink-standard-4x-global.jpg';
  const productPrice = selectedProduct?.price ?? standard4xPrice;
  const isBdOnlyVariant = selectedProduct?.variantType === 'bd_residential';
  const subtotalAmount = productPrice * quantity;
  const carrierSupported = isCarrierSupported(countryCode);
  const shippingFee = carrierSupported ? calculateShipping(countryCode) : 0;
  const totalAmount = subtotalAmount + shippingFee;

  useEffect(() => {
    if (isBdOnlyVariant && countryCode !== 'BD') {
      setCountryCode('BD');
    }
  }, [isBdOnlyVariant, countryCode, setCountryCode]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [hasInitiatedCheckout, setHasInitiatedCheckout] = useState(false);
  const [trackingParams, setTrackingParams] = useState<Record<string, unknown>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setTrackingParams({
      fbclid: params.get('fbclid'),
      utm_source: params.get('utm_source') || 'direct',
      utm_medium: params.get('utm_medium') || 'web',
      utm_campaign: params.get('utm_campaign') || 'dslink_standard_4x_41500',
      utm_content: params.get('utm_content'),
      utm_term: params.get('utm_term'),
      fbc: params.get('fbclid') ? `fb.1.${Date.now()}.${params.get('fbclid')}` : undefined,
      fbp: `fb.1.${Date.now()}.${Math.floor(Math.random() * 1000000000)}`,
    });
  }, []);

  useEffect(() => {
    initFacebookSdkAndPixel({
      pixelId: '1841420273874673',
      appId: '948271630592814',
      pageId: '104928374650192',
      adAccountId: 'act_38492019482',
      campaignName: 'DSLINK_Starlink_Standard_4X_BD_41500',
      adSetName: 'BD_All_64_Districts_18_55_Tech_ISP',
      capiEnabled: true,
      testEventCode: 'TEST84920',
      currency: 'BDT',
      productValue: productPrice,
      whatsappNumber: '+880 1326-370218',
      domainUrl: 'devsparksoft.com.bd',
    });

    trackFacebookEvent('PageView');
    trackFacebookEvent('ViewContent', {
      content_name: 'Starlink Standard 4X Kit',
      value: productPrice,
      currency: 'BDT',
    });
  }, []);

  const handleInputFocus = () => {
    if (!hasInitiatedCheckout) {
      setHasInitiatedCheckout(true);
      trackFacebookEvent('InitiateCheckout', {
        content_name: selectedProductName,
        value: totalAmount,
        currency: 'BDT',
      });
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    setOrderError(null);

    const validation = validateCustomerOrderFields({
      fullName,
      phone,
      address: fullAddress,
      countryCode,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      focusFirstInvalidOrderField(validation.firstInvalidField, {
        fullName: nameInputRef.current,
        phone: phoneInputRef.current,
        address: addressInputRef.current,
      });
      return;
    }

    setFieldErrors({});

    if (!carrierSupported) {
      setOrderError(
        'Selected destination currently requires a Delivery Inquiry. Please use the Worldwide Delivery Inquiry form.'
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    const normalizedPhone = validation.normalizedPhone || normalizePhoneInput(phone);
    const idempotencyKey = getOrCreateOrderIdempotencyKey({
      scope: 'promo_order',
      countryCode,
      itemsSignature: `${selectedProductId}:${quantity}`,
      fullName: fullName.trim(),
      phone: normalizedPhone,
      address: fullAddress.trim(),
    });

    const orderPayload = {
      checkoutIdempotencyKey: idempotencyKey,
      productId: selectedProductId,
      countryCode,
      currency,
      fullName: fullName.trim(),
      phone: normalizedPhone,
      address: fullAddress.trim(),
      productName: selectedProductName,
      price: totalAmount,
      originalPrice: productPrice,
      shippingFee,
      discount: 0,
      quantity,
      totalAmount,
      ...(selectedServicePlanId ? { servicePlanId: selectedServicePlanId } : { servicePlanId: null }),
      orderDate: new Date().toISOString(),
      ...trackingParams,
    };

    try {
      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          const nextFieldErrors: CustomerOrderFieldErrors = {
            fullName: data.fieldErrors.fullName,
            phone: data.fieldErrors.phone,
            address: data.fieldErrors.address,
          };
          setFieldErrors(nextFieldErrors);
          const firstField = nextFieldErrors.fullName
            ? 'fullName'
            : nextFieldErrors.phone
            ? 'phone'
            : nextFieldErrors.address
            ? 'address'
            : null;
          focusFirstInvalidOrderField(firstField, {
            fullName: nameInputRef.current,
            phone: phoneInputRef.current,
            address: addressInputRef.current,
          });
        } else {
          setOrderError(
            data?.error || 'Order could not be processed. Please review shipping country and details.'
          );
        }
        return;
      }

      const targetPayPath = data?.paymentRequest?.payPath
        ? String(data.paymentRequest.payPath)
        : '';
      if (!targetPayPath) {
        setOrderError('DSLink Pay পেমেন্ট পেজ লোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        return;
      }

      if (onNavigate) {
        onNavigate(targetPayPath);
      } else {
        window.location.assign(targetPayPath);
      }
    } catch {
      setOrderError('নেটওয়ার্ক ত্রুটি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-black text-neutral-100 font-sans antialiased selection:bg-white selection:text-black pb-28">
      {/* Header */}
      <header className="border-b border-white/15 bg-black/95 backdrop-blur-md sticky top-0 z-40 py-2.5 sm:py-3.5 px-3 sm:px-4 safe-top">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <a href="/" className="flex items-center gap-2 shrink min-w-0">
            <img
              src="/assets/brand/devspark-logo.png?v=20261201"
              alt="DEVSPARK LINK (DSLINK) — DEV SPARK SOFT LIMITED"
              width={292}
              height={56}
              className="w-[144px] min-[375px]:w-[156px] sm:w-[176px] md:w-[192px] max-w-full h-auto object-contain object-left block"
            />
          </a>
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
            <a
              href="/resell"
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:text-white font-semibold transition-colors whitespace-nowrap"
            >
              Reseller Portal (15% Off)
            </a>
            <a
              href="/rental"
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg border border-white/25 bg-white/5 text-white hover:bg-white/10 font-semibold transition-colors whitespace-nowrap"
            >
              রেন্টাল কিট ({formatBdtBn(rentalKitPrice)})
            </a>
            <a
              href="/"
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-white hover:bg-neutral-200 text-black font-bold transition-colors whitespace-nowrap"
            >
              হোম
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-8 md:pt-12">
        {requestedRetiredOffer && (
          <div
            role="alert"
            data-testid="promo-retired-offer-notice"
            className="mb-8 rounded-xl border border-amber-400/60 bg-amber-950/35 p-5 text-amber-100 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 max-w-2xl">
              <div className="text-sm font-bold text-white">
                Offer Unavailable — Retired Product Variant
              </div>
              <p className="text-xs text-amber-200 leading-relaxed">
                The ৳9,500 Bangladesh-only Starlink Mini and Starlink Standard V5 have been retired
                from the active catalog and are unavailable for new orders. Please choose an active
                kit below or return to our catalog.
              </p>
            </div>
            <a
              href="/kits"
              className="min-h-[42px] inline-flex items-center px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold"
            >
              Back to /kits
            </a>
          </div>
        )}

        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300 mb-3">
            DEVSPARK LINK · DIRECT STARLINK HARDWARE ORDER
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight mb-3">
            Starlink Hardware Order
            <span className="block text-slate-200 mt-1 text-base sm:text-xl font-mono tabular-nums">
              Mini Global {formatBdt(miniKitPrice)} · Standard 4X Global {formatBdt(standard4xPrice)}{' '}
              · Standard 4X Bangladesh {formatBdt(standard4xBdResidentialPrice)}
            </span>
          </h1>

          <p className="text-slate-200 text-xs sm:text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            কিট নির্বাচন করে নাম, মোবাইল নম্বর ও সম্পূর্ণ ডেলিভারি ঠিকানা দিয়ে Continue Pay চাপুন।
            পরবর্তী ধাপে DSLink Pay পেজে COD (প্রযোজ্য হলে) অথবা অনলাইন পেমেন্ট বেছে অর্ডার সম্পন্ন
            করতে পারবেন।
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Product Overview */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            {/* Kit Variant Selector (3 Active Purchase Variants) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PROMO_PURCHASE_IDS.map((pid) => {
                const prod = pricing.products[pid];
                if (!prod) return null;
                const active = selectedProductId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setSelectedProductId(pid)}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0f172a] border-cyan-400 text-white'
                        : 'bg-[#0b0f17] border-slate-700 text-slate-200 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="text-xs font-mono uppercase text-cyan-300">
                      {prod.variantLabel}
                    </div>
                    <div className="text-sm font-bold text-white mt-1 break-words">
                      {prod.shortName || prod.name}
                    </div>
                    <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
                      <span className="text-xl font-mono font-bold tabular-nums text-white">
                        {formatBdt(prod.price)}
                      </span>
                      {prod.referencePrice && prod.referencePrice > prod.price && (
                        <span className="text-xs font-mono line-through text-slate-300 tabular-nums">
                          {formatBdt(prod.referencePrice)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Product Card */}
            <div className="bg-[#0b0f17] border border-slate-700 rounded-xl p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <div className="rounded-xl overflow-hidden bg-white border border-slate-700 p-3 text-center">
                  <img
                    src={selectedProductImage}
                    alt={selectedProduct?.imageAlt || selectedProductName}
                    width={600}
                    height={600}
                    className="w-full aspect-square max-h-56 object-contain rounded mx-auto"
                  />
                  <div className="mt-2 text-xs text-slate-700 font-mono uppercase tracking-wider font-semibold">
                    {selectedProduct?.variantLabel || 'Starlink Hardware'}
                  </div>
                </div>

                <div className="space-y-3 min-w-0">
                  <h2 className="text-lg sm:text-xl font-bold text-white break-words">
                    {selectedProductName}
                  </h2>

                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                        {formatBdt(productPrice)}
                      </span>
                      {selectedProduct?.referencePrice &&
                        selectedProduct.referencePrice > productPrice && (
                          <span className="text-xs font-mono text-slate-300">
                            <span className="line-through tabular-nums">
                              {formatBdt(selectedProduct.referencePrice)}
                            </span>{' '}
                            <span className="text-slate-300">(ref. price)</span>
                          </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-300">
                      হার্ডওয়্যার মূল্য · {GLOBAL_DELIVERY_COPY.subscriptionSeparateBn}
                    </p>
                  </div>

                  <div className="bg-[#04070c] border border-slate-700 rounded-lg p-3.5 text-xs text-slate-200 space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                      <span>২৪ মাস DSLink স্টোর রিপ্লেসমেন্ট সাপোর্ট (শর্ত প্রযোজ্য)</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Official Sales Invoice এবং DSLink Pay-এর ভেতরে COD (প্রযোজ্য হলে) ও অনলাইন
                      পেমেন্টের সুবিধা।
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Simplified 3-Field Order Form + Single Continue Pay CTA */}
          <div className="lg:col-span-5">
            <div className="bg-[#0a0a0a] border border-white/20 rounded-xl p-5 sm:p-6 sticky top-20">
              <div className="border-b border-white/15 pb-3.5 mb-4">
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>অর্ডার ও ডেলিভারি ফরম</span>
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  শুধুমাত্র নাম, মোবাইল নম্বর ও সম্পূর্ণ ডেলিভারি ঠিকানা দিয়ে Continue Pay চাপুন।
                </p>
              </div>

              {orderError && (
                <div
                  role="alert"
                  className="bg-red-950/60 border border-red-500/40 rounded-lg p-3 mb-4 text-red-200 text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{orderError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitOrder} noValidate className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="promo-country"
                      className="block text-neutral-300 font-semibold mb-1"
                    >
                      দেশ (Country)
                    </label>
                    <select
                      id="promo-country"
                      value={countryCode}
                      disabled={isBdOnlyVariant}
                      onFocus={handleInputFocus}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full min-h-[42px] bg-[#111113] border border-white/20 focus:border-cyan-400 rounded-lg px-3 py-2 text-white outline-none text-xs disabled:opacity-70"
                    >
                      {SHIPPING_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code === 'BD' ? 'FREE' : c.carrierAvailable ? '৳2,500' : 'Inquiry'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="promo-quantity"
                      className="block text-neutral-300 font-semibold mb-1"
                    >
                      পরিমাণ (Quantity)
                    </label>
                    <select
                      id="promo-quantity"
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full min-h-[42px] bg-[#111113] border border-white/20 focus:border-cyan-400 rounded-lg px-3 py-2 text-white outline-none font-mono text-xs"
                    >
                      {[1, 2, 3, 4, 5].map((q) => (
                        <option key={q} value={q}>
                          {q} Kit{q > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Optional Service Package Selector for Purchase Kits */}
                <div className="rounded-lg border border-white/15 bg-white/[0.03] p-3 space-y-1.5">
                  <label
                    htmlFor="promo-service-plan"
                    className="block text-xs font-semibold text-neutral-200"
                  >
                    সার্ভিস প্যাকেজ (ঐচ্ছিক / Optional)
                  </label>
                  <select
                    id="promo-service-plan"
                    value={selectedServicePlanId}
                    onChange={(e) => setSelectedServicePlanId(e.target.value)}
                    className="w-full min-h-[42px] bg-[#111113] border border-white/20 focus:border-cyan-400 rounded-lg px-3 py-2 text-white outline-none text-xs"
                  >
                    <option value="">শুধু কিট কিনুন (প্যাকেজ ছাড়া — ৳0)</option>
                    {isBdOnlyVariant ? (
                      <>
                        <option value="residential-lite">Residential Lite — ৳4,200/মাস (আলাদা বিল)</option>
                        <option value="residential">Residential — ৳6,000/মাস (আলাদা বিল)</option>
                      </>
                    ) : (
                      <>
                        <option value="residential-lite">Residential Lite — ৳4,200/মাস (আলাদা বিল)</option>
                        <option value="residential">Residential — ৳6,000/মাস (আলাদা বিল)</option>
                        <option value="roam-unlimited">Roam Unlimited — ৳12,000/মাস (আলাদা বিল)</option>
                      </>
                    )}
                  </select>
                </div>

                <CompactShippingNotice
                  countryCode={countryCode}
                  onInquiryClick={() => {
                    if (onNavigate) {
                      onNavigate('/worldwide-delivery');
                    } else {
                      window.location.href = '/worldwide-delivery';
                    }
                  }}
                />

                {/* Mandatory Field 1: Customer Name */}
                <div>
                  <label
                    htmlFor="promo-full-name"
                    className="block text-neutral-200 font-semibold mb-1.5"
                  >
                    কাস্টমারের নাম *
                  </label>
                  <input
                    ref={nameInputRef}
                    id="promo-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="আপনার পূর্ণ নাম লিখুন"
                    value={fullName}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'promo-full-name-error' : undefined}
                    onFocus={handleInputFocus}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                      }
                    }}
                    className={`w-full min-h-[46px] bg-[#111113] border rounded-lg px-3.5 py-2.5 text-white outline-none text-sm transition-colors ${
                      fieldErrors.fullName
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-white/20 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p
                      id="promo-full-name-error"
                      role="alert"
                      data-testid="promo-error-fullName"
                      className="mt-1.5 text-xs font-medium text-red-300"
                    >
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                {/* Mandatory Field 2: Mobile Number */}
                <div>
                  <label
                    htmlFor="promo-phone"
                    className="block text-neutral-200 font-semibold mb-1.5"
                  >
                    মোবাইল নম্বর *
                  </label>
                  <input
                    ref={phoneInputRef}
                    id="promo-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="01XXXXXXXXX"
                    value={phone}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'promo-phone-error' : undefined}
                    onFocus={handleInputFocus}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                      }
                    }}
                    className={`w-full min-h-[46px] bg-[#111113] border rounded-lg px-3.5 py-2.5 text-white font-mono outline-none text-sm transition-colors ${
                      fieldErrors.phone
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-white/20 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p
                      id="promo-phone-error"
                      role="alert"
                      data-testid="promo-error-phone"
                      className="mt-1.5 text-xs font-medium text-red-300"
                    >
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                {/* Mandatory Field 3: Full Delivery Address */}
                <div>
                  <label
                    htmlFor="promo-address"
                    className="block text-neutral-200 font-semibold mb-1.5"
                  >
                    সম্পূর্ণ ডেলিভারি ঠিকানা *
                  </label>
                  <textarea
                    ref={addressInputRef}
                    id="promo-address"
                    name="address"
                    rows={3}
                    autoComplete="street-address"
                    placeholder="বাসা/ফ্ল্যাট, রোড, এলাকা, থানা ও জেলাসহ সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন"
                    value={fullAddress}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={fieldErrors.address ? 'promo-address-error' : undefined}
                    onFocus={handleInputFocus}
                    onChange={(e) => {
                      setFullAddress(e.target.value);
                      if (fieldErrors.address) {
                        setFieldErrors((prev) => ({ ...prev, address: undefined }));
                      }
                    }}
                    className={`w-full bg-[#111113] border rounded-lg px-3.5 py-2.5 text-white outline-none text-sm resize-y transition-colors ${
                      fieldErrors.address
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-white/20 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.address && (
                    <p
                      id="promo-address-error"
                      role="alert"
                      data-testid="promo-error-address"
                      className="mt-1.5 text-xs font-medium text-red-300"
                    >
                      {fieldErrors.address}
                    </p>
                  )}
                </div>

                <div className="bg-[#111113] border border-white/15 rounded-lg p-3.5 space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex justify-between gap-2 text-neutral-300">
                    <span className="break-words">
                      {selectedProductName} (×{quantity})
                    </span>
                    <span className="shrink-0">{formatBdt(subtotalAmount)}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-neutral-300 items-center">
                    <span>Shipping</span>
                    <span className="shrink-0">
                      {shippingFee === 0 ? '৳0 (FREE)' : formatBdt(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-white/15">
                    <span>মোট মূল্য:</span>
                    <span className="text-right shrink-0">
                      <span className="block text-white text-base">{formatBdt(totalAmount)} BDT</span>
                      {currency !== 'BDT' && (
                        <span className="block text-[11px] text-neutral-400 font-normal">
                          ≈ {formatPrice(totalAmount)} ({currency})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-white/10 font-sans space-y-1.5">
                    <BrandLogoStrip
                      brands={
                        countryCode === 'BD'
                          ? ['steadfast', 'pathao', 'bkash', 'nagad', 'rocket']
                          : ['dhl', 'fedex', 'visa', 'mastercard', 'amex']
                      }
                      genericMethods={
                        countryCode === 'BD'
                          ? [
                              { id: 'cod', label: 'COD' },
                              { id: 'bangla-qr', label: 'Bangla QR' },
                            ]
                          : []
                      }
                      size="xs"
                      surface="dark"
                      ariaLabel="Active Courier and Payment Options"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !carrierSupported}
                  data-testid="promo-continue-pay-btn"
                  className="w-full min-h-[50px] bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm sm:text-base py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {isSubmitting ? (
                    <span>DSLink Pay খোলা হচ্ছে...</span>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Continue Pay ({formatBdt(totalAmount)})</span>
                      <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      <div className="mt-16">
        <Footer />
      </div>
    </div>
  );
}
export default PromosCheckoutPage;
