import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useViewMode } from '../lib/viewMode';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'floating';
  /** Brand display name for install button & iOS guide (e.g. "DSLink Retailer" or "DEVSPARK LINK") */
  appName?: string;
  /** Optional explicit locale override (e.g. 'bn' or 'en' inside retailer screens) */
  langOverride?: string;
  /** When true, always render a compact button (falling back to install instructions modal if browser prompt isn't fired yet) */
  alwaysShow?: boolean;
  hasMobileBottomNav?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'inline',
  appName = 'DEVSPARK LINK',
  langOverride,
  alwaysShow = false,
  hasMobileBottomNav = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, isInstalling, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const { language, t3 } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissedFloating, setDismissedFloating] = useState(() => {
    try {
      return sessionStorage.getItem('dslink_pwa_floating_dismissed') === '1';
    } catch {
      return false;
    }
  });

  // Never render when the browser detects the app is already installed in standalone mode
  if (isInstalled) return null;
  if (variant === 'floating' && dismissedFloating) return null;

  // Unless alwaysShow is enabled (e.g. retailer app install button), only show when Chromium install prompt or iOS Safari is available
  if (!alwaysShow && !isInstallable && !isIOS) return null;

  const isBn = langOverride ? langOverride === 'bn' : language === 'bn';

  const handleInstallClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const handleDismissFloating = () => {
    setDismissedFloating(true);
    try {
      sessionStorage.setItem('dslink_pwa_floating_dismissed', '1');
    } catch {
      // ignore storage failure
    }
  };

  const buttonLabel = isInstalling
    ? isBn
      ? 'ইনস্টল হচ্ছে...'
      : t3('ইনস্টল হচ্ছে...', 'ထည့်သွင်းနေသည်...', 'Installing...')
    : appName === 'DSLink Retailer'
    ? isBn
      ? 'অ্যাপ ইনস্টল'
      : 'Install App'
    : t3('অ্যাপ ইনস্টল করুন', 'အက်ပ် ထည့်သွင်းရန်', 'Install App');

  const buttonNode =
    variant === 'floating' ? (
      <div
        className={`fixed z-30 transition-all duration-200 ${
          isForcedMobileOnDesktop ? 'left-[calc(50%-203px)]' : 'left-3 sm:left-5'
        } ${
          isOnline
            ? isForcedMobileOnDesktop
              ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
              : hasMobileBottomNav
              ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-5'
              : 'bottom-4 lg:bottom-5 safe-bottom'
            : isForcedMobileOnDesktop
            ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom,0px))]'
            : hasMobileBottomNav
            ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom,0px))] md:bottom-20'
            : 'bottom-20 lg:bottom-20 safe-bottom'
        } ${className}`}
      >
        <div className="inline-flex items-center rounded-lg bg-[#0b0f17]/95 border border-cyan-400/45 shadow-2xl backdrop-blur-md overflow-hidden">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={isInstalling}
            aria-label={`${buttonLabel} — ${appName}`}
            className="group inline-flex items-center gap-2 min-h-[40px] px-3 py-2 hover:bg-cyan-400 text-white hover:text-[#04131a] text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <span className="w-5 h-5 rounded bg-cyan-400/15 group-hover:bg-black/15 flex items-center justify-center shrink-0">
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </span>
            <span className="flex flex-col text-left leading-tight">
              <span>{buttonLabel}</span>
              <span className="text-[11px] font-normal text-slate-300 group-hover:text-slate-900 hidden sm:inline">
                {appName}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleDismissFloating}
            aria-label={isBn ? 'বন্ধ করুন' : 'Dismiss'}
            className="min-w-[32px] min-h-[40px] inline-flex items-center justify-center border-l border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    ) : (
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={isInstalling}
        aria-label={`${buttonLabel} — ${appName}`}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-400/40 text-cyan-200 hover:text-cyan-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{buttonLabel}</span>
      </button>
    );

  return (
    <>
      {buttonNode}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#0b0f17] border border-slate-700 p-5 space-y-4 text-left shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-white">
                <Smartphone className="w-4 h-4 text-cyan-300 shrink-0" />
                <h3 id="pwa-install-guide-title" className="text-sm font-bold">
                  {isBn
                    ? `${appName} হোম স্ক্রিনে যোগ করুন`
                    : `Install ${appName}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal pl-4">
                <li>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    {isBn
                      ? 'Safari ব্রাউজারের নিচে থাকা Share বাটনে ট্যাপ করুন'
                      : 'Tap the Share button in Safari'}
                    <Share className="w-3.5 h-3.5 inline text-cyan-300 shrink-0" />
                  </span>
                </li>
                <li>
                  {isBn
                    ? 'নিচে স্ক্রল করে "Add to Home Screen" সিলেক্ট করুন এবং উপরে "Add" ট্যাপ করুন।'
                    : 'Scroll down, select "Add to Home Screen", and tap "Add".'}
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal pl-4">
                <li>
                  {isBn
                    ? 'আপনার ব্রাউজারের মেনু (⋮) বা অ্যাড্রেস বারের ইনস্টল আইকনে ট্যাপ করুন।'
                    : 'Open your browser menu (⋮) or click the install icon in the address bar.'}
                </li>
                <li>
                  {isBn
                    ? `"Install ${appName}" বা "Add to Home screen" সিলেক্ট করুন।`
                    : `Select "Install ${appName}" or "Add to Home screen".`}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs transition-colors cursor-pointer"
            >
              {isBn ? 'বুঝেছি' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default PWAInstallButton;
