import React, { useEffect, useState } from 'react';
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
  Truck,
  X,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { BrandLogoStrip } from '../components/BrandLogo';
import {
  EligiblePlansSection,
  ProductReviewsSection,
} from '../components/ProductPlansAndReviews';
import { getLocalizedProductAlt, getProductMedia } from '../lib/productMedia';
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
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error' | 'info';
    message: string;
    retryAction?: 'add_to_cart' | 'order_now';
  } | null>(null);
  const [orderingNow, setOrderingNow] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setSelectedId(resolveInitialVariantId(productId));
    setSelectedServicePlanId('');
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
              <span>Retired Offer · Unavailable for New Orders</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {isStandardV5
                  ? 'Starlink Standard V5 is No Longer Available'
                  : 'Starlink Mini Bangladesh Residential (৳9,500) is No Longer Available'}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {isStandardV5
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
              {!isStandardV5 && (
                <a
                  href={hrefFor('/kits/starlink-mini-kit')}
                  onClick={(e) => handleLinkClick(e, '/kits/starlink-mini-kit')}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400 text-sm font-semibold text-white transition-colors"
                >
                  <span>View Starlink Mini Global (৳21,500)</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </section>
        </main>

        <Footer />
      </div>
    );
  }

  const handleSelectVariant = (variant: CentralProductPrice) => {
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
          pricing.products['starlink-standard-4x-bd-residential'],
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
  const isStandard4xGlobal = activeProduct.id === 'starlink-standard-4x';
  const isAvailable =
    activeProduct.active !== false && !activeProduct.retired && activeProduct.stock > 0;

  const isBn = language === 'bn';
  const formatDisplayBdt = (amount: number) => (isBn ? formatBdtBn(amount) : formatBdt(amount));

  const compatiblePlans = getEligiblePlansForProduct(activeProduct.id).map(
    toOptionalServicePlanOption
  );
  const selectedOptionalPlan =
    compatiblePlans.find((p) => p.id === selectedServicePlanId) || null;
  const servicePlanChargeBdt = selectedOptionalPlan ? selectedOptionalPlan.monthlyFeeBdt : 0;

  const activeMediaRecord = getProductMedia(activeProduct.id);
  const galleryPhotos = activeMediaRecord?.gallery || [];
  const activeGalleryPhoto =
    galleryPhotos[activePhotoIndex] || activeMediaRecord?.primaryPhoto || null;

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
    if (!isAvailable) {
      setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
      return;
    }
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
      setAddingToCart(false);
    }
  };

  const handleOrderNowAction = async () => {
    if (!isAvailable) {
      setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
      return;
    }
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
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
      <SiteHeader
        sectionLabel={displayTitle}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-14 space-y-10"
      >
        {/* Breadcrumb */}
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
          <span className="text-slate-100 font-semibold break-words" aria-current="page">
            {displayTitle}
          </span>
        </nav>

        {/* Mobile Product Title Above Gallery */}
        <div className="lg:hidden space-y-1.5 scroll-mt-24">
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
            {displayTitle}
          </h1>
          <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
            {getOptionLabel(activeProduct)}
          </p>
        </div>

        {/* Main Above-the-Fold Grid: Gallery (Left) + Buying Panel (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Clean Dark-Compatible Hardware Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <ProductImageFrame
              productId={activeProduct.id}
              media={activeMediaRecord}
              photo={activeGalleryPhoto}
              productName={activeProduct.name}
              sku={activeProduct.sku || activeMediaRecord?.sku}
              awaitingApprovedPhoto={
                activeProduct.awaitingApprovedPhoto || activeMediaRecord?.awaitingApprovedPhoto
              }
              lang={language}
              variantImage={activeGalleryPhoto?.fallbackSrc || activeProduct.image}
              alt={getLocalizedProductAlt(
                activeGalleryPhoto,
                language,
                activeProduct.imageAlt || activeProduct.name
              )}
              aspectClass="aspect-square"
              paddingClass="p-3 sm:p-4"
              eager
              className="border-slate-700/80 shadow-xl shadow-black/40"
            />

            {galleryPhotos.length > 1 && (
              <div
                role="tablist"
                aria-label="Product gallery views"
                className="grid grid-cols-3 gap-2.5"
              >
                {galleryPhotos.map((slide, idx) => {
                  const selected = idx === activePhotoIndex;
                  const slideAlt = getLocalizedProductAlt(slide, language, activeProduct.name);
                  return (
                    <button
                      key={`${slide.id}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-label={`View image ${idx + 1}: ${slideAlt}`}
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`rounded-lg overflow-hidden border transition-colors cursor-pointer bg-[#070b12] ${
                        selected
                          ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                          : 'border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <ProductImageFrame
                        photo={slide}
                        lang={language}
                        variantImage={slide.fallbackSrc}
                        alt={slideAlt}
                        aspectClass="aspect-square"
                        paddingClass="p-1.5"
                        className="border-0 rounded-none"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Compact View Rental Offer Link for Standard 4X */}
            {family === 'standard-4x' && rentalProduct && (
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Prefer Starlink Standard 4X Rental in Bangladesh?
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {formatBdt(rentalProduct.price)} one-time activation fee · Choose Residential Lite or Residential
                  </div>
                </div>
                <a
                  href={hrefFor('/rental')}
                  onClick={(e) => handleLinkClick(e, '/rental')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
                >
                  <span>Rent Now</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          {/* Right: Focused Buying Panel */}
          <div className="lg:col-span-6 space-y-5 min-w-0">
            {/* Desktop Product Title */}
            <div className="hidden lg:block space-y-1.5 scroll-mt-24">
              <p
                data-testid="detail-variant-label"
                className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300"
              >
                {getOptionLabel(activeProduct)}
              </p>
              <h1 className="text-3xl xl:text-4xl font-bold text-white tracking-tight leading-tight">
                {displayTitle}
              </h1>
            </div>

            {/* Purchase Variant Selector (Standard 4X Global vs Standard 4X Bangladesh) */}
            {familyVariants.length > 1 && (
              <div className="space-y-2.5">
                <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
                  Purchase Variant
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {familyVariants.map((variant) => {
                    const selected = variant.id === activeProduct.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        data-testid={`variant-option-${variant.id}`}
                        aria-pressed={selected}
                        onClick={() => handleSelectVariant(variant)}
                        className={`text-left rounded-xl border p-4 min-h-[44px] transition-colors cursor-pointer space-y-1.5 ${
                          selected
                            ? 'border-cyan-400 bg-[#0e1726] ring-1 ring-cyan-400/50'
                            : 'border-slate-800 bg-[#0b0f17] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <span className="block text-sm font-bold text-white leading-snug">
                              {variant.name}
                            </span>
                            <span className="block text-[11px] font-mono text-cyan-300">
                              {getOptionLabel(variant)}
                            </span>
                          </div>
                          {selected && (
                            <CheckCircle2
                              className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-lg font-bold font-mono tabular-nums text-cyan-300">
                            {formatBdt(variant.price)}
                          </span>
                          {variant.referencePrice && variant.referencePrice > variant.price && (
                            <span className="text-xs font-mono line-through text-slate-500 tabular-nums">
                              {formatBdt(variant.referencePrice)}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price & Separate Service Fee Block */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2.5">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span
                  data-testid="detail-sale-price"
                  className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white"
                >
                  {formatDisplayBdt(activeProduct.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-cyan-300 uppercase">
                  {isRental
                    ? isBn
                      ? 'এককালীন অ্যাক্টিভেশন ফি'
                      : 'One-time activation fee'
                    : isBn
                    ? 'কিটের এককালীন দাম (BDT)'
                    : 'One-time kit price (BDT)'}
                </span>
                {activeProduct.referencePrice &&
                  activeProduct.referencePrice > activeProduct.price && (
                    <span className="text-sm font-mono text-slate-400">
                      <span className="line-through tabular-nums">
                        {formatDisplayBdt(activeProduct.referencePrice)}
                      </span>
                    </span>
                  )}
              </div>

              {currency !== 'BDT' && (
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  ≈ {formatPrice(activeProduct.price)} ({currency} estimate · charged in BDT in
                  Bangladesh)
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-200 pt-1 leading-relaxed">
                {isStandard4xGlobal
                  ? isBn
                    ? 'অনুমোদিত Starlink Roam গন্তব্যে ব্যবহারের জন্য। প্রযোজ্য প্ল্যান: Roam — ৩০ দিন (৳১২,০০০/মাস), নতুন Roam Unlimited (৳২৫,০০০/মাস), Local Priority ও Global Priority — মাসিক প্ল্যান ফি কিটের এককালীন দাম থেকে সম্পূর্ণ আলাদা।'
                    : 'Travel option for destinations where Starlink Roam is supported. Eligible plans include Roam — 30 Days (৳12,000/month), new Roam Unlimited (৳25,000/month), Local Priority, and Global Priority — monthly plan fees are billed separately from the one-time kit price.'
                  : isRental
                  ? isBn
                    ? 'এককালীন অ্যাক্টিভেশন ফি। মাসিক প্ল্যান (Residential Lite বা Residential) আলাদাভাবে প্রযোজ্য।'
                    : 'One-time activation fee. Requires choosing Residential Lite or Residential monthly plan (billed separately).'
                  : isBn
                  ? 'এটি হার্ডওয়্যার কিটের এককালীন দাম। আপনি শুধু কিটটি আলাদাভাবে কিনতে পারবেন — মাসিক প্ল্যান ফি সম্পূর্ণ আলাদা।'
                  : 'One-time hardware kit price. You can purchase this kit by itself — recurring monthly plan fees are billed separately.'}
              </p>

              {/* Separate line item preview clearly distinguishing One-time kit price vs Monthly plan fee */}
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span>
                    {isBn
                      ? `কিটের এককালীন দাম (${activeProduct.name}):`
                      : `One-time kit price (${activeProduct.name}):`}
                  </span>
                  <span className="font-mono font-semibold text-white shrink-0">
                    {formatDisplayBdt(activeProduct.price)}
                  </span>
                </div>
                <div
                  data-testid="detail-service-plan-line"
                  className="flex items-center justify-between gap-2 text-slate-300"
                >
                  <span>
                    {isBn ? 'মাসিক প্ল্যান ফি ' : 'Monthly plan fee '}
                    {selectedOptionalPlan
                      ? `(${isBn ? selectedOptionalPlan.nameBn : selectedOptionalPlan.name})`
                      : isBn
                      ? '(নির্বাচিত নয় — শুধু কিট)'
                      : '(None selected — kit only)'}
                    :
                  </span>
                  <span className="font-mono font-semibold text-cyan-300 shrink-0">
                    {selectedOptionalPlan
                      ? `${formatDisplayBdt(servicePlanChargeBdt)}${isBn ? '/মাস' : '/month'}`
                      : isBn
                      ? '৳০'
                      : '৳0'}
                  </span>
                </div>
              </div>

              {!isRental && (
                <div className="pt-2 border-t border-slate-800/80 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>3-Month Starlink Service Credit Promo:</strong> Eligible on qualifying
                    purchase-kit orders paid in advance via Bangla QR (excludes Rental and Cash on
                    Delivery).
                  </span>
                </div>
              )}
            </div>

            {/* Optional Service Plan Add-On for Purchase Kits (Empty by Default) */}
            {!isRental && compatiblePlans.length > 0 && (
              <div
                data-testid="optional-service-plan-addon"
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label
                      htmlFor="detail-optional-plan-select"
                      className="block text-xs sm:text-sm font-bold text-white"
                    >
                      {isBn
                        ? 'প্রযোজ্য মাসিক প্ল্যান যোগ করুন (ঐচ্ছিক)'
                        : 'Add an eligible monthly plan (optional)'}
                    </label>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isBn
                        ? 'খালি রাখলে শুধু এককালীন দামে হার্ডওয়্যার কিট অর্ডার হবে (মাসিক প্ল্যান ফি ৳০)।'
                        : 'Leave empty to purchase the hardware kit by itself with ৳0 monthly plan fee added.'}
                    </p>
                  </div>
                  {selectedServicePlanId && (
                    <button
                      type="button"
                      data-testid="clear-optional-service-plan"
                      onClick={() => setSelectedServicePlanId('')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 hover:border-slate-500 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isBn ? 'প্ল্যান সরান' : 'Remove plan'}</span>
                    </button>
                  )}
                </div>

                <select
                  id="detail-optional-plan-select"
                  data-testid="detail-optional-plan-select"
                  value={selectedServicePlanId}
                  onChange={(e) => setSelectedServicePlanId(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-xs sm:text-sm text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="">
                    {isBn
                      ? 'শুধু কিট কিনুন — মাসিক প্ল্যান ছাড়া (৳০)'
                      : 'Hardware kit only — no monthly plan (৳0)'}
                  </option>
                  {compatiblePlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {isBn ? plan.nameBn : plan.name}
                      {plan.isNew ? (isBn ? ' [নতুন]' : ' [New]') : ''} —{' '}
                      {formatDisplayBdt(plan.monthlyFeeBdt)}
                      {isBn ? '/মাস' : '/month'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Roaming Eligibility Note for Standard 4X Global */}
            {isStandard4xGlobal && (
              <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-4 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 font-semibold text-cyan-200">
                  <Globe className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>
                    {isBn
                      ? 'রোমিং সামঞ্জস্যতা ও গন্তব্য তথ্য'
                      : 'Roaming Compatibility & Destination Note'}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {isBn ? (
                    <>
                      প্রযোজ্য রোমিং প্ল্যান:{' '}
                      <strong className="text-white">Roam — ৩০ দিন (৳১২,০০০/মাস)</strong> এবং{' '}
                      <strong className="text-white">Roam Unlimited (৳২৫,০০০/মাস — নতুন)</strong>{' '}
                      (মাসিক ফি ৳৪১,৫০০ কিটের দাম থেকে আলাদা)।{' '}
                      <strong className="text-white">
                        মিয়ানমার, থাইল্যান্ড, জাপান, ইরান, রাশিয়া বা ইউক্রেন
                      </strong>
                      -এ ব্যবহার করতে চাইলে অর্ডারের আগে অনুমোদিত কভারেজ যাচাই করে নিন।
                    </>
                  ) : (
                    <>
                      Eligible roaming plans:{' '}
                      <strong className="text-white">Roam — 30 Days (৳12,000/month)</strong> and{' '}
                      <strong className="text-white">Roam Unlimited (৳25,000/month — New)</strong>{' '}
                      (monthly plan fees are separate from the ৳41,500 one-time kit price). Planning
                      to use this kit in{' '}
                      <strong className="text-white">
                        Myanmar, Thailand, Japan, Iran, Russia, or Ukraine
                      </strong>
                      ? Contact DSLink before ordering to confirm approved coverage for your
                      destination.
                    </>
                  )}
                </p>
                <a
                  href="https://wa.me/+8801326370218?text=Hi%20DSLink%2C%20I%20want%20to%20check%20Roam%20destination%20availability%20for%20the%20Starlink%20Standard%204X%20Global%20Kit."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isBn
                      ? 'WhatsApp-এ কভারেজ যাচাই করুন (+880 1326-370218)'
                      : 'Confirm destination on WhatsApp (+880 1326-370218)'}
                  </span>
                </a>
              </div>
            )}

            {/* Primary & Secondary Actions */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  data-testid="detail-buy-now"
                  disabled={orderingNow || addingToCart}
                  onClick={handleOrderNowAction}
                  className="flex-1 min-h-[48px] py-3 px-5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {orderingNow ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span className="font-bengali">{STOREFRONT_MESSAGES_BN.openingCheckout}</span>
                    </>
                  ) : (
                    <>
                      <span>Buy Now</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="detail-add-to-cart"
                  disabled={addingToCart || orderingNow}
                  onClick={handleAddToCartAction}
                  className="min-h-[48px] py-3 px-5 rounded-lg border border-slate-600 bg-[#0b0f17] hover:bg-slate-900 hover:border-cyan-400 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {addingToCart ? (
                    <Loader2
                      className="w-4 h-4 animate-spin text-cyan-300 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShoppingCart className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  )}
                  <span>Add to Cart</span>
                </button>
              </div>

              {feedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium font-bengali flex flex-wrap items-center justify-between gap-2 ${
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
                      className="px-3 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-xs font-bold text-white cursor-pointer transition-colors"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
            </div>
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
          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]" open>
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

      <Footer />
    </div>
  );
};

export default KitDetailPage;
