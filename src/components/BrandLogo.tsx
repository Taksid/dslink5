import React, { useEffect, useState } from 'react';
import {
  VERIFIED_BANK_PROVIDERS,
  VERIFIED_MFS_PROVIDERS,
} from '../lib/banglaQrConfig';

export type BrandId =
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'upay'
  | 'city-bank'
  | 'npsb-city-bank'
  | 'brac-bank'
  | 'dutch-bangla-bank'
  | 'standard-chartered'
  | 'ucb'
  | 'ebl'
  | 'mtb'
  | 'prime-bank'
  | 'bank-asia'
  | 'islami-bank'
  | 'ific-bank'
  | 'visa'
  | 'mastercard'
  | 'amex'
  | 'stripe'
  | 'wise'
  | 'steadfast'
  | 'pathao'
  | 'redx'
  | 'dhl'
  | 'fedex';

export type GenericMethodId = 'cod' | 'bank-transfer' | 'bangla-qr' | 'card';

export interface BrandMeta {
  id: BrandId;
  name: string;
  nameBn: string;
  domain: string;
  localSrc: string;
  category: 'mfs' | 'bank' | 'card' | 'gateway' | 'courier';
  accent: string;
  shortText: string;
  darkText?: boolean;
  tileBgClass?: string;
  fallbackSvgDataUri?: string;
}

const BANGLA_QR_SVG_BY_ID = new Map<string, string>(
  [...VERIFIED_MFS_PROVIDERS, ...VERIFIED_BANK_PROVIDERS].map((p) => [
    p.id,
    p.officialBrandSvgDataUri,
  ])
);

const LOCAL_SRC_BY_DOMAIN: Record<string, string> = {
  'bkash.com': '/assets/logos/bkash.svg',
  'nagad.com.bd': '/assets/logos/nagad.svg',
  'rocket.com.bd': '/assets/logos/rocket.svg',
  'dutchbanglabank.com': '/assets/logos/dutch-bangla-bank.svg',
  'upaybd.com': '/assets/logos/upay.svg',
  'thecitybank.com': '/assets/logos/city-bank.svg',
  'bracbank.com': '/assets/logos/brac-bank.svg',
  'sc.com': '/assets/logos/standard-chartered.svg',
  'ucb.com.bd': '/assets/logos/ucb.png',
  'ebl.com.bd': '/assets/logos/ebl.png',
  'mutualtrustbank.com': '/assets/logos/mtb.svg',
  'primebank.com.bd': '/assets/logos/prime-bank.png',
  'bankasia-bd.com': '/assets/logos/bank-asia.svg',
  'islamibankbd.com': '/assets/logos/islami-bank.svg',
  'ificbank.com.bd': '/assets/logos/ific-bank.svg',
  'visa.com': '/assets/logos/visa.svg',
  'mastercard.com': '/assets/logos/mastercard.svg',
  'americanexpress.com': '/assets/logos/amex.svg',
  'stripe.com': '/assets/logos/stripe.svg',
  'wise.com': '/assets/logos/wise.svg',
  'steadfast.com.bd': '/assets/logos/steadfast.svg',
  'pathao.com': '/assets/logos/pathao.svg',
  'redx.com.bd': '/assets/logos/redx.png',
  'dhl.com': '/assets/logos/dhl.svg',
  'fedex.com': '/assets/logos/fedex.svg',
  'banglaqr.com': '/assets/logos/bangla-qr.svg',
};

function buildFallbackBrandSvg(
  label: string,
  accent: string,
  darkText = false
): string {
  const safeText = label.replace(/[<>&'"]/g, '');
  const fg = darkText ? '#0f172a' : '#ffffff';
  const fontSize = safeText.length > 7 ? 18 : safeText.length > 5 ? 21 : 24;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 64"><rect width="180" height="64" rx="10" fill="${accent}"/><text x="90" y="39" text-anchor="middle" fill="${fg}" font-family="system-ui,-apple-system,Segoe UI,Arial,sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="0.4">${safeText}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const BRAND_CATALOG: Record<BrandId, BrandMeta> = {
  // Mobile Financial Services (Bangladesh)
  bkash: {
    id: 'bkash',
    name: 'bKash',
    nameBn: 'বিকাশ',
    domain: 'bkash.com',
    localSrc: '/assets/logos/bkash.svg',
    category: 'mfs',
    accent: '#E2136E',
    shortText: 'bKash',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('bkash'),
  },
  nagad: {
    id: 'nagad',
    name: 'Nagad',
    nameBn: 'নগদ',
    domain: 'nagad.com.bd',
    localSrc: '/assets/logos/nagad.svg',
    category: 'mfs',
    accent: '#EC1C24',
    shortText: 'Nagad',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('nagad'),
  },
  rocket: {
    id: 'rocket',
    name: 'Rocket',
    nameBn: 'রকেট',
    domain: 'dutchbanglabank.com',
    localSrc: '/assets/logos/rocket.svg',
    category: 'mfs',
    accent: '#8C3494',
    shortText: 'Rocket',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('rocket'),
  },
  upay: {
    id: 'upay',
    name: 'Upay',
    nameBn: 'উপায়',
    domain: 'upaybd.com',
    localSrc: '/assets/logos/upay.svg',
    category: 'mfs',
    accent: '#FACC15',
    shortText: 'upay',
    darkText: true,
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('upay'),
  },

  // Major Bangladesh Banks
  'city-bank': {
    id: 'city-bank',
    name: 'City Bank',
    nameBn: 'সিটি ব্যাংক',
    domain: 'thecitybank.com',
    localSrc: '/assets/logos/city-bank.svg',
    category: 'bank',
    accent: '#D81E28',
    shortText: 'CITY BANK',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('city-bank'),
  },
  'npsb-city-bank': {
    id: 'npsb-city-bank',
    name: 'City Bank NPSB',
    nameBn: 'সিটি ব্যাংক (NPSB)',
    domain: 'thecitybank.com',
    localSrc: '/assets/logos/city-bank.svg',
    category: 'bank',
    accent: '#D81E28',
    shortText: 'CITY NPSB',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('city-bank'),
  },
  'brac-bank': {
    id: 'brac-bank',
    name: 'BRAC Bank',
    nameBn: 'ব্র্যাক ব্যাংক',
    domain: 'bracbank.com',
    localSrc: '/assets/logos/brac-bank.svg',
    category: 'bank',
    accent: '#005BAA',
    shortText: 'BRAC',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('brac-bank'),
  },
  'dutch-bangla-bank': {
    id: 'dutch-bangla-bank',
    name: 'Dutch-Bangla Bank',
    nameBn: 'ডাচ-বাংলা ব্যাংক',
    domain: 'dutchbanglabank.com',
    localSrc: '/assets/logos/dutch-bangla-bank.svg',
    category: 'bank',
    accent: '#00723F',
    shortText: 'DBBL',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('dutch-bangla-bank'),
  },
  'standard-chartered': {
    id: 'standard-chartered',
    name: 'Standard Chartered',
    nameBn: 'স্ট্যান্ডার্ড চার্টার্ড',
    domain: 'sc.com',
    localSrc: '/assets/logos/standard-chartered.svg',
    category: 'bank',
    accent: '#0473EA',
    shortText: 'SCB',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('standard-chartered'),
  },
  ucb: {
    id: 'ucb',
    name: 'UCB',
    nameBn: 'ইউসিবি',
    domain: 'ucb.com.bd',
    localSrc: '/assets/logos/ucb.png',
    category: 'bank',
    accent: '#C8102E',
    shortText: 'UCB',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('ucb'),
  },
  ebl: {
    id: 'ebl',
    name: 'Eastern Bank',
    nameBn: 'ইস্টার্ন ব্যাংক',
    domain: 'ebl.com.bd',
    localSrc: '/assets/logos/ebl.png',
    category: 'bank',
    accent: '#F59E0B',
    shortText: 'EBL',
    darkText: true,
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('ebl'),
  },
  mtb: {
    id: 'mtb',
    name: 'Mutual Trust Bank',
    nameBn: 'মিউচুয়াল ট্রাস্ট ব্যাংক',
    domain: 'mutualtrustbank.com',
    localSrc: '/assets/logos/mtb.svg',
    category: 'bank',
    accent: '#007A3D',
    shortText: 'MTB',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('mtb'),
  },
  'prime-bank': {
    id: 'prime-bank',
    name: 'Prime Bank',
    nameBn: 'প্রাইম ব্যাংক',
    domain: 'primebank.com.bd',
    localSrc: '/assets/logos/prime-bank.png',
    category: 'bank',
    accent: '#1D4ED8',
    shortText: 'PRIME',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('prime-bank'),
  },
  'bank-asia': {
    id: 'bank-asia',
    name: 'Bank Asia',
    nameBn: 'ব্যাংক এশিয়া',
    domain: 'bankasia-bd.com',
    localSrc: '/assets/logos/bank-asia.svg',
    category: 'bank',
    accent: '#1E3A8A',
    shortText: 'Bank Asia',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('bank-asia'),
  },
  'islami-bank': {
    id: 'islami-bank',
    name: 'Islami Bank',
    nameBn: 'ইসলামী ব্যাংক',
    domain: 'islamibankbd.com',
    localSrc: '/assets/logos/islami-bank.svg',
    category: 'bank',
    accent: '#047857',
    shortText: 'IBBL',
    fallbackSvgDataUri: BANGLA_QR_SVG_BY_ID.get('islami-bank'),
  },
  'ific-bank': {
    id: 'ific-bank',
    name: 'IFIC Bank',
    nameBn: 'আইএফআইসি ব্যাংক',
    domain: 'ificbank.com.bd',
    localSrc: '/assets/logos/ific-bank.svg',
    category: 'bank',
    accent: '#DC2626',
    shortText: 'IFIC',
  },

  // Card Networks & Global Payment Gateways
  visa: {
    id: 'visa',
    name: 'Visa',
    nameBn: 'ভিসা',
    domain: 'visa.com',
    localSrc: '/assets/logos/visa.svg',
    category: 'card',
    accent: '#1A1F71',
    shortText: 'VISA',
  },
  mastercard: {
    id: 'mastercard',
    name: 'Mastercard',
    nameBn: 'মাস্টারকার্ড',
    domain: 'mastercard.com',
    localSrc: '/assets/logos/mastercard.svg',
    category: 'card',
    accent: '#EB001B',
    shortText: 'Mastercard',
  },
  amex: {
    id: 'amex',
    name: 'American Express',
    nameBn: 'অ্যামেরিকান এক্সপ্রেস',
    domain: 'americanexpress.com',
    localSrc: '/assets/logos/amex.svg',
    category: 'card',
    accent: '#016FD0',
    shortText: 'AMEX',
  },
  stripe: {
    id: 'stripe',
    name: 'Stripe',
    nameBn: 'স্ট্রাইপ',
    domain: 'stripe.com',
    localSrc: '/assets/logos/stripe.svg',
    category: 'gateway',
    accent: '#635BFF',
    shortText: 'stripe',
  },
  wise: {
    id: 'wise',
    name: 'Wise',
    nameBn: 'ওয়াইজ',
    domain: 'wise.com',
    localSrc: '/assets/logos/wise.svg',
    category: 'gateway',
    accent: '#9FE870',
    shortText: 'Wise',
    darkText: true,
  },

  // Delivery & Logistics Couriers
  steadfast: {
    id: 'steadfast',
    name: 'Steadfast Courier',
    nameBn: 'স্টেডফাস্ট কুরিয়ার',
    domain: 'steadfast.com.bd',
    localSrc: '/assets/logos/steadfast.svg',
    category: 'courier',
    accent: '#00A884',
    shortText: 'Steadfast',
  },
  pathao: {
    id: 'pathao',
    name: 'Pathao Courier',
    nameBn: 'পাঠাও কুরিয়ার',
    domain: 'pathao.com',
    localSrc: '/assets/logos/pathao.svg',
    category: 'courier',
    accent: '#E11D48',
    shortText: 'Pathao',
  },
  redx: {
    id: 'redx',
    name: 'REDX',
    nameBn: 'রেডএক্স',
    domain: 'redx.com.bd',
    localSrc: '/assets/logos/redx.png',
    category: 'courier',
    accent: '#DC2626',
    shortText: 'REDX',
  },
  dhl: {
    id: 'dhl',
    name: 'DHL Express',
    nameBn: 'ডিএইচএল এক্সপ্রেস',
    domain: 'dhl.com',
    localSrc: '/assets/logos/dhl.svg',
    category: 'courier',
    accent: '#FFCC00',
    shortText: 'DHL',
    darkText: true,
    tileBgClass: 'bg-[#FECC00]',
  },
  fedex: {
    id: 'fedex',
    name: 'FedEx',
    nameBn: 'ফেডেক্স',
    domain: 'fedex.com',
    localSrc: '/assets/logos/fedex.svg',
    category: 'courier',
    accent: '#4D148C',
    shortText: 'FedEx',
  },
};

/**
 * Resolves a verified local logo path from `/assets/logos/` for any known brand domain.
 */
export function resolveBrandLogoUrl(domain: string, _size = 128): string {
  const cleanDomain = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
    .replace(/[^a-z0-9.-]/g, '');
  if (!cleanDomain) return '';
  return LOCAL_SRC_BY_DOMAIN[cleanDomain] || '';
}

/**
 * Maps arbitrary carrier/payment names returned by backend orders into a known BrandId.
 */
export function matchBrandIdFromName(rawName?: string | null): BrandId | null {
  const s = String(rawName || '').trim().toLowerCase();
  if (!s) return null;
  if (s.includes('bkash')) return 'bkash';
  if (s.includes('nagad')) return 'nagad';
  if (s.includes('rocket')) return 'rocket';
  if (s.includes('upay')) return 'upay';
  if (s.includes('steadfast')) return 'steadfast';
  if (s.includes('pathao')) return 'pathao';
  if (s.includes('redx')) return 'redx';
  if (s.includes('dhl')) return 'dhl';
  if (s.includes('fedex')) return 'fedex';
  if (s.includes('visa')) return 'visa';
  if (s.includes('mastercard')) return 'mastercard';
  if (s.includes('amex') || s.includes('american express')) return 'amex';
  if (s.includes('stripe')) return 'stripe';
  if (s.includes('wise')) return 'wise';
  if (s.includes('city')) return 'city-bank';
  if (s.includes('brac')) return 'brac-bank';
  if (s.includes('dutch') || s.includes('dbbl')) return 'dutch-bangla-bank';
  if (s.includes('standard chartered')) return 'standard-chartered';
  if (s.includes('ucb')) return 'ucb';
  if (s.includes('eastern') || s.includes('ebl')) return 'ebl';
  if (s.includes('mutual trust') || s.includes('mtb')) return 'mtb';
  if (s.includes('prime')) return 'prime-bank';
  if (s.includes('bank asia')) return 'bank-asia';
  if (s.includes('islami') || s.includes('ibbl')) return 'islami-bank';
  if (s.includes('ific')) return 'ific-bank';
  return null;
}

export interface BrandLogoProps {
  brand?: BrandId;
  domain?: string;
  name?: string;
  fallbackSvgDataUri?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  surface?: 'dark' | 'light';
  showLabel?: boolean;
  labelText?: string;
  className?: string;
  imgClassName?: string;
}

const SIZE_STYLES: Record<
  NonNullable<BrandLogoProps['size']>,
  { box: string; img: string; text: string }
> = {
  xs: {
    box: 'h-6 min-w-[36px] px-1.5 rounded-md',
    img: 'max-h-[16px] max-w-[44px]',
    text: 'text-[11px]',
  },
  sm: {
    box: 'h-7 min-w-[44px] px-1.5 rounded-md',
    img: 'max-h-[18px] max-w-[54px]',
    text: 'text-xs',
  },
  md: {
    box: 'h-8 min-w-[52px] px-2 rounded-md',
    img: 'max-h-[22px] max-w-[66px]',
    text: 'text-xs',
  },
  lg: {
    box: 'h-10 min-w-[64px] px-2.5 rounded-lg',
    img: 'max-h-[28px] max-w-[88px]',
    text: 'text-sm',
  },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brand,
  domain: domainProp,
  name: nameProp,
  fallbackSvgDataUri,
  size = 'sm',
  surface = 'dark',
  showLabel = false,
  labelText,
  className = '',
  imgClassName = '',
}) => {
  const meta = brand ? BRAND_CATALOG[brand] : undefined;
  const resolvedDomain = domainProp || meta?.domain || '';
  const accessibleName = labelText || nameProp || meta?.name || resolvedDomain;
  const spec = SIZE_STYLES[size];

  const primaryUrl = meta?.localSrc || resolveBrandLogoUrl(resolvedDomain);
  const resolvedFallback =
    fallbackSvgDataUri ||
    meta?.fallbackSvgDataUri ||
    buildFallbackBrandSvg(
      meta?.shortText || accessibleName.slice(0, 10),
      meta?.accent || '#334155',
      Boolean(meta?.darkText)
    );

  const [useFallback, setUseFallback] = useState(!primaryUrl);

  useEffect(() => {
    setUseFallback(!primaryUrl);
  }, [primaryUrl]);

  const src = useFallback ? resolvedFallback : primaryUrl;

  const chipSurfaceClass =
    surface === 'light'
      ? 'bg-slate-50 border-slate-200 text-slate-800'
      : 'bg-[#10141c] border-slate-800 text-slate-200';

  const bgToken = meta?.tileBgClass || 'bg-white';
  const logoBoxClass =
    surface === 'light'
      ? `${bgToken} border border-slate-200/90`
      : `${bgToken} border border-slate-200/30`;

  if (!showLabel) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${spec.box} ${logoBoxClass} overflow-hidden ${className}`}
        title={accessibleName}
      >
        <img
          src={src}
          alt={accessibleName}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (!useFallback) setUseFallback(true);
          }}
          className={`w-auto h-full ${spec.img} object-contain block select-none ${imgClassName}`}
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1 shrink-0 ${chipSurfaceClass} ${className}`}
    >
      <span
        className={`inline-flex items-center justify-center shrink-0 ${spec.box} ${logoBoxClass} overflow-hidden`}
      >
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          onError={() => {
            if (!useFallback) setUseFallback(true);
          }}
          className={`w-auto h-full ${spec.img} object-contain block select-none ${imgClassName}`}
        />
      </span>
      <span className={`${spec.text} font-semibold leading-tight whitespace-nowrap truncate`}>
        {accessibleName}
      </span>
    </span>
  );
};

export interface GenericMethodBadgeProps {
  method: GenericMethodId;
  label?: string;
  surface?: 'dark' | 'light';
  size?: 'xs' | 'sm';
  compactTile?: boolean;
  className?: string;
}

const GENERIC_DEFAULTS: Record<GenericMethodId, { label: string; localSrc: string }> = {
  cod: { label: 'Cash on Delivery (COD)', localSrc: '/assets/logos/cod.svg' },
  'bank-transfer': { label: 'Bank Transfer (NPSB)', localSrc: '/assets/logos/npsb.svg' },
  'bangla-qr': { label: 'Bangla QR', localSrc: '/assets/logos/bangla-qr.svg' },
  card: { label: 'Debit / Credit Card', localSrc: '/assets/logos/card.svg' },
};

export const GenericMethodBadge: React.FC<GenericMethodBadgeProps> = ({
  method,
  label,
  surface = 'dark',
  size = 'sm',
  compactTile = false,
  className = '',
}) => {
  const info = GENERIC_DEFAULTS[method];
  const accessibleLabel = label || info.label;

  const tileBorder =
    surface === 'light'
      ? 'border-slate-200/90'
      : 'border-slate-200/30';

  if (compactTile) {
    return (
      <span
        title={info.label}
        className={`inline-flex items-center justify-center rounded-md border bg-white ${tileBorder} w-full h-9 px-1 py-1 overflow-hidden shrink-0 ${className}`}
      >
        <img
          src={info.localSrc}
          alt={accessibleLabel}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain block select-none"
        />
      </span>
    );
  }

  return (
    <span
      title={info.label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-1.5 py-0.5 shrink-0 ${
        surface === 'light'
          ? 'bg-white border-slate-200 text-slate-800'
          : 'bg-white border-slate-200/30 text-slate-900'
      } ${className}`}
    >
      <img
        src={info.localSrc}
        alt={accessibleLabel}
        loading="lazy"
        decoding="async"
        className={`${size === 'xs' ? 'h-4' : 'h-5'} w-auto object-contain block select-none`}
      />
    </span>
  );
};

export interface BrandLogoStripProps {
  brands: BrandId[];
  genericMethods?: Array<GenericMethodId | { id: GenericMethodId; label?: string }>;
  size?: 'xs' | 'sm' | 'md';
  surface?: 'dark' | 'light';
  showLabels?: boolean;
  uniformGrid?: boolean;
  ariaLabel?: string;
  className?: string;
}

export const BrandLogoStrip: React.FC<BrandLogoStripProps> = ({
  brands,
  genericMethods = [],
  size = 'sm',
  surface = 'dark',
  showLabels = false,
  uniformGrid = false,
  ariaLabel,
  className = '',
}) => {
  if (uniformGrid) {
    return (
      <div
        role={ariaLabel ? 'list' : undefined}
        aria-label={ariaLabel}
        className={
          className ||
          (showLabels
            ? 'grid grid-cols-2 sm:grid-cols-4 gap-2'
            : 'grid grid-cols-5 sm:flex sm:flex-wrap gap-1.5 sm:gap-2')
        }
      >
        {brands.map((brandId) => (
          <span
            key={brandId}
            role={ariaLabel ? 'listitem' : undefined}
            className="flex min-w-0"
          >
            <BrandLogo
              brand={brandId}
              size={size}
              surface={surface}
              showLabel={showLabels}
              className={
                showLabels
                  ? 'w-full h-11 px-2 justify-start'
                  : className
                  ? 'w-full h-9 px-2 py-1 rounded-md'
                  : 'w-full sm:w-[68px] h-9 px-1.5 py-1 rounded-md'
              }
              imgClassName={
                showLabels
                  ? 'max-h-[20px] max-w-[52px]'
                  : 'w-full h-full max-h-[24px] max-w-full'
              }
            />
          </span>
        ))}
        {genericMethods.map((item) => {
          const id = typeof item === 'string' ? item : item.id;
          const label = typeof item === 'string' ? undefined : item.label;
          return (
            <span
              key={`${id}-${label || ''}`}
              role={ariaLabel ? 'listitem' : undefined}
              className="flex min-w-0"
            >
              <GenericMethodBadge
                method={id}
                label={label}
                surface={surface}
                size="xs"
                compactTile
                className={className ? 'w-full' : 'sm:w-[68px]'}
              />
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role={ariaLabel ? 'list' : undefined}
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
    >
      {brands.map((brandId) => (
        <span key={brandId} role={ariaLabel ? 'listitem' : undefined} className="inline-flex">
          <BrandLogo
            brand={brandId}
            size={size}
            surface={surface}
            showLabel={showLabels}
          />
        </span>
      ))}
      {genericMethods.map((item) => {
        const id = typeof item === 'string' ? item : item.id;
        const label = typeof item === 'string' ? undefined : item.label;
        return (
          <span key={`${id}-${label || ''}`} role={ariaLabel ? 'listitem' : undefined} className="inline-flex">
            <GenericMethodBadge
              method={id}
              label={label}
              surface={surface}
              size={size === 'xs' ? 'xs' : 'sm'}
            />
          </span>
        );
      })}
    </div>
  );
};

export default BrandLogo;
