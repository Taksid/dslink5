import {
  DEFAULT_CENTRAL_PRODUCTS,
  type CentralProductPrice,
} from './pricingShared';
import { LEGAL_POLICIES } from '../data/legalPolicies';

export type PricingCatalogMap = Record<string, CentralProductPrice>;

export interface DSLinkKBBrandInfo {
  companyName: string;
  parentCompanyName: string;
  internationalEntityName: string;
  technologyBrandName: string;
  brandName: string;
  websiteUrl: string;
  companyProfileUrl: string;
  parentCompanyReferenceUrl: string;
  starlinkBusinessProfileUrl: string;
  effectiveDate: string;
  currency: 'BDT';
  whatsappNumber: string;
  whatsappUrl: string;
  topUpUrl: string;
  retailerUrl: string;
  retailerPortalUrl: string;
  faqUrl: string;
  helpUrl: string;
  coverageMapUrl: string;
  oceanModeDocUrl: string;
  officialAnnouncementVideoUrl: string;
}

export interface DSLinkKBKitItem {
  id: string;
  productId?: string;
  nameBn: string;
  nameEn: string;
  category: 'bangladesh' | 'international' | 'enterprise' | 'accessory';
  oneTimePriceBdt: number;
  monthlyRentBdt: number; // 0 for purchased kits
  bestForBn: string;
  bestForEn: string;
  supportedPlansBn: string;
  supportedPlansEn: string;
  includedItemsBn: string;
  includedItemsEn: string;
  notesBn: string;
  notesEn: string;
}

export interface DSLinkKBPlanItem {
  id:
    | 'residential-lite'
    | 'residential'
    | 'roam-50gb'
    | 'roam-unlimited-standard'
    | 'dslink-special-roam';
  nameBn: string;
  nameEn: string;
  monthlyPriceBdt: number;
  planType: 'residential' | 'roam';
  usageScopeBn: string;
  usageScopeEn: string;
  eligibilityRulesBn: string;
  eligibilityRulesEn: string;
  olderKitVerificationBn?: string;
  olderKitVerificationEn?: string;
  newKitPathBn?: string;
  newKitPathEn?: string;
}

export interface DSLinkKBRentalConfig {
  id: string;
  productId: string;
  nameBn: string;
  nameEn: string;
  activationFeeBdt: number;
  monthlyKitRentBdt: number;
  eligiblePlanIds: Array<'residential-lite' | 'residential'>;
  ownershipNoteBn: string;
  ownershipNoteEn: string;
  restrictionsNoteBn: string;
  restrictionsNoteEn: string;
}

export interface DSLinkKBRentalCalculatedRow {
  planId: 'residential-lite' | 'residential';
  planNameBn: string;
  planNameEn: string;
  activationFeeBdt: number;
  monthlyKitRentBdt: number;
  monthlyPlanBdt: number;
  monthlyRecurringTotalBdt: number;
  firstMonthTotalBdt: number;
}

export interface DSLinkKBDeliveryAndInstallation {
  bdDeliveryEtaBn: string;
  bdDeliveryEtaEn: string;
  intlDeliveryEtaBn: string;
  intlDeliveryEtaEn: string;
  dhakaInstallationFeeBdt: number;
  outsideDhakaInstallationFeeBdt: number;
  outsideDhakaTravelNoteBn: string;
  outsideDhakaTravelNoteEn: string;
  diySetupNoteBn: string;
  diySetupNoteEn: string;
}

export interface DSLinkKBRecommendationRule {
  useCaseId:
    | 'fixed-home-office'
    | 'travel-inside-bd'
    | 'short-term-intl-travel'
    | 'long-term-intl-travel';
  useCaseBn: string;
  useCaseEn: string;
  recommendedHardwareBn: string;
  recommendedHardwareEn: string;
  recommendedPlanBn: string;
  recommendedPlanEn: string;
  importantRestrictionBn: string;
  importantRestrictionEn: string;
}

export interface DSLinkKBAnnouncement {
  launchDate: string;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  officialVideoUrl: string;
  dispatchPolicyNoteBn: string;
  dispatchPolicyNoteEn: string;
}

export interface DSLinkKBPolicies {
  strictPriceCorrectionBn: string;
  strictPriceCorrectionEn: string;
  paymentBn: string;
  paymentEn: string;
  topUpBn: string;
  topUpEn: string;
  warrantyBn: string;
  warrantyEn: string;
  resellerBn: string;
  resellerEn: string;
  foreignAndOceanDisclaimerBn: string;
  foreignAndOceanDisclaimerEn: string;
}

export interface DSLinkKBFaqItem {
  id: string;
  category:
    | 'pricing'
    | 'roaming'
    | 'rental'
    | 'recommendation'
    | 'delivery'
    | 'payment'
    | 'warranty'
    | 'reseller';
  qBn: string;
  aBn: string;
  qEn: string;
  aEn: string;
}

export interface DSLinkKBInternalSop {
  effectiveDate: string;
  agentIdentityRule: string;
  mandatoryAiBehavior: string[];
  conversationRules: string[];
  orderRequiredFields: string[];
  supportRequiredFields: string[];
  ticketIdleReminderMinutes: number;
  ticketUrgentEscalationMinutes: number;
  securityNeverAskFor: string[];
}

export interface DSLinkKnowledgeBaseRecord {
  version: number;
  effectiveDate: string;
  status: 'published' | 'draft';
  updatedAt: string;
  publishedAt: string;
  brand: DSLinkKBBrandInfo;
  kits: DSLinkKBKitItem[];
  plans: DSLinkKBPlanItem[];
  rental: DSLinkKBRentalConfig;
  deliveryAndInstallation: DSLinkKBDeliveryAndInstallation;
  recommendationRules: DSLinkKBRecommendationRule[];
  announcement: DSLinkKBAnnouncement;
  policies: DSLinkKBPolicies;
  faqs: DSLinkKBFaqItem[];
  internalSop?: DSLinkKBInternalSop;
}

export interface PublicKnowledgeBaseResponse {
  kb: Omit<DSLinkKnowledgeBaseRecord, 'internalSop'>;
  rentalQuotes: DSLinkKBRentalCalculatedRow[];
  metaIntegration: {
    publicFaqUrl: string;
    publicHelpUrl: string;
    txtExportUrl: string;
    autoSyncConnected: boolean;
    syncModeLabelBn: string;
    syncModeLabelEn: string;
  };
}

export function formatBdt(amount: number): string {
  return `৳${Math.max(0, Math.round(Number(amount) || 0)).toLocaleString('en-IN')}`;
}

export function calculateRentalQuotes(
  rental: DSLinkKBRentalConfig,
  plans: DSLinkKBPlanItem[],
): DSLinkKBRentalCalculatedRow[] {
  const targetIds: Array<'residential-lite' | 'residential'> = [
    'residential-lite',
    'residential',
  ];
  return targetIds.map((planId) => {
    const found = plans.find((p) => p.id === planId);
    const monthlyPlanBdt = found
      ? found.monthlyPriceBdt
      : planId === 'residential-lite'
        ? 4200
        : 6000;
    const activationFeeBdt = Number(rental.activationFeeBdt) || 3000;
    const monthlyKitRentBdt = Math.max(
      0,
      Math.round(Number(rental.monthlyKitRentBdt ?? 0)),
    );
    const monthlyRecurringTotalBdt = monthlyKitRentBdt + monthlyPlanBdt;
    const firstMonthTotalBdt = activationFeeBdt + monthlyRecurringTotalBdt;

    return {
      planId,
      planNameBn:
        found?.nameBn ||
        (planId === 'residential-lite' ? 'Residential Lite' : 'Residential'),
      planNameEn:
        found?.nameEn ||
        (planId === 'residential-lite' ? 'Residential Lite' : 'Residential'),
      activationFeeBdt,
      monthlyKitRentBdt,
      monthlyPlanBdt,
      monthlyRecurringTotalBdt,
      firstMonthTotalBdt,
    };
  });
}

export function buildDynamicPublicFaqs(
  kb: Pick<
    DSLinkKnowledgeBaseRecord,
    | 'brand'
    | 'kits'
    | 'plans'
    | 'rental'
    | 'deliveryAndInstallation'
    | 'policies'
    | 'announcement'
  >,
  customFaqs?: DSLinkKBFaqItem[],
): DSLinkKBFaqItem[] {
  const litePlan = kb.plans.find((p) => p.id === 'residential-lite');
  const resPlan = kb.plans.find((p) => p.id === 'residential');
  const roam50Plan = kb.plans.find((p) => p.id === 'roam-50gb');
  const stdRoamPlan = kb.plans.find((p) => p.id === 'roam-unlimited-standard');
  const specialRoamPlan = kb.plans.find((p) => p.id === 'dslink-special-roam');

  const miniBdKit = kb.kits.find((k) => k.id === 'starlink-mini-bd-residential');
  const miniIntlKit = kb.kits.find((k) => k.id === 'starlink-mini-kit');
  const std4xBdKit = kb.kits.find(
    (k) => k.id === 'starlink-standard-4x-bd-residential',
  );
  const std4xIntlKit = kb.kits.find((k) => k.id === 'starlink-standard-4x');

  const litePrice = litePlan?.monthlyPriceBdt ?? 4200;
  const resPrice = resPlan?.monthlyPriceBdt ?? 6000;
  const roam50Price = roam50Plan?.monthlyPriceBdt ?? 6000;
  const stdRoamPrice = stdRoamPlan?.monthlyPriceBdt ?? 12000;
  const specialRoamPrice = specialRoamPlan?.monthlyPriceBdt ?? 25000;

  const miniBdPrice = miniBdKit?.oneTimePriceBdt ?? 15000;
  const miniIntlPrice = miniIntlKit?.oneTimePriceBdt ?? 21500;
  const std4xBdPrice = std4xBdKit?.oneTimePriceBdt ?? 25000;
  const std4xIntlPrice = std4xIntlKit?.oneTimePriceBdt ?? 41500;

  const rentalQuotes = calculateRentalQuotes(kb.rental, kb.plans);
  const liteRental = rentalQuotes.find((r) => r.planId === 'residential-lite')!;
  const resRental = rentalQuotes.find((r) => r.planId === 'residential')!;

  const coreFaqs: DSLinkKBFaqItem[] = [
    {
      id: 'faq-kit-prices',
      category: 'pricing',
      qBn: 'বর্তমান Starlink কিটের এককালীন হার্ডওয়্যার দাম কত? (২ ডিসেম্বর ২০২৬ আপডেট)',
      aBn: `কেনা কিটের বর্তমান এককালীন দাম (মাসিক সাবস্ক্রিপশন আলাদা এবং কেনা কিটে কোনো মাসিক কিট ভাড়া নেই): Starlink Mini Bangladesh Variant ${formatBdt(miniBdPrice)}, Starlink Mini International Variant ${formatBdt(miniIntlPrice)}, Starlink Standard 4X Bangladesh Variant ${formatBdt(std4xBdPrice)} এবং Starlink Standard 4X International Variant ${formatBdt(std4xIntlPrice)}। পুরনো বিজ্ঞাপনের মূল্য বর্তমানে আর প্রযোজ্য নয়—সর্বদা বর্তমান প্রকাশিত মূল্যই প্রযোজ্য।`,
      qEn: 'What are the current one-time Starlink hardware kit prices? (Effective 2 December 2026)',
      aEn: `Current one-time purchase kit prices (monthly subscription is separate and purchased kits have no monthly hardware rent): Starlink Mini Bangladesh Variant ${formatBdt(miniBdPrice)}, Starlink Mini International Variant ${formatBdt(miniIntlPrice)}, Starlink Standard 4X Bangladesh Variant ${formatBdt(std4xBdPrice)}, and Starlink Standard 4X International Variant ${formatBdt(std4xIntlPrice)}. Outdated promotional advertisement prices are invalid and no longer apply.`,
    },
    {
      id: 'faq-monthly-bill',
      category: 'pricing',
      qBn: 'Starlink-এর মাসিক সাবস্ক্রিপশন প্ল্যানগুলোর বিল কত?',
      aBn: `এককালীন কিটের দাম, মাসিক সাবস্ক্রিপশন এবং রেন্টাল ফি সম্পূর্ণ আলাদা। বর্তমান প্রকাশিত মাসিক প্ল্যানগুলো হলো: Residential Lite ${formatBdt(litePrice)}/মাস (বাংলাদেশে ফিক্সড লোকেশনে), Residential ${formatBdt(resPrice)}/মাস (বাংলাদেশে ফিক্সড লোকেশনে), Roam 50GB ${formatBdt(roam50Price)}/মাস, Normal Roam Unlimited (সাধারণ Roam Unlimited) ${formatBdt(stdRoamPrice)}/মাস এবং Special Long-Term Roam Unlimited (DSLink Special Roam) ${formatBdt(specialRoamPrice)}/মাস।`,
      qEn: 'What are the monthly subscription plan charges for Starlink?',
      aEn: `One-time hardware prices, monthly subscriptions, and rental fees are billed separately. Current published monthly plans are: Residential Lite ${formatBdt(litePrice)}/month (fixed Bangladesh location), Residential ${formatBdt(resPrice)}/month (fixed Bangladesh location), Roam 50GB ${formatBdt(roam50Price)}/month, Normal Roam Unlimited ${formatBdt(stdRoamPrice)}/month, and Special Long-Term Roam Unlimited (DSLink Special Roam) ${formatBdt(specialRoamPrice)}/month.`,
    },
    {
      id: 'faq-rental-cost',
      category: 'rental',
      qBn: 'Rental Kit-এর এককালীন অগ্রিম ফি, মাসিক প্যাকেজ ও পেমেন্ট ওয়ার্কফ্লো কী?',
      aBn: `Rental Kit-এর এককালীন অগ্রিম ফি (One-time advance rental kit fee): ${formatBdt(kb.rental.activationFeeBdt)}। মাসিক সার্ভিস অপশন (Monthly service options): (১) Residential Lite: ${formatBdt(liteRental.monthlyPlanBdt)}/মাস, (২) Residential: ${formatBdt(resRental.monthlyPlanBdt)}/মাস। ${formatBdt(kb.rental.activationFeeBdt)} এককালীন অগ্রিম ফি এবং মাসিক সাবস্ক্রিপশন ফি আলাদা—অতিরিক্ত কোনো লুকানো চার্জ নেই। পেমেন্ট ওয়ার্কফ্লো (৮টি ধাপ): ১. গ্রাহক রেন্টাল প্যাকেজ নির্বাচন করবেন → ২. নাম, ফোন নম্বর ও ডেলিভারি ঠিকানা দেবেন → ৩. রেন্টাল অর্ডার তৈরি হবে → ৪. ${formatBdt(kb.rental.activationFeeBdt)} অগ্রিম ফি প্রদান করবেন → ৫. পেমেন্ট কনফার্মেশন যাচাই হবে → ৬. কিট ডেলিভারির ব্যবস্থা করা হবে → ৭. নির্বাচিত মাসিক সার্ভিস অ্যাক্টিভেট হবে → ৮. নিয়মিত মাসিক রেন্টাল সাবস্ক্রিপশন ফি (${formatBdt(liteRental.monthlyPlanBdt)}/মাস বা ${formatBdt(resRental.monthlyPlanBdt)}/মাস) পরিশোধ করবেন। সীমাবদ্ধতা: রেন্টাল কিট শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশনে ব্যবহারের জন্য—কোনো Roam বা Priority সুইচিং নেই।`,
      qEn: 'What are the Rental Kit one-time advance fee, monthly service options, and payment workflow?',
      aEn: `One-time advance rental kit fee: ${formatBdt(kb.rental.activationFeeBdt)}. Monthly service options: (1) Residential Lite: ${formatBdt(liteRental.monthlyPlanBdt)}/month, (2) Residential: ${formatBdt(resRental.monthlyPlanBdt)}/month. The ${formatBdt(kb.rental.activationFeeBdt)} initial advance is separate from the monthly subscription fee, with no additional invented charges. 8-Step Payment Workflow: 1. Customer selects a rental package → 2. Collect customer name, phone number, and delivery address → 3. Create the rental order → 4. Collect the ${formatBdt(kb.rental.activationFeeBdt)} advance → 5. Verify payment confirmation → 6. Arrange kit delivery → 7. Activate the selected monthly service → 8. Collect recurring monthly rental subscription fees (${formatBdt(liteRental.monthlyPlanBdt)}/month or ${formatBdt(resRental.monthlyPlanBdt)}/month). Restrictions: Fixed-location use inside Bangladesh only—no Roam or Priority switching.`,
    },
    {
      id: 'faq-residential-6000-explanation',
      category: 'rental',
      qBn: 'Residential প্যাকেজের মাসিক চার্জ ৳6,000 কেন এবং Residential Lite (৳4,200)-এর সাথে পার্থক্য কী?',
      aBn: `${formatBdt(resRental.monthlyPlanBdt)} হলো Residential প্যাকেজের মাসিক সার্ভিস চার্জ, আর Residential Lite প্যাকেজের মাসিক চার্জ হলো ${formatBdt(liteRental.monthlyPlanBdt)}/মাস। গ্রাহক তার নিজের প্রয়োজন অনুযায়ী এই দুটি প্যাকেজের যেকোনো একটি নির্বাচন করতে পারেন। প্রকৃত সার্ভিস স্পেসিফিকেশনের বাইরে অতিরিক্ত স্পিড, কভারেজ বা পারফরম্যান্সের কোনো প্রতিশ্রুতি দেওয়া হয় না।`,
      qEn: 'Why does the Residential package cost BDT 6,000 compared to Residential Lite (BDT 4,200)?',
      aEn: `${formatBdt(resRental.monthlyPlanBdt)} is the monthly charge for the Residential package, while Residential Lite costs ${formatBdt(liteRental.monthlyPlanBdt)}/month. Customers can select either package according to their requirements. DSLink never promises speed, coverage, or performance beyond actual service specifications.`,
    },
    {
      id: 'faq-bd-vs-intl-variant',
      category: 'recommendation',
      qBn: 'Bangladesh Variant এবং International Variant কিটের পার্থক্য কী? কোনটি কার জন্য?',
      aBn: `১. Bangladesh Variant Purchase Kit (Standard 4X ${formatBdt(std4xBdPrice)}, Mini ${formatBdt(miniBdPrice)}): মূলত বাংলাদেশের ভেতরে বাসা/অফিসে স্থায়ী ব্যবহারের জন্য এবং বাংলাদেশের ভেতরে ভ্রমণের সময় উপযুক্ত Roam প্ল্যান ব্যবহারের জন্য সুপারিশকৃত। অ্যাকাউন্ট যোগ্যতা সাপেক্ষে Residential Lite, Residential, Roam Unlimited, Local Priority ও Global Priority সাপোর্ট করে। তবে আন্তর্জাতিক ব্যবহারে লোকেশন রেস্ট্রিকশন আসতে পারে (Global Priority দিলেও); প্ল্যান পরিবর্তন করলেই হার্ডওয়্যার বা কান্ট্রি রেস্ট্রিকশন উঠে যাবে এমন গ্যারান্টি দেওয়া হয় না। ২. International Variant Purchase Kit (Mini International ${formatBdt(miniIntlPrice)}, Standard 4X International ${formatBdt(std4xIntlPrice)}): আন্তর্জাতিক ভ্রমণকারীদের জন্য সুপারিশকৃত। এটি Residential Lite, Residential, Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/মাস), Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/মাস), Local Priority ও Global Priority সাপোর্ট করে।`,
      qEn: 'What is the difference between Bangladesh Variant and International Variant Purchase Kits?',
      aEn: `1. Bangladesh Variant Purchase Kit (Standard 4X ${formatBdt(std4xBdPrice)}, Mini ${formatBdt(miniBdPrice)}): Recommended primarily for use inside Bangladesh (fixed home/office or domestic travel with eligible Roam plans). Supports Residential Lite, Residential, Roam Unlimited, Local Priority, and Global Priority subject to account eligibility. International use may trigger location restrictions (even with Global Priority), and changing plans is never guaranteed to remove hardware or country restrictions. 2. International Variant Purchase Kit (Mini International ${formatBdt(miniIntlPrice)}, Standard 4X International ${formatBdt(std4xIntlPrice)}): Recommended for international travellers. Supports Residential Lite, Residential, Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/month), Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/month), Local Priority, and Global Priority.`,
    },
    {
      id: 'faq-roam-vs-special-roam',
      category: 'roaming',
      qBn: 'Normal Roam Unlimited (৳12,000) এবং Special Long-Term Roam Unlimited (৳25,000)-এর পার্থক্য কী?',
      aBn: `১. Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/মাস): স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণের জন্য। DEVSPARK LINK-এর তথ্য অনুযায়ী রেজিস্টার্ড দেশের বাইরে প্রায় ৩০–৬০ দিন ব্যবহারের পর লোকেশন রেস্ট্রিকশন আসতে পারে। তখন কিট বাংলাদেশে ফিরিয়ে এনে Starlink সাপোর্টে যোগাযোগ এবং প্রযোজ্য ক্ষেত্রে বাংলাদেশে অন্তত ২৪ ঘণ্টা অনলাইনে রাখার পরামর্শ দেওয়া হয় (তবে Residential-এ সুইচ বা ২৪ ঘণ্টা অনলাইনে রাখলেই রেস্ট্রিকশন উঠে যাবে এমন গ্যারান্টি নেই)। ২. Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/মাস, লঞ্চ: ২ ডিসেম্বর ২০২৬): দীর্ঘমেয়াদি আন্তর্জাতিক রোমিংয়ের জন্য (১২ মাস, কয়েক বছর বা তার বেশি নমনীয় মেয়াদে)। প্রয়োজনীয় হার্ডওয়্যার: Starlink Mini International (${formatBdt(miniIntlPrice)}) অথবা Starlink Standard 4X International (${formatBdt(std4xIntlPrice)})। মাসিক বিল গ্রাহকের নিজস্ব Starlink অ্যাকাউন্টের মাধ্যমেই পরিশোধ হয় এবং DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে বিশেষ লাইফটাইম সাপোর্ট দেওয়া হয়। তবে এটি সব রোমিং সময়সীমা বা কান্ট্রি রেস্ট্রিকশন স্থায়ীভাবে তুলে দেওয়ার অফিসিয়াল গ্যারান্টি নয়—Starlink-এর নীতিমালা, অনুমোদিত কভারেজ ও স্থানীয় আইন প্রযোজ্য। অফিসিয়াল ঘোষণা ভিডিও: ${kb.announcement.officialVideoUrl}`,
      qEn: 'What is the difference between Normal Roam Unlimited (৳12,000) and Special Long-Term Roam Unlimited (৳25,000)?',
      aEn: `1. Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/month): For short-term international travel. DEVSPARK LINK reports that normal international roaming may encounter location restrictions after approximately 30–60 days outside the registered country. Customers may need to return the kit to Bangladesh, contact Starlink support, and keep the kit online in Bangladesh for at least 24 hours where appropriate (though switching to Residential or keeping it online 24 hours does not guarantee restriction removal). 2. Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/month, Launch Date: 2 December 2026): Designed for continuous long-term international roaming (12 months, several years, or longer). Required hardware: Starlink Mini International (${formatBdt(miniIntlPrice)}) or Starlink Standard 4X International (${formatBdt(std4xIntlPrice)}). Monthly payments are made directly through the customer's Starlink account, with special lifetime support from DEVSPARK LINK on new International Travel Kits. Service remains subject to Starlink policies, account eligibility, authorized coverage, and local regulations (not represented as an official guarantee removing all roaming limits). Official video: ${kb.announcement.officialVideoUrl}`,
    },
    {
      id: 'faq-older-kit-special-roam',
      category: 'roaming',
      qBn: 'আমার আগে থেকেই Starlink কিট আছে—সেটিতে কি Special Long-Term Roam বা রোমিং চলবে?',
      aBn: `Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/মাস)-এর জন্য Starlink Mini International (${formatBdt(miniIntlPrice)}) অথবা Starlink Standard 4X International (${formatBdt(std4xIntlPrice)}) হার্ডওয়্যার প্রয়োজন। আপনার আগে থেকে কেনা কিট থাকলে সেটির ভ্যারিয়েন্ট/মডেল, রেজিস্টার্ড দেশ ও অ্যাকাউন্ট স্ট্যাটাস/Kit ID যাচাই করে DSLink টিম জানিয়ে দেবে কোন প্ল্যান প্রযোজ্য হবে। নতুন International Travel Kit DEVSPARK LINK থেকে কিনলে বিশেষ লাইফটাইম সাপোর্ট পাওয়া যায়।`,
      qEn: 'I already have an existing Starlink kit—can it use Special Long-Term Roam Unlimited?',
      aEn: `Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/month) requires Starlink Mini International (${formatBdt(miniIntlPrice)}) or Starlink Standard 4X International (${formatBdt(std4xIntlPrice)}) hardware. If you own an existing kit, the DSLink team verifies your kit variant/model, registered country, and account status/Kit ID to check eligibility. Special lifetime support applies to eligible customers purchasing new International Travel Kits from DEVSPARK LINK.`,
    },
    {
      id: 'faq-recommendation-guide',
      category: 'recommendation',
      qBn: 'আমার ব্যবহারের ধরন অনুযায়ী কোন কিট ও প্ল্যান নেওয়া উচিত?',
      aBn: `ব্যবহারের স্থান ও ধরন অনুযায়ী আমাদের সুপারিশ: (১) বাংলাদেশে ফিক্সড বাসা বা অফিস: Rental Kit অথবা Bangladesh Variant (${formatBdt(std4xBdPrice)} / ${formatBdt(miniBdPrice)})। (২) বাংলাদেশের ভেতরে ভ্রমণ: Bangladesh Variant + Roam প্ল্যান। (৩) স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ: International Variant (${formatBdt(miniIntlPrice)} বা ${formatBdt(std4xIntlPrice)}) + Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/মাস)। (৪) দীর্ঘমেয়াদি আন্তর্জাতিক ভ্রমণ: International Variant (${formatBdt(miniIntlPrice)} বা ${formatBdt(std4xIntlPrice)}) + Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/মাস)। রোমিংয়ের জন্য কখনোই রেন্টাল কিট নেওয়া যাবে না।`,
      qEn: 'Which Starlink kit and plan should I choose based on how and where I use it?',
      aEn: `Our recommendation logic based on where and how you use Starlink: (1) Fixed home or office in Bangladesh: Rental Kit or Bangladesh Variant (${formatBdt(std4xBdPrice)} / ${formatBdt(miniBdPrice)}). (2) Travelling inside Bangladesh: Bangladesh Variant with Roam. (3) Short-term international travel: International Variant (${formatBdt(miniIntlPrice)} or ${formatBdt(std4xIntlPrice)}) with Normal Roam Unlimited (${formatBdt(stdRoamPrice)}/month). (4) Long-term international travel: International Variant (${formatBdt(miniIntlPrice)} or ${formatBdt(std4xIntlPrice)}) with Special Long-Term Roam Unlimited (${formatBdt(specialRoamPrice)}/month). Never use rental hardware for roaming.`,
    },
    {
      id: 'faq-delivery-installation',
      category: 'delivery',
      qBn: 'ডেলিভারি কতদিনে হয় এবং ইঞ্জিনিয়ার ইনস্টলেশন চার্জ কত?',
      aBn: `বাংলাদেশে আনুমানিক ডেলিভারি সময় ${kb.deliveryAndInstallation.bdDeliveryEtaBn} এবং আন্তর্জাতিক ডেলিভারি (FedEx/DHL) আনুমানিক ${kb.deliveryAndInstallation.intlDeliveryEtaBn} (স্টক, গন্তব্য, কাস্টমস ও কুরিয়ার সময়ের ওপর নির্ভরশীল)। গ্রাহক নিজেই Starlink App দিয়ে সহজেই সেটআপ করতে পারেন। ইঞ্জিনিয়ার ইনস্টলেশন নিলে ঢাকার ভেতরে ${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)} এবং ঢাকার বাইরে ${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteBn}।`,
      qEn: 'How long does delivery take and what is the engineer installation fee?',
      aEn: `Estimated delivery in Bangladesh is ${kb.deliveryAndInstallation.bdDeliveryEtaEn} and international delivery (FedEx/DHL) is ${kb.deliveryAndInstallation.intlDeliveryEtaEn} (subject to stock, destination, customs, and courier). Customers can self-install using the Starlink App, or request engineer installation: inside Dhaka ${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)}, outside Dhaka ${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteEn}.`,
    },
    {
      id: 'faq-payment-topup',
      category: 'payment',
      qBn: 'পেমেন্ট, মাসিক বিল এবং অর্ডার কনফার্মেশনের নিয়ম কী?',
      aBn: `${kb.policies.paymentBn} Special Long-Term Roam Unlimited-এর ক্ষেত্রে মাসিক বিল সরাসরি গ্রাহকের Starlink অ্যাকাউন্টের মাধ্যমেই পরিশোধ করা হয়। টপ-আপ সহায়তার জন্য ভিজিট করুন: ${kb.brand.topUpUrl} এবং অর্ডার করতে প্রস্তুত হলে আমাদের WhatsApp সেলস টিমে যোগাযোগ করুন: ${kb.brand.whatsappNumber} (${kb.brand.whatsappUrl})।`,
      qEn: 'How do payments, monthly billing, and order confirmation work?',
      aEn: `${kb.policies.paymentEn} For Special Long-Term Roam Unlimited, monthly subscription payments are made directly through the customer's Starlink account. For top-up support visit ${kb.brand.topUpUrl}, and when ready to order, connect with our WhatsApp sales team at ${kb.brand.whatsappNumber} (${kb.brand.whatsappUrl}).`,
    },
    {
      id: 'faq-corporate-profile',
      category: 'reseller',
      qBn: 'DS Softbank Corp., DEV SPARK SOFT LIMITED, DSLink এবং DevSpark Soft-এর কর্পোরেট পরিচয় ও সম্পর্ক কী?',
      aBn: `অফিসিয়াল বিজনেস নেম ও আন্তর্জাতিক Starlink বিজনেস এন্টিটি হলো DS Softbank Corp., যার প্যারেন্ট কোম্পানি DEV SPARK SOFT LIMITED (রেফারেন্স: https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/)। বাংলাদেশে কোম্পানিটি নিজস্ব অপারেটিং সাব-ব্র্যান্ড DSLink-এর মাধ্যমে Starlink হার্ডওয়্যার সোর্সিং, বিক্রয়, ডেলিভারি, ইনস্টলেশন ও কাস্টমার সাপোর্ট পরিচালনা করে এবং টেকনোলজি ব্র্যান্ড হলো DevSpark Soft (অফিসিয়াল ওয়েবসাইট: https://devsparksoft.com.bd)। DS Softbank Corp.-এর অফিসিয়াল Starlink বিজনেস প্রোফাইল: https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600 এবং সম্পূর্ণ কোম্পানি প্রোফাইল: https://devsparksoft.com.bd/company-profile`,
      qEn: 'What is the corporate relationship between DS Softbank Corp., DEV SPARK SOFT LIMITED, DSLink, and DevSpark Soft?',
      aEn: `DS Softbank Corp. is the international Starlink-related business entity operating within the corporate structure of parent company DEV SPARK SOFT LIMITED (Reference: https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/). In Bangladesh, the company operates through its sub-brand DSLink (Starlink hardware sourcing, sales, delivery coordination, installation assistance, and customer support), while DevSpark Soft represents the technology brand (Official Website: https://devsparksoft.com.bd). Official Starlink Business Profile: https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600 | Full Company Profile: https://devsparksoft.com.bd/company-profile`,
    },
    ...LEGAL_POLICIES.map((pol) => ({
      id: `faq-legal-${pol.slug}`,
      category: (pol.slug.includes('rental')
        ? 'rental'
        : pol.slug.includes('shipping')
          ? 'delivery'
          : pol.slug.includes('payment')
            ? 'payment'
            : pol.slug.includes('warranty') || pol.slug.includes('return')
              ? 'warranty'
              : 'pricing') as any,
      qBn: `${pol.titleBn} সম্পর্কে জানতে চাই / নিয়ম কী?`,
      aBn: `${pol.titleBn}: ${pol.introBn} প্রধান শর্তাবলি: ${pol.conditionsBn.join('; ')}. বিস্তারিত জানতে ভিজিট করুন: https://devsparksoft.com.bd${pol.path}`,
      qEn: `What is the policy for ${pol.titleEn}? / What are the rules?`,
      aEn: `${pol.titleEn}: ${pol.introEn} Key conditions: ${pol.conditionsEn.join('; ')}. Learn more at https://devsparksoft.com.bd${pol.path}`,
    })),
  ];

  if (!customFaqs || customFaqs.length === 0) {
    return coreFaqs;
  }

  const coreIds = new Set(coreFaqs.map((f) => f.id));
  const extras = customFaqs.filter((f) => f && f.id && !coreIds.has(f.id));
  return [...coreFaqs, ...extras];
}

export function createDefaultKnowledgeBaseRecord(
  pricingCatalog: PricingCatalogMap = DEFAULT_CENTRAL_PRODUCTS,
): DSLinkKnowledgeBaseRecord {
  const now = new Date().toISOString();

  const std4xIntlPrice =
    pricingCatalog['starlink-standard-4x']?.price ?? 41500;
  const rawStd4xBdPrice =
    pricingCatalog['starlink-standard-4x-bd-residential']?.price ?? 25000;
  // Enforce strict 2 December 2026 price correction: never 12,500 or legacy 26,000
  const std4xBdPrice =
    rawStd4xBdPrice === 12500 ||
    rawStd4xBdPrice === 11500 ||
    rawStd4xBdPrice === 18500 ||
    rawStd4xBdPrice === 26000
      ? 25000
      : rawStd4xBdPrice;
  const miniIntlPrice =
    pricingCatalog['starlink-mini-kit']?.price ?? 21500;
  const highPerfPrice =
    pricingCatalog['starlink-high-performance']?.price ?? 145000;
  const rentalActivationPrice =
    pricingCatalog['starlink-rental-kit']?.price ?? 3000;

  const brand: DSLinkKBBrandInfo = {
    companyName: 'DEV SPARK SOFT LIMITED',
    parentCompanyName: 'DEV SPARK SOFT LIMITED',
    internationalEntityName: 'DS Softbank Corp.',
    technologyBrandName: 'DevSpark Soft',
    brandName: 'DSLink',
    websiteUrl: 'https://devsparksoft.com.bd',
    companyProfileUrl: 'https://devsparksoft.com.bd/company-profile',
    parentCompanyReferenceUrl:
      'https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/',
    starlinkBusinessProfileUrl:
      'https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600',
    effectiveDate: '2 December 2026',
    currency: 'BDT',
    whatsappNumber: '+880 1326-370218',
    whatsappUrl: 'https://wa.me/8801326370218',
    topUpUrl: 'https://devsparksoft.com.bd/top-up-starlink',
    retailerUrl: 'https://devsparksoft.com.bd/retailer',
    retailerPortalUrl: 'https://devsparksoft.com.bd/retailer/portal',
    faqUrl: 'https://devsparksoft.com.bd/faq',
    helpUrl: 'https://devsparksoft.com.bd/help',
    coverageMapUrl: 'https://www.starlink.com/map',
    oceanModeDocUrl:
      'https://starlink.com/dm/support/article/dd5b43b5-20e1-b29b-2d7d-a7ffd0541988',
    officialAnnouncementVideoUrl:
      'https://www.facebook.com/share/r/1GaFtcrDon/?mibextid=wwXIfr',
  };

  const kits: DSLinkKBKitItem[] = [
    {
      id: 'starlink-mini-bd-residential',
      nameBn: 'Starlink Mini (Bangladesh Variant)',
      nameEn: 'Starlink Mini (Bangladesh Variant)',
      category: 'bangladesh',
      oneTimePriceBdt: 15000,
      monthlyRentBdt: 0,
      bestForBn:
        'বাংলাদেশের ভেতরে বাসা/অফিসে স্থায়ী ব্যবহার অথবা বাংলাদেশের ভেতরে পোর্টেবল ভ্রমণ',
      bestForEn:
        'Fixed home/office use inside Bangladesh or domestic travel inside Bangladesh',
      supportedPlansBn:
        'Residential Lite, Residential, Roam Unlimited, Local Priority, Global Priority (অ্যাকাউন্ট যোগ্যতা সাপেক্ষে)',
      supportedPlansEn:
        'Residential Lite, Residential, Roam Unlimited, Local Priority, Global Priority (subject to account eligibility)',
      includedItemsBn:
        'বিল্ট-ইন Wi-Fi সহ Starlink Mini অ্যান্টেনা, কিকস্ট্যান্ড, পাইপ অ্যাডাপ্টার, ১৫ মিটার ডিসি কেবল ও পাওয়ার সাপ্লাই',
      includedItemsEn:
        'Starlink Mini antenna with integrated Wi-Fi, kickstand, pipe adapter, 15m DC cable, and power supply',
      notesBn:
        'মূলত বাংলাদেশের ভেতরে ব্যবহারের জন্য সুপারিশকৃত। আন্তর্জাতিক ব্যবহারে লোকেশন রেস্ট্রিকশন আসতে পারে। এককালীন কিটের দাম; মাসিক প্ল্যান আলাদা।',
      notesEn:
        'Recommended primarily for use inside Bangladesh. International use may result in location restrictions. One-time hardware price; monthly plan separate.',
    },
    {
      id: 'starlink-mini-kit',
      productId: 'starlink-mini-kit',
      nameBn: 'Starlink Mini (International Variant)',
      nameEn: 'Starlink Mini (International Variant)',
      category: 'international',
      oneTimePriceBdt: miniIntlPrice,
      monthlyRentBdt: 0,
      bestForBn:
        'আন্তর্জাতিক ভ্রমণ (স্বল্পমেয়াদি ও দীর্ঘমেয়াদি রোমিং), পোর্টেবল ব্যাকপ্যাক ট্রাভেল ও ক্রস-বর্ডার কাজ',
      bestForEn:
        'International travel (short-term and long-term roaming), portable backpack travel, and cross-border operations',
      supportedPlansBn:
        'Residential Lite, Residential, Normal Roam Unlimited (৳12,000/মাস), Special Long-Term Roam Unlimited (৳25,000/মাস), Local Priority, Global Priority',
      supportedPlansEn:
        'Residential Lite, Residential, Normal Roam Unlimited (৳12,000/mo), Special Long-Term Roam Unlimited (৳25,000/mo), Local Priority, Global Priority',
      includedItemsBn:
        'বিল্ট-ইন Wi-Fi সহ Mini অ্যান্টেনা, কিকস্ট্যান্ড, পাইপ অ্যাডাপ্টার, ১৫ মিটার ডিসি কেবল ও পাওয়ার সাপ্লাই',
      includedItemsEn:
        'Mini antenna with integrated Wi-Fi, kickstand, pipe adapter, 15m DC cable, and power supply',
      notesBn:
        'আন্তর্জাতিক ভ্রমণকারীদের জন্য সুপারিশকৃত এবং Special Long-Term Roam Unlimited (৳25,000/মাস)-এর জন্য অনুমোদিত হার্ডওয়্যার (DEVSPARK LINK থেকে নতুন কিনলে লাইফটাইম সাপোর্ট প্রযোজ্য)।',
      notesEn:
        'Recommended for international travellers and eligible for Special Long-Term Roam Unlimited (৳25,000/mo) with special lifetime support when purchased new from DEVSPARK LINK.',
    },
    {
      id: 'starlink-standard-4x-bd-residential',
      productId: 'starlink-standard-4x-bd-residential',
      nameBn: 'Starlink Standard 4X (Bangladesh Variant)',
      nameEn: 'Starlink Standard 4X (Bangladesh Variant)',
      category: 'bangladesh',
      oneTimePriceBdt: std4xBdPrice,
      monthlyRentBdt: 0,
      bestForBn:
        'বাংলাদেশের ভেতরে বাসা বা অফিসে স্থায়ী ব্যবহার এবং বাংলাদেশের ভেতরে ভ্রমণের সময় রোমিং',
      bestForEn:
        'Primary use inside Bangladesh for fixed home/office or travelling inside Bangladesh with eligible Roam plans',
      supportedPlansBn:
        'Residential Lite, Residential, Roam Unlimited, Local Priority, Global Priority (অ্যাকাউন্ট যোগ্যতা সাপেক্ষে)',
      supportedPlansEn:
        'Residential Lite, Residential, Roam Unlimited, Local Priority, Global Priority (subject to account eligibility)',
      includedItemsBn:
        'Standard Gen 3 অ্যান্টেনা, কিকস্ট্যান্ড, Gen 3 Wi-Fi 6 রাউটার, ১৫ মিটার কেবল ও এসি পাওয়ার ইউনিট',
      includedItemsEn:
        'Standard Gen 3 antenna, kickstand, Gen 3 Wi-Fi 6 router, 15m cable, and AC power unit',
      notesBn:
        'বর্তমান এককালীন দাম ৳25,000 (পুরনো বিজ্ঞাপনের মূল্য অকার্যকর)। বাংলাদেশের বাইরে আন্তর্জাতিক ব্যবহারে লোকেশন রেস্ট্রিকশন আসতে পারে (Global Priority দিলেও); প্ল্যান বদলালে রেস্ট্রিকশন উঠে যাবে এমন গ্যারান্টি নেই।',
      notesEn:
        'Current hardware price is ৳25,000 (outdated ad prices are invalid). International use may result in location restrictions even with Global Priority; changing plans does not guarantee removing hardware or country restrictions.',
    },
    {
      id: 'starlink-standard-4x',
      productId: 'starlink-standard-4x',
      nameBn: 'Starlink Standard 4X (International Variant)',
      nameEn: 'Starlink Standard 4X (International Variant)',
      category: 'international',
      oneTimePriceBdt: std4xIntlPrice,
      monthlyRentBdt: 0,
      bestForBn:
        'আন্তর্জাতিক ভ্রমণ, দীর্ঘমেয়াদি ক্রস-বর্ডার রোমিং, এন্টারপ্রাইজ ও হাই-পারফরম্যান্স মাল্টি-কান্ট্রি সেটআপ',
      bestForEn:
        'International travel, continuous long-term cross-border roaming, enterprise, and multi-country deployment',
      supportedPlansBn:
        'Residential Lite, Residential, Normal Roam Unlimited (৳12,000/মাস), Special Long-Term Roam Unlimited (৳25,000/মাস), Local Priority, Global Priority',
      supportedPlansEn:
        'Residential Lite, Residential, Normal Roam Unlimited (৳12,000/mo), Special Long-Term Roam Unlimited (৳25,000/mo), Local Priority, Global Priority',
      includedItemsBn:
        'Standard Gen 3 অ্যান্টেনা, কিকস্ট্যান্ড, Gen 3 Wi-Fi 6 রাউটার, ১৫ মিটার কেবল ও এসি পাওয়ার সাপ্লাই',
      includedItemsEn:
        'Standard Gen 3 antenna, kickstand, Gen 3 Wi-Fi 6 router, 15m cable, and AC power supply',
      notesBn:
        'আন্তর্জাতিক ভ্রমণকারীদের জন্য সুপারিশকৃত এবং Special Long-Term Roam Unlimited (৳25,000/মাস)-এর জন্য অনুমোদিত হার্ডওয়্যার (DEVSPARK LINK থেকে নতুন কিনলে বিশেষ লাইফটাইম সাপোর্ট)।',
      notesEn:
        'Recommended for international travellers and eligible for Special Long-Term Roam Unlimited (৳25,000/mo) with special lifetime support on new International Travel Kits from DEVSPARK LINK.',
    },
    {
      id: 'starlink-high-performance',
      productId: 'starlink-high-performance',
      nameBn: 'Starlink Flat High Performance Kit',
      nameEn: 'Starlink Flat High Performance Kit',
      category: 'enterprise',
      oneTimePriceBdt: highPerfPrice,
      monthlyRentBdt: 0,
      bestForBn:
        'কর্পোরেট এন্টারপ্রাইজ, আইএসপি ব্যাকহল ও বিশেষায়িত ইন-মোশন সেটআপ',
      bestForEn:
        'Corporate enterprise, ISP backhaul, and specialized in-motion deployments',
      supportedPlansBn: 'Local Priority, Global Priority (যোগ্যতা ও কভারেজ সাপেক্ষে)',
      supportedPlansEn: 'Local Priority, Global Priority (subject to eligibility and coverage)',
      includedItemsBn:
        'Flat High Performance অ্যান্টেনা, Wedge Mount, পাওয়ার সাপ্লাই ও ২৫ মিটার কেবল',
      includedItemsEn:
        'Flat High Performance antenna, Wedge Mount, power supply, and 25m cable',
      notesBn: 'এককালীন হার্ডওয়্যারের দাম; মাসিক প্ল্যান আলাদা।',
      notesEn: 'One-time hardware price; monthly plan billed separately.',
    },
  ];

  const plans: DSLinkKBPlanItem[] = [
    {
      id: 'residential-lite',
      nameBn: 'Residential Lite',
      nameEn: 'Residential Lite',
      monthlyPriceBdt: 4200,
      planType: 'residential',
      usageScopeBn: 'বাংলাদেশে নির্দিষ্ট ফিক্সড লোকেশনে বাসা বা ছোট অফিসের ব্যবহার (Rental ও Purchase উভয় কিটে উপলব্ধ)',
      usageScopeEn: 'Fixed-location household or small office usage in Bangladesh (available on both Rental and Purchase kits)',
      eligibilityRulesBn: 'শুধুমাত্র বাংলাদেশে নির্দিষ্ট ফিক্সড ঠিকানায় প্রযোজ্য; রোমিং বা আন্তর্জাতিক ভ্রমণে প্রযোজ্য নয়।',
      eligibilityRulesEn: 'Valid only at a fixed service address in Bangladesh; not valid for roaming or international travel.',
    },
    {
      id: 'residential',
      nameBn: 'Residential',
      nameEn: 'Residential',
      monthlyPriceBdt: 6000,
      planType: 'residential',
      usageScopeBn: 'বাংলাদেশে ফিক্সড লোকেশনে পূর্ণ গতির আনলিমিটেড ব্রডব্যান্ড (Rental ও Purchase উভয় কিটে উপলব্ধ)',
      usageScopeEn: 'Full-speed unlimited fixed broadband in Bangladesh (available on both Rental and Purchase kits)',
      eligibilityRulesBn: 'শুধুমাত্র বাংলাদেশে নির্দিষ্ট ফিক্সড ঠিকানায় প্রযোজ্য; রোমিংয়ের জন্য প্রযোজ্য নয়।',
      eligibilityRulesEn: 'Valid at a fixed address in Bangladesh; not valid for roaming.',
    },
    {
      id: 'roam-50gb',
      nameBn: 'Roam 50GB',
      nameEn: 'Roam 50GB',
      monthlyPriceBdt: 6000,
      planType: 'roam',
      usageScopeBn: '৫০ জিবি পোর্টেবল রোমিং ডেটা (শুধুমাত্র কেনা কিটে, রেন্টালে প্রযোজ্য নয়)',
      usageScopeEn: '50 GB portable roaming data (Purchase kits only; not available on Rental)',
      eligibilityRulesBn: 'দেশ, অফিসিয়াল কভারেজ, প্ল্যান ও কিটের যোগ্যতা যাচাই সাপেক্ষে প্রযোজ্য।',
      eligibilityRulesEn: 'Subject to destination coverage, plan rules, and kit eligibility verification.',
    },
    {
      id: 'roam-unlimited-standard',
      nameBn: 'Normal Roam Unlimited (সাধারণ Roam Unlimited)',
      nameEn: 'Normal Roam Unlimited',
      monthlyPriceBdt: 12000,
      planType: 'roam',
      usageScopeBn:
        'স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ (International Variant কিটের সাথে) এবং বাংলাদেশের ভেতরে ভ্রমণ (Bangladesh Variant কিটের সাথে)',
      usageScopeEn:
        'Short-term international travel (with International Variant kit) and domestic travel inside Bangladesh (with Bangladesh Variant kit)',
      eligibilityRulesBn:
        'DEVSPARK LINK জানাচ্ছে যে সাধারণ আন্তর্জাতিক রোমিংয়ে রেজিস্টার্ড দেশের বাইরে প্রায় ৩০–৬০ দিন পর লোকেশন রেস্ট্রিকশন আসতে পারে। তখন কিট বাংলাদেশে ফিরিয়ে এনে Starlink সাপোর্টে যোগাযোগ এবং প্রযোজ্য ক্ষেত্রে বাংলাদেশে অন্তত ২৪ ঘণ্টা অনলাইনে রাখার পরামর্শ দেওয়া হয়। তবে Residential-এ সুইচ বা ২৪ ঘণ্টা অনলাইনে রাখলেই রেস্ট্রিকশন উঠে যাবে এমন কোনো গ্যারান্টি নেই। Starlink-এর নীতিমালা অনুযায়ী অ্যাকাউন্ট ও কিট পুনরায় উপযুক্ত হলে আন্তর্জাতিক ভ্রমণ আবার শুরু করা যাবে।',
      eligibilityRulesEn:
        'DEVSPARK LINK reports that normal international roaming may encounter location restrictions after approximately 30–60 days outside the registered country. Customers experiencing restrictions may need to return their kit to Bangladesh, contact Starlink support, and keep the kit online in Bangladesh for at least 24 hours where appropriate. However, switching to Residential or keeping the kit online for 24 hours does not guarantee that restrictions will be removed. International travel may resume once the account and kit are eligible under Starlink policies.',
    },
    {
      id: 'dslink-special-roam',
      nameBn: 'Special Long-Term Roam Unlimited (DSLink Special Roam)',
      nameEn: 'Special Long-Term Roam Unlimited',
      monthlyPriceBdt: 25000,
      planType: 'roam',
      usageScopeBn:
        'দীর্ঘমেয়াদি ও নিরবচ্ছিন্ন আন্তর্জাতিক রোমিং (লঞ্চ: ২ ডিসেম্বর ২০২৬; মেয়াদ নমনীয়—১২ মাস, কয়েক বছর বা তার বেশি)',
      usageScopeEn:
        'Continuous long-term international roaming (Launch Date: 2 December 2026; flexible duration—12 months, several years, or longer)',
      eligibilityRulesBn:
        'প্রয়োজনীয় হার্ডওয়্যার: Starlink Mini International (৳21,500) অথবা Starlink Standard 4X International (৳41,500)। মাসিক বিল গ্রাহকের নিজস্ব Starlink অ্যাকাউন্টের মাধ্যমে সরাসরি পরিশোধ করা হয়। DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে বিশেষ লাইফটাইম সাপোর্ট পাওয়া যায়। এটি সব রোমিং সময়সীমা বা লোকেশন রেস্ট্রিকশন তুলে দেওয়ার অফিসিয়াল গ্যারান্টি নয়—সার্ভিস সবসময় Starlink-এর নীতিমালা, অ্যাকাউন্ট যোগ্যতা, অনুমোদিত কভারেজ ও স্থানীয় আইনের অধীন।',
      eligibilityRulesEn:
        'Required hardware: Starlink Mini International (৳21,500) or Starlink Standard 4X International (৳41,500). Monthly payments are made directly through the customer’s Starlink account. Special lifetime support is available to eligible customers purchasing new International Travel Kits from DEVSPARK LINK. Do not represent this as an officially guaranteed removal of all roaming time limits or location restrictions; service remains subject to Starlink policies, account eligibility, authorized coverage, and local regulations.',
      newKitPathBn:
        'প্রয়োজনীয় হার্ডওয়্যার (যেকোনো একটি): Starlink Mini International — ৳21,500 অথবা Starlink Standard 4X International — ৳41,500 + Special Long-Term Roam Unlimited (৳25,000/মাস)। DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে বিশেষ লাইফটাইম সাপোর্ট অন্তর্ভুক্ত।',
      newKitPathEn:
        'Required hardware (either one): Starlink Mini International — ৳21,500 or Starlink Standard 4X International — ৳41,500 + Special Long-Term Roam Unlimited (৳25,000/month). Includes special lifetime support when purchasing a new International Travel Kit from DEVSPARK LINK.',
      olderKitVerificationBn:
        'গ্রাহকের আগের কিট থাকলে সেটির ভ্যারিয়েন্ট (International নাকি Bangladesh Variant), মডেল (Mini / Standard 4X) এবং অ্যাকাউন্টের রেজিস্টার্ড দেশ ও Kit ID যাচাই করা হয়। রোমিংয়ের জন্য কখনোই রেন্টাল কিট প্রযোজ্য নয়।',
      olderKitVerificationEn:
        'If a customer already owns a kit, DSLink verifies the hardware variant (International vs. Bangladesh Variant), model (Mini / Standard 4X), registered country, and Kit ID. Rental hardware is never eligible for roaming.',
    },
  ];

  const rental: DSLinkKBRentalConfig = {
    id: 'standard-4x-rental',
    productId: 'starlink-rental-kit',
    nameBn: 'Starlink Rental Kit (Bangladesh Fixed Location)',
    nameEn: 'Starlink Rental Kit (Bangladesh Fixed Location)',
    activationFeeBdt: rentalActivationPrice,
    monthlyKitRentBdt: 0,
    eligiblePlanIds: ['residential-lite', 'residential'],
    ownershipNoteBn:
      'এককালীন অগ্রিম রেন্টাল কিট ফি (One-time advance rental kit fee): ৳3,000। মাসিক সার্ভিস অপশন: Residential Lite ৳4,200/মাস অথবা Residential ৳6,000/মাস (কিটের মালিকানা DSLink-এর থাকে; ৳3,000 প্রাথমিক অগ্রিম ফি ও মাসিক সাবস্ক্রিপশন ফি আলাদা)।',
    ownershipNoteEn:
      'One-time advance rental kit fee: BDT 3,000. Monthly service options: Residential Lite BDT 4,200/month or Residential BDT 6,000/month (hardware ownership remains with DSLink; the BDT 3,000 initial advance is separate from the monthly subscription fee).',
    restrictionsNoteBn:
      'শুধুমাত্র Residential (৳6,000/মাস) এবং Residential Lite (৳4,200/মাস) প্ল্যান উপলব্ধ। কোনো Roam সুইচিং অপশন নেই, কোনো আন্তর্জাতিক রোমিং নেই, কোনো Local Priority বা Global Priority সুইচিং নেই। শুধুমাত্র বাংলাদেশের ভেতরে ফিক্সড লোকেশনে ব্যবহারের জন্য। রোমিং প্রয়োজন এমন গ্রাহকদের কখনোই রেন্টাল কিট সুপারিশ করা হয় না।',
    restrictionsNoteEn:
      'Only Residential (৳6,000/month) and Residential Lite (৳4,200/month) are available. No Roam switching option, no international roaming, and no Local Priority or Global Priority switching. Fixed-location use inside Bangladesh only. Never recommend rental kits to customers who require roaming.',
  };

  const deliveryAndInstallation: DSLinkKBDeliveryAndInstallation = {
    bdDeliveryEtaBn: '২৪–৪৮ ঘণ্টা',
    bdDeliveryEtaEn: '24–48 hours',
    intlDeliveryEtaBn: '৫–১৫ দিন (FedEx / DHL)',
    intlDeliveryEtaEn: '5–15 days (FedEx / DHL)',
    dhakaInstallationFeeBdt: 1000,
    outsideDhakaInstallationFeeBdt: 2500,
    outsideDhakaTravelNoteBn: 'যাতায়াত খরচ',
    outsideDhakaTravelNoteEn: 'travel allowance',
    diySetupNoteBn:
      'গ্রাহক চাইলে Starlink App ব্যবহার করে নিজেই খুব সহজে প্লাগ-অ্যান্ড-প্লে সেটআপ করতে পারেন।',
    diySetupNoteEn:
      'Customers can easily self-install using the guided Starlink App plug-and-play setup.',
  };

  const recommendationRules: DSLinkKBRecommendationRule[] = [
    {
      useCaseId: 'fixed-home-office',
      useCaseBn: 'বাংলাদেশে ফিক্সড বাসা বা অফিস (Fixed Home or Office)',
      useCaseEn: 'Fixed home or office inside Bangladesh',
      recommendedHardwareBn:
        'Rental Kit (এককালীন অগ্রিম ফি ৳3,000) অথবা Bangladesh Variant Purchase Kit (Standard 4X ৳25,000 / Mini ৳15,000)',
      recommendedHardwareEn:
        'Rental Kit (BDT 3,000 one-time advance fee) OR Bangladesh Variant Purchase Kit (Standard 4X ৳25,000 / Mini ৳15,000)',
      recommendedPlanBn: 'Residential Lite (৳4,200/মাস) অথবা Residential (৳6,000/মাস)',
      recommendedPlanEn: 'Residential Lite (৳4,200/month) or Residential (৳6,000/month)',
      importantRestrictionBn: 'রেন্টাল কিটে কোনো রোমিং বা Priority সুইচিং নেই।',
      importantRestrictionEn: 'Rental kits do not allow roaming or Priority switching.',
    },
    {
      useCaseId: 'travel-inside-bd',
      useCaseBn: 'বাংলাদেশের ভেতরে ভ্রমণ (Travelling Inside Bangladesh)',
      useCaseEn: 'Travelling inside Bangladesh',
      recommendedHardwareBn:
        'Bangladesh Variant Purchase Kit (Standard 4X ৳25,000 অথবা Mini Bangladesh ৳15,000)',
      recommendedHardwareEn:
        'Bangladesh Variant Purchase Kit (Standard 4X ৳25,000 or Mini Bangladesh ৳15,000)',
      recommendedPlanBn: 'উপযুক্ত Roam প্ল্যান (Roam Unlimited ৳12,000/মাস)',
      recommendedPlanEn: 'Eligible Roam plan (Roam Unlimited ৳12,000/month)',
      importantRestrictionBn:
        'রোমিংয়ের জন্য রেন্টাল কিট নেওয়া যাবে না। আন্তর্জাতিক ব্যবহারে লোকেশন রেস্ট্রিকশন আসতে পারে।',
      importantRestrictionEn:
        'Never use rental hardware for roaming. International use may trigger location restrictions.',
    },
    {
      useCaseId: 'short-term-intl-travel',
      useCaseBn: 'স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ (Short-Term International Travel)',
      useCaseEn: 'Short-term international travel',
      recommendedHardwareBn:
        'International Variant Purchase Kit (Starlink Mini International ৳21,500 অথবা Standard 4X International ৳41,500)',
      recommendedHardwareEn:
        'International Variant Purchase Kit (Starlink Mini International ৳21,500 or Standard 4X International ৳41,500)',
      recommendedPlanBn: 'Normal Roam Unlimited (৳12,000/মাস)',
      recommendedPlanEn: 'Normal Roam Unlimited (৳12,000/month)',
      importantRestrictionBn:
        'রেজিস্টার্ড দেশের বাইরে প্রায় ৩০–৬০ দিন পর লোকেশন রেস্ট্রিকশন আসতে পারে; তখন কিট বাংলাদেশে ফিরিয়ে এনে সাপোর্টে যোগাযোগ করতে হতে পারে।',
      importantRestrictionEn:
        'May encounter location restrictions after ~30–60 days outside the registered country; kit may need to return to Bangladesh.',
    },
    {
      useCaseId: 'long-term-intl-travel',
      useCaseBn: 'দীর্ঘমেয়াদি আন্তর্জাতিক ভ্রমণ (Long-Term International Travel)',
      useCaseEn: 'Long-term continuous international travel',
      recommendedHardwareBn:
        'International Variant Purchase Kit (Starlink Mini International ৳21,500 অথবা Standard 4X International ৳41,500)',
      recommendedHardwareEn:
        'International Variant Purchase Kit (Starlink Mini International ৳21,500 or Standard 4X International ৳41,500)',
      recommendedPlanBn:
        'Special Long-Term Roam Unlimited (৳25,000/মাস — ১২ মাস, কয়েক বছর বা তার বেশি নমনীয় মেয়াদ)',
      recommendedPlanEn:
        'Special Long-Term Roam Unlimited (৳25,000/month — flexible 12 months, several years, or longer)',
      importantRestrictionBn:
        'Starlink-এর নীতিমালা, অনুমোদিত কভারেজ ও স্থানীয় আইন প্রযোজ্য; সব রোমিং লিমিট তুলে দেওয়ার অফিসিয়াল গ্যারান্টি হিসেবে উপস্থাপন করা যাবে না।',
      importantRestrictionEn:
        'Subject to Starlink policies, authorized coverage, and local regulations; not an official guarantee removing all roaming limits.',
    },
  ];

  const announcement: DSLinkKBAnnouncement = {
    launchDate: '2 December 2026',
    titleBn: 'নতুন আন্তর্জাতিক রোমিং ঘোষণা: Special Long-Term Roam Unlimited (২ ডিসেম্বর ২০২৬)',
    titleEn: 'New International Roaming Announcement: Special Long-Term Roam Unlimited (2 December 2026)',
    summaryBn:
      'দীর্ঘমেয়াদি আন্তর্জাতিক ভ্রমণকারীদের জন্য DEVSPARK LINK চালু করেছে Special Long-Term Roam Unlimited (৳25,000/মাস)। Starlink Mini International (৳21,500) অথবা Standard 4X International (৳41,500) কিটের সাথে ১২ মাস, কয়েক বছর বা তার বেশি মেয়াদে ব্যবহারের উপযোগী এবং নতুন International Travel Kit কিনলে বিশেষ লাইফটাইম সাপোর্ট উপলব্ধ।',
    summaryEn:
      'DEVSPARK LINK has launched Special Long-Term Roam Unlimited (৳25,000/month) for continuous long-term international roaming with Starlink Mini International (৳21,500) or Standard 4X International (৳41,500), including special lifetime support on new International Travel Kits.',
    officialVideoUrl:
      'https://www.facebook.com/share/r/1GaFtcrDon/?mibextid=wwXIfr',
    dispatchPolicyNoteBn:
      'উপযুক্ত গ্রাহকদের সাথে এই ঘোষণা ও অফিসিয়াল ভিডিও লিংক একবার শেয়ার করুন (যেখানে মেসেজিং পারমিশন অনুমোদন করে)।',
    dispatchPolicyNoteEn:
      'Share this announcement and official video link once per eligible customer wherever Meta messaging permissions allow.',
  };

  const policies: DSLinkKBPolicies = {
    strictPriceCorrectionBn:
      'পুরনো বিজ্ঞাপনের মূল্য বর্তমানে অকার্যকর ও বাতিল। বর্তমান হার্ডওয়্যার মূল্য: Starlink Mini Bangladesh Variant ৳15,000, Starlink Mini International Variant ৳21,500, Starlink Standard 4X Bangladesh Variant ৳25,000 এবং Starlink Standard 4X International Variant ৳41,500।',
    strictPriceCorrectionEn:
      'Previous promotional hardware prices from older advertisements are outdated and invalid. Current hardware prices: Starlink Mini Bangladesh Variant ৳15,000, Starlink Mini International Variant ৳21,500, Starlink Standard 4X Bangladesh Variant ৳25,000, and Starlink Standard 4X International Variant ৳41,500.',
    paymentBn:
      'Bangla QR প্রাথমিক পেমেন্ট মাধ্যম। এছাড়া City Bank / NPSB ট্রান্সফার, অনুমোদিত আন্তর্জাতিক কার্ড এবং বাংলাদেশে কেনা কিটে যোগ্যতা সাপেক্ষে COD সুবিধা রয়েছে (রেন্টালে COD নেই)। Special Long-Term Roam Unlimited-এর মাসিক পেমেন্ট গ্রাহকের নিজস্ব Starlink অ্যাকাউন্টের মাধ্যমে সরাসরি পরিশোধ হয়। পেমেন্ট যাচাই হওয়ার আগে কোনো অর্ডার Paid বা Confirmed ধরা হয় না।',
    paymentEn:
      'Bangla QR is the primary payment method, alongside City Bank / NPSB transfer, approved international card checkout, and address-verified COD for purchased kits in Bangladesh (no COD on rentals). Monthly payments for Special Long-Term Roam Unlimited are made directly through the customer’s Starlink account. Orders are never marked Paid or Confirmed prior to payment verification.',
    topUpBn:
      'মাসিক সাবস্ক্রিপশন টপ-আপ বা রিনিউ সহায়তার জন্য https://devsparksoft.com.bd/top-up-starlink ব্যবহার করুন। নিরাপত্তার জন্য আমরা কখনোই পাসওয়ার্ড, OTP বা PIN চাই না।',
    topUpEn:
      'Use https://devsparksoft.com.bd/top-up-starlink for subscription top-up assistance. For security, we never ask for your password, OTP, or PIN.',
    warrantyBn:
      'DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে যোগ্য গ্রাহকদের জন্য বিশেষ লাইফটাইম সাপোর্ট এবং লিখিত শর্ত অনুযায়ী হার্ডওয়্যার রিপ্লেসমেন্ট ওয়ারেন্টি প্রযোজ্য।',
    warrantyEn:
      'Special lifetime support is available to eligible customers purchasing new International Travel Kits from DEVSPARK LINK, alongside written hardware warranty coverage.',
    resellerBn:
      'রিসেলার বা ডিলার হতে https://devsparksoft.com.bd/retailer এবং অনুমোদিত রিটেইলার লগইনের জন্য https://devsparksoft.com.bd/retailer/portal ব্যবহার করুন।',
    resellerEn:
      'Apply for reseller partnership at https://devsparksoft.com.bd/retailer and access the partner portal at https://devsparksoft.com.bd/retailer/portal.',
    foreignAndOceanDisclaimerBn:
      'অসমর্থিত দেশে কভারেজের প্রতিশ্রুতি কখনোই দেওয়া হয় না। সার্ভিস সবসময় Starlink-এর নীতিমালা, অ্যাকাউন্ট যোগ্যতা, অনুমোদিত কভারেজ ম্যাপ (https://www.starlink.com/map) ও স্থানীয় আইনের অধীন।',
    foreignAndOceanDisclaimerEn:
      'Coverage in unsupported countries is never promised. Service remains subject to Starlink policies, account eligibility, authorized coverage map (https://www.starlink.com/map), and local regulations.',
  };

  const baseForFaqs = {
    brand,
    kits,
    plans,
    rental,
    deliveryAndInstallation,
    policies,
    announcement,
  };

  const faqs = buildDynamicPublicFaqs(baseForFaqs);

  const internalSop: DSLinkKBInternalSop = {
    effectiveDate: '2 December 2026',
    agentIdentityRule:
      'You are the official AI customer support agent for DSLink (Bangladesh Operating Brand of DS Softbank Corp., Parent Company: DEV SPARK SOFT LIMITED, Technology Brand: DevSpark Soft, Website: https://devsparksoft.com.bd, Starlink Business Profile: https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600). Never pretend to be a human employee or official Starlink corporate staff.',
    mandatoryAiBehavior: [
      'Company Identity: Official Business Name is DS Softbank Corp., Parent Company is DEV SPARK SOFT LIMITED, Bangladesh Operating Brand is DSLink, Technology Brand is DevSpark Soft (https://devsparksoft.com.bd).',
      'Rental Kit Pricing & 8-Step Workflow: One-time advance rental kit fee is BDT 3,000 (৳3,000). Monthly service options are Residential Lite (BDT 4,200/month) and Residential (BDT 6,000/month). Never confuse the BDT 3,000 initial advance with the monthly subscription fee, and never invent additional charges.',
      'Rental Package Explanation: If a customer asks why Residential costs BDT 6,000, explain that BDT 6,000 is the monthly charge for the Residential package while Residential Lite costs BDT 4,200/month, and the customer can select either package according to their requirements. Never promise speed, coverage, or performance beyond actual service specifications.',
      'Purchase Hardware Pricing: Never quote the outdated Standard 4X price of 12,500 BDT. Current one-time prices: Starlink Mini Bangladesh Variant ৳15,000, Starlink Mini International Variant ৳21,500, Starlink Standard 4X Bangladesh Variant ৳25,000, Starlink Standard 4X International Variant ৳41,500.',
      'Order Management & Cancellation Rules: Create new orders, retrieve existing orders, update customer info with authorization, accept cancellation requests (checking payment status and fulfillment/shipping status, never cancelling without authorization, and escalating refund decisions to human support), check shipping status, and process rental renewal requests.',
      'Payment Security: Never assume a payment is successful from a screenshot alone. Verify payment status through connected payment systems or authorized transaction records. Never expose private customer payment information or request passwords/OTPs.',
      'Channel Truthfulness: Never claim a WhatsApp or Facebook account is connected unless the integration confirms successful connection.',
    ],
    conversationRules: [
      'Always read the available conversation history before responding. Never ask customers to repeat information already available in the conversation.',
      'Use concise, natural language in Bangla or English according to customer preference.',
      'Never invent prices, policies, or availability, and never claim an action succeeded before system confirmation.',
    ],
    orderRequiredFields: [
      '১. গ্রাহকের নাম (Customer Name)',
      '২. মোবাইল / WhatsApp নম্বর (Phone / WhatsApp)',
      '৩. পণ্য বা রেন্টাল প্যাকেজ (Product / Rental Package)',
      '৪. সংখ্যা (Quantity)',
      '৫. নির্বাচিত মাসিক প্ল্যান (Selected Monthly Plan)',
      '৬. ডেলিভারি দেশ ও সম্পূর্ণ ঠিকানা (Delivery Country & Full Address)',
      '৭. পছন্দের পেমেন্ট মাধ্যম ও ইনস্টলেশন প্রয়োজন কি না (Payment Method & Installation Preference)',
    ],
    supportRequiredFields: [
      '১. গ্রাহকের নাম ও মোবাইল নম্বর',
      '২. Kit ID / Serial Number অথবা Order ID',
      '৩. বর্তমান লোকেশন / দেশ ও ব্যবহৃত প্ল্যান',
      '৪. সমস্যার বিবরণ এবং Starlink App স্ক্রিনশট বা রাউটার/অ্যান্টেনার ছবি',
    ],
    ticketIdleReminderMinutes: 15,
    ticketUrgentEscalationMinutes: 30,
    securityNeverAskFor: [
      'Starlink Account Password',
      'OTP / Two-Factor Verification Code',
      'Mobile Banking PIN (bKash/Nagad/Rocket PIN)',
      'Full Debit/Credit Card Number or CVV',
    ],
  };

  return {
    version: 2,
    effectiveDate: '2 December 2026',
    status: 'published',
    updatedAt: now,
    publishedAt: now,
    brand,
    kits,
    plans,
    rental,
    deliveryAndInstallation,
    recommendationRules,
    announcement,
    policies,
    faqs,
    internalSop,
  };
}

export function syncKnowledgeBaseWithPricingCatalog(
  kb: DSLinkKnowledgeBaseRecord,
  pricingCatalog: PricingCatalogMap,
): DSLinkKnowledgeBaseRecord {
  const defaults = createDefaultKnowledgeBaseRecord(pricingCatalog);
  const nextKits = (kb.kits && kb.kits.length > 0 ? kb.kits : defaults.kits).map(
    (kit) => {
      if (kit.productId && pricingCatalog[kit.productId]) {
        const rawPrice = pricingCatalog[kit.productId].price;
        const safePrice =
          kit.productId === 'starlink-standard-4x-bd-residential' &&
          (rawPrice === 12500 ||
            rawPrice === 11500 ||
            rawPrice === 18500 ||
            rawPrice === 26000)
            ? 25000
            : rawPrice;
        return {
          ...kit,
          oneTimePriceBdt: safePrice,
        };
      }
      return kit;
    },
  );

  // Ensure Starlink Mini Bangladesh Variant (৳15,000) is always present in KB kits list
  if (!nextKits.some((k) => k.id === 'starlink-mini-bd-residential')) {
    const miniBdDefault = defaults.kits.find(
      (k) => k.id === 'starlink-mini-bd-residential',
    );
    if (miniBdDefault) {
      nextKits.unshift(miniBdDefault);
    }
  }

  const rentalActivationFee =
    pricingCatalog[kb.rental.productId]?.price ?? kb.rental.activationFeeBdt;

  const nextRental: DSLinkKBRentalConfig = {
    ...defaults.rental,
    ...kb.rental,
    activationFeeBdt: rentalActivationFee,
    monthlyKitRentBdt:
      Number(kb.rental?.monthlyKitRentBdt) === 2800
        ? 0
        : Math.max(0, Math.round(Number(kb.rental?.monthlyKitRentBdt ?? 0))),
  };

  const nextKb: DSLinkKnowledgeBaseRecord = {
    ...defaults,
    ...kb,
    effectiveDate: '2 December 2026',
    brand: {
      ...defaults.brand,
      ...(kb.brand || {}),
      effectiveDate: '2 December 2026',
      officialAnnouncementVideoUrl:
        kb.brand?.officialAnnouncementVideoUrl ||
        defaults.brand.officialAnnouncementVideoUrl,
    },
    kits: nextKits,
    plans: kb.plans && kb.plans.length > 0 ? kb.plans : defaults.plans,
    rental: nextRental,
    recommendationRules:
      kb.recommendationRules && kb.recommendationRules.length > 0
        ? kb.recommendationRules
        : defaults.recommendationRules,
    announcement: kb.announcement || defaults.announcement,
    policies: {
      ...defaults.policies,
      ...(kb.policies || {}),
    },
  };

  nextKb.faqs = buildDynamicPublicFaqs(nextKb, kb.faqs);
  return nextKb;
}

export function sanitizePublicKnowledgeBase(
  kb: DSLinkKnowledgeBaseRecord,
): Omit<DSLinkKnowledgeBaseRecord, 'internalSop'> {
  const { internalSop: _omitInternalSop, ...publicRecord } = kb;
  return {
    ...publicRecord,
    faqs: buildDynamicPublicFaqs(kb, kb.faqs),
  };
}

export function formatPublicKnowledgeBaseTxt(
  kb: DSLinkKnowledgeBaseRecord,
): string {
  const publicKb = sanitizePublicKnowledgeBase(kb);
  const rentalQuotes = calculateRentalQuotes(publicKb.rental, publicKb.plans);

  const lines: string[] = [
    '====================================================================',
    'DEVSPARK LINK (DSLINK) — MASTER KNOWLEDGE BASE & PUBLIC FAQ EXPORT',
    '====================================================================',
    `Effective Date: ${publicKb.effectiveDate}`,
    `Official Business Name (International Entity): ${publicKb.brand.internationalEntityName || 'DS Softbank Corp.'}`,
    `Parent Company: ${publicKb.brand.parentCompanyName || publicKb.brand.companyName}`,
    `Bangladesh Operating Sub-Brand: ${publicKb.brand.brandName}`,
    `Technology Brand: ${publicKb.brand.technologyBrandName || 'DevSpark Soft'}`,
    `Website: ${publicKb.brand.websiteUrl}`,
    `Company Profile URL: ${publicKb.brand.companyProfileUrl || 'https://devsparksoft.com.bd/company-profile'}`,
    `Parent Company Reference: ${publicKb.brand.parentCompanyReferenceUrl || 'https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/'}`,
    `Starlink Business Profile: ${publicKb.brand.starlinkBusinessProfileUrl || 'https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600'}`,
    `Public FAQ URL: ${publicKb.brand.faqUrl}`,
    `Public Help URL: ${publicKb.brand.helpUrl}`,
    `Top-Up URL: ${publicKb.brand.topUpUrl}`,
    `Reseller Program URL: ${publicKb.brand.retailerUrl}`,
    `Order WhatsApp: ${publicKb.brand.whatsappNumber} (${publicKb.brand.whatsappUrl})`,
    `Official International Roaming Announcement Video: ${publicKb.announcement.officialVideoUrl}`,
    `Currency: ${publicKb.brand.currency} (BDT / ৳)`,
    `Published Version: v${publicKb.version} (${publicKb.publishedAt})`,
    '',
    'IMPORTANT PRICE CORRECTION & SEPARATION NOTE:',
    '- This 2 December 2026 update overrides all older advertisements, FAQs, and quotes.',
    '- Previous outdated promotional prices from older advertisements are invalid and no longer apply.',
    '- One-time hardware purchase price, monthly subscription fee, and rental fees (activation + monthly hardware rent) are always quoted and billed separately.',
    '- Never use or recommend Rental hardware for roaming.',
    '',
    '--------------------------------------------------------------------',
    '1. CURRENT HARDWARE PURCHASE PRICES (MONTHLY SUBSCRIPTION SEPARATE)',
    '--------------------------------------------------------------------',
  ];

  for (const kit of publicKb.kits) {
    lines.push(
      `- ${kit.nameEn} / ${kit.nameBn}: ${formatBdt(kit.oneTimePriceBdt)} (One-time hardware price | Monthly hardware rent: ${formatBdt(0)})`,
    );
    lines.push(`  Best for (BN): ${kit.bestForBn}`);
    lines.push(`  Best for (EN): ${kit.bestForEn}`);
    lines.push(`  Supported Plans (BN): ${kit.supportedPlansBn}`);
    lines.push(`  Supported Plans (EN): ${kit.supportedPlansEn}`);
    lines.push(`  Note (BN): ${kit.notesBn}`);
    lines.push(`  Note (EN): ${kit.notesEn}`);
  }

  lines.push(
    '',
    '--------------------------------------------------------------------',
    '2. RENTAL KIT PRICING & 8-STEP WORKFLOW (FIXED BANGLADESH LOCATION ONLY)',
    '--------------------------------------------------------------------',
    `- One-Time Advance Rental Kit Fee: ${formatBdt(publicKb.rental.activationFeeBdt)} (collected once to confirm the rental order; never confuse with the monthly subscription fee)`,
    `- Additional Monthly Hardware Rent: ${formatBdt(publicKb.rental.monthlyKitRentBdt)}/month (zero additional invented charges)`,
    `- Monthly Service Options:`,
    `  * Residential Lite: BDT 4,200/month`,
    `  * Residential: BDT 6,000/month`,
    `- Rental Package Explanation: BDT 6,000 is the monthly charge for the Residential package, while Residential Lite costs BDT 4,200/month. The customer can select either package according to their requirements. Never promise speed, coverage, or performance beyond actual service specifications.`,
    `- 8-Step Rental Payment Workflow:`,
    `  1. Customer selects a rental package (Residential Lite BDT 4,200/mo or Residential BDT 6,000/mo).`,
    `  2. Collect customer name, phone number, and delivery address.`,
    `  3. Create the rental order.`,
    `  4. Collect the BDT 3,000 one-time advance.`,
    `  5. Verify payment confirmation through connected payment records (never from a screenshot alone).`,
    `  6. Arrange kit delivery.`,
    `  7. Activate the selected monthly service.`,
    `  8. Collect recurring monthly rental subscription fees (BDT 4,200/month or BDT 6,000/month).`,
    `- Ownership: ${publicKb.rental.ownershipNoteBn} / ${publicKb.rental.ownershipNoteEn}`,
    `- Restrictions (BN): ${publicKb.rental.restrictionsNoteBn}`,
    `- Restrictions (EN): ${publicKb.rental.restrictionsNoteEn}`,
  );

  for (const q of rentalQuotes) {
    lines.push(
      `- Rental with ${q.planNameEn} (${formatBdt(q.monthlyPlanBdt)}/month):`,
      `  * One-Time Initial Advance = ${formatBdt(q.activationFeeBdt)}`,
      `  * Recurring Monthly Subscription = ${formatBdt(q.monthlyRecurringTotalBdt)}/month`,
    );
  }

  lines.push(
    '',
    '--------------------------------------------------------------------',
    '3. MONTHLY SUBSCRIPTION & ROAMING PLANS (HARDWARE PRICE SEPARATE)',
    '--------------------------------------------------------------------',
  );

  for (const plan of publicKb.plans) {
    lines.push(
      `- ${plan.nameBn} (${plan.nameEn}): ${formatBdt(plan.monthlyPriceBdt)}/month`,
    );
    lines.push(`  Scope (BN): ${plan.usageScopeBn}`);
    lines.push(`  Scope (EN): ${plan.usageScopeEn}`);
    lines.push(`  Rules & Eligibility (BN): ${plan.eligibilityRulesBn}`);
    lines.push(`  Rules & Eligibility (EN): ${plan.eligibilityRulesEn}`);
    if (plan.newKitPathBn) {
      lines.push(`  Required Hardware (BN): ${plan.newKitPathBn}`);
      lines.push(`  Required Hardware (EN): ${plan.newKitPathEn}`);
    }
    if (plan.olderKitVerificationBn) {
      lines.push(`  Existing Kit Verification (BN): ${plan.olderKitVerificationBn}`);
      lines.push(`  Existing Kit Verification (EN): ${plan.olderKitVerificationEn}`);
    }
  }

  lines.push(
    '',
    '--------------------------------------------------------------------',
    '4. CUSTOMER RECOMMENDATION LOGIC (BY USE CASE)',
    '--------------------------------------------------------------------',
  );

  for (const rule of publicKb.recommendationRules) {
    lines.push(`- Use Case: ${rule.useCaseEn} / ${rule.useCaseBn}`);
    lines.push(`  * Recommended Hardware (EN): ${rule.recommendedHardwareEn}`);
    lines.push(`  * Recommended Hardware (BN): ${rule.recommendedHardwareBn}`);
    lines.push(`  * Recommended Plan (EN): ${rule.recommendedPlanEn}`);
    lines.push(`  * Recommended Plan (BN): ${rule.recommendedPlanBn}`);
    lines.push(`  * Restriction: ${rule.importantRestrictionEn} / ${rule.importantRestrictionBn}`);
  }

  lines.push(
    '',
    '--------------------------------------------------------------------',
    '5. CUSTOMER NEWS ANNOUNCEMENT (2 DECEMBER 2026)',
    '--------------------------------------------------------------------',
    `- Launch Date: ${publicKb.announcement.launchDate}`,
    `- Title (EN): ${publicKb.announcement.titleEn}`,
    `- Title (BN): ${publicKb.announcement.titleBn}`,
    `- Summary (EN): ${publicKb.announcement.summaryEn}`,
    `- Summary (BN): ${publicKb.announcement.summaryBn}`,
    `- Official Video: ${publicKb.announcement.officialVideoUrl}`,
    '',
    '--------------------------------------------------------------------',
    '6. DELIVERY, INSTALLATION & POLICIES',
    '--------------------------------------------------------------------',
    `- Bangladesh Delivery ETA: ${publicKb.deliveryAndInstallation.bdDeliveryEtaBn} (${publicKb.deliveryAndInstallation.bdDeliveryEtaEn})`,
    `- International Delivery ETA: ${publicKb.deliveryAndInstallation.intlDeliveryEtaBn} (${publicKb.deliveryAndInstallation.intlDeliveryEtaEn})`,
    `- Engineer Installation (Inside Dhaka): ${formatBdt(publicKb.deliveryAndInstallation.dhakaInstallationFeeBdt)}`,
    `- Engineer Installation (Outside Dhaka): ${formatBdt(publicKb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${publicKb.deliveryAndInstallation.outsideDhakaTravelNoteBn} (${publicKb.deliveryAndInstallation.outsideDhakaTravelNoteEn})`,
    `- Payment (BN): ${publicKb.policies.paymentBn}`,
    `- Payment (EN): ${publicKb.policies.paymentEn}`,
    `- Coverage Disclaimer (BN): ${publicKb.policies.foreignAndOceanDisclaimerBn}`,
    `- Coverage Disclaimer (EN): ${publicKb.policies.foreignAndOceanDisclaimerEn}`,
    '',
    '--------------------------------------------------------------------',
    '7. PUBLIC CUSTOMER-SAFE FAQS (BENGALI & ENGLISH)',
    '--------------------------------------------------------------------',
  );

  for (const faq of publicKb.faqs) {
    lines.push(`Q (BN): ${faq.qBn}`);
    lines.push(`A (BN): ${faq.aBn}`);
    lines.push(`Q (EN): ${faq.qEn}`);
    lines.push(`A (EN): ${faq.aEn}`);
    lines.push('');
  }

  return lines.join('\n');
}
