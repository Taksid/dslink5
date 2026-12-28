export type LegalPolicySlug =
  | 'rental-policy'
  | 'shipping-policy'
  | 'payment-policy'
  | 'subscription-policy'
  | 'location-policy'
  | 'fair-usage-policy'
  | 'restriction-policy'
  | 'return-policy'
  | 'cancellation-policy'
  | 'privacy-policy'
  | 'terms';

export interface LegalPolicySeoMeta {
  slug: LegalPolicySlug;
  path: `/Legal/${LegalPolicySlug}`;
  titleBn: string;
  titleMy: string;
  titleEn: string;
  shortDescBn: string;
  shortDescMy: string;
  shortDescEn: string;
}

export const LEGAL_POLICY_SEO_META: readonly LegalPolicySeoMeta[] = [
  {
    slug: 'rental-policy',
    path: '/Legal/rental-policy',
    titleBn: 'রেন্টাল নীতিমালা (Starlink Rental Policy)',
    titleMy: 'Starlink စက်ငှားရမ်းခြင်း မူဝါဒ (Rental Policy)',
    titleEn: 'Starlink Rental Policy & Fixed Address Terms',
    shortDescBn: 'Starlink Standard 4X রেন্টাল ফি ৳৩,০০০, ফিক্সড লোকেশন, মালিকানা ও সীমাবদ্ধতা।',
    shortDescMy: 'Starlink Standard 4X ငှားရမ်းခ BDT 3,000၊ ပုံသေတည်နေရာနှင့် ပိုင်ဆိုင်မှုစည်းကမ်းများ။',
    shortDescEn: 'Rental pricing, fixed Residential location rule, kit ownership, 5 TB/month policy, and no-COD terms.',
  },
  {
    slug: 'shipping-policy',
    path: '/Legal/shipping-policy',
    titleBn: 'শিপিং ও ডেলিভারি নীতিমালা (Shipping & Delivery Policy)',
    titleMy: 'ပို့ဆောင်ရေးနှင့် ပစ္စည်းအပ်နှံမှု မူဝါဒ (Shipping Policy)',
    titleEn: 'Bangladesh & Worldwide Shipping Policy',
    shortDescBn: 'বাংলাদেশে ৳০ ফ্রি ডেলিভারি (Steadfast/Pathao) এবং বিশ্বব্যাপী DHL/FedEx ৳২,৫০০ ডেলিভারি।',
    shortDescMy: 'ဘင်္ဂလားဒေ့ရှ် BDT 0 အခမဲ့ပို့ဆောင်မှုနှင့် နိုင်ငံတကာ DHL/FedEx ৳2,500 ပို့ဆောင်ရေးမူဝါဒ။',
    shortDescEn: 'Free courier delivery across all 64 districts of Bangladesh and worldwide DHL/FedEx fulfillment terms.',
  },
  {
    slug: 'payment-policy',
    path: '/Legal/payment-policy',
    titleBn: 'পেমেন্ট ও বিলিং নীতিমালা (Payment & Bangla QR Policy)',
    titleMy: 'ငွေပေးချေမှုနှင့် Bangla QR မူဝါဒ (Payment Policy)',
    titleEn: 'Payment Methods, Bangla QR & COD Eligibility Policy',
    shortDescBn: 'বিকাশ, নগদ, রকেট, উপায়, Bangla QR, NPSB ব্যাংক ট্রান্সফার, কার্ড ও COD যোগ্যতার শর্তাবলি।',
    shortDescMy: 'bKash၊ Nagad၊ Bangla QR၊ ဘဏ်လွှဲ၊ ကတ်နှင့် COD ငွေပေးချေမှု စည်းကမ်းများ။',
    shortDescEn: 'Verified Bangla QR, bKash/Nagad/NPSB, card payments, manual payment verification, and COD exclusion rules.',
  },
  {
    slug: 'subscription-policy',
    path: '/Legal/subscription-policy',
    titleBn: 'মাসিক সাবস্ক্রিপশন ও বিলিং নীতিমালা (Subscription Policy)',
    titleMy: 'လစဉ် ဝန်ဆောင်မှုနှင့် ငွေတောင်းခံလွှာ မူဝါဒ (Subscription Policy)',
    titleEn: 'Monthly Starlink Subscription & 29th-Day Billing Policy',
    shortDescBn: 'হার্ডওয়্যার কিট ও মাসিক প্ল্যানের পৃথক বিলিং, ২৯ তারিখের ইনভয়েস ও অটো-সাসপেনশন নিয়ম।',
    shortDescMy: 'စက်ပစ္စည်းဖိုးနှင့် လစဉ်ကြေးခွဲခြားခြင်း၊ ၂၉ ရက်နေ့ ငွေတောင်းခံလွှာနှင့် ဝန်ဆောင်မှုစည်းကမ်း။',
    shortDescEn: 'Hardware vs. monthly Starlink plan separation, 29th-day billing cycle, invoice payments, and top-up support.',
  },
  {
    slug: 'location-policy',
    path: '/Legal/location-policy',
    titleBn: 'সার্ভিস লোকেশন ও রোমিং নীতিমালা (Location & Roaming Policy)',
    titleMy: 'တည်နေရာနှင့် Roaming အသုံးပြုမှု မူဝါဒ (Location Policy)',
    titleEn: 'Fixed Service Address vs. Global Roaming Usage Policy',
    shortDescBn: 'ফিক্সড রেসিডেন্সিয়াল বনাম গ্লোবাল রোমিং কিট ব্যবহারের সীমাবদ্ধতা ও আন-লক নীতিমালা।',
    shortDescMy: 'ပုံသေတည်နေရာသုံး Residential နှင့် Global Roaming စက်များ၏ ကွာခြားချက်မူဝါဒ။',
    shortDescEn: 'Service location rules distinguishing fixed Bangladesh Residential and Rental kits from Global Roaming kits.',
  },
  {
    slug: 'fair-usage-policy',
    path: '/Legal/fair-usage-policy',
    titleBn: 'ডেটা ও ফেয়ার ইউজেজ নীতিমালা (Fair Usage Policy)',
    titleMy: 'ဒေတာနှင့် မျှတစွာ အသုံးပြုမှု မူဝါဒ (Fair Usage Policy)',
    titleEn: 'Data Quota & Fair Usage Policy (FUP)',
    shortDescBn: 'রেন্টাল কিটে মাসে ৫ টিবি পর্যন্ত লিমিট, আনলিমিটেড রেসিডেন্সিয়াল ও প্রো-প্ল্যান নীতিমালা।',
    shortDescMy: 'စက်ငှားရမ်းခြင်းတွင် 5 TB/month ကန့်သတ်ချက်နှင့် တရားဝင် Starlink FUP စည်းကမ်းများ။',
    shortDescEn: '5 TB monthly cap on Rental kits, deprioritization guidelines, and lawful bandwidth operation terms.',
  },
  {
    slug: 'restriction-policy',
    path: '/Legal/restriction-policy',
    titleBn: 'নীতিমালা সতর্কতা ও নিষিদ্ধ ব্যবহার (Restriction & Red Policy)',
    titleMy: 'တားမြစ်ထားသော အသုံးပြုမှုနှင့် မူဝါဒသတိပေးချက် (Restriction Policy)',
    titleEn: 'Hardware Restriction, Anti-Tampering & Red Policy Compliance',
    shortDescBn: 'অবৈধ ডাইভার্সন, অ্যাকাউন্ট টেম্পারিং ও সিন্ডিকেট প্রাইসিং প্রতিরোধ সংক্রান্ত নীতিমালা।',
    shortDescMy: 'ခွင့်ပြုချက်မရှိဘဲ စက်ရွှေ့ပြောင်းခြင်းနှင့် အကောင့်ချိုးဖောက်မှု တားမြစ်ချက်များ။',
    shortDescEn: 'Prohibited account tampering, geographic misuse restrictions, and anti-syndicate compliance rules.',
  },
  {
    slug: 'return-policy',
    path: '/Legal/return-policy',
    titleBn: 'রিটার্ন, ওয়ারেন্টি ও মানি-ব্যাক নীতিমালা (Return & Warranty Policy)',
    titleMy: 'ပြန်အမ်းငွေနှင့် ၂၄ လ အာမခံ မူဝါဒ (Return & Warranty Policy)',
    titleEn: '24-Month Warranty, Roaming Money-Back & Return Policy',
    shortDescBn: '২৪ মাসের রিপ্লেসমেন্ট ওয়ারেন্টি, ৯০ দিনের রোমিং রিফান্ড ও ওপেন-বক্স যাচাইকরণ প্রক্রিয়া।',
    shortDescMy: '၂၄ လ အစားထိုးအာမခံ၊ ရက် ၉၀ Roaming ငွေပြန်အမ်းအာမခံနှင့် ပြန်ပို့ခြင်းစည်းကမ်း။',
    shortDescEn: '24-month DSLink store replacement warranty, 90-day Roam money-back eligibility, and RMA terms.',
  },
  {
    slug: 'cancellation-policy',
    path: '/Legal/cancellation-policy',
    titleBn: 'অর্ডার বাতিল ও রিফান্ড নীতিমালা (Cancellation Policy)',
    titleMy: 'အော်ဒါပယ်ဖျက်ခြင်းနှင့် ငွေပြန်အမ်းခြင်း မူဝါဒ (Cancellation Policy)',
    titleEn: 'Order Cancellation & Pre-Dispatch Refund Policy',
    shortDescBn: 'ডিসপ্যাচের আগে অর্ডার ক্যান্সেলেশন, কুরিয়ার শিপমেন্ট রিজেকশন ও রিফান্ড টাইমলাইন।',
    shortDescMy: 'ပစ္စည်းမပို့မီ အော်ဒါပယ်ဖျက်ခြင်းနှင့် ငွေပြန်အမ်းသည့် အချိန်ကာလ သတ်မှတ်ချက်။',
    shortDescEn: 'Pre-dispatch order cancellations, DHL/courier cancellation deductions, and settlement timelines.',
  },
  {
    slug: 'privacy-policy',
    path: '/Legal/privacy-policy',
    titleBn: 'গোপনীয়তা ও ডেটা সুরক্ষা নীতিমালা (Privacy Policy)',
    titleMy: 'ကိုယ်ရေးအချက်အလက် လုံခြုံရေး မူဝါဒ (Privacy Policy)',
    titleEn: 'Privacy Policy & Customer Data Protection',
    shortDescBn: 'গ্রাহকের ব্যক্তিগত তথ্য, এনআইডি, কন্টাক্ট ও ডেটা ডিলিশন রিকোয়েস্ট সুরক্ষা নীতি।',
    shortDescMy: 'ဖောက်သည် အချက်အလက်များ၊ KYC နှင့် ဒေတာဖျက်သိမ်းခွင့် မူဝါဒ။',
    shortDescEn: 'Customer KYC/NID handling, payment security, minimal cookies, and GDPR-grade deletion rights.',
  },
  {
    slug: 'terms',
    path: '/Legal/terms',
    titleBn: 'ব্যবহারের সাধারণ শর্তাবলি (Terms & Conditions)',
    titleMy: 'ဝန်ဆောင်မှု စည်းကမ်းသတ်မှတ်ချက်များ (Terms & Conditions)',
    titleEn: 'Terms & Conditions of Service — DEV SPARK SOFT LIMITED (DSLink)',
    shortDescBn: 'DEV SPARK SOFT LIMITED (DNCC/037306) এবং DSLink প্ল্যাটফর্ম ব্যবহারের সাধারণ আইনি শর্তাবলি।',
    shortDescMy: 'DEV SPARK SOFT LIMITED နှင့် DSLink ဝန်ဆောင်မှုများ အသုံးပြုခြင်းဆိုင်ရာ ဥပဒေစည်းကမ်းများ။',
    shortDescEn: 'Master terms governing DSLink hardware sales, rental service agreements, WiFi Billing SaaS, and disputes.',
  },
];

const SEO_META_BY_SLUG = new Map<string, LegalPolicySeoMeta>();
for (const entry of LEGAL_POLICY_SEO_META) {
  SEO_META_BY_SLUG.set(entry.slug.toLowerCase(), entry);
}

const SLUG_ALIASES: Record<string, LegalPolicySlug> = {
  'billing-policy': 'subscription-policy',
  'refund-policy': 'return-policy',
  'warranty-policy': 'return-policy',
  'delivery-policy': 'shipping-policy',
  'roaming-policy': 'location-policy',
  'red-policy': 'restriction-policy',
  'tos': 'terms',
  'terms-of-service': 'terms',
};

export function resolveLegalPolicySeoBySlug(rawSlug?: string | null): LegalPolicySeoMeta | null {
  const clean = (rawSlug || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!clean) return null;
  const direct = SEO_META_BY_SLUG.get(clean);
  if (direct) return direct;
  const mappedSlug = SLUG_ALIASES[clean];
  return mappedSlug ? SEO_META_BY_SLUG.get(mappedSlug) || null : null;
}
