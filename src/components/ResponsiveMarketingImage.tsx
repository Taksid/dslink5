import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  MARKETING_MEDIA,
  MarketingImageKey,
  buildSrcSet,
  getLocalizedMediaText,
} from '../lib/marketingMedia';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';
import { useViewMode } from '../lib/viewMode';

interface ResponsiveMarketingImageProps {
  mediaKey: MarketingImageKey;
  /** Set true for purely decorative backgrounds so alt="" is emitted */
  decorative?: boolean;
  /** Override localized alt text if a placement needs custom copy */
  altOverride?: string;
  /** Responsive sizes attribute for browser image selection */
  sizes?: string;
  /** Eager load with high fetch priority for above-the-fold images */
  priority?: boolean;
  /** Fit mode defaults to 'contain' so full artwork, people, text & logos are never cropped */
  fit?: 'contain' | 'cover';
  /** Additional classes for the <img> element */
  imgClassName?: string;
  /** Additional classes for the <picture> wrapper */
  className?: string;
  /** Override object-position classes */
  objectPositionClass?: string;
}

export const ResponsiveMarketingImage: React.FC<ResponsiveMarketingImageProps> = ({
  mediaKey,
  decorative = false,
  altOverride,
  sizes = '(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 720px',
  priority = false,
  fit = 'contain',
  imgClassName = '',
  className = '',
  objectPositionClass,
}) => {
  const { language } = useGeoLanguage();
  const [failed, setFailed] = useState(false);
  const asset = MARKETING_MEDIA[mediaKey];

  const altText = decorative
    ? ''
    : altOverride ?? getLocalizedMediaText(asset.alt, language);

  if (failed) {
    return (
      <div
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : altText}
        className={`w-full h-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-black flex items-center justify-center ${className}`}
      />
    );
  }

  return (
    <picture className={`block w-full bg-[#04070c] ${className}`}>
      <source
        type="image/avif"
        srcSet={buildSrcSet(asset.basePath, asset.widths, 'avif')}
        sizes={sizes}
      />
      <source
        type="image/webp"
        srcSet={buildSrcSet(asset.basePath, asset.widths, 'webp')}
        sizes={sizes}
      />
      <img
        src={asset.fallbackSrc}
        alt={altText}
        width={asset.width}
        height={asset.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`block w-full h-auto ${
          fit === 'contain'
            ? 'object-contain object-center'
            : `object-contain object-center ${objectPositionClass || ''}`
        } ${imgClassName}`}
      />
    </picture>
  );
};

/**
 * Dedicated homepage Hero <picture> (kept exported for backwards compatibility).
 * Always renders uncropped at natural 16:9 ratio (width: 100%; height: auto).
 */
export const HeroMarketingPicture: React.FC = () => {
  const asset = MARKETING_MEDIA['dhaka-rooftop-hero'];

  return (
    <picture className="block w-full bg-[#04070c] overflow-hidden">
      <source
        type="image/avif"
        srcSet={buildSrcSet(asset.basePath, asset.widths, 'avif')}
        sizes="100vw"
      />
      <source
        type="image/webp"
        srcSet={buildSrcSet(asset.basePath, asset.widths, 'webp')}
        sizes="100vw"
      />
      <img
        src={asset.fallbackSrc}
        alt=""
        aria-hidden="true"
        width={asset.width}
        height={asset.height}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        referrerPolicy="no-referrer"
        className="block w-full h-auto object-contain object-center"
      />
    </picture>
  );
};

export type HeroOverlayZone = 'top-left' | 'top-left-narrow' | 'top-left-wide';

export interface HeroSlideConfig {
  id: string;
  localWebp800: string;
  localWebp1600: string;
  fallbackUrl: string;
  /** Verified empty-space zone for HTML overlay so faces, kits & logos are never covered */
  overlayZone: HeroOverlayZone;
  /** Localized subtle gradient behind the overlay text only */
  desktopScrimBackground: string;
  /** Retained for backwards compatibility */
  mobileObjectPositionClass: string;
  desktopObjectPositionClass: string;
  /** Localized accessible alt description */
  alt: {
    en: string;
    bn: string;
    my: string;
  };
}

/**
 * Localized dark scrims placed strictly behind the upper-left empty-space text zone.
 * Fades cleanly to 0 opacity before reaching subjects on the right or Starlink kits along the bottom.
 */
const OVERLAY_ZONE_CONFIG: Record<
  HeroOverlayZone,
  {
    maxWidthClass: string;
    defaultScrim: string;
  }
> = {
  'top-left': {
    maxWidthClass: 'max-w-[56%] sm:max-w-[50%] lg:max-w-[48%]',
    defaultScrim:
      'radial-gradient(ellipse 68% 76% at 14% 22%, rgba(4,7,12,0.84) 0%, rgba(4,7,12,0.56) 46%, rgba(4,7,12,0.0) 80%)',
  },
  'top-left-narrow': {
    maxWidthClass: 'max-w-[54%] sm:max-w-[45%] lg:max-w-[43%]',
    defaultScrim:
      'radial-gradient(ellipse 58% 72% at 12% 20%, rgba(4,7,12,0.86) 0%, rgba(4,7,12,0.58) 44%, rgba(4,7,12,0.0) 76%)',
  },
  'top-left-wide': {
    maxWidthClass: 'max-w-[60%] sm:max-w-[56%] lg:max-w-[54%]',
    defaultScrim:
      'radial-gradient(ellipse 74% 76% at 16% 24%, rgba(4,7,12,0.82) 0%, rgba(4,7,12,0.50) 50%, rgba(4,7,12,0.0) 82%)',
  },
};

const MEDIA_DEFAULT_OVERLAY_ZONE: Record<MarketingImageKey, HeroOverlayZone> = {
  'maritime-ocean-roaming': 'top-left',
  'dhaka-rooftop-hero': 'top-left',
  'sundarbans-remote-deployment': 'top-left',
  'rural-bangladesh-family': 'top-left-narrow',
  'coastal-community-support': 'top-left-narrow',
};

/**
 * All 6 homepage carousel photographs (16:9 native aspect ratio: 1600×900).
 * Rendered in full with natural 16:9 ratio + object-contain so all 4 edges, faces, kits & logos stay visible.
 * Every slide has verified open sky/horizon negative space in the upper-left quadrant for HTML overlay.
 */
export const HERO_SLIDE_CONFIGS: readonly HeroSlideConfig[] = [
  {
    id: 'sundarbans-outpost',
    localWebp800: '/assets/hero/hero-slide-0-800.webp',
    localWebp1600: '/assets/hero/hero-slide-0-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/mCMtyFPR/7fb3e93a-d45f-4c2c-bdf5-75caf4b879ac.png',
    overlayZone: 'top-left',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left'].defaultScrim,
    alt: {
      en: 'DevSpark Link engineer reviewing coverage with a forest ranger beside Starlink Mini, Standard 4X, and Flat High Performance kits at a Sundarbans river outpost',
      bn: 'সুন্দরবনের নদীর পাড়ে Starlink Mini, Standard 4X ও Flat High Performance কিটের পাশে DevSpark Link ইঞ্জিনিয়ার ও ফরেস্ট রেঞ্জার',
      my: 'ဆွန်ဒါဘန် မြစ်ကမ်းစခန်းတွင် Starlink Mini၊ Standard 4X နှင့် Flat High Performance စက်များဘေး၌ DevSpark Link အင်ဂျင်နီယာ',
    },
  },
  {
    id: 'rural-bangladesh-home',
    localWebp800: '/assets/hero/hero-slide-1-800.webp',
    localWebp1600: '/assets/hero/hero-slide-1-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/9mbX7bW1/354c90c4-60ee-4e77-a168-a7f220ee9777.png',
    overlayZone: 'top-left-narrow',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left-narrow'].defaultScrim,
    alt: {
      en: 'DevSpark Link technician demonstrating Starlink home internet to a rural Bangladesh family beside three Starlink kits',
      bn: 'বাংলাদেশের গ্রামীণ বাড়ির উঠোনে তিনটি স্টারলিংক কিটের পাশে পরিবারকে সংযোগ বুঝিয়ে দিচ্ছেন DevSpark Link টেকনিশিয়ান',
      my: 'ဘင်္ဂလားဒေ့ရှ် ကျေးလက်မိသားစုနှင့်အတူ Starlink စက်သုံးမျိုးဘေးတွင် DevSpark Link ပညာရှင်',
    },
  },
  {
    id: 'dhaka-twilight-rooftop',
    localWebp800: '/assets/hero/hero-slide-2-800.webp',
    localWebp1600: '/assets/hero/hero-slide-2-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/B5VFF6CW/878dda45-f7c0-4551-b4d6-b353d44cb7d5.png',
    overlayZone: 'top-left',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left'].defaultScrim,
    alt: {
      en: 'DevSpark Link specialist speaking with a client on a Dhaka rooftop terrace at dusk beside Starlink Mini, Standard 4X, and Flat High Performance kits',
      bn: 'ঢাকার সন্ধ্যাকালীন রুফটপে Starlink Mini, Standard 4X ও Flat High Performance কিটের পাশে DevSpark Link ইঞ্জিনিয়ার ও ক্লায়েন্ট',
      my: 'ဒါကာမြို့ ခေါင်မိုးထပ်တွင် Starlink စက်များဘေး၌ DevSpark Link အင်ဂျင်နီယာနှင့် ဖောက်သည်',
    },
  },
  {
    id: 'maritime-global-roam',
    localWebp800: '/assets/hero/hero-slide-3-800.webp',
    localWebp1600: '/assets/hero/hero-slide-3-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/prfg2VTg/6cb795b5-d786-43b6-8efc-e74feabc6437.png',
    overlayZone: 'top-left',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left'].defaultScrim,
    alt: {
      en: 'Ship captain and DevSpark Link specialist on an ocean vessel deck at sunset beside mounted Starlink terminals',
      bn: 'সমুদ্রগামী জাহাজের ডেকে ক্যাপ্টেনের সাথে স্টারলিংক কিটের পাশে DevSpark Link স্পেশালিস্ট',
      my: 'ပင်လယ်ပြင် သင်္ဘောကုန်းပတ်ပေါ်တွင် ကပ္ပတိန်နှင့် DevSpark Link ပညာရှင်',
    },
  },
  {
    id: 'hill-tracts-portable',
    localWebp800: '/assets/hero/hero-slide-4-800.webp',
    localWebp1600: '/assets/hero/hero-slide-4-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/v6nFZ5fF/e4636415-52e1-4245-b4f9-ad3e9449f866.png',
    overlayZone: 'top-left-wide',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left-wide'].defaultScrim,
    alt: {
      en: 'DevSpark Link specialist standing in misty Bangladesh hill tracts beside Starlink Mini, Standard 4X, and Flat High Performance kits',
      bn: 'পাহাড়ি অঞ্চলে Starlink Mini, Standard 4X ও Flat High Performance কিটের পাশে DevSpark Link স্পেশালিস্ট',
      my: 'တောင်တန်းဒေသတွင် Starlink စက်သုံးမျိုးဘေး၌ ရပ်နေသော DevSpark Link ပညာရှင်',
    },
  },
  {
    id: 'coastal-community-beach',
    localWebp800: '/assets/hero/hero-slide-5-800.webp',
    localWebp1600: '/assets/hero/hero-slide-5-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/zTKTZ7Nz/c31fd7a4-10d9-44fd-a885-60e53728851a.png',
    overlayZone: 'top-left-narrow',
    mobileObjectPositionClass: 'object-center',
    desktopObjectPositionClass: 'md:object-center',
    desktopScrimBackground: OVERLAY_ZONE_CONFIG['top-left-narrow'].defaultScrim,
    alt: {
      en: 'DevSpark Link technician speaking with a coastal Bangladesh family on the beach at dusk beside three Starlink kits',
      bn: 'উপকূলীয় সৈকতে সন্ধ্যার আলোয় তিনটি স্টারলিংক কিটের পাশে স্থানীয় পরিবারের সাথে DevSpark Link টেকনিশিয়ান',
      my: 'ကမ်းခြေညနေခင်းတွင် Starlink စက်များဘေး၌ ဒေသခံမိသားစုနှင့် DevSpark Link ပညာရှင်',
    },
  },
] as const;

export const MOBILE_PWA_HERO_SLIDES = HERO_SLIDE_CONFIGS.map((s) => s.localWebp1600);
export const DSLINK_HERO_COVER_SLIDES = MOBILE_PWA_HERO_SLIDES;

interface StorefrontHeroOverlaySliderProps {
  onNavigate?: (path: string) => void;
  className?: string;
}

/**
 * Full-frame uncropped DSLink homepage hero slider:
 * - Renders every 16:9 slide in full (aspect-[16/9] + object-contain) so all 4 edges, faces, kits & logos stay visible on PC, mobile & PWA.
 * - Places HTML title, description, and existing CTA buttons INSIDE the banner over each slide's verified upper-left negative space.
 * - Uses a subtle localized dark gradient strictly behind the text zone + separate mobile typography & spacing.
 * - Keeps carousel dots and prev/next buttons in a slim bar directly beneath the image frame so nothing obscures bottom Starlink kits.
 */
export const StorefrontHeroOverlaySlider: React.FC<StorefrontHeroOverlaySliderProps> = ({
  onNavigate,
  className = '',
}) => {
  const { language } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedIndices, setLoadedIndices] = useState<Record<number, boolean>>({ 0: true });
  const [fallbackSlides, setFallbackSlides] = useState<Record<number, boolean>>({});
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const totalSlides = HERO_SLIDE_CONFIGS.length;
  const activeSlide = HERO_SLIDE_CONFIGS[activeIndex] ?? HERO_SLIDE_CONFIGS[0];
  const zoneMeta = OVERLAY_ZONE_CONFIG[activeSlide.overlayZone];

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const nextIdx = (activeIndex + 1) % totalSlides;
    setLoadedIndices((prev) => {
      if (prev[activeIndex] && prev[nextIdx]) return prev;
      return { ...prev, [activeIndex]: true, [nextIdx]: true };
    });
  }, [activeIndex, totalSlides]);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, totalSlides]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 36) return;
    if (delta < 0) goNext();
    else goPrev();
  };

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  const heroCopy =
    language === 'bn'
      ? {
          headline: 'বাংলাদেশ ও গ্লোবাল ট্র্যাভেলের জন্য স্টারলিংক',
          description: 'স্টারলিংক মিনি, স্ট্যান্ডার্ড ৪X এবং বাংলাদেশ রেন্টাল কিট অর্ডার করুন।',
          primaryCta: 'কিট দেখুন',
          secondaryCta: 'রেন্টাল দেখুন',
          prevLabel: 'আগের স্লাইড',
          nextLabel: 'পরের স্লাইড',
        }
      : language === 'my'
      ? {
          headline: 'ဘင်္ဂလားဒေ့ရှ်နှင့် နိုင်ငံတကာအတွက် Starlink',
          description: 'Starlink Mini၊ Standard 4X နှင့် ဘင်္ဂလားဒေ့ရှ် ငှားရမ်းစက်များ ဝယ်ယူပါ။',
          primaryCta: 'စက်များကြည့်ရန်',
          secondaryCta: 'ငှားရမ်းရန်',
          prevLabel: 'ယခင်ပုံ',
          nextLabel: 'နောက်ပုံ',
        }
      : language === 'zh-CN' || language === 'zh-TW'
      ? {
          headline: '孟加拉国与全球出行 Starlink 套件',
          description: '选购 Starlink Mini、Standard 4X 及孟加拉国租赁套件。',
          primaryCta: '查看套件',
          secondaryCta: '了解租赁',
          prevLabel: '上一张幻灯片',
          nextLabel: '下一张幻灯片',
        }
      : {
          headline: 'Starlink for Bangladesh & Global Travel',
          description: 'Shop Starlink Mini, Standard 4X, and Bangladesh rental kits.',
          primaryCta: 'View Kits',
          secondaryCta: 'Explore Rental',
          prevLabel: 'Previous slide',
          nextLabel: 'Next slide',
        };

  return (
    <section
      aria-labelledby="home-hero-heading"
      aria-roledescription="carousel"
      aria-label="Featured Starlink showcase"
      data-testid="home-hero-overlay"
      data-active-slide={activeIndex}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#04070c] shadow-2xl shadow-black/50 select-none ${className}`}
    >
      {/* Full-width 16:9 natural aspect ratio stage (all 4 edges 100% visible across PC, mobile & PWA) */}
      <div className="relative w-full aspect-[16/9] overflow-hidden bg-[#04070c]">
        {HERO_SLIDE_CONFIGS.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const shouldRender = idx === 0 || Boolean(loadedIndices[idx]) || isCurrent;
          if (!shouldRender) return null;

          const altText = isCurrent ? getLocalizedMediaText(slide.alt, language) : '';
          const useFallback = Boolean(fallbackSlides[idx]);

          return (
            <picture
              key={slide.id}
              className={`block absolute inset-0 w-full h-full transition-opacity duration-500 ease-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {!useFallback && (
                <source
                  type="image/webp"
                  srcSet={`${slide.localWebp800} 800w, ${slide.localWebp1600} 1600w`}
                  sizes="(max-width: 1240px) 100vw, 1240px"
                />
              )}
              <img
                src={useFallback ? slide.fallbackUrl : slide.localWebp1600}
                alt={altText}
                width={1600}
                height={900}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                fetchPriority={idx === 0 ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFallbackSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }))
                }
                className="w-full h-full object-contain object-center block"
              />
            </picture>
          );
        })}

        {/* Localized subtle dark scrim strictly behind the upper-left empty-space text zone */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-all duration-500"
          style={{ background: activeSlide.desktopScrimBackground || zoneMeta.defaultScrim }}
        />

        {/* In-Banner HTML Overlay positioned in the verified upper-left negative space */}
        <div
          className={`absolute inset-0 z-30 flex items-start justify-start pointer-events-none ${
            isForcedMobileOnDesktop
              ? 'p-3'
              : 'p-2.5 min-[375px]:p-3.5 sm:p-7 md:p-9 lg:p-12'
          }`}
        >
          <div
            className={`${
              isForcedMobileOnDesktop ? 'max-w-[58%] space-y-1.5' : `${zoneMeta.maxWidthClass} space-y-1 min-[375px]:space-y-1.5 sm:space-y-3 lg:space-y-4`
            } pointer-events-auto transition-all duration-300`}
          >
            <h1
              id="home-hero-heading"
              className={`${
                isForcedMobileOnDesktop
                  ? 'text-[16px] leading-[1.14]'
                  : 'text-[13px] min-[360px]:text-[15px] min-[420px]:text-[17px] sm:text-3xl md:text-4xl lg:text-[2.65rem] leading-[1.12] sm:leading-[1.12]'
              } font-extrabold text-white tracking-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]`}
            >
              {heroCopy.headline}
            </h1>

            <p
              className={`${
                isForcedMobileOnDesktop
                  ? 'text-[11px] leading-[1.28] line-clamp-2'
                  : 'text-[10px] min-[375px]:text-[11px] min-[430px]:text-xs sm:text-sm md:text-base lg:text-[17px] leading-[1.28] sm:leading-relaxed line-clamp-2 sm:line-clamp-none'
              } text-slate-100/95 max-w-[38ch] drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]`}
            >
              {heroCopy.description}
            </p>

            <div
              className={`flex flex-wrap items-center ${
                isForcedMobileOnDesktop ? 'pt-0.5 gap-1.5' : 'pt-0.5 sm:pt-1.5 gap-1.5 sm:gap-3'
              }`}
            >
              <a
                href={hrefFor('/kits')}
                onClick={(e) => handleLinkClick(e, '/kits')}
                data-testid="hero-cta-kits"
                className={`inline-flex items-center justify-center rounded-md bg-cyan-400 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#04070c] text-[#04131a] font-bold transition-colors whitespace-nowrap shadow-lg shadow-black/40 ${
                  isForcedMobileOnDesktop
                    ? 'gap-1 px-2.5 py-1.5 text-[11px]'
                    : 'gap-1 sm:gap-2 px-2.5 py-1 min-[390px]:px-3 min-[390px]:py-1.5 sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:rounded-lg text-[10.5px] min-[390px]:text-xs sm:text-sm'
                }`}
              >
                <span>{heroCopy.primaryCta}</span>
                <ArrowRight
                  className={isForcedMobileOnDesktop ? 'w-3 h-3 shrink-0' : 'w-3 h-3 sm:w-4 sm:h-4 shrink-0'}
                  aria-hidden="true"
                />
              </a>
              <a
                href={hrefFor('/rental')}
                onClick={(e) => handleLinkClick(e, '/rental')}
                data-testid="hero-cta-rental"
                className={`inline-flex items-center justify-center rounded-md border border-white/35 bg-[#04070c]/75 backdrop-blur-sm hover:bg-[#04070c]/95 hover:border-cyan-300/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 text-white font-semibold transition-colors whitespace-nowrap shadow-lg shadow-black/40 ${
                  isForcedMobileOnDesktop
                    ? 'gap-1 px-2.5 py-1.5 text-[11px]'
                    : 'gap-1 sm:gap-2 px-2.5 py-1 min-[390px]:px-3 min-[390px]:py-1.5 sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:rounded-lg text-[10.5px] min-[390px]:text-xs sm:text-sm'
                }`}
              >
                <span>{heroCopy.secondaryCta}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Slim Carousel Controls Strip directly below the 16:9 image (never obscures bottom Starlink kits) */}
      <div
        data-testid="hero-carousel-controls"
        className="px-3.5 py-2 sm:px-5 sm:py-2.5 bg-[#060a12] border-t border-slate-800/80 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            role="tablist"
            aria-label="Hero showcase slides"
            className="flex items-center gap-1"
          >
            {HERO_SLIDE_CONFIGS.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Slide ${idx + 1} of ${totalSlides}`}
                  data-testid={`hero-slide-dot-${idx}`}
                  onClick={() => setActiveIndex(idx)}
                  className="min-h-[30px] px-1 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-md"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      isCurrent
                        ? 'w-6 bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]'
                        : 'w-2 bg-white/40 hover:bg-white/75'
                    }`}
                  />
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums hidden sm:inline">
            {activeIndex + 1} / {totalSlides}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={goPrev}
            aria-label={heroCopy.prevLabel}
            data-testid="hero-prev-slide"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label={heroCopy.nextLabel}
            data-testid="hero-next-slide"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};

interface PromotionalCoverHeroProps {
  mediaKey: MarketingImageKey;
  heading: React.ReactNode;
  description: React.ReactNode;
  /** Empty-space overlay placement tuned for the underlying photograph */
  overlayZone?: HeroOverlayZone;
  mobileObjectPositionClass?: string;
  desktopObjectPositionClass?: string;
  desktopScrimBackground?: string;
  actions?: React.ReactNode;
  className?: string;
  testId?: string;
}

/**
 * Shared full-frame uncropped promotional cover hero (Roaming Packages, 24-Month Warranty, etc.).
 * - Renders the entire image at its exact natural aspect ratio (width: 100%; height: auto; object-fit: contain)
 *   so all 4 edges, faces, hats/heads, people, and Starlink kits remain 100% visible across PC, mobile & PWA.
 * - Positions the HTML heading, description & actions INSIDE the banner over the verified empty sky/sea zone
 *   with a localized subtle dark gradient behind the text only.
 * - On narrow portrait phones (< 480px), keeps the crisp title inside the banner's open sky so nothing overlaps
 *   bottom Starlink kits, while showing full multi-sentence pricing/policy copy cleanly in the attached mobile strip.
 */
export const PromotionalCoverHero: React.FC<PromotionalCoverHeroProps> = ({
  mediaKey,
  heading,
  description,
  overlayZone,
  desktopScrimBackground,
  actions,
  className = '',
  testId,
}) => {
  const resolvedZone = overlayZone ?? MEDIA_DEFAULT_OVERLAY_ZONE[mediaKey] ?? 'top-left';
  const zoneMeta = OVERLAY_ZONE_CONFIG[resolvedZone];
  const scrimStyle = desktopScrimBackground || zoneMeta.defaultScrim;

  return (
    <section
      data-testid={testId || `promotional-hero-${mediaKey}`}
      className={`w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#04070c] shadow-2xl shadow-black/50 ${className}`}
    >
      {/* Full-width natural-ratio image container — height matches image naturally, zero cropping */}
      <div className="relative w-full overflow-hidden bg-[#04070c]">
        <ResponsiveMarketingImage
          mediaKey={mediaKey}
          priority
          fit="contain"
          sizes="(max-width: 1200px) 100vw, 1150px"
          imgClassName="w-full h-auto block"
        />

        {/* Localized dark scrim strictly behind the upper-left empty-space text zone */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{ background: scrimStyle }}
        />

        {/* In-Banner HTML Overlay positioned in the verified empty space */}
        <div className="absolute inset-0 z-20 flex items-start justify-start p-3 min-[375px]:p-4 sm:p-7 md:p-9 lg:p-12 pointer-events-none">
          <div
            className={`${zoneMeta.maxWidthClass} pointer-events-auto space-y-1.5 sm:space-y-3 lg:space-y-4`}
          >
            <h1 className="text-[13.5px] min-[360px]:text-[15.5px] min-[420px]:text-[17.5px] sm:text-2xl md:text-3xl lg:text-[2.35rem] font-extrabold text-white tracking-tight leading-[1.15] sm:leading-[1.14] text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
              {heading}
            </h1>

            <p className="hidden min-[480px]:block text-[11.5px] sm:text-sm md:text-[15px] lg:text-base text-slate-100/95 leading-snug sm:leading-relaxed max-w-[46ch] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
              {description}
            </p>

            {actions && (
              <div className="hidden min-[480px]:block pt-1">{actions}</div>
            )}
          </div>
        </div>
      </div>

      {/* Compact portrait-mobile (< 480px) detail strip inside the hero card so long descriptions & actions remain 100% legible without covering bottom Starlink kits */}
      <div className="min-[480px]:hidden px-3.5 py-3 bg-[#060a12] border-t border-slate-800/80 space-y-2.5">
        <p className="text-xs text-slate-200 leading-relaxed">{description}</p>
        {actions && <div>{actions}</div>}
      </div>
    </section>
  );
};

interface FullFrameArtworkHeroProps {
  /** Fallback image URL (JPG/PNG) */
  imgSrc: string;
  /** Optional responsive WebP srcSet */
  webpSrcSet?: string;
  /** Responsive sizes hint */
  sizes?: string;
  /** Accessible alt text */
  alt: string;
  /** Natural image pixel width */
  width: number;
  /** Natural image pixel height */
  height: number;
  /**
   * 'overlay': HTML heading/description/actions sit directly inside the image's verified empty space (for clean photos).
   * 'integrated-dock': Full uncropped poster sits completely unobstructed above a feathered dark banner band inside the same hero card
   *                    (for graphic posters where baked-in logos, titles, bullet lists & faces fill all 4 quadrants).
   */
  layoutMode?: 'overlay' | 'integrated-dock';
  overlayZone?: HeroOverlayZone;
  scrimBackground?: string;
  eyebrow?: React.ReactNode;
  topMetaRight?: React.ReactNode;
  heading: React.ReactNode;
  headingId?: string;
  description: React.ReactNode;
  actions?: React.ReactNode;
  footerContent?: React.ReactNode;
  testId?: string;
  imageTestId?: string;
  className?: string;
}

/**
 * Unified full-frame uncropped hero banner for custom page artwork (/kits, /rental, /top-up-starlink,
 * /worldwide-delivery, /retailer).
 * Guarantees width: 100%; height: auto; object-fit: contain across PC, mobile & PWA with zero cropped edges.
 */
export const FullFrameArtworkHero: React.FC<FullFrameArtworkHeroProps> = ({
  imgSrc,
  webpSrcSet,
  sizes = '(max-width: 1240px) 100vw, 1240px',
  alt,
  width,
  height,
  layoutMode = 'integrated-dock',
  overlayZone = 'top-left-wide',
  scrimBackground,
  eyebrow,
  topMetaRight,
  heading,
  headingId,
  description,
  actions,
  footerContent,
  testId,
  imageTestId,
  className = '',
}) => {
  const zoneMeta = OVERLAY_ZONE_CONFIG[overlayZone];

  if (layoutMode === 'overlay') {
    return (
      <section
        aria-labelledby={headingId}
        data-testid={testId}
        className={`w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#04070c] shadow-2xl shadow-black/50 ${className}`}
      >
        <div className="relative w-full overflow-hidden bg-[#04070c]">
          <picture className="block w-full select-none">
            {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
            <img
              src={imgSrc}
              alt={alt}
              width={width}
              height={height}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              data-testid={imageTestId}
              className="block w-full h-auto object-contain object-center"
            />
          </picture>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: scrimBackground || zoneMeta.defaultScrim }}
          />

          <div className="absolute inset-0 z-20 flex items-start justify-start p-3 min-[375px]:p-4 sm:p-7 md:p-9 lg:p-12 pointer-events-none">
            <div
              className={`${zoneMeta.maxWidthClass} pointer-events-auto space-y-1.5 sm:space-y-3 lg:space-y-4`}
            >
              {eyebrow && (
                <div className="hidden sm:block text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                  {eyebrow}
                </div>
              )}
              <h1
                id={headingId}
                className="text-[13.5px] min-[360px]:text-[15.5px] min-[420px]:text-[18px] sm:text-2xl md:text-3xl lg:text-[2.35rem] font-extrabold text-white tracking-tight leading-[1.15] text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
              >
                {heading}
              </h1>
              <p className="hidden min-[480px]:block text-[11.5px] sm:text-sm md:text-[15px] lg:text-base text-slate-100/95 leading-snug sm:leading-relaxed max-w-[46ch] drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                {description}
              </p>
              {actions && <div className="hidden min-[480px]:block pt-1">{actions}</div>}
            </div>
          </div>
        </div>

        <div className="min-[480px]:hidden px-3.5 py-3 bg-[#060a12] border-t border-slate-800/80 space-y-2.5">
          <p className="text-xs text-slate-200 leading-relaxed">{description}</p>
          {actions && <div>{actions}</div>}
        </div>

        {footerContent && (
          <div className="px-4 sm:px-6 lg:px-8 pb-5 sm:pb-6 bg-[#060a12]">{footerContent}</div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      data-testid={testId}
      className={`w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#05080f] shadow-2xl shadow-black/50 ${className}`}
    >
      {/* Full-width uncropped artwork container — exact natural aspect ratio, all 4 edges visible */}
      <div className="relative w-full overflow-hidden bg-[#05080f]">
        <picture className="block w-full select-none">
          {webpSrcSet && <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />}
          <img
            src={imgSrc}
            alt={alt}
            width={width}
            height={height}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            data-testid={imageTestId}
            className="block w-full h-auto object-contain object-center"
          />
        </picture>
        {/* Subtle bottom feather blending seamlessly into the integrated banner band without covering artwork subjects */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-4 sm:h-7 bg-gradient-to-t from-[#05080f] via-[#05080f]/55 to-transparent"
        />
      </div>

      {/* Integrated Hero Caption & CTA Band inside the unified banner frame (0% overlap on faces, logos, kits & baked-in artwork text) */}
      <div className="relative z-10 bg-gradient-to-b from-[#05080f] via-[#060a12] to-[#080d17] px-4 py-4 sm:px-7 sm:py-6 lg:px-9 lg:py-7 space-y-4">
        {(eyebrow || topMetaRight) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {eyebrow && (
              <div className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.15em] text-cyan-300">
                {eyebrow}
              </div>
            )}
            {topMetaRight && <div className="shrink-0">{topMetaRight}</div>}
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
          <div className="space-y-2 sm:space-y-2.5 max-w-3xl min-w-0">
            <h1
              id={headingId}
              className="text-xl min-[375px]:text-2xl sm:text-3xl lg:text-[2.25rem] font-extrabold text-white tracking-tight leading-[1.18] text-balance break-words"
            >
              {heading}
            </h1>
            <p className="text-xs min-[375px]:text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl break-words">
              {description}
            </p>
          </div>

          {actions && <div className="shrink-0">{actions}</div>}
        </div>

        {footerContent && (
          <div className="pt-3 border-t border-slate-800/80">{footerContent}</div>
        )}
      </div>
    </section>
  );
};

interface HeroCoverSliderProps {
  className?: string;
}

/**
 * Standalone uncropped 16:9 cover slider with controls placed cleanly below the image.
 */
export const HeroCoverSlider: React.FC<HeroCoverSliderProps> = ({ className = '' }) => {
  const { language } = useGeoLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [fallbackSlides, setFallbackSlides] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const totalSlides = HERO_SLIDE_CONFIGS.length;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [activeIndex, totalSlides]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % totalSlides);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 36) return;
    if (delta < 0) goNext();
    else goPrev();
  };

  return (
    <div
      data-testid="hero-cover-slider"
      className={`w-full overflow-hidden rounded-xl border border-slate-700/70 bg-[#04070c] shadow-2xl shadow-black/50 select-none ${className}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full aspect-[16/9] overflow-hidden bg-[#04070c]">
        {HERO_SLIDE_CONFIGS.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const imgSrc = fallbackSlides[idx] ? slide.fallbackUrl : slide.localWebp1600;
          return (
            <img
              key={slide.id}
              src={imgSrc}
              alt={isCurrent ? getLocalizedMediaText(slide.alt, language) : ''}
              aria-hidden={!isCurrent}
              width={1600}
              height={900}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'low'}
              referrerPolicy="no-referrer"
              onError={() =>
                setFallbackSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }))
              }
              className={`absolute inset-0 w-full h-full object-contain object-center transition-opacity duration-500 ease-in-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            />
          );
        })}
      </div>

      <div className="px-3 py-2 bg-[#060a12] border-t border-slate-800 flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Hero showcase slides"
          className="flex items-center gap-1.5"
        >
          {HERO_SLIDE_CONFIGS.map((slide, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Slide ${idx + 1} of ${totalSlides}`}
                onClick={() => setActiveIndex(idx)}
                className="min-h-[28px] px-1 flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isCurrent
                      ? 'w-6 bg-cyan-300'
                      : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="w-8 h-8 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="w-8 h-8 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const HeroMobileCoverBanner: React.FC = () => {
  return <HeroCoverSlider className="md:hidden rounded-none border-x-0 border-t-0" />;
};

export default ResponsiveMarketingImage;
