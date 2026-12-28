import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ShoppingCart,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { FullFrameArtworkHero } from '../components/ResponsiveMarketingImage';
import {
  CORE_FEATURED_VARIANT_IDS,
  GLOBAL_DELIVERY_COPY,
  formatBdt,
  useCentralPricing,
} from '../lib/pricingConfig';
import {
  KITS_HERO_JPG,
  KITS_HERO_WEBP_SRCSET,
} from '../lib/productMedia';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { addItemToCart } from '../lib/cartStore';
import { buildLocalePath } from '../lib/localeRouting';
import { useGeoLanguage } from '../lib/geoLanguage';

interface KitsCatalogPageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

const OTHER_PRODUCT_IDS = [
  'starlink-high-performance',
  'router-mini',
  'router-3',
  'ethernet-adapter',
  'cable-15m',
  'cable-30m',
] as const;

export const KitsCatalogPage: React.FC<KitsCatalogPageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { pricing } = useCentralPricing();
  const { currency, formatPrice } = useGlobalCurrency();
  const { language, t3 } = useGeoLanguage();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'kits' | 'rental' | 'accessories'>('all');

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [retryProductId, setRetryProductId] = useState<string | null>(null);
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const handleAdd = async (productId: string, goToCheckout = false) => {
    if (addingProductId) return;
    const product = pricing.products[productId];
    if (!product || product.active === false || product.retired || product.stock <= 0) {
      setRetryProductId(null);
      setCartNotice('এই অপশনটি বর্তমানে উপলভ্য নেই।');
      return;
    }

    // Standard 4X Rental opens the dedicated /rental flow (৳4,200 activation + ৳2,800 shipping = ৳7,000 advance)
    if (product.category === 'rental' || product.id === 'starlink-rental-kit') {
      const rentalTarget = '/rental';
      if (onNavigate) {
        onNavigate(rentalTarget);
      } else {
        window.location.href = hrefFor(rentalTarget);
      }
      return;
    }

    setAddingProductId(productId);
    try {
      const res = await fetch('/api/storefront/validate-selection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          variantId: product.id,
          variant: product.variantType === 'bd_residential' ? 'bd-residential' : 'global',
          quantity: 1,
        }),
      });
      if (res.status === 409) {
        setRetryProductId(null);
        setCartNotice('এই অপশনটি বর্তমানে উপলভ্য নেই।');
        return;
      }
      if (!res.ok) {
        setRetryProductId(productId);
        setCartNotice('সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
        return;
      }
      const data = await res.json();
      const verified = data?.product || product;
      addItemToCart({
        productId: verified.id || product.id,
        name: verified.name || product.name,
        category: product.category,
        image: product.image,
        quantity: 1,
        addedUnitPriceBdt: Number(verified.price || product.price),
      });
      setRetryProductId(null);
      setAddedId(productId);
      setCartNotice('কার্টে যোগ হয়েছে');
      setTimeout(() => setAddedId((prev) => (prev === productId ? null : prev)), 2000);

      if (goToCheckout) {
        if (onNavigate) {
          onNavigate('/cart');
        } else {
          window.location.href = hrefFor('/cart');
        }
      }
    } catch {
      setRetryProductId(productId);
      setCartNotice('কার্টে যোগ করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setAddingProductId(null);
    }
  };

  const featuredProducts = CORE_FEATURED_VARIANT_IDS.map((id) => pricing.products[id]).filter(
    (p): p is NonNullable<typeof p> => Boolean(p && p.active && !p.retired)
  );
  const otherProducts = OTHER_PRODUCT_IDS.map((id) => pricing.products[id]).filter(
    (p): p is NonNullable<typeof p> => Boolean(p && p.active && !p.retired)
  );

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel="Starlink Kits Catalog"
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-6 py-3 sm:py-10 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 space-y-5 sm:space-y-12 min-w-0"
      >
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-300"
        >
          <a
            href={hrefFor('/')}
            onClick={(e) => handleLinkClick(e, '/')}
            className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-white font-semibold" aria-current="page">
            Starlink Kits
          </span>
        </nav>

        {/* Compact /kits Hero Banner */}
        <FullFrameArtworkHero
          testId="kits-hero-section"
          imgSrc={KITS_HERO_JPG}
          webpSrcSet={KITS_HERO_WEBP_SRCSET}
          sizes="(max-width: 1240px) 100vw, 1240px"
          alt="DEVSPARK LINK (DSLink) Starlink Kits — Standard 4X Global, Standard 4X Bangladesh, Starlink Mini Global, and Standard 4X Rental"
          width={1671}
          height={941}
          layoutMode="integrated-dock"
          heading={t3(
            'Starlink Kits — বাংলাদেশ ও গ্লোবাল',
            'Starlink Kits — Standard 4X, Mini & Rental',
            'Starlink Kits — Mini, Standard 4X & Rental'
          )}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="#featured-starlink-variants"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold transition-colors"
              >
                <span>Browse Kits</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={hrefFor('/rental')}
                onClick={(e) => handleLinkClick(e, '/rental')}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-600 bg-[#0b0f17] hover:border-cyan-400 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <span>Rental · ৳7,000 Advance</span>
              </a>
            </div>
          }
        />

        {/* Category Filter Tabs & Cart Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter catalog categories"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-[#0b0f17] p-1 border border-slate-800"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'kits', label: 'Starlink Kits' },
                { id: 'rental', label: 'Rental' },
                { id: 'accessories', label: 'Accessories' },
              ] as const
            ).map((tab) => {
              const selected = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-cyan-400 text-[#04131a] font-bold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <a
            href={hrefFor('/cart')}
            onClick={(e) => handleLinkClick(e, '/cart')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400 text-xs font-semibold text-cyan-200 transition-colors"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Cart &amp; Checkout</span>
          </a>
        </div>

        {/* Core Active Featured Variants */}
        {(activeCategory === 'all' || activeCategory === 'kits' || activeCategory === 'rental') && (
        <section aria-labelledby="featured-starlink-variants" className="space-y-4">
          <h2
            id="featured-starlink-variants"
            className="text-lg sm:text-xl font-bold text-white"
          >
            {activeCategory === 'rental' ? 'Starlink Rental' : 'Starlink Kits & Rental'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {featuredProducts
              .filter((p) => {
                const isR = p.category === 'rental' || p.id === 'starlink-rental-kit';
                if (activeCategory === 'rental') return isR;
                if (activeCategory === 'kits') return !isR;
                return true;
              })
              .map((product, index) => {
              const isRental = product.category === 'rental' || product.id === 'starlink-rental-kit';
              const isBdRes = product.variantType === 'bd_residential';
              const detailPath = isRental
                ? '/rental'
                : product.detailUrl || `/kits/${product.id}`;

              return (
                <article
                  key={product.id}
                  data-testid={`catalog-card-${product.id}`}
                  className="rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 transition-colors overflow-hidden flex flex-col h-full min-w-0"
                >
                  <a
                    href={hrefFor(detailPath)}
                    onClick={(e) => handleLinkClick(e, detailPath)}
                    className="block p-3 pb-0"
                  >
                    <ProductImageFrame
                      productId={product.id}
                      productName={product.name}
                      sku={product.sku}
                      awaitingApprovedPhoto={product.awaitingApprovedPhoto}
                      lang={language}
                      variantImage={product.image}
                      alt={product.imageAlt || product.name}
                      aspectClass="aspect-square"
                      paddingClass="p-2"
                      eager={index < 2}
                    />
                  </a>

                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col gap-2 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span
                        data-testid={`catalog-label-${product.id}`}
                        className={`font-semibold uppercase tracking-wider ${
                          isRental
                            ? 'text-amber-300'
                            : isBdRes
                            ? 'text-emerald-300'
                            : 'text-cyan-300'
                        }`}
                      >
                        {product.variantLabel || product.category}
                      </span>
                      <span className="text-slate-400">
                        {isRental ? 'No COD' : product.codEligible ? 'BD COD' : 'Global'}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white leading-snug break-words">
                      <a
                        href={hrefFor(detailPath)}
                        onClick={(e) => handleLinkClick(e, detailPath)}
                        className="hover:text-cyan-300 transition-colors"
                      >
                        {product.name}
                      </a>
                    </h3>

                    <div className="space-y-0.5">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span
                          data-testid={`catalog-price-${product.id}`}
                          className="text-xl font-bold font-mono tabular-nums text-white"
                        >
                          {formatBdt(product.price)}
                        </span>
                        {product.referencePrice && product.referencePrice > product.price && (
                          <>
                            <span className="text-xs font-mono text-slate-500 line-through tabular-nums">
                              {formatBdt(product.referencePrice)}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] font-mono font-semibold text-emerald-300 tabular-nums">
                              -{Math.round(((product.referencePrice - product.price) / product.referencePrice) * 100)}%
                            </span>
                          </>
                        )}
                      </div>
                      {currency !== 'BDT' && (
                        <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                          ≈ {formatPrice(product.price)} ({currency})
                        </div>
                      )}
                      {isRental && (
                        <div className="text-[11px] text-amber-300 font-mono">
                          + ৳2,800 shipping = ৳7,000 advance
                        </div>
                      )}
                    </div>

                    <div className="mt-auto pt-4 border-t border-slate-800 flex flex-col gap-2">
                      {isRental ? (
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={hrefFor('/rental')}
                            onClick={(e) => handleLinkClick(e, '/rental')}
                            data-testid={`rent-now-${product.id}`}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold transition-colors text-center"
                          >
                            <span>Rent Now</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </a>
                          <a
                            href={hrefFor('/rental')}
                            onClick={(e) => handleLinkClick(e, '/rental')}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400 text-xs sm:text-sm font-semibold text-white transition-colors text-center"
                          >
                            <span>View Details</span>
                          </a>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              data-testid={`buy-now-${product.id}`}
                              onClick={() => handleAdd(product.id, true)}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold transition-colors cursor-pointer text-center"
                            >
                              <span>Buy Now</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              data-testid={`add-to-cart-${product.id}`}
                              onClick={() => handleAdd(product.id, false)}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-cyan-400/50 bg-cyan-950/30 hover:bg-cyan-900/40 text-cyan-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-center"
                            >
                              {addedId === product.id ? (
                                <>
                                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>Add to Cart</span>
                                </>
                              )}
                            </button>
                          </div>
                          <a
                            href={hrefFor(detailPath)}
                            onClick={(e) => handleLinkClick(e, detailPath)}
                            data-testid={`view-details-${product.id}`}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:bg-slate-800 hover:border-cyan-400 text-xs font-semibold text-slate-200 transition-colors text-center"
                          >
                            <span>View Details</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        )}

        {/* Enterprise Hardware & Official Accessories */}
        {(activeCategory === 'all' || activeCategory === 'accessories') && (
        <section aria-labelledby="enterprise-and-accessories" className="space-y-4">
          <h2
            id="enterprise-and-accessories"
            className="text-lg sm:text-xl font-bold text-white border-b border-slate-800 pb-2.5"
          >
            Enterprise &amp; Accessories
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {otherProducts.map((product) => (
              <article
                key={product.id}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-3.5 flex flex-col justify-between gap-3 hover:border-cyan-400/50 transition-colors"
              >
                <div className="space-y-2.5">
                  <ProductImageFrame
                    productId={product.id}
                    productName={product.name}
                    sku={product.sku}
                    awaitingApprovedPhoto={product.awaitingApprovedPhoto ?? !product.image}
                    lang={language}
                    variantImage={product.image}
                    alt={product.imageAlt || product.name}
                    aspectClass="aspect-[4/3]"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="text-[10px] font-mono uppercase text-cyan-300">
                      {product.variantLabel || product.category}
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug break-words">
                      <a
                        href={hrefFor(`/kits/${product.id}`)}
                        onClick={(e) => handleLinkClick(e, `/kits/${product.id}`)}
                        className="hover:text-cyan-300"
                      >
                        {product.name}
                      </a>
                    </h3>
                    <div className="text-base font-mono font-bold tabular-nums text-white">
                      {formatBdt(product.price)}
                    </div>
                  </div>
                </div>
                <div className="flex items-stretch gap-2 pt-2.5 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleAdd(product.id, false)}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold cursor-pointer transition-colors"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{addedId === product.id ? 'Added' : 'Add to Cart'}</span>
                  </button>
                  <a
                    href={hrefFor(`/kits/${product.id}`)}
                    onClick={(e) => handleLinkClick(e, `/kits/${product.id}`)}
                    className="min-h-[42px] inline-flex items-center justify-center px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 text-xs font-semibold text-white transition-colors"
                  >
                    Details
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
        )}

        {/* Collapsible Delivery, Warranty & Billing Info */}
        <details className="group rounded-xl border border-slate-800 bg-[#0b0f17]">
          <summary className="flex items-center justify-between gap-2 px-4 py-3.5 cursor-pointer list-none text-xs sm:text-sm font-bold text-white">
            <span>Delivery, COD &amp; 24-Month Warranty Info</span>
            <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180 shrink-0" aria-hidden="true" />
          </summary>
          <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300 leading-relaxed">
            <div>
              <div className="font-semibold text-white mb-1">Bangladesh Delivery &amp; COD</div>
              <p>{GLOBAL_DELIVERY_COPY.codEligibleNoteEn}</p>
            </div>
            <div>
              <div className="font-semibold text-white mb-1">Worldwide Shipping</div>
              <p>{GLOBAL_DELIVERY_COPY.disclaimerEn}</p>
            </div>
            <div>
              <div className="font-semibold text-white mb-1">24-Month Store Warranty &amp; Support</div>
              <p>
                Operated by Dev Spark Soft Limited. Monthly service plans are billed separately. Support: +880 1326-370218.
              </p>
            </div>
          </div>
        </details>
        {cartNotice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] md:bottom-5 left-3 right-14 sm:left-auto sm:right-5 z-50 rounded-xl border border-cyan-400/50 bg-[#0b0f17] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-cyan-100 shadow-2xl font-bengali flex items-center justify-between gap-3"
          >
            <span>{cartNotice}</span>
            {retryProductId && (
              <button
                type="button"
                onClick={() => handleAdd(retryProductId)}
                className="px-2.5 py-1 rounded bg-cyan-400 text-[#04131a] text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default KitsCatalogPage;
