import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Lock,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  DSLINK_PAY_MESSAGES_BN,
  DSLinkPayProvider,
  DSLinkPayRequestPublic,
  EXACT_BANGLA_QR_IMAGE_URL,
  MANUAL_BANGLA_QR_INSTRUCTIONS_BN,
  MANUAL_BANGLA_QR_PROVIDER_LABEL_BN,
  NPSB_CITY_BANK_INSTRUCTIONS_BN,
  VERIFIED_BANGLA_QR_MERCHANT_ID,
  VERIFIED_BANGLA_QR_MERCHANT_NAME,
  formatPayAmount,
  getDSLinkPayStatusMeta,
  getProviderAccentTheme,
  searchPaymentProviders,
} from '../lib/dslinkPayConfig';
import { RENTAL_SHIPPING_EXCLUSION_NOTICE_BN } from '../lib/dslinkPayRules';
import { StripeInlineCardForm } from '../components/StripeInlineCardForm';
import { DSLinkLogo } from '../components/DSLinkLogo';
import { BrandLogo, BrandId } from '../components/BrandLogo';
import { DSLinkManualPaymentsPanel } from '../components/DSLinkManualPaymentsPanel';
import { BanglaQrErrorReportModal } from '../components/BanglaQrErrorReportModal';
const ManualPayAdminPortal = lazy(() =>
  import('../components/ManualPayAdminPortal').then((m) => ({
    default: m.ManualPayAdminPortal,
  }))
);
import {
  buildTopUpWhatsAppSupportUrl,
  getStarlinkFulfillmentStatusMeta,
} from '../lib/topUpConfig';

interface DSLinkPayPageProps {
  token: string;
  onNavigate?: (path: string) => void;
}

type PaymentTabId = 'mfs' | 'bank' | 'card' | 'cod';

const UNIVERSAL_BANGLA_QR_PROVIDER: DSLinkPayProvider = {
  id: 'bangla-qr',
  name: 'Bangla QR (Any Wallet or Bank)',
  nameBn: 'Bangla QR (যেকোনো ওয়ালেট / ব্যাংক)',
  shortName: 'Bangla QR',
  category: 'mfs',
  group: 'wallet',
  domain: 'banglaqr.com',
  banglaQrSupported: true,
  npsbSupported: true,
  brandPrimaryColor: '#0284c7',
  brandSecondaryColor: '#0f172a',
  officialBrandSvgDataUri: '',
  instructionEn: 'Scan DEV SPARK SOFT LIMITED Bangla QR with any MFS or Bank app and submit TrxID.',
  instructionBn: MANUAL_BANGLA_QR_INSTRUCTIONS_BN,
  bankTransferInstructionBn: MANUAL_BANGLA_QR_INSTRUCTIONS_BN,
  bankTransferInstructionEn: 'Scan DEV SPARK SOFT LIMITED Bangla QR with any Bank or MFS app and submit TrxID.',
  searchAliases: ['bangla qr', 'qr', 'banglaqr', 'mfs', 'bank'],
};

const ProviderLogoFrame: React.FC<{ provider: DSLinkPayProvider; compact?: boolean }> = ({
  provider,
  compact = false,
}) => {
  if (provider.id === 'bangla-qr') {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-lg bg-white border border-slate-200 p-1 overflow-hidden ${
          compact ? 'w-14 h-8' : 'w-full h-10'
        }`}
      >
        <img
          src="/assets/logos/bangla-qr.svg"
          alt="Bangla QR"
          className="w-full h-full object-contain block select-none"
        />
      </div>
    );
  }
  return (
    <BrandLogo
      brand={provider.id as BrandId}
      domain={provider.domain}
      name={provider.name}
      fallbackSvgDataUri={provider.officialBrandSvgDataUri}
      size={compact ? 'md' : 'lg'}
      surface="light"
      className={compact ? 'w-14 h-8 px-1.5 border border-slate-200' : 'w-full h-10 px-2 border border-slate-200'}
      imgClassName={compact ? 'max-h-6 w-full' : 'max-h-7 w-full'}
    />
  );
};

export const DSLinkPayPage: React.FC<DSLinkPayPageProps> = ({ token, onNavigate }) => {
  if (!token || !token.trim()) {
    return (
      <Suspense
        fallback={
          <div className="min-h-[100dvh] bg-[#04070c] flex items-center justify-center text-xs font-mono text-slate-400">
            Loading DSLink Pay Admin...
          </div>
        }
      >
        <ManualPayAdminPortal onNavigate={onNavigate} />
      </Suspense>
    );
  }
  return <DSLinkPayTokenView token={token} onNavigate={onNavigate} />;
};

const DSLinkPayTokenView: React.FC<DSLinkPayPageProps> = ({ token, onNavigate }) => {
  const [paymentRequest, setPaymentRequest] = useState<DSLinkPayRequestPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PaymentTabId>('mfs');
  const [providerQuery, setProviderQuery] = useState('');
  // Shared Bangla QR overlay for enabled MFS wallets & Bangla QR banks (no URL change)
  const [selectedQrProvider, setSelectedQrProvider] = useState<DSLinkPayProvider | null>(null);
  // Dedicated NPSB — City Bank Transfer modal (City Bank account details displayed ONLY here)
  const [selectedNpsbProvider, setSelectedNpsbProvider] = useState<DSLinkPayProvider | null>(null);
  const lastFocusedProviderIdRef = useRef<string | null>(null);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [retryDismissedBanner, setRetryDismissedBanner] = useState(false);

  const [trxId, setTrxId] = useState('');
  const [bankTransferRef, setBankTransferRef] = useState('');
  const [senderBankName, setSenderBankName] = useState('');
  const [proofFile, setProofFile] = useState<{
    dataUrl: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [planUpdating, setPlanUpdating] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [stripePolling, setStripePolling] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);

  const handleSelectProofFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubmitError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setSubmitError('শুধুমাত্র JPG, PNG, WebP স্ক্রিনশট অথবা PDF রসিদ আপলোড করা যাবে।');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('ফাইলের সাইজ ৫ MB-এর কম হতে হবে।');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setProofFile({
        dataUrl: result,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  // Post-completion 5-second countdown redirect back to DSLink storefront
  const [completionOutcome, setCompletionOutcome] = useState<'manual' | 'card' | 'cod' | null>(null);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(5);
  const redirectTriggeredRef = useRef(false);

  const handleCloseActiveOverlay = useCallback(() => {
    if (submitting) return;
    const providerIdToFocus = lastFocusedProviderIdRef.current;
    setSelectedQrProvider(null);
    setSelectedNpsbProvider(null);
    setSubmitError(null);
    if (providerIdToFocus && typeof document !== 'undefined') {
      window.requestAnimationFrame(() => {
        const tileBtn = document.getElementById(
          `dslink-provider-tile-${providerIdToFocus}`
        ) as HTMLButtonElement | null;
        tileBtn?.focus();
      });
    }
  }, [submitting]);

  // Enforce pure white light theme & noindex, nofollow strictly on /pay/* without affecting storefront
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const hadDarkClass = htmlEl.classList.contains('dark');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const prevThemeColor = themeMeta?.getAttribute('content') || '#000000';

    let robotsMeta = document.querySelector('meta[name="robots"]');
    const createdRobots = !robotsMeta;
    const prevRobots = robotsMeta?.getAttribute('content') || '';
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow');

    htmlEl.classList.remove('dark');
    htmlEl.classList.add('dslink-pay-light');
    bodyEl.classList.add('dslink-pay-light');
    if (themeMeta) themeMeta.setAttribute('content', '#ffffff');

    return () => {
      htmlEl.classList.remove('dslink-pay-light');
      bodyEl.classList.remove('dslink-pay-light');
      if (hadDarkClass) htmlEl.classList.add('dark');
      if (themeMeta) themeMeta.setAttribute('content', prevThemeColor);
      if (robotsMeta) {
        if (createdRobots) {
          robotsMeta.remove();
        } else if (prevRobots) {
          robotsMeta.setAttribute('content', prevRobots);
        }
      }
    };
  }, []);

  // Lock background scroll while either overlay is open & close on Escape key returning focus to tile
  useEffect(() => {
    if (!selectedQrProvider && !selectedNpsbProvider) return;
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        handleCloseActiveOverlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedQrProvider, selectedNpsbProvider, submitting, handleCloseActiveOverlay]);

  const stripeReturnState = useMemo<'success' | 'cancel' | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const st = params.get('stripe');
    if (st === 'success') return 'success';
    if (st === 'cancel') return 'cancel';
    return null;
  }, []);

  // Build method tabs STRICTLY from server-approved eligibleMethods (ineligible methods are absent from DOM!)
  const enabledTabs = useMemo<PaymentTabId[]>(() => {
    if (!paymentRequest) return [];
    const tabs: PaymentTabId[] = [];
    if (paymentRequest.eligibleMethods.includes('bangla_qr')) tabs.push('mfs');
    if (paymentRequest.eligibleMethods.includes('bank_transfer')) tabs.push('bank');
    if (paymentRequest.eligibleMethods.includes('card')) {
      tabs.push('card');
    }
    if (paymentRequest.eligibleMethods.includes('cod')) tabs.push('cod');
    return tabs;
  }, [paymentRequest]);

  const fetchPaymentRequest = useCallback(
    async (silent = false): Promise<DSLinkPayRequestPublic | null> => {
      const cleanToken = String(token || '').trim();
      if (!cleanToken) {
        setLoadError('পেমেন্ট লিংকটি পাওয়া যায়নি। (Payment link token is missing.)');
        setLoading(false);
        return null;
      }
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/pay/${encodeURIComponent(cleanToken)}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success || !data?.paymentRequest) {
          setLoadError(
            data?.error || 'এই পেমেন্ট লিংকটি পাওয়া যায়নি অথবা অকার্যকর। (Payment link not found.)'
          );
          setPaymentRequest(null);
          return null;
        }
        const pr: DSLinkPayRequestPublic = data.paymentRequest;
        setPaymentRequest(pr);
        return pr;
      } catch {
        setLoadError('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchPaymentRequest(false);
  }, [fetchPaymentRequest]);

  useEffect(() => {
    if (enabledTabs.length > 0 && !enabledTabs.includes(activeTab)) {
      setActiveTab(enabledTabs[0]);
    }
  }, [enabledTabs, activeTab]);

  // Poll live server status after Stripe redirect (?stripe=success) — NEVER mark paid client-side
  useEffect(() => {
    if (stripeReturnState !== 'success') return;
    if (paymentRequest?.status === 'paid') {
      setStripePolling(false);
      if (!completionOutcome) {
        setCountdownSeconds(5);
        setCompletionOutcome('card');
      }
      return;
    }
    if (!paymentRequest) return;
    let cancelled = false;
    let attempts = 0;
    setStripePolling(true);

    const timer = window.setInterval(async () => {
      attempts += 1;
      const latest = await fetchPaymentRequest(true);
      if (cancelled) return;
      if (latest?.status === 'paid') {
        window.clearInterval(timer);
        setStripePolling(false);
        setCountdownSeconds(5);
        setCompletionOutcome('card');
      } else if (attempts >= 8) {
        window.clearInterval(timer);
        setStripePolling(false);
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [stripeReturnState, paymentRequest?.status, completionOutcome, fetchPaymentRequest]);

  const storefrontReturnPath = useMemo(() => {
    const ref = paymentRequest?.confirmationRef;
    if (ref) return `/?checkout_confirmed=${encodeURIComponent(ref)}`;
    return '/';
  }, [paymentRequest?.confirmationRef]);

  const navigateBackToDSLink = useCallback(() => {
    if (redirectTriggeredRef.current) return;
    redirectTriggeredRef.current = true;
    if (onNavigate) {
      onNavigate(storefrontReturnPath);
    } else {
      window.location.assign(storefrontReturnPath);
    }
  }, [onNavigate, storefrontReturnPath]);

  // 5-second countdown auto-redirect back to DSLink storefront after completion
  useEffect(() => {
    if (!completionOutcome) return;
    redirectTriggeredRef.current = false;
    setCountdownSeconds(5);

    const interval = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          navigateBackToDSLink();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [completionOutcome, navigateBackToDSLink]);

  const searchResults = useMemo(() => searchPaymentProviders(providerQuery), [providerQuery]);

  const activeProviders = useMemo(() => {
    if (activeTab === 'mfs') {
      const allowed = paymentRequest?.merchant?.enabledWalletIds;
      if (Array.isArray(allowed) && allowed.length > 0) {
        return searchResults.wallets.filter((w) => allowed.includes(w.id));
      }
      return searchResults.wallets;
    }
    if (activeTab === 'bank') return searchResults.banks;
    return [];
  }, [activeTab, searchResults, paymentRequest?.merchant?.enabledWalletIds]);

  const crossTabMatches = useMemo(() => {
    if (!providerQuery.trim()) return [];
    if (activeTab === 'mfs' && enabledTabs.includes('bank')) return searchResults.banks;
    if (activeTab === 'bank' && enabledTabs.includes('mfs')) return searchResults.wallets;
    return [];
  }, [activeTab, providerQuery, searchResults, enabledTabs]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleOpenProviderOverlay = (provider: DSLinkPayProvider) => {
    if (submitting) return;
    lastFocusedProviderIdRef.current = provider.id;
    setSubmitError(null);
    if (provider.isNpsbDirectTransfer) {
      setSelectedQrProvider(null);
      setSelectedNpsbProvider(provider);
    } else {
      setSelectedNpsbProvider(null);
      setSelectedQrProvider(provider);
    }
  };

  const handleSelectPaymentPlan = async (mode: 'full' | 'advance_30') => {
    if (!paymentRequest || planUpdating || submitting) return;
    if ((paymentRequest.paymentPlanMode || 'full') === mode) return;
    setPlanUpdating(true);
    setSubmitError(null);
    try {
      const res = await fetch(
        `/api/pay/${encodeURIComponent(paymentRequest.token)}/select-payment-plan`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentPlanMode: mode }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success && data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
      } else {
        setSubmitError(data?.error || DSLINK_PAY_MESSAGES_BN.submitFailed);
      }
    } catch {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.submitFailed);
    } finally {
      setPlanUpdating(false);
    }
  };

  const handleSubmitManualTrxId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentRequest || !selectedQrProvider || submittingRef.current || submitting) return;
    setSubmitError(null);

    const cleanedTrx = trxId.trim();
    if (cleanedTrx.length < 4) {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.trxIdRequired);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const apiMethod = selectedQrProvider.group === 'bank' ? 'bank_transfer' : 'bangla_qr';
      const res = await fetch(`/api/pay/${encodeURIComponent(paymentRequest.token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: apiMethod,
          trxId: cleanedTrx,
          institutionId: selectedQrProvider.id,
          institutionName: selectedQrProvider.nameBn,
          ...(proofFile
            ? {
                proofFile: {
                  dataUrl: proofFile.dataUrl,
                  fileName: proofFile.fileName,
                  mimeType: proofFile.mimeType,
                },
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
      }
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || DSLINK_PAY_MESSAGES_BN.submitFailed);
        return;
      }
      setTrxId('');
      setProofFile(null);
      setSelectedQrProvider(null);
      setCompletionOutcome('manual');
    } catch {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.submitFailed);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmitNpsbTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentRequest || !selectedNpsbProvider || submittingRef.current || submitting) return;
    setSubmitError(null);

    const cleanedRef = bankTransferRef.trim();
    if (cleanedRef.length < 4) {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.bankRefRequired);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/pay/${encodeURIComponent(paymentRequest.token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'bank_transfer',
          trxId: cleanedRef,
          bankTransferReference: cleanedRef,
          senderBankName: senderBankName.trim() || undefined,
          institutionId: selectedNpsbProvider.id,
          institutionName: selectedNpsbProvider.name,
          ...(proofFile
            ? {
                proofFile: {
                  dataUrl: proofFile.dataUrl,
                  fileName: proofFile.fileName,
                  mimeType: proofFile.mimeType,
                },
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
      }
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || DSLINK_PAY_MESSAGES_BN.submitFailed);
        return;
      }
      setBankTransferRef('');
      setSenderBankName('');
      setProofFile(null);
      setSelectedNpsbProvider(null);
      setCompletionOutcome('manual');
    } catch {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.submitFailed);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handlePayWithCard = async () => {
    if (!paymentRequest || submittingRef.current || submitting) return;
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/pay/${encodeURIComponent(paymentRequest.token)}/stripe-checkout`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
      }
      if (!res.ok || !data?.success || !data?.url) {
        setSubmitError(data?.error || DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSelectCod = async () => {
    if (!paymentRequest || submittingRef.current || submitting) return;
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/pay/${encodeURIComponent(paymentRequest.token)}/select-cod`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
      }
      if (!res.ok || !data?.success) {
        setSubmitError(data?.error || DSLINK_PAY_MESSAGES_BN.submitFailed);
        return;
      }
      setCompletionOutcome('cod');
    } catch {
      setSubmitError(DSLINK_PAY_MESSAGES_BN.submitFailed);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleStartCodAdvance = async () => {
    if (!paymentRequest || submittingRef.current || submitting) return;
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/pay/${encodeURIComponent(paymentRequest.token)}/start-cod-advance`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.payPath) {
        setSubmitError(data?.error || 'COD অগ্রিম পেমেন্ট লিংক তৈরি করা যায়নি।');
        return;
      }
      if (onNavigate) {
        onNavigate(String(data.payPath));
      } else {
        window.location.assign(String(data.payPath));
      }
    } catch {
      setSubmitError('নেটওয়ার্ক ত্রুটি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSwitchCodToOnline = async () => {
    if (!paymentRequest || submittingRef.current || submitting) return;
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/pay/${encodeURIComponent(paymentRequest.token)}/pay-online-instead`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const data = await res.json().catch(() => ({}));
      if (data?.paymentRequest) {
        setPaymentRequest(data.paymentRequest);
        setCompletionOutcome(null);
      } else if (!res.ok) {
        setSubmitError(data?.error || 'অনলাইন পেমেন্ট অপশন চালু করা যায়নি।');
      }
    } catch {
      setSubmitError('নেটওয়ার্ক ত্রুটি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const isCodOrderConfirmedViaQuery = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('cod') === 'confirmed';
  }, []);

  const statusMeta = paymentRequest ? getDSLinkPayStatusMeta(paymentRequest.status) : null;
  const isProcessingNow =
    submitting ||
    (stripeReturnState === 'success' && paymentRequest?.status !== 'paid');

  const activeStatusDisplay = useMemo(() => {
    if (stripeReturnState === 'success' && paymentRequest?.status !== 'paid') {
      return {
        labelBn: 'পেমেন্ট নিশ্চিত করা হচ্ছে',
        labelEn: 'Confirming payment',
        tone: 'cyan' as const,
      };
    }
    if (isProcessingNow) {
      return {
        labelBn: 'প্রসেস হচ্ছে',
        labelEn: 'Processing',
        tone: 'cyan' as const,
      };
    }
    if (
      stripeReturnState === 'cancel' &&
      paymentRequest?.status === 'pending' &&
      !retryDismissedBanner
    ) {
      return {
        labelBn: 'পেমেন্ট সম্পন্ন হয়নি',
        labelEn: 'Cancelled — Retry Available',
        tone: 'rose' as const,
      };
    }
    if (!statusMeta) return null;
    return {
      labelBn: statusMeta.labelBn,
      labelEn: statusMeta.labelEn,
      tone: statusMeta.tone,
    };
  }, [isProcessingNow, stripeReturnState, paymentRequest?.status, retryDismissedBanner, statusMeta]);

  const currency = paymentRequest?.currency || 'BDT';
  const fmt = useCallback(
    (amt: number) => formatPayAmount(amt, currency),
    [currency]
  );

  const paymentTypeLabelBn = useMemo(() => {
    if (!paymentRequest) return 'পূর্ণ পেমেন্ট';
    switch (paymentRequest.paymentType) {
      case 'advance':
        return 'অগ্রিম পেমেন্ট';
      case 'remaining':
        return 'বাকি ব্যালেন্স';
      case 'subscription':
        return 'মাসিক সাবস্ক্রিপশন';
      default:
        return 'এখন পরিশোধযোগ্য';
    }
  }, [paymentRequest]);

  const statusToneClasses = (tone: 'cyan' | 'amber' | 'emerald' | 'rose' | 'slate') => {
    switch (tone) {
      case 'emerald':
        return 'border-emerald-200 bg-emerald-50 text-emerald-800';
      case 'amber':
        return 'border-amber-200 bg-amber-50 text-amber-900';
      case 'rose':
        return 'border-rose-200 bg-rose-50 text-rose-800';
      case 'cyan':
        return 'border-sky-200 bg-sky-50 text-sky-900';
      default:
        return 'border-slate-200 bg-slate-100 text-slate-700';
    }
  };

  const tabGridColsClass =
    enabledTabs.length >= 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : enabledTabs.length === 3
      ? 'grid-cols-2 min-[375px]:grid-cols-3'
      : enabledTabs.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  const canShowManualOverlay = Boolean(
    selectedQrProvider &&
      !selectedQrProvider.isNpsbDirectTransfer &&
      paymentRequest &&
      (paymentRequest.eligibleMethods.includes('bangla_qr') ||
        paymentRequest.eligibleMethods.includes('bank_transfer')) &&
      paymentRequest.currency === 'BDT'
  );

  const canShowNpsbOverlay = Boolean(
    selectedNpsbProvider &&
      selectedNpsbProvider.isNpsbDirectTransfer &&
      paymentRequest &&
      paymentRequest.eligibleMethods.includes('bank_transfer') &&
      paymentRequest.currency === 'BDT'
  );

  const showRemainingLater = Boolean(
    paymentRequest &&
      paymentRequest.remainingAfterThisPaymentAmount > 0 &&
      paymentRequest.status !== 'paid' &&
      paymentRequest.paymentType !== 'subscription'
  );

  const resolvedBanglaQrUrl = useMemo(() => {
    const raw = String(paymentRequest?.merchant?.banglaQrImageUrl || '').trim();
    if (!raw) return EXACT_BANGLA_QR_IMAGE_URL;
    return raw;
  }, [paymentRequest?.merchant?.banglaQrImageUrl]);

  const [qrImgSrc, setQrImgSrc] = useState<string>(EXACT_BANGLA_QR_IMAGE_URL);
  const [qrImgFailed, setQrImgFailed] = useState<boolean>(false);
  const [qrIssueModalOpen, setQrIssueModalOpen] = useState<boolean>(false);
  useEffect(() => {
    setQrImgSrc(resolvedBanglaQrUrl);
    setQrImgFailed(false);
  }, [resolvedBanglaQrUrl]);

  const handleQrImageError = useCallback(() => {
    const fallbackUrl = '/assets/payments/bangla-qr-merchant.jpg';
    setQrImgSrc((prev) => {
      if (prev === fallbackUrl) {
        setQrImgFailed(true);
        return prev;
      }
      return fallbackUrl;
    });
  }, []);

  const handleDownloadBanglaQr = useCallback(async () => {
    const targetSrc = qrImgSrc || EXACT_BANGLA_QR_IMAGE_URL;
    setDownloadingQr(true);
    try {
      const response = await fetch(targetSrc);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `DSLink-Bangla-QR-${paymentRequest?.requestRef || 'DEVSPARK'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement('a');
      link.href = targetSrc;
      link.download = `DSLink-Bangla-QR-${paymentRequest?.requestRef || 'DEVSPARK'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingQr(false);
    }
  }, [qrImgSrc, paymentRequest?.requestRef]);

  return (
    <div
      data-dslink-pay-theme="light"
      className="min-h-[100dvh] bg-white text-slate-900 font-sans flex flex-col overflow-x-clip pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      {/* Compact Pure-White Header with Circular DSLink Mark, DSLink Pay & Refresh */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-[52px] sm:h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('/') : window.location.assign('/'))}
            aria-label="DSLink Pay — Return to DEVSPARK LINK"
            className="flex items-center min-h-[44px] text-left cursor-pointer rounded-md min-w-0 shrink"
          >
            <DSLinkLogo
              variant="compact"
              label="DSLink Pay"
              theme="light"
              size="sm"
            />
          </button>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-600 font-medium">
              <Lock className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
              <span>DEV SPARK SOFT LIMITED</span>
            </span>
            <button
              type="button"
              onClick={() => fetchPaymentRequest(false)}
              disabled={loading || submitting}
              aria-label="স্ট্যাটাস রিফ্রেশ করুন"
              data-testid="dslink-pay-refresh-button"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 text-sky-700 ${loading || stripePolling ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline font-medium">রিফ্রেশ</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col justify-start lg:justify-center bg-white"
      >
        {loading && !paymentRequest ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <RefreshCw className="w-6 h-6 text-sky-700 animate-spin mx-auto" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">লোড হচ্ছে...</h1>
            <p className="text-xs sm:text-sm text-slate-600">
              নিরাপদ পেমেন্ট তথ্য যাচাই করা হচ্ছে।
            </p>
          </section>
        ) : loadError || !paymentRequest || !statusMeta || !activeStatusDisplay ? (
          <section className="rounded-2xl border border-rose-200 bg-white p-6 max-w-lg mx-auto w-full space-y-4">
            <div className="flex items-start gap-3">
              <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h1 className="text-lg font-bold text-slate-900">পেমেন্ট লিংক পাওয়া যায়নি</h1>
                <p className="text-sm text-slate-600 leading-relaxed">{loadError}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <a
                href="https://wa.me/8801326370218"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-sm"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp সহায়তা</span>
              </a>
              <button
                type="button"
                onClick={() => (onNavigate ? onNavigate('/cart') : window.location.assign('/cart'))}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-sm cursor-pointer"
              >
                কার্টে ফিরে যান
              </button>
            </div>
          </section>
        ) : (
          /* COMPACT CENTERED WHITE CHECKOUT CONTAINER */
          <div className="rounded-xl sm:rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <h1 className="sr-only">
              DSLink Pay — Order #{paymentRequest.requestRef} ({fmt(paymentRequest.requestedAmount)}{' '}
              {paymentRequest.currency})
            </h1>

            {/* MOBILE & PWA COMPACT TOP SUMMARY (Amount Due, Order Reference & Payment Status Immediately Below Header) */}
            <section
              aria-label="Payment amount summary"
              data-testid="mobile-payment-summary"
              className="lg:hidden border-b border-slate-200 bg-slate-50/80 px-3 py-2.5 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-600 leading-snug">
                    <span className="font-mono font-semibold text-slate-700 break-all">
                      #{paymentRequest.requestRef}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('ref-m', paymentRequest.requestRef)}
                      aria-label="রেফারেন্স কপি করুন"
                      className="inline-flex items-center justify-center min-w-[28px] min-h-[28px] rounded text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      {copiedKey === 'ref-m' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600 leading-tight">
                    {paymentRequest.paymentPlanMode === 'advance_30'
                      ? `${paymentRequest.advancePercent || 30}% অগ্রিম · এখন পরিশোধযোগ্য`
                      : paymentTypeLabelBn}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span
                      data-testid="mobile-amount-due"
                      className="text-2xl font-mono font-extrabold text-slate-900 tabular-nums leading-tight"
                    >
                      {fmt(paymentRequest.requestedAmount)}
                    </span>
                    <span className="text-xs font-bold text-sky-700">
                      {paymentRequest.currency}
                    </span>
                  </div>
                </div>

                <span
                  data-testid="payment-status-badge-mobile"
                  className={`max-w-full px-2 py-1 rounded-md border text-[11px] font-bold leading-snug break-words text-right ${statusToneClasses(
                    activeStatusDisplay.tone
                  )}`}
                >
                  {activeStatusDisplay.labelBn}
                </span>
              </div>

              {paymentRequest.isManualPaymentLink && paymentRequest.manualPaymentPurpose && (
                <div
                  data-testid="mobile-manual-payment-purpose"
                  className="rounded-xl border border-sky-200 bg-white px-3 py-2.5 space-y-1 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {paymentRequest.manualPaymentCategory && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-bold text-[11px]">
                        {paymentRequest.manualPaymentCategory}
                      </span>
                    )}
                    {paymentRequest.manualKitNumber && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]">
                        KIT: {paymentRequest.manualKitNumber}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">কিসের জন্য পেমেন্ট</div>
                  <p className="text-xs font-medium text-slate-900 leading-relaxed break-words">
                    {paymentRequest.manualPaymentPurpose}
                  </p>
                </div>
              )}

              {showRemainingLater && (
                <div
                  data-testid="mobile-advance-balance-strip"
                  className="rounded-lg border border-sky-200 bg-sky-50/80 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums"
                >
                  <span className="text-slate-700 font-medium">
                    সর্বমোট অর্ডার:{' '}
                    <strong className="font-mono text-slate-900">
                      {fmt(paymentRequest.orderTotalAmount)}
                    </strong>
                  </span>
                  <span className="text-amber-900 font-semibold">
                    বাকি ব্যালেন্স:{' '}
                    <strong className="font-mono">
                      {fmt(paymentRequest.remainingAfterThisPaymentAmount)} {paymentRequest.currency}
                    </strong>
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMobileDetailsOpen((prev) => !prev)}
                aria-expanded={mobileDetailsOpen}
                className="w-full min-h-[38px] flex items-center justify-between gap-2 text-xs font-medium text-slate-700 hover:text-slate-900 pt-1.5 border-t border-slate-200 text-left cursor-pointer"
              >
                <span className="min-w-0 break-words leading-snug">
                  অর্ডারের বিবরণ · {paymentRequest.items.length} আইটেম ({paymentRequest.countryCode})
                </span>
                {mobileDetailsOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                )}
              </button>

              {mobileDetailsOpen && (
                <div className="pt-2 space-y-2 text-xs border-t border-slate-200">
                  <ul className="divide-y divide-slate-200">
                    {paymentRequest.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-m-${idx}`}
                        className="py-1.5 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900 break-words leading-snug">
                            {item.name}
                          </div>
                          <div className="text-slate-500 tabular-nums">
                            {fmt(item.unitPrice)} × {item.quantity}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {fmt(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {paymentRequest.servicePlanName && (
                    <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">নির্বাচিত প্যাকেজ</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {paymentRequest.servicePlanName}
                        {paymentRequest.servicePlanFeeBdt
                          ? ` (${fmt(paymentRequest.servicePlanFeeBdt)}/মাস)`
                          : ''}
                      </span>
                    </div>
                  )}
                  <dl className="space-y-1 pt-1.5 border-t border-slate-200 tabular-nums">
                    <div className="flex items-start justify-between gap-2 text-slate-600">
                      <dt className="break-words">সাবটোটাল</dt>
                      <dd className="font-mono text-slate-900 shrink-0">
                        {fmt(paymentRequest.subtotalAmount)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2 text-slate-600">
                      <dt className="break-words">শিপিং ({paymentRequest.countryCode})</dt>
                      <dd className="font-mono text-slate-900 shrink-0">
                        {paymentRequest.shippingFeeAmount === 0
                          ? `ফ্রি (${fmt(0)})`
                          : fmt(paymentRequest.shippingFeeAmount)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2 font-bold text-slate-900 pt-1 border-t border-slate-200">
                      <dt className="break-words">সর্বমোট</dt>
                      <dd className="font-mono shrink-0">
                        {fmt(paymentRequest.orderTotalAmount)} {paymentRequest.currency}
                      </dd>
                    </div>
                    {showRemainingLater && (
                      <div className="flex items-start justify-between gap-2 text-amber-900 font-semibold">
                        <dt className="break-words">বাকি ব্যালেন্স</dt>
                        <dd className="font-mono shrink-0">
                          {fmt(paymentRequest.remainingAfterThisPaymentAmount)}{' '}
                          {paymentRequest.currency}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 text-[11px]">
                    <a
                      href={paymentRequest.billingPolicyUrl || '/billing-policy'}
                      className="font-semibold text-slate-700 underline hover:text-slate-900"
                    >
                      Public Billing Policy
                    </a>
                    <a
                      href="https://wa.me/8801326370218"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sky-700 hover:text-sky-900"
                    >
                      WhatsApp সহায়তা
                    </a>
                  </div>
                </div>
              )}
            </section>

            {/* TWO-COLUMN DESKTOP GRID: LEFT = AMOUNT & SUMMARY, RIGHT = METHOD SELECTION / STATUS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-slate-200 bg-white">
              {/* LEFT PANE (Desktop) */}
              <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-slate-50/70 p-5 xl:p-6 space-y-5 min-w-0">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 font-medium">
                        {paymentRequest.orderId ? 'অর্ডার নম্বর' : 'পেমেন্ট রেফারেন্স'}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div className="font-mono text-base font-extrabold text-slate-900 break-all">
                          #{paymentRequest.requestRef}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('ref-d', paymentRequest.requestRef)}
                          aria-label="রেফারেন্স কপি করুন"
                          className="p-1 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          {copiedKey === 'ref-d' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                    <span
                      data-testid="payment-status-badge-desktop"
                      className={`shrink-0 px-2.5 py-1 rounded-md border text-[11px] font-bold ${statusToneClasses(
                        activeStatusDisplay.tone
                      )}`}
                    >
                      {activeStatusDisplay.labelBn}
                    </span>
                  </div>

                  {/* Highlighted Amount Box */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-600">{paymentTypeLabelBn}</p>
                        <p className="text-3xl font-mono font-extrabold text-slate-900 tabular-nums mt-0.5 tracking-tight">
                          {fmt(paymentRequest.requestedAmount)}{' '}
                          <span className="text-sm font-bold text-sky-700">
                            {paymentRequest.currency}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('amt-d', String(paymentRequest.requestedAmount))}
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'amt-d' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                            <span>কপি</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center justify-between pt-1.5 border-t border-sky-200/70">
                      <span>গন্তব্য: {paymentRequest.countryName || paymentRequest.countryCode}</span>
                      <span className="font-mono font-semibold">{paymentRequest.currency}</span>
                    </div>
                  </div>

                  {paymentRequest.isManualPaymentLink && paymentRequest.manualPaymentPurpose && (
                    <div
                      data-testid="desktop-manual-payment-purpose"
                      className="rounded-xl border border-sky-200 bg-white p-3.5 space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {paymentRequest.manualPaymentCategory && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-bold text-[11px]">
                            {paymentRequest.manualPaymentCategory}
                          </span>
                        )}
                        {paymentRequest.manualKitNumber && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]">
                            KIT: {paymentRequest.manualKitNumber}
                          </span>
                        )}
                      </div>
                      {paymentRequest.manualCustomerName && (
                        <div className="text-xs font-semibold text-slate-800">
                          গ্রাহক: {paymentRequest.manualCustomerName}
                        </div>
                      )}
                      <div className="text-[11px] font-bold text-slate-500 pt-0.5">
                        কিসের জন্য পেমেন্ট
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-slate-900 leading-relaxed break-words">
                        {paymentRequest.manualPaymentPurpose}
                      </p>
                    </div>
                  )}

                  {/* Breakdown */}
                  <dl className="divide-y divide-slate-200 text-xs sm:text-sm tabular-nums">
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-slate-600">সাবটোটাল (Subtotal)</dt>
                      <dd className="font-mono font-medium text-slate-900">
                        {fmt(paymentRequest.subtotalAmount)}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <dt className="text-slate-600">
                        {paymentRequest.isRentalOrder
                          ? 'রেন্টাল শিপিং (অগ্রিম)'
                          : `শিপিং চার্জ (${paymentRequest.countryCode})`}
                      </dt>
                      <dd className="font-mono font-medium text-slate-900">
                        {paymentRequest.shippingFeeAmount === 0
                          ? `ফ্রি (${fmt(0)})`
                          : fmt(paymentRequest.shippingFeeAmount)}
                      </dd>
                    </div>
                    {paymentRequest.rentalBreakdown && paymentRequest.paymentType !== 'subscription' && (
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-600">
                          এককালীন রেন্টাল / অ্যাক্টিভেশন ফি (
                          {paymentRequest.rentalBreakdown.activationCollectionRule === 'on_activation'
                            ? 'অ্যাক্টিভেশনে'
                            : 'অগ্রিম'}
                          )
                        </dt>
                        <dd className="font-mono font-medium text-slate-900">
                          {fmt(paymentRequest.rentalBreakdown.activationFeeBdt)}
                        </dd>
                      </div>
                    )}
                    {paymentRequest.servicePlanName && (
                      <div className="py-2.5 flex items-center justify-between gap-2 bg-sky-50/60 -mx-2 px-2 rounded-md">
                        <dt className="text-slate-700 font-medium">
                          {paymentRequest.isRentalOrder
                            ? 'নির্বাচিত মাসিক সার্ভিস প্যাকেজ (আলাদা বিল)'
                            : 'নির্বাচিত সার্ভিস প্যাকেজ'}
                        </dt>
                        <dd className="font-mono font-semibold text-sky-900 text-right">
                          {paymentRequest.servicePlanName}
                          {paymentRequest.servicePlanFeeBdt
                            ? ` (${fmt(paymentRequest.servicePlanFeeBdt)}/মাস)`
                            : ''}
                        </dd>
                      </div>
                    )}
                    <div className="py-2.5 flex items-center justify-between gap-2 font-bold text-slate-900">
                      <dt>সর্বমোট অর্ডার মূল্য</dt>
                      <dd className="font-mono">
                        {fmt(paymentRequest.orderTotalAmount)} {paymentRequest.currency}
                      </dd>
                    </div>
                    {paymentRequest.paidAmount > 0 && (
                      <div className="py-2.5 flex items-center justify-between gap-2 text-emerald-700 font-semibold">
                        <dt>ইতিমধ্যে পরিশোধিত</dt>
                        <dd className="font-mono">
                          {fmt(paymentRequest.paidAmount)} {paymentRequest.currency}
                        </dd>
                      </div>
                    )}
                    {showRemainingLater && (
                      <div className="py-2.5 flex items-center justify-between gap-2 text-amber-800 font-semibold">
                        <dt>পরে / ডেলিভারিতে পরিশোধযোগ্য</dt>
                        <dd className="font-mono">
                          {fmt(paymentRequest.remainingAfterThisPaymentAmount)} {paymentRequest.currency}
                        </dd>
                      </div>
                    )}
                    {paymentRequest.tenPercentBreakdown && (
                      <div className="py-2.5 space-y-1 rounded-lg border border-sky-200 bg-sky-50/70 p-2.5 text-xs">
                        <div className="font-bold text-sky-900">
                          DSLink Pay 10% Payment Option Breakdown
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Original Balance:</span>
                          <span className="font-mono">
                            {fmt(paymentRequest.tenPercentBreakdown.originalBalanceAmount)}{' '}
                            {paymentRequest.currency}
                          </span>
                        </div>
                        <div className="flex justify-between text-sky-900">
                          <span>{paymentRequest.tenPercentBreakdown.adjustmentLabel}:</span>
                          <span className="font-mono font-semibold">
                            {fmt(paymentRequest.tenPercentBreakdown.adjustmentAmount)}{' '}
                            {paymentRequest.currency}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-slate-900 border-t border-sky-200 pt-1">
                          <span>Amount Payable Now:</span>
                          <span className="font-mono">
                            {fmt(paymentRequest.tenPercentBreakdown.payableNowAmount)}{' '}
                            {paymentRequest.currency}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Remaining Balance After Payment:</span>
                          <span className="font-mono">
                            {fmt(
                              paymentRequest.tenPercentBreakdown.remainingAfterPayableNowAmount
                            )}{' '}
                            {paymentRequest.currency}
                          </span>
                        </div>
                      </div>
                    )}
                  </dl>

                  {/* Items Summary (Zero Customer PII) */}
                  <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                    {paymentRequest.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-d-${idx}`}
                        className="p-2.5 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 break-words">{item.name}</div>
                          {item.variantLabel && (
                            <div className="text-[11px] text-sky-700 font-mono">{item.variantLabel}</div>
                          )}
                          <div className="text-slate-500 tabular-nums">
                            {fmt(item.unitPrice)} × {item.quantity}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          {fmt(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {paymentRequest.servicePlanName && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 font-medium">নির্বাচিত প্যাকেজ</span>
                      <span className="font-bold text-slate-900 text-right">
                        {paymentRequest.servicePlanName}
                        {paymentRequest.servicePlanFeeBdt
                          ? ` (${fmt(paymentRequest.servicePlanFeeBdt)}/মাস)`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-slate-500">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-slate-700">
                        {paymentRequest.merchant.name}
                      </span>
                    </div>
                    <a
                      href="https://wa.me/8801326370218"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-700 hover:text-sky-900 font-semibold shrink-0"
                    >
                      WhatsApp সহায়তা
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
                    <a
                      href={paymentRequest.billingPolicyUrl || '/billing-policy'}
                      className="font-semibold text-slate-700 underline hover:text-slate-900"
                    >
                      Public Billing Policy
                    </a>
                    {paymentRequest.subscriberInvoiceUrl && (
                      <a
                        href={paymentRequest.subscriberInvoiceUrl}
                        className="font-semibold text-sky-700 underline hover:text-sky-900"
                      >
                        View Full Invoice & Submit Proof
                      </a>
                    )}
                  </div>
                </div>
              </aside>

              {/* RIGHT PANE: PAYMENT STATUS OR SERVER-APPROVED METHOD SELECTOR */}
              <div className="lg:col-span-7 p-3 sm:p-5 space-y-3.5 min-w-0 bg-white">
                {/* RENTAL SUBSCRIPTION EXCLUSION NOTICE (Verbatim Bangla) */}
                {paymentRequest.isRentalOrder &&
                  paymentRequest.paymentType !== 'subscription' && (
                    <div
                      data-testid="rental-exclusion-notice"
                      className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs sm:text-sm text-slate-800 space-y-1.5"
                    >
                      <p className="font-semibold text-slate-900 leading-relaxed">
                        {paymentRequest.rentalBreakdown?.subscriptionNoticeBn ||
                          RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}
                      </p>
                      {paymentRequest.rentalBreakdown && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-700 pt-1 border-t border-sky-200/70">
                          <span>
                            শিপিং (অগ্রিম): {fmt(paymentRequest.rentalBreakdown.rentalShippingFeeBdt)}
                          </span>
                          <span>
                            এককালীন ফি: {fmt(paymentRequest.rentalBreakdown.activationFeeBdt)} (
                            {paymentRequest.rentalBreakdown.activationCollectionRule ===
                            'on_activation'
                              ? 'অ্যাক্টিভেশনে'
                              : 'এখন পরিশোধযোগ্য'}
                            )
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                {/* COD ADVANCE SEPARATION NOTICE (when COD requires an advance) */}
                {paymentRequest.codAdvanceRequiredAmount &&
                  paymentRequest.codAdvanceRequiredAmount > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                      <p className="font-bold">ক্যাশ অন ডেলিভারি অগ্রিম শর্ত</p>
                      <p>
                        এখন অগ্রিম পরিশোধযোগ্য:{' '}
                        <strong className="font-mono">
                          {fmt(paymentRequest.codAdvanceRequiredAmount)} {paymentRequest.currency}
                        </strong>{' '}
                        · ডেলিভারির সময় বাকি:{' '}
                        <strong className="font-mono">
                          {fmt(paymentRequest.codRemainingOnDeliveryAmount || 0)}{' '}
                          {paymentRequest.currency}
                        </strong>
                      </p>
                    </div>
                  )}

                {/* PROCESSING / CONFIRMING PAYMENT STATE */}
                {isProcessingNow && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm"
                  >
                    <RefreshCw
                      className="w-4 h-4 text-sky-700 animate-spin shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold text-slate-900">
                        {stripeReturnState === 'success'
                          ? 'Confirming payment · পেমেন্ট নিশ্চিত করা হচ্ছে...'
                          : 'প্রসেস হচ্ছে...'}
                      </p>
                      <p className="text-slate-700 mt-0.5">
                        {stripeReturnState === 'success'
                          ? 'Confirming payment from server webhook verification. আপনার পেমেন্ট সার্ভার থেকে যাচাই হওয়া পর্যন্ত অপেক্ষা করুন।'
                          : 'আপনার অনুরোধ সার্ভারে প্রক্রিয়া করা হচ্ছে।'}
                      </p>
                    </div>
                  </div>
                )}

                {/* STRIPE CANCEL NOTICE */}
                {stripeReturnState === 'cancel' &&
                  statusMeta.acceptsPayment &&
                  !retryDismissedBanner && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex items-start justify-between gap-3 text-xs text-rose-900"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-bold">কার্ড পেমেন্ট বাতিল করা হয়েছে</p>
                          <p className="mt-0.5 text-rose-800">
                            কোনো টাকা কাটা হয়নি। আপনি আবার চেষ্টা করতে পারেন।
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRetryDismissedBanner(true)}
                        className="shrink-0 px-2.5 py-1.5 rounded-md border border-rose-300 bg-white text-rose-800 font-bold cursor-pointer"
                      >
                        বন্ধ করুন
                      </button>
                    </div>
                  )}

                {/* STATE: পেমেন্ট সফল হয়েছে (VERIFIED PAID) */}
                {paymentRequest.status === 'paid' && (
                  <section
                    data-testid="payment-paid-panel"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {DSLINK_PAY_MESSAGES_BN.headingCardSuccess}
                        </h2>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {DSLINK_PAY_MESSAGES_BN.cardPaymentSuccess} অর্ডার{' '}
                          <strong className="font-mono">
                            #{paymentRequest.orderId || paymentRequest.requestRef}
                          </strong>
                          -এর{' '}
                          <strong className="font-mono text-emerald-800">
                            {fmt(paymentRequest.requestedAmount)} {paymentRequest.currency}
                          </strong>{' '}
                          নিশ্চিত হয়েছে।
                        </p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs font-mono tabular-nums">
                      <div>
                        <dt className="text-slate-500">অর্ডার নম্বর</dt>
                        <dd className="font-bold text-slate-900">
                          {paymentRequest.orderId || paymentRequest.requestRef}
                        </dd>
                      </div>
                      {paymentRequest.invoiceNumber && (
                        <div>
                          <dt className="text-slate-500">ইনভয়েস নম্বর</dt>
                          <dd className="font-bold text-sky-800">
                            {paymentRequest.invoiceNumber}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-slate-500">পরিশোধিত পরিমাণ</dt>
                        <dd className="font-bold text-emerald-700">
                          {fmt(paymentRequest.paidAmount || paymentRequest.requestedAmount)}{' '}
                          {paymentRequest.currency}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">পেমেন্ট স্ট্যাটাস</dt>
                        <dd className="font-bold text-emerald-700">
                          {paymentRequest.remainingBalanceAmount > 0
                            ? DSLINK_PAY_MESSAGES_BN.statusAdvancePaid
                            : DSLINK_PAY_MESSAGES_BN.statusFullyPaid}
                        </dd>
                      </div>
                      {paymentRequest.orderCategory === 'starlink_topup' && (
                        <div>
                          <dt className="text-slate-500">Starlink টপ-আপ স্ট্যাটাস</dt>
                          <dd className="font-bold text-sky-800" data-testid="pay-receipt-fulfillment-status">
                            {
                              getStarlinkFulfillmentStatusMeta(
                                paymentRequest.starlinkTopUpStatus || 'queued'
                              ).labelBn
                            }{' '}
                            (
                            {
                              getStarlinkFulfillmentStatusMeta(
                                paymentRequest.starlinkTopUpStatus || 'queued'
                              ).labelEn
                            }
                            )
                          </dd>
                        </div>
                      )}
                    </dl>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {paymentRequest.subscriberInvoiceUrl && (
                        <a
                          href={paymentRequest.subscriberInvoiceUrl}
                          data-testid="pay-receipt-invoice-link"
                          className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold text-xs sm:text-sm"
                        >
                          <FileText className="w-4 h-4 text-[#0284c7]" aria-hidden="true" />
                          <span>ইনভয়েস ও রিসিপ্ট দেখুন</span>
                        </a>
                      )}
                      <a
                        href={
                          paymentRequest.whatsappSupportUrl ||
                          buildTopUpWhatsAppSupportUrl(
                            paymentRequest.invoiceNumber ||
                              paymentRequest.orderId ||
                              paymentRequest.requestRef
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="pay-receipt-whatsapp-link"
                        className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>WhatsApp-এ যোগাযোগ করুন</span>
                      </a>
                    </div>
                    {completionOutcome === 'card' && (
                      <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-2.5">
                        <p className="text-xs sm:text-sm font-semibold text-slate-800" data-testid="checkout-countdown-text">
                          আপনাকে {countdownSeconds} সেকেন্ডের মধ্যে DSLink ওয়েবসাইটে ফিরিয়ে নেওয়া হবে।
                        </p>
                        <button
                          type="button"
                          onClick={navigateBackToDSLink}
                          data-testid="back-to-dslink-button"
                          className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                        >
                          Back to DSLink
                        </button>
                      </div>
                    )}
                    {completionOutcome !== 'card' && (
                      <button
                        type="button"
                        onClick={navigateBackToDSLink}
                        className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        Back to DSLink
                      </button>
                    )}
                  </section>
                )}

                {/* STATE: পেমেন্টের তথ্য জমা হয়েছে (UNDER REVIEW — PERSISTS ACROSS REFRESHES/DEVICES) */}
                {paymentRequest.status === 'under_review' && (
                  <section
                    data-testid="payment-under-review-panel"
                    className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <Clock className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {DSLINK_PAY_MESSAGES_BN.headingManualSubmitted}
                        </h2>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {DSLINK_PAY_MESSAGES_BN.manualSubmitSuccess}
                        </p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-amber-200 bg-white p-3.5 text-xs font-mono tabular-nums">
                      <div>
                        <dt className="text-slate-500">অর্ডার নম্বর</dt>
                        <dd className="font-bold text-slate-900">
                          {paymentRequest.orderId || paymentRequest.requestRef}
                        </dd>
                      </div>
                      {paymentRequest.invoiceNumber && (
                        <div>
                          <dt className="text-slate-500">ইনভয়েস নম্বর</dt>
                          <dd className="font-bold text-sky-800">
                            {paymentRequest.invoiceNumber}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-slate-500">জমাকৃত TrxID / রেফারেন্স</dt>
                        <dd className="font-bold text-slate-900 break-all">
                          {paymentRequest.submittedTrxId || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">পেমেন্ট স্ট্যাটাস</dt>
                        <dd className="font-bold text-amber-800">
                          {DSLINK_PAY_MESSAGES_BN.statusUnderReview}
                        </dd>
                      </div>
                    </dl>

                    {completionOutcome === 'manual' && (
                      <div className="rounded-lg border border-amber-200 bg-white p-3 space-y-2.5">
                        <p className="text-xs sm:text-sm font-semibold text-slate-800" data-testid="checkout-countdown-text">
                          আপনাকে {countdownSeconds} সেকেন্ডের মধ্যে DSLink ওয়েবসাইটে ফিরিয়ে নেওয়া হবে।
                        </p>
                        <button
                          type="button"
                          onClick={navigateBackToDSLink}
                          data-testid="back-to-dslink-button"
                          className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                        >
                          Back to DSLink
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fetchPaymentRequest(false)}
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-900 cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 text-sky-700" aria-hidden="true" />
                        <span>স্ট্যাটাস চেক করুন</span>
                      </button>
                      {completionOutcome !== 'manual' && (
                        <button
                          type="button"
                          onClick={navigateBackToDSLink}
                          className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                        >
                          Back to DSLink
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {/* STATE: অর্ডার গ্রহণ করা হয়েছে (COD ACCEPTED) */}
                {paymentRequest.status === 'cod_selected' && (
                  <section
                    data-testid="payment-cod-panel"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <Banknote className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {DSLINK_PAY_MESSAGES_BN.headingCodAccepted}
                        </h2>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {DSLINK_PAY_MESSAGES_BN.codAccepted} অর্ডার{' '}
                          <strong className="font-mono">
                            #{paymentRequest.orderId || paymentRequest.requestRef}
                          </strong>{' '}
                          ক্যাশ অন ডেলিভারি হিসেবে সংরক্ষিত হয়েছে। ডেলিভারির সময়{' '}
                          <strong className="font-mono text-slate-900">
                            {fmt(paymentRequest.requestedAmount)} {paymentRequest.currency}
                          </strong>{' '}
                          পরিশোধ করুন।
                        </p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs font-mono tabular-nums">
                      <div>
                        <dt className="text-slate-500">অর্ডার নম্বর</dt>
                        <dd className="font-bold text-slate-900">
                          {paymentRequest.orderId || paymentRequest.requestRef}
                        </dd>
                      </div>
                      {paymentRequest.invoiceNumber && (
                        <div>
                          <dt className="text-slate-500">ইনভয়েস নম্বর</dt>
                          <dd className="font-bold text-sky-800">
                            {paymentRequest.invoiceNumber}
                          </dd>
                        </div>
                      )}
                      <div className="sm:col-span-2">
                        <dt className="text-slate-500">পেমেন্ট স্ট্যাটাস</dt>
                        <dd className="font-bold text-emerald-700">
                          {DSLINK_PAY_MESSAGES_BN.statusCodDue}
                        </dd>
                      </div>
                    </dl>
                    {/* DSLink Pay Link stays active alongside COD */}
                    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-2.5">
                      <div className="text-xs font-bold text-slate-900">
                        COD-এর সাথে DSLink Pay লিংক সক্রিয় রয়েছে (Pay Online Anytime)
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        আপনি চাইলে ডেলিভারির সময় নগদ পরিশোধ করতে পারেন, অথবা এখনই এই DSLink Pay লিংক দিয়ে bKash, Nagad, Bangla QR বা ব্যাংক ট্রান্সফারে অনলাইনে পেমেন্ট করতে পারেন।
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleSwitchCodToOnline}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>এখনই DSLink Pay-এ অনলাইনে পেমেন্ট করুন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              'cod-pay-link',
                              typeof window !== 'undefined' ? window.location.href : ''
                            )
                          }
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-semibold text-xs cursor-pointer"
                        >
                          {copiedKey === 'cod-pay-link' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              <span>DSLink Pay লিংক কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                              <span>DSLink Pay লিংক কপি করুন</span>
                            </>
                          )}
                        </button>
                        <a
                          href={`https://wa.me/8801326370218?text=${encodeURIComponent(
                            `Hello DSLink, my COD order #${paymentRequest.orderId || paymentRequest.requestRef} is confirmed.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>WhatsApp-এ যোগাযোগ</span>
                        </a>
                      </div>
                    </div>

                    {completionOutcome === 'cod' && (
                      <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-2.5">
                        <p className="text-xs sm:text-sm font-semibold text-slate-800" data-testid="checkout-countdown-text">
                          আপনাকে {countdownSeconds} সেকেন্ডের মধ্যে DSLink ওয়েবসাইটে ফিরিয়ে নেওয়া হবে।
                        </p>
                        <button
                          type="button"
                          onClick={navigateBackToDSLink}
                          data-testid="back-to-dslink-button"
                          className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                        >
                          Back to DSLink
                        </button>
                      </div>
                    )}
                    {completionOutcome !== 'cod' && (
                      <button
                        type="button"
                        onClick={navigateBackToDSLink}
                        className="min-h-[42px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        Back to DSLink
                      </button>
                    )}
                  </section>
                )}

                {/* STATE: পেমেন্ট রিকোয়েস্ট বাতিল হয়েছে (CANCELLED) */}
                {paymentRequest.status === 'cancelled' && (
                  <section
                    data-testid="payment-cancelled-panel"
                    className="rounded-xl border border-rose-200 bg-rose-50/70 p-5 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          পেমেন্ট রিকোয়েস্ট বাতিল হয়েছে
                        </h2>
                        <p className="text-sm text-rose-900 leading-relaxed">
                          {paymentRequest.cancellationReason ||
                            paymentRequest.revokedReason ||
                            'এই পেমেন্ট রিকোয়েস্টটি বাতিল করা হয়েছে এবং আর কোনো পেমেন্ট গ্রহণ করা হচ্ছে না।'}
                        </p>
                      </div>
                    </div>
                    <a
                      href="https://wa.me/8801326370218"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>WhatsApp-এ সহায়তা নিন</span>
                    </a>
                  </section>
                )}

                {/* STATE: EXPIRED OR REVOKED */}
                {(paymentRequest.status === 'expired' || paymentRequest.status === 'revoked') && (
                  <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-6 h-6 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {paymentRequest.status === 'expired'
                            ? 'পেমেন্ট লিংকের মেয়াদ শেষ হয়েছে'
                            : 'নতুন পেমেন্ট লিংক ইস্যু করা হয়েছে'}
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {paymentRequest.revokedReason ||
                            'এই পেমেন্ট লিংকটি আর সক্রিয় নয়। নতুন লিংকের জন্য DSLink-এ যোগাযোগ করুন।'}
                        </p>
                      </div>
                    </div>
                  </section>
                )}

                {/* ACTIVE PAYABLE VIEW: BUILD STRICTLY FROM SERVER-APPROVED eligibleMethods */}
                {statusMeta.acceptsPayment && (
                  <div className="space-y-4">
                    {isCodOrderConfirmedViaQuery && (
                      <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2 text-xs sm:text-sm text-emerald-950">
                        <div className="flex items-center gap-2 font-extrabold text-emerald-900">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                          <span>
                            আপনার Cash on Delivery (COD) অর্ডার #{paymentRequest.orderId || paymentRequest.requestRef} নিশ্চিত হয়েছে!
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          ডেলিভারির সময় <strong>{fmt(paymentRequest.requestedAmount)} {paymentRequest.currency}</strong> নগদ পরিশোধ করুন — অথবা নিচের <strong>DSLink Pay</strong> অপশনগুলো ব্যবহার করে এখনই অনলাইনে পেমেন্ট করতে পারেন। এই লিংকটি সংরক্ষণ করে রাখুন।
                        </p>
                      </div>
                    )}
                    {paymentRequest.status === 'rejected' && paymentRequest.rejectionReason && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-rose-900"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-bold">আগের ট্রানজেকশন আইডি যাচাই হয়নি</p>
                          <p className="mt-0.5 text-rose-800">{paymentRequest.rejectionReason}</p>
                        </div>
                      </div>
                    )}

                    {/* INTERNATIONAL DESTINATION WHEN STRIPE CARD IS DISABLED/UNCONFIGURED */}
                    {enabledTabs.length === 0 ? (
                      <section
                        data-testid="card-unavailable-destination-notice"
                        className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <CreditCard className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                          <div className="space-y-1.5">
                            <h2 className="text-base font-bold text-slate-900">
                              Card Payment Currently Unavailable for{' '}
                              {paymentRequest.countryName || paymentRequest.countryCode}
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                              Orders shipped outside Bangladesh are billed in{' '}
                              <strong>USD ({fmt(paymentRequest.requestedAmount)} USD)</strong> via
                              Card only. Online card checkout is currently unavailable for this
                              destination — your checkout draft remains unpaid. Please contact
                              DSLink support on WhatsApp for assistance.
                            </p>
                          </div>
                        </div>
                        <a
                          href="https://wa.me/8801326370218"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs sm:text-sm"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                          <span>Contact DSLink on WhatsApp</span>
                        </a>
                      </section>
                    ) : (
                      <>
                        {/* CONFIGURABLE FULL PAYMENT VS. 30% ADVANCE SELECTOR */}
                        {paymentRequest.advanceEligible &&
                          typeof paymentRequest.advanceAmount === 'number' &&
                          paymentRequest.advanceAmount > 0 && (
                            <div
                              data-testid="payment-plan-selector"
                              className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 sm:p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="text-xs font-bold text-slate-900 leading-snug break-words">
                                  পেমেন্ট অপশন (Full / {paymentRequest.advancePercent || 30}% Advance)
                                </span>
                                {planUpdating && (
                                  <span className="text-[11px] font-semibold text-sky-700 shrink-0">
                                    আপডেট হচ্ছে…
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={planUpdating || submitting}
                                  aria-pressed={(paymentRequest.paymentPlanMode || 'full') === 'full'}
                                  data-testid="plan-full-button"
                                  onClick={() => handleSelectPaymentPlan('full')}
                                  className={`min-h-[74px] rounded-lg border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors cursor-pointer disabled:opacity-50 min-w-0 flex flex-col justify-between ${
                                    (paymentRequest.paymentPlanMode || 'full') === 'full'
                                      ? 'border-[#0284c7] bg-sky-50 text-slate-900 ring-1 ring-[#0284c7]'
                                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1.5">
                                    <span className="text-xs font-extrabold leading-snug break-words">
                                      সম্পূর্ণ পেমেন্ট (100%)
                                    </span>
                                    {(paymentRequest.paymentPlanMode || 'full') === 'full' && (
                                      <CheckCircle2
                                        className="w-4 h-4 text-[#0284c7] shrink-0 mt-0.5"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </div>
                                  <div className="mt-1">
                                    <div className="text-sm sm:text-base font-mono font-extrabold text-slate-900 tabular-nums leading-tight">
                                      {fmt(paymentRequest.remainingBalanceAmount)}
                                    </div>
                                    <div className="text-[11px] text-slate-600 mt-0.5 leading-snug break-words">
                                      এখন প্রদেয় · বাকি: {fmt(0)}
                                    </div>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  disabled={planUpdating || submitting}
                                  aria-pressed={paymentRequest.paymentPlanMode === 'advance_30'}
                                  data-testid="plan-advance-30-button"
                                  onClick={() => handleSelectPaymentPlan('advance_30')}
                                  className={`min-h-[74px] rounded-lg border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors cursor-pointer disabled:opacity-50 min-w-0 flex flex-col justify-between ${
                                    paymentRequest.paymentPlanMode === 'advance_30'
                                      ? 'border-[#0284c7] bg-sky-50 text-slate-900 ring-1 ring-[#0284c7]'
                                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1.5">
                                    <span className="text-xs font-extrabold leading-snug break-words">
                                      {paymentRequest.advancePercent || 30}% অগ্রিম (Advance)
                                    </span>
                                    {paymentRequest.paymentPlanMode === 'advance_30' && (
                                      <CheckCircle2
                                        className="w-4 h-4 text-[#0284c7] shrink-0 mt-0.5"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </div>
                                  <div className="mt-1">
                                    <div className="text-sm sm:text-base font-mono font-extrabold text-sky-800 tabular-nums leading-tight">
                                      {fmt(paymentRequest.advanceAmount)}
                                    </div>
                                    <div className="text-[11px] text-slate-600 mt-0.5 leading-snug break-words">
                                      এখন প্রদেয় · বাকি:{' '}
                                      {fmt(paymentRequest.remainingAfterAdvanceAmount || 0)}
                                    </div>
                                  </div>
                                </button>
                              </div>

                              {paymentRequest.paymentPlanMode === 'advance_30' && (
                                <div
                                  data-testid="advance-breakdown-callout"
                                  className="rounded-lg border border-sky-200 bg-white px-2.5 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs tabular-nums"
                                >
                                  <span className="text-slate-700 leading-snug">
                                    এখন পরিশোধযোগ্য (Pay now):{' '}
                                    <strong className="font-mono text-sky-800">
                                      {fmt(paymentRequest.requestedAmount)} {paymentRequest.currency}
                                    </strong>
                                  </span>
                                  <span className="text-amber-900 leading-snug">
                                    বাকি ব্যালেন্স (Remaining):{' '}
                                    <strong className="font-mono">
                                      {fmt(paymentRequest.remainingAfterThisPaymentAmount)}{' '}
                                      {paymentRequest.currency}
                                    </strong>
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                        {/* SERVER-APPROVED PAYMENT METHOD TABS */}
                        <div className="space-y-2">
                          <h2 className="text-sm font-bold text-slate-900 leading-snug">
                            পেমেন্ট মাধ্যম নির্বাচন করুন
                          </h2>
                          <div
                            role="tablist"
                            aria-label="Eligible payment methods"
                            className={`grid ${tabGridColsClass} gap-2`}
                          >
                            {enabledTabs.includes('mfs') && (
                              <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'mfs'}
                                onClick={() => {
                                  setActiveTab('mfs');
                                  setSubmitError(null);
                                }}
                                className={`min-h-[48px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer min-w-0 ${
                                  activeTab === 'mfs'
                                    ? 'border-[#0284c7] bg-[#0284c7] text-white shadow-xs'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                }`}
                              >
                                <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="text-[11px] sm:text-xs font-bold leading-tight whitespace-normal break-words">
                                  মোবাইল ব্যাংকিং
                                </span>
                              </button>
                            )}

                            {enabledTabs.includes('bank') && (
                              <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'bank'}
                                onClick={() => {
                                  setActiveTab('bank');
                                  setSubmitError(null);
                                }}
                                className={`min-h-[48px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer min-w-0 ${
                                  activeTab === 'bank'
                                    ? 'border-[#0284c7] bg-[#0284c7] text-white shadow-xs'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                }`}
                              >
                                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="text-[11px] sm:text-xs font-bold leading-tight whitespace-normal break-words">
                                  ব্যাংক
                                </span>
                              </button>
                            )}

                            {enabledTabs.includes('card') && (
                              <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'card'}
                                onClick={() => {
                                  setActiveTab('card');
                                  setSubmitError(null);
                                }}
                                className={`min-h-[48px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer min-w-0 ${
                                  activeTab === 'card'
                                    ? 'border-[#0284c7] bg-[#0284c7] text-white shadow-xs'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                }`}
                              >
                                <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="text-[11px] sm:text-xs font-bold leading-tight whitespace-normal break-words">
                                  কার্ড
                                </span>
                              </button>
                            )}

                            {enabledTabs.includes('cod') && (
                              <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'cod'}
                                onClick={() => {
                                  setActiveTab('cod');
                                  setSubmitError(null);
                                }}
                                className={`min-h-[48px] px-2 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer min-w-0 ${
                                  activeTab === 'cod'
                                    ? 'border-[#0284c7] bg-[#0284c7] text-white shadow-xs'
                                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                }`}
                              >
                                <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span className="text-[11px] sm:text-xs font-bold leading-tight whitespace-normal break-words">
                                  ক্যাশ অন ডেলিভারি
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* TAB CONTENT: MFS OR BANK PROVIDER TILES (Direct Bangla QR + Wallet/Bank Tiles opening Bangla QR Overlay) */}
                        {(activeTab === 'mfs' || activeTab === 'bank') && (
                          <div className="space-y-3">
                            {activeTab === 'mfs' && paymentRequest.currency === 'BDT' && (
                              <div
                                data-testid="dslink-pay-direct-bangla-qr-card"
                                className="rounded-xl border border-sky-200 bg-sky-50/45 p-3 sm:p-3.5 flex flex-col sm:flex-row items-center gap-3.5"
                              >
                                <div className="shrink-0 bg-white rounded-xl border border-slate-200 p-1.5 shadow-2xs flex flex-col items-center">
                                  <img
                                    data-testid="dslink-pay-inline-bangla-qr-img"
                                    src={qrImgSrc}
                                    onError={handleQrImageError}
                                    alt={`${paymentRequest.merchant.name || VERIFIED_BANGLA_QR_MERCHANT_NAME} Official Bangla QR`}
                                    width={132}
                                    height={165}
                                    decoding="async"
                                    className="w-28 sm:w-32 h-auto object-contain rounded block select-none"
                                  />
                                </div>
                                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                                  <div>
                                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-sky-800">
                                      BANGLA QR · SCAN &amp; PAY
                                    </div>
                                    <h3 className="text-sm font-extrabold text-slate-900">
                                      {paymentRequest.merchant.name || VERIFIED_BANGLA_QR_MERCHANT_NAME}
                                    </h3>
                                    <p className="text-[11px] font-mono text-slate-600 break-all">
                                      Merchant ID:{' '}
                                      {paymentRequest.merchant.banglaQrMerchantId ||
                                        VERIFIED_BANGLA_QR_MERCHANT_ID}
                                    </p>
                                  </div>
                                  <p className="text-xs text-slate-700 leading-relaxed">
                                    bKash, Nagad, Rocket, Upay বা যেকোনো ব্যাংক অ্যাপ দিয়ে{' '}
                                    <strong className="font-mono text-slate-900">
                                      {fmt(paymentRequest.requestedAmount)} {paymentRequest.currency}
                                    </strong>{' '}
                                    স্ক্যান করে পেমেন্ট করুন, এরপর TrxID জমা দিন।
                                  </p>
                                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                    <button
                                      type="button"
                                      data-testid="dslink-pay-open-qr-trx-btn"
                                      onClick={() => handleOpenProviderOverlay(UNIVERSAL_BANGLA_QR_PROVIDER)}
                                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold text-xs cursor-pointer transition-colors"
                                    >
                                      <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>পেমেন্ট করেছি — TrxID জমা দিন</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={downloadingQr}
                                      onClick={handleDownloadBanglaQr}
                                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs cursor-pointer disabled:opacity-60"
                                    >
                                      <Download className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
                                      <span>{downloadingQr ? 'ডাউনলোড হচ্ছে...' : 'QR ডাউনলোড'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      data-testid="dslink-pay-qr-error-btn"
                                      onClick={() => setQrIssueModalOpen(true)}
                                      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                                        qrImgFailed
                                          ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                                          : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                                      }`}
                                    >
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>BANGLA QR SERVER ERROR / REPORT ISSUE</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {activeTab === 'mfs' && paymentRequest.currency === 'BDT' && (
                              <DSLinkManualPaymentsPanel
                                orderId={paymentRequest.orderId || paymentRequest.invoiceNumber || paymentRequest.requestRef}
                                amountBdt={Number(paymentRequest.requestedAmount || 0)}
                                theme="light"
                                compact
                                onPaymentSubmitted={() => {
                                  fetchPaymentRequest(true);
                                }}
                              />
                            )}

                            <BanglaQrErrorReportModal
                              open={qrIssueModalOpen}
                              onClose={() => setQrIssueModalOpen(false)}
                              orderId={paymentRequest.orderId || paymentRequest.invoiceNumber || paymentRequest.requestRef}
                              amountBdt={Number(paymentRequest.requestedAmount || 0)}
                              qrLoadFailed={qrImgFailed}
                              theme="light"
                              onSwitchToPersonal={() => {
                                setQrIssueModalOpen(false);
                                const el = document.querySelector('[data-testid="manual-method-btn-nagad_personal"]') as HTMLButtonElement | null;
                                if (el) {
                                  el.click();
                                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }
                              }}
                            />

                            {/* Bilingual Search (Bangla & English) */}
                            <div className="relative">
                              <Search
                                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                value={providerQuery}
                                onChange={(e) => setProviderQuery(e.target.value)}
                                placeholder={
                                  activeTab === 'mfs'
                                    ? 'বিকাশ, নগদ, রকেট, উপায় খুঁজুন...'
                                    : 'ব্যাংক খুঁজুন (যেমন: City, BRAC, DBBL, ইসলামী)...'
                                }
                                aria-label="ওয়ালেট বা ব্যাংক খুঁজুন"
                                className="w-full min-h-[44px] pl-9 pr-9 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#0284c7] text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                              />
                              {providerQuery && (
                                <button
                                  type="button"
                                  onClick={() => setProviderQuery('')}
                                  aria-label="সার্চ মুছুন"
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>

                            <p className="text-xs text-slate-600">
                              {activeTab === 'mfs'
                                ? 'অথবা নিচের যেকোনো মোবাইল ওয়ালেট নির্বাচন করে DEVSPARK LINK Bangla QR দিয়ে TrxID জমা দিন।'
                                : 'NPSB ব্যাংক ট্রান্সফারের জন্য “NPSB — City Bank Transfer” অথবা Bangla QR পেমেন্টের জন্য আপনার ব্যাংক নির্বাচন করুন।'}
                            </p>

                            {activeProviders.length > 0 ? (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {activeProviders.map((provider) => (
                                  <button
                                    key={provider.id}
                                    id={`dslink-provider-tile-${provider.id}`}
                                    type="button"
                                    data-testid={`provider-tile-${provider.id}`}
                                    onClick={() => handleOpenProviderOverlay(provider)}
                                    className={`rounded-xl border bg-white hover:border-[#0284c7] hover:bg-sky-50/40 focus:outline-none focus:ring-2 focus:ring-[#0284c7] p-2.5 flex flex-col items-center gap-1.5 text-center transition-colors cursor-pointer min-w-0 ${
                                      provider.isNpsbDirectTransfer
                                        ? 'border-rose-200 bg-rose-50/30'
                                        : 'border-slate-200'
                                    }`}
                                  >
                                    <ProviderLogoFrame provider={provider} />
                                    <span className="text-xs font-bold text-slate-900 leading-snug line-clamp-2 break-words">
                                      {provider.nameBn}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600 space-y-2">
                                <p>কোনো মিল পাওয়া যায়নি।</p>
                                {crossTabMatches.length > 0 && (
                                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                                    {crossTabMatches.map((p) => (
                                      <button
                                        key={p.id}
                                        id={`dslink-provider-tile-${p.id}`}
                                        type="button"
                                        onClick={() => handleOpenProviderOverlay(p)}
                                        className="px-3 py-1.5 rounded-lg border border-sky-200 bg-white text-sky-800 font-semibold cursor-pointer"
                                      >
                                        {p.nameBn}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* TAB CONTENT: INLINE STRIPE ELEMENTS CARD FORM */}
                        {activeTab === 'card' && enabledTabs.includes('card') && (
                          <div className="space-y-3" data-testid="card-tab-inline-panel">
                            <StripeInlineCardForm
                              token={paymentRequest.token}
                              requestedAmount={paymentRequest.requestedAmount}
                              requestedAmountMinor={paymentRequest.requestedAmountMinor}
                              currency={paymentRequest.currency}
                              publishableKey={paymentRequest.stripePublishableKey}
                              onPaymentConfirmed={(updatedPr) => {
                                if (updatedPr) {
                                  setPaymentRequest(updatedPr);
                                  if (updatedPr.status === 'paid') {
                                    setCompletionOutcome('card');
                                  }
                                } else {
                                  fetchPaymentRequest(false);
                                }
                              }}
                              onFallbackHostedCheckout={handlePayWithCard}
                            />
                            {submitError && (
                              <div
                                role="alert"
                                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2"
                              >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                <span>{submitError}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* TAB CONTENT: ELIGIBLE CASH ON DELIVERY (ONLY BD PURCHASE KITS) */}
                        {activeTab === 'cod' && enabledTabs.includes('cod') && (() => {
                          const codDueAmount =
                            paymentRequest.remainingBalanceAmount > 0
                              ? paymentRequest.remainingBalanceAmount
                              : paymentRequest.orderTotalAmount;
                          return (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-4">
                              <div className="flex items-start gap-3">
                                <Banknote className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                                <div className="space-y-1">
                                  <h3 className="text-sm font-bold text-slate-900">
                                    ক্যাশ অন ডেলিভারি (Cash on Delivery)
                                  </h3>
                                  {paymentRequest.codAdvanceRequiredAmount &&
                                  paymentRequest.codAdvanceRequiredAmount > 0 ? (
                                    <p className="text-xs text-slate-700 leading-relaxed">
                                      এই অর্ডারে COD কনফার্ম করতে এখন{' '}
                                      <strong>
                                        {fmt(paymentRequest.codAdvanceRequiredAmount)}{' '}
                                        {paymentRequest.currency}
                                      </strong>{' '}
                                      অগ্রিম পরিশোধ করতে হবে এবং ডেলিভারির সময় বাকি{' '}
                                      <strong>
                                        {fmt(paymentRequest.codRemainingOnDeliveryAmount || 0)}{' '}
                                        {paymentRequest.currency}
                                      </strong>{' '}
                                      পরিশোধ করতে হবে। অনুগ্রহ করে মোবাইল ব্যাংকিং বা ব্যাংক ট্যাব থেকে অগ্রিম পরিশোধ করুন।
                                    </p>
                                  ) : (
                                    <p className="text-xs text-slate-600 leading-relaxed">
                                      পণ্য হাতে পাওয়ার পর ডেলিভারি প্রতিনিধির কাছে{' '}
                                      <strong className="font-mono text-slate-900">
                                        {fmt(codDueAmount)} {paymentRequest.currency}
                                      </strong>{' '}
                                      পরিশোধ করুন। পেমেন্ট সংগ্রহ না হওয়া পর্যন্ত অর্ডারটি ডেলিভারিতে প্রদেয় (Due on Delivery) হিসেবে সংরক্ষিত থাকবে।
                                    </p>
                                  )}
                                </div>
                              </div>

                              {submitError && (
                                <div
                                  role="alert"
                                  className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2"
                                >
                                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span>{submitError}</span>
                                </div>
                              )}

                              {paymentRequest.codAdvanceRequiredAmount &&
                              paymentRequest.codAdvanceRequiredAmount > 0 ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={handleStartCodAdvance}
                                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-bold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors"
                                >
                                  {submitting
                                    ? 'অগ্রিম পেমেন্ট তৈরি হচ্ছে...'
                                    : `অগ্রিম ${fmt(paymentRequest.codAdvanceRequiredAmount)} ${paymentRequest.currency} পরিশোধ করে COD নিশ্চিত করুন`}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  data-testid="dslink-pay-confirm-cod-btn"
                                  onClick={handleSelectCod}
                                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors"
                                >
                                  {submitting
                                    ? 'নিশ্চিত করা হচ্ছে...'
                                    : `ক্যাশ অন ডেলিভারি নিশ্চিত করুন (${fmt(codDueAmount)} ${paymentRequest.currency})`}
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* =====================================================================
          ONE SHARED MANUAL BANGLA QR OVERLAY FOR ALL ENABLED WALLETS & BANKS
          Desktop: Compact Centered White Modal | Mobile & PWA: White Bottom Sheet
          with ONE Scrollable Content Area, Visible Header, and Safe-Area Padding.
          URL stays unchanged; closing returns focus cleanly to the provider tile.
          ===================================================================== */}
      {canShowManualOverlay && selectedQrProvider && paymentRequest && (() => {
        const providerAccent = getProviderAccentTheme(selectedQrProvider.id);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dslink-qr-overlay-title"
            data-testid="manual-bangla-qr-overlay"
            data-provider-id={selectedQrProvider.id}
            data-provider-accent={providerAccent.accentHex}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 sm:p-4 overflow-x-clip"
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) {
                handleCloseActiveOverlay();
              }
            }}
          >
            <div className="w-full sm:max-w-[400px] bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden">
              {/* Small Provider Accent Header Detail */}
              <div
                aria-hidden="true"
                className={`h-1.5 w-full shrink-0 ${providerAccent.headerBarClass}`}
              />

              {/* 1. DSLink Header, Selected Provider & Close Button (Remains Visible at Top) */}
              <div className="shrink-0 bg-white border-b border-slate-200 px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <DSLinkLogo variant="compact" label="DSLink Pay" theme="light" size="sm" />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCloseActiveOverlay}
                    aria-label="বন্ধ করুন"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5 pt-1.5 border-t border-slate-100 min-w-0">
                  <ProviderLogoFrame provider={selectedQrProvider} compact />
                  <div className="min-w-0 flex-1">
                    <h2
                      id="dslink-qr-overlay-title"
                      className="text-xs sm:text-sm font-extrabold text-slate-900 break-words leading-snug"
                    >
                      {selectedQrProvider.nameBn}
                    </h2>
                    <p
                      className={`text-[11px] font-semibold break-words leading-snug ${providerAccent.amountBadgeClass}`}
                    >
                      {MANUAL_BANGLA_QR_PROVIDER_LABEL_BN}
                    </p>
                  </div>
                </div>
              </div>

              {/* Single Scrollable Content Area (Safe-Area Padding & Keyboard-Reachable Input) */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] space-y-2.5">
                {paymentRequest.status === 'under_review' ? (
                  /* After successful submission, replace the form with "পেমেন্ট যাচাই চলছে" */
                  <div
                    data-testid="overlay-under-review-state"
                    className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5 text-center"
                  >
                    <Clock className="w-7 h-7 text-amber-600 mx-auto" aria-hidden="true" />
                    <h3 className="text-base font-extrabold text-slate-900">
                      পেমেন্ট যাচাই চলছে
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed break-words">
                      আপনার ট্রানজেকশন আইডি{' '}
                      <strong className="font-mono text-slate-900 break-all">
                        {paymentRequest.submittedTrxId}
                      </strong>{' '}
                      জমা হয়েছে। DSLink টিম যাচাই সম্পন্ন করলে অর্ডার নিশ্চিত করা হবে।
                    </p>
                    <button
                      type="button"
                      onClick={handleCloseActiveOverlay}
                      className={`w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm cursor-pointer transition-colors ${providerAccent.primaryButtonClass}`}
                    >
                      পেমেন্ট স্ট্যাটাস দেখুন
                    </button>
                  </div>
                ) : (
                  <>
                    {/* 2. Exact Payable Amount and Merchant Name, with "পরিমাণ কপি" */}
                    <div
                      className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${providerAccent.amountBoxClass}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-slate-600 break-words leading-snug">
                          {paymentRequest.merchant.name}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-1">
                          <span className="text-xl sm:text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
                            {fmt(paymentRequest.requestedAmount)}
                          </span>
                          <span
                            className={`text-xs font-bold ${providerAccent.amountBadgeClass}`}
                          >
                            {paymentRequest.currency}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy('overlay-amt', String(paymentRequest.requestedAmount))
                        }
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'overlay-amt' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy
                              className={`w-3.5 h-3.5 ${providerAccent.amountBadgeClass}`}
                              aria-hidden="true"
                            />
                            <span>পরিমাণ কপি</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* 3. Shared Merchant Bangla QR with "QR ডাউনলোড" (Preserves Proportions & Quiet Zone) */}
                    <div className="flex flex-col items-center gap-1.5">
                      <img
                        data-testid="overlay-bangla-qr-img"
                        src={qrImgSrc}
                        onError={handleQrImageError}
                        alt="DEV SPARK SOFT LIMITED Official Bangla QR"
                        width={1122}
                        height={1402}
                        className="w-36 sm:w-44 h-auto object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                      />
                      <button
                        type="button"
                        disabled={downloadingQr}
                        onClick={handleDownloadBanglaQr}
                        className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-60"
                      >
                        <Download
                          className={`w-3.5 h-3.5 ${providerAccent.amountBadgeClass}`}
                          aria-hidden="true"
                        />
                        <span>{downloadingQr ? 'ডাউনলোড হচ্ছে...' : 'QR ডাউনলোড'}</span>
                      </button>
                    </div>

                    {/* 4. Short Scan-and-Pay Instructions */}
                    <p
                      data-testid="manual-bangla-qr-instructions"
                      className="text-xs text-slate-700 leading-snug break-words bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                    >
                      {MANUAL_BANGLA_QR_INSTRUCTIONS_BN}
                    </p>

                    {/* 5 & 6. "ট্রানজেকশন আইডি (TrxID)" Field and "যাচাইয়ের জন্য জমা দিন" Button */}
                    <form onSubmit={handleSubmitManualTrxId} className="space-y-2.5 pt-0.5">
                      <div>
                        <label
                          htmlFor="dslink-trx-id-input"
                          className="block text-xs font-bold text-slate-900 mb-1 leading-snug break-words"
                        >
                          ট্রানজেকশন আইডি (TrxID)
                        </label>
                        <input
                          id="dslink-trx-id-input"
                          type="text"
                          required
                          autoComplete="off"
                          value={trxId}
                          onFocus={(e) => {
                            e.currentTarget.scrollIntoView({
                              block: 'nearest',
                              behavior: 'smooth',
                            });
                          }}
                          onChange={(e) => setTrxId(e.target.value)}
                          placeholder="যেমন: BKA9X2M7Q4"
                          className={`w-full min-h-[44px] scroll-mb-28 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none ${providerAccent.inputFocusClass}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="dslink-qr-proof-upload"
                          className="block text-xs font-semibold text-slate-700 mb-1 leading-snug break-words"
                        >
                          পেমেন্ট স্ক্রিনশট / রসিদ (ঐচ্ছিক · JPG/PNG/PDF, সর্বোচ্চ ৫MB)
                        </label>
                        {proofFile ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                            <span className="truncate font-medium">
                              {proofFile.fileName} ({Math.max(1, Math.round(proofFile.sizeBytes / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => setProofFile(null)}
                              className="text-rose-700 hover:text-rose-900 font-bold shrink-0 cursor-pointer"
                            >
                              মুছুন
                            </button>
                          </div>
                        ) : (
                          <label
                            htmlFor="dslink-qr-proof-upload"
                            className="flex items-center justify-center gap-2 w-full min-h-[42px] px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>পেমেন্ট স্ক্রিনশট বা রসিদ সংযুক্ত করুন</span>
                            <input
                              id="dslink-qr-proof-upload"
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              onChange={handleSelectProofFile}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </div>

                      {submitError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-start gap-2 break-words"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="min-w-0 break-words">{submitError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl disabled:opacity-50 font-extrabold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors ${providerAccent.primaryButtonClass}`}
                      >
                        {submitting
                          ? DSLINK_PAY_MESSAGES_BN.submittingPayment
                          : 'যাচাইয়ের জন্য জমা দিন'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          DEDICATED NPSB — CITY BANK TRANSFER MODAL
          City Bank account details are displayed EXCLUSIVELY inside this modal,
          never on the main /pay page and never inside Citytouch or other Bangla QR modals.
          ===================================================================== */}
      {canShowNpsbOverlay && selectedNpsbProvider && paymentRequest && (() => {
        const npsbCfg = paymentRequest.merchant.npsbCityBank;
        const providerAccent = getProviderAccentTheme(selectedNpsbProvider.id);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dslink-npsb-overlay-title"
            data-testid="npsb-city-bank-modal"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 sm:p-4 overflow-x-clip"
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) {
                handleCloseActiveOverlay();
              }
            }}
          >
            <div className="w-full sm:max-w-[430px] bg-white text-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden">
              <div
                aria-hidden="true"
                className={`h-1.5 w-full shrink-0 ${providerAccent.headerBarClass}`}
              />

              {/* Header */}
              <div className="shrink-0 bg-white border-b border-slate-200 px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <DSLinkLogo variant="compact" label="DSLink Pay" theme="light" size="sm" />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCloseActiveOverlay}
                    aria-label="বন্ধ করুন"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5 pt-1.5 border-t border-slate-100 min-w-0">
                  <ProviderLogoFrame provider={selectedNpsbProvider} compact />
                  <div className="min-w-0 flex-1">
                    <h2
                      id="dslink-npsb-overlay-title"
                      className="text-xs sm:text-sm font-extrabold text-slate-900 break-words leading-snug"
                    >
                      NPSB — City Bank Transfer
                    </h2>
                    <p className={`text-[11px] font-semibold break-words leading-snug ${providerAccent.amountBadgeClass}`}>
                      সরাসরি ব্যাংক ট্রান্সফার (NPSB)
                    </p>
                  </div>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] space-y-3">
                {!npsbCfg || !npsbCfg.available ? (
                  <div
                    role="alert"
                    data-testid="npsb-unavailable-notice"
                    className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-950 font-semibold text-center space-y-3"
                  >
                    <p>{DSLINK_PAY_MESSAGES_BN.npsbUnavailable}</p>
                    <button
                      type="button"
                      onClick={handleCloseActiveOverlay}
                      className="min-h-[40px] px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      বন্ধ করুন
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Exact Payable Amount */}
                    <div
                      className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${providerAccent.amountBoxClass}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-slate-600 break-words">
                          নির্ধারিত পরিমাণ (Exact Amount)
                        </div>
                        <div className="flex flex-wrap items-baseline gap-1">
                          <span className="text-xl sm:text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
                            {fmt(paymentRequest.requestedAmount)}
                          </span>
                          <span className={`text-xs font-bold ${providerAccent.amountBadgeClass}`}>
                            {paymentRequest.currency}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy('npsb-amt', String(paymentRequest.requestedAmount))
                        }
                        className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'npsb-amt' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>{DSLINK_PAY_MESSAGES_BN.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
                            <span>পরিমাণ কপি</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* City Bank Account Details Card */}
                    <dl
                      data-testid="npsb-city-bank-details"
                      className="rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200 text-xs"
                    >
                      <div className="px-3 py-2 flex flex-wrap items-start justify-between gap-2">
                        <dt className="text-slate-500">ব্যাংকের নাম</dt>
                        <dd className="font-bold text-slate-900 text-right break-words min-w-0">
                          {npsbCfg.bankName}
                        </dd>
                      </div>
                      <div className="px-3 py-2 flex flex-wrap items-start justify-between gap-2">
                        <dt className="text-slate-500">অ্যাকাউন্টের নাম</dt>
                        <dd className="font-bold text-slate-900 text-right break-words min-w-0">
                          {npsbCfg.accountName}
                        </dd>
                      </div>
                      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <dt className="text-slate-500">অ্যাকাউন্ট নম্বর</dt>
                          <dd className="font-mono font-extrabold text-slate-900 text-sm break-all">
                            {npsbCfg.accountNumber}
                          </dd>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('npsb-acct', npsbCfg.accountNumber)}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer shrink-0"
                        >
                          {copiedKey === 'npsb-acct' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                              <span>{DSLINK_PAY_MESSAGES_BN.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-rose-700" aria-hidden="true" />
                              <span>কপি</span>
                            </>
                          )}
                        </button>
                      </div>
                      {npsbCfg.branchName && (
                        <div className="px-3 py-2 flex flex-wrap items-start justify-between gap-2">
                          <dt className="text-slate-500">শাখা (Branch)</dt>
                          <dd className="font-semibold text-slate-900 text-right break-words min-w-0">
                            {npsbCfg.branchName}
                          </dd>
                        </div>
                      )}
                      {npsbCfg.routingNumber && (
                        <div className="px-3 py-2 flex flex-wrap items-start justify-between gap-2">
                          <dt className="text-slate-500">রাউটিং নম্বর</dt>
                          <dd className="font-mono font-semibold text-slate-900 text-right break-all">
                            {npsbCfg.routingNumber}
                          </dd>
                        </div>
                      )}
                      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <dt className="text-slate-500">DSLink Pay রেফারেন্স</dt>
                          <dd className="font-mono font-bold text-slate-900 break-all">
                            {paymentRequest.requestRef}
                          </dd>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('npsb-ref', paymentRequest.requestRef)}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer shrink-0"
                        >
                          {copiedKey === 'npsb-ref' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                              <span>{DSLINK_PAY_MESSAGES_BN.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-rose-700" aria-hidden="true" />
                              <span>কপি</span>
                            </>
                          )}
                        </button>
                      </div>
                    </dl>

                    {/* Exact NPSB Instruction */}
                    <p
                      data-testid="npsb-instructions"
                      className="text-xs text-slate-700 leading-snug break-words bg-slate-50 border border-slate-200 rounded-lg px-3 py-2"
                    >
                      {NPSB_CITY_BANK_INSTRUCTIONS_BN}
                    </p>

                    {/* Bank Transfer Reference Form */}
                    <form onSubmit={handleSubmitNpsbTransfer} className="space-y-2.5">
                      <div>
                        <label
                          htmlFor="dslink-npsb-ref-input"
                          className="block text-xs font-bold text-slate-900 mb-1 leading-snug break-words"
                        >
                          ব্যাংক ট্রান্সফার রেফারেন্স *
                        </label>
                        <input
                          id="dslink-npsb-ref-input"
                          type="text"
                          required
                          autoComplete="off"
                          value={bankTransferRef}
                          onChange={(e) => setBankTransferRef(e.target.value)}
                          placeholder="যেমন: NPSB2026112800491"
                          className={`w-full min-h-[44px] scroll-mb-28 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none ${providerAccent.inputFocusClass}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="dslink-npsb-sender-bank-input"
                          className="block text-xs font-semibold text-slate-700 mb-1 leading-snug break-words"
                        >
                          প্রেরক ব্যাংকের নাম (ঐচ্ছিক)
                        </label>
                        <input
                          id="dslink-npsb-sender-bank-input"
                          type="text"
                          autoComplete="off"
                          value={senderBankName}
                          onChange={(e) => setSenderBankName(e.target.value)}
                          placeholder="যেমন: BRAC Bank / Dutch-Bangla Bank"
                          className={`w-full min-h-[44px] scroll-mb-28 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none ${providerAccent.inputFocusClass}`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="dslink-npsb-proof-upload"
                          className="block text-xs font-semibold text-slate-700 mb-1 leading-snug break-words"
                        >
                          ব্যাংক ট্রান্সফার রসিদ / স্ক্রিনশট (ঐচ্ছিক · JPG/PNG/PDF, সর্বোচ্চ ৫MB)
                        </label>
                        {proofFile ? (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                            <span className="truncate font-medium">
                              {proofFile.fileName} ({Math.max(1, Math.round(proofFile.sizeBytes / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => setProofFile(null)}
                              className="text-rose-700 hover:text-rose-900 font-bold shrink-0 cursor-pointer"
                            >
                              মুছুন
                            </button>
                          </div>
                        ) : (
                          <label
                            htmlFor="dslink-npsb-proof-upload"
                            className="flex items-center justify-center gap-2 w-full min-h-[42px] px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>রসিদ বা স্ক্রিনশট সংযুক্ত করুন</span>
                            <input
                              id="dslink-npsb-proof-upload"
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              onChange={handleSelectProofFile}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </div>

                      {submitError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-start gap-2 break-words"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="min-w-0 break-words">{submitError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl disabled:opacity-50 font-extrabold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors ${providerAccent.primaryButtonClass}`}
                      >
                        {submitting
                          ? DSLINK_PAY_MESSAGES_BN.submittingPayment
                          : 'যাচাইয়ের জন্য জমা দিন'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default DSLinkPayPage;
