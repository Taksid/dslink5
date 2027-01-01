import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { getCountryByIso2, getCountryBySlug, ISO_COUNTRIES } from '../data/isoCountries';
import { DEFAULT_CENTRAL_PRODUCTS } from './pricingShared';
import { PRODUCT_MEDIA_REGISTRY, toAbsoluteMediaUrl } from './productMedia';
import {
  EMAIL_ADMIN_INBOX,
  BrandedEmailMessage,
  buildAccountActivatedEmail,
  buildAdminNewApplicationAlertEmail,
  buildAdminNewRetailerOrderAlertEmail,
  buildApplicationReceiptEmail,
  buildOrderModeCustomerEmail,
  buildPayoutStatusEmail,
  buildSetPasswordInvitationEmail,
  buildStarlinkSetupCompleteEmail,
  buildTrackingUpdateEmail,
  buildVerificationRequestEmail,
} from './retailerEmailTemplates';
import type { SteadfastShipmentRecord } from './steadfastCourierServer';

export type RetailerAccountStatus =
  | 'pending_activation'
  | 'details_requested'
  | 'verified'
  | 'approved_awaiting_password'
  | 'active'
  | 'rejected'
  | 'suspended';

export type OrderModeType = 'kit_with_activation' | 'kit_only' | 'bd_rental';
export type ActivationQueueStatus =
  | 'not_applicable'
  | 'awaiting_review'
  | 'in_setup'
  | 'needs_information'
  | 'setup_complete';

export interface StarlinkPackageOption {
  id: string;
  name: string;
  monthlyFeeBdt: number;
  eligibleFor: Array<'bd_residential' | 'global' | 'bd_rental'>;
  description: string;
}

export const STARLINK_PACKAGE_OPTIONS: StarlinkPackageOption[] = [
  {
    id: 'residential_lite',
    name: 'Residential Lite',
    monthlyFeeBdt: 4200,
    eligibleFor: ['bd_residential', 'bd_rental'],
    description: 'Fixed Bangladesh residential address · ৳4,200/month',
  },
  {
    id: 'residential',
    name: 'Residential',
    monthlyFeeBdt: 6000,
    eligibleFor: ['bd_residential', 'bd_rental'],
    description: 'Standard unlimited Bangladesh residential · ৳6,000/month',
  },
  {
    id: 'roam_50gb',
    name: 'Roam 50GB',
    monthlyFeeBdt: 6000,
    eligibleFor: ['global'],
    description: 'Portable travel & remote use · 50GB/month · ৳6,000/month',
  },
  {
    id: 'roam_unlimited',
    name: 'Roam Unlimited',
    monthlyFeeBdt: 12000,
    eligibleFor: ['global'],
    description: 'Unlimited portable travel & global roaming · ৳12,000/month',
  },
];

export function findStarlinkPackageOption(planId?: string): StarlinkPackageOption | undefined {
  if (!planId) return undefined;
  const normalized = planId.trim().toLowerCase().replace(/-/g, '_');
  return STARLINK_PACKAGE_OPTIONS.find((p) => p.id.toLowerCase() === normalized);
}

export const BD_RENTAL_ACTIVATION_BASE_BDT = 2800;

export interface RetailerApplicationRecord {
  id: string;
  reference: string;
  status: RetailerAccountStatus;
  contactName: string;
  businessName: string;
  countryIso2: string;
  countrySlug: string;
  countryName: string;
  region: string;
  businessAddress: string;
  email: string;
  phone: string;
  whatsapp: string;
  salesChannel: string;
  storeCount?: number;
  websiteOrSocial?: string;
  expectedVolume: string;
  productsOfInterest: string[];
  storefrontPhotoName?: string;
  /** Private base64 thumbnail stored privately on server only (never served publicly without auth) */
  storefrontPhotoData?: string;
  distributorInfo?: string;
  acceptedPolicyAt: string;
  preferredLang: string;
  /** Retailer commission rate percentage (10% to 15% based on retailer tier or agreement) */
  commissionRatePercent?: number;
  commissionTier?: 'Standard (10%)' | 'Silver (12%)' | 'Gold Partner (15%)';
  adminNotes?: string;
  passwordHash?: string;
  passwordSalt?: string;
  inviteTokenHash?: string;
  inviteTokenExpiresAt?: string;
  inviteTokenUsedAt?: string;
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
}

export interface RetailerOrderPricingSnapshot {
  currency: 'BDT' | 'USD';
  orderMode: OrderModeType;
  quantity: number;
  commissionRatePercent: number;
  qualifyingHardwareAmountMinor: number;
  hardwareListPriceMinor: number;
  listPriceMinor: number;
  sellingPriceMinor: number;
  firstMonthSubscriptionMinor: number;
  subscriptionMinor: number;
  activationFeeMinor: number;
  shippingMinor: number;
  taxMinor: number;
  customerTotalMinor: number;
  baseCommissionMinor: number;
  markupProfitMinor: number;
  commissionMinor: number;
  commissionRuleLabel: string;
}

export interface RetailerDropshipOrder {
  id: string;
  orderRef: string;
  orderNumber: string;
  orderSource: 'retailer_portal' | 'customer_checkout';
  retailerId: string | null;
  retailerBusinessName: string;
  retailerContactPhone?: string;
  countryIso2: string;
  destinationCountryIso2: string;
  countryName: string;
  currency: 'BDT' | 'USD';
  productId: string;
  sku: string;
  productName: string;
  kitName: string;
  quantity: number;
  productImage: string;
  orderMode: OrderModeType;
  selectedPlanId?: string;
  selectedPlanName?: string;
  packageName?: string;
  /** Customer-owned Starlink setup email ONLY (never password!) */
  starlinkSetupEmail?: string;
  serviceAddress?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: string;
  paymentStatus: 'unpaid' | 'pending_verification' | 'paid' | 'refunded';
  fulfillmentStatus: 'pending' | 'packed' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
  activationStatus: ActivationQueueStatus;
  officialStarlinkEmailTriggered?: boolean;
  officialStarlinkEmailSent?: boolean;
  activationNote?: string;
  courierName?: string;
  trackingNumber?: string;
  steadfast?: SteadfastShipmentRecord;
  pricing: RetailerOrderPricingSnapshot;
  commissionStatus: 'pending' | 'available' | 'reversed' | 'none';
  commissionReleasedAt?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionLedgerEntry {
  id: string;
  retailerId: string;
  orderId?: string;
  payoutId?: string;
  currency: 'BDT' | 'USD';
  type: 'commission_pending' | 'commission_released' | 'refund_reversal' | 'payout_reserved' | 'payout_released_failed' | 'payout_paid';
  amountMinor: number;
  note: string;
  createdAt: string;
}

export interface RetailerPayoutRequest {
  id: string;
  payoutRef: string;
  retailerId: string;
  retailerBusinessName: string;
  currency: 'BDT' | 'USD';
  amountMinor: number;
  method: 'bKash' | 'Nagad' | 'Bank Transfer';
  accountDetails: string;
  accountNumber?: string;
  accountName?: string;
  bankDetails?: string;
  status: 'processing' | 'paid' | 'failed';
  idempotencyKey?: string;
  providerReference?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QueuedRetailerEmailJob {
  id: string;
  idempotencyKey: string;
  to: string;
  subject: string;
  status: 'queued' | 'sent' | 'failed';
  attempts: number;
  lastError?: string;
  createdAt: string;
  sentAt?: string;
}

export interface RetailerSystemState {
  nextSeq: number;
  applications: RetailerApplicationRecord[];
  orders: RetailerDropshipOrder[];
  ledger: CommissionLedgerEntry[];
  payouts: RetailerPayoutRequest[];
  emailJobs: QueuedRetailerEmailJob[];
}

export interface CommissionPreviewInput {
  productId: string;
  orderMode: OrderModeType;
  countryIso2: string;
  sellingPriceBdt: number;
  quantity?: number;
  commissionRatePercent?: number;
  selectedPlanId?: string;
  shippingBdt?: number;
  taxBdt?: number;
  liveCatalogProducts?: Record<string, { price: number; name: string; category: string; image?: string }>;
}

/**
 * Authoritative server-side minor-unit pricing & commission calculation.
 * Purchase kits:
 *   - Minimum default selling price = live DSLink hardware list price * quantity.
 *   - Commission = (10%–15% by retailer tier/agreement) of qualifying hardware list price + 100% of markup above list price.
 *   - Excludes shipping, tax, subscriptions, and activation fees from hardware commission.
 * Bangladesh Rental:
 *   - Base = ৳2,800 one-time activation + selected first month's subscription.
 *   - Commission = rental package selling price - base.
 */
export function calculateRetailerOrderPricing(input: CommissionPreviewInput): {
  ok: true;
  snapshot: RetailerOrderPricingSnapshot;
  plan?: StarlinkPackageOption;
} | { ok: false; error: string } {
  const catalog = input.liveCatalogProducts || DEFAULT_CENTRAL_PRODUCTS;
  const prod = catalog[input.productId];
  if (!prod) {
    return { ok: false, error: `Unknown product SKU: ${input.productId}` };
  }

  const quantity = Math.max(1, Math.min(50, Math.round(Number(input.quantity || 1))));
  const commissionRatePercent = Math.min(15, Math.max(10, Number(input.commissionRatePercent || 10)));
  const isBd = input.countryIso2.toUpperCase() === 'BD';
  const currency: 'BDT' | 'USD' = isBd ? 'BDT' : 'USD';
  const bdtToUsd = 122;
  const toMinor = (bdtAmount: number) =>
    currency === 'BDT'
      ? Math.round(bdtAmount * 100)
      : Math.round((bdtAmount / bdtToUsd) * 100);

  const plan = findStarlinkPackageOption(input.selectedPlanId);

  if (input.orderMode === 'bd_rental') {
    if (!isBd) {
      return { ok: false, error: 'Bangladesh Rental is available only in Bangladesh (BD).' };
    }
    if (input.productId !== 'starlink-rental-kit') {
      return {
        ok: false,
        error: 'Rental is available only for Starlink Standard 4X.',
      };
    }
    if (!plan || !plan.eligibleFor.includes('bd_rental')) {
      return {
        ok: false,
        error: 'একটি সার্ভিস প্যাকেজ নির্বাচন করুন',
      };
    }
    const rentalPlan = plan;
    const activationMinor = BD_RENTAL_ACTIVATION_BASE_BDT * 100 * quantity;
    const subMinor = rentalPlan.monthlyFeeBdt * 100 * quantity;
    const baseMinor = activationMinor + subMinor;
    const rawSellMinor = Math.round(Number(input.sellingPriceBdt || 0) * 100);
    const sellingMinor = rawSellMinor > 0 ? rawSellMinor : baseMinor;
    if (sellingMinor < baseMinor) {
      return {
        ok: false,
        error: `Rental selling price must be at least ৳${(baseMinor / 100).toLocaleString('en-US')} (৳2,800 activation + ৳${rentalPlan.monthlyFeeBdt.toLocaleString('en-US')} first month plan).`,
      };
    }
    const shippingMinor = Math.max(0, Math.round(Number(input.shippingBdt ?? 0) * 100));
    const taxMinor = Math.max(0, Math.round(Number(input.taxBdt ?? 0) * 100));
    const commissionMinor = sellingMinor - baseMinor;
    const customerTotalMinor = sellingMinor + shippingMinor + taxMinor;

    return {
      ok: true,
      plan: rentalPlan,
      snapshot: {
        currency: 'BDT',
        orderMode: 'bd_rental',
        quantity,
        commissionRatePercent,
        qualifyingHardwareAmountMinor: 0,
        hardwareListPriceMinor: baseMinor,
        listPriceMinor: baseMinor,
        sellingPriceMinor: sellingMinor,
        firstMonthSubscriptionMinor: subMinor,
        subscriptionMinor: subMinor,
        activationFeeMinor: activationMinor,
        shippingMinor,
        taxMinor,
        customerTotalMinor,
        baseCommissionMinor: 0,
        markupProfitMinor: commissionMinor,
        commissionMinor,
        commissionRuleLabel: `BD Rental: Selling price minus ৳2,800 activation & ৳${rentalPlan.monthlyFeeBdt.toLocaleString('en-US')} first-month plan`,
      },
    };
  }

  // Purchase kit (Option A: kit_with_activation or Option B: kit_only)
  const unitListPriceMinor = toMinor(prod.price);
  const listPriceMinor = unitListPriceMinor * quantity;
  const rawSellMinor = Math.round(Number(input.sellingPriceBdt || 0) * 100);
  const sellingMinor = rawSellMinor > 0 ? rawSellMinor : listPriceMinor;
  if (sellingMinor < listPriceMinor) {
    return {
      ok: false,
      error: `Hardware selling price cannot be below the live DSLink hardware list price (${currency} ${(listPriceMinor / 100).toLocaleString('en-US')}).`,
    };
  }

  let subMinor = 0;
  let activationFeeMinor = 0;
  let selectedPlan: StarlinkPackageOption | undefined;

  if (input.orderMode === 'kit_with_activation') {
    if (!plan) {
      return { ok: false, error: 'Please select an eligible Starlink subscription package for Kit + Package & Activation.' };
    }
    selectedPlan = plan;
    subMinor = toMinor(plan.monthlyFeeBdt) * quantity;
    activationFeeMinor = 0;
  }

  const defaultShipBdt = isBd ? 0 : 2500;
  const shippingMinor =
    input.shippingBdt !== undefined
      ? Math.max(0, Math.round(Number(input.shippingBdt) * 100))
      : toMinor(defaultShipBdt);
  const taxMinor = Math.max(0, Math.round(Number(input.taxBdt ?? 0) * 100));

  // Commission = (commissionRatePercent: 10% to 15%) of qualifying hardware list price + 100% of markup above list price
  // Strictly excludes shipping, tax, subscriptions, and activation/service charges
  const baseCommissionMinor = Math.round(listPriceMinor * (commissionRatePercent / 100));
  const markupProfitMinor = Math.max(0, sellingMinor - listPriceMinor);
  const commissionMinor = baseCommissionMinor + markupProfitMinor;
  const customerTotalMinor = sellingMinor + subMinor + activationFeeMinor + shippingMinor + taxMinor;

  return {
    ok: true,
    plan: selectedPlan,
    snapshot: {
      currency,
      orderMode: input.orderMode,
      quantity,
      commissionRatePercent,
      qualifyingHardwareAmountMinor: listPriceMinor,
      hardwareListPriceMinor: listPriceMinor,
      listPriceMinor,
      sellingPriceMinor: sellingMinor,
      firstMonthSubscriptionMinor: subMinor,
      subscriptionMinor: subMinor,
      activationFeeMinor,
      shippingMinor,
      taxMinor,
      customerTotalMinor,
      baseCommissionMinor,
      markupProfitMinor,
      commissionMinor,
      commissionRuleLabel: `${commissionRatePercent}% of hardware list price + 100% of markup above list price (shipping/tax/subscription excluded)`,
    },
  };
}

export function formatMinorCurrency(amountMinor: number, currency: 'BDT' | 'USD'): string {
  const major = amountMinor / 100;
  if (currency === 'USD') {
    return `$${major.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `৳${Math.round(major).toLocaleString('en-US')}`;
}

export interface RetailerCurrencyBalanceSummary {
  pendingMinor: number;
  availableMinor: number;
  reservedMinor: number;
  reservedPayoutMinor: number;
  paidMinor: number;
  reversedMinor: number;
  totalEarnedMinor: number;
}

export function computeRetailerBalances(
  retailerId: string,
  ledger: CommissionLedgerEntry[],
  payouts: RetailerPayoutRequest[] = []
): Record<'BDT' | 'USD', RetailerCurrencyBalanceSummary> {
  const balances: Record<'BDT' | 'USD', RetailerCurrencyBalanceSummary> = {
    BDT: {
      pendingMinor: 0,
      availableMinor: 0,
      reservedMinor: 0,
      reservedPayoutMinor: 0,
      paidMinor: 0,
      reversedMinor: 0,
      totalEarnedMinor: 0,
    },
    USD: {
      pendingMinor: 0,
      availableMinor: 0,
      reservedMinor: 0,
      reservedPayoutMinor: 0,
      paidMinor: 0,
      reversedMinor: 0,
      totalEarnedMinor: 0,
    },
  };
  const chronologicalLedger = [...ledger].reverse();
  for (const entry of chronologicalLedger) {
    if (entry.retailerId !== retailerId) continue;
    const b = balances[entry.currency];
    if (!b) continue;
    switch (entry.type) {
      case 'commission_pending':
        b.pendingMinor += entry.amountMinor;
        break;
      case 'commission_released':
        b.pendingMinor = Math.max(0, b.pendingMinor - entry.amountMinor);
        b.availableMinor += entry.amountMinor;
        b.totalEarnedMinor += entry.amountMinor;
        break;
      case 'refund_reversal':
        b.reversedMinor += Math.abs(entry.amountMinor);
        if (entry.note.includes('[from_pending]')) {
          b.pendingMinor = Math.max(0, b.pendingMinor - Math.abs(entry.amountMinor));
        } else {
          b.availableMinor = Math.max(0, b.availableMinor - Math.abs(entry.amountMinor));
          b.totalEarnedMinor = Math.max(0, b.totalEarnedMinor - Math.abs(entry.amountMinor));
        }
        break;
      case 'payout_reserved':
        b.availableMinor = Math.max(0, b.availableMinor - Math.abs(entry.amountMinor));
        b.reservedMinor += Math.abs(entry.amountMinor);
        b.reservedPayoutMinor += Math.abs(entry.amountMinor);
        break;
      case 'payout_released_failed':
        b.availableMinor += Math.abs(entry.amountMinor);
        b.reservedMinor = Math.max(0, b.reservedMinor - Math.abs(entry.amountMinor));
        b.reservedPayoutMinor = Math.max(0, b.reservedPayoutMinor - Math.abs(entry.amountMinor));
        break;
      case 'payout_paid':
        b.reservedMinor = Math.max(0, b.reservedMinor - Math.abs(entry.amountMinor));
        b.reservedPayoutMinor = Math.max(0, b.reservedPayoutMinor - Math.abs(entry.amountMinor));
        b.paidMinor += Math.abs(entry.amountMinor);
        break;
    }
  }
  // Also reconcile any paid payouts that were settled before payout_paid ledger entries existed
  for (const p of payouts) {
    if (p.retailerId !== retailerId || p.status !== 'paid') continue;
    const hasPaidLedgerEntry = ledger.some(
      (l) => l.retailerId === retailerId && l.payoutId === p.id && l.type === 'payout_paid'
    );
    if (!hasPaidLedgerEntry) {
      const b = balances[p.currency];
      if (b) {
        b.reservedMinor = Math.max(0, b.reservedMinor - p.amountMinor);
        b.reservedPayoutMinor = Math.max(0, b.reservedPayoutMinor - p.amountMinor);
        b.paidMinor += p.amountMinor;
      }
    }
  }
  return balances;
}

function hashPasswordScrypt(password: string, salt?: string): { hash: string; salt: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { hash: derived, salt: useSalt };
}

function verifyPasswordScrypt(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

const SESSION_SIGNING_SECRET =
  process.env.RETAILER_SESSION_SECRET ||
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

function issueRetailerBearerToken(retailerId: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      rid: retailerId,
      email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyRetailerBearerToken(token?: string | null): { rid: string; email: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.rid || !parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return { rid: String(parsed.rid), email: String(parsed.email || '') };
  } catch {
    return null;
  }
}

export function buildRetailerParcelLabelHtml(order: RetailerDropshipOrder): string {
  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  // Strictly hide internal DSLink wholesale price and retailer commission from parcel label & packing slip!
  const modeLabel =
    order.orderMode === 'bd_rental'
      ? 'Bangladesh Rental Kit + Residential Plan'
      : order.orderMode === 'kit_with_activation'
      ? `Kit + Package & Activation (${order.selectedPlanName || 'Starlink Plan'})`
      : 'Kit Only — Without Package';

  return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Parcel Label — ${esc(order.orderRef)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 24px; background: #f8fafc; color: #0f172a; }
    .label-box { max-width: 560px; margin: 0 auto; background: #ffffff; border: 2px solid #0f172a; border-radius: 8px; padding: 20px; }
    .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 1px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 12px; }
    .tag { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; }
    .big { font-size: 18px; font-weight: 800; margin: 4px 0; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; }
    @media print { body { background: #fff; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="label-box">
    <div class="row">
      <div>
        <div class="tag">FROM (APPROVED RETAILER)</div>
        <div class="big">${esc(order.retailerBusinessName)}</div>
        <div style="font-size:12px;color:#334155;">Return &amp; Courier Desk: ${esc(order.retailerContactPhone || '+880 1326-370218')}</div>
        <div style="font-size:11px;color:#64748b;">Fulfillment Return Hub: Gulshan-1, Dhaka 1212, Bangladesh</div>
      </div>
      <div style="text-align:right;">
        <div class="tag">ORDER REF</div>
        <div class="big mono">${esc(order.orderRef)}</div>
        <div style="font-size:12px;font-weight:700;">${esc(order.countryName)}</div>
      </div>
    </div>
    <div class="row">
      <div>
        <div class="tag">SHIP TO (CUSTOMER)</div>
        <div class="big">${esc(order.customerName)}</div>
        <div style="font-size:13px;line-height:1.5;">${esc(order.deliveryAddress)}</div>
        <div style="font-size:13px;margin-top:4px;"><strong>Phone:</strong> ${esc(order.customerPhone)}</div>
      </div>
    </div>
    <div style="border-bottom:1px solid #cbd5e1;padding-bottom:12px;margin-bottom:12px;">
      <div class="tag">PACKING SLIP CONTENTS</div>
      <div style="margin-top:6px;font-size:14px;font-weight:700;">${esc(order.productName)} (SKU: ${esc(order.sku)}) × 1</div>
      <div style="font-size:12px;color:#334155;margin-top:2px;">Order Mode: ${esc(modeLabel)}</div>
      <div style="font-size:12px;color:#334155;margin-top:2px;">Payment Method: ${esc(order.paymentMethod)} · Customer Payable: <strong>${esc(formatMinorCurrency(order.pricing.customerTotalMinor, order.currency))}</strong></div>
    </div>
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-size:11px;color:#475569;">
      <span>Courier: <strong>${esc(order.courierName || (order.countryIso2 === 'BD' ? 'Steadfast Courier' : 'DHL Express / FedEx'))}</strong></span>
      <span class="mono">Tracking: <strong>${esc(order.steadfast?.trackingCode || order.trackingNumber || 'Pending Dispatch')}</strong></span>
      ${
        order.steadfast?.consignmentId
          ? `<span class="mono">Steadfast CID: <strong>#${esc(order.steadfast.consignmentId)}</strong></span>`
          : ''
      }
      ${
        order.steadfast?.milestone
          ? `<span>Status: <strong>${esc(order.steadfast.milestone)}</strong></span>`
          : ''
      }
    </div>
  </div>
  <div class="no-print" style="text-align:center;margin-top:16px;">
    <button onclick="window.print()" style="padding:10px 18px;background:#0f172a;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">Print Label / Packing Slip</button>
  </div>
</body>
</html>`;
}

export function createInitialRetailerSystemState(): RetailerSystemState {
  return {
    nextSeq: 21679,
    applications: [],
    orders: [],
    ledger: [],
    payouts: [],
    emailJobs: [],
  };
}

export interface RegisterRetailerSystemOptions {
  app: Express;
  state: RetailerSystemState;
  persistState: () => void;
  isAdminRequest: (req: Request) => boolean;
  createAdminAuthLink?: (nextPath: string) => string;
  sendTransactionalEmail: (params: { to: string; subject: string; html: string; text: string }) => Promise<{ ok: boolean; error?: string }>;
  getLiveCatalogProducts: () => Record<string, { price: number; name: string; category: string; image?: string }>;
  onSyncOrderToMainQueue?: (order: RetailerDropshipOrder) => void;
  onAuditLog?: (entry: { action: string; target: string; details: string; actor?: string }) => void;
}

function normalizeRetailerOrderRecord(o: RetailerDropshipOrder): RetailerDropshipOrder & {
  commissionRatePercent: number;
  baseCommissionMinor: number;
  markupProfitMinor: number;
  commissionMinor: number;
} {
  const commissionRatePercent = Number(o.pricing?.commissionRatePercent || 10);
  const baseCommissionMinor = Number(
    o.pricing?.baseCommissionMinor ?? o.pricing?.commissionMinor ?? 0
  );
  const markupProfitMinor = Number(o.pricing?.markupProfitMinor ?? 0);
  const commissionMinor = Number(o.pricing?.commissionMinor ?? 0);
  return {
    ...o,
    orderNumber: o.orderNumber || o.orderRef,
    destinationCountryIso2: o.destinationCountryIso2 || o.countryIso2,
    kitName: o.kitName || o.productName,
    quantity: Math.max(1, Number(o.quantity || o.pricing?.quantity || 1)),
    packageName: o.packageName || o.selectedPlanName,
    officialStarlinkEmailSent: Boolean(o.officialStarlinkEmailSent ?? o.officialStarlinkEmailTriggered),
    commissionRatePercent,
    baseCommissionMinor,
    markupProfitMinor,
    commissionMinor,
    pricing: {
      ...o.pricing,
      quantity: Math.max(1, Number(o.pricing?.quantity || o.quantity || 1)),
      commissionRatePercent,
      qualifyingHardwareAmountMinor: Number(
        o.pricing?.qualifyingHardwareAmountMinor ?? o.pricing?.hardwareListPriceMinor ?? 0
      ),
      listPriceMinor: Number(o.pricing?.listPriceMinor ?? o.pricing?.hardwareListPriceMinor ?? 0),
      subscriptionMinor: Number(
        o.pricing?.subscriptionMinor ?? o.pricing?.firstMonthSubscriptionMinor ?? 0
      ),
      baseCommissionMinor,
      markupProfitMinor,
      commissionMinor,
    },
  };
}

function mapPublicApplicationStatus(status: RetailerAccountStatus): {
  statusKey: 'pending' | 'needs_info' | 'approved' | 'declined';
  statusLabel: string;
} {
  switch (status) {
    case 'details_requested':
      return { statusKey: 'needs_info', statusLabel: 'Needs Information' };
    case 'approved_awaiting_password':
    case 'active':
      return { statusKey: 'approved', statusLabel: 'Approved' };
    case 'rejected':
    case 'suspended':
      return { statusKey: 'declined', statusLabel: 'Declined' };
    case 'pending_activation':
    case 'verified':
    default:
      return { statusKey: 'pending', statusLabel: 'Pending Review' };
  }
}

export function registerRetailerSystemRoutes(opts: RegisterRetailerSystemOptions) {
  const {
    app,
    state,
    persistState,
    isAdminRequest,
    createAdminAuthLink,
    sendTransactionalEmail,
    getLiveCatalogProducts,
    onSyncOrderToMainQueue,
    onAuditLog,
  } = opts;

  const recordAudit = (action: string, target: string, details: string, actor = 'system') => {
    if (onAuditLog) {
      try {
        onAuditLog({ action, target, details, actor });
      } catch {
        // non-blocking
      }
    }
  };

  const syncOrderToMainQueue = (order: RetailerDropshipOrder) => {
    if (onSyncOrderToMainQueue) {
      try {
        onSyncOrderToMainQueue(normalizeRetailerOrderRecord(order));
      } catch {
        // non-blocking
      }
    }
  };

  const nextId = (prefix: string) => {
    const seq = state.nextSeq++;
    return `${prefix}-${seq}`;
  };

  // Post-commit idempotent async email queue
  const enqueueEmail = (idempotencyKey: string, to: string, msg: BrandedEmailMessage) => {
    if (!to || !to.includes('@')) return;
    const existing = state.emailJobs.find((j) => j.idempotencyKey === idempotencyKey);
    if (existing) return; // Safe retry: never duplicate!

    const job: QueuedRetailerEmailJob = {
      id: `EML-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      idempotencyKey,
      to,
      subject: msg.subject,
      status: 'queued',
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    state.emailJobs.unshift(job);
    if (state.emailJobs.length > 500) state.emailJobs.length = 500;
    persistState();

    // Dispatch asynchronously after state commit
    setImmediate(async () => {
      job.attempts += 1;
      try {
        const res = await sendTransactionalEmail({
          to,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
        });
        job.status = res.ok ? 'sent' : 'failed';
        if (res.ok) {
          job.sentAt = new Date().toISOString();
        } else {
          job.lastError = res.error || 'Email delivery failed';
        }
      } catch (err: any) {
        job.status = 'failed';
        job.lastError = err?.message || 'Unexpected email error';
      }
      persistState();
    });
  };

  const getPublicOrigin = (req: Request) => {
    const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || 'devsparksoft.com.bd')
      .toString()
      .split(',')[0]
      .trim();
    const hostWithoutPort = rawHost.split(':')[0].toLowerCase();
    const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https')
      .toString()
      .split(',')[0]
      .trim();
    if (hostWithoutPort === 'localhost' || hostWithoutPort === '127.0.0.1') {
      return `http://${rawHost}`;
    }
    if (
      hostWithoutPort === 'devsparksoft.com.bd' ||
      hostWithoutPort.endsWith('.devsparksoft.com.bd') ||
      hostWithoutPort === 'dslink.cyou' ||
      hostWithoutPort.endsWith('.dslink.cyou')
    ) {
      return 'https://devsparksoft.com.bd';
    }
    return `${proto}://${rawHost}`;
  };

  const authenticateActiveRetailer = (
    req: Request,
    res: Response
  ): RetailerApplicationRecord | null => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = verifyRetailerBearerToken(token);
    if (!decoded) {
      res.status(401).json({ success: false, error: 'Authentication required. Please log in to the Retailer Portal.' });
      return null;
    }
    const account = state.applications.find((a) => a.id === decoded.rid);
    if (!account) {
      res.status(401).json({ success: false, error: 'Retailer account not found.' });
      return null;
    }
    if (account.status !== 'active') {
      res.status(403).json({
        success: false,
        error: `Account status is ${account.status}. Dashboard, ordering, and payout access require an Active account.`,
      });
      return null;
    }
    return account;
  };

  // Public Geo + Country Directory API
  app.get('/api/retailer/countries', (req, res) => {
    const rawCountryHeader = String(
      req.headers['cf-ipcountry'] ||
        req.headers['x-vercel-ip-country'] ||
        req.headers['x-country-code'] ||
        ''
    )
      .trim()
      .toUpperCase();
    const detected = getCountryByIso2(rawCountryHeader) || getCountryByIso2('BD')!;
    res.json({
      success: true,
      totalCountries: ISO_COUNTRIES.length,
      detectedCountry: {
        iso2: detected.iso2,
        slug: detected.slug,
        name: detected.name,
        defaultLang: detected.defaultLang,
      },
      countries: ISO_COUNTRIES,
    });
  });

  // Public Retailer Application Status Lookup (by reference number and/or email)
  app.get('/api/retailer/applications/status', (req, res) => {
    const reference = String(req.query.reference || req.query.ref || '').trim().toUpperCase();
    const email = String(req.query.email || '').trim().toLowerCase();

    if (!reference && !email) {
      return res.status(400).json({
        success: false,
        error: 'Provide your application reference number or registered email address.',
      });
    }

    const match = state.applications.find((a) => {
      if (reference && email) {
        return a.reference.toUpperCase() === reference && a.email.toLowerCase() === email;
      }
      if (reference) {
        return a.reference.toUpperCase() === reference;
      }
      return a.email.toLowerCase() === email;
    });

    if (!match) {
      return res.status(404).json({
        success: false,
        error: 'No retailer application found matching that reference or email.',
      });
    }

    const mapped = mapPublicApplicationStatus(match.status);
    return res.json({
      success: true,
      application: {
        reference: match.reference,
        referenceNumber: match.reference,
        businessName: match.businessName,
        countryName: match.countryName,
        internalStatus: match.status,
        status: mapped.statusKey,
        statusLabel: mapped.statusLabel,
        adminNote: match.status === 'details_requested' ? match.adminNotes : undefined,
        createdAt: match.createdAt,
        updatedAt: match.updatedAt,
      },
    });
  });

  // Public Retailer Application Submission (FREE, zero cost, idempotent on retries)
  app.post('/api/retailer/applications', (req, res) => {
    const b = req.body || {};
    const contactName = String(b.contactName || '').trim();
    const businessName = String(b.businessName || '').trim();
    const countryInput = String(b.country || b.countryIso2 || b.countrySlug || '').trim();
    const region = String(
      b.region || b.regionCity || b.districtOrCity || b.city || b.district || ''
    ).trim();
    const businessAddress = String(b.businessAddress || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || b.whatsapp || '').trim();
    const whatsapp = String(b.whatsapp || b.phone || '').trim();
    const salesChannel = String(
      b.salesChannel ||
        (Array.isArray(b.sellingChannels) ? b.sellingChannels.join(', ') : b.sellingChannels) ||
        ''
    ).trim();
    const expectedVolume = String(
      b.expectedVolume || b.expectedMonthlyVolume || b.estimatedMonthlyOrderVolume || ''
    ).trim();
    const productsOfInterest = Array.isArray(b.productsOfInterest)
      ? b.productsOfInterest.map((p: unknown) => String(p).trim()).filter(Boolean)
      : [];
    const acceptedPolicy = b.acceptedPolicy === undefined ? true : Boolean(b.acceptedPolicy);

    if (
      !contactName ||
      !businessName ||
      !countryInput ||
      !region ||
      !businessAddress ||
      !email ||
      !email.includes('@') ||
      !phone ||
      !whatsapp ||
      !salesChannel ||
      !expectedVolume
    ) {
      return res.status(400).json({
        success: false,
        error: 'Please complete all required application fields.',
      });
    }
    if (!acceptedPolicy) {
      return res.status(400).json({
        success: false,
        error: 'You must accept the DSLink Retailer Program Policy and Privacy Policy.',
      });
    }

    const countryRec =
      getCountryByIso2(countryInput) ||
      getCountryBySlug(countryInput) ||
      ISO_COUNTRIES.find((c) => c.name.toLowerCase() === countryInput.toLowerCase());
    if (!countryRec) {
      return res.status(400).json({ success: false, error: 'Please select a valid country or territory.' });
    }

    // Duplicate prevention:
    // - If an active account already exists for this email, return 409.
    // - If a pending application already exists for this email + same businessName (retry), return the existing receipt idempotently.
    // - If a pending application exists for this email with a different businessName, return 409 with existing reference.
    const existing = state.applications.find((a) => a.email === email && a.status !== 'rejected');
    if (existing) {
      if (
        existing.status !== 'active' &&
        existing.businessName.toLowerCase() === businessName.toLowerCase()
      ) {
        const mapped = mapPublicApplicationStatus(existing.status);
        return res.status(200).json({
          success: true,
          duplicatePrevented: true,
          applicationId: existing.id,
          reference: existing.reference,
          referenceNumber: existing.reference,
          status: mapped.statusKey,
          application: {
            id: existing.id,
            reference: existing.reference,
            referenceNumber: existing.reference,
            status: existing.status,
            publicStatus: mapped.statusKey,
            statusLabel: mapped.statusLabel,
            businessName: existing.businessName,
            countryName: existing.countryName,
            createdAt: existing.createdAt,
          },
        });
      }
      return res.status(409).json({
        success: false,
        error: `An application for ${email} already exists (${existing.reference} · ${existing.status}).`,
        existingReference: existing.reference,
        referenceNumber: existing.reference,
        status: existing.status,
      });
    }

    // Validate optional private storefront photo / KYC verification image (data URL image/*, max ~4MB base64)
    let storefrontPhotoName: string | undefined;
    let storefrontPhotoData: string | undefined;
    const rawPhotoInput =
      typeof b.storefrontPhotoData === 'string' && b.storefrontPhotoData.trim()
        ? b.storefrontPhotoData.trim()
        : typeof b.storefrontPhotoDataUrl === 'string' && b.storefrontPhotoDataUrl.trim()
        ? b.storefrontPhotoDataUrl.trim()
        : typeof b.kycVerificationDataUrl === 'string' && b.kycVerificationDataUrl.trim()
        ? b.kycVerificationDataUrl.trim()
        : '';
    if (rawPhotoInput) {
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawPhotoInput) || rawPhotoInput.length > 4_500_000) {
        return res.status(400).json({
          success: false,
          error: 'Storefront / KYC photo must be a JPG, PNG, or WebP image under 3MB.',
        });
      }
      storefrontPhotoData = rawPhotoInput;
      storefrontPhotoName = String(b.storefrontPhotoName || 'storefront-kyc-photo.jpg').slice(0, 120);
    }

    // Determine initial commission tier (10% Standard, 12% Silver, 15% Gold Partner based on volume/tier)
    const volUpper = expectedVolume.toLowerCase();
    const defaultCommissionRate =
      volUpper.includes('25+') || volUpper.includes('20+') || volUpper.includes('50+')
        ? 15
        : volUpper.includes('6–20') || volUpper.includes('10–25') || volUpper.includes('6-20')
        ? 12
        : 10;
    const defaultTier: RetailerApplicationRecord['commissionTier'] =
      defaultCommissionRate === 15
        ? 'Gold Partner (15%)'
        : defaultCommissionRate === 12
        ? 'Silver (12%)'
        : 'Standard (10%)';

    const now = new Date().toISOString();
    const ref = nextId('RET-APP');
    const record: RetailerApplicationRecord = {
      id: `ret_${crypto.randomBytes(6).toString('hex')}`,
      reference: ref,
      status: 'pending_activation',
      contactName,
      businessName,
      countryIso2: countryRec.iso2,
      countrySlug: countryRec.slug,
      countryName: countryRec.name,
      region,
      businessAddress,
      email,
      phone,
      whatsapp,
      salesChannel,
      storeCount: b.storeCount ? Math.max(0, Number(b.storeCount) || 0) : undefined,
      websiteOrSocial: String(b.websiteOrSocial || b.website || '').trim() || undefined,
      expectedVolume,
      productsOfInterest: productsOfInterest.length > 0 ? productsOfInterest : ['Starlink Standard 4X', 'Starlink Mini'],
      storefrontPhotoName,
      storefrontPhotoData,
      distributorInfo: String(b.distributorInfo || '').trim() || undefined,
      acceptedPolicyAt: now,
      preferredLang: String(b.lang || b.preferredLanguage || countryRec.defaultLang || 'en').toLowerCase(),
      commissionRatePercent: defaultCommissionRate,
      commissionTier: defaultTier,
      createdAt: now,
      updatedAt: now,
    };

    state.applications.unshift(record);
    persistState();
    recordAudit(
      'RETAILER_APPLICATION_SUBMITTED',
      record.reference,
      `Application submitted by ${record.businessName} (${record.email}, ${record.countryName})`,
      record.email
    );

    // Post-commit transactional emails
    const origin = getPublicOrigin(req);
    enqueueEmail(
      `app-receipt-${record.id}`,
      record.email,
      buildApplicationReceiptEmail({
        reference: record.reference,
        contactName: record.contactName,
        businessName: record.businessName,
        countryName: record.countryName,
        lang: record.preferredLang,
      })
    );
    enqueueEmail(
      `admin-app-alert-${record.id}`,
      EMAIL_ADMIN_INBOX,
      buildAdminNewApplicationAlertEmail({
        reference: record.reference,
        businessName: record.businessName,
        contactName: record.contactName,
        countryName: record.countryName,
        email: record.email,
        whatsapp: record.whatsapp,
        adminReviewUrl: createAdminAuthLink
          ? createAdminAuthLink(`/hugli/retailer-applications?app=${encodeURIComponent(record.id)}`)
          : `${origin}/hugli/retailer-applications?app=${encodeURIComponent(record.id)}`,
      })
    );

    return res.status(201).json({
      success: true,
      applicationId: record.id,
      reference: record.reference,
      referenceNumber: record.reference,
      status: 'pending',
      application: {
        id: record.id,
        reference: record.reference,
        referenceNumber: record.reference,
        status: record.status,
        publicStatus: 'pending',
        statusLabel: 'Pending Review',
        businessName: record.businessName,
        countryName: record.countryName,
        commissionRatePercent: record.commissionRatePercent,
        commissionTier: record.commissionTier,
        createdAt: record.createdAt,
      },
    });
  });

  // Verify Password Setup Link (GET)
  app.get('/api/retailer/set-password/verify', (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken || rawToken.length < 24) {
      return res.status(400).json({ success: false, valid: false, error: 'Invalid password setup link.' });
    }
    const tokenHash = sha256Hex(rawToken);
    const account = state.applications.find((a) => a.inviteTokenHash === tokenHash);
    if (!account) {
      return res.status(404).json({ success: false, valid: false, error: 'Password setup link not found or already replaced.' });
    }
    if (account.inviteTokenUsedAt) {
      return res.status(410).json({ success: false, valid: false, error: 'This single-use password setup link has already been used.' });
    }
    if (!account.inviteTokenExpiresAt || Date.now() > Date.parse(account.inviteTokenExpiresAt)) {
      return res.status(410).json({ success: false, valid: false, error: 'This password setup link has expired. Ask DSLink Admin to resend your invitation.' });
    }
    return res.json({
      success: true,
      valid: true,
      businessName: account.businessName,
      contactName: account.contactName,
      email: account.email,
      countryName: account.countryName,
    });
  });

  // Complete Single-Use Password Setup -> Mark Account Active
  app.post('/api/retailer/set-password', (req, res) => {
    const rawToken = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');
    if (!rawToken || rawToken.length < 24) {
      return res.status(400).json({ success: false, error: 'Invalid password setup token.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters long.' });
    }

    const tokenHash = sha256Hex(rawToken);
    const account = state.applications.find((a) => a.inviteTokenHash === tokenHash);
    if (!account) {
      return res.status(404).json({ success: false, error: 'Invalid or superseded password setup link.' });
    }
    if (account.inviteTokenUsedAt) {
      return res.status(410).json({ success: false, error: 'This single-use link has already been used.' });
    }
    if (!account.inviteTokenExpiresAt || Date.now() > Date.parse(account.inviteTokenExpiresAt)) {
      return res.status(410).json({ success: false, error: 'This password setup link has expired.' });
    }

    const { hash, salt } = hashPasswordScrypt(password);
    const now = new Date().toISOString();
    account.passwordHash = hash;
    account.passwordSalt = salt;
    account.inviteTokenUsedAt = now;
    account.status = 'active';
    account.activatedAt = now;
    account.updatedAt = now;
    persistState();
    recordAudit(
      'RETAILER_ACCOUNT_ACTIVATED',
      account.reference,
      `Retailer ${account.businessName} completed single-use password setup and activated portal access`,
      account.email
    );

    const origin = getPublicOrigin(req);
    enqueueEmail(
      `retailer-activated-${account.id}`,
      account.email,
      buildAccountActivatedEmail({
        contactName: account.contactName,
        businessName: account.businessName,
        portalUrl: `${origin}/retailer/portal`,
      })
    );

    const sessionToken = issueRetailerBearerToken(account.id, account.email);
    return res.json({
      success: true,
      token: sessionToken,
      retailer: {
        id: account.id,
        reference: account.reference,
        businessName: account.businessName,
        contactName: account.contactName,
        email: account.email,
        countryIso2: account.countryIso2,
        countryName: account.countryName,
        status: account.status,
        commissionRatePercent: account.commissionRatePercent || 10,
        commissionTier: account.commissionTier || 'Standard (10%)',
      },
    });
  });

  // Retailer Login (enforces Active status)
  app.post('/api/retailer/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }
    const account = state.applications.find((a) => a.email === email);
    if (!account) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }
    if (account.status !== 'active') {
      return res.status(403).json({
        success: false,
        error:
          account.status === 'pending_activation' || account.status === 'details_requested' || account.status === 'verified'
            ? 'Your application is Pending Review. Dashboard access unlocks after admin approval and password setup.'
            : account.status === 'approved_awaiting_password'
            ? 'Your account is approved! Please open your "Set your DevSpark Link password" email to activate login.'
            : `Your retailer account is currently ${account.status}. Contact DSLink support on WhatsApp (+880 1326-370218).`,
      });
    }
    if (!account.passwordHash || !account.passwordSalt || !verifyPasswordScrypt(password, account.passwordSalt, account.passwordHash)) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const token = issueRetailerBearerToken(account.id, account.email);
    return res.json({
      success: true,
      token,
      retailer: {
        id: account.id,
        reference: account.reference,
        businessName: account.businessName,
        contactName: account.contactName,
        email: account.email,
        countryIso2: account.countryIso2,
        countryName: account.countryName,
        status: account.status,
        commissionRatePercent: account.commissionRatePercent || 10,
        commissionTier: account.commissionTier || 'Standard (10%)',
      },
    });
  });

  // Authenticated Retailer Dashboard & Isolated Data
  app.get('/api/retailer/me/overview', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;

    const myOrders = state.orders
      .filter((o) => o.retailerId === retailer.id)
      .map(normalizeRetailerOrderRecord);
    const myLedger = state.ledger.filter((l) => l.retailerId === retailer.id);
    const myPayouts = state.payouts.filter((p) => p.retailerId === retailer.id);
    const balances = computeRetailerBalances(retailer.id, state.ledger, state.payouts);
    const catalog = getLiveCatalogProducts();

    res.json({
      success: true,
      retailer: {
        id: retailer.id,
        reference: retailer.reference,
        businessName: retailer.businessName,
        contactName: retailer.contactName,
        email: retailer.email,
        phone: retailer.phone,
        whatsapp: retailer.whatsapp,
        countryIso2: retailer.countryIso2,
        countrySlug: retailer.countrySlug,
        countryName: retailer.countryName,
        region: retailer.region,
        businessAddress: retailer.businessAddress,
        salesChannel: retailer.salesChannel,
        expectedVolume: retailer.expectedVolume,
        websiteOrSocial: retailer.websiteOrSocial,
        hasKycDocument: Boolean(retailer.storefrontPhotoData),
        kycFileName: retailer.storefrontPhotoName,
        commissionRatePercent: retailer.commissionRatePercent || 10,
        commissionTier: retailer.commissionTier || 'Standard (10%)',
        status: retailer.status,
        activatedAt: retailer.activatedAt,
      },
      balances,
      orders: myOrders,
      ledger: myLedger,
      payouts: myPayouts,
      packages: STARLINK_PACKAGE_OPTIONS,
      catalog: Object.values(catalog).map((p: any) => ({
        ...p,
        media: PRODUCT_MEDIA_REGISTRY[p.id] || null,
      })),
    });
  });

  // Authenticated Retailer Profile & KYC Update
  app.put('/api/retailer/me/profile', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;

    const b = req.body || {};
    if (typeof b.contactName === 'string' && b.contactName.trim()) {
      retailer.contactName = b.contactName.trim();
    }
    if (typeof b.businessName === 'string' && b.businessName.trim()) {
      retailer.businessName = b.businessName.trim();
    }
    if (typeof b.phone === 'string' && b.phone.trim()) {
      retailer.phone = b.phone.trim();
    }
    if (typeof b.whatsapp === 'string' && b.whatsapp.trim()) {
      retailer.whatsapp = b.whatsapp.trim();
    }
    if (typeof b.region === 'string' && b.region.trim()) {
      retailer.region = b.region.trim();
    } else if (typeof b.districtOrCity === 'string' && b.districtOrCity.trim()) {
      retailer.region = b.districtOrCity.trim();
    }
    if (typeof b.businessAddress === 'string' && b.businessAddress.trim()) {
      retailer.businessAddress = b.businessAddress.trim();
    }
    if (typeof b.websiteOrSocial === 'string') {
      retailer.websiteOrSocial = b.websiteOrSocial.trim() || undefined;
    } else if (typeof b.websiteOrPageUrl === 'string') {
      retailer.websiteOrSocial = b.websiteOrPageUrl.trim() || undefined;
    }

    const rawPhoto =
      typeof b.storefrontPhotoData === 'string' && b.storefrontPhotoData.trim()
        ? b.storefrontPhotoData.trim()
        : typeof b.storefrontPhotoDataUrl === 'string' && b.storefrontPhotoDataUrl.trim()
        ? b.storefrontPhotoDataUrl.trim()
        : typeof b.kycVerificationDataUrl === 'string' && b.kycVerificationDataUrl.trim()
        ? b.kycVerificationDataUrl.trim()
        : '';
    if (rawPhoto) {
      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(rawPhoto) || rawPhoto.length > 4_500_000) {
        return res.status(400).json({
          success: false,
          error: 'KYC / Storefront verification document must be a JPG, PNG, or WebP image under 3MB.',
        });
      }
      retailer.storefrontPhotoData = rawPhoto;
      retailer.storefrontPhotoName = String(b.storefrontPhotoName || 'kyc-document.jpg').slice(0, 120);
    }

    retailer.updatedAt = new Date().toISOString();
    persistState();
    recordAudit(
      'RETAILER_PROFILE_UPDATED',
      retailer.reference,
      `Retailer ${retailer.businessName} updated profile / KYC details`,
      retailer.email
    );

    return res.json({
      success: true,
      retailer: {
        id: retailer.id,
        reference: retailer.reference,
        businessName: retailer.businessName,
        contactName: retailer.contactName,
        email: retailer.email,
        phone: retailer.phone,
        whatsapp: retailer.whatsapp,
        countryIso2: retailer.countryIso2,
        countryName: retailer.countryName,
        region: retailer.region,
        businessAddress: retailer.businessAddress,
        salesChannel: retailer.salesChannel,
        expectedVolume: retailer.expectedVolume,
        websiteOrSocial: retailer.websiteOrSocial,
        hasKycDocument: Boolean(retailer.storefrontPhotoData),
        kycFileName: retailer.storefrontPhotoName,
        commissionRatePercent: retailer.commissionRatePercent || 10,
        commissionTier: retailer.commissionTier || 'Standard (10%)',
        status: retailer.status,
      },
    });
  });

  // Live Commission & Total Preview (also usable by checkout/retailer UI)
  app.post('/api/retailer/pricing-preview', (req, res) => {
    const b = req.body || {};
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = verifyRetailerBearerToken(token);
    const activeAccount = decoded ? state.applications.find((a) => a.id === decoded.rid) : undefined;
    const commissionRatePercent = Number(
      b.commissionRatePercent || activeAccount?.commissionRatePercent || 10
    );

    const orderMode = (b.orderMode || 'kit_only') as OrderModeType;
    const rawProductId = String(b.productId || b.kitProductId || '');
    const productId = orderMode === 'bd_rental' ? 'starlink-rental-kit' : rawProductId;
    const countryIso2 = String(b.countryIso2 || b.destinationCountryIso2 || 'BD').toUpperCase();
    const selectedPlanId = b.selectedPlanId || b.packageId ? String(b.selectedPlanId || b.packageId) : undefined;

    const result = calculateRetailerOrderPricing({
      productId,
      orderMode,
      countryIso2,
      quantity: Number(b.quantity || 1),
      commissionRatePercent,
      sellingPriceBdt: Number(b.sellingPrice ?? b.sellingPriceBdt ?? 0),
      selectedPlanId,
      shippingBdt: b.shippingAmount !== undefined ? Number(b.shippingAmount) : undefined,
      taxBdt: b.taxAmount !== undefined ? Number(b.taxAmount) : undefined,
      liveCatalogProducts: getLiveCatalogProducts(),
    });
    if (!result.ok) {
      return res.status(400).json({
        success: false,
        error: result.error,
        ...(result.error === 'একটি সার্ভিস প্যাকেজ নির্বাচন করুন'
          ? { fieldErrors: { servicePlan: 'একটি সার্ভিস প্যাকেজ নির্বাচন করুন' } }
          : {}),
      });
    }
    return res.json({ success: true, pricing: result.snapshot, plan: result.plan });
  });

  // Authenticated Retailer Create Order (Dropshipping -> synced to main DSLink order queue)
  app.post('/api/retailer/me/orders', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;

    const b = req.body || {};
    const idempotencyKey = typeof b.idempotencyKey === 'string' && b.idempotencyKey.trim()
      ? `${retailer.id}:${b.idempotencyKey.trim()}`
      : undefined;
    if (idempotencyKey) {
      const existingOrder = state.orders.find((o) => o.idempotencyKey === idempotencyKey);
      if (existingOrder) {
        return res.json({
          success: true,
          order: normalizeRetailerOrderRecord(existingOrder),
          duplicatePrevented: true,
        });
      }
    }

    const orderMode = (b.orderMode || 'kit_only') as OrderModeType;
    if (!['kit_with_activation', 'kit_only', 'bd_rental'].includes(orderMode)) {
      return res.status(400).json({ success: false, error: 'Invalid orderMode.' });
    }

    const countryIso2 = String(
      b.countryIso2 || b.destinationCountryIso2 || retailer.countryIso2 || 'BD'
    ).toUpperCase();
    const countryRec = getCountryByIso2(countryIso2) || getCountryByIso2('BD')!;
    const rawProductId = String(b.productId || b.kitProductId || '');
    const productId = orderMode === 'bd_rental' ? 'starlink-rental-kit' : rawProductId;
    const quantity = Math.max(1, Math.min(50, Math.round(Number(b.quantity || 1))));

    const customerName = String(b.customerName || '').trim();
    const customerEmail = String(b.customerEmail || '').trim().toLowerCase();
    const customerPhone = String(b.customerPhone || '').trim();
    const deliveryAddress = String(b.deliveryAddress || '').trim();
    const paymentMethod = String(b.paymentMethod || (orderMode === 'bd_rental' ? 'Advance Bangla QR / Bank' : 'COD')).trim();

    if (!customerName || !customerEmail || !customerPhone || !deliveryAddress) {
      return res.status(400).json({
        success: false,
        error: 'Customer name, email, phone, and delivery address are required.',
      });
    }

    // Security safeguard: explicitly reject any Starlink password field if ever submitted
    if (b.starlinkPassword || b.starlink_password) {
      return res.status(400).json({
        success: false,
        error: 'DSLink never collects or stores Starlink passwords. Only provide the customer-owned Starlink setup email.',
      });
    }

    if (orderMode === 'bd_rental' && paymentMethod.toLowerCase().includes('cod')) {
      return res.status(400).json({
        success: false,
        error: 'Cash on Delivery (COD) is disabled for Bangladesh Rental. Advance payment is required.',
      });
    }
    if (countryIso2 !== 'BD' && paymentMethod.toLowerCase().includes('cod')) {
      return res.status(400).json({
        success: false,
        error: 'Cash on Delivery (COD) is available only in Bangladesh.',
      });
    }

    const starlinkSetupEmail =
      orderMode === 'kit_with_activation' || orderMode === 'bd_rental'
        ? String(b.starlinkSetupEmail || customerEmail).trim().toLowerCase()
        : undefined;
    const serviceAddress =
      orderMode === 'kit_with_activation' || orderMode === 'bd_rental'
        ? String(b.serviceAddress || deliveryAddress).trim()
        : undefined;

    if ((orderMode === 'kit_with_activation' || orderMode === 'bd_rental') && (!starlinkSetupEmail || !starlinkSetupEmail.includes('@'))) {
      return res.status(400).json({
        success: false,
        error: 'A valid customer-owned Starlink setup email is required for Package & Activation orders.',
      });
    }

    const catalog = getLiveCatalogProducts();
    const selectedPlanId = b.selectedPlanId || b.packageId ? String(b.selectedPlanId || b.packageId) : undefined;
    const calc = calculateRetailerOrderPricing({
      productId,
      orderMode,
      countryIso2,
      quantity,
      commissionRatePercent: retailer.commissionRatePercent || 10,
      sellingPriceBdt: Number(b.sellingPrice ?? b.sellingPriceBdt ?? 0),
      selectedPlanId,
      shippingBdt: b.shippingAmount !== undefined ? Number(b.shippingAmount) : undefined,
      taxBdt: b.taxAmount !== undefined ? Number(b.taxAmount) : undefined,
      liveCatalogProducts: catalog,
    });
    if (orderMode === 'bd_rental' && rawProductId && rawProductId !== 'starlink-rental-kit') {
      return res.status(400).json({
        success: false,
        error: 'Rental is available only for Starlink Standard 4X.',
      });
    }
    if (!calc.ok) {
      return res.status(400).json({
        success: false,
        error: calc.error,
        ...(calc.error === 'একটি সার্ভিস প্যাকেজ নির্বাচন করুন'
          ? { fieldErrors: { servicePlan: 'একটি সার্ভিস প্যাকেজ নির্বাচন করুন' } }
          : {}),
      });
    }

    const prod = catalog[productId];
    const media = PRODUCT_MEDIA_REGISTRY[productId];
    const now = new Date().toISOString();
    const orderRef = nextId('DSL-RET');

    const order: RetailerDropshipOrder = {
      id: `rord_${crypto.randomBytes(6).toString('hex')}`,
      orderRef,
      orderNumber: orderRef,
      orderSource: 'retailer_portal',
      retailerId: retailer.id,
      retailerBusinessName: retailer.businessName,
      retailerContactPhone: retailer.phone,
      countryIso2: countryRec.iso2,
      destinationCountryIso2: countryRec.iso2,
      countryName: countryRec.name,
      currency: calc.snapshot.currency,
      productId,
      sku: media?.sku || productId.toUpperCase(),
      productName: prod?.name || productId,
      kitName: prod?.name || productId,
      quantity,
      productImage: media?.primaryPhoto?.fallbackSrc || '',
      orderMode,
      selectedPlanId: calc.plan?.id,
      selectedPlanName: calc.plan?.name,
      packageName: calc.plan?.name,
      starlinkSetupEmail,
      serviceAddress,
      customerName,
      customerEmail,
      customerPhone,
      deliveryAddress,
      paymentMethod,
      paymentStatus: 'pending_verification',
      fulfillmentStatus: 'pending',
      activationStatus: orderMode === 'kit_only' ? 'not_applicable' : 'awaiting_review',
      officialStarlinkEmailTriggered: false,
      officialStarlinkEmailSent: false,
      pricing: calc.snapshot,
      commissionStatus: calc.snapshot.commissionMinor > 0 ? 'pending' : 'none',
      idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };

    state.orders.unshift(order);
    if (order.pricing.commissionMinor > 0) {
      state.ledger.unshift({
        id: `led_${crypto.randomBytes(6).toString('hex')}`,
        retailerId: retailer.id,
        orderId: order.id,
        currency: order.currency,
        type: 'commission_pending',
        amountMinor: order.pricing.commissionMinor,
        note: `Pending commission for ${order.orderRef} (${order.pricing.commissionRuleLabel})`,
        createdAt: now,
      });
    }
    persistState();
    syncOrderToMainQueue(order);
    recordAudit(
      'RETAILER_ORDER_CREATED',
      order.orderRef,
      `Retailer ${retailer.businessName} (${retailer.id}) placed ${order.orderMode} order for ${order.customerName} (${order.countryIso2})`,
      retailer.email
    );

    const origin = getPublicOrigin(req);
    const modeLabel =
      order.orderMode === 'bd_rental'
        ? 'Bangladesh Rental'
        : order.orderMode === 'kit_with_activation'
        ? 'Kit + Package & Activation'
        : 'Kit Only — Without Package';

    // Admin alert to taksidwalid150@gmail.com
    enqueueEmail(
      `admin-ret-order-${order.id}`,
      EMAIL_ADMIN_INBOX,
      buildAdminNewRetailerOrderAlertEmail({
        orderRef: order.orderRef,
        retailerBusinessName: retailer.businessName,
        countryName: order.countryName,
        orderModeLabel: modeLabel,
        productName: order.productName,
        customerTotalFormatted: formatMinorCurrency(order.pricing.customerTotalMinor, order.currency),
        commissionFormatted: formatMinorCurrency(order.pricing.commissionMinor, order.currency),
        adminOrderUrl: createAdminAuthLink
          ? createAdminAuthLink(`/hugli/retailer-orders?order=${encodeURIComponent(order.id)}`)
          : `${origin}/hugli/retailer-orders?order=${encodeURIComponent(order.id)}`,
      })
    );

    // Customer confirmation email (mode-aware)
    enqueueEmail(
      `cust-ret-order-${order.id}`,
      order.customerEmail,
      buildOrderModeCustomerEmail({
        orderRef: order.orderRef,
        customerName: order.customerName,
        productName: order.productName,
        productImageUrl: order.productImage ? toAbsoluteMediaUrl(order.productImage) : undefined,
        orderMode: order.orderMode,
        planName: order.selectedPlanName,
        totalFormatted: formatMinorCurrency(order.pricing.customerTotalMinor, order.currency),
        senderBrandName: retailer.businessName,
      })
    );

    return res.status(201).json({ success: true, order: normalizeRetailerOrderRecord(order) });
  });

  // Strict Retailer Record Isolation: Fetch single order OR branded parcel label
  app.get('/api/retailer/me/orders/:orderId', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;
    const order = state.orders.find((o) => o.id === req.params.orderId || o.orderRef === req.params.orderId);
    if (!order || order.retailerId !== retailer.id) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    return res.json({ success: true, order: normalizeRetailerOrderRecord(order) });
  });

  app.get('/api/retailer/me/orders/:orderId/label', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;
    const order = state.orders.find((o) => o.id === req.params.orderId || o.orderRef === req.params.orderId);
    if (!order || order.retailerId !== retailer.id) {
      return res.status(404).send('Order not found');
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.send(buildRetailerParcelLabelHtml(order));
  });

  // Atomic Withdraw Now (bKash, Nagad, Bank Transfer) with duplicate prevention
  app.post('/api/retailer/me/payouts', (req, res) => {
    const retailer = authenticateActiveRetailer(req, res);
    if (!retailer) return;

    const b = req.body || {};
    const currency: 'BDT' | 'USD' = b.currency === 'USD' ? 'USD' : 'BDT';
    const method = String(b.method || '').trim() as RetailerPayoutRequest['method'];
    const accountNumber = String(b.accountNumber || '').trim();
    const accountName = String(b.accountName || '').trim();
    const bankDetails = String(b.bankDetails || '').trim();
    const accountDetails =
      String(b.accountDetails || '').trim() ||
      [accountNumber, accountName, bankDetails].filter(Boolean).join(' · ');

    const amountMinor =
      b.amountMinor !== undefined
        ? Math.round(Number(b.amountMinor))
        : Math.round(Number(b.amount || 0) * 100);

    const idempotencyKey = typeof b.idempotencyKey === 'string' && b.idempotencyKey.trim()
      ? `${retailer.id}:${b.idempotencyKey.trim()}`
      : undefined;

    if (idempotencyKey) {
      const existing = state.payouts.find((p) => p.idempotencyKey === idempotencyKey);
      if (existing) {
        return res.json({ success: true, payout: existing, duplicatePrevented: true });
      }
    }

    if (!['bKash', 'Nagad', 'Bank Transfer'].includes(method)) {
      return res.status(400).json({ success: false, error: 'Payout method must be bKash, Nagad, or Bank Transfer.' });
    }
    if (!accountDetails || accountDetails.length < 4) {
      return res.status(400).json({ success: false, error: 'Please provide valid payout account or wallet details.' });
    }
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      return res.status(400).json({ success: false, error: 'Withdrawal amount must be greater than zero.' });
    }

    // Atomic available balance verification & immediate reservation (prevents double-withdrawal)
    const balances = computeRetailerBalances(retailer.id, state.ledger, state.payouts);
    const available = balances[currency].availableMinor;
    if (amountMinor > available) {
      return res.status(409).json({
        success: false,
        error: `Insufficient available ${currency} balance. Available: ${formatMinorCurrency(available, currency)}.`,
      });
    }

    const now = new Date().toISOString();
    const payout: RetailerPayoutRequest = {
      id: `pay_${crypto.randomBytes(6).toString('hex')}`,
      payoutRef: nextId('DSL-PAYOUT'),
      retailerId: retailer.id,
      retailerBusinessName: retailer.businessName,
      currency,
      amountMinor,
      method,
      accountDetails,
      accountNumber: accountNumber || accountDetails,
      accountName: accountName || retailer.contactName,
      bankDetails: bankDetails || undefined,
      status: 'processing',
      idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };

    state.payouts.unshift(payout);
    state.ledger.unshift({
      id: `led_${crypto.randomBytes(6).toString('hex')}`,
      retailerId: retailer.id,
      payoutId: payout.id,
      currency,
      type: 'payout_reserved',
      amountMinor: -amountMinor,
      note: `Reserved for ${payout.payoutRef} (${method} · ${accountDetails})`,
      createdAt: now,
    });
    persistState();
    recordAudit(
      'RETAILER_PAYOUT_REQUESTED',
      payout.payoutRef,
      `Retailer ${retailer.businessName} requested payout of ${formatMinorCurrency(amountMinor, currency)} via ${method}`,
      retailer.email
    );

    enqueueEmail(
      `payout-req-${payout.id}`,
      retailer.email,
      buildPayoutStatusEmail({
        contactName: retailer.contactName,
        businessName: retailer.businessName,
        payoutRef: payout.payoutRef,
        method: payout.method,
        amountFormatted: formatMinorCurrency(payout.amountMinor, payout.currency),
        status: 'processing',
      })
    );

    return res.status(201).json({
      success: true,
      payout,
      balances: computeRetailerBalances(retailer.id, state.ledger, state.payouts),
    });
  });

  // ---------------- ADMIN RETAILER & ACTIVATION QUEUE ENDPOINTS ----------------

  app.get('/api/admin/retailer-hub/overview', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const safeApps = state.applications.map((a) => ({
      ...a,
      commissionRatePercent: a.commissionRatePercent || 10,
      commissionTier: a.commissionTier || 'Standard (10%)',
      passwordHash: undefined,
      passwordSalt: undefined,
      inviteTokenHash: undefined,
      hasStorefrontPhoto: Boolean(a.storefrontPhotoData),
      storefrontPhotoData: undefined,
      balances: computeRetailerBalances(a.id, state.ledger, state.payouts),
    }));

    const normalizedOrders = state.orders.map(normalizeRetailerOrderRecord);
    const activationQueue = normalizedOrders.filter(
      (o) => o.orderMode !== 'kit_only' && o.activationStatus !== 'not_applicable'
    );

    res.json({
      success: true,
      applications: safeApps,
      activeAccounts: safeApps.filter((a) => a.status === 'active' || a.status === 'suspended'),
      orders: normalizedOrders,
      activationQueue,
      ledger: state.ledger,
      payouts: state.payouts,
      emailJobs: state.emailJobs.slice(0, 100),
    });
  });

  // Admin: View private storefront photo uploaded by an applicant (admin-only)
  app.get('/api/admin/retailer-hub/applications/:id/photo', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const appRec = state.applications.find((a) => a.id === req.params.id);
    if (!appRec || !appRec.storefrontPhotoData) {
      return res.status(404).json({ success: false, error: 'No storefront photo uploaded for this application.' });
    }
    return res.json({
      success: true,
      fileName: appRec.storefrontPhotoName,
      dataUrl: appRec.storefrontPhotoData,
    });
  });

  // Admin: Request Details, Verify, Approve (send password invite), Resend Invite, Reject, Suspend, or Update Commission Rate (10%-15%)
  app.put('/api/admin/retailer-hub/applications/:id/action', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const appRec = state.applications.find((a) => a.id === req.params.id);
    if (!appRec) {
      return res.status(404).json({ success: false, error: 'Application not found.' });
    }

    const action = String(req.body?.action || '').trim();
    const note = String(req.body?.note || '').trim();
    if (req.body?.commissionRatePercent !== undefined) {
      const rate = Math.min(15, Math.max(10, Number(req.body.commissionRatePercent) || 10));
      appRec.commissionRatePercent = rate;
      appRec.commissionTier =
        rate >= 15 ? 'Gold Partner (15%)' : rate >= 12 ? 'Silver (12%)' : 'Standard (10%)';
    }
    const now = new Date().toISOString();
    const origin = getPublicOrigin(req);
    let generatedSetPasswordUrl: string | undefined;

    if (action === 'request_details') {
      appRec.status = 'details_requested';
      appRec.adminNotes = note || appRec.adminNotes;
      appRec.updatedAt = now;
      persistState();
      recordAudit('ADMIN_RETAILER_REQUEST_DETAILS', appRec.reference, `Requested details from ${appRec.businessName}: ${note}`, 'admin');
      enqueueEmail(
        `ret-details-${appRec.id}-${Date.now()}`,
        appRec.email,
        buildVerificationRequestEmail({
          contactName: appRec.contactName,
          businessName: appRec.businessName,
          reference: appRec.reference,
          note: note || 'Please confirm your business registration or shop contact details.',
        })
      );
    } else if (action === 'verify') {
      appRec.status = 'verified';
      appRec.adminNotes = note || appRec.adminNotes;
      appRec.updatedAt = now;
      persistState();
      recordAudit('ADMIN_RETAILER_VERIFIED', appRec.reference, `Verified retailer application ${appRec.businessName}`, 'admin');
    } else if (action === 'approve' || action === 'resend_invite') {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const expiresHours = 48;
      appRec.inviteTokenHash = sha256Hex(rawToken);
      appRec.inviteTokenExpiresAt = new Date(Date.now() + expiresHours * 3600 * 1000).toISOString();
      appRec.inviteTokenUsedAt = undefined;
      if (appRec.status !== 'active') {
        appRec.status = 'approved_awaiting_password';
      }
      if (note) appRec.adminNotes = note;
      appRec.updatedAt = now;
      persistState();
      recordAudit(
        'ADMIN_RETAILER_APPROVED',
        appRec.reference,
        `Approved retailer ${appRec.businessName} (${appRec.commissionRatePercent || 10}% tier) and issued password setup invitation`,
        'admin'
      );

      generatedSetPasswordUrl = `${origin}/retailer/set-password?token=${rawToken}`;
      enqueueEmail(
        `ret-invite-${appRec.id}-${appRec.inviteTokenHash.slice(0, 12)}`,
        appRec.email,
        buildSetPasswordInvitationEmail({
          contactName: appRec.contactName,
          businessName: appRec.businessName,
          setPasswordUrl: generatedSetPasswordUrl,
          expiresHours,
        })
      );
    } else if (action === 'reject') {
      appRec.status = 'rejected';
      appRec.adminNotes = note || appRec.adminNotes;
      appRec.updatedAt = now;
      persistState();
      recordAudit('ADMIN_RETAILER_REJECTED', appRec.reference, `Declined retailer application ${appRec.businessName}: ${note}`, 'admin');
    } else if (action === 'suspend') {
      appRec.status = 'suspended';
      appRec.adminNotes = note || appRec.adminNotes;
      appRec.updatedAt = now;
      persistState();
      recordAudit('ADMIN_RETAILER_SUSPENDED', appRec.reference, `Suspended retailer account ${appRec.businessName}: ${note}`, 'admin');
    } else if (action === 'reactivate') {
      if (!appRec.passwordHash) {
        return res.status(400).json({ success: false, error: 'Retailer must complete password setup before reactivation.' });
      }
      appRec.status = 'active';
      appRec.updatedAt = now;
      persistState();
      recordAudit('ADMIN_RETAILER_REACTIVATED', appRec.reference, `Reactivated retailer account ${appRec.businessName}`, 'admin');
    } else if (action === 'update_commission_rate') {
      appRec.updatedAt = now;
      persistState();
      recordAudit(
        'ADMIN_RETAILER_COMMISSION_TIER_UPDATED',
        appRec.reference,
        `Updated commission tier for ${appRec.businessName} to ${appRec.commissionRatePercent}%`,
        'admin'
      );
    } else {
      return res.status(400).json({ success: false, error: `Unsupported action: ${action}` });
    }

    return res.json({
      success: true,
      application: {
        id: appRec.id,
        reference: appRec.reference,
        status: appRec.status,
        businessName: appRec.businessName,
        commissionRatePercent: appRec.commissionRatePercent || 10,
        commissionTier: appRec.commissionTier || 'Standard (10%)',
        updatedAt: appRec.updatedAt,
      },
      // Returned to authenticated admin so staff can verify/test invitation delivery immediately
      ...(generatedSetPasswordUrl ? { setPasswordUrl: generatedSetPasswordUrl } : {}),
    });
  });

  // Admin: Manage Retailer Order (tracking, delivery, payment verification -> auto-release commission, cancellation, refund reversal)
  app.put('/api/admin/retailer-hub/orders/:orderId', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = state.orders.find((o) => o.id === req.params.orderId || o.orderRef === req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Retailer order not found.' });
    }

    const b = req.body || {};
    const now = new Date().toISOString();
    const prevTracking = order.trackingNumber;

    if (typeof b.courierName === 'string') order.courierName = b.courierName.trim();
    if (typeof b.trackingNumber === 'string') order.trackingNumber = b.trackingNumber.trim();
    if (b.fulfillmentStatus && ['pending', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'].includes(b.fulfillmentStatus)) {
      order.fulfillmentStatus = b.fulfillmentStatus;
    }
    if (b.paymentStatus && ['unpaid', 'pending_verification', 'paid', 'refunded'].includes(b.paymentStatus)) {
      order.paymentStatus = b.paymentStatus;
    }

    // Release pending commission immediately once BOTH delivered AND payment collected/verified
    if (
      order.retailerId &&
      order.commissionStatus === 'pending' &&
      order.fulfillmentStatus === 'delivered' &&
      order.paymentStatus === 'paid' &&
      order.pricing.commissionMinor > 0
    ) {
      order.commissionStatus = 'available';
      order.commissionReleasedAt = now;
      state.ledger.unshift({
        id: `led_${crypto.randomBytes(6).toString('hex')}`,
        retailerId: order.retailerId,
        orderId: order.id,
        currency: order.currency,
        type: 'commission_released',
        amountMinor: order.pricing.commissionMinor,
        note: `Commission released for ${order.orderRef} (delivery & collected payment verified)`,
        createdAt: now,
      });
      recordAudit(
        'RETAILER_COMMISSION_RELEASED',
        order.orderRef,
        `Released ${formatMinorCurrency(order.pricing.commissionMinor, order.currency)} commission to retailer ${order.retailerBusinessName}`,
        'admin'
      );
    }

    // Account for refund / cancellation reversals in the ledger
    if (
      order.retailerId &&
      (order.paymentStatus === 'refunded' || order.fulfillmentStatus === 'refunded' || order.fulfillmentStatus === 'cancelled') &&
      (order.commissionStatus === 'pending' || order.commissionStatus === 'available') &&
      order.pricing.commissionMinor > 0
    ) {
      const wasPending = order.commissionStatus === 'pending';
      order.commissionStatus = 'reversed';
      state.ledger.unshift({
        id: `led_${crypto.randomBytes(6).toString('hex')}`,
        retailerId: order.retailerId,
        orderId: order.id,
        currency: order.currency,
        type: 'refund_reversal',
        amountMinor: -order.pricing.commissionMinor,
        note: `Refund/cancellation reversal for ${order.orderRef} ${wasPending ? '[from_pending]' : '[from_available]'}`,
        createdAt: now,
      });
      recordAudit(
        'RETAILER_COMMISSION_REVERSED',
        order.orderRef,
        `Reversed ${formatMinorCurrency(order.pricing.commissionMinor, order.currency)} commission for ${order.orderRef} (${wasPending ? 'from pending' : 'from available'})`,
        'admin'
      );
    }

    order.updatedAt = now;
    persistState();
    syncOrderToMainQueue(order);

    // Send tracking update email if tracking number was newly added/updated
    if (order.trackingNumber && order.trackingNumber !== prevTracking) {
      enqueueEmail(
        `ret-track-${order.id}-${order.trackingNumber}`,
        order.customerEmail,
        buildTrackingUpdateEmail({
          orderRef: order.orderRef,
          customerName: order.customerName,
          courierName: order.courierName || (order.countryIso2 === 'BD' ? 'Steadfast / Pathao' : 'DHL Express / FedEx'),
          trackingNumber: order.trackingNumber,
          senderBrandName: order.retailerBusinessName,
        })
      );
    }

    return res.json({
      success: true,
      order: normalizeRetailerOrderRecord(order),
      ...(order.retailerId
        ? { retailerBalances: computeRetailerBalances(order.retailerId, state.ledger, state.payouts) }
        : {}),
    });
  });

  // Admin: Printable Retailer-Branded Parcel Label & Packing Slip
  app.get('/api/admin/retailer-hub/orders/:orderId/label', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).send('Admin authentication required');
    }
    const order = state.orders.find((o) => o.id === req.params.orderId || o.orderRef === req.params.orderId);
    if (!order) return res.status(404).send('Order not found');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.send(buildRetailerParcelLabelHtml(order));
  });

  // Admin: Activation Queue Status Progression (tracks fulfillment and activation separately)
  app.put('/api/admin/activation-queue/:orderId', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = state.orders.find((o) => o.id === req.params.orderId || o.orderRef === req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found in Activation Queue.' });
    }
    if (order.orderMode === 'kit_only') {
      return res.status(400).json({ success: false, error: 'Kit Only orders do not enter the Activation Queue.' });
    }

    const nextStatus = String(req.body?.activationStatus || '').trim() as ActivationQueueStatus;
    if (!['awaiting_review', 'in_setup', 'needs_information', 'setup_complete'].includes(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid activation status.' });
    }
    const officialEmailTriggered = Boolean(
      req.body?.officialStarlinkEmailTriggered ?? req.body?.officialStarlinkEmailSent
    );
    if (nextStatus === 'setup_complete' && !officialEmailTriggered) {
      return res.status(400).json({
        success: false,
        error: 'Confirm that the official Starlink setup email has been triggered before marking Setup Complete.',
      });
    }

    order.activationStatus = nextStatus;
    order.officialStarlinkEmailTriggered = officialEmailTriggered || order.officialStarlinkEmailTriggered;
    order.officialStarlinkEmailSent = order.officialStarlinkEmailTriggered;
    if (typeof req.body?.note === 'string') {
      order.activationNote = req.body.note.trim();
    }
    order.updatedAt = new Date().toISOString();
    persistState();
    syncOrderToMainQueue(order);

    if (nextStatus === 'setup_complete') {
      enqueueEmail(
        `starlink-setup-complete-${order.id}`,
        order.customerEmail,
        buildStarlinkSetupCompleteEmail({
          orderRef: order.orderRef,
          customerName: order.customerName,
          starlinkSetupEmail: order.starlinkSetupEmail || order.customerEmail,
          planName: order.selectedPlanName || 'Starlink Subscription',
        })
      );
    }

    return res.json({ success: true, order: normalizeRetailerOrderRecord(order) });
  });

  // Admin: Settle or Mark Failed Payout (failed releases reserved funds atomically; paid records reconciliation)
  app.put('/api/admin/retailer-hub/payouts/:payoutId', (req, res) => {
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const payout = state.payouts.find((p) => p.id === req.params.payoutId);
    if (!payout) {
      return res.status(404).json({ success: false, error: 'Payout request not found.' });
    }
    const nextStatus = String(req.body?.status || '').trim() as RetailerPayoutRequest['status'];
    if (!['processing', 'paid', 'failed'].includes(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid payout status.' });
    }
    if (payout.status === 'paid' || payout.status === 'failed') {
      return res.status(409).json({ success: false, error: `Payout is already finalized (${payout.status}).` });
    }

    const now = new Date().toISOString();
    payout.status = nextStatus;
    if (typeof req.body?.providerReference === 'string') {
      payout.providerReference = req.body.providerReference.trim();
    }
    if (typeof req.body?.adminNote === 'string') {
      payout.adminNote = req.body.adminNote.trim();
    }
    payout.updatedAt = now;

    if (nextStatus === 'failed') {
      // Release reserved funds back to available balance
      state.ledger.unshift({
        id: `led_${crypto.randomBytes(6).toString('hex')}`,
        retailerId: payout.retailerId,
        payoutId: payout.id,
        currency: payout.currency,
        type: 'payout_released_failed',
        amountMinor: payout.amountMinor,
        note: `Released reserved funds after confirmed failed payout ${payout.payoutRef}`,
        createdAt: now,
      });
    } else if (nextStatus === 'paid') {
      state.ledger.unshift({
        id: `led_${crypto.randomBytes(6).toString('hex')}`,
        retailerId: payout.retailerId,
        payoutId: payout.id,
        currency: payout.currency,
        type: 'payout_paid',
        amountMinor: payout.amountMinor,
        note: `Settled payout ${payout.payoutRef} (${payout.method}${payout.providerReference ? ` · Ref: ${payout.providerReference}` : ''})`,
        createdAt: now,
      });
    }
    persistState();
    recordAudit(
      `ADMIN_PAYOUT_${nextStatus.toUpperCase()}`,
      payout.payoutRef,
      `Marked payout ${payout.payoutRef} (${formatMinorCurrency(payout.amountMinor, payout.currency)}) as ${nextStatus}${payout.providerReference ? ` (Ref: ${payout.providerReference})` : ''}`,
      'admin'
    );

    const retailer = state.applications.find((a) => a.id === payout.retailerId);
    if (retailer) {
      enqueueEmail(
        `payout-status-${payout.id}-${nextStatus}`,
        retailer.email,
        buildPayoutStatusEmail({
          contactName: retailer.contactName,
          businessName: retailer.businessName,
          payoutRef: payout.payoutRef,
          method: payout.method,
          amountFormatted: formatMinorCurrency(payout.amountMinor, payout.currency),
          status: nextStatus,
          note: payout.adminNote || payout.providerReference,
        })
      );
    }

    return res.json({
      success: true,
      payout,
      retailerBalances: computeRetailerBalances(payout.retailerId, state.ledger, state.payouts),
    });
  });

  // Helper to let customer checkout register Activation Queue orders cleanly too
  app.post('/api/storefront/register-order-mode', (req, res) => {
    const b = req.body || {};
    const orderRef = String(b.orderRef || '').trim();
    const orderMode = (b.orderMode || 'kit_only') as OrderModeType;
    if (!orderRef) {
      return res.status(400).json({ success: false, error: 'orderRef is required.' });
    }
    if (b.starlinkPassword || b.starlink_password) {
      return res.status(400).json({ success: false, error: 'Starlink passwords must never be submitted to DSLink.' });
    }
    const existing = state.orders.find((o) => o.orderRef === orderRef);
    if (existing) return res.json({ success: true, order: normalizeRetailerOrderRecord(existing) });

    const countryIso2 = String(b.countryIso2 || 'BD').toUpperCase();
    const countryRec = getCountryByIso2(countryIso2) || getCountryByIso2('BD')!;
    const productId = String(b.productId || 'starlink-standard-4x');
    const catalog = getLiveCatalogProducts();
    const prod = catalog[productId];
    const media = PRODUCT_MEDIA_REGISTRY[productId];
    const plan = findStarlinkPackageOption(b.selectedPlanId ? String(b.selectedPlanId) : undefined);
    const now = new Date().toISOString();

    const listMinor = Math.round((prod?.price || 0) * 100);
    const subMinor = plan ? plan.monthlyFeeBdt * 100 : 0;
    const totalMinor = Math.round(Number(b.totalAmount || prod?.price || 0) * 100);
    const order: RetailerDropshipOrder = {
      id: `cord_${crypto.randomBytes(6).toString('hex')}`,
      orderRef,
      orderNumber: orderRef,
      orderSource: 'customer_checkout',
      retailerId: null,
      retailerBusinessName: 'DevSpark Link Direct',
      countryIso2: countryRec.iso2,
      destinationCountryIso2: countryRec.iso2,
      countryName: countryRec.name,
      currency: countryIso2 === 'BD' ? 'BDT' : 'USD',
      productId,
      sku: media?.sku || productId.toUpperCase(),
      productName: prod?.name || String(b.productName || productId),
      kitName: prod?.name || String(b.productName || productId),
      quantity: 1,
      productImage: media?.primaryPhoto?.fallbackSrc || '',
      orderMode,
      selectedPlanId: plan?.id,
      selectedPlanName: plan?.name,
      packageName: plan?.name,
      starlinkSetupEmail:
        orderMode !== 'kit_only' ? String(b.starlinkSetupEmail || b.customerEmail || '').trim().toLowerCase() : undefined,
      serviceAddress: orderMode !== 'kit_only' ? String(b.serviceAddress || b.deliveryAddress || '').trim() : undefined,
      customerName: String(b.customerName || 'Customer').trim(),
      customerEmail: String(b.customerEmail || '').trim().toLowerCase(),
      customerPhone: String(b.customerPhone || '').trim(),
      deliveryAddress: String(b.deliveryAddress || '').trim(),
      paymentMethod: String(b.paymentMethod || 'DSLink Pay').trim(),
      paymentStatus: 'pending_verification',
      fulfillmentStatus: 'pending',
      activationStatus: orderMode === 'kit_only' ? 'not_applicable' : 'awaiting_review',
      officialStarlinkEmailTriggered: false,
      officialStarlinkEmailSent: false,
      pricing: {
        currency: countryIso2 === 'BD' ? 'BDT' : 'USD',
        orderMode,
        quantity: 1,
        commissionRatePercent: 0,
        qualifyingHardwareAmountMinor: listMinor,
        hardwareListPriceMinor: listMinor,
        listPriceMinor: listMinor,
        sellingPriceMinor: listMinor,
        firstMonthSubscriptionMinor: subMinor,
        subscriptionMinor: subMinor,
        activationFeeMinor: orderMode === 'bd_rental' ? BD_RENTAL_ACTIVATION_BASE_BDT * 100 : 0,
        shippingMinor: Math.round(Number(b.shippingAmount || 0) * 100),
        taxMinor: Math.round(Number(b.taxAmount || 0) * 100),
        customerTotalMinor: totalMinor,
        baseCommissionMinor: 0,
        markupProfitMinor: 0,
        commissionMinor: 0,
        commissionRuleLabel: 'Direct storefront order (no retailer commission)',
      },
      commissionStatus: 'none',
      createdAt: now,
      updatedAt: now,
    };

    state.orders.unshift(order);
    persistState();

    if (order.customerEmail && order.customerEmail.includes('@')) {
      enqueueEmail(
        `cust-direct-mode-${order.orderRef}`,
        order.customerEmail,
        buildOrderModeCustomerEmail({
          orderRef: order.orderRef,
          customerName: order.customerName,
          productName: order.productName,
          productImageUrl: order.productImage ? toAbsoluteMediaUrl(order.productImage) : undefined,
          orderMode: order.orderMode,
          planName: order.selectedPlanName,
          totalFormatted: formatMinorCurrency(order.pricing.customerTotalMinor, order.currency),
        })
      );
    }

    return res.status(201).json({ success: true, order: normalizeRetailerOrderRecord(order) });
  });
}
