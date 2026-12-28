import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  KeyRound,
  Mail,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  Smartphone,
  Tag,
  Ticket,
  Wifi,
  X,
} from 'lucide-react';
import {
  DEFAULT_PORTAL_SECTIONS,
  DEFAULT_SLIDER_CONFIG,
  DSLINK_PAY_FEE_PERCENT,
  PORTAL_TEMPLATES,
  type MerchantPaymentMethodPublicConfig,
  type PortalAnnouncement,
  type PortalCoverBanner,
  type PortalSectionId,
  type WifiMerchantPublic,
  type WifiPackage,
  type WifiPaymentMethodId,
  computeDslinkPayBreakdown,
  formatBdTaka,
  formatMinutesHuman,
  getEffectivePackagePriceBdt,
} from '../lib/wifiBillingTypes';
import { resolveCoverImageSrc } from '../lib/wifiBillAssets';
import { WifiPaymentLogo, getPaymentChannelSubtitle } from './WifiPaymentLogos';
import { wifiBillingApi } from '../lib/wifiBillingApi';

export type PortalPaymentOption = MerchantPaymentMethodPublicConfig & { id: WifiPaymentMethodId };

interface WifiBillPortalRendererProps {
  merchant: WifiMerchantPublic;
  packages: WifiPackage[];
  paymentMethods: PortalPaymentOption[];
  feePercent?: number;
  previewMode?: boolean;
  viewportMode?: 'desktop' | 'tablet' | 'mobile';
  initialVoucherCode?: string;
  onNavigate?: (path: string) => void;
}

export const WifiBillPortalRenderer: React.FC<WifiBillPortalRendererProps> = ({
  merchant,
  packages,
  paymentMethods,
  feePercent = DSLINK_PAY_FEE_PERCENT,
  previewMode = false,
  viewportMode = 'desktop',
  initialVoucherCode = '',
  onNavigate,
}) => {
  const design = merchant.portalDesign || {
    templateId: 'obsidian_noc',
    faviconUrl: '',
    backgroundStyle: 'gradient' as const,
    backgroundColor: '#04070c',
    surfaceColor: '#0b0f17',
    fontFamily: 'Plus Jakarta Sans' as const,
    buttonStyle: 'rounded' as const,
    footerText: `Powered by ${merchant.businessName} · DSLink WiFi Billing`,
    facebookUrl: '',
    instagramUrl: '',
    websiteUrl: '',
    slider: DEFAULT_SLIDER_CONFIG,
    sections: DEFAULT_PORTAL_SECTIONS,
  };

  const tplMeta = PORTAL_TEMPLATES.find((t) => t.id === design.templateId) || PORTAL_TEMPLATES[0];
  const isDark = merchant.branding?.portalTheme
    ? merchant.branding.portalTheme === 'dark'
    : tplMeta.portalTheme === 'dark';
  const primaryColor = merchant.branding?.primaryColor || tplMeta.primaryColor || '#06b6d4';
  const bgColor = design.backgroundColor || tplMeta.backgroundColor;
  const surfaceColor = design.surfaceColor || tplMeta.surfaceColor;

  const buttonRadiusClass =
    design.buttonStyle === 'pill'
      ? 'rounded-full'
      : design.buttonStyle === 'sharp'
      ? 'rounded-md'
      : 'rounded-xl';

  const covers = useMemo<PortalCoverBanner[]>(() => {
    const enabled = (merchant.covers || []).filter((c) => c.enabled).sort((a, b) => a.order - b.order);
    return enabled.length > 0 ? enabled : (merchant.covers || []).slice(0, 1);
  }, [merchant.covers]);

  const sliderCfg = design.slider || DEFAULT_SLIDER_CONFIG;
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (slideIdx >= covers.length) setSlideIdx(0);
  }, [covers.length, slideIdx]);

  useEffect(() => {
    if (!sliderCfg.autoplay || covers.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % covers.length);
    }, Math.max(2000, sliderCfg.durationMs || 5500));
    return () => clearInterval(timer);
  }, [sliderCfg.autoplay, sliderCfg.durationMs, covers.length]);

  const activeAnnouncements = useMemo<PortalAnnouncement[]>(() => {
    const now = Date.now();
    return (merchant.announcements || [])
      .filter((a) => {
        if (!a.enabled) return false;
        if (a.startAt && new Date(a.startAt).getTime() > now) return false;
        if (a.endAt && new Date(a.endAt).getTime() < now) return false;
        return true;
      })
      .sort((a, b) => a.priority - b.priority);
  }, [merchant.announcements]);

  const topBars = activeAnnouncements.filter((a) => a.displayMode === 'top_bar');
  const tickers = activeAnnouncements.filter((a) => a.displayMode === 'ticker');
  const annCards = activeAnnouncements.filter((a) => a.displayMode === 'card');
  const popupAnn = activeAnnouncements.find((a) => a.displayMode === 'popup') || null;

  const [dismissedPopupIds, setDismissedPopupIds] = useState<string[]>([]);
  const [popupReady, setPopupReady] = useState(false);

  useEffect(() => {
    if (previewMode || !popupAnn) return;
    const timer = setTimeout(() => setPopupReady(true), 2800);
    return () => clearTimeout(timer);
  }, [previewMode, popupAnn?.id]);

  // Purchase / Voucher / OTP interactive state
  const [selectedPkgId, setSelectedPkgId] = useState<string>(() => {
    const pop = packages.find((p) => p.popular) || packages[0];
    return pop?.id || '';
  });
  useEffect(() => {
    if (!packages.some((p) => p.id === selectedPkgId) && packages.length > 0) {
      const pop = packages.find((p) => p.popular) || packages[0];
      setSelectedPkgId(pop.id);
    }
  }, [packages, selectedPkgId]);

  const [selectedMethod, setSelectedMethod] = useState<WifiPaymentMethodId>(
    paymentMethods[0]?.id || 'dslink_pay'
  );
  useEffect(() => {
    if (!paymentMethods.some((m) => m.id === selectedMethod) && paymentMethods.length > 0) {
      setSelectedMethod(paymentMethods[0].id);
    }
  }, [paymentMethods, selectedMethod]);

  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponPreview, setCouponPreview] = useState<{
    grossAmountBdt: number;
    discountBdt: number;
    netPayableBdt: number;
    couponCode?: string;
  } | null>(null);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);

  const [trxId, setTrxId] = useState('');
  const [senderAccount, setSenderAccount] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState<string | null>(null);
  const [pendingManualRecord, setPendingManualRecord] = useState<any>(null);
  const [dslinkCheckoutSession, setDslinkCheckoutSession] = useState<any>(null);
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    paymentId: string;
    trxId: string;
    packageName: string;
    amountBdt: number;
    method: string;
    voucherCode: string;
    expiresAt: string;
  } | null>(null);

  // Voucher redeem state
  const [voucherCodeInput, setVoucherCodeInput] = useState(initialVoucherCode);
  const [voucherPhoneInput, setVoucherPhoneInput] = useState('');
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);

  // Returning customer OTP state
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpPreviewNote, setOtpPreviewNote] = useState<string | null>(null);
  const [otpAccountResult, setOtpAccountResult] = useState<any>(null);

  useEffect(() => {
    if (initialVoucherCode) setVoucherCodeInput(initialVoucherCode);
  }, [initialVoucherCode]);

  const selectedPkg = useMemo(
    () => packages.find((p) => p.id === selectedPkgId) || null,
    [packages, selectedPkgId]
  );

  const activeMethodCfg = useMemo(
    () => paymentMethods.find((m) => m.id === selectedMethod) || null,
    [paymentMethods, selectedMethod]
  );

  const selectedPricing = useMemo(() => {
    if (!selectedPkg) return { effectivePriceBdt: 0, originalPriceBdt: 0, promoActive: false };
    return getEffectivePackagePriceBdt(selectedPkg);
  }, [selectedPkg]);

  const effectiveNetPayable = couponPreview ? couponPreview.netPayableBdt : selectedPricing.effectivePriceBdt;
  const dslinkBreakdown = useMemo(
    () => computeDslinkPayBreakdown(effectiveNetPayable, selectedMethod),
    [effectiveNetPayable, selectedMethod]
  );

  const scrollToSection = (hashOrUrl?: string) => {
    if (!hashOrUrl) return;
    if (hashOrUrl.startsWith('#')) {
      const id = hashOrUrl.slice(1);
      const target = document.getElementById(`portal-sec-${id}`) || document.getElementById(id);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (/^https?:\/\//i.test(hashOrUrl) && !previewMode) {
      window.open(hashOrUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleApplyCoupon = async () => {
    if (previewMode) {
      setCouponNotice('Preview mode: coupon checks run on the live customer portal.');
      return;
    }
    if (!selectedPkg) return;
    setCouponNotice(null);
    try {
      const res = await wifiBillingApi.previewCoupon(merchant.subdomain, selectedPkg.id, couponCode);
      setCouponPreview(res.preview);
      setCouponNotice(
        res.preview.discountBdt > 0
          ? `Coupon ${res.preview.couponCode} applied: ${formatBdTaka(res.preview.discountBdt)} off.`
          : 'Standard price applies.'
      );
    } catch (err: any) {
      setCouponPreview(null);
      setCouponNotice(err?.message || 'Invalid coupon.');
    }
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) {
      setPaymentFeedback('Preview mode active — live payments run on the published portal.');
      return;
    }
    if (!selectedPkg) return;
    setPaymentFeedback(null);
    setPendingManualRecord(null);
    setDslinkCheckoutSession(null);
    setSubmittingPay(true);
    try {
      const res = await wifiBillingApi.initiatePortalPayment(merchant.subdomain, {
        packageId: selectedPkg.id,
        method: selectedMethod,
        phone: customerPhone,
        email: customerEmail || undefined,
        macAddress,
        couponCode: couponPreview?.couponCode || couponCode || undefined,
        trxId: trxId || undefined,
        senderAccount: senderAccount || undefined,
        proofNote: proofNote || undefined,
        idempotencyKey: `portal-${merchant.subdomain}-${selectedPkg.id}-${customerPhone || customerEmail}-${Date.now()}`,
      });

      if (res.pendingManualApproval) {
        setPendingManualRecord(res.payment);
        setPaymentFeedback(res.message);
      } else if (res.dslinkPayCheckout) {
        setDslinkCheckoutSession(res.dslinkPayCheckout);
        setPaymentFeedback(res.message);
      } else {
        setPaymentFeedback(res.message || 'Payment initialized.');
      }
    } catch (err: any) {
      setPaymentFeedback(err?.message || 'Payment initiation failed.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleCheckPaymentStatus = async (paymentObj: { id: string; trxId?: string; netPayableBdt?: number; method?: string }) => {
    if (previewMode || !paymentObj?.id) return;
    setSubmittingPay(true);
    setPaymentFeedback(null);
    try {
      const res = await wifiBillingApi.checkPortalPaymentStatus(merchant.subdomain, paymentObj.id);
      if (res.accessActivated && res.voucher) {
        setVerifiedReceipt({
          paymentId: res.paymentId,
          trxId: res.trxId,
          packageName: res.voucher.packageName,
          amountBdt: paymentObj.netPayableBdt ?? effectiveNetPayable,
          method: String(paymentObj.method || selectedMethod),
          voucherCode: res.voucher.code,
          expiresAt: res.voucher.expiresAt,
        });
        setDslinkCheckoutSession(null);
        setPendingManualRecord(null);
        setPaymentFeedback('Payment verified! Your WiFi hotspot access is now active.');
      } else if (res.status === 'rejected') {
        setDslinkCheckoutSession(null);
        setPendingManualRecord(null);
        setPaymentFeedback('Payment verification failed or rejected. Contact support or retry.');
      } else {
        setPaymentFeedback('Still awaiting verified gateway webhook or merchant approval.');
      }
    } catch (err: any) {
      setPaymentFeedback(err?.message || 'Unable to verify payment status.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleVoucherRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) {
      setVoucherMsg('Preview mode: voucher activation runs on live customer portal.');
      return;
    }
    setVoucherMsg(null);
    try {
      const res = await wifiBillingApi.redeemVoucher(
        merchant.subdomain,
        voucherCodeInput,
        voucherPhoneInput,
        macAddress
      );
      setVerifiedReceipt({
        paymentId: res.voucher.id || res.voucher.code,
        trxId: res.voucher.code,
        packageName: res.voucher.packageName,
        amountBdt: 0,
        method: 'Voucher PIN',
        voucherCode: res.voucher.code,
        expiresAt: res.voucher.expiresAt,
      });
      setVoucherMsg(`Voucher ${res.voucher.code} activated successfully.`);
    } catch (err: any) {
      setVoucherMsg(err?.message || 'Unable to activate voucher.');
    }
  };

  const handleRequestOtp = async () => {
    if (previewMode) {
      setOtpPreviewNote('Preview mode: OTP dispatch runs on live portal.');
      return;
    }
    setOtpPreviewNote(null);
    try {
      const res = await wifiBillingApi.requestCustomerOtp(merchant.subdomain, otpPhone);
      setOtpRequested(true);
      if (res.previewOtpNote) setOtpPreviewNote(res.previewOtpNote);
    } catch (err: any) {
      setOtpPreviewNote(err?.message || 'Unable to send OTP.');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (previewMode) return;
    try {
      const res = await wifiBillingApi.verifyCustomerOtp(merchant.subdomain, otpPhone, otpCode);
      setOtpAccountResult(res);
    } catch (err: any) {
      setOtpPreviewNote(err?.message || 'OTP verification failed.');
    }
  };

  const orderedSections = useMemo(() => {
    const base = design.sections?.length ? design.sections : DEFAULT_PORTAL_SECTIONS;
    return [...base].filter((s) => s.enabled).sort((a, b) => a.order - b.order);
  }, [design.sections]);

  const isCompactMobile = viewportMode === 'mobile';
  const sliderHeightClass =
    isCompactMobile
      ? 'h-56'
      : sliderCfg.heightPreset === 'compact'
      ? 'h-56 sm:h-64'
      : sliderCfg.heightPreset === 'tall'
      ? 'h-72 sm:h-96'
      : 'h-64 sm:h-80';

  const containerStyle: React.CSSProperties = {
    fontFamily: `"${design.fontFamily || 'Plus Jakarta Sans'}", ui-sans-serif, system-ui, sans-serif`,
    backgroundColor: bgColor,
    backgroundImage:
      design.backgroundStyle === 'mesh'
        ? `radial-gradient(at 15% 15%, ${primaryColor}22 0px, transparent 52%), radial-gradient(at 85% 25%, ${primaryColor}14 0px, transparent 48%)`
        : design.backgroundStyle === 'gradient'
        ? `linear-gradient(180deg, ${primaryColor}14 0%, transparent 45%)`
        : undefined,
  };

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: surfaceColor,
  };

  const cardBorderClass = isDark ? 'border-slate-800/70 text-slate-100' : 'border-slate-200 text-slate-900';
  const mutedTextClass = isDark ? 'text-slate-400' : 'text-slate-600';
  const inputClass = isDark
    ? 'border-slate-800 bg-black/30 text-white placeholder:text-slate-500'
    : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400';

  const renderSection = (sectionId: PortalSectionId) => {
    switch (sectionId) {
      case 'announcement_bar':
        if (topBars.length === 0 && tickers.length === 0) return null;
        return (
          <div key="announcement_bar" className="space-y-2">
            {topBars.map((bar) => (
              <div
                key={bar.id}
                className="rounded-xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border"
                style={{
                  backgroundColor: `${bar.accentColor || primaryColor}1a`,
                  borderColor: `${bar.accentColor || primaryColor}55`,
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Bell className="w-4 h-4 shrink-0" style={{ color: bar.accentColor || primaryColor }} />
                  <span className="font-bold">{bar.title}:</span>
                  <span className="truncate">{bar.message}</span>
                </div>
                {bar.ctaText && (
                  <button
                    type="button"
                    onClick={() => scrollToSection(bar.ctaLink || '#packages')}
                    className="font-bold underline underline-offset-4 shrink-0 cursor-pointer"
                    style={{ color: bar.accentColor || primaryColor }}
                  >
                    {bar.ctaText}
                  </button>
                )}
              </div>
            ))}
            {tickers.map((tick) => (
              <div
                key={tick.id}
                className={`rounded-lg px-3 py-2 text-xs font-mono border overflow-hidden ${cardBorderClass}`}
                style={cardSurfaceStyle}
              >
                <div className="flex items-center gap-2.5 whitespace-nowrap overflow-x-auto no-scrollbar">
                  <span className="uppercase font-bold shrink-0" style={{ color: tick.accentColor || primaryColor }}>
                    [{tick.type.replace('_', ' ')}]
                  </span>
                  <span className="font-semibold">{tick.title}</span>
                  <span className={mutedTextClass}>— {tick.message}</span>
                </div>
              </div>
            ))}
          </div>
        );

      case 'cover_slider': {
        if (covers.length === 0) return null;
        const activeSlide = covers[slideIdx] || covers[0];
        const imgVariant = isCompactMobile ? 'mobile' : 'desktop';
        const imgUrl = resolveCoverImageSrc(
          imgVariant === 'mobile' ? activeSlide.mobileImageUrl : activeSlide.desktopImageUrl,
          activeSlide.styleKey,
          imgVariant
        );

        return (
          <section
            key="cover_slider"
            id="portal-sec-cover"
            className={`relative rounded-2xl overflow-hidden border ${cardBorderClass} ${sliderHeightClass} bg-slate-950 shadow-sm`}
          >
            {covers.map((c, idx) => {
              const src = resolveCoverImageSrc(
                imgVariant === 'mobile' ? c.mobileImageUrl : c.desktopImageUrl,
                c.styleKey,
                imgVariant
              );
              const isVisible = idx === slideIdx;
              return (
                <div
                  key={c.id}
                  style={{ transitionDuration: `${sliderCfg.transitionSpeedMs || 500}ms` }}
                  className={`absolute inset-0 transition-opacity ${
                    isVisible ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {src && (
                    <img
                      src={src}
                      alt={c.heading || c.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundColor: c.overlayColor || '#04070c',
                      opacity: Math.max(0, Math.min(90, c.overlayOpacity ?? 58)) / 100,
                    }}
                  />
                  <div
                    className={`absolute inset-0 p-5 sm:p-8 flex flex-col justify-center ${
                      c.textPosition === 'center'
                        ? 'items-center text-center'
                        : c.textPosition === 'right'
                        ? 'items-end text-right'
                        : 'items-start text-left'
                    }`}
                  >
                    {c.showLogo && merchant.logoUrl && (
                      <img
                        src={merchant.logoUrl}
                        alt={merchant.businessName}
                        className="h-9 sm:h-11 w-auto rounded-lg bg-white/95 p-1 mb-3 object-contain shadow"
                      />
                    )}
                    {c.subtitle && (
                      <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-cyan-300">
                        {c.subtitle}
                      </div>
                    )}
                    <h2 className="text-xl sm:text-3xl font-extrabold text-white mt-1 max-w-xl leading-tight">
                      {c.heading}
                    </h2>
                    {c.description && (
                      <p className="text-xs sm:text-sm text-slate-200 mt-2 max-w-lg leading-relaxed line-clamp-3">
                        {c.description}
                      </p>
                    )}
                    {c.ctaText && (
                      <button
                        type="button"
                        onClick={() => scrollToSection(c.ctaDestination || '#packages')}
                        className={`mt-4 min-h-[40px] px-5 ${buttonRadiusClass} text-xs sm:text-sm font-bold text-[#04131a] bg-cyan-400 hover:bg-cyan-300 transition-colors cursor-pointer`}
                      >
                        {c.ctaText}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {covers.length > 1 && sliderCfg.showArrows && (
              <>
                <button
                  type="button"
                  aria-label="Previous cover slide"
                  onClick={() => setSlideIdx((slideIdx - 1 + covers.length) % covers.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next cover slide"
                  onClick={() => setSlideIdx((slideIdx + 1) % covers.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {covers.length > 1 && sliderCfg.showDots && (
              <div className="absolute bottom-3 inset-x-0 z-20 flex items-center justify-center gap-2">
                {covers.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === slideIdx ? 'w-6 bg-cyan-400' : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'announcement_cards':
        if (annCards.length === 0) return null;
        return (
          <section
            key="announcement_cards"
            className={`grid grid-cols-1 ${isCompactMobile ? '' : 'sm:grid-cols-2'} gap-3`}
          >
            {annCards.map((card) => (
              <div
                key={card.id}
                className={`rounded-2xl border p-4 space-y-2 ${cardBorderClass}`}
                style={{
                  ...cardSurfaceStyle,
                  borderTopColor: card.accentColor || primaryColor,
                  borderTopWidth: '3px',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-mono uppercase tracking-wider font-bold"
                    style={{ color: card.accentColor || primaryColor }}
                  >
                    {card.type.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="text-sm font-bold">{card.title}</h3>
                <p className={`text-xs leading-relaxed ${mutedTextClass}`}>{card.message}</p>
                {card.ctaText && (
                  <button
                    type="button"
                    onClick={() => scrollToSection(card.ctaLink || '#packages')}
                    className="text-xs font-bold underline underline-offset-4 cursor-pointer"
                    style={{ color: card.accentColor || primaryColor }}
                  >
                    {card.ctaText}
                  </button>
                )}
              </div>
            ))}
          </section>
        );

      case 'packages':
        return (
          <section
            key="packages"
            id="portal-sec-packages"
            className={`rounded-2xl border p-5 space-y-4 ${cardBorderClass}`}
            style={cardSurfaceStyle}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Select Internet Package</h2>
                <p className={`text-xs ${mutedTextClass}`}>
                  Instant speed provisioning on {merchant.wifiSsid} after payment verification.
                </p>
              </div>
              <span className={`text-xs font-mono ${mutedTextClass}`}>{packages.length} active plans</span>
            </div>

            {packages.length === 0 ? (
              <p className={`text-xs ${mutedTextClass}`}>
                No active packages yet. Use Voucher Login below or contact support at {merchant.branding?.supportPhone}.
              </p>
            ) : (
              <div className={`grid grid-cols-1 ${isCompactMobile ? '' : 'sm:grid-cols-2'} gap-3`}>
                {packages.map((pkg) => {
                  const selected = pkg.id === selectedPkgId;
                  const priceInfo = getEffectivePackagePriceBdt(pkg);
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setSelectedPkgId(pkg.id);
                        setCouponPreview(null);
                        setCouponNotice(null);
                      }}
                      className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                        selected
                          ? 'ring-2'
                          : isDark
                          ? 'border-slate-800/70 hover:border-white/25'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                      style={
                        selected
                          ? { borderColor: primaryColor, boxShadow: `0 0 0 1px ${primaryColor}` }
                          : undefined
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm">{pkg.name}</span>
                            {pkg.popular && (
                              <span
                                className="text-[10px] font-mono uppercase tracking-wider font-bold"
                                style={{ color: primaryColor }}
                              >
                                Popular
                              </span>
                            )}
                          </div>
                          {pkg.description && (
                            <p className={`text-xs mt-0.5 line-clamp-1 ${mutedTextClass}`}>{pkg.description}</p>
                          )}
                          <div className={`text-xs mt-1 font-mono ${mutedTextClass}`}>
                            {formatMinutesHuman(pkg.durationMinutes)} · {pkg.downloadMbps}/{pkg.uploadMbps} Mbps
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {priceInfo.promoActive && (
                            <div className="text-[11px] font-mono line-through text-slate-400 tabular-nums">
                              {formatBdTaka(priceInfo.originalPriceBdt)}
                            </div>
                          )}
                          <div
                            className="text-lg font-extrabold font-mono tabular-nums"
                            style={{ color: primaryColor }}
                          >
                            {formatBdTaka(priceInfo.effectivePriceBdt)}
                          </div>
                          {priceInfo.promoActive && pkg.promoLabel && (
                            <div className="text-[10px] font-mono uppercase text-emerald-400">
                              {pkg.promoLabel}
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className={`mt-2.5 pt-2 border-t ${
                          isDark ? 'border-slate-800/70' : 'border-slate-100'
                        } text-[11px] font-mono ${mutedTextClass} flex items-center justify-between`}
                      >
                        <span>{pkg.dataLimitMb ? `${pkg.dataLimitMb} MB Cap` : 'Unlimited Data'}</span>
                        <span>
                          {pkg.deviceLimit} Device{pkg.deviceLimit > 1 ? 's' : ''}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'payment_checkout':
        if (!selectedPkg) return null;
        return (
          <form
            key="payment_checkout"
            id="portal-sec-checkout"
            onSubmit={handlePurchaseSubmit}
            className={`rounded-2xl border p-5 space-y-5 ${cardBorderClass}`}
            style={cardSurfaceStyle}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <CreditCard className="w-4 h-4" style={{ color: primaryColor }} />
                <span>Customer Details &amp; Secure Checkout</span>
              </h2>
              <span className="text-xs font-mono tabular-nums" style={{ color: primaryColor }}>
                {selectedPkg.name} · {formatBdTaka(effectiveNetPayable)}
              </span>
            </div>

            <div className={`grid grid-cols-1 ${isCompactMobile ? '' : 'sm:grid-cols-3'} gap-3`}>
              <div>
                <label className="block text-xs font-semibold mb-1">Mobile Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className={`w-full min-h-[42px] pl-9 pr-3 rounded-lg border text-sm ${inputClass}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email (Receipt / Alt ID)</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="user@domain.com"
                    className={`w-full min-h-[42px] pl-9 pr-3 rounded-lg border text-sm ${inputClass}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Device MAC (Optional)</label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={macAddress}
                    onChange={(e) => setMacAddress(e.target.value)}
                    placeholder="AA:BB:CC:DD:EE:FF"
                    className={`w-full min-h-[42px] pl-9 pr-3 rounded-lg border font-mono text-xs ${inputClass}`}
                  />
                </div>
              </div>
            </div>

            {/* Coupon Code */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Promo coupon code (Optional)"
                  className={`w-full min-h-[42px] pl-9 pr-3 rounded-lg border font-mono text-xs ${inputClass}`}
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className={`min-h-[42px] px-4 ${buttonRadiusClass} border ${cardBorderClass} text-xs font-bold cursor-pointer`}
              >
                Apply Coupon
              </button>
            </div>
            {couponNotice && (
              <p className="text-xs font-semibold" style={{ color: primaryColor }}>
                {couponNotice}
              </p>
            )}

            {/* Authentic Logo Payment Methods */}
            <div className="space-y-2">
              <div className="text-xs font-semibold">Select Payment Channel</div>
              <div className={`grid grid-cols-1 ${isCompactMobile ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-2.5`}>
                {paymentMethods.map((pm) => {
                  const selected = selectedMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedMethod(pm.id)}
                      className={`min-h-[54px] p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        selected
                          ? 'ring-2'
                          : isDark
                          ? 'border-slate-800/70 hover:border-white/25'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                      style={
                        selected
                          ? { borderColor: primaryColor, boxShadow: `0 0 0 1px ${primaryColor}` }
                          : undefined
                      }
                    >
                      <WifiPaymentLogo methodId={pm.id} displayName={pm.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{pm.displayName}</div>
                        <div className={`text-[11px] truncate ${mutedTextClass}`}>
                          {getPaymentChannelSubtitle(pm.id, pm.mode, pm.accountType, feePercent)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instructions & Manual Reference Inputs */}
            {activeMethodCfg && (
              <div className={`rounded-xl border p-4 space-y-3 text-xs ${cardBorderClass}`}>
                {activeMethodCfg.accountNumber && (
                  <div className="font-mono font-bold">
                    {activeMethodCfg.displayName} {activeMethodCfg.accountType || 'Merchant'} Number:{' '}
                    <span style={{ color: primaryColor }}>{activeMethodCfg.accountNumber}</span>
                  </div>
                )}
                {activeMethodCfg.bankName && (
                  <div className={`font-mono ${mutedTextClass}`}>
                    Bank: {activeMethodCfg.bankName} · A/C Title: {activeMethodCfg.accountTitle} · Routing:{' '}
                    {activeMethodCfg.routingNumber}
                  </div>
                )}
                {activeMethodCfg.instructions && (
                  <p className={mutedTextClass}>{activeMethodCfg.instructions}</p>
                )}

                {selectedMethod !== 'dslink_pay' && activeMethodCfg.mode === 'manual_number' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Transaction ID / Bank Reference *
                      </label>
                      <input
                        type="text"
                        required
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        placeholder="e.g. BKH92817XY"
                        className={`w-full min-h-[40px] px-3 rounded-lg border font-mono text-xs ${inputClass}`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">
                        Sender Wallet / Account Number
                      </label>
                      <input
                        type="text"
                        value={senderAccount}
                        onChange={(e) => setSenderAccount(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className={`w-full min-h-[40px] px-3 rounded-lg border font-mono text-xs ${inputClass}`}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Total Summary */}
            <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${cardBorderClass}`}>
              <div className="text-xs space-y-0.5">
                <div className="font-semibold">
                  Order Total ({selectedPkg.name})
                </div>
                {selectedPricing.promoActive && (
                  <div className="text-[11px] font-mono text-emerald-400">
                    Promo discount applied ({formatBdTaka(selectedPricing.originalPriceBdt)} regular)
                  </div>
                )}
                {selectedMethod === 'dslink_pay' && (
                  <div className={`text-[11px] font-mono ${mutedTextClass}`}>
                    Includes DSLink Pay fee ({feePercent}% = {formatBdTaka(dslinkBreakdown.feeBdt)})
                  </div>
                )}
              </div>
              <div className="text-2xl font-extrabold font-mono tabular-nums" style={{ color: primaryColor }}>
                {formatBdTaka(effectiveNetPayable)}
              </div>
            </div>

            {paymentFeedback && (
              <div className="p-3.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-xs">
                {paymentFeedback}
              </div>
            )}

            {pendingManualRecord && (
              <div className="p-4 rounded-xl border border-amber-500/50 bg-amber-500/10 text-xs space-y-2.5">
                <div className="font-bold flex items-center gap-2 text-amber-400">
                  <Clock className="w-4 h-4" />
                  <span>Awaiting Merchant Verification</span>
                </div>
                <p>
                  TrxID <span className="font-mono font-bold">{pendingManualRecord.trxId}</span> is queued for merchant review. Click refresh once approved to view your receipt &amp; WiFi PIN.
                </p>
                <button
                  type="button"
                  disabled={submittingPay}
                  onClick={() => handleCheckPaymentStatus(pendingManualRecord)}
                  className={`min-h-[38px] px-4 ${buttonRadiusClass} border border-amber-400/60 font-bold text-xs cursor-pointer`}
                >
                  Check Verification Status
                </button>
              </div>
            )}

            {dslinkCheckoutSession && (
              <div className="p-4 rounded-xl border border-cyan-500/50 bg-cyan-500/10 space-y-2.5 text-xs">
                <div className="flex justify-between font-bold">
                  <span>DSLink Pay Settlement Session</span>
                  <span className="font-mono">{dslinkCheckoutSession.trxId}</span>
                </div>
                <p className={mutedTextClass}>
                  Awaiting signed gateway webhook verification ({formatBdTaka(dslinkCheckoutSession.grossAmountBdt)}).
                </p>
                <button
                  type="button"
                  disabled={submittingPay}
                  onClick={() =>
                    handleCheckPaymentStatus({
                      id: dslinkCheckoutSession.paymentId,
                      trxId: dslinkCheckoutSession.trxId,
                      netPayableBdt: dslinkCheckoutSession.grossAmountBdt,
                      method: 'DSLink Pay',
                    })
                  }
                  className={`min-h-[40px] w-full ${buttonRadiusClass} bg-cyan-400 text-[#04131a] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Refresh Settlement Status</span>
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingPay}
              className={`min-h-[48px] w-full ${buttonRadiusClass} text-white font-bold text-sm cursor-pointer disabled:opacity-60`}
              style={{ backgroundColor: primaryColor }}
            >
              {submittingPay
                ? 'Processing...'
                : selectedMethod === 'dslink_pay'
                ? `Pay with DSLink Pay (${formatBdTaka(effectiveNetPayable)})`
                : `Confirm Payment & Activate (${formatBdTaka(effectiveNetPayable)})`}
            </button>
          </form>
        );

      case 'voucher_redeem':
        return (
          <form
            key="voucher_redeem"
            id="portal-sec-voucher"
            onSubmit={handleVoucherRedeem}
            className={`rounded-2xl border p-5 space-y-3.5 ${cardBorderClass}`}
            style={cardSurfaceStyle}
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <Ticket className="w-4 h-4" style={{ color: primaryColor }} />
              <span>Voucher PIN / QR Card Login</span>
            </h2>
            <div className={`grid grid-cols-1 ${isCompactMobile ? '' : 'sm:grid-cols-2'} gap-3`}>
              <input
                type="text"
                required
                value={voucherCodeInput}
                onChange={(e) => setVoucherCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter voucher code (e.g. DSL-84A2-19B0)"
                className={`w-full min-h-[42px] px-3 rounded-lg border font-mono text-sm ${inputClass}`}
              />
              <input
                type="tel"
                value={voucherPhoneInput}
                onChange={(e) => setVoucherPhoneInput(e.target.value)}
                placeholder="Mobile number (Optional)"
                className={`w-full min-h-[42px] px-3 rounded-lg border text-sm ${inputClass}`}
              />
            </div>
            {voucherMsg && <div className="text-xs font-semibold">{voucherMsg}</div>}
            <button
              type="submit"
              className={`min-h-[42px] px-5 ${buttonRadiusClass} text-white text-xs font-bold cursor-pointer`}
              style={{ backgroundColor: primaryColor }}
            >
              Activate Voucher &amp; Connect
            </button>
          </form>
        );

      case 'customer_account':
        return (
          <section
            key="customer_account"
            id="portal-sec-account"
            className={`rounded-2xl border p-5 space-y-3.5 ${cardBorderClass}`}
            style={cardSurfaceStyle}
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4" style={{ color: primaryColor }} />
              <span>Returning Subscriber Lookup (OTP)</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                value={otpPhone}
                onChange={(e) => setOtpPhone(e.target.value)}
                placeholder="Registered mobile number (017XXXXXXXX)"
                className={`flex-1 min-h-[42px] px-3 rounded-lg border text-sm ${inputClass}`}
              />
              <button
                type="button"
                onClick={handleRequestOtp}
                className={`min-h-[42px] px-4 ${buttonRadiusClass} text-white text-xs font-bold cursor-pointer`}
                style={{ backgroundColor: primaryColor }}
              >
                Send OTP
              </button>
            </div>
            {otpPreviewNote && <div className="text-xs font-mono">{otpPreviewNote}</div>}
            {otpRequested && (
              <form onSubmit={handleVerifyOtp} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  className={`flex-1 min-h-[42px] px-3 rounded-lg border font-mono text-sm ${inputClass}`}
                />
                <button
                  type="submit"
                  className={`min-h-[42px] px-5 ${buttonRadiusClass} bg-emerald-600 text-white text-xs font-bold cursor-pointer`}
                >
                  Verify Account
                </button>
              </form>
            )}
            {otpAccountResult?.customer && (
              <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${cardBorderClass}`}>
                <div className="font-bold">
                  {otpAccountResult.customer.fullName} · {otpAccountResult.customer.currentPackageName}
                </div>
                <div className="font-mono">
                  Voucher: {otpAccountResult.customer.voucherCode} · Expires:{' '}
                  {new Date(otpAccountResult.customer.expiresAt).toLocaleString()}
                </div>
              </div>
            )}
          </section>
        );

      case 'support_footer':
        return (
          <footer
            key="support_footer"
            className={`rounded-2xl border p-5 text-xs space-y-3 ${cardBorderClass}`}
            style={cardSurfaceStyle}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="font-bold">{merchant.businessName} · Customer Support</div>
                <div className={`flex flex-wrap items-center gap-3 ${mutedTextClass}`}>
                  {merchant.branding?.supportPhone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {merchant.branding.supportPhone}
                    </span>
                  )}
                  {merchant.branding?.supportWhatsapp && (
                    <a
                      href={`https://wa.me/${merchant.branding.supportWhatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
                      style={{ color: primaryColor }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Support
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {design.facebookUrl && (
                  <a
                    href={design.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Facebook</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {design.instagramUrl && (
                  <a
                    href={design.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Instagram</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {design.websiteUrl && (
                  <a
                    href={design.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Website</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {merchant.branding?.termsAndConditions && (
              <p className={`text-[11px] leading-relaxed ${mutedTextClass}`}>
                {merchant.branding.termsAndConditions}
              </p>
            )}

            <div
              className={`pt-2.5 border-t ${
                isDark ? 'border-slate-800/70' : 'border-slate-200'
              } flex flex-wrap items-center justify-between gap-2 text-[11px] ${mutedTextClass}`}
            >
              <span>{design.footerText || `${merchant.businessName} WiFi Network`}</span>
              {onNavigate ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/wifibill')}
                  className="hover:underline cursor-pointer"
                >
                  Powered by DSLink WiFi Billing
                </button>
              ) : (
                <span>Powered by DSLink WiFi Billing</span>
              )}
            </div>
          </footer>
        );

      default:
        return null;
    }
  };

  return (
    <div
      style={containerStyle}
      className={`min-h-full ${isDark ? 'text-slate-100' : 'text-slate-900'} ${
        previewMode ? 'p-4' : 'min-h-[100dvh] py-5 sm:py-8 px-4 sm:px-6'
      }`}
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Merchant Brand Header */}
        <header
          className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${cardBorderClass}`}
          style={{
            ...cardSurfaceStyle,
            borderTopWidth: '4px',
            borderTopColor: primaryColor,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {merchant.logoUrl ? (
              <img
                src={merchant.logoUrl}
                alt={merchant.businessName}
                className="w-11 h-11 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0"
                style={{ backgroundColor: primaryColor }}
              >
                <Wifi className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold truncate">
                {merchant.branding?.welcomeHeadline || merchant.businessName}
              </h1>
              <p className={`text-[11px] font-mono truncate ${mutedTextClass}`}>
                SSID: {merchant.wifiSsid} · {merchant.portalDomain}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => scrollToSection('#packages')}
              className={`px-3 py-1.5 ${buttonRadiusClass} border ${cardBorderClass} cursor-pointer`}
            >
              Plans
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('#voucher')}
              className={`px-3 py-1.5 ${buttonRadiusClass} border ${cardBorderClass} cursor-pointer`}
            >
              Voucher
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('#account')}
              className={`px-3 py-1.5 ${buttonRadiusClass} border ${cardBorderClass} cursor-pointer`}
            >
              OTP
            </button>
          </div>
        </header>

        {/* Verified Receipt & Internet Activation Confirmation */}
        {verifiedReceipt && (
          <section className="rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 text-emerald-400 font-bold text-base">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                Internet Access Activated
              </span>
              <Receipt className="w-4 h-4" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className={`rounded-xl border p-3 ${cardBorderClass}`} style={cardSurfaceStyle}>
                <div className={mutedTextClass}>Voucher / PIN Code</div>
                <div className="text-base font-extrabold font-mono mt-0.5">{verifiedReceipt.voucherCode}</div>
              </div>
              <div className={`rounded-xl border p-3 ${cardBorderClass}`} style={cardSurfaceStyle}>
                <div className={mutedTextClass}>Active Plan</div>
                <div className="font-bold mt-0.5">{verifiedReceipt.packageName}</div>
                <div className={`text-[11px] font-mono ${mutedTextClass}`}>Ref: {verifiedReceipt.trxId}</div>
              </div>
              <div className={`rounded-xl border p-3 ${cardBorderClass}`} style={cardSurfaceStyle}>
                <div className={mutedTextClass}>Valid Until</div>
                <div className="font-mono font-semibold mt-0.5">
                  {verifiedReceipt.expiresAt ? new Date(verifiedReceipt.expiresAt).toLocaleString() : 'Active'}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Ordered Customizable Page Sections */}
        {orderedSections.map((sec) => renderSection(sec.id))}
      </div>

      {/* Scheduled Promotional Popup (Live Mode Only After Brief Dwell) */}
      {!previewMode && popupAnn && popupReady && !dismissedPopupIds.includes(popupAnn.id) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            className={`max-w-md w-full rounded-2xl border p-6 space-y-3 shadow-2xl ${cardBorderClass}`}
            style={{
              ...cardSurfaceStyle,
              borderTopWidth: '4px',
              borderTopColor: popupAnn.accentColor || primaryColor,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className="text-[11px] font-mono uppercase tracking-wider font-bold"
                style={{ color: popupAnn.accentColor || primaryColor }}
              >
                {popupAnn.type.replace('_', ' ')}
              </span>
              <button
                type="button"
                aria-label="Close announcement"
                onClick={() => setDismissedPopupIds((prev) => [...prev, popupAnn.id])}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="text-lg font-extrabold">{popupAnn.title}</h3>
            <p className={`text-sm leading-relaxed ${mutedTextClass}`}>{popupAnn.message}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              {popupAnn.ctaText && (
                <button
                  type="button"
                  onClick={() => {
                    setDismissedPopupIds((prev) => [...prev, popupAnn.id]);
                    scrollToSection(popupAnn.ctaLink || '#packages');
                  }}
                  className={`min-h-[42px] px-4 ${buttonRadiusClass} text-white text-xs font-bold cursor-pointer`}
                  style={{ backgroundColor: popupAnn.accentColor || primaryColor }}
                >
                  {popupAnn.ctaText}
                </button>
              )}
              <button
                type="button"
                onClick={() => setDismissedPopupIds((prev) => [...prev, popupAnn.id])}
                className={`min-h-[42px] px-4 ${buttonRadiusClass} border ${cardBorderClass} text-xs font-semibold cursor-pointer`}
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
