import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { ProductImageFrame } from './ProductImageFrame';
import {
  getLocalizedProductAlt,
  type ProductGalleryPhoto,
  type ProductMediaRecord,
} from '../lib/productMedia';

export interface ProductImageGalleryProps {
  productId: string;
  productName: string;
  sku?: string;
  awaitingApprovedPhoto?: boolean;
  media?: ProductMediaRecord | null;
  galleryPhotos: ProductGalleryPhoto[];
  activePhotoIndex: number;
  onChangeIndex: (index: number) => void;
  fallbackImage?: string | null;
  fallbackAlt?: string;
  lang?: string;
}

/**
 * Responsive DSLink Product Image Gallery.
 * - Compact aspect-[4/3] framing on mobile so pricing & CTAs stay higher above the fold.
 * - Touch-swipe navigation between gallery slides without blocking vertical page scroll.
 * - Tap-to-zoom fullscreen lightbox with 1x/2x toggle, drag pan, and keyboard support.
 * - Consistent touch-friendly horizontal thumbnail strip for 2+ images.
 */
export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  productId,
  productName,
  sku,
  awaitingApprovedPhoto,
  media,
  galleryPhotos,
  activePhotoIndex,
  onChangeIndex,
  fallbackImage,
  fallbackAlt,
  lang = 'en',
}) => {
  const isBn = lang === 'bn';
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null
  );

  const isAwaiting = Boolean(awaitingApprovedPhoto || media?.awaitingApprovedPhoto);
  const slidesCount = galleryPhotos.length;
  const safeIndex = slidesCount > 0 ? Math.min(Math.max(activePhotoIndex, 0), slidesCount - 1) : 0;
  const activePhoto: ProductGalleryPhoto | null =
    galleryPhotos[safeIndex] || media?.primaryPhoto || null;
  const canZoom = !isAwaiting && Boolean(activePhoto?.fallbackSrc || fallbackImage);

  const activeAlt = getLocalizedProductAlt(activePhoto, lang, fallbackAlt || productName);

  const goPrev = useCallback(() => {
    if (slidesCount <= 1) return;
    onChangeIndex((safeIndex - 1 + slidesCount) % slidesCount);
    setZoomed(false);
    setPan({ x: 0, y: 0 });
  }, [onChangeIndex, safeIndex, slidesCount]);

  const goNext = useCallback(() => {
    if (slidesCount <= 1) return;
    onChangeIndex((safeIndex + 1) % slidesCount);
    setZoomed(false);
    setPan({ x: 0, y: 0 });
  }, [onChangeIndex, safeIndex, slidesCount]);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setZoomed(false);
    setPan({ x: 0, y: 0 });
  }, []);

  const openLightbox = () => {
    if (!canZoom) return;
    setLightboxOpen(true);
    setZoomed(false);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.dataset.dsGalleryZoomOpen = 'true';
    window.dispatchEvent(new Event('dslink:ui-layout-change'));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      delete document.body.dataset.dsGalleryZoomOpen;
      window.dispatchEvent(new Event('dslink:ui-layout-change'));
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, closeLightbox, goPrev, goNext]);

  const handleStageTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || slidesCount <= 1 || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleLightboxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLightboxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || !zoomed) return;
    const maxOffset = 180;
    const nx = Math.max(-maxOffset, Math.min(maxOffset, drag.originX + (e.clientX - drag.x)));
    const ny = Math.max(-maxOffset, Math.min(maxOffset, drag.originY + (e.clientY - drag.y)));
    setPan({ x: nx, y: ny });
  };

  const handleLightboxPointerUp = () => {
    dragStartRef.current = null;
  };

  return (
    <div className="space-y-2.5 sm:space-y-3.5 min-w-0">
      {/* Main Responsive Gallery Stage */}
      <div
        className="relative group rounded-xl overflow-hidden touch-pan-y"
        onTouchStart={handleStageTouchStart}
        onTouchEnd={handleStageTouchEnd}
      >
        <div
          role={canZoom ? 'button' : undefined}
          tabIndex={canZoom ? 0 : undefined}
          aria-label={
            canZoom
              ? isBn
                ? `${productName} ছবি বড় করে দেখুন`
                : `Zoom ${productName} image`
              : undefined
          }
          onClick={canZoom ? openLightbox : undefined}
          onKeyDown={
            canZoom
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openLightbox();
                  }
                }
              : undefined
          }
          className={canZoom ? 'cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl' : ''}
        >
          <ProductImageFrame
            productId={productId}
            media={media}
            photo={activePhoto}
            productName={productName}
            sku={sku || media?.sku}
            awaitingApprovedPhoto={isAwaiting}
            lang={lang}
            variantImage={activePhoto?.fallbackSrc || fallbackImage}
            alt={activeAlt}
            aspectClass="aspect-[4/3] sm:aspect-[16/12] lg:aspect-square max-h-[310px] sm:max-h-[420px] lg:max-h-none"
            paddingClass="p-2 sm:p-4"
            eager
            className="border-slate-700/80 shadow-xl shadow-black/40"
          />
        </div>

        {/* Zoom Affordance Button */}
        {canZoom && (
          <button
            type="button"
            data-testid="gallery-zoom-btn"
            onClick={openLightbox}
            aria-label={isBn ? 'ছবি জুম করুন' : 'Zoom product image'}
            className="absolute top-2.5 right-2.5 min-w-[36px] min-h-[36px] px-2.5 rounded-full bg-[#04070c]/80 hover:bg-[#04070c] border border-slate-700/80 text-slate-200 hover:text-cyan-300 backdrop-blur-sm flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors"
          >
            <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isBn ? 'জুম' : 'Zoom'}</span>
          </button>
        )}

        {/* Slide Counter on Multi-Image Products */}
        {slidesCount > 1 && (
          <div
            aria-hidden="true"
            className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#04070c]/80 border border-slate-700/70 text-[11px] font-mono tabular-nums text-slate-200 backdrop-blur-sm"
          >
            {safeIndex + 1}/{slidesCount}
          </div>
        )}

        {/* Prev / Next Controls */}
        {slidesCount > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={isBn ? 'আগের ছবি' : 'Previous image'}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#04070c]/75 hover:bg-[#04070c] border border-slate-700/80 text-white flex items-center justify-center cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={isBn ? 'পরের ছবি' : 'Next image'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#04070c]/75 hover:bg-[#04070c] border border-slate-700/80 text-white flex items-center justify-center cursor-pointer transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Compact Swipe Dots on Mobile */}
        {slidesCount > 1 && (
          <div
            aria-hidden="true"
            className="sm:hidden absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#04070c]/75 backdrop-blur-sm border border-slate-800/80"
          >
            {galleryPhotos.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIndex ? 'w-4 bg-cyan-400' : 'w-1.5 bg-slate-500'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Consistent Touch-Friendly Thumbnail Strip */}
      {slidesCount > 1 && (
        <div
          role="tablist"
          aria-label="Product gallery views"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5 sm:grid sm:grid-cols-4 sm:gap-2.5 sm:overflow-visible"
        >
          {galleryPhotos.map((slide, idx) => {
            const selected = idx === safeIndex;
            const slideAlt = getLocalizedProductAlt(slide, lang, productName);
            return (
              <button
                key={`${slide.id}-${idx}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`View image ${idx + 1}: ${slideAlt}`}
                onClick={() => onChangeIndex(idx)}
                className={`snap-start shrink-0 w-16 h-16 sm:w-auto sm:h-auto rounded-lg overflow-hidden border transition-all cursor-pointer bg-[#070b12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  selected
                    ? 'border-cyan-400 ring-1 ring-cyan-400/60 opacity-100'
                    : 'border-slate-800 hover:border-slate-600 opacity-75 hover:opacity-100'
                }`}
              >
                <ProductImageFrame
                  photo={slide}
                  lang={lang}
                  variantImage={slide.fallbackSrc}
                  alt={slideAlt}
                  aspectClass="aspect-square"
                  paddingClass="p-1"
                  className="border-0 rounded-none"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Fullscreen Zoom & Swipe Lightbox */}
      {lightboxOpen && canZoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} image zoom`}
          data-testid="gallery-lightbox"
          className="fixed inset-0 z-[90] bg-black/95 backdrop-blur-sm flex flex-col pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800/80 shrink-0">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-white truncate">{productName}</p>
              {slidesCount > 1 && (
                <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {safeIndex + 1} / {slidesCount}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setZoomed((z) => {
                    if (z) setPan({ x: 0, y: 0 });
                    return !z;
                  });
                }}
                aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 text-slate-100 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer"
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">1×</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden sm:inline">2×</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Close image zoom"
                className="min-w-[40px] min-h-[40px] rounded-lg border border-slate-700 bg-slate-900 hover:border-rose-400 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Interactive Zoom Canvas */}
          <div
            className={`relative flex-1 overflow-hidden flex items-center justify-center p-4 select-none ${
              zoomed ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-zoom-in'
            }`}
            onTouchStart={!zoomed ? handleStageTouchStart : undefined}
            onTouchEnd={!zoomed ? handleStageTouchEnd : undefined}
            onPointerDown={handleLightboxPointerDown}
            onPointerMove={handleLightboxPointerMove}
            onPointerUp={handleLightboxPointerUp}
            onPointerCancel={handleLightboxPointerUp}
            onDoubleClick={() => {
              setZoomed((z) => {
                if (z) setPan({ x: 0, y: 0 });
                return !z;
              });
            }}
          >
            <img
              src={activePhoto?.fallbackSrc || fallbackImage || ''}
              alt={activeAlt}
              draggable={false}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomed ? 2 : 1})`,
                transition: dragStartRef.current ? 'none' : 'transform 200ms ease-out',
              }}
              className="max-w-full max-h-full object-contain rounded-lg bg-white/95 p-2"
            />

            {slidesCount > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/85 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/85 border border-slate-700 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-400 px-4 pb-3 shrink-0">
            {zoomed
              ? isBn
                ? 'ড্র্যাগ করে ছবি ঘোরান · ডাবল ট্যাপে ১× করুন'
                : 'Drag to pan · Double-tap to reset zoom'
              : isBn
              ? 'ডাবল ট্যাপে জুম করুন · সোয়াইপ করে অন্য ছবি দেখুন'
              : 'Double-tap or press 2× to zoom · Swipe to browse photos'}
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductImageGallery;
