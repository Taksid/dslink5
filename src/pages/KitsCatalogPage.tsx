import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Globe,
  Info,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import {
  CORE_FEATURED_VARIANT_IDS,
  GLOBAL_DELIVERY_COPY,
  RENTAL_TERMS_SUMMARY,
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

  const handleAdd = async (productId: string, goToCheckout = false) => {
    const product = pricing.products[productId];
    if (!product || product.active === false || product.retired || product.stock <= 0) {
      setRetryProductId(null);
      setCartNotice('এই অপশনটি বর্তমানে উপলভ্য নেই।');
      return;
    }

    // Standard 4X Rental opens the dedicated /rental flow with ৳3,000 activation fee and required plan choice
    if (product.category === 'rental' || product.id === 'starlink-rental-kit') {
      const rentalTarget = '/rental';
      if (onNavigate) {
        onNavigate(rentalTarget);
      } else {
        window.location.href = hrefFor(rentalTarget);
      }
      return;
    }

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
    }
  };

  const featuredProducts = CORE_FEATURED_VARIANT_IDS.map((id) => pricing.products[id]).filter(
    (p): p is NonNullable<typeof p> => Boolean(p && p.active && !p.retired)
  );
  const otherProducts = OTHER_PRODUCT_IDS.map((id) => pricing.products[id]).filter(
    (p): p is NonNullable<typeof p> => Boolean(p && p.active && !p.retired)
  );

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
      <SiteHeader
        sectionLabel="Starlink Kits Catalog"
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12"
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

        {/* Main Hero with Assigned /kits Artwork + Separate Heading & CTA */}
        <section
          data-testid="kits-hero-section"
          className="space-y-6 border-b border-slate-800 pb-8"
        >
          <div className="w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#05080f] shadow-2xl">
            <picture>
              <source
                type="image/webp"
                srcSet={KITS_HERO_WEBP_SRCSET}
                sizes="(max-width: 1240px) 100vw, 1240px"
              />
              <img
                src={KITS_HERO_JPG}
                alt="DEVSPARK LINK (DSLink) Starlink Kits — Standard 4X Global, Standard 4X Bangladesh, Starlink Mini Global, and Standard 4X Rental"
                width={1671}
                height={941}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="w-full h-auto aspect-[1671/941] object-contain block"
              />
            </picture>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3 max-w-3xl">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                DEVSPARK LINK (DSLINK) · OFFICIAL SERVER-VALIDATED CATALOG
              </p>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight">
                {t3(
                  'বাংলাদেশে Starlink কিট — Mini Global, Standard 4X ও রেন্টাল',
                  'Starlink Kits in Bangladesh — Standard 4X, Starlink Mini & Rental',
                  'Starlink Kits — Mini Global, Standard 4X & Bangladesh Rental'
                )}
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Shop Starlink Mini Global, Starlink Standard 4X Global, Starlink Standard 4X
                Bangladesh, and Starlink Standard 4X Rental. Service plans are optional for hardware
                purchases and billed separately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="#featured-starlink-variants"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold transition-colors"
              >
                <span>Browse Active Kits</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={hrefFor('/rental')}
                onClick={(e) => handleLinkClick(e, '/rental')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-600 bg-[#0b0f17] hover:bg-slate-800 hover:border-cyan-400 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <span>Explore Rental (৳3,000)</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1 text-xs sm:text-sm">
            <div className="rounded-xl border border-slate-700/80 bg-[#0b0f17] p-4 space-y-1.5">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Global Roaming
              </div>
              <p className="text-slate-200 leading-relaxed">
                <strong className="text-white">Starlink Mini Global</strong> at{' '}
                <strong className="text-white">৳21,500</strong>. Ultra-portable dish with built-in
                Wi-Fi.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-[#0b0f17] p-4 space-y-1.5">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Global Roaming — Roam Unlimited
              </div>
              <p className="text-slate-200 leading-relaxed">
                <strong className="text-white">Starlink Standard 4X Global</strong> at{' '}
                <strong className="text-white">৳41,500</strong>. Travel option for destinations
                where Starlink Roam is supported.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-[#0b0f17] p-4 space-y-1.5">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Bangladesh Only
              </div>
              <p className="text-slate-200 leading-relaxed">
                <strong className="text-white">Starlink Standard 4X Bangladesh</strong> at{' '}
                <strong className="text-white">৳26,000</strong>. FREE delivery &amp; COD across
                Bangladesh.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700/80 bg-[#0b0f17] p-4 space-y-1.5">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-300">
                One-time activation fee
              </div>
              <p className="text-slate-200 leading-relaxed">
                <strong className="text-white">Starlink Standard 4X Rental</strong> at{' '}
                <strong className="text-white">৳3,000</strong>. Available in Bangladesh with
                Residential Lite or Residential monthly plan.
              </p>
            </div>
          </div>
        </section>

        {/* Core 4 Active Featured Variants */}
        <section aria-labelledby="featured-starlink-variants" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="featured-starlink-variants"
                className="text-xl sm:text-2xl font-bold text-white"
              >
                Active Starlink Kits &amp; Bangladesh Rental
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Purchase any active kit by itself, or add an optional service plan. Standard 4X
                Rental opens the dedicated Bangladesh rental flow.
              </p>
            </div>
            <a
              href={hrefFor('/cart')}
              onClick={(e) => handleLinkClick(e, '/cart')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-cyan-400/50 bg-cyan-400/10 hover:bg-cyan-400/20 text-xs sm:text-sm font-semibold text-cyan-100 transition-colors"
            >
              <ShoppingCart className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>View Cart &amp; Checkout</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {featuredProducts.map((product, index) => {
              const isRental = product.category === 'rental' || product.id === 'starlink-rental-kit';
              const isBdRes = product.variantType === 'bd_residential';
              const detailPath = isRental
                ? '/rental'
                : product.detailUrl || `/kits/${product.id}`;
              const cardCopy =
                language === 'bn'
                  ? product.cardSummaryBn || product.descriptionBn
                  : product.cardSummary || product.description;

              return (
                <article
                  key={product.id}
                  data-testid={`catalog-card-${product.id}`}
                  className="rounded-xl border border-slate-700/80 bg-[#0b0f17] hover:border-cyan-400/50 transition-colors overflow-hidden flex flex-col h-full min-w-0"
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

                  <div className="p-5 flex-1 flex flex-col gap-3 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        data-testid={`catalog-label-${product.id}`}
                        className={`text-xs font-mono font-semibold tracking-wider px-2.5 py-0.5 rounded border ${
                          isRental
                            ? 'border-amber-400/50 text-amber-200 bg-amber-950/40'
                            : isBdRes
                            ? 'border-emerald-400/50 text-emerald-200 bg-emerald-950/40'
                            : 'border-cyan-400/50 text-cyan-200 bg-cyan-950/40'
                        }`}
                      >
                        {product.variantLabel || product.category}
                      </span>
                      <span className="text-[11px] font-mono text-slate-300">
                        {isRental
                          ? 'Available in Bangladesh'
                          : product.codEligible
                          ? 'Available · BD COD'
                          : 'Available'}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-white leading-snug break-words">
                      <a
                        href={hrefFor(detailPath)}
                        onClick={(e) => handleLinkClick(e, detailPath)}
                        className="hover:text-cyan-300 hover:underline underline-offset-4 transition-colors"
                      >
                        {product.name}
                      </a>
                    </h3>

                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span
                          data-testid={`catalog-price-${product.id}`}
                          className="text-2xl font-bold font-mono tabular-nums text-white"
                        >
                          {formatBdt(product.price)}
                        </span>
                        <span className="text-xs font-mono text-cyan-300">
                          {isRental ? 'One-time activation fee' : 'Kit price'}
                        </span>
                        {product.referencePrice && product.referencePrice > product.price && (
                          <span className="text-xs font-mono text-slate-400">
                            <span className="line-through tabular-nums">
                              {formatBdt(product.referencePrice)}
                            </span>
                          </span>
                        )}
                      </div>
                      {currency !== 'BDT' && (
                        <div className="text-xs font-mono text-slate-300 tabular-nums">
                          ≈ {formatPrice(product.price)} ({currency})
                        </div>
                      )}
                      <div className="text-xs text-slate-300">
                        {isRental
                          ? 'Monthly plan required (Residential Lite or Residential)'
                          : product.id === 'starlink-standard-4x'
                          ? 'Compatible plan: Roam Unlimited (optional · billed separately)'
                          : 'Service plan optional · recurring monthly fees billed separately'}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed break-words">
                      {cardCopy}
                    </p>

                    {isRental && (
                      <ul className="space-y-1.5 pt-2 border-t border-slate-800 text-xs text-slate-200">
                        {RENTAL_TERMS_SUMMARY.en.slice(1, 4).map((term) => (
                          <li key={term} className="flex items-start gap-1.5">
                            <Check
                              className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{term}</span>
                          </li>
                        ))}
                      </ul>
                    )}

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

        {/* Worldwide Shipping vs Activation & Roaming Clarification */}
        <section className="rounded-xl border border-slate-700/70 bg-[#0b0f17] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs sm:text-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-white">
              <Truck className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Bangladesh Delivery &amp; COD</span>
            </div>
            <p className="text-slate-200 leading-relaxed">
              {GLOBAL_DELIVERY_COPY.codEligibleNoteEn}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-white">
              <Globe className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>Worldwide Hardware Shipping</span>
            </div>
            <p className="text-slate-200 leading-relaxed">{GLOBAL_DELIVERY_COPY.disclaimerEn}</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>24-Month DSLink Store Warranty</span>
            </div>
            <p className="text-slate-200 leading-relaxed">
              Transparent inspection-based replacement support operated by Dev Spark Soft Limited,
              distinct from SpaceX / Starlink manufacturer warranty.
            </p>
          </div>
        </section>

        {/* Enterprise Hardware & Official Accessories */}
        <section aria-labelledby="enterprise-and-accessories" className="space-y-5">
          <div className="border-b border-slate-800 pb-3">
            <h2
              id="enterprise-and-accessories"
              className="text-xl sm:text-2xl font-bold text-white"
            >
              Enterprise Hardware &amp; Official Starlink Accessories
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Flat High Performance terminals, mesh routers, Ethernet adapters, and weatherproof
              cables.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {otherProducts.map((product) => (
              <article
                key={product.id}
                className="rounded-xl border border-slate-700/70 bg-[#0b0f17] p-4 flex flex-col justify-between gap-4 hover:border-cyan-400/50 transition-colors"
              >
                <div className="space-y-3">
                  <ProductImageFrame
                    productId={product.id}
                    productName={product.name}
                    sku={product.sku}
                    awaitingApprovedPhoto={product.awaitingApprovedPhoto ?? !product.image}
                    lang={language}
                    variantImage={product.image}
                    alt={product.imageAlt || product.name}
                    aspectClass="min-h-[168px]"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-mono uppercase text-cyan-300">
                      {product.variantLabel || product.category}
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug break-words">
                      <a
                        href={hrefFor(`/kits/${product.id}`)}
                        onClick={(e) => handleLinkClick(e, `/kits/${product.id}`)}
                        className="hover:text-cyan-300 hover:underline underline-offset-4"
                      >
                        {product.name}
                      </a>
                    </h3>
                    <div className="text-base font-mono font-bold tabular-nums text-white">
                      {formatBdt(product.price)}
                    </div>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed flex-1">
                  {product.description}
                </p>
                <div className="flex flex-col min-[360px]:flex-row items-stretch gap-2 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleAdd(product.id, false)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{addedId === product.id ? 'Added' : 'Add to Cart'}</span>
                  </button>
                  <a
                    href={hrefFor(`/kits/${product.id}`)}
                    onClick={(e) => handleLinkClick(e, `/kits/${product.id}`)}
                    className="min-h-[44px] inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400/60 text-xs sm:text-sm font-semibold text-white transition-colors"
                  >
                    View Details
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="rounded-xl border border-slate-700/70 bg-[#0b0f17] p-4 flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
          <Info className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Monthly Starlink service subscriptions are billed separately from hardware purchase or
            rental activation fees. Contact DSLink Support (+880 1326-370218) for activation
            guidance and monthly bill payment support.
          </p>
        </div>
        {cartNotice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-400/50 bg-[#0b0f17] px-4 py-3 text-sm font-semibold text-cyan-100 shadow-2xl font-bengali flex items-center gap-3"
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
