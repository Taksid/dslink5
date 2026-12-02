/**
 * Shared Top-Up Starlink, DSLink Pay Payment Method Configuration,
 * and Customer Support Chat Types & Helpers.
 */

export type TopUpPaymentMethodId =
  | 'bkash'
  | 'nagad'
  | 'upay'
  | 'rocket'
  | 'bank_transfer'
  | 'card';

export const TOP_UP_PAYMENT_METHOD_IDS: TopUpPaymentMethodId[] = [
  'bkash',
  'nagad',
  'upay',
  'rocket',
  'bank_transfer',
  'card',
];

export type StarlinkTopUpFulfillmentStatus =
  | 'not_applicable'
  | 'awaiting_payment'
  | 'queued'
  | 'processing'
  | 'completed';

export type TopUpBillingMode = 'one_time' | 'monthly';
export type TopUpKitOrigin = 'dslink' | 'external';

export interface TopUpPaymentMethodSetting {
  id: TopUpPaymentMethodId;
  labelEn: string;
  labelBn: string;
  /** Unified public/checkout/invoice display label, e.g. "bKash (বিকাশ)" */
  displayLabel: string;
  verificationType: 'manual' | 'integrated';
  enabled: boolean;
  bangladeshOnly: boolean;
  supportedCountries: string[];
  instructionsBn: string;
  instructionsEn: string;
  accountDetails: string;
  merchantAccountNote?: string;
}

export interface SupportChatConfig {
  enabled: boolean;
  forceAway: boolean;
  /** Asia/Dhaka 24h start hour (inclusive), e.g. 9 = 09:00 BST */
  openHourDhaka: number;
  /** Asia/Dhaka 24h end hour (exclusive), e.g. 23 = 23:00 BST */
  closeHourDhaka: number;
  startHourDhaka?: number;
  endHourDhaka?: number;
  onlineMessageBn: string;
  onlineMessageEn: string;
  availableMessageBn?: string;
  availableMessageEn?: string;
  awayMessageBn: string;
  awayMessageEn: string;
  whatsappNumber: string;
}

export interface TopUpAdminConfig {
  tenPercentOfferEnabled: boolean;
  tenPercentDiscountRate: number;
  discountEnabled?: boolean;
  discountPercent?: number;
  /** Apply the 10% offer to later monthly invoices ONLY when explicitly enabled by admin */
  applyTenPercentToFutureMonthly: boolean;
  /** Catalog package IDs eligible for the 10% top-up discount */
  eligiblePackageIds: string[];
  /** Optional separate service fee (0 = no extra service fee) */
  serviceFeeBdt: number;
  serviceFeeUsd: number;
  paymentMethods: Record<TopUpPaymentMethodId, TopUpPaymentMethodSetting>;
  supportChat: SupportChatConfig;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SupportChatMessage {
  id: string;
  sender: 'customer' | 'support' | 'staff' | 'system';
  senderName?: string;
  text: string;
  createdAt: string;
}

export interface SupportChatThread {
  id: string;
  accessToken: string;
  customerName: string;
  customerContact?: string;
  orderRef?: string;
  pageSource?: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  messages: SupportChatMessage[];
}

export const DSLINK_SUPPORT_WHATSAPP_NUMBER = '+8801326370218';

export const DEFAULT_CHAT_AVAILABLE_MESSAGE_BN =
  'টপ-আপ বা পেমেন্ট নিয়ে সাহায্য লাগলে চ্যাটে মেসেজ দিন। সাপোর্ট চালু থাকলে ১৫ মিনিটের মধ্যে উত্তর দেওয়ার চেষ্টা করি।';

export const DEFAULT_SUPPORT_CHAT_ONLINE_BN = DEFAULT_CHAT_AVAILABLE_MESSAGE_BN;

export const DEFAULT_CHAT_AVAILABLE_MESSAGE_EN =
  'Need help with a Starlink top-up or payment? Send us a chat message. When support is online, we aim to reply within 15 minutes.';

export const DEFAULT_CHAT_AWAY_MESSAGE_BN =
  'আমাদের লাইভ চ্যাট সাপোর্ট এখন অফলাইনে আছে (সময়: সকাল ৯টা – রাত ১১টা, ঢাকা সময়)। আপনার মেসেজ ও অর্ডার রেফারেন্স রেখে যান — সাপোর্ট চালু হলেই আমরা উত্তর দেব।';

export const DEFAULT_SUPPORT_CHAT_AWAY_BN = DEFAULT_CHAT_AWAY_MESSAGE_BN;

export const DEFAULT_CHAT_AWAY_MESSAGE_EN =
  'Live chat support is currently away (hours: 09:00–23:00 Asia/Dhaka). Leave your message and order reference and our team will reply as soon as support reopens.';

export const TOP_UP_PAYMENT_METHOD_ORDER: readonly TopUpPaymentMethodId[] = [
  'bkash',
  'nagad',
  'upay',
  'rocket',
  'bank_transfer',
  'card',
];

export const DEFAULT_TOP_UP_ELIGIBLE_PACKAGE_IDS: readonly string[] = [
  'pkg-residential-lite',
  'pkg-residential',
  'pkg-roam-50gb',
  'pkg-roam-30-days',
  'pkg-roam-unlimited',
  'pkg-local-priority',
];

export function createDefaultTopUpAdminConfig(): TopUpAdminConfig {
  return {
    tenPercentOfferEnabled: true,
    tenPercentDiscountRate: 10,
    discountEnabled: true,
    discountPercent: 10,
    applyTenPercentToFutureMonthly: false,
    eligiblePackageIds: [...DEFAULT_TOP_UP_ELIGIBLE_PACKAGE_IDS],
    serviceFeeBdt: 0,
    serviceFeeUsd: 0,
    paymentMethods: {
      bkash: {
        id: 'bkash',
        labelEn: 'bKash',
        labelBn: 'বিকাশ',
        displayLabel: 'bKash (বিকাশ)',
        verificationType: 'manual',
        enabled: true,
        bangladeshOnly: true,
        supportedCountries: ['BD'],
        instructionsBn:
          'বিকাশ অ্যাপ থেকে DEV SPARK SOFT LIMITED-এর Bangla QR স্ক্যান করে নির্ধারিত টাকা পেমেন্ট করুন এবং TrxID জমা দিন।',
        instructionsEn:
          'Scan the DEV SPARK SOFT LIMITED Bangla QR in the bKash app, pay the exact amount, and submit your TrxID.',
        accountDetails: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
        merchantAccountNote: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
      },
      nagad: {
        id: 'nagad',
        labelEn: 'Nagad',
        labelBn: 'নগদ',
        displayLabel: 'Nagad (নগদ)',
        verificationType: 'manual',
        enabled: true,
        bangladeshOnly: true,
        supportedCountries: ['BD'],
        instructionsBn:
          'নগদ অ্যাপে Scan QR নির্বাচন করে DEV SPARK SOFT LIMITED-এর Bangla QR স্ক্যান করে পেমেন্ট করুন এবং TrxID দিন।',
        instructionsEn:
          'Open Nagad, scan the DEV SPARK SOFT LIMITED Bangla QR, pay the exact amount, and submit your TrxID.',
        accountDetails: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
        merchantAccountNote: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
      },
      upay: {
        id: 'upay',
        labelEn: 'Upay',
        labelBn: 'উপায়',
        displayLabel: 'Upay (উপায়)',
        verificationType: 'manual',
        enabled: true,
        bangladeshOnly: true,
        supportedCountries: ['BD'],
        instructionsBn:
          'উপায় অ্যাপ দিয়ে DEV SPARK SOFT LIMITED-এর Bangla QR স্ক্যান করে নির্ধারিত টাকা পেমেন্ট করুন এবং TrxID জমা দিন।',
        instructionsEn:
          'Open Upay, scan the DEV SPARK SOFT LIMITED Bangla QR, pay the exact amount, and submit your TrxID.',
        accountDetails: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
        merchantAccountNote: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
      },
      rocket: {
        id: 'rocket',
        labelEn: 'Rocket',
        labelBn: 'রকেট',
        displayLabel: 'Rocket (রকেট)',
        verificationType: 'manual',
        enabled: true,
        bangladeshOnly: true,
        supportedCountries: ['BD'],
        instructionsBn:
          'রকেট বা DBBL NexusPay অ্যাপ দিয়ে Bangla QR স্ক্যান করে নির্ধারিত টাকা পেমেন্ট করুন এবং TrxID জমা দিন।',
        instructionsEn:
          'Scan the Bangla QR in Rocket / DBBL NexusPay, pay the exact amount, and submit your TrxID.',
        accountDetails: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
        merchantAccountNote: 'Bangla QR Merchant: DEV SPARK SOFT LIMITED',
      },
      bank_transfer: {
        id: 'bank_transfer',
        labelEn: 'Bank Transfer',
        labelBn: 'ব্যাংক ট্রান্সফার',
        displayLabel: 'Bank Transfer (ব্যাংক ট্রান্সফার)',
        verificationType: 'manual',
        enabled: true,
        bangladeshOnly: true,
        supportedCountries: ['BD'],
        instructionsBn:
          'আপনার ব্যাংক অ্যাপ থেকে NPSB (City Bank) অথবা Bangla QR দিয়ে নির্ধারিত পরিমাণ পাঠিয়ে ট্রান্সফার রেফারেন্স জমা দিন।',
        instructionsEn:
          'Send the exact amount via NPSB (City Bank) or Bangla QR from your bank app and submit the transfer reference.',
        accountDetails: 'NPSB — City Bank / Bangla QR Participating Banks',
        merchantAccountNote: 'NPSB — City Bank / Bangla QR Participating Banks',
      },
      card: {
        id: 'card',
        labelEn: 'Card',
        labelBn: 'কার্ড',
        displayLabel: 'Card (কার্ড)',
        verificationType: 'integrated',
        enabled: true,
        bangladeshOnly: false,
        supportedCountries: ['*'],
        instructionsBn:
          'Visa বা Mastercard ব্যবহার করে নিরাপদ Stripe কার্ড চেকআউটে তাৎক্ষণিক পেমেন্ট করুন।',
        instructionsEn:
          'Pay immediately with Visa or Mastercard via secure Stripe card checkout with server-side verification.',
        accountDetails: 'Stripe Secure Card Checkout',
        merchantAccountNote: 'Stripe Secure Card Checkout',
      },
    },
    supportChat: {
      enabled: true,
      forceAway: false,
      openHourDhaka: 9,
      closeHourDhaka: 23,
      startHourDhaka: 9,
      endHourDhaka: 23,
      onlineMessageBn: DEFAULT_CHAT_AVAILABLE_MESSAGE_BN,
      onlineMessageEn: DEFAULT_CHAT_AVAILABLE_MESSAGE_EN,
      availableMessageBn: DEFAULT_CHAT_AVAILABLE_MESSAGE_BN,
      availableMessageEn: DEFAULT_CHAT_AVAILABLE_MESSAGE_EN,
      awayMessageBn: DEFAULT_CHAT_AWAY_MESSAGE_BN,
      awayMessageEn: DEFAULT_CHAT_AWAY_MESSAGE_EN,
      whatsappNumber: DSLINK_SUPPORT_WHATSAPP_NUMBER,
    },
  };
}

export function getDhakaCurrentHour(now: Date = new Date()): number {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    hour12: false,
  });
  const parsed = Number(formatter.format(now));
  return Number.isFinite(parsed) ? parsed % 24 : 12;
}

export function getSupportChatAvailability(
  config: SupportChatConfig,
  now: Date = new Date()
): {
  available: boolean;
  isOnline: boolean;
  reason: 'online' | 'away_manual' | 'outside_hours' | 'disabled';
  statusLabelBn: string;
  statusLabelEn: string;
  currentHourDhaka: number;
  hoursLabel: string;
  hoursLabelBn: string;
  hoursLabelEn: string;
  messageBn: string;
  messageEn: string;
  activeMessageBn: string;
  activeMessageEn: string;
  whatsappNumber: string;
} {
  const hour = getDhakaCurrentHour(now);
  const start = Math.max(
    0,
    Math.min(23, Math.floor(Number(config.openHourDhaka ?? config.startHourDhaka ?? 9)))
  );
  const end = Math.max(
    1,
    Math.min(24, Math.floor(Number(config.closeHourDhaka ?? config.endHourDhaka ?? 23)))
  );
  const hoursLabelEn = `${String(start).padStart(2, '0')}:00–${String(end).padStart(2, '0')}:00 Asia/Dhaka`;
  const hoursLabelBn = `ঢাকা সময় ${String(start).padStart(2, '0')}:০০ – ${String(end).padStart(2, '0')}:০০`;

  const onlineMsgBn =
    config.onlineMessageBn || config.availableMessageBn || DEFAULT_CHAT_AVAILABLE_MESSAGE_BN;
  const onlineMsgEn =
    config.onlineMessageEn || config.availableMessageEn || DEFAULT_CHAT_AVAILABLE_MESSAGE_EN;
  const awayMsgBn = config.awayMessageBn || DEFAULT_CHAT_AWAY_MESSAGE_BN;
  const awayMsgEn = config.awayMessageEn || DEFAULT_CHAT_AWAY_MESSAGE_EN;
  const whatsappNumber = config.whatsappNumber || DSLINK_SUPPORT_WHATSAPP_NUMBER;

  if (!config.enabled) {
    return {
      available: false,
      isOnline: false,
      reason: 'disabled',
      statusLabelBn: 'সাপোর্ট চ্যাট বন্ধ',
      statusLabelEn: 'Chat Offline',
      currentHourDhaka: hour,
      hoursLabel: hoursLabelEn,
      hoursLabelBn,
      hoursLabelEn,
      messageBn: awayMsgBn,
      messageEn: awayMsgEn,
      activeMessageBn: awayMsgBn,
      activeMessageEn: awayMsgEn,
      whatsappNumber,
    };
  }

  if (config.forceAway) {
    return {
      available: false,
      isOnline: false,
      reason: 'away_manual',
      statusLabelBn: 'সাপোর্ট এখন অফলাইনে',
      statusLabelEn: 'Support Away',
      currentHourDhaka: hour,
      hoursLabel: hoursLabelEn,
      hoursLabelBn,
      hoursLabelEn,
      messageBn: awayMsgBn,
      messageEn: awayMsgEn,
      activeMessageBn: awayMsgBn,
      activeMessageEn: awayMsgEn,
      whatsappNumber,
    };
  }

  const withinHours = start < end ? hour >= start && hour < end : hour >= start || hour < end;
  if (!withinHours) {
    return {
      available: false,
      isOnline: false,
      reason: 'outside_hours',
      statusLabelBn: 'সাপোর্ট সময়ের বাইরে',
      statusLabelEn: 'Outside Support Hours',
      currentHourDhaka: hour,
      hoursLabel: hoursLabelEn,
      hoursLabelBn,
      hoursLabelEn,
      messageBn: awayMsgBn,
      messageEn: awayMsgEn,
      activeMessageBn: awayMsgBn,
      activeMessageEn: awayMsgEn,
      whatsappNumber,
    };
  }

  return {
    available: true,
    isOnline: true,
    reason: 'online',
    statusLabelBn: 'সাপোর্ট চালু (১৫ মিনিটে উত্তর)',
    statusLabelEn: 'Support Online (15-min reply target)',
    currentHourDhaka: hour,
    hoursLabel: hoursLabelEn,
    hoursLabelBn,
    hoursLabelEn,
    messageBn: onlineMsgBn,
    messageEn: onlineMsgEn,
    activeMessageBn: onlineMsgBn,
    activeMessageEn: onlineMsgEn,
    whatsappNumber,
  };
}

/**
 * Builds the post-payment WhatsApp support URL containing ONLY the order reference
 * and a short support message (never customer email, phone, kit serial, or address).
 */
export function buildTopUpWhatsAppSupportUrl(
  orderRef: string,
  whatsappNumber: string = DSLINK_SUPPORT_WHATSAPP_NUMBER
): string {
  const digits = String(whatsappNumber || DSLINK_SUPPORT_WHATSAPP_NUMBER).replace(/[^0-9]/g, '');
  const cleanRef = String(orderRef || '').trim().slice(0, 48);
  const message = cleanRef
    ? `হ্যালো DSLink টিম, আমার Starlink টপ-আপ অর্ডার রেফারেন্স #${cleanRef} সম্পর্কে সহায়তা প্রয়োজন।`
    : 'হ্যালো DSLink টিম, Starlink টপ-আপ সম্পর্কে সহায়তা প্রয়োজন।';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getStarlinkFulfillmentStatusMeta(
  status?: StarlinkTopUpFulfillmentStatus | null
): {
  labelBn: string;
  labelEn: string;
  tone: 'slate' | 'amber' | 'sky' | 'emerald';
} {
  switch (status) {
    case 'queued':
      return {
        labelBn: 'কিউতে রয়েছে (টপ-আপ অপেক্ষমাণ)',
        labelEn: 'Queued for Starlink Top-Up',
        tone: 'amber',
      };
    case 'processing':
      return {
        labelBn: 'Starlink টপ-আপ প্রক্রিয়াধীন',
        labelEn: 'Processing Starlink Top-Up',
        tone: 'sky',
      };
    case 'completed':
      return {
        labelBn: 'Starlink টপ-আপ সম্পন্ন',
        labelEn: 'Starlink Top-Up Completed',
        tone: 'emerald',
      };
    case 'awaiting_payment':
      return {
        labelBn: 'পেমেন্ট যাচাইয়ের অপেক্ষায়',
        labelEn: 'Awaiting Verified Payment',
        tone: 'slate',
      };
    default:
      return {
        labelBn: 'প্রযোজ্য নয়',
        labelEn: 'Not Applicable',
        tone: 'slate',
      };
  }
}

export interface TopUpFaqEntry {
  questionBn: string;
  answerBn: string;
  questionEn: string;
  answerEn: string;
}

export const TOP_UP_FAQ_ITEMS: readonly TopUpFaqEntry[] = [
  {
    questionBn: 'আমি অন্য দোকান বা সরাসরি Starlink থেকে কিট কিনেছি — আমি কি টপ-আপ করতে পারব?',
    answerBn:
      'হ্যাঁ। DSLink থেকে কেনা কিংবা অন্য কোথাও থেকে কেনা বা অ্যাক্টিভেট করা যোগ্য Starlink কিটের জন্য আপনি এখান থেকে টপ-আপ অর্ডার করতে পারবেন।',
    questionEn: 'Can I top up a Starlink kit I purchased or activated outside DSLink?',
    answerEn:
      'Yes. Eligible Starlink kits purchased or activated through DSLink or elsewhere can be topped up through this page.',
  },
  {
    questionBn: '১০% ছাড় কীভাবে হিসাব করা হয়?',
    answerBn:
      'যোগ্য Starlink প্যাকেজ বা টপ-আপের মূল মূল্যের ওপর সার্ভার থেকে স্বয়ংক্রিয়ভাবে ১০% ছাড় হিসাব করা হয়। মূল মূল্য, ১০% ছাড়, আলাদা সার্ভিস ফি (যদি প্রযোজ্য হয়) এবং চূড়ান্ত প্রদেয় টাকা ইনভয়েস, ইমেইল ও DSLink Pay-তে হুবহু এক থাকে।',
    questionEn: 'How is the 10% discount calculated?',
    answerEn:
      'The 10% discount is calculated server-side on eligible package subtotals. The original price, 10% discount, separate service fee if any, and final payable amount stay identical across the order summary, invoice email, DSLink Pay, and receipt.',
  },
  {
    questionBn: 'আমার Starlink অ্যাকাউন্টের পাসওয়ার্ড কি দিতে হবে?',
    answerBn:
      'না, কখনোই না। আমরা কেবল আপনার Starlink অ্যাকাউন্ট ইমেইল এবং কিট বা সার্ভিস লাইন আইডি নিই। যেকোনো Starlink সাইন-ইন সবসময় Starlink-এর নিজস্ব ওয়েবসাইটেই (starlink.com) সম্পন্ন করতে হয়।',
    questionEn: 'Do I ever need to share my Starlink account password?',
    answerEn:
      'Never. We only collect your Starlink account email and kit or service line ID. Any required Starlink sign-in remains exclusively on Starlink’s own website (starlink.com).',
  },
  {
    questionBn: 'বিকাশ, নগদ, উপায়, রকেট বা ব্যাংক ট্রান্সফারে পেমেন্ট করলে কখন নিশ্চিত হয়?',
    answerBn:
      'ম্যানুয়াল মাধ্যমগুলোতে পেমেন্টের পর TrxID বা ব্যাংক রেফারেন্স জমা দিলে স্ট্যাটাস "পেমেন্ট যাচাই চলছে" অবস্থায় থাকে। DSLink টিম যাচাই সম্পন্ন করলেই পেমেন্ট নিশ্চিত হয় এবং আপনার Starlink টপ-আপ কিউতে যুক্ত হয়।',
    questionEn: 'How does verification work for bKash, Nagad, Upay, Rocket, and Bank Transfer?',
    answerEn:
      'After paying the exact amount and submitting your TrxID or bank reference on DSLink Pay, the invoice stays Under Review until DSLink staff verifies the transfer. Once verified, your Starlink top-up enters the fulfillment queue.',
  },
  {
    questionBn: 'মাসিক বিলিং বেছে নিলে কি স্বয়ংক্রিয়ভাবে টাকা কেটে নেবে?',
    answerBn:
      'না। আপনার প্রথম যাচাইকৃত পেমেন্টের পর মাসিক বিলিং চালু হয় এবং প্রতি মাসের ২৯ তারিখ (ঢাকা সময়; ফেব্রুয়ারিতে ২৮ তারিখ) নতুন ইনভয়েস ও DSLink Pay লিংক ইমেইলে পাঠানো হয়। প্রতিটি ইনভয়েস আপনি নিজেই ম্যানুয়ালি পেমেন্ট করবেন। এককালীন টপ-আপে কোনো মাসিক বিল তৈরি হয় না।',
    questionEn: 'Does monthly billing charge my wallet or card automatically?',
    answerEn:
      'No. After your first verified payment, monthly billing issues a fresh invoice and DSLink Pay link on the 29th of each month (Asia/Dhaka, or the last day in February). You pay each invoice manually. One-time top-ups never generate recurring monthly invoices.',
  },
  {
    questionBn: 'পেমেন্ট নিশ্চিত হওয়ার পর Starlink টপ-আপের স্ট্যাটাস কীভাবে বুঝব?',
    answerBn:
      'আমরা দুটি স্ট্যাটাস আলাদাভাবে ট্র্যাক করি: (১) DSLink পেমেন্ট স্ট্যাটাস এবং (২) Starlink টপ-আপ ফুলফিলমেন্ট স্ট্যাটাস (কিউতে রয়েছে → প্রক্রিয়াধীন → সম্পন্ন)। আপনার ইনভয়েস লিংক বা পেমেন্ট রসিদে উভয় স্ট্যাটাস দেখা যাবে।',
    questionEn: 'How can I track payment vs. Starlink top-up fulfillment?',
    answerEn:
      'We track two states independently: DSLink payment verification status and Starlink top-up fulfillment status (Queued → Processing → Completed). Both are shown on your receipt and invoice page.',
  },
];
