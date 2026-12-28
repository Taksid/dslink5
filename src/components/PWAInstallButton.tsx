import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useGeoLanguage } from '../lib/geoLanguage';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'floating';
  appName?: string;
  langOverride?: string;
  alwaysShow?: boolean;
  hasMobileBottomNav?: boolean;
  className?: string;
}

/**
 * Native-style PWA Install button backed by usePWAInstall().
 * - Uses Android/Chromium `beforeinstallprompt` directly when available.
 * - Shows a compact iOS Safari "Add to Home Screen" instruction sheet on iOS.
 * - Automatically hides when already running in standalone installed mode.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'inline',
  appName = 'DSLink',
  langOverride,
  alwaysShow = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, isInstalling, install } = usePWAInstall();
  const { language } = useGeoLanguage();
  const activeLang = langOverride || language;
  const isBn = activeLang === 'bn';
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) return null;
  if (!alwaysShow && !isInstallable && !isIOS) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIosGuide(true);
    }
  };

  if (variant === 'floating') return null;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={isInstalling}
        data-testid="pwa-install-button"
        className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {isInstalling
            ? isBn
              ? 'ইনস্টল হচ্ছে...'
              : 'Installing...'
            : isBn
            ? `${appName} অ্যাপ ইনস্টল`
            : `Install ${appName} App`}
        </span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isBn ? 'হোম স্ক্রিনে যোগ করুন' : 'Install on iPhone or iPad'}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0b0f17] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">
                  {isBn ? `${appName} হোম স্ক্রিনে যোগ করুন` : `Install ${appName} on iOS`}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isBn
                    ? 'দ্রুত অ্যাপের মতো ব্যবহার করতে নিচের ধাপ অনুসরণ করুন।'
                    : 'Add DSLink to your Home Screen for quick app-like access.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Close"
                className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-700 bg-slate-900 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-200">
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="inline-flex items-center gap-1 flex-wrap">
                  {isBn ? 'Safari-তে Share বাটনে ট্যাপ করুন' : 'Tap the Share icon'}
                  <Share className="w-3.5 h-3.5 text-cyan-300 inline" aria-hidden="true" />
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  {isBn
                    ? '“Add to Home Screen” নির্বাচন করুন'
                    : 'Select “Add to Home Screen”'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-cyan-400/15 border border-cyan-400/30 text-cyan-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  {isBn ? 'উপরে ডানে “Add” বাটনে ট্যাপ করুন' : 'Tap “Add” to confirm'}
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[44px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold cursor-pointer"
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
