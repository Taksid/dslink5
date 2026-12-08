import React, { useEffect, useState } from 'react';
import { Wifi } from 'lucide-react';
import { wifiBillingApi } from '../lib/wifiBillingApi';
import {
  DSLINK_PAY_FEE_PERCENT,
  type WifiMerchantPublic,
  type WifiPackage,
} from '../lib/wifiBillingTypes';
import { WifiBillPortalRenderer, type PortalPaymentOption } from '../components/WifiBillPortalRenderer';

interface WifiBillCaptivePortalPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export const WifiBillCaptivePortalPage: React.FC<WifiBillCaptivePortalPageProps> = ({
  slug,
  onNavigate,
}) => {
  const [loading, setLoading] = useState(true);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [merchant, setMerchant] = useState<WifiMerchantPublic | null>(null);
  const [packages, setPackages] = useState<WifiPackage[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PortalPaymentOption[]>([]);
  const [feePercent, setFeePercent] = useState<number>(DSLINK_PAY_FEE_PERCENT);
  const [initialVoucherCode, setInitialVoucherCode] = useState('');
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      if (w < 640) setViewportMode('mobile');
      else if (w < 1024) setViewportMode('tablet');
      else setViewportMode('desktop');
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  const loadPortal = async () => {
    setLoading(true);
    setPortalError(null);
    try {
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const previewDraft = params?.get('preview') === 'draft';
      const res = await wifiBillingApi.getPortalData(slug, previewDraft);
      setMerchant(res.merchant);
      setPackages(res.packages || []);
      setPaymentMethods(res.paymentMethods || []);
      setFeePercent(res.dslinkPayFeePercent ?? DSLINK_PAY_FEE_PERCENT);
    } catch (err: any) {
      setPortalError(err?.message || 'Unable to load captive portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qrVoucher = params.get('voucher');
      if (qrVoucher) setInitialVoucherCode(qrVoucher.toUpperCase());
    }
    loadPortal();
  }, [slug]);

  // Apply merchant dark/light theme, document title, and custom favicon
  useEffect(() => {
    if (!merchant || typeof document === 'undefined') return;
    const root = document.documentElement;
    if (merchant.branding.portalTheme === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }

    document.title = `${merchant.businessName} — WiFi Billing & Hotspot Access`;

    const favUrl = merchant.portalDesign?.faviconUrl;
    if (favUrl) {
      let iconEl = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (!iconEl) {
        iconEl = document.createElement('link');
        iconEl.rel = 'icon';
        document.head.appendChild(iconEl);
      }
      iconEl.href = favUrl;
    }

    return () => {
      root.classList.add('dark');
    };
  }, [merchant]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 mx-auto rounded-full border-2 border-slate-700 border-t-cyan-400 animate-spin" />
          <div className="text-xs font-mono text-slate-400">Loading Captive Portal...</div>
        </div>
      </div>
    );
  }

  if (portalError || !merchant) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0b1220] p-6 space-y-4 text-center">
          <Wifi className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-xl font-bold">Hotspot Portal Unavailable</h1>
          <p className="text-sm text-slate-400">{portalError || 'Merchant portal not found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate('/wifibill')}
            className="min-h-[44px] px-5 rounded-lg bg-cyan-400 text-[#04131a] text-sm font-bold cursor-pointer"
          >
            Go to DSLink WiFi Billing
          </button>
        </div>
      </div>
    );
  }

  return (
    <WifiBillPortalRenderer
      merchant={merchant}
      packages={packages}
      paymentMethods={paymentMethods}
      feePercent={feePercent}
      viewportMode={viewportMode}
      initialVoucherCode={initialVoucherCode}
      onNavigate={onNavigate}
    />
  );
};

export default WifiBillCaptivePortalPage;
