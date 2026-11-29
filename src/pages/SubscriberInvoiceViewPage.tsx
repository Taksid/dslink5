import React, { useCallback, useEffect, useState } from "react";
import {
  formatSubscriberMoney,
  SubscriberBillingInvoice,
} from "../lib/subscriberBillingTypes";
import { DSLinkLogo } from "../components/DSLinkLogo";
import {
  buildTopUpWhatsAppSupportUrl,
  getStarlinkFulfillmentStatusMeta,
} from "../lib/topUpConfig";

interface PublicSubscriberInvoicePayload extends SubscriberBillingInvoice {
  dslinkPayUrl: string | null;
  starlinkBillingUrl: string | null;
  showStarlinkButton: boolean;
  starlinkHelperText: string;
  billingPolicyUrl: string;
  pdfDownloadUrl: string;
  whatsappSupportUrl?: string;
  tenPercentBreakdown?: {
    mode: "inactive" | "surcharge" | "discount" | "partial_10_percent_now";
    ruleApplied: boolean;
    originalAmount: number;
    adjustmentLabel: string;
    adjustmentAmount: number;
    payableNowAmount: number;
    remainingAfterPayableNowAmount: number;
  };
}

export default function SubscriberInvoiceViewPage({
  invoiceId,
}: {
  invoiceId: string;
}) {
  const [invoice, setInvoice] = useState<PublicSubscriberInvoicePayload | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showConfirmForm, setShowConfirmForm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "starlink_direct" | "dslink_pay_manual" | "bank_transfer" | "other"
  >("starlink_direct");
  const [transactionReference, setTransactionReference] = useState("");
  const [amountReported, setAmountReported] = useState("");
  const [notes, setNotes] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");

  const getUrlToken = () => {
    try {
      return new URLSearchParams(window.location.search).get("token") || "";
    } catch {
      return "";
    }
  };

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = getUrlToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const resp = await fetch(
        `/api/billing/invoices/${encodeURIComponent(invoiceId)}/public${qs}`
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success || !data?.invoice) {
        setError(data?.error || "Invoice not found.");
      } else {
        setInvoice(data.invoice);
        setAmountReported(String(data.invoice.remainingBalanceAmount || ""));
        document.title = `${data.invoice.documentTitle} · ${data.invoice.invoiceNumber} — DevSpark Link`;
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load invoice.");
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  const handleSubmitConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    setSubmitError("");
    setSubmitMessage("");
    if (!transactionReference.trim()) {
      setSubmitError(
        "Please enter your transaction ID or payment confirmation reference."
      );
      return;
    }
    setSubmitting(true);
    try {
      const token = getUrlToken();
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const resp = await fetch(
        `/api/billing/invoices/${encodeURIComponent(
          invoice.id
        )}/submit-confirmation${qs}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            paymentMethod,
            transactionReference: transactionReference.trim(),
            amountReported:
              Number(amountReported) || invoice.remainingBalanceAmount,
            notes: notes.trim(),
            evidenceUrl: evidenceUrl.trim(),
            submittedByEmail: invoice.customerEmail,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setSubmitError(
          data?.error || "Could not submit payment confirmation."
        );
      } else {
        setSubmitMessage(
          data.message ||
            "Payment confirmation submitted. Status is now Payment Under Review."
        );
        setTransactionReference("");
        setNotes("");
        setEvidenceUrl("");
        setShowConfirmForm(false);
        await loadInvoice();
      }
    } catch (err: any) {
      setSubmitError(err?.message || "Submission error.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-900">
        <div className="text-sm font-medium text-slate-600">
          Loading DevSpark Link invoice...
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-slate-900">
        <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <div className="text-base font-bold text-slate-900">
            Invoice Not Found
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {error || "The requested invoice could not be found."}
          </p>
          <a
            href="/"
            className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Return to DevSpark Link
          </a>
        </div>
      </div>
    );
  }

  const tenRule = invoice.tenPercentBreakdown;
  const hasOpenBalance =
    invoice.remainingBalanceAmount > 0 &&
    invoice.status !== "paid" &&
    invoice.status !== "waived" &&
    invoice.status !== "cancelled";

  const statusBadgeMap: Record<
    SubscriberBillingInvoice["status"],
    { label: string; classes: string }
  > = {
    paid: {
      label: "PAID IN FULL",
      classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
    },
    waived: {
      label: "Activation fee waived",
      classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
    },
    partially_paid: {
      label: "PARTIALLY PAID",
      classes: "border-amber-200 bg-amber-50 text-amber-800",
    },
    under_review: {
      label: "Payment Under Review",
      classes: "border-blue-200 bg-blue-50 text-blue-800",
    },
    overdue: {
      label: "OVERDUE",
      classes: "border-red-200 bg-red-50 text-red-800",
    },
    unpaid: {
      label: "PAYMENT DUE",
      classes: "border-slate-300 bg-slate-100 text-slate-800",
    },
    cancelled: {
      label: "CANCELLED",
      classes: "border-slate-200 bg-slate-100 text-slate-500",
    },
    void: {
      label: "VOID",
      classes: "border-slate-200 bg-slate-100 text-slate-500",
    },
  };
  const badge = statusBadgeMap[invoice.status] || statusBadgeMap.unpaid;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Compact White Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <a href="/" className="flex items-center gap-3">
            <DSLinkLogo
              variant="compact"
              label="DevSpark Link"
              subtitle="DEV SPARK SOFT LIMITED"
              theme="light"
              size="sm"
            />
          </a>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={invoice.pdfDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Download A4 PDF
            </a>
            <a
              href={invoice.billingPolicyUrl || "/billing-policy"}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Public Billing Policy
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {submitMessage && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
            {submitMessage}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {/* Document Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                {invoice.invoiceKind === "activation"
                  ? "One-time Activation Charge"
                  : "Monthly Subscription Billing"}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                {invoice.documentTitle}
              </h1>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-600">
                {invoice.invoiceNumber}
              </div>
            </div>

            <div className="text-right">
              <span
                className={`inline-block rounded-md border px-3 py-1 text-xs font-bold ${badge.classes}`}
              >
                {badge.label}
              </span>
              <div className="mt-2 text-xs text-slate-500">
                Issue Date:{" "}
                <strong className="text-slate-800">{invoice.issueDate}</strong>{" "}
                · Due Date:{" "}
                <strong className="text-slate-900">{invoice.dueDate}</strong>
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Billing Timezone: Asia/Dhaka
              </div>
            </div>
          </div>

          {/* Paid Receipt & Independent Status Banner (never starts a new payment) */}
          {invoice.status === "paid" && (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
                    Official Payment Receipt · Verified
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900">
                    Paid in Full —{" "}
                    <span className="font-mono">
                      {formatSubscriberMoney(
                        invoice.paidAmount || invoice.totalAmount,
                        invoice.currency
                      )}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-700">
                    Reference:{" "}
                    <strong className="font-mono text-slate-900">
                      {invoice.invoiceNumber}
                    </strong>{" "}
                    · No further payment is required for this invoice.
                  </div>
                </div>
                <a
                  href={
                    invoice.whatsappSupportUrl ||
                    buildTopUpWhatsAppSupportUrl(invoice.invoiceNumber)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
                >
                  WhatsApp-এ যোগাযোগ করুন
                </a>
              </div>

              {invoice.orderCategory === "starlink_topup" && (
                <div className="mt-4 grid gap-3 border-t border-emerald-200 pt-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-white px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      DSLink Payment Status
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-800">
                      Verified / Paid
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Starlink Top-Up Fulfillment Status
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-900">
                      {
                        getStarlinkFulfillmentStatusMeta(
                          invoice.starlinkTopUpStatus || "queued"
                        ).labelEn
                      }{" "}
                      (
                      {
                        getStarlinkFulfillmentStatusMeta(
                          invoice.starlinkTopUpStatus || "queued"
                        ).labelBn
                      }
                      )
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Primary Payment Box Directly Under Header when balance is open */}
          {hasOpenBalance && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    AMOUNT PAYABLE NOW
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                    {formatSubscriberMoney(
                      tenRule?.ruleApplied
                        ? tenRule.payableNowAmount
                        : invoice.remainingBalanceAmount,
                      invoice.currency
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Due by <strong>{invoice.dueDate}</strong> (Asia/Dhaka)
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  {invoice.dslinkPayUrl && (
                    <a
                      href={invoice.dslinkPayUrl}
                      className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800"
                    >
                      Pay with DSLink Pay
                    </a>
                  )}

                  {invoice.showStarlinkButton && invoice.starlinkBillingUrl && (
                    <a
                      href={invoice.starlinkBillingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-900 bg-white px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-100"
                    >
                      Pay with Starlink
                    </a>
                  )}
                </div>
              </div>

              {invoice.showStarlinkButton && (
                <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
                  {invoice.starlinkHelperText}
                </p>
              )}

              {/* Submit Payment Confirmation Action */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <span className="text-xs text-slate-600">
                  Already completed your payment via Starlink account or bank
                  transfer?
                </span>
                <button
                  type="button"
                  onClick={() => setShowConfirmForm((prev) => !prev)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  {showConfirmForm
                    ? "Close Confirmation Form"
                    : "Submit Payment Confirmation"}
                </button>
              </div>

              {showConfirmForm && (
                <form
                  onSubmit={handleSubmitConfirmation}
                  className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                    Submit Payment Confirmation for Verification
                  </div>
                  {submitError && (
                    <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-800">
                      {submitError}
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Payment Channel
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(e.target.value as any)
                        }
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        {invoice.showStarlinkButton && (
                          <option value="starlink_direct">
                            Starlink Account (starlink.com/billing)
                          </option>
                        )}
                        <option value="dslink_pay_manual">
                          DSLink Pay / Bangla QR
                        </option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Transaction ID / Reference *
                      </label>
                      <input
                        type="text"
                        required
                        value={transactionReference}
                        onChange={(e) =>
                          setTransactionReference(e.target.value)
                        }
                        placeholder="e.g. SL-9482910 or TrxID"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Amount Paid ({invoice.currency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={amountReported}
                        onChange={(e) => setAmountReported(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Receipt / Screenshot Link (Optional)
                      </label>
                      <input
                        type="text"
                        value={evidenceUrl}
                        onChange={(e) => setEvidenceUrl(e.target.value)}
                        placeholder="Optional proof URL or receipt reference"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Sender account or payment date note"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {submitting
                        ? "Submitting..."
                        : "Confirm & Mark Payment Under Review"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Subscriber & Starlink Kit Grid */}
          <div className="mt-6 grid gap-6 border-b border-slate-200 pb-6 sm:grid-cols-2">
            <div>
              <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Subscriber & Starlink Kit
              </div>
              <div className="mt-2 text-sm font-bold text-slate-900">
                {invoice.customerName}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Email: {invoice.customerEmail}
              </div>
              {invoice.customerWhatsapp && (
                <div className="mt-0.5 text-xs text-slate-600">
                  WhatsApp: {invoice.customerWhatsapp}
                </div>
              )}
              <div className="mt-2 text-xs font-semibold text-slate-900">
                Starlink Kit Number:{" "}
                <span className="font-mono">{invoice.starlinkKitNumber}</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                Model & Category: {invoice.kitModelName} ·{" "}
                {invoice.kitCategoryName}
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                Package: {invoice.packageName}
                {invoice.packageVariantLabel
                  ? ` (${invoice.packageVariantLabel})`
                  : ""}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Billing Period & Reference
              </div>
              <dl className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Invoice Number:</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {invoice.invoiceNumber}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Billing Cycle:</dt>
                  <dd className="font-semibold text-slate-800">
                    {invoice.billingCycle}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Billing Period:</dt>
                  <dd className="text-slate-800">
                    {invoice.billingPeriodStart} to {invoice.billingPeriodEnd}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Currency:</dt>
                  <dd className="font-semibold text-slate-900">
                    {invoice.currency}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Itemized Line Items Table */}
          <div className="mt-6">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Unit Fee</th>
                  <th className="px-4 py-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoice.lineItems.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {item.label}
                      </div>
                      {item.description && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700">
                      {formatSubscriberMoney(item.unitAmount, invoice.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900">
                      {formatSubscriberMoney(item.lineTotal, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & 10% DSLink Pay Breakdown */}
          <div className="mt-6 flex flex-col items-end border-t border-slate-200 pt-4">
            <div className="w-full max-w-sm space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatSubscriberMoney(
                    invoice.subtotalAmount,
                    invoice.currency
                  )}
                </span>
              </div>
              {(Number(invoice.serviceFeeAmount) || 0) > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>Service / Processing Fee:</span>
                  <span className="font-mono font-semibold">
                    +{" "}
                    {formatSubscriberMoney(
                      Number(invoice.serviceFeeAmount) || 0,
                      invoice.currency
                    )}
                  </span>
                </div>
              )}
              {invoice.surchargeAmount > 0 && (
                <div className="flex justify-between text-slate-700">
                  <span>DSLink Pay 10% Surcharge:</span>
                  <span className="font-mono font-semibold">
                    +{" "}
                    {formatSubscriberMoney(
                      invoice.surchargeAmount,
                      invoice.currency
                    )}
                  </span>
                </div>
              )}
              {invoice.discountCreditAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    {invoice.topUpTenPercentApplied
                      ? "Starlink Top-Up 10% Discount:"
                      : "DSLink Pay 10% Discount Credit:"}
                  </span>
                  <span className="font-mono font-semibold">
                    -{" "}
                    {formatSubscriberMoney(
                      invoice.discountCreditAmount,
                      invoice.currency
                    )}
                  </span>
                </div>
              )}
              {invoice.appliedCreditAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Applied Credits / Adjustments:</span>
                  <span className="font-mono font-semibold">
                    -{" "}
                    {formatSubscriberMoney(
                      invoice.appliedCreditAmount,
                      invoice.currency
                    )}
                  </span>
                </div>
              )}
              {invoice.paidAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Verified Amount Paid:</span>
                  <span className="font-mono font-semibold">
                    -{" "}
                    {formatSubscriberMoney(
                      invoice.paidAmount,
                      invoice.currency
                    )}
                  </span>
                </div>
              )}
              {invoice.status === "waived" && (
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Activation Fee Status:</span>
                  <span>Activation fee waived</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
                <span>Remaining Balance:</span>
                <span className="font-mono">
                  {formatSubscriberMoney(
                    invoice.remainingBalanceAmount,
                    invoice.currency
                  )}
                </span>
              </div>

              {tenRule?.ruleApplied && hasOpenBalance && (
                <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3 space-y-1.5">
                  <div className="text-[11px] font-bold tracking-wider text-blue-900 uppercase">
                    DSLink Pay 10% Payment Option Breakdown
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>Original Balance:</span>
                    <span className="font-mono">
                      {formatSubscriberMoney(
                        tenRule.originalAmount,
                        invoice.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-blue-900">
                    <span>{tenRule.adjustmentLabel}:</span>
                    <span className="font-mono font-semibold">
                      {formatSubscriberMoney(
                        tenRule.adjustmentAmount,
                        invoice.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-blue-200 pt-1 font-bold text-slate-900">
                    <span>Amount Payable Now:</span>
                    <span className="font-mono">
                      {formatSubscriberMoney(
                        tenRule.payableNowAmount,
                        invoice.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Remaining Balance After This Payment:</span>
                    <span className="font-mono">
                      {formatSubscriberMoney(
                        tenRule.remainingAfterPayableNowAmount,
                        invoice.currency
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Separate Account Balance Summary Box for Prior Unpaid Invoices */}
          {invoice.priorUnpaidInvoices &&
            invoice.priorUnpaidInvoices.length > 0 && (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-xs font-bold tracking-wider text-amber-900 uppercase">
                  Account Balance Summary — Other Unpaid Invoices (Tracked
                  Separately)
                </div>
                <div className="mt-2 divide-y divide-amber-200/70 text-xs">
                  {invoice.priorUnpaidInvoices.map((prior) => (
                    <div
                      key={prior.invoiceId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div>
                        <a
                          href={`/invoice/${encodeURIComponent(
                            prior.invoiceId
                          )}`}
                          className="font-mono font-bold text-amber-950 underline"
                        >
                          {prior.invoiceNumber}
                        </a>{" "}
                        <span className="text-amber-800">
                          (
                          {prior.invoiceKind === "activation"
                            ? "One-time Activation Charge"
                            : "Monthly Subscription"}{" "}
                          · Due {prior.dueDate})
                        </span>
                      </div>
                      <div className="font-mono font-bold text-amber-950">
                        {formatSubscriberMoney(
                          prior.remainingBalanceAmount,
                          prior.currency
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Applied Payments, Credits, and Confirmation History */}
          {(invoice.appliedPayments.length > 0 ||
            invoice.appliedCredits.length > 0 ||
            invoice.paymentConfirmations.length > 0) && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Payment & Verification History
              </div>
              <div className="mt-2 space-y-2 text-xs">
                {invoice.appliedPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-emerald-950"
                  >
                    <span>
                      Verified Payment ({p.method}
                      {p.transactionReference
                        ? ` · Ref: ${p.transactionReference}`
                        : ""}
                      ) on {p.paidAt.slice(0, 10)}
                    </span>
                    <span className="font-mono font-bold">
                      {formatSubscriberMoney(p.amount, invoice.currency)}
                    </span>
                  </div>
                ))}
                {invoice.appliedCredits.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-slate-800"
                  >
                    <span>
                      Credit / Adjustment ({c.reason}) on{" "}
                      {c.createdAt.slice(0, 10)}
                    </span>
                    <span className="font-mono font-bold text-emerald-700">
                      -{formatSubscriberMoney(c.amount, invoice.currency)}
                    </span>
                  </div>
                ))}
                {invoice.paymentConfirmations.map((conf) => (
                  <div
                    key={conf.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50/50 px-3 py-2 text-slate-800"
                  >
                    <span>
                      Submitted Confirmation:{" "}
                      <strong className="font-mono">
                        {conf.transactionReference}
                      </strong>{" "}
                      ({conf.paymentMethod}) · Status:{" "}
                      <strong className="uppercase">
                        {conf.status.replace("_", " ")}
                      </strong>
                      {conf.rejectionReason
                        ? ` — ${conf.rejectionReason}`
                        : ""}
                    </span>
                    <span className="font-mono font-semibold">
                      {formatSubscriberMoney(
                        conf.amountReported,
                        invoice.currency
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer link to Public Billing Policy */}
          <div className="mt-8 border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
            DEV SPARK SOFT LIMITED (DevSpark Link) · Reply-To & Billing Support:{" "}
            <a
              href="mailto:sales@devsparksoft.com.bd"
              className="font-semibold text-slate-800 underline"
            >
              sales@devsparksoft.com.bd
            </a>{" "}
            ·{" "}
            <a
              href="/billing-policy"
              className="font-semibold text-slate-800 underline"
            >
              View Public Billing Policy
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
