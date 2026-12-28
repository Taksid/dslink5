import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { ProductImageFrame } from './ProductImageFrame';
import { CHRISTMAS_OFFER_2026 } from '../lib/christmasOffer2026';
import { formatBdt, formatBdtBn } from '../lib/pricingConfig';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useViewMode } from '../lib/viewMode';
import { buildLocalePath } from '../lib/localeRouting';

interface ChristmasOfferBannerProps {
  onNavigate?: (path: string) => void;
}

/**
 * Native DSLink storefront promotional card for Christmas Special Offer 2026.
 * - Uses the original verified Starlink Standard 4X catalog photo via ProductImageFrame (no generated imagery).
 * - Matches DSLink's native dark slate + cyan card surface and PWA touch ergonomics.
 */
export const ChristmasOfferBanner: React.FC<ChristmasOfferBannerProps> = ({ onNavigate }) => {
  const { language } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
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
      className="rounded-lg sm:rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/50 transition-colors overflow-hidden"
    >
      <div
        className={`grid items-stretch ${
          isForcedMobileOnDesktop
            ? 'grid-cols-1 gap-3.5 p-3'
            : 'grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 p-3 sm:p-5 lg:p-6'
        }`}
      >
        {/* Original Verified Starlink Standard 4X Hardware Photo */}
        <div className={isForcedMobileOnDesktop ? '' : 'md:col-span-5 lg:col-span-4 flex'}>
          <a
            href={offerHref}
            onClick={handleOrderClick}
            aria-label={
              isBn
                ? 'ফ্রি Starlink Standard 4X কিট অফার দেখুন'
                : 'View Free Starlink Standard 4X Kit offer'
            }
            className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md sm:rounded-lg"
          >
            <ProductImageFrame
              productId="starlink-standard-4x-bd-residential"
              productName="Starlink Standard 4X Kit"
              lang={language}
              alt={
                isBn
                  ? 'Starlink Standard 4X বাংলাদেশ রেসিডেন্সিয়াল অরিজিনাল হার্ডওয়্যার কিট'
                  : 'Original Starlink Standard 4X Bangladesh Residential hardware kit'
              }
              aspectClass={isForcedMobileOnDesktop ? 'aspect-[16/10]' : 'aspect-[16/10] md:aspect-square'}
              paddingClass="p-2.5 sm:p-4"
              sizes="(max-width: 768px) 92vw, 380px"
              eager
              className="rounded-md sm:rounded-lg h-full"
            />
          </a>
        </div>

        {/* Native DSLink Copy, Tabular Pricing & Thumb-Friendly CTA */}
        <div
          className={`${
            isForcedMobileOnDesktop ? '' : 'md:col-span-7 lg:col-span-8'
          } min-w-0 flex flex-col justify-center gap-4`}
        >
          <div className="space-y-1.5 sm:space-y-2">
            <p className="text-[11px] sm:text-xs font-medium text-cyan-300 tracking-wide">
              {isBn ? 'ক্রিসমাস স্পেশাল অফার ২০২৬' : CHRISTMAS_OFFER_2026.title}
              <span className="mx-1.5 text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-400">{CHRISTMAS_OFFER_2026.brandLine}</span>
            </p>
            <h2
              id="christmas-2026-heading"
              className={`font-bold text-white tracking-tight leading-tight text-balance ${
                isForcedMobileOnDesktop ? 'text-xl' : 'text-xl sm:text-2xl lg:text-3xl'
              }`}
            >
              {isBn
                ? 'ফ্রি Starlink Standard 4X কিট'
                : 'Free Starlink Standard 4X Kit'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              {isBn ? (
                <>
                  <strong className="text-white">Residential Lite</strong> অথবা{' '}
                  <strong className="text-white">Residential</strong> প্ল্যানের ৩ মাসের বিল অগ্রিম
                  পরিশোধ করলে অরিজিনাল Standard 4X কিট পাবেন{' '}
                  <strong className="font-mono tabular-nums text-cyan-300">৳০</strong> মূল্যে। কোনো
                  কুপন কোডের প্রয়োজন নেই।
                </>
              ) : (
                <>
                  Pay 3 months of <strong className="text-white">Residential Lite</strong> or{' '}
                  <strong className="text-white">Residential</strong> service in advance and receive
                  the original Standard 4X kit at{' '}
                  <strong className="font-mono tabular-nums text-cyan-300">৳0</strong>. No coupon
                  code required.
                </>
              )}
            </p>
          </div>

          {/* Clean Unboxed Tabular Pricing Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-5 border-y border-slate-800 py-3 sm:py-3.5 text-left">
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
                {isBn ? 'Res. Lite · ৩ মাস' : 'Res. Lite · 3 mo'}
              </div>
              <div className="mt-0.5 text-base sm:text-xl font-bold font-mono tabular-nums text-white truncate">
                {formatMoney(12600)}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {isBn ? 'Residential · ৩ মাস' : 'Residential · 3 mo'}
              </div>
              <div className="mt-0.5 text-base sm:text-xl font-bold font-mono tabular-nums text-white truncate">
                {formatMoney(18000)}
              </div>
            </div>
          </div>

          {/* Thumb-Friendly PWA Primary CTA + Unboxed Terms */}
          <div
            className={`flex gap-3 ${
              isForcedMobileOnDesktop
                ? 'flex-col items-stretch'
                : 'flex-col sm:flex-row sm:items-center sm:justify-between'
            }`}
          >
            <a
              href={offerHref}
              onClick={handleOrderClick}
              data-testid="christmas-banner-order-now"
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] text-[#04131a] font-bold text-sm transition-[background-color,transform] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <span>{isBn ? 'অর্ডার করুন' : 'Order Now'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] sm:text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                {isBn ? '৩ মাসের কমিটমেন্ট' : '3-month commitment'}
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                {isBn ? 'শুধু অগ্রিম · COD নেই' : 'Advance only · No COD'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChristmasOfferBanner;
