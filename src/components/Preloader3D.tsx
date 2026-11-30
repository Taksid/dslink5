import React, { useEffect, useState } from 'react';

interface Preloader3DProps {
  /** Skip rendering on print/invoice or standalone utility routes */
  disabled?: boolean;
}

/**
 * 3D Orbital Satellite Preloader for DevSpark Link (DSLink).
 * Uses GPU-composited CSS 3D perspective & orbital rings with zero heavy WebGL bundle overhead.
 * Automatically respects prefers-reduced-motion and unmounts cleanly after fade-out.
 */
export const Preloader3D: React.FC<Preloader3DProps> = ({ disabled = false }) => {
  const [phase, setPhase] = useState<'active' | 'exiting' | 'gone'>(() => {
    if (disabled || typeof window === 'undefined') return 'gone';
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return 'gone';
      }
      if (window.matchMedia('print').matches) {
        return 'gone';
      }
    } catch {
      // Ignore matchMedia failures in older WebViews
    }
    return 'active';
  });

  useEffect(() => {
    if (disabled) {
      setPhase('gone');
      return;
    }
    if (phase === 'gone') return;

    let exitTimer: number | undefined;
    let unmountTimer: number | undefined;
    const minDisplayMs = 850;
    const startTime = Date.now();

    const beginExit = () => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minDisplayMs - elapsed);
      exitTimer = window.setTimeout(() => {
        setPhase('exiting');
        unmountTimer = window.setTimeout(() => {
          setPhase('gone');
        }, 420);
      }, remaining);
    };

    if (document.readyState === 'complete') {
      beginExit();
    } else {
      const onLoad = () => beginExit();
      window.addEventListener('load', onLoad, { once: true });
      // Safety ceiling so preloader can never linger on slow third-party resources
      const maxFallbackTimer = window.setTimeout(beginExit, 1800);
      return () => {
        window.removeEventListener('load', onLoad);
        window.clearTimeout(maxFallbackTimer);
        if (exitTimer) window.clearTimeout(exitTimer);
        if (unmountTimer) window.clearTimeout(unmountTimer);
      };
    }

    return () => {
      if (exitTimer) window.clearTimeout(exitTimer);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, [disabled]);

  if (phase === 'gone') return null;

  const isExiting = phase === 'exiting';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading DevSpark Link"
      className={`ds-preloader-backdrop fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#04070c] select-none transition-all duration-400 ease-out print:hidden ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle radial depth behind the 3D orbital stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 46%, rgba(34, 211, 238, 0.14) 0%, rgba(14, 165, 233, 0.05) 32%, rgba(4, 7, 12, 0) 68%)',
        }}
      />

      {/* 3D Orbital Gyroscope Stage */}
      <div className="ds-preloader-stage relative flex items-center justify-center w-44 h-44 sm:w-52 sm:h-52">
        {/* Outer Equatorial Orbit Ring (3D tilted X/Y) */}
        <div aria-hidden="true" className="ds-orbit-ring ds-orbit-ring-1">
          <span className="ds-orbit-satellite ds-orbit-satellite-primary" />
        </div>

        {/* Polar Telemetry Orbit Ring */}
        <div aria-hidden="true" className="ds-orbit-ring ds-orbit-ring-2">
          <span className="ds-orbit-satellite ds-orbit-satellite-secondary" />
        </div>

        {/* Inner Inclined Low-Earth Orbit Ring */}
        <div aria-hidden="true" className="ds-orbit-ring ds-orbit-ring-3" />

        {/* Central 3D Floating Satellite Core Emblem */}
        <div className="ds-preloader-core relative flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-cyan-400/35 bg-[#0b1220]/90 shadow-[0_0_40px_rgba(34,211,238,0.22),inset_0_1px_1px_rgba(255,255,255,0.18)]">
          <div
            aria-hidden="true"
            className="absolute inset-1.5 rounded-full border border-sky-300/20"
          />
          <picture className="relative z-10 flex items-center justify-center">
            <source srcSet="/assets/brand/dslink-mark.webp" type="image/webp" />
            <img
              src="/assets/brand/dslink-mark.png"
              alt="DevSpark Link"
              width={56}
              height={56}
              className="w-12 h-12 sm:w-14 sm:h-14 object-contain drop-shadow-[0_0_14px_rgba(34,211,238,0.45)]"
            />
          </picture>
        </div>
      </div>

      {/* Brand Wordmark & Clean Progress Hairline */}
      <div className="relative z-10 mt-6 flex flex-col items-center gap-3">
        <div className="text-center">
          <p className="text-base sm:text-lg font-extrabold tracking-[0.26em] text-white uppercase">
            DEVSPARK <span className="text-cyan-400">LINK</span>
          </p>
          <p className="mt-1 text-[11px] font-medium tracking-[0.2em] text-slate-400 uppercase">
            Starlink Hardware &amp; Global Delivery
          </p>
        </div>

        {/* Hairline loading sweep */}
        <div
          aria-hidden="true"
          className="relative w-40 sm:w-48 h-[2px] overflow-hidden rounded-full bg-slate-800/90"
        >
          <div className="ds-preloader-bar absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-cyan-400 to-sky-300" />
        </div>
      </div>

      <span className="sr-only">Loading DevSpark Link storefront</span>
    </div>
  );
};
