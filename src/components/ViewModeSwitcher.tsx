import React from 'react';
import { Monitor, Smartphone, Sparkles } from 'lucide-react';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useViewMode, ViewModePreference } from '../lib/viewMode';

interface ViewModeSwitcherProps {
  compact?: boolean;
  className?: string;
}

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2';

/**
 * Accessible Auto / PC Mode / Mobile Mode selector for Footer and Mobile Drawer.
 */
export const ViewModeSwitcher: React.FC<ViewModeSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const { language } = useGeoLanguage();
  const { mode, setViewMode } = useViewMode();
  const isBn = language === 'bn';

  const options: {
    id: ViewModePreference;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'auto', label: isBn ? 'অটো' : 'Auto', shortLabel: isBn ? 'অটো' : 'Auto', icon: Sparkles },
    { id: 'pc', label: isBn ? 'পিসি মোড' : 'PC Mode', shortLabel: isBn ? 'পিসি' : 'PC', icon: Monitor },
    {
      id: 'mobile',
      label: isBn ? 'মোবাইল মোড' : 'Mobile Mode',
      shortLabel: isBn ? 'মোবাইল' : 'Mobile',
      icon: Smartphone,
    },
  ];

  return (
    <div
      role="group"
      aria-label={isBn ? 'ভিউ মোড নির্বাচন' : 'Display mode'}
      data-testid="view-mode-switcher"
      className={`inline-flex items-center max-w-full rounded-lg border border-slate-800 bg-[#0b0f17] p-0.5 ${className}`}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setViewMode(opt.id)}
            aria-pressed={active}
            data-testid={`view-mode-btn-${opt.id}`}
            className={`inline-flex items-center justify-center gap-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
              compact ? 'min-h-[36px] px-2 py-1 text-[11px] sm:text-xs' : 'min-h-[40px] md:min-h-[32px] px-2.5 py-1 text-xs'
            } ${
              active
                ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/60 font-semibold'
                : 'border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{opt.shortLabel}</span>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ViewModeSwitcher;
