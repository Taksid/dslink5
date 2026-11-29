import React, { useEffect, useState } from 'react';
import {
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
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { getLocalizedProductAlt, getProductMedia } from '../lib/productMedia';
import {
  CentralProductPrice,
  GLOBAL_DELIVERY_COPY,
  RENTAL_TERMS_SUMMARY,
  fetchCentralPricing,
  formatBdt,
  useCentralPricing,
} from '../lib/pricingConfig';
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
  const variantParam =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('variant') || '').toLowerCase()
      : '';

  if (key === 'starlink-standard-4x-bd-residential') {
    return 'starlink-standard-4x-bd-residential';
  }
  if (key === 'starlink-standard-4x') {
    return variantParam === 'bd-residential' || variantParam === 'residential'
      ? 'starlink-standard-4x-bd-residential'
      : 'starlink-standard-4x';
  }
  if (key === 'starlink-mini-bd-residential') {
    return 'starlink-mini-bd-residential';
  }
  if (key === 'starlink-mini-kit') {
    return variantParam === 'bd-residential' || variantParam === 'residential'
      ? 'starlink-mini-bd-residential'
      : 'starlink-mini-kit';
  }
  return productId;
}

const STOREFRONT_MESSAGES_BN = {
  addedToCart: 'কার্টে যোগ হয়েছে (Added to cart)',
  addToCartError: 'সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন। (Could not verify pricing/availability. Please retry.)',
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
  }, [selectedId]);

  const handleSelectVariant = (variant: CentralProductPrice) => {
    setSelectedId(variant.id);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (variant.variantType === 'bd_residential' || variant.id.endsWith('-bd-residential')) {
        url.searchParams.set('variant', 'bd-residential');
      } else {
        url.searchParams.delete('variant');
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    const optionUnavailable = variant.active === false || variant.stock <= 0;
    setFeedback(
      optionUnavailable
        ? { tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable }
        : null
    );
  };

  const activeProduct: CentralProductPrice | undefined =
    pricing.products[selectedId] || getProduct(selectedId) || pricing.products['starlink-standard-4x'];

  // Standard 4X displays USA Kit · Roam Unlimited first, then Bangladesh Residential Kit
  const familyVariants: CentralProductPrice[] =
    family === 'standard-4x'
      ? [
          pricing.products['starlink-standard-4x'],
          pricing.products['starlink-standard-4x-bd-residential'],
        ].filter(Boolean)
      : family === 'mini'
      ? [
          pricing.products['starlink-mini-kit'],
          pricing.products['starlink-mini-bd-residential'],
        ].filter(Boolean)
      : [];

  const rentalProduct = pricing.products['starlink-rental-kit'];

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  if (!activeProduct) return null;

  const isBdResidential = activeProduct.variantType === 'bd_residential';
  const isRental = activeProduct.category === 'rental';
  const isUsaRoamStandard4x = activeProduct.id === 'starlink-standard-4x';
  const isAvailable = activeProduct.active !== false && activeProduct.stock > 0;

  const activeMediaRecord = getProductMedia(activeProduct.id);
  const galleryPhotos = activeMediaRecord?.gallery || [];
  const activeGalleryPhoto = galleryPhotos[activePhotoIndex] || activeMediaRecord?.primaryPhoto || null;

  const displayTitle =
    family === 'standard-4x'
      ? 'Starlink Standard 4X'
      : family === 'mini'
      ? 'Starlink Mini'
      : activeProduct.name;

  const getOptionLabel = (variant: CentralProductPrice) => {
    if (variant.id === 'starlink-standard-4x') return 'USA Kit · Roam Unlimited';
    if (variant.id === 'starlink-standard-4x-bd-residential') return 'Bangladesh Residential Kit';
    return variant.variantLabel || variant.name;
  };

  const validateAndSyncCatalogSelection = async (
    targetProduct: CentralProductPrice,
    retryAction: 'add_to_cart' | 'order_now'
  ): Promise<CentralProductPrice | null> => {
    try {
      const res = await fetch('/api/storefront/validate-selection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          productId: targetProduct.id,
          variantId: targetProduct.id,
          variant:
            targetProduct.variantType === 'bd_residential' ? 'bd-residential' : 'global',
          quantity: 1,
        }),
      });
      if (res.status === 409) {
        setFeedback({ tone: 'error', message: STOREFRONT_MESSAGES_BN.optionUnavailable });
        return null;
      }
      if (res.ok) {
        const data = await res.json();
        if (data?.product) {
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
      setFeedback({
        tone: 'error',
        message: STOREFRONT_MESSAGES_BN.addToCartError,
        retryAction,
      });
      return null;
    } catch {
      setFeedback({
        tone: 'error',
        message: STOREFRONT_MESSAGES_BN.addToCartError,
        retryAction,
      });
      return null;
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
        setFeedback((prev) =>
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

        {/* Mobile Product Title Above Gallery (prevents sticky header overlap and keeps buying flow clear) */}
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

            {/* Compact View Rental Offer Link for Eligible Standard 4X */}
            {family === 'standard-4x' && rentalProduct && (
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Prefer Standard 4X Rental in Bangladesh?
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {formatBdt(rentalProduct.price)} one-time fee · Fixed Residential plan only
                  </div>
                </div>
                <a
                  href={hrefFor('/rental')}
                  onClick={(e) => handleLinkClick(e, '/rental')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
                >
                  <span>View Rental Offer</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          {/* Right: Focused Buying Panel */}
          <div className="lg:col-span-6 space-y-5 min-w-0">
            {/* Desktop Product Title */}
            <div className="hidden lg:block space-y-1.5 scroll-mt-24">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                {getOptionLabel(activeProduct)}
              </p>
              <h1 className="text-3xl xl:text-4xl font-bold text-white tracking-tight leading-tight">
                {displayTitle}
              </h1>
            </div>

            {/* Purchase Option Selector */}
            {familyVariants.length > 1 && (
              <div className="space-y-2.5">
                <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
                  Purchase Option
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {familyVariants.map((variant) => {
                    const selected = variant.id === activeProduct.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectVariant(variant)}
                        className={`text-left rounded-xl border p-4 min-h-[44px] transition-colors cursor-pointer space-y-1.5 ${
                          selected
                            ? 'border-cyan-400 bg-[#0e1726] ring-1 ring-cyan-400/50'
                            : 'border-slate-800 bg-[#0b0f17] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-white leading-snug">
                            {getOptionLabel(variant)}
                          </span>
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

            {/* Price & Subscription Note Block */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span
                  data-testid="detail-sale-price"
                  className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white"
                >
                  {formatBdt(activeProduct.price)}
                </span>
                <span className="text-xs font-mono font-semibold text-cyan-300 uppercase">
                  {isRental ? 'BDT one-time' : 'BDT'}
                </span>
                {activeProduct.referencePrice &&
                  activeProduct.referencePrice > activeProduct.price && (
                    <span className="text-sm font-mono text-slate-400">
                      <span className="line-through tabular-nums">
                        {formatBdt(activeProduct.referencePrice)}
                      </span>
                    </span>
                  )}
              </div>

              {currency !== 'BDT' && (
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  ≈ {formatPrice(activeProduct.price)} ({currency} estimate · charged in BDT in Bangladesh)
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-200 pt-1 leading-relaxed">
                {isUsaRoamStandard4x
                  ? 'Roam Unlimited subscription is required and billed separately.'
                  : isRental
                  ? 'One-time rental fee. Monthly Starlink subscription is billed separately.'
                  : 'Hardware kit price. Monthly Starlink subscription is billed separately.'}
              </p>

              {!isRental && (
                <div className="pt-2 border-t border-slate-800/80 text-xs text-emerald-300 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>3-Month Starlink Service Credit Promo:</strong> Eligible on qualifying purchase-kit orders paid in advance via Bangla QR (excludes Rental and Cash on Delivery).
                  </span>
                </div>
              )}
            </div>

            {/* Single Roaming Eligibility Note Placed Near the USA Kit · Roam Unlimited Option */}
            {isUsaRoamStandard4x && (
              <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-4 space-y-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 font-semibold text-cyan-200">
                  <Globe className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>Roaming Eligibility Note</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Planning to use this kit in{' '}
                  <strong className="text-white">
                    Myanmar, Thailand, Japan, Iran, Russia, or Ukraine
                  </strong>
                  ? Contact DSLink before ordering so we can verify coverage and local roaming rules
                  for your exact destination.
                </p>
                <a
                  href="https://wa.me/+8801326370218?text=Hi%20DSLink%2C%20I%20want%20to%20check%20Roam%20Unlimited%20destination%20availability%20for%20the%20Starlink%20Standard%204X%20USA%20Kit."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Confirm destination on WhatsApp (+880 1326-370218)</span>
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
                      <span>Order Now</span>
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
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-300 shrink-0" aria-hidden="true" />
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

        {/* Secondary Details in Clean Expandable Sections Below the Fold */}
        <section aria-label="Product specifications and policies" className="space-y-3 pt-4 border-t border-slate-800/80">
          <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]" open>
            <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none font-bold text-sm sm:text-base text-white">
              <span>Specifications</span>
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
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
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="px-5 pb-5 pt-1 border-t border-slate-800/70">
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                {boxContentsList.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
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
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="px-5 pb-5 pt-2 border-t border-slate-800/70 space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                {isBdResidential
                  ? 'Bangladesh Residential variant: FREE delivery across all 64 districts of Bangladesh via Steadfast / Pathao Courier. Cash on Delivery (COD), Bangla QR, NPSB City Bank transfer, and Card payments are supported.'
                  : isRental
                  ? RENTAL_TERMS_SUMMARY.en.join(' · ')
                  : 'FREE delivery & COD across Bangladesh (Steadfast / Pathao). Worldwide shipping via DHL Express / FedEx (prepaid USD card payment; no international COD).'}
              </p>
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
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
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
                <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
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
