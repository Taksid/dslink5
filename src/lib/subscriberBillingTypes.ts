/**
 * Shared types, seeded catalogs, Asia/Dhaka 29th billing calendar logic,
 * DSLink Pay 10% setting calculator, and public Billing Policy copy for
 * the DevSpark Link (DEV SPARK SOFT LIMITED) Subscriber Billing System.
 */

export type BillingCurrency = "BDT" | "USD";

export type SubscriptionStatus =
  | "Draft"
  | "Active"
  | "Paused"
  | "Suspended"
  | "Cancelled";

export type ProrationPolicyMode =
  | "none"
  | "daily_actual_days"
  | "standard_30_day";

export type ActivationFeeHandlingMode =
  | "unpaid"
  | "collected"
  | "waived";

export type BillingInvoiceKind = "activation" | "monthly" | "manual";

export type BillingInvoiceStatus =
  | "unpaid"
  | "partially_paid"
  | "under_review"
  | "paid"
  | "waived"
  | "void"
  | "overdue"
  | "cancelled";

export type BillingReminderStage =
  | "day1_invoice"
  | "day2_overdue"
  | "day3_suspension_alert"
  | "day4_final_warning";

export type TenPercentRuleMode =
  | "inactive"
  | "surcharge"
  | "discount"
  | "partial_10_percent_now";

export type DSLinkPayTenPercentMode = TenPercentRuleMode;

export interface DSLinkPayTenPercentConfig {
  enabled?: boolean;
  mode: TenPercentRuleMode;
  applyToMonthlyInvoices: boolean;
  applyToActivationInvoices: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export const DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG: DSLinkPayTenPercentConfig = {
  enabled: false,
  mode: "inactive",
  applyToMonthlyInvoices: true,
  applyToActivationInvoices: false,
  updatedBy: "system",
  updatedAt: new Date(0).toISOString(),
};

export type SubscriberCurrency = BillingCurrency;
export type ActivationFeeStatus = "unencoded" | "unpaid" | "collected" | "paid" | "waived";
export type BillingNotificationStage =
  | "day1_issued"
  | "day1_invoice"
  | "day2_overdue"
  | "day3_suspension_alert"
  | "day4_final_warning";

export type StarlinkTopUpFulfillmentStatus =
  | "not_applicable"
  | "awaiting_payment"
  | "queued"
  | "processing"
  | "completed";

export interface TenPercentCalculationResult {
  ruleActive: boolean;
  ruleApplied: boolean;
  mode: TenPercentRuleMode;
  currency: BillingCurrency;
  originalBalance: number;
  originalAmount: number;
  tenPercentAmount: number;
  surchargeAmount: number;
  discountCreditAmount: number;
  amountPayableNow: number;
  payableNowAmount: number;
  remainingBalanceAfterPayment: number;
  remainingAfterPayableNowAmount: number;
  adjustmentLabel: string;
  adjustmentAmount: number;
  summaryTitleEn: string;
  summaryTitleBn: string;
  explanationEn: string;
  explanationBn: string;
}

export interface BillingKitModel {
  id: string;
  name: string;
  code: string;
  description?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillingKitCategory {
  id: string;
  name: string;
  code?: string;
  slug: string;
  description?: string;
  eligiblePackageIds: string[];
  allowDirectStarlinkPayDefault: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillingPackageVariant {
  id: string;
  name: string;
  label?: string;
  dataAllowance: string;
  dataAllowanceLabel?: string;
  monthlyFee: number;
  activationFee: number;
  currency: BillingCurrency;
  active: boolean;
}

export interface BillingPackageCatalogItem {
  id: string;
  name: string;
  code: string;
  currency: BillingCurrency;
  monthlyFee: number;
  activationFee: number;
  defaultActivationFee?: number;
  dataAllowance: string;
  dataAllowanceLabel?: string;
  tierConfigurable: boolean;
  variants: BillingPackageVariant[];
  eligibleCategoryIds: string[];
  starlinkDirectPayEligible: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriberPriceOverrideRecord {
  id: string;
  previousMonthlyFee: number;
  newMonthlyFee: number;
  previousActivationFee?: number;
  newActivationFee?: number;
  currency: BillingCurrency;
  effectiveDate: string; // YYYY-MM-DD in Asia/Dhaka
  reason: string;
  approvedBy: string;
  approvedAt: string;
}

export interface SubscriberBalanceAdjustmentRecord {
  id: string;
  type: "opening_balance" | "credit" | "debit_adjustment";
  amount: number;
  currency: BillingCurrency;
  reason: string;
  adminEmail?: string;
  createdBy?: string;
  createdAt: string;
}

export interface SubscriberRecord {
  id: string;
  customerId: string; // Groups multiple kits/subscriptions per customer
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string; // With country code e.g. +88017...
  languagePreference?: "en" | "bn" | "bilingual";

  // Kit details (model and category kept as separate fields)
  kitNumber: string;
  starlinkKitNumber?: string;
  kitModelId: string;
  kitModelName: string;
  kitCategoryId: string;
  kitCategoryName: string;

  // Package & pricing details
  packageId: string;
  packageName: string;
  packageVariantId?: string;
  packageVariantLabel?: string;
  variantId?: string;
  variantName?: string;
  dataAllowance: string;
  dataAllowanceLabel?: string;
  currency: BillingCurrency;
  agreedMonthlyFee: number;
  agreedActivationFee: number; // Supports explicit 0
  priceConfirmed: boolean;
  priceConfirmedBy?: string;
  priceConfirmedAt?: string;
  priceOverrideHistory: SubscriberPriceOverrideRecord[];

  // Service dates & proration
  serviceStartDate: string; // YYYY-MM-DD
  actualServiceStartDate?: string;
  firstBillingCycle: string; // YYYY-MM
  firstEligibleBillingCycle?: string;
  firstMonthlyInvoiceDate?: string;
  isExistingSubscriberNoHistory: boolean;
  prorationPolicy: ProrationPolicyMode;
  proratedPartialMonthAmount: number;

  // Activation tracking
  activationCount: number;
  activatedAt?: string;
  activatedBy?: string;
  activationRecordKey?: string;
  activationInvoiceId?: string;
  activationFeeStatus?: ActivationFeeStatus;

  // Top-Up Starlink & Kit Origin metadata (separate kits stay separate under same customerId)
  starlinkAccountEmail?: string;
  kitOrigin?: "dslink" | "external";
  countryCode?: string;
  billingMode?: "one_time" | "monthly";
  pendingMonthlyActivation?: boolean;
  applyTopUpTenPercentToFutureMonthly?: boolean;

  // Status & suspension review
  status: SubscriptionStatus;
  flaggedForSuspensionReview: boolean;
  flaggedForSuspensionAt?: string;
  flaggedForSuspensionInvoiceId?: string;
  suspendedAt?: string;
  suspendedBy?: string;
  suspensionReason?: string;

  // Payment channel eligibility
  allowPayWithStarlink: boolean;
  eligibleForStarlinkDirectPay?: boolean;

  // Opening balance & adjustments
  openingBalance: number;
  openingBalanceReason?: string;
  adjustments: SubscriberBalanceAdjustmentRecord[];
  balanceAdjustments?: any[];

  // Private staff notes (NEVER included in customer emails or customer PDFs)
  privateStaffNotes?: string;

  createdAt: string;
  updatedAt: string;
}

export interface BillingInvoiceLineItem {
  id: string;
  description: string;
  label?: string;
  periodLabel?: string;
  quantity: number;
  unitAmount: number;
  lineTotal: number;
  kind: "subscription" | "activation" | "proration" | "surcharge" | "opening_balance" | "manual";
}

export interface BillingAppliedPaymentRecord {
  id: string;
  eventUniquenessKey: string;
  amount: number;
  currency: BillingCurrency;
  method: "dslink_pay" | "starlink_direct" | "manual_admin" | "stripe_card" | "bangla_qr" | "bank_transfer";
  reference: string;
  transactionReference?: string;
  note?: string;
  recordedBy: string;
  paidAt: string;
}

export interface BillingAppliedCreditRecord {
  id: string;
  amount: number;
  currency: BillingCurrency;
  reason: string;
  kind: "admin_credit" | "ten_percent_discount" | "waiver";
  recordedBy: string;
  createdAt: string;
}

export interface BillingEvidenceSubmission {
  id: string;
  channel: "starlink_billing" | "dslink_manual";
  referenceNumber: string;
  submittedAmount: number;
  currency: BillingCurrency;
  paidDate?: string;
  evidenceNote?: string;
  evidenceAttachmentUrl?: string;
  status: "under_review" | "approved" | "rejected";
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewReason?: string;
}

export interface SubscriberBillingInvoice {
  id: string;
  uniquenessKey: string; // e.g., ACT:SUB-1:1 or MONTHLY:SUB-1:2026-11
  invoiceNumber: string;
  viewToken: string; // Signed/opaque token for authenticated view link
  publicAccessToken?: string;
  invoiceKind: BillingInvoiceKind;
  documentTitle: "Activation Invoice" | "Monthly Subscription Invoice" | "Payment Receipt";

  subscriptionId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;

  kitNumber: string;
  starlinkKitNumber?: string;
  kitModelName: string;
  kitCategoryName: string;
  packageName: string;
  packageVariantLabel?: string;
  variantName?: string;
  dataAllowance?: string;

  billingCycle: string; // YYYY-MM or 'ACTIVATION'
  billingPeriodStart?: string;
  billingPeriodLabel: string;
  billingPeriodEnd?: string;
  issueDate: string; // YYYY-MM-DD (Asia/Dhaka)
  dueDate: string; // YYYY-MM-DD (Asia/Dhaka)

  currency: BillingCurrency;
  lineItems: BillingInvoiceLineItem[];
  subtotalAmount: number;
  surchargeAmount: number;
  serviceFeeAmount?: number;
  creditsTotalAmount?: number;
  discountCreditAmount: number;
  appliedCreditAmount: number;
  totalAmount: number;
  paymentsTotalAmount?: number;
  paidAmount: number;
  remainingBalanceAmount: number;
  tenPercentModeApplied?: TenPercentRuleMode;
  topUpTenPercentApplied?: boolean;
  paidAt?: string;

  // Top-Up Starlink & independent fulfillment tracking
  orderCategory?: "subscription" | "starlink_topup";
  billingMode?: "one_time" | "monthly";
  kitOrigin?: "dslink" | "external";
  starlinkAccountEmail?: string;
  countryCode?: string;
  idempotencyKey?: string;
  starlinkTopUpStatus?: StarlinkTopUpFulfillmentStatus;
  starlinkFulfillmentNotes?: string;
  starlinkFulfilledAt?: string;
  starlinkFulfilledBy?: string;

  status: BillingInvoiceStatus;
  waived?: boolean;

  // Stable DSLink Pay link
  dslinkPayRequestId?: string;
  dslinkPayToken?: string;
  dslinkPayUrl?: string | null;

  // Direct Starlink payment eligibility
  eligibleForStarlinkDirectPay: boolean;

  // Applied payments, credits, and submitted confirmation evidence
  appliedPayments: BillingAppliedPaymentRecord[];
  appliedCredits: BillingAppliedCreditRecord[];
  evidenceSubmissions?: BillingEvidenceSubmission[];
  paymentConfirmations: any[];

  // Prior unpaid invoices snapshot (kept separate from current invoice balance)
  priorUnpaidInvoices?: any[];
  priorUnpaidInvoicesSummary?: Array<{
    invoiceId: string;
    invoiceNumber: string;
    invoiceKind: BillingInvoiceKind;
    dueDate: string;
    remainingBalance: number;
    currency: BillingCurrency;
  }>;

  // Automated stage tracking
  sentStages?: Partial<Record<BillingReminderStage, string>>;
  remindersSent?: Partial<Record<BillingNotificationStage, string>>;
  lastReminderStage?: BillingNotificationStage;
  lastReminderSentAt?: string;

  pdfStorageFileName?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type SubscriberAppliedPayment = BillingAppliedPaymentRecord;
export type SubscriberAppliedCredit = BillingAppliedCreditRecord & { issuedBy?: string };
export type SubscriberBalanceAdjustment = SubscriberBalanceAdjustmentRecord;
export type SubscriberPaymentConfirmationSubmission = any;
export type BillingCycleOverrideEntry = SubscriberPriceOverrideRecord;
export type SubscriberBillingDashboardMetrics = Record<string, any>;

export interface SubscriberBillingEmailJob {
  id: string;
  uniquenessKey: string; // e.g. STAGE:INV-1:day1_invoice:customer
  templateKind: string;
  templateKey?: string;
  stage?: BillingReminderStage;
  invoiceId?: string;
  invoiceNumber?: string;
  subscriptionId?: string;
  customerId?: string;
  recipientRole: "customer" | "admin" | "internal";
  recipientEmail: string;
  senderEmail: string;
  replyToEmail: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  attachmentFileName?: string;
  hasPdfAttachment?: boolean;
  status: "queued" | "sent" | "failed" | "skipped_unconfigured" | "skipped_missing_email";
  providerMessageId?: string;
  attempts: number;
  lastError?: string;
  errorMessage?: string;
  lastAttemptAt?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillingSchedulerRunLog {
  id: string;
  targetDateDhaka: string; // YYYY-MM-DD
  triggeredBy: string; // 'auto_cron' | admin email
  invoicesIssuedCount: number;
  invoicesIssued?: number;
  day1SentCount: number;
  day1Sent?: number;
  day2OverdueSentCount: number;
  day2Sent?: number;
  day3SuspensionAlertSentCount: number;
  day3Sent?: number;
  day4FinalWarningSentCount: number;
  day4Sent?: number;
  flaggedForSuspensionCount: number;
  skippedUnderReviewCount: number;
  details?: string[];
  executedAt?: string;
  createdAt: string;
}

/**
 * Verbatim required Public Billing Policy paragraphs.
 */
export const PUBLIC_BILLING_POLICY_PARAGRAPHS_EN: readonly string[] = [
  "Your monthly subscription invoice is issued and due on the 29th of each month, Bangladesh time. If a month has no 29th, the invoice is issued and due on the last calendar day of that month.",
  "Any agreed activation charge is a one-time fee billed separately when your subscription is activated. Your recurring subscription fee follows the monthly billing schedule.",
  "If your monthly invoice remains unpaid, we send an overdue reminder one calendar day after the due date, a suspension alert two calendar days after the due date, and a final suspension warning three calendar days after the due date. An overdue balance may lead to service suspension after review. Partial payments reduce the balance shown in reminders. Reminders stop when the invoice is paid in full.",
  "You can pay eligible invoices through DSLink Pay or directly in your Starlink account. Any applicable DSLink Pay fee, discount, or partial payment terms are shown before you confirm payment. If you pay through Starlink, submit your payment confirmation so we can verify it and update your DevSpark Link invoice.",
] as const;

export const PUBLIC_BILLING_POLICY_PARAGRAPHS_BN: readonly string[] = [
  "আপনার মাসিক সাবস্ক্রিপশন ইনভয়েস বাংলাদেশ সময় অনুযায়ী প্রতি মাসের ২৯ তারিখে ইস্যু ও পরিশোধযোগ্য (Due) হয়। কোনো মাসে ২৯ তারিখ না থাকলে সেই মাসের শেষ ক্যালেন্ডার দিনে ইনভয়েস ইস্যু ও পরিশোধযোগ্য হবে।",
  "যেকোনো নির্ধারিত অ্যাক্টিভেশন চার্জ হলো এককালীন ফি, যা আপনার সাবস্ক্রিপশন সক্রিয় করার সময় আলাদাভাবে বিল করা হয়। আপনার নিয়মিত মাসিক সাবস্ক্রিপশন ফি মাসিক বিলিং সময়সূচি অনুসরণ করে।",
  "আপনার মাসিক ইনভয়েস অপরিশোধিত থাকলে নির্ধারিত তারিখের ১ ক্যালেন্ডার দিন পর ওভারডিউ রিমাইন্ডার, ২ ক্যালেন্ডার দিন পর সাসপেনশন অ্যালার্ট এবং ৩ ক্যালেন্ডার দিন পর চূড়ান্ত সাসপেনশন সতর্কবার্তা পাঠানো হয়। বকেয়া ব্যালেন্স থাকলে পর্যালোচনার পর সার্ভিস স্থগিত হতে পারে। আংশিক পেমেন্ট করলে রিমাইন্ডারে প্রদর্শিত বকেয়া কমে যায় এবং সম্পূর্ণ পরিশোধ হলে রিমাইন্ডার বন্ধ হয়ে যায়।",
  "আপনি প্রযোজ্য ইনভয়েসগুলো DSLink Pay-এর মাধ্যমে অথবা সরাসরি আপনার Starlink অ্যাকাউন্টে পরিশোধ করতে পারেন। DSLink Pay-এর কোনো ফি, ডিসকাউন্ট বা আংশিক পেমেন্টের শর্ত প্রযোজ্য থাকলে পেমেন্ট নিশ্চিত করার আগেই তা দেখানো হয়। আপনি যদি Starlink-এর মাধ্যমে পেমেন্ট করেন, তবে আপনার পেমেন্ট কনফার্মেশন জমা দিন যাতে আমরা তা যাচাই করে আপনার DevSpark Link ইনভয়েস আপডেট করতে পারি।",
] as const;

export function roundBillingMoney(amount: number, currency: BillingCurrency = "BDT"): number {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return currency === "USD" ? Math.round(num * 100) / 100 : Math.round(num);
}

export function formatBillingMoney(amount: number, currency: BillingCurrency = "BDT"): string {
  const rounded = roundBillingMoney(amount, currency);
  if (currency === "USD") {
    return `USD ${rounded.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `BDT ${Math.round(rounded).toLocaleString("en-IN")}`;
}

/**
 * Returns YYYY-MM-DD in Asia/Dhaka timezone for a Date or ISO timestamp.
 */
export function getDhakaDateYmd(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(d); // YYYY-MM-DD
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInCalendarMonth(year: number, month1To12: number): number {
  if (month1To12 === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month1To12)) {
    return 30;
  }
  return 31;
}

export function getDhakaDateParts(dateInput: Date | string = new Date()): {
  year: number;
  month: number;
  day: number;
  dateStr: string;
} {
  const dateStr = getDhakaDateYmd(dateInput);
  const [y, m, d] = dateStr.split("-").map(Number);
  return { year: y, month: m, day: d, dateStr };
}

/**
 * Computes the official monthly issue date and due date (YYYY-MM-DD) for a billing cycle (YYYY-MM) or (year, month).
 * - Uses the 29th of every month.
 * - If a month has no 29th (non-leap year February), uses its last calendar day (28th).
 */
export function getMonthlyCycleDueDateDhaka(
  billingCycleYmOrYear: string | number,
  monthArg?: number
): string {
  if (typeof billingCycleYmOrYear === "number" && typeof monthArg === "number") {
    const year = Math.floor(billingCycleYmOrYear);
    const month = Math.min(12, Math.max(1, Math.floor(monthArg)));
    const maxDay = getDaysInCalendarMonth(year, month);
    const dueDay = Math.min(29, maxDay);
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(String(billingCycleYmOrYear || "").trim());
  if (!match) {
    const nowYmd = getDhakaDateYmd();
    const [y, m] = nowYmd.split("-").map(Number);
    const day = Math.min(29, getDaysInCalendarMonth(y, m));
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const maxDay = getDaysInCalendarMonth(year, month);
  const dueDay = Math.min(29, maxDay);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
}

/**
 * Calculates calendar day difference (targetYmd - dueYmd) across month and year boundaries.
 * - 0 => Day 1 (On the due date)
 * - 1 => Day 2 (1 calendar day after due date — Overdue Reminder)
 * - 2 => Day 3 (2 calendar days after due date — Suspension Alert)
 * - 3 => Day 4 (3 calendar days after due date — Final Suspension Warning)
 */
export function diffDhakaCalendarDays(dueYmd: string, currentYmd: string): number {
  const [y1, m1, d1] = dueYmd.split("-").map(Number);
  const [y2, m2, d2] = currentYmd.split("-").map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000);
}

/**
 * Prorates a partial month ONLY when an explicitly configured proration policy applies.
 */
export function computeProratedPartialMonthAmount(params: {
  monthlyFee: number;
  currency: BillingCurrency;
  serviceStartDate: string; // YYYY-MM-DD
  prorationPolicy: ProrationPolicyMode;
}): { proratedAmount: number; daysCharged: number; totalDaysBasis: number } {
  const { monthlyFee, currency, serviceStartDate, prorationPolicy } = params;
  if (prorationPolicy === "none" || !serviceStartDate) {
    return { proratedAmount: 0, daysCharged: 0, totalDaysBasis: 0 };
  }
  const parts = serviceStartDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return { proratedAmount: 0, daysCharged: 0, totalDaysBasis: 0 };
  }
  const [year, month, startDay] = parts;
  const daysInMonth = getDaysInCalendarMonth(year, month);
  const dueDay = Math.min(29, daysInMonth);
  if (startDay >= dueDay) {
    return { proratedAmount: 0, daysCharged: 0, totalDaysBasis: daysInMonth };
  }
  const daysCharged = Math.max(0, dueDay - startDay);
  const basis = prorationPolicy === "standard_30_day" ? 30 : daysInMonth;
  const raw = (Math.max(0, Number(monthlyFee) || 0) * daysCharged) / basis;
  return {
    proratedAmount: roundBillingMoney(raw, currency),
    daysCharged,
    totalDaysBasis: basis,
  };
}

/**
 * Server-side & client-side deterministic calculation for the DSLink Pay 10% Setting.
 * Supports BOTH:
 *  - Object argument: computeDSLinkPayTenPercentRule({ currentInvoiceBalance, currency, invoiceKind, config })
 *  - Positional arguments: computeDSLinkPayTenPercentRule(remainingBalance, invoiceKind, config, currency?)
 */
export function computeDSLinkPayTenPercentRule(
  paramsOrBalance:
    | {
        currentInvoiceBalance: number;
        currency?: BillingCurrency;
        invoiceKind: BillingInvoiceKind;
        config?: DSLinkPayTenPercentConfig;
      }
    | number,
  legacyInvoiceKind?: BillingInvoiceKind,
  legacyConfig?: DSLinkPayTenPercentConfig,
  legacyCurrency: BillingCurrency = "BDT"
): TenPercentCalculationResult {
  const isObjectCall =
    typeof paramsOrBalance === "object" && paramsOrBalance !== null;
  const currentInvoiceBalance = isObjectCall
    ? Number(paramsOrBalance.currentInvoiceBalance) || 0
    : Number(paramsOrBalance) || 0;
  const currency: BillingCurrency = isObjectCall
    ? paramsOrBalance.currency || "BDT"
    : legacyCurrency || "BDT";
  const invoiceKind: BillingInvoiceKind = isObjectCall
    ? paramsOrBalance.invoiceKind
    : legacyInvoiceKind || "monthly";
  const config: DSLinkPayTenPercentConfig =
    (isObjectCall ? paramsOrBalance.config : legacyConfig) ||
    DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG;

  const originalBalance = roundBillingMoney(Math.max(0, currentInvoiceBalance), currency);

  const kindEligible =
    (invoiceKind === "monthly" && config.applyToMonthlyInvoices) ||
    (invoiceKind === "activation" && config.applyToActivationInvoices);

  const isEnabled =
    typeof config.enabled === "boolean"
      ? config.enabled && config.mode !== "inactive"
      : config.mode !== "inactive";

  if (!isEnabled || config.mode === "inactive" || !kindEligible || originalBalance <= 0) {
    return {
      ruleActive: false,
      ruleApplied: false,
      mode: "inactive",
      currency,
      originalBalance,
      originalAmount: originalBalance,
      tenPercentAmount: 0,
      surchargeAmount: 0,
      discountCreditAmount: 0,
      amountPayableNow: originalBalance,
      payableNowAmount: originalBalance,
      remainingBalanceAfterPayment: 0,
      remainingAfterPayableNowAmount: 0,
      adjustmentLabel: "No 10% adjustment",
      adjustmentAmount: 0,
      summaryTitleEn: "Standard Full Balance Payment",
      summaryTitleBn: "নিয়মিত সম্পূর্ণ ব্যালেন্স পেমেন্ট",
      explanationEn: "No 10% DSLink Pay rule is active for this invoice.",
      explanationBn: "এই ইনভয়েসের জন্য কোনো ১০% DSLink Pay নিয়ম সক্রিয় নেই।",
    };
  }

  const tenPercentAmount = roundBillingMoney(originalBalance * 0.1, currency);

  if (config.mode === "surcharge") {
    const amountPayableNow = roundBillingMoney(originalBalance + tenPercentAmount, currency);
    return {
      ruleActive: true,
      ruleApplied: true,
      mode: "surcharge",
      currency,
      originalBalance,
      originalAmount: originalBalance,
      tenPercentAmount,
      surchargeAmount: tenPercentAmount,
      discountCreditAmount: 0,
      amountPayableNow,
      payableNowAmount: amountPayableNow,
      remainingBalanceAfterPayment: 0,
      remainingAfterPayableNowAmount: 0,
      adjustmentLabel: "10% DSLink Pay Surcharge",
      adjustmentAmount: tenPercentAmount,
      summaryTitleEn: "10% DSLink Pay Payment Surcharge",
      summaryTitleBn: "১০% DSLink Pay পেমেন্ট সারচার্জ",
      explanationEn: `A 10% DSLink Pay payment surcharge (${formatBillingMoney(
        tenPercentAmount,
        currency
      )}) is recorded separately from your subscription fee. Total payable now: ${formatBillingMoney(
        amountPayableNow,
        currency
      )}.`,
      explanationBn: `সাবস্ক্রিপশন ফি থেকে আলাদাভাবে ১০% DSLink Pay পেমেন্ট সারচার্জ (${formatBillingMoney(
        tenPercentAmount,
        currency
      )}) যুক্ত হয়েছে। এখন প্রদেয় মোট পরিমাণ: ${formatBillingMoney(amountPayableNow, currency)}।`,
    };
  }

  if (config.mode === "discount") {
    const amountPayableNow = roundBillingMoney(Math.max(0, originalBalance - tenPercentAmount), currency);
    return {
      ruleActive: true,
      ruleApplied: true,
      mode: "discount",
      currency,
      originalBalance,
      originalAmount: originalBalance,
      tenPercentAmount,
      surchargeAmount: 0,
      discountCreditAmount: tenPercentAmount,
      amountPayableNow,
      payableNowAmount: amountPayableNow,
      remainingBalanceAfterPayment: 0,
      remainingAfterPayableNowAmount: 0,
      adjustmentLabel: "10% DSLink Pay Discount",
      adjustmentAmount: tenPercentAmount,
      summaryTitleEn: "10% DSLink Pay Approved Discount Credit",
      summaryTitleBn: "১০% DSLink Pay অনুমোদিত ডিসকাউন্ট ক্রেডিট",
      explanationEn: `An approved 10% discount credit (${formatBillingMoney(
        tenPercentAmount,
        currency
      )}) is applied when paying via DSLink Pay. Net payable now: ${formatBillingMoney(
        amountPayableNow,
        currency
      )}.`,
      explanationBn: `DSLink Pay-এ পেমেন্টের জন্য ১০% অনুমোদিত ডিসকাউন্ট ক্রেডিট (${formatBillingMoney(
        tenPercentAmount,
        currency
      )}) প্রযোজ্য হয়েছে। এখন প্রদেয় নিট পরিমাণ: ${formatBillingMoney(amountPayableNow, currency)}।`,
    };
  }

  // mode === 'partial_10_percent_now'
  const remainingAfter = roundBillingMoney(Math.max(0, originalBalance - tenPercentAmount), currency);
  return {
    ruleActive: true,
    ruleApplied: true,
    mode: "partial_10_percent_now",
    currency,
    originalBalance,
    originalAmount: originalBalance,
    tenPercentAmount,
    surchargeAmount: 0,
    discountCreditAmount: 0,
    amountPayableNow: tenPercentAmount,
    payableNowAmount: tenPercentAmount,
    remainingBalanceAfterPayment: remainingAfter,
    remainingAfterPayableNowAmount: remainingAfter,
    adjustmentLabel: "Pay 10% Now Installment",
    adjustmentAmount: tenPercentAmount,
    summaryTitleEn: "Pay 10% Now (Partial Installment)",
    summaryTitleBn: "এখন ১০% পরিশোধ করুন (আংশিক কিস্তি)",
    explanationEn: `"Pay 10% now" partial payment is enabled. You pay ${formatBillingMoney(
      tenPercentAmount,
      currency
    )} now; only the verified amount received is applied and the remaining balance of ${formatBillingMoney(
      remainingAfter,
      currency
    )} stays open on this invoice.`,
    explanationBn: `"এখন ১০% পরিশোধ করুন" সুবিধা সক্রিয় রয়েছে। এখন প্রদেয় ${formatBillingMoney(
      tenPercentAmount,
      currency
    )}; অবশিষ্ট ${formatBillingMoney(remainingAfter, currency)} এই ইনভয়েসে বকেয়া হিসেবে খোলা থাকবে।`,
  };
}

/**
 * Seeded Kit Models (Starlink Mini, Standard 4X, Standard V5)
 */
export function createDefaultKitModels(nowIso = new Date().toISOString()): BillingKitModel[] {
  return [
    {
      id: "model-starlink-mini",
      name: "Starlink Mini",
      code: "MINI",
      description: "Compact integrated Wi-Fi antenna kit for portable & residential use",
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "model-standard-4x",
      name: "Standard 4X",
      code: "STD-4X",
      description: "Starlink Standard actuated/kickstand high-gain phased array kit",
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "model-standard-v5",
      name: "Standard V5",
      code: "STD-V5",
      description: "Next-generation high-throughput enterprise & residential kit",
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

/**
 * Seeded Kit Categories (Bangladesh Rental, Bangladesh Purchase, Global Roaming Purchase)
 */
export function createDefaultKitCategories(nowIso = new Date().toISOString()): BillingKitCategory[] {
  return [
    {
      id: "cat-bd-rental",
      name: "Bangladesh Rental",
      slug: "bangladesh-rental",
      description: "DEV SPARK SOFT LIMITED managed rental kits in Bangladesh",
      eligiblePackageIds: [
        "pkg-residential-lite",
        "pkg-residential",
        "pkg-local-priority",
      ],
      allowDirectStarlinkPayDefault: false,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cat-bd-purchase",
      name: "Bangladesh Purchase",
      slug: "bangladesh-purchase",
      description: "Customer-owned purchase kits deployed in Bangladesh",
      eligiblePackageIds: [
        "pkg-residential-lite",
        "pkg-residential",
        "pkg-roam-50gb",
        "pkg-roam-unlimited",
        "pkg-local-priority",
        "pkg-global-priority",
      ],
      allowDirectStarlinkPayDefault: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cat-global-roaming-purchase",
      name: "Global Roaming Purchase",
      slug: "global-roaming-purchase",
      description: "International and cross-border roaming hardware deployments",
      eligiblePackageIds: [
        "pkg-roam-50gb",
        "pkg-roam-unlimited",
        "pkg-local-priority",
        "pkg-global-priority",
      ],
      allowDirectStarlinkPayDefault: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

/**
 * Seeded Monthly Package Fees as editable defaults:
 * - Residential Lite: BDT 4,200
 * - Residential: BDT 6,000
 * - Roam 50GB: BDT 6,000
 * - Roam Unlimited: BDT 12,000
 * - Local Priority: Admin configures fee and data allowance by tier
 * - Global Priority: Admin configures fee and data allowance by tier
 */
export function createDefaultBillingPackages(nowIso = new Date().toISOString()): BillingPackageCatalogItem[] {
  return [
    {
      id: "pkg-residential-lite",
      name: "Residential Lite",
      code: "RES-LITE",
      currency: "BDT",
      monthlyFee: 4200,
      activationFee: 3000,
      dataAllowance: "Unlimited Deprioritized Residential Data",
      tierConfigurable: false,
      variants: [
        {
          id: "var-res-lite-std",
          name: "Standard Residential Lite",
          dataAllowance: "Unlimited (Deprioritized)",
          monthlyFee: 4200,
          activationFee: 3000,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-rental", "cat-bd-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-residential",
      name: "Residential",
      code: "RES-STD",
      currency: "BDT",
      monthlyFee: 6000,
      activationFee: 3000,
      dataAllowance: "Unlimited Standard Residential Data",
      tierConfigurable: false,
      variants: [
        {
          id: "var-res-std",
          name: "Standard Residential Unlimited",
          dataAllowance: "Unlimited",
          monthlyFee: 6000,
          activationFee: 3000,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-rental", "cat-bd-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-roam-50gb",
      name: "Roam 50GB",
      code: "ROAM-50GB",
      currency: "BDT",
      monthlyFee: 6000,
      activationFee: 0,
      dataAllowance: "50 GB Roam Data",
      tierConfigurable: false,
      variants: [
        {
          id: "var-roam-50gb",
          name: "Roam 50GB Portable",
          dataAllowance: "50 GB",
          monthlyFee: 6000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-purchase", "cat-global-roaming-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-roam-30-days",
      name: "Roam — 30 Days",
      code: "ROAM-30D",
      currency: "BDT",
      monthlyFee: 12000,
      activationFee: 0,
      dataAllowance: "Usable abroad up to 30 days (subject to approved coverage)",
      tierConfigurable: false,
      variants: [
        {
          id: "var-roam-30-days",
          name: "Roam — 30 Days",
          dataAllowance: "Up to 30 days abroad",
          monthlyFee: 12000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-purchase", "cat-global-roaming-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-roam-unlimited",
      name: "Roam Unlimited",
      code: "ROAM-UNL",
      currency: "BDT",
      monthlyFee: 25000,
      activationFee: 0,
      dataAllowance: "No roaming day limit on eligible new kits (older kits require Kit ID check)",
      tierConfigurable: false,
      variants: [
        {
          id: "var-roam-unlimited",
          name: "Roam Unlimited (New)",
          dataAllowance: "Unlimited (no day limit on eligible new kits)",
          monthlyFee: 25000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-purchase", "cat-global-roaming-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-local-priority",
      name: "Local Priority",
      code: "LOCAL-PRI",
      currency: "BDT",
      monthlyFee: 18500,
      activationFee: 0,
      dataAllowance: "Admin configures fee and data allowance by tier",
      tierConfigurable: true,
      variants: [
        {
          id: "var-local-pri-50gb",
          name: "Local Priority 50GB Tier",
          dataAllowance: "50 GB Priority + Unlimited Standard",
          monthlyFee: 14000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
        {
          id: "var-local-pri-1tb",
          name: "Local Priority 1TB Tier",
          dataAllowance: "1 TB Priority + Unlimited Standard",
          monthlyFee: 18500,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
        {
          id: "var-local-pri-2tb",
          name: "Local Priority 2TB Tier",
          dataAllowance: "2 TB Priority + Unlimited Standard",
          monthlyFee: 36000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-rental", "cat-bd-purchase", "cat-global-roaming-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "pkg-global-priority",
      name: "Global Priority",
      code: "GLOBAL-PRI",
      currency: "BDT",
      monthlyFee: 32000,
      activationFee: 0,
      dataAllowance: "Admin configures fee and data allowance by tier",
      tierConfigurable: true,
      variants: [
        {
          id: "var-global-pri-50gb",
          name: "Global Priority 50GB Tier",
          dataAllowance: "50 GB Global Mobile Priority",
          monthlyFee: 32000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
        {
          id: "var-global-pri-1tb",
          name: "Global Priority 1TB Tier",
          dataAllowance: "1 TB Global Mobile Priority",
          monthlyFee: 125000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
        {
          id: "var-global-pri-5tb",
          name: "Global Priority 5TB Tier",
          dataAllowance: "5 TB Global Mobile Priority",
          monthlyFee: 590000,
          activationFee: 0,
          currency: "BDT",
          active: true,
        },
      ],
      eligibleCategoryIds: ["cat-bd-purchase", "cat-global-roaming-purchase"],
      starlinkDirectPayEligible: true,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export const createDefaultBillingKitModels = createDefaultKitModels;
export const createDefaultBillingKitCategories = createDefaultKitCategories;

export function formatSubscriberMoney(
  amount: number,
  currency: BillingCurrency | string = "BDT"
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const upper = String(currency || "BDT").toUpperCase();
  if (upper === "USD") {
    return `$${safe.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `BDT ${Math.round(safe).toLocaleString("en-US")}`;
}

