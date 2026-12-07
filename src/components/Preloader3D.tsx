import React, { useEffect, useRef, useState } from 'react';

interface Preloader3DProps {
  /** Skip rendering on print/invoice or standalone utility routes */
  disabled?: boolean;
  /** Current normalized route path so page transitions show the preloader before revealing the new page */
  routeKey?: string;
  /** Callback fired when the preloader starts blocking or finishes revealing the page */
  onLoadingChange?: (isPreloading: boolean) => void;
}

/**
 * Clean, Normal Professional Preloader for DevSpark Link (DSLink).
 * Ensures the preloader always renders first on both initial load and every page navigation,
 * and reveals the page smoothly only after the preloader finishes.
 */
export const Preloader3D: React.FC<Preloader3DProps> = ({
  disabled = false,
  routeKey = '/',
  onLoadingChange,
}) => {
  const isInitialMountRef = useRef(true);
  const lastRouteKeyRef = useRef(routeKey);

  const [phase, setPhase] = useState<'active' | 'exiting' | 'gone'>(() => {
    if (disabled || typeof window === 'undefined') return 'gone';
    try {
      if (window.matchMedia('print').matches) {
        return 'gone';
      }
    } catch {
      // Ignore matchMedia failures in older WebViews
    }
    return 'active';
  });

  const [progress, setProgress] = useState<number>(20);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const bootEl = document.getElementById('ds-boot-preloader');
      if (bootEl && bootEl.parentNode) {
        bootEl.parentNode.removeChild(bootEl);
      }
    }
  }, []);

  useEffect(() => {
    if (disabled) {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('ds-preloading');
      }
      setPhase('gone');
      onLoadingChange?.(false);
      return;
    }

    const isRouteTransition = !isInitialMountRef.current && lastRouteKeyRef.current !== routeKey;
    lastRouteKeyRef.current = routeKey;
    const isInitial = isInitialMountRef.current;
    isInitialMountRef.current = false;

    if (!isInitial && !isRouteTransition && phase === 'gone') {
      return;
    }

    if (typeof document !== 'undefined') {
      document.documentElement.classList.add('ds-preloading');
    }
    setPhase('active');
    setProgress(22);
    onLoadingChange?.(true);

    let rafId: number | undefined;
    let exitTimer: number | undefined;
    let unmountTimer: number | undefined;
    const durationMs = isInitial ? 380 : 280;
    const startTime = performance.now();

    const finishPreloader = () => {
      setProgress(100);
      exitTimer = window.setTimeout(() => {
        if (typeof document !== 'undefined') {
          document.documentElement.classList.remove('ds-preloading');
        }
        onLoadingChange?.(false);
        setPhase('exiting');
        unmountTimer = window.setTimeout(() => {
          setPhase('gone');
        }, 200);
      }, 60);
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - ratio, 3);

      if (ratio >= 1) {
        finishPreloader();
        return;
      }

      const nextVal = Math.min(98, Math.max(22, Math.round(22 + eased * 76)));
      setProgress(nextVal);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (exitTimer) window.clearTimeout(exitTimer);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, [disabled, routeKey]);

  if (phase === 'gone') return null;

  const isExiting = phase === 'exiting';
  const normalizedScale = Math.max(0.15, Math.min(1, progress / 100));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading DevSpark Link"
      className={`fixed inset-0 h-[100dvh] min-h-[100dvh] z-[99999] flex flex-col items-center justify-center bg-[#04070c] text-slate-100 select-none touch-none overscroll-none pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] transition-opacity duration-200 ease-out print:hidden ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center px-6">
        {/* Clean, normal professional circular spinner */}
        <div
          aria-hidden="true"
          className="w-9 h-9 rounded-full border-[2.5px] border-slate-800 border-t-cyan-400 animate-spin"
        />

        {/* Crisp Brand Title */}
        <div className="mt-4 text-[13px] font-bold tracking-[0.24em] uppercase text-slate-100">
          DEVSPARK <span className="text-cyan-400">LINK</span>
        </div>

        {/* Smooth slim progress indicator */}
        <div
          aria-hidden="true"
          className="mt-3.5 w-36 h-[2px] rounded-full bg-slate-800/90 overflow-hidden"
        >
          <div
            className="h-full w-full origin-left bg-cyan-400 transition-transform duration-75 ease-out will-change-transform"
            style={{ transform: `scaleX(${normalizedScale})` }}
          />
        </div>
      </div>
    </div>
  );
};
