import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Truck,
  Zap,
  CheckCircle2,
  Banknote,
  Phone,
  MapPin,
  User,
  Mail,
  Send,
  AlertCircle,
  ChevronRight,
  Star,
  Info,
  Copy,
  Check,
  FileText,
  Globe,
  QrCode,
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
  isCODAvailable,
  isCarrierSupported,
  useSelectedShippingCountry,
} from '../lib/shippingConfig';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { BanglaQrPaymentSection } from '../components/BanglaQrPaymentSection';
import { Footer } from '../components/Footer';

interface PromosCheckoutProps {
  onBackToMainSite?: () => void;
}

const PROMO_PURCHASE_IDS = [
  'starlink-mini-kit',
  'starlink-standard-4x',
  'starlink-standard-4x-bd-residential',
] as const;

type PromoPurchaseId = (typeof PROMO_PURCHASE_IDS)[number];

export function PromosCheckoutPage({ onBackToMainSite }: PromosCheckoutProps) {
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

  // Guest vs Signed-In Checkout
  const [checkoutMode, setCheckoutMode] = useState<'guest' | 'signed-in'>('guest');

  // Complete 10-Field Shipping Address
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+880 ');
  const [email, setEmail] = useState('');
  const [houseFlat, setHouseFlat] = useState('');
  const [roadStreet, setRoadStreet] = useState('');
  const [area, setArea] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [stateDivision, setStateDivision] = useState('Dhaka Division');
  const [postalCode, setPostalCode] = useState('1212');
  const [landmarkNote, setLandmarkNote] = useState('');

  const [paymentChoice, setPaymentChoice] = useState<'cod' | 'bangla_qr'>('cod');
  const [trxId, setTrxId] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  const previewOrderId = useMemo(
    () => `DS-${Math.floor(100000 + (Date.now() % 900000))}`,
    []
  );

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
  const codEligible = isCODAvailable(countryCode, false);

  useEffect(() => {
    if (!codEligible) {
      setPaymentChoice('bangla_qr');
    }
  }, [codEligible]);

  useEffect(() => {
    if (isBdOnlyVariant && countryCode !== 'BD') {
      setCountryCode('BD');
    }
  }, [isBdOnlyVariant, countryCode, setCountryCode]);

  const activePaymentMethod = codEligible && paymentChoice === 'cod' ? 'cod' : 'bangla_qr';

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null);
  const [hasInitiatedCheckout, setHasInitiatedCheckout] = useState(false);
  const [trackingParams, setTrackingParams] = useState<any>({});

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
        content_name: 'Starlink Standard 4X Kit',
        value: totalAmount,
        currency: 'BDT',
      });
    }
  };

  const combinedAddress = useMemo(() => {
    return [
      houseFlat.trim(),
      roadStreet.trim(),
      area.trim(),
      district.trim(),
      stateDivision.trim(),
      postalCode.trim(),
      countryCode,
      landmarkNote.trim() ? `Landmark: ${landmarkNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');
  }, [houseFlat, roadStreet, area, district, stateDivision, postalCode, countryCode, landmarkNote]);

  const handleCopyOrderSummary = (orderData: any) => {
    const payLabel =
      orderData.paymentMethod === 'cod'
        ? 'Cash on Delivery (COD)'
        : 'Bangla QR Scan & Pay / Advance Payment (Awaiting Payment Verification)';
    const summaryText =
      `DSLINK Order #${orderData.orderId}\n` +
      `Product: ${orderData.productName}\n` +
      `Quantity: ${orderData.quantity || 1}\n` +
      `Unit Price: ${formatBdt(orderData.originalPrice || productPrice)} BDT\n` +
      `Total Payable: ${formatBdt(orderData.totalAmount || totalAmount)} BDT\n` +
      `Payment Method: ${payLabel}\n` +
      `Payment Status: ${orderData.paymentStatus}\n` +
      `Fulfillment Status: ${orderData.fulfillmentStatus}\n` +
      `Name: ${orderData.fullName}\n` +
      `Phone: ${orderData.phone}\n` +
      `Address: ${orderData.address}`;

    navigator.clipboard.writeText(summaryText);
    setCopiedOrderId(true);
    setTimeout(() => setCopiedOrderId(false), 2500);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);

    if (!fullName.trim()) {
      setOrderError('দয়া করে আপনার পূর্ণ নাম লিখুন (Please enter your full name)');
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      setOrderError('দয়া করে কান্ট্রি কোডসহ সঠিক মোবাইল নম্বর দিন (e.g. +880 17xxxxxxxx)');
      return;
    }
    if (!houseFlat.trim() || !roadStreet.trim() || !area.trim() || !district.trim() || !stateDivision.trim() || !postalCode.trim()) {
      setOrderError('দয়া করে সম্পূর্ণ ১০-ফিল্ডের ডেলিভারি ঠিকানা পূরণ করুন (House/Flat, Road/Street, Area, City/District, State/Division, Postal Code)');
      return;
    }

    if (!carrierSupported) {
      setOrderError('Selected destination currently requires a Delivery Inquiry. Please use the Worldwide Delivery Inquiry form.');
      return;
    }

    setIsSubmitting(true);
    const shippingAddress10 = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      houseFlat: houseFlat.trim(),
      roadStreet: roadStreet.trim(),
      area: area.trim(),
      cityDistrict: district.trim(),
      stateDivision: stateDivision.trim(),
      postalCode: postalCode.trim(),
      countryCode,
      landmarkNote: landmarkNote.trim() || undefined,
    };

    const orderPayload = {
      orderId: previewOrderId,
      productId: selectedProductId,
      countryCode,
      currency,
      checkoutMode,
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: combinedAddress,
      district: countryCode === 'BD' ? district : countryCode,
      shippingAddress: shippingAddress10,
      paymentMethod: activePaymentMethod,
      trxId: trxId.trim() || undefined,
      productName: selectedProductName,
      price: totalAmount,
      originalPrice: productPrice,
      shippingFee,
      discount: 0,
      quantity,
      totalAmount,
      paymentStatus: activePaymentMethod === 'cod' ? 'Pending COD Collection' : 'Awaiting Payment',
      fulfillmentStatus: 'Pending',
      codAmountToCollectBdt: activePaymentMethod === 'cod' ? totalAmount : 0,
      orderDate: new Date().toISOString(),
      ...trackingParams,
    };

    try {
      trackFacebookEvent('Purchase', {
        value: totalAmount,
        currency: 'BDT',
        content_name: selectedProductName,
        content_type: 'product',
        num_items: quantity,
        order_id: previewOrderId,
        ...trackingParams,
        userData: { email: email.trim(), phone: phone.trim() },
      });

      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOrderError(data?.error || 'Order could not be processed. Please review shipping country and details.');
        return;
      }
      const confirmedTotal = Number(data?.pricing?.totalAmount ?? data?.totalAmount ?? totalAmount);
      const confirmedUnit = Number(data?.pricing?.unitPrice ?? productPrice);
      const confirmedShipping = Number(data?.pricing?.shippingFee ?? shippingFee);
      setOrderSuccess({
        ...orderPayload,
        orderId: data?.orderId || previewOrderId,
        originalPrice: confirmedUnit,
        shippingFee: confirmedShipping,
        price: confirmedTotal,
        totalAmount: confirmedTotal,
      });
    } catch {
      setOrderSuccess(orderPayload);
    } finally {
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
              src="/assets/brand/devspark-logo.jpg"
              alt="DEVSPARK LINK (DSLINK) — DEV SPARK SOFT LIMITED"
              width={308}
              height={74}
              className="w-[136px] min-[375px]:w-[154px] sm:w-[178px] md:w-[194px] max-w-full h-auto aspect-[308/74] object-contain object-left block"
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
        {orderSuccess && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md overflow-y-auto py-8">
            <div className="bg-[#0a0a0a] border border-white/25 rounded-xl p-5 sm:p-7 max-w-lg w-full text-center relative my-auto">
              <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-400">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-white mb-1">
                ধন্যবাদ, {orderSuccess.fullName}!
              </h2>

              <p className="text-neutral-300 text-xs sm:text-sm mb-4">
                আপনার {orderSuccess.productName} অর্ডারটি সংরক্ষিত হয়েছে। পেমেন্ট স্ট্যাটাস ও ডেলিভারি স্ট্যাটাস নিচে আলাদাভাবে প্রদর্শিত হচ্ছে।
              </p>

              <div className="bg-[#111113] border border-white/15 rounded-lg p-4 text-left mb-4 text-xs text-neutral-300 space-y-2 font-mono tabular-nums">
                <div className="flex items-center justify-between border-b border-white/15 pb-2 text-white font-bold">
                  <span>অর্ডার নম্বর (Order ID):</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-white text-sm">#{orderSuccess.orderId}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyOrderSummary(orderSuccess)}
                      className="min-h-[36px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1 rounded text-xs flex items-center gap-1 cursor-pointer"
                    >
                      {copiedOrderId ? <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{copiedOrderId ? 'কপি হয়েছে' : 'কপি'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-400">পণ্য:</span>
                  <span className="text-white font-bold">{orderSuccess.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">পরিমাণ:</span>
                  <span className="text-white">×{orderSuccess.quantity || 1}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Payment Status:</span>
                  <span className="text-amber-300 font-bold">{orderSuccess.paymentStatus}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Fulfillment Status:</span>
                  <span className="text-emerald-300 font-bold">{orderSuccess.fulfillmentStatus}</span>
                </div>
                {orderSuccess.paymentMethod === 'cod' && (
                  <div className="flex justify-between text-amber-300 font-bold">
                    <span>ডেলিভারির সময় পরিশোধযোগ্য (COD):</span>
                    <span>{formatBdt(orderSuccess.totalAmount || totalAmount)} BDT</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t border-white/10">
                  <span className="text-neutral-300 font-bold">মোট পরিশোধযোগ্য:</span>
                  <span className="text-white font-bold text-sm">
                    {formatBdt(orderSuccess.totalAmount || totalAmount)} BDT
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/10 text-[11px]">
                  <span className="text-neutral-400">ঠিকানা:</span>
                  <span className="text-neutral-200 text-right max-w-[240px]">
                    {orderSuccess.address}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleCopyOrderSummary(orderSuccess)}
                  className="w-full bg-white/10 hover:bg-white/20 text-white font-semibold text-xs py-2.5 rounded-lg border border-white/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-white" />
                  <span>অর্ডার মেমো কপি করুন</span>
                </button>

                {onBackToMainSite ? (
                  <button
                    onClick={() => {
                      setOrderSuccess(null);
                      onBackToMainSite();
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-lg cursor-pointer"
                  >
                    মেইন সাইটে যান
                  </button>
                ) : (
                  <a
                    href="/"
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 rounded-lg flex items-center justify-center cursor-pointer"
                  >
                    মেইন সাইটে যান
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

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
                The ৳9,500 Bangladesh-only Starlink Mini and Starlink Standard V5 have been retired from the active catalog and are unavailable for new orders. Please choose an active kit below or return to our catalog.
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
            DEVSPARK LINK · DIRECT STARLINK HARDWARE ORDER &amp; BANGLA QR CHECKOUT
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight mb-3">
            Starlink Hardware Purchase &amp; Bangla QR Checkout
            <span className="block text-slate-200 mt-1 text-base sm:text-xl font-mono tabular-nums">
              Mini Global {formatBdt(miniKitPrice)} · Standard 4X Global {formatBdt(standard4xPrice)} · Standard 4X Bangladesh {formatBdt(standard4xBdResidentialPrice)}
            </span>
          </h1>

          <p className="text-slate-200 text-xs sm:text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
            DSLink থেকে Starlink Mini Global, Starlink Standard 4X Global অথবা Starlink Standard 4X Bangladesh অর্ডার করুন। বাংলাদেশে ফ্রি ডেলিভারি ও Cash on Delivery (COD) অথবা Bangla QR Scan &amp; Pay সুবিধা রয়েছে।
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Product Overview + Bangla QR Scan & Pay Section */}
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

            {/* Official Bangla QR Scan & Pay Section */}
            <BanglaQrPaymentSection
              orderId={previewOrderId}
              productSummary={`${selectedProductName} × ${quantity}`}
              amountBdt={totalAmount}
              transactionId={trxId}
              onTransactionIdChange={setTrxId}
              paymentStatus="Awaiting Payment"
            />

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
                  <h3 className="text-lg sm:text-xl font-bold text-white break-words">
                    {selectedProductName}
                  </h3>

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
                      Official Sales Invoice এবং প্রযোজ্য এলাকায় COD অথবা Bangla QR পেমেন্ট।
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Complete 10-Field Shipping Address Checkout Form */}
          <div className="lg:col-span-5">
            <div className="bg-[#0a0a0a] border border-white/20 rounded-xl p-5 sm:p-6 sticky top-20">
              <div className="border-b border-white/15 pb-3.5 mb-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-white shrink-0" />
                    <span>অর্ডার ও ডেলিভারি ফরম</span>
                  </h3>
                  <div className="inline-flex rounded-lg border border-white/15 bg-black p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode('guest')}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        checkoutMode === 'guest' ? 'bg-white text-black' : 'text-neutral-400'
                      }`}
                    >
                      Guest
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMode('signed-in')}
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        checkoutMode === 'signed-in' ? 'bg-white text-black' : 'text-neutral-400'
                      }`}
                    >
                      Signed-In
                    </button>
                  </div>
                </div>
                <p className="text-xs text-neutral-400 mt-1">
                  নিচের ১০-ফিল্ডের ডেলিভারি ঠিকানা পূরণ করে {selectedProductName} অর্ডার সম্পন্ন করুন।
                </p>
              </div>

              {orderError && (
                <div className="bg-red-950/60 border border-red-500/40 rounded-lg p-3 mb-4 text-red-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{orderError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitOrder} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      1. পূর্ণ নাম (Full Name) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="আপনার পূর্ণ নাম"
                      value={fullName}
                      onFocus={handleInputFocus}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      2. ফোন (Phone + Country Code) *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+880 17xxxxxxxx"
                      value={phone}
                      onFocus={handleInputFocus}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white font-mono outline-none text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">
                    ইমেইল এড্রেস (Email — Optional for Guest)
                  </label>
                  <input
                    type="email"
                    placeholder="example@gmail.com"
                    value={email}
                    onFocus={handleInputFocus}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white font-mono outline-none text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      3. বাসা/ফ্ল্যাট (House / Flat) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="House 14, Flat 3A"
                      value={houseFlat}
                      onFocus={handleInputFocus}
                      onChange={(e) => setHouseFlat(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      4. রোড/স্ট্রিট (Road / Street) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Road 9, Block C"
                      value={roadStreet}
                      onFocus={handleInputFocus}
                      onChange={(e) => setRoadStreet(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      5. এলাকা/থানা (Area) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Banani / Dhanmondi"
                      value={area}
                      onFocus={handleInputFocus}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      6. শহর/জেলা (City / District) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Dhaka"
                      value={district}
                      onFocus={handleInputFocus}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      7. বিভাগ/স্টেট (State / Division) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Dhaka Division"
                      value={stateDivision}
                      onFocus={handleInputFocus}
                      onChange={(e) => setStateDivision(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      8. পোস্টাল কোড (Postal Code) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="1213"
                      value={postalCode}
                      onFocus={handleInputFocus}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white font-mono outline-none text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      9. দেশ (Country) *
                    </label>
                    <select
                      value={countryCode}
                      onFocus={handleInputFocus}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                    >
                      {SHIPPING_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code === 'BD' ? 'FREE · COD' : c.carrierAvailable ? '৳2,500' : 'Inquiry'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-neutral-300 font-semibold mb-1">
                      পরিমাণ (Quantity)
                    </label>
                    <select
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none font-mono text-xs"
                    >
                      {[1, 2, 3, 4, 5].map((q) => (
                        <option key={q} value={q}>
                          {q} Kit{q > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <CompactShippingNotice
                  countryCode={countryCode}
                  onInquiryClick={() => {
                    window.location.href = '/worldwide-delivery';
                  }}
                />

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">
                    10. ল্যান্ডমার্ক / ডেলিভারি নোট (Optional Landmark / Delivery Note)
                  </label>
                  <input
                    type="text"
                    placeholder="মসজিদ/স্কুলের পাশে অথবা ডেলিভারির আগে কল করুন"
                    value={landmarkNote}
                    onFocus={handleInputFocus}
                    onChange={(e) => setLandmarkNote(e.target.value)}
                    className="w-full bg-[#111113] border border-white/20 focus:border-white rounded-lg px-3 py-2 text-white outline-none text-xs"
                  />
                </div>

                {/* Payment Method Selection: COD vs Bangla QR Advance Payment */}
                <div className="space-y-2 pt-1">
                  <span className="block text-neutral-300 font-semibold">পেমেন্ট মেথড (Payment Method)</span>
                  {codEligible && (
                    <label className="flex items-start gap-2.5 p-3 rounded-lg border border-white/20 bg-[#111113] cursor-pointer">
                      <input
                        type="radio"
                        name="promo-payment-choice"
                        checked={paymentChoice === 'cod'}
                        onChange={() => setPaymentChoice('cod')}
                        className="mt-0.5 accent-white"
                      />
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Banknote className="w-4 h-4 text-emerald-400" />
                          <span>ক্যাশ অন ডেলিভারি (Cash on Delivery — COD)</span>
                        </div>
                        <span className="text-[11px] text-amber-300 block mt-0.5">
                          ডেলিভারির সময় পরিশোধযোগ্য (Amount to Collect at Delivery): {formatBdt(totalAmount)} BDT
                        </span>
                      </div>
                    </label>
                  )}

                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-white/20 bg-[#111113] cursor-pointer">
                    <input
                      type="radio"
                      name="promo-payment-choice"
                      checked={paymentChoice === 'bangla_qr' || !codEligible}
                      onChange={() => setPaymentChoice('bangla_qr')}
                      className="mt-0.5 accent-white"
                    />
                    <div>
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <QrCode className="w-4 h-4 text-emerald-400" />
                        <span>Bangla QR Scan &amp; Pay (bKash, Nagad, Rocket &amp; All Banks)</span>
                      </div>
                      <span className="text-[11px] text-neutral-400 block mt-0.5">
                        পেমেন্ট যাচাই না হওয়া পর্যন্ত অর্ডার স্ট্যাটাস &ldquo;Awaiting Payment&rdquo; থাকবে।
                      </span>
                    </div>
                  </label>
                </div>

                <div className="bg-[#111113] border border-white/15 rounded-lg p-3.5 space-y-2 text-xs font-mono tabular-nums">
                  <div className="flex justify-between text-neutral-300">
                    <span>
                      {selectedProductName} (×{quantity})
                    </span>
                    <span>{formatBdt(subtotalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-neutral-300">
                    <span>Shipping ({countryCode === 'BD' ? 'Steadfast / Pathao' : 'DHL / FedEx'})</span>
                    <span>{shippingFee === 0 ? '৳0 (FREE)' : formatBdt(shippingFee)}</span>
                  </div>
                  <div className="flex justify-between text-white font-bold text-sm pt-2 border-t border-white/15">
                    <span>সর্বমোট পরিশোধযোগ্য ({activePaymentMethod === 'cod' ? 'COD' : 'Bangla QR'}):</span>
                    <span className="text-right">
                      <span className="block text-white text-base">{formatBdt(totalAmount)} BDT</span>
                      {currency !== 'BDT' && (
                        <span className="block text-[11px] text-neutral-400 font-normal">
                          ≈ {formatPrice(totalAmount)} ({currency})
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !carrierSupported}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base py-3.5 px-6 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {isSubmitting ? (
                    <span>অর্ডার প্রসেস হচ্ছে...</span>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>অর্ডার নিশ্চিত করুন ({formatBdt(totalAmount)})</span>
                      <ChevronRight className="w-4 h-4" />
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
