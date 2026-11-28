export interface RetailerTranslationPack {
  lang: string;
  dir: 'ltr' | 'rtl';
  navRetailerLogin: string;
  navWorldwideDirectory: string;
  navCountryLabel: string;
  navLanguageLabel: string;
  badgeFreeVerification: string;
  heroTitleTemplate: string;
  heroSubtitleTemplate: string;
  /** Exact Bangladesh Bangla headline/description override */
  bdHeroTitle?: string;
  bdHeroSubtitle?: string;
  ctaApplyNow: string;
  ctaWhatsapp: string;
  marketStatusLiveLocal: string;
  marketStatusLiveDhl: string;
  marketStatusPartnerInquiry: string;
  howItWorksTitle: string;
  howItWorksSteps: Array<{ title: string; body: string }>;
  eligibleProductsTitle: string;
  eligibleProductsSubtitle: string;
  orderModeATitle: string;
  orderModeADesc: string;
  orderModeBTitle: string;
  orderModeBDesc: string;
  commissionSectionTitle: string;
  commissionPurchaseTitle: string;
  commissionPurchaseDesc: string;
  commissionPurchaseExample: string;
  commissionRentalTitle: string;
  commissionRentalDesc: string;
  commissionRentalExample: string;
  payoutMethodsTitle: string;
  policySectionTitle: string;
  policyBullets: string[];
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
  formTitle: string;
  formSubtitle: string;
  fieldContactName: string;
  fieldBusinessName: string;
  fieldCountry: string;
  fieldRegion: string;
  fieldBusinessAddress: string;
  fieldEmail: string;
  fieldPhone: string;
  fieldWhatsapp: string;
  fieldSalesChannel: string;
  fieldStoreCount: string;
  fieldWebsite: string;
  fieldExpectedVolume: string;
  fieldProductsInterest: string;
  fieldStorefrontPhoto: string;
  fieldDistributorInfo: string;
  fieldAcceptPolicy: string;
  submitButton: string;
  submittingLabel: string;
  validationRequired: string;
  validationPolicyRequired: string;
  receiptTitle: string;
  receiptBody: string;
  receiptStatusPending: string;
  receiptReferenceLabel: string;
  whatsappPrefillTemplate: string;
}

const EN_PACK: RetailerTranslationPack = {
  lang: 'en',
  dir: 'ltr',
  navRetailerLogin: 'Retailer Login',
  navWorldwideDirectory: 'All 249 Countries',
  navCountryLabel: 'Country',
  navLanguageLabel: 'Language',
  badgeFreeVerification: 'Zero-Cost Application & Free Account Verification',
  heroTitleTemplate: 'Become a DSLink Starlink Retailer or Reseller in {country}',
  heroSubtitleTemplate:
    'Start selling genuine Starlink kits with zero inventory risk. Set your own customer selling price, let DSLink ship parcels directly under your approved business name, and withdraw verified profits to your account.',
  ctaApplyNow: 'Apply as a Retailer',
  ctaWhatsapp: 'Chat on WhatsApp (+880 1326-370218)',
  marketStatusLiveLocal: 'Active Local Fulfillment & COD Available',
  marketStatusLiveDhl: 'Active International DHL / FedEx Dropshipping',
  marketStatusPartnerInquiry: 'Partner Applications Open — Case-by-Case Market Review',
  howItWorksTitle: 'How DSLink Dropshipping Works',
  howItWorksSteps: [
    {
      title: '1. Apply Free & Get Verified',
      body: 'Submit your retailer application at zero cost. Once approved by DSLink, set your password via a secure email link to activate your portal.',
    },
    {
      title: '2. Set Your Selling Price',
      body: 'Choose Kit + Package & Activation, Kit Only, or Bangladesh Rental from the live catalog and enter your customer price.',
    },
    {
      title: '3. Branded Dispatch to Customer',
      body: 'DSLink packs and ships directly to your customer under your approved business name while keeping internal wholesale pricing private.',
    },
    {
      title: '4. Instant Commission Release & Payout',
      body: 'Once delivery and payment are verified (including COD remittance), your commission unlocks immediately for bKash, Nagad, or bank withdrawal.',
    },
  ],
  eligibleProductsTitle: 'Eligible Starlink Kits & Package Options',
  eligibleProductsSubtitle:
    'Every order supports customer-owned Starlink activation or hardware-only delivery with exact server-validated pricing.',
  orderModeATitle: 'Option A: Kit + Package & Activation',
  orderModeADesc:
    'Includes eligible Starlink plan selection, customer-owned setup email, and DSLink Activation Queue handling. Official Starlink setup email goes directly to the customer — DSLink never stores Starlink passwords.',
  orderModeBTitle: 'Option B: Kit Only — Without Package',
  orderModeBDesc:
    'Hardware, applicable shipping, and tax only. Customer arranges Starlink activation and monthly subscription independently.',
  commissionSectionTitle: 'Transparent Retailer Commission & Payouts',
  commissionPurchaseTitle: 'Purchase Kits Commission',
  commissionPurchaseDesc:
    'Earn 10% of the live DSLink hardware list price plus 100% of any markup you add above list price. Shipping, tax, subscriptions, and activation charges are excluded from hardware commission.',
  commissionPurchaseExample:
    'Example: List price ৳12,500 sold at ৳14,000 → 10% (৳1,250) + markup (৳1,500) = ৳2,750 commission.',
  commissionRentalTitle: 'Bangladesh Rental Commission',
  commissionRentalDesc:
    'Commission equals your rental package selling price minus ৳2,800 one-time activation and the selected first month’s subscription.',
  commissionRentalExample:
    'Example: With a ৳4,200 Residential Lite subscription, base is ৳7,000. Selling at ৳8,000 earns ৳1,000 commission.',
  payoutMethodsTitle: 'Supported Payout Methods',
  policySectionTitle: 'DSLink Retailer Program Policy',
  policyBullets: [
    'Worldwide Applications & Free Verification: Retailers from all 249 ISO 3166-1 countries and territories may apply for free. Application, verification, and password setup cost zero.',
    'Branded Dropshipping: Parcels and packing slips display your approved retailer business name with required courier return details. Internal pricing and commissions remain strictly private.',
    'Purchase Modes & Official Starlink Handoff: Choose Kit + Package & Activation or Kit Only. Customers always set their own Starlink passwords via official Starlink emails; DSLink never collects or stores Starlink login credentials.',
    'Bangladesh Rental Policy: Fixed Bangladesh service address and Residential plan only; requires advance payment of ৳2,800 activation plus first-month subscription.',
    'Commissions, Payouts & Reversals: Calculated in integer minor units per currency and snapshotted on each order. Pending commission releases immediately upon verified delivery and payment collection. Refunds create automatic ledger reversals.',
    'Warranty, Returns & Customer Data: Covered under 24-month DSLink store inspection replacement terms. Customer contact and delivery details are used strictly for order fulfillment and official activation handoff.',
  ],
  faqTitle: 'Frequently Asked Questions',
  faqs: [
    {
      q: 'Is there any fee to apply or verify my DSLink retailer account?',
      a: 'No. Applying, verifying your business, and activating your retailer portal password cost zero.',
    },
    {
      q: 'Will my customer see DSLink wholesale pricing or my commission?',
      a: 'No. Branded parcel labels and packing slips use your approved business name and hide DSLink internal hardware prices and commissions.',
    },
    {
      q: 'When can I withdraw my earned commission?',
      a: 'Pending commission releases to your available balance immediately after delivery and payment (including COD courier remittance) are verified. Withdraw anytime via bKash, Nagad, or bank transfer.',
    },
    {
      q: 'Can I apply if DSLink does not yet have local inventory in my country?',
      a: 'Yes. Applications are open worldwide across all 249 countries and territories. Our team reviews regional supply and DHL/FedEx fulfillment options for your market.',
    },
  ],
  formTitle: 'Retailer & Reseller Application Form',
  formSubtitle: 'Free verification · Reviewed by DEV SPARK SOFT LIMITED',
  fieldContactName: 'Full Contact Name *',
  fieldBusinessName: 'Business / Store Name *',
  fieldCountry: 'Country / Territory *',
  fieldRegion: 'State / Division / Region *',
  fieldBusinessAddress: 'Business Address *',
  fieldEmail: 'Business Email *',
  fieldPhone: 'Phone Number *',
  fieldWhatsapp: 'WhatsApp Number *',
  fieldSalesChannel: 'Primary Sales Channel *',
  fieldStoreCount: 'Number of Physical Stores (if applicable)',
  fieldWebsite: 'Website, Facebook Page, or Online Shop URL',
  fieldExpectedVolume: 'Expected Monthly Volume *',
  fieldProductsInterest: 'Products of Interest *',
  fieldStorefrontPhoto: 'Optional Private Storefront Photo (JPG/PNG/WebP, max 3MB)',
  fieldDistributorInfo: 'Distributor / Business Notes (Optional)',
  fieldAcceptPolicy:
    'I accept the DSLink Retailer Program Policy, Branded Dropshipping Terms, and Privacy Policy.',
  submitButton: 'Submit Free Retailer Application',
  submittingLabel: 'Submitting application…',
  validationRequired: 'Please complete all required fields before submitting.',
  validationPolicyRequired: 'Please accept the DSLink Retailer & Privacy Policy to continue.',
  receiptTitle: 'Application Received — Pending Activation',
  receiptBody:
    'Thank you for applying to DevSpark Link (DSLink). Your application is now Pending Activation. Dashboard, ordering, and payout access remain locked until admin approval and password setup.',
  receiptStatusPending: 'Pending Activation',
  receiptReferenceLabel: 'Application Reference',
  whatsappPrefillTemplate:
    'Hi DSLink, I am interested in becoming a Starlink Retailer/Reseller in {country}. Please share onboarding details.',
};

const BN_PACK: RetailerTranslationPack = {
  ...EN_PACK,
  lang: 'bn',
  dir: 'ltr',
  navRetailerLogin: 'রিটেইলার লগইন',
  navWorldwideDirectory: 'সকল ২৪৯টি দেশ',
  navCountryLabel: 'দেশ নির্বাচন',
  navLanguageLabel: 'ভাষা',
  badgeFreeVerification: 'বিনামূল্যে আবেদন ও অ্যাকাউন্ট ভেরিফিকেশন (৳০ চার্জ)',
  heroTitleTemplate: '{country}-এ DSLink-এর রিটেইলার বা রিসেলার হয়ে Starlink বিক্রি করুন',
  heroSubtitleTemplate:
    'স্টক ছাড়াই বিক্রি শুরু করুন। আপনি বিক্রয়মূল্য ঠিক করুন, আমরা আপনার ব্যবসার নামে গ্রাহকের কাছে পার্সেল পাঠাব। ডেলিভারি ও পেমেন্ট যাচাই হলে আপনার লাভ ড্যাশবোর্ডে জমা হবে।',
  bdHeroTitle: 'বাংলাদেশে DSLink-এর রিটেইলার বা রিসেলার হয়ে Starlink বিক্রি করুন',
  bdHeroSubtitle:
    'স্টক ছাড়াই বিক্রি শুরু করুন। আপনি বিক্রয়মূল্য ঠিক করুন, আমরা আপনার ব্যবসার নামে গ্রাহকের কাছে পার্সেল পাঠাব। ডেলিভারি ও পেমেন্ট যাচাই হলে আপনার লাভ ড্যাশবোর্ডে জমা হবে।',
  ctaApplyNow: 'রিটেইলার হিসেবে আবেদন করুন',
  ctaWhatsapp: 'WhatsApp-এ কথা বলুন (+880 1326-370218)',
  marketStatusLiveLocal: 'বাংলাদেশে লোকাল ডেলিভারি ও COD চালু আছে',
  marketStatusLiveDhl: 'DHL / FedEx আন্তর্জাতিক ড্রপশিপিং চালু আছে',
  marketStatusPartnerInquiry: 'পার্টনার আবেদন খোলা আছে — মার্কেট যাচাই সাপেক্ষে',
  howItWorksTitle: 'DSLink ড্রপশিপিং কীভাবে কাজ করে',
  howItWorksSteps: [
    {
      title: '১. বিনামূল্যে আবেদন ও ভেরিফিকেশন',
      body: 'কোনো ফি ছাড়াই রিটেইলার আবেদন জমা দিন। অ্যাডমিন অনুমোদনের পর ইমেইলে পাসওয়ার্ড সেট লিংক পেয়ে পোর্টাল অ্যাক্টিভ করুন।',
    },
    {
      title: '২. নিজের বিক্রয়মূল্য ঠিক করুন',
      body: 'লাইভ ক্যাটালগ থেকে কিট ও প্যাকেজসহ অ্যাক্টিভেশন, শুধু কিট, অথবা বাংলাদেশ রেন্টাল বেছে নিয়ে গ্রাহকের দাম নির্ধারণ করুন।',
    },
    {
      title: '৩. আপনার ব্যবসার নামে পার্সেল ডেলিভারি',
      body: 'DSLink আপনার অনুমোদিত ব্যবসার নামে সরাসরি গ্রাহকের কাছে পার্সেল পাঠাবে; আমাদের হোলসেল দাম ও কমিশন সম্পূর্ণ গোপন থাকবে।',
    },
    {
      title: '৪. ডেলিভারির পর কমিশন ও উইথড্র',
      body: 'ডেলিভারি ও পেমেন্ট যাচাই (COD রেমিট্যান্সসহ) সম্পন্ন হলেই কমিশন Available ব্যালেন্সে যোগ হবে এবং বিকাশ, নগদ বা ব্যাংকে উত্তোলন করতে পারবেন।',
    },
  ],
  eligibleProductsTitle: 'যোগ্য Starlink কিট ও প্যাকেজ অপশনসমূহ',
  eligibleProductsSubtitle:
    'প্রতিটি অর্ডারে গ্রাহকের নিজস্ব ইমেইলে অ্যাক্টিভেশন অথবা শুধু হার্ডওয়্যার ডেলিভারির সুবিধা রয়েছে।',
  orderModeATitle: 'অপশন A: কিট ও প্যাকেজসহ অ্যাক্টিভেশন',
  orderModeADesc:
    'সাবস্ক্রিপশন প্যাকেজ নির্বাচন ও গ্রাহকের নিজস্ব Starlink সেটআপ ইমেইল যুক্ত থাকবে। অফিসিয়াল Starlink ইমেইল গ্রাহকের কাছেই যাবে — DSLink কখনো Starlink পাসওয়ার্ড সংরক্ষণ করে না।',
  orderModeBTitle: 'অপশন B: শুধু কিট — প্যাকেজ ছাড়া',
  orderModeBDesc:
    'শুধুমাত্র হার্ডওয়্যার, প্রযোজ্য ডেলিভারি ও ট্যাক্স চার্জ। গ্রাহক নিজেই Starlink অ্যাক্টিভেশন ও মাসিক প্ল্যান পরিচালনা করবেন।',
  commissionSectionTitle: 'স্বচ্ছ কমিশন হিসাব ও পেআউট পদ্ধতি',
  commissionPurchaseTitle: 'পারচেজ কিট কমিশন',
  commissionPurchaseDesc:
    'DSLink হার্ডওয়্যার লিস্ট প্রাইসে বিক্রি করলে ১০% কমিশন এবং লিস্ট প্রাইসের উপরে যতটুকু দাম বাড়াবেন তার ১০০% মার্কআপ আপনার। শিপিং, ট্যাক্স, সাবস্ক্রিপশন বা অ্যাক্টিভেশন ফি কমিশনের বাইরে।',
  commissionPurchaseExample:
    'উদাহরণ: লিস্ট প্রাইস ৳১২,৫০০ এবং বিক্রয়মূল্য ৳১৪,০০০ হলে কমিশন = ১০% (৳১,২৫০) + মার্কআপ (৳১,৫০০) = ৳২,৭৫০।',
  commissionRentalTitle: 'বাংলাদেশ রেন্টাল কমিশন',
  commissionRentalDesc:
    'রেন্টাল প্যাকেজ বিক্রয়মূল্য থেকে ৳২,৮০০ এককালীন অ্যাক্টিভেশন এবং প্রথম মাসের সাবস্ক্রিপশন বাদ দিলে বাকি পুরো টাকা আপনার কমিশন।',
  commissionRentalExample:
    'উদাহরণ: ৳৪,২০০ Residential Lite প্ল্যানে বেস ৳৭,০০০। ৳৮,০০০ টাকায় বিক্রি করলে কমিশন ৳১,০০০।',
  payoutMethodsTitle: 'পেআউট ও উত্তোলন মাধ্যম',
  policySectionTitle: 'DSLink রিটেইলার ও রিসেলার নীতিমালা',
  policyBullets: [
    'বিনামূল্যে আবেদন ও ভেরিফিকেশন: বিশ্বের সকল ২৪৯টি দেশ থেকে বিনামূল্যে আবেদন করা যাবে। আবেদন, ভেরিফিকেশন ও পাসওয়ার্ড সেটআপে কোনো ফি নেই।',
    'ব্র্যান্ডেড ড্রপশিপিং: পার্সেল লেবেল ও প্যাকিং স্লিপে আপনার অনুমোদিত ব্যবসার নাম থাকবে। ইন্টারনাল প্রাইস ও কমিশন গোপন থাকবে।',
    'অর্ডার মোড ও অ্যাকাউন্ট নিরাপত্তা: কিট+প্যাকেজ অ্যাক্টিভেশন বা শুধু কিট বেছে নেওয়া যাবে। Starlink পাসওয়ার্ড সবসময় গ্রাহক নিজে সেট করবেন।',
    'বাংলাদেশ রেন্টাল: ফিক্সড সার্ভিস অ্যাড্রেস ও Residential প্ল্যানে অগ্রিম পেমেন্টে ৳২,৮০০ অ্যাক্টিভেশন + প্রথম মাসের সাবস্ক্রিপশন প্রযোজ্য।',
    'কমিশন, পেআউট ও রিফান্ড রিভার্সাল: ডেলিভারি ও পেমেন্ট যাচাই হলেই কমিশন Available হবে। রিফান্ড হলে লেজারে স্বয়ংক্রিয় রিভার্সাল হবে।',
    'ওয়ারেন্টি ও গ্রাহক তথ্য সুরক্ষা: ২৪ মাসের DSLink রিপ্লেসমেন্ট ওয়ারেন্টি ও নিরাপদ ডেটা হ্যান্ডলিং নীতিমালা প্রযোজ্য।',
  ],
  faqTitle: 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)',
  faqs: [
    {
      q: 'রিটেইলার আবেদন বা অ্যাকাউন্ট ভেরিফিকেশনের জন্য কি কোনো টাকা লাগে?',
      a: 'না, আবেদন, ভেরিফিকেশন এবং পাসওয়ার্ড সেটআপ সম্পূর্ণ বিনামূল্যে (৳০)।',
    },
    {
      q: 'গ্রাহক কি আমার কমিশন বা DSLink-এর হোলসেল দাম জানতে পারবেন?',
      a: 'না। পার্সেল লেবেল ও প্যাকিং স্লিপে আপনার ব্যবসার নাম থাকবে এবং ইন্টারনাল প্রাইস বা কমিশন কখনো দেখানো হবে না।',
    },
    {
      q: 'কমিশন কখন এবং কীভাবে তুলতে পারব?',
      a: 'ডেলিভারি এবং পেমেন্ট (COD রেমিট্যান্সসহ) যাচাই হওয়ার সাথে সাথেই কমিশন Available হবে এবং আপনি bKash, Nagad বা ব্যাংক ট্রান্সফারে উত্তোলন করতে পারবেন।',
    },
  ],
  formTitle: 'রিটেইলার ও রিসেলার আবেদন ফর্ম',
  formSubtitle: 'বিনামূল্যে ভেরিফিকেশন · DEV SPARK SOFT LIMITED',
  fieldContactName: 'আপনার পূর্ণ নাম *',
  fieldBusinessName: 'ব্যবসা / দোকানের নাম *',
  fieldCountry: 'দেশ / অঞ্চল *',
  fieldRegion: 'বিভাগ / জেলা / অঞ্চল *',
  fieldBusinessAddress: 'ব্যবসার সম্পূর্ণ ঠিকানা *',
  fieldEmail: 'ব্যবসায়িক ইমেইল *',
  fieldPhone: 'ফোন নম্বর *',
  fieldWhatsapp: 'WhatsApp নম্বর *',
  fieldSalesChannel: 'প্রধান বিক্রয় মাধ্যম *',
  fieldStoreCount: 'দোকান / শোরুম সংখ্যা (প্রযোজ্য হলে)',
  fieldWebsite: 'ওয়েবসাইট বা ফেসবুক শপ লিংক',
  fieldExpectedVolume: 'মাসিক সম্ভাব্য অর্ডার সংখ্যা *',
  fieldProductsInterest: 'আগ্রহী পণ্যসমূহ *',
  fieldStorefrontPhoto: 'দোকানের ছবি (ঐচ্ছিক, ব্যক্তিগত ভেরিফিকেশনের জন্য)',
  fieldDistributorInfo: 'ডিস্ট্রিবিউটর বা ব্যবসার অতিরিক্ত তথ্য (ঐচ্ছিক)',
  fieldAcceptPolicy: 'আমি DSLink রিটেইলার নীতিমালা এবং প্রাইভেসি পলিসিতে সম্মত আছি।',
  submitButton: 'বিনামূল্যে রিটেইলার আবেদন জমা দিন',
  submittingLabel: 'আবেদন জমা হচ্ছে…',
  validationRequired: 'অনুগ্রহ করে সকল আবশ্যক তথ্য সঠিকভাবে পূরণ করুন।',
  validationPolicyRequired: 'আবেদন জমা দিতে DSLink রিটেইলার ও প্রাইভেসি পলিসি সম্মত হতে হবে।',
  receiptTitle: 'আবেদন গৃহীত হয়েছে — Pending Activation',
  receiptBody:
    'DevSpark Link (DSLink)-এ আবেদন করার জন্য ধন্যবাদ। আপনার আবেদনটি বর্তমানে Pending Activation অবস্থায় আছে। অ্যাডমিন অনুমোদন ও পাসওয়ার্ড সেটআপ সম্পন্ন না হওয়া পর্যন্ত ড্যাশবোর্ড লক থাকবে।',
  receiptStatusPending: 'Pending Activation',
  receiptReferenceLabel: 'আবেদন রেফারেন্স নম্বর',
  whatsappPrefillTemplate:
    'আসসালামু আলাইকুম DSLink, আমি {country}-এ Starlink রিটেইলার/রিসেলার হতে চাই। অনুগ্রহ করে বিস্তারিত জানান।',
};

function makePack(
  lang: string,
  dir: 'ltr' | 'rtl',
  overrides: Partial<RetailerTranslationPack>
): RetailerTranslationPack {
  return {
    ...EN_PACK,
    lang,
    dir,
    ...overrides,
  };
}

export const RETAILER_TRANSLATIONS: Record<string, RetailerTranslationPack> = {
  en: EN_PACK,
  bn: BN_PACK,
  es: makePack('es', 'ltr', {
    navRetailerLogin: 'Acceso Distribuidor',
    navWorldwideDirectory: 'Todos los 249 países',
    navCountryLabel: 'País',
    navLanguageLabel: 'Idioma',
    badgeFreeVerification: 'Solicitud y verificación gratuita (costo cero)',
    heroTitleTemplate: 'Conviértete en Distribuidor o Revendedor Starlink de DSLink en {country}',
    heroSubtitleTemplate:
      'Empieza a vender kits Starlink sin inventario. Fija tu propio precio de venta, enviamos directamente bajo el nombre de tu negocio y acreditamos tus comisiones verificadas.',
    ctaApplyNow: 'Solicitar como Distribuidor',
    ctaWhatsapp: 'Hablar por WhatsApp (+880 1326-370218)',
    howItWorksTitle: 'Cómo funciona el Dropshipping con DSLink',
    eligibleProductsTitle: 'Kits Starlink elegibles y opciones de paquete',
    commissionSectionTitle: 'Comisiones y métodos de pago',
    policySectionTitle: 'Política del Programa de Distribuidores DSLink',
    faqTitle: 'Preguntas frecuentes',
    formTitle: 'Formulario de solicitud de distribuidor',
    submitButton: 'Enviar solicitud gratuita',
    receiptTitle: 'Solicitud recibida — Pendiente de activación',
    whatsappPrefillTemplate:
      'Hola DSLink, estoy interesado en ser distribuidor de Starlink en {country}.',
  }),
  fr: makePack('fr', 'ltr', {
    navRetailerLogin: 'Connexion Revendeur',
    navWorldwideDirectory: 'Tous les 249 pays',
    navCountryLabel: 'Pays',
    navLanguageLabel: 'Langue',
    badgeFreeVerification: 'Candidature et vérification 100 % gratuites',
    heroTitleTemplate: 'Devenez Revendeur Starlink DSLink en {country}',
    heroSubtitleTemplate:
      'Vendez des kits Starlink sans stock. Fixez votre prix de vente, DSLink expédie sous le nom de votre entreprise et vos commissions vérifiées sont créditées sur votre tableau de bord.',
    ctaApplyNow: 'Postuler comme Revendeur',
    ctaWhatsapp: 'Contacter sur WhatsApp (+880 1326-370218)',
    howItWorksTitle: 'Comment fonctionne le dropshipping DSLink',
    eligibleProductsTitle: 'Kits Starlink éligibles et options de forfait',
    commissionSectionTitle: 'Commissions et retraits',
    policySectionTitle: 'Politique du programme revendeur DSLink',
    faqTitle: 'Questions fréquentes',
    formTitle: 'Formulaire de candidature revendeur',
    submitButton: 'Envoyer ma candidature gratuite',
    receiptTitle: 'Candidature reçue — En attente d’activation',
    whatsappPrefillTemplate:
      'Bonjour DSLink, je souhaite devenir revendeur Starlink en {country}.',
  }),
  ar: makePack('ar', 'rtl', {
    navRetailerLogin: 'دخول الموزعين',
    navWorldwideDirectory: 'جميع 249 دولة',
    navCountryLabel: 'الدولة',
    navLanguageLabel: 'اللغة',
    badgeFreeVerification: 'التقديم والتحقق من الحساب مجاناً بالكامل',
    heroTitleTemplate: 'كن موزعاً أو بائعاً لأجهزة Starlink عبر DSLink في {country}',
    heroSubtitleTemplate:
      'ابدأ البيع دون الحاجة لمخزون. حدد سعر البيع الخاص بك، وسنشحن الطلب مباشرة باسم نشاطك التجاري مع إضافة أرباحك المؤكدة إلى لوحة التحكم.',
    ctaApplyNow: 'تقديم طلب موزع الآن',
    ctaWhatsapp: 'تواصل عبر واتساب (+880 1326-370218)',
    howItWorksTitle: 'كيف يعمل نظام الشحن المباشر (Dropshipping)',
    eligibleProductsTitle: 'أجهزة Starlink المتاحة وخيارات الباقات',
    commissionSectionTitle: 'العمولات وطرق السحب',
    policySectionTitle: 'سياسة برنامج موزعي DSLink',
    faqTitle: 'الأسئلة الشائعة',
    formTitle: 'نموذج طلب موزع ومبيعات',
    submitButton: 'إرسال الطلب مجاناً',
    receiptTitle: 'تم استلام طلبك — بانتظار التفعيل',
    whatsappPrefillTemplate:
      'مرحباً DSLink، أرغب في الانضمام كموزع Starlink في {country}.',
  }),
  ur: makePack('ur', 'rtl', {
    navRetailerLogin: 'ریٹیلر لاگ ان',
    navWorldwideDirectory: 'تمام 249 ممالک',
    navCountryLabel: 'ملک',
    navLanguageLabel: 'زبان',
    badgeFreeVerification: 'درخواست اور اکاؤنٹ کی تصدیق بالکل مفت ہے',
    heroTitleTemplate: '{country} میں DSLink کے ساتھ Starlink ریٹیلر یا ری سیلر بنیں',
    heroSubtitleTemplate:
      'بغیر اسٹاک کے فروخت شروع کریں۔ اپنی قیمت مقرر کریں، ہم آپ کے کاروباری نام پر صارف تک پارسل پہنچائیں گے اور تصدیق کے بعد کمیشن آپ کے اکاؤنٹ میں شامل ہو گا۔',
    ctaApplyNow: 'ریٹیلر کے لیے درخواست دیں',
    ctaWhatsapp: 'واٹس ایپ پر رابطہ کریں (+880 1326-370218)',
    formTitle: 'ریٹیلر اور ری سیلر درخواست فارم',
    submitButton: 'مفت درخواست جمع کروائیں',
    receiptTitle: 'درخواست موصول ہو گئی — ایکٹیویشن زیر التواء',
    whatsappPrefillTemplate:
      'السلام علیکم DSLink، میں {country} میں Starlink ریٹیلر بننا چاہتا ہوں۔',
  }),
  fa: makePack('fa', 'rtl', {
    navRetailerLogin: 'ورود نماینده',
    navWorldwideDirectory: 'همه ۲۴۹ کشور',
    navCountryLabel: 'کشور',
    navLanguageLabel: 'زبان',
    badgeFreeVerification: 'ثبت‌نام و احراز هویت کاملاً رایگان',
    heroTitleTemplate: 'نماینده فروش Starlink از طریق DSLink در {country} شوید',
    ctaApplyNow: 'درخواست نمایندگی',
    ctaWhatsapp: 'گفتگو در واتساپ (+880 1326-370218)',
    formTitle: 'فرم درخواست نمایندگی فروش',
    submitButton: 'ارسال درخواست رایگان',
    receiptTitle: 'درخواست ثبت شد — در انتظار فعال‌سازی',
  }),
  he: makePack('he', 'rtl', {
    navRetailerLogin: 'כניסת משווקים',
    navWorldwideDirectory: 'כל 249 המדינות',
    navCountryLabel: 'מדינה',
    navLanguageLabel: 'שפה',
    badgeFreeVerification: 'הגשת בקשה ואימות חשבון ללא עלות',
    heroTitleTemplate: 'הפוך למשווק Starlink של DSLink ב-{country}',
    ctaApplyNow: 'הגש בקשה למשווק',
    ctaWhatsapp: 'צ׳אט ב-WhatsApp (+880 1326-370218)',
    formTitle: 'טופס בקשת משווק',
    submitButton: 'שלח בקשה חינם',
    receiptTitle: 'הבקשה התקבלה — ממתינה לאישור',
  }),
  my: makePack('my', 'ltr', {
    navRetailerLogin: 'Retailer ဝင်ရောက်ရန်',
    navWorldwideDirectory: 'နိုင်ငံပေါင်း ၂၄၉ နိုင်ငံ',
    navCountryLabel: 'နိုင်ငံ',
    navLanguageLabel: 'ဘာသာစကား',
    badgeFreeVerification: 'လျှောက်ထားခြင်းနှင့် အတည်ပြုခြင်း အခမဲ့',
    heroTitleTemplate: '{country} တွင် DSLink Starlink Retailer / Reseller အဖြစ် ရောင်းချပါ',
    heroSubtitleTemplate:
      'စတော့ခ်မလိုဘဲ ရောင်းချနိုင်ပါသည်။ သင့်ရောင်းဈေးကို သတ်မှတ်ပြီး သင့်လုပ်ငန်းအမည်ဖြင့် ဖောက်သည်ထံ တိုက်ရိုက်ပို့ဆောင်ပေးပါမည်။',
    ctaApplyNow: 'Retailer အဖြစ် လျှောက်ထားရန်',
    ctaWhatsapp: 'WhatsApp ဖြင့် ဆက်သွယ်ရန် (+880 1326-370218)',
    formTitle: 'Retailer နှင့် Reseller လျှောက်လွှာ',
    submitButton: 'အခမဲ့ လျှောက်လွှာတင်ရန်',
    receiptTitle: 'လျှောက်လွှာ လက်ခံရရှိပြီး — Pending Activation',
  }),
  'zh-hans': makePack('zh-hans', 'ltr', {
    navRetailerLogin: '零售商登录',
    navWorldwideDirectory: '全部 249 个国家/地区',
    navCountryLabel: '国家/地区',
    navLanguageLabel: '语言',
    badgeFreeVerification: '零费用申请与免费账号审核',
    heroTitleTemplate: '在 {country} 成为 DSLink Starlink 零售商或经销商',
    heroSubtitleTemplate:
      '零库存启动销售。自主定价，由 DSLink 以您的商号直接发货给客户，签收并核实付款后佣金立即入账。',
    ctaApplyNow: '立即免费申请',
    ctaWhatsapp: 'WhatsApp 咨询 (+880 1326-370218)',
    formTitle: '零售商 / 经销商申请表',
    submitButton: '免费提交申请',
    receiptTitle: '已收到申请 — 等待激活',
  }),
  de: makePack('de', 'ltr', {
    navRetailerLogin: 'Händler-Login',
    navWorldwideDirectory: 'Alle 249 Länder',
    navCountryLabel: 'Land',
    navLanguageLabel: 'Sprache',
    badgeFreeVerification: 'Kostenlose Bewerbung & Kontoverifizierung',
    heroTitleTemplate: 'Werden Sie DSLink Starlink-Händler oder Reseller in {country}',
    ctaApplyNow: 'Jetzt als Händler bewerben',
    formTitle: 'Händler- & Reseller-Bewerbung',
    submitButton: 'Kostenlos bewerben',
    receiptTitle: 'Bewerbung eingegangen — Aktivierung ausstehend',
  }),
  pt: makePack('pt', 'ltr', {
    navRetailerLogin: 'Login Revendedor',
    navWorldwideDirectory: 'Todos os 249 países',
    navCountryLabel: 'País',
    navLanguageLabel: 'Idioma',
    badgeFreeVerification: 'Inscrição e verificação 100% gratuitas',
    heroTitleTemplate: 'Torne-se Revendedor Starlink DSLink em {country}',
    ctaApplyNow: 'Inscrever-se como Revendedor',
    formTitle: 'Formulário de Inscrição de Revendedor',
    submitButton: 'Enviar inscrição gratuita',
    receiptTitle: 'Inscrição recebida — Aguardando ativação',
  }),
  hi: makePack('hi', 'ltr', {
    navRetailerLogin: 'रिटेलर लॉगिन',
    navWorldwideDirectory: 'सभी 249 देश',
    navCountryLabel: 'देश',
    navLanguageLabel: 'भाषा',
    badgeFreeVerification: 'निःशुल्क आवेदन और खाता सत्यापन',
    heroTitleTemplate: '{country} में DSLink के साथ Starlink रिटेलर या रीसेलर बनें',
    ctaApplyNow: 'रिटेलर के रूप में आवेदन करें',
    formTitle: 'रिटेलर और रीसेलर आवेदन फॉर्म',
    submitButton: 'निःशुल्क आवेदन जमा करें',
    receiptTitle: 'आवेदन प्राप्त हुआ — सक्रियण लंबित',
  }),
  id: makePack('id', 'ltr', {
    navRetailerLogin: 'Login Retailer',
    navWorldwideDirectory: 'Semua 249 Negara',
    navCountryLabel: 'Negara',
    navLanguageLabel: 'Bahasa',
    badgeFreeVerification: 'Pendaftaran & Verifikasi Gratis',
    heroTitleTemplate: 'Jadilah Retailer atau Reseller Starlink DSLink di {country}',
    ctaApplyNow: 'Daftar Sebagai Retailer',
    formTitle: 'Formulir Pendaftaran Retailer',
    submitButton: 'Kirim Pendaftaran Gratis',
    receiptTitle: 'Pendaftaran Diterima — Menunggu Aktivasi',
  }),
  ja: makePack('ja', 'ltr', {
    navRetailerLogin: 'リテーラーログイン',
    navWorldwideDirectory: '全249カ国・地域',
    navCountryLabel: '国・地域',
    navLanguageLabel: '言語',
    badgeFreeVerification: '申請・アカウント審査は完全無料',
    heroTitleTemplate: '{country}でDSLink Starlinkリテーラー・販売代理店になる',
    ctaApplyNow: 'リテーラー申請する',
    formTitle: 'リテーラー申請フォーム',
    submitButton: '無料で申請を送信',
    receiptTitle: '申請を受け付けました — 有効化待ち',
  }),
  ko: makePack('ko', 'ltr', {
    navRetailerLogin: '리테일러 로그인',
    navWorldwideDirectory: '전체 249개 국가',
    navCountryLabel: '국가',
    navLanguageLabel: '언어',
    badgeFreeVerification: '신청 및 계정 인증 무료',
    heroTitleTemplate: '{country}에서 DSLink Starlink 리테일러 및 리셀러가 되세요',
    ctaApplyNow: '리테일러 신청하기',
    formTitle: '리테일러 신청서',
    submitButton: '무료 신청 제출',
    receiptTitle: '신청이 접수되었습니다 — 활성화 대기 중',
  }),
  ru: makePack('ru', 'ltr', {
    navRetailerLogin: 'Вход для партнёров',
    navWorldwideDirectory: 'Все 249 стран',
    navCountryLabel: 'Страна',
    navLanguageLabel: 'Язык',
    badgeFreeVerification: 'Бесплатная заявка и проверка аккаунта',
    heroTitleTemplate: 'Станьте ритейлером или реселлером Starlink с DSLink в {country}',
    ctaApplyNow: 'Подать заявку',
    formTitle: 'Заявка ритейлера / реселлера',
    submitButton: 'Отправить заявку бесплатно',
    receiptTitle: 'Заявка получена — Ожидает активации',
  }),
  tr: makePack('tr', 'ltr', {
    navRetailerLogin: 'Bayi Girişi',
    navWorldwideDirectory: 'Tüm 249 Ülke',
    navCountryLabel: 'Ülke',
    navLanguageLabel: 'Dil',
    badgeFreeVerification: 'Ücretsiz Başvuru ve Hesap Doğrulama',
    heroTitleTemplate: '{country} içinde DSLink Starlink Bayisi veya Satıcısı Olun',
    ctaApplyNow: 'Bayi Olarak Başvur',
    formTitle: 'Bayi ve Satıcı Başvuru Formu',
    submitButton: 'Ücretsiz Başvuru Gönder',
    receiptTitle: 'Başvuru Alındı — Aktivasyon Bekliyor',
  }),
  it: makePack('it', 'ltr', {
    navRetailerLogin: 'Accesso Rivenditore',
    navWorldwideDirectory: 'Tutti i 249 Paesi',
    navCountryLabel: 'Paese',
    navLanguageLabel: 'Lingua',
    badgeFreeVerification: 'Candidatura e verifica gratuita',
    heroTitleTemplate: 'Diventa Rivenditore Starlink DSLink in {country}',
    ctaApplyNow: 'Candidati come Rivenditore',
    formTitle: 'Modulo di candidatura rivenditore',
    submitButton: 'Invia candidatura gratuita',
    receiptTitle: 'Candidatura ricevuta — In attesa di attivazione',
  }),
  nl: makePack('nl', 'ltr', {
    navRetailerLogin: 'Retailer Login',
    navWorldwideDirectory: 'Alle 249 landen',
    navCountryLabel: 'Land',
    navLanguageLabel: 'Taal',
    badgeFreeVerification: 'Gratis aanmelding & accountverificatie',
    heroTitleTemplate: 'Word DSLink Starlink-retailer of reseller in {country}',
    ctaApplyNow: 'Aanmelden als retailer',
    formTitle: 'Retailer-aanmeldformulier',
    submitButton: 'Gratis aanmelding verzenden',
    receiptTitle: 'Aanmelding ontvangen — Wacht op activatie',
  }),
  th: makePack('th', 'ltr', {
    navRetailerLogin: 'เข้าสู่ระบบตัวแทน',
    navWorldwideDirectory: 'ครบทั้ง 249 ประเทศ',
    navCountryLabel: 'ประเทศ',
    navLanguageLabel: 'ภาษา',
    badgeFreeVerification: 'สมัครและยืนยันบัญชีฟรี ไม่มีค่าใช้จ่าย',
    heroTitleTemplate: 'ร่วมเป็นตัวแทนจำหน่าย Starlink กับ DSLink ใน {country}',
    ctaApplyNow: 'สมัครเป็นตัวแทนจำหน่าย',
    formTitle: 'แบบฟอร์มสมัครตัวแทนจำหน่าย',
    submitButton: 'ส่งใบสมัครฟรี',
    receiptTitle: 'ได้รับใบสมัครแล้ว — รอการอนุมัติ',
  }),
  vi: makePack('vi', 'ltr', {
    navRetailerLogin: 'Đăng nhập Đại lý',
    navWorldwideDirectory: 'Tất cả 249 quốc gia',
    navCountryLabel: 'Quốc gia',
    navLanguageLabel: 'Ngôn ngữ',
    badgeFreeVerification: 'Đăng ký và xác minh tài khoản hoàn toàn miễn phí',
    heroTitleTemplate: 'Trở thành Đại lý Starlink cùng DSLink tại {country}',
    ctaApplyNow: 'Đăng ký làm Đại lý',
    formTitle: 'Biểu mẫu đăng ký Đại lý',
    submitButton: 'Gửi đăng ký miễn phí',
    receiptTitle: 'Đã nhận hồ sơ — Chờ kích hoạt',
  }),
  pl: makePack('pl', 'ltr', {
    navRetailerLogin: 'Logowanie Partnera',
    navWorldwideDirectory: 'Wszystkie 249 krajów',
    navCountryLabel: 'Kraj',
    navLanguageLabel: 'Język',
    badgeFreeVerification: 'Bezpłatne zgłoszenie i weryfikacja konta',
    heroTitleTemplate: 'Zostań sprzedawcą Starlink DSLink w kraju {country}',
    ctaApplyNow: 'Złóż bezpłatny wniosek',
    formTitle: 'Formularz zgłoszeniowy sprzedawcy',
    submitButton: 'Wyślij bezpłatny wniosek',
    receiptTitle: 'Zgłoszenie przyjęte — Oczekuje na aktywację',
  }),
};

export function getRetailerTranslations(lang?: string | null): RetailerTranslationPack {
  const key = (lang || 'en').toLowerCase();
  return RETAILER_TRANSLATIONS[key] || EN_PACK;
}

export function formatRetailerHero(
  pack: RetailerTranslationPack,
  countryIso2: string,
  countryName: string
): { title: string; subtitle: string } {
  if (countryIso2.toUpperCase() === 'BD' && pack.lang === 'bn' && pack.bdHeroTitle && pack.bdHeroSubtitle) {
    return {
      title: pack.bdHeroTitle,
      subtitle: pack.bdHeroSubtitle,
    };
  }
  return {
    title: pack.heroTitleTemplate.replace('{country}', countryName),
    subtitle: pack.heroSubtitleTemplate.replace('{country}', countryName),
  };
}
