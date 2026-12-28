import React, { useEffect, useRef, useState } from 'react';

interface Preloader3DProps {
  /** Skip rendering on print/invoice or standalone utility routes */
  disabled?: boolean;
  /** Current normalized route path */
  routeKey?: string;
  /** Callback fired when initial boot preloader finishes */
  onLoadingChange?: (isPreloading: boolean) => void;
}

/**
 * Lightweight, non-blocking top route indicator & fast initial splash.
 * - Initial mount fades out swiftly (<= 160ms) so LCP stays fast on mobile & PWA.
 * - Subsequent SPA route transitions use a crisp non-blocking 2px cyan progress line
 *   instead of hiding the page behind opacity-0.
 */
export const Preloader3D: React.FC<Preloader3DProps> = ({
  disabled = false,
  routeKey = '/',
  onLoadingChange,
}) => {
  const isInitialMountRef = useRef(true);
  const lastRouteKeyRef = useRef(routeKey);
  const [showTopBar, setShowTopBar] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.remove('ds-preloading');
    const bootEl = document.getElementById('ds-boot-preloader');
    if (bootEl && bootEl.parentNode) {
      bootEl.parentNode.removeChild(bootEl);
    }
    onLoadingChange?.(false);
  }, []);

  useEffect(() => {
    if (disabled) {
      setShowTopBar(false);
      onLoadingChange?.(false);
      return;
    }

    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      lastRouteKeyRef.current = routeKey;
      onLoadingChange?.(false);
      return;
    }

    if (lastRouteKeyRef.current === routeKey) return;
    lastRouteKeyRef.current = routeKey;

    setShowTopBar(true);
    const timer = window.setTimeout(() => {
      setShowTopBar(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [disabled, routeKey]);

  if (disabled || !showTopBar) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-[9999] h-[2px] bg-transparent pointer-events-none print:hidden"
    >
      <div className="h-full w-full bg-gradient-to-r from-cyan-500 via-cyan-300 to-sky-400 origin-left animate-pulse" />
    </div>
  );
};

export default Preloader3D;
