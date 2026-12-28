import { useEffect, useState } from 'react';

export type ViewModePreference = 'auto' | 'pc' | 'mobile';
export type EffectiveViewMode = 'pc' | 'mobile';

const VIEW_MODE_STORAGE_KEY = 'dslink_view_mode_v1';
const VIEW_MODE_CHANGE_EVENT = 'dslink:view-mode-change';
const MOBILE_BREAKPOINT_PX = 768;

const DEFAULT_VIEWPORT_CONTENT =
  'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content';
const DESKTOP_FORCED_VIEWPORT_CONTENT = 'width=1280, initial-scale=0.35, user-scalable=yes';

function isTouchPhoneDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const screenMin = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  return screenMin < MOBILE_BREAKPOINT_PX && coarsePointer;
}

function readStoredViewMode(): ViewModePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (raw === 'pc' || raw === 'mobile' || raw === 'auto') {
      return raw;
    }
  } catch {
    // Ignore storage access failures in private browsing
  }
  return 'auto';
}

function getIsNarrowScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < MOBILE_BREAKPOINT_PX;
}

export function applyViewModeToDocument(mode: ViewModePreference): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const isNarrow = getIsNarrowScreen();
  const isPhone = isTouchPhoneDevice();
  const effective: EffectiveViewMode =
    mode === 'pc' ? 'pc' : mode === 'mobile' ? 'mobile' : isNarrow ? 'mobile' : 'pc';

  const forcedMobileOnDesktop = mode === 'mobile' && !isNarrow;
  const forcedPcOnMobile = mode === 'pc' && (isNarrow || isPhone);

  const root = document.documentElement;
  root.dataset.viewMode = mode;
  root.dataset.effectiveViewMode = effective;

  if (forcedMobileOnDesktop) {
    root.classList.add('ds-force-mobile-shell');
  } else {
    root.classList.remove('ds-force-mobile-shell');
  }

  if (forcedPcOnMobile) {
    root.classList.add('ds-force-pc-mode');
  } else {
    root.classList.remove('ds-force-pc-mode');
  }

  const viewportMeta = document.querySelector('meta[name="viewport"]') as HTMLMetaElement | null;
  if (viewportMeta) {
    const desiredViewport = forcedPcOnMobile
      ? DESKTOP_FORCED_VIEWPORT_CONTENT
      : DEFAULT_VIEWPORT_CONTENT;
    if (viewportMeta.getAttribute('content') !== desiredViewport) {
      viewportMeta.setAttribute('content', desiredViewport);
    }
  }
}

export function setGlobalViewMode(nextMode: ViewModePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
  } catch {
    // Non-fatal
  }
  applyViewModeToDocument(nextMode);
  window.dispatchEvent(new CustomEvent<ViewModePreference>(VIEW_MODE_CHANGE_EVENT, { detail: nextMode }));
}

export interface ViewModeState {
  mode: ViewModePreference;
  effectiveMode: EffectiveViewMode;
  isMobileLayout: boolean;
  isPcLayout: boolean;
  isForcedMobileOnDesktop: boolean;
  isForcedPcOnMobile: boolean;
  setViewMode: (next: ViewModePreference) => void;
}

export function useViewMode(): ViewModeState {
  const [mode, setMode] = useState<ViewModePreference>(() => readStoredViewMode());
  const [isNarrow, setIsNarrow] = useState<boolean>(() => getIsNarrowScreen());
  const [isPhone, setIsPhone] = useState<boolean>(() => isTouchPhoneDevice());

  useEffect(() => {
    applyViewModeToDocument(mode);
  }, [mode, isNarrow, isPhone]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleModeEvent = (ev: Event) => {
      const custom = ev as CustomEvent<ViewModePreference>;
      if (custom.detail === 'auto' || custom.detail === 'pc' || custom.detail === 'mobile') {
        setMode(custom.detail);
      } else {
        setMode(readStoredViewMode());
      }
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === VIEW_MODE_STORAGE_KEY) {
        const next = readStoredViewMode();
        setMode(next);
        applyViewModeToDocument(next);
      }
    };

    const handleResize = () => {
      const narrow = getIsNarrowScreen();
      setIsNarrow(narrow);
      setIsPhone(isTouchPhoneDevice());
      applyViewModeToDocument(readStoredViewMode());
    };

    window.addEventListener(VIEW_MODE_CHANGE_EVENT, handleModeEvent);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener(VIEW_MODE_CHANGE_EVENT, handleModeEvent);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const effectiveMode: EffectiveViewMode =
    mode === 'pc' ? 'pc' : mode === 'mobile' ? 'mobile' : isNarrow ? 'mobile' : 'pc';

  const isForcedMobileOnDesktop = mode === 'mobile' && !isNarrow;
  const isForcedPcOnMobile = mode === 'pc' && (isNarrow || isPhone);

  return {
    mode,
    effectiveMode,
    isMobileLayout: effectiveMode === 'mobile',
    isPcLayout: effectiveMode === 'pc',
    isForcedMobileOnDesktop,
    isForcedPcOnMobile,
    setViewMode: setGlobalViewMode,
  };
}
