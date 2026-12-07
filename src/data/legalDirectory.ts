import { LEGAL_POLICY_MAP, LegalIconKey, LegalPolicySlug } from './legalPolicies';

export type LegalCategoryId =
  | 'orders-payments'
  | 'delivery-shipping'
  | 'rental-activation'
  | 'roaming-coverage'
  | 'warranty-returns'
  | 'privacy-company'
  | 'retailer-reseller'
  | 'notices-alerts';

export interface LegalDirectoryItem {
  id: string;
  href: string;
  /** True when href should be prefixed with active storefront locale (/bn, /my, /zh-hans). */
  localizeHref?: boolean;
  /** Optional slug matching LEGAL_POLICY_MAP so search indexes full policy body text. */
  policySlug?: LegalPolicySlug;
  icon: LegalIconKey;
  titleEn: string;
  titleBn: string;
  titleMy: string;
  summaryEn: string;
  summaryBn: string;
  summaryMy: string;
  keywords: string[];
}

export interface LegalDirectoryCategory {
  id: LegalCategoryId;
  titleEn: string;
  titleBn: string;
  titleMy: string;
  descriptionEn: string;
  descriptionBn: string;
  descriptionMy: string;
  items: LegalDirectoryItem[];
}

export const LEGAL_DIRECTORY_CATEGORIES: readonly LegalDirectoryCategory[] = [
  {
    id: 'orders-payments',
    titleEn: 'Orders & Payments',
    titleBn: 'অর্ডার ও পেমেন্ট',
    titleMy: 'အမှာစာနှင့် ငွေပေးချေမှု',
    descriptionEn: 'Storefront purchase terms, Bangla QR payments, billing rules, and order cancellations.',
    descriptionBn: 'অর্ডার শর্তাবলি, Bangla QR পেমেন্ট, সাবস্ক্রাইবার বিলিং ও অর্ডার বাতিলের নিয়মাবলি।',
    descriptionMy: 'ဝယ်ယူမှုစည်းကမ်း၊ Bangla QR ငွေပေးချေမှု၊ ဘီလ်စည်းမျဉ်းနှင့် ပယ်ဖျက်ခြင်းမူဝါဒများ။',
    items: [
      {
        id: 'terms',
        href: '/Legal/terms',
        localizeHref: true,
        policySlug: 'terms',
        icon: 'scale',
        titleEn: 'Terms & Conditions',
        titleBn: 'শর্তাবলি ও ব্যবহারের নিয়ম (Terms & Conditions)',
        titleMy: 'စည်းကမ်းသတ်မှတ်ချက်များ',
        summaryEn: 'General commercial terms governing all hardware sales, rentals, and orders.',
        summaryBn: 'হার্ডওয়্যার ক্রয়, রেন্টাল ও সকল অর্ডারের সাধারণ বাণিজ্যিক শর্তাবলি।',
        summaryMy: 'စက်ဝယ်ယူမှု၊ ငှားရမ်းမှုနှင့် အမှာစာအားလုံးအတွက် အထွေထွေစည်းကမ်းများ။',
        keywords: ['terms', 'conditions', 'agreement', 'legal', 'invoice', 'orders'],
      },
      {
        id: 'payment-policy',
        href: '/Legal/payment-policy',
        localizeHref: true,
        policySlug: 'payment-policy',
        icon: 'qr-code',
        titleEn: 'Bangla QR & Payment Policy',
        titleBn: 'Bangla QR ও পেমেন্ট নীতিমালা',
        titleMy: 'Bangla QR နှင့် ငွေပေးချေမှုမူဝါဒ',
        summaryEn: 'Manual Bangla QR verification, card checkout, and COD eligibility rules.',
        summaryBn: 'Bangla QR পেমেন্ট যাচাই, কার্ড পেমেন্ট ও COD প্রযোজ্যতার নিয়মাবলি।',
        summaryMy: 'Bangla QR စစ်ဆေးမှု၊ ကတ်ငွေပေးချေမှုနှင့် COD စည်းမျဉ်းများ။',
        keywords: ['payment', 'bangla qr', 'bkash', 'nagad', 'rocket', 'stripe', 'cod', 'card'],
      },
      {
        id: 'cancellation-policy',
        href: '/Legal/cancellation-policy',
        localizeHref: true,
        policySlug: 'cancellation-policy',
        icon: 'x-circle',
        titleEn: 'Cancellation Policy',
        titleBn: 'অর্ডার ও সার্ভিস বাতিলের নীতিমালা',
        titleMy: 'ပယ်ဖျက်ခြင်းမူဝါဒ',
        summaryEn: 'Order cancellation eligibility, refund timelines, and rental kit return steps.',
        summaryBn: 'অর্ডার বাতিলের যোগ্যতা, রিফান্ড সময়সীমা ও রেন্টাল বাতিলের প্রক্রিয়া।',
        summaryMy: 'အမှာစာပယ်ဖျက်ခွင့်၊ ငွေပြန်အမ်းချိန်နှင့် ငှားရမ်းစက်ပြန်အပ်မှု။',
        keywords: ['cancel', 'cancellation', 'refund', 'order cancel'],
      },
      {
        id: 'billing-policy',
        href: '/billing-policy',
        localizeHref: true,
        icon: 'credit-card',
        titleEn: 'Subscriber Billing Policy',
        titleBn: 'সাবস্ক্রাইবার বিলিং নীতিমালা',
        titleMy: 'လစဉ်ဘီလ်ပေးဆောင်မှု မူဝါဒ',
        summaryEn: 'Monthly 29th billing cycle, activation charges, 4-day notice schedule, and DSLink Pay.',
        summaryBn: 'মাসিক ২৯ তারিখের বিলিং চক্র, অ্যাক্টিভেশন চার্জ ও ৪ দিনের নোটিশ সূচি।',
        summaryMy: 'လစဉ် ၂၉ ရက်နေ့ ဘီလ်စက်ဝန်းနှင့် ၄ ရက် သတိပေးချက်စနစ်။',
        keywords: ['billing', 'invoice', '29th', 'subscriber', 'overdue', 'dslink pay', 'starlink billing'],
      },
    ],
  },
  {
    id: 'delivery-shipping',
    titleEn: 'Delivery & Shipping',
    titleBn: 'ডেলিভারি ও শিপিং',
    titleMy: 'ပို့ဆောင်ရေးနှင့် ဖြန့်ဖြူးမှု',
    descriptionEn: 'Domestic courier timelines across Bangladesh and DHL / FedEx worldwide dispatch.',
    descriptionBn: 'সারা বাংলাদেশে কুরিয়ার ডেলিভারি ও বিশ্বব্যাপী DHL / FedEx শিপিং নিয়মাবলি।',
    descriptionMy: 'ဘင်္ဂလားဒေ့ရှ်ပြည်တွင်းနှင့် ကမ္ဘာတစ်ဝှမ်း DHL / FedEx ပို့ဆောင်ရေးစည်းမျဉ်းများ။',
    items: [
      {
        id: 'shipping-policy',
        href: '/Legal/shipping-policy',
        localizeHref: true,
        policySlug: 'shipping-policy',
        icon: 'truck',
        titleEn: 'Shipping & Delivery Policy',
        titleBn: 'শিপিং ও ডেলিভারি নীতিমালা',
        titleMy: 'ပို့ဆောင်ရေးနှင့် ဖြန့်ဖြူးမှု မူဝါဒ',
        summaryEn: 'Dispatch timelines, free domestic delivery, rental shipping fees, and delivery checks.',
        summaryBn: 'ডিসপ্যাচ সময়, ফ্রি ডেলিভারি, রেন্টাল শিপিং চার্জ ও পার্সেল গ্রহণের নিয়ম।',
        summaryMy: 'ပို့ဆောင်ချိန်၊ အခမဲ့ပြည်တွင်းပို့ဆောင်မှုနှင့် စစ်ဆေးလက်ခံမှု။',
        keywords: ['shipping', 'delivery', 'courier', 'dhaka', 'dhl', 'fedex', 'dispatch'],
      },
      {
        id: 'worldwide-delivery',
        href: '/worldwide-delivery',
        localizeHref: true,
        icon: 'truck',
        titleEn: 'Worldwide Delivery Coverage',
        titleBn: 'বিশ্বব্যাপী ডেলিভারি কভারেজ',
        titleMy: 'ကမ္ဘာတစ်ဝှမ်း ပို့ဆောင်ရေးလွှမ်းခြုံမှု',
        summaryEn: 'International express shipping lanes, customs guidance, and regional transit estimates.',
        summaryBn: 'আন্তর্জাতিক এক্সপ্রেস শিপিং রুট, কাস্টমস নির্দেশনা ও আনুমানিক ডেলিভারি সময়।',
        summaryMy: 'နိုင်ငံတကာအမြန်ပို့ဆောင်ရေးနှင့် အကောက်ခွန်လမ်းညွှန်။',
        keywords: ['worldwide', 'international', 'dhl', 'fedex', 'myanmar', 'global', 'shipping'],
      },
    ],
  },
  {
    id: 'rental-activation',
    titleEn: 'Rental & Activation',
    titleBn: 'রেন্টাল ও অ্যাক্টিভেশন',
    titleMy: 'ငှားရမ်းခြင်းနှင့် စတင်အသုံးပြုမှု',
    descriptionEn: 'One-time rental fee rules, registered address lock, monthly plans, and 5 TB fair usage.',
    descriptionBn: 'এককালীন রেন্টাল ফি, প্রথম নিবন্ধিত লোকেশন, মাসিক প্ল্যান ও ৫ টিবি ফেয়ার ইউসেজ শর্তাবলি।',
    descriptionMy: 'ငှားရမ်းခ၊ ပထမမှတ်ပုံတင်လိပ်စာ၊ လစဉ်အစီအစဉ်နှင့် 5 TB မျှတစွာသုံးစွဲမှုမူဝါဒ။',
    items: [
      {
        id: 'rental-policy',
        href: '/Legal/rental-policy',
        localizeHref: true,
        policySlug: 'rental-policy',
        icon: 'file-check',
        titleEn: 'Starlink Rental Kit Policy',
        titleBn: 'Starlink রেন্টাল কিট নীতিমালা',
        titleMy: 'Starlink ငှားရမ်းစက် မူဝါဒ',
        summaryEn: 'One-time rental charge, hardware ownership retention, and mandatory return terms.',
        summaryBn: 'এককালীন রেন্টাল চার্জ, ডিভাইস মালিকানা ও বাধ্যতামূলক ফেরতের শর্তাবলি।',
        summaryMy: 'တစ်ကြိမ်တည်းငှားရမ်းခ၊ ပိုင်ဆိုင်မှုနှင့် ပြန်အပ်စည်းကမ်း။',
        keywords: ['rental', 'one-time', 'ownership', 'kit', '3000'],
      },
      {
        id: 'location-policy',
        href: '/Legal/location-policy',
        localizeHref: true,
        policySlug: 'location-policy',
        icon: 'map-pin',
        titleEn: 'First Registered Location Policy',
        titleBn: 'প্রথম নিবন্ধিত লোকেশন ও ঠিকানা পরিবর্তন নীতিমালা',
        titleMy: 'ပထမမှတ်ပုံတင်လိပ်စာ မူဝါဒ',
        summaryEn: 'Fixed registered address requirement and one-time address change allowance.',
        summaryBn: 'প্রথম নিবন্ধিত ঠিকানায় ব্যবহার ও সর্বোচ্চ একবার ঠিকানা পরিবর্তনের নিয়ম।',
        summaryMy: 'မှတ်ပုံတင်လိပ်စာတစ်ခုတည်းတွင် အသုံးပြုရန်နှင့် တစ်ကြိမ်ပြောင်းခွင့်။',
        keywords: ['location', 'address', 'gps', 'registered', 'move'],
      },
      {
        id: 'subscription-policy',
        href: '/Legal/subscription-policy',
        localizeHref: true,
        policySlug: 'subscription-policy',
        icon: 'credit-card',
        titleEn: 'Monthly Subscription & Billing Policy',
        titleBn: 'মাসিক সাবস্ক্রিপশন ও বিলিং নীতিমালা',
        titleMy: 'လစဉ်ကြေးနှင့် ဘီလ်မူဝါဒ',
        summaryEn: 'Separate monthly Starlink plan billing, eligible residential tiers, and suspension rules.',
        summaryBn: 'আলাদা মাসিক Starlink প্ল্যান বিল, অনুমোদিত প্যাকেজ ও স্থগিতকরণ নিয়ম।',
        summaryMy: 'လစဉ် Starlink ပက်ကေ့ချ်ကြေးနှင့် ဆိုင်းငံ့မှုစည်းကမ်း။',
        keywords: ['subscription', 'monthly', 'residential', 'lite', 'activation'],
      },
      {
        id: 'fair-usage-policy',
        href: '/Legal/fair-usage-policy',
        localizeHref: true,
        policySlug: 'fair-usage-policy',
        icon: 'database',
        titleEn: 'Fair Usage Policy (5 TB)',
        titleBn: 'ফেয়ার ইউসেজ নীতিমালা (মাসিক ৫ টিবি)',
        titleMy: 'မျှတစွာသုံးစွဲမှု မူဝါဒ (5 TB)',
        summaryEn: 'Monthly 5 TB rental data ceiling and network abuse prevention guidelines.',
        summaryBn: 'রেন্টাল কিটে মাসিক ৫ টিবি ডেটা সীমা ও অপব্যবহার প্রতিরোধের নিয়ম।',
        summaryMy: 'ငှားရမ်းစက်အတွက် လစဉ် 5 TB ဒေတာကန့်သတ်ချက်။',
        keywords: ['5 tb', 'fair usage', 'fup', 'data limit', 'bandwidth'],
      },
      {
        id: 'full-rental-terms',
        href: '/rental-policy',
        localizeHref: true,
        icon: 'file-check',
        titleEn: 'Full Rental Terms & FAQ',
        titleBn: 'সম্পূর্ণ রেন্টাল শর্তাবলি ও সাধারণ প্রশ্নোত্তর',
        titleMy: 'ငှားရမ်းခြင်း စည်းကမ်းအပြည့်အစုံနှင့် FAQ',
        summaryEn: 'Complete bilingual rental compliance summary and frequently asked questions.',
        summaryBn: 'রেন্টাল কমপ্লায়েন্সের পূর্ণাঙ্গ সারসংক্ষেপ ও সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর।',
        summaryMy: 'ငှားရမ်းခြင်းဆိုင်ရာ အပြည့်အစုံနှင့် အမေးများသောမေးခွန်းများ။',
        keywords: ['rental faq', 'rental terms', 'compliance', 'residential'],
      },
    ],
  },
  {
    id: 'roaming-coverage',
    titleEn: 'Roaming & Coverage',
    titleBn: 'রোমিং ও কভারেজ',
    titleMy: 'Roaming နှင့် လွှမ်းခြုံမှု',
    descriptionEn: 'Regional service restrictions, eligible roaming hardware, and the 90-day money-back guarantee.',
    descriptionBn: 'সার্ভিস বিধিনিষেধ, রোমিং ব্যবহারের শর্ত ও ৯০ দিনের মানি-ব্যাক গ্যারান্টি।',
    descriptionMy: 'ဝန်ဆောင်မှုကန့်သတ်ချက်များနှင့် ရက် ၉၀ Roaming ငွေပြန်အမ်းအာမခံ။',
    items: [
      {
        id: 'restriction-policy',
        href: '/Legal/restriction-policy',
        localizeHref: true,
        policySlug: 'restriction-policy',
        icon: 'shield-alert',
        titleEn: 'Service Restriction Policy',
        titleBn: 'সার্ভিস ও রোমিং বিধিনিষেধ নীতিমালা',
        titleMy: 'ဝန်ဆောင်မှုကန့်သတ်ချက် မူဝါဒ',
        summaryEn: 'Plan eligibility restrictions, location compliance, and prohibited resale or transfer.',
        summaryBn: 'প্যাকেজ সীমাবদ্ধতা, লোকেশন কমপ্লায়েন্স ও অননুমোদিত হস্তান্তর নিষেধাজ্ঞা।',
        summaryMy: 'ပက်ကေ့ချ်ကန့်သတ်ချက်နှင့် ခွင့်ပြုချက်မရှိဘဲ လွှဲပြောင်းမှုတားမြစ်ချက်။',
        keywords: ['restriction', 'roaming', 'restricted', 'compliance', 'ban'],
      },
      {
        id: 'money-back',
        href: '/money-back',
        localizeHref: true,
        icon: 'rotate-ccw',
        titleEn: '90-Day Roaming Money-Back Policy',
        titleBn: '৯০ দিনের রোমিং মানি-ব্যাক নীতিমালা',
        titleMy: 'ရက် ၉၀ Roaming ငွေပြန်အမ်း မူဝါဒ',
        summaryEn: 'Refund protection terms and claim verification for eligible Roam Unlimited kits.',
        summaryBn: 'যোগ্য Roam Unlimited কিটের জন্য ৯০ দিনের রিফান্ড সুরক্ষা ও ক্লেইম প্রক্রিয়া।',
        summaryMy: 'Roam Unlimited စက်များအတွက် ရက် ၉၀ ငွေပြန်အမ်းကာကွယ်မှု။',
        keywords: ['90-day', 'money-back', 'roaming guarantee', 'refund', 'claim'],
      },
    ],
  },
  {
    id: 'warranty-returns',
    titleEn: 'Warranty & Returns',
    titleBn: 'ওয়ারেন্টি ও রিটার্ন',
    titleMy: 'အာမခံနှင့် ပြန်လည်ပေးပို့မှု',
    descriptionEn: 'DSLink 24-month replacement warranty coverage and hardware return inspections.',
    descriptionBn: 'DSLink ২৪ মাসের রিপ্লেসমেন্ট ওয়ারেন্টি ও হার্ডওয়্যার রিটার্ন-রিপ্লেসমেন্ট নিয়মাবলি।',
    descriptionMy: 'DSLink ၂၄ လ အစားထိုးအာမခံနှင့် စက်ပြန်လည်ပေးပို့မှုစည်းကမ်း။',
    items: [
      {
        id: 'warranty',
        href: '/warranty',
        localizeHref: true,
        icon: 'file-check',
        titleEn: '24-Month Replacement Warranty',
        titleBn: '২৪ মাসের রিপ্লেসমেন্ট ওয়ারেন্টি',
        titleMy: '၂၄ လ အစားထိုးအာမခံ',
        summaryEn: 'DSLink hardware replacement coverage, serial verification, and warranty claim portal.',
        summaryBn: 'DSLink হার্ডওয়্যার রিপ্লেসমেন্ট কভারেজ, সিরিয়াল যাচাই ও ওয়ারেন্টি ক্লেইম।',
        summaryMy: 'DSLink စက်အစားထိုးအာမခံနှင့် အာမခံတောင်းခံမှု ပေါ်တယ်။',
        keywords: ['warranty', '24-month', 'replacement', 'serial', 'defect'],
      },
      {
        id: 'return-policy',
        href: '/Legal/return-policy',
        localizeHref: true,
        policySlug: 'return-policy',
        icon: 'rotate-ccw',
        titleEn: 'Return & Replacement Policy',
        titleBn: 'রিটার্ন ও রিপ্লেসমেন্ট নীতিমালা',
        titleMy: 'ပြန်လည်ပေးပို့မှုနှင့် အစားထိုးမူဝါဒ',
        summaryEn: 'Complete kit return requirements, damage inspection, and replacement eligibility.',
        summaryBn: 'সম্পূর্ণ কিট ফেরতের শর্ত, ক্ষতিপূরণ মূল্যায়ন ও রিপ্লেসমেন্ট যোগ্যতা।',
        summaryMy: 'စက်အစုံအလင်ပြန်အပ်မှု၊ စစ်ဆေးမှုနှင့် အစားထိုးခွင့်။',
        keywords: ['return', 'replacement', 'damaged', 'accessories', 'refund'],
      },
    ],
  },
  {
    id: 'privacy-company',
    titleEn: 'Privacy & Company',
    titleBn: 'প্রাইভেসি ও কোম্পানি তথ্য',
    titleMy: 'ကိုယ်ရေးလုံခြုံမှုနှင့် ကုမ္ပဏီအချက်အလက်',
    descriptionEn: 'Customer data handling, order security, and verified corporate registrations.',
    descriptionBn: 'গ্রাহকের ব্যক্তিগত তথ্যের সুরক্ষা এবং DEV SPARK SOFT LIMITED ও DS Softbank Corp.-এর নিবন্ধন তথ্য।',
    descriptionMy: 'ဝယ်ယူသူဒေတာလုံခြုံရေးနှင့် DEV SPARK SOFT LIMITED / DS Softbank Corp. မှတ်ပုံတင်အချက်အလက်။',
    items: [
      {
        id: 'company-profile',
        href: '/company-profile',
        localizeHref: true,
        icon: 'file-check',
        titleEn: 'DS Softbank Corp. — International Company Profile',
        titleBn: 'DS Softbank Corp. — আন্তর্জাতিক কোম্পানি প্রোফাইল',
        titleMy: 'DS Softbank Corp. — နိုင်ငံတကာ ကုမ္ပဏီ ပရိုဖိုင်',
        summaryEn:
          'Corporate structure of DEV SPARK SOFT LIMITED (Parent Company), DS Softbank Corp. (International Business Entity), DSLink (Bangladesh Operating Sub-Brand), and DevSpark Soft (Technology Brand), including official Starlink Business Profile.',
        summaryBn:
          'DEV SPARK SOFT LIMITED (Parent Company), DS Softbank Corp. (International Business Entity), DSLink (Bangladesh Operating Sub-Brand) এবং DevSpark Soft (Technology Brand)-এর কর্পোরেট কাঠামো ও অফিসিয়াল Starlink Business Profile।',
        summaryMy:
          'DEV SPARK SOFT LIMITED (မိခင်ကုမ္ပဏီ)၊ DS Softbank Corp. (နိုင်ငံတကာလုပ်ငန်း)၊ DSLink နှင့် DevSpark Soft တို့၏ ကုမ္ပဏီဖွဲ့စည်းပုံနှင့် Starlink Business Profile။',
        keywords: [
          'ds softbank corp',
          'softbank',
          'company profile',
          'corporate structure',
          'dev spark soft limited',
          'dslink',
          'devspark soft',
          'starlink business profile',
          'eulerapp',
          'alaskacompanydir',
        ],
      },
      {
        id: 'privacy-policy',
        href: '/Legal/privacy-policy',
        localizeHref: true,
        policySlug: 'privacy-policy',
        icon: 'lock',
        titleEn: 'Privacy Policy',
        titleBn: 'প্রাইভেসি নীতিমালা (Privacy Policy)',
        titleMy: 'ကိုယ်ရေးလုံခြုံမှု မူဝါဒ',
        summaryEn: 'How customer identity, contact, address, and payment proof records are protected.',
        summaryBn: 'গ্রাহকের পরিচয়, যোগাযোগ, ঠিকানা ও পেমেন্ট নথি কীভাবে সুরক্ষিত রাখা হয়।',
        summaryMy: 'ဝယ်ယူသူအချက်အလက်နှင့် ငွေပေးချေမှုမှတ်တမ်းများ ကာကွယ်ထားမှု။',
        keywords: ['privacy', 'data', 'personal information', 'security', 'company', 'dncc', 'alaska'],
      },
    ],
  },
  {
    id: 'retailer-reseller',
    titleEn: 'Retailer & Reseller',
    titleBn: 'রিটেইলার ও রিসেলার',
    titleMy: 'လက်လီနှင့် ပြန်လည်ရောင်းချသူ',
    descriptionEn: 'Authorized reseller eligibility, commission terms, payout rules, and brand compliance.',
    descriptionBn: 'অথোরাইজড রিসেলার যোগ্যতা, কমিশন কাঠামো, পেআউট নিয়ম ও পার্টনার কমপ্লায়েন্স।',
    descriptionMy: 'လက်လီရောင်းချသူ စည်းကမ်းချက်များ၊ ကော်မရှင်နှင့် ငွေထုတ်ယူမှုစည်းမျဉ်းများ။',
    items: [
      {
        id: 'retailer-terms',
        href: '/retailer#policy',
        localizeHref: false,
        icon: 'scale',
        titleEn: 'Retailer & Reseller Program Terms',
        titleBn: 'রিটেইলার ও রিসেলার প্রোগ্রাম শর্তাবলি',
        titleMy: 'လက်လီနှင့် ပြန်လည်ရောင်းချသူ စည်းကမ်းများ',
        summaryEn: 'Free partner verification, dropshipping fulfillment, commissions, and partner policies.',
        summaryBn: 'ফ্রি পার্টনার ভেরিফিকেশন, ড্রপশিপিং ডেলিভারি, কমিশন ও পার্টনার নীতিমালা।',
        summaryMy: 'အခမဲ့စစ်ဆေးမှု၊ dropshipping ပို့ဆောင်မှုနှင့် ကော်မရှင်စည်းကမ်း။',
        keywords: ['retailer', 'reseller', 'partner', 'commission', 'dropshipping', 'payout'],
      },
    ],
  },
  {
    id: 'notices-alerts',
    titleEn: 'Notices & Alerts',
    titleBn: 'নোটিশ ও সতর্কবার্তা',
    titleMy: 'အသိပေးချက်နှင့် သတိပေးချက်များ',
    descriptionEn: 'Official consumer protection bulletins regarding restricted hardware and rental resale.',
    descriptionBn: 'Restricted কিট, প্রতারণা ও অননুমোদিত রেন্টাল কিট বিক্রি বিষয়ে অফিশিয়াল সতর্কবার্তা।',
    descriptionMy: 'ကန့်သတ်စက်များနှင့် ဈေးကွက်သတိပေးချက် တရားဝင်ကြေညာချက်များ။',
    items: [
      {
        id: 'red-policy-alert',
        href: '/red-policy-alert',
        localizeHref: true,
        icon: 'shield-alert',
        titleEn: 'Red Policy Alert',
        titleBn: 'রেড পলিসি অ্যালার্ট (Red Policy Alert)',
        titleMy: 'Red Policy Alert',
        summaryEn: 'Consumer warning on locked, used, or restricted Starlink kits sold below verified cost.',
        summaryBn: 'লকড, ব্যবহৃত বা Restricted Starlink কিট কেনার ঝুঁকি ও গ্রাহক সুরক্ষা সতর্কবার্তা।',
        summaryMy: 'လော့ခ်ကျနေသော သို့မဟုတ် အသုံးပြုပြီး Starlink စက်များအတွက် သတိပေးချက်။',
        keywords: ['red policy alert', 'alert', 'warning', 'restricted', 'scam', 'invoice'],
      },
      {
        id: 'price-syndicate-alert',
        href: '/price-syndicate-alert',
        localizeHref: true,
        icon: 'shield-alert',
        titleEn: 'Price Syndicate Alert',
        titleBn: 'প্রাইস সিন্ডিকেট অ্যালার্ট (Price Syndicate Alert)',
        titleMy: 'Price Syndicate Alert',
        summaryEn: 'Advisory comparing full-ownership kits against undisclosed rental kits sold as new.',
        summaryBn: 'নতুন কিটের নামে গোপন রেন্টাল কিট বিক্রির ঝুঁকি ও সম্পূর্ণ মালিকানার তুলনা।',
        summaryMy: 'ငှားရမ်းစက်ကို အသစ်အဖြစ်ရောင်းချမှုအန္တရာယ် သတိပေးချက်။',
        keywords: ['price syndicate', 'syndicate alert', 'rental kit alert', 'ownership', 'alert'],
      },
    ],
  },
] as const;

export const TOTAL_LEGAL_DIRECTORY_ITEMS = LEGAL_DIRECTORY_CATEGORIES.reduce(
  (sum, cat) => sum + cat.items.length,
  0
);

export function findLegalCategoryBySlug(slug: string): LegalDirectoryCategory | null {
  const normalized = (slug || '').trim().toLowerCase();
  for (const cat of LEGAL_DIRECTORY_CATEGORIES) {
    if (cat.items.some((item) => item.policySlug === normalized || item.id === normalized)) {
      return cat;
    }
  }
  return null;
}

export function matchesLegalDirectoryItem(
  item: LegalDirectoryItem,
  category: LegalDirectoryCategory,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  const parts: string[] = [
    category.titleEn,
    category.titleBn,
    category.titleMy,
    item.titleEn,
    item.titleBn,
    item.titleMy,
    item.summaryEn,
    item.summaryBn,
    item.summaryMy,
    ...item.keywords,
  ];

  if (item.policySlug && LEGAL_POLICY_MAP[item.policySlug]) {
    const doc = LEGAL_POLICY_MAP[item.policySlug];
    parts.push(
      doc.titleEn,
      doc.titleBn,
      doc.titleMy,
      doc.shortDescEn,
      doc.shortDescBn,
      doc.shortDescMy,
      doc.introEn,
      doc.introBn,
      doc.introMy
    );
  }

  const haystack = parts.join(' ').toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}
