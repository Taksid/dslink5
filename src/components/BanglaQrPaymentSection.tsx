import React, { useEffect, useState } from 'react';
import { AlertTriangle, Download, CheckCircle2, Clock, ShieldCheck, Copy, Check, QrCode, Smartphone } from 'lucide-react';
import { BanglaQrErrorReportModal } from './BanglaQrErrorReportModal';
import {
  EXACT_BANGLA_QR_IMAGE_URL,
  VERIFIED_BANK_PROVIDERS,
  VERIFIED_MFS_PROVIDERS,
  PaymentInstitution,
} from '../lib/banglaQrConfig';
import { formatBdt } from '../lib/pricingConfig';
import { useGeoLanguage } from '../lib/geoLanguage';
import { BrandId, BrandLogo } from './BrandLogo';

export interface BanglaQrPaymentSectionProps {
  orderIdPreview?: string;
  orderId?: string;
  productSummary: string;
  totalAmountBdt?: number;
  amountBdt?: number;
  selectedInstitutionId?: string;
  onSelectInstitution?: (institution: PaymentInstitution | { id: string; name: string }) => void;
  trxId?: string;
  transactionId?: string;
  onChangeTrxId?: (value: string) => void;
  onTransactionIdChange?: (value: string) => void;
  senderPhoneOrAccount?: string;
  onChangeSenderPhoneOrAccount?: (value: string) => void;
  paymentStatus?: string;
  compact?: boolean;
  theme?: 'light' | 'dark';
  requireTrxId?: boolean;
}

interface ConfiguredManualMethod {
  id: 'bkash_personal' | 'nagad_personal' | 'rocket_personal' | 'upay_personal' | 'bangla_qr';
  label: string;
  receivingNumber: string;
  accountName: string;
  enabled: boolean;
  instructionsBn: string;
  instructionsEn: string;
  qrImageUrl?: string;
}

function safeBrowserQrUrl(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return val;
  } catch {
    return '';
  }
  return '';
}

interface PaymentOption {
  id: string;
  label: string; // e.g. "bKash Merchant QR", "Nagad Merchant QR", "Bangla QR"
  name: string;
  nameBn: string;
  category: 'bangla_qr' | 'mfs' | 'bank';
  domain?: string;
  institution?: PaymentInstitution;
  instructionEn: string;
  instructionBn: string;
}

export const BanglaQrPaymentSection: React.FC<BanglaQrPaymentSectionProps> = ({
  orderIdPreview,
  orderId,
  productSummary,
  totalAmountBdt,
  amountBdt,
  selectedInstitutionId,
  onSelectInstitution,
  trxId,
  transactionId,
  onChangeTrxId,
  onTransactionIdChange,
  senderPhoneOrAccount = '',
  onChangeSenderPhoneOrAccount,
  paymentStatus,
  compact = false,
  theme = 'light',
  requireTrxId = false,
}) => {
  const { t3 } = useGeoLanguage();
  const [downloading, setDownloading] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [copiedWalletId, setCopiedWalletId] = useState<string>('');
  const [manualConfigMethods, setManualConfigMethods] = useState<ConfiguredManualMethod[]>([]);
  const [qrLoadFailed, setQrLoadFailed] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [failedLogoDomains, setFailedLogoDomains] = useState<Record<string, boolean>>({});
  const [internalOptionId, setInternalOptionId] = useState<string>(
    selectedInstitutionId || 'bangla-qr'
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/payments/manual-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.methods)) {
          setManualConfigMethods(data.methods);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const resolvedOrderId = orderIdPreview || orderId || 'DSLINK';
  const resolvedAmountBdt = totalAmountBdt ?? amountBdt ?? 0;
  const resolvedTrxId = trxId ?? transactionId ?? '';
  const handleTrxIdChange = onChangeTrxId || onTransactionIdChange || (() => {});
  const activeOptId = selectedInstitutionId || internalOptionId;

  // Build payment options list including "Bangla QR" plus all MFS & Bank Merchant QRs
  const paymentOptions: PaymentOption[] = [
    {
      id: 'bangla-qr',
      label: 'Bangla QR',
      name: 'Bangla QR',
      nameBn: 'বাংলা কিউআর (Bangla QR)',
      category: 'bangla_qr',
      instructionEn: 'Open any participating MFS or Bank App → Tap Scan QR → Scan the Bangla QR and confirm payment.',
      instructionBn: 'যেকোনো ব্যাংক বা এমএফএস অ্যাপ থেকে Bangla QR স্ক্যান করে পেমেন্ট সম্পন্ন করুন।',
    },
    ...VERIFIED_MFS_PROVIDERS.map((inst): PaymentOption => ({
      id: inst.id,
      label: `${inst.shortName} Merchant QR`,
      name: inst.name,
      nameBn: inst.nameBn,
      category: 'mfs',
      domain: inst.domain,
      institution: inst,
      instructionEn: inst.instructionEn,
      instructionBn: inst.instructionBn,
    })),
    // Extra verified wallet (Upay)
    {
      id: 'upay',
      label: 'upay Merchant QR',
      name: 'Upay (UCB Fintech)',
      nameBn: 'উপায় (Upay)',
      category: 'mfs',
      domain: 'upaybd.com',
      instructionEn: 'Open Upay App → Tap Scan QR → Scan the Bangla QR and confirm payment.',
      instructionBn: 'উপায় (Upay) অ্যাপ থেকে Bangla QR স্ক্যান করে পেমেন্ট করুন।',
    },
    ...VERIFIED_BANK_PROVIDERS.map((inst): PaymentOption => ({
      id: inst.id,
      label: `${inst.shortName} Merchant QR`,
      name: inst.name,
      nameBn: inst.nameBn,
      category: 'bank',
      domain: inst.domain,
      institution: inst,
      instructionEn: inst.instructionEn,
      instructionBn: inst.instructionBn,
    })),
    // Extra verified bank (IFIC)
    {
      id: 'ific-bank',
      label: 'IFIC Bank Merchant QR',
      name: 'IFIC Bank (Amar Bank)',
      nameBn: 'আইএফআইসি ব্যাংক',
      category: 'bank',
      domain: 'ificbank.com.bd',
      instructionEn: 'Open IFIC Amar Bank App → Tap Bangla QR Scan & Pay.',
      instructionBn: 'আইএফআইসি ব্যাংক অ্যাপ থেকে Bangla QR স্ক্যান করুন।',
    },
  ];

  const activeOption =
    paymentOptions.find((opt) => opt.id === activeOptId) || paymentOptions[0];

  const handleSelectOption = (opt: PaymentOption) => {
    setInternalOptionId(opt.id);
    if (opt.institution) {
      onSelectInstitution?.(opt.institution);
    } else {
      onSelectInstitution?.({ id: opt.id, name: opt.label });
    }
  };

  const isLight = theme === 'light';

  const banglaQrConfig = manualConfigMethods.find((m) => m.id === 'bangla_qr');
  const activeBanglaQrImageUrl = safeBrowserQrUrl(banglaQrConfig?.qrImageUrl) || EXACT_BANGLA_QR_IMAGE_URL;
  const activePersonalWallets = manualConfigMethods.filter(
    (m) => m.id !== 'bangla_qr' && m.enabled && Boolean(m.receivingNumber?.trim())
  );

  const handleCopyWalletNumber = (id: string, num: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && num) {
      navigator.clipboard.writeText(num);
      setCopiedWalletId(id);
      setTimeout(() => setCopiedWalletId(''), 2000);
    }
  };

  const handleDownloadQr = async () => {
    setDownloading(true);
    try {
      const response = await fetch(activeBanglaQrImageUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `DSLink-Bangla-QR-${resolvedOrderId || 'DEVSPARK-SOFT-LIMITED'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement('a');
      link.href = activeBanglaQrImageUrl;
      link.download = `DSLink-Bangla-QR-${resolvedOrderId || 'DEVSPARK-SOFT-LIMITED'}.jpg`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyAmount = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(String(Math.round(resolvedAmountBdt)));
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    }
  };

  return (
    <section
      data-testid="bangla-qr-checkout-section"
      className={`rounded-2xl border p-4 sm:p-6 space-y-6 overflow-hidden ${
        isLight
          ? 'bg-white border-slate-200 text-slate-900 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)]'
          : 'bg-[#0b0f14] border-slate-800 text-slate-100'
      }`}
    >
      {/* Top Banner: Network & Verification Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/70 pb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-700 font-semibold">
            {t3(
              'বাংলাদেশ ব্যাংক অনুমোদিত বাংলা কিউআর ও এনপিএসবি নেটওয়ার্ক',
              'Bangladesh Bank Authorized Bangla QR & NPSB Network',
              'BANGLADESH BANK AUTHORIZED · BANGLA QR & NPSB EVALUATED'
            )}
          </div>
          <h3
            className={`text-base sm:text-lg font-bold mt-0.5 ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {t3('Payment Methods', 'Payment Methods', 'Payment Methods')}
          </h3>
        </div>
        <div
          data-testid="bangla-qr-verification-status"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg"
        >
          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            {paymentStatus
              ? `Status: ${paymentStatus}`
              : t3(
                  'স্ট্যাটাস: পেমেন্ট যাচাইয়ের অপেক্ষায় (Awaiting Payment)',
                  'Status: Awaiting Payment Verification',
                  'Status: Awaiting Payment Verification'
                )}
          </span>
        </div>
      </div>

      {/* Order Summary Strip */}
      <div
        className={`rounded-xl border ${compact ? 'p-3' : 'p-3.5 sm:p-4'} grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs ${
          isLight
            ? 'bg-slate-50 border-slate-300 text-slate-800'
            : 'bg-black/60 border-slate-700 text-slate-200'
        }`}
      >
        <div className="min-w-0">
          <span className={`text-xs block ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
            {t3('অর্ডার আইডি (Order ID)', 'Order ID', 'Order ID')}
          </span>
          <span
            data-testid="bangla-qr-order-id"
            className={`font-mono font-bold text-sm tabular-nums break-all ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            #{resolvedOrderId}
          </span>
        </div>
        <div className="min-w-0">
          <span className={`text-xs block ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
            {t3('পণ্যের বিবরণ (Product Summary)', 'Product Summary', 'Product Summary')}
          </span>
          <span
            className={`font-semibold block break-words ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
            title={productSummary}
          >
            {productSummary}
          </span>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="sm:text-right">
            <span className={`text-xs block ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {t3('মোট পরিশোধযোগ্য (Total in BDT)', 'Total Amount (BDT)', 'Total Amount in BDT')}
            </span>
            <span
              data-testid="bangla-qr-total-bdt"
              className={`font-mono font-bold text-base tabular-nums ${
                isLight ? 'text-emerald-800' : 'text-emerald-300'
              }`}
            >
              {formatBdt(resolvedAmountBdt)} BDT
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyAmount}
            aria-label="Copy BDT Amount"
            className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedAmount ? <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copiedAmount ? t3('কপি হয়েছে', 'Copied', 'Copied') : t3('কপি', 'Copy', 'Copy')}</span>
          </button>
        </div>
      </div>

      {/* Main QR Display Box */}
      <div className="flex flex-col items-center text-center space-y-3">
        <div className="space-y-1">
          <h4
            data-testid="bangla-qr-heading"
            className={`text-sm sm:text-base font-bold tracking-tight ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            {activeOption.label} – Scan &amp; Pay
          </h4>
          <p className={`text-xs sm:text-sm max-w-md mx-auto leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
            {t3(
              'নিচের অফিসিয়াল Bangla QR কোডটি আপনার ব্যাংকিং বা এমএফএস অ্যাপ থেকে স্ক্যান করে সঠিক পরিমাণ পেমেন্ট করুন।',
              'Scan the official DSLink Bangla QR code below to complete your payment.',
              'Scan the official DSLink Bangla QR code below to complete your payment.'
            )}
          </p>
        </div>

        {/* Shared QR Image Container (Exact ImgBB Image for all options) */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white border-2 border-slate-300 shadow-sm inline-flex flex-col items-center max-w-full">
          <img
            data-testid="bangla-qr-original-image"
            src={activeBanglaQrImageUrl}
            onError={(e) => {
              if (e.currentTarget.dataset.fallbackApplied !== '1') {
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = '/assets/payments/bangla-qr-merchant.jpg';
              } else {
                setQrLoadFailed(true);
              }
            }}
            alt="DSLink Official Bangla QR Scan & Pay Code for Dev Spark Soft Limited"
            width={1122}
            height={1402}
            decoding="async"
            className="w-[248px] sm:w-[270px] md:w-[325px] max-w-full h-auto object-contain rounded-lg select-none block"
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-slate-700">
            <span>MERCHANT: DEV SPARK SOFT LIMITED (DSLINK)</span>
            <span aria-hidden="true">·</span>
            <span>{activeOption.label}</span>
          </div>
        </div>

        {/* Download QR Button + Error Report Button */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={downloading}
            data-testid="bangla-qr-download-button"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm transition-colors shadow-xs cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {downloading
                ? t3('ডাউনলোড হচ্ছে...', 'Downloading...', 'Downloading...')
                : t3('Download QR (কিউআর ডাউনলোড করুন)', 'Download QR', 'Download QR')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIssueModalOpen(true)}
            className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border font-bold text-xs cursor-pointer ${
              qrLoadFailed
                ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>BANGLA QR SERVER ERROR / REPORT ISSUE</span>
          </button>
        </div>
      </div>

      <BanglaQrErrorReportModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        orderId={resolvedOrderId}
        amountBdt={resolvedAmountBdt}
        qrLoadFailed={qrLoadFailed}
        theme={theme}
      />

      {/* Live Owner-Configured Personal MFS Accounts (Send Money) */}
      {activePersonalWallets.length > 0 && (
        <div
          data-testid="personal-mfs-wallets-strip"
          className={`rounded-xl border p-4 space-y-3 ${
            isLight
              ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
              : 'bg-emerald-950/20 border-emerald-700/50 text-slate-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <h4 className="text-xs sm:text-sm font-bold">
                {t3(
                  'পার্সোনাল মোবাইল ওয়ালেট (Send Money Only) — ট্রানজেকশন আইডি নিচে জমা দিন',
                  'Personal Mobile Wallets (Send Money Only) — Submit TrxID Below',
                  'Personal Mobile Wallets (Send Money Only)'
                )}
              </h4>
            </div>
            <span className="rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-mono font-bold text-amber-900">
              SEND MONEY ONLY · NEVER SHARE PIN/OTP
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activePersonalWallets.map((wallet) => (
              <div
                key={wallet.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#04070c] border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">{wallet.label}</div>
                    {wallet.accountName && (
                      <div className={`text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {wallet.accountName}
                      </div>
                    )}
                    <div className="mt-1 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {wallet.receivingNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyWalletNumber(wallet.id, wallet.receivingNumber)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedWalletId === wallet.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{t3('কপি', 'Copied', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t3('নম্বর কপি', 'Copy', 'Copy')}</span>
                      </>
                    )}
                  </button>
                </div>
                {(wallet.instructionsBn || wallet.instructionsEn) && (
                  <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                    {t3(wallet.instructionsBn, wallet.instructionsEn, wallet.instructionsEn)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Options Selection Grid */}
      <div className="space-y-4 pt-3 border-t border-slate-200/80 dark:border-slate-800/70">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div>
            <h4
              data-testid="supported-banks-mfs-heading"
              className={`text-sm sm:text-base font-bold ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}
            >
              Payment Methods
            </h4>
            <p className={`text-xs ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
              {t3(
                'পেমেন্টের মাধ্যম (Bangla QR অথবা যেকোনো ব্যাংক/এমএফএস Merchant QR) নির্বাচন করুন',
                'Select your payment method (Bangla QR or participating MFS / Bank Merchant QR).',
                'Select your payment method (Bangla QR or participating MFS / Bank Merchant QR).'
              )}
            </p>
          </div>
          <span className={`text-xs font-mono font-semibold ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
            Selected: {activeOption.label}
          </span>
        </div>

        {/* Options Grid */}
        <div
          data-testid="payment-options-grid"
          className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5"
        >
          {paymentOptions.map((opt) => {
            const isSelected = opt.id === activeOption.id;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectOption(opt)}
                data-testid={`payment-option-${opt.id}`}
                aria-pressed={isSelected}
                className={`group relative flex flex-col items-center justify-between rounded-xl p-2.5 transition-all duration-150 cursor-pointer text-center min-h-[96px] ${
                  isSelected
                    ? 'bg-white border-2 border-emerald-600 shadow-[0_6px_20px_-6px_rgba(22,163,74,0.32)]'
                    : 'bg-white border border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                <div className="w-full h-11 flex items-center justify-center px-1.5 bg-white rounded-lg overflow-hidden">
                  {opt.category === 'bangla_qr' ? (
                    <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800">
                      <QrCode className="w-5 h-5" aria-hidden="true" />
                    </div>
                  ) : (
                    <BrandLogo
                      brand={opt.id as BrandId}
                      domain={opt.institution?.domain}
                      name={opt.name}
                      fallbackSvgDataUri={opt.institution?.officialBrandSvgDataUri}
                      size="lg"
                      surface="light"
                      className="w-full h-10 border-0"
                      imgClassName="max-h-8"
                    />
                  )}
                </div>
                <div className="mt-1.5 w-full">
                  <div className="text-xs font-bold text-slate-900 leading-tight truncate">
                    {opt.label}
                  </div>
                  <div className="text-[10px] font-mono text-slate-600 leading-tight mt-0.5 truncate">
                    {opt.category === 'bangla_qr' ? 'Universal QR' : opt.category === 'mfs' ? 'MFS Merchant' : 'Bank Merchant'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Option Step-by-Step Instruction Box */}
        <div
          className={`rounded-xl border p-3.5 text-xs sm:text-sm space-y-1.5 ${
            isLight
              ? 'bg-emerald-50 border-emerald-300 text-slate-900'
              : 'bg-emerald-950/25 border-emerald-500/40 text-slate-100'
          }`}
        >
          <div className={`font-semibold flex flex-wrap items-center justify-between gap-2 ${isLight ? 'text-emerald-900' : 'text-emerald-200'}`}>
            <span>
              {t3(
                `${activeOption.nameBn} (${activeOption.label}) পেমেন্ট নির্দেশনা`,
                `How to Pay with ${activeOption.label}`,
                `How to Pay with ${activeOption.label}`
              )}
            </span>
            <span className="text-xs font-mono">Shared Bangla QR Verified</span>
          </div>
          <p className="leading-relaxed">
            {t3(activeOption.instructionBn, activeOption.instructionEn, activeOption.instructionEn)}
          </p>
        </div>
      </div>

      {/* Transaction ID & Verification Submission Fields */}
      <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800/70">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="bangla-qr-trx-input"
              className={`block text-xs font-semibold mb-1.5 ${
                isLight ? 'text-slate-800' : 'text-slate-200'
              }`}
            >
              {t3(
                'ট্রানজেকশন আইডি (Transaction ID / TrxID)',
                'Transaction ID (TrxID)',
                'Transaction ID (TrxID / Reference)'
              )}
              {requireTrxId ? ' *' : ''}
            </label>
            <input
              id="bangla-qr-trx-input"
              data-testid="bangla-qr-trx-input"
              type="text"
              required={requireTrxId}
              value={resolvedTrxId}
              onChange={(e) => handleTrxIdChange(e.target.value)}
              placeholder={t3(
                'যেমন: BGH7890KLM বা ট্রানজেকশন নম্বর',
                'e.g. BGH7890KLM or Reference',
                'e.g. BGH7890KLM or Transaction Reference'
              )}
              className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none transition-colors ${
                isLight
                  ? 'bg-white border-slate-400 focus:border-emerald-700 text-slate-900 placeholder:text-slate-500'
                  : 'bg-[#04070c] border-slate-600 focus:border-cyan-400 text-white placeholder:text-slate-400'
              }`}
            />
          </div>

          {onChangeSenderPhoneOrAccount && (
            <div>
              <label
                htmlFor="bangla-qr-sender-input"
                className={`block text-xs font-semibold mb-1.5 ${
                  isLight ? 'text-slate-800' : 'text-slate-200'
                }`}
              >
                {t3(
                  'প্রেরকের নম্বর / অ্যাকাউন্টের শেষ ৪ ডিজিট',
                  'Sender Account / Last 4 Digits',
                  'Sender Account / Phone (Optional)'
                )}
              </label>
              <input
                id="bangla-qr-sender-input"
                type="text"
                value={senderPhoneOrAccount}
                onChange={(e) => onChangeSenderPhoneOrAccount(e.target.value)}
                placeholder={t3('যেমন: 017XXXXXXXX বা 4821', 'e.g. 017XXXXXXXX', 'e.g. 017XXXXXXXX or last 4 digits')}
                className={`w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none transition-colors ${
                  isLight
                    ? 'bg-white border-slate-400 focus:border-emerald-700 text-slate-900 placeholder:text-slate-500'
                    : 'bg-[#04070c] border-slate-600 focus:border-cyan-400 text-white placeholder:text-slate-400'
                }`}
              />
            </div>
          )}
        </div>

        <div className={`flex items-start gap-2 text-xs leading-relaxed ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {t3(
              `পেমেন্ট পদ্ধতি (${activeOption.label}) যাচাই করার পর অর্ডার স্ট্যাটাস আপডেট করা হবে। সাবমিট করার পর স্ট্যাটাস "Awaiting Payment" থাকবে।`,
              `Payments are verified against ${activeOption.label}. Orders remain in Awaiting Payment status until verified.`,
              `Payments are verified against ${activeOption.label}. Orders remain in Awaiting Payment status until verified.`
            )}
          </span>
        </div>
      </div>
    </section>
  );
};

export default BanglaQrPaymentSection;
