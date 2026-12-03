import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Banknote,
  CheckCircle2,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  PlusCircle,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import {
  CORE_FEATURED_VARIANT_IDS,
  formatBdt,
  useCentralPricing,
} from '../lib/pricingConfig';
import { DSLinkLogo } from '../components/DSLinkLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ProductImageFrame } from '../components/ProductImageFrame';
import {
  BrandLogo,
  BrandLogoStrip,
  matchBrandIdFromName,
} from '../components/BrandLogo';
import { ISO_COUNTRIES } from '../data/isoCountries';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  clearPrivateBrowserCachesOnLogout,
  consumePendingRetailerReturnUrl,
  loadRetailerPreferences,
  saveRetailerPreferences,
  setPendingRetailerReturnUrl,
  useRetailerPwaManifest,
} from '../lib/retailerPreferences';

export interface RetailerPortalPageProps {
  initialView?: 'portal' | 'login' | 'set_password';
  onNavigate?: (path: string) => void;
}

type PortalTab =
  | 'overview'
  | 'catalog'
  | 'create_order'
  | 'my_orders'
  | 'activation'
  | 'commission'
  | 'payouts'
  | 'profile_kyc'
  | 'support';

const PACKAGE_OPTIONS = [
  { id: 'residential-lite', name: 'Residential Lite', monthlyFeeBdt: 4200, rentalEligible: true },
  { id: 'residential', name: 'Residential', monthlyFeeBdt: 6000, rentalEligible: true },
  { id: 'roam-50gb', name: 'Roam 50GB', monthlyFeeBdt: 6000, rentalEligible: false },
  { id: 'roam-unlimited', name: 'Roam Unlimited', monthlyFeeBdt: 12000, rentalEligible: false },
];

function formatMinor(minor: number, currency: string): string {
  const safe = Number(minor) || 0;
  if (currency === 'USD') {
    return `$${(safe / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  }
  return `৳${Math.round(safe / 100).toLocaleString('en-US')}`;
}

export const RetailerPortalPage: React.FC<RetailerPortalPageProps> = ({
  initialView = 'portal',
  onNavigate,
}) => {
  const { pricing } = useCentralPricing();
  const isOnline = useOnlineStatus();
  const [retailerPrefs, setRetailerPrefs] = useState(() => loadRetailerPreferences());

  // Security: Bearer token stored strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [overviewData, setOverviewData] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [activeTab, setActiveTab] = useState<PortalTab>(() => {
    if (typeof window !== 'undefined') {
      const t = new URLSearchParams(window.location.search).get('tab') as PortalTab | null;
      if (t) return t;
      const segments = window.location.pathname
        .toLowerCase()
        .replace(/\/+$/, '')
        .split('/')
        .filter(Boolean);
      const last = segments[segments.length - 1] || '';
      const tabFromPath: Record<string, PortalTab> = {
        overview: 'overview',
        catalog: 'catalog',
        'create-order': 'create_order',
        create_order: 'create_order',
        orders: 'my_orders',
        'my-orders': 'my_orders',
        my_orders: 'my_orders',
        activation: 'activation',
        commission: 'commission',
        payouts: 'payouts',
        profile: 'profile_kyc',
        kyc: 'profile_kyc',
        profile_kyc: 'profile_kyc',
        support: 'support',
      };
      if (tabFromPath[last]) return tabFromPath[last];
    }
    return 'overview';
  });

  // Set-password single-use token state
  const urlToken = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token') || '';
  }, []);
  const isSetPasswordView = initialView === 'set_password' || Boolean(urlToken);

  const [tokenCheckLoading, setTokenCheckLoading] = useState(false);
  const [tokenInfo, setTokenInfo] = useState<{
    valid: boolean;
    businessName?: string;
    email?: string;
    error?: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [settingPassword, setSettingPassword] = useState(false);
  const [setPasswordError, setSetPasswordError] = useState('');

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Create Order state
  const [orderMode, setOrderMode] = useState<'kit_with_activation' | 'kit_only' | 'bd_rental'>(
    'kit_with_activation'
  );
  const [selectedKitId, setSelectedKitId] = useState<string>('starlink-standard-4x-bd-residential');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('residential-lite');
  const [destinationCountryIso2, setDestinationCountryIso2] = useState<string>('BD');
  const [sellingPriceBdt, setSellingPriceBdt] = useState<string>('14000');
  const [quantity, setQuantity] = useState<number>(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [starlinkSetupEmail, setStarlinkSetupEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'prepaid_bangla_qr' | 'card'>('cod');
  const [pricingPreview, setPricingPreview] = useState<any>(null);
  const [planFieldError, setPlanFieldError] = useState<string>('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Payout form state
  const [payoutCurrency, setPayoutCurrency] = useState<'BDT' | 'USD'>('BDT');
  const [payoutMethod, setPayoutMethod] = useState<'bKash' | 'Nagad' | 'Bank Transfer'>('bKash');
  const [payoutAmountMajor, setPayoutAmountMajor] = useState('');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutAccountName, setPayoutAccountName] = useState('');
  const [payoutBankDetails, setPayoutBankDetails] = useState('');
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutFeedback, setPayoutFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Profile & KYC update state
  const [profileContactName, setProfileContactName] = useState('');
  const [profileBusinessName, setProfileBusinessName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileWhatsapp, setProfileWhatsapp] = useState('');
  const [profileDistrictCity, setProfileDistrictCity] = useState('');
  const [profileBusinessAddress, setProfileBusinessAddress] = useState('');
  const [profileWebsite, setProfileWebsite] = useState('');
  const [profileKycDataUrl, setProfileKycDataUrl] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Enforce noindex, nofollow + DSLink Retailer PWA manifest + preserve return URL when signed out
  useEffect(() => {
    if (typeof document === 'undefined') return;
    useRetailerPwaManifest(true);
    document.title = 'DSLink Retailer Portal | DEVSPARK LINK';
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';

    if (typeof window !== 'undefined' && !authToken) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get('next');
      if (nextParam && nextParam.startsWith('/retailer')) {
        setPendingRetailerReturnUrl(nextParam);
      } else if (window.location.pathname.startsWith('/retailer/portal')) {
        setPendingRetailerReturnUrl(currentPath);
      }
    }
    return () => {
      useRetailerPwaManifest(false);
    };
  }, [authToken]);

  // Verify single-use password setup token if present
  useEffect(() => {
    if (!isSetPasswordView || !urlToken) return;
    let active = true;
    setTokenCheckLoading(true);
    fetch(`/api/retailer/set-password/verify?token=${encodeURIComponent(urlToken)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setTokenInfo(data);
      })
      .catch(() => {
        if (!active) return;
        setTokenInfo({ valid: false, error: 'Could not verify setup link.' });
      })
      .finally(() => {
        if (active) setTokenCheckLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isSetPasswordView, urlToken]);

  const fetchOverview = useCallback(async (token: string) => {
    setLoadingOverview(true);
    setOverviewError('');
    try {
      const res = await fetch('/api/retailer/me/overview', {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        setAuthToken(null);
        setOverviewData(null);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setOverviewError(data?.error || 'Could not load retailer portal data.');
        return;
      }
      setOverviewData(data);
      if (data?.retailer) {
        setProfileContactName(data.retailer.contactName || '');
        setProfileBusinessName(data.retailer.businessName || '');
        setProfilePhone(data.retailer.phone || '');
        setProfileWhatsapp(data.retailer.whatsapp || '');
        setProfileDistrictCity(data.retailer.districtOrCity || '');
        setProfileBusinessAddress(data.retailer.businessAddress || '');
        setProfileWebsite(data.retailer.websiteOrPageUrl || '');
      }
    } catch {
      setOverviewError('Network error while loading retailer portal. Check your connection and retry.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      fetchOverview(authToken);
    }
  }, [authToken, fetchOverview]);

  // Adjust defaults when switching order mode
  useEffect(() => {
    setPlanFieldError('');
    if (orderMode === 'bd_rental') {
      setSelectedKitId('starlink-rental-kit');
      setDestinationCountryIso2('BD');
      setSelectedPlanId((prev) =>
        prev === 'residential-lite' || prev === 'residential' ? prev : ''
      );
      setSellingPriceBdt('8000');
      setPaymentMethod('prepaid_bangla_qr');
    } else if (selectedKitId === 'starlink-rental-kit') {
      setSelectedKitId('starlink-standard-4x-bd-residential');
      setSellingPriceBdt('26000');
    }
  }, [orderMode, selectedKitId]);

  // Disable COD for international orders or rental
  useEffect(() => {
    if (orderMode === 'bd_rental' || destinationCountryIso2 !== 'BD') {
      if (paymentMethod === 'cod') {
        setPaymentMethod('prepaid_bangla_qr');
      }
    }
  }, [orderMode, destinationCountryIso2, paymentMethod]);

  // Live server pricing preview inside Create Order tab
  useEffect(() => {
    if (!authToken || activeTab !== 'create_order') return;
    const numericPrice = Math.max(0, Math.round(Number(sellingPriceBdt) || 0));
    const timer = setTimeout(() => {
      fetch('/api/retailer/pricing-preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          orderMode,
          kitProductId: selectedKitId,
          packageId: orderMode === 'kit_only' ? undefined : selectedPlanId,
          destinationCountryIso2,
          sellingPriceBdt: numericPrice,
          quantity,
        }),
      })
        .then((res) => res.json())
        .then((data) => setPricingPreview(data))
        .catch(() => setPricingPreview(null));
    }, 200);
    return () => clearTimeout(timer);
  }, [
    authToken,
    activeTab,
    orderMode,
    selectedKitId,
    selectedPlanId,
    destinationCountryIso2,
    sellingPriceBdt,
    quantity,
  ]);

  const handleCompletePasswordSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetPasswordError('');
    if (newPassword.length < 8) {
      setSetPasswordError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSetPasswordError('Passwords do not match.');
      return;
    }
    setSettingPassword(true);
    try {
      const res = await fetch('/api/retailer/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: urlToken, password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSetPasswordError(data?.error || 'Could not set password.');
        return;
      }
      if (data?.token) {
        setAuthToken(data.token);
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', '/retailer/portal');
        }
      }
    } catch {
      setSetPasswordError('Network error while setting password.');
    } finally {
      setSettingPassword(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/retailer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(data?.error || 'Invalid credentials or account not yet active.');
        return;
      }
      setAuthToken(data.token);
      setLoginPassword('');
      if (typeof window !== 'undefined') {
        const returnTo = consumePendingRetailerReturnUrl() || '/retailer/portal';
        window.history.replaceState({}, '', returnTo);
        const tabFromReturn = new URLSearchParams(returnTo.split('?')[1] || '').get('tab') as PortalTab | null;
        if (tabFromReturn) setActiveTab(tabFromReturn);
      }
    } catch {
      setLoginError('Unable to reach server. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setOrderFeedback(null);
    setPlanFieldError('');

    if (
      orderMode === 'bd_rental' &&
      selectedPlanId !== 'residential-lite' &&
      selectedPlanId !== 'residential'
    ) {
      setPlanFieldError('একটি সার্ভিস প্যাকেজ নির্বাচন করুন');
      return;
    }

    setOrderSubmitting(true);
    try {
      const idempotencyKey = `RET-ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch('/api/retailer/me/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          idempotencyKey,
          orderMode,
          kitProductId: orderMode === 'bd_rental' ? 'starlink-rental-kit' : selectedKitId,
          packageId: orderMode === 'kit_only' ? undefined : selectedPlanId,
          destinationCountryIso2,
          sellingPriceBdt: Math.max(0, Math.round(Number(sellingPriceBdt) || 0)),
          quantity,
          paymentMethod,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          deliveryAddress: deliveryAddress.trim(),
          serviceAddress:
            orderMode === 'kit_only' ? undefined : (serviceAddress || deliveryAddress).trim(),
          starlinkSetupEmail:
            orderMode === 'kit_only' ? undefined : (starlinkSetupEmail || customerEmail).trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.fieldErrors?.servicePlan) {
          setPlanFieldError(String(data.fieldErrors.servicePlan));
        }
        setOrderFeedback({ tone: 'err', text: data?.error || 'Could not place order.' });
        return;
      }
      setOrderFeedback({
        tone: 'ok',
        text: `Order ${data?.order?.orderNumber || ''} created! Expected commission: ${formatMinor(
          data?.order?.pricing?.commissionMinor || 0,
          data?.order?.pricing?.currency || 'BDT'
        )} (pending until delivery & payment verification).`,
      });
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setDeliveryAddress('');
      setServiceAddress('');
      setStarlinkSetupEmail('');
      await fetchOverview(authToken);
    } catch {
      setOrderFeedback({ tone: 'err', text: 'Network error while creating order.' });
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handlePrintBrandedLabel = async (orderId: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/retailer/me/orders/${encodeURIComponent(orderId)}/label`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const html = await res.text();
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => document.body.removeChild(iframe), 2000);
        }, 250);
      }
    } catch {
      // non-fatal
    }
  };

  const handleWithdrawNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setPayoutFeedback(null);
    const amountMajor = Number(payoutAmountMajor);
    if (!Number.isFinite(amountMajor) || amountMajor <= 0) {
      setPayoutFeedback({ tone: 'err', text: 'Enter a valid withdrawal amount.' });
      return;
    }
    setPayoutSubmitting(true);
    try {
      const idempotencyKey = `PAYOUT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch('/api/retailer/me/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          idempotencyKey,
          currency: payoutCurrency,
          amountMinor: Math.round(amountMajor * 100),
          method: payoutMethod,
          accountNumber: payoutAccountNumber.trim(),
          accountName: payoutAccountName.trim(),
          bankDetails: payoutBankDetails.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPayoutFeedback({ tone: 'err', text: data?.error || 'Withdrawal request failed.' });
        return;
      }
      setPayoutFeedback({
        tone: 'ok',
        text: `Payout request ${data?.payout?.id || ''} submitted and balance reserved atomically.`,
      });
      setPayoutAmountMajor('');
      await fetchOverview(authToken);
    } catch {
      setPayoutFeedback({ tone: 'err', text: 'Network error submitting withdrawal.' });
    } finally {
      setPayoutSubmitting(false);
    }
  };

  // --- SCREEN 1: Single-Use Expiring Password Setup (/retailer/set-password?token=...) ---
  if (isSetPasswordView && !authToken) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-3">
            <DSLinkLogo variant="compact" label="DSLink Retailer" theme="dark" size="md" />
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300">
              <KeyRound className="w-3.5 h-3.5" />
              <span>RETAILER ACCOUNT ACTIVATION</span>
            </div>
            <h1 className="text-xl font-bold text-white">Set your DevSpark Link password</h1>
          </div>

          {tokenCheckLoading ? (
            <div className="text-center text-sm text-slate-400 py-6">
              Verifying secure invitation token...
            </div>
          ) : !tokenInfo?.valid ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs sm:text-sm text-rose-200 space-y-3">
              <div className="font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                <span>Invalid, used, or expired setup link</span>
              </div>
              <p>{tokenInfo?.error || 'Request a fresh password setup invite from DSLink Admin.'}</p>
              <a
                href="/retailer/login"
                className="inline-flex items-center gap-1.5 text-cyan-300 underline font-semibold"
              >
                <span>Go to Retailer Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <form onSubmit={handleCompletePasswordSetup} className="space-y-4">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-200">
                Activating retailer account for <strong>{tokenInfo.businessName}</strong> (
                {tokenInfo.email})
              </div>
              {setPasswordError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">
                  {setPasswordError}
                </div>
              )}
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">New Password (min 8 chars)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">Confirm Password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={settingPassword}
                className="w-full min-h-[46px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm cursor-pointer"
              >
                {settingPassword ? 'Activating Account...' : 'Set Password & Activate Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- SCREEN 2: Authenticated Retailer Login ---
  if (!authToken) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-3">
            <a
              href={retailerPrefs.regionMode === 'bangladesh' ? '/BD/' : '/retailer'}
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate(retailerPrefs.regionMode === 'bangladesh' ? '/BD/' : '/retailer');
                }
              }}
              aria-label="DSLink Retailer Home"
              className="inline-flex items-center min-h-[44px]"
            >
              <DSLinkLogo variant="compact" label="DSLink Retailer" theme="dark" size="md" />
            </a>
            <h1 className="text-xl font-bold text-white leading-snug">
              {retailerPrefs.lang === 'bn' ? 'রিটেইলার প্যানেলে লগইন করুন' : 'Sign in to DSLink Retailer'}
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {retailerPrefs.lang === 'bn'
                ? 'অনুমোদিত রিটেইলারদের জন্য। নতুন আবেদনকারীরা অনুমোদনের পর পাসওয়ার্ড সেটআপ লিংক পাবেন।'
                : 'Approved retailers only. New applicants receive a password setup link after review.'}
            </p>
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#04070c] p-1 text-xs">
              {(['bn', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    saveRetailerPreferences({ lang: code });
                    setRetailerPrefs((p) => ({ ...p, lang: code }));
                  }}
                  className={`min-h-[32px] px-2.5 rounded-md font-semibold cursor-pointer ${
                    retailerPrefs.lang === code
                      ? 'bg-cyan-400 text-[#04131a]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code === 'bn' ? 'বাংলা' : 'English'}
                </button>
              ))}
            </div>
          </div>

          {!isOnline && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200 leading-relaxed">
              {retailerPrefs.lang === 'bn'
                ? 'আপনি বর্তমানে অফলাইনে আছেন। রিটেইলার প্যানেলে লগইন করতে ইন্টারনেট সংযোগ প্রয়োজন।'
                : 'You are offline. Reconnect to the internet to sign in to the Retailer Portal.'}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200 leading-relaxed">
                {loginError}
              </div>
            )}
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-200">
                {retailerPrefs.lang === 'bn' ? 'নিবন্ধিত ইমেইল' : 'Registered Business Email'}
              </span>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-200">
                {retailerPrefs.lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
              </span>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={loginLoading || !isOnline}
              className="w-full min-h-[46px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm cursor-pointer"
            >
              {loginLoading
                ? retailerPrefs.lang === 'bn'
                  ? 'লগইন হচ্ছে...'
                  : 'Signing in...'
                : retailerPrefs.lang === 'bn'
                ? 'রিটেইলার লগইন'
                : 'Sign In to Retailer Portal'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <a
              href={retailerPrefs.regionMode === 'bangladesh' ? '/BD/#retailer-apply-form' : '/retailer#retailer-apply-form'}
              className="text-cyan-300 hover:underline py-1"
            >
              {retailerPrefs.lang === 'bn' ? 'রিটেইলার হিসেবে আবেদন করুন' : 'Apply as a retailer'}
            </a>
            <PWAInstallButton
              variant="inline"
              appName="DSLink Retailer"
              langOverride={retailerPrefs.lang}
              alwaysShow
            />
            <a
              href="https://wa.me/8801326370218"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-300 hover:underline py-1"
            >
              WhatsApp Support
            </a>
          </div>
        </div>
      </div>
    );
  }

  // --- SCREEN 3: Authenticated 8-Tab Retailer Dashboard ---
  const profile = overviewData?.retailer;
  const balances = overviewData?.balances || {
    BDT: { pendingMinor: 0, availableMinor: 0, reservedMinor: 0, paidMinor: 0, reversedMinor: 0 },
    USD: { pendingMinor: 0, availableMinor: 0, reservedMinor: 0, paidMinor: 0, reversedMinor: 0 },
  };
  const orders: any[] = overviewData?.orders || [];
  const ledger: any[] = overviewData?.ledger || [];
  const payouts: any[] = overviewData?.payouts || [];
  const activationOrders = orders.filter((o) => o.orderMode !== 'kit_only');
  const allCatalogProducts = Object.values(pricing.products).filter((p) => p.active !== false);

  const tabs: Array<{ id: PortalTab; label: string; icon: any }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'catalog', label: 'Catalog and Pricing', icon: ShoppingBag },
    { id: 'create_order', label: 'New Order', icon: PlusCircle },
    { id: 'my_orders', label: `Orders and Tracking (${orders.length})`, icon: Package },
    { id: 'activation', label: `Activation Status (${activationOrders.length})`, icon: Activity },
    { id: 'commission', label: 'Commissions and Payouts', icon: Wallet },
    { id: 'payouts', label: 'Payouts', icon: Banknote },
    { id: 'profile_kyc', label: 'Profile and KYC', icon: ShieldCheck },
    { id: 'support', label: 'Support', icon: MessageCircle },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#04070c]/95 backdrop-blur-md">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <DSLinkLogo
              variant="compact"
              label="DSLink Retailer"
              subtitle={profile?.businessName || 'Verified Retailer'}
              theme="dark"
              size="sm"
            />
            <div className="hidden sm:block border-l border-slate-800 pl-3 text-[11px] font-mono text-emerald-300 truncate max-w-[200px]">
              {profile?.referenceNumber || 'ACTIVE'} · {profile?.countryName || 'Global'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton
              variant="inline"
              appName="DSLink Retailer"
              langOverride={retailerPrefs.lang}
              alwaysShow
              className="hidden md:inline-flex"
            />
            <button
              type="button"
              onClick={() => authToken && fetchOverview(authToken)}
              disabled={!isOnline || loadingOverview}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400/60 text-xs text-slate-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthToken(null);
                setOverviewData(null);
                setOverviewError('');
                void clearPrivateBrowserCachesOnLogout();
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/60 text-xs text-rose-200 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'bg-[#0b0f17] text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {!isOnline && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs sm:text-sm text-amber-200 leading-relaxed">
            You are offline. Placing orders, updating KYC, checking live courier tracking, and requesting payouts require an active internet connection.
          </div>
        )}
        {overviewError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <span>{overviewError}</span>
            <button
              type="button"
              onClick={() => authToken && fetchOverview(authToken)}
              className="min-h-[36px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/40 text-white font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-emerald-500/35 bg-[#0b0f17] p-5">
                <div className="text-xs text-slate-400">Available Commission (BDT)</div>
                <div className="text-2xl font-mono font-bold text-emerald-300 mt-1">
                  {formatMinor(balances.BDT?.availableMinor || 0, 'BDT')}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  USD Available: {formatMinor(balances.USD?.availableMinor || 0, 'USD')}
                </div>
              </div>
              <div className="rounded-xl border border-amber-500/35 bg-[#0b0f17] p-5">
                <div className="text-xs text-slate-400">Pending Commission (BDT)</div>
                <div className="text-2xl font-mono font-bold text-amber-300 mt-1">
                  {formatMinor(balances.BDT?.pendingMinor || 0, 'BDT')}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Releases instantly on delivery + payment verification
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5">
                <div className="text-xs text-slate-400">Reserved / Paid Payouts (BDT)</div>
                <div className="text-2xl font-mono font-bold text-cyan-300 mt-1">
                  {formatMinor(
                    (balances.BDT?.reservedMinor || 0) + (balances.BDT?.paidMinor || 0),
                    'BDT'
                  )}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Reserved: {formatMinor(balances.BDT?.reservedMinor || 0, 'BDT')}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5">
                <div className="text-xs text-slate-400">Total Dropship Orders</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">{orders.length}</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Activation Queue items: {activationOrders.length}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('create_order')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Dropship Order</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('payouts')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 font-bold text-sm cursor-pointer"
              >
                <Banknote className="w-4 h-4" />
                <span>Withdraw Available Profit</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: CATALOG */}
        {activeTab === 'catalog' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white">Live DSLink Partner Catalog</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {allCatalogProducts.map((p) => {
                const isRental = p.category === 'rental';
                const minComm = isRental ? 0 : Math.round(p.price * 0.1);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden flex flex-col"
                  >
                    <div className="p-2.5 pb-0">
                      <ProductImageFrame
                        productId={p.id}
                        productName={p.name}
                        sku={p.sku}
                        awaitingApprovedPhoto={p.awaitingApprovedPhoto}
                        variantImage={p.image}
                        alt={p.imageAlt || p.name}
                        aspectClass="aspect-square"
                        paddingClass="p-1.5"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col gap-2">
                      <div className="text-[11px] font-mono text-cyan-300">{p.sku || p.id}</div>
                      <h3 className="text-sm font-bold text-white leading-snug">{p.name}</h3>
                      <div className="text-base font-mono font-bold text-white">
                        {formatBdt(p.price)}
                      </div>
                      <div className="text-xs text-emerald-300">
                        {isRental
                          ? 'BD Rental Base: ৳2,800 + 1st Month Sub'
                          : `10% Base Commission: ${formatBdt(minComm)} + 100% Markup`}
                      </div>
                      {CORE_FEATURED_VARIANT_IDS.includes(p.id as any) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isRental) {
                              setOrderMode('bd_rental');
                            } else {
                              setOrderMode('kit_with_activation');
                              setSelectedKitId(p.id);
                              setSellingPriceBdt(String(p.price + 1500));
                            }
                            setActiveTab('create_order');
                          }}
                          className="mt-auto w-full py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold cursor-pointer"
                        >
                          Sell This Kit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CREATE ORDER */}
        {activeTab === 'create_order' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleCreateOrder}
              className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 space-y-5"
            >
              <h2 className="text-lg font-bold text-white">Create Branded Dropship Order</h2>

              {orderFeedback && (
                <div
                  className={`rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                    orderFeedback.tone === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  {orderFeedback.text}
                </div>
              )}

              {/* Order Mode Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'kit_with_activation',
                    title: 'Option A: Kit + Package & Activation',
                    sub: 'Includes Starlink plan + Activation Queue',
                  },
                  {
                    id: 'kit_only',
                    title: 'Option B: শুধু কিট কিনুন (Kit Only)',
                    sub: 'প্যাকেজ ছাড়া শুধু হার্ডওয়্যার · Customer self-activates',
                  },
                  {
                    id: 'bd_rental',
                    title: 'Bangladesh Rental Kit (Standard 4X)',
                    sub: 'Starlink Standard 4X Only · Residential Lite / Residential বাধ্যতামূলক',
                  },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setOrderMode(m.id as any)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      orderMode === m.id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700 bg-[#04070c] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1">{m.sub}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Hardware Kit</span>
                  <select
                    value={orderMode === 'bd_rental' ? 'starlink-rental-kit' : selectedKitId}
                    disabled={orderMode === 'bd_rental'}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedKitId(nextId);
                      const prod = pricing.products[nextId];
                      if (prod) setSellingPriceBdt(String(prod.price + 1500));
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  >
                    {CORE_FEATURED_VARIANT_IDS.map((id) => {
                      const p = pricing.products[id];
                      if (!p) return null;
                      if (orderMode === 'bd_rental' && id !== 'starlink-rental-kit') return null;
                      if (orderMode !== 'bd_rental' && p.category === 'rental') return null;
                      return (
                        <option key={id} value={id}>
                          {p.name} ({formatBdt(p.price)})
                        </option>
                      );
                    })}
                  </select>
                </label>

                {orderMode !== 'kit_only' && (
                  <div className="space-y-1">
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-200">
                        {orderMode === 'bd_rental'
                          ? 'Starlink সার্ভিস প্যাকেজ (বাধ্যতামূলক) *'
                          : 'Starlink Subscription Plan'}
                      </span>
                      <select
                        value={selectedPlanId}
                        onChange={(e) => {
                          setSelectedPlanId(e.target.value);
                          if (planFieldError) setPlanFieldError('');
                        }}
                        className={`w-full rounded-lg border bg-[#04070c] px-3 py-2.5 text-sm text-white ${
                          planFieldError ? 'border-rose-400' : 'border-slate-700'
                        }`}
                      >
                        {orderMode === 'bd_rental' && (
                          <option value="">-- সার্ভিস প্যাকেজ নির্বাচন করুন --</option>
                        )}
                        {PACKAGE_OPTIONS.filter((p) =>
                          orderMode === 'bd_rental' ? p.rentalEligible : true
                        ).map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name} ({formatBdt(pkg.monthlyFeeBdt)}/mo)
                          </option>
                        ))}
                      </select>
                    </label>
                    {planFieldError && (
                      <p role="alert" className="text-xs font-medium text-rose-300">
                        {planFieldError}
                      </p>
                    )}
                  </div>
                )}

                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">
                    Your Customer Selling Price (BDT)
                  </span>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={sellingPriceBdt}
                    onChange={(e) => setSellingPriceBdt(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm font-mono text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Destination Country</span>
                  <select
                    value={destinationCountryIso2}
                    disabled={orderMode === 'bd_rental'}
                    onChange={(e) => setDestinationCountryIso2(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  >
                    {ISO_COUNTRIES.map((c) => (
                      <option key={c.iso2} value={c.iso2}>
                        {c.name} ({c.iso2})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Quantity</span>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Payment Method</span>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  >
                    {orderMode !== 'bd_rental' && destinationCountryIso2 === 'BD' && (
                      <option value="cod">Cash on Delivery (Bangladesh Only)</option>
                    )}
                    <option value="prepaid_bangla_qr">Advance Bangla QR / Bank Transfer</option>
                    <option value="card">Card Payment (Stripe)</option>
                  </select>
                  <div className="pt-1.5">
                    <BrandLogoStrip
                      brands={
                        paymentMethod === 'card'
                          ? ['stripe', 'visa', 'mastercard', 'amex']
                          : paymentMethod === 'prepaid_bangla_qr'
                          ? ['bkash', 'nagad', 'rocket']
                          : ['steadfast']
                      }
                      genericMethods={
                        paymentMethod === 'cod'
                          ? [{ id: 'cod', label: 'COD (BD)' }]
                          : paymentMethod === 'prepaid_bangla_qr'
                          ? [
                              { id: 'bangla-qr', label: 'Bangla QR' },
                              { id: 'bank-transfer', label: 'Bank' },
                            ]
                          : []
                      }
                      size="xs"
                      surface="dark"
                    />
                  </div>
                </label>
              </div>

              <div className="border-t border-slate-800 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Customer Full Name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Customer Phone *</span>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Customer Contact Email *</span>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Courier Delivery Address *</span>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>

                {orderMode !== 'kit_only' && (
                  <>
                    <label className="space-y-1">
                      <span className="font-semibold text-cyan-300">
                        Customer-Owned Starlink Setup Email * (Never ask for password)
                      </span>
                      <input
                        type="email"
                        required
                        value={starlinkSetupEmail}
                        onChange={(e) => setStarlinkSetupEmail(e.target.value)}
                        placeholder="Customer's own email for official Starlink setup"
                        className="w-full rounded-lg border border-cyan-500/40 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-cyan-300">
                        Fixed Starlink Service Address {orderMode === 'bd_rental' ? '(Bangladesh Only) *' : ''}
                      </span>
                      <input
                        type="text"
                        required={orderMode === 'bd_rental'}
                        value={serviceAddress}
                        onChange={(e) => setServiceAddress(e.target.value)}
                        placeholder="Exact installation address (can differ from courier address)"
                        className="w-full rounded-lg border border-cyan-500/40 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                      />
                    </label>
                  </>
                )}
              </div>

              <button
                type="submit"
                disabled={orderSubmitting}
                className="w-full min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm cursor-pointer"
              >
                {orderSubmitting ? 'Creating Branded Order...' : 'Submit Retailer Dropship Order'}
              </button>
            </form>

            {/* Live Server-Computed Breakdown & Commission Card */}
            <aside className="lg:col-span-4 rounded-2xl border border-cyan-500/30 bg-[#0b1220] p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">Live Server Pricing &amp; Commission</h3>
              {pricingPreview?.pricing ? (
                <div className="space-y-2.5 text-xs">
                  {orderMode === 'bd_rental' ? (
                    <>
                      <div className="flex justify-between text-slate-300">
                        <span>এককালীন রেন্টাল / অ্যাক্টিভেশন ফি (Standard 4X)</span>
                        <span className="font-mono text-white font-semibold">
                          {formatMinor(
                            pricingPreview.pricing.activationFeeMinor,
                            pricingPreview.pricing.currency
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-cyan-200">
                        <span>নির্বাচিত মাসিক সার্ভিস প্যাকেজ (আলাদা বিল)</span>
                        <span className="font-mono font-semibold">
                          {formatMinor(
                            pricingPreview.pricing.subscriptionMinor,
                            pricingPreview.pricing.currency
                          )}
                          /mo
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-300">
                      <span>DSLink Hardware List Price</span>
                      <span className="font-mono">
                        {formatMinor(pricingPreview.pricing.listPriceMinor, pricingPreview.pricing.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-300">
                    <span>Your Selling Price</span>
                    <span className="font-mono text-white font-semibold">
                      {formatMinor(pricingPreview.pricing.sellingPriceMinor, pricingPreview.pricing.currency)}
                    </span>
                  </div>
                  {orderMode !== 'bd_rental' && pricingPreview.pricing.subscriptionMinor > 0 && (
                    <div className="flex justify-between text-slate-300">
                      <span>1st-Month Starlink Plan</span>
                      <span className="font-mono">
                        {formatMinor(pricingPreview.pricing.subscriptionMinor, pricingPreview.pricing.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-300">
                    <span>Shipping</span>
                    <span className="font-mono">
                      {formatMinor(pricingPreview.pricing.shippingMinor, pricingPreview.pricing.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Tax</span>
                    <span className="font-mono">
                      {formatMinor(pricingPreview.pricing.taxMinor, pricingPreview.pricing.currency)}
                    </span>
                  </div>
                  <div className="border-t border-slate-700 pt-2 flex justify-between font-bold text-sm text-white">
                    <span>Customer Total</span>
                    <span className="font-mono">
                      {formatMinor(pricingPreview.pricing.customerTotalMinor, pricingPreview.pricing.currency)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 p-3.5 space-y-1">
                    <div className="text-[11px] text-emerald-300 font-semibold">
                      Your Verified Profit / Commission
                    </div>
                    <div className="text-xl font-mono font-extrabold text-emerald-200">
                      {formatMinor(pricingPreview.pricing.commissionMinor, pricingPreview.pricing.currency)}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Base: {formatMinor(pricingPreview.pricing.baseCommissionMinor, pricingPreview.pricing.currency)} · Markup:{' '}
                      {formatMinor(pricingPreview.pricing.markupProfitMinor, pricingPreview.pricing.currency)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-rose-300">
                  {pricingPreview?.error || 'Enter a valid selling price to preview commission.'}
                </div>
              )}
              <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-3">
                Parcel labels show <strong>{profile?.businessName}</strong> as sender and never
                display DSLink internal list price or commission.
              </div>
            </aside>
          </div>
        )}

        {/* TAB 4: MY ORDERS */}
        {activeTab === 'my_orders' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white">My Dropship Orders</h2>
            {orders.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-8 text-center text-sm text-slate-400">
                No dropship orders yet. Create your first order to earn commission.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-cyan-300 text-sm">
                          {ord.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-slate-200">
                          {ord.orderMode}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-cyan-950 text-cyan-200">
                          Delivery: {ord.fulfillmentStatus}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-950 text-emerald-200">
                          Payment: {ord.paymentStatus}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-white">
                        {ord.kitName} × {ord.quantity} — {ord.customerName} ({ord.customerPhone})
                      </div>
                      <div className="text-xs text-slate-400 leading-relaxed flex flex-wrap items-center gap-2">
                        <span>
                          {ord.deliveryAddress} ({ord.destinationCountryIso2})
                        </span>
                        {ord.courierName && (() => {
                          const matchedCourier = matchBrandIdFromName(ord.courierName);
                          return matchedCourier ? (
                            <BrandLogo
                              brand={matchedCourier}
                              size="xs"
                              surface="dark"
                              showLabel
                              labelText={ord.courierName}
                            />
                          ) : (
                            <span>· Courier: {ord.courierName}</span>
                          );
                        })()}
                        {ord.trackingNumber && <span>· Tracking: {ord.trackingNumber}</span>}
                      </div>
                      {ord.steadfast && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
                          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-sky-950/70 border border-sky-500/35 text-sky-200">
                            <BrandLogo brand="steadfast" size="xs" surface="light" />
                            <span>{ord.steadfast.milestone || 'Parcel Booked'}</span>
                          </span>
                          {ord.steadfast.consignmentId && (
                            <span className="text-slate-300">
                              CID #{ord.steadfast.consignmentId}
                            </span>
                          )}
                          {ord.steadfast.trackingCode && (
                            <span className="text-cyan-300">
                              Code: {ord.steadfast.trackingCode}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right text-xs font-mono">
                        <div className="text-white font-bold">
                          Total: {formatMinor(ord.pricing.customerTotalMinor, ord.pricing.currency)}
                        </div>
                        <div className="text-emerald-300">
                          Commission: {formatMinor(ord.pricing.commissionMinor, ord.pricing.currency)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePrintBrandedLabel(ord.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Branded Label</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ACTIVATION STATUS */}
        {activeTab === 'activation' && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white">Starlink Activation Queue Status</h2>
            <p className="text-xs text-slate-400">
              Tracked independently from courier delivery. Kit-Only orders do not enter the
              Activation Queue.
            </p>
            {activationOrders.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-8 text-center text-sm text-slate-400">
                No Option A or Rental orders in the activation queue yet.
              </div>
            ) : (
              <div className="space-y-3">
                {activationOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="font-mono text-xs text-cyan-300">{ord.orderNumber}</div>
                      <div className="text-sm font-bold text-white">
                        {ord.kitName} — {ord.packageName || 'Selected Plan'}
                      </div>
                      <div className="text-xs text-slate-400">
                        Setup Email: <span className="text-slate-200">{ord.starlinkSetupEmail}</span> · Service Address:{' '}
                        <span className="text-slate-200">{ord.serviceAddress}</span>
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-500/15 border border-cyan-400/40 text-cyan-200">
                        {ord.activationStatus}
                      </span>
                      {ord.officialStarlinkEmailSent && (
                        <div className="text-[11px] text-emerald-300 flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Official Starlink email handoff sent</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: COMMISSION LEDGER */}
        {activeTab === 'commission' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Commissions and Payouts Ledger (Minor-Unit Audit)
                </h2>
                <p className="text-xs text-slate-400">
                  Partner Tier Commission Rate:{' '}
                  <strong className="text-cyan-300 font-mono">
                    {profile?.commissionRatePercent || 10}%
                  </strong>{' '}
                  (10%–15% by tier/agreement) + 100% of any markup above DSLink list price
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('payouts')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#04131a] font-bold text-xs cursor-pointer"
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Request Payout</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-amber-500/30 bg-[#0b0f17] p-3.5">
                <div className="text-[11px] text-slate-400">Pending Balance</div>
                <div className="text-base font-mono font-bold text-amber-300 mt-0.5">
                  {formatMinor(balances.BDT?.pendingMinor || 0, 'BDT')}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-[#0b0f17] p-3.5">
                <div className="text-[11px] text-slate-400">Available Balance</div>
                <div className="text-base font-mono font-bold text-emerald-300 mt-0.5">
                  {formatMinor(balances.BDT?.availableMinor || 0, 'BDT')}
                </div>
              </div>
              <div className="rounded-xl border border-cyan-500/30 bg-[#0b0f17] p-3.5">
                <div className="text-[11px] text-slate-400">Paid Out</div>
                <div className="text-base font-mono font-bold text-cyan-300 mt-0.5">
                  {formatMinor(balances.BDT?.paidMinor || 0, 'BDT')}
                </div>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-[#0b0f17] p-3.5">
                <div className="text-[11px] text-slate-400">Reversed / Adjusted</div>
                <div className="text-base font-mono font-bold text-rose-300 mt-0.5">
                  {formatMinor(balances.BDT?.reversedMinor || 0, 'BDT')}
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400 font-mono uppercase">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Order / Ref</th>
                    <th className="p-3">Event</th>
                    <th className="p-3">Note</th>
                    <th className="p-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No commission entries yet.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="p-3 font-mono text-slate-400">
                          {new Date(entry.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-3 font-mono text-cyan-300">
                          {entry.orderNumber || entry.payoutId || entry.id}
                        </td>
                        <td className="p-3 font-mono">{entry.type}</td>
                        <td className="p-3 text-slate-300">{entry.note}</td>
                        <td
                          className={`p-3 text-right font-mono font-bold ${
                            entry.amountMinor >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {entry.amountMinor >= 0 ? '+' : '-'}
                          {formatMinor(Math.abs(entry.amountMinor), entry.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: PAYOUTS (WITHDRAW NOW) */}
        {activeTab === 'payouts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleWithdrawNow}
              className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">Withdraw Now</h2>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-200 flex justify-between">
                <span>Available ({payoutCurrency}):</span>
                <strong className="font-mono">
                  {formatMinor(balances[payoutCurrency]?.availableMinor || 0, payoutCurrency)}
                </strong>
              </div>
              {payoutFeedback && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    payoutFeedback.tone === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  {payoutFeedback.text}
                </div>
              )}
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-200">Currency</span>
                  <select
                    value={payoutCurrency}
                    onChange={(e) => setPayoutCurrency(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  >
                    <option value="BDT">BDT (৳)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </label>
                <div className="space-y-1.5">
                  <span className="block font-semibold text-slate-200">Payout Method</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Payout Method">
                    {(
                      [
                        { id: 'bKash' as const, brand: 'bkash' as const, label: 'bKash' },
                        { id: 'Nagad' as const, brand: 'nagad' as const, label: 'Nagad' },
                        { id: 'Bank Transfer' as const, label: 'Bank Transfer' },
                      ] as const
                    ).map((opt) => {
                      const active = payoutMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPayoutMethod(opt.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-lg border inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-cyan-400 bg-cyan-400/15 text-white'
                              : 'border-slate-700 bg-[#04070c] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {'brand' in opt ? (
                            <BrandLogo brand={opt.brand} size="xs" surface="light" />
                          ) : (
                            <Landmark className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">Amount ({payoutCurrency})</span>
                <input
                  type="number"
                  step="any"
                  required
                  value={payoutAmountMajor}
                  onChange={(e) => setPayoutAmountMajor(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm font-mono text-white"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">Account Holder Name *</span>
                <input
                  type="text"
                  required
                  value={payoutAccountName}
                  onChange={(e) => setPayoutAccountName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">
                  Wallet / Bank Account Number *
                </span>
                <input
                  type="text"
                  required
                  value={payoutAccountNumber}
                  onChange={(e) => setPayoutAccountNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm font-mono text-white"
                />
              </label>
              {payoutMethod === 'Bank Transfer' && (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-200">Bank Name, Branch &amp; Routing</span>
                  <input
                    type="text"
                    value={payoutBankDetails}
                    onChange={(e) => setPayoutBankDetails(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2.5 text-sm text-white"
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={payoutSubmitting}
                className="w-full min-h-[46px] rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-[#04131a] font-bold text-sm cursor-pointer"
              >
                {payoutSubmitting ? 'Submitting Withdrawal...' : 'Withdraw Now'}
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 space-y-4">
              <h3 className="text-base font-bold text-white">Payout History</h3>
              {payouts.length === 0 ? (
                <p className="text-xs text-slate-400">No withdrawal requests yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {payouts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-800 bg-[#04070c] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-mono font-bold text-white">
                          {formatMinor(p.amountMinor, p.currency)} · {p.method}
                        </div>
                        <div className="text-slate-400">
                          {p.accountName} ({p.accountNumber})
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full font-mono font-bold ${
                          p.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : p.status === 'failed'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 8: PROFILE AND KYC */}
        {activeTab === 'profile_kyc' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!authToken) return;
                setProfileSaving(true);
                setProfileFeedback(null);
                try {
                  const res = await fetch('/api/retailer/me/profile', {
                    method: 'PUT',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${authToken}`,
                    },
                    body: JSON.stringify({
                      contactName: profileContactName,
                      businessName: profileBusinessName,
                      phone: profilePhone,
                      whatsapp: profileWhatsapp,
                      districtOrCity: profileDistrictCity,
                      businessAddress: profileBusinessAddress,
                      websiteOrPageUrl: profileWebsite,
                      ...(profileKycDataUrl ? { kycVerificationDataUrl: profileKycDataUrl } : {}),
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setProfileFeedback({
                      tone: 'err',
                      text: data.error || 'Could not update profile.',
                    });
                    return;
                  }
                  setProfileFeedback({
                    tone: 'ok',
                    text: 'Partner profile & KYC records updated.',
                  });
                  setProfileKycDataUrl('');
                  fetchOverview(authToken);
                } catch {
                  setProfileFeedback({ tone: 'err', text: 'Network error updating profile.' });
                } finally {
                  setProfileSaving(false);
                }
              }}
              className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white">Partner Profile &amp; KYC Verification</h2>
                  <p className="text-xs text-slate-400">
                    Reference: <span className="font-mono text-cyan-300">{profile?.referenceNumber}</span> ·
                    Commission Tier:{' '}
                    <span className="font-mono text-emerald-300">
                      {profile?.commissionRatePercent || 10}%
                    </span>
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-bold">
                  APPROVED RETAILER
                </span>
              </div>

              {profileFeedback && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    profileFeedback.tone === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  {profileFeedback.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Contact Name</span>
                  <input
                    type="text"
                    required
                    value={profileContactName}
                    onChange={(e) => setProfileContactName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Business / Store Name</span>
                  <input
                    type="text"
                    required
                    value={profileBusinessName}
                    onChange={(e) => setProfileBusinessName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Phone Number</span>
                  <input
                    type="text"
                    required
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">WhatsApp Number</span>
                  <input
                    type="text"
                    value={profileWhatsapp}
                    onChange={(e) => setProfileWhatsapp(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">District / City</span>
                  <input
                    type="text"
                    required
                    value={profileDistrictCity}
                    onChange={(e) => setProfileDistrictCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-200">Website / Page URL</span>
                  <input
                    type="text"
                    value={profileWebsite}
                    onChange={(e) => setProfileWebsite(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">Business Address</span>
                <input
                  type="text"
                  required
                  value={profileBusinessAddress}
                  onChange={(e) => setProfileBusinessAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-200">
                  Update Private Verification / KYC Document (Trade License, NID, or Storefront Photo)
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setProfileKycDataUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-xs text-slate-300"
                />
              </label>
              <button
                type="submit"
                disabled={profileSaving}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm cursor-pointer"
              >
                {profileSaving ? 'Saving Profile & KYC...' : 'Save Profile & KYC'}
              </button>
            </form>

            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 space-y-3 text-xs text-slate-300">
              <h3 className="text-base font-bold text-white">KYC &amp; Data Privacy Status</h3>
              <p>
                Registered Email: <strong className="text-white">{profile?.email}</strong>
              </p>
              <p>
                Country: <strong className="text-white">{profile?.countryName} ({profile?.countryIso2})</strong>
              </p>
              <p>
                KYC Document on File:{' '}
                <strong className="text-emerald-300">
                  {profile?.hasKycVerification ? 'Verified & Stored Privately' : 'On File'}
                </strong>
              </p>
              <p className="text-slate-400 leading-relaxed">
                All uploaded trade licenses, national IDs, and storefront verification photos are
                isolated to your account and accessible only to DSLink Partner Compliance admins.
              </p>
            </div>
          </div>
        )}

        {/* TAB 9: SUPPORT */}
        {activeTab === 'support' && (
          <div className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 max-w-2xl space-y-4">
            <DSLinkLogo variant="compact" label="DSLink Retailer" subtitle="DEV SPARK SOFT LIMITED" theme="dark" size="md" />
            <h2 className="text-lg font-bold text-white">DSLink Partner Support Desk</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Need help with international courier quotes, activation handoffs, branded parcel
              labels, or payouts? Reach our Partner Operations team directly.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="https://wa.me/8801326370218"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-sm font-semibold hover:bg-emerald-500/25"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp +880 1326-370218</span>
              </a>
              <a
                href="mailto:support@devsparksoft.com.bd"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-700 bg-[#04070c] text-slate-200 text-sm font-semibold hover:border-cyan-400/60"
              >
                <ShieldCheck className="w-4 h-4 text-cyan-300" />
                <span>support@devsparksoft.com.bd</span>
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default RetailerPortalPage;
