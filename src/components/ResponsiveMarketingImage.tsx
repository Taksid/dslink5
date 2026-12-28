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
  decorative?: boolean;
  altOverride?: string;
  sizes?: string;
  priority?: boolean;
  fit?: 'contain' | 'cover';
  imgClassName?: string;
  className?: string;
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
        className={`w-full h-full bg-[#04070c] flex items-center justify-center ${className}`}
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
  overlayZone: HeroOverlayZone;
  desktopScrimBackground: string;
  mobileObjectPositionClass: string;
  desktopObjectPositionClass: string;
  alt: {
    en: string;
    bn: string;
    my: string;
  };
}

const OVERLAY_ZONE_CONFIG: Record<
  HeroOverlayZone,
  {
    maxWidthClass: string;
    defaultScrim: string;
  }
> = {
  'top-left': {
    maxWidthClass: 'max-w-[56%] sm:max-w-[48%]',
    defaultScrim:
      'radial-gradient(ellipse 68% 76% at 14% 22%, rgba(4,7,12,0.84) 0%, rgba(4,7,12,0.56) 46%, rgba(4,7,12,0.0) 80%)',
  },
  'top-left-narrow': {
    maxWidthClass: 'max-w-[54%] sm:max-w-[43%]',
    defaultScrim:
      'radial-gradient(ellipse 58% 72% at 12% 20%, rgba(4,7,12,0.86) 0%, rgba(4,7,12,0.58) 44%, rgba(4,7,12,0.0) 76%)',
  },
  'top-left-wide': {
    maxWidthClass: 'max-w-[60%] sm:max-w-[52%]',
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
      en: 'DevSpark Link Starlink Mini, Standard 4X, and Flat High Performance kits at Sundarbans outpost',
      bn: 'সুন্দরবনে DevSpark Link ও Starlink কিট',
      my: 'ဆွန်ဒါဘန်တွင် Starlink စက်များ',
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
      en: 'Starlink home internet installation in rural Bangladesh',
      bn: 'গ্রামীণ বাংলাদেশে স্টারলিংক সংযোগ',
      my: 'ဘင်္ဂလားဒေ့ရှ် ကျေးလက်မိသားစု Starlink',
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
      en: 'Starlink rooftop setup in Dhaka',
      bn: 'ঢাকা রুফটপ স্টারলিংক সেটআপ',
      my: 'ဒါကာမြို့ Starlink စက်များ',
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
      en: 'Maritime Starlink terminal on ocean vessel',
      bn: 'সমুদ্রগামী জাহাজে স্টারলিংক',
      my: 'ပင်လယ်ပြင် Starlink စက်',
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
      en: 'Portable Starlink kits in hill tracts',
      bn: 'পাহাড়ি অঞ্চলে পোর্টেবল স্টারলিংক',
      my: 'တောင်တန်းဒေသ Starlink စက်များ',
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
      en: 'Coastal Bangladesh Starlink kit',
      bn: 'উপকূলীয় বাংলাদেশে স্টারলিংক',
      my: 'ကမ်းခြေ Starlink စက်',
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
 * Clean Homepage Hero Slider: Headline + 2 Primary Action Buttons (no explanatory paragraph overlay).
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

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % totalSlides);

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
          headline: 'Starlink কিট ও রেন্টাল',
          primaryCta: 'কিট দেখুন',
          secondaryCta: 'রেন্টাল',
          prevLabel: 'আগের স্লাইড',
          nextLabel: 'পরের স্লাইড',
        }
      : {
          headline: 'Starlink Kits & Rental',
          primaryCta: 'View Kits',
          secondaryCta: 'Rental',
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
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#04070c] select-none ${className}`}
    >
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

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: activeSlide.desktopScrimBackground || zoneMeta.defaultScrim }}
        />

        <div className="absolute inset-0 z-30 flex items-start justify-start pointer-events-none p-3 sm:p-8 lg:p-10">
          <div className={`${zoneMeta.maxWidthClass} space-y-2 sm:space-y-4 pointer-events-auto`}>
            <h1
              id="home-hero-heading"
              className="text-[15px] min-[390px]:text-lg sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
            >
              {heroCopy.headline}
            </h1>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
              <a
                href={hrefFor('/kits')}
                onClick={(e) => handleLinkClick(e, '/kits')}
                data-testid="hero-cta-kits"
                className="inline-flex items-center justify-center rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold transition-colors whitespace-nowrap gap-1.5 px-3 py-1.5 sm:min-h-[42px] sm:px-5 text-xs sm:text-sm"
              >
                <span>{heroCopy.primaryCta}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={hrefFor('/rental')}
                onClick={(e) => handleLinkClick(e, '/rental')}
                data-testid="hero-cta-rental"
                className="inline-flex items-center justify-center rounded-lg border border-white/30 bg-[#04070c]/80 hover:border-cyan-300 text-white font-semibold transition-colors whitespace-nowrap px-3 py-1.5 sm:min-h-[42px] sm:px-5 text-xs sm:text-sm"
              >
                <span>{heroCopy.secondaryCta}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Slim Carousel Bar */}
      <div
        data-testid="hero-carousel-controls"
        className="px-3.5 py-1.5 bg-[#060a12] border-t border-slate-800/80 flex items-center justify-between gap-3"
      >
        <div role="tablist" aria-label="Hero showcase slides" className="flex items-center gap-1">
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
                className="min-h-[28px] px-1 flex items-center justify-center cursor-pointer rounded-md"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isCurrent ? 'w-5 bg-cyan-300' : 'w-1.5 bg-white/40 hover:bg-white/75'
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
            aria-label={heroCopy.prevLabel}
            data-testid="hero-prev-slide"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label={heroCopy.nextLabel}
            data-testid="hero-next-slide"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};

interface PromotionalCoverHeroProps {
  mediaKey: MarketingImageKey;
  heading: React.ReactNode;
  description?: React.ReactNode;
  overlayZone?: HeroOverlayZone;
  mobileObjectPositionClass?: string;
  desktopObjectPositionClass?: string;
  desktopScrimBackground?: string;
  actions?: React.ReactNode;
  className?: string;
  testId?: string;
}

/**
 * Clean uncropped promotional cover hero (minimal heading + actions, no verbose paragraph walls).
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
      className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#04070c] ${className}`}
    >
      <div className="relative w-full overflow-hidden bg-[#04070c]">
        <ResponsiveMarketingImage
          mediaKey={mediaKey}
          priority
          fit="contain"
          sizes="(max-width: 1200px) 100vw, 1150px"
          imgClassName="w-full h-auto block"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{ background: scrimStyle }}
        />

        <div className="absolute inset-0 z-20 flex items-start justify-start p-3 sm:p-7 md:p-9 pointer-events-none">
          <div className={`${zoneMeta.maxWidthClass} pointer-events-auto space-y-2 sm:space-y-3`}>
            <h1 className="text-sm min-[390px]:text-base sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
              {heading}
            </h1>
            {description && (
              <p className="hidden sm:block text-xs sm:text-sm text-slate-200 max-w-[40ch] line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                {description}
              </p>
            )}
            {actions && <div className="pt-0.5">{actions}</div>}
          </div>
        </div>
      </div>
    </section>
  );
};

interface FullFrameArtworkHeroProps {
  imgSrc: string;
  webpSrcSet?: string;
  sizes?: string;
  alt: string;
  width: number;
  height: number;
  layoutMode?: 'overlay' | 'integrated-dock';
  overlayZone?: HeroOverlayZone;
  scrimBackground?: string;
  eyebrow?: React.ReactNode;
  topMetaRight?: React.ReactNode;
  heading: React.ReactNode;
  headingId?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  footerContent?: React.ReactNode;
  testId?: string;
  imageTestId?: string;
  className?: string;
}

/**
 * Slim full-frame hero artwork with clean minimal caption band (no heavy prose strips).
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
        className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#04070c] ${className}`}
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

          <div className="absolute inset-0 z-20 flex items-start justify-start p-3 sm:p-7 md:p-9 pointer-events-none">
            <div className={`${zoneMeta.maxWidthClass} pointer-events-auto space-y-2`}>
              {eyebrow && (
                <div className="hidden sm:block text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-300">
                  {eyebrow}
                </div>
              )}
              <h1
                id={headingId}
                className="text-sm min-[390px]:text-base sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
              >
                {heading}
              </h1>
              {actions && <div className="pt-0.5">{actions}</div>}
            </div>
          </div>
        </div>
        {footerContent && (
          <div className="px-4 py-3 bg-[#060a12] border-t border-slate-800/80">{footerContent}</div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      data-testid={testId}
      className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#05080f] ${className}`}
    >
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#05080f] to-transparent"
        />
      </div>

      <div className="relative z-10 bg-[#060a12] px-4 py-3.5 sm:px-6 sm:py-4 space-y-2.5">
        {(eyebrow || topMetaRight) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {eyebrow && (
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-300">
                {eyebrow}
              </div>
            )}
            {topMetaRight && <div className="shrink-0">{topMetaRight}</div>}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h1
              id={headingId}
              className="text-lg sm:text-2xl font-extrabold text-white tracking-tight leading-tight text-balance break-words"
            >
              {heading}
            </h1>
            {description && (
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl line-clamp-1">
                {description}
              </p>
            )}
          </div>

          {actions && <div className="shrink-0">{actions}</div>}
        </div>

        {footerContent && (
          <div className="pt-2.5 border-t border-slate-800/80">{footerContent}</div>
        )}
      </div>
    </section>
  );
};

interface HeroCoverSliderProps {
  className?: string;
}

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
      className={`w-full overflow-hidden rounded-xl border border-slate-800 bg-[#04070c] select-none ${className}`}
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

      <div className="px-3 py-1.5 bg-[#060a12] border-t border-slate-800 flex items-center justify-between gap-2">
        <div role="tablist" aria-label="Hero showcase slides" className="flex items-center gap-1.5">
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
                    isCurrent ? 'w-5 bg-cyan-300' : 'w-1.5 bg-white/40 hover:bg-white/70'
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
            className="w-7 h-7 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="w-7 h-7 rounded-full bg-[#0b0f17] hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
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
