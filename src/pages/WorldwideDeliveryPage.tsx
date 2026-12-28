import React, { useEffect, useState } from 'react';
import {
  Globe,
  Truck,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  Send,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { BrandLogoStrip } from '../components/BrandLogo';
import { FullFrameArtworkHero } from '../components/ResponsiveMarketingImage';
import {
  SHIPPING_COUNTRIES,
  useSelectedShippingCountry,
} from '../lib/shippingConfig';
import {
  WORLDWIDE_DELIVERY_HERO_JPG,
  WORLDWIDE_DELIVERY_HERO_WEBP_SRCSET,
} from '../lib/productMedia';
import { useGlobalCurrency } from '../lib/currencyConfig';
import { formatBdt, useCentralPricing } from '../lib/pricingConfig';
import { addItemToCart } from '../lib/cartStore';

interface WorldwideDeliveryPageProps {
  regionMode?: 'global' | 'bangladesh' | 'myanmar';
  countryCodeProp?: string;
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

const INTERNATIONAL_LANDING_LINKS = [
  { code: 'BD', label: 'Bangladesh (BD)', path: '/starlink-bangladesh' },
  { code: 'IN', label: 'India (IN)', path: '/starlink-india' },
  { code: 'IR', label: 'Iran (IR)', path: '/starlink-iran' },
  { code: 'JO', label: 'Jordan (JO)', path: '/starlink-jordan' },
  { code: 'YE', label: 'Yemen (YE)', path: '/starlink-yemen' },
  { code: 'IL', label: 'Israel (IL)', path: '/starlink-israel' },
  { code: 'RU', label: 'Russia (RU)', path: '/starlink-russia' },
  { code: 'UA', label: 'Ukraine (UA)', path: '/starlink-ukraine' },
  { code: 'GB', label: 'United Kingdom (UK)', path: '/starlink-uk' },
] as const;

export const WorldwideDeliveryPage: React.FC<WorldwideDeliveryPageProps> = ({
  regionMode = 'global',
  countryCodeProp,
  onNavigate,
  onBackToMainSite,
}) => {
  const forcedCountry =
    countryCodeProp ||
    (regionMode === 'bangladesh' ? 'BD' : regionMode === 'myanmar' ? 'MM' : undefined);
  const { countryCode, setCountryCode, countryConfig, shippingFeeBdt, codAvailable, carrierAvailable } =
    useSelectedShippingCountry(forcedCountry);
  const { formatPrice } = useGlobalCurrency();
  const {
    standard4xPrice,
    miniKitPrice,
    standard4xBdResidentialPrice,
    rentalKitPrice,
  } = useCentralPricing();

  // Delivery Inquiry form (for unserved/customs-restricted destinations or custom logistics)
  const [inqName, setInqName] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqCountry, setInqCountry] = useState(countryCode);
  const [inqCity, setInqCity] = useState('');
  const [inqProduct, setInqProduct] = useState('starlink-standard-4x');
  const [inqNotes, setInqNotes] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqResult, setInqResult] = useState<string | null>(null);
  const [inqError, setInqError] = useState<string | null>(null);
  const [addedKey, setAddedKey] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (countryCodeProp) {
      setCountryCode(countryCodeProp);
    } else if (regionMode === 'bangladesh') {
      setCountryCode('BD');
    } else if (regionMode === 'myanmar') {
      setCountryCode('MM');
    }
  }, [regionMode, countryCodeProp]);

  useEffect(() => {
    setInqCountry(countryCode);
  }, [countryCode]);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInqError(null);
    setInqResult(null);
    setInqSubmitting(true);
    try {
      const res = await fetch('/api/shipping/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: inqName,
          phone: inqPhone,
          email: inqEmail,
          countryCode: inqCountry,
          city: inqCity,
          productId: inqProduct,
          notes: inqNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setInqError(data?.error || 'Could not submit inquiry.');
      } else {
        setInqResult(data.inquiryId);
        setInqNotes('');
      }
    } catch {
      setInqError('Network error submitting inquiry.');
    } finally {
      setInqSubmitting(false);
    }
  };

  const quickAdd = (
    productId: string,
    name: string,
    category: 'purchase' | 'rental',
    priceBdt: number
  ) => {
    addItemToCart({
      productId,
      name,
      category,
      quantity: 1,
      addedUnitPriceBdt: priceBdt,
    });
    setAddedKey(productId);
    setTimeout(() => setAddedKey(null), 1800);
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const [showInquiry, setShowInquiry] = useState(() =>
    typeof window !== 'undefined' && window.location.hash === '#delivery-inquiry'
  );

  const heading = countryCodeProp
    ? carrierAvailable
      ? `Starlink ${countryConfig.name} — DHL / FedEx`
      : `Starlink ${countryConfig.name} — Delivery Inquiry`
    : regionMode === 'bangladesh'
    ? 'Starlink Bangladesh — Free Delivery'
    : regionMode === 'myanmar'
    ? 'Starlink Myanmar — DHL / FedEx'
    : 'Worldwide Delivery';

  const subtitle = countryCodeProp
    ? carrierAvailable
      ? `৳2,500 DHL Express & FedEx (${countryConfig.estimatedDays}) · Prepaid only.`
      : `Carrier inquiry required for ${countryConfig.name} · Submit delivery inquiry.`
    : regionMode === 'bangladesh'
    ? '৳0 shipping across all 64 districts · COD eligible.'
    : regionMode === 'myanmar'
    ? '৳2,500 DHL Express & FedEx · Prepaid only.'
    : 'Bangladesh ৳0 (COD) · Worldwide ৳2,500 (DHL / FedEx).';

  const quickOrderProducts = [
    {
      id: 'starlink-mini-kit',
      name: 'Starlink Mini Global',
      price: miniKitPrice,
      tag: 'Global Roaming',
      category: 'purchase' as const,
      detailPath: '/kits/starlink-mini-kit',
      ctaPath: '/cart',
    },
    {
      id: 'starlink-standard-4x',
      name: 'Starlink Standard 4X Global',
      price: standard4xPrice,
      tag: 'Global Roaming — Roam Unlimited',
      category: 'purchase' as const,
      detailPath: '/kits/starlink-standard-4x',
      ctaPath: '/cart',
    },
    ...(countryCode === 'BD'
      ? [
          {
            id: 'starlink-standard-4x-bd-residential',
            name: 'Starlink Standard 4X Bangladesh',
            price: standard4xBdResidentialPrice,
            tag: 'Bangladesh Only',
            category: 'purchase' as const,
            detailPath: '/kits/starlink-standard-4x-bd-residential',
            ctaPath: '/cart',
          },
          {
            id: 'starlink-rental-kit',
            name: 'Starlink Standard 4X Rental',
            price: rentalKitPrice,
            tag: 'One-time activation fee',
            category: 'rental' as const,
            detailPath: '/rental',
            ctaPath: '/rental',
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={
          countryCodeProp
            ? `Starlink ${countryConfig.name}`
            : regionMode === 'bangladesh'
            ? 'Starlink Bangladesh'
            : regionMode === 'myanmar'
            ? 'Starlink Myanmar'
            : 'Worldwide Delivery'
        }
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main id="main-content" className="flex-1 w-full max-w-[1150px] mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-6 sm:space-y-10 min-w-0">
        {/* Full-Frame Uncropped /worldwide-delivery Hero Banner */}
        <div className="border-b border-slate-800 pb-6">
          <FullFrameArtworkHero
            testId="worldwide-delivery-hero-section"
            imgSrc={WORLDWIDE_DELIVERY_HERO_JPG}
            webpSrcSet={WORLDWIDE_DELIVERY_HERO_WEBP_SRCSET}
            sizes="(max-width: 1150px) 100vw, 1150px"
            alt="DEVSPARK LINK (DSLink) Worldwide Starlink Kit Delivery"
            width={1774}
            height={887}
            layoutMode="integrated-dock"
            eyebrow="BD ৳0 (COD) · WORLDWIDE ৳2,500"
            heading={heading}
            description={subtitle}
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/kits"
                  onClick={(e) => handleNavClick(e, '/kits')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs sm:text-sm font-bold transition-colors"
                >
                  <span>Shop Kits</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href="#delivery-inquiry"
                  onClick={() => setShowInquiry(true)}
                  className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-white/25 hover:bg-white/10 text-xs sm:text-sm font-semibold text-white transition-colors"
                >
                  Delivery Inquiry
                </a>
              </div>
            }
          />
        </div>

        {/* Interactive Shipping Checker */}
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Truck className="w-5 h-5" />
              <span>Check Shipping Fee, Courier &amp; COD by Destination Country</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Calculated strictly from shipping country (never IP)
            </span>
          </div>

          <div className="max-w-md">
            <label
              htmlFor="delivery-country-checker"
              className="block text-xs text-slate-300 mb-1.5"
            >
              Select Delivery Country
            </label>
            <select
              id="delivery-country-checker"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full bg-[#04070c] border border-slate-700 focus:border-white rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            >
              {SHIPPING_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.nativeName}) —{' '}
                  {c.code === 'BD' ? 'FREE' : c.carrierAvailable ? '৳2,500' : 'Inquiry'}
                </option>
              ))}
            </select>

            <CompactShippingNotice countryCode={countryCode} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
            <div className="rounded-xl border border-slate-800/70 bg-[#04070c] p-3">
              <div className="text-neutral-500">Shipping Fee</div>
              <div className="text-white font-mono font-bold text-sm mt-0.5 tabular-nums">
                {shippingFeeBdt === 0
                  ? 'FREE (৳0)'
                  : formatPrice(shippingFeeBdt, { showBdtReference: true })}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/70 bg-[#04070c] p-3">
              <div className="text-neutral-500">Cash on Delivery</div>
              <div className="text-white font-semibold mt-0.5">
                {codAvailable ? 'Available' : 'Not Available (Prepaid)'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/70 bg-[#04070c] p-3">
              <div className="text-neutral-500">Carriers</div>
              <div className="text-white font-semibold mt-0.5">
                {carrierAvailable ? countryConfig.carriers.join(' / ') : 'Inquiry Required'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800/70 bg-[#04070c] p-3">
              <div className="text-neutral-500">Est. Transit</div>
              <div className="text-white font-semibold mt-0.5">{countryConfig.estimatedDays}</div>
            </div>
          </div>

          <nav
            aria-label="International Starlink destinations"
            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80"
          >
            {INTERNATIONAL_LANDING_LINKS.map((item) => {
              const active = countryCode === item.code;
              return (
                <a
                  key={item.code}
                  href={item.path}
                  onClick={(e) => handleNavClick(e, item.path)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-cyan-400 text-[#04131a] font-bold'
                      : 'border border-slate-800 bg-[#04070c] text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </section>

        {/* Quick Order Kits */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-white">
            Order Starlink Hardware for {countryConfig.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {quickOrderProducts.map((item) => (
              <div
                key={item.id}
                data-testid={`worldwide-quick-card-${item.id}`}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase text-cyan-300">{item.tag}</div>
                  <h3 className="text-base font-bold text-white">
                    <a
                      href={item.detailPath}
                      onClick={(e) => handleNavClick(e, item.detailPath)}
                      className="hover:text-cyan-300 hover:underline underline-offset-4"
                    >
                      {item.name}
                    </a>
                  </h3>
                  <div className="text-2xl font-mono font-bold text-white tabular-nums">
                    {formatBdt(item.price)}
                  </div>
                </div>
                <div className="space-y-2">
                  {item.category === 'rental' ? (
                    <div className="flex gap-2">
                      <a
                        href="/rental"
                        onClick={(e) => handleNavClick(e, '/rental')}
                        className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold"
                      >
                        Rent Now
                      </a>
                      <a
                        href="/rental"
                        onClick={(e) => handleNavClick(e, '/rental')}
                        className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400/60 text-white text-xs font-semibold"
                      >
                        Details
                      </a>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => quickAdd(item.id, item.name, item.category, item.price)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 hover:border-cyan-400/60 text-white text-xs font-semibold cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{addedKey === item.id ? 'Added' : 'Add'}</span>
                        </button>
                        <a
                          href={item.ctaPath}
                          onClick={(e) => {
                            quickAdd(item.id, item.name, item.category, item.price);
                            handleNavClick(e, item.ctaPath);
                          }}
                          className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold"
                        >
                          Buy Now
                        </a>
                      </div>
                      <a
                        href={item.detailPath}
                        onClick={(e) => handleNavClick(e, item.detailPath)}
                        className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl border border-slate-800 hover:border-cyan-400/50 text-slate-300 text-xs"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Country-Based Shipping Table (Collapsible) */}
        <details className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3">
          <summary className="cursor-pointer font-bold text-white text-sm select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Country Shipping &amp; COD Matrix ({SHIPPING_COUNTRIES.slice(0, 22).length} Destinations)</span>
            </span>
            <span className="text-[11px] font-mono text-cyan-300">View Table</span>
          </summary>
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <div className="flex flex-wrap gap-3">
              <BrandLogoStrip
                brands={['steadfast', 'pathao', 'dhl', 'fedex']}
                genericMethods={[{ id: 'cod', label: 'BD COD' }]}
                size="xs"
                surface="dark"
                showLabels
                ariaLabel="Supported Delivery Couriers"
              />
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#04070c] text-slate-300 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Country</th>
                    <th className="py-2.5 px-4 font-semibold">Shipping</th>
                    <th className="py-2.5 px-4 font-semibold">COD</th>
                    <th className="py-2.5 px-4 font-semibold">Carriers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 bg-[#04070c]/40">
                  {SHIPPING_COUNTRIES.slice(0, 22).map((c) => (
                    <tr key={c.code} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 px-4 text-white font-medium">
                        {c.name} <span className="text-neutral-500 font-mono">({c.code})</span>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-200">
                        {c.code === 'BD' ? (
                          <span className="text-emerald-300 font-bold">FREE (৳0)</span>
                        ) : c.carrierAvailable ? (
                          formatPrice(c.shippingFeeBdt)
                        ) : (
                          <span className="text-amber-300">Inquiry</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        {c.codAvailable ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> YES
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <XCircle className="w-3.5 h-3.5" /> Prepaid
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-300">
                        {c.carrierAvailable ? c.carriers.join(', ') : 'Inquiry Required'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-400 flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Hardware shipping does not guarantee official Starlink activation in unsupported countries; local regulations apply.
              </span>
            </p>
          </div>
        </details>

        {/* Delivery Inquiry Form (Collapsible) */}
        <details
          id="delivery-inquiry"
          open={showInquiry}
          onToggle={(e) => setShowInquiry((e.target as HTMLDetailsElement).open)}
          className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 space-y-4"
        >
          <summary className="cursor-pointer font-bold text-white text-sm select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Send className="w-4 h-4 text-cyan-400" />
              <span>International Delivery Inquiry Form</span>
            </span>
            <span className="text-[11px] font-mono text-cyan-300">Open Form</span>
          </summary>

          <form
            onSubmit={handleInquirySubmit}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-3 border-t border-slate-800"
          >
            <label className="space-y-1.5">
              <span className="text-slate-300 block">Full Name *</span>
              <input
                type="text"
                required
                value={inqName}
                onChange={(e) => setInqName(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 block">Phone / WhatsApp *</span>
              <input
                type="tel"
                required
                value={inqPhone}
                onChange={(e) => setInqPhone(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white font-mono text-sm outline-none"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 block">Email Address</span>
              <input
                type="email"
                value={inqEmail}
                onChange={(e) => setInqEmail(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 block">Destination Country *</span>
              <select
                value={inqCountry}
                onChange={(e) => setInqCountry(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              >
                {SHIPPING_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 block">City / Postal Code</span>
              <input
                type="text"
                value={inqCity}
                onChange={(e) => setInqCity(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-slate-300 block">Requested Hardware</span>
              <select
                value={inqProduct}
                onChange={(e) => setInqProduct(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              >
                <option value="starlink-mini-kit">
                  Starlink Mini Global — Global Roaming (৳21,500)
                </option>
                <option value="starlink-standard-4x">
                  Starlink Standard 4X Global — Global Roaming — Roam Unlimited (৳41,500)
                </option>
                <option value="starlink-standard-4x-bd-residential">
                  Starlink Standard 4X Bangladesh — Bangladesh Only (৳26,000)
                </option>
                <option value="starlink-high-performance">Starlink Flat High Performance</option>
              </select>
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-slate-300 block">Shipping / Customs Notes</span>
              <textarea
                rows={2}
                value={inqNotes}
                onChange={(e) => setInqNotes(e.target.value)}
                className="w-full bg-[#04070c] border border-slate-700 rounded-xl px-3 py-2.5 text-white text-sm outline-none"
              />
            </label>

            {inqError && (
              <div className="sm:col-span-2 rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-red-200">
                {inqError}
              </div>
            )}
            {inqResult && (
              <div className="sm:col-span-2 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3 text-emerald-200">
                Delivery Inquiry <strong>#{inqResult}</strong> submitted. Our international
                logistics desk will review carrier eligibility and contact you.
              </div>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={inqSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{inqSubmitting ? 'Submitting...' : 'Submit Delivery Inquiry'}</span>
              </button>
            </div>
          </form>
        </details>
      </main>

      <Footer />
    </div>
  );
};

export default WorldwideDeliveryPage;
