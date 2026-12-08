export type WifiBillRole = 'super_admin' | 'merchant_owner' | 'merchant_staff' | 'customer';

export type RouterVendor = 'mikrotik' | 'openwrt';
export type RouterAuthMode = 'hotspot_api' | 'radius' | 'opennds_fas';
export type RouterOnlineStatus = 'online' | 'offline' | 'error' | 'untested';

export type BuiltInPaymentMethodId =
  | 'bkash'
  | 'nagad'
  | 'rocket'
  | 'upay'
  | 'bank_transfer'
  | 'dslink_pay';

export type WifiPaymentMethodId = BuiltInPaymentMethodId | (string & {});

export type CoverStyleKey =
  | 'modern_wifi'
  | 'premium_broadband'
  | 'high_speed'
  | 'hotel_wifi'
  | 'cafe_wifi'
  | 'gaming_wifi'
  | 'corporate_network'
  | 'isp_service'
  | 'custom';

export type PortalTemplateId =
  | 'obsidian_noc'
  | 'daylight_minimal'
  | 'hospitality_warm'
  | 'esports_pulse'
  | 'emerald_isp';

export type PortalSectionId =
  | 'announcement_bar'
  | 'cover_slider'
  | 'announcement_cards'
  | 'packages'
  | 'voucher_redeem'
  | 'customer_account'
  | 'payment_checkout'
  | 'support_footer';

export type AnnouncementType =
  | 'offer'
  | 'discount'
  | 'maintenance'
  | 'new_package'
  | 'campaign'
  | 'notice';

export type AnnouncementDisplayMode = 'ticker' | 'top_bar' | 'popup' | 'card';

export interface PortalCoverBanner {
  id: string;
  styleKey: CoverStyleKey;
  title: string;
  heading: string;
  subtitle: string;
  description: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  showLogo: boolean;
  ctaText: string;
  ctaDestination: string;
  textPosition: 'left' | 'center' | 'right';
  overlayColor: string;
  overlayOpacity: number; // 0..90
  enabled: boolean;
  isDefault: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface PortalSliderConfig {
  autoplay: boolean;
  durationMs: number;
  transitionSpeedMs: number;
  showArrows: boolean;
  showDots: boolean;
  heightPreset: 'compact' | 'standard' | 'tall';
}

export interface PortalAnnouncement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  displayMode: AnnouncementDisplayMode;
  ctaText?: string;
  ctaLink?: string;
  accentColor?: string;
  startAt: string | null;
  endAt: string | null;
  enabled: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface PortalSectionConfig {
  id: PortalSectionId;
  label: string;
  enabled: boolean;
  order: number;
}

export interface PortalDesignConfig {
  templateId: PortalTemplateId;
  faviconUrl: string;
  backgroundStyle: 'solid' | 'gradient' | 'mesh';
  backgroundColor: string;
  surfaceColor: string;
  fontFamily: 'Plus Jakarta Sans' | 'Manrope' | 'Outfit' | 'Hind Siliguri';
  buttonStyle: 'rounded' | 'pill' | 'sharp';
  footerText: string;
  facebookUrl: string;
  instagramUrl: string;
  websiteUrl: string;
  slider: PortalSliderConfig;
  sections: PortalSectionConfig[];
}

export interface PortalBuilderSnapshot {
  branding: MerchantBrandingSettings;
  design: PortalDesignConfig;
  covers: PortalCoverBanner[];
  announcements: PortalAnnouncement[];
  logoUrl: string;
  businessName: string;
  wifiSsid: string;
  updatedAt: string;
}

export interface CoverStyleTemplateMeta {
  styleKey: CoverStyleKey;
  name: string;
  category: string;
  heading: string;
  subtitle: string;
  description: string;
  ctaText: string;
  ctaDestination: string;
  overlayColor: string;
  overlayOpacity: number;
  textPosition: 'left' | 'center' | 'right';
  previewGradient: string;
}

export const DEFAULT_COVER_STYLE_TEMPLATES: CoverStyleTemplateMeta[] = [
  {
    styleKey: 'modern_wifi',
    name: 'Modern WiFi Internet',
    category: 'Co-Working & Public Space',
    heading: 'Welcome to Our WiFi Network',
    subtitle: 'Experience High-Speed Internet',
    description: 'Choose Your Package and Get Connected Instantly with verified bKash, Nagad, or voucher access.',
    ctaText: 'Browse Internet Plans',
    ctaDestination: '#packages',
    overlayColor: '#04070c',
    overlayOpacity: 58,
    textPosition: 'left',
    previewGradient: 'from-slate-900 via-cyan-950 to-slate-950',
  },
  {
    styleKey: 'premium_broadband',
    name: 'Premium Broadband',
    category: 'Residential & Apartments',
    heading: 'Fiber-Backed Wireless Broadband',
    subtitle: 'Seamless Streaming & Video Calls',
    description: 'Guaranteed low-latency throughput with instant automated activation across all your devices.',
    ctaText: 'View Broadband Plans',
    ctaDestination: '#packages',
    overlayColor: '#071124',
    overlayOpacity: 62,
    textPosition: 'left',
    previewGradient: 'from-slate-950 via-blue-950 to-slate-900',
  },
  {
    styleKey: 'high_speed',
    name: 'High-Speed Internet',
    category: 'Smart Zone & Campus',
    heading: 'Instant High-Speed WiFi Access',
    subtitle: 'Connect in Under 30 Seconds',
    description: 'Flexible hourly, daily, and monthly plans with automatic MikroTik and OpenWrt bandwidth provisioning.',
    ctaText: 'Get Connected Now',
    ctaDestination: '#packages',
    overlayColor: '#050b16',
    overlayOpacity: 60,
    textPosition: 'left',
    previewGradient: 'from-slate-900 via-sky-950 to-slate-950',
  },
  {
    styleKey: 'hotel_wifi',
    name: 'Hotel WiFi',
    category: 'Hospitality & Suites',
    heading: 'Complimentary & Premium Guest WiFi',
    subtitle: 'Seamless Connectivity Across Suites & Lobby',
    description: 'Redeem your reception voucher card or upgrade to dedicated high-bandwidth streaming in one tap.',
    ctaText: 'Activate Guest Access',
    ctaDestination: '#voucher',
    overlayColor: '#140f0a',
    overlayOpacity: 55,
    textPosition: 'center',
    previewGradient: 'from-stone-900 via-amber-950 to-stone-950',
  },
  {
    styleKey: 'cafe_wifi',
    name: 'Cafe WiFi',
    category: 'Coffee Houses & Lounges',
    heading: 'Fresh Coffee. Uninterrupted WiFi.',
    subtitle: 'Work, Stream & Study From Any Table',
    description: 'Redeem your receipt voucher or unlock full-day high-speed access directly from your table.',
    ctaText: 'Unlock Table WiFi',
    ctaDestination: '#packages',
    overlayColor: '#120c08',
    overlayOpacity: 56,
    textPosition: 'left',
    previewGradient: 'from-stone-950 via-amber-950 to-neutral-900',
  },
  {
    styleKey: 'gaming_wifi',
    name: 'Gaming WiFi',
    category: 'Esports Arenas & Hostels',
    heading: 'Low-Ping Esports & Gaming Network',
    subtitle: 'Prioritized Traffic · Zero Packet Loss',
    description: 'Built for competitive mobile and PC sessions with dedicated upload/download lanes.',
    ctaText: 'Grab Gaming Pass',
    ctaDestination: '#packages',
    overlayColor: '#031214',
    overlayOpacity: 60,
    textPosition: 'left',
    previewGradient: 'from-zinc-950 via-emerald-950 to-slate-950',
  },
  {
    styleKey: 'corporate_network',
    name: 'Corporate Network',
    category: 'Offices & Business Centers',
    heading: 'Secure Enterprise Visitor WiFi',
    subtitle: 'Isolated Guest Access & Executive Speeds',
    description: 'Connect safely using your assigned guest pass or instant mobile pass for meeting rooms.',
    ctaText: 'Connect Device',
    ctaDestination: '#voucher',
    overlayColor: '#060c18',
    overlayOpacity: 62,
    textPosition: 'left',
    previewGradient: 'from-slate-950 via-indigo-950 to-slate-900',
  },
  {
    styleKey: 'isp_service',
    name: 'ISP Internet Service',
    category: 'WISP & Regional Operators',
    heading: 'Always-On Local WiFi Hotspot Zone',
    subtitle: 'Affordable Daily, Weekly & Monthly Bundles',
    description: 'Pay via bKash, Nagad, Rocket, Upay, Bank, or DSLink Pay and browse immediately.',
    ctaText: 'Choose Your Plan',
    ctaDestination: '#packages',
    overlayColor: '#040914',
    overlayOpacity: 64,
    textPosition: 'left',
    previewGradient: 'from-slate-950 via-cyan-950 to-blue-950',
  },
];

export interface PortalTemplateMeta {
  id: PortalTemplateId;
  name: string;
  tagline: string;
  portalTheme: 'dark' | 'light';
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  backgroundStyle: 'solid' | 'gradient' | 'mesh';
  fontFamily: PortalDesignConfig['fontFamily'];
  buttonStyle: PortalDesignConfig['buttonStyle'];
}

export const PORTAL_TEMPLATES: PortalTemplateMeta[] = [
  {
    id: 'obsidian_noc',
    name: 'Obsidian Telecom Pro',
    tagline: 'Deep slate canvas with crisp cyan highlights',
    portalTheme: 'dark',
    primaryColor: '#06b6d4',
    accentColor: '#0f172a',
    backgroundColor: '#04070c',
    surfaceColor: '#0b0f17',
    backgroundStyle: 'gradient',
    fontFamily: 'Plus Jakarta Sans',
    buttonStyle: 'rounded',
  },
  {
    id: 'daylight_minimal',
    name: 'Daylight Editorial White',
    tagline: 'High-legibility crisp light layout for public spaces',
    portalTheme: 'light',
    primaryColor: '#0284c7',
    accentColor: '#0f172a',
    backgroundColor: '#f8fafc',
    surfaceColor: '#ffffff',
    backgroundStyle: 'solid',
    fontFamily: 'Plus Jakarta Sans',
    buttonStyle: 'rounded',
  },
  {
    id: 'hospitality_warm',
    name: 'Hospitality Lounge Warm',
    tagline: 'Warm espresso-stone aesthetic for hotels & cafes',
    portalTheme: 'dark',
    primaryColor: '#d97706',
    accentColor: '#292524',
    backgroundColor: '#120e0b',
    surfaceColor: '#1c1713',
    backgroundStyle: 'gradient',
    fontFamily: 'Manrope',
    buttonStyle: 'pill',
  },
  {
    id: 'esports_pulse',
    name: 'Esports Arena Emerald',
    tagline: 'High-contrast low-latency dark gaming portal',
    portalTheme: 'dark',
    primaryColor: '#10b981',
    accentColor: '#09090b',
    backgroundColor: '#050807',
    surfaceColor: '#0c1310',
    backgroundStyle: 'mesh',
    fontFamily: 'Outfit',
    buttonStyle: 'sharp',
  },
  {
    id: 'emerald_isp',
    name: 'Clean Broadband Blue',
    tagline: 'Bright corporate & ISP subscriber storefront',
    portalTheme: 'light',
    primaryColor: '#2563eb',
    accentColor: '#1e293b',
    backgroundColor: '#f1f5f9',
    surfaceColor: '#ffffff',
    backgroundStyle: 'gradient',
    fontFamily: 'Manrope',
    buttonStyle: 'rounded',
  },
];

export const DEFAULT_PORTAL_SECTIONS: PortalSectionConfig[] = [
  { id: 'announcement_bar', label: 'Announcement Bar & Ticker', enabled: true, order: 0 },
  { id: 'cover_slider', label: 'Hero Cover Banner Slider', enabled: true, order: 1 },
  { id: 'announcement_cards', label: 'Promotional Announcement Cards', enabled: true, order: 2 },
  { id: 'packages', label: 'Internet Package Cards', enabled: true, order: 3 },
  { id: 'payment_checkout', label: 'Payment & Checkout Form', enabled: true, order: 4 },
  { id: 'voucher_redeem', label: 'Voucher PIN / QR Login', enabled: true, order: 5 },
  { id: 'customer_account', label: 'Returning Subscriber OTP', enabled: true, order: 6 },
  { id: 'support_footer', label: 'Support Info & Merchant Footer', enabled: true, order: 7 },
];

export const DEFAULT_SLIDER_CONFIG: PortalSliderConfig = {
  autoplay: true,
  durationMs: 5500,
  transitionSpeedMs: 500,
  showArrows: true,
  showDots: true,
  heightPreset: 'standard',
};

export type SaaSSubscriptionPlanId = 'trial_free' | 'monthly_300' | 'half_year_1500' | 'yearly_3000';
export type MerchantAccountStatus = 'trial' | 'active' | 'grace_period' | 'suspended' | 'pending_review';

export type VoucherValidityPreset =
  | '1h'
  | '3h'
  | '6h'
  | '12h'
  | '1d'
  | '7d'
  | '15d'
  | '30d'
  | 'custom';

export type VoucherStatus = 'unused' | 'active' | 'used' | 'expired' | 'revoked';
export type WifiCustomerStatus = 'active' | 'expired' | 'suspended';
export type WifiPaymentStatus =
  | 'initiated'
  | 'awaiting_gateway_verification'
  | 'pending_manual_approval'
  | 'verified_paid'
  | 'rejected'
  | 'refunded'
  | 'duplicate_blocked';

export const DSLINK_PAY_FEE_PERCENT = 2; // 2% processing charge
export const TRIAL_MONTHS_FREE = 3;
export const SUBSCRIPTION_GRACE_DAYS = 7;

export interface SaaSSubscriptionPlan {
  id: SaaSSubscriptionPlanId;
  name: string;
  nameBn: string;
  cadenceLabel: string;
  priceBdt: number;
  durationMonths: number;
  targetAudience: string;
  limits: {
    routers: string;
    vouchers: string;
    portal: string;
    dslinkPayFee: string;
  };
  features: string[];
}

export const WIFIBILL_SUBSCRIPTION_PLANS: SaaSSubscriptionPlan[] = [
  {
    id: 'trial_free',
    name: '3-Month Free Trial',
    nameBn: '৩ মাস সম্পূর্ণ ফ্রি ট্রায়াল',
    cadenceLabel: 'First 90 days · ৳0',
    priceBdt: 0,
    durationMonths: 3,
    targetAudience: 'Every newly registered merchant',
    limits: {
      routers: 'MikroTik & OpenWrt supported',
      vouchers: 'Unlimited QR & PDF vouchers',
      portal: 'Subdomain portal included',
      dslinkPayFee: '2% per DSLink Pay transaction',
    },
    features: [
      'Automatic activation on registration',
      'Full MikroTik RouterOS API & OpenWrt wizard',
      'Branded subdomain portal + customizable covers & templates',
      'Bulk QR/PDF voucher card generator',
    ],
  },
  {
    id: 'monthly_300',
    name: 'Monthly Plan',
    nameBn: 'মাসিক প্ল্যান',
    cadenceLabel: '৳300 / month',
    priceBdt: 300,
    durationMonths: 1,
    targetAudience: 'Growing local hotspots & cafes',
    limits: {
      routers: 'Multi-router MikroTik + OpenWrt',
      vouchers: 'Unlimited vouchers & coupons',
      portal: 'Subdomain + custom domain option',
      dslinkPayFee: '2% when using DSLink Pay',
    },
    features: [
      'Direct merchant gateway support (0% platform fee)',
      'DSLink Pay 2% gateway fallback',
      'Automated expiry & router disconnect worker',
      'Real-time WebSocket session monitor',
    ],
  },
  {
    id: 'half_year_1500',
    name: '6-Month Plan',
    nameBn: '৬ মাস প্ল্যান',
    cadenceLabel: '৳1,500 / 6 months (Save ৳300)',
    priceBdt: 1500,
    durationMonths: 6,
    targetAudience: 'Active zone operators & WISPs',
    limits: {
      routers: 'Multi-router + RADIUS sync',
      vouchers: 'Unlimited batch PDF exports',
      portal: 'Custom domain + voucher branding',
      dslinkPayFee: '2% when using DSLink Pay',
    },
    features: [
      '1 month free compared to monthly billing',
      'Priority MikroTik & OpenWrt sync queue',
      'Separate ledger & automated PDF invoices',
      'Custom terms, colors & support details',
    ],
  },
  {
    id: 'yearly_3000',
    name: 'Yearly Plan',
    nameBn: 'বাৎসরিক প্ল্যান',
    cadenceLabel: '৳3,000 / year (Save ৳600)',
    priceBdt: 3000,
    durationMonths: 12,
    targetAudience: 'Established ISPs & multi-zone networks',
    limits: {
      routers: 'Unlimited routers & hotspot zones',
      vouchers: 'Unlimited QR/PDF & API generation',
      portal: 'Custom domain + full white-label branding',
      dslinkPayFee: '2% when using DSLink Pay',
    },
    features: [
      '2 months free vs monthly rate (৳250/mo effective)',
      'Dedicated webhook reconciliation & ledger export',
      'Automated retention & credential anonymization',
      'Priority DevSpark Soft NOC & technical support',
    ],
  },
];

export interface VoucherDurationSpec {
  preset: VoucherValidityPreset;
  label: string;
  durationMinutes: number;
}

export const VOUCHER_DURATION_PRESETS: VoucherDurationSpec[] = [
  { preset: '1h', label: '1 Hour', durationMinutes: 60 },
  { preset: '3h', label: '3 Hours', durationMinutes: 180 },
  { preset: '6h', label: '6 Hours', durationMinutes: 360 },
  { preset: '12h', label: '12 Hours', durationMinutes: 720 },
  { preset: '1d', label: '1 Day (24h)', durationMinutes: 1440 },
  { preset: '7d', label: '7 Days', durationMinutes: 10080 },
  { preset: '15d', label: '15 Days', durationMinutes: 21600 },
  { preset: '30d', label: '30 Days', durationMinutes: 43200 },
  { preset: 'custom', label: 'Custom Validity', durationMinutes: 60 },
];

export interface MerchantPaymentMethodPublicConfig {
  enabled: boolean;
  mode: 'merchant_api' | 'manual_number' | 'dslink_pay';
  displayName: string;
  accountNumber?: string;
  accountType?: 'Merchant' | 'Personal' | 'Agent' | 'Bank' | 'Custom API';
  bankName?: string;
  accountTitle?: string;
  branchName?: string;
  routingNumber?: string;
  instructions?: string;
  hasApiCredentials: boolean;
  apiMode?: 'sandbox' | 'live';
  isCustomGateway?: boolean;
  providerCode?: string;
}

export interface MerchantBrandingSettings {
  primaryColor: string;
  accentColor: string;
  portalTheme: 'dark' | 'light';
  welcomeHeadline: string;
  welcomeSubtitle: string;
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail: string;
  termsAndConditions: string;
  voucherCardFooter: string;
  customDomain: string;
  customDomainStatus: 'none' | 'pending_dns' | 'verified';
}

export interface WifiMerchantPublic {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  mobile: string;
  address: string;
  wifiSsid: string;
  subdomain: string;
  portalDomain: string;
  portalPath: string;
  logoUrl: string;
  status: MerchantAccountStatus;
  planId: SaaSSubscriptionPlanId;
  trialStartedAt: string;
  trialEndsAt: string;
  nextRenewalAt: string;
  graceEndsAt: string | null;
  dslinkPayEnabled: boolean;
  dslinkPayBalanceBdt: number;
  dslinkPayTotalFeesBdt: number;
  directRevenueBdt: number;
  branding: MerchantBrandingSettings;
  portalDesign: PortalDesignConfig;
  covers: PortalCoverBanner[];
  announcements: PortalAnnouncement[];
  hasUnpublishedPortalChanges: boolean;
  portalDraftUpdatedAt: string;
  portalPublishedAt: string;
  paymentMethods: Record<string, MerchantPaymentMethodPublicConfig>;
  dataRetentionDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface WifiPackage {
  id: string;
  merchantId: string;
  name: string;
  description: string;
  priceBdt: number;
  promoPriceBdt?: number | null;
  promoLabel?: string;
  offerStartsAt?: string | null;
  offerEndsAt?: string | null;
  validityPreset: VoucherValidityPreset;
  durationMinutes: number;
  downloadMbps: number;
  uploadMbps: number;
  dataLimitMb: number | null; // null = Unlimited
  deviceLimit: number;
  routerProfileName: string;
  popular: boolean;
  active: boolean;
  sortOrder?: number;
  createdAt: string;
  updatedAt: string;
}

export function getEffectivePackagePriceBdt(pkg: WifiPackage, nowMs = Date.now()): {
  effectivePriceBdt: number;
  originalPriceBdt: number;
  promoActive: boolean;
} {
  const orig = Math.max(0, Math.round(Number(pkg.priceBdt) || 0));
  const promo = pkg.promoPriceBdt != null ? Math.max(0, Math.round(Number(pkg.promoPriceBdt))) : null;
  if (promo === null || promo >= orig) {
    return { effectivePriceBdt: orig, originalPriceBdt: orig, promoActive: false };
  }
  if (pkg.offerStartsAt && new Date(pkg.offerStartsAt).getTime() > nowMs) {
    return { effectivePriceBdt: orig, originalPriceBdt: orig, promoActive: false };
  }
  if (pkg.offerEndsAt && new Date(pkg.offerEndsAt).getTime() < nowMs) {
    return { effectivePriceBdt: orig, originalPriceBdt: orig, promoActive: false };
  }
  return { effectivePriceBdt: promo, originalPriceBdt: orig, promoActive: true };
}

export interface WifiVoucher {
  id: string;
  merchantId: string;
  batchId: string;
  code: string;
  packageId: string;
  packageName: string;
  priceBdt: number;
  validityPreset: VoucherValidityPreset;
  durationMinutes: number;
  dataLimitMb: number | null;
  deviceLimit: number;
  status: VoucherStatus;
  assignedCustomerId?: string;
  assignedPhone?: string;
  boundMacAddress?: string;
  paymentId?: string;
  activatedAt?: string;
  expiresAt?: string;
  syncedRouterIds: string[];
  createdAt: string;
}

export interface WifiCoupon {
  id: string;
  merchantId: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface WifiRouterPublic {
  id: string;
  merchantId: string;
  name: string;
  vendor: RouterVendor;
  authMode: RouterAuthMode;
  host: string;
  apiPort: number;
  useTls: boolean;
  apiUsername: string;
  hasPassword: boolean;
  hotspotInterface: string;
  hotspotServerName: string;
  hotspotPoolRange: string;
  dnsName: string;
  radiusHost: string;
  hasRadiusSecret: boolean;
  openNdsZone: string;
  status: RouterOnlineStatus;
  lastTestedAt: string | null;
  lastConfiguredAt: string | null;
  lastError: string | null;
  routerIdentity: string | null;
  routerOsVersion: string | null;
  activeSessionsCount: number;
  cpuLoadPercent: number | null;
  rollbackAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WifiCustomer {
  id: string;
  customerCode: string;
  merchantId: string;
  phone: string;
  fullName: string;
  macAddress: string;
  currentPackageId: string;
  currentPackageName: string;
  lastPaymentRef: string;
  voucherCode: string;
  startAt: string;
  expiresAt: string;
  status: WifiCustomerStatus;
  credentialsAnonymized: boolean;
  totalSpentBdt: number;
  sessionsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WifiActiveSession {
  id: string;
  merchantId: string;
  routerId: string;
  customerId: string;
  customerPhone: string;
  voucherCode: string;
  macAddress: string;
  ipAddress: string;
  packageName: string;
  downloadLimitMbps: number;
  uploadLimitMbps: number;
  bytesIn: number;
  bytesOut: number;
  startedAt: string;
  expiresAt: string;
  routerSynced: boolean;
  active: boolean;
}

export interface WifiPaymentTransaction {
  id: string;
  merchantId: string;
  customerId?: string;
  customerPhone: string;
  customerEmail?: string;
  customerMac?: string;
  packageId: string;
  packageName: string;
  couponCode?: string;
  grossAmountBdt: number;
  discountBdt: number;
  netPayableBdt: number;
  dslinkPayFeeBdt: number; // 2% when method === 'dslink_pay', else 0
  merchantNetBdt: number;
  method: WifiPaymentMethodId;
  channelType: 'gateway_api' | 'dslink_pay' | 'manual_bank_transfer';
  trxId: string;
  senderAccount?: string;
  bankReference?: string;
  proofNote?: string;
  idempotencyKey: string;
  status: WifiPaymentStatus;
  gatewayTransactionId?: string;
  gatewayVerifiedAt?: string;
  issuedVoucherCode?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  refundedAt?: string;
  refundReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaaSSubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  merchantId: string;
  merchantName: string;
  planId: SaaSSubscriptionPlanId;
  planName: string;
  amountBdt: number;
  status: 'paid' | 'pending_verification' | 'unpaid' | 'overdue';
  paymentMethod?: WifiPaymentMethodId;
  trxId?: string;
  periodStart: string;
  periodEnd: string;
  issuedAt: string;
  paidAt?: string;
}

export interface WifiSupportTicket {
  id: string;
  ticketNumber: string;
  merchantId: string;
  merchantName: string;
  subject: string;
  category: 'router' | 'payment' | 'subscription' | 'technical' | 'general';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  messages: Array<{
    id: string;
    senderRole: 'merchant' | 'super_admin';
    senderName: string;
    text: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface WifiAuditLog {
  id: string;
  merchantId: string | null; // null = platform level
  actorId: string;
  actorRole: WifiBillRole;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: 'success' | 'failure' | 'blocked';
  details: string;
  ipAddress?: string;
  createdAt: string;
}

export interface MerchantDashboardAnalytics {
  summary: {
    totalCustomers: number;
    activeUsers: number;
    expiredUsers: number;
    todayRevenueBdt: number;
    monthlyRevenueBdt: number;
    totalVouchers: number;
    usedVouchers: number;
    unusedVouchers: number;
    connectedDevices: number;
    onlineRouters: number;
    offlineRouters: number;
    pendingPayments: number;
    dslinkPayBalanceBdt: number;
    dslinkPayTotalFeesBdt: number;
  };
  charts: {
    dailyRevenue: Array<{ date: string; label: string; revenueBdt: number; transactions: number }>;
    monthlyRevenue: Array<{ month: string; revenueBdt: number; feesBdt: number }>;
    customerGrowth: Array<{ date: string; totalCustomers: number; newCustomers: number }>;
    packagePerformance: Array<{ packageId: string; name: string; salesCount: number; revenueBdt: number }>;
    paymentMethodBreakdown: Array<{ method: string; label: string; count: number; amountBdt: number }>;
  };
}

export function computeDslinkPayBreakdown(amountBdt: number, method: WifiPaymentMethodId) {
  const safeGross = Math.max(0, Math.round(Number(amountBdt) || 0));
  const feeBdt = method === 'dslink_pay' ? Math.round((safeGross * DSLINK_PAY_FEE_PERCENT) / 100) : 0;
  return {
    grossBdt: safeGross,
    feePercent: method === 'dslink_pay' ? DSLINK_PAY_FEE_PERCENT : 0,
    feeBdt,
    merchantNetBdt: Math.max(0, safeGross - feeBdt),
  };
}

export function formatMinutesHuman(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  if (m < 1440) {
    const hrs = Math.round((m / 60) * 10) / 10;
    return `${hrs} hr${hrs === 1 ? '' : 's'}`;
  }
  const days = Math.round((m / 1440) * 10) / 10;
  return `${days} day${days === 1 ? '' : 's'}`;
}

export function normalizeSubdomainSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function formatBdTaka(amount: number): string {
  const n = Math.round(Number(amount) || 0);
  return `৳${n.toLocaleString('en-BD')}`;
}
