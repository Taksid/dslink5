/**
 * Professional White Transactional Email Templates for DevSpark Link (DEV SPARK SOFT LIMITED).
 *
 * - Brand: DevSpark Link
 * - Legal business name: DEV SPARK SOFT LIMITED
 * - Resend sender: DevSpark Link <sales@devsparksoft.com.bd>
 * - Internal billing inbox: taksidwalid150@gmail.com
 * - White background, DevSpark Link logo in header, restrained brand accent (#0284c7),
 *   readable typography, generous spacing, compact invoice summary, Gmail & Outlook
 *   compatible table layout, mobile-stacked payment buttons, and plain-text version.
 * - Customer emails never include privateStaffNotes or internal admin notes.
 */

export const BILLING_BRAND_NAME = "DevSpark Link";
export const BILLING_LEGAL_NAME = "DEV SPARK SOFT LIMITED";
export const BILLING_DEFAULT_CURRENCY = "BDT";
export const BILLING_TIMEZONE = "Asia/Dhaka";
export const BILLING_SENDER_EMAIL = "DevSpark Link <sales@devsparksoft.com.bd>";
export const BILLING_INTERNAL_INBOX = "taksidwalid150@gmail.com";
export const BILLING_REPLY_TO_EMAIL = "sales@devsparksoft.com.bd";
export const BILLING_SUPPORT_WHATSAPP = "+880 1326-370218";
export const BILLING_STARLINK_DIRECT_URL = "https://www.starlink.com/billing";

export type WhiteEmailTemplateKind =
  | "subscription_activated"
  | "activation_invoice"
  | "activation_receipt"
  | "monthly_invoice_day1"
  | "overdue_reminder_day2"
  | "suspension_alert_day3"
  | "final_suspension_warning_day4"
  | "service_suspended_confirmed"
  | "payment_confirmation_submitted"
  | "partial_payment_receipt"
  | "full_payment_receipt"
  | "order_confirmation_pending_invoice"
  | "topup_pending_invoice"
  | "support_ticket_opened"
  | "support_ticket_reply";

export type WhiteEmailTemplateKey = WhiteEmailTemplateKind;

export interface WhiteEmailSummaryRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface TenPercentEmailSummary {
  enabled: boolean;
  mode: "inactive" | "surcharge" | "discount" | "partial_10_percent_now";
  originalBalanceFormatted: string;
  tenPercentAdjustmentFormatted: string;
  amountPayableNowFormatted: string;
  remainingAfterPaymentFormatted: string;
  explanationEn: string;
  explanationBn?: string;
}

export interface WhiteEmailTemplateInput {
  kind: WhiteEmailTemplateKind;
  recipientRole: "customer" | "admin";
  language?: "en" | "bn" | "bilingual";
  appOrigin?: string;
  customerName: string;
  customerEmail?: string;
  customerWhatsapp?: string;
  invoiceNumber?: string;
  invoiceTitle?: string;
  kitNumber?: string;
  kitModel?: string;
  kitCategory?: string;
  packageName?: string;
  packageVariant?: string;
  billingPeriod?: string;
  issueDate?: string;
  dueDate?: string;
  currency?: string;
  amountDueFormatted?: string;
  originalAmountFormatted?: string;
  paidAmountFormatted?: string;
  remainingBalanceFormatted?: string;
  activationFeeStatus?: "unpaid" | "paid" | "waived";
  activationFeeFormatted?: string;
  firstMonthlyInvoiceDate?: string;
  paymentReference?: string;
  paymentMethodLabel?: string;
  paidDateFormatted?: string;
  dslinkPayUrl?: string;
  viewInvoiceUrl?: string;
  billingPolicyUrl?: string;
  eligibleForStarlinkDirectPay?: boolean;
  tenPercentRule?: TenPercentEmailSummary;
  priorUnpaidInvoices?: Array<{
    invoiceNumber: string;
    kindLabel: string;
    dueDate: string;
    balanceFormatted: string;
  }>;
  summaryRows?: Array<{
    label: string;
    value: string;
    highlight?: boolean;
  }>;
  customBodyTextEn?: string;
  customBodyTextBn?: string;
  /** Internal note shown ONLY when recipientRole === 'admin'; never included in customer emails */
  adminInternalSummary?: string;
  ticketId?: string;
  ticketSubject?: string;
  ticketMessage?: string;
  ticketReplyMessage?: string;
  orderNumber?: string;
  /** Compatibility fields accepted from subscriberBillingEngine */
  templateKey?: WhiteEmailTemplateKind;
  subject?: string;
  heading?: string;
  leadText?: string;
  statusBadgeLabel?: string;
  statusBadgeTone?: "neutral" | "success" | "warning" | "danger" | "info";
  amountDueDisplay?: string;
  dueDateDisplay?: string;
  bodyParagraphs?: string[];
  starlinkBillingUrl?: string;
  showStarlinkButton?: boolean;
  tenPercentBlock?: {
    originalBalanceDisplay: string;
    adjustmentLabel: string;
    adjustmentAmountDisplay: string;
    payableNowDisplay: string;
    remainingAfterPaymentDisplay: string;
  };
}

export interface RenderedWhiteEmail {
  subject: string;
  preheader: string;
  html: string;
  text: string;
  replyTo: string;
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function resolveConfiguredPublicOrigin(overrideOrigin?: string): string {
  const candidates = [
    overrideOrigin,
    process.env.PUBLIC_APP_URL,
    process.env.APP_URL,
    "https://devsparksoft.com.bd",
  ];
  for (const candidate of candidates) {
    const clean = String(candidate || "").trim().replace(/\/+$/, "");
    if (!clean) continue;
    // Never emit localhost / loopback / http-only dev links in transactional emails
    if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(clean)) {
      continue;
    }
    if (/^https:\/\//i.test(clean)) {
      return clean;
    }
  }
  return "https://devsparksoft.com.bd";
}

export function buildWhiteEmailTemplate(
  rawInput: Partial<WhiteEmailTemplateInput> & { customerName: string }
): RenderedWhiteEmail {
  const resolvedKind: WhiteEmailTemplateKind =
    rawInput.kind || rawInput.templateKey || "monthly_invoice_day1";
  const input: WhiteEmailTemplateInput = {
    ...rawInput,
    kind: resolvedKind,
    recipientRole: rawInput.recipientRole || "customer",
    amountDueFormatted: rawInput.amountDueFormatted || rawInput.amountDueDisplay,
    dueDate: rawInput.dueDate || rawInput.dueDateDisplay,
    eligibleForStarlinkDirectPay:
      rawInput.eligibleForStarlinkDirectPay ?? rawInput.showStarlinkButton,
  };

  const origin = resolveConfiguredPublicOrigin(input.appOrigin);
  const logoUrl = `${origin}/assets/brand/dslink-mark.png?v=20261129`;
  const policyUrl = input.billingPolicyUrl || `${origin}/billing-policy`;
  const replyTo = String(process.env.SUPPORT_EMAIL || process.env.SENDER_EMAIL || BILLING_REPLY_TO_EMAIL).trim();
  const isAdmin = input.recipientRole === "admin";
  const lang = input.language || "bilingual";
  const includeBn = lang === "bn" || lang === "bilingual";

  const invNo = input.invoiceNumber || "N/A";
  const amountDue = input.amountDueFormatted || input.remainingBalanceFormatted || "BDT 0";
  const dueDate = input.dueDate || "29th of the month";
  const custName = input.customerName || "Valued Subscriber";

  let subject = "";
  let preheader = "";
  let statusKicker = "DEVSPARK LINK · SUBSCRIBER BILLING";
  let headingEn = "";
  let headingBn = "";
  let bodyLeadEn = "";
  let bodyLeadBn = "";
  let statusBadgeText = "";
  let statusBadgeBg = "#e0f2fe";
  let statusBadgeColor = "#0369a1";
  let showPayButtons = false;

  switch (input.kind) {
    case "subscription_activated": {
      const waived = input.activationFeeStatus === "waived";
      subject = `Subscription activated · DevSpark Link (${input.kitNumber || input.packageName || "Starlink"})`;
      preheader = waived
        ? `Your DevSpark Link subscription is active. Activation fee waived.`
        : `Your DevSpark Link subscription is active. Review your activation and monthly billing details.`;
      statusKicker = "DEVSPARK LINK · SUBSCRIPTION ACTIVATION";
      headingEn = "Your Subscription Is Active";
      headingBn = "আপনার সাবস্ক্রিপশন সক্রিয় করা হয়েছে";
      bodyLeadEn = waived
        ? `Your DevSpark Link Starlink subscription for ${input.packageName || "your package"} is now active. Activation fee waived. Your recurring monthly invoice is issued and due on the 29th of each month (first monthly invoice date: ${input.firstMonthlyInvoiceDate || dueDate}).`
        : `Your DevSpark Link Starlink subscription for ${input.packageName || "your package"} is now active. Your one-time activation charge (${input.activationFeeFormatted || amountDue}) is billed separately from your recurring monthly subscription fee (first monthly invoice date: ${input.firstMonthlyInvoiceDate || dueDate}).`;
      bodyLeadBn = waived
        ? `আপনার DevSpark Link সাবস্ক্রিপশন সক্রিয় হয়েছে। অ্যাক্টিভেশন ফি মওকুফ করা হয়েছে (Activation fee waived)। প্রতি মাসের ২৯ তারিখে মাসিক ইনভয়েস ইস্যু ও পরিশোধযোগ্য হবে।`
        : `আপনার DevSpark Link সাবস্ক্রিপশন সক্রিয় হয়েছে। এককালীন অ্যাক্টিভেশন চার্জ (${input.activationFeeFormatted || amountDue}) এবং মাসিক সাবস্ক্রিপশন ফি আলাদাভাবে হিসাব করা হয়।`;
      statusBadgeText = waived ? "ACTIVE · ACTIVATION FEE WAIVED" : "SUBSCRIPTION ACTIVE";
      statusBadgeBg = "#dcfce7";
      statusBadgeColor = "#15803d";
      showPayButtons = input.activationFeeStatus === "unpaid" && Boolean(input.dslinkPayUrl);
      break;
    }

    case "activation_invoice": {
      subject = `One-time Activation Charge · DevSpark Link invoice ${invNo}`;
      preheader = `Your one-time activation invoice ${invNo} for ${amountDue} is ready for payment.`;
      statusKicker = "DEVSPARK LINK · ACTIVATION INVOICE";
      headingEn = `Activation Invoice ${invNo}`;
      headingBn = `এককালীন অ্যাক্টিভেশন ইনভয়েস (${invNo})`;
      bodyLeadEn = `Your one-time activation invoice ${invNo} has been issued. Please pay ${amountDue} by ${dueDate} using DSLink Pay.`;
      bodyLeadBn = `আপনার এককালীন অ্যাক্টিভেশন চার্জের ইনভয়েস (${invNo}) তৈরি হয়েছে। অনুগ্রহ করে ${dueDate}-এর মধ্যে ${amountDue} পরিশোধ করুন।`;
      statusBadgeText = "ONE-TIME ACTIVATION CHARGE · UNPAID";
      statusBadgeBg = "#fef3c7";
      statusBadgeColor = "#b45309";
      showPayButtons = Boolean(input.dslinkPayUrl);
      break;
    }

    case "activation_receipt": {
      const waived = input.activationFeeStatus === "waived";
      subject = waived
        ? `Activation confirmation (Activation fee waived) · DevSpark Link ${invNo}`
        : `Activation payment receipt · DevSpark Link invoice ${invNo}`;
      preheader = waived
        ? `Activation fee waived for your DevSpark Link subscription.`
        : `We have received your one-time activation payment for invoice ${invNo}.`;
      statusKicker = "DEVSPARK LINK · ACTIVATION RECEIPT";
      headingEn = waived ? "Activation Confirmed — Activation Fee Waived" : `Activation Payment Receipt · ${invNo}`;
      headingBn = waived ? "অ্যাক্টিভেশন নিশ্চিতকরণ — অ্যাক্টিভেশন ফি মওকুফ" : `অ্যাক্টিভেশন পেমেন্ট রিসিপ্ট · ${invNo}`;
      bodyLeadEn = waived
        ? `Your subscription activation is confirmed. Activation fee waived. No activation balance is due.`
        : `Thank you. Your one-time activation charge of ${input.paidAmountFormatted || amountDue} for invoice ${invNo} has been verified and recorded.`;
      bodyLeadBn = waived
        ? `আপনার সাবস্ক্রিপশন অ্যাক্টিভেশন নিশ্চিত করা হয়েছে। অ্যাক্টিভেশন ফি মওকুফ করা হয়েছে।`
        : `ধন্যবাদ। আপনার এককালীন অ্যাক্টিভেশন চার্জ (${input.paidAmountFormatted || amountDue}) যাচাই ও রেকর্ড করা হয়েছে।`;
      statusBadgeText = waived ? "ACTIVATION FEE WAIVED" : "PAID · ACTIVATION RECEIPT";
      statusBadgeBg = "#dcfce7";
      statusBadgeColor = "#15803d";
      showPayButtons = false;
      break;
    }

    case "monthly_invoice_day1": {
      subject = `Payment requested · DevSpark Link invoice ${invNo}`;
      preheader = `Your monthly subscription invoice is ready. Please pay ${amountDue} by ${dueDate}.`;
      statusKicker = "DEVSPARK LINK · MONTHLY SUBSCRIPTION INVOICE";
      headingEn = `Monthly Subscription Invoice ${invNo}`;
      headingBn = `মাসিক সাবস্ক্রিপশন ইনভয়েস (${invNo})`;
      bodyLeadEn = `Your monthly subscription invoice is ready. Please pay ${amountDue} by ${dueDate}.`;
      bodyLeadBn = `আপনার মাসিক সাবস্ক্রিপশন ইনভয়েস প্রস্তুত। অনুগ্রহ করে ${dueDate}-এর মধ্যে ${amountDue} পরিশোধ করুন।`;
      statusBadgeText = "PAYMENT REQUESTED · DUE ON 29TH";
      statusBadgeBg = "#e0f2fe";
      statusBadgeColor = "#0369a1";
      showPayButtons = true;
      break;
    }

    case "overdue_reminder_day2": {
      subject = `Payment overdue · Invoice ${invNo}`;
      preheader = `Invoice ${invNo} was due on ${dueDate}. Your remaining balance is ${amountDue}.`;
      statusKicker = "DEVSPARK LINK · OVERDUE PAYMENT REMINDER";
      headingEn = `Payment Overdue — Invoice ${invNo}`;
      headingBn = `পেমেন্ট বকেয়া রয়েছে — ইনভয়েস ${invNo}`;
      bodyLeadEn = `Invoice ${invNo} was due on ${dueDate}. Your remaining balance is ${amountDue}.`;
      bodyLeadBn = `ইনভয়েস ${invNo}-এর পরিশোধের শেষ তারিখ ছিল ${dueDate}। আপনার বর্তমান বকেয়া ব্যালেন্স ${amountDue}।`;
      statusBadgeText = "OVERDUE REMINDER · DAY 2";
      statusBadgeBg = "#fef3c7";
      statusBadgeColor = "#b45309";
      showPayButtons = true;
      break;
    }

    case "suspension_alert_day3": {
      subject = `Service suspension alert · Invoice ${invNo}`;
      preheader = `Your payment is overdue. Please pay ${amountDue} to avoid possible service suspension.`;
      statusKicker = "DEVSPARK LINK · SERVICE SUSPENSION ALERT";
      headingEn = `Service Suspension Alert — Invoice ${invNo}`;
      headingBn = `সার্ভিস স্থগিতকরণ সতর্কবার্তা — ইনভয়েস ${invNo}`;
      bodyLeadEn = `Your payment is overdue. Please pay ${amountDue} to avoid possible service suspension.`;
      bodyLeadBn = `আপনার পেমেন্ট বকেয়া রয়েছে। সম্ভাব্য সার্ভিস স্থগিতকরণ এড়াতে অনুগ্রহ করে ${amountDue} পরিশোধ করুন।`;
      statusBadgeText = "SUSPENSION ALERT · DAY 3";
      statusBadgeBg = "#ffedd5";
      statusBadgeColor = "#c2410c";
      showPayButtons = true;
      break;
    }

    case "final_suspension_warning_day4": {
      subject = `Final notice: Service may be suspended soon · ${invNo}`;
      preheader = `This is your final payment reminder. Your service may be suspended soon if the outstanding balance of ${amountDue} remains unpaid.`;
      statusKicker = "DEVSPARK LINK · FINAL SUSPENSION WARNING";
      headingEn = `Final Notice: Service May Be Suspended Soon (${invNo})`;
      headingBn = `চূড়ান্ত নোটিশ: বকেয়া পরিশোধ না হলে সার্ভিস স্থগিত হতে পারে (${invNo})`;
      bodyLeadEn = `This is your final payment reminder. Your service may be suspended soon if the outstanding balance of ${amountDue} remains unpaid.`;
      bodyLeadBn = `এটি আপনার চূড়ান্ত পেমেন্ট রিমাইন্ডার। বকেয়া ${amountDue} অপরিশোধিত থাকলে আপনার সার্ভিস শীঘ্রই স্থগিত হতে পারে।`;
      statusBadgeText = "FINAL NOTICE · DAY 4";
      statusBadgeBg = "#fee2e2";
      statusBadgeColor = "#b91c1c";
      showPayButtons = true;
      break;
    }

    case "service_suspended_confirmed": {
      subject = `Service suspended · DevSpark Link subscription (${invNo})`;
      preheader = `Your DevSpark Link subscription has been suspended due to an unpaid balance of ${amountDue}.`;
      statusKicker = "DEVSPARK LINK · SERVICE SUSPENDED";
      headingEn = `Service Suspended — Invoice ${invNo}`;
      headingBn = `সার্ভিস স্থগিত করা হয়েছে — ইনভয়েস ${invNo}`;
      bodyLeadEn = `Your DevSpark Link subscription for kit ${input.kitNumber || "N/A"} has been suspended following review of the overdue balance (${amountDue}) on invoice ${invNo}. To request reconnection, please settle the outstanding balance via DSLink Pay or submit your Starlink payment confirmation.`;
      bodyLeadBn = `বকেয়া ব্যালেন্স (${amountDue}) অপরিশোধিত থাকায় আপনার স্টারলিংক সাবস্ক্রিপশন স্থগিত করা হয়েছে। পুনরায় সংযোগ চালু করতে অনুগ্রহ করে বকেয়া পরিশোধ করুন।`;
      statusBadgeText = "SERVICE SUSPENDED";
      statusBadgeBg = "#fee2e2";
      statusBadgeColor = "#b91c1c";
      showPayButtons = true;
      break;
    }

    case "payment_confirmation_submitted": {
      subject = `Payment confirmation received (Under Review) · Invoice ${invNo}`;
      preheader = `We received your payment reference ${input.paymentReference || ""} for invoice ${invNo}. Verification is in progress.`;
      statusKicker = "DEVSPARK LINK · PAYMENT UNDER REVIEW";
      headingEn = `Payment Confirmation Submitted — Invoice ${invNo}`;
      headingBn = `পেমেন্ট কনফার্মেশন জমা হয়েছে (যাচাই চলছে) — ইনভয়েস ${invNo}`;
      bodyLeadEn = `We received your payment confirmation (Reference: ${input.paymentReference || "Submitted"}) for invoice ${invNo}. Your status is recorded as Payment Under Review, and automated overdue reminders are paused while our billing team verifies your submission.`;
      bodyLeadBn = `ইনভয়েস ${invNo}-এর জন্য আপনার পেমেন্ট রেফারেন্স (${input.paymentReference || "Submitted"}) পাওয়া গেছে। আমাদের বিলিং টিম এটি যাচাই করছে (Payment Under Review)।`;
      statusBadgeText = "PAYMENT UNDER REVIEW";
      statusBadgeBg = "#e0f2fe";
      statusBadgeColor = "#0369a1";
      showPayButtons = false;
      break;
    }

    case "partial_payment_receipt": {
      subject = `Partial payment receipt · DevSpark Link invoice ${invNo}`;
      preheader = `We verified your payment of ${input.paidAmountFormatted || amountDue}. Remaining balance on ${invNo} is ${input.remainingBalanceFormatted || amountDue}.`;
      statusKicker = "DEVSPARK LINK · PARTIAL PAYMENT RECEIPT";
      headingEn = `Partial Payment Receipt — Invoice ${invNo}`;
      headingBn = `আংশিক পেমেন্ট রিসিপ্ট — ইনভয়েস ${invNo}`;
      bodyLeadEn = `We have verified and applied your payment of ${input.paidAmountFormatted || "N/A"} to invoice ${invNo}. Your remaining open balance on this invoice is ${input.remainingBalanceFormatted || amountDue}.`;
      bodyLeadBn = `ইনভয়েস ${invNo}-এ আপনার ${input.paidAmountFormatted || "N/A"} পেমেন্ট যাচাই ও জমা করা হয়েছে। অবশিষ্ট বকেয়া ব্যালেন্স ${input.remainingBalanceFormatted || amountDue}।`;
      statusBadgeText = "PARTIALLY PAID · RECEIPT";
      statusBadgeBg = "#fef3c7";
      statusBadgeColor = "#b45309";
      showPayButtons = true;
      break;
    }

    case "full_payment_receipt": {
      subject = `Payment receipt · DevSpark Link invoice ${invNo} (Paid in Full)`;
      preheader = `Thank you! Invoice ${invNo} is paid in full. Your official PDF payment receipt is attached.`;
      statusKicker = "DEVSPARK LINK · OFFICIAL PAYMENT RECEIPT";
      headingEn = `Payment Receipt — Invoice ${invNo} Paid in Full`;
      headingBn = `পেমেন্ট রিসিপ্ট — ইনভয়েস ${invNo} সম্পূর্ণ পরিশোধিত`;
      bodyLeadEn = `Thank you for your payment. We have verified ${input.paidAmountFormatted || amountDue} for invoice ${invNo}. Your remaining balance is zero and all payment reminders for this billing cycle have stopped.`;
      bodyLeadBn = `ধন্যবাদ! ইনভয়েস ${invNo}-এর জন্য আপনার পেমেন্ট (${input.paidAmountFormatted || amountDue}) যাচাই করা হয়েছে। আপনার বর্তমান বকেয়া শূন্য এবং এই বিলিং সাইকেলের রিমাইন্ডার বন্ধ করা হয়েছে।`;
      statusBadgeText = "PAID IN FULL · OFFICIAL RECEIPT";
      statusBadgeBg = "#dcfce7";
      statusBadgeColor = "#15803d";
      showPayButtons = false;
      break;
    }

    case "order_confirmation_pending_invoice": {
      const refLabel = input.orderNumber || invNo;
      subject = `Order & Invoice ${invNo} · DevSpark Link (#${refLabel})`;
      preheader = `Your DevSpark Link invoice ${invNo} for order #${refLabel} is attached.`;
      statusKicker = "DEVSPARK LINK · ORDER & INVOICE SUMMARY";
      headingEn = `Official Invoice ${invNo} — Reference #${refLabel}`;
      headingBn = `অফিশিয়াল ইনভয়েস ${invNo} — অর্ডার রেফারেন্স #${refLabel}`;
      bodyLeadEn =
        input.customBodyTextEn ||
        `Thank you for choosing DevSpark Link. Please find your official A4 PDF invoice ${invNo} attached for reference #${refLabel}.`;
      bodyLeadBn =
        input.customBodyTextBn ||
        `DevSpark Link বেছে নেওয়ার জন্য ধন্যবাদ। আপনার অর্ডার #${refLabel}-এর অফিশিয়াল A4 PDF ইনভয়েস (${invNo}) এই ইমেইলের সাথে সংযুক্ত রয়েছে।`;
      statusBadgeText = input.invoiceTitle || "OFFICIAL INVOICE";
      statusBadgeBg = "#e0f2fe";
      statusBadgeColor = "#0369a1";
      showPayButtons = Boolean(input.dslinkPayUrl);
      break;
    }

    case "topup_pending_invoice": {
      subject = `Pending Payment · Starlink Top-Up Invoice ${invNo} (${amountDue})`;
      preheader = `Your Starlink Top-Up invoice ${invNo} for ${amountDue} is ready. Pay with DSLink Pay to queue your top-up.`;
      statusKicker = "DEVSPARK LINK · STARLINK TOP-UP INVOICE";
      headingEn = `Starlink Top-Up Invoice ${invNo} — Pending Payment`;
      headingBn = `Starlink টপ-আপ ইনভয়েস ${invNo} — পেমেন্ট অপেক্ষমাণ`;
      bodyLeadEn =
        input.customBodyTextEn ||
        `Your Starlink Top-Up order (${invNo}) has been created with your exact payable total of ${amountDue}. Complete payment via DSLink Pay using bKash, Nagad, Upay, Rocket, Bank Transfer, or Card (when enabled). Your Starlink top-up will enter our fulfillment queue as soon as payment is verified.`;
      bodyLeadBn =
        input.customBodyTextBn ||
        `আপনার Starlink টপ-আপ ইনভয়েস (${invNo}) তৈরি হয়েছে। প্রদেয় পরিমাণ ${amountDue}। বিকাশ, নগদ, উপায়, রকেট বা ব্যাংক ট্রান্সফার দিয়ে DSLink Pay-এর মাধ্যমে পেমেন্ট সম্পন্ন করুন। পেমেন্ট যাচাই হওয়ার পর আপনার টপ-আপ প্রসেসিং কিউতে যুক্ত হবে।`;
      statusBadgeText = "PENDING PAYMENT · TOP-UP";
      statusBadgeBg = "#fef3c7";
      statusBadgeColor = "#b45309";
      showPayButtons = Boolean(input.dslinkPayUrl);
      break;
    }

    case "support_ticket_opened": {
      const tId = input.ticketId || "TCK";
      subject = `Support ticket opened · #${tId} — ${input.ticketSubject || "DevSpark Link Support"}`;
      preheader = `We received your support request #${tId}. Our engineering and billing team will reply shortly.`;
      statusKicker = "DEVSPARK LINK · CUSTOMER SUPPORT";
      headingEn = `Support Ticket #${tId} Opened`;
      headingBn = `সাপোর্ট টিকিট #${tId} খোলা হয়েছে`;
      bodyLeadEn = `We have received your support request regarding "${input.ticketSubject || "Support Inquiry"}". Our team will review and respond shortly.`;
      bodyLeadBn = `আপনার সাপোর্ট অনুরোধ ("${input.ticketSubject || "Support"}") আমরা পেয়েছি। আমাদের টিম শীঘ্রই উত্তর প্রদান করবে।`;
      statusBadgeText = "TICKET OPEN";
      statusBadgeBg = "#e0f2fe";
      statusBadgeColor = "#0369a1";
      showPayButtons = false;
      break;
    }

    case "support_ticket_reply": {
      const tId = input.ticketId || "TCK";
      subject = `Update on support ticket #${tId} — ${input.ticketSubject || "DevSpark Link Support"}`;
      preheader = `DevSpark Link Support replied to your ticket #${tId}.`;
      statusKicker = "DEVSPARK LINK · SUPPORT TICKET REPLY";
      headingEn = `Reply on Support Ticket #${tId}`;
      headingBn = `সাপোর্ট টিকিট #${tId}-এর উত্তর`;
      bodyLeadEn = input.ticketReplyMessage || `Our support team has posted an update on your ticket #${tId}.`;
      bodyLeadBn = `আপনার সাপোর্ট টিকিট #${tId}-এ আমাদের সাপোর্ট টিম উত্তর প্রদান করেছে।`;
      statusBadgeText = "SUPPORT REPLY";
      statusBadgeBg = "#dcfce7";
      statusBadgeColor = "#15803d";
      showPayButtons = false;
      break;
    }
  }

  // Respect explicit caller overrides (from subscriberBillingEngine)
  if (input.subject) subject = input.subject;
  if (input.heading) headingEn = input.heading;
  if (input.leadText) bodyLeadEn = input.leadText;
  if (input.statusBadgeLabel) statusBadgeText = input.statusBadgeLabel;
  if (input.bodyParagraphs && input.bodyParagraphs.length > 0 && !bodyLeadEn) {
    bodyLeadEn = input.bodyParagraphs.join(" ");
  }

  if (isAdmin) {
    subject = `[INTERNAL BILLING COPY] ${subject}`;
  }

  // Build compact summary table rows
  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [];
  if (input.summaryRows && input.summaryRows.length > 0) {
    rows.push(...input.summaryRows);
  } else {
    rows.push({ label: "Customer Name", value: custName });
    if (input.customerWhatsapp) {
      rows.push({ label: "WhatsApp", value: input.customerWhatsapp });
    }
    if (input.invoiceNumber) {
      rows.push({ label: "Invoice Number", value: input.invoiceNumber, highlight: true });
    }
    if (input.kitNumber) {
      const kitDetail = [input.kitNumber, input.kitModel, input.kitCategory].filter(Boolean).join(" · ");
      rows.push({ label: "Starlink Kit", value: kitDetail });
    }
    if (input.packageName) {
      const pkgDetail = [input.packageName, input.packageVariant].filter(Boolean).join(" — ");
      rows.push({ label: "Package", value: pkgDetail });
    }
    if (input.billingPeriod) {
      rows.push({ label: "Billing Period", value: input.billingPeriod });
    }
    if (input.issueDate) {
      rows.push({ label: "Issue Date", value: input.issueDate });
    }
    if (input.dueDate) {
      rows.push({ label: "Due Date (Asia/Dhaka)", value: input.dueDate, highlight: true });
    }
    if (input.originalAmountFormatted) {
      rows.push({ label: "Invoice Total", value: input.originalAmountFormatted });
    }
    if (input.paidAmountFormatted) {
      rows.push({ label: "Verified Paid", value: input.paidAmountFormatted });
    }
    if (input.amountDueFormatted || input.remainingBalanceFormatted) {
      rows.push({
        label: "Current Invoice Balance Due",
        value: input.amountDueFormatted || input.remainingBalanceFormatted || "BDT 0",
        highlight: true,
      });
    }
    if (input.paymentReference) {
      rows.push({
        label: "Payment Reference",
        value: `${input.paymentReference}${input.paymentMethodLabel ? ` (${input.paymentMethodLabel})` : ""}`,
      });
    }
    if (input.paidDateFormatted) {
      rows.push({ label: "Paid Date", value: input.paidDateFormatted });
    }
  }

  // Only include admin internal summary on the internal copy — NEVER on customer emails
  if (isAdmin && input.adminInternalSummary) {
    rows.push({
      label: "Internal Billing Note (Admin Copy Only)",
      value: input.adminInternalSummary,
      highlight: true,
    });
  }

  const rowsHtml = rows
    .map(
      (r) => `
        <tr>
          <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; width: 42%; vertical-align: top;">
            ${escapeHtml(r.label)}
          </td>
          <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: ${
            r.highlight ? "#0f172a" : "#1e293b"
          }; font-weight: ${r.highlight ? "700" : "500"}; font-size: 13px; vertical-align: top; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace;">
            ${escapeHtml(r.value)}
          </td>
        </tr>`
    )
    .join("");

  // 10% DSLink Pay Rule Block (when enabled)
  const tenRule = input.tenPercentRule;
  const tenRuleHtml =
    tenRule && tenRule.enabled && tenRule.mode !== "inactive"
      ? `
      <div style="margin-top: 18px; padding: 14px 16px; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px;">
        <div style="font-size: 12px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
          DSLink Pay 10% Rule Applied (${escapeHtml(
            tenRule.mode === "surcharge"
              ? "10% Payment Surcharge"
              : tenRule.mode === "discount"
              ? "10% Payment Discount"
              : "Pay 10% Now Partial Payment"
          )})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size: 13px; color: #334155;">
          <tr>
            <td style="padding: 4px 0;">Original Balance:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: 600;">${escapeHtml(tenRule.originalBalanceFormatted)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0;">${escapeHtml(
              tenRule.mode === "surcharge"
                ? "10% Payment Surcharge:"
                : tenRule.mode === "discount"
                ? "10% Approved Discount Credit:"
                : "10% Installment Payable Now:"
            )}</td>
            <td style="padding: 4px 0; text-align: right; font-weight: 600;">${escapeHtml(tenRule.tenPercentAdjustmentFormatted)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; font-weight: 700; color: #0f172a;">Amount Payable Now:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: 700; color: #0284c7;">${escapeHtml(tenRule.amountPayableNowFormatted)}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0;">Remaining Balance After This Payment:</td>
            <td style="padding: 4px 0; text-align: right; font-weight: 600;">${escapeHtml(tenRule.remainingAfterPaymentFormatted)}</td>
          </tr>
        </table>
        <p style="margin: 8px 0 0 0; font-size: 12px; color: #475569; line-height: 1.5;">
          ${escapeHtml(tenRule.explanationEn)}
        </p>
      </div>`
      : "";

  // Prior unpaid invoices summary (e.g., unpaid activation invoice or prior monthly balance)
  const priorHtml =
    input.priorUnpaidInvoices && input.priorUnpaidInvoices.length > 0
      ? `
      <div style="margin-top: 18px; padding: 14px 16px; background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px;">
        <div style="font-size: 12px; font-weight: 700; color: #92400e; margin-bottom: 6px;">
          Other Unpaid Account Invoices (Kept Separate from Current Invoice Balance)
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size: 12px; color: #78350f;">
          ${input.priorUnpaidInvoices
            .map(
              (p) => `
            <tr>
              <td style="padding: 3px 0;">${escapeHtml(p.invoiceNumber)} (${escapeHtml(p.kindLabel)}) · Due ${escapeHtml(p.dueDate)}</td>
              <td style="padding: 3px 0; text-align: right; font-weight: 700;">${escapeHtml(p.balanceFormatted)}</td>
            </tr>`
            )
            .join("")}
        </table>
      </div>`
      : "";

  // Payment CTA block:
  // Put "Pay with DSLink Pay" directly under the amount due.
  // Place "Pay with Starlink" below it when eligible and include a "View Invoice" link.
  const canShowStarlinkBtn = Boolean(input.eligibleForStarlinkDirectPay);
  const ctaHtml =
    showPayButtons && (input.dslinkPayUrl || input.viewInvoiceUrl)
      ? `
      <div style="margin-top: 22px; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; text-align: center;">
        <div style="font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.8px;">
          Amount Due Now
        </div>
        <div style="font-size: 26px; font-weight: 800; color: #0f172a; margin: 4px 0 16px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace;">
          ${escapeHtml(
            tenRule && tenRule.enabled && tenRule.mode !== "inactive"
              ? tenRule.amountPayableNowFormatted
              : amountDue
          )}
        </div>

        ${
          input.dslinkPayUrl
            ? `
        <div style="margin-bottom: 12px;">
          <a href="${escapeHtml(input.dslinkPayUrl)}" target="_blank" rel="noopener noreferrer" style="display: block; width: 100%; box-sizing: border-box; background-color: #0284c7; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 13px 20px; border-radius: 8px; text-align: center;">
            Pay with DSLink Pay
          </a>
        </div>`
            : ""
        }

        ${
          canShowStarlinkBtn
            ? `
        <div style="margin-bottom: 12px;">
          <a href="${escapeHtml(BILLING_STARLINK_DIRECT_URL)}" target="_blank" rel="noopener noreferrer" style="display: block; width: 100%; box-sizing: border-box; background-color: #ffffff; color: #0f172a; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 20px; border-radius: 8px; border: 1px solid #cbd5e1; text-align: center;">
            Pay with Starlink
          </a>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #475569; line-height: 1.5;">
            Pay directly in your Starlink account. If you already paid, submit your payment confirmation to DevSpark Link for review.
          </p>
        </div>`
            : ""
        }

        ${
          input.viewInvoiceUrl
            ? `
        <div style="margin-top: 10px;">
          <a href="${escapeHtml(input.viewInvoiceUrl)}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; font-size: 13px; font-weight: 600; text-decoration: underline;">
            View Invoice
          </a>
        </div>`
            : ""
        }
      </div>`
      : input.viewInvoiceUrl
      ? `
      <div style="margin-top: 20px; text-align: center;">
        <a href="${escapeHtml(input.viewInvoiceUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #ffffff; color: #0284c7; text-decoration: none; font-weight: 700; font-size: 14px; padding: 11px 22px; border-radius: 8px; border: 1px solid #0284c7;">
          View Invoice
        </a>
      </div>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <!-- Preheader -->
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <!-- Top Brand Accent Bar -->
          <tr>
            <td style="height: 4px; background-color: #0284c7; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Header with Logo & Legal Entity -->
          <tr>
            <td style="padding: 24px 28px 18px 28px; border-bottom: 1px solid #e2e8f0; background-color: #ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding-right: 12px; vertical-align: middle;">
                          <img src="${escapeHtml(logoUrl)}" alt="DevSpark Link" width="40" height="40" style="display: block; width: 40px; height: 40px; border-radius: 9999px; object-fit: cover; border: 1px solid #cbd5e1;" />
                        </td>
                        <td style="vertical-align: middle;">
                          <div style="font-size: 17px; font-weight: 800; color: #0f172a; letter-spacing: -0.2px;">
                            DevSpark Link
                          </div>
                          <div style="font-size: 11px; font-weight: 600; color: #64748b; letter-spacing: 0.4px;">
                            DEV SPARK SOFT LIMITED
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align: middle;">
                    <span style="display: inline-block; padding: 5px 10px; border-radius: 6px; background-color: ${statusBadgeBg}; color: ${statusBadgeColor}; font-size: 11px; font-weight: 700; letter-spacing: 0.4px;">
                      ${escapeHtml(statusBadgeText)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding: 26px 28px; background-color: #ffffff;">
              <div style="font-size: 11px; font-weight: 700; color: #0284c7; letter-spacing: 1.1px; text-transform: uppercase; margin-bottom: 6px;">
                ${escapeHtml(statusKicker)}
              </div>
              <h1 style="margin: 0 0 14px 0; font-size: 21px; font-weight: 800; color: #0f172a; line-height: 1.3;">
                ${escapeHtml(headingEn)}
              </h1>

              <p style="margin: 0 0 12px 0; font-size: 14px; color: #1e293b; line-height: 1.6;">
                Dear <strong>${escapeHtml(custName)}</strong>,
              </p>
              <p style="margin: 0 0 14px 0; font-size: 14px; color: #334155; line-height: 1.65;">
                ${escapeHtml(bodyLeadEn)}
              </p>

              ${
                includeBn && bodyLeadBn
                  ? `
              <div style="margin: 0 0 18px 0; padding: 12px 14px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 4px;">
                  ${escapeHtml(headingBn)}
                </div>
                <div style="font-size: 13px; color: #334155; line-height: 1.65;">
                  প্রিয় <strong>${escapeHtml(custName)}</strong>, ${escapeHtml(bodyLeadBn)}
                </div>
              </div>`
                  : ""
              }

              <!-- Compact Invoice & Subscription Summary -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background-color: #ffffff; margin-top: 8px;">
                ${rowsHtml}
              </table>

              ${tenRuleHtml}
              ${priorHtml}
              ${ctaHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.6;">
              <div style="font-weight: 700; color: #334155; margin-bottom: 4px;">
                DevSpark Link · DEV SPARK SOFT LIMITED
              </div>
              <div>
                Support Email: <a href="mailto:${escapeHtml(replyTo)}" style="color: #0284c7; text-decoration: none;">${escapeHtml(replyTo)}</a>
                &nbsp;·&nbsp;
                WhatsApp: <span style="color: #334155; font-weight: 600;">${escapeHtml(BILLING_SUPPORT_WHATSAPP)}</span>
              </div>
              <div style="margin-top: 6px;">
                <a href="${escapeHtml(policyUrl)}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; text-decoration: underline; font-weight: 600;">
                  Billing Policy &amp; Monthly Schedule (29th Due Date)
                </a>
                ${
                  input.viewInvoiceUrl
                    ? `&nbsp;·&nbsp;<a href="${escapeHtml(input.viewInvoiceUrl)}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; text-decoration: underline;">View Online Invoice</a>`
                    : ""
                }
              </div>
              <div style="margin-top: 8px; font-size: 11px; color: #94a3b8;">
                Billing Timezone: Asia/Dhaka (BST) · Official Transactional Notification from devsparksoft.com.bd
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  // Build Plain-Text Version with all equivalent URLs
  const textLines: string[] = [
    `${BILLING_BRAND_NAME} (${BILLING_LEGAL_NAME})`,
    `${statusKicker} — ${statusBadgeText}`,
    "------------------------------------------------------------",
    headingEn,
    "",
    `Dear ${custName},`,
    "",
    bodyLeadEn,
  ];

  if (includeBn && bodyLeadBn) {
    textLines.push("", `${headingBn}:`, `প্রিয় ${custName}, ${bodyLeadBn}`);
  }

  textLines.push("", "SUMMARY:", "------------------------------------------------------------");
  for (const r of rows) {
    textLines.push(`${r.label}: ${r.value}`);
  }

  if (tenRule && tenRule.enabled && tenRule.mode !== "inactive") {
    textLines.push(
      "",
      `DSLINK PAY 10% RULE (${tenRule.mode.toUpperCase()}):`,
      `Original Balance: ${tenRule.originalBalanceFormatted}`,
      `10% Adjustment / Installment: ${tenRule.tenPercentAdjustmentFormatted}`,
      `Amount Payable Now: ${tenRule.amountPayableNowFormatted}`,
      `Remaining Balance After Payment: ${tenRule.remainingAfterPaymentFormatted}`,
      tenRule.explanationEn
    );
  }

  if (input.priorUnpaidInvoices && input.priorUnpaidInvoices.length > 0) {
    textLines.push("", "OTHER UNPAID ACCOUNT INVOICES (SEPARATE BALANCE):");
    for (const p of input.priorUnpaidInvoices) {
      textLines.push(`- ${p.invoiceNumber} (${p.kindLabel}, Due ${p.dueDate}): ${p.balanceFormatted}`);
    }
  }

  if (showPayButtons || input.dslinkPayUrl || input.viewInvoiceUrl) {
    textLines.push("", "PAYMENT & INVOICE LINKS:", "------------------------------------------------------------");
    textLines.push(
      `Amount Due Now: ${
        tenRule && tenRule.enabled && tenRule.mode !== "inactive"
          ? tenRule.amountPayableNowFormatted
          : amountDue
      }`
    );
    if (input.dslinkPayUrl) {
      textLines.push(`Pay with DSLink Pay: ${input.dslinkPayUrl}`);
    }
    if (canShowStarlinkBtn) {
      textLines.push(`Pay with Starlink: ${BILLING_STARLINK_DIRECT_URL}`);
      textLines.push(
        "Pay directly in your Starlink account. If you already paid, submit your payment confirmation to DevSpark Link for review."
      );
    }
    if (input.viewInvoiceUrl) {
      textLines.push(`View Invoice: ${input.viewInvoiceUrl}`);
    }
  }

  textLines.push(
    "",
    "------------------------------------------------------------",
    `Billing Policy: ${policyUrl}`,
    `Support Email: ${replyTo} | WhatsApp: ${BILLING_SUPPORT_WHATSAPP}`,
    `${BILLING_BRAND_NAME} · ${BILLING_LEGAL_NAME} (Asia/Dhaka)`
  );

  return {
    subject,
    preheader,
    html,
    text: textLines.join("\n"),
    replyTo,
  };
}
