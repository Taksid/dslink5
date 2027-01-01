import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Globe,
  Loader2,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageGallery } from '../components/ProductImageGallery';
import { BrandLogoStrip } from '../components/BrandLogo';
import {
  EligiblePlansSection,
  ProductReviewsSection,
} from '../components/ProductPlansAndReviews';
import { getProductMedia } from '../lib/productMedia';
import {
  CentralProductPrice,
  GLOBAL_DELIVERY_COPY,
  RENTAL_TERMS_SUMMARY,
  fetchCentralPricing,
  formatBdt,
  formatBdtBn,
  resolveRetiredProductId,
  useCentralPricing,
} from '../lib/pricingConfig';
import {
  EligibleServicePlan,
  getEligiblePlansForProduct,
  isAccessoryProductId,
} from '../lib/servicePlans';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { addItemToCart } from '../lib/cartStore';
import { buildLocalePath } from '../lib/localeRouting';
import { useGeoLanguage } from '../lib/geoLanguage';

interface KitDetailPageProps {
  productId: string;
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

type FamilyKey = 'standard-4x' | 'mini' | 'other';

export interface OptionalServicePlanOption {
  id: string;
  name: string;
  nameBn: string;
  monthlyFeeBdt: number;
  note: string;
  noteBn: string;
  isNew?: boolean;
}

function toOptionalServicePlanOption(plan: EligibleServicePlan): OptionalServicePlanOption {
  return {
    id: plan.id,
    name: plan.nameEn,
    nameBn: plan.nameBn,
    monthlyFeeBdt: plan.monthlyFeeBdt,
    note: plan.descriptionEn,
    noteBn: plan.descriptionBn,
    isNew: plan.isNew,
  };
}

export const COMPATIBLE_OPTIONAL_SERVICE_PLANS: Record<string, OptionalServicePlanOption[]> = {
  'starlink-standard-4x': getEligiblePlansForProduct('starlink-standard-4x').map(
    toOptionalServicePlanOption
  ),
  'starlink-standard-4x-bd-residential': getEligiblePlansForProduct(
    'starlink-standard-4x-bd-residential'
  ).map(toOptionalServicePlanOption),
  'starlink-mini-kit': getEligiblePlansForProduct('starlink-mini-kit').map(
    toOptionalServicePlanOption
  ),
  'starlink-high-performance': getEligiblePlansForProduct('starlink-high-performance').map(
    toOptionalServicePlanOption
  ),
};

function getUrlVariantParam(): string {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('variant') || '').trim().toLowerCase();
}

function detectFamily(productId: string): FamilyKey {
  const key = (productId || '').toLowerCase();
  if (key === 'starlink-standard-4x' || key === 'starlink-standard-4x-bd-residential') {
    return 'standard-4x';
  }
  if (key === 'starlink-mini-kit' || key === 'starlink-mini-bd-residential') {
    return 'mini';
  }
  return 'other';
}

function resolveInitialVariantId(productId: string): string {
  const key = (productId || '').toLowerCase();
  const variantParam = getUrlVariantParam();

  const retired = resolveRetiredProductId(key, variantParam);
  if (retired) {
    return retired;
  }

  if (key === 'starlink-standard-4x-bd-residential') {
    return 'starlink-standard-4x-bd-residential';
  }
  if (key === 'starlink-standard-4x') {
    return variantParam === 'bd-residential' || variantParam === 'residential'
      ? 'starlink-standard-4x-bd-residential'
      : 'starlink-standard-4x';
  }
  if (key === 'starlink-mini-kit') {
    return 'starlink-mini-kit';
  }
  return productId;
}

const STOREFRONT_MESSAGES_BN = {
  addedToCart: 'কার্টে যোগ হয়েছে (Added to cart)',
  addToCartError:
    'সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন। (Could not verify pricing/availability. Please retry.)',
  optionUnavailable: 'এই অপশনটি বর্তমানে উপলভ্য নেই। (This option is currently unavailable.)',
  openingCheckout: 'চেকআউট খোলা হচ্ছে… (Opening checkout…)',
  checkoutError: 'চেকআউট খোলা যায়নি। আবার চেষ্টা করুন। (Could not open checkout. Please retry.)',
} as const;

export const KitDetailPage: React.FC<KitDetailPageProps> = ({
  productId,
  onNavigate,
  onBackToMainSite,
}) => {
  const { pricing, getProduct } = useCentralPricing();
  const { currency, formatPrice } = useGlobalCurrency();
  const { language } = useGeoLanguage();
  const family = detectFamily(productId);
  const [selectedId, setSelectedId] = useState<string>(() => resolveInitialVariantId(productId));
  // Optional service plan is always empty by default for purchase kits
  const [selectedServicePlanId, setSelectedServicePlanId] = useState<string>('');
  const [planDropdownOpen, setPlanDropdownOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error' | 'info';
    message: string;
    retryAction?: 'add_to_cart' | 'order_now';
  } | null>(null);
  const [orderingNow, setOrderingNow] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const actionLockRef = useRef(false);
  const inlineActionsRef = useRef<HTMLDivElement | null>(null);
  const planDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedId(resolveInitialVariantId(productId));
    setSelectedServicePlanId('');
    setPlanDropdownOpen(false);
    setActivePhotoIndex(0);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [productId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      const resolved = resolveInitialVariantId(productId);
      setSelectedId((prev) => (prev !== resolved ? resolved : prev));
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [productId]);

  useEffect(() => {
    setActivePhotoIndex(0);
    setSelectedServicePlanId('');
    setPlanDropdownOpen(false);
  }, [selectedId]);

  // Close custom plan dropdown on outside click or Escape
  useEffect(() => {
    if (!planDropdownOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (planDropdownRef.current && !planDropdownRef.current.contains(e.target as Node)) {
        setPlanDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlanDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [planDropdownOpen]);

  // Show compact sticky purchase bar on mobile ONLY when inline Buy/Cart buttons scroll out of view
  useEffect(() => {
    const el = inlineActionsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedId]);

  // Notify Floating Support widget so it lifts cleanly above the sticky purchase bar on mobile
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (showStickyBar) {
      document.body.dataset.dsPdpStickyBar = 'true';
    } else {
      delete document.body.dataset.dsPdpStickyBar;
    }
    window.dispatchEvent(new Event('dslink:ui-layout-change'));
    return () => {
      delete document.body.dataset.dsPdpStickyBar;
      window.dispatchEvent(new Event('dslink:ui-layout-change'));
    };
  }, [showStickyBar]);

  // Authoritative backend promotional eligibility check — never assume eligibility on the client
  const [serverPromoState, setServerPromoState] = useState<{
    productId: string;
    eligible: boolean;
    reason?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setServerPromoState(null);
    if (!selectedId) return;
    fetch(`/api/storefront/validate-selection?productId=${encodeURIComponent(selectedId)}`, {
      headers: { Accept: 'application/json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.promoEligibility) return;
        setServerPromoState({
          productId: selectedId,
          eligible: Boolean(data.promoEligibility.eligible),
          reason: typeof data.promoEligibility.reason === 'string' ? data.promoEligibility.reason : undefined,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setServerPromoState({ productId: selectedId, eligible: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  // Detect if the visited URL or variant parameter points to a retired offer (never silently substitute!)
  const retiredVariantId = resolveRetiredProductId(selectedId, getUrlVariantParam()) ||
    resolveRetiredProductId(productId, getUrlVariantParam());

  if (retiredVariantId) {
    const isStandardV5 = retiredVariantId === 'starlink-standard-v5';
    const isStd4xBd = retiredVariantId === 'starlink-standard-4x-bd-residential';
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
        <SiteHeader
          sectionLabel="Offer Unavailable"
          onNavigate={onNavigate}
          onBackToMainSite={onBackToMainSite}
        />

        <main
          id="main-content"
          className="flex-1 w-full max-w-[900px] mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8"
        >
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-400"
          >
            <a
              href={hrefFor('/')}
              onClick={(e) => handleLinkClick(e, '/')}
              className="text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              Home
            </a>
            <span aria-hidden="true">/</span>
            <a
              href={hrefFor('/kits')}
              onClick={(e) => handleLinkClick(e, '/kits')}
              className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Starlink Kits</span>
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-slate-100 font-semibold" aria-current="page">
              Offer Unavailable
            </span>
          </nav>

          <section
            data-testid="retired-offer-unavailable"
            className="rounded-2xl border border-amber-400/40 bg-[#0b0f17] p-6 sm:p-10 space-y-6 shadow-2xl"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-amber-400/40 bg-amber-950/40 text-amber-200 text-xs font-mono uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>Removed Offer · Unavailable for New Orders</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {isStd4xBd
                  ? 'Starlink Standard 4X Bangladesh Residential Has Been Removed'
                  : isStandardV5
                  ? 'Starlink Standard V5 is No Longer Available'
                  : 'Starlink Mini Bangladesh Residential (৳9,500) is No Longer Available'}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {isStd4xBd
                  ? 'This Bangladesh-only Starlink Standard 4X listing has been removed from the DSLink catalog. Please view our active Starlink Standard 4X Global or Starlink Mini Global kits.'
                  : isStandardV5
                  ? 'Starlink Standard V5 has been retired from the DSLink catalog and is unavailable for new purchase or rental orders. Existing customer orders and historical invoices remain preserved.'
                  : 'The ৳9,500 Bangladesh-only Starlink Mini offer has been retired and is unavailable for new orders. Existing customer orders and historical invoices remain preserved.'}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={hrefFor('/kits')}
                onClick={(e) => handleLinkClick(e, '/kits')}
                data-testid="retired-back-to-kits"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Back to Active Starlink Kits (/kits)</span>
              </a>
              {isStd4xBd ? (
                <a
                  href={hrefFor('/kits/starlink-standard-4x')}
                  onClick={(e) => handleLinkClick(e, '/kits/starlink-standard-4x')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400 text-sm font-semibold text-white transition-colors"
                >
                  <span>View Starlink Standard 4X Global</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              ) : !isStandardV5 ? (
                <a
                  href={hrefFor('/kits/starlink-mini-kit')}
                  onClick={(e) => handleLinkClick(e, '/kits/starlink-mini-kit')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400 text-sm font-semibold text-white transition-colors"
                >
                  <span>View Starlink Mini Global (৳21,500)</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </section>
        </main>

        <Footer />
      </div>
    );
  }

  const handleSelectVariant = (variant: CentralProductPrice) => {
    if (variant.id === selectedId) return;
    setSelectedId(variant.id);
    if (typeof window !== 'undefined') {
      const targetPath = variant.detailUrl || `/kits/${variant.id}`;
      window.history.replaceState({}, '', hrefFor(targetPath));
    }
    const optionUnavailable = variant.active === false || variant.retired || variant.stock <= 0;
    setFeedback(
      optionUnavailable
        ? { tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable }
        : null
    );
  };

  const activeProduct: CentralProductPrice | undefined =
    pricing.products[selectedId] || getProduct(selectedId);

  // Only show active, non-retired purchase variants in the selector
  const familyVariants: CentralProductPrice[] =
    family === 'standard-4x'
      ? [
          pricing.products['starlink-standard-4x'],
        ].filter((v): v is CentralProductPrice => Boolean(v && v.active && !v.retired))
      : family === 'mini'
      ? [pricing.products['starlink-mini-kit']].filter((v): v is CentralProductPrice =>
          Boolean(v && v.active && !v.retired)
        )
      : [];

  const rentalProduct = pricing.products['starlink-rental-kit'];

  if (!activeProduct) return null;

  const isBdResidential = activeProduct.variantType === 'bd_residential';
  const isRental = activeProduct.category === 'rental';
  const isAccessory = isAccessoryProductId(activeProduct.id);
  const isStandard4xGlobal = activeProduct.id === 'starlink-standard-4x';
  const isPromoEligibleKit = Boolean(
    !isRental &&
      !isAccessory &&
      serverPromoState &&
      serverPromoState.productId === activeProduct.id &&
      serverPromoState.eligible
  );
  const isAvailable =
    activeProduct.active !== false && !activeProduct.retired && activeProduct.stock > 0;

  const hasDiscount = Boolean(
    activeProduct.referencePrice && activeProduct.referencePrice > activeProduct.price
  );
  const discountAmountBdt = hasDiscount
    ? Number(activeProduct.referencePrice) - Number(activeProduct.price)
    : 0;
  const discountPercent =
    hasDiscount && Number(activeProduct.referencePrice) > 0
      ? Math.round((discountAmountBdt / Number(activeProduct.referencePrice)) * 100)
      : 0;

  const isBn = language === 'bn';
  const formatDisplayBdt = (amount: number) => (isBn ? formatBdtBn(amount) : formatBdt(amount));

  const compatiblePlans = getEligiblePlansForProduct(activeProduct.id).map(
    toOptionalServicePlanOption
  );
  const selectedOptionalPlan =
    compatiblePlans.find((p) => p.id === selectedServicePlanId) || null;
  const servicePlanChargeBdt = selectedOptionalPlan ? selectedOptionalPlan.monthlyFeeBdt : 0;
  const estimatedTotalWithPlanBdt = Number(activeProduct.price) + servicePlanChargeBdt;

  const activeMediaRecord = getProductMedia(activeProduct.id);
  const galleryPhotos = activeMediaRecord?.gallery || [];

  const displayTitle = activeProduct.name;

  const getOptionLabel = (variant: CentralProductPrice) => {
    if (variant.id === 'starlink-mini-kit') return 'Global Roaming';
    if (variant.id === 'starlink-standard-4x') return 'Global Roaming — Roam Unlimited';
    if (variant.id === 'starlink-standard-4x-bd-residential') return 'Bangladesh Only';
    if (variant.id === 'starlink-rental-kit') return 'One-time activation fee';
    return variant.variantLabel || variant.name;
  };

  const validateAndSyncCatalogSelection = async (
    targetProduct: CentralProductPrice,
    _retryAction: 'add_to_cart' | 'order_now'
  ): Promise<CentralProductPrice | null> => {
    if (
      targetProduct.retired ||
      targetProduct.active === false ||
      targetProduct.stock <= 0 ||
      resolveRetiredProductId(targetProduct.id)
    ) {
      setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
      return null;
    }
    try {
      const res = await fetch('/api/storefront/validate-selection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          productId: targetProduct.id,
          variantId: targetProduct.id,
          variant:
            targetProduct.variantType === 'bd_residential' ? 'bd-residential' : 'global',
          servicePlanId: selectedOptionalPlan?.id || null,
          quantity: 1,
        }),
      });
      if (res.status === 409) {
        setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
        return null;
      }
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data?.success === false) {
          setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
          return null;
        }
        if (data?.product) {
          if (data.product.active === false || data.product.retired || Number(data.product.stock ?? 1) <= 0) {
            setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
            return null;
          }
          if (Number(data.product.price) !== Number(targetProduct.price)) {
            await fetchCentralPricing(true);
          }
          return {
            ...targetProduct,
            id: data.product.id || targetProduct.id,
            name: data.product.name || targetProduct.name,
            price: Number(data.product.price),
            stock: Number(data.product.stock ?? targetProduct.stock),
            active: data.product.active !== false,
          };
        }
      }
      // Fallback to authoritative local catalog for active non-retired products if edge endpoint is temporarily unreachable
      return targetProduct;
    } catch {
      return targetProduct;
    }
  };

  const handleAddToCartAction = async () => {
    if (actionLockRef.current || addingToCart || orderingNow) return;
    if (!isAvailable) {
      setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
      return;
    }
    actionLockRef.current = true;
    setAddingToCart(true);
    setFeedback(null);
    try {
      const validated = await validateAndSyncCatalogSelection(activeProduct, 'add_to_cart');
      if (!validated) {
        setFeedback(
          (prev) =>
            prev || {
              tone: 'error',
              message: STOREFRONT_MESSAGES_BN.addToCartError,
              retryAction: 'add_to_cart',
            }
        );
        return;
      }
      addItemToCart({
        productId: validated.id,
        name: validated.name,
        category: validated.category,
        image: validated.image,
        quantity: 1,
        addedUnitPriceBdt: validated.price,
        servicePlanId: selectedOptionalPlan?.id,
        servicePlanName: selectedOptionalPlan?.name,
        servicePlanFeeBdt: selectedOptionalPlan?.monthlyFeeBdt,
      });
      setFeedback({ tone: 'success', message: STOREFRONT_MESSAGES_BN.addedToCart });
    } catch {
      setFeedback({
        tone: 'error',
        message: STOREFRONT_MESSAGES_BN.addToCartError,
        retryAction: 'add_to_cart',
      });
    } finally {
      actionLockRef.current = false;
      setAddingToCart(false);
    }
  };

  const handleOrderNowAction = async () => {
    if (actionLockRef.current || orderingNow || addingToCart) return;
    if (!isAvailable) {
      setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
      return;
    }
    actionLockRef.current = true;
    setOrderingNow(true);
    setFeedback({ tone: 'info', message: STOREFRONT_MESSAGES_BN.openingCheckout });
    try {
      const validated = await validateAndSyncCatalogSelection(activeProduct, 'order_now');
      if (!validated) {
        setFeedback((prev) =>
          prev && prev.tone === 'error'
            ? prev
            : {
                tone: 'error',
                message: STOREFRONT_MESSAGES_BN.checkoutError,
                retryAction: 'order_now',
              }
        );
        actionLockRef.current = false;
        setOrderingNow(false);
        return;
      }
      addItemToCart({
        productId: validated.id,
        name: validated.name,
        category: validated.category,
        image: validated.image,
        quantity: 1,
        addedUnitPriceBdt: validated.price,
        servicePlanId: selectedOptionalPlan?.id,
        servicePlanName: selectedOptionalPlan?.name,
        servicePlanFeeBdt: selectedOptionalPlan?.monthlyFeeBdt,
      });
      if (onNavigate) {
        onNavigate('/cart');
      } else {
        window.location.href = hrefFor('/cart');
      }
    } catch {
      setFeedback({
        tone: 'error',
        message: STOREFRONT_MESSAGES_BN.checkoutError,
        retryAction: 'order_now',
      });
      actionLockRef.current = false;
      setOrderingNow(false);
    }
  };

  const specsList =
    family === 'standard-4x'
      ? [
          'Electronic Phased Array Standard 4X (Gen 3) dish with integrated kickstand',
          'Gen 3 Tri-Band Wi-Fi 6 Router with 2× Gigabit RJ45 Ethernet ports',
          'IP67 weather-resistant enclosure rated for heavy rain and coastal environments',
          'Up to 250+ Mbps download throughput depending on plan and local congestion',
        ]
      : family === 'mini'
      ? [
          'Ultra-compact backpack-sized Starlink Mini dish with integrated dual-band Wi-Fi router',
          'Low DC power consumption for portable, travel, and field deployments',
          'IP67 weather-resistant enclosure built for outdoor reliability',
        ]
      : activeMediaRecord?.specsSummary && activeMediaRecord.specsSummary.length > 0
      ? [
          ...activeMediaRecord.specsSummary,
          'Genuine Starlink hardware supplied by Dev Spark Soft Limited (DSLink) with official PDF sales invoice',
        ]
      : [
          'Genuine Starlink hardware supplied by Dev Spark Soft Limited (DSLink)',
          'Server-validated pricing with official PDF sales invoice',
        ];

  const boxContentsList =
    family === 'standard-4x'
      ? [
          'Starlink Standard 4X (Gen 3) Dish with Kickstand',
          'Gen 3 Tri-Band Wi-Fi 6 Router',
          '15m Weatherproof Starlink Cable',
          'AC Power Supply & Power Cable',
        ]
      : family === 'mini'
      ? [
          'Starlink Mini Dish with Integrated Wi-Fi Router',
          'Integrated Kickstand & Pipe Adapter',
          '15m DC Power Cable & Power Supply',
        ]
      : ['Official factory-sealed Starlink hardware & documentation'];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={displayTitle}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-3 sm:px-6 pt-2.5 sm:pt-8 pb-[calc(8.75rem+env(safe-area-inset-bottom,0px))] lg:pb-12 space-y-4 sm:space-y-8 min-w-0"
      >
        {/* Compact Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-slate-400"
        >
          <a
            href={hrefFor('/')}
            onClick={(e) => handleLinkClick(e, '/')}
            className="text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href={hrefFor('/kits')}
            onClick={(e) => handleLinkClick(e, '/kits')}
            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Kits</span>
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-slate-100 font-semibold truncate max-w-[200px] sm:max-w-none" aria-current="page">
            {displayTitle}
          </span>
        </nav>

        {/* Main Above-the-Fold Grid: Gallery (Left) + Buying Panel (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-6 lg:gap-8 items-start">
          {/* Left: Responsive Swipe & Zoom Hardware Gallery (Sticky on Tablet/Desktop) */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3 min-w-0">
            <ProductImageGallery
              productId={activeProduct.id}
              productName={activeProduct.name}
              sku={activeProduct.sku || activeMediaRecord?.sku}
              awaitingApprovedPhoto={
                activeProduct.awaitingApprovedPhoto || activeMediaRecord?.awaitingApprovedPhoto
              }
              media={activeMediaRecord}
              galleryPhotos={galleryPhotos}
              activePhotoIndex={activePhotoIndex}
              onChangeIndex={setActivePhotoIndex}
              fallbackImage={activeProduct.image}
              fallbackAlt={activeProduct.imageAlt || activeProduct.name}
              lang={language}
            />

            {/* Standard 4X Rental Bar — Desktop */}
            {family === 'standard-4x' && rentalProduct && (
              <div
                data-testid="standard-4x-rental-card-desktop"
                className="hidden lg:block rounded-xl border border-amber-500/30 bg-[#0b0f17] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">
                    {isBn ? 'Standard 4X রেন্টাল (অগ্রিম · COD নেই)' : 'Standard 4X Rental (Advance · No COD)'}
                  </div>
                  <a
                    href={hrefFor('/rental')}
                    onClick={(e) => handleLinkClick(e, '/rental')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
                  >
                    <span>{isBn ? 'রেন্টাল' : 'Rent'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-slate-400">{isBn ? 'শিপিং' : 'Shipping'}</div>
                    <div className="font-bold text-white">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.shippingFeeBdt)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{isBn ? 'অ্যাক্টিভেশন' : 'Activation'}</div>
                    <div className="font-bold text-white">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.activationFeeBdt)}</div>
                  </div>
                  <div>
                    <div className="text-amber-200/90">{isBn ? 'মোট অগ্রিম' : 'Advance'}</div>
                    <div className="font-bold text-amber-200">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.totalAdvanceBdt)}</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Compact Buying Panel */}
          <div className="lg:col-span-6 space-y-3 sm:space-y-4 min-w-0">
            {/* Product Title (Single crisp block right below gallery on mobile, top of right column on desktop) */}
            <div className="space-y-0.5 scroll-mt-24">
              <p
                data-testid="detail-variant-label"
                className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.14em] text-cyan-300"
              >
                {getOptionLabel(activeProduct)}
              </p>
              <h1 className="text-lg sm:text-2xl xl:text-3xl font-bold text-white tracking-tight leading-snug">
                {displayTitle}
              </h1>
            </div>

            {/* Upgraded Purchase Variant Selector Cards */}
            {familyVariants.length > 1 && (
              <div className="space-y-1.5">
                <span className="block text-[10px] sm:text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
                  {isBn ? 'ভ্যারিয়েন্ট' : 'Variant'}
                </span>
                <div className="grid grid-cols-2 gap-2 sm:gap-3" role="group" aria-label="Purchase variants">
                  {familyVariants.map((variant) => {
                    const selected = variant.id === activeProduct.id;
                    const vHasDiscount = Boolean(
                      variant.referencePrice && variant.referencePrice > variant.price
                    );
                    const vPct =
                      vHasDiscount && variant.referencePrice
                        ? Math.round(
                            ((variant.referencePrice - variant.price) / variant.referencePrice) *
                              100
                          )
                        : 0;
                    const isBdOnlyVar = variant.id === 'starlink-standard-4x-bd-residential';
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        data-testid={`variant-option-${variant.id}`}
                        aria-pressed={selected}
                        onClick={() => handleSelectVariant(variant)}
                        className={`relative text-left rounded-xl border p-2.5 sm:p-3.5 min-h-[44px] transition-all cursor-pointer space-y-1.5 min-w-0 overflow-hidden ${
                          selected
                            ? 'border-cyan-400 bg-gradient-to-b from-cyan-500/12 to-[#0b1220] ring-1 ring-cyan-400/50 shadow-md shadow-cyan-950/30'
                            : 'border-slate-800 bg-[#0b0f17] hover:border-slate-600'
                        }`}
                      >
                        {selected && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 top-0 h-[2px] bg-cyan-400"
                          />
                        )}
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <span className="block text-[11px] sm:text-xs font-bold text-white leading-tight truncate">
                              {isBdOnlyVar
                                ? isBn
                                  ? 'বাংলাদেশ অনলি'
                                  : 'Bangladesh Only'
                                : variant.id === 'starlink-standard-4x'
                                ? isBn
                                  ? 'গ্লোবাল রোমিং'
                                  : 'Global Roaming'
                                : variant.name}
                            </span>
                            <span className="block text-[10px] text-slate-400 truncate mt-0.5">
                              {isBdOnlyVar
                                ? isBn
                                  ? 'ফ্রি ডেলিভারি · ফিক্সড BD'
                                  : 'Fixed BD · Free delivery'
                                : isBn
                                ? 'আন্তর্জাতিক ট্রাভেল সাপোর্ট'
                                : 'International travel'}
                            </span>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                              selected
                                ? 'border-cyan-400 bg-cyan-400 text-[#04131a]'
                                : 'border-slate-600 bg-transparent'
                            }`}
                            aria-hidden="true"
                          >
                            {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 flex-wrap pt-0.5">
                          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-white">
                            {formatDisplayBdt(variant.price)}
                          </span>
                          {vHasDiscount && variant.referencePrice && (
                            <>
                              <span className="text-[10px] font-mono line-through text-slate-500 tabular-nums">
                                {formatDisplayBdt(variant.referencePrice)}
                              </span>
                              <span className="text-[9px] font-mono font-semibold text-emerald-300 bg-emerald-500/15 px-1 py-0.5 rounded tabular-nums">
                                -{vPct}%
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Price Card — Hardware Price Clearly Separated from Monthly Service Fee */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-3.5 sm:p-5 space-y-2.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span
                  data-testid="detail-sale-price"
                  className="text-2xl sm:text-4xl font-bold font-mono tabular-nums text-white leading-none"
                >
                  {formatDisplayBdt(activeProduct.price)}
                </span>
                {hasDiscount && activeProduct.referencePrice && (
                  <>
                    <span className="text-xs sm:text-sm font-mono text-slate-500 line-through tabular-nums">
                      {formatDisplayBdt(activeProduct.referencePrice)}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] sm:text-[11px] font-mono font-semibold text-emerald-300 tabular-nums">
                      -{discountPercent}% · Save {formatDisplayBdt(discountAmountBdt)}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-400">
                <span className="font-mono uppercase text-cyan-300 font-semibold">
                  {isRental
                    ? isBn
                      ? 'এককালীন অ্যাক্টিভেশন ফি'
                      : 'One-time activation fee'
                    : isBn
                    ? 'এককালীন হার্ডওয়্যার দাম (BDT)'
                    : 'One-time hardware kit price'}
                </span>
                {currency !== 'BDT' && (
                  <span className="font-mono tabular-nums">
                    ≈ {formatPrice(activeProduct.price)} ({currency})
                  </span>
                )}
              </div>

              {/* Clean Hardware vs Monthly Fee Breakdown */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1 text-[11px] sm:text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span className="truncate">
                    {isBn ? 'হার্ডওয়্যার কিট (এককালীন)' : 'Hardware kit (one-time)'}
                  </span>
                  <span className="font-mono font-semibold text-white tabular-nums shrink-0">
                    {formatDisplayBdt(activeProduct.price)}
                  </span>
                </div>
                <div
                  data-testid="detail-service-plan-line"
                  className="flex items-center justify-between gap-2 text-slate-300"
                >
                  <span className="truncate">
                    {isBn ? 'মাসিক প্ল্যান ' : 'Monthly plan '}
                    {selectedOptionalPlan
                      ? `(${isBn ? selectedOptionalPlan.nameBn : selectedOptionalPlan.name})`
                      : isBn
                      ? '(শুধু কিট)'
                      : '(None — kit only)'}
                  </span>
                  <span className="font-mono font-semibold text-cyan-300 tabular-nums shrink-0">
                    {selectedOptionalPlan
                      ? `${formatDisplayBdt(servicePlanChargeBdt)}${isBn ? '/মাস' : '/mo'}`
                      : isBn
                      ? '৳০'
                      : '৳0'}
                  </span>
                </div>
                {selectedOptionalPlan && (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/60 text-white font-semibold">
                    <span>{isBn ? 'মোট (কিট + ১ম মাস)' : 'Total (kit + 1st month)'}</span>
                    <span className="font-mono text-sm text-cyan-200 tabular-nums shrink-0">
                      {formatDisplayBdt(estimatedTotalWithPlanBdt)}
                    </span>
                  </div>
                )}
              </div>

            </div>

            {/* Compact Promotional Banner */}
            {isPromoEligibleKit && (
              <details
                data-testid="promo-banner-3month"
                className="group rounded-xl border border-emerald-500/30 bg-emerald-950/20 text-[11px] sm:text-xs"
              >
                <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer list-none font-bold text-emerald-300">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Tag className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {isBn ? '৩ মাসের Starlink সার্ভিস ক্রেডিট প্রোমো' : '3-Month Starlink Service Credit Promo'}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
                </summary>
                <div className="px-3.5 pb-2.5 pt-1 border-t border-emerald-500/20 text-slate-300 space-y-0.5">
                  <div>
                    {isBn
                      ? 'Bangla QR-এ অগ্রিম পেমেন্টকৃত যোগ্য কিট অর্ডারে প্রযোজ্য।'
                      : 'Eligible on advance purchase-kit orders paid via Bangla QR.'}
                  </div>
                  <div className="text-amber-200/90 font-medium">
                    {isBn ? 'প্রযোজ্য নয়: Rental ও COD।' : 'Excludes: Rental kits & Cash on Delivery (COD).'}
                  </div>
                </div>
              </details>
            )}

            {/* Flat Monthly Plan Dropdown */}
            {!isRental && compatiblePlans.length > 0 && (
              <div
                ref={planDropdownRef}
                data-testid="optional-service-plan-addon"
                className="space-y-1.5 relative"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-semibold">
                    {isBn ? 'মাসিক প্ল্যান (ঐচ্ছিক)' : 'Monthly Plan (Optional)'}
                  </span>
                  {selectedServicePlanId && (
                    <button
                      type="button"
                      data-testid="clear-optional-service-plan"
                      onClick={() => {
                        setSelectedServicePlanId('');
                        setPlanDropdownOpen(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                      <span>{isBn ? 'সরান' : 'Clear'}</span>
                    </button>
                  )}
                </div>

                {/* Custom Compact Dropdown Trigger */}
                <button
                  type="button"
                  id="detail-optional-plan-select"
                  data-testid="detail-optional-plan-select"
                  aria-haspopup="listbox"
                  aria-expanded={planDropdownOpen}
                  onClick={() => setPlanDropdownOpen((prev) => !prev)}
                  className={`w-full min-h-[44px] rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer bg-[#04070c] ${
                    planDropdownOpen
                      ? 'border-cyan-400 ring-1 ring-cyan-400/40'
                      : 'border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-white truncate">
                      {selectedOptionalPlan
                        ? `${isBn ? selectedOptionalPlan.nameBn : selectedOptionalPlan.name}`
                        : isBn
                        ? 'শুধু হার্ডওয়্যার কিট (মাসিক প্ল্যান ছাড়া)'
                        : 'Hardware kit only — no monthly plan'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-mono font-semibold text-cyan-300 tabular-nums">
                      {selectedOptionalPlan
                        ? `${formatDisplayBdt(selectedOptionalPlan.monthlyFeeBdt)}${isBn ? '/মাস' : '/mo'}`
                        : isBn
                        ? '৳০'
                        : '৳0'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        planDropdownOpen ? 'rotate-180 text-cyan-300' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                {/* Dropdown Options List */}
                {planDropdownOpen && (
                  <div
                    role="listbox"
                    aria-label={isBn ? 'মাসিক প্ল্যান তালিকা' : 'Eligible monthly plans'}
                    className="rounded-lg border border-slate-700 bg-[#070b12] overflow-hidden divide-y divide-slate-800/80 shadow-xl"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={!selectedServicePlanId}
                      onClick={() => {
                        setSelectedServicePlanId('');
                        setPlanDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        !selectedServicePlanId
                          ? 'bg-cyan-500/10 text-white'
                          : 'hover:bg-slate-900 text-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            !selectedServicePlanId
                              ? 'border-cyan-400 bg-cyan-400 text-[#04131a]'
                              : 'border-slate-600'
                          }`}
                          aria-hidden="true"
                        >
                          {!selectedServicePlanId && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span className="text-xs font-semibold truncate">
                          {isBn ? 'শুধু কিট কিনুন (কোনো প্ল্যান নয়)' : 'Hardware kit only (default)'}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-300 tabular-nums shrink-0">
                        {isBn ? '৳০' : '৳0'}
                      </span>
                    </button>

                    {compatiblePlans.map((plan) => {
                      const isSelected = plan.id === selectedServicePlanId;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setSelectedServicePlanId(plan.id);
                            setPlanDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-cyan-500/10 text-white'
                              : 'hover:bg-slate-900 text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 flex items-start gap-2">
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                isSelected
                                  ? 'border-cyan-400 bg-cyan-400 text-[#04131a]'
                                  : 'border-slate-600'
                              }`}
                              aria-hidden="true"
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                                <span>{isBn ? plan.nameBn : plan.name}</span>
                                {plan.isNew && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-[#04131a] text-[9px] font-bold uppercase">
                                    {isBn ? 'নতুন' : 'New'}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                                {isBn ? plan.noteBn : plan.note}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-semibold text-cyan-300 tabular-nums shrink-0 pt-0.5">
                            {formatDisplayBdt(plan.monthlyFeeBdt)}
                            <span className="text-[10px] text-slate-400 font-normal">
                              {isBn ? '/মাস' : '/mo'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Primary & Secondary Checkout Actions (Observed for Sticky Bar) */}
            <div ref={inlineActionsRef} className="space-y-2.5">
              <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-2 sm:gap-3">
                <button
                  type="button"
                  data-testid="detail-add-to-cart"
                  disabled={addingToCart || orderingNow}
                  onClick={handleAddToCartAction}
                  className="min-h-[46px] py-2.5 px-4 rounded-lg border border-slate-600 bg-[#0b0f17] hover:bg-slate-900 hover:border-cyan-400 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {addingToCart ? (
                    <Loader2
                      className="w-4 h-4 animate-spin text-cyan-300 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShoppingCart className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isBn ? 'কার্টে যোগ করুন' : 'Add to Cart'}</span>
                </button>
                <button
                  type="button"
                  data-testid="detail-buy-now"
                  disabled={orderingNow || addingToCart}
                  onClick={handleOrderNowAction}
                  className="min-h-[46px] py-2.5 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {orderingNow ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span className="truncate">{isBn ? 'খোলা হচ্ছে…' : 'Opening…'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isBn ? 'এখনই কিনুন' : 'Buy Now'}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              {feedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium font-bengali flex flex-wrap items-center justify-between gap-2 ${
                    feedback.tone === 'success'
                      ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                      : feedback.tone === 'error'
                      ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                      : 'border-cyan-500/40 bg-cyan-950/40 text-cyan-200'
                  }`}
                >
                  <span>{feedback.message}</span>
                  {feedback.retryAction && (
                    <button
                      type="button"
                      data-testid="detail-retry-validation"
                      onClick={() => {
                        if (feedback.retryAction === 'order_now') {
                          handleOrderNowAction();
                        } else {
                          handleAddToCartAction();
                        }
                      }}
                      className="px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-xs font-bold text-white cursor-pointer transition-colors"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Standard 4X Rental Section — Mobile */}
            {family === 'standard-4x' && rentalProduct && (
              <div
                data-testid="standard-4x-rental-card-mobile"
                className="lg:hidden rounded-xl border border-amber-500/30 bg-[#0b0f17] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {isBn ? 'Standard 4X রেন্টাল (COD নেই)' : 'Standard 4X Rental (No COD)'}
                  </span>
                  <a
                    href={hrefFor('/rental')}
                    onClick={(e) => handleLinkClick(e, '/rental')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 whitespace-nowrap"
                  >
                    <span>{isBn ? 'রেন্টাল' : 'Rent Now'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[10px] font-mono tabular-nums">
                  <div>
                    <div className="text-slate-400">{isBn ? 'শিপিং' : 'Shipping'}</div>
                    <div className="font-bold text-white text-xs">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.shippingFeeBdt)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{isBn ? 'অ্যাক্টিভেশন' : 'Activation'}</div>
                    <div className="font-bold text-white text-xs">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.activationFeeBdt)}</div>
                  </div>
                  <div>
                    <div className="text-amber-200/90">{isBn ? 'মোট অগ্রিম' : 'Advance'}</div>
                    <div className="font-bold text-amber-200 text-xs">{formatDisplayBdt(RENTAL_TERMS_SUMMARY.totalAdvanceBdt)}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Collapsible Roaming Compatibility Note */}
            {isStandard4xGlobal && (
              <details className="group rounded-xl border border-slate-800 bg-[#0b0f17] text-[11px] sm:text-xs">
                <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer list-none font-semibold text-cyan-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
                    <span>{isBn ? 'রোমিং প্ল্যান ও গন্তব্য তথ্য' : 'Roaming Plans & Coverage Info'}</span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
                </summary>
                <div className="px-3.5 pb-3 pt-1.5 border-t border-slate-800/80 text-slate-300 space-y-1.5 leading-relaxed">
                  <p>
                    {isBn
                      ? 'প্রযোজ্য প্ল্যান: Roam — ৩০ দিন (৳১২,০০০/মাস) ও Roam Unlimited (৳২৫,০০০/মাস)। মিয়ানমার, থাইল্যান্ড, জাপান, ইরান, রাশিয়া বা ইউক্রেনে ব্যবহারের আগে কভারেজ যাচাই করুন।'
                      : 'Compatible plans: Roam — 30 Days (৳12,000/mo) & Roam Unlimited (৳25,000/mo). Confirm coverage before using in Myanmar, Thailand, Japan, Iran, Russia, or Ukraine.'}
                  </p>
                  <a
                    href="https://wa.me/+8801326370218?text=Hi%20DSLink%2C%20I%20want%20to%20check%20Roam%20destination%20availability%20for%20the%20Starlink%20Standard%204X%20Global%20Kit."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isBn ? 'WhatsApp যাচাই (+880 1326-370218)' : 'Check on WhatsApp (+880 1326-370218)'}</span>
                  </a>
                </div>
              </details>
            )}
          </div>
        </div>

        {/* Eligible Plans Section (Kit-Specific Plans Only, Separate One-Time vs Monthly Pricing) */}
        <EligiblePlansSection
          productId={activeProduct.id}
          productName={activeProduct.name}
          kitPriceBdt={activeProduct.price}
          isRental={isRental}
          language={language}
          selectedPlanId={!isRental ? selectedServicePlanId : undefined}
          onSelectPlan={!isRental && compatiblePlans.length > 0 ? setSelectedServicePlanId : undefined}
          onNavigate={onNavigate}
        />

        {/* Product Reviews Section */}
        <ProductReviewsSection productId={activeProduct.id} language={language} />

        {/* Secondary Details in Clean Expandable Sections Below the Fold */}
        <section
          aria-label="Product specifications and policies"
          className="space-y-3 pt-4 border-t border-slate-800/80"
        >
          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
            <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
              <span>Specifications</span>
              <ChevronDown
                className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 pb-5 pt-1 border-t border-slate-800/70">
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                {specsList.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>

          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
            <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
              <span>Box Contents</span>
              <ChevronDown
                className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 pb-5 pt-1 border-t border-slate-800/70">
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                {boxContentsList.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check
                      className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>

          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
            <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
              <span className="inline-flex items-center gap-2">
                <Truck className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                <span>Delivery &amp; Payment Options</span>
              </span>
              <ChevronDown
                className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 pb-5 pt-2 border-t border-slate-800/70 space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                {isBdResidential
                  ? 'Bangladesh Only variant: FREE delivery across all 64 districts of Bangladesh. Cash on Delivery (COD), Bangla QR, NPSB Bank transfer, and Card payments are supported.'
                  : isRental
                  ? RENTAL_TERMS_SUMMARY.en.join(' · ')
                  : 'FREE delivery & COD across Bangladesh. Worldwide shipping available (prepaid card payment; no international COD).'}
              </p>
              <div className="space-y-2 pt-1">
                <BrandLogoStrip
                  brands={
                    isBdResidential || isRental
                      ? ['steadfast', 'pathao']
                      : ['steadfast', 'pathao', 'dhl', 'fedex']
                  }
                  size="xs"
                  surface="dark"
                  showLabels
                  ariaLabel="Active Delivery Partners"
                />
                <BrandLogoStrip
                  brands={
                    isRental
                      ? ['bkash', 'nagad', 'rocket', 'upay']
                      : ['bkash', 'nagad', 'rocket', 'upay', 'visa', 'mastercard', 'amex']
                  }
                  genericMethods={[
                    ...(!isRental ? [{ id: 'cod' as const, label: 'COD (BD)' }] : []),
                    { id: 'bangla-qr' as const, label: 'Bangla QR' },
                    { id: 'bank-transfer' as const, label: 'NPSB Bank' },
                  ]}
                  size="xs"
                  surface="dark"
                  ariaLabel="Active Payment Methods"
                />
              </div>
              <p>
                Manual Bangla QR and NPSB bank transfers are verified by Dev Spark Soft Limited
                finance before marking payment confirmed.
              </p>
            </div>
          </details>

          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
            <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                <span>Warranty</span>
              </span>
              <ChevronDown
                className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 pb-5 pt-2 border-t border-slate-800/70 space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                24-Month DSLink store replacement warranty operated by Dev Spark Soft Limited
                (inspection-based replacement; separate from SpaceX manufacturer warranty).
              </p>
              <a
                href={hrefFor('/warranty')}
                onClick={(e) => handleLinkClick(e, '/warranty')}
                className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-semibold"
              >
                <span>Read full warranty terms</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </details>

          {!isBdResidential && !isRental && (
            <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
              <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
                <span className="inline-flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                  <span>Roaming &amp; International Usage Details</span>
                </span>
                <ChevronDown
                  className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-5 pt-2 border-t border-slate-800/70 space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>{GLOBAL_DELIVERY_COPY.disclaimerEn}</p>
                <p>
                  {language === 'bn' ? activeProduct.descriptionBn : activeProduct.description}
                </p>
              </div>
            </details>
          )}
        </section>
      </main>

      {/* Mobile Sticky Purchase Bar (only shown on <lg viewports when inline Buy/Cart buttons scroll out of view) */}
      {showStickyBar && (
        <div
          data-testid="pdp-sticky-purchase-bar"
          className="lg:hidden inset-x-0 fixed bottom-[calc(52px+env(safe-area-inset-bottom,0px))] z-30 border-t border-slate-700/90 bg-[#0b0f17]/95 backdrop-blur-md px-3 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-sm font-bold font-mono tabular-nums text-white leading-tight truncate">
                {formatDisplayBdt(activeProduct.price)}
              </div>
              <div className="text-[10px] font-mono text-cyan-300 truncate leading-tight">
                {selectedOptionalPlan
                  ? `+ ${formatDisplayBdt(servicePlanChargeBdt)}${isBn ? '/মাস' : '/mo'}`
                  : isBn
                  ? 'শুধু কিট'
                  : 'Kit only'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={addingToCart || orderingNow}
                onClick={handleAddToCartAction}
                aria-label={isBn ? 'কার্টে যোগ করুন' : 'Add to Cart'}
                className="min-h-[40px] px-2.5 rounded-lg border border-slate-600 bg-[#04070c] hover:border-cyan-400 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {addingToCart ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                )}
                <span className="hidden min-[360px]:inline">{isBn ? 'কার্ট' : 'Cart'}</span>
              </button>
              <button
                type="button"
                disabled={orderingNow || addingToCart}
                onClick={handleOrderNowAction}
                className="min-h-[40px] px-3.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                {orderingNow ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <span>{isBn ? 'কিনুন' : 'Buy Now'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default KitDetailPage;
