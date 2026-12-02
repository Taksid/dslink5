import React, { useEffect, useMemo, useState } from 'react';
import {
  getLocalizedProductAlt,
  getProductMedia,
  type ProductGalleryPhoto,
  type ProductMediaRecord,
} from '../lib/productMedia';

export interface ProductImageFrameProps {
  /** Optional catalog product ID used to resolve responsive WebP/JPEG from PRODUCT_MEDIA_REGISTRY */
  productId?: string;
  /** Optional explicit media record */
  media?: ProductMediaRecord | null;
  /** Optional explicit gallery photo (e.g. active thumbnail on PDP) */
  photo?: ProductGalleryPhoto | null;
  /** Explicit flag for SKUs awaiting an approved real DSLink product photo */
  awaitingApprovedPhoto?: boolean;
  /** Hardware specs rendered in text-only mode when awaiting an approved photo */
  specs?: string[];
  /** Product title rendered in text-only mode */
  productName?: string;
  /** SKU label rendered in text-only mode */
  sku?: string;
  /** Language code for localized alt text */
  lang?: string;
  /** Primary selected variant image URL (legacy prop, still supported) */
  variantImage?: string | null;
  /** Parent product image URL (legacy prop) */
  parentImage?: string | null;
  /** Final fallback image URL (legacy prop) */
  fallbackImage?: string | null;
  alt: string;
  /** Container aspect/height class keeping frame bounded with zero layout shift */
  aspectClass?: string;
  /** Optional padding inside the studio frame */
  paddingClass?: string;
  /** Optional extra className on outer frame */
  className?: string;
  /** Use eager loading & high fetchPriority for primary above-the-fold product image */
  eager?: boolean;
  /** Responsive sizes attribute for <picture> WebP srcset */
  sizes?: string;
  /** Set object-cover vs object-contain (defaults to object-contain so full hardware stays visible) */
  fit?: 'contain' | 'cover';
  /** Compact mode for small 3-column product grid cards on mobile and desktop */
  compact?: boolean;
}

export const PRODUCT_IMAGE_UNAVAILABLE_BN = 'অ্যাপ্রুভড পণ্যের ছবি অপেক্ষমাণ';

function sanitizeUrl(url?: string | null): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/**
 * Bounded DSLink product hardware media frame.
 * - Uses verified approved catalog photos from PRODUCT_MEDIA_REGISTRY with responsive WebP <picture> + JPEG fallback and reserved 1254x1254 dimensions (zero CLS).
 * - Renders a clean text-only hardware specification card when a SKU is flagged `awaitingApprovedPhoto` (never displays mock/stock photos or broken icons).
 */
export const ProductImageFrame: React.FC<ProductImageFrameProps> = ({
  productId,
  media,
  photo,
  awaitingApprovedPhoto,
  specs,
  productName,
  sku,
  lang = 'en',
  variantImage,
  parentImage,
  fallbackImage,
  alt,
  aspectClass = 'aspect-square',
  paddingClass = 'p-2.5 sm:p-3',
  className = '',
  eager = false,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 420px',
  fit = 'contain',
  compact = false,
}) => {
  const resolvedMedia = useMemo(() => {
    if (media) return media;
    if (productId) return getProductMedia(productId);
    return null;
  }, [media, productId]);

  const isAwaitingPhoto = Boolean(
    awaitingApprovedPhoto || resolvedMedia?.awaitingApprovedPhoto
  );

  const activePhoto: ProductGalleryPhoto | null = useMemo(() => {
    if (isAwaitingPhoto) return null;
    if (photo) return photo;
    if (resolvedMedia?.primaryPhoto) return resolvedMedia.primaryPhoto;
    return null;
  }, [isAwaitingPhoto, photo, resolvedMedia]);

  const candidates = useMemo(() => {
    if (isAwaitingPhoto) return [];
    const raw = [
      activePhoto?.fallbackSrc,
      variantImage,
      parentImage,
      fallbackImage,
    ];
    const unique: string[] = [];
    for (const item of raw) {
      const clean = sanitizeUrl(item);
      if (clean && !unique.includes(clean)) {
        unique.push(clean);
      }
    }
    return unique;
  }, [isAwaitingPhoto, activePhoto, variantImage, parentImage, fallbackImage]);

  const candidateKey = candidates.join('|');
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setFailedAll(candidates.length === 0);
  }, [candidateKey, candidates.length]);

  const activeSrc = !failedAll ? candidates[candidateIndex] : undefined;
  const resolvedAlt =
    alt?.trim() ||
    getLocalizedProductAlt(activePhoto, lang, productName || 'Starlink Hardware Kit');

  const handleImageError = () => {
    if (candidateIndex + 1 < candidates.length) {
      setCandidateIndex((prev) => prev + 1);
    } else {
      setFailedAll(true);
    }
  };

  if (isAwaitingPhoto || !activeSrc) {
    const displaySpecs = specs && specs.length > 0 ? specs : resolvedMedia?.specsSummary || [];
    const displaySku = sku || resolvedMedia?.sku;
    const displayName = productName || alt || 'Starlink Hardware';

    if (compact) {
      return (
        <div
          className={`relative w-full overflow-hidden rounded-lg border border-slate-800/90 bg-gradient-to-b from-[#0e1627] to-[#070b12] flex flex-col items-center justify-center p-2 text-center gap-1 ${aspectClass} ${className}`}
          data-product-image-frame="true"
          data-awaiting-approved-photo="true"
          role="img"
          aria-label={displayName}
        >
          <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-cyan-300/90 truncate max-w-full">
            {displaySku || 'DSLINK'}
          </span>
          <span className="text-[10px] sm:text-xs font-semibold text-slate-200 leading-tight line-clamp-2 break-words">
            {displayName}
          </span>
          <span className="text-[9px] font-mono text-slate-400">
            {lang === 'bn' ? 'অফিসিয়াল হার্ডওয়্যার' : 'Official Hardware'}
          </span>
        </div>
      );
    }

    return (
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-slate-800/90 bg-gradient-to-b from-[#0b1220] to-[#070b12] flex flex-col justify-between p-4 sm:p-5 text-left ${aspectClass} ${className}`}
        data-product-image-frame="true"
        data-awaiting-approved-photo="true"
        role="region"
        aria-label={`${displayName} — awaiting approved product photo`}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {displaySku ? (
              <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded">
                {displaySku}
              </span>
            ) : null}
            <span className="text-[11px] font-medium text-amber-300/90 bg-amber-500/10 border border-amber-400/25 px-2 py-0.5 rounded">
              {lang === 'bn' ? PRODUCT_IMAGE_UNAVAILABLE_BN : 'Awaiting approved photo'}
            </span>
          </div>
          <h4 className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
            {displayName}
          </h4>
        </div>

        {displaySpecs.length > 0 ? (
          <ul className="space-y-1.5 my-2 text-xs text-slate-300 leading-relaxed">
            {displaySpecs.slice(0, 3).map((spec, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                <span className="line-clamp-2">{spec}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">
            {lang === 'bn'
              ? 'অফিসিয়াল হার্ডওয়্যার স্পেসিফিকেশনসহ ভেরিফায়েড স্টক।'
              : 'Verified DSLink catalog SKU. Real studio photo pending approval.'}
          </p>
        )}

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <span>DEVSPARK LINK</span>
          <span className="font-mono">Verified Spec Card</span>
        </div>
      </div>
    );
  }

  const useWebpPicture =
    Boolean(activePhoto?.webpSrcSet && /\.webp/i.test(activePhoto.webpSrcSet)) &&
    activeSrc === activePhoto?.fallbackSrc;
  const isDarkSurface = activePhoto?.surface === 'dark';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-800/90 bg-[#070b12] flex items-center justify-center ${aspectClass} ${className}`}
      data-product-image-frame="true"
      data-approved-photo="true"
    >
      <div
        className={`w-full h-full flex items-center justify-center ${
          isDarkSurface ? 'bg-[#1c1e22]' : 'bg-white'
        }`}
      >
        {useWebpPicture && activePhoto ? (
          <picture className="w-full h-full flex items-center justify-center">
            <source type="image/webp" srcSet={activePhoto.webpSrcSet} sizes={sizes} />
            <img
              src={activeSrc}
              alt={resolvedAlt}
              width={activePhoto.width}
              height={activePhoto.height}
              loading={eager ? 'eager' : 'lazy'}
              decoding={eager ? 'sync' : 'async'}
              fetchPriority={eager ? 'high' : undefined}
              referrerPolicy="no-referrer"
              onError={handleImageError}
              className={`w-full h-full ${fit === 'cover' ? 'object-cover' : `object-contain ${paddingClass}`} select-none`}
            />
          </picture>
        ) : (
          <img
            src={activeSrc}
            alt={resolvedAlt}
            width={activePhoto?.width || 1254}
            height={activePhoto?.height || 1254}
            loading={eager ? 'eager' : 'lazy'}
            decoding={eager ? 'sync' : 'async'}
            fetchPriority={eager ? 'high' : undefined}
            referrerPolicy="no-referrer"
            onError={handleImageError}
            className={`w-full h-full ${fit === 'cover' ? 'object-cover' : `object-contain ${isDarkSurface ? 'p-1' : paddingClass}`} select-none`}
          />
        )}
      </div>
    </div>
  );
};

export default ProductImageFrame;
