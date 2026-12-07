import React, { useEffect, useState } from 'react';

interface Preloader3DProps {
  /** Skip rendering on print/invoice or standalone utility routes */
  disabled?: boolean;
}

/**
 * Executive Aerospace Preloader for DevSpark Link (DSLink).
 * Uses flat architectural 1px vector geometry, tracked typography, and a
 * GPU-composited linear progress rail (scaleX/opacity only) without cartoon clip-art or atom rings.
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

  const [progress, setProgress] = useState<number>(18);

  useEffect(() => {
    if (disabled) {
      setPhase('gone');
      return;
    }
    if (phase === 'gone') return;

    let rafId: number | undefined;
    let exitTimer: number | undefined;
    let unmountTimer: number | undefined;
    let isReady = document.readyState === 'complete';
    const minDisplayMs = 520;
    const startTime = performance.now();

    const triggerExit = () => {
      setProgress(100);
      exitTimer = window.setTimeout(() => {
        setPhase('exiting');
        unmountTimer = window.setTimeout(() => {
          setPhase('gone');
        }, 300);
      }, 90);
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / minDisplayMs);
      // Smooth cubic ease-out curve
      const eased = 1 - Math.pow(1 - ratio, 3);

      if (isReady && elapsed >= minDisplayMs) {
        triggerExit();
        return;
      }

      const ceiling = isReady ? 99 : 88;
      const nextVal = Math.min(ceiling, Math.max(18, Math.round(18 + eased * (ceiling - 18))));
      setProgress(nextVal);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const onLoad = () => {
      isReady = true;
    };

    if (!isReady) {
      window.addEventListener('load', onLoad, { once: true });
    }

    // Safety ceiling so preloader never lingers on slow third-party resources
    const maxFallbackTimer = window.setTimeout(() => {
      isReady = true;
    }, 1200);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('load', onLoad);
      window.clearTimeout(maxFallbackTimer);
      if (exitTimer) window.clearTimeout(exitTimer);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, [disabled]);

  if (phase === 'gone') return null;

  const isExiting = phase === 'exiting';
  const normalizedScale = Math.max(0.08, Math.min(1, progress / 100));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading DevSpark Link"
      className={`ds-preloader-backdrop fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#04070c] text-slate-100 select-none transition-opacity duration-300 ease-out print:hidden ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle architectural coordinate hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div className="w-[520px] h-[520px] rounded-full border border-slate-800/45" />
        <div className="absolute w-[340px] h-[340px] rounded-full border border-slate-800/60" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-slate-800/50 to-transparent" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-slate-800/50 to-transparent" />
      </div>

      {/* Main Executive Framing Module */}
      <div className="relative z-10 flex flex-col items-center px-6 w-full max-w-sm">
        {/* Precision Phased-Array & Orbital Trajectory Vector Mark (Flat 1.25px technical line art) */}
        <div className="relative flex items-center justify-center w-16 h-16 mb-7 rounded-xl border border-slate-800 bg-[#070b13] shadow-[0_1px_0_rgba(255,255,255,0.06)_inset]">
          {/* Subtle corner registration ticks */}
          <span aria-hidden="true" className="absolute -top-px -left-px w-2 h-2 border-t border-l border-cyan-400/70" />
          <span aria-hidden="true" className="absolute -top-px -right-px w-2 h-2 border-t border-r border-cyan-400/70" />
          <span aria-hidden="true" className="absolute -bottom-px -left-px w-2 h-2 border-b border-l border-cyan-400/70" />
          <span aria-hidden="true" className="absolute -bottom-px -right-px w-2 h-2 border-b border-r border-cyan-400/70" />

          <svg
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-9 h-9 text-slate-100"
            aria-hidden="true"
          >
            {/* Outer calibration ring */}
            <circle
              cx="24"
              cy="24"
              r="18"
              stroke="currentColor"
              strokeOpacity="0.16"
              strokeWidth="1"
            />
            {/* Orbital horizon arc (Starlink-style trajectory sweep) */}
            <path
              d="M7 29C12.5 17.5 26.5 11.5 41 13"
              stroke="#38BDF8"
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ds-preloader-arc"
            />
            {/* Phased-array rectangular terminal plane (isometric architectural projection) */}
            <path
              d="M16.5 25.5L26.5 19.5L32.5 26.5L22.5 32.5L16.5 25.5Z"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Array mast & base */}
            <path
              d="M24.5 29.5V36.5M20.5 36.5H28.5"
              stroke="currentColor"
              strokeOpacity="0.7"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Precision signal vector line to orbital node */}
            <path
              d="M25 24L33.5 13.5"
              stroke="#38BDF8"
              strokeOpacity="0.65"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <circle cx="33.5" cy="13.5" r="2" fill="#38BDF8" />
          </svg>
        </div>

        {/* Clean Architectural Wordmark */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="text-base sm:text-lg font-bold tracking-[0.28em] text-white uppercase">
              DEVSPARK
            </span>
            <span className="text-base sm:text-lg font-bold tracking-[0.28em] text-cyan-400 uppercase">
              LINK
            </span>
          </div>
          <p className="mt-1.5 text-[11px] font-medium tracking-[0.2em] text-slate-400 uppercase">
            Starlink Hardware &amp; Global Delivery
          </p>
        </div>

        {/* Precision Linear Progress Track & Tabular Readout */}
        <div className="mt-7 w-full max-w-[240px]">
          <div
            aria-hidden="true"
            className="relative w-full h-[2px] bg-slate-800/90 overflow-hidden"
          >
            <div
              className="ds-preloader-progress-fill h-full w-full origin-left bg-slate-100"
              style={{ transform: `scaleX(${normalizedScale})` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono tracking-[0.14em] text-slate-400 uppercase">
            <span>DSLINK · DS SOFTBANK CORP.</span>
            <span className="tabular-nums text-slate-200">{progress}%</span>
          </div>
        </div>
      </div>

      <span className="sr-only">Loading DevSpark Link storefront</span>
    </div>
  );
};

