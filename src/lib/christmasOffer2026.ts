/**
 * Authoritative configuration and pure pricing helpers for:
 * 1. Starlink Rental Kit 2026 Pricing (BDT 2,800 shipping + BDT 4,200 activation = BDT 7,000 advance)
 * 2. Christmas Special Offer 2026 — Free Starlink Standard 4X Kit
 *
 * Shared between Express backend (server.ts) and React frontend.
 * Server endpoints ALWAYS recompute totals using these helpers and never trust client amounts.
 */

export const RENTAL_PRICING_2026 = {
  productId: 'starlink-rental-kit',
  shippingFeeBdt: 2800,
  activationFeeBdt: 4200,
  totalAdvanceBdt: 7000,
  codAllowed: false,
  advancePaymentOnly: true,
  autoOrderIdOnly: true,
} as const;

export type ChristmasEligiblePlanId = 'residential-lite' | 'residential';

export interface ChristmasEligiblePlan {
  id: ChristmasEligiblePlanId;
  name: string;
  nameBn: string;
  monthlyFeeBdt: number;
  advanceMonths: 3;
  threeMonthServiceBdt: number;
  speedLabel: string;
  dataCapLabel: string;
  description: string;
}

export const CHRISTMAS_OFFER_2026 = {
  offerId: 'christmas-2026-free-std4x',
  title: 'Christmas Special Offer 2026',
  subtitle: 'FREE Starlink Standard 4X Kit',
  brandLine: 'DSLink by DEVSPARK LINK.',
  tagline: 'Connect Beyond Limits.',
  productId: 'starlink-standard-4x-bd-residential',
  productName: 'Starlink Standard 4X Kit (Christmas 2026 Free Kit)',
  referenceHardwarePriceBdt: 25000,
  hardwarePriceBdt: 0,
  commitmentMonths: 3,
  codAllowed: false,
  couponRequired: false,
  defaultShippingFeeBdt: 0,
  eligiblePlanIds: ['residential-lite', 'residential'] as readonly ChristmasEligiblePlanId[],
  eligiblePlans: [
    {
      id: 'residential-lite',
      name: 'Residential Lite',
      nameBn: 'Residential Lite (ফিক্সড লোকেশন)',
      monthlyFeeBdt: 4200,
      advanceMonths: 3,
      threeMonthServiceBdt: 12600,
      speedLabel: '50–150 Mbps',
      dataCapLabel: 'Fixed location Residential',
      description: 'Ideal for homes, remote work, and everyday streaming in Bangladesh.',
    },
    {
      id: 'residential',
      name: 'Residential',
      nameBn: 'Residential (স্ট্যান্ডার্ড হোম ও অফিস)',
      monthlyFeeBdt: 6000,
      advanceMonths: 3,
      threeMonthServiceBdt: 18000,
      speedLabel: '100–250 Mbps',
      dataCapLabel: 'Unlimited Residential (fair usage applies)',
      description: 'Priority speed for families, heavy downloads, and small offices.',
    },
  ] as readonly ChristmasEligiblePlan[],
  conditions: [
    'Eligible plans: Residential Lite (৳4,200/month) and Residential (৳6,000/month) ONLY.',
    'Pay 3 months of service bills in advance (৳12,600 for Residential Lite or ৳18,000 for Residential).',
    'Starlink Standard 4X hardware kit price is ৳0 (FREE) under this promotion.',
    'Minimum service commitment is 3 months from activation. Cancellation may be requested after completing 3 months.',
    'No coupon, promo code, or order code required. Eligibility is verified automatically.',
    'Advance online payment required (Bangla QR, NPSB Bank, or Card when enabled). No Cash on Delivery (COD).',
    'Limited to one active Christmas 2026 claim per customer (verified by mobile number and email).',
  ],
  conditionsBn: [
    'প্রযোজ্য প্ল্যান: শুধুমাত্র Residential Lite (৳৪,২০০/মাস) এবং Residential (৳৬,০০০/মাস)।',
    '৩ মাসের সার্ভিস বিল অগ্রিম পরিশোধ করতে হবে (Residential Lite: ৳১২,৬০০ অথবা Residential: ৳১৮,০০০)।',
    'এই অফারে Starlink Standard 4X হার্ডওয়্যার কিটের দাম ৳০ (সম্পূর্ণ ফ্রি)।',
    'ন্যূনতম ৩ মাসের সার্ভিস কমিটমেন্ট প্রযোজ্য। ৩ মাস পূর্ণ হওয়ার পর বাতিলের অনুরোধ করা যাবে।',
    'কোনো কুপন বা প্রোমো কোডের প্রয়োজন নেই — যোগ্যতা স্বয়ংক্রিয়ভাবে যাচাই হয়।',
    'অগ্রিম অনলাইন পেমেন্ট আবশ্যক (Bangla QR, NPSB Bank বা Card)। Cash on Delivery (COD) নেই।',
    'প্রতি কাস্টমার (মোবাইল নম্বর ও ইমেইল অনুযায়ী) সর্বোচ্চ ১টি ফ্রি কিট ক্লেইম করতে পারবেন।',
  ],
} as const;

export function isChristmasEligiblePlan(planId?: string | null): planId is ChristmasEligiblePlanId {
  const clean = String(planId || '').trim().toLowerCase();
  return clean === 'residential-lite' || clean === 'residential';
}

export function getChristmasPlanById(planId?: string | null): ChristmasEligiblePlan | null {
  const clean = String(planId || '').trim().toLowerCase();
  return CHRISTMAS_OFFER_2026.eligiblePlans.find((p) => p.id === clean) || null;
}

export interface ChristmasOfferBreakdown {
  offerId: string;
  planId: ChristmasEligiblePlanId;
  planName: string;
  monthlyFeeBdt: number;
  advanceMonths: 3;
  hardwarePriceBdt: 0;
  referenceHardwarePriceBdt: number;
  serviceAdvanceTotalBdt: number;
  shippingFeeBdt: number;
  totalPayableBdt: number;
  commitmentMonths: 3;
  codAllowed: false;
}

export function calculateChristmasOfferBreakdown(
  planId: string,
  shippingFeeBdt: number = CHRISTMAS_OFFER_2026.defaultShippingFeeBdt
): ChristmasOfferBreakdown | null {
  const plan = getChristmasPlanById(planId);
  if (!plan) return null;
  const safeShipping = Math.max(0, Math.round(Number(shippingFeeBdt) || 0));
  const serviceAdvanceTotalBdt = plan.monthlyFeeBdt * 3;
  return {
    offerId: CHRISTMAS_OFFER_2026.offerId,
    planId: plan.id,
    planName: plan.name,
    monthlyFeeBdt: plan.monthlyFeeBdt,
    advanceMonths: 3,
    hardwarePriceBdt: 0,
    referenceHardwarePriceBdt: CHRISTMAS_OFFER_2026.referenceHardwarePriceBdt,
    serviceAdvanceTotalBdt,
    shippingFeeBdt: safeShipping,
    totalPayableBdt: serviceAdvanceTotalBdt + safeShipping,
    commitmentMonths: 3,
    codAllowed: false,
  };
}

/**
 * Normalizes a Bangladesh mobile number to canonical 11-digit format (01XXXXXXXXX)
 * for duplicate promotional claim protection.
 */
export function normalizeBdPhoneKey(raw?: string | null): string {
  const bnDigitsMap: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  const digits = String(raw || '')
    .replace(/[০-৯]/g, (d) => bnDigitsMap[d] ?? d)
    .replace(/[^0-9]/g, '');
  if (digits.startsWith('880') && digits.length === 13) return digits.slice(2);
  if (digits.startsWith('01') && digits.length === 11) return digits;
  return digits;
}

export function normalizeEmailKey(raw?: string | null): string {
  return String(raw || '').trim().toLowerCase();
}

export type KitPoolType = 'christmas_2026' | 'rental' | 'purchase';
export type KitSerialStatus = 'available' | 'allocated' | 'shipped' | 'active' | 'returned';

export interface KitInventoryItem {
  id: string;
  serialNumber: string;
  model: string;
  pool: KitPoolType;
  status: KitSerialStatus;
  assignedOrderId?: string;
  assignedClaimId?: string;
  assignedCustomerName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ChristmasClaimStatus =
  | 'awaiting_payment'
  | 'paid_awaiting_allocation'
  | 'allocated'
  | 'shipped'
  | 'active'
  | 'cancellation_requested'
  | 'cancelled'
  | 'refunded';

export interface ChristmasClaimRecord {
  id: string;
  offerId: string;
  orderId: string;
  customerName: string;
  phone: string;
  phoneKey: string;
  email: string;
  emailKey: string;
  address: string;
  district: string;
  planId: ChristmasEligiblePlanId;
  planName: string;
  monthlyFeeBdt: number;
  advanceMonths: 3;
  hardwarePriceBdt: 0;
  serviceAdvanceBdt: number;
  shippingFeeBdt: number;
  totalPayableBdt: number;
  paymentVerified: boolean;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  status: ChristmasClaimStatus;
  allocatedSerial?: string;
  allocatedAt?: string;
  allocatedBy?: string;
  commitmentStartAt?: string;
  commitmentEndAt?: string;
  commitmentMonths: 3;
  shippingCarrier?: string;
  trackingNumber?: string;
  shippingStatus?: string;
  activatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentalCommitmentRecord {
  id: string;
  orderId: string;
  orderType: 'rental' | 'christmas_2026';
  customerName: string;
  phone: string;
  email?: string;
  planId: string;
  planName: string;
  monthlyFeeBdt: number;
  commitmentMonths: number;
  startedAt: string;
  endsAt: string;
  kitSerial?: string;
  status: 'pending_activation' | 'active' | 'completed' | 'cancellation_requested' | 'cancelled';
  updatedAt: string;
}

export type CancellationRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CancellationRequestRecord {
  id: string;
  orderId: string;
  orderType: 'rental' | 'christmas_2026' | 'standard';
  customerName: string;
  phone: string;
  phoneKey: string;
  reason: string;
  commitmentMonths: number;
  commitmentEndAt?: string;
  eligibleForCancellation: boolean;
  status: CancellationRequestStatus;
  adminNote?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type RefundRecordStatus = 'pending' | 'approved' | 'processed' | 'rejected';

export interface RefundRecord {
  id: string;
  orderId: string;
  customerName: string;
  phone: string;
  amountBdt: number;
  reason: string;
  method?: string;
  reference?: string;
  status: RefundRecordStatus;
  adminNote?: string;
  processedBy?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}
