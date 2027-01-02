import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, X } from 'lucide-react';

export interface BanglaQrErrorReportModalProps {
  open: boolean;
  onClose: () => void;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  amountBdt?: number;
  qrLoadFailed?: boolean;
  theme?: 'light' | 'dark';
  onSwitchToPersonal?: () => void;
}

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const BanglaQrErrorReportModal: React.FC<BanglaQrErrorReportModalProps> = ({
  open,
  onClose,
  orderId = '',
  customerName = '',
  customerPhone = '',
  amountBdt = 0,
  qrLoadFailed = false,
  theme = 'light',
  onSwitchToPersonal,
}) => {
  const [formOrderId, setFormOrderId] = useState(orderId);
  const [name, setName] = useState(customerName);
  const [phone, setPhone] = useState(customerPhone);
  const [amount, setAmount] = useState(amountBdt > 0 ? String(Math.round(amountBdt)) : '');
  const [description, setDescription] = useState(
    qrLoadFailed ? 'Bangla QR image failed to load or scanner could not complete payment.' : ''
  );
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string>('');
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormOrderId(orderId || '');
    setName((prev) => customerName || prev);
    setPhone((prev) => customerPhone || prev);
    setAmount(amountBdt > 0 ? String(Math.round(amountBdt)) : '');
    if (qrLoadFailed && !description) {
      setDescription('Bangla QR image failed to load or scanner could not complete payment.');
    }
    setError(null);
  }, [open, orderId, customerName, customerPhone, amountBdt, qrLoadFailed]);

  if (!open) return null;

  const isLight = theme === 'light';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP screenshot only.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Screenshot size must be 3 MB or smaller.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/qr-issue-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: formOrderId.trim(),
          customerName: name.trim(),
          customerPhone: phone.trim(),
          amountBdt: Number(amount) || 0,
          description: description.trim(),
          screenshotDataUrl: screenshotDataUrl || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not submit issue report. Please try again.');
      }
      setTicketId(data.ticketId);
    } catch (err: any) {
      setError(err?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setTicketId(null);
    setDescription('');
    setScreenshotDataUrl('');
    setScreenshotName('');
    setError(null);
    onClose();
  };

  const panelCls = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#0b101a] border-slate-700 text-slate-100';
  const inputCls = isLight
    ? 'w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none'
    : 'w-full min-h-[42px] rounded-xl border border-slate-700 bg-[#050912] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none';
  const labelCls = isLight ? 'block text-xs font-semibold text-slate-800 mb-1' : 'block text-xs font-semibold text-slate-200 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-issue-modal-title"
      data-testid="bangla-qr-error-modal"
    >
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl max-h-[92dvh] overflow-y-auto ${panelCls}`}>
        <div className={`flex items-center justify-between gap-3 px-4 py-3.5 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" aria-hidden="true" />
            <h2 id="qr-issue-modal-title" className="text-sm sm:text-base font-bold truncate">
              Bangla QR Server Error / Report Issue
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close modal"
            className={`p-1.5 rounded-lg cursor-pointer ${isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-slate-800 text-slate-300'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {ticketId ? (
            <div className="space-y-4 text-center py-2" data-testid="qr-issue-confirmation">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold">Issue Report Submitted</h3>
                <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                  Our admin team has been notified immediately. Please keep this ticket number for reference:
                </p>
                <div className="mt-2 inline-block rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 font-mono text-base font-extrabold text-sky-700 dark:text-sky-300" data-testid="qr-issue-ticket-id">
                  {ticketId}
                </div>
              </div>
              <div className={`rounded-xl border p-3 text-xs text-left ${isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/30 border-amber-700/50 text-amber-200'}`}>
                <strong>Important:</strong> Submitting an error report does <strong>NOT</strong> mark your order as paid. You can safely return to checkout and complete payment using <strong>bKash Personal</strong>, <strong>Nagad Personal</strong>, or <strong>Rocket Personal</strong> (Send Money Only).
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                {onSwitchToPersonal && (
                  <button
                    type="button"
                    onClick={() => {
                      handleResetAndClose();
                      onSwitchToPersonal();
                    }}
                    className="flex-1 min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold px-4 cursor-pointer"
                  >
                    Pay with bKash / Nagad / Rocket Personal
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className={`min-h-[44px] rounded-xl border px-4 text-xs sm:text-sm font-semibold cursor-pointer ${isLight ? 'border-slate-300 text-slate-800 hover:bg-slate-50' : 'border-slate-700 text-slate-200 hover:bg-slate-800'}`}
                >
                  Return to Checkout
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Could not scan or load Bangla QR? Submit this report without completing payment. Our team will review it right away, and you can switch to bKash, Nagad, or Rocket Personal instead.
              </p>

              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qri-order-id" className={labelCls}>Order ID (auto-filled)</label>
                  <input
                    id="qri-order-id"
                    type="text"
                    value={formOrderId}
                    onChange={(e) => setFormOrderId(e.target.value)}
                    placeholder="e.g. DSL-123456"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="qri-amount" className={labelCls}>Payment Amount (BDT)</label>
                  <input
                    id="qri-amount"
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Amount in BDT"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qri-name" className={labelCls}>Customer Name *</label>
                  <input
                    id="qri-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="qri-phone" className={labelCls}>Customer Phone Number *</label>
                  <input
                    id="qri-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="qri-desc" className={labelCls}>Error Description *</label>
                <textarea
                  id="qri-desc"
                  required
                  minLength={8}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened (e.g. QR image not loading, bank app shows server error, timeout...)"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="qri-file" className={labelCls}>Optional Screenshot (JPG, PNG, WebP · max 3 MB)</label>
                <label
                  htmlFor="qri-file"
                  className={`flex items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-2.5 text-xs font-medium cursor-pointer ${
                    isLight ? 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700' : 'border-slate-700 bg-[#050912] hover:bg-slate-900 text-slate-300'
                  }`}
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  <span className="truncate">{screenshotName || 'Attach error screenshot (optional)'}</span>
                </label>
                <input
                  id="qri-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className={`min-h-[44px] rounded-xl border px-4 text-xs sm:text-sm font-semibold cursor-pointer ${isLight ? 'border-slate-300 text-slate-700 hover:bg-slate-50' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="qr-issue-submit-btn"
                  className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold px-4 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Submitting Report...' : 'Submit Error Report'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default BanglaQrErrorReportModal;
