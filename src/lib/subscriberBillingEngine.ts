// @ts-nocheck
import crypto from "crypto";
import {
  ActivationFeeStatus,
  BillingCycleOverrideEntry,
  BillingKitCategory,
  BillingKitModel,
  BillingNotificationStage,
  BillingPackageCatalogItem,
  BillingSchedulerRunLog,
  computeDSLinkPayTenPercentRule,
  computeProratedPartialMonthAmount,
  createDefaultBillingKitCategories,
  createDefaultBillingKitModels,
  createDefaultBillingPackages,
  DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG,
  diffDhakaCalendarDays,
  DSLinkPayTenPercentConfig,
  formatSubscriberMoney,
  getDhakaDateParts,
  getMonthlyCycleDueDateDhaka,
  SubscriberAppliedCredit,
  SubscriberAppliedPayment,
  SubscriberBalanceAdjustment,
  SubscriberBillingDashboardMetrics,
  SubscriberBillingEmailJob,
  SubscriberBillingInvoice,
  SubscriberCurrency,
  SubscriberPaymentConfirmationSubmission,
  SubscriberRecord,
  SubscriptionStatus,
} from "./subscriberBillingTypes";
import { renderSubscriberBillingInvoicePdfBuffer } from "./subscriberPdfServer";
import {
  buildWhiteEmailTemplate,
  WhiteEmailSummaryRow,
  WhiteEmailTemplateKey,
} from "./whiteEmailTemplates";

export const SUBSCRIBER_BILLING_FROM_EMAIL =
  "DevSpark Link <sales@devsparksoft.com.bd>";
export const SUBSCRIBER_BILLING_REPLY_TO = "sales@devsparksoft.com.bd";
export const SUBSCRIBER_BILLING_INTERNAL_INBOX = "taksidwalid150@gmail.com";

export interface SubscriberBillingStoreState {
  kitModels: BillingKitModel[];
  kitCategories: BillingKitCategory[];
  packages: BillingPackageCatalogItem[];
  subscribers: SubscriberRecord[];
  invoices: SubscriberBillingInvoice[];
  emailJobs: SubscriberBillingEmailJob[];
  tenPercentConfig: DSLinkPayTenPercentConfig;
  schedulerLogs: BillingSchedulerRunLog[];
}

export interface SubscriberBillingExternalCallbacks {
  persistStore: () => void;
  getAppOrigin: () => string;
  createAdminAuthLink?: (nextPath: string) => string;
  ensureDSLinkPayCheckoutRequest: (
    invoice: SubscriberBillingInvoice,
    tenPercentConfig: DSLinkPayTenPercentConfig
  ) => { token: string; requestId: string };
  sendEmailMessage: (params: {
    to: string;
    subject: string;
    html: string;
    text: string;
    replyTo: string;
    attachments?: Array<{ filename: string; contentBase64: string }>;
  }) => Promise<{
    sent: boolean;
    providerMessageId?: string;
    errorMessage?: string;
  }>;
}

export function createInitialSubscriberBillingStore(): SubscriberBillingStoreState {
  return {
    kitModels: createDefaultBillingKitModels(),
    kitCategories: createDefaultBillingKitCategories(),
    packages: createDefaultBillingPackages(),
    subscribers: [],
    invoices: [],
    emailJobs: [],
    tenPercentConfig: { ...DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG },
    schedulerLogs: [],
  };
}

export function generateSubscriberInvoiceNumber(
  existingInvoices: SubscriberBillingInvoice[],
  kind: "activation" | "monthly" | "manual",
  dhakaDateStr?: string
): string {
  const dateCompact = (dhakaDateStr || getDhakaDateParts().dateStr).replace(
    /-/g,
    ""
  );
  const prefix =
    kind === "activation"
      ? "DSL-ACT"
      : kind === "monthly"
      ? "DSL-SUB"
      : "DSL-MAN";
  const used = new Set(existingInvoices.map((i) => i.invoiceNumber));
  for (let i = 0; i < 30; i++) {
    const suffix = crypto.randomInt(100000, 999999);
    const candidate = `${prefix}-${dateCompact}-${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${prefix}-${dateCompact}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
}

export function recalculateSubscriberInvoiceAmounts(
  invoice: SubscriberBillingInvoice
): SubscriberBillingInvoice {
  const subtotal = Math.max(
    0,
    invoice.lineItems.reduce((sum, item) => sum + (Number(item.lineTotal) || 0), 0)
  );
  const appliedCreditsTotal = Math.max(
    0,
    invoice.appliedCredits.reduce((sum, c) => sum + (Number(c.amount) || 0), 0)
  );
  const appliedPaymentsTotal = Math.max(
    0,
    invoice.appliedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
  );

  invoice.subtotalAmount = subtotal;
  invoice.appliedCreditAmount = appliedCreditsTotal;
  invoice.paidAmount = appliedPaymentsTotal;

  if (invoice.status === "waived") {
    invoice.totalAmount = 0;
    invoice.remainingBalanceAmount = 0;
    return invoice;
  }

  const totalAmount = Math.max(
    0,
    subtotal +
      (Number(invoice.serviceFeeAmount) || 0) +
      (Number(invoice.surchargeAmount) || 0) -
      (Number(invoice.discountCreditAmount) || 0) -
      appliedCreditsTotal
  );
  const remaining = Math.max(0, totalAmount - appliedPaymentsTotal);

  invoice.totalAmount = Number(totalAmount.toFixed(2));
  invoice.remainingBalanceAmount = Number(remaining.toFixed(2));

  if (invoice.status === "cancelled") {
    return invoice;
  }

  if (invoice.remainingBalanceAmount <= 0) {
    invoice.status = "paid";
    invoice.paidAt = invoice.paidAt || new Date().toISOString();
    invoice.documentTitle =
      invoice.paidAmount > 0 ? "Payment Receipt" : invoice.documentTitle;
  } else if (
    invoice.paymentConfirmations.some((c) => c.status === "under_review")
  ) {
    invoice.status = "under_review";
  } else if (invoice.paidAmount > 0) {
    invoice.status = "partially_paid";
  } else {
    const todayDhaka = getDhakaDateParts().dateStr;
    const daysPastDue = diffDhakaCalendarDays(invoice.dueDate, todayDhaka);
    invoice.status = daysPastDue >= 1 ? "overdue" : "unpaid";
  }

  invoice.updatedAt = new Date().toISOString();
  return invoice;
}

export function computePriorUnpaidInvoicesForSubscription(
  state: SubscriberBillingStoreState,
  subscriber: SubscriberRecord,
  excludeInvoiceId?: string
): SubscriberBillingInvoice["priorUnpaidInvoices"] {
  // Include unpaid activation or monthly invoices for the same customer across their kits
  return state.invoices
    .filter(
      (inv) =>
        inv.id !== excludeInvoiceId &&
        (inv.subscriptionId === subscriber.id ||
          inv.customerId === subscriber.customerId) &&
        inv.remainingBalanceAmount > 0 &&
        inv.status !== "paid" &&
        inv.status !== "waived" &&
        inv.status !== "cancelled"
    )
    .map((inv) => ({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      invoiceKind: inv.invoiceKind,
      dueDate: inv.dueDate,
      remainingBalanceAmount: inv.remainingBalanceAmount,
      currency: inv.currency,
    }));
}

export function getEffectiveMonthlyFeeForCycle(
  subscriber: SubscriberRecord,
  cycleDueDate: string
): number {
  let fee = Number(subscriber.agreedMonthlyFee) || 0;
  if (
    Array.isArray(subscriber.priceOverrideHistory) &&
    subscriber.priceOverrideHistory.length > 0
  ) {
    const eligibleOverrides = subscriber.priceOverrideHistory
      .filter((o) => o.effectiveDate <= cycleDueDate)
      .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
    if (eligibleOverrides.length > 0) {
      fee = eligibleOverrides[eligibleOverrides.length - 1].newMonthlyFee;
    }
  }
  return Math.max(0, fee);
}

/**
 * Queues and sends separate customer and internal (taksidwalid150@gmail.com) emails
 * with deduplication by uniquenessKey and recipient-level retry isolation.
 */
export async function dispatchSubscriberBillingEmailPair(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  templateKey: WhiteEmailTemplateKey;
  uniquenessPrefix: string;
  subscriber?: SubscriberRecord;
  invoice?: SubscriberBillingInvoice;
  stage?: BillingNotificationStage;
  customSubject?: string;
  customHeading?: string;
  customLeadText?: string;
  customBodyLines?: string[];
  extraSummaryRows?: WhiteEmailSummaryRow[];
  attachInvoicePdf?: boolean;
}): Promise<{
  customerJob?: SubscriberBillingEmailJob;
  internalJob?: SubscriberBillingEmailJob;
}> {
  const {
    state,
    callbacks,
    templateKey,
    uniquenessPrefix,
    subscriber,
    invoice,
    stage,
    customSubject,
    customHeading,
    customLeadText,
    customBodyLines,
    extraSummaryRows,
    attachInvoicePdf,
  } = params;

  const appOrigin = (
    callbacks.getAppOrigin() || "https://devsparksoft.com.bd"
  ).replace(/\/+$/, "");

  const targetInvoice = invoice;
  const targetSubscriber =
    subscriber ||
    (targetInvoice
      ? state.subscribers.find((s) => s.id === targetInvoice.subscriptionId)
      : undefined);

  let pdfBase64: string | undefined;
  let pdfFilename: string | undefined;
  if (attachInvoicePdf && targetInvoice) {
    try {
      const pdfBuf = await renderSubscriberBillingInvoicePdfBuffer(
        targetInvoice,
        state.tenPercentConfig,
        appOrigin
      );
      pdfBase64 = pdfBuf.toString("base64");
      pdfFilename = `${targetInvoice.invoiceNumber}.pdf`;
    } catch (err) {
      console.error("[SubscriberBilling] PDF generation failed:", err);
    }
  }

  // Build email content using whiteEmailTemplates
  const { subject, heading, leadText, statusBadge, bodyLines, summaryRows } =
    buildEmailContentForTemplate({
      templateKey,
      subscriber: targetSubscriber,
      invoice: targetInvoice,
      tenPercentConfig: state.tenPercentConfig,
      customSubject,
      customHeading,
      customLeadText,
      customBodyLines,
      extraSummaryRows,
    });

  const hasOpenBalance =
    targetInvoice &&
    targetInvoice.remainingBalanceAmount > 0 &&
    targetInvoice.status !== "paid" &&
    targetInvoice.status !== "waived" &&
    targetInvoice.status !== "cancelled";

  const tenRule =
    targetInvoice && !targetInvoice.topUpTenPercentApplied
      ? computeDSLinkPayTenPercentRule(
          targetInvoice.remainingBalanceAmount,
          targetInvoice.invoiceKind,
          state.tenPercentConfig,
          targetInvoice.currency
        )
      : undefined;

  const dslinkPayUrl =
    hasOpenBalance && targetInvoice?.dslinkPayToken
      ? `${appOrigin}/pay/${encodeURIComponent(targetInvoice.dslinkPayToken)}`
      : undefined;

  const onlineInvoiceUrl = targetInvoice
    ? `${appOrigin}/invoice/${encodeURIComponent(targetInvoice.id)}${
        targetInvoice.publicAccessToken
          ? `?token=${encodeURIComponent(targetInvoice.publicAccessToken)}`
          : ""
      }`
    : undefined;

  const showStarlinkButton = Boolean(
    hasOpenBalance &&
      targetInvoice &&
      targetInvoice.invoiceKind === "monthly" &&
      targetInvoice.eligibleForStarlinkDirectPay
  );

  const rendered = buildWhiteEmailTemplate({
    kind: templateKey,
    templateKey,
    recipientRole: "customer",
    invoiceNumber: targetInvoice?.invoiceNumber,
    subject,
    heading,
    leadText,
    customerName:
      targetInvoice?.customerName ||
      targetSubscriber?.customerName ||
      "Valued Subscriber",
    statusBadgeLabel: statusBadge?.label,
    statusBadgeTone: statusBadge?.tone,
    amountDueDisplay:
      hasOpenBalance && targetInvoice
        ? formatSubscriberMoney(
            tenRule?.ruleApplied
              ? tenRule.payableNowAmount
              : targetInvoice.remainingBalanceAmount,
            targetInvoice.currency
          )
        : undefined,
    dueDateDisplay: targetInvoice?.dueDate,
    summaryRows,
    bodyParagraphs: bodyLines,
    tenPercentBlock:
      hasOpenBalance && targetInvoice && tenRule?.ruleApplied
        ? {
            originalBalanceDisplay: formatSubscriberMoney(
              tenRule.originalAmount,
              targetInvoice.currency
            ),
            adjustmentLabel: tenRule.adjustmentLabel,
            adjustmentAmountDisplay: formatSubscriberMoney(
              tenRule.adjustmentAmount,
              targetInvoice.currency
            ),
            payableNowDisplay: formatSubscriberMoney(
              tenRule.payableNowAmount,
              targetInvoice.currency
            ),
            remainingAfterPaymentDisplay: formatSubscriberMoney(
              tenRule.remainingAfterPayableNowAmount,
              targetInvoice.currency
            ),
          }
        : undefined,
    priorUnpaidInvoices: targetInvoice?.priorUnpaidInvoices?.map((p) => ({
      invoiceNumber: p.invoiceNumber,
      typeLabel:
        p.invoiceKind === "activation"
          ? "One-time Activation Charge"
          : "Monthly Subscription",
      dueDate: p.dueDate,
      balanceDisplay: formatSubscriberMoney(
        p.remainingBalanceAmount,
        p.currency
      ),
    })),
    dslinkPayUrl,
    starlinkBillingUrl: showStarlinkButton
      ? "https://www.starlink.com/billing"
      : undefined,
    showStarlinkButton,
    viewInvoiceUrl: onlineInvoiceUrl,
    billingPolicyUrl: `${appOrigin}/billing-policy`,
    appOrigin,
  });

  const customerEmail = (
    targetInvoice?.customerEmail ||
    targetSubscriber?.customerEmail ||
    ""
  ).trim();

  const recipients: Array<{
    role: "customer" | "internal";
    email: string;
    subjectLine: string;
  }> = [];

  if (customerEmail) {
    recipients.push({
      role: "customer",
      email: customerEmail,
      subjectLine: rendered.subject,
    });
  }
  recipients.push({
    role: "internal",
    email: SUBSCRIBER_BILLING_INTERNAL_INBOX,
    subjectLine: `[Internal Billing Copy] ${rendered.subject}`,
  });

  let customerJob: SubscriberBillingEmailJob | undefined;
  let internalJob: SubscriberBillingEmailJob | undefined;

  for (const rec of recipients) {
    const uniquenessKey = `${uniquenessPrefix}:${rec.role}`;
    let job = state.emailJobs.find((j) => j.uniquenessKey === uniquenessKey);
    if (job && job.status === "sent") {
      if (rec.role === "customer") customerJob = job;
      if (rec.role === "internal") internalJob = job;
      continue;
    }

    const nowIso = new Date().toISOString();
    if (!job) {
      job = {
        id: `ebj_${crypto.randomBytes(6).toString("hex")}`,
        uniquenessKey,
        invoiceId: targetInvoice?.id,
        subscriptionId: targetSubscriber?.id || targetInvoice?.subscriptionId,
        templateKey,
        stage,
        recipientRole: rec.role,
        recipientEmail: rec.email,
        subject: rec.subjectLine,
        htmlBody: rendered.html,
        textBody: rendered.text,
        hasPdfAttachment: Boolean(pdfBase64 && pdfFilename),
        status: "queued",
        attempts: 0,
        createdAt: nowIso,
      };
      state.emailJobs.unshift(job);
    } else {
      job.subject = rec.subjectLine;
      job.htmlBody = rendered.html;
      job.textBody = rendered.text;
      job.hasPdfAttachment = Boolean(pdfBase64 && pdfFilename);
    }

    let emailHtml = rendered.html;
    let emailText = rendered.text;
    if (rec.role === "internal" && callbacks.createAdminAuthLink) {
      const targetNext = targetInvoice?.invoiceNumber
        ? `/hugli/subscriber-billing?invoice=${encodeURIComponent(targetInvoice.invoiceNumber)}`
        : "/hugli/subscriber-billing";
      const authUrl = callbacks.createAdminAuthLink(targetNext);
      const safeUrl = authUrl
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
      const ctaBlock = `<div style="max-width:600px;margin:16px auto 0 auto;padding:16px 18px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="font-size:11px;font-weight:700;color:#0f766e;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">DSLink Admin Quick Access · Single-Use Auth Link</div><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 22px;background:#0891b2;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;border-radius:8px;">Open Billing in Admin Panel (/hugli)</a></div>`;
      emailHtml = emailHtml.includes("<!-- Footer -->")
        ? emailHtml.replace("<!-- Footer -->", `${ctaBlock}\n          <!-- Footer -->`)
        : emailHtml.includes("</body>")
        ? emailHtml.replace("</body>", `${ctaBlock}</body>`)
        : `${emailHtml}${ctaBlock}`;
      emailText = `${emailText}\n\n---\nOne-Click Admin Login (/hugli):\n${authUrl}\n`;
    }

    job.attempts += 1;
    job.lastAttemptAt = nowIso;

    const sendRes = await callbacks.sendEmailMessage({
      to: rec.email,
      subject: rec.subjectLine,
      html: emailHtml,
      text: emailText,
      replyTo: SUBSCRIBER_BILLING_REPLY_TO,
      attachments:
        pdfBase64 && pdfFilename
          ? [{ filename: pdfFilename, contentBase64: pdfBase64 }]
          : undefined,
    });

    if (sendRes.sent) {
      job.status = "sent";
      job.sentAt = new Date().toISOString();
      job.providerMessageId = sendRes.providerMessageId;
      job.errorMessage = undefined;
    } else {
      job.status = "failed";
      job.errorMessage =
        sendRes.errorMessage || "Email delivery failed or RESEND_API_KEY missing";
    }

    if (rec.role === "customer") customerJob = job;
    if (rec.role === "internal") internalJob = job;
  }

  callbacks.persistStore();
  return { customerJob, internalJob };
}

/**
 * Retries a single failed recipient email job without resending the other recipient's copy.
 */
export async function retrySubscriberBillingEmailJob(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  jobId: string;
}): Promise<SubscriberBillingEmailJob> {
  const { state, callbacks, jobId } = params;
  const job = state.emailJobs.find((j) => j.id === jobId);
  if (!job) {
    throw new Error("Email job not found.");
  }
  if (job.status === "sent") {
    return job;
  }

  const appOrigin = (
    callbacks.getAppOrigin() || "https://devsparksoft.com.bd"
  ).replace(/\/+$/, "");

  let attachments: Array<{ filename: string; contentBase64: string }> | undefined;
  if (job.hasPdfAttachment && job.invoiceId) {
    const inv = state.invoices.find((i) => i.id === job.invoiceId);
    if (inv) {
      try {
        const pdfBuf = await renderSubscriberBillingInvoicePdfBuffer(
          inv,
          state.tenPercentConfig,
          appOrigin
        );
        attachments = [
          {
            filename: `${inv.invoiceNumber}.pdf`,
            contentBase64: pdfBuf.toString("base64"),
          },
        ];
      } catch (err) {
        console.error("[SubscriberBilling] Retry PDF error:", err);
      }
    }
  }

  job.attempts += 1;
  job.lastAttemptAt = new Date().toISOString();

  const sendRes = await callbacks.sendEmailMessage({
    to: job.recipientEmail,
    subject: job.subject,
    html: job.htmlBody,
    text: job.textBody,
    replyTo: SUBSCRIBER_BILLING_REPLY_TO,
    attachments,
  });

  if (sendRes.sent) {
    job.status = "sent";
    job.sentAt = new Date().toISOString();
    job.providerMessageId = sendRes.providerMessageId;
    job.errorMessage = undefined;
  } else {
    job.status = "failed";
    job.errorMessage =
      sendRes.errorMessage || "Email delivery failed on retry";
  }

  callbacks.persistStore();
  return job;
}

function buildEmailContentForTemplate(params: {
  templateKey: WhiteEmailTemplateKey;
  subscriber?: SubscriberRecord;
  invoice?: SubscriberBillingInvoice;
  tenPercentConfig: DSLinkPayTenPercentConfig;
  customSubject?: string;
  customHeading?: string;
  customLeadText?: string;
  customBodyLines?: string[];
  extraSummaryRows?: WhiteEmailSummaryRow[];
}): {
  subject: string;
  heading: string;
  leadText: string;
  statusBadge?: {
    label: string;
    tone: "neutral" | "success" | "warning" | "danger" | "info";
  };
  bodyLines: string[];
  summaryRows: WhiteEmailSummaryRow[];
} {
  const {
    templateKey,
    subscriber,
    invoice,
    tenPercentConfig,
    customSubject,
    customHeading,
    customLeadText,
    customBodyLines,
    extraSummaryRows,
  } = params;

  const invNum = invoice?.invoiceNumber || "N/A";
  const currency: SubscriberCurrency =
    invoice?.currency || subscriber?.currency || "BDT";
  const tenRule =
    invoice && !invoice.topUpTenPercentApplied
      ? computeDSLinkPayTenPercentRule(
          invoice.remainingBalanceAmount,
          invoice.invoiceKind,
          tenPercentConfig,
          currency
        )
      : undefined;
  const amountDueStr = invoice
    ? formatSubscriberMoney(
        tenRule?.ruleApplied
          ? tenRule.payableNowAmount
          : invoice.remainingBalanceAmount,
        currency
      )
    : formatSubscriberMoney(0, currency);
  const dueDateStr = invoice?.dueDate || getDhakaDateParts().dateStr;

  const summaryRows: WhiteEmailSummaryRow[] = [];
  if (subscriber || invoice) {
    summaryRows.push({
      label: "Starlink Kit Number",
      value:
        invoice?.starlinkKitNumber || subscriber?.starlinkKitNumber || "N/A",
    });
    summaryRows.push({
      label: "Kit Model & Category",
      value: `${invoice?.kitModelName || subscriber?.kitModelName || ""} · ${
        invoice?.kitCategoryName || subscriber?.kitCategoryName || ""
      }`,
    });
    summaryRows.push({
      label: "Package",
      value: `${invoice?.packageName || subscriber?.packageName || ""}${
        invoice?.packageVariantLabel || subscriber?.packageVariantLabel
          ? ` (${
              invoice?.packageVariantLabel || subscriber?.packageVariantLabel
            })`
          : ""
      }`,
    });
  }
  if (invoice) {
    summaryRows.push({
      label: "Invoice Number",
      value: invoice.invoiceNumber,
      highlight: true,
    });
    summaryRows.push({
      label: "Document Type",
      value: invoice.documentTitle,
    });
    summaryRows.push({
      label: "Issue Date",
      value: invoice.issueDate,
    });
    summaryRows.push({
      label: "Due Date",
      value: invoice.dueDate,
      highlight: true,
    });
    summaryRows.push({
      label: "Billing Period",
      value: `${invoice.billingPeriodStart} to ${invoice.billingPeriodEnd}`,
    });
    summaryRows.push({
      label: "Subtotal",
      value: formatSubscriberMoney(invoice.subtotalAmount, invoice.currency),
    });
    if ((Number(invoice.discountCreditAmount) || 0) > 0) {
      summaryRows.push({
        label: invoice.topUpTenPercentApplied
          ? "10% Top-Up Discount"
          : "Discount Credit",
        value: `- ${formatSubscriberMoney(
          Number(invoice.discountCreditAmount) || 0,
          invoice.currency
        )}`,
      });
    }
    if ((Number(invoice.serviceFeeAmount) || 0) > 0) {
      summaryRows.push({
        label: "Service / Processing Fee",
        value: `+ ${formatSubscriberMoney(
          Number(invoice.serviceFeeAmount) || 0,
          invoice.currency
        )}`,
      });
    }
    summaryRows.push({
      label: "Total Invoice Amount",
      value: formatSubscriberMoney(invoice.totalAmount, invoice.currency),
      highlight: true,
    });
    if (invoice.paidAmount > 0) {
      summaryRows.push({
        label: "Verified Amount Paid",
        value: formatSubscriberMoney(invoice.paidAmount, invoice.currency),
      });
    }
    if (invoice.status === "waived") {
      summaryRows.push({
        label: "Activation Fee Status",
        value: "Activation fee waived",
        highlight: true,
      });
    } else {
      summaryRows.push({
        label: "Remaining Balance",
        value: formatSubscriberMoney(
          invoice.remainingBalanceAmount,
          invoice.currency
        ),
        highlight: true,
      });
    }
  }
  if (extraSummaryRows) {
    summaryRows.push(...extraSummaryRows);
  }

  switch (templateKey) {
    case "topup_pending_invoice": {
      return {
        subject:
          customSubject ||
          `Pending Payment · Starlink Top-Up Invoice ${invNum} (${amountDueStr})`,
        heading:
          customHeading || `Starlink Top-Up Invoice ${invNum} — Pending Payment`,
        leadText:
          customLeadText ||
          `Your Starlink Top-Up invoice ${invNum} is ready. Exact payable amount: ${amountDueStr}. Complete payment via DSLink Pay to queue your top-up for fulfillment.`,
        statusBadge: { label: "PENDING PAYMENT · TOP-UP", tone: "warning" },
        bodyLines: customBodyLines || [
          "Once your payment is verified, your Starlink top-up will automatically enter our fulfillment queue and your official receipt will be issued.",
        ],
        summaryRows,
      };
    }

    case "subscription_activated": {
      const waived =
        invoice?.status === "waived" ||
        subscriber?.activationFeeStatus === "waived" ||
        (subscriber && subscriber.agreedActivationFee <= 0);
      return {
        subject:
          customSubject ||
          `Subscription activated · DevSpark Link (${
            subscriber?.starlinkKitNumber || invNum
          })`,
        heading: customHeading || "Your DevSpark Link subscription is active",
        leadText:
          customLeadText ||
          (waived
            ? "Your Starlink kit subscription has been activated. Activation fee waived."
            : "Your Starlink kit subscription has been activated."),
        statusBadge: {
          label: waived ? "ACTIVE · ACTIVATION FEE WAIVED" : "SUBSCRIPTION ACTIVE",
          tone: "success",
        },
        bodyLines: customBodyLines || [
          `Agreed Monthly Package Fee: ${formatSubscriberMoney(
            subscriber?.agreedMonthlyFee || 0,
            currency
          )}`,
          `One-time Activation Charge: ${
            waived
              ? "Activation fee waived"
              : formatSubscriberMoney(
                  subscriber?.agreedActivationFee || 0,
                  currency
                )
          }`,
          `First Monthly Invoice Due Date: ${
            subscriber?.firstMonthlyInvoiceDate || dueDateStr
          } (Asia/Dhaka)`,
        ],
        summaryRows,
      };
    }

    case "activation_invoice":
      return {
        subject:
          customSubject ||
          `One-time Activation Charge · DevSpark Link invoice ${invNum}`,
        heading: customHeading || "One-time Activation Charge Invoice",
        leadText:
          customLeadText ||
          `Your subscription has been activated and your One-time Activation Charge invoice ${invNum} is ready. Please pay ${amountDueStr} by ${dueDateStr}.`,
        statusBadge: { label: "ACTIVATION INVOICE", tone: "warning" },
        bodyLines: customBodyLines || [
          "This invoice covers your one-time activation charge and is tracked separately from your recurring monthly subscription invoices.",
        ],
        summaryRows,
      };

    case "activation_receipt":
      return {
        subject:
          customSubject ||
          `Payment receipt · One-time Activation Charge ${invNum}`,
        heading: customHeading || "One-time Activation Charge Receipt",
        leadText:
          customLeadText ||
          `We have received your payment for One-time Activation Charge invoice ${invNum}. Your subscription is active.`,
        statusBadge: { label: "PAID · RECEIPT", tone: "success" },
        bodyLines: customBodyLines || [
          "Your official A4 PDF payment receipt is attached to this email for your records.",
        ],
        summaryRows,
      };

    case "monthly_invoice_day1":
      return {
        subject:
          customSubject ||
          `Payment requested · DevSpark Link invoice ${invNum}`,
        heading: customHeading || "Monthly Subscription Invoice",
        leadText:
          customLeadText ||
          `Your monthly subscription invoice is ready. Please pay ${amountDueStr} by ${dueDateStr}.`,
        statusBadge: { label: "DUE TODAY (29TH CYCLE)", tone: "info" },
        bodyLines: customBodyLines || [
          "Your A4 PDF invoice is attached to this email. You may pay online immediately using Pay with DSLink Pay or Pay with Starlink where eligible.",
        ],
        summaryRows,
      };

    case "overdue_reminder_day2":
      return {
        subject: customSubject || `Payment overdue · Invoice ${invNum}`,
        heading: customHeading || "Payment Overdue Notice",
        leadText:
          customLeadText ||
          `Invoice ${invNum} was due on ${dueDateStr}. Your remaining balance is ${amountDueStr}.`,
        statusBadge: { label: "PAYMENT OVERDUE (DAY 2)", tone: "warning" },
        bodyLines: customBodyLines || [
          "Please complete your payment via DSLink Pay or submit your payment confirmation if you have already paid.",
        ],
        summaryRows,
      };

    case "suspension_alert_day3":
      return {
        subject:
          customSubject || `Service suspension alert · Invoice ${invNum}`,
        heading: customHeading || "Service Suspension Alert",
        leadText:
          customLeadText ||
          `Your payment is overdue. Please pay ${amountDueStr} to avoid possible service suspension.`,
        statusBadge: { label: "SUSPENSION ALERT (DAY 3)", tone: "danger" },
        bodyLines: customBodyLines || [
          `Invoice ${invNum} (due ${dueDateStr}) remains unpaid. Prompt settlement is required to maintain uninterrupted service.`,
        ],
        summaryRows,
      };

    case "final_suspension_warning_day4":
      return {
        subject:
          customSubject ||
          `Final notice: Service may be suspended soon · ${invNum}`,
        heading: customHeading || "Final Payment Reminder Before Suspension Review",
        leadText:
          customLeadText ||
          `This is your final payment reminder. Your service may be suspended soon if the outstanding balance of ${amountDueStr} remains unpaid.`,
        statusBadge: { label: "FINAL NOTICE (DAY 4)", tone: "danger" },
        bodyLines: customBodyLines || [
          `Your account has been flagged for administrative suspension review. Pay ${amountDueStr} immediately or submit payment verification if you have already paid.`,
        ],
        summaryRows,
      };

    case "service_suspended_confirmed":
      return {
        subject:
          customSubject ||
          `Service suspended · DevSpark Link (${
            subscriber?.starlinkKitNumber || invNum
          })`,
        heading: customHeading || "Service Suspension Confirmation",
        leadText:
          customLeadText ||
          "Your DevSpark Link subscription has been suspended following an authorized administrative review.",
        statusBadge: { label: "SERVICE SUSPENDED", tone: "danger" },
        bodyLines: customBodyLines || [
          "To request reactivation, please settle all outstanding invoice balances via DSLink Pay or contact our billing support desk at sales@devsparksoft.com.bd.",
        ],
        summaryRows,
      };

    case "payment_confirmation_submitted":
      return {
        subject:
          customSubject ||
          `Payment confirmation received · Under review (${invNum})`,
        heading: customHeading || "Payment Confirmation Under Review",
        leadText:
          customLeadText ||
          `We have received your payment confirmation for invoice ${invNum}. Your invoice status is now Payment Under Review.`,
        statusBadge: { label: "PAYMENT UNDER REVIEW", tone: "info" },
        bodyLines: customBodyLines || [
          "Automated overdue reminders and suspension review actions are paused while our billing team verifies your submission.",
        ],
        summaryRows,
      };

    case "partial_payment_receipt":
      return {
        subject:
          customSubject || `Partial payment receipt · Invoice ${invNum}`,
        heading: customHeading || "Partial Payment Receipt",
        leadText:
          customLeadText ||
          `We have recorded a partial payment toward invoice ${invNum}. Your updated remaining balance is ${amountDueStr}.`,
        statusBadge: { label: "PARTIALLY PAID", tone: "warning" },
        bodyLines: customBodyLines || [
          "An updated PDF statement showing your applied payment and remaining balance is attached.",
        ],
        summaryRows,
      };

    case "full_payment_receipt":
    default:
      return {
        subject: customSubject || `Payment receipt · Invoice ${invNum}`,
        heading: customHeading || "Official Payment Receipt",
        leadText:
          customLeadText ||
          `Thank you. Invoice ${invNum} is now paid in full. Your remaining balance is ${formatSubscriberMoney(
            0,
            currency
          )}.`,
        statusBadge: { label: "PAID IN FULL", tone: "success" },
        bodyLines: customBodyLines || [
          "Your official A4 PDF payment receipt is attached to this email.",
        ],
        summaryRows,
      };
  }
}

/**
 * Activates a subscriber subscription (`Draft` -> `Active`) and enforces:
 * - Price confirmation before activation (`priceConfirmed === true`)
 * - Single One-time Activation Charge per activation (`ACT:${subscription.id}:${count}`)
 * - Unpaid -> issues Activation Invoice + DSLink Pay checkout link
 * - Collected -> issues paid Payment Receipt
 * - Waived or 0 -> records "Activation fee waived" confirmation
 */
export async function activateSubscription(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  subscriptionId: string;
  activationFeeHandling?: "unpaid" | "collected" | "waived";
  collectedPaymentMethod?: string;
  collectedTransactionRef?: string;
  allowExplicitReactivationCharge?: boolean;
  adminEmail?: string;
}): Promise<{
  subscriber: SubscriberRecord;
  activationInvoice?: SubscriberBillingInvoice;
  alreadyActivatedIdempotent: boolean;
}> {
  const {
    state,
    callbacks,
    subscriptionId,
    activationFeeHandling,
    collectedPaymentMethod,
    collectedTransactionRef,
    allowExplicitReactivationCharge,
    adminEmail,
  } = params;

  const subscriber = state.subscribers.find((s) => s.id === subscriptionId);
  if (!subscriber) {
    throw new Error("Subscriber subscription not found.");
  }

  if (!subscriber.priceConfirmed) {
    throw new Error(
      "Price confirmation is required before activating a subscription."
    );
  }

  const nextActCount = allowExplicitReactivationCharge
    ? Math.max(1, subscriber.activationCount + 1)
    : Math.max(1, subscriber.activationCount || 1);
  const uniquenessKey = `ACT:${subscriber.id}:${nextActCount}`;

  // Check if activation record / invoice already exists for this activation count
  const existingActivationInvoice = state.invoices.find(
    (inv) => inv.uniquenessKey === uniquenessKey
  );
  if (
    existingActivationInvoice ||
    (subscriber.status === "Active" &&
      subscriber.activationCount >= nextActCount &&
      !allowExplicitReactivationCharge)
  ) {
    subscriber.status = "Active";
    callbacks.persistStore();
    return {
      subscriber,
      activationInvoice: existingActivationInvoice,
      alreadyActivatedIdempotent: true,
    };
  }

  const nowIso = new Date().toISOString();
  const todayDhaka = getDhakaDateParts().dateStr;

  const feeAmount = Math.max(0, Number(subscriber.agreedActivationFee) || 0);
  const effectiveHandling: ActivationFeeStatus =
    feeAmount === 0 ||
    activationFeeHandling === "waived" ||
    subscriber.activationFeeStatus === "waived"
      ? "waived"
      : activationFeeHandling || subscriber.activationFeeStatus || "unpaid";

  subscriber.status = "Active";
  subscriber.activationCount = nextActCount;
  subscriber.activationFeeStatus = effectiveHandling;
  if (!subscriber.actualServiceStartDate) {
    subscriber.actualServiceStartDate = todayDhaka;
  }
  if (!subscriber.firstEligibleBillingCycle) {
    const parts = getDhakaDateParts();
    subscriber.firstEligibleBillingCycle = `${parts.year}-${String(
      parts.month
    ).padStart(2, "0")}`;
  }
  const [fy, fm] = subscriber.firstEligibleBillingCycle.split("-").map(Number);
  subscriber.firstMonthlyInvoiceDate = getMonthlyCycleDueDateDhaka(
    fy || getDhakaDateParts().year,
    fm || getDhakaDateParts().month
  );
  subscriber.updatedAt = nowIso;

  // Create the One-Time Activation Charge invoice / receipt record
  const invId = `sbinv_${crypto.randomBytes(6).toString("hex")}`;
  const invoiceNumber = generateSubscriberInvoiceNumber(
    state.invoices,
    "activation",
    todayDhaka
  );

  const isWaived = effectiveHandling === "waived";
  const isCollected = effectiveHandling === "collected";

  const appliedPayments: SubscriberAppliedPayment[] = [];
  if (isCollected && feeAmount > 0) {
    appliedPayments.push({
      id: `spay_${crypto.randomBytes(5).toString("hex")}`,
      amount: feeAmount,
      currency: subscriber.currency,
      method: collectedPaymentMethod || "Collected at Activation",
      transactionReference: collectedTransactionRef || `ACT-PAID-${invoiceNumber}`,
      paidAt: nowIso,
      recordedBy: adminEmail || "admin",
      eventUniquenessKey: `${uniquenessKey}:COLLECTED`,
    });
  }

  const activationInvoice: SubscriberBillingInvoice = {
    id: invId,
    invoiceNumber,
    uniquenessKey,
    subscriptionId: subscriber.id,
    customerId: subscriber.customerId,
    customerName: subscriber.customerName,
    customerEmail: subscriber.customerEmail,
    customerWhatsapp: subscriber.customerWhatsapp,
    starlinkKitNumber: subscriber.starlinkKitNumber,
    kitModelName: subscriber.kitModelName,
    kitCategoryName: subscriber.kitCategoryName,
    packageName: subscriber.packageName,
    packageVariantLabel: subscriber.packageVariantLabel,
    invoiceKind: "activation",
    documentTitle: isCollected ? "Payment Receipt" : "Activation Invoice",
    billingCycle: `ACT-${nextActCount}`,
    billingPeriodStart: subscriber.actualServiceStartDate,
    billingPeriodEnd: subscriber.actualServiceStartDate,
    issueDate: todayDhaka,
    dueDate: todayDhaka,
    currency: subscriber.currency,
    lineItems: [
      {
        id: "line_activation",
        label: "One-time Activation Charge",
        description: isWaived
          ? `Starlink Kit ${subscriber.starlinkKitNumber} (${subscriber.packageName}) — Activation fee waived`
          : `Starlink Kit ${subscriber.starlinkKitNumber} (${subscriber.packageName}) — One-time Activation Charge`,
        quantity: 1,
        unitAmount: isWaived ? 0 : feeAmount,
        lineTotal: isWaived ? 0 : feeAmount,
        kind: "activation_fee",
      },
    ],
    subtotalAmount: isWaived ? 0 : feeAmount,
    surchargeAmount: 0,
    discountCreditAmount: 0,
    appliedCreditAmount: 0,
    totalAmount: isWaived ? 0 : feeAmount,
    paidAmount: isCollected ? feeAmount : 0,
    remainingBalanceAmount: isWaived || isCollected ? 0 : feeAmount,
    tenPercentModeApplied: "inactive",
    status: isWaived ? "waived" : isCollected ? "paid" : "unpaid",
    publicAccessToken: crypto.randomBytes(16).toString("hex"),
    eligibleForStarlinkDirectPay: false, // Starlink direct pay is never shown on DSLink activation invoices
    appliedPayments,
    appliedCredits: [],
    paymentConfirmations: [],
    priorUnpaidInvoices: computePriorUnpaidInvoicesForSubscription(
      state,
      subscriber,
      invId
    ),
    remindersSent: {},
    paidAt: isCollected ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (activationInvoice.remainingBalanceAmount > 0) {
    const checkoutLink = callbacks.ensureDSLinkPayCheckoutRequest(
      activationInvoice,
      state.tenPercentConfig
    );
    activationInvoice.dslinkPayToken = checkoutLink.token;
    activationInvoice.dslinkPayRequestId = checkoutLink.requestId;
  }

  state.invoices.unshift(activationInvoice);
  subscriber.activationInvoiceId = activationInvoice.id;
  callbacks.persistStore();

  // Send appropriate confirmation + PDF to customer and internal inbox separately
  if (isWaived) {
    await dispatchSubscriberBillingEmailPair({
      state,
      callbacks,
      templateKey: "subscription_activated",
      uniquenessPrefix: `${uniquenessKey}:EMAIL_WAIVED`,
      subscriber,
      invoice: activationInvoice,
      attachInvoicePdf: true,
    });
  } else if (isCollected) {
    await dispatchSubscriberBillingEmailPair({
      state,
      callbacks,
      templateKey: "activation_receipt",
      uniquenessPrefix: `${uniquenessKey}:EMAIL_RECEIPT`,
      subscriber,
      invoice: activationInvoice,
      attachInvoicePdf: true,
    });
  } else {
    await dispatchSubscriberBillingEmailPair({
      state,
      callbacks,
      templateKey: "activation_invoice",
      uniquenessPrefix: `${uniquenessKey}:EMAIL_INVOICE`,
      subscriber,
      invoice: activationInvoice,
      attachInvoicePdf: true,
    });
  }

  return {
    subscriber,
    activationInvoice,
    alreadyActivatedIdempotent: false,
  };
}

/**
 * Issues a monthly subscription invoice for a specific cycle (e.g. "2026-11")
 * with database uniqueness key `MONTHLY:${subscriber.id}:${billingCycle}`.
 */
export function issueMonthlyInvoiceForCycle(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  subscriber: SubscriberRecord;
  billingCycle: string; // YYYY-MM
  issueDateOverride?: string;
}): { invoice: SubscriberBillingInvoice; newlyCreated: boolean } {
  const { state, callbacks, subscriber, billingCycle, issueDateOverride } =
    params;

  const uniquenessKey = `MONTHLY:${subscriber.id}:${billingCycle}`;
  const existing = state.invoices.find(
    (inv) => inv.uniquenessKey === uniquenessKey
  );
  if (existing) {
    return { invoice: existing, newlyCreated: false };
  }

  const [yearStr, monthStr] = billingCycle.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const cycleDueDate = getMonthlyCycleDueDateDhaka(year, month);
  const issueDate = issueDateOverride || cycleDueDate;

  const baseMonthlyFee = getEffectiveMonthlyFeeForCycle(
    subscriber,
    cycleDueDate
  );

  // Check if proration applies on the first monthly billing cycle
  let finalMonthlyFee = baseMonthlyFee;
  let lineKind: "monthly_subscription" | "prorated_subscription" =
    "monthly_subscription";
  let lineDescription = `Starlink Kit ${subscriber.starlinkKitNumber} · ${
    subscriber.packageName
  }${
    subscriber.packageVariantLabel ? ` (${subscriber.packageVariantLabel})` : ""
  } · Billing cycle ${billingCycle}`;

  if (
    subscriber.prorationPolicy === "prorate_days" &&
    subscriber.firstEligibleBillingCycle === billingCycle &&
    subscriber.actualServiceStartDate &&
    subscriber.actualServiceStartDate.startsWith(billingCycle)
  ) {
    const prorated = computeProratedPartialMonthAmount(
      baseMonthlyFee,
      subscriber.actualServiceStartDate,
      cycleDueDate
    );
    if (prorated.activeDays < prorated.totalDaysInMonth) {
      finalMonthlyFee = prorated.proratedAmount;
      lineKind = "prorated_subscription";
      lineDescription = `Prorated (${prorated.activeDays}/${prorated.totalDaysInMonth} days from ${subscriber.actualServiceStartDate} to ${cycleDueDate}) · Kit ${subscriber.starlinkKitNumber}`;
    }
  }

  const invId = `sbinv_${crypto.randomBytes(6).toString("hex")}`;
  const invoiceNumber = generateSubscriberInvoiceNumber(
    state.invoices,
    "monthly",
    issueDate
  );
  const nowIso = new Date().toISOString();

  const lineItems: SubscriberBillingInvoice["lineItems"] = [
    {
      id: "line_monthly",
      label: `${subscriber.packageName}${
        subscriber.packageVariantLabel
          ? ` — ${subscriber.packageVariantLabel}`
          : ""
      } Monthly Subscription`,
      description: lineDescription,
      quantity: 1,
      unitAmount: finalMonthlyFee,
      lineTotal: finalMonthlyFee,
      kind: lineKind,
    },
  ];

  // Include opening balance on first monthly invoice if subscriber has an unbilled positive opening balance
  const alreadyBilledOpening = state.invoices.some(
    (inv) =>
      inv.subscriptionId === subscriber.id &&
      inv.lineItems.some((li) => li.kind === "opening_balance")
  );
  if (
    !alreadyBilledOpening &&
    Number(subscriber.openingBalance) > 0 &&
    subscriber.firstEligibleBillingCycle === billingCycle
  ) {
    const openAmt = Number(subscriber.openingBalance);
    lineItems.push({
      id: "line_opening_balance",
      label: "Account Opening Balance / Adjustment",
      description:
        subscriber.openingBalanceReason || "Opening balance carried forward",
      quantity: 1,
      unitAmount: openAmt,
      lineTotal: openAmt,
      kind: "opening_balance",
    });
  }

  const subtotal = lineItems.reduce((s, li) => s + li.lineTotal, 0);
  const applyTenPercentFuture = Boolean(
    subscriber.applyTopUpTenPercentToFutureMonthly && subtotal > 0
  );
  const futureDiscount = applyTenPercentFuture
    ? subscriber.currency === "USD"
      ? Number((subtotal * 0.1).toFixed(2))
      : Math.round(subtotal * 0.1)
    : 0;
  const authoritativeTotal = Math.max(0, Number((subtotal - futureDiscount).toFixed(2)));

  const invoice: SubscriberBillingInvoice = {
    id: invId,
    invoiceNumber,
    uniquenessKey,
    viewToken: crypto.randomBytes(16).toString("hex"),
    subscriptionId: subscriber.id,
    customerId: subscriber.customerId,
    customerName: subscriber.customerName,
    customerEmail: subscriber.customerEmail,
    customerWhatsapp: subscriber.customerWhatsapp,
    kitNumber: subscriber.starlinkKitNumber || subscriber.kitNumber,
    starlinkKitNumber: subscriber.starlinkKitNumber || subscriber.kitNumber,
    kitModelName: subscriber.kitModelName,
    kitCategoryName: subscriber.kitCategoryName,
    packageName: subscriber.packageName,
    packageVariantLabel: subscriber.packageVariantLabel,
    invoiceKind: "monthly",
    documentTitle: "Monthly Subscription Invoice",
    billingCycle,
    billingPeriodLabel: `${billingCycle}-01 to ${cycleDueDate}`,
    billingPeriodStart: `${billingCycle}-01`,
    billingPeriodEnd: cycleDueDate,
    issueDate,
    dueDate: cycleDueDate,
    currency: subscriber.currency,
    lineItems,
    subtotalAmount: subtotal,
    surchargeAmount: 0,
    serviceFeeAmount: 0,
    discountCreditAmount: futureDiscount,
    appliedCreditAmount: 0,
    totalAmount: authoritativeTotal,
    paidAmount: 0,
    remainingBalanceAmount: authoritativeTotal,
    tenPercentModeApplied: applyTenPercentFuture ? "discount" : "inactive",
    topUpTenPercentApplied: applyTenPercentFuture,
    orderCategory:
      subscriber.billingMode === "monthly" && subscriber.starlinkAccountEmail
        ? "starlink_topup"
        : "subscription",
    billingMode: subscriber.billingMode || "monthly",
    kitOrigin: subscriber.kitOrigin,
    starlinkAccountEmail: subscriber.starlinkAccountEmail,
    countryCode: subscriber.countryCode,
    starlinkTopUpStatus:
      subscriber.billingMode === "monthly" && subscriber.starlinkAccountEmail
        ? "awaiting_payment"
        : "not_applicable",
    status: "unpaid",
    publicAccessToken: crypto.randomBytes(16).toString("hex"),
    eligibleForStarlinkDirectPay: Boolean(
      subscriber.eligibleForStarlinkDirectPay
    ),
    appliedPayments: [],
    appliedCredits: [],
    paymentConfirmations: [],
    priorUnpaidInvoices: computePriorUnpaidInvoicesForSubscription(
      state,
      subscriber,
      invId
    ),
    remindersSent: {},
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (invoice.remainingBalanceAmount > 0) {
    const checkoutLink = callbacks.ensureDSLinkPayCheckoutRequest(
      invoice,
      state.tenPercentConfig
    );
    invoice.dslinkPayToken = checkoutLink.token;
    invoice.dslinkPayRequestId = checkoutLink.requestId;
  }

  state.invoices.unshift(invoice);
  callbacks.persistStore();
  return { invoice, newlyCreated: true };
}

/**
 * Runs the Asia/Dhaka monthly billing & 4-day notification schedule for a given target date (`YYYY-MM-DD`).
 * - Issues monthly invoices due on or before targetDateDhaka for the target month cycle (if targetDateDhaka >= cycleDueDate)
 * - Recovers missed scheduler runs cleanly: sends ONLY the single currently applicable stage (Day 1, Day 2, Day 3, or Day 4)
 * - Reads live remaining balance before sending
 * - Holds overdue reminders and suspension review while payment confirmation is `under_review`
 * - Flags subscription for admin suspension review on Day 4 (+3 calendar days) without auto-suspending
 */
export async function runSubscriberBillingScheduler(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  targetDateDhaka?: string; // YYYY-MM-DD in Asia/Dhaka
}): Promise<BillingSchedulerRunLog> {
  const { state, callbacks } = params;
  const targetDateDhaka =
    params.targetDateDhaka || getDhakaDateParts().dateStr;

  const [yearStr, monthStr] = targetDateDhaka.split("-");
  const targetYear = Number(yearStr);
  const targetMonth = Number(monthStr);
  const currentCycle = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
  const currentCycleDueDate = getMonthlyCycleDueDateDhaka(
    targetYear,
    targetMonth
  );

  // Also check previous month cycle in case targetDateDhaka is early in the next month (e.g., Mar 1, Mar 2, Mar 3 or Dec 1, Dec 2)
  const prevYear = targetMonth === 1 ? targetYear - 1 : targetYear;
  const prevMonth = targetMonth === 1 ? 12 : targetMonth - 1;
  const prevCycle = `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
  const prevCycleDueDate = getMonthlyCycleDueDateDhaka(prevYear, prevMonth);

  const details: string[] = [];
  let invoicesIssued = 0;
  let day1Sent = 0;
  let day2Sent = 0;
  let day3Sent = 0;
  let day4Sent = 0;
  let flaggedForSuspensionCount = 0;
  let skippedUnderReviewCount = 0;

  // Step 1: Issue monthly invoices for active subscriptions whose cycle due date has arrived
  for (const sub of state.subscribers) {
    // Stop new recurring invoices for Paused, Suspended, Cancelled, Draft, or One-Time Top-Up records
    if (sub.status !== "Active" || sub.billingMode === "one_time") {
      continue;
    }

    const candidateCycles: Array<{ cycle: string; dueDate: string }> = [];
    if (
      targetDateDhaka >= prevCycleDueDate &&
      diffDhakaCalendarDays(prevCycleDueDate, targetDateDhaka) <= 10
    ) {
      candidateCycles.push({ cycle: prevCycle, dueDate: prevCycleDueDate });
    }
    if (targetDateDhaka >= currentCycleDueDate) {
      candidateCycles.push({
        cycle: currentCycle,
        dueDate: currentCycleDueDate,
      });
    }

    for (const cand of candidateCycles) {
      if (
        sub.firstEligibleBillingCycle &&
        cand.cycle < sub.firstEligibleBillingCycle
      ) {
        continue;
      }
      const { invoice, newlyCreated } = issueMonthlyInvoiceForCycle({
        state,
        callbacks,
        subscriber: sub,
        billingCycle: cand.cycle,
        issueDateOverride: cand.dueDate,
      });
      if (newlyCreated) {
        invoicesIssued += 1;
        details.push(
          `Issued monthly invoice ${invoice.invoiceNumber} for ${sub.customerName} (${sub.starlinkKitNumber}) cycle ${cand.cycle} due ${cand.dueDate}`
        );
      }
    }
  }

  // Step 2: Process the 4-Day Notification Schedule across all open monthly invoices
  for (const inv of state.invoices) {
    if (inv.invoiceKind !== "monthly") continue;
    if (inv.status === "cancelled" || inv.status === "waived") continue;

    // Re-read live remaining balance
    recalculateSubscriberInvoiceAmounts(inv);
    if (inv.remainingBalanceAmount <= 0 || inv.status === "paid") {
      continue;
    }

    // Hold overdue reminders and suspension review while payment confirmation is under review
    if (
      inv.status === "under_review" ||
      inv.paymentConfirmations.some((c) => c.status === "under_review")
    ) {
      skippedUnderReviewCount += 1;
      details.push(
        `Held reminder for ${inv.invoiceNumber} because payment confirmation is under review`
      );
      continue;
    }

    const daysSinceDue = diffDhakaCalendarDays(inv.dueDate, targetDateDhaka);
    if (daysSinceDue < 0) {
      // Not yet due
      continue;
    }

    const sub = state.subscribers.find((s) => s.id === inv.subscriptionId);
    // Keep prior unpaid invoices snapshot fresh
    if (sub) {
      inv.priorUnpaidInvoices = computePriorUnpaidInvoicesForSubscription(
        state,
        sub,
        inv.id
      );
    }

    // Determine the single currently applicable stage (recovering cleanly if earlier stages were missed)
    let applicableStage: BillingNotificationStage;
    let templateKey: WhiteEmailTemplateKey;
    if (daysSinceDue === 0) {
      applicableStage = "day1_issued";
      templateKey = "monthly_invoice_day1";
    } else if (daysSinceDue === 1) {
      applicableStage = "day2_overdue";
      templateKey = "overdue_reminder_day2";
    } else if (daysSinceDue === 2) {
      applicableStage = "day3_suspension_alert";
      templateKey = "suspension_alert_day3";
    } else {
      applicableStage = "day4_final_warning";
      templateKey = "final_suspension_warning_day4";
    }

    if (daysSinceDue >= 1 && inv.status === "unpaid") {
      inv.status = "overdue";
    }

    // On Day 4 (+3 calendar days or later), flag subscription for admin suspension review
    if (applicableStage === "day4_final_warning" && sub) {
      if (!sub.flaggedForSuspensionReview && sub.status === "Active") {
        sub.flaggedForSuspensionReview = true;
        sub.flaggedForSuspensionAt = new Date().toISOString();
        sub.flaggedForSuspensionInvoiceId = inv.id;
        flaggedForSuspensionCount += 1;
        details.push(
          `Flagged subscription ${sub.starlinkKitNumber} (${sub.customerName}) for admin suspension review on Day 4 (${inv.invoiceNumber})`
        );
      }
    }

    // Deduplicate stage notification per invoice
    if (inv.remindersSent[applicableStage]) {
      continue;
    }

    await dispatchSubscriberBillingEmailPair({
      state,
      callbacks,
      templateKey,
      uniquenessPrefix: `STAGE:${inv.id}:${applicableStage}`,
      subscriber: sub,
      invoice: inv,
      stage: applicableStage,
      attachInvoicePdf: true,
    });

    inv.remindersSent[applicableStage] = new Date().toISOString();
    inv.lastReminderStage = applicableStage;
    inv.updatedAt = new Date().toISOString();

    if (applicableStage === "day1_issued") day1Sent += 1;
    if (applicableStage === "day2_overdue") day2Sent += 1;
    if (applicableStage === "day3_suspension_alert") day3Sent += 1;
    if (applicableStage === "day4_final_warning") day4Sent += 1;

    details.push(
      `Sent ${applicableStage} notification for ${inv.invoiceNumber} (due ${inv.dueDate}, target date ${targetDateDhaka})`
    );
  }

  const runLog: BillingSchedulerRunLog = {
    id: `sched_${crypto.randomBytes(5).toString("hex")}`,
    targetDateDhaka,
    executedAt: new Date().toISOString(),
    invoicesIssued,
    day1Sent,
    day2Sent,
    day3Sent,
    day4Sent,
    flaggedForSuspensionCount,
    skippedUnderReviewCount,
    details,
  };

  state.schedulerLogs.unshift(runLog);
  if (state.schedulerLogs.length > 50) {
    state.schedulerLogs.length = 50;
  }

  callbacks.persistStore();
  return runLog;
}

/**
 * Applies a partial or full verified payment to a subscriber billing invoice.
 * Reconciles once per `eventUniquenessKey`, updates remaining balance, stops reminders if paid in full,
 * and sends a partial or full payment receipt email with updated A4 PDF.
 */
export async function applyPaymentToSubscriberInvoice(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  invoiceId: string;
  amount: number;
  method: string;
  transactionReference?: string;
  recordedBy: string;
  notes?: string;
  eventUniquenessKey?: string;
  applyTenPercentRule?: boolean;
}): Promise<{
  invoice: SubscriberBillingInvoice;
  duplicateIgnored: boolean;
}> {
  const {
    state,
    callbacks,
    invoiceId,
    amount,
    method,
    transactionReference,
    recordedBy,
    notes,
    eventUniquenessKey,
    applyTenPercentRule,
  } = params;

  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) {
    throw new Error("Subscriber invoice not found.");
  }

  if (
    eventUniquenessKey &&
    invoice.appliedPayments.some(
      (p) => p.eventUniquenessKey === eventUniquenessKey
    )
  ) {
    return { invoice, duplicateIgnored: true };
  }

  // Prevent double-crediting or duplicate receipts if the invoice is already paid in full
  if (invoice.status === "paid" || invoice.remainingBalanceAmount <= 0) {
    return { invoice, duplicateIgnored: true };
  }

  const cleanAmount = Math.max(0, Number(amount) || 0);
  if (cleanAmount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  const nowIso = new Date().toISOString();

  // If payment came via DSLink Pay while the 10% rule is active, record surcharge, discount credit, or 10% partial installment cleanly
  // Skip if top-up 10% discount is already saved on the invoice
  if (applyTenPercentRule && !invoice.topUpTenPercentApplied) {
    const tenRule = computeDSLinkPayTenPercentRule(
      invoice.remainingBalanceAmount,
      invoice.invoiceKind,
      state.tenPercentConfig,
      invoice.currency
    );
    if (tenRule.ruleApplied) {
      invoice.tenPercentModeApplied = tenRule.mode;
      if (tenRule.mode === "surcharge" && invoice.surchargeAmount === 0) {
        invoice.surchargeAmount = tenRule.adjustmentAmount;
      } else if (
        tenRule.mode === "discount" &&
        invoice.discountCreditAmount === 0
      ) {
        invoice.discountCreditAmount = tenRule.adjustmentAmount;
      }
    }
  }

  const paymentEntry: SubscriberAppliedPayment = {
    id: `spay_${crypto.randomBytes(5).toString("hex")}`,
    eventUniquenessKey: eventUniquenessKey || `evt_${crypto.randomBytes(6).toString("hex")}`,
    amount: cleanAmount,
    currency: invoice.currency,
    method: method as any,
    reference: transactionReference || "",
    transactionReference,
    paidAt: nowIso,
    recordedBy,
    note: notes,
  };
  invoice.appliedPayments.push(paymentEntry);

  recalculateSubscriberInvoiceAmounts(invoice);

  const sub = state.subscribers.find((s) => s.id === invoice.subscriptionId);
  if (invoice.remainingBalanceAmount <= 0) {
    // Queue Starlink top-up fulfillment once payment is verified
    if (
      invoice.orderCategory === "starlink_topup" &&
      (!invoice.starlinkTopUpStatus ||
        invoice.starlinkTopUpStatus === "awaiting_payment" ||
        invoice.starlinkTopUpStatus === "not_applicable")
    ) {
      invoice.starlinkTopUpStatus = "queued";
    }

    if (sub) {
      if (sub.flaggedForSuspensionInvoiceId === invoice.id) {
        sub.flaggedForSuspensionReview = false;
        sub.flaggedForSuspensionInvoiceId = undefined;
      }
      if (invoice.invoiceKind === "activation") {
        sub.activationFeeStatus = "collected";
      }
      // Activate future monthly billing ONLY after first verified payment
      if (invoice.billingMode === "monthly" && sub.pendingMonthlyActivation) {
        const dhaka = getDhakaDateParts();
        const nextMonth = dhaka.month === 12 ? 1 : dhaka.month + 1;
        const nextYear = dhaka.month === 12 ? dhaka.year + 1 : dhaka.year;
        const nextCycleYm = `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
        sub.status = "Active";
        sub.pendingMonthlyActivation = false;
        sub.activatedAt = sub.activatedAt || nowIso;
        sub.activatedBy = sub.activatedBy || recordedBy;
        sub.firstBillingCycle = nextCycleYm;
        sub.firstEligibleBillingCycle = nextCycleYm;
        sub.firstMonthlyInvoiceDate = getMonthlyCycleDueDateDhaka(nextYear, nextMonth);
        sub.updatedAt = nowIso;
      }
    }
  }

  // Sync DSLink Pay checkout link live balance if balance still remains
  if (invoice.remainingBalanceAmount > 0) {
    const link = callbacks.ensureDSLinkPayCheckoutRequest(
      invoice,
      state.tenPercentConfig
    );
    invoice.dslinkPayToken = link.token;
    invoice.dslinkPayRequestId = link.requestId;
  }

  callbacks.persistStore();

  const templateKey: WhiteEmailTemplateKey =
    invoice.remainingBalanceAmount <= 0
      ? invoice.invoiceKind === "activation"
        ? "activation_receipt"
        : "full_payment_receipt"
      : "partial_payment_receipt";

  await dispatchSubscriberBillingEmailPair({
    state,
    callbacks,
    templateKey,
    uniquenessPrefix: `PAY:${invoice.id}:${paymentEntry.id}`,
    subscriber: sub,
    invoice,
    attachInvoicePdf: true,
  });

  return { invoice, duplicateIgnored: false };
}

/**
 * Applies an admin credit or adjustment to an invoice.
 */
export async function applyCreditToSubscriberInvoice(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  invoiceId: string;
  amount: number;
  reason: string;
  issuedBy: string;
}): Promise<SubscriberBillingInvoice> {
  const { state, callbacks, invoiceId, amount, reason, issuedBy } = params;
  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) {
    throw new Error("Subscriber invoice not found.");
  }
  const cleanAmount = Math.max(0, Number(amount) || 0);
  if (cleanAmount <= 0) {
    throw new Error("Credit amount must be greater than zero.");
  }
  if (!reason || !reason.trim()) {
    throw new Error("Credit adjustment reason is required.");
  }

  const creditEntry: SubscriberAppliedCredit = {
    id: `scred_${crypto.randomBytes(5).toString("hex")}`,
    amount: cleanAmount,
    currency: invoice.currency,
    reason: reason.trim(),
    createdAt: new Date().toISOString(),
    issuedBy,
  };
  invoice.appliedCredits.push(creditEntry);
  recalculateSubscriberInvoiceAmounts(invoice);

  if (invoice.remainingBalanceAmount > 0) {
    const link = callbacks.ensureDSLinkPayCheckoutRequest(
      invoice,
      state.tenPercentConfig
    );
    invoice.dslinkPayToken = link.token;
    invoice.dslinkPayRequestId = link.requestId;
  }

  callbacks.persistStore();
  return invoice;
}

/**
 * Submits customer payment confirmation (e.g. after paying directly in Starlink account or bank transfer).
 * Sets invoice status to `under_review` ("Payment Under Review") and pauses overdue reminders.
 */
export async function submitSubscriberPaymentConfirmation(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  invoiceId: string;
  paymentMethod: "starlink_direct" | "dslink_pay_manual" | "bank_transfer" | "other";
  transactionReference: string;
  amountReported: number;
  notes?: string;
  evidenceUrl?: string;
  submittedByEmail?: string;
}): Promise<{
  invoice: SubscriberBillingInvoice;
  confirmation: SubscriberPaymentConfirmationSubmission;
}> {
  const {
    state,
    callbacks,
    invoiceId,
    paymentMethod,
    transactionReference,
    amountReported,
    notes,
    evidenceUrl,
    submittedByEmail,
  } = params;

  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) {
    throw new Error("Invoice not found.");
  }
  if (!transactionReference || !transactionReference.trim()) {
    throw new Error("Transaction reference or confirmation ID is required.");
  }

  const nowIso = new Date().toISOString();
  const confirmation: SubscriberPaymentConfirmationSubmission = {
    id: `pconf_${crypto.randomBytes(5).toString("hex")}`,
    invoiceId: invoice.id,
    subscriptionId: invoice.subscriptionId,
    submittedAt: nowIso,
    submittedByEmail: submittedByEmail || invoice.customerEmail,
    paymentMethod,
    transactionReference: transactionReference.trim(),
    amountReported:
      Number(amountReported) > 0
        ? Number(amountReported)
        : invoice.remainingBalanceAmount,
    currency: invoice.currency,
    notes: notes?.trim(),
    evidenceUrl: evidenceUrl?.trim(),
    status: "under_review",
  };

  invoice.paymentConfirmations.unshift(confirmation);
  invoice.status = "under_review";
  invoice.updatedAt = nowIso;

  const sub = state.subscribers.find((s) => s.id === invoice.subscriptionId);
  callbacks.persistStore();

  await dispatchSubscriberBillingEmailPair({
    state,
    callbacks,
    templateKey: "payment_confirmation_submitted",
    uniquenessPrefix: `PCONF:${invoice.id}:${confirmation.id}`,
    subscriber: sub,
    invoice,
    extraSummaryRows: [
      {
        label: "Submitted Payment Method",
        value:
          paymentMethod === "starlink_direct"
            ? "Starlink Direct Billing (starlink.com/billing)"
            : paymentMethod,
      },
      {
        label: "Submitted Reference",
        value: confirmation.transactionReference,
        highlight: true,
      },
      {
        label: "Reported Amount",
        value: formatSubscriberMoney(
          confirmation.amountReported,
          invoice.currency
        ),
      },
    ],
    attachInvoicePdf: false,
  });

  return { invoice, confirmation };
}

/**
 * Admin approval or rejection of a submitted payment confirmation.
 * - Approved: applies the verified payment amount and sends official receipt PDF
 * - Rejected: marks confirmation rejected and recalculates invoice status so the currently applicable reminder stage can resume
 */
export async function reviewSubscriberPaymentConfirmation(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  invoiceId: string;
  confirmationId: string;
  decision: "approved" | "rejected";
  approvedAmount?: number;
  rejectionReason?: string;
  adminEmail: string;
}): Promise<SubscriberBillingInvoice> {
  const {
    state,
    callbacks,
    invoiceId,
    confirmationId,
    decision,
    approvedAmount,
    rejectionReason,
    adminEmail,
  } = params;

  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) {
    throw new Error("Invoice not found.");
  }

  const conf = invoice.paymentConfirmations.find((c) => c.id === confirmationId);
  if (!conf) {
    throw new Error("Payment confirmation submission not found.");
  }

  const nowIso = new Date().toISOString();
  conf.status = decision;
  conf.reviewedAt = nowIso;
  conf.reviewedBy = adminEmail;

  if (decision === "approved") {
    const verifyAmt =
      Number(approvedAmount) > 0
        ? Number(approvedAmount)
        : conf.amountReported || invoice.remainingBalanceAmount;

    await applyPaymentToSubscriberInvoice({
      state,
      callbacks,
      invoiceId: invoice.id,
      amount: verifyAmt,
      method:
        conf.paymentMethod === "starlink_direct"
          ? "Starlink Direct Account Payment"
          : conf.paymentMethod,
      transactionReference: conf.transactionReference,
      recordedBy: adminEmail,
      notes: conf.notes,
      eventUniquenessKey: `CONF_APPROVED:${conf.id}`,
    });
  } else {
    conf.rejectionReason =
      rejectionReason?.trim() || "Payment verification could not be confirmed.";
    recalculateSubscriberInvoiceAmounts(invoice);
    callbacks.persistStore();
  }

  return invoice;
}

/**
 * Separate authorized admin action & confirmation to suspend a subscription.
 * Sends the separate service-suspended notification only after admin confirms suspension.
 */
export async function confirmSubscriptionSuspension(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  subscriptionId: string;
  reason: string;
  adminEmail: string;
}): Promise<SubscriberRecord> {
  const { state, callbacks, subscriptionId, reason, adminEmail } = params;
  const sub = state.subscribers.find((s) => s.id === subscriptionId);
  if (!sub) {
    throw new Error("Subscription not found.");
  }

  const nowIso = new Date().toISOString();
  sub.status = "Suspended";
  sub.suspendedAt = nowIso;
  sub.suspendedBy = adminEmail;
  sub.suspensionReason =
    reason?.trim() || "Non-payment after 4-day billing notice schedule";
  sub.flaggedForSuspensionReview = false;
  sub.updatedAt = nowIso;

  const latestOpenInvoice = state.invoices.find(
    (inv) =>
      inv.subscriptionId === sub.id &&
      inv.remainingBalanceAmount > 0 &&
      inv.status !== "paid" &&
      inv.status !== "waived"
  );

  callbacks.persistStore();

  await dispatchSubscriberBillingEmailPair({
    state,
    callbacks,
    templateKey: "service_suspended_confirmed",
    uniquenessPrefix: `SUSPENDED:${sub.id}:${nowIso.slice(0, 10)}`,
    subscriber: sub,
    invoice: latestOpenInvoice,
    extraSummaryRows: [
      {
        label: "Suspension Status",
        value: "Confirmed by Billing Administration",
        highlight: true,
      },
      {
        label: "Reason",
        value: sub.suspensionReason,
      },
    ],
    attachInvoicePdf: Boolean(latestOpenInvoice),
  });

  return sub;
}

/**
 * Computes comprehensive dashboard metrics for Admin -> Billing Dashboard and Payments,
 * available all month (e.g., on the 2nd of the month, shows projected charges for the 29th plus
 * all outstanding balances from earlier invoices), grouped by currency (BDT and USD).
 */
export function computeSubscriberBillingDashboardMetrics(
  state: SubscriberBillingStoreState,
  referenceDateDhaka?: string
): SubscriberBillingDashboardMetrics {
  const refDate = referenceDateDhaka || getDhakaDateParts().dateStr;
  const [yStr, mStr] = refDate.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const targetCycle = `${year}-${String(month).padStart(2, "0")}`;
  const upcomingCycleDueDate = getMonthlyCycleDueDateDhaka(year, month);

  const createEmptyBucket = () => ({
    upcomingMonthlyChargesProjected: 0,
    issuedMonthlyInvoicesAmount: 0,
    outstandingActivationInvoicesAmount: 0,
    overdueAmounts: 0,
    totalOutstandingAmount: 0,
    appliedPaymentsAmount: 0,
    appliedCreditsAmount: 0,
  });

  const byCurrency: SubscriberBillingDashboardMetrics["byCurrency"] = {
    BDT: createEmptyBucket(),
    USD: createEmptyBucket(),
  };

  // Projected upcoming charges for the 29th of the current cycle (subscriptions that are Active and don't have an issued invoice for targetCycle yet)
  for (const sub of state.subscribers) {
    if (sub.status !== "Active") continue;
    if (
      sub.firstEligibleBillingCycle &&
      targetCycle < sub.firstEligibleBillingCycle
    ) {
      continue;
    }
    const alreadyIssuedForCycle = state.invoices.some(
      (inv) =>
        inv.subscriptionId === sub.id &&
        inv.invoiceKind === "monthly" &&
        inv.billingCycle === targetCycle &&
        inv.status !== "cancelled"
    );
    if (!alreadyIssuedForCycle) {
      const fee = getEffectiveMonthlyFeeForCycle(sub, upcomingCycleDueDate);
      byCurrency[sub.currency].upcomingMonthlyChargesProjected += fee;
    }
  }

  let pendingVerificationsCount = 0;

  for (const inv of state.invoices) {
    if (inv.status === "cancelled") continue;
    const bucket = byCurrency[inv.currency] || byCurrency.BDT;

    if (inv.invoiceKind === "monthly") {
      bucket.issuedMonthlyInvoicesAmount += inv.totalAmount;
    }
    if (
      inv.invoiceKind === "activation" &&
      inv.remainingBalanceAmount > 0 &&
      inv.status !== "paid" &&
      inv.status !== "waived"
    ) {
      bucket.outstandingActivationInvoicesAmount += inv.remainingBalanceAmount;
    }

    // Total Outstanding includes ONLY issued unpaid balances (never unissued future projections)
    if (
      inv.remainingBalanceAmount > 0 &&
      inv.status !== "paid" &&
      inv.status !== "waived"
    ) {
      bucket.totalOutstandingAmount += inv.remainingBalanceAmount;
      const daysPastDue = diffDhakaCalendarDays(inv.dueDate, refDate);
      if (daysPastDue >= 1 || inv.status === "overdue") {
        bucket.overdueAmounts += inv.remainingBalanceAmount;
      }
    }

    bucket.appliedPaymentsAmount += inv.paidAmount;
    bucket.appliedCreditsAmount +=
      inv.appliedCreditAmount + inv.discountCreditAmount;

    if (
      inv.status === "under_review" ||
      inv.paymentConfirmations.some((c) => c.status === "under_review")
    ) {
      pendingVerificationsCount += 1;
    }
  }

  const flaggedForSuspensionCount = state.subscribers.filter(
    (s) => s.flaggedForSuspensionReview && s.status === "Active"
  ).length;

  const failedEmailsCount = state.emailJobs.filter(
    (j) => j.status === "failed"
  ).length;

  return {
    referenceDateDhaka: refDate,
    upcomingCycleDueDate,
    byCurrency,
    pendingVerificationsCount,
    flaggedForSuspensionCount,
    failedEmailsCount,
  };
}

/**
 * Helper to create or update a subscriber record with price override history and opening balance audit trail.
 */
export function upsertSubscriberRecord(params: {
  state: SubscriberBillingStoreState;
  callbacks: SubscriberBillingExternalCallbacks;
  payload: Partial<SubscriberRecord> & {
    customerName: string;
    customerEmail: string;
    customerWhatsapp: string;
    starlinkKitNumber: string;
    kitModelId: string;
    kitCategoryId: string;
    packageId: string;
  };
  adminEmail: string;
}): SubscriberRecord {
  const { state, callbacks, payload, adminEmail } = params;
  const nowIso = new Date().toISOString();
  const todayDhaka = getDhakaDateParts().dateStr;

  const kitModel =
    state.kitModels.find((m) => m.id === payload.kitModelId) ||
    state.kitModels[0];
  const kitCategory =
    state.kitCategories.find((c) => c.id === payload.kitCategoryId) ||
    state.kitCategories[0];
  const pkg =
    state.packages.find((p) => p.id === payload.packageId) || state.packages[0];

  // Verify package eligibility for selected category
  if (
    pkg &&
    kitCategory &&
    pkg.eligibleCategoryIds.length > 0 &&
    !pkg.eligibleCategoryIds.includes(kitCategory.id)
  ) {
    throw new Error(
      `Package "${pkg.name}" is not eligible for kit category "${kitCategory.name}".`
    );
  }

  const variant = pkg?.variants.find((v) => v.id === payload.packageVariantId);
  const currency: SubscriberCurrency =
    payload.currency || pkg?.currency || "BDT";
  const defaultMonthlyFee = variant ? variant.monthlyFee : pkg?.monthlyFee || 0;
  const agreedMonthlyFee =
    payload.agreedMonthlyFee !== undefined
      ? Math.max(0, Number(payload.agreedMonthlyFee))
      : defaultMonthlyFee;
  const agreedActivationFee =
    payload.agreedActivationFee !== undefined
      ? Math.max(0, Number(payload.agreedActivationFee))
      : variant?.activationFee ?? pkg?.defaultActivationFee ?? 0;

  const existing = payload.id
    ? state.subscribers.find((s) => s.id === payload.id)
    : undefined;

  const firstCycle =
    payload.firstEligibleBillingCycle ||
    existing?.firstEligibleBillingCycle ||
    todayDhaka.slice(0, 7);
  const [fy, fm] = firstCycle.split("-").map(Number);
  const firstMonthlyInvoiceDate = getMonthlyCycleDueDateDhaka(
    fy || getDhakaDateParts().year,
    fm || getDhakaDateParts().month
  );

  // Normalized customerId by email so a single customer can hold multiple kits & subscriptions
  const normalizedEmail = payload.customerEmail.trim().toLowerCase();
  const matchingCustomerSub = state.subscribers.find(
    (s) => s.customerEmail.trim().toLowerCase() === normalizedEmail
  );
  const customerId =
    payload.customerId ||
    existing?.customerId ||
    matchingCustomerSub?.customerId ||
    `cust_${crypto
      .createHash("sha1")
      .update(normalizedEmail)
      .digest("hex")
      .slice(0, 10)}`;

  if (existing) {
    // Check if monthly fee changed -> record in priceOverrideHistory
    if (
      payload.agreedMonthlyFee !== undefined &&
      Number(payload.agreedMonthlyFee) !== existing.agreedMonthlyFee
    ) {
      const overrideEntry: BillingCycleOverrideEntry = {
        id: `pov_${crypto.randomBytes(4).toString("hex")}`,
        previousMonthlyFee: existing.agreedMonthlyFee,
        newMonthlyFee: agreedMonthlyFee,
        currency,
        effectiveDate:
          (payload as { priceOverrideEffectiveDate?: string })
            .priceOverrideEffectiveDate || todayDhaka,
        reason:
          (payload as { priceOverrideReason?: string }).priceOverrideReason ||
          "Approved subscriber-specific price override",
        approvedBy: adminEmail,
        approvedAt: nowIso,
      };
      existing.priceOverrideHistory.push(overrideEntry);
    }

    existing.customerId = customerId;
    existing.customerName = payload.customerName.trim();
    existing.customerEmail = payload.customerEmail.trim();
    existing.customerWhatsapp = payload.customerWhatsapp.trim();
    existing.starlinkKitNumber = payload.starlinkKitNumber.trim();
    existing.kitModelId = kitModel.id;
    existing.kitModelName = kitModel.name;
    existing.kitCategoryId = kitCategory.id;
    existing.kitCategoryName = kitCategory.name;
    existing.packageId = pkg.id;
    existing.packageName = pkg.name;
    existing.packageVariantId = variant?.id;
    existing.packageVariantLabel = variant?.label;
    existing.dataAllowanceLabel =
      variant?.dataAllowanceLabel || pkg.dataAllowanceLabel;
    existing.currency = currency;
    existing.agreedMonthlyFee = agreedMonthlyFee;
    existing.agreedActivationFee = agreedActivationFee;
    if (payload.activationFeeStatus) {
      existing.activationFeeStatus = payload.activationFeeStatus;
    } else if (agreedActivationFee === 0) {
      existing.activationFeeStatus = "waived";
    }
    if (payload.priceConfirmed !== undefined) {
      existing.priceConfirmed = Boolean(payload.priceConfirmed);
      if (existing.priceConfirmed && !existing.priceConfirmedAt) {
        existing.priceConfirmedAt = nowIso;
        existing.priceConfirmedBy = adminEmail;
      }
    }
    if (payload.actualServiceStartDate) {
      existing.actualServiceStartDate = payload.actualServiceStartDate;
    }
    existing.firstEligibleBillingCycle = firstCycle;
    existing.firstMonthlyInvoiceDate = firstMonthlyInvoiceDate;
    if (payload.status && payload.status !== "Active") {
      existing.status = payload.status;
    }
    if (payload.prorationPolicy) {
      existing.prorationPolicy = payload.prorationPolicy;
    }
    if (payload.isExistingSubscriberNoHistory !== undefined) {
      existing.isExistingSubscriberNoHistory = Boolean(
        payload.isExistingSubscriberNoHistory
      );
    }
    if (payload.eligibleForStarlinkDirectPay !== undefined) {
      existing.eligibleForStarlinkDirectPay = Boolean(
        payload.eligibleForStarlinkDirectPay
      );
    }
    if (payload.openingBalance !== undefined) {
      existing.openingBalance = Number(payload.openingBalance) || 0;
    }
    if (payload.openingBalanceReason !== undefined) {
      existing.openingBalanceReason = payload.openingBalanceReason;
    }
    if (payload.privateStaffNotes !== undefined) {
      existing.privateStaffNotes = payload.privateStaffNotes;
    }
    existing.updatedAt = nowIso;

    callbacks.persistStore();
    return existing;
  }

  const priceOverrideHistory: BillingCycleOverrideEntry[] = [];
  if (agreedMonthlyFee !== defaultMonthlyFee) {
    priceOverrideHistory.push({
      id: `pov_${crypto.randomBytes(4).toString("hex")}`,
      previousMonthlyFee: defaultMonthlyFee,
      newMonthlyFee: agreedMonthlyFee,
      currency,
      effectiveDate: payload.actualServiceStartDate || todayDhaka,
      reason:
        (payload as { priceOverrideReason?: string }).priceOverrideReason ||
        "Initial subscriber-specific agreed price override",
      approvedBy: adminEmail,
      approvedAt: nowIso,
    });
  }

  const openingBalance = Number(payload.openingBalance) || 0;
  const balanceAdjustments: SubscriberBalanceAdjustment[] = [];
  if (openingBalance !== 0) {
    balanceAdjustments.push({
      id: `adj_${crypto.randomBytes(4).toString("hex")}`,
      amount: openingBalance,
      currency,
      type: "opening_balance",
      reason:
        payload.openingBalanceReason || "Initial opening balance recorded",
      createdAt: nowIso,
      createdBy: adminEmail,
    });
  }

  const newSub: SubscriberRecord = {
    id: `sub_${crypto.randomBytes(6).toString("hex")}`,
    customerId,
    customerName: payload.customerName.trim(),
    customerEmail: payload.customerEmail.trim(),
    customerWhatsapp: payload.customerWhatsapp.trim(),
    starlinkKitNumber: payload.starlinkKitNumber.trim(),
    kitModelId: kitModel.id,
    kitModelName: kitModel.name,
    kitCategoryId: kitCategory.id,
    kitCategoryName: kitCategory.name,
    packageId: pkg.id,
    packageName: pkg.name,
    packageVariantId: variant?.id,
    packageVariantLabel: variant?.label,
    dataAllowanceLabel: variant?.dataAllowanceLabel || pkg.dataAllowanceLabel,
    currency,
    agreedMonthlyFee,
    agreedActivationFee,
    activationFeeStatus:
      agreedActivationFee === 0
        ? "waived"
        : payload.activationFeeStatus || "unpaid",
    priceConfirmed: Boolean(payload.priceConfirmed),
    priceConfirmedAt: payload.priceConfirmed ? nowIso : undefined,
    priceConfirmedBy: payload.priceConfirmed ? adminEmail : undefined,
    priceOverrideHistory,
    actualServiceStartDate: payload.actualServiceStartDate || todayDhaka,
    firstEligibleBillingCycle: firstCycle,
    firstMonthlyInvoiceDate,
    status:
      payload.status && payload.status !== "Active" ? payload.status : "Draft",
    isExistingSubscriberNoHistory: Boolean(
      payload.isExistingSubscriberNoHistory
    ),
    prorationPolicy: payload.prorationPolicy || "none",
    openingBalance,
    openingBalanceReason: payload.openingBalanceReason || "",
    balanceAdjustments,
    privateStaffNotes: payload.privateStaffNotes || "",
    activationCount: 0,
    flaggedForSuspensionReview: false,
    eligibleForStarlinkDirectPay:
      payload.eligibleForStarlinkDirectPay !== undefined
        ? Boolean(payload.eligibleForStarlinkDirectPay)
        : true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.subscribers.unshift(newSub);
  callbacks.persistStore();
  return newSub;
}
