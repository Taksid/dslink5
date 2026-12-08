import React from 'react';
import { Building2, Globe, ShieldCheck } from 'lucide-react';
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
  const dim = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';

  if (id === 'bkash') {
    return (
      <span
        className={`${dim} rounded-lg bg-[#E2136E] text-white inline-flex items-center justify-center shrink-0 shadow-xs`}
        aria-label="bKash"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M12.2 3L4.5 9.2l4.8 1.5L12.2 3zm.8.8L10.3 11l6.8 2.2L13 3.8zM5.6 10.6l5.4 8.9 1.6-7.2-7-1.7zm8.3 2l-1.4 6.5 7-5.8-5.6-.7z" />
        </svg>
      </span>
    );
  }

  if (id === 'nagad') {
    return (
      <span
        className={`${dim} rounded-lg bg-gradient-to-br from-[#F7941D] to-[#ED1C24] text-white inline-flex items-center justify-center shrink-0 shadow-xs`}
        aria-label="Nagad"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.1" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" />
          <path d="M9.5 15V9l5 6V9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  if (id === 'rocket') {
    return (
      <span
        className={`${dim} rounded-lg bg-[#8C3494] text-white inline-flex items-center justify-center shrink-0 shadow-xs`}
        aria-label="Rocket DBBL"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M13.5 3c3.5 1 6 4.1 6 7.5 0 1.8-.8 3.6-2 4.8l-3.8-3.8-4.2 4.2L5.7 12l4.2-4.2L8.1 6C9.6 4.1 11.5 3 13.5 3zM6 15.5l2.5 2.5-3.2 1.2L6 15.5z" />
        </svg>
      </span>
    );
  }

  if (id === 'upay') {
    return (
      <span
        className={`${dim} rounded-lg bg-[#FFD200] text-[#003E8A] inline-flex items-center justify-center shrink-0 font-extrabold text-xs shadow-xs`}
        aria-label="Upay"
      >
        uP
      </span>
    );
  }

  if (id === 'bank_transfer') {
    return (
      <span
        className={`${dim} rounded-lg bg-slate-800 border border-slate-700 text-cyan-300 inline-flex items-center justify-center shrink-0`}
        aria-label="Bank Transfer"
      >
        <Building2 className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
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
