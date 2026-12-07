import React from 'react';
import { Monitor, RotateCcw, Smartphone } from 'lucide-react';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useViewMode } from '../lib/viewMode';

/**
 * Slim top utility strip shown ONLY when the user has manually switched to
 * Mobile Mode on a desktop screen or PC Mode on a phone screen.
 * Never renders in default Auto mode.
 */
export const ViewModeBar: React.FC = () => {
  const { language } = useGeoLanguage();
  const { mode, isForcedMobileOnDesktop, isForcedPcOnMobile, setViewMode } = useViewMode();
  const isBn = language === 'bn';

  if (mode === 'auto' || (!isForcedMobileOnDesktop && !isForcedPcOnMobile)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={isBn ? 'ডিসপ্লে মোড কন্ট্রোল' : 'Display mode controls'}
      data-testid="view-mode-override-bar"
      className="sticky top-0 z-50 w-full border-b border-slate-800 bg-[#070d17]/95 backdrop-blur-md text-slate-200 print:hidden"
    >
      <div className="max-w-[1280px] mx-auto px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          {isForcedMobileOnDesktop ? (
            <Smartphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          ) : (
            <Monitor className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          )}
          <span className="font-semibold text-white truncate">
            {isForcedMobileOnDesktop
              ? isBn
                ? 'মোবাইল মোড চালু আছে'
                : 'Mobile Mode'
              : isBn
              ? 'পিসি মোড চালু আছে'
              : 'PC Mode'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode(isForcedMobileOnDesktop ? 'pc' : 'mobile')}
            className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-md border border-cyan-400/50 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-200 font-semibold transition-colors cursor-pointer"
          >
            {isForcedMobileOnDesktop ? (
              <>
                <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isBn ? 'পিসি মোড' : 'Switch to PC'}</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isBn ? 'মোবাইল মোড' : 'Switch to Mobile'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('auto')}
            aria-label={isBn ? 'অটো মোডে ফিরুন' : 'Reset to Auto responsive mode'}
            className="inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{isBn ? 'অটো' : 'Auto'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewModeBar;
