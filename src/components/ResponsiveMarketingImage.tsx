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
  sizes = '(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 420px',
  priority = false,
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
    <picture className={`block w-full h-full ${className}`}>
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
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${
          objectPositionClass || asset.objectPositionClass
        } ${imgClassName}`}
      />
    </picture>
  );
};

/**
 * Dedicated homepage Hero background <picture> (legacy reference kept intact for secondary imports).
 */
export const HeroMarketingPicture: React.FC = () => {
  const asset = MARKETING_MEDIA['dhaka-rooftop-hero'];

  return (
    <picture className="block w-full h-full">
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
        className="w-full h-full object-cover object-center opacity-50 blur-[6px] scale-110 md:opacity-100 md:blur-0 md:scale-100 md:object-[55%_42%]"
      />
    </picture>
  );
};

export interface HeroSlideConfig {
  id: string;
  localWebp800: string;
  localWebp1600: string;
  fallbackUrl: string;
  /** Mobile focal crop tuned per slide so faces & Starlink kits remain visible above the overlay text */
  mobileObjectPositionClass: string;
  /** Desktop focal crop keeping people (right) and Starlink kits (bottom) balanced while left sky holds text */
  desktopObjectPositionClass: string;
  /** Per-slide desktop dark directional gradient scrim behind the overlaid left copy */
  desktopScrimBackground: string;
  /** Localized accessible alt description */
  alt: {
    en: string;
    bn: string;
    my: string;
  };
}

/**
 * All 6 original homepage carousel photographs — inspected individually for quiet text zones,
 * face visibility, and Starlink kit framing across narrow mobile (320px–390px) and desktop widths.
 */
export const HERO_SLIDE_CONFIGS: readonly HeroSlideConfig[] = [
  {
    id: 'sundarbans-outpost',
    localWebp800: '/assets/hero/hero-slide-0-800.webp',
    localWebp1600: '/assets/hero/hero-slide-0-1600.webp',
    fallbackUrl: 'https://i.ibb.co.com/mCMtyFPR/7fb3e93a-d45f-4c2c-bdf5-75caf4b879ac.png',
    mobileObjectPositionClass: 'object-[66%_24%]',
    desktopObjectPositionClass: 'md:object-[55%_42%]',
    desktopScrimBackground:
      'linear-gradient(106deg, rgba(4,7,12,0.92) 0%, rgba(4,7,12,0.74) 34%, rgba(4,7,12,0.22) 56%, rgba(4,7,12,0.04) 76%)',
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
    mobileObjectPositionClass: 'object-[68%_24%]',
    desktopObjectPositionClass: 'md:object-[54%_40%]',
    desktopScrimBackground:
      'linear-gradient(104deg, rgba(4,7,12,0.92) 0%, rgba(4,7,12,0.74) 29%, rgba(4,7,12,0.18) 47%, rgba(4,7,12,0.03) 66%)',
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
    mobileObjectPositionClass: 'object-[72%_22%]',
    desktopObjectPositionClass: 'md:object-[54%_42%]',
    desktopScrimBackground:
      'linear-gradient(106deg, rgba(4,7,12,0.84) 0%, rgba(4,7,12,0.58) 34%, rgba(4,7,12,0.14) 58%, rgba(4,7,12,0.02) 78%)',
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
    mobileObjectPositionClass: 'object-[70%_20%]',
    desktopObjectPositionClass: 'md:object-[54%_38%]',
    desktopScrimBackground:
      'linear-gradient(106deg, rgba(4,7,12,0.86) 0%, rgba(4,7,12,0.60) 34%, rgba(4,7,12,0.14) 56%, rgba(4,7,12,0.02) 76%)',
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
    mobileObjectPositionClass: 'object-[72%_20%]',
    desktopObjectPositionClass: 'md:object-[54%_38%]',
    desktopScrimBackground:
      'linear-gradient(106deg, rgba(4,7,12,0.78) 0%, rgba(4,7,12,0.50) 36%, rgba(4,7,12,0.12) 60%, rgba(4,7,12,0.02) 80%)',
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
    mobileObjectPositionClass: 'object-[68%_32%]',
    desktopObjectPositionClass: 'md:object-[54%_42%]',
    desktopScrimBackground:
      'linear-gradient(122deg, rgba(4,7,12,0.90) 0%, rgba(4,7,12,0.66) 28%, rgba(4,7,12,0.18) 48%, rgba(4,7,12,0.02) 68%)',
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
 * Single merged DSLink homepage hero carousel:
 * - Uses all 6 existing homepage carousel photos with per-slide focal crops & dark gradient scrims.
 * - Live HTML headline, concise description, and 2 shopping buttons directly over the active slide.
 * - Prioritizes loading slide 0 (eager + fetchPriority="high") and lazy-loads slides 1–5.
 * - Keeps carousel prev/next arrows and slide indicators in a dedicated bottom control row clear of text/buttons.
 */
export const StorefrontHeroOverlaySlider: React.FC<StorefrontHeroOverlaySliderProps> = ({
  onNavigate,
  className = '',
}) => {
  const { language } = useGeoLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedIndices, setLoadedIndices] = useState<Record<number, boolean>>({ 0: true });
  const [fallbackSlides, setFallbackSlides] = useState<Record<number, boolean>>({});
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const totalSlides = HERO_SLIDE_CONFIGS.length;
  const activeSlide = HERO_SLIDE_CONFIGS[activeIndex] || HERO_SLIDE_CONFIGS[0];

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Lazily mark current and next slide for loading once needed (slide 0 always starts eager)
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
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#04070c] shadow-2xl shadow-black/50 select-none min-h-[455px] sm:min-h-[485px] md:min-h-[470px] lg:min-h-[540px] xl:min-h-[580px] flex flex-col justify-end md:justify-between ${className}`}
    >
      {/* Background Active Image Layer:
          - Mobile (< md): Occupies upper 250px/290px so people's faces AND Starlink kits remain clearly visible,
            then seamlessly feathers into the dark floor beneath the overlaid live HTML copy.
          - Desktop (md+): Full-bleed across the entire reserved hero frame while left text sits over quiet sky/water. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[265px] min-[375px]:h-[285px] sm:h-[310px] md:inset-0 md:h-full overflow-hidden bg-[#04070c]"
      >
        {HERO_SLIDE_CONFIGS.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const shouldRender = idx === 0 || Boolean(loadedIndices[idx]) || isCurrent;
          if (!shouldRender) return null;

          const altText = isCurrent ? getLocalizedMediaText(slide.alt, language) : '';
          const useFallback = Boolean(fallbackSlides[idx]);

          return (
            <picture
              key={slide.id}
              className={`block absolute inset-0 w-full h-full transition-opacity duration-700 ease-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
            >
              {!useFallback && (
                <source
                  type="image/webp"
                  srcSet={`${slide.localWebp800} 800w, ${slide.localWebp1600} 1600w`}
                  sizes="(max-width: 768px) 100vw, 1240px"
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
                onError={() =>
                  setFallbackSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }))
                }
                className={`w-full h-full object-cover ${slide.mobileObjectPositionClass} ${slide.desktopObjectPositionClass}`}
              />
            </picture>
          );
        })}

        {/* Mobile bottom feather gradient: smoothly dissolves photo edge into dark hero floor behind live HTML headline */}
        <div
          className="md:hidden absolute inset-x-0 bottom-0 h-[130px] z-20"
          style={{
            background:
              'linear-gradient(to top, #04070c 0%, rgba(4,7,12,0.95) 26%, rgba(4,7,12,0.68) 56%, rgba(4,7,12,0.22) 82%, rgba(4,7,12,0) 100%)',
          }}
        />

        {/* Desktop per-slide directional dark gradient scrim behind the quiet left text area */}
        <div
          className="hidden md:block absolute inset-0 z-20 transition-opacity duration-500"
          style={{ background: activeSlide.desktopScrimBackground }}
        />

        {/* Subtle bottom scrim on desktop strictly for slide indicator legibility */}
        <div className="hidden md:block absolute inset-x-0 bottom-0 h-20 z-20 bg-gradient-to-t from-[#04070c]/75 via-[#04070c]/20 to-transparent" />
      </div>

      {/* Live HTML Overlay Content:
          - Mobile (< md): Positioned cleanly over the feathered bottom zone of the active photo
            so faces and Starlink kits stay crisp above the headline with zero hard seam.
          - Desktop (md+): Anchored in the quiet upper-left zone (max-w-[430px] lg:max-w-[475px])
            so faces on the right and all 3 Starlink kits along the bottom remain unobstructed. */}
      <div className="relative z-30 flex-1 flex flex-col justify-end md:justify-between px-4 pb-4 pt-[192px] min-[375px]:pt-[210px] sm:px-6 sm:pb-5 sm:pt-[234px] md:px-10 md:py-9 lg:px-12 lg:py-11">
        <div className="max-w-full md:max-w-[420px] lg:max-w-[475px] space-y-2.5 sm:space-y-3.5">
          <h1
            id="home-hero-heading"
            className="text-[1.625rem] min-[375px]:text-[1.75rem] sm:text-3xl lg:text-[2.65rem] font-bold text-white tracking-tight leading-[1.12] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
          >
            {heroCopy.headline}
          </h1>
          <p className="text-sm sm:text-[15px] lg:text-base text-slate-200 max-w-[38ch] leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.75)]">
            {heroCopy.description}
          </p>

          {/* Two Shopping Buttons: stack cleanly on <=374px, sit side by side comfortably at 375px+ when both fit */}
          <div className="pt-1.5 flex flex-col min-[375px]:flex-row flex-wrap items-stretch min-[375px]:items-center gap-2.5 sm:gap-3">
            <a
              href={hrefFor('/kits')}
              onClick={(e) => handleLinkClick(e, '/kits')}
              data-testid="hero-cta-kits"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#04070c] text-[#04131a] font-bold text-sm transition-colors whitespace-nowrap"
            >
              <span>{heroCopy.primaryCta}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <a
              href={hrefFor('/rental')}
              onClick={(e) => handleLinkClick(e, '/rental')}
              data-testid="hero-cta-rental"
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-lg border border-white/25 bg-[#04070c]/80 hover:bg-[#0b1320] hover:border-cyan-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 text-white font-semibold text-sm transition-colors whitespace-nowrap backdrop-blur-xs"
            >
              <span>{heroCopy.secondaryCta}</span>
            </a>
          </div>
        </div>

        {/* Dedicated Bottom Carousel Controls Bar:
            Always positioned strictly below the text & buttons (never overlapping copy or faces) */}
        <div
          data-testid="hero-carousel-controls"
          className="mt-4 pt-3 md:mt-6 md:pt-0 border-t border-white/10 md:border-t-0 flex items-center justify-between gap-3"
        >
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
                  className="min-h-[32px] px-1 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-md"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      isCurrent
                        ? 'w-6 bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]'
                        : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label={heroCopy.prevLabel}
              data-testid="hero-prev-slide"
              className="w-10 h-10 rounded-full bg-[#04070c]/80 hover:bg-slate-900 border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer backdrop-blur-xs"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={heroCopy.nextLabel}
              data-testid="hero-next-slide"
              className="w-10 h-10 rounded-full bg-[#04070c]/80 hover:bg-slate-900 border border-white/20 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer backdrop-blur-xs"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

interface PromotionalCoverHeroProps {
  mediaKey: MarketingImageKey;
  heading: React.ReactNode;
  description: React.ReactNode;
  mobileObjectPositionClass?: string;
  desktopObjectPositionClass?: string;
  desktopScrimBackground?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Shared promotional cover hero overlay for secondary DSLink landing pages
 * (Roaming, Worldwide Delivery, 24-Month Warranty).
 * Places live HTML heading + concise copy directly over the quiet upper-left image zone
 * on desktop, and below a clean uncropped photo band with feathered transition on narrow mobile.
 */
export const PromotionalCoverHero: React.FC<PromotionalCoverHeroProps> = ({
  mediaKey,
  heading,
  description,
  mobileObjectPositionClass = 'object-[70%_22%]',
  desktopObjectPositionClass = 'md:object-[55%_22%]',
  desktopScrimBackground = 'linear-gradient(108deg, rgba(4,7,12,0.92) 0%, rgba(4,7,12,0.72) 38%, rgba(4,7,12,0.22) 60%, rgba(4,7,12,0.04) 80%)',
  actions,
  className = '',
}) => {
  return (
    <section
      className={`relative w-full overflow-hidden rounded-2xl border border-white/15 bg-[#04070c] shadow-xl shadow-black/40 min-h-[380px] sm:min-h-[410px] md:min-h-[360px] lg:min-h-[410px] flex flex-col justify-end md:justify-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[240px] sm:h-[275px] md:inset-0 md:h-full overflow-hidden bg-[#04070c]"
      >
        <ResponsiveMarketingImage
          mediaKey={mediaKey}
          priority
          sizes="(max-width: 768px) 100vw, 1150px"
          objectPositionClass={`${mobileObjectPositionClass} ${desktopObjectPositionClass}`}
        />
        <div
          className="md:hidden absolute inset-x-0 bottom-0 h-[112px]"
          style={{
            background:
              'linear-gradient(to top, #04070c 0%, rgba(4,7,12,0.95) 28%, rgba(4,7,12,0.65) 58%, rgba(4,7,12,0.20) 84%, rgba(4,7,12,0) 100%)',
          }}
        />
        <div
          className="hidden md:block absolute inset-0"
          style={{ background: desktopScrimBackground }}
        />
      </div>

      <div className="relative z-10 px-4 pb-5 pt-[174px] sm:px-6 sm:pb-6 sm:pt-[204px] md:px-9 md:py-10 lg:px-11 lg:py-12">
        <div className="max-w-full md:max-w-[520px] lg:max-w-[560px] space-y-3">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-[1.15] text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
            {heading}
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.75)]">
            {description}
          </p>
          {actions && <div className="pt-1">{actions}</div>}
        </div>
      </div>
    </section>
  );
};

interface HeroCoverSliderProps {
  className?: string;
}

/**
 * Standalone cover slider kept exported for backwards compatibility across secondary views.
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
    }, 4000);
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
      className={`group relative w-full overflow-hidden rounded-xl border border-slate-700/70 bg-[#070b12] shadow-2xl shadow-black/50 select-none ${className}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] overflow-hidden bg-[#070b12]">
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
              onError={() =>
                setFallbackSlides((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }))
              }
              className={`absolute inset-0 w-full h-full object-cover ${slide.mobileObjectPositionClass} ${slide.desktopObjectPositionClass} transition-opacity duration-700 ease-in-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            />
          );
        })}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 z-20 bg-gradient-to-t from-[#04070c]/90 via-[#04070c]/35 to-transparent"
        />

        <div
          role="tablist"
          aria-label="Hero showcase slides"
          className="absolute bottom-3 inset-x-0 z-30 flex items-center justify-center gap-1.5 px-4"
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
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  isCurrent
                    ? 'w-6 bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                    : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const HeroMobileCoverBanner: React.FC = () => {
  return <HeroCoverSlider className="md:hidden rounded-none border-x-0 border-t-0" />;
};

export default ResponsiveMarketingImage;
