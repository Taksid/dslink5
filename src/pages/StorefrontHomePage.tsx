import React from 'react';
import { ArrowRight, Globe, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { HeroCoverSlider } from '../components/ResponsiveMarketingImage';
import {
  CORE_FEATURED_VARIANT_IDS,
  formatBdt,
  useCentralPricing,
} from '../lib/pricingConfig';
import { buildLocalePath } from '../lib/localeRouting';
import { useGeoLanguage } from '../lib/geoLanguage';

interface StorefrontHomePageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

/**
 * Focused, production-styled DSLink Storefront Homepage (/).
 * Uses the exact same dark surfaces, typography, header, cyan accents, and footer
 * as the catalog and product pages.
 */
export const StorefrontHomePage: React.FC<StorefrontHomePageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { pricing } = useCentralPricing();
  const { language } = useGeoLanguage();

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const featuredProducts = CORE_FEATURED_VARIANT_IDS.map((id) => pricing.products[id]).filter(
    (p) => Boolean(p && p.active !== false)
  );

  const quickLinks = [
    {
      label: 'Rental',
      desc: 'Fixed-location Bangladesh Residential kit rental',
      path: '/rental',
      icon: RefreshCw,
    },
    {
      label: 'Roaming',
      desc: 'Roam Unlimited & Global Roam travel plans',
      path: '/roaming-packages',
      icon: Globe,
    },
    {
      label: 'Delivery',
      desc: 'Free BD delivery, COD & worldwide DHL/FedEx',
      path: '/worldwide-delivery',
      icon: Truck,
    },
    {
      label: 'Warranty',
      desc: '24-month DSLink store replacement coverage',
      path: '/warranty',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col">
      <SiteHeader onNavigate={onNavigate} onBackToMainSite={onBackToMainSite} />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12"
      >
        {/* Focused Compact Hero */}
        <section
          aria-labelledby="home-hero-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center border-b border-slate-800/80 pb-10"
        >
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-cyan-300">
              DEVSPARK LINK · OFFICIAL STARLINK HARDWARE STORE
            </p>
            <h1
              id="home-hero-heading"
              className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight leading-[1.12]"
            >
              High-Speed Starlink Kits for Bangladesh &amp; Global Travel
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Genuine Starlink Standard 4X, Starlink Mini, and Bangladesh Residential rental kits
              with transparent server-validated pricing and nationwide delivery.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={hrefFor('/kits')}
                onClick={(e) => handleLinkClick(e, '/kits')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors"
              >
                <span>View Starlink Kits</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={hrefFor('/rental')}
                onClick={(e) => handleLinkClick(e, '/rental')}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400/60 hover:bg-slate-900 text-slate-100 font-semibold text-sm transition-colors"
              >
                <span>Explore Rental</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroCoverSlider />
          </div>
        </section>

        {/* Single Focused Product Grid */}
        <section aria-labelledby="home-products-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="home-products-heading"
                className="text-xl sm:text-2xl font-bold text-white tracking-tight"
              >
                Starlink Kits
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Monthly Starlink subscription fees are billed separately from hardware.
              </p>
            </div>
            <a
              href={hrefFor('/kits')}
              onClick={(e) => handleLinkClick(e, '/kits')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              <span>All kits &amp; accessories</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {featuredProducts.map((product, index) => {
              const detailPath = product.detailUrl || `/kits/${product.id}`;
              const isRental = product.category === 'rental';
              return (
                <article
                  key={product.id}
                  className="rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 transition-colors overflow-hidden flex flex-col"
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

                  <div className="p-5 flex-1 flex flex-col gap-3">
                    {product.variantLabel && (
                      <div className="text-xs font-mono font-semibold uppercase tracking-wider text-cyan-300">
                        {product.variantLabel}
                      </div>
                    )}

                    <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                      <a
                        href={hrefFor(detailPath)}
                        onClick={(e) => handleLinkClick(e, detailPath)}
                        className="hover:text-cyan-300 transition-colors"
                      >
                        {product.name}
                      </a>
                    </h3>

                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-2xl font-bold font-mono tabular-nums text-white">
                        {formatBdt(product.price)}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {isRental ? 'BDT one-time' : 'BDT'}
                      </span>
                      {product.referencePrice && product.referencePrice > product.price && (
                        <span className="text-xs font-mono line-through text-slate-500 tabular-nums">
                          {formatBdt(product.referencePrice)}
                        </span>
                      )}
                    </div>

                    <div className="mt-auto pt-3">
                      <a
                        href={hrefFor(detailPath)}
                        onClick={(e) => handleLinkClick(e, detailPath)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold transition-colors"
                      >
                        <span>View Product</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Compact Service Links: Rental, Roaming, Delivery, Warranty */}
        <section aria-label="Key DSLink services" className="border-t border-slate-800/80 pt-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.path}
                  href={hrefFor(item.path)}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className="group rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 p-4 flex items-start gap-3 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors flex items-center gap-1">
                      <span>{item.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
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
