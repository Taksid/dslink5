import React from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ProductImageFrame } from './ProductImageFrame';
import { CHRISTMAS_OFFER_2026 } from '../lib/christmasOffer2026';
import { formatBdt, formatBdtBn } from '../lib/pricingConfig';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';

interface ChristmasOfferBannerProps {
  onNavigate?: (path: string) => void;
}

/**
 * Compact option-first DSLink promotional card for New Year Offer (6-Month Pack, Free Kit — Bangladesh Home Only).
 * Shows only visual kit photo, title, 3 price metrics, Order Now CTA, and collapsible Info toggle.
 */
export const ChristmasOfferBanner: React.FC<ChristmasOfferBannerProps> = ({ onNavigate }) => {
  const { language } = useGeoLanguage();
  const isBn = language === 'bn';
  const offerHref = buildLocalePath('/christmas-offer', language);

  const handleOrderClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate('/christmas-offer');
    }
  };

  const formatMoney = (amount: number) => (isBn ? formatBdtBn(amount) : formatBdt(amount));

  return (
    <section
      aria-labelledby="christmas-2026-heading"
      data-testid="christmas-offer-2026-banner"
      className="rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 transition-colors overflow-hidden"
    >
      <div className="grid items-center grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 p-3.5 sm:p-5">
        {/* Original Verified Starlink Standard 4X Hardware Photo */}
        <div className="md:col-span-4 flex">
          <a
            href={offerHref}
            onClick={handleOrderClick}
            aria-label={isBn ? 'ফ্রি Starlink Standard 4X কিট অফার' : 'Free Starlink Standard 4X Kit offer'}
            className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
          >
            <ProductImageFrame
              productId="starlink-standard-4x-bd-residential"
              productName="Starlink Standard 4X Kit"
              lang={language}
              alt="Starlink Standard 4X hardware kit"
              aspectClass="aspect-[16/10] md:aspect-[4/3]"
              paddingClass="p-2 sm:p-3"
              sizes="(max-width: 768px) 92vw, 340px"
              eager
              className="rounded-lg h-full"
            />
          </a>
        </div>

        {/* Minimal Heading + 3 Price Metrics + Action & Details Toggle */}
        <div className="md:col-span-8 min-w-0 flex flex-col justify-center gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="christmas-2026-heading"
              className="text-lg sm:text-2xl font-bold text-white tracking-tight"
            >
              {isBn ? 'ফ্রি Starlink কিট — ৬ মাসের প্যাক' : 'Free Starlink Kit — 6-Month Pack'}
            </h2>
            <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
              {isBn ? 'নিউ ইয়ার অফার · শুধু বাংলাদেশ হোম' : 'New Year Offer · BD Home Only'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 border-y border-slate-800 py-2.5 text-left">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {isBn ? 'হার্ডওয়্যার কিট' : 'Hardware Kit'}
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 font-mono tabular-nums">
                <span className="text-base sm:text-xl font-bold text-cyan-300">
                  {formatMoney(0)}
                </span>
                <span className="text-[10px] sm:text-xs text-slate-500 line-through">
                  {formatMoney(CHRISTMAS_OFFER_2026.referenceHardwarePriceBdt)}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {isBn ? 'Res. Lite · ৬ মাস' : 'Res. Lite · 6 mo'}
              </div>
              <div className="mt-0.5 text-base sm:text-xl font-bold font-mono tabular-nums text-white truncate">
                {formatMoney(25200)}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {isBn ? 'Residential · ৬ মাস' : 'Residential · 6 mo'}
              </div>
              <div className="mt-0.5 text-base sm:text-xl font-bold font-mono tabular-nums text-white truncate">
                {formatMoney(36000)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <a
              href={offerHref}
              onClick={handleOrderClick}
              data-testid="christmas-banner-order-now"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors whitespace-nowrap"
            >
              <span>{isBn ? 'অর্ডার করুন' : 'Order Now'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <details className="group text-xs text-slate-400">
              <summary className="inline-flex items-center gap-1 min-h-[36px] px-2 cursor-pointer list-none hover:text-cyan-300 select-none">
                <span>{isBn ? 'শর্তাবলি' : 'Offer Info'}</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="mt-1.5 text-[11px] text-slate-300">
                {isBn
                  ? 'শুধুমাত্র বাংলাদেশের হোম/রেসিডেনশিয়াল প্যাক · ৬ মাসের অগ্রিম বিল নিলে কিট ফ্রি · COD প্রযোজ্য নয়।'
                  : 'Bangladesh Only (Home/Residential) · Free kit with 6-month advance pack · Advance only (No COD).'}
              </div>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChristmasOfferBanner;
