import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import { EXACT_BANGLA_QR_IMAGE_URL } from '../lib/banglaQrConfig';
import { formatBdt } from '../lib/pricingConfig';
import { BanglaQrErrorReportModal } from './BanglaQrErrorReportModal';

export interface ManualPaymentMethodPublic {
  id: 'bangla_qr' | 'bkash_personal' | 'nagad_personal' | 'rocket_personal' | 'upay_personal';
  label: string;
  provider: string;
  accountType: 'Personal' | 'Bangla QR';
  receivingNumber: string;
  accountName: string;
  enabled: boolean;
  instructionsBn: string;
  instructionsEn: string;
  qrImageUrl?: string;
}

export interface DSLinkManualPaymentsPanelProps {
  orderId?: string;
  amountBdt: number;
  customerName?: string;
  customerPhone?: string;
  initialMethodId?: string;
  theme?: 'light' | 'dark';
  compact?: boolean;
  onPaymentSubmitted?: (result: { paymentId: string; trxId: string; methodLabel: string }) => void;
}

const MAX_PROOF_BYTES = 3 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];

const DEFAULT_FALLBACK_METHODS: ManualPaymentMethodPublic[] = [
  {
    id: 'bangla_qr',
    label: 'Bangla QR',
    provider: 'Bangla QR',
    accountType: 'Bangla QR',
    receivingNumber: '',
    accountName: 'DEV SPARK SOFT LIMITED',
    enabled: true,
    instructionsBn: 'যেকোনো MFS বা ব্যাংকিং অ্যাপ দিয়ে Bangla QR স্ক্যান করুন (SCAN & PAY), সঠিক পরিমাণ পরিশোধ করে Transaction ID এবং পেমেন্ট স্ক্রিনশট সাবমিট করুন।',
    instructionsEn: 'Scan the official DSLink Bangla QR using any MFS or Banking app (SCAN & PAY), pay the exact payable amount, then enter your Transaction ID and upload the screenshot.',
    qrImageUrl: EXACT_BANGLA_QR_IMAGE_URL,
  },
  {
    id: 'bkash_personal',
    label: 'bKash Personal',
    provider: 'bKash',
    accountType: 'Personal',
    receivingNumber: '',
    accountName: 'DSLink Personal',
    enabled: true,
    instructionsBn: 'SEND MONEY ONLY: bKash অ্যাপ খুলুন → Send Money নির্বাচন করুন → DSLink পার্সোনাল নম্বর ও সঠিক পরিমাণ দিন → লেনদেন নিশ্চিত করুন → Transaction ID ও স্ক্রিনশট সাবমিট করুন।',
    instructionsEn: 'SEND MONEY ONLY: Open bKash app → Select "Send Money" → Enter the displayed DSLink Personal number & exact payable amount → Confirm → Submit Transaction ID and screenshot below.',
  },
  {
    id: 'nagad_personal',
    label: 'Nagad Personal',
    provider: 'Nagad',
    accountType: 'Personal',
    receivingNumber: '01862109990',
    accountName: 'DSLink Personal',
    enabled: true,
    instructionsBn: 'SEND MONEY ONLY: Nagad অ্যাপ খুলুন → Send Money নির্বাচন করুন → 01862109990 নম্বরে সঠিক পরিমাণ পাঠান → Transaction ID ও স্ক্রিনশট সাবমিট করুন।',
    instructionsEn: 'SEND MONEY ONLY: Open Nagad app → Select "Send Money" → Enter 01862109990 & exact payable amount → Confirm → Submit Transaction ID and screenshot below.',
  },
  {
    id: 'rocket_personal',
    label: 'Rocket Personal',
    provider: 'Rocket',
    accountType: 'Personal',
    receivingNumber: '01326370218',
    accountName: 'DSLink Personal',
    enabled: true,
    instructionsBn: 'SEND MONEY ONLY: Rocket অ্যাপ খুলুন → Send Money নির্বাচন করুন → 01326370218 নম্বরে সঠিক পরিমাণ পাঠান → Transaction ID ও স্ক্রিনশট সাবমিট করুন।',
    instructionsEn: 'SEND MONEY ONLY: Open Rocket app → Select "Send Money" → Enter 01326370218 & exact payable amount → Confirm → Submit Transaction ID and screenshot below.',
  },
];

function safeQrUrl(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val) return EXACT_BANGLA_QR_IMAGE_URL;
  if (val.startsWith('/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return val;
  } catch {
    return EXACT_BANGLA_QR_IMAGE_URL;
  }
  return EXACT_BANGLA_QR_IMAGE_URL;
}

export const DSLinkManualPaymentsPanel: React.FC<DSLinkManualPaymentsPanelProps> = ({
  orderId = '',
  amountBdt,
  customerName = '',
  customerPhone = '',
  initialMethodId = 'bangla_qr',
  theme = 'light',
  compact = false,
  onPaymentSubmitted,
}) => {
  const [methods, setMethods] = useState<ManualPaymentMethodPublic[]>(DEFAULT_FALLBACK_METHODS);
  const [selectedId, setSelectedId] = useState<string>(initialMethodId);
  const [qrSrc, setQrSrc] = useState<string>(EXACT_BANGLA_QR_IMAGE_URL);
  const [qrLoadFailed, setQrLoadFailed] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [issueModalOpen, setIssueModalOpen] = useState(false);

  // Payment submission form
  const [trxId, setTrxId] = useState('');
  const [senderNumber, setSenderNumber] = useState(customerPhone);
  const [payerName, setPayerName] = useState(customerName);
  const [payerPhone, setPayerPhone] = useState(customerPhone);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ paymentId: string; trxId: string; methodLabel: string } | null>(null);

  useEffect(() => {
    if (customerName) setPayerName(customerName);
  }, [customerName]);
  useEffect(() => {
    if (customerPhone) {
      setPayerPhone(customerPhone);
      setSenderNumber((prev) => prev || customerPhone);
    }
  }, [customerPhone]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/payments/manual-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.methods) && data.methods.length > 0) {
          setMethods(data.methods);
          const qr = data.methods.find((m: ManualPaymentMethodPublic) => m.id === 'bangla_qr');
          if (qr) {
            setQrSrc(safeQrUrl(qr.qrImageUrl));
            setQrLoadFailed(false);
          }
          if (!data.methods.some((m: ManualPaymentMethodPublic) => m.id === selectedId)) {
            setSelectedId(data.methods[0].id);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeMethod = methods.find((m) => m.id === selectedId) || methods[0];
  const isBanglaQr = activeMethod?.id === 'bangla_qr';
  const isLight = theme === 'light';

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleQrError = () => {
    if (qrSrc !== '/assets/payments/bangla-qr-merchant.jpg') {
      setQrSrc('/assets/payments/bangla-qr-merchant.jpg');
    } else {
      setQrLoadFailed(true);
    }
  };

  const handleDownloadQr = async () => {
    setDownloadingQr(true);
    try {
      const response = await fetch(qrSrc);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `DSLink-Bangla-QR-${orderId || 'PAYMENT'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      setQrLoadFailed(true);
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleProofFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      setError('Only JPG, PNG, WebP screenshots or PDF receipts are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      setError('Payment screenshot must be 3 MB or smaller.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotDataUrl(reader.result);
        setScreenshotName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSwitchToPersonal = () => {
    const next = methods.find(
      (m) => m.id !== 'bangla_qr' && (m.receivingNumber?.trim() || m.id === 'nagad_personal' || m.id === 'rocket_personal')
    );
    if (next) setSelectedId(next.id);
    setSubmitted(null);
    setError(null);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod || submitting) return;
    setError(null);

    if (!isBanglaQr && !activeMethod.receivingNumber?.trim()) {
      setError(`${activeMethod.label} number is not configured yet. Please select another method or report an issue.`);
      return;
    }
    const cleanedTrx = trxId.trim().toUpperCase();
    if (cleanedTrx.length < 5) {
      setError('Please enter a valid Transaction / Reference ID (at least 5 characters).');
      return;
    }
    if (payerPhone.replace(/\D+/g, '').length < 10) {
      setError('Please enter a valid phone number so our team can verify your payment.');
      return;
    }
    if (amountBdt <= 0) {
      setError('Payable amount must be greater than zero.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/manual-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          methodId: activeMethod.id,
          orderId: orderId.trim(),
          customerName: payerName.trim() || 'Customer',
          customerPhone: payerPhone.trim(),
          senderNumber: senderNumber.trim(),
          amount: Math.round(amountBdt),
          trxId: cleanedTrx,
          screenshotDataUrl: screenshotDataUrl || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not submit payment. Please check your details and try again.');
      }
      const result = {
        paymentId: data.paymentId,
        trxId: data.trxId || cleanedTrx,
        methodLabel: data.methodLabel || activeMethod.label,
      };
      setSubmitted(result);
      setTrxId('');
      setScreenshotDataUrl('');
      setScreenshotName('');
      onPaymentSubmitted?.(result);
    } catch (err: any) {
      setError(err?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const containerCls = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#0b101a] border-slate-800 text-slate-100';
  const subtleBoxCls = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-800'
    : 'bg-[#050912] border-slate-800 text-slate-200';
  const inputCls = isLight
    ? 'w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none'
    : 'w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#050912] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none';
  const labelCls = isLight
    ? 'block text-xs font-semibold text-slate-800 mb-1'
    : 'block text-xs font-semibold text-slate-200 mb-1';

  const personalSteps = [
    `Open the ${activeMethod?.provider || 'MFS'} app on your phone.`,
    'Select "Send Money" (SEND MONEY ONLY).',
    `Enter the displayed DSLink ${activeMethod?.provider || ''} Personal account number.`,
    `Enter the exact payable amount: ${formatBdt(amountBdt)} BDT.`,
    'Confirm the transaction in your app.',
    'Enter the Transaction ID (TrxID) in the DSLink payment form below.',
    'Upload your payment confirmation screenshot.',
    'Submit the payment for authorized admin verification.',
  ];

  return (
    <section
      data-testid="dslink-manual-payments-panel"
      className={`rounded-2xl border ${compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'} space-y-5 ${containerCls}`}
    >
      {/* Header + Order Summary */}
      <div className={`flex flex-wrap items-start justify-between gap-3 pb-4 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
        <div className="min-w-0">
          <div className={`text-[11px] font-mono font-bold uppercase tracking-wider ${isLight ? 'text-sky-700' : 'text-cyan-300'}`}>
            DSLink Manual Verification · No Auto-Charge
          </div>
          <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
            Bangla QR, bKash, Nagad &amp; Rocket Personal
          </h3>
        </div>
        <div className={`rounded-xl border px-3 py-2 text-right ${subtleBoxCls}`}>
          {orderId && (
            <div className="text-[11px] font-mono opacity-80">
              Order: <strong>#{orderId}</strong>
            </div>
          )}
          <div className={`font-mono text-base sm:text-lg font-extrabold tabular-nums ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
            {formatBdt(amountBdt)} BDT
          </div>
        </div>
      </div>

      {/* Payment Method Selection */}
      <div className="space-y-2">
        <div className={labelCls}>Select Payment Method</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="radiogroup" aria-label="Manual payment methods">
          {methods.map((m) => {
            const active = m.id === activeMethod?.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`manual-method-btn-${m.id}`}
                onClick={() => {
                  setSelectedId(m.id);
                  setError(null);
                  setSubmitted(null);
                }}
                className={`min-h-[68px] rounded-xl border p-3 text-left transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                  active
                    ? isLight
                      ? 'border-sky-600 bg-sky-50 text-sky-950 shadow-xs'
                      : 'border-cyan-400 bg-cyan-500/15 text-white'
                    : isLight
                      ? 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                      : 'border-slate-700 bg-[#050912] hover:border-slate-500 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  {m.id === 'bangla_qr' ? (
                    <QrCode className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
                  ) : (
                    <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  {active && <Check className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />}
                </div>
                <div>
                  <div className="text-xs font-bold leading-tight">{m.label}</div>
                  <div className="text-[10px] font-mono opacity-75 mt-0.5">
                    {m.id === 'bangla_qr' ? 'SCAN & PAY' : 'SEND MONEY ONLY'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Method Details */}
      {activeMethod && isBanglaQr && (
        <div className={`rounded-xl border p-4 space-y-4 ${subtleBoxCls}`}>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="shrink-0 bg-white rounded-xl border border-slate-200 p-2 shadow-xs flex flex-col items-center">
              {qrLoadFailed ? (
                <div className="w-40 h-44 flex flex-col items-center justify-center text-center p-3 text-xs text-rose-700 bg-rose-50 rounded-lg border border-rose-200">
                  <AlertTriangle className="w-7 h-7 mb-1.5 text-rose-600" />
                  <div className="font-bold">Bangla QR failed to load</div>
                  <div className="text-[11px] mt-1">Please report the issue or switch to Personal Send Money.</div>
                </div>
              ) : (
                <img
                  src={qrSrc}
                  onError={handleQrError}
                  alt="DSLink Official Bangla QR — Scan & Pay"
                  className="w-40 sm:w-44 h-auto object-contain rounded-lg select-none block"
                />
              )}
              <div className="mt-1.5 text-[10px] font-mono font-bold text-slate-700 uppercase">
                SCAN &amp; PAY · {activeMethod.accountName || 'DSLink'}
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
              <div className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-mono font-bold ${isLight ? 'bg-sky-100 text-sky-900' : 'bg-cyan-500/20 text-cyan-200'}`}>
                <QrCode className="w-3.5 h-3.5" />
                <span>SCAN &amp; PAY</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed">{activeMethod.instructionsEn}</p>
              <p className="text-xs leading-relaxed opacity-85">{activeMethod.instructionsBn}</p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={downloadingQr || qrLoadFailed}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    isLight ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingQr ? 'Downloading…' : 'Download QR'}</span>
                </button>
                <button
                  type="button"
                  data-testid="bangla-qr-error-report-btn"
                  onClick={() => setIssueModalOpen(true)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    qrLoadFailed
                      ? 'bg-rose-600 hover:bg-rose-700 border-rose-600 text-white shadow-sm'
                      : isLight
                        ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                        : 'bg-amber-950/40 hover:bg-amber-900/50 border-amber-700 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>BANGLA QR SERVER ERROR / REPORT ISSUE</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeMethod && !isBanglaQr && (
        <div className={`rounded-xl border p-4 space-y-3.5 ${subtleBoxCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 text-[11px] font-mono font-extrabold text-amber-700 dark:text-amber-300">
                <span>SEND MONEY ONLY</span>
                <span>·</span>
                <span>PERSONAL ACCOUNT</span>
              </div>
              <h4 className="text-sm sm:text-base font-extrabold mt-2">{activeMethod.label}</h4>
              {activeMethod.receivingNumber ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span
                    data-testid="personal-account-number"
                    className={`font-mono text-xl sm:text-2xl font-extrabold tracking-wide ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}
                  >
                    {activeMethod.receivingNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('acct', activeMethod.receivingNumber)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isLight ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    {copiedKey === 'acct' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'acct' ? 'Copied' : 'Copy Number'}</span>
                  </button>
                </div>
              ) : (
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                  This personal number is not configured yet by Admin. Please choose Nagad Personal, Rocket Personal, or Bangla QR.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy('amt', String(Math.round(amountBdt)))}
              className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isLight ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-100 hover:bg-slate-800'
              }`}
            >
              {copiedKey === 'amt' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'amt' ? 'Amount Copied' : `Copy ${formatBdt(amountBdt)} BDT`}</span>
            </button>
          </div>

          <div className={`rounded-xl border p-3 text-xs space-y-1.5 ${isLight ? 'bg-white border-slate-200' : 'bg-[#0b101a] border-slate-800'}`}>
            <div className="font-bold">Step-by-Step Instructions ({activeMethod.label} — Send Money Only)</div>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              {personalSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            <p className="pt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400">
              Security notice: Never share your PIN, OTP, or account password with anyone. Do not use Cash Out, Add Money, or Agent Payment.
            </p>
          </div>
        </div>
      )}

      {/* Submission Confirmation OR Payment Form */}
      {submitted ? (
        <div
          data-testid="manual-payment-submitted-banner"
          className={`rounded-xl border p-4 space-y-2 text-xs sm:text-sm ${
            isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-emerald-950/30 border-emerald-700 text-emerald-100'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Payment Submitted — Awaiting Admin Verification</span>
          </div>
          <p className="leading-relaxed">
            Reference <strong>{submitted.paymentId}</strong> ({submitted.methodLabel} · TrxID{' '}
            <strong className="font-mono">{submitted.trxId}</strong>) has been saved with status{' '}
            <strong>Under Review</strong>. Your order will only be confirmed after an authorized admin verifies receipt of funds.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmitPayment} className="space-y-3.5" data-testid="manual-payment-form">
          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mp-trx-id" className={labelCls}>
                Transaction / Reference ID (TrxID) *
              </label>
              <input
                id="mp-trx-id"
                data-testid="manual-trx-input"
                type="text"
                required
                minLength={5}
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                placeholder="e.g. BL9K3M7X2P"
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
            <div>
              <label htmlFor="mp-sender-phone" className={labelCls}>
                Sender Wallet / Phone Number (optional)
              </label>
              <input
                id="mp-sender-phone"
                type="tel"
                value={senderNumber}
                onChange={(e) => setSenderNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          {(!customerName || !customerPhone) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mp-payer-name" className={labelCls}>Your Name *</label>
                <input
                  id="mp-payer-name"
                  type="text"
                  required
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  placeholder="Full name"
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="mp-payer-phone" className={labelCls}>Your Phone Number *</label>
                <input
                  id="mp-payer-phone"
                  type="tel"
                  required
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="mp-screenshot" className={labelCls}>
              Payment Confirmation Screenshot (JPG, PNG, WebP or PDF · max 3 MB)
            </label>
            <label
              htmlFor="mp-screenshot"
              className={`flex items-center justify-center gap-2 rounded-xl border border-dashed px-3.5 py-3 text-xs font-medium cursor-pointer transition-colors ${
                isLight ? 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700' : 'border-slate-700 bg-[#050912] hover:bg-slate-900 text-slate-200'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="truncate">{screenshotName || 'Upload payment confirmation screenshot'}</span>
            </label>
            <input
              id="mp-screenshot"
              data-testid="manual-screenshot-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleProofFile}
              className="sr-only"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-start gap-1.5 text-[11px] leading-snug max-w-md opacity-80">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Your order stays <strong>Awaiting Verification</strong> until an authorized admin confirms receipt of funds. Duplicate Transaction IDs are automatically blocked.
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              data-testid="manual-payment-submit-btn"
              className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Submitting…' : 'Submit Payment'}</span>
            </button>
          </div>
        </form>
      )}

      <BanglaQrErrorReportModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        orderId={orderId}
        customerName={payerName || customerName}
        customerPhone={payerPhone || customerPhone}
        amountBdt={amountBdt}
        qrLoadFailed={qrLoadFailed}
        theme={theme}
        onSwitchToPersonal={handleSwitchToPersonal}
      />
    </section>
  );
};

export default DSLinkManualPaymentsPanel;
