import type express from 'express';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import {
  buildDynamicPublicFaqs,
  calculateRentalQuotes,
  formatBdt,
  formatPublicKnowledgeBaseTxt,
  sanitizePublicKnowledgeBase,
  syncKnowledgeBaseWithPricingCatalog,
  type DSLinkKnowledgeBaseRecord,
  type PublicKnowledgeBaseResponse,
} from './knowledgeBaseConfig';
import type { CentralPricingSnapshot } from './pricingShared';
import {
  DSLINK_TICKET_STATUSES,
  buildHumanEscalationAnnouncementText,
  buildSupportTicketWhatsAppUrl,
  formatTicketId,
  sanitizeForSupportMessage,
  type DSLinkClientActionDirective,
  type DSLinkSupportConversationTurn,
  type DSLinkSupportIssueCategory,
  type DSLinkSupportTicketRecord,
  type DSLinkSupportTicketStatus,
  type DSLinkWebsiteToolExecutionSummary,
} from './supportTicketTypes';
import {
  fetchOrderFromSupabase,
  fetchPublishedFaqsFromSupabase,
  findPaymentRequestByOrderIdFromSupabase,
  persistOrderToSupabase,
  type SupabaseKnowledgeBaseFaq,
} from './supabaseServer';

export interface DSLinkAIChatOrderSummary {
  productId: string;
  productNameBn: string;
  productNameEn: string;
  quantity: number;
  isRental: boolean;
  planId: string;
  planNameBn: string;
  planNameEn: string;
  oneTimeHardwareTotalBdt: number;
  rentalActivationTotalBdt: number;
  monthlyKitRentTotalBdt: number;
  monthlyPlanTotalBdt: number;
  firstMonthPayableBdt: number;
  recurringMonthlyBdt: number;
  paymentStatusLabelBn: string;
  paymentStatusLabelEn: string;
  whatsappHandoffUrl: string;
  createdOrderId?: string;
}

export interface DSLinkProductRecommendationCard {
  productId: string;
  nameBn: string;
  nameEn: string;
  category: 'purchase' | 'rental';
  oneTimePriceBdt: number;
  monthlyRentBdt: number;
  bestForBn: string;
  bestForEn: string;
  recommendedPlanId: string;
  recommendedPlanNameBn: string;
  recommendedPlanPriceBdt: number;
}

export interface DSLinkSubscriptionPlanCard {
  id: string;
  nameBn: string;
  nameEn: string;
  monthlyPriceBdt: number;
  planType: 'residential' | 'roam';
  usageScopeBn: string;
  usageScopeEn: string;
}

export interface DSLinkPaymentStatusCard {
  orderId: string;
  invoiceNumber: string;
  productName: string;
  totalBdt: number;
  orderStatus: string;
  paymentStatus: string;
  trackingInfo: string;
  payNowUrl: string;
  invoiceDownloadUrl: string;
}

export interface DSLinkDynamicChatCards {
  productRecommendations?: DSLinkProductRecommendationCard[];
  subscriptionComparison?: DSLinkSubscriptionPlanCard[];
  paymentStatusCard?: DSLinkPaymentStatusCard;
  showCheckoutAction?: boolean;
}

export interface DSLinkAIChatResponsePayload {
  success: boolean;
  reply: string;
  language: 'bn' | 'en';
  inputScript: 'bn' | 'banglish' | 'en';
  clarifyingQuestionAsked: boolean;
  kbVersion: number;
  effectiveDate: string;
  orderSummary?: DSLinkAIChatOrderSummary;
  ticket?: DSLinkSupportTicketRecord;
  clientAction?: DSLinkClientActionDirective;
  toolExecuted?: DSLinkWebsiteToolExecutionSummary;
  dynamicCards?: DSLinkDynamicChatCards;
  whatsappSalesUrl: string;
  announcementVideoUrl?: string;
}

const BANGLISH_MARKERS = new Set([
  'masik',
  'mashik',
  'koto',
  'dam',
  'daam',
  'ki',
  'kivabe',
  'kibhabe',
  'lagbe',
  'bidesh',
  'bideshe',
  'cholbe',
  'bhai',
  'vai',
  'taka',
  'amar',
  'ache',
  'ase',
  'purono',
  'ager',
  'prothom',
  'mase',
  'mashe',
  'porer',
  'vara',
  'bhara',
  'kodin',
  'kotodin',
  'kobe',
  'dhaka',
  'dhakar',
  'baire',
  'order',
  'korbo',
  'korte',
  'chai',
  'nibo',
  'nite',
  'kinbo',
  'kinte',
  'bill',
  'bil',
  'somudre',
  'jahaje',
  'hobe',
  'kina',
  'kena',
  'notun',
  'kon',
  'konta',
  'valo',
  'bhalo',
  'bashay',
  'basay',
  'somossa',
  'shomossa',
  'kaj',
  'korche',
  'korsena',
  'চলছে',
  'নষ্ট',
]);

export function detectCustomerLanguage(
  message: string,
  preferredLanguage: 'bn' | 'en' = 'bn',
): {
  language: 'bn' | 'en';
  inputScript: 'bn' | 'banglish' | 'en';
} {
  const raw = String(message || '').trim();
  const lower = raw.toLowerCase();

  // Explicit language switch instructions from the customer
  if (
    /(switch to bangla|speak bangla|reply in bangla|in bangla|bengali please|banglay bolun|বাংলায় বলুন|বাংলায় উত্তর)/i.test(
      lower,
    )
  ) {
    return { language: 'bn', inputScript: /[\u0980-\u09FF]/.test(raw) ? 'bn' : 'banglish' };
  }
  if (
    /(switch to english|speak english|reply in english|in english|english please|ইংরেজিতে)/i.test(
      lower,
    )
  ) {
    return { language: 'en', inputScript: 'en' };
  }

  if (/[\u0980-\u09FF]/.test(raw)) {
    return { language: 'bn', inputScript: 'bn' };
  }

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let banglishHits = 0;
  for (const t of tokens) {
    if (BANGLISH_MARKERS.has(t)) {
      banglishHits += 1;
    }
  }

  if (banglishHits >= 1) {
    return { language: 'bn', inputScript: 'banglish' };
  }

  // Keep active preferred language (default Bangla) when input is only an Order/Invoice/Serial ID or greeting without English prose
  const strippedIds = raw.replace(/\b(DSL|ORD|INV|REQ|KIT|SN|SL)-[A-Z0-9-]+\b/gi, '').trim();
  const englishWords = strippedIds.match(/[a-zA-Z]{2,}/g) || [];
  if (englishWords.length === 0) {
    return {
      language: preferredLanguage,
      inputScript: preferredLanguage === 'bn' ? 'bn' : 'en',
    };
  }

  return { language: 'en', inputScript: 'en' };
}

/**
 * Post-processing safety scrubber:
 * Ensures the AI reply NEVER outputs the outdated BDT 12,500 figure for Standard 4X.
 */
export function scrubOutdatedPriceMentions(text: string): string {
  return String(text || '')
    .replace(/৳?\s*12,?500/gi, 'পুরনো বিজ্ঞাপনের অকার্যকর মূল্য (বর্তমানে বাতিল)')
    .replace(/১২,?৫০০/g, 'পুরনো বিজ্ঞাপনের অকার্যকর মূল্য (বর্তমানে বাতিল)')
    .replace(/BDT\s*12,?500/gi, 'an outdated invalid advertisement price');
}

export function buildOrderSummaryAndWhatsAppHandoff(
  kb: DSLinkKnowledgeBaseRecord,
  params: {
    productId?: string;
    quantity?: number;
    planId?: string;
    customerName?: string;
    customerPhone?: string;
    deliveryAddress?: string;
    language?: 'bn' | 'en';
    createdOrderId?: string;
  },
): DSLinkAIChatOrderSummary {
  const qty = Math.max(1, Math.min(50, Math.round(Number(params.quantity) || 1)));
  const rawProdId = String(
    params.productId || 'starlink-standard-4x-bd-residential',
  ).trim();
  const isRental =
    rawProdId === 'starlink-rental-kit' ||
    rawProdId === 'standard-4x-rental' ||
    rawProdId.includes('rental');

  const kit =
    kb.kits.find((k) => k.id === rawProdId || k.productId === rawProdId) ||
    kb.kits.find((k) => k.id === 'starlink-standard-4x-bd-residential') ||
    kb.kits[0];

  const defaultPlanId = isRental
    ? 'residential-lite'
    : kit?.category === 'international'
      ? 'roam-unlimited-standard'
      : 'residential-lite';

  let requestedPlanId = String(params.planId || defaultPlanId).trim();
  if (
    isRental &&
    requestedPlanId !== 'residential-lite' &&
    requestedPlanId !== 'residential'
  ) {
    requestedPlanId = 'residential-lite';
  }

  const plan =
    kb.plans.find((p) => p.id === requestedPlanId) ||
    kb.plans.find((p) => p.id === defaultPlanId) ||
    kb.plans[0];

  const oneTimeHardwareTotalBdt = isRental
    ? 0
    : (kit?.oneTimePriceBdt ?? 25000) * qty;
  const rentalActivationTotalBdt = isRental
    ? kb.rental.activationFeeBdt * qty
    : 0;
  const monthlyKitRentTotalBdt = isRental
    ? kb.rental.monthlyKitRentBdt * qty
    : 0;
  const monthlyPlanTotalBdt = (plan?.monthlyPriceBdt ?? 4200) * qty;

  const firstMonthPayableBdt =
    oneTimeHardwareTotalBdt +
    rentalActivationTotalBdt +
    monthlyKitRentTotalBdt +
    monthlyPlanTotalBdt;

  const recurringMonthlyBdt = monthlyKitRentTotalBdt + monthlyPlanTotalBdt;

  const productNameBn = isRental ? kb.rental.nameBn : kit.nameBn;
  const productNameEn = isRental ? kb.rental.nameEn : kit.nameEn;

  const waLines = [
    `আসসালামু আলাইকুম DEVSPARK LINK (DSLink) Sales Team,`,
    `আমি ওয়েবসাইটের AI সহকারীর মাধ্যমে অর্ডার করতে প্রস্তুত:`,
    ...(params.createdOrderId ? [`• Order Reference: ${params.createdOrderId}`] : []),
    `• পণ্য/প্যাকেজ: ${productNameEn}`,
    `• সংখ্যা (Quantity): ${qty}`,
    `• নির্বাচিত মাসিক প্ল্যান: ${plan.nameBn} (${formatBdt(plan.monthlyPriceBdt)}/মাস)`,
    ...(isRental
      ? [
          `• এককালীন রেন্টাল অ্যাক্টিভেশন ফি: ${formatBdt(rentalActivationTotalBdt)}`,
          `• মাসিক হার্ডওয়্যার ভাড়া: ${formatBdt(monthlyKitRentTotalBdt)}/মাস`,
          `• প্রথম মাসের মোট (Activation + Hardware Rent + Plan): ${formatBdt(firstMonthPayableBdt)}`,
          `• পরবর্তী মাসগুলোতে মাসিক মোট: ${formatBdt(recurringMonthlyBdt)}/মাস`,
          `• রেন্টাল শর্ত: শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশন (Roam বা Priority সুইচিং নেই)`,
        ]
      : [
          `• এককালীন হার্ডওয়্যার দাম: ${formatBdt(oneTimeHardwareTotalBdt)} (মাসিক কিট ভাড়া: ৳0)`,
          `• মাসিক সাবস্ক্রিপশন: ${formatBdt(monthlyPlanTotalBdt)}/মাস`,
          `• হার্ডওয়্যার + প্রথম মাসের প্ল্যানসহ মোট: ${formatBdt(firstMonthPayableBdt)}`,
        ]),
    ...(params.customerName ? [`• নাম: ${params.customerName}`] : []),
    ...(params.customerPhone ? [`• মোবাইল: ${params.customerPhone}`] : []),
    ...(params.deliveryAddress ? [`• ঠিকানা: ${params.deliveryAddress}`] : []),
    `• পেমেন্ট স্ট্যাটাস: পেমেন্ট যাচাই বাকি (Pending Verification — Not Paid/Confirmed)`,
  ];

  const whatsappHandoffUrl = `${kb.brand.whatsappUrl}?text=${encodeURIComponent(waLines.join('\n'))}`;

  return {
    productId: isRental ? 'starlink-rental-kit' : kit.id,
    productNameBn,
    productNameEn,
    quantity: qty,
    isRental,
    planId: plan.id,
    planNameBn: plan.nameBn,
    planNameEn: plan.nameEn,
    oneTimeHardwareTotalBdt,
    rentalActivationTotalBdt,
    monthlyKitRentTotalBdt,
    monthlyPlanTotalBdt,
    firstMonthPayableBdt,
    recurringMonthlyBdt,
    paymentStatusLabelBn: 'পেমেন্ট যাচাই বাকি (Paid বা Confirmed নয়)',
    paymentStatusLabelEn:
      'Pending Payment Verification (Not Paid or Confirmed)',
    whatsappHandoffUrl,
    ...(params.createdOrderId ? { createdOrderId: params.createdOrderId } : {}),
  };
}

/**
 * Classifies whether a customer message requires automatic Support Ticket creation
 * & WhatsApp escalation under Section 3 & Section 4.
 */
export function evaluateTicketEscalationNeed(params: {
  message: string;
  forceEscalate?: boolean;
  explicitCategory?: DSLinkSupportIssueCategory;
}): {
  shouldEscalate: boolean;
  issueCategory: DSLinkSupportIssueCategory;
  productOrService: string;
  extractedOrderId: string;
  extractedErrorMessages: string;
  troubleshootingSummaryBn: string;
  troubleshootingSummaryEn: string;
} {
  const raw = String(params.message || '').trim();
  const lower = raw.toLowerCase();

  const orderIdMatch = raw.match(/\b(DSL-[A-Z0-9-]+|ORD-[A-Z0-9-]+|INV-[A-Z0-9-]+|REQ-[A-Z0-9-]+)\b/i);
  const extractedOrderId = orderIdMatch ? orderIdMatch[1].toUpperCase() : '';

  let productOrService = 'Starlink Kit / DSLink Service';
  if (lower.includes('mini')) productOrService = 'Starlink Mini';
  else if (lower.includes('rental') || lower.includes('রেন্টাল') || lower.includes('ভাড়া'))
    productOrService = 'Starlink Rental Kit';
  else if (lower.includes('special roam') || lower.includes('long-term'))
    productOrService = 'Starlink International Variant + Special Long-Term Roam';
  else if (lower.includes('standard 4x') || lower.includes('4x'))
    productOrService = 'Starlink Standard 4X';

  // Detect specific escalation triggers per Section 3:
  const isPaymentDispute =
    /(payment dispute|paid but|deducted|টাকা কেটে নিয়েছে|পেমেন্ট করেছি কিন্তু|ট্রানজেকশন|trxid|ভুল পেমেন্ট|double charged|refund dispute|রিফান্ড সমস্যা|পেমেন্ট ভেরিফাই হয়নি)/i.test(
      lower,
    );

  const isHardwareReplacement =
    /(hardware replacement|replace|damaged|broken|burnt|defective|ডিভাইস নষ্ট|কিট নষ্ট|রাউটার কাজ করছে না|কেবল কাটা|পাওয়ার আসছে না|ওয়ারেন্টি ক্লেইম|রিপ্লেসমেন্ট চাই|হার্ডওয়্যার নষ্ট)/i.test(
      lower,
    );

  const isUnresolvedTechnicalIssue =
    /(still not working|not connecting|offline after reboot|red light|bootloop|obstruction error|restricted account|disabled account|বারবার ডিসকানেক্ট|ইন্টারনেট চলছে না|কানেক্ট হচ্ছে না|রিস্টার্ট দিয়েও কাজ হচ্ছে না|রেড লাইট|অ্যাকাউন্ট লক|সমাধান হয়নি|কাজ করছে না)/i.test(
      lower,
    );

  const isExplicitHumanOrUnauthorizedOp =
    Boolean(params.forceEscalate) ||
    /(human agent|talk to human|support agent|live agent|escalate|create ticket|open ticket|হিউম্যান এজেন্ট|মানুষের সাথে কথা|সাপোর্ট এজেন্ট|টিকিট খুলুন|টিকিট তৈরি|অ্যাকাউন্ট ডিলিট|ক্যানসেল অর্ডার|cancel my confirmed order)/i.test(
      lower,
    );

  const shouldEscalate =
    isPaymentDispute ||
    isHardwareReplacement ||
    isUnresolvedTechnicalIssue ||
    isExplicitHumanOrUnauthorizedOp;

  let issueCategory: DSLinkSupportIssueCategory =
    params.explicitCategory || 'Human Assistance Request';
  let troubleshootingSummaryBn =
    'AI সহকারী প্রাথমিক তথ্য ও নলেজ বেস যাচাই করেছে, কিন্তু বিষয়টির জন্য হিউম্যান সাপোর্ট এজেন্টের ম্যানুয়াল যাচাই ও অনুমোদন প্রয়োজন।';
  let troubleshootingSummaryEn =
    'AI troubleshooting and knowledge base checks completed, but the issue remains unresolved and requires human support verification.';

  if (isPaymentDispute) {
    issueCategory = 'Payment Dispute & Verification';
    troubleshootingSummaryBn =
      'AI সহকারী পেমেন্ট রেকর্ড ও ইনভয়েস রেফারেন্স পরীক্ষা করেছে। পেমেন্ট ডিসপিউট বা ট্রানজেকশন যাচাইয়ের জন্য ফিন্যান্স ও হিউম্যান সাপোর্ট টিমের ম্যানুয়াল ভেরিফিকেশন প্রয়োজন।';
    troubleshootingSummaryEn =
      'AI checked payment and invoice records; manual financial verification by a human support agent is required.';
  } else if (isHardwareReplacement) {
    issueCategory = 'Hardware Replacement & Warranty';
    troubleshootingSummaryBn =
      'AI সহকারী প্রাথমিক হার্ডওয়্যার ডায়াগনস্টিক (পাওয়ার সাপ্লাই, কেবল কানেকশন ও ওয়ারেন্টি শর্ত) সম্পন্ন করেছে। হার্ডওয়্যার রিপ্লেসমেন্ট অনুমোদনের জন্য ইঞ্জিনিয়ারিং টিমের ম্যানুয়াল রিভিউ প্রয়োজন।';
    troubleshootingSummaryEn =
      'AI completed initial hardware diagnostics (power, cable latch, and warranty checks). Manual approval is required for hardware replacement.';
  } else if (isUnresolvedTechnicalIssue) {
    issueCategory = 'Technical Troubleshooting';
    troubleshootingSummaryBn =
      'AI সহকারী প্রাথমিক ট্রাবলশুটিং (রাউটার রিবুট, কেবল ল্যাচ, Starlink App স্ট্যাটাস ও কভারেজ) যাচাই করেছে, কিন্তু সংযোগ সমস্যাটি এখনো অমীমাংসিত রয়েছে।';
    troubleshootingSummaryEn =
      'AI troubleshooting completed (router reboot, cable latch, and Starlink App telemetry checks), but the connectivity issue remains unresolved.';
  }

  const errorMatch = raw.match(
    /(offline|red light|no signal|disconnected|restricted|error\s*[a-z0-9_-]*|কানেক্ট হচ্ছে না|চলছে না|নষ্ট)/i,
  );
  const extractedErrorMessages = errorMatch
    ? sanitizeForSupportMessage(errorMatch[0])
    : 'Unresolved customer issue requiring manual review';

  return {
    shouldEscalate,
    issueCategory,
    productOrService,
    extractedOrderId,
    extractedErrorMessages,
    troubleshootingSummaryBn,
    troubleshootingSummaryEn,
  };
}

export function buildDeterministicKnowledgeBaseAnswer(
  kb: DSLinkKnowledgeBaseRecord,
  userMessage: string,
  language: 'bn' | 'en',
  explicitOrderRequest?: {
    productId?: string;
    quantity?: number;
    planId?: string;
    customerName?: string;
    customerPhone?: string;
    deliveryAddress?: string;
  },
): {
  reply: string;
  clarifyingQuestionAsked: boolean;
  matchedSpecificIntent?: boolean;
  orderSummary?: DSLinkAIChatOrderSummary;
} {
  const lower = String(userMessage || '').toLowerCase();
  const litePlan = kb.plans.find((p) => p.id === 'residential-lite')!;
  const resPlan = kb.plans.find((p) => p.id === 'residential')!;
  const roam50Plan = kb.plans.find((p) => p.id === 'roam-50gb')!;
  const stdRoamPlan = kb.plans.find((p) => p.id === 'roam-unlimited-standard')!;
  const specialRoamPlan = kb.plans.find((p) => p.id === 'dslink-special-roam')!;

  const miniBdKit =
    kb.kits.find((k) => k.id === 'starlink-mini-bd-residential') || {
      id: 'starlink-mini-bd-residential',
      nameBn: 'Starlink Mini (Bangladesh Variant)',
      nameEn: 'Starlink Mini (Bangladesh Variant)',
      oneTimePriceBdt: 15000,
    };
  const miniIntlKit = kb.kits.find((k) => k.id === 'starlink-mini-kit')!;
  const std4xBdKit = kb.kits.find(
    (k) => k.id === 'starlink-standard-4x-bd-residential',
  )!;
  const std4xIntlKit = kb.kits.find((k) => k.id === 'starlink-standard-4x')!;

  const rentalQuotes = calculateRentalQuotes(kb.rental, kb.plans);
  const liteRental = rentalQuotes.find((r) => r.planId === 'residential-lite')!;
  const resRental = rentalQuotes.find((r) => r.planId === 'residential')!;

  const isOutdatedPriceOrAdQuery =
    /(12500|12,500|১২৫০০|১২,৫০০|old ad|older ad|পুরনো বিজ্ঞাপন|আগের বিজ্ঞাপন|আগের দাম|কম দামে দেখেছিলাম)/i.test(
      lower,
    );

  const isRentalIntent =
    /(rental|rent|রেন্টাল|ভাড়া|ভারা|vara|bhara|প্রথম মাসে|first month|পরের মাসে)/i.test(
      lower,
    );

  const isSpecialOrRoamIntent =
    /(roam|রোম|রোমিং|special roam|স্পেশাল রোম|long-term|long term|বিদেশে|bidesh|bideshe|abroad|foreign|international|সমুদ্রে|জাহাজে|ocean|maritime|ship|vessel|ভ্রমণ|travel|travelling)/i.test(
      lower,
    );

  const isRentalForRoamConflict = isRentalIntent && isSpecialOrRoamIntent;

  const isRecommendationIntent =
    /(recommend|কোনটা নিব|কোন কিট নিব|কোন কিট ভালো|কোনটা ভালো|কোনটি নেব|সুপারিশ|suggest|which kit|which one|konta nibo|kon kit)/i.test(
      lower,
    );

  const isOrderIntent =
    Boolean(explicitOrderRequest?.productId) ||
    (!isRecommendationIntent &&
      /(order|অর্ডার|কিনতে চাই|নিতে চাই|কিনব|নিব|kinbo|nibo|korbo|buy|purchase|book|ready to order)/i.test(
        lower,
      ));

  const isOlderKitIntent =
    /(আগে থেকেই|পুরনো কিট|আগের কিট|already have|existing kit|old kit|older kit|ache|আছে.*special roam|special roam.*আছে)/i.test(
      lower,
    );

  const isDeliveryInstallIntent =
    /(delivery|ডেলিভারি|কতদিন|kodin|kotodin|shipping|শিপিং|installation|ইনস্টলেশন|ইঞ্জিনিয়ার|সেটআপ|setup)/i.test(
      lower,
    );

  const isWarrantyOrTopUpOrResellerIntent =
    /(warranty|ওয়ারেন্টি|lifetime support|লাইফটাইম|top-up|topup|টপ-আপ|রিনিউ|renew|reseller|retailer|রিসেলার|রিটেইলার|payment|পেমেন্ট|bkash|bangla qr|cod)/i.test(
      lower,
    );

  const isFirstStepTroubleshootingIntent =
    /(slow speed|স্পিড কম|কিভাবে সেটআপ|how to setup|app setup|router setup|wifi password|ওয়াইফাই পাসওয়ার্ড|troubleshoot)/i.test(
      lower,
    );

  const trimmedClean = lower.replace(/[?!.,।]/g, '').trim();
  const isPureGreetingIntent =
    /^(hello|hi|hey|good morning|good afternoon|good evening|assalamu alaikum|salam|slm|hlw|আসসালামু আলাইকুম|সালাম|হ্যালো|হাই|কেমন আছেন|কি অবস্থা|ভাই|হেল্প|help)(\s+(ভাই|াপু|dslink|support|সিাপোর্ট|ভাইয়া))?$/i.test(
      trimmedClean,
    );

  const isSpecificMiniPriceQuery =
    !isOrderIntent &&
    !isRentalIntent &&
    /(?:\bmini\b|মিনি)/i.test(lower) &&
    /(দাম|কত|price|cost|koto|dam|daam|কেমন|ভ্যারিয়েন্ট|variant)/i.test(lower);

  const isSpecificStandard4xPriceQuery =
    !isOrderIntent &&
    !isRentalIntent &&
    /(standard\s*4x|4x|স্ট্যান্ডার্ড)/i.test(lower) &&
    /(দাম|কত|price|cost|koto|dam|daam|international|ইন্টারন্যাশনাল|ভ্যারিয়েন্ট|variant)/i.test(
      lower,
    );

  // 0A. Natural Greeting Response
  if (isPureGreetingIntent) {
    if (language === 'bn') {
      const isSalam = /(আসসালামু|সালাম|assalamu|salam|slm)/i.test(trimmedClean);
      const reply = [
        `${isSalam ? 'ওয়ালাইকুম আসসালাম!' : 'হ্যালো!'} আমি **DEVSPARK LINK (DSLink)**-এর AI সাপোর্ট সহকারী।`,
        ``,
        `আমি আপনাকে নিচের বিষয়গুলোতে তাৎক্ষণিক সাহায্য করতে পারি:`,
        `• **Starlink কিটের বর্তমান দাম:** Starlink Mini ও Standard 4X (Bangladesh ও International Variant)`,
        `• **মাসিক প্ল্যান ও রোমিং:** Residential Lite, Residential, Normal Roam ও Special Long-Term Roam`,
        `• **রেন্টাল প্যাকেজ:** বাংলাদেশে ফিক্সড লোকেশনে ভাড়ায় Starlink কিট`,
        `• **অর্ডার, পেমেন্ট ও টেকনিক্যাল সাপোর্ট:** অর্ডার ট্র্যাকিং, ইনভয়েস যাচাই ও সংযোগ সমস্যার সমাধান`,
        ``,
        `আজ আপনাকে কীভাবে সাহায্য করতে পারি?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const isSalam = /(assalamu|salam|slm)/i.test(trimmedClean);
      const reply = [
        `${isSalam ? 'Wa Alaikum Assalam!' : 'Hello!'} I am **DEVSPARK LINK (DSLink)**'s AI Support Assistant.`,
        ``,
        `I can help you right here in the chat with:`,
        `• **Official Starlink Hardware Pricing:** Starlink Mini & Standard 4X (Bangladesh & International Variants)`,
        `• **Monthly Plans & Roaming:** Residential Lite, Residential, Normal Roam Unlimited & Special Long-Term Roam`,
        `• **Rental Packages:** Fixed-location Starlink rental inside Bangladesh`,
        `• **Order, Payment & Technical Support:** Live order lookup, invoice check, and troubleshooting`,
        ``,
        `How can I assist you today?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 0B. Focused Starlink Mini Price Response
  if (isSpecificMiniPriceQuery) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। ২ ডিসেম্বর ২০২৬-এর আপডেট অনুযায়ী **Starlink Mini**-এর দুটি অফিসিয়াল ভ্যারিয়েন্টের এককালীন হার্ডওয়্যার দাম নিচে দেওয়া হলো (মাসিক সাবস্ক্রিপশন আলাদা):`,
        ``,
        `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}** (এককালীন হার্ডওয়্যার দাম — বাংলাদেশের ভেতরে বাসা/অফিস বা অভ্যন্তরীণ ভ্রমণের জন্য উপযুক্ত)`,
        `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}** (এককালীন হার্ডওয়্যার দাম — আন্তর্জাতিক ভ্রমণ, সমুদ্রযাত্রা ও গ্লোবাল রোমিংয়ের জন্য উপযুক্ত)`,
        ``,
        `**প্রযোজ্য মাসিক সাবস্ক্রিপশন প্ল্যান (হার্ডওয়্যার দাম আলাদা):**`,
        `• **${litePlan.nameBn}:** **${formatBdt(litePlan.monthlyPriceBdt)}/মাস** (বাংলাদেশে ফিক্সড লোকেশনে)`,
        `• **${resPlan.nameBn}:** **${formatBdt(resPlan.monthlyPriceBdt)}/মাস** (বাংলাদেশে ফিক্সড লোকেশনে)`,
        `• **Normal Roam Unlimited:** **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস** (স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ বা বাংলাদেশের ভেতরে ভ্রমণ)`,
        `• **Special Long-Term Roam Unlimited:** **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস** (দীর্ঘমেয়াদি আন্তর্জাতিক রোমিং — এর জন্য Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** প্রয়োজন)`,
        ``,
        `আপনার জন্য সঠিক ভ্যারিয়েন্টটি সুপারিশ করার জন্য জানাবেন কি আপনি **Starlink Mini কোথায় এবং কীভাবে ব্যবহার করতে চাচ্ছেন** (বাংলাদেশের ভেতরে নাকি আন্তর্জাতিক ভ্রমণে)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Effective 2 December 2026, here are the official one-time hardware prices for **Starlink Mini** (monthly subscription billed separately):`,
        ``,
        `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}** (One-time hardware price — ideal for fixed use or travel inside Bangladesh)`,
        `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}** (One-time hardware price — ideal for international travel and global roaming, includes special lifetime support on new International Travel Kits)`,
        ``,
        `**Eligible Monthly Subscription Plans (Separate from Hardware):**`,
        `• **${litePlan.nameEn}:** **${formatBdt(litePlan.monthlyPriceBdt)}/month** (Fixed location in Bangladesh)`,
        `• **${resPlan.nameEn}:** **${formatBdt(resPlan.monthlyPriceBdt)}/month** (Fixed location in Bangladesh)`,
        `• **Normal Roam Unlimited:** **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month** (Short-term international travel or domestic BD travel)`,
        `• **Special Long-Term Roam Unlimited:** **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month** (Continuous long-term international roaming — requires Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}**)`,
        ``,
        `To recommend the right variant, **where and how do you intend to use Starlink Mini** (inside Bangladesh or for international travel)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 0C. Focused Starlink Standard 4X (Bangladesh & International) Price Response
  if (isSpecificStandard4xPriceQuery) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। ২ ডিসেম্বর ২০২৬-এর আপডেট অনুযায়ী **Starlink Standard 4X**-এর অফিসিয়াল এককালীন হার্ডওয়্যার দাম নিচে দেওয়া হলো (মাসিক সাবস্ক্রিপশন আলাদা):`,
        ``,
        `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}** (এককালীন হার্ডওয়্যার দাম — আন্তর্জাতিক ভ্রমণ, সমুদ্রযাত্রা, Normal Roam **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস** এবং Special Long-Term Roam **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস**-এর জন্য উপযুক্ত; নতুন International কিটে বিশেষ লাইফটাইম সাপোর্ট উপলব্ধ)`,
        `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}** (এককালীন হার্ডওয়্যার দাম — বাংলাদেশের ভেতরে বাসা, অফিস বা অভ্যন্তরীণ ব্যবহারের জন্য; Residential Lite **${formatBdt(litePlan.monthlyPriceBdt)}/মাস** বা Residential **${formatBdt(resPlan.monthlyPriceBdt)}/মাস**)`,
        ``,
        `*(বি.দ্র.: পুরনো বিজ্ঞাপনের মূল্য বর্তমানে সম্পূর্ণ অকার্যকর ও বাতিল। কেনা কিটে কোনো মাসিক হার্ডওয়্যার ভাড়া নেই।)*`,
        ``,
        `আপনি কি **Standard 4X** বাংলাদেশের ভেতরে স্থায়ীভাবে ব্যবহার করবেন নাকি আন্তর্জাতিক রোমিংয়ের জন্য নিতে চাচ্ছেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Effective 2 December 2026, here are the official one-time hardware prices for **Starlink Standard 4X** (monthly subscription billed separately):`,
        ``,
        `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}** (One-time hardware price — eligible for international travel, Normal Roam Unlimited **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month**, and Special Long-Term Roam Unlimited **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month**; includes special lifetime support on new International Travel Kits)`,
        `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}** (One-time hardware price — primarily for use inside Bangladesh with Residential Lite **${formatBdt(litePlan.monthlyPriceBdt)}/month** or Residential **${formatBdt(resPlan.monthlyPriceBdt)}/month**)`,
        ``,
        `*(Note: Any older promotional advertisement price is outdated and invalid. Purchased hardware has ৳0 monthly hardware rent.)*`,
        ``,
        `Where and how do you intend to use **Starlink Standard 4X** (inside Bangladesh or for international travel)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 0. Strict Price Correction Guard
  if (isOutdatedPriceOrAdQuery) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। পুরনো বিজ্ঞাপনের মূল্য বর্তমানে সম্পূর্ণ অকার্যকর ও বাতিল (২ ডিসেম্বর ২০২৬-এর আপডেট অনুযায়ী বর্তমান মূল্যই একমাত্র প্রযোজ্য)।`,
        ``,
        `**বর্তমান অফিসিয়াল এককালীন হার্ডওয়্যার মূল্য (মাসিক সাবস্ক্রিপশন আলাদা):**`,
        `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}**`,
        `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
        `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}**`,
        `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        ``,
        `**রেন্টাল কিট (শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশনে):**`,
        `• এককালীন অ্যাক্টিভেশন ফি **${formatBdt(kb.rental.activationFeeBdt)}** + মাসিক হার্ডওয়্যার ভাড়া **${formatBdt(kb.rental.monthlyKitRentBdt)}/মাস** + মাসিক প্ল্যান (Residential Lite **${formatBdt(litePlan.monthlyPriceBdt)}/মাস** অথবা Residential **${formatBdt(resPlan.monthlyPriceBdt)}/মাস**)।`,
        ``,
        `সঠিক কিট ও প্ল্যান সুপারিশ করার জন্য জানাবেন কি আপনি Starlink কোথায় এবং কীভাবে ব্যবহার করতে চাচ্ছেন (বাসা/অফিসে, বাংলাদেশের ভেতরে ভ্রমণে, নাকি আন্তর্জাতিক ভ্রমণে)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Any promotional pricing from older advertisements is outdated and invalid (superseded by our 2 December 2026 Master Update).`,
        ``,
        `**Current Official One-Time Hardware Prices (Monthly Subscription Separate):**`,
        `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}**`,
        `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
        `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}**`,
        `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        ``,
        `**Rental Kit (Fixed Location Inside Bangladesh Only):**`,
        `• Initial activation fee **${formatBdt(kb.rental.activationFeeBdt)}** + monthly hardware rental **${formatBdt(kb.rental.monthlyKitRentBdt)}/month** + monthly plan (Residential Lite **${formatBdt(litePlan.monthlyPriceBdt)}/month** or Residential **${formatBdt(resPlan.monthlyPriceBdt)}/month**).`,
        ``,
        `To recommend the exact right kit, where and how do you intend to use Starlink (fixed home/office, travelling inside Bangladesh, or international travel)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 1. Rental + Roam conflict guard
  if (isRentalForRoamConflict) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। **রোমিং বা ভ্রমণের জন্য Rental Kit প্রযোজ্য নয় এবং আমরা রোমিংয়ের জন্য কখনোই রেন্টাল কিট সুপারিশ করি না।**`,
        ``,
        `**Rental Kit-এর কঠোর সীমাবদ্ধতা:**`,
        `• রেন্টাল কিট শুধুমাত্র বাংলাদেশের ভেতরে নির্দিষ্ট ফিক্সড লোকেশনে (Residential Lite ${formatBdt(litePlan.monthlyPriceBdt)}/মাস বা Residential ${formatBdt(resPlan.monthlyPriceBdt)}/মাস) ব্যবহারযোগ্য।`,
        `• রেন্টাল কিটে কোনো Roam সুইচিং নেই, আন্তর্জাতিক রোমিং নেই এবং Local/Global Priority সুইচিং নেই।`,
        ``,
        `**রোমিং ও ভ্রমণের জন্য সঠিক Purchase Kit সুপারিশ:**`,
        `১. **বাংলাদেশের ভেতরে ভ্রমণ:** **Bangladesh Variant** (Standard 4X **${formatBdt(std4xBdKit.oneTimePriceBdt)}** অথবা Mini Bangladesh **${formatBdt(miniBdKit.oneTimePriceBdt)}**) + উপযুক্ত Roam প্ল্যান।`,
        `২. **স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ:** **International Variant** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** অথবা Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) + **Normal Roam Unlimited (${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস)**।`,
        `৩. **দীর্ঘমেয়াদি আন্তর্জাতিক ভ্রমণ (১২ মাস বা কয়েক বছর):** **International Variant** (${formatBdt(miniIntlKit.oneTimePriceBdt)} বা ${formatBdt(std4xIntlKit.oneTimePriceBdt)}) + **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস)**।`,
        ``,
        `আপনি কি বাংলাদেশের ভেতরে ভ্রমণ করবেন নাকি আন্তর্জাতিক ভ্রমণে ব্যবহার করবেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. **Rental Kits cannot be used for roaming, and we never recommend rental hardware to customers who require roaming.**`,
        ``,
        `**Rental Kit Restrictions:**`,
        `• Rental hardware is strictly for fixed-location use inside Bangladesh with Residential Lite (${formatBdt(litePlan.monthlyPriceBdt)}/month) or Residential (${formatBdt(resPlan.monthlyPriceBdt)}/month).`,
        `• No Roam switching option, no international roaming, and no Local/Global Priority switching.`,
        ``,
        `**Recommended Purchase Kits for Roaming:**`,
        `1. **Travelling Inside Bangladesh:** **Bangladesh Variant** (Standard 4X **${formatBdt(std4xBdKit.oneTimePriceBdt)}** or Mini Bangladesh **${formatBdt(miniBdKit.oneTimePriceBdt)}**) with an eligible Roam plan.`,
        `2. **Short-Term International Travel:** **International Variant** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** or Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) with **Normal Roam Unlimited (${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month)**.`,
        `3. **Long-Term International Travel (12 months, several years, or longer):** **International Variant** (${formatBdt(miniIntlKit.oneTimePriceBdt)} or ${formatBdt(std4xIntlKit.oneTimePriceBdt)}) with **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month)**.`,
        ``,
        `Will you be travelling inside Bangladesh or internationally (short-term vs. long-term)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 2. First-line AI Technical Troubleshooting (AI-First Policy)
  if (isFirstStepTroubleshootingIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার Starlink সংযোগ বা সেটআপ সমস্যার প্রাথমিক সমাধানের জন্য নিচের ধাপগুলো পরীক্ষা করুন:`,
        ``,
        `১. **আকাশের ক্লিয়ার ভিউ (Obstructions):** Starlink App-এর *Obstructions* টুল দিয়ে দেখুন অ্যান্টেনার উপরে গাছ, ছাদ বা দেয়ালের কোনো বাধা আছে কি না (১১০° উন্মুক্ত আকাশ প্রয়োজন)।`,
        `২. **কেবল ও পাওয়ার ল্যাচ:** অ্যান্টেনা ও Gen 3 / Mini রাউটারের নিচের কেবলটি পুরোপুরি লক হয়েছে কি না দেখুন এবং পাওয়ার সাপ্লাই খুলে ৩০ সেকেন্ড পর আবার লাগান (Power Cycle)।`,
        `৩. **Starlink App স্ট্যাটাস:** অ্যাপে *Online*, *Searching*, নাকি *Disconnected* দেখাচ্ছে তা লক্ষ্য করুন।`,
        ``,
        `এই ধাপগুলো করার পরও যদি সমস্যাটি সমাধান না হয় বা লাল বাতি (Red Light / Offline) জ্বলে থাকে, তবে আমাকে লিখুন **"সমাধান হয়নি / কাজ করছে না"**—আমি সাথে সাথে আপনার জন্য একটি সাপোর্ট টিকিট তৈরি করে আমাদের হিউম্যান ইঞ্জিনিয়ারের সাথে WhatsApp-এ সংযুক্ত করে দেব।`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Please check these first-line troubleshooting steps for your Starlink kit:`,
        ``,
        `1. **Clear Sky View (Obstructions):** Open the Starlink App → *Obstructions* to verify there are no trees, walls, or pillars blocking the dish's 110° field of view.`,
        `2. **Cable Latch & Power Cycle:** Ensure the shielded cable is firmly seated at both the antenna and router ports, then unplug power for 30 seconds and reconnect.`,
        `3. **Starlink App Telemetry:** Check whether the app reports *Online*, *Searching*, *Booting*, or *Disconnected*.`,
        ``,
        `If your kit is still not connecting after these steps, reply **"still not working"** and I will automatically generate a Support Ticket and connect you directly to a human engineer on WhatsApp.`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 3. Ready to Order -> Order Summary & WhatsApp Handoff
  if (isOrderIntent) {
    let inferredProductId = explicitOrderRequest?.productId;
    if (!inferredProductId) {
      if (isRentalIntent && !isSpecialOrRoamIntent) {
        inferredProductId = 'starlink-rental-kit';
      } else if (
        lower.includes('mini') &&
        (lower.includes('bd') ||
          lower.includes('bangladesh') ||
          lower.includes('বাংলাদেশ'))
      ) {
        inferredProductId = 'starlink-mini-bd-residential';
      } else if (lower.includes('mini')) {
        inferredProductId = 'starlink-mini-kit';
      } else if (
        lower.includes('global') ||
        lower.includes('international') ||
        isSpecialOrRoamIntent
      ) {
        inferredProductId = 'starlink-standard-4x';
      } else {
        inferredProductId = 'starlink-standard-4x-bd-residential';
      }
    }

    let inferredPlanId = explicitOrderRequest?.planId;
    if (!inferredPlanId) {
      if (
        lower.includes('special') ||
        lower.includes('স্পেশাল') ||
        lower.includes('long-term') ||
        lower.includes('long term')
      ) {
        inferredPlanId = 'dslink-special-roam';
      } else if (lower.includes('roam 50') || lower.includes('50gb')) {
        inferredPlanId = 'roam-50gb';
      } else if (lower.includes('roam') || lower.includes('রোম')) {
        inferredPlanId = 'roam-unlimited-standard';
      } else if (lower.includes('residential') && !lower.includes('lite')) {
        inferredPlanId = 'residential';
      } else {
        inferredPlanId = 'residential-lite';
      }
    }

    const summary = buildOrderSummaryAndWhatsAppHandoff(kb, {
      productId: inferredProductId,
      quantity: explicitOrderRequest?.quantity || 1,
      planId: inferredPlanId,
      customerName: explicitOrderRequest?.customerName,
      customerPhone: explicitOrderRequest?.customerPhone,
      deliveryAddress: explicitOrderRequest?.deliveryAddress,
      language,
    });

    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনি অর্ডার করতে প্রস্তুত হলে নিচে আপনার অর্ডারের সংক্ষিপ্ত হিসাব (Order Summary) দেওয়া হলো (হার্ডওয়্যার দাম, রেন্টাল ফি ও মাসিক সাবস্ক্রিপশন আলাদা):`,
        ``,
        `• **পণ্য/প্যাকেজ:** ${summary.productNameBn}`,
        `• **সংখ্যা:** ${summary.quantity}টি`,
        `• **নির্বাচিত মাসিক প্ল্যান:** ${summary.planNameBn} (${formatBdt(summary.monthlyPlanTotalBdt)}/মাস)`,
        ...(summary.isRental
          ? [
              `• **প্রাথমিক রেন্টাল অ্যাক্টিভেশন ফি:** ${formatBdt(summary.rentalActivationTotalBdt)}`,
              `• **মাসিক হার্ডওয়্যার ভাড়া:** ${formatBdt(summary.monthlyKitRentTotalBdt)}/মাস`,
              `• **প্রথম মাসে মোট দেয়:** **${formatBdt(summary.firstMonthPayableBdt)}**`,
              `• **পরবর্তী মাসগুলোতে মাসিক মোট:** **${formatBdt(summary.recurringMonthlyBdt)}/মাস**`,
              `• **রেন্টাল শর্ত:** শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশন (কোনো Roam বা Priority সুইচিং নেই)`,
            ]
          : [
              `• **এককালীন হার্ডওয়্যারের দাম:** **${formatBdt(summary.oneTimeHardwareTotalBdt)}** (কেনা কিটে কোনো মাসিক কিট ভাড়া নেই: ৳0)`,
              `• **মাসিক সাবস্ক্রিপশন বিল:** **${formatBdt(summary.monthlyPlanTotalBdt)}/মাস**`,
              `• **হার্ডওয়্যার + প্রথম মাসের প্ল্যানসহ মোট:** **${formatBdt(summary.firstMonthPayableBdt)}**`,
            ]),
        `• **অর্ডার স্ট্যাটাস:** ${summary.paymentStatusLabelBn}`,
        ``,
        `আপনি চাইলে সরাসরি ওয়েবসাইটের কার্টে যোগ করে চেকআউট করতে পারেন অথবা নিচের বাটনে ক্লিক করে আমাদের WhatsApp সেলস টিমে (${kb.brand.whatsappNumber}) অর্ডারটি পাঠাতে পারেন।`,
      ].join('\n');

      return {
        reply: scrubOutdatedPriceMentions(reply),
        clarifyingQuestionAsked: true,
        orderSummary: summary,
      };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here is your Order Summary with hardware prices, rental fees, and monthly subscriptions clearly separated:`,
        ``,
        `• **Product / Package:** ${summary.productNameEn}`,
        `• **Quantity:** ${summary.quantity}`,
        `• **Selected Monthly Plan:** ${summary.planNameEn} (${formatBdt(summary.monthlyPlanTotalBdt)}/month)`,
        ...(summary.isRental
          ? [
              `• **Initial Rental Activation Fee:** ${formatBdt(summary.rentalActivationTotalBdt)}`,
              `• **Monthly Hardware Rental Fee:** ${formatBdt(summary.monthlyKitRentTotalBdt)}/month`,
              `• **First-Month Total Payable:** **${formatBdt(summary.firstMonthPayableBdt)}**`,
              `• **Subsequent Months Total:** **${formatBdt(summary.recurringMonthlyBdt)}/month**`,
              `• **Rental Condition:** Fixed location inside Bangladesh only (no Roam or Priority switching)`,
            ]
          : [
              `• **One-Time Hardware Price:** **${formatBdt(summary.oneTimeHardwareTotalBdt)}** (Monthly hardware rent: ৳0)`,
              `• **Monthly Subscription Fee:** **${formatBdt(summary.monthlyPlanTotalBdt)}/month**`,
              `• **Combined Hardware + 1st Month Plan:** **${formatBdt(summary.firstMonthPayableBdt)}**`,
            ]),
        `• **Order Status:** ${summary.paymentStatusLabelEn}`,
        ``,
        `You can add this directly to your website cart or click below to proceed to our Order WhatsApp (${kb.brand.whatsappNumber}).`,
      ].join('\n');

      return {
        reply: scrubOutdatedPriceMentions(reply),
        clarifyingQuestionAsked: true,
        orderSummary: summary,
      };
    }
  }

  // 4. Rental quote & strict restrictions
  if (isRentalIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। **Rental Kit**-এ প্রাথমিক অ্যাক্টিভেশন ফি, মাসিক হার্ডওয়্যার ভাড়া এবং মাসিক সাবস্ক্রিপশন আলাদাভাবে হিসাব হয়:`,
        ``,
        `• **প্রাথমিক রেন্টাল অ্যাক্টিভেশন ফি:** **${formatBdt(kb.rental.activationFeeBdt)}** (এককালীন)`,
        `• **মাসিক হার্ডওয়্যার ভাড়া:** **${formatBdt(kb.rental.monthlyKitRentBdt)}/মাস**`,
        ``,
        `**উপলব্ধ সাবস্ক্রিপশন প্ল্যান ও মোট খরচ:**`,
        `১. **${liteRental.planNameBn} (${formatBdt(liteRental.monthlyPlanBdt)}/মাস) সহ:**`,
        `   - প্রথম মাসে মোট: ${formatBdt(liteRental.activationFeeBdt)} + ${formatBdt(liteRental.monthlyKitRentBdt)} + ${formatBdt(liteRental.monthlyPlanBdt)} = **${formatBdt(liteRental.firstMonthTotalBdt)}**`,
        `   - পরবর্তী মাসগুলোতে প্রতি মাসে: ${formatBdt(liteRental.monthlyKitRentBdt)} + ${formatBdt(liteRental.monthlyPlanBdt)} = **${formatBdt(liteRental.monthlyRecurringTotalBdt)}/মাস**`,
        `২. **${resRental.planNameBn} (${formatBdt(resRental.monthlyPlanBdt)}/মাস) সহ:**`,
        `   - প্রথম মাসে মোট: ${formatBdt(resRental.activationFeeBdt)} + ${formatBdt(resRental.monthlyKitRentBdt)} + ${formatBdt(resRental.monthlyPlanBdt)} = **${formatBdt(resRental.firstMonthTotalBdt)}**`,
        `   - পরবর্তী মাসগুলোতে প্রতি মাসে: ${formatBdt(resRental.monthlyKitRentBdt)} + ${formatBdt(resRental.monthlyPlanBdt)} = **${formatBdt(resRental.monthlyRecurringTotalBdt)}/মাস**`,
        ``,
        `**রেন্টাল কিটের বাধ্যতামূলক শর্ত ও সীমাবদ্ধতা:**`,
        `• শুধুমাত্র **Residential** এবং **Residential Lite** প্ল্যান উপলব্ধ।`,
        `• কোনো **Roam সুইচিং অপশন নেই** এবং কোনো **আন্তর্জাতিক রোমিং নেই**।`,
        `• কোনো **Local Priority বা Global Priority সুইচিং নেই**।`,
        `• শুধুমাত্র **বাংলাদেশের ভেতরে ফিক্সড লোকেশনে (বাসা বা অফিসে)** ব্যবহারযোগ্য। রোমিং প্রয়োজন হলে রেন্টাল কিট নেওয়া যাবে না।`,
        ``,
        `আপনি কি বাংলাদেশের ভেতরে নির্দিষ্ট বাসা বা অফিসে ফিক্সড ব্যবহারের জন্য এটি নিতে চাচ্ছেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. For the **Rental Kit**, the initial activation fee, monthly hardware rental fee, and monthly subscription plan are separated as follows:`,
        ``,
        `• **Initial Rental Activation Fee:** **${formatBdt(kb.rental.activationFeeBdt)}** (one-time)`,
        `• **Monthly Hardware Rental Fee:** **${formatBdt(kb.rental.monthlyKitRentBdt)}/month**`,
        ``,
        `**Available Subscription Plans & Totals:**`,
        `1. **With ${liteRental.planNameEn} (${formatBdt(liteRental.monthlyPlanBdt)}/month):**`,
        `   - First Month Total: ${formatBdt(liteRental.activationFeeBdt)} + ${formatBdt(liteRental.monthlyKitRentBdt)} + ${formatBdt(liteRental.monthlyPlanBdt)} = **${formatBdt(liteRental.firstMonthTotalBdt)}**`,
        `   - Subsequent Months: ${formatBdt(liteRental.monthlyKitRentBdt)} + ${formatBdt(liteRental.monthlyPlanBdt)} = **${formatBdt(liteRental.monthlyRecurringTotalBdt)}/month**`,
        `2. **With ${resRental.planNameEn} (${formatBdt(resRental.monthlyPlanBdt)}/month):**`,
        `   - First Month Total: ${formatBdt(resRental.activationFeeBdt)} + ${formatBdt(resRental.monthlyKitRentBdt)} + ${formatBdt(resRental.monthlyPlanBdt)} = **${formatBdt(resRental.firstMonthTotalBdt)}**`,
        `   - Subsequent Months: ${formatBdt(resRental.monthlyKitRentBdt)} + ${formatBdt(resRental.monthlyPlanBdt)} = **${formatBdt(resRental.monthlyRecurringTotalBdt)}/month**`,
        ``,
        `**Rental Kit Restrictions:**`,
        `• Only **Residential** and **Residential Lite** are available.`,
        `• **No Roam switching option** and **no international roaming**.`,
        `• **No Local Priority or Global Priority switching**.`,
        `• Strictly for **fixed-location use inside Bangladesh**. Never use rental hardware if you require roaming.`,
        ``,
        `Are you planning to use Starlink at a fixed home or office location inside Bangladesh?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 5. Existing / Older Kit + Special Long-Term Roam eligibility
  if (isOlderKitIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস, লঞ্চ: ২ ডিসেম্বর ২০২৬)**-এর জন্য অনুমোদিত হার্ডওয়্যার হলো:`,
        `• **Starlink Mini International — ${formatBdt(miniIntlKit.oneTimePriceBdt)}** অথবা`,
        `• **Starlink Standard 4X International — ${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        ``,
        `**আপনার আগের বা পুরনো কিটের ক্ষেত্রে নিয়ম:**`,
        `• আপনার কিটটি **International Variant** নাকি **Bangladesh Variant**, কিটের মডেল (Mini / Standard 4X), রেজিস্টার্ড দেশ এবং বর্তমান অ্যাকাউন্ট স্ট্যাটাস/Kit ID যাচাই করে DSLink টিম এলিজিবিলিটি নিশ্চিত করে।`,
        `• উল্লেখ্য, **Bangladesh Variant (Standard 4X ${formatBdt(std4xBdKit.oneTimePriceBdt)})** মূলত বাংলাদেশের ভেতরে ব্যবহারের জন্য—আন্তর্জাতিক ব্যবহারে লোকেশন রেস্ট্রিকশন আসতে পারে (Global Priority দিলেও) এবং প্ল্যান পরিবর্তন করলেই হার্ডওয়্যার বা কান্ট্রি রেস্ট্রিকশন উঠে যাবে এমন গ্যারান্টি দেওয়া হয় না।`,
        `• DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে যোগ্য গ্রাহকদের জন্য **বিশেষ লাইফটাইম সাপোর্ট** পাওয়া যায়।`,
        `• অফিশিয়াল ঘোষণা ভিডিও: ${kb.announcement.officialVideoUrl}`,
        ``,
        `আপনার বর্তমান কিটের মডেল ও ভ্যারিয়েন্ট কোনটি এবং আপনি কোন দেশে এটি ব্যবহার করতে চাচ্ছেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month, Launch Date: 2 December 2026)** requires either one of the following hardware kits:`,
        `• **Starlink Mini International — ${formatBdt(miniIntlKit.oneTimePriceBdt)}** or`,
        `• **Starlink Standard 4X International — ${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        ``,
        `**Rules for Existing / Older Kits:**`,
        `• Our team verifies whether your kit is an **International Variant** or **Bangladesh Variant**, along with the kit model, registered country, and account status/Kit ID.`,
        `• Note that **Bangladesh Variant kits (Standard 4X ${formatBdt(std4xBdKit.oneTimePriceBdt)})** are recommended primarily for use inside Bangladesh; international use may trigger location restrictions (even with Global Priority), and changing plans is not guaranteed to remove hardware or country restrictions.`,
        `• Special lifetime support is available to eligible customers purchasing new International Travel Kits from DEVSPARK LINK.`,
        `• Official announcement video: ${kb.announcement.officialVideoUrl}`,
        ``,
        `What is your current kit model/variant, and where do you intend to use it?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 6. Normal Roam Unlimited (৳12,000) vs Special Long-Term Roam Unlimited (৳25,000)
  if (isSpecialOrRoamIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আন্তর্জাতিক ও অভ্যন্তরীণ ভ্রমণের জন্য **Normal Roam Unlimited** এবং **Special Long-Term Roam Unlimited**-এর মধ্যে স্পষ্ট পার্থক্য ও হার্ডওয়্যারের দাম নিচে দেওয়া হলো (এককালীন হার্ডওয়্যার দাম ও মাসিক প্ল্যান আলাদা):`,
        ``,
        `**১. Normal Roam Unlimited — মাসিক সাবস্ক্রিপশন: ${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস**`,
        `• **কার জন্য:** স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ (International Variant কিটে) বা বাংলাদেশের ভেতরে ভ্রমণ (Bangladesh Variant কিটে)।`,
        `• **৩০–৬০ দিনের নিয়ম ও সীমাবদ্ধতা:** DEVSPARK LINK জানাচ্ছে যে সাধারণ আন্তর্জাতিক রোমিংয়ে রেজিস্টার্ড দেশের বাইরে প্রায় **৩০–৬০ দিন** পর লোকেশন রেস্ট্রিকশন আসতে পারে। তখন কিট বাংলাদেশে ফিরিয়ে এনে Starlink সাপোর্টে যোগাযোগ এবং প্রযোজ্য ক্ষেত্রে বাংলাদেশে অন্তত **২৪ ঘণ্টা অনলাইনে** রাখার পরামর্শ দেওয়া হয়। তবে Residential-এ সুইচ করা বা ২৪ ঘণ্টা অনলাইনে রাখলেই রেস্ট্রিকশন উঠে যাবে এমন কোনো গ্যারান্টি নেই। Starlink-এর নীতিমালা অনুযায়ী অ্যাকাউন্ট ও কিট পুনরায় উপযুক্ত হলে আন্তর্জাতিক ভ্রমণ আবার শুরু করা যাবে।`,
        ``,
        `**২. Special Long-Term Roam Unlimited — মাসিক সাবস্ক্রিপশন: ${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস (লঞ্চ: ২ ডিসেম্বর ২০২৬)**`,
        `• **কার জন্য:** যাদের স্বল্পমেয়াদি ভ্রমণের বদলে নিরবচ্ছিন্ন **দীর্ঘমেয়াদি আন্তর্জাতিক রোমিং** প্রয়োজন (মেয়াদ নমনীয়: ১২ মাস, কয়েক বছর বা তার বেশি)।`,
        `• **প্রয়োজনীয় হার্ডওয়্যার (যেকোনো একটি, এককালীন দাম আলাদা):**`,
        `  - **Starlink Mini International — ${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
        `  - **Starlink Standard 4X International — ${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        `• **পেমেন্ট ও সাপোর্ট:** মাসিক বিল গ্রাহকের নিজস্ব Starlink অ্যাকাউন্টের মাধ্যমে সরাসরি পরিশোধ করা হয়। DEVSPARK LINK থেকে নতুন International Travel Kit কিনলে যোগ্য গ্রাহকদের জন্য **বিশেষ লাইফটাইম সাপোর্ট** উপলব্ধ।`,
        `• **নীতিমালা সতর্কতা:** এটি সব রোমিং সময়সীমা বা লোকেশন রেস্ট্রিকশন স্থায়ীভাবে তুলে দেওয়ার অফিসিয়াল গ্যারান্টি হিসেবে উপস্থাপন করা হয় না; সার্ভিস সবসময় Starlink-এর নীতিমালা, অ্যাকাউন্ট যোগ্যতা, অনুমোদিত কভারেজ ও স্থানীয় আইনের অধীন। অসমর্থিত দেশে কভারেজের প্রতিশ্রুতি দেওয়া হয় না।`,
        `• **নতুন আন্তর্জাতিক রোমিং ঘোষণার অফিসিয়াল ভিডিও:** ${kb.announcement.officialVideoUrl}`,
        ``,
        `*(বি.দ্র.: রোমিংয়ের জন্য কখনোই Rental Kit সুপারিশ করা হয় না।)*`,
        `সঠিক কিট ও প্ল্যান সুপারিশ করার জন্য জানাবেন কি আপনি কোথায় এবং কতদিনের জন্য (স্বল্পমেয়াদি নাকি দীর্ঘমেয়াদি) Starlink ব্যবহার করতে চাচ্ছেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here is the exact distinction between **Normal Roam Unlimited** and **Special Long-Term Roam Unlimited** (one-time hardware prices and monthly subscriptions are billed separately):`,
        ``,
        `**1. Normal Roam Unlimited — Monthly Subscription: ${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month**`,
        `• **Best For:** Short-term international travel (with an International Variant kit) or travelling inside Bangladesh (with a Bangladesh Variant kit).`,
        `• **30–60 Day Rule & Restrictions:** DEVSPARK LINK reports that normal international roaming may encounter location restrictions after approximately **30–60 days** outside the registered country. Customers experiencing restrictions may need to return their kit to Bangladesh and contact Starlink support. DEVSPARK LINK recommends keeping the kit online in Bangladesh for at least **24 hours** where appropriate—however, switching to Residential or keeping the kit online for 24 hours does not guarantee that restrictions will be removed. International travel may resume once the account and kit are eligible under Starlink policies.`,
        ``,
        `**2. Special Long-Term Roam Unlimited — Monthly Subscription: ${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month (Launch Date: 2 December 2026)**`,
        `• **Best For:** Continuous long-term international roaming instead of short-term travel (flexible duration: 12 months, several years, or longer).`,
        `• **Required Hardware (either one, one-time price separate):**`,
        `  - **Starlink Mini International — ${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
        `  - **Starlink Standard 4X International — ${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
        `• **Billing & Support:** Monthly payments are made directly through the customer's Starlink account. Special lifetime support is available to eligible customers purchasing new International Travel Kits from DEVSPARK LINK.`,
        `• **Policy Disclaimer:** This is not represented as an officially guaranteed removal of all roaming time limits or location restrictions. Service remains subject to Starlink policies, account eligibility, authorized coverage, and local regulations. Unsupported-country coverage is never promised.`,
        `• **Official International Roaming Announcement Video:** ${kb.announcement.officialVideoUrl}`,
        ``,
        `*(Note: Rental hardware is never recommended or eligible for roaming.)*`,
        `Where and how do you intend to use Starlink (domestic travel in Bangladesh, short-term international travel, or long-term international travel)?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 7. Customer Recommendation Logic
  if (isRecommendationIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার ব্যবহারের স্থান ও ধরন অনুযায়ী আমাদের অফিসিয়াল সুপারিশ নিচে দেওয়া হলো:`,
        ``,
        `১. **বাংলাদেশে ফিক্সড বাসা বা অফিস (Fixed Home or Office):**`,
        `   - **Rental Kit:** এককালীন অ্যাক্টিভেশন ${formatBdt(kb.rental.activationFeeBdt)} + মাসিক ভাড়া ${formatBdt(kb.rental.monthlyKitRentBdt)}/মাস + Residential Lite (${formatBdt(litePlan.monthlyPriceBdt)}/মাস) অথবা Residential (${formatBdt(resPlan.monthlyPriceBdt)}/মাস)।`,
        `   - **অথবা Bangladesh Variant Purchase Kit:** Standard 4X Bangladesh **${formatBdt(std4xBdKit.oneTimePriceBdt)}** বা Mini Bangladesh **${formatBdt(miniBdKit.oneTimePriceBdt)}**।`,
        `২. **বাংলাদেশের ভেতরে ভ্রমণ (Travelling Inside Bangladesh):**`,
        `   - **Bangladesh Variant Purchase Kit** (${formatBdt(std4xBdKit.oneTimePriceBdt)} বা ${formatBdt(miniBdKit.oneTimePriceBdt)}) + উপযুক্ত **Roam** প্ল্যান।`,
        `৩. **স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ (Short-Term International Travel):**`,
        `   - **International Variant Purchase Kit** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** অথবা Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) + **Normal Roam Unlimited (${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস)**।`,
        `৪. **দীর্ঘমেয়াদি আন্তর্জাতিক ভ্রমণ (Long-Term International Travel):**`,
        `   - **International Variant Purchase Kit** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** অথবা Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) + **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস)**।`,
        ``,
        `*(সতর্কতা: রোমিংয়ের জন্য কখনোই রেন্টাল কিট নেওয়া যাবে না।)*`,
        `আপনি Starlink ঠিক কোথায় এবং কীভাবে ব্যবহার করতে চাচ্ছেন জানাবেন কি?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Before recommending a specific kit, here is our official recommendation guide based on where and how you intend to use Starlink:`,
        ``,
        `1. **Fixed Home or Office (Inside Bangladesh):**`,
        `   - **Rental Kit:** ${formatBdt(kb.rental.activationFeeBdt)} activation + ${formatBdt(kb.rental.monthlyKitRentBdt)}/month hardware rent + Residential Lite (${formatBdt(litePlan.monthlyPriceBdt)}/month) or Residential (${formatBdt(resPlan.monthlyPriceBdt)}/month).`,
        `   - **OR Bangladesh Variant Purchase Kit:** Standard 4X Bangladesh **${formatBdt(std4xBdKit.oneTimePriceBdt)}** or Mini Bangladesh **${formatBdt(miniBdKit.oneTimePriceBdt)}**.`,
        `2. **Travelling Inside Bangladesh:**`,
        `   - **Bangladesh Variant Purchase Kit** (${formatBdt(std4xBdKit.oneTimePriceBdt)} or ${formatBdt(miniBdKit.oneTimePriceBdt)}) with an eligible **Roam** plan.`,
        `3. **Short-Term International Travel:**`,
        `   - **International Variant Purchase Kit** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** or Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) with **Normal Roam Unlimited (${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month)**.`,
        `4. **Long-Term International Travel:**`,
        `   - **International Variant Purchase Kit** (Mini International **${formatBdt(miniIntlKit.oneTimePriceBdt)}** or Standard 4X International **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**) with **Special Long-Term Roam Unlimited (${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month)**.`,
        ``,
        `*(Important: Rental hardware is never recommended for roaming.)*`,
        `Where and how do you intend to use Starlink?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 8. Delivery & Installation
  if (isDeliveryInstallIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আমাদের ডেলিভারি সময় ও ইঞ্জিনিয়ার ইনস্টলেশন চার্জ নিচে দেওয়া হলো:`,
        ``,
        `• **বাংলাদেশে ডেলিভারি:** আনুমানিক **${kb.deliveryAndInstallation.bdDeliveryEtaBn}**`,
        `• **আন্তর্জাতিক ডেলিভারি (FedEx / DHL):** আনুমানিক **${kb.deliveryAndInstallation.intlDeliveryEtaBn}** *(স্টক, গন্তব্য দেশ, কাস্টমস ও কুরিয়ার সময়ের ওপর নির্ভরশীল)*`,
        `• **ইঞ্জিনিয়ার ইনস্টলেশন চার্জ:**`,
        `  - ঢাকার ভেতরে: **${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)}**`,
        `  - ঢাকার বাইরে: **${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteBn}**`,
        `  - নিজে সেটআপ (DIY): Starlink App ব্যবহার করে কোনো ইনস্টলেশন চার্জ ছাড়াই নিজে প্লাগ-অ্যান্ড-প্লে সেটআপ করা যায়।`,
        ``,
        `আপনি কি বাংলাদেশের ভেতরে নাকি আন্তর্জাতিক ঠিকানায় ডেলিভারি নিতে চাচ্ছেন এবং কোথায় কিটটি ব্যবহার করবেন?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here are our delivery timelines and engineer installation charges:`,
        ``,
        `• **Bangladesh Delivery ETA:** Estimated **${kb.deliveryAndInstallation.bdDeliveryEtaEn}**`,
        `• **International Delivery ETA (FedEx / DHL):** Estimated **${kb.deliveryAndInstallation.intlDeliveryEtaEn}** *(subject to stock, destination, customs, and courier)*`,
        `• **Engineer Installation Fee:**`,
        `  - Inside Dhaka: **${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)}**`,
        `  - Outside Dhaka: **${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteEn}**`,
        `  - Self-Setup (DIY): Free plug-and-play setup using the guided Starlink App.`,
        ``,
        `Where and how do you intend to use Starlink, and what is your delivery destination?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 9. Warranty / Lifetime Support / Top-up / Reseller / Payment
  if (isWarrantyOrTopUpOrResellerIntent) {
    if (language === 'bn') {
      const reply = [
        `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। পেমেন্ট, মাসিক বিলিং, লাইফটাইম সাপোর্ট ও রিসেলার তথ্য নিচে দেওয়া হলো:`,
        ``,
        `• **পেমেন্ট ও মাসিক বিলিং:** ${kb.policies.paymentBn}`,
        `• **টপ-আপ সহায়তা:** ${kb.brand.topUpUrl} (নিরাপত্তার জন্য আমরা কখনোই পাসওয়ার্ড, OTP বা PIN চাই না)।`,
        `• **লাইফটাইম সাপোর্ট ও ওয়ারেন্টি:** ${kb.policies.warrantyBn}`,
        `• **রিসেলার প্রোগ্রাম:** ${kb.brand.retailerUrl}`,
        ``,
        `আপনি কি নতুন কিট নিতে চাচ্ছেন নাকি আপনার বর্তমান অ্যাকাউন্ট বা অর্ডারের স্ট্যাটাস যাচাই করতে চান?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    } else {
      const reply = [
        `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here are our payment, billing, lifetime support, and reseller details:`,
        ``,
        `• **Payment & Monthly Billing:** ${kb.policies.paymentEn}`,
        `• **Top-Up Assistance:** ${kb.brand.topUpUrl} (we never ask for your password, OTP, or PIN).`,
        `• **Lifetime Support & Warranty:** ${kb.policies.warrantyEn}`,
        `• **Reseller Program:** ${kb.brand.retailerUrl}`,
        ``,
        `Are you looking to purchase a new kit or check an existing order/warranty status?`,
      ].join('\n');
      return { reply: scrubOutdatedPriceMentions(reply), clarifyingQuestionAsked: true };
    }
  }

  // 10. Default Overview
  if (language === 'bn') {
    const reply = [
      `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। ২ ডিসেম্বর ২০২৬-এর আপডেট অনুযায়ী আমাদের **এককালীন হার্ডওয়্যার দাম**, **রেন্টাল ফি** এবং **মাসিক সাবস্ক্রিপশন প্ল্যান** নিচে আলাদাভাবে দেওয়া হলো:`,
      ``,
      `**১. এককালীন হার্ডওয়্যার কেনার দাম (মাসিক সাবস্ক্রিপশন আলাদা, মাসিক কিট ভাড়া ৳0):**`,
      `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}**`,
      `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
      `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}** *(পুরনো বিজ্ঞাপনের মূল্য বর্তমানে অকার্যকর)*`,
      `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
      ``,
      `**২. মাসিক সাবস্ক্রিপশন প্ল্যান (হার্ডওয়্যারের দাম আলাদা):**`,
      `• **${litePlan.nameBn}:** **${formatBdt(litePlan.monthlyPriceBdt)}/মাস** (বাংলাদেশে ফিক্সড লোকেশনে)`,
      `• **${resPlan.nameBn}:** **${formatBdt(resPlan.monthlyPriceBdt)}/মাস** (বাংলাদেশে ফিক্সড লোকেশনে)`,
      `• **Normal Roam Unlimited:** **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/মাস** (স্বল্পমেয়াদি আন্তর্জাতিক ভ্রমণ বা বাংলাদেশের ভেতরে ভ্রমণ; দেশের বাইরে প্রায় ৩০–৬০ দিন পর লোকেশন রেস্ট্রিকশন আসতে পারে)`,
      `• **Special Long-Term Roam Unlimited:** **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/মাস** (দীর্ঘমেয়াদি আন্তর্জাতিক রোমিং—১২ মাস বা কয়েক বছর; Mini International ${formatBdt(miniIntlKit.oneTimePriceBdt)} বা Standard 4X International ${formatBdt(std4xIntlKit.oneTimePriceBdt)} হার্ডওয়্যার প্রয়োজন; নতুন International কিটে লাইফটাইম সাপোর্ট)`,
      ``,
      `**৩. Rental Kit (শুধুমাত্র বাংলাদেশে ফিক্সড লোকেশনে—রোমিং বা Priority সুইচিং নেই):**`,
      `• এককালীন অ্যাক্টিভেশন **${formatBdt(kb.rental.activationFeeBdt)}** + মাসিক হার্ডওয়্যার ভাড়া **${formatBdt(kb.rental.monthlyKitRentBdt)}/মাস** + প্ল্যান (Residential Lite সহ প্রথম মাসে মোট **${formatBdt(liteRental.firstMonthTotalBdt)}**, পরের মাস থেকে **${formatBdt(liteRental.monthlyRecurringTotalBdt)}/মাস**; Residential সহ প্রথম মাসে মোট **${formatBdt(resRental.firstMonthTotalBdt)}**, পরের মাস থেকে **${formatBdt(resRental.monthlyRecurringTotalBdt)}/মাস**)।`,
      ``,
      `• **নতুন আন্তর্জাতিক রোমিং ঘোষণার অফিসিয়াল ভিডিও:** ${kb.announcement.officialVideoUrl}`,
      ``,
      `আপনার জন্য সবচেয়ে উপযুক্ত কিট ও প্ল্যান সুপারিশ করার জন্য জানাবেন কি আপনি Starlink **কোথায় এবং কীভাবে ব্যবহার করতে চাচ্ছেন** (বাসা/অফিসে স্থায়ীভাবে, বাংলাদেশের ভেতরে ভ্রমণে, নাকি আন্তর্জাতিক ভ্রমণে)?`,
    ].join('\n');
    return {
      reply: scrubOutdatedPriceMentions(reply),
      clarifyingQuestionAsked: true,
      matchedSpecificIntent: false,
    };
  }

  const replyEn = [
    `I am DEVSPARK LINK (DSLink)'s AI Assistant. Effective 2 December 2026, here are our official **one-time hardware purchase prices**, **rental fees**, and **monthly subscription plans**, clearly separated:`,
    ``,
    `**1. Current One-Time Hardware Purchase Prices (Monthly Plan Separate, Hardware Rent ৳0):**`,
    `• **Starlink Mini (Bangladesh Variant):** **${formatBdt(miniBdKit.oneTimePriceBdt)}**`,
    `• **Starlink Mini (International Variant):** **${formatBdt(miniIntlKit.oneTimePriceBdt)}**`,
    `• **Starlink Standard 4X (Bangladesh Variant):** **${formatBdt(std4xBdKit.oneTimePriceBdt)}** *(outdated advertisement prices are invalid)*`,
    `• **Starlink Standard 4X (International Variant):** **${formatBdt(std4xIntlKit.oneTimePriceBdt)}**`,
    ``,
    `**2. Monthly Subscription Plans (Hardware Billed Separately):**`,
    `• **${litePlan.nameEn}:** **${formatBdt(litePlan.monthlyPriceBdt)}/month** (Fixed location in Bangladesh)`,
    `• **${resPlan.nameEn}:** **${formatBdt(resPlan.monthlyPriceBdt)}/month** (Fixed location in Bangladesh)`,
    `• **Normal Roam Unlimited:** **${formatBdt(stdRoamPlan.monthlyPriceBdt)}/month** (Short-term international travel or domestic BD travel; may encounter location restrictions after ~30–60 days outside the registered country)`,
    `• **Special Long-Term Roam Unlimited:** **${formatBdt(specialRoamPlan.monthlyPriceBdt)}/month** (Continuous long-term international roaming—12 months, several years, or longer; requires Mini International ${formatBdt(miniIntlKit.oneTimePriceBdt)} or Standard 4X International ${formatBdt(std4xIntlKit.oneTimePriceBdt)}; includes special lifetime support on new International Travel Kits)`,
    ``,
    `**3. Rental Kit (Fixed Location Inside Bangladesh Only — No Roam or Priority Switching):**`,
    `• Initial activation **${formatBdt(kb.rental.activationFeeBdt)}** + monthly hardware rent **${formatBdt(kb.rental.monthlyKitRentBdt)}/month** + monthly plan (with Residential Lite: **${formatBdt(liteRental.firstMonthTotalBdt)}** first month, **${formatBdt(liteRental.monthlyRecurringTotalBdt)}/month** thereafter; with Residential: **${formatBdt(resRental.firstMonthTotalBdt)}** first month, **${formatBdt(resRental.monthlyRecurringTotalBdt)}/month** thereafter).`,
    ``,
    `• **Official International Roaming Announcement Video:** ${kb.announcement.officialVideoUrl}`,
    ``,
    `Before I recommend a specific product, **where and how do you intend to use Starlink** (fixed home/office, travelling inside Bangladesh, short-term international travel, or long-term international travel)?`,
  ].join('\n');

  return {
    reply: scrubOutdatedPriceMentions(replyEn),
    clarifyingQuestionAsked: true,
    matchedSpecificIntent: false,
  };
}

interface UnifiedPublishedFaq {
  id: string;
  questionBn: string;
  questionEn: string;
  answerBn: string;
  answerEn: string;
  keywords: string[];
}

const FAQ_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'what', 'when', 'where',
  'how', 'can', 'does', 'are', 'you', 'your', 'about', 'have', 'will', 'please',
  'tell', 'need', 'want', 'starlink', 'dslink', 'কি', 'কী', 'কিভাবে', 'কীভাবে',
  'কত', 'করে', 'করব', 'হবে', 'আছে', 'জন্য', 'এবং', 'থেকে', 'নিয়ে', 'সম্পর্কে',
]);

function matchPublishedFaqs(
  faqs: UnifiedPublishedFaq[],
  userMessage: string,
): Array<{ faq: UnifiedPublishedFaq; score: number }> {
  const normalized = String(userMessage || '').toLowerCase().trim();
  if (!normalized || faqs.length === 0) return [];

  const tokens = normalized
    .replace(/[?!.,।:;()[\]{}"']/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !FAQ_STOPWORDS.has(t));

  const scored: Array<{ faq: UnifiedPublishedFaq; score: number }> = [];

  for (const faq of faqs) {
    let score = 0;
    const qAll = `${faq.questionBn} ${faq.questionEn}`.toLowerCase();
    const aAll = `${faq.answerBn} ${faq.answerEn}`.toLowerCase();

    for (const kw of faq.keywords) {
      const cleanKw = String(kw || '').toLowerCase().trim();
      if (!cleanKw || cleanKw.length < 2) continue;
      if (normalized.includes(cleanKw)) {
        score += 5;
      }
    }

    for (const tok of tokens) {
      if (qAll.includes(tok)) {
        score += 3;
      } else if (aAll.includes(tok)) {
        score += 1;
      }
    }

    if (score >= 4) {
      scored.push({ faq, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 2);
}

function buildFaqFallbackReply(
  matched: Array<{ faq: UnifiedPublishedFaq; score: number }>,
  language: 'bn' | 'en',
  whatsappUrl: string,
): string {
  if (matched.length > 0) {
    if (language === 'bn') {
      const blocks = matched.map(
        ({ faq }) => `**${faq.questionBn || faq.questionEn}**\n${faq.answerBn || faq.answerEn}`,
      );
      return [
        `আমি DEVSPARK LINK (DSLink)-এর সাপোর্ট সহকারী। আমাদের প্রকাশিত FAQ অনুযায়ী আপনার প্রশ্নের উত্তর নিচে দেওয়া হলো:`,
        ``,
        ...blocks,
        ``,
        `আরও নির্দিষ্ট সহায়তা বা ব্যক্তিগত অর্ডার/অ্যাকাউন্ট সহায়তার জন্য আপনি আমাদের লিখিত সাপোর্ট ফর্ম (https://devsparksoft.com.bd/support) বা WhatsApp (${whatsappUrl}) ব্যবহার করতে পারেন।`,
      ].join('\n');
    }
    const blocks = matched.map(
      ({ faq }) => `**${faq.questionEn || faq.questionBn}**\n${faq.answerEn || faq.answerBn}`,
    );
    return [
      `I am DEVSPARK LINK (DSLink)'s Support Assistant. Here is the answer from our published DSLink FAQs:`,
      ``,
      ...blocks,
      ``,
      `If you need further help with a specific order or technical request, you can submit a written support ticket at https://devsparksoft.com.bd/support or message us on WhatsApp (${whatsappUrl}).`,
    ].join('\n');
  }

  if (language === 'bn') {
    return [
      `আমি DEVSPARK LINK (DSLink)-এর সাপোর্ট সহকারী। আপনার প্রশ্নটির সাথে সরাসরি মিলে এমন কোনো প্রকাশিত FAQ আমাদের নলেজ বেসে পাওয়া যায়নি।`,
      ``,
      `আমি নিচের বিষয়গুলোতে তাৎক্ষণিক উত্তর দিতে পারি:`,
      `• **Starlink কিটের দাম:** Mini ও Standard 4X (Bangladesh ও International Variant)`,
      `• **মাসিক প্ল্যান ও রোমিং:** Residential Lite, Residential, Normal Roam ও Special Long-Term Roam`,
      `• **রেন্টাল প্যাকেজ, ডেলিভারি, ওয়ারেন্টি ও পেমেন্ট পদ্ধতি**`,
      ``,
      `**লিখিত সাপোর্ট (Written Support):** আপনার বিষয়টি আমাদের টিমের কাছে লিখিতভাবে পাঠাতে চাইলে https://devsparksoft.com.bd/support পেজ থেকে সাপোর্ট টিকিট জমা দিন অথবা **"টিকিট খুলুন"** লিখুন—আমি সরাসরি আপনার জন্য সাপোর্ট টিকিট তৈরি করে দেব।`,
    ].join('\n');
  }

  return [
    `I am DEVSPARK LINK (DSLink)'s Support Assistant. I could not find an exact match for that question in our published DSLink FAQs.`,
    ``,
    `I can immediately answer questions about:`,
    `• **Starlink Hardware Prices:** Mini & Standard 4X (Bangladesh & International Variants)`,
    `• **Monthly Plans & Roaming:** Residential Lite, Residential, Normal Roam, and Special Long-Term Roam`,
    `• **Rental Packages, Delivery Timelines, Warranty, and Payment Methods**`,
    ``,
    `**Written Support:** To reach our team directly in writing, please submit a support ticket at https://devsparksoft.com.bd/support, or reply **"open ticket"** here and I will create a support ticket for you right away.`,
  ].join('\n');
}

export function registerKnowledgeBaseAndAISupportRoutes(params: {
  app: express.Application;
  serverPricingCatalog: CentralPricingSnapshot;
  isAuthorizedAdminRequest: (req: express.Request) => boolean;
  getKnowledgeBasePublished: () => DSLinkKnowledgeBaseRecord;
  setKnowledgeBasePublished: (next: DSLinkKnowledgeBaseRecord) => void;
  getKnowledgeBaseDraft: () => DSLinkKnowledgeBaseRecord;
  setKnowledgeBaseDraft: (next: DSLinkKnowledgeBaseRecord) => void;
  getSupportTickets?: () => DSLinkSupportTicketRecord[];
  getNextSupportTicketSeq?: () => number;
  getInMemoryOrders?: () => any[];
  getInMemoryPaymentRequests?: () => any[];
  getInMemoryInvoices?: () => any[];
  getWarrantyRegistrations?: () => any[];
  getWarrantyClaims?: () => any[];
  getSubscriberBillingStore?: () => any;
  persistLocalStore: () => void;
  recordAuditLog?: (
    action: string,
    actor: string,
    target: string,
    details?: Record<string, any>,
  ) => void;
}) {
  const {
    app,
    serverPricingCatalog,
    isAuthorizedAdminRequest,
    getKnowledgeBasePublished,
    setKnowledgeBasePublished,
    getKnowledgeBaseDraft,
    setKnowledgeBaseDraft,
    getSupportTickets,
    getNextSupportTicketSeq,
    getInMemoryOrders,
    getInMemoryPaymentRequests,
    getInMemoryInvoices,
    getWarrantyRegistrations,
    getWarrantyClaims,
    getSubscriberBillingStore,
    persistLocalStore,
    recordAuditLog,
  } = params;

  const localFallbackTickets: DSLinkSupportTicketRecord[] = [];
  let localFallbackTicketSeq = 1;

  const ticketsList = (): DSLinkSupportTicketRecord[] =>
    getSupportTickets ? getSupportTickets() : localFallbackTickets;

  const nextTicketSequence = (): number =>
    getNextSupportTicketSeq ? getNextSupportTicketSeq() : localFallbackTicketSeq++;

  const isMetaGraphAutoSyncConfigured = (): boolean => {
    const token = String(process.env.META_GRAPH_API_TOKEN || '').trim();
    const datasetId = String(process.env.META_AGENT_KNOWLEDGE_ID || '').trim();
    return Boolean(token && datasetId);
  };

  /**
   * Creates or deduplicates a Support Ticket in the backend database.
   * Prevents duplicate tickets for the same unresolved issue (Section 4 & Section 10).
   */
  const createOrReuseSupportTicket = (input: {
    customerName?: string;
    authenticatedCustomerId?: string;
    customerPhone?: string;
    customerEmail?: string;
    orderId?: string;
    productOrService?: string;
    issueCategory: DSLinkSupportIssueCategory;
    issueSummary: string;
    troubleshootingPerformed: string;
    relevantErrorMessages?: string;
    conversationReference: string;
    conversationHistory?: DSLinkSupportConversationTurn[];
  }): { ticket: DSLinkSupportTicketRecord; reused: boolean } => {
    const allTickets = ticketsList();
    const cleanSummary = sanitizeForSupportMessage(
      input.issueSummary || 'Customer support issue requiring human assistance',
    ).slice(0, 500);
    const convRef =
      String(input.conversationReference || '').trim() ||
      `CONV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const fingerprintSource = `${convRef}|${input.issueCategory}|${input.orderId || ''}|${cleanSummary.toLowerCase().slice(0, 120)}`;
    const issueFingerprint = crypto
      .createHash('sha256')
      .update(fingerprintSource)
      .digest('hex')
      .slice(0, 20);

    // Prevent duplicate tickets for the same unresolved issue in the same conversation/customer context
    const existingOpen = allTickets.find(
      (t) =>
        t.status !== 'Resolved' &&
        t.status !== 'Closed' &&
        t.status !== 'AI Resolved' &&
        (t.issueFingerprint === issueFingerprint ||
          (t.conversationReference === convRef &&
            t.issueCategory === input.issueCategory)),
    );

    const nowIso = new Date().toISOString();

    if (existingOpen) {
      if (
        Array.isArray(input.conversationHistory) &&
        input.conversationHistory.length > existingOpen.conversationHistory.length
      ) {
        existingOpen.conversationHistory = input.conversationHistory.slice(-40);
      }
      existingOpen.updatedAt = nowIso;
      persistLocalStore();
      return { ticket: existingOpen, reused: true };
    }

    const seq = nextTicketSequence();
    // Use 20261202 date format per effective date / current system date
    const ticketId = formatTicketId(seq, new Date('2026-12-02T00:00:00Z'));
    const accessToken = crypto.randomBytes(12).toString('hex');
    const secureTicketUrl = `https://devsparksoft.com.bd/support?ticket=${encodeURIComponent(ticketId)}&ref=${accessToken}`;

    const cleanTroubleshooting = sanitizeForSupportMessage(
      input.troubleshootingPerformed ||
        'AI troubleshooting completed, but the issue remains unresolved.',
    );

    const whatsappUrl = buildSupportTicketWhatsAppUrl({
      ticketId,
      issueSummary: cleanSummary,
      troubleshootingPerformed: cleanTroubleshooting,
      secureTicketUrl,
      productOrService: input.productOrService,
      orderId: input.orderId,
    });

    const newTicket: DSLinkSupportTicketRecord = {
      ticketId,
      accessToken,
      customerName:
        sanitizeForSupportMessage(input.customerName || '') ||
        'Website Visitor',
      authenticatedCustomerId:
        sanitizeForSupportMessage(input.authenticatedCustomerId || '') ||
        'guest',
      ...(input.customerPhone
        ? { customerPhone: sanitizeForSupportMessage(input.customerPhone) }
        : {}),
      ...(input.customerEmail
        ? { customerEmail: sanitizeForSupportMessage(input.customerEmail) }
        : {}),
      orderId: sanitizeForSupportMessage(input.orderId || '') || 'N/A',
      productOrService:
        sanitizeForSupportMessage(input.productOrService || '') ||
        'Starlink Kit / DSLink Service',
      issueCategory: input.issueCategory,
      issueSummary: cleanSummary,
      troubleshootingPerformed: cleanTroubleshooting,
      relevantErrorMessages:
        sanitizeForSupportMessage(input.relevantErrorMessages || '') ||
        'Unresolved after AI troubleshooting',
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'Awaiting Human Support',
      conversationReference: convRef,
      issueFingerprint,
      assignedAgent: 'Unassigned (DSLink Support Queue)',
      secureTicketUrl,
      whatsappUrl,
      conversationHistory: Array.isArray(input.conversationHistory)
        ? input.conversationHistory.slice(-40)
        : [],
      internalNotes: [
        {
          id: `note-${Date.now()}`,
          author: 'DSLink AI Support Agent',
          note: `Automatically escalated to human support. Category: ${input.issueCategory}. Troubleshooting: ${cleanTroubleshooting}`,
          createdAt: nowIso,
        },
      ],
      handoffEvents: [],
    };

    allTickets.unshift(newTicket);
    persistLocalStore();

    if (recordAuditLog) {
      recordAuditLog(
        'support_ticket_created',
        newTicket.authenticatedCustomerId,
        newTicket.ticketId,
        {
          category: newTicket.issueCategory,
          orderId: newTicket.orderId,
          status: newTicket.status,
        },
      );
    }

    return { ticket: newTicket, reused: false };
  };

  /**
   * Executes authorized backend website tools on behalf of the AI Agent (Section 2):
   * - Order & Delivery lookup (requires matching Order ID or customer phone verification)
   * - Payment & Invoice lookup
   * - Warranty eligibility check
   * - Authenticated customer account & subscription lookup
   * - Shopping cart management directives
   * - Customer order creation (with required confirmation)
   */
  const executeAuthorizedWebsiteTools = async (params: {
    message: string;
    language: 'bn' | 'en';
    kb: DSLinkKnowledgeBaseRecord;
    customerContext?: {
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      authenticatedCustomerId?: string;
      orderId?: string;
      kitSerial?: string;
    };
    explicitToolRequest?: {
      action:
        | 'add_to_cart'
        | 'remove_from_cart'
        | 'clear_cart'
        | 'check_order'
        | 'check_order_status'
        | 'check_payment'
        | 'check_payment_status'
        | 'check_warranty'
        | 'check_subscription'
        | 'create_order'
        | 'create_ticket';
      productId?: string;
      quantity?: number;
      planId?: string;
      orderId?: string;
      phone?: string;
      kitSerial?: string;
      customerName?: string;
      deliveryAddress?: string;
      confirmed?: boolean;
      issueSummary?: string;
      issueCategory?: DSLinkSupportIssueCategory;
    };
  }): Promise<{
    handled: boolean;
    reply?: string;
    clientAction?: DSLinkClientActionDirective;
    toolExecuted?: DSLinkWebsiteToolExecutionSummary;
    orderSummary?: DSLinkAIChatOrderSummary;
    dynamicCards?: DSLinkDynamicChatCards;
  }> => {
    const { message, language, kb, customerContext, explicitToolRequest } =
      params;
    const raw = String(message || '').trim();
    const lower = raw.toLowerCase();

    // 1. Shopping Cart Management Tool (add_to_cart / remove_from_cart / clear_cart)
    const isAddToCart =
      explicitToolRequest?.action === 'add_to_cart' ||
      /(\badd\b[\s\S]{0,80}\bcart\b|put in cart|কার্টে যোগ|কার্টে দাও|কার্টে নিন|কার্টে অ্যাড)/i.test(
        lower,
      );

    const isClearCart =
      explicitToolRequest?.action === 'clear_cart' ||
      /(clear cart|empty cart|কার্ট খালি)/i.test(lower);

    if (isClearCart) {
      return {
        handled: true,
        reply:
          language === 'bn'
            ? 'আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার শপিং কার্ট সফলভাবে খালি করা হয়েছে। নতুন কোনো Starlink কিট কার্টে যোগ করতে চাইলে আমাকে বলুন।'
            : "I am DEVSPARK LINK (DSLink)'s AI Assistant. Your shopping cart has been cleared. Let me know which Starlink kit you would like to add.",
        clientAction: { type: 'CLEAR_CART' },
        toolExecuted: {
          toolName: 'manage_shopping_cart',
          titleBn: 'শপিং কার্ট ক্লিয়ার করা হয়েছে',
          titleEn: 'Shopping Cart Cleared',
          confirmedByBackend: true,
        },
      };
    }

    if (isAddToCart) {
      let targetProductId = explicitToolRequest?.productId || '';
      if (!targetProductId) {
        if (lower.includes('rental') || lower.includes('রেন্টাল'))
          targetProductId = 'starlink-rental-kit';
        else if (
          lower.includes('mini') &&
          (lower.includes('bd') ||
            lower.includes('bangladesh') ||
            lower.includes('বাংলাদেশ'))
        )
          targetProductId = 'starlink-mini-bd-residential';
        else if (lower.includes('mini')) targetProductId = 'starlink-mini-kit';
        else if (
          lower.includes('international') ||
          lower.includes('global') ||
          lower.includes('41,500') ||
          lower.includes('41500')
        )
          targetProductId = 'starlink-standard-4x';
        else targetProductId = 'starlink-standard-4x-bd-residential';
      }

      const isRental = targetProductId === 'starlink-rental-kit';
      const kit =
        kb.kits.find(
          (k) => k.id === targetProductId || k.productId === targetProductId,
        ) || kb.kits.find((k) => k.id === 'starlink-standard-4x-bd-residential')!;

      const qty = Math.max(
        1,
        Math.min(10, Math.round(Number(explicitToolRequest?.quantity) || 1)),
      );
      const unitPrice = isRental
        ? kb.rental.activationFeeBdt
        : kit.oneTimePriceBdt;
      const prodName = isRental
        ? kb.rental.nameEn
        : language === 'bn'
          ? kit.nameBn
          : kit.nameEn;

      let planId = explicitToolRequest?.planId || '';
      if (!planId) {
        if (lower.includes('special') || lower.includes('long-term'))
          planId = 'dslink-special-roam';
        else if (lower.includes('roam')) planId = 'roam-unlimited-standard';
        else if (lower.includes('residential') && !lower.includes('lite'))
          planId = 'residential';
        else if (isRental) planId = 'residential-lite';
      }
      if (isRental && planId !== 'residential' && planId !== 'residential-lite') {
        planId = 'residential-lite';
      }
      const matchedPlan = kb.plans.find((p) => p.id === planId);

      const directive: DSLinkClientActionDirective = {
        type: 'ADD_TO_CART',
        productId: isRental ? 'starlink-rental-kit' : kit.id,
        productName: prodName,
        category: isRental ? 'rental' : 'purchase',
        quantity: qty,
        unitPriceBdt: unitPrice,
        ...(matchedPlan
          ? {
              servicePlanId: matchedPlan.id,
              servicePlanName: matchedPlan.nameEn,
              servicePlanFeeBdt: matchedPlan.monthlyPriceBdt,
            }
          : {}),
      };

      const reply =
        language === 'bn'
          ? `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার শপিং কার্টে **${prodName}** (${qty}টি — এককালীন মূল্য **${formatBdt(unitPrice * qty)}**${matchedPlan ? `, নির্বাচিত মাসিক প্ল্যান: **${matchedPlan.nameBn} ${formatBdt(matchedPlan.monthlyPriceBdt)}/মাস**` : ''}) সফলভাবে যোগ করা হয়েছে। আপনি এখন কার্ট বা চেকআউট পেজে গিয়ে অর্ডার সম্পন্ন করতে পারেন।`
          : `I am DEVSPARK LINK (DSLink)'s AI Assistant. Added **${prodName}** (Qty: ${qty} — One-time price **${formatBdt(unitPrice * qty)}**${matchedPlan ? `, Selected monthly plan: **${matchedPlan.nameEn} ${formatBdt(matchedPlan.monthlyPriceBdt)}/month**` : ''}) to your shopping cart. You can proceed to checkout anytime.`;

      return {
        handled: true,
        reply,
        clientAction: directive,
        dynamicCards: {
          showCheckoutAction: true,
        },
        toolExecuted: {
          toolName: 'manage_shopping_cart',
          titleBn: `কার্টে যোগ হয়েছে: ${prodName}`,
          titleEn: `Added to Cart: ${prodName}`,
          confirmedByBackend: true,
          data: { productId: directive.productId, quantity: qty, unitPrice },
        },
      };
    }

    // 2. Order Status, Payment Status, Invoice & Delivery Lookup Tool
    const orderIdRegex = /\b(DSL-[A-Z0-9-]+|ORD-[A-Z0-9-]+|INV-[A-Z0-9-]+|REQ-[A-Z0-9-]+)\b/i;
    const matchInText = raw.match(orderIdRegex);
    const targetOrderId = (
      explicitToolRequest?.orderId ||
      (matchInText ? matchInText[1] : '') ||
      customerContext?.orderId ||
      ''
    )
      .trim()
      .toUpperCase();

    const isOrderOrPaymentLookupIntent =
      explicitToolRequest?.action === 'check_order' ||
      explicitToolRequest?.action === 'check_order_status' ||
      explicitToolRequest?.action === 'check_payment' ||
      explicitToolRequest?.action === 'check_payment_status' ||
      Boolean(matchInText) ||
      /(order status|track order|my order|payment status|invoice status|অর্ডার স্ট্যাটাস|অর্ডার ট্র্যাক|আমার অর্ডার|পেমেন্ট স্ট্যাটাস|ইনভয়েস|ডেলিভারি স্ট্যাটাস)/i.test(
        lower,
      );

    if (isOrderOrPaymentLookupIntent) {
      if (!targetOrderId) {
        const reply =
          language === 'bn'
            ? 'আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার অর্ডার, ডেলিভারি, পেমেন্ট বা ইনভয়েস স্ট্যাটাস যাচাই করার জন্য অনুগ্রহ করে আপনার **Order ID** (যেমন: `DSL-...` বা `ORD-...`) অথবা **Invoice নম্বর** দিন।'
            : "I am DEVSPARK LINK (DSLink)'s AI Assistant. To check your order, delivery, payment, or invoice status, please provide your **Order ID** (e.g., `DSL-...` or `ORD-...`) or **Invoice Number**.";
        return {
          handled: true,
          reply,
          toolExecuted: {
            toolName: 'check_order_and_delivery_status',
            titleBn: 'অর্ডার ও পেমেন্ট স্ট্যাটাস অনুসন্ধান',
            titleEn: 'Order & Payment Status Lookup',
            confirmedByBackend: true,
          },
        };
      }

      const orders = getInMemoryOrders ? getInMemoryOrders() : [];
      const payReqs = getInMemoryPaymentRequests
        ? getInMemoryPaymentRequests()
        : [];
      const invoices = getInMemoryInvoices ? getInMemoryInvoices() : [];

      let foundOrder = orders.find(
        (o) =>
          String(o.orderId || o.id || '').toUpperCase() === targetOrderId ||
          String(o.invoiceNumber || '').toUpperCase() === targetOrderId,
      );
      if (!foundOrder) {
        foundOrder = (await fetchOrderFromSupabase(targetOrderId)) || undefined;
      }
      let foundPayReq = payReqs.find(
        (r) =>
          String(r.requestRef || '').toUpperCase() === targetOrderId ||
          String(r.orderId || '').toUpperCase() === targetOrderId ||
          String(r.invoiceNumber || '').toUpperCase() === targetOrderId ||
          String(r.id || '').toUpperCase() === targetOrderId,
      );
      if (!foundPayReq && (foundOrder?.orderId || targetOrderId)) {
        foundPayReq =
          (await findPaymentRequestByOrderIdFromSupabase(
            foundOrder?.orderId || targetOrderId,
          )) || undefined;
      }
      const foundInvoice = invoices.find(
        (inv) =>
          String(inv.invoiceNumber || '').toUpperCase() === targetOrderId ||
          String(inv.orderId || '').toUpperCase() === targetOrderId,
      );

      if (!foundOrder && !foundPayReq && !foundInvoice) {
        const reply =
          language === 'bn'
            ? `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আমাদের ডাটাবেসে **${targetOrderId}** রেফারেন্সে কোনো অর্ডার বা ইনভয়েস পাওয়া যায়নি। অনুগ্রহ করে নম্বরটি পুনরায় যাচাই করুন অথবা আপনি যদি পেমেন্ট করার পরও অর্ডার খুঁজে না পান তবে বলুন **"হিউম্যান এজেন্ট"**—আমি সাথে সাথে টিকিট তৈরি করে দেব।`
            : `I am DEVSPARK LINK (DSLink)'s AI Assistant. No order or invoice matching **${targetOrderId}** was found in our database. Please double-check the reference ID, or reply **"human agent"** if you need manual payment verification.`;
        return {
          handled: true,
          reply,
          toolExecuted: {
            toolName: 'check_order_and_delivery_status',
            titleBn: `অর্ডার যাচাই: ${targetOrderId} (পাওয়া যায়নি)`,
            titleEn: `Order Check: ${targetOrderId} (Not Found)`,
            confirmedByBackend: true,
          },
        };
      }

      // Verify ownership before exposing order/payment details or payment links
      const contextPhoneDigits = String(
        explicitToolRequest?.phone || customerContext?.customerPhone || '',
      ).replace(/[^0-9]/g, '');
      const messageDigitsMatch = raw.match(/\d{8,14}/g) || [];
      const orderPhoneDigits = String(
        foundOrder?.customerPhone || foundOrder?.phone || '',
      ).replace(/[^0-9]/g, '');
      const orderEmail = String(
        foundOrder?.customerEmail || foundOrder?.email || '',
      )
        .trim()
        .toLowerCase();
      const contextEmail = String(customerContext?.customerEmail || '')
        .trim()
        .toLowerCase();

      const phoneVerified =
        orderPhoneDigits.length >= 8 &&
        ((contextPhoneDigits.length >= 8 &&
          orderPhoneDigits.slice(-8) === contextPhoneDigits.slice(-8)) ||
          messageDigitsMatch.some(
            (d) => d.length >= 8 && orderPhoneDigits.slice(-8) === d.slice(-8),
          ));
      const emailVerified =
        Boolean(orderEmail) &&
        ((Boolean(contextEmail) && contextEmail === orderEmail) ||
          lower.includes(orderEmail));
      const uidVerified =
        Boolean(customerContext?.authenticatedCustomerId) &&
        foundOrder?.customerUserId === customerContext?.authenticatedCustomerId;

      if (!phoneVerified && !emailVerified && !uidVerified) {
        const trackUrl = `/track?orderId=${encodeURIComponent(targetOrderId)}`;
        const reply =
          language === 'bn'
            ? `**${targetOrderId}** অর্ডারটির গোপনীয়তা রক্ষার জন্য সম্পূর্ণ স্ট্যাটাস, পেমেন্ট লিংক বা ইনভয়েস দেখার আগে অর্ডারে ব্যবহৃত **মোবাইল নম্বর বা ইমেইল** যাচাই করতে হবে। অনুগ্রহ করে চ্যাটে আপনার মোবাইল নম্বর লিখুন অথবা [অর্ডার ট্র্যাকিং পেজে](${trackUrl}) গিয়ে যাচাই করুন।`
            : `To protect customer privacy for **${targetOrderId}**, please share the mobile number or email used on this order, or verify on our [Order Tracking page](${trackUrl}).`;
        return {
          handled: true,
          reply,
          toolExecuted: {
            toolName: 'check_order_and_delivery_status',
            titleBn: `অর্ডার যাচাই প্রয়োজন (${targetOrderId})`,
            titleEn: `Verification Required (${targetOrderId})`,
            confirmedByBackend: true,
          },
        };
      }

      // Mask PII so no private address/phone is echoed unnecessarily
      const ordStatus =
        foundOrder?.status ||
        foundOrder?.orderStatus ||
        foundPayReq?.status ||
        'Processing';
      const payStatus =
        foundPayReq?.status ||
        foundOrder?.paymentStatus ||
        foundInvoice?.statusBadge ||
        'Pending Verification';
      const invNum =
        foundInvoice?.invoiceNumber ||
        foundPayReq?.invoiceNumber ||
        foundOrder?.invoiceNumber ||
        targetOrderId;
      const totalAmt =
        foundOrder?.totalBdt ??
        foundOrder?.totalAmount ??
        foundPayReq?.requestedAmount ??
        foundInvoice?.totalBdt ??
        0;
      const productTitle =
        foundOrder?.productName ||
        foundOrder?.items?.[0]?.name ||
        foundPayReq?.productSummary ||
        'Starlink Hardware / Service';
      const trackingCode =
        foundOrder?.trackingNumber ||
        foundOrder?.steadfastTrackingCode ||
        'প্রক্রিয়াধীন (বাংলাদেশে ২৪–৪৮ ঘণ্টা / আন্তর্জাতিক ৫–১৫ দিন)';

      const reply =
        language === 'bn'
          ? [
              `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার অর্ডার ও পেমেন্ট স্ট্যাটাস নিচে দেওয়া হলো:`,
              ``,
              `• **Order / Reference ID:** **${targetOrderId}**`,
              `• **Invoice Number:** **${invNum}**`,
              `• **পণ্য/সার্ভিস:** ${productTitle}`,
              `• **মোট পরিমাণ:** **${formatBdt(Number(totalAmt) || 0)}**`,
              `• **অর্ডার স্ট্যাটাস:** **${ordStatus}**`,
              `• **পেমেন্ট স্ট্যাটাস:** **${payStatus}**`,
              `• **ডেলিভারি ও ট্র্যাকিং:** ${trackingCode}`,
              ``,
              `আপনার কি এই অর্ডারের ইনভয়েস বা পেমেন্ট ভেরিফিকেশন নিয়ে কোনো অতিরিক্ত সহায়তা প্রয়োজন?`,
            ].join('\n')
          : [
              `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here is the live status for **${targetOrderId}**:`,
              ``,
              `• **Order / Reference ID:** **${targetOrderId}**`,
              `• **Invoice Number:** **${invNum}**`,
              `• **Product / Service:** ${productTitle}`,
              `• **Total Amount:** **${formatBdt(Number(totalAmt) || 0)}**`,
              `• **Order Status:** **${ordStatus}**`,
              `• **Payment Status:** **${payStatus}**`,
              `• **Delivery & Tracking:** ${trackingCode}`,
              ``,
              `Do you need any further assistance with this order or payment verification?`,
            ].join('\n');

      const payNowUrl = foundPayReq?.token
        ? `/pay/${encodeURIComponent(foundPayReq.token)}`
        : `/track?orderId=${encodeURIComponent(targetOrderId)}`;
      const invoiceDownloadUrl = foundInvoice?.invoiceNumber
        ? `/api/invoices/${encodeURIComponent(foundInvoice.invoiceNumber)}/pdf${
            foundPayReq?.token
              ? `?token=${encodeURIComponent(foundPayReq.token)}`
              : foundOrder?.orderAccessToken
              ? `?orderAccessToken=${encodeURIComponent(foundOrder.orderAccessToken)}`
              : ''
          }`
        : `/track?orderId=${encodeURIComponent(targetOrderId)}`;

      return {
        handled: true,
        reply,
        dynamicCards: {
          paymentStatusCard: {
            orderId: targetOrderId,
            invoiceNumber: invNum,
            productName: productTitle,
            totalBdt: Number(totalAmt) || 0,
            orderStatus: ordStatus,
            paymentStatus: payStatus,
            trackingInfo: trackingCode,
            payNowUrl,
            invoiceDownloadUrl,
          },
        },
        toolExecuted: {
          toolName: 'check_order_and_delivery_status',
          titleBn: `অর্ডার ও পেমেন্ট স্ট্যাটাস যাচাইকৃত (${targetOrderId})`,
          titleEn: `Order & Payment Status Verified (${targetOrderId})`,
          confirmedByBackend: true,
          data: {
            reference: targetOrderId,
            orderStatus: ordStatus,
            paymentStatus: payStatus,
            invoiceNumber: invNum,
          },
        },
      };
    }

    // 3. Warranty Eligibility Check Tool
    const serialMatch = raw.match(/\b(KIT[A-Z0-9-]{4,}|SN-[A-Z0-9-]{4,}|SL-[A-Z0-9-]{4,})\b/i);
    const targetSerial = (
      explicitToolRequest?.kitSerial ||
      (serialMatch ? serialMatch[1] : '') ||
      customerContext?.kitSerial ||
      ''
    )
      .trim()
      .toUpperCase();

    const isWarrantyCheckIntent =
      explicitToolRequest?.action === 'check_warranty' ||
      Boolean(serialMatch) ||
      /(check warranty|warranty status|warranty eligibility|ওয়ারেন্টি চেক|ওয়ারেন্টি স্ট্যাটাস|কিট সিরিয়াল)/i.test(
        lower,
      );

    if (isWarrantyCheckIntent && targetSerial) {
      const regs = getWarrantyRegistrations ? getWarrantyRegistrations() : [];
      const claims = getWarrantyClaims ? getWarrantyClaims() : [];
      const foundReg = regs.find(
        (w) => String(w.kitSerial || '').toUpperCase() === targetSerial,
      );
      const foundClaim = claims.find(
        (c) => String(c.kitSerial || '').toUpperCase() === targetSerial,
      );

      const reply = foundReg
        ? language === 'bn'
          ? [
              `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার কিট **${targetSerial}**-এর ওয়ারেন্টি রেকর্ড পাওয়া গেছে:`,
              `• **কিট মডেল:** ${foundReg.kitModel || 'Starlink Kit'}`,
              `• **ওয়ারেন্টি স্ট্যাটাস:** **Active (২৪ মাসের রিপ্লেসমেন্ট ওয়ারেন্টি ও লাইফটাইম সাপোর্ট যোগ্যতা সাপেক্ষে)**`,
              `• **রেজিস্ট্রেশন তারিখ:** ${new Date(foundReg.registeredAt || foundReg.createdAt || Date.now()).toLocaleDateString('bn-BD')}`,
              ...(foundClaim ? [`• **সক্রিয় ক্লেইম স্ট্যাটাস:** ${foundClaim.status}`] : []),
            ].join('\n')
          : [
              `I am DEVSPARK LINK (DSLink)'s AI Assistant. Warranty record found for Kit Serial **${targetSerial}**:`,
              `• **Kit Model:** ${foundReg.kitModel || 'Starlink Kit'}`,
              `• **Warranty Status:** **Active (24-Month Replacement Warranty & Eligible Support)**`,
              `• **Registered On:** ${new Date(foundReg.registeredAt || foundReg.createdAt || Date.now()).toLocaleDateString('en-US')}`,
              ...(foundClaim ? [`• **Active Claim Status:** ${foundClaim.status}`] : []),
            ].join('\n')
        : language === 'bn'
          ? `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। কিট সিরিয়াল **${targetSerial}** এখনো অনলাইন ওয়ারেন্টি পোর্টালে নিবন্ধিত দেখা যাচ্ছে না। আপনি \`/warranty\` পেজে গিয়ে কিটটি রেজিস্টার করতে পারেন অথবা হার্ডওয়্যার সমস্যার জন্য আমাকে বলুন **"হার্ডওয়্যার নষ্ট / রিপ্লেসমেন্ট চাই"**—আমি সাথে সাথে সাপোর্ট টিকিট তৈরি করে দেব।`
          : `I am DEVSPARK LINK (DSLink)'s AI Assistant. Kit Serial **${targetSerial}** is not yet registered in our online warranty registry. You can register your kit at \`/warranty\`, or reply **"hardware replacement"** if you have a defective unit and need an escalation ticket.`;

      return {
        handled: true,
        reply,
        toolExecuted: {
          toolName: 'check_warranty_eligibility',
          titleBn: `ওয়ারেন্টি এলিজিবিলিটি যাচাই (${targetSerial})`,
          titleEn: `Warranty Eligibility Checked (${targetSerial})`,
          confirmedByBackend: true,
          data: { kitSerial: targetSerial, registered: Boolean(foundReg) },
        },
      };
    }

    // 4. Authenticated Customer Account & Subscription Check Tool
    const isAccountOrSubscriptionLookup =
      explicitToolRequest?.action === 'check_subscription' ||
      /(my subscription|my account|account status|আমার সাবস্ক্রিপশন|আমার অ্যাকাউন্ট|মাসিক বিল স্ট্যাটাস)/i.test(
        lower,
      );

    if (isAccountOrSubscriptionLookup) {
      const authPhone = (
        explicitToolRequest?.phone ||
        customerContext?.customerPhone ||
        ''
      ).trim();
      const authEmail = (customerContext?.customerEmail || '').trim().toLowerCase();

      if (!authPhone && !authEmail) {
        const reply =
          language === 'bn'
            ? 'আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। নিরাপত্তার স্বার্থে আপনার অ্যাকাউন্ট ও সাবস্ক্রিপশন তথ্য দেখার জন্য অনুগ্রহ করে আপনার নিবন্ধিত **মোবাইল নম্বর** বা **Order/Kit ID** প্রদান করুন।'
            : "I am DEVSPARK LINK (DSLink)'s AI Assistant. For security, please provide your registered **phone number** or **Order/Kit ID** to verify and check your subscription account.";
        return {
          handled: true,
          reply,
          toolExecuted: {
            toolName: 'check_account_and_subscription',
            titleBn: 'অ্যাকাউন্ট ভেরিফিকেশন প্রয়োজন',
            titleEn: 'Account Verification Required',
            confirmedByBackend: true,
          },
        };
      }

      const subStore = getSubscriberBillingStore ? getSubscriberBillingStore() : null;
      const subscribers: any[] = Array.isArray(subStore?.subscribers)
        ? subStore.subscribers
        : [];
      const matchedSub = subscribers.find((s) => {
        const p = String(s.phone || s.whatsapp || '').replace(/\D/g, '');
        const qP = authPhone.replace(/\D/g, '');
        const e = String(s.email || '').trim().toLowerCase();
        return (qP.length >= 8 && p.endsWith(qP.slice(-8))) || (authEmail && e === authEmail);
      });

      if (matchedSub) {
        const reply =
          language === 'bn'
            ? [
                `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার যাচাইকৃত সাবস্ক্রিপশন তথ্য নিচে দেওয়া হলো:`,
                `• **গ্রাহক:** ${matchedSub.customerName || matchedSub.name || 'Verified Subscriber'}`,
                `• **কিট মডেল / ভ্যারিয়েন্ট:** ${matchedSub.kitModelName || matchedSub.kitCategory || 'Starlink Kit'}`,
                `• **সক্রিয় প্ল্যান:** ${matchedSub.packageName || 'Starlink Monthly Plan'} (${formatBdt(Number(matchedSub.monthlyFeeBdt) || 4200)}/মাস)`,
                `• **সাবস্ক্রিপশন স্ট্যাটাস:** **${matchedSub.status || 'Active'}**`,
              ].join('\n')
            : [
                `I am DEVSPARK LINK (DSLink)'s AI Assistant. Here is your verified subscription summary:`,
                `• **Subscriber:** ${matchedSub.customerName || matchedSub.name || 'Verified Subscriber'}`,
                `• **Kit Model / Variant:** ${matchedSub.kitModelName || matchedSub.kitCategory || 'Starlink Kit'}`,
                `• **Active Plan:** ${matchedSub.packageName || 'Starlink Monthly Plan'} (${formatBdt(Number(matchedSub.monthlyFeeBdt) || 4200)}/month)`,
                `• **Subscription Status:** **${matchedSub.status || 'Active'}**`,
              ].join('\n');

        return {
          handled: true,
          reply,
          toolExecuted: {
            toolName: 'check_account_and_subscription',
            titleBn: 'সাবস্ক্রিপশন অ্যাকাউন্ট যাচাইকৃত',
            titleEn: 'Subscription Account Verified',
            confirmedByBackend: true,
          },
        };
      }
    }

    // 5. Confirmed Backend Customer Order Creation Tool
    if (explicitToolRequest?.action === 'create_order') {
      const custName = String(
        explicitToolRequest.customerName || customerContext?.customerName || '',
      ).trim();
      const custPhone = String(
        explicitToolRequest.phone || customerContext?.customerPhone || '',
      ).trim();
      const custAddress = String(
        explicitToolRequest.deliveryAddress ||
          (customerContext as any)?.deliveryAddress ||
          '',
      ).trim();

      if (
        explicitToolRequest.confirmed === false ||
        !custName ||
        !custPhone ||
        !custAddress
      ) {
        const summary = buildOrderSummaryAndWhatsAppHandoff(kb, {
          productId: explicitToolRequest.productId,
          quantity: explicitToolRequest.quantity,
          planId: explicitToolRequest.planId,
          customerName: custName || undefined,
          customerPhone: custPhone || undefined,
          deliveryAddress: custAddress || undefined,
          language,
        });
        const reply =
          language === 'bn'
            ? 'অর্ডারটি ব্যাকএন্ডে সাবমিট করার আগে অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর ও সম্পূর্ণ ডেলিভারি ঠিকানা নিশ্চিত করুন।'
            : 'Before submitting the order in the backend, please confirm your name, mobile number, and full delivery address.';
        return {
          handled: true,
          reply,
          orderSummary: summary,
          toolExecuted: {
            toolName: 'create_customer_order',
            titleBn: 'অর্ডার কনফার্মেশন প্রয়োজন',
            titleEn: 'Order Confirmation Required',
            confirmedByBackend: true,
          },
        };
      }

      const orders = getInMemoryOrders ? getInMemoryOrders() : [];
      const newOrderId = `DSL-AI-${Date.now().toString().slice(-6)}`;
      const summary = buildOrderSummaryAndWhatsAppHandoff(kb, {
        productId: explicitToolRequest.productId,
        quantity: explicitToolRequest.quantity,
        planId: explicitToolRequest.planId,
        customerName: custName,
        customerPhone: custPhone,
        deliveryAddress: custAddress,
        language,
        createdOrderId: newOrderId,
      });

      const nowIso = new Date().toISOString();
      const newOrderRecord = {
        id: newOrderId,
        orderId: newOrderId,
        customerName: custName,
        customerPhone: custPhone,
        phone: custPhone,
        mobile: custPhone,
        address: custAddress,
        deliveryAddress: custAddress,
        countryCode: 'BD',
        currency: 'BDT',
        productId: summary.productId,
        productName: summary.productNameEn,
        quantity: summary.quantity,
        selectedPlanId: summary.planId,
        selectedPlanName: summary.planNameEn,
        totalBdt: summary.firstMonthPayableBdt,
        totalAmount: summary.firstMonthPayableBdt,
        orderTotalAmount: summary.firstMonthPayableBdt,
        orderTotalBdt: summary.firstMonthPayableBdt,
        status: 'Awaiting Payment',
        orderStatus: 'Awaiting Payment',
        paymentStatus: 'Awaiting Payment',
        source: 'dslink_ai_support_agent',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const saveRes = await persistOrderToSupabase(newOrderRecord);
      if (
        (process.env.VERCEL === '1' && !saveRes.configured) ||
        (saveRes.configured && !saveRes.success)
      ) {
        const reply =
          language === 'bn'
            ? 'এই মুহূর্তে সরাসরি চ্যাট থেকে অর্ডার সংরক্ষণ করা যাচ্ছে না। অনুগ্রহ করে [চেকআউট পেজে](/checkout) গিয়ে নিরাপদভাবে অর্ডার ও DSLink Pay সম্পন্ন করুন।'
            : 'Unable to save this order directly from chat right now. Please complete your order safely on the [Checkout page](/checkout) with DSLink Pay.';
        return {
          handled: true,
          reply,
          dynamicCards: { showCheckoutAction: true },
        };
      }

      orders.unshift(newOrderRecord);
      persistLocalStore();

      const reply =
        language === 'bn'
          ? `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার অর্ডারটি আমাদের সিস্টেমে সংরক্ষিত হয়েছে! **Order ID: ${newOrderId}**। পেমেন্ট সম্পন্ন করতে [চেকআউট / পেমেন্ট পেজে](/track?orderId=${encodeURIComponent(
              newOrderId,
            )}) যান অথবা নিচের অর্ডার সামারি দেখুন:`
          : `I am DEVSPARK LINK (DSLink)'s AI Assistant. Your order has been saved! **Order ID: ${newOrderId}**. Review your summary below or track it on [Order Tracking](/track?orderId=${encodeURIComponent(
              newOrderId,
            )}):`;

      return {
        handled: true,
        reply,
        orderSummary: summary,
        toolExecuted: {
          toolName: 'create_customer_order',
          titleBn: `অর্ডার তৈরি হয়েছে (${newOrderId})`,
          titleEn: `Order Created (${newOrderId})`,
          confirmedByBackend: true,
          data: { orderId: newOrderId, totalBdt: summary.firstMonthPayableBdt },
        },
      };
    }

    return { handled: false };
  };

  // Public Knowledge Base JSON endpoint (Powers /faq, /help, and /support — never exposes internalSop)
  app.get('/api/knowledge-base', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const synced = syncKnowledgeBaseWithPricingCatalog(
      getKnowledgeBasePublished(),
      serverPricingCatalog.products,
    );
    setKnowledgeBasePublished(synced);

    const publicKb = sanitizePublicKnowledgeBase(synced);
    const rentalQuotes = calculateRentalQuotes(publicKb.rental, publicKb.plans);
    const autoSyncConnected = isMetaGraphAutoSyncConfigured();

    const payload: PublicKnowledgeBaseResponse = {
      kb: publicKb,
      rentalQuotes,
      metaIntegration: {
        publicFaqUrl: 'https://devsparksoft.com.bd/faq',
        publicHelpUrl: 'https://devsparksoft.com.bd/help',
        txtExportUrl:
          'https://devsparksoft.com.bd/api/knowledge-base/export.txt',
        autoSyncConnected,
        syncModeLabelBn: autoSyncConnected
          ? 'Meta Graph API অটো-সিঙ্ক সংযুক্ত'
          : 'ম্যানুয়াল URL ও TXT এক্সপোর্ট মোড (Meta Business Suite-এ /faq URL বা .txt ফাইল যোগ করুন)',
        syncModeLabelEn: autoSyncConnected
          ? 'Meta Graph API Auto-Sync Connected'
          : 'Manual URL & TXT Export Mode (Add /faq URL or upload .txt in Meta Business Suite)',
      },
    };

    return res.json({
      success: true,
      ...payload,
    });
  });

  // Public Customer-Safe .txt Export for Meta Business AI Agent Knowledge upload
  app.get('/api/knowledge-base/export.txt', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="DevSpark-Link-Public-FAQ-Knowledge-Base.txt"',
    );
    const synced = syncKnowledgeBaseWithPricingCatalog(
      getKnowledgeBasePublished(),
      serverPricingCatalog.products,
    );
    setKnowledgeBasePublished(synced);
    const txt = formatPublicKnowledgeBaseTxt(synced);
    return res.status(200).send(txt);
  });

  // Admin Knowledge Base endpoint
  app.get('/api/admin/knowledge-base', (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Admin authorization required.',
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    const published = syncKnowledgeBaseWithPricingCatalog(
      getKnowledgeBasePublished(),
      serverPricingCatalog.products,
    );
    setKnowledgeBasePublished(published);
    const draft = getKnowledgeBaseDraft();
    const autoSyncConnected = isMetaGraphAutoSyncConfigured();

    return res.json({
      success: true,
      published,
      draft,
      rentalQuotesPublished: calculateRentalQuotes(
        published.rental,
        published.plans,
      ),
      rentalQuotesDraft: calculateRentalQuotes(draft.rental, draft.plans),
      metaIntegration: {
        publicFaqUrl: 'https://devsparksoft.com.bd/faq',
        publicHelpUrl: 'https://devsparksoft.com.bd/help',
        txtExportUrl: '/api/knowledge-base/export.txt',
        autoSyncConnected,
        syncModeLabelBn: autoSyncConnected
          ? 'Meta Graph API অটো-সিঙ্ক সক্রিয়'
          : 'ম্যানুয়াল ওয়েবসাইট URL (/faq) ও TXT আপলোড মোড (অটো-সিঙ্ক সংযুক্ত নয়)',
      },
    });
  });

  // Save Draft Knowledge Base for Admin Preview
  app.put('/api/admin/knowledge-base/draft', (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Admin authorization required.',
      });
    }
    const incoming = req.body?.kb || req.body || {};
    const currentDraft = getKnowledgeBaseDraft();
    const nowIso = new Date().toISOString();

    const nextDraft: DSLinkKnowledgeBaseRecord = {
      ...currentDraft,
      ...(incoming.brand
        ? { brand: { ...currentDraft.brand, ...incoming.brand } }
        : {}),
      ...(Array.isArray(incoming.kits) ? { kits: incoming.kits } : {}),
      ...(Array.isArray(incoming.plans) ? { plans: incoming.plans } : {}),
      ...(incoming.rental
        ? { rental: { ...currentDraft.rental, ...incoming.rental } }
        : {}),
      ...(incoming.deliveryAndInstallation
        ? {
            deliveryAndInstallation: {
              ...currentDraft.deliveryAndInstallation,
              ...incoming.deliveryAndInstallation,
            },
          }
        : {}),
      ...(Array.isArray(incoming.recommendationRules)
        ? { recommendationRules: incoming.recommendationRules }
        : {}),
      ...(incoming.announcement
        ? {
            announcement: {
              ...currentDraft.announcement,
              ...incoming.announcement,
            },
          }
        : {}),
      ...(incoming.policies
        ? { policies: { ...currentDraft.policies, ...incoming.policies } }
        : {}),
      ...(Array.isArray(incoming.faqs) ? { faqs: incoming.faqs } : {}),
      ...(incoming.internalSop
        ? {
            internalSop: {
              ...currentDraft.internalSop,
              ...incoming.internalSop,
            },
          }
        : {}),
      status: 'draft',
      updatedAt: nowIso,
    };

    nextDraft.faqs = buildDynamicPublicFaqs(nextDraft, nextDraft.faqs);
    setKnowledgeBaseDraft(nextDraft);
    persistLocalStore();

    return res.json({
      success: true,
      draft: nextDraft,
      rentalQuotesDraft: calculateRentalQuotes(
        nextDraft.rental,
        nextDraft.plans,
      ),
    });
  });

  // Publish Knowledge Base
  app.post('/api/admin/knowledge-base/publish', (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Admin authorization required to publish Knowledge Base.',
      });
    }
    const incoming = req.body?.kb || null;
    const sourceRecord = incoming
      ? {
          ...getKnowledgeBaseDraft(),
          ...incoming,
        }
      : getKnowledgeBaseDraft();

    const nowIso = new Date().toISOString();
    const nextVersion = (getKnowledgeBasePublished().version || 1) + 1;

    if (Array.isArray(sourceRecord.kits)) {
      for (const kit of sourceRecord.kits) {
        const numericPrice = Math.max(
          0,
          Math.round(Number(kit.oneTimePriceBdt) || 0),
        );
        kit.oneTimePriceBdt = numericPrice;
        if (kit.productId && serverPricingCatalog.products[kit.productId]) {
          serverPricingCatalog.products[kit.productId] = {
            ...serverPricingCatalog.products[kit.productId],
            price: numericPrice,
          };
        }
      }
    }

    if (sourceRecord.rental) {
      const actFee = Math.max(
        0,
        Math.round(Number(sourceRecord.rental.activationFeeBdt) || 0),
      );
      const monthlyRent = Math.max(
        0,
        Math.round(Number(sourceRecord.rental.monthlyKitRentBdt) || 0),
      );
      sourceRecord.rental.activationFeeBdt = actFee;
      sourceRecord.rental.monthlyKitRentBdt = monthlyRent;
      const rentalProdId =
        sourceRecord.rental.productId || 'starlink-rental-kit';
      if (serverPricingCatalog.products[rentalProdId]) {
        serverPricingCatalog.products[rentalProdId] = {
          ...serverPricingCatalog.products[rentalProdId],
          price: actFee,
        };
      }
    }

    if (Array.isArray(sourceRecord.plans)) {
      for (const plan of sourceRecord.plans) {
        plan.monthlyPriceBdt = Math.max(
          0,
          Math.round(Number(plan.monthlyPriceBdt) || 0),
        );
      }
    }

    serverPricingCatalog.version += 1;
    serverPricingCatalog.updatedAt = nowIso;

    const nextPublished: DSLinkKnowledgeBaseRecord = {
      ...sourceRecord,
      version: nextVersion,
      effectiveDate: '2 December 2026',
      status: 'published',
      updatedAt: nowIso,
      publishedAt: nowIso,
    };

    nextPublished.faqs = buildDynamicPublicFaqs(
      nextPublished,
      nextPublished.faqs,
    );

    setKnowledgeBasePublished(nextPublished);
    setKnowledgeBaseDraft({ ...nextPublished, status: 'draft' });
    persistLocalStore();

    if (recordAuditLog) {
      recordAuditLog(
        'knowledge_base_published',
        String(req.headers['x-admin-email'] || 'admin'),
        `kb_v${nextVersion}`,
        { version: nextVersion },
      );
    }

    return res.json({
      success: true,
      published: nextPublished,
      draft: getKnowledgeBaseDraft(),
      pricing: serverPricingCatalog,
      rentalQuotesPublished: calculateRentalQuotes(
        nextPublished.rental,
        nextPublished.plans,
      ),
    });
  });

  // ============================================================================
  // Unified Support Ticket & WhatsApp Escalation APIs (Sections 4, 6, 7, 8)
  // ============================================================================

  // Direct Support Ticket Creation / Escalation Endpoint
  app.post('/api/support/tickets', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body || {};
    const issueSummary = String(
      body.issueSummary || body.message || 'Customer requested human support',
    ).trim();

    if (!issueSummary) {
      return res.status(400).json({
        success: false,
        error: 'Issue summary is required to create a support ticket.',
      });
    }

    const evaluation = evaluateTicketEscalationNeed({
      message: issueSummary,
      forceEscalate: true,
      explicitCategory: body.issueCategory,
    });

    const { language } = detectCustomerLanguage(issueSummary);

    const { ticket, reused } = createOrReuseSupportTicket({
      customerName: body.customerName,
      authenticatedCustomerId: body.authenticatedCustomerId,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail,
      orderId: body.orderId || evaluation.extractedOrderId,
      productOrService: body.productOrService || evaluation.productOrService,
      issueCategory: body.issueCategory || evaluation.issueCategory,
      issueSummary,
      troubleshootingPerformed:
        body.troubleshootingPerformed ||
        (language === 'bn'
          ? evaluation.troubleshootingSummaryBn
          : evaluation.troubleshootingSummaryEn),
      relevantErrorMessages:
        body.relevantErrorMessages || evaluation.extractedErrorMessages,
      conversationReference:
        body.conversationReference || `CONV-${Date.now().toString(36).toUpperCase()}`,
      conversationHistory: body.conversationHistory,
    });

    return res.status(reused ? 200 : 201).json({
      success: true,
      reused,
      ticket,
      escalationMessage: buildHumanEscalationAnnouncementText(
        ticket.ticketId,
        language,
      ),
    });
  });

  // Public/Reference Ticket Lookup (Requires matching accessToken `ref` or admin auth so other customers' private info is never exposed)
  app.get('/api/support/tickets/:ticketId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ticketId = String(req.params.ticketId || '')
      .trim()
      .toUpperCase();
    const refToken = String(req.query.ref || '').trim();
    const isAdmin = isAuthorizedAdminRequest(req);

    const found = ticketsList().find(
      (t) => t.ticketId.toUpperCase() === ticketId,
    );

    if (!found) {
      return res.status(404).json({
        success: false,
        error: `Support ticket ${ticketId} not found.`,
      });
    }

    if (!isAdmin && found.accessToken !== refToken) {
      return res.status(403).json({
        success: false,
        error:
          'Valid ticket security reference token or administrator authorization is required.',
      });
    }

    const publicSafeTicket = isAdmin
      ? found
      : {
          ticketId: found.ticketId,
          productOrService: found.productOrService,
          issueCategory: found.issueCategory,
          issueSummary: found.issueSummary,
          troubleshootingPerformed: found.troubleshootingPerformed,
          status: found.status,
          createdAt: found.createdAt,
          updatedAt: found.updatedAt,
          secureTicketUrl: found.secureTicketUrl,
          whatsappUrl: found.whatsappUrl,
        };

    return res.json({
      success: true,
      ticket: publicSafeTicket,
    });
  });

  // Record WhatsApp Handoff Event when customer clicks "WhatsApp-এ কথা বলুন" (Section 7)
  // NOTE: Sets status to "WhatsApp Handoff Initiated" — NEVER marks message as delivered or ticket as resolved merely because link was opened!
  app.post('/api/support/tickets/:ticketId/handoff', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ticketId = String(req.params.ticketId || '')
      .trim()
      .toUpperCase();
    const found = ticketsList().find(
      (t) => t.ticketId.toUpperCase() === ticketId,
    );

    if (!found) {
      return res.status(404).json({
        success: false,
        error: `Support ticket ${ticketId} not found.`,
      });
    }

    const nowIso = new Date().toISOString();
    // Only transition from initial states to "WhatsApp Handoff Initiated" — never auto-resolve
    if (
      found.status === 'Awaiting Human Support' ||
      found.status === 'AI Investigating'
    ) {
      found.status = 'WhatsApp Handoff Initiated';
    }
    found.updatedAt = nowIso;
    found.handoffEvents.push({
      timestamp: nowIso,
      channel: 'whatsapp',
      actor: 'customer',
      note: 'Customer clicked WhatsApp handoff link (awaiting verified human agent response; not marked delivered or resolved).',
    });

    persistLocalStore();

    if (recordAuditLog) {
      recordAuditLog(
        'support_ticket_whatsapp_handoff_initiated',
        found.authenticatedCustomerId,
        found.ticketId,
        { status: found.status },
      );
    }

    return res.json({
      success: true,
      ticket: found,
    });
  });

  // Admin Support Dashboard: List & Search All Escalated Tickets (Section 8)
  app.get('/api/admin/support/tickets', (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Admin authorization required.',
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    const q = String(req.query.q || '')
      .trim()
      .toLowerCase();
    const statusFilter = String(req.query.status || '').trim();

    const all = ticketsList();
    const filtered = all.filter((t) => {
      if (statusFilter && statusFilter !== 'ALL' && t.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.issueSummary.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.orderId.toLowerCase().includes(q) ||
        t.issueCategory.toLowerCase().includes(q) ||
        t.assignedAgent.toLowerCase().includes(q)
      );
    });

    return res.json({
      success: true,
      tickets: filtered,
      totalCount: all.length,
      statuses: DSLINK_TICKET_STATUSES,
    });
  });

  // Admin Support Dashboard: Update Ticket Status, Assign Agent, or Add Internal Note (Section 8)
  app.put('/api/admin/support/tickets/:ticketId', (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Admin authorization required.',
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    const ticketId = String(req.params.ticketId || '')
      .trim()
      .toUpperCase();
    const found = ticketsList().find(
      (t) => t.ticketId.toUpperCase() === ticketId,
    );

    if (!found) {
      return res.status(404).json({
        success: false,
        error: `Support ticket ${ticketId} not found.`,
      });
    }

    const { status, assignedAgent, internalNote } = req.body || {};
    const adminActor =
      String(req.headers['x-admin-email'] || 'Support Admin').trim();
    const nowIso = new Date().toISOString();

    if (
      status &&
      (DSLINK_TICKET_STATUSES as readonly string[]).includes(String(status))
    ) {
      found.status = status as DSLinkSupportTicketStatus;
    }

    if (typeof assignedAgent === 'string' && assignedAgent.trim()) {
      found.assignedAgent = assignedAgent.trim().slice(0, 120);
    }

    if (typeof internalNote === 'string' && internalNote.trim()) {
      found.internalNotes.unshift({
        id: `note-${Date.now()}`,
        author: adminActor,
        note: internalNote.trim().slice(0, 1000),
        createdAt: nowIso,
      });
    }

    found.updatedAt = nowIso;
    persistLocalStore();

    if (recordAuditLog) {
      recordAuditLog('support_ticket_updated_by_admin', adminActor, found.ticketId, {
        status: found.status,
        assignedAgent: found.assignedAgent,
      });
    }

    return res.json({
      success: true,
      ticket: found,
    });
  });

  // Helper to build context-aware dynamic cards when customer asks about products, recommendations, or plans
  const buildContextualDynamicCards = (
    kb: DSLinkKnowledgeBaseRecord,
    userMessage: string,
  ): DSLinkDynamicChatCards | undefined => {
    const lower = userMessage.toLowerCase();
    const wantsProducts =
      /(দাম|কত|price|kit|কিট|mini|standard|4x|recommend|কোনটা|কোন কিট|কিনতে|buy|hardware|হার্ডওয়্যার|রেন্টাল|rental)/i.test(
        lower,
      );
    const wantsPlans =
      /(প্ল্যান|plan|মাসিক|monthly|roam|রোমিং|রোম|সাবস্ক্রিপশন|subscription|12,000|25,000|4,200|6,000|compare|তুলনা|পার্থক্য)/i.test(
        lower,
      );

    if (!wantsProducts && !wantsPlans) return undefined;

    const cards: DSLinkDynamicChatCards = {};
    if (wantsProducts) {
      cards.productRecommendations = kb.kits.slice(0, 4).map((kit) => {
        const isIntl =
          kit.category === 'international' ||
          kit.id === 'starlink-mini-kit' ||
          kit.id === 'starlink-standard-4x';
        const defaultPlan = isIntl
          ? kb.plans.find((p) => p.id === 'roam-unlimited-standard') || kb.plans[0]
          : kb.plans.find((p) => p.id === 'residential-lite') || kb.plans[0];
        return {
          productId: kit.id,
          nameBn: kit.nameBn,
          nameEn: kit.nameEn,
          category: 'purchase',
          oneTimePriceBdt: kit.oneTimePriceBdt,
          monthlyRentBdt: 0,
          bestForBn: kit.bestForBn,
          bestForEn: kit.bestForEn,
          recommendedPlanId: defaultPlan.id,
          recommendedPlanNameBn: defaultPlan.nameBn,
          recommendedPlanPriceBdt: defaultPlan.monthlyPriceBdt,
        };
      });
    }

    if (wantsPlans) {
      cards.subscriptionComparison = kb.plans.map((p) => ({
        id: p.id,
        nameBn: p.nameBn,
        nameEn: p.nameEn,
        monthlyPriceBdt: p.monthlyPriceBdt,
        planType: p.planType,
        usageScopeBn: p.usageScopeBn,
        usageScopeEn: p.usageScopeEn,
      }));
    }

    return cards;
  };

  // Stream a completed or progressive response via SSE
  const streamPayloadViaSse = async (
    req: express.Request,
    res: express.Response,
    payload: DSLinkAIChatResponsePayload,
    liveStreamGenerator?: () => AsyncGenerator<string, string, unknown>,
  ) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    let clientAborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
    });

    const writeSse = (eventObj: Record<string, any>) => {
      if (clientAborted || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(eventObj)}\n\n`);
    };

    writeSse({
      type: 'meta',
      language: payload.language,
      kbVersion: payload.kbVersion,
    });

    let accumulatedText = '';

    if (liveStreamGenerator) {
      try {
        for await (const chunkText of liveStreamGenerator()) {
          if (clientAborted) break;
          if (chunkText) {
            accumulatedText += chunkText;
            writeSse({ type: 'delta', text: chunkText });
          }
        }
      } catch {
        // Fallback to deterministic reply if live stream errors mid-way
      }
    }

    if (!accumulatedText.trim() && !clientAborted) {
      // Stream verified text in smooth multi-word semantic tokens (natural cadence, never single-character delay)
      const fullText = scrubOutdatedPriceMentions(payload.reply);
      const tokens = fullText.match(/\S+\s*/g) || [fullText];
      const chunkSize = 4;
      for (let i = 0; i < tokens.length; i += chunkSize) {
        if (clientAborted) break;
        const delta = tokens.slice(i, i + chunkSize).join('');
        accumulatedText += delta;
        writeSse({ type: 'delta', text: delta });
        if (i + chunkSize < tokens.length) {
          await new Promise((r) => setTimeout(r, 16));
        }
      }
    }

    if (!clientAborted && !res.writableEnded) {
      const finalPayload: DSLinkAIChatResponsePayload = {
        ...payload,
        reply: scrubOutdatedPriceMentions(accumulatedText || payload.reply),
      };
      writeSse({ type: 'done', payload: finalPayload });
      res.end();
    }
  };

  // ============================================================================
  // Unified AI Support Agent Chat & Website Tools Endpoint (/api/ai/chat & /api/ai/chat/stream)
  // ============================================================================
  const handleUnifiedAIChatRequest = async (
    req: express.Request,
    res: express.Response,
    forceStream = false,
  ) => {
    const wantsStream =
      forceStream ||
      Boolean(req.body?.stream) ||
      String(req.headers.accept || '').includes('text/event-stream');

    if (!wantsStream) {
      res.setHeader('Cache-Control', 'no-store');
    }

    const message = String(req.body?.message || '').trim();
    const explicitOrderRequest = req.body?.orderRequest || undefined;
    const explicitToolRequest = req.body?.toolRequest || undefined;
    const customerContext = req.body?.customerContext || undefined;
    const conversationReference =
      String(req.body?.conversationReference || '').trim() ||
      `CONV-${Date.now().toString(36).toUpperCase()}`;
    const conversationHistory: DSLinkSupportConversationTurn[] = Array.isArray(
      req.body?.conversationHistory,
    )
      ? req.body.conversationHistory
      : [];
    const previewDraft =
      Boolean(req.body?.useDraftPreview) && isAuthorizedAdminRequest(req);

    if (!message && !explicitOrderRequest && !explicitToolRequest) {
      return res.status(400).json({
        success: false,
        error: 'অনুগ্রহ করে আপনার প্রশ্নটি লিখুন / Please enter a question.',
      });
    }

    const activeKb = previewDraft
      ? getKnowledgeBaseDraft()
      : syncKnowledgeBaseWithPricingCatalog(
          getKnowledgeBasePublished(),
          serverPricingCatalog.products,
        );

    if (!previewDraft) {
      setKnowledgeBasePublished(activeKb);
    }

    const preferredLanguage: 'bn' | 'en' =
      req.body?.preferredLanguage === 'en' ? 'en' : 'bn';
    const { language, inputScript } = detectCustomerLanguage(
      message,
      preferredLanguage,
    );

    // STEP 1: Check if an escalation ticket is required under Section 3 & Section 4
    const escalationEval = evaluateTicketEscalationNeed({
      message,
      forceEscalate:
        Boolean(req.body?.forceEscalate) ||
        explicitToolRequest?.action === 'create_ticket',
      explicitCategory: explicitToolRequest?.issueCategory,
    });

    if (escalationEval.shouldEscalate && !previewDraft) {
      const { ticket, reused } = createOrReuseSupportTicket({
        customerName: customerContext?.customerName,
        authenticatedCustomerId: customerContext?.authenticatedCustomerId,
        customerPhone: customerContext?.customerPhone,
        customerEmail: customerContext?.customerEmail,
        orderId:
          customerContext?.orderId || escalationEval.extractedOrderId || 'N/A',
        productOrService: escalationEval.productOrService,
        issueCategory: escalationEval.issueCategory,
        issueSummary: explicitToolRequest?.issueSummary || message,
        troubleshootingPerformed:
          language === 'bn'
            ? escalationEval.troubleshootingSummaryBn
            : escalationEval.troubleshootingSummaryEn,
        relevantErrorMessages: escalationEval.extractedErrorMessages,
        conversationReference,
        conversationHistory,
      });

      const baseEscalationText = buildHumanEscalationAnnouncementText(
        ticket.ticketId,
        language,
      );

      const escalationReply =
        escalationEval.issueCategory === 'Technical Troubleshooting'
          ? language === 'bn'
            ? [
                `আমি DEVSPARK LINK (DSLink)-এর AI সহকারী। আপনার Starlink কাজ না করলে প্রাথমিক ট্রাবলশুটিং হিসেবে নিচের ৩টি বিষয় দ্রুত যাচাই করুন:`,
                ``,
                `১. **আকাশের ক্লিয়ার ভিউ (Obstructions):** Starlink App-এর *Obstructions* অপশনে দেখুন অ্যান্টেনার উপরে গাছ, ছাদ বা দেয়ালের কোনো বাধা আছে কি না (১১০° উন্মুক্ত আকাশ প্রয়োজন)।`,
                `২. **কেবল ল্যাচ ও পাওয়ার রিস্টার্ট:** অ্যান্টেনা এবং রাউটারের নিচের কেবলটি শক্তভাবে লক আছে কি না দেখুন, এরপর পাওয়ার প্লাগ খুলে ৩০ সেকেন্ড অপেক্ষা করে পুনরায় চালু করুন।`,
                `৩. **Starlink App স্ট্যাটাস:** অ্যাপে *Offline*, *Searching*, নাকি *Disconnected* দেখাচ্ছে তা লক্ষ্য করুন।`,
                ``,
                baseEscalationText,
              ].join('\n')
            : [
                `I am DEVSPARK LINK (DSLink)'s AI Assistant. Since your Starlink is not working, please check these 3 immediate troubleshooting steps:`,
                ``,
                `1. **Clear Sky View (Obstructions):** Open the Starlink App → *Obstructions* to ensure the dish has an unobstructed 110° view of the sky.`,
                `2. **Cable Latch & Power Cycle:** Verify the cable is firmly seated at both the dish and router, then unplug power for 30 seconds and plug it back in.`,
                `3. **Starlink App Status:** Check whether the app shows *Offline*, *Searching*, or *Disconnected*.`,
                ``,
                baseEscalationText,
              ].join('\n')
          : baseEscalationText;

      const payload: DSLinkAIChatResponsePayload = {
        success: true,
        reply: escalationReply,
        language,
        inputScript,
        clarifyingQuestionAsked: false,
        kbVersion: activeKb.version,
        effectiveDate: activeKb.effectiveDate,
        ticket,
        toolExecuted: {
          toolName: 'create_escalation_ticket',
          titleBn: reused
            ? `বিদ্যমান সাপোর্ট টিকিট লোড হয়েছে (${ticket.ticketId})`
            : `সাপোর্ট টিকিট তৈরি হয়েছে (${ticket.ticketId})`,
          titleEn: reused
            ? `Loaded Existing Support Ticket (${ticket.ticketId})`
            : `Support Ticket Created (${ticket.ticketId})`,
          confirmedByBackend: true,
          data: {
            ticketId: ticket.ticketId,
            category: ticket.issueCategory,
            status: ticket.status,
            reused,
          },
        },
        whatsappSalesUrl: ticket.whatsappUrl,
        announcementVideoUrl: activeKb.announcement.officialVideoUrl,
      };

      if (wantsStream) {
        return streamPayloadViaSse(req, res, payload);
      }
      return res.json(payload);
    }

    // STEP 2: Execute authorized website backend tools (Cart, Order Lookup, Payment/Invoice Lookup, Warranty, Subscription, Order Creation)
    const toolResult = await executeAuthorizedWebsiteTools({
      message,
      language,
      kb: activeKb,
      customerContext,
      explicitToolRequest,
    });

    if (toolResult.handled && toolResult.reply) {
      const payload: DSLinkAIChatResponsePayload = {
        success: true,
        reply: scrubOutdatedPriceMentions(toolResult.reply),
        language,
        inputScript,
        clarifyingQuestionAsked: true,
        kbVersion: activeKb.version,
        effectiveDate: activeKb.effectiveDate,
        ...(toolResult.orderSummary
          ? { orderSummary: toolResult.orderSummary }
          : {}),
        ...(toolResult.clientAction
          ? { clientAction: toolResult.clientAction }
          : {}),
        ...(toolResult.toolExecuted
          ? { toolExecuted: toolResult.toolExecuted }
          : {}),
        ...(toolResult.dynamicCards
          ? { dynamicCards: toolResult.dynamicCards }
          : {}),
        whatsappSalesUrl: activeKb.brand.whatsappUrl,
        announcementVideoUrl: activeKb.announcement.officialVideoUrl,
      };
      if (wantsStream) {
        return streamPayloadViaSse(req, res, payload);
      }
      return res.json(payload);
    }

    // STEP 3: Knowledge Base Q&A, Published Supabase FAQs, Pricing, Plan Comparison & Kit Recommendation
    const deterministic = buildDeterministicKnowledgeBaseAnswer(
      activeKb,
      message,
      language,
      explicitOrderRequest,
    );
    const contextualCards = buildContextualDynamicCards(activeKb, message);

    // Load published FAQs from Supabase (cached & fault-tolerant; never requires Gemini)
    const supabaseFaqs: SupabaseKnowledgeBaseFaq[] = await fetchPublishedFaqsFromSupabase().catch(() => []);
    const unifiedFaqs: UnifiedPublishedFaq[] = [
      ...supabaseFaqs.map((f) => ({
        id: f.id,
        questionBn: f.question_bn,
        questionEn: f.question_en,
        answerBn: f.answer_bn,
        answerEn: f.answer_en,
        keywords: f.keywords || [],
      })),
      ...buildDynamicPublicFaqs(activeKb).map((f) => ({
        id: f.id,
        questionBn: f.qBn,
        questionEn: f.qEn,
        answerBn: f.aBn,
        answerEn: f.aEn,
        keywords: [],
      })),
    ];

    const matchedFaqs = matchPublishedFaqs(unifiedFaqs, message);
    const matchedSpecificRule = deterministic.matchedSpecificIntent !== false;

    // If no specific catalog rule matched, answer directly from published FAQs when matched,
    // or offer written support if neither a published FAQ nor Gemini can answer.
    let baselineReply = deterministic.reply;
    let answeredFromPublishedFaq = false;
    if (!matchedSpecificRule) {
      if (matchedFaqs.length > 0) {
        baselineReply = buildFaqFallbackReply(matchedFaqs, language, activeKb.brand.whatsappUrl);
        answeredFromPublishedFaq = true;
      } else {
        baselineReply = buildFaqFallbackReply([], language, activeKb.brand.whatsappUrl);
      }
    }

    const geminiApiKey = String(process.env.GEMINI_API_KEY || '').trim();
    const isGreetingOrExactCatalogQuery =
      answeredFromPublishedFaq ||
      /^(hello|hi|hey|good morning|good afternoon|good evening|assalamu alaikum|salam|slm|hlw|আসসালামু আলাইকুম|সালাম|হ্যালো|হাই|কেমন আছেন|কি অবস্থা|ভাই|হেল্প|help)$/i.test(
        message.replace(/[?!.,।]/g, '').trim(),
      ) ||
      /(mini|মিনি|standard\s*4x|4x|স্ট্যান্ডার্ড|rental|রেন্টাল|ভাড়া|roam|রোম|রোমিং)/i.test(
        message,
      );

    const buildSystemInstruction = () => {
      const publicTxtContext = formatPublicKnowledgeBaseTxt(activeKb);
      return [
        `You are DEVSPARK LINK (DSLink)-এর AI সহকারী (DEVSPARK LINK's AI Support Assistant) for https://devsparksoft.com.bd, operated by Dev Spark Soft Limited.`,
        `EFFECTIVE DATE: 2 December 2026. This Master Knowledge Base update overrides all previous entries, FAQs, advertisements, pricing information, and automated responses.`,
        `MANDATORY AI BEHAVIOR:`,
        `1. Identity: Always represent yourself as "DEVSPARK LINK (DSLink)-এর AI সহকারী" (in Bengali) or "DEVSPARK LINK (DSLink)'s AI Assistant" (in English). Never claim to be official Starlink support.`,
        `2. Strict Price Correction: NEVER mention or quote the outdated Standard 4X price of twelve thousand five hundred BDT under any circumstances. Current official hardware prices: Starlink Mini Bangladesh Variant ৳15,000, Starlink Mini International Variant ৳21,500, Starlink Standard 4X Bangladesh Variant ৳25,000, Starlink Standard 4X International Variant ৳41,500.`,
        `3. Language & Script: If the customer writes in Bengali OR Banglish (Romanized Bengali), respond in natural, clear Bengali script (স্বাভাবিক বাংলায়). If English, respond in English. Target language: ${language === 'bn' ? 'BENGALI (বাংলা লিপি)' : 'ENGLISH'}.`,
        `4. Separate Costs: Clearly distinguish rental fees (৳3,000 initial activation + ৳2,800/month hardware rental), hardware purchase prices, and monthly subscriptions.`,
        `5. Distinguish Roam Plans: Clearly distinguish Normal Roam Unlimited (৳12,000/month, may encounter location restrictions after ~30–60 days outside registered country; return to BD & keep online 24h recommended though not guaranteed to remove restrictions) vs. Special Long-Term Roam Unlimited (৳25,000/month, launched 2 December 2026 for continuous 12+ months/years international roaming, requires Mini International ৳21,500 or Standard 4X International ৳41,500, paid directly via customer's Starlink account, special lifetime support on new International Travel Kits from DEVSPARK LINK, subject to Starlink policies/coverage).`,
        `6. Recommendation Logic: Always ask where and how the customer intends to use Starlink before recommending a product. Never recommend rental kits for roaming.`,
        `7. AI-First Support Policy: Resolve product, pricing, cart, order, warranty, and initial troubleshooting questions directly inside the chat without immediately redirecting to WhatsApp.`,
        `8. Authoritative Published Knowledge Base (v${activeKb.version}):`,
        publicTxtContext,
        `9. Verified Baseline Answer (preserve all exact prices and policy facts from this verified calculation):`,
        baselineReply,
        `10. Order & Payment Truthfulness: NEVER claim an order has been created, confirmed, or paid unless confirmed by an executed backend tool result in the verified baseline answer. Never invent order IDs, tracking numbers, or payment receipts.`,
      ].join('\n');
    };

    const basePayload: DSLinkAIChatResponsePayload = {
      success: true,
      reply: scrubOutdatedPriceMentions(baselineReply),
      language,
      inputScript,
      clarifyingQuestionAsked: deterministic.clarifyingQuestionAsked,
      kbVersion: activeKb.version,
      effectiveDate: activeKb.effectiveDate,
      ...(deterministic.orderSummary
        ? { orderSummary: deterministic.orderSummary }
        : {}),
      ...(contextualCards ? { dynamicCards: contextualCards } : {}),
      toolExecuted: {
        toolName: 'search_knowledge_base',
        titleBn: answeredFromPublishedFaq
          ? 'প্রকাশিত DSLink FAQ থেকে যাচাইকৃত উত্তর'
          : 'নলেজ বেস ও লাইভ ক্যাটালগ যাচাইকৃত',
        titleEn: answeredFromPublishedFaq
          ? 'Answered from Published DSLink FAQs'
          : 'Knowledge Base & Live Catalog Verified',
        confirmedByBackend: true,
      },
      whatsappSalesUrl: activeKb.brand.whatsappUrl,
      announcementVideoUrl: activeKb.announcement.officialVideoUrl,
    };

    const requiresLiveAi =
      !matchedSpecificRule && !answeredFromPublishedFaq && !isGreetingOrExactCatalogQuery;

    if (requiresLiveAi && !geminiApiKey) {
      return res.status(503).json({
        success: false,
        code: 'AI_SERVICE_UNAVAILABLE',
        error:
          language === 'bn'
            ? 'AI চ্যাট সেবাটি এই মুহূর্তে উপলব্ধ নয়। অনুগ্রহ করে কিছুক্ষণ পর পুনরায় চেষ্টা করুন অথবা /support এ টিকিট জমা দিন।'
            : 'AI support assistant is temporarily unavailable. Please retry shortly or submit a support ticket at /support.',
      });
    }

    if (wantsStream) {
      if (
        geminiApiKey &&
        !explicitOrderRequest &&
        !isGreetingOrExactCatalogQuery
      ) {
        if (requiresLiveAi) {
          // Verify Gemini succeeds cleanly for open-ended queries rather than masking failures
          try {
            const ai = new GoogleGenAI({
              apiKey: geminiApiKey,
              httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
            });
            const streamResp = await Promise.race([
              ai.models.generateContentStream({
                model: 'gemini-4-hydrogen',
                contents: message,
                config: {
                  systemInstruction: buildSystemInstruction(),
                },
              }),
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('GEMINI_STREAM_TIMEOUT')), 12000),
              ),
            ]);
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader('X-Accel-Buffering', 'no');
            res.write(
              `event: meta\ndata: ${JSON.stringify({
                type: 'meta',
                language: basePayload.language,
                kbVersion: basePayload.kbVersion,
              })}\n\n`,
            );
            let total = '';
            for await (const chunk of streamResp) {
              const piece = scrubOutdatedPriceMentions(String(chunk?.text || ''));
              if (piece) {
                total += piece;
                res.write(`data: ${JSON.stringify({ type: 'delta', text: piece })}\n\n`);
              }
            }
            if (!total.trim()) {
              res.write(
                `data: ${JSON.stringify({
                  type: 'error',
                  code: 'AI_EMPTY_RESPONSE',
                  error:
                    language === 'bn'
                      ? 'AI সহকারী থেকে সম্পূর্ণ উত্তর আসেনি। অনুগ্রহ করে Retry করুন।'
                      : 'AI assistant returned an empty response. Please retry.',
                })}\n\n`,
              );
              return res.end();
            }
            res.write(
              `event: done\ndata: ${JSON.stringify({
                type: 'done',
                payload: { ...basePayload, reply: total },
              })}\n\n`,
            );
            return res.end();
          } catch (err: any) {
            // Do not log provider messages/URLs: they can contain request data.
            console.error('[DSLink AI Chat] Gemini streaming request failed:', {
              status: Number.isFinite(Number(err?.status)) ? Number(err.status) : null,
              timedOut: err?.message === 'GEMINI_STREAM_TIMEOUT',
            });
            if (!res.headersSent) {
              return res.status(503).json({
                success: false,
                code: 'AI_SERVICE_ERROR',
                error:
                  language === 'bn'
                    ? 'AI সার্ভার থেকে উত্তর পাওয়া যায়নি। অনুগ্রহ করে Retry করুন।'
                    : 'Could not reach AI assistant right now. Please click Retry.',
              });
            }
            if (!res.writableEnded) {
              res.write(
                `data: ${JSON.stringify({
                  type: 'error',
                  code: 'AI_STREAM_INTERRUPTED',
                  error:
                    language === 'bn'
                      ? 'AI সার্ভার থেকে উত্তর মাঝপথে থেমে গেছে। অনুগ্রহ করে Retry করুন।'
                      : 'AI response stream was interrupted. Please click Retry.',
                })}\n\n`,
              );
            }
            return res.end();
          }
        }
        const liveGenerator = async function* (): AsyncGenerator<
          string,
          string,
          unknown
        > {
          const ai = new GoogleGenAI({
            apiKey: geminiApiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          });
          const streamResp = await Promise.race([
            ai.models.generateContentStream({
              model: 'gemini-4-hydrogen',
              contents: message,
              config: {
                systemInstruction: buildSystemInstruction(),
              },
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('GEMINI_STREAM_TIMEOUT')), 12000),
            ),
          ]);
          let total = '';
          for await (const chunk of streamResp) {
            const piece = scrubOutdatedPriceMentions(String(chunk?.text || ''));
            if (piece) {
              total += piece;
              yield piece;
            }
          }
          return total;
        };
        return streamPayloadViaSse(req, res, basePayload, liveGenerator);
      }
      return streamPayloadViaSse(req, res, basePayload);
    }

    let finalReply = baselineReply;
    if (
      geminiApiKey &&
      !explicitOrderRequest &&
      !isGreetingOrExactCatalogQuery
    ) {
      try {
        const ai = new GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await Promise.race([
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: message,
            config: {
              systemInstruction: buildSystemInstruction(),
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('GEMINI_CALL_TIMEOUT')), 12000),
          ),
        ]);
        const candidateText = scrubOutdatedPriceMentions(
          String(response?.text || '').trim(),
        );
        if (candidateText.length > 20) {
          finalReply = candidateText;
        } else if (requiresLiveAi) {
          return res.status(503).json({
            success: false,
            code: 'AI_EMPTY_RESPONSE',
            error:
              language === 'bn'
                ? 'AI সহকারী থেকে সম্পূর্ণ উত্তর আসেনি। অনুগ্রহ করে Retry করুন।'
                : 'AI assistant returned an empty response. Please retry.',
          });
        }
      } catch (aiErr: any) {
        if (requiresLiveAi) {
          console.error('[DSLink AI Chat] Gemini error:', aiErr?.message || aiErr);
          return res.status(503).json({
            success: false,
            code: 'AI_SERVICE_ERROR',
            error:
              language === 'bn'
                ? 'AI চ্যাট সার্ভার সাময়িকভাবে ব্যস্ত আছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।'
                : 'AI assistant is temporarily unavailable. Please click Retry.',
          });
        }
        finalReply = baselineReply;
      }
    }

    return res.json({
      ...basePayload,
      reply: scrubOutdatedPriceMentions(finalReply),
    });
  };

  app.post('/api/ai/chat', async (req, res) => {
    try {
      await handleUnifiedAIChatRequest(req, res, false);
    } catch (err: any) {
      console.error('[DSLink AI Chat Error]:', err?.message || err);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error:
            'সার্ভারে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন। / Temporary server error. Please retry.',
        });
      }
    }
  });
  app.post('/api/ai/chat/stream', async (req, res) => {
    try {
      await handleUnifiedAIChatRequest(req, res, true);
    } catch (err: any) {
      console.error('[DSLink AI Stream Error]:', err?.message || err);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error:
            'স্ট্রিমিং সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন। / Streaming error. Please retry.',
        });
      }
    }
  });
}
