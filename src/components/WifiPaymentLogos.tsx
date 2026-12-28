import React from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import type { WifiPaymentMethodId } from '../lib/wifiBillingTypes';

interface WifiPaymentLogoProps {
  methodId: WifiPaymentMethodId;
  displayName?: string;
  size?: 'sm' | 'md';
}

export const WifiPaymentLogo: React.FC<WifiPaymentLogoProps> = ({
  methodId,
  displayName,
  size = 'md',
}) => {
  const id = String(methodId || '').toLowerCase();
  const dim = size === 'sm' ? 'w-11 h-7' : 'w-14 h-9';

  const localLogoMap: Record<string, { src: string; alt: string }> = {
    bkash: { src: '/assets/logos/bkash.svg', alt: 'bKash' },
    nagad: { src: '/assets/logos/nagad.svg', alt: 'Nagad' },
    rocket: { src: '/assets/logos/rocket.svg', alt: 'Rocket DBBL' },
    upay: { src: '/assets/logos/upay.svg', alt: 'Upay' },
    bank_transfer: { src: '/assets/logos/npsb.svg', alt: 'Bank Transfer (NPSB)' },
  };

  const localLogo = localLogoMap[id];
  if (localLogo) {
    return (
      <span
        className={`${dim} rounded-md bg-white border border-slate-200/90 p-1 inline-flex items-center justify-center shrink-0 overflow-hidden shadow-xs`}
        title={displayName || localLogo.alt}
      >
        <img
          src={localLogo.src}
          alt={displayName || localLogo.alt}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain block select-none"
        />
      </span>
    );
  }

  if (id === 'dslink_pay') {
    return (
      <span
        className={`${dim} rounded-lg bg-cyan-500 text-[#04131a] inline-flex items-center justify-center shrink-0 shadow-xs`}
        aria-label="DSLink Pay"
      >
        <ShieldCheck className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      </span>
    );
  }

  return (
    <span
      className={`${dim} rounded-lg bg-indigo-600 text-white inline-flex items-center justify-center shrink-0 font-bold text-xs`}
      aria-label={displayName || 'Custom Payment Gateway'}
    >
      <Globe className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
    </span>
  );
};

export function getPaymentChannelSubtitle(
  methodId: WifiPaymentMethodId,
  mode: string,
  accountType?: string,
  feePercent = 2
): string {
  if (methodId === 'dslink_pay') {
    return `Instant Gateway · ${feePercent}% fee`;
  }
  if (mode === 'merchant_api') {
    return accountType ? `${accountType} · Auto API` : 'Direct Auto API';
  }
  if (methodId === 'bank_transfer') {
    return 'Bank / NPSB / BEFTN';
  }
  if (accountType === 'Personal') return 'Personal (Send Money)';
  if (accountType === 'Agent') return 'Agent (Cash Out)';
  if (accountType === 'Merchant') return 'Merchant (Payment)';
  return accountType || 'Manual TrxID Review';
}
