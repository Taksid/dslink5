import { PRODUCT_MEDIA_REGISTRY } from './productMedia';

export type ProductVariantType =
  | 'bd_residential'
  | 'global'
  | 'global_roam'
  | 'rental'
  | 'enterprise'
  | 'accessory';

export interface CentralProductPrice {
  id: string;
  sku?: string;
  name: string;
  nameBn: string;
  shortName?: string;
  variantLabel?: string;
  variantType?: ProductVariantType;
  category: 'rental' | 'purchase' | 'accessory';
  price: number;
  referencePrice?: number;
  billingType: 'one-time' | 'purchase';
  codEligible: boolean;
  globalDeliveryAvailable: boolean;
  description: string;
  descriptionBn: string;
  cardSummary?: string;
  cardSummaryBn?: string;
  image: string;
  parentImage?: string;
  fallbackImage?: string;
  awaitingApprovedPhoto?: boolean;
  imageAlt?: string;
  officialSourceUrl?: string;
  detailUrl?: string;
  stock: number;
  active: boolean;
  retired?: boolean;
}

export interface CentralPricingSnapshot {
  version: number;
  updatedAt: string;
  currency: 'BDT';
  currencySymbol: '৳';
  products: Record<string, CentralProductPrice>;
}

export const RENTAL_TERMS_SUMMARY = {
  oneTimeFeeBdt: 4200,
  activationFeeBdt: 4200,
  shippingFeeBdt: 2800,
  totalAdvanceBdt: 7000,
  en: [
    'BDT 4,200 activation charge + BDT 2,800 shipping fee = BDT 7,000 total advance payment',
    'Advance payment only — No Cash on Delivery (COD); payment verified before order confirmation',
    'Internal order IDs are generated automatically — no coupon, promo, or order codes required',
    'Monthly Starlink plan choice required (Residential Lite ৳4,200/mo or Residential ৳6,000/mo)',
    'Available in Bangladesh only (fixed service address, hardware ownership is not transferred)',
    'Up to 5 TB/month fair usage limit; no travel or roaming supported on rental kits',
  ],
  bn: [
    '৳৪,২০০ অ্যাক্টিভেশন চার্জ + ৳২,৮০০ শিপিং ফি = মোট ৳৭,০০০ অগ্রিম পেমেন্ট',
    'শুধুমাত্র অগ্রিম পেমেন্ট — Cash on Delivery (COD) নেই; পেমেন্ট যাচাইয়ের পর অর্ডার কনফার্ম হয়',
    'অভ্যন্তরীণ অর্ডার আইডি স্বয়ংক্রিয়ভাবে তৈরি হয় — কোনো কুপন বা প্রোমো কোডের প্রয়োজন নেই',
    'মাসিক Starlink প্ল্যান নির্বাচন আবশ্যক (Residential Lite ৳৪,২০০/মাস অথবা Residential ৳৬,০০০/মাস)',
    'শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশনে ব্যবহারযোগ্য (কিটের মালিকানা হস্তান্তর হয় না)',
    'মাসিক সর্বোচ্চ ৫ টিবি (5 TB/month) ব্যবহার সীমা; ট্রাভেল বা রোমিং সুবিধা নেই',
  ],
} as const;

export const GLOBAL_DELIVERY_COPY = {
  headlineEn: 'Global Delivery Available — Worldwide Starlink Kit Shipping',
  headlineBn: 'Global Delivery Available — বাংলাদেশসহ বিশ্বব্যাপী Starlink Kit ডেলিভারি সুবিধা!',
  headlineMy: 'Global Delivery Available — ကမ္ဘာတစ်ဝှမ်း Starlink Kit ပို့ဆောင်ပေးခြင်း',
  disclaimerEn:
    'Worldwide delivery refers to Starlink hardware kit shipping. Starlink activation and roaming availability depend on the destination country, local regulations, and official Starlink service plans.',
  disclaimerBn:
    'বিশ্বব্যাপী ডেলিভারি সুবিধা থাকলেও সব দেশে Starlink অ্যাক্টিভেশন বা রোমিং ব্যবহারের নিশ্চয়তা নেই। স্থানীয় অনুমোদন ও Starlink-এর নীতিমালা প্রযোজ্য।',
  disclaimerMy:
    'နိုင်ငံတကာသို့ ပို့ဆောင်ပေးနိုင်သော်လည်း နိုင်ငံတိုင်းတွင် Starlink ဖွင့်လှစ်အသုံးပြုနိုင်မည်ဟု အာမမခံပါ။ ဒေသဆိုင်ရာ စည်းမျဉ်းများနှင့် Starlink မူဝါဒများ အကျုံးဝင်ပါသည်။',
  codEligibleNoteEn:
    'Cash on Delivery (COD) is available only in eligible areas of Bangladesh for outright kit purchases (check & verify activation before paying).',
  codEligibleNoteBn:
    'Cash on Delivery (COD): প্রযোজ্য এলাকায় (বাংলাদেশের ৬৪ জেলায় স্থায়ী কিট ক্রয়ে) পণ্য হাতে পেয়ে চেক ও অ্যাক্টিভেশন যাচাই করে পেমেন্ট করার সুবিধা।',
  codEligibleNoteMy:
    'Cash on Delivery (COD) ကို ဘင်္ဂလားဒေ့ရှ်နိုင်ငံအတွင်း သတ်မှတ်ဧရိယာများရှိ အပြီးအပိုင် ဝယ်ယူမှုများတွင်သာ ရရှိနိုင်ပါသည်။',
  subscriptionSeparateEn: 'Monthly Starlink subscription fees are separate.',
  subscriptionSeparateBn: 'মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য।',
  subscriptionSeparateMy: 'လစဉ် Starlink Subscription ကြေး သီးခြားပေးဆောင်ရမည်။',
  rentalOwnershipNoteEn:
    'Starlink Standard 4X Rental requires BDT 7,000 total advance (BDT 4,200 activation charge + BDT 2,800 shipping fee). Advance payment only — no COD. Hardware ownership is not transferred.',
  rentalOwnershipNoteBn:
    'Standard 4X Rental Kit-এর জন্য মোট ৳৭,০০০ অগ্রিম পেমেন্ট আবশ্যক (৳৪,২০০ অ্যাক্টিভেশন চার্জ + ৳২,৮০০ শিপিং ফি)। শুধুমাত্র অগ্রিম পেমেন্ট — কোনো COD নেই। কিটের মালিকানা হস্তান্তর হয় না।',
  rentalOwnershipNoteMy:
    'Standard 4X Rental Kit အတွက် စုစုပေါင်း ৳7,000 ကြိုတင်ပေးချေရမည် (৳4,200 activation + ৳2,800 shipping)။ COD မရနိုင်ပါ။ စက်ပိုင်ဆိုင်မှု မလွှဲပြောင်းပါ။',
} as const;

export const COD_ELIGIBLE_BD_DISTRICTS = [
  'Dhaka',
  'Chittagong',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barisal',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Comilla',
  'Coxs Bazar',
  "Cox's Bazar",
  'Bogura',
  'Jessore',
  'Jashore',
  'Other',
];

export function isCodEligibleLocation(districtOrCountry?: string, isRental = false): boolean {
  if (isRental) return false;
  const val = (districtOrCountry || '').trim().toLowerCase();
  if (!val) return true;
  const nonBdHints = [
    'international',
    'worldwide',
    'global',
    'usa',
    'united states',
    'uk',
    'united kingdom',
    'myanmar',
    'india',
    'uae',
    'dubai',
    'saudi',
    'qatar',
    'singapore',
    'malaysia',
    'canada',
    'australia',
    'europe',
    'germany',
    'france',
    'japan',
    'africa',
  ];
  if (nonBdHints.some((hint) => val.includes(hint))) return false;
  return true;
}

export const CORE_FEATURED_VARIANT_IDS = [
  'starlink-mini-kit',
  'starlink-standard-4x',
  'starlink-rental-kit',
] as const;

export const RETIRED_PRODUCT_IDS = [
  'starlink-standard-4x-bd-residential',
  'starlink-mini-bd-residential',
  'starlink-standard-v5',
  'standard-v5',
] as const;

export function resolveRetiredProductId(
  productIdInput?: string | null,
  variantQueryInput?: string | null
): 'starlink-standard-4x-bd-residential' | 'starlink-mini-bd-residential' | 'starlink-standard-v5' | null {
  const pid = (productIdInput || '').trim().toLowerCase();
  const vq = (variantQueryInput || '').trim().toLowerCase();

  if (
    pid === 'starlink-standard-4x-bd-residential' ||
    pid === 'standard-4x-bd-residential' ||
    (pid === 'starlink-standard-4x' &&
      (vq === 'bd-residential' || vq === 'bd_residential' || vq === 'residential' || vq === 'bangladesh'))
  ) {
    return 'starlink-standard-4x-bd-residential';
  }

  if (
    pid === 'starlink-standard-v5' ||
    pid === 'standard-v5' ||
    pid === 'starlink-v5' ||
    pid.includes('standard-v5') ||
    pid.includes('standard_v5') ||
    vq === 'v5' ||
    vq === 'standard-v5'
  ) {
    return 'starlink-standard-v5';
  }

  if (
    pid === 'starlink-mini-bd-residential' ||
    pid === 'mini-bd-residential' ||
    ((pid === 'starlink-mini-kit' || pid === 'mini' || pid.includes('mini')) &&
      (vq === 'bd-residential' || vq === 'bd_residential' || vq === 'residential' || vq === 'bangladesh'))
  ) {
    return 'starlink-mini-bd-residential';
  }

  return null;
}

export function isRetiredProductVariant(
  productIdInput?: string | null,
  variantQueryInput?: string | null
): boolean {
  return resolveRetiredProductId(productIdInput, variantQueryInput) !== null;
}

export const DEFAULT_CENTRAL_PRODUCTS: Record<string, CentralProductPrice> = {
  'starlink-mini-kit': {
    id: 'starlink-mini-kit',
    sku: 'DSL-SL-MINI-GLB',
    name: 'Starlink Mini Global',
    nameBn: 'Starlink Mini Global',
    shortName: 'Starlink Mini Global',
    variantLabel: 'Global Roaming',
    variantType: 'global_roam',
    category: 'purchase',
    price: 21500,
    referencePrice: 26500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description:
      'Ultra-portable Starlink Mini Global kit with integrated Wi-Fi router for Bangladesh and international travel. Ships free with COD in Bangladesh and worldwide via DHL Express / FedEx. Service plans are optional at purchase and billed separately.',
    descriptionBn:
      'বিল্ট-ইন Wi-Fi রাউটারসহ আল্ট্রা-পোর্টেবল Starlink Mini Global কিট। বাংলাদেশে ফ্রি ডেলিভারি ও COD এবং বিশ্বব্যাপী DHL/FedEx শিপিং। সার্ভিস প্ল্যান ঐচ্ছিক এবং আলাদাভাবে বিল করা হয়।',
    cardSummary:
      'Portable dish with integrated Wi-Fi for Global Roaming travel. Ships BD (COD) & worldwide (DHL/FedEx). Service plan optional and billed separately.',
    cardSummaryBn:
      'বিল্ট-ইন Wi-Fi সহ পোর্টেবল Global Roaming কিট। বাংলাদেশ (COD) ও বিশ্বব্যাপী DHL/FedEx শিপিং। সার্ভিস প্ল্যান ঐচ্ছিক ও আলাদা।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'].officialSourceUrl,
    detailUrl: '/kits/starlink-mini-kit',
    stock: 25,
    active: true,
  },
  'starlink-standard-4x': {
    id: 'starlink-standard-4x',
    sku: 'DSL-SL-STD4X-GLB',
    name: 'Starlink Standard 4X Global',
    nameBn: 'Starlink Standard 4X Global',
    shortName: 'Starlink Standard 4X Global',
    variantLabel: 'Global Roaming — Roam Unlimited',
    variantType: 'global',
    category: 'purchase',
    price: 41500,
    referencePrice: 48000,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description:
      'Starlink Standard 4X Global kit for travel in destinations where Starlink Roam is supported, subject to local authorization, coverage, and Starlink roaming terms. Compatible service plan: Roam Unlimited (optional at checkout; recurring service fees are billed separately). Planning to use the kit in Myanmar, Thailand, Japan, Iran, Russia, or Ukraine? Contact DSLink before ordering so we can check availability for your exact destination.',
    descriptionBn:
      'সমর্থিত গন্তব্যে ভ্রমণের সময় Starlink Roam-এর সাথে ব্যবহারের জন্য Starlink Standard 4X Global কিট (স্থানীয় অনুমোদন, কভারেজ ও Starlink-এর রোমিং শর্তাবলি প্রযোজ্য)। সামঞ্জস্যপূর্ণ সার্ভিস প্ল্যান: Roam Unlimited (কিট কেনার সময় প্ল্যান যোগ করা ঐচ্ছিক; মাসিক সার্ভিস ফি আলাদাভাবে প্রযোজ্য)।',
    cardSummary:
      'Travel-ready Gen 3 Wi-Fi 6 kit for destinations where Starlink Roam is supported. Compatible with Roam Unlimited (recurring service fees separate).',
    cardSummaryBn:
      'Starlink Roam সমর্থিত গন্তব্যে ভ্রমণের জন্য Gen 3 Wi-Fi 6 গ্লোবাল কিট। Roam Unlimited সামঞ্জস্যপূর্ণ (মাসিক সার্ভিস ফি আলাদা)।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'].officialSourceUrl,
    detailUrl: '/kits/starlink-standard-4x',
    stock: 35,
    active: true,
  },
  'starlink-standard-4x-bd-residential': {
    id: 'starlink-standard-4x-bd-residential',
    sku: 'DSL-SL-STD4X-BD',
    name: 'Starlink Standard 4X Bangladesh',
    nameBn: 'Starlink Standard 4X Bangladesh',
    shortName: 'Starlink Standard 4X Bangladesh',
    variantLabel: 'Bangladesh Only',
    variantType: 'bd_residential',
    category: 'purchase',
    price: 25000,
    referencePrice: 48000,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: false,
    description:
      'Starlink Standard 4X (Gen 3 Wi-Fi 6) kit for Bangladesh purchase. FREE delivery & COD across Bangladesh. Adding a service plan at checkout is optional; recurring monthly service fees are billed separately.',
    descriptionBn:
      'বাংলাদেশে ব্যবহারের জন্য Starlink Standard 4X (Gen 3 Wi-Fi 6) কিট। বাংলাদেশে ফ্রি ডেলিভারি ও COD সুবিধা। চেকআউটে সার্ভিস প্ল্যান যোগ করা ঐচ্ছিক; মাসিক সাবস্ক্রিপশন আলাদা।',
    cardSummary:
      'Gen 3 Wi-Fi 6 hardware kit for Bangladesh use. Free BD delivery & COD. Service plan optional; monthly subscription billed separately.',
    cardSummaryBn:
      'বাংলাদেশে ব্যবহারের জন্য Gen 3 Wi-Fi 6 কিট। ফ্রি ডেলিভারি ও COD। সার্ভিস প্ল্যান ঐচ্ছিক; মাসিক সাবস্ক্রিপশন আলাদা।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'].officialSourceUrl,
    detailUrl: '/kits',
    stock: 0,
    active: false,
    retired: true,
  },
  'starlink-rental-kit': {
    id: 'starlink-rental-kit',
    sku: 'DSL-SL-STD4X-RENT',
    name: 'Starlink Standard 4X Rental',
    nameBn: 'Starlink Standard 4X Rental',
    shortName: 'Starlink Standard 4X Rental',
    variantLabel: '৳4,200 Activation + ৳2,800 Shipping',
    variantType: 'rental',
    category: 'rental',
    price: 4200,
    billingType: 'one-time',
    codEligible: false,
    globalDeliveryAvailable: false,
    description:
      'Starlink Standard 4X Rental — Bangladesh only. Total advance payment is ৳7,000 (৳4,200 activation charge + ৳2,800 shipping fee). Advance payment only (no COD). Requires choosing Residential Lite (৳4,200/month) or Residential (৳6,000/month). Hardware ownership is not transferred.',
    descriptionBn:
      'Starlink Standard 4X Rental — শুধুমাত্র বাংলাদেশে উপলব্ধ। মোট অগ্রিম পেমেন্ট ৳৭,০০০ (৳৪,২০০ অ্যাক্টিভেশন চার্জ + ৳২,৮০০ শিপিং ফি)। শুধুমাত্র অগ্রিম পেমেন্ট (কোনো COD নেই)। Residential Lite (৳৪,২০০/মাস) অথবা Residential (৳৬,০০০/মাস) মাসিক প্ল্যান নির্বাচন আবশ্যক।',
    cardSummary:
      '৳7,000 total advance (৳4,200 activation + ৳2,800 shipping). Advance payment only — no COD. Bangladesh only.',
    cardSummaryBn:
      'মোট ৳৭,০০০ অগ্রিম (৳৪,২০০ অ্যাক্টিভেশন + ৳২,৮০০ শিপিং)। শুধুমাত্র অগ্রিম পেমেন্ট — কোনো COD নেই।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'].officialSourceUrl,
    detailUrl: '/rental',
    stock: 50,
    active: true,
  },
  'starlink-mini-bd-residential': {
    id: 'starlink-mini-bd-residential',
    sku: 'DSL-SL-MINI-BD',
    name: 'Starlink Mini — Bangladesh Residential Kit (Retired)',
    nameBn: 'Starlink Mini — বাংলাদেশ রেসিডেন্সিয়াল কিট (বন্ধ অফার)',
    shortName: 'Starlink Mini · BD Residential (Retired)',
    variantLabel: 'Offer Retired',
    variantType: 'bd_residential',
    category: 'purchase',
    price: 9500,
    referencePrice: 26500,
    billingType: 'purchase',
    codEligible: false,
    globalDeliveryAvailable: false,
    description:
      'The ৳9,500 Bangladesh-only Starlink Mini promotional offer has been retired and is unavailable for new orders. Starlink Mini Global (৳21,500) remains available.',
    descriptionBn:
      '৳৯,৫০০ বাংলাদেশ-অনলি Starlink Mini অফারটি বন্ধ করা হয়েছে এবং নতুন অর্ডারের জন্য উপলব্ধ নয়। Starlink Mini Global (৳২১,৫০০) বর্তমানে উপলব্ধ রয়েছে।',
    cardSummary:
      'Retired Bangladesh-only Mini offer — no longer available for new orders.',
    cardSummaryBn:
      'এই অফারটি বর্তমানে নতুন অর্ডারের জন্য বন্ধ রয়েছে।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'].primaryPhoto!.alt.en,
    detailUrl: '/kits/starlink-mini-bd-residential',
    stock: 0,
    active: false,
    retired: true,
  },
  'starlink-standard-v5': {
    id: 'starlink-standard-v5',
    sku: 'DSL-SL-STD-V5',
    name: 'Starlink Standard V5 (Retired)',
    nameBn: 'Starlink Standard V5 (বন্ধ অফার)',
    shortName: 'Starlink Standard V5 (Retired)',
    variantLabel: 'Offer Retired',
    variantType: 'global',
    category: 'purchase',
    price: 0,
    billingType: 'purchase',
    codEligible: false,
    globalDeliveryAvailable: false,
    description:
      'Starlink Standard V5 has been retired from the DSLink catalog and is unavailable for new purchase or rental orders.',
    descriptionBn:
      'Starlink Standard V5 ক্যাটালগ থেকে অবসরে নেওয়া হয়েছে এবং নতুন ক্রয় বা রেন্টাল অর্ডারের জন্য উপলব্ধ নয়।',
    cardSummary: 'Retired model — unavailable for new purchase or rental orders.',
    cardSummaryBn: 'বন্ধ মডেল — নতুন ক্রয় বা রেন্টাল অর্ডারের জন্য উপলব্ধ নয়।',
    image: '',
    parentImage: '',
    fallbackImage: '',
    awaitingApprovedPhoto: true,
    imageAlt: 'Starlink Standard V5 (Retired)',
    detailUrl: '/kits/starlink-standard-v5',
    stock: 0,
    active: false,
    retired: true,
  },
  'starlink-high-performance': {
    id: 'starlink-high-performance',
    sku: 'DSL-SL-FHP',
    name: 'Starlink Flat High Performance Kit',
    nameBn: 'Starlink Flat High Performance এন্টারপ্রাইজ কিট',
    variantLabel: 'Enterprise Hardware Purchase',
    variantType: 'enterprise',
    category: 'purchase',
    price: 145000,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description:
      'Heavy-duty Flat High Performance kit for maritime, enterprise, ISP backhaul, and in-motion connectivity.',
    descriptionBn:
      'কর্পোরেট, আইএসপি, জাহাজ ও চলমান যানবাহনের জন্য হেভি-ডিউটি ফ্ল্যাট হাই-পারফরম্যান্স স্টারলিংক কিট।',
    image: PRODUCT_MEDIA_REGISTRY['starlink-high-performance'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['starlink-high-performance'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['starlink-high-performance'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['starlink-high-performance'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['starlink-high-performance'].officialSourceUrl,
    detailUrl: '/kits/starlink-high-performance',
    stock: 8,
    active: true,
  },
  'router-mini': {
    id: 'router-mini',
    sku: 'DSL-ACC-RTR-MINI',
    name: 'Router Mini | WiFi 5 Mesh Extender',
    nameBn: 'Router Mini | WiFi 5 মেশ এক্সটেন্ডার',
    variantLabel: 'Official Accessory',
    variantType: 'accessory',
    category: 'accessory',
    price: 9500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description: 'Compact auxiliary WiFi router mesh node for extending Starlink coverage.',
    descriptionBn: 'স্টারলিংক নেটওয়ার্ক কভারেজ বাড়ানোর জন্য কম্প্যাক্ট WiFi 5 মেশ রাউটার।',
    image: PRODUCT_MEDIA_REGISTRY['router-mini'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['router-mini'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['router-mini'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['router-mini'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['router-mini'].officialSourceUrl,
    detailUrl: '/kits/router-mini',
    stock: 20,
    active: true,
  },
  'router-3': {
    id: 'router-3',
    sku: 'DSL-ACC-RTR-GEN3',
    name: 'Gen 3 Tri-Band Wi-Fi 6 Router',
    nameBn: 'Gen 3 ট্রাই-ব্যান্ড Wi-Fi 6 রাউটার',
    variantLabel: 'Official Accessory',
    variantType: 'accessory',
    category: 'accessory',
    price: 14500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description: 'Tri-Band Wi-Fi 6 Router with two gigabit Ethernet ports.',
    descriptionBn: '২টি গিগাবিট ল্যান পোর্টসহ ট্রাই-ব্যান্ড Wi-Fi 6 রাউটার।',
    image: PRODUCT_MEDIA_REGISTRY['router-3'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['router-3'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['router-3'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['router-3'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['router-3'].officialSourceUrl,
    detailUrl: '/kits/router-3',
    stock: 15,
    active: true,
  },
  'ethernet-adapter': {
    id: 'ethernet-adapter',
    sku: 'DSL-ACC-ETH-ADP',
    name: 'Starlink Ethernet Adapter',
    nameBn: 'স্টারলিংক ইথারনেট অ্যাডাপ্টার',
    variantLabel: 'Official Accessory',
    variantType: 'accessory',
    category: 'accessory',
    price: 5500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description: 'Wired Gigabit RJ45 Ethernet adapter for direct LAN connections.',
    descriptionBn: 'সরাসরি তারযুক্ত গিগাবিট ল্যান সংযোগের জন্য ইথারনেট অ্যাডাপ্টার।',
    image: PRODUCT_MEDIA_REGISTRY['ethernet-adapter'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['ethernet-adapter'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['ethernet-adapter'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['ethernet-adapter'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['ethernet-adapter'].officialSourceUrl,
    detailUrl: '/kits/ethernet-adapter',
    stock: 25,
    active: true,
  },
  'cable-15m': {
    id: 'cable-15m',
    sku: 'DSL-ACC-CBL-15M',
    name: 'Starlink 15m Shielded Cable',
    nameBn: 'স্টারলিংক ১৫ মিটার শিল্ডেড কেবল',
    variantLabel: 'Official Accessory',
    variantType: 'accessory',
    category: 'accessory',
    price: 6500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description: '15m weatherproof outdoor Starlink replacement cable.',
    descriptionBn: '১৫ মিটার ওয়েদারপ্রুফ আউটডোর স্টারলিংক কেবল।',
    image: PRODUCT_MEDIA_REGISTRY['cable-15m'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['cable-15m'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['cable-15m'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['cable-15m'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['cable-15m'].officialSourceUrl,
    detailUrl: '/kits/cable-15m',
    stock: 20,
    active: true,
  },
  'cable-30m': {
    id: 'cable-30m',
    sku: 'DSL-ACC-CBL-30M',
    name: 'Starlink 30m Extended Cable',
    nameBn: 'স্টারলিংক ৩০ মিটার এক্সটেন্ডেড কেবল',
    variantLabel: 'Official Accessory',
    variantType: 'accessory',
    category: 'accessory',
    price: 11500,
    billingType: 'purchase',
    codEligible: true,
    globalDeliveryAvailable: true,
    description: '30m weatherproof outdoor extended Starlink cable.',
    descriptionBn: '৩০ মিটার ওয়েদারপ্রুফ এক্সটেন্ডেড স্টারলিংক কেবল।',
    image: PRODUCT_MEDIA_REGISTRY['cable-30m'].primaryPhoto!.fallbackSrc,
    parentImage: PRODUCT_MEDIA_REGISTRY['cable-30m'].primaryPhoto!.fallbackSrc,
    fallbackImage: PRODUCT_MEDIA_REGISTRY['cable-30m'].primaryPhoto!.fallbackSrc,
    awaitingApprovedPhoto: false,
    imageAlt: PRODUCT_MEDIA_REGISTRY['cable-30m'].primaryPhoto!.alt.en,
    officialSourceUrl: PRODUCT_MEDIA_REGISTRY['cable-30m'].officialSourceUrl,
    detailUrl: '/kits/cable-30m',
    stock: 15,
    active: true,
  },
};

export function createDefaultPricingSnapshot(): CentralPricingSnapshot {
  const products: Record<string, CentralProductPrice> = {};
  for (const [key, item] of Object.entries(DEFAULT_CENTRAL_PRODUCTS)) {
    products[key] = { ...item };
  }
  return {
    version: 9,
    updatedAt: new Date().toISOString(),
    currency: 'BDT',
    currencySymbol: '৳',
    products,
  };
}

export function formatBdt(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `৳${safe.toLocaleString('en-US')}`;
}

export function formatBdtBn(amount: number): string {
  const formatted = formatBdt(amount);
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return formatted.replace(/\d/g, (d) => bnDigits[Number(d)] ?? d);
}
