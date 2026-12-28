import React, { useMemo } from 'react';
import { ArrowRight, Globe, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { StorefrontHeroOverlaySlider } from '../components/ResponsiveMarketingImage';
import { ChristmasOfferBanner } from '../components/ChristmasOfferBanner';
import {
  CORE_FEATURED_VARIANT_IDS,
  CentralProductPrice,
  formatBdt,
  formatBdtBn,
  useCentralPricing,
} from '../lib/pricingConfig';
import { buildLocalePath } from '../lib/localeRouting';
import { useGeoLanguage } from '../lib/geoLanguage';

interface StorefrontHomePageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

const SECONDARY_CATALOG_ORDER = [
  'starlink-high-performance',
  'router-mini',
  'router-3',
  'ethernet-adapter',
  'cable-15m',
  'cable-30m',
] as const;

/**
 * Focused, production-styled DSLink Storefront Homepage (/).
 * - Displays the Starlink Kits section immediately below the header and menu.
 * - Shows all existing active products in compact 3-column rows on both mobile and desktop.
 * - Places the full hero banner / slider cleanly below the products section.
 */
export const StorefrontHomePage: React.FC<StorefrontHomePageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { pricing } = useCentralPricing();
  const { language } = useGeoLanguage();
  const isBn = language === 'bn';

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  // Show ALL active, non-retired products in deterministic storefront order
  const allActiveProducts = useMemo<CentralProductPrice[]>(() => {
    const orderedIds = [...CORE_FEATURED_VARIANT_IDS, ...SECONDARY_CATALOG_ORDER];
    const seen = new Set<string>();
    const list: CentralProductPrice[] = [];

    for (const id of orderedIds) {
      const item = pricing.products[id];
      if (item && item.active !== false && !item.retired) {
        seen.add(item.id);
        list.push(item);
      }
    }

    for (const item of Object.values(pricing.products)) {
      if (item && item.active !== false && !item.retired && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    }

    return list;
  }, [pricing.products]);

  const quickLinks = [
    { label: isBn ? 'রেন্টাল' : 'Rental', path: '/rental', icon: RefreshCw },
    { label: isBn ? 'রোমিং' : 'Roaming', path: '/roaming-packages', icon: Globe },
    { label: isBn ? 'ডেলিভারি' : 'Delivery', path: '/worldwide-delivery', icon: Truck },
    { label: isBn ? 'ওয়ারেন্টি' : 'Warranty', path: '/warranty', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader onNavigate={onNavigate} onBackToMainSite={onBackToMainSite} />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1240px] mx-auto px-3 sm:px-6 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:py-8 space-y-6 sm:space-y-12"
      >
        {/* Hero Cover / Slider directly below Header & Menu */}
        <section
          aria-label={isBn ? 'ফিচার্ড ব্যানার' : 'Featured Banners'}
          data-testid="home-hero-slider-section"
        >
          <StorefrontHeroOverlaySlider onNavigate={onNavigate} />
        </section>

        {/* Christmas Special Offer 2026 — FREE Starlink Standard 4X Kit */}
        <ChristmasOfferBanner onNavigate={onNavigate} />

        {/* Starlink Kits Section completely after the Hero section */}
        <section
          aria-labelledby="home-products-heading"
          data-testid="home-starlink-kits-section"
          className="space-y-3 sm:space-y-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h1
              id="home-products-heading"
              className="text-lg sm:text-2xl font-bold text-white tracking-tight"
            >
              Starlink Kits
            </h1>
            <a
              href={hrefFor('/kits')}
              onClick={(e) => handleLinkClick(e, '/kits')}
              className="inline-flex items-center gap-1 min-h-[36px] text-xs sm:text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors shrink-0 whitespace-nowrap"
            >
              <span>{isBn ? 'সব কিট দেখুন' : 'All kits'}</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
            </a>
          </div>

          {/* Clean 2-column mobile / 3-column desktop grid */}
          <div
            data-testid="home-products-grid"
            className="grid grid-cols-2 sm:grid-cols-3 items-stretch gap-2.5 sm:gap-4 lg:gap-5"
          >
            {allActiveProducts.map((product, index) => {
              const isRental =
                product.category === 'rental' || product.id === 'starlink-rental-kit';
              const detailPath = isRental
                ? '/rental'
                : product.detailUrl || `/kits/${product.id}`;
              const displayName = product.name;
              const formattedPrice = isBn
                ? formatBdtBn(product.price)
                : formatBdt(product.price);

              return (
                <article
                  key={product.id}
                  data-testid={`home-product-card-${product.id}`}
                  className="min-w-0 rounded-lg sm:rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 transition-colors overflow-hidden flex flex-col"
                >
                  <a
                    href={hrefFor(detailPath)}
                    onClick={(e) => handleLinkClick(e, detailPath)}
                    className="group flex flex-col h-full min-w-0 p-1.5 sm:p-3 gap-1.5 sm:gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <ProductImageFrame
                      productId={product.id}
                      productName={displayName}
                      sku={product.sku}
                      awaitingApprovedPhoto={product.awaitingApprovedPhoto}
                      lang={language}
                      variantImage={product.image}
                      alt={product.imageAlt || displayName}
                      aspectClass="aspect-square"
                      paddingClass="p-1 sm:p-2"
                      sizes="(max-width: 640px) 30vw, (max-width: 1024px) 30vw, 360px"
                      compact
                      eager={index < 3}
                      className="rounded-md sm:rounded-lg"
                    />

                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-1 px-0.5">
                      <h2 className="text-[11px] min-[390px]:text-xs sm:text-sm lg:text-base font-semibold text-white group-hover:text-cyan-300 transition-colors leading-snug line-clamp-2 break-words">
                        {displayName}
                      </h2>

                      <div className="pt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span
                          data-testid={`home-product-price-${product.id}`}
                          className="text-xs min-[390px]:text-sm sm:text-base lg:text-lg font-bold font-mono tabular-nums text-cyan-300"
                        >
                          {formattedPrice}
                        </span>
                        {isRental && (
                          <span className="text-[9px] sm:text-[11px] font-mono text-amber-300 leading-none">
                            {isBn ? 'এককালীন ফি' : 'One-time fee'}
                          </span>
                        )}
                      </div>
                    </div>
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        {/* Compact Service Links: Rental, Roaming, Delivery, Warranty */}
        <section
          aria-label="Key DSLink services"
          className="border-t border-slate-800/80 pt-5 sm:pt-8"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.path}
                  href={hrefFor(item.path)}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className="group rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 p-3 sm:p-4 flex flex-col gap-2 min-w-0 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-cyan-400/10 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                        {item.label}
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-300 transition-colors shrink-0" aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default StorefrontHomePage;
