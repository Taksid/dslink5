/**
 * Authoritative DSLink Starlink Service Plan Catalog, Kit Eligibility Mapping,
 * Kit ID Roam Unlimited Verification Handoff, and Product Reviews Registry.
 *
 * Shared across Product Details, Rental, Roaming Packages, Top-Up, and Server Validation.
 */

export type ServicePlanId =
  | 'residential-lite'
  | 'residential'
  | 'roam-30-days'
  | 'roam-unlimited'
  | 'local-priority'
  | 'global-priority';

export interface ServicePlanTierNote {
  labelEn: string;
  labelBn: string;
  monthlyFeeBdt: number;
}

export interface EligibleServicePlan {
  id: ServicePlanId;
  nameEn: string;
  nameBn: string;
  monthlyFeeBdt: number;
  priceSuffixEn?: string;
  priceSuffixBn?: string;
  isNew?: boolean;
  badgeEn?: string;
  badgeBn?: string;
  descriptionEn: string;
  descriptionBn: string;
  tierSummaryEn?: string;
  tierSummaryBn?: string;
  tiers?: ServicePlanTierNote[];
  /** True for Roam Unlimited where older kits require manual Kit ID verification */
  requiresOlderKitIdVerification?: boolean;
  eligibleProductIds: readonly string[];
}

export interface ProductReviewItem {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedPurchase?: boolean;
}

export const DSLINK_SUPPORT_WHATSAPP_NUMBER = '8801326370218';
export const DSLINK_SUPPORT_WHATSAPP_DISPLAY = '+880 1326-370218';

export const AUTHORITATIVE_SERVICE_PLANS: readonly EligibleServicePlan[] = [
  {
    id: 'residential-lite',
    nameEn: 'Residential Lite',
    nameBn: 'Residential Lite',
    monthlyFeeBdt: 4200,
    descriptionEn:
      'Fixed-location Bangladesh Residential Lite plan (50–150 Mbps). Monthly subscription billed separately from hardware.',
    descriptionBn:
      'বাংলাদেশে ফিক্সড লোকেশনে ব্যবহারের জন্য Residential Lite প্ল্যান (৫০–১৫০ Mbps)। মাসিক ফি আলাদাভাবে প্রযোজ্য।',
    eligibleProductIds: ['starlink-standard-4x-bd-residential', 'starlink-rental-kit'],
  },
  {
    id: 'residential',
    nameEn: 'Residential',
    nameBn: 'Residential',
    monthlyFeeBdt: 6000,
    descriptionEn:
      'Fixed-location Bangladesh Residential plan (150–250+ Mbps, up to 5 TB/month). Monthly subscription billed separately from hardware.',
    descriptionBn:
      'বাংলাদেশে ফিক্সড লোকেশনে হাই-স্পিড Residential প্ল্যান (১৫০–২৫০+ Mbps, সর্বোচ্চ ৫ টিবি/মাস)। মাসিক ফি আলাদাভাবে প্রযোজ্য।',
    eligibleProductIds: ['starlink-standard-4x-bd-residential', 'starlink-rental-kit'],
  },
  {
    id: 'roam-30-days',
    nameEn: 'Roam — 30 Days',
    nameBn: 'Roam — ৩০ দিন',
    monthlyFeeBdt: 12000,
    descriptionEn: 'Usable abroad for up to 30 days, subject to approved coverage.',
    descriptionBn: 'বিদেশে সর্বোচ্চ ৩০ দিন ব্যবহার করা যাবে, অনুমোদিত কভারেজ সাপেক্ষে।',
    eligibleProductIds: ['starlink-mini-kit', 'starlink-standard-4x', 'starlink-high-performance'],
  },
  {
    id: 'roam-unlimited',
    nameEn: 'Roam Unlimited',
    nameBn: 'Roam Unlimited',
    monthlyFeeBdt: 25000,
    isNew: true,
    badgeEn: 'New',
    badgeBn: 'নতুন',
    descriptionEn:
      'New plan starting today. No roaming day limit on eligible new kits, subject to approved coverage. Eligibility for older kits must be verified using the Kit ID.',
    descriptionBn:
      'আজ থেকে নতুন প্ল্যান। যোগ্য নতুন কিটে রোমিংয়ের দিনের সীমা নেই, অনুমোদিত কভারেজ সাপেক্ষে। পুরোনো কিটের যোগ্যতা Kit ID দিয়ে যাচাই করতে হবে।',
    requiresOlderKitIdVerification: true,
    eligibleProductIds: ['starlink-mini-kit', 'starlink-standard-4x', 'starlink-high-performance'],
  },
  {
    id: 'local-priority',
    nameEn: 'Local Priority',
    nameBn: 'Local Priority',
    monthlyFeeBdt: 14000,
    priceSuffixEn: 'starting',
    priceSuffixBn: 'থেকে শুরু',
    descriptionEn:
      'Priority business bandwidth within Bangladesh with tiered priority data allowances (50GB, 1TB, 2TB).',
    descriptionBn:
      'বাংলাদেশে ব্যবসা ও অফিসের জন্য অগ্রাধিকারমূলক ব্যান্ডউইথ প্ল্যান (৫০GB, ১TB ও ২TB প্রাওরিটি ডেটা টিয়ার)।',
    tierSummaryEn: '50GB: ৳14,000/mo · 1TB: ৳18,500/mo · 2TB: ৳36,000/mo',
    tierSummaryBn: '৫০GB: ৳১৪,০০০/মাস · ১TB: ৳১৮,৫০০/মাস · ২TB: ৳৩৬,০০০/মাস',
    tiers: [
      { labelEn: '50GB Priority', labelBn: '৫০GB প্রাওরিটি', monthlyFeeBdt: 14000 },
      { labelEn: '1TB Priority', labelBn: '১TB প্রাওরিটি', monthlyFeeBdt: 18500 },
      { labelEn: '2TB Priority', labelBn: '২TB প্রাওরিটি', monthlyFeeBdt: 36000 },
    ],
    eligibleProductIds: [
      'starlink-standard-4x-bd-residential',
      'starlink-standard-4x',
      'starlink-mini-kit',
      'starlink-high-performance',
    ],
  },
  {
    id: 'global-priority',
    nameEn: 'Global Priority',
    nameBn: 'Global Priority',
    monthlyFeeBdt: 32000,
    priceSuffixEn: 'starting',
    priceSuffixBn: 'থেকে শুরু',
    descriptionEn:
      'Global mobile priority connectivity across supported international land and maritime coverage zones.',
    descriptionBn:
      'অনুমোদিত আন্তর্জাতিক স্থল ও সমুদ্র কভারেজ এলাকায় এন্টারপ্রাইজ গ্লোবাল প্রাওরিটি কানেক্টিভিটি।',
    tierSummaryEn: '50GB: ৳32,000/mo · 1TB: ৳125,000/mo · 5TB: ৳590,000/mo',
    tierSummaryBn: '৫০GB: ৳৩২,০০০/মাস · ১TB: ৳১,২৫,০০০/মাস · ৫TB: ৳৫,৯০,০০০/মাস',
    tiers: [
      { labelEn: '50GB Global Priority', labelBn: '৫০GB গ্লোবাল প্রাওরিটি', monthlyFeeBdt: 32000 },
      { labelEn: '1TB Global Priority', labelBn: '১TB গ্লোবাল প্রাওরিটি', monthlyFeeBdt: 125000 },
      { labelEn: '5TB Global Priority', labelBn: '৫TB গ্লোবাল প্রাওরিটি', monthlyFeeBdt: 590000 },
    ],
    eligibleProductIds: ['starlink-mini-kit', 'starlink-standard-4x', 'starlink-high-performance'],
  },
];

export const SERVICE_PLAN_BY_ID: Record<ServicePlanId, EligibleServicePlan> =
  AUTHORITATIVE_SERVICE_PLANS.reduce((acc, plan) => {
    acc[plan.id] = plan;
    return acc;
  }, {} as Record<ServicePlanId, EligibleServicePlan>);

export function getEligiblePlansForProduct(productId: string): EligibleServicePlan[] {
  const normalized = String(productId || '').trim().toLowerCase();
  return AUTHORITATIVE_SERVICE_PLANS.filter((plan) =>
    plan.eligibleProductIds.includes(normalized)
  );
}

export function isAccessoryProductId(productId: string): boolean {
  const id = String(productId || '').trim().toLowerCase();
  return (
    id.startsWith('router-') ||
    id.startsWith('cable-') ||
    id === 'ethernet-adapter' ||
    id.includes('mount')
  );
}

export function buildKitEligibilityWhatsAppUrl(params: {
  kitId: string;
  productName?: string;
  lang?: string;
}): string {
  const cleanKitId = String(params.kitId || '').trim();
  const isBn = params.lang === 'bn';
  const productLabel = params.productName ? ` (${params.productName})` : '';
  const text = isBn
    ? `হ্যালো DSLink, আমি Roam Unlimited (৳২৫,০০০/মাস) প্ল্যানের জন্য আমার পুরোনো কিটের যোগ্যতা যাচাই করতে চাই${productLabel}। Kit ID: ${cleanKitId || '[আমার Kit ID]'}`
    : `Hello DSLink, I want to verify my older kit's eligibility for the Roam Unlimited (৳25,000/month) plan${productLabel}. Kit ID: ${cleanKitId || '[My Kit ID]'}`;
  return `https://wa.me/${DSLINK_SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * Verified customer reviews registry keyed by productId.
 * Empty by default until real verified customer reviews exist — never populates fabricated reviews.
 */
const VERIFIED_PRODUCT_REVIEWS: Record<string, ProductReviewItem[]> = {};

export function getProductReviews(productId: string): ProductReviewItem[] {
  const key = String(productId || '').trim().toLowerCase();
  return VERIFIED_PRODUCT_REVIEWS[key] ? [...VERIFIED_PRODUCT_REVIEWS[key]] : [];
}
