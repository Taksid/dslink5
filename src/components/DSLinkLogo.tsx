import React from 'react';
import {
  OFFICIAL_BRAND_LOGO_JPG,
  OFFICIAL_DSLINK_MARK_PNG,
  OFFICIAL_DSLINK_MARK_WEBP,
} from '../lib/productMedia';

export interface DSLinkLogoProps {
  /**
   * circular: crisp circular icon mark only
   * compact: circular icon mark + visible brand/product text label (ideal for mobile & desktop headers)
   * wordmark: full horizontal DEVSPARK LINK banner with circular mark fallback
   */
  variant?: 'circular' | 'compact' | 'wordmark';
  /** Visible text label rendered beside the circular mark in compact mode (e.g. "DSLink Pay", "DSLink Retailer") */
  label?: string;
  /** Optional short secondary subtitle (e.g. "DEV SPARK SOFT LIMITED") */
  subtitle?: string;
  /** Surface theme for high-contrast ring & typography */
  theme?: 'dark' | 'light';
  /** Visual size preset */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-8 h-8', img: 'w-7 h-7', text: 'text-sm', sub: 'text-[10px]' },
  md: { box: 'w-9 h-9', img: 'w-8 h-8', text: 'text-sm sm:text-base', sub: 'text-[11px]' },
  lg: { box: 'w-11 h-11', img: 'w-10 h-10', text: 'text-base sm:text-lg', sub: 'text-xs' },
};

export const DSLinkLogo: React.FC<DSLinkLogoProps> = ({
  variant = 'compact',
  label = 'DEVSPARK LINK',
  subtitle,
  theme = 'dark',
  size = 'md',
  className = '',
}) => {
  const s = SIZE_MAP[size];
  const isLight = theme === 'light';

  if (variant === 'wordmark') {
    return (
      <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
        <span
          className={`${s.box} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#060b14] ${
            isLight
              ? 'ring-1 ring-slate-300 shadow-xs'
              : 'ring-1 ring-cyan-400/45 shadow-sm shadow-cyan-950/50'
          }`}
        >
          <picture className="w-full h-full flex items-center justify-center">
            <source srcSet={OFFICIAL_DSLINK_MARK_WEBP} type="image/webp" />
            <img
              src={OFFICIAL_DSLINK_MARK_PNG}
              alt="DSLink logo"
              width={44}
              height={44}
              className="w-full h-full object-contain block"
            />
          </picture>
        </span>
        <span className="hidden sm:inline-flex items-center">
          <img
            src={OFFICIAL_BRAND_LOGO_JPG}
            alt="DEVSPARK LINK — DEV SPARK SOFT LIMITED"
            width={154}
            height={37}
            className="h-8 w-auto object-contain rounded"
          />
        </span>
        <span className="sm:hidden flex flex-col leading-tight min-w-0">
          <span
            className={`font-extrabold tracking-tight truncate ${s.text} ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {label}
          </span>
          {subtitle && (
            <span
              className={`font-medium truncate ${s.sub} ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      </span>
    );
  }

  const circularMark = (
    <span
      className={`${s.box} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center bg-[#060b14] ${
        isLight
          ? 'ring-1 ring-slate-300 shadow-xs'
          : 'ring-1 ring-cyan-400/45 shadow-sm shadow-cyan-950/50'
      }`}
    >
      <picture className="w-full h-full flex items-center justify-center">
        <source srcSet={OFFICIAL_DSLINK_MARK_WEBP} type="image/webp" />
        <img
          src={OFFICIAL_DSLINK_MARK_PNG}
          alt={label || 'DSLink'}
          width={44}
          height={44}
          className="w-full h-full object-contain block"
        />
      </picture>
    </span>
  );

  if (variant === 'circular') {
    return <span className={`inline-flex items-center ${className}`}>{circularMark}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      {circularMark}
      <span className="flex flex-col leading-tight min-w-0">
        <span
          className={`font-extrabold tracking-tight truncate ${s.text} ${
            isLight ? 'text-slate-900' : 'text-white'
          }`}
        >
          {label}
        </span>
        {subtitle && (
          <span
            className={`font-medium truncate ${s.sub} ${
              isLight ? 'text-slate-600' : 'text-slate-400'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};

export default DSLinkLogo;
