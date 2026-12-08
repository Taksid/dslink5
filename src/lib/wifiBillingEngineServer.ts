import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  DEFAULT_COVER_STYLE_TEMPLATES,
  DEFAULT_PORTAL_SECTIONS,
  DEFAULT_SLIDER_CONFIG,
  DSLINK_PAY_FEE_PERCENT,
  PORTAL_TEMPLATES,
  SUBSCRIPTION_GRACE_DAYS,
  TRIAL_MONTHS_FREE,
  VOUCHER_DURATION_PRESETS,
  WIFIBILL_SUBSCRIPTION_PLANS,
  computeDslinkPayBreakdown,
  getEffectivePackagePriceBdt,
  normalizeSubdomainSlug,
  type CoverStyleKey,
  type MerchantAccountStatus,
  type MerchantBrandingSettings,
  type MerchantDashboardAnalytics,
  type MerchantPaymentMethodPublicConfig,
  type PortalAnnouncement,
  type PortalBuilderSnapshot,
  type PortalCoverBanner,
  type PortalDesignConfig,
  type PortalSliderConfig,
  type PortalTemplateId,
  type RouterAuthMode,
  type RouterVendor,
  type SaaSSubscriptionInvoice,
  type SaaSSubscriptionPlanId,
  type VoucherValidityPreset,
  type WifiActiveSession,
  type WifiAuditLog,
  type WifiBillRole,
  type WifiCoupon,
  type WifiCustomer,
  type WifiMerchantPublic,
  type WifiPackage,
  type WifiPaymentMethodId,
  type WifiPaymentTransaction,
  type WifiRouterPublic,
  type WifiSupportTicket,
  type WifiVoucher,
} from './wifiBillingTypes';
import {
  decryptVaultSecret,
  disconnectHotspotUserReal,
  encryptVaultSecret,
  generateRouterInstallScript,
  provisionVoucherOnRouterReal,
  testRouterConnectionReal,
} from './wifiRouterEngineServer';

interface StoredPaymentGatewaySecret {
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
  apiMode?: 'sandbox' | 'live';
  encryptedApiKey?: string;
  encryptedApiSecret?: string;
  encryptedWebhookSecret?: string;
  apiEndpointUrl?: string;
  isCustomGateway?: boolean;
  providerCode?: string;
}

interface StoredMerchantRecord {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  mobile: string;
  address: string;
  wifiSsid: string;
  subdomain: string;
  logoUrl: string;
  passwordHash: string;
  passwordSalt: string;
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
  portalDraft?: PortalBuilderSnapshot;
  portalPublished?: PortalBuilderSnapshot;
  paymentMethods: Record<string, StoredPaymentGatewaySecret>;
  dataRetentionDays: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredRouterRecord {
  id: string;
  merchantId: string;
  name: string;
  vendor: RouterVendor;
  authMode: RouterAuthMode;
  host: string;
  apiPort: number;
  useTls: boolean;
  apiUsername: string;
  encryptedPassword: string;
  hotspotInterface: string;
  hotspotServerName: string;
  hotspotPoolRange: string;
  dnsName: string;
  radiusHost: string;
  encryptedRadiusSecret: string;
  openNdsZone: string;
  encryptedFasKey: string;
  status: 'online' | 'offline' | 'error' | 'untested';
  lastTestedAt: string | null;
  lastConfiguredAt: string | null;
  lastError: string | null;
  routerIdentity: string | null;
  routerOsVersion: string | null;
  activeSessionsCount: number;
  cpuLoadPercent: number | null;
  lastConfigSnapshot: {
    hotspotInterface: string;
    hotspotServerName: string;
    hotspotPoolRange: string;
    dnsName: string;
    authMode: RouterAuthMode;
    savedAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface CustomerOtpChallenge {
  merchantId: string;
  phone: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
}

interface PlatformSettings {
  dslinkPayEnabled: boolean;
  dslinkPayFeePercent: number;
  defaultTrialMonths: number;
  seoTitle: string;
  seoDescription: string;
  superAdminContactEmail: string;
  supportWhatsapp: string;
}

interface WifiBillingPersistedState {
  merchants: StoredMerchantRecord[];
  routers: StoredRouterRecord[];
  packages: WifiPackage[];
  vouchers: WifiVoucher[];
  coupons: WifiCoupon[];
  customers: WifiCustomer[];
  sessions: WifiActiveSession[];
  payments: WifiPaymentTransaction[];
  saasInvoices: SaaSSubscriptionInvoice[];
  tickets: WifiSupportTicket[];
  auditLogs: WifiAuditLog[];
  platformSettings: PlatformSettings;
  superAdminPasswordRecord?: {
    hash: string;
    salt: string;
    claimedAt: string;
  } | null;
  seqCounter: number;
}

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  dslinkPayEnabled: true,
  dslinkPayFeePercent: DSLINK_PAY_FEE_PERCENT,
  defaultTrialMonths: TRIAL_MONTHS_FREE,
  seoTitle: 'DSLink WiFi Billing — MikroTik & OpenWrt Hotspot SaaS by DevSpark Soft',
  seoDescription:
    'Multi-tenant MikroTik RouterOS and OpenWrt WiFi Billing SaaS in Bangladesh with QR vouchers, captive portal, bKash/Nagad/DSLink Pay, and 3 months free trial.',
  superAdminContactEmail: 'sales@devsparksoft.com.bd',
  supportWhatsapp: '+8801326370218',
};

const STORE_FILE_PATH =
  process.env.WIFIBILL_STORE_PATH ||
  path.join(os.tmpdir(), 'dslink-wifibill-saas-store.json');

const MEDIA_DIR_PATH =
  process.env.WIFIBILL_MEDIA_DIR ||
  path.join(os.tmpdir(), 'dslink-wifibill-media');

function createDefaultDesignConfig(merchant: {
  businessName: string;
  branding: MerchantBrandingSettings;
}): PortalDesignConfig {
  const tpl = PORTAL_TEMPLATES[0];
  return {
    templateId: 'obsidian_noc',
    faviconUrl: '',
    backgroundStyle: tpl.backgroundStyle,
    backgroundColor: tpl.backgroundColor,
    surfaceColor: tpl.surfaceColor,
    fontFamily: tpl.fontFamily,
    buttonStyle: tpl.buttonStyle,
    footerText: `${merchant.businessName} · High-Speed WiFi Access Portal`,
    facebookUrl: '',
    instagramUrl: '',
    websiteUrl: '',
    slider: { ...DEFAULT_SLIDER_CONFIG },
    sections: DEFAULT_PORTAL_SECTIONS.map((s) => ({ ...s })),
  };
}

function createDefaultCoversForMerchant(businessName: string, wifiSsid: string): PortalCoverBanner[] {
  const now = new Date().toISOString();
  const starterStyles: CoverStyleKey[] = ['modern_wifi', 'premium_broadband', 'isp_service'];
  return starterStyles.map((styleKey, idx) => {
    const spec = DEFAULT_COVER_STYLE_TEMPLATES.find((t) => t.styleKey === styleKey) || DEFAULT_COVER_STYLE_TEMPLATES[0];
    return {
      id: `cov_init_${styleKey}_${idx + 1}`,
      styleKey,
      title: spec.name,
      heading: idx === 0 ? `Welcome to ${businessName} WiFi` : spec.heading,
      subtitle: idx === 0 ? `Connected to ${wifiSsid} · ${spec.subtitle}` : spec.subtitle,
      description: spec.description,
      desktopImageUrl: `preset://${styleKey}:desktop`,
      mobileImageUrl: `preset://${styleKey}:mobile`,
      showLogo: idx === 0,
      ctaText: spec.ctaText,
      ctaDestination: spec.ctaDestination,
      textPosition: spec.textPosition,
      overlayColor: spec.overlayColor,
      overlayOpacity: spec.overlayOpacity,
      enabled: true,
      isDefault: idx === 0,
      order: idx,
      createdAt: now,
      updatedAt: now,
    };
  });
}

function createDefaultAnnouncements(businessName: string): PortalAnnouncement[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ann_welcome_offer',
      title: 'Instant Automated Activation',
      message: `Connect via ${businessName} packages with verified bKash, Nagad, Rocket, Upay, Bank Transfer, or DSLink Pay.`,
      type: 'offer',
      displayMode: 'top_bar',
      ctaText: 'View Plans',
      ctaLink: '#packages',
      accentColor: '#06b6d4',
      startAt: null,
      endAt: null,
      enabled: true,
      priority: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function cloneSnapshot(snap: PortalBuilderSnapshot): PortalBuilderSnapshot {
  return JSON.parse(JSON.stringify(snap));
}

let runtimeSigningSecret: string | null = null;
function getSessionSigningSecret(): string {
  const envSecret =
    process.env.WIFIBILL_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.RETAILER_SESSION_SECRET ||
    '';
  if (envSecret.trim().length >= 16) return envSecret.trim();
  if (!runtimeSigningSecret) {
    runtimeSigningSecret = crypto.randomBytes(32).toString('hex');
  }
  return runtimeSigningSecret;
}

function getWebhookSigningSecret(): string {
  return (
    process.env.DSLINK_PAY_WEBHOOK_SECRET ||
    crypto
      .createHmac('sha256', getSessionSigningSecret())
      .update('dslink-pay-webhook-v1')
      .digest('hex')
  );
}

function hashPasswordScrypt(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

function verifyPasswordScrypt(password: string, storedHash: string, storedSalt: string): boolean {
  if (!password || !storedHash || !storedSalt) return false;
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSignedToken(payload: { sub: string; role: WifiBillRole; merchantId?: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySignedWifiToken(
  token: string
): { sub: string; role: WifiBillRole; merchantId?: string; exp: number } | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export class WifiBillingEngine {
  private state: WifiBillingPersistedState;
  private otpChallenges = new Map<string, CustomerOtpChallenge>();
  private eventSubscribers = new Set<(event: { type: string; merchantId: string | null; payload: any }) => void>();

  constructor() {
    this.state = {
      merchants: [],
      routers: [],
      packages: [],
      vouchers: [],
      coupons: [],
      customers: [],
      sessions: [],
      payments: [],
      saasInvoices: [],
      tickets: [],
      auditLogs: [],
      platformSettings: { ...DEFAULT_PLATFORM_SETTINGS },
      superAdminPasswordRecord: null,
      seqCounter: 1000,
    };
    this.loadFromDisk();
  }

  subscribeEvents(listener: (event: { type: string; merchantId: string | null; payload: any }) => void): () => void {
    this.eventSubscribers.add(listener);
    return () => this.eventSubscribers.delete(listener);
  }

  private emit(type: string, merchantId: string | null, payload: any) {
    for (const listener of this.eventSubscribers) {
      try {
        listener({ type, merchantId, payload });
      } catch {
        // ignore subscriber errors
      }
    }
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(STORE_FILE_PATH)) {
        const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.state = {
            ...this.state,
            ...parsed,
            platformSettings: {
              ...DEFAULT_PLATFORM_SETTINGS,
              ...(parsed.platformSettings || {}),
            },
          };
        }
      }
    } catch {
      // Keep clean initial store on read failure
    }
  }

  private persistToDisk() {
    try {
      const dir = path.dirname(STORE_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${STORE_FILE_PATH}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state), 'utf8');
      fs.renameSync(tmp, STORE_FILE_PATH);
    } catch {
      // Non-fatal in read-only environments
    }
  }

  private nextId(prefix: string): string {
    this.state.seqCounter += 1;
    return `${prefix}_${Date.now().toString(36)}_${this.state.seqCounter}_${crypto
      .randomBytes(3)
      .toString('hex')}`;
  }

  private recordAudit(entry: Omit<WifiAuditLog, 'id' | 'createdAt'>) {
    const log: WifiAuditLog = {
      id: this.nextId('aud'),
      createdAt: new Date().toISOString(),
      ...entry,
    };
    this.state.auditLogs.unshift(log);
    if (this.state.auditLogs.length > 2000) {
      this.state.auditLogs.length = 2000;
    }
  }

  private ensureMerchantPortalState(m: StoredMerchantRecord): { draft: PortalBuilderSnapshot; published: PortalBuilderSnapshot } {
    if (!m.portalPublished) {
      const initSnap: PortalBuilderSnapshot = {
        branding: { ...m.branding },
        design: createDefaultDesignConfig(m),
        covers: createDefaultCoversForMerchant(m.businessName, m.wifiSsid),
        announcements: createDefaultAnnouncements(m.businessName),
        logoUrl: m.logoUrl,
        businessName: m.businessName,
        wifiSsid: m.wifiSsid,
        updatedAt: m.updatedAt || new Date().toISOString(),
      };
      m.portalPublished = cloneSnapshot(initSnap);
    }
    if (!m.portalDraft) {
      m.portalDraft = cloneSnapshot(m.portalPublished);
    }
    return { draft: m.portalDraft, published: m.portalPublished };
  }

  toPublicMerchant(m: StoredMerchantRecord, sourceSnapshot?: PortalBuilderSnapshot): WifiMerchantPublic {
    const { draft, published } = this.ensureMerchantPortalState(m);
    const snap = sourceSnapshot || draft;
    const publicMethods: Record<string, MerchantPaymentMethodPublicConfig> = {};
    const builtInIds: string[] = ['bkash', 'nagad', 'rocket', 'upay', 'bank_transfer', 'dslink_pay'];
    const allIds = Array.from(new Set([...builtInIds, ...Object.keys(m.paymentMethods || {})]));
    for (const id of allIds) {
      const raw = m.paymentMethods?.[id];
      if (!raw && !builtInIds.includes(id)) continue;
      publicMethods[id] = {
        enabled: raw ? raw.enabled : id === 'dslink_pay',
        mode: raw ? raw.mode : id === 'dslink_pay' ? 'dslink_pay' : 'manual_number',
        displayName:
          raw?.displayName ||
          (id === 'dslink_pay'
            ? 'DSLink Pay (2% Fee)'
            : id === 'bank_transfer'
            ? 'Bank Transfer'
            : id.toUpperCase()),
        accountNumber: raw?.accountNumber || '',
        accountType: raw?.accountType,
        bankName: raw?.bankName,
        accountTitle: raw?.accountTitle,
        branchName: raw?.branchName,
        routingNumber: raw?.routingNumber,
        instructions: raw?.instructions,
        hasApiCredentials: Boolean(raw?.encryptedApiKey && raw?.encryptedApiSecret),
        apiMode: raw?.apiMode || 'live',
        isCustomGateway: Boolean(raw?.isCustomGateway || !builtInIds.includes(id)),
        providerCode: raw?.providerCode || id,
      };
    }

    const draftJson = JSON.stringify({
      design: draft.design,
      covers: draft.covers,
      announcements: draft.announcements,
      branding: draft.branding,
      logoUrl: draft.logoUrl,
      businessName: draft.businessName,
      wifiSsid: draft.wifiSsid,
    });
    const pubJson = JSON.stringify({
      design: published.design,
      covers: published.covers,
      announcements: published.announcements,
      branding: published.branding,
      logoUrl: published.logoUrl,
      businessName: published.businessName,
      wifiSsid: published.wifiSsid,
    });

    return {
      id: m.id,
      businessName: snap.businessName || m.businessName,
      ownerName: m.ownerName,
      email: m.email,
      mobile: m.mobile,
      address: m.address,
      wifiSsid: snap.wifiSsid || m.wifiSsid,
      subdomain: m.subdomain,
      portalDomain: `${m.subdomain}.wifibill.devsparksoft.com.bd`,
      portalPath: `/wifibill/portal/${m.subdomain}`,
      logoUrl: snap.logoUrl !== undefined ? snap.logoUrl : m.logoUrl,
      status: m.status,
      planId: m.planId,
      trialStartedAt: m.trialStartedAt,
      trialEndsAt: m.trialEndsAt,
      nextRenewalAt: m.nextRenewalAt,
      graceEndsAt: m.graceEndsAt,
      dslinkPayEnabled: m.dslinkPayEnabled,
      dslinkPayBalanceBdt: m.dslinkPayBalanceBdt,
      dslinkPayTotalFeesBdt: m.dslinkPayTotalFeesBdt,
      directRevenueBdt: m.directRevenueBdt,
      branding: { ...snap.branding },
      portalDesign: JSON.parse(JSON.stringify(snap.design)),
      covers: [...(snap.covers || [])].sort((a, b) => a.order - b.order),
      announcements: [...(snap.announcements || [])].sort((a, b) => a.priority - b.priority),
      hasUnpublishedPortalChanges: draftJson !== pubJson,
      portalDraftUpdatedAt: draft.updatedAt,
      portalPublishedAt: published.updatedAt,
      paymentMethods: publicMethods,
      dataRetentionDays: m.dataRetentionDays,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    };
  }

  toPublicRouter(r: StoredRouterRecord): WifiRouterPublic {
    return {
      id: r.id,
      merchantId: r.merchantId,
      name: r.name,
      vendor: r.vendor,
      authMode: r.authMode,
      host: r.host,
      apiPort: r.apiPort,
      useTls: r.useTls,
      apiUsername: r.apiUsername,
      hasPassword: Boolean(r.encryptedPassword),
      hotspotInterface: r.hotspotInterface,
      hotspotServerName: r.hotspotServerName,
      hotspotPoolRange: r.hotspotPoolRange,
      dnsName: r.dnsName,
      radiusHost: r.radiusHost,
      hasRadiusSecret: Boolean(r.encryptedRadiusSecret),
      openNdsZone: r.openNdsZone,
      status: r.status,
      lastTestedAt: r.lastTestedAt,
      lastConfiguredAt: r.lastConfiguredAt,
      lastError: r.lastError,
      routerIdentity: r.routerIdentity,
      routerOsVersion: r.routerOsVersion,
      activeSessionsCount: r.activeSessionsCount,
      cpuLoadPercent: r.cpuLoadPercent,
      rollbackAvailable: Boolean(r.lastConfigSnapshot),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  }

  getPublicPlatformSnapshot() {
    const activeMerchants = this.state.merchants.filter((m) => m.status !== 'suspended');
    const onlineRouters = this.state.routers.filter((r) => r.status === 'online').length;
    const totalRouters = this.state.routers.length;
    const totalCustomers = this.state.customers.length;
    const activeSessions = this.state.sessions.filter((s) => s.active).length;
    const verifiedRevenueBdt = this.state.payments
      .filter((p) => p.status === 'verified_paid')
      .reduce((sum, p) => sum + p.grossAmountBdt, 0);

    return {
      website: 'https://devsparksoft.com.bd/wifibill',
      brand: 'DSLink WiFi Billing',
      developer: 'DevSpark Soft',
      plans: WIFIBILL_SUBSCRIPTION_PLANS,
      liveStats: {
        merchantsRegistered: this.state.merchants.length,
        activeMerchants: activeMerchants.length,
        routersConfigured: totalRouters,
        onlineRouters,
        packagesPublished: this.state.packages.filter((p) => p.active).length,
        totalCustomers,
        activeSessions,
        totalVouchersIssued: this.state.vouchers.length,
        verifiedRevenueBdt,
      },
      gatewayCapabilities: {
        dslinkPayEnabled: this.state.platformSettings.dslinkPayEnabled,
        dslinkPayFeePercent: this.state.platformSettings.dslinkPayFeePercent,
        supportedMethods: ['bkash', 'nagad', 'rocket', 'upay', 'bank_transfer', 'dslink_pay'],
      },
      publicPortals: activeMerchants.slice(0, 6).map((m) => ({
        businessName: m.businessName,
        subdomain: m.subdomain,
        wifiSsid: m.wifiSsid,
        portalPath: `/wifibill/portal/${m.subdomain}`,
      })),
    };
  }

  registerMerchant(input: {
    businessName: string;
    ownerName: string;
    email: string;
    mobile: string;
    password: string;
    address: string;
    wifiSsid: string;
    subdomain: string;
    logoUrl?: string;
  }) {
    const businessName = String(input.businessName || '').trim();
    const ownerName = String(input.ownerName || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const mobile = String(input.mobile || '').trim();
    const password = String(input.password || '');
    const address = String(input.address || '').trim();
    const wifiSsid = String(input.wifiSsid || '').trim();
    const subdomain = normalizeSubdomainSlug(input.subdomain || businessName);

    if (!businessName || !ownerName || !email || !mobile || password.length < 8 || !wifiSsid || !subdomain) {
      throw Object.assign(
        new Error('All fields are required and password must be at least 8 characters.'),
        { statusCode: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw Object.assign(new Error('Please provide a valid business email address.'), { statusCode: 400 });
    }

    const reservedSlugs = new Set(['www', 'admin', 'api', 'app', 'mail', 'root', 'devsparksoft', 'dslink']);
    if (reservedSlugs.has(subdomain)) {
      throw Object.assign(new Error(`Subdomain "${subdomain}" is reserved. Please pick another.`), { statusCode: 400 });
    }

    if (this.state.merchants.some((m) => m.email.toLowerCase() === email)) {
      throw Object.assign(new Error('An account with this email address already exists.'), { statusCode: 409 });
    }

    if (this.state.merchants.some((m) => m.subdomain === subdomain)) {
      throw Object.assign(new Error(`Subdomain "${subdomain}" is already taken.`), { statusCode: 409 });
    }

    let safeLogo = String(input.logoUrl || '').trim();
    if (safeLogo && !safeLogo.startsWith('data:image/') && !safeLogo.startsWith('/') && !safeLogo.startsWith('https://')) {
      safeLogo = '';
    }
    if (safeLogo.length > 480000) {
      throw Object.assign(new Error('Logo image exceeds maximum 350KB size limit.'), { statusCode: 400 });
    }

    const now = new Date();
    const trialEnds = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const { hash, salt } = hashPasswordScrypt(password);
    const merchantId = this.nextId('merch');

    const defaultPaymentMethods: Record<WifiPaymentMethodId, StoredPaymentGatewaySecret> = {
      bkash: {
        enabled: false,
        mode: 'manual_number',
        displayName: 'bKash',
        accountType: 'Merchant',
        instructions: 'Send money or pay to merchant bKash number and submit Transaction ID for verification.',
      },
      nagad: {
        enabled: false,
        mode: 'manual_number',
        displayName: 'Nagad',
        accountType: 'Merchant',
        instructions: 'Send payment to Nagad account and enter your TrxID.',
      },
      rocket: {
        enabled: false,
        mode: 'manual_number',
        displayName: 'Rocket',
        accountType: 'Merchant',
      },
      upay: {
        enabled: false,
        mode: 'manual_number',
        displayName: 'Upay',
        accountType: 'Merchant',
      },
      bank_transfer: {
        enabled: false,
        mode: 'manual_number',
        displayName: 'Bank Transfer',
        instructions: 'Transfer to our bank account and submit the bank reference for manual approval.',
      },
      dslink_pay: {
        enabled: true,
        mode: 'dslink_pay',
        displayName: 'DSLink Pay',
        instructions: 'Instant verified gateway activation via DSLink Pay (2% processing fee).',
      },
    };

    const initialBranding: MerchantBrandingSettings = {
      primaryColor: '#06b6d4',
      accentColor: '#0f172a',
      portalTheme: 'dark',
      welcomeHeadline: `${businessName} WiFi Hotspot`,
      welcomeSubtitle: `Fast wireless broadband via ${wifiSsid}. Choose a package or enter a voucher code to get online.`,
      supportPhone: mobile,
      supportWhatsapp: mobile,
      supportEmail: email,
      termsAndConditions:
        'Bandwidth access is valid for the purchased duration only. Sharing MAC-bound vouchers beyond device limits is blocked automatically.',
      voucherCardFooter: `Connect to "${wifiSsid}" · Support: ${mobile}`,
      customDomain: '',
      customDomainStatus: 'none',
    };

    const initialPublished: PortalBuilderSnapshot = {
      branding: { ...initialBranding },
      design: createDefaultDesignConfig({ businessName, branding: initialBranding }),
      covers: createDefaultCoversForMerchant(businessName, wifiSsid),
      announcements: createDefaultAnnouncements(businessName),
      logoUrl: safeLogo,
      businessName,
      wifiSsid,
      updatedAt: now.toISOString(),
    };

    const merchant: StoredMerchantRecord = {
      id: merchantId,
      businessName,
      ownerName,
      email,
      mobile,
      address,
      wifiSsid,
      subdomain,
      logoUrl: safeLogo,
      passwordHash: hash,
      passwordSalt: salt,
      status: 'trial',
      planId: 'trial_free',
      trialStartedAt: now.toISOString(),
      trialEndsAt: trialEnds.toISOString(),
      nextRenewalAt: trialEnds.toISOString(),
      graceEndsAt: null,
      dslinkPayEnabled: true,
      dslinkPayBalanceBdt: 0,
      dslinkPayTotalFeesBdt: 0,
      directRevenueBdt: 0,
      branding: initialBranding,
      portalPublished: cloneSnapshot(initialPublished),
      portalDraft: cloneSnapshot(initialPublished),
      paymentMethods: defaultPaymentMethods,
      dataRetentionDays: 365,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.state.merchants.push(merchant);

    // Issue initial 3-month free trial invoice
    const trialInvoice: SaaSSubscriptionInvoice = {
      id: this.nextId('sinv'),
      invoiceNumber: `INV-WB-${now.getFullYear()}-${String(this.state.saasInvoices.length + 1001)}`,
      merchantId,
      merchantName: businessName,
      planId: 'trial_free',
      planName: '3-Month Free Trial (First 90 Days Free)',
      amountBdt: 0,
      status: 'paid',
      periodStart: now.toISOString(),
      periodEnd: trialEnds.toISOString(),
      issuedAt: now.toISOString(),
      paidAt: now.toISOString(),
    };
    this.state.saasInvoices.unshift(trialInvoice);

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: ownerName,
      action: 'merchant.registered',
      targetType: 'merchant',
      targetId: merchantId,
      outcome: 'success',
      details: `Registered ${businessName} (${subdomain}.wifibill.devsparksoft.com.bd) with 3-month free trial`,
    });

    this.persistToDisk();
    this.emit('merchant:registered', null, { merchantId, businessName, subdomain });

    const token = createSignedToken({
      sub: merchantId,
      role: 'merchant_owner',
      merchantId,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    return {
      token,
      merchant: this.toPublicMerchant(merchant),
    };
  }

  loginMerchant(identifier: string, password: string) {
    const cleanId = String(identifier || '').trim().toLowerCase();
    const merchant = this.state.merchants.find(
      (m) => m.email.toLowerCase() === cleanId || m.mobile.toLowerCase() === cleanId || m.subdomain === cleanId
    );
    if (!merchant || !verifyPasswordScrypt(password, merchant.passwordHash, merchant.passwordSalt)) {
      throw Object.assign(new Error('Invalid email/mobile or password.'), { statusCode: 401 });
    }
    const token = createSignedToken({
      sub: merchant.id,
      role: 'merchant_owner',
      merchantId: merchant.id,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    return {
      token,
      merchant: this.toPublicMerchant(merchant),
    };
  }

  getSuperAdminAuthStatus() {
    const envConfigured = Boolean(
      (process.env.DSLINK_PAY_ADMIN_PASSWORD || '').trim() ||
        (process.env.ADMIN_API_SECRET || '').trim()
    );
    const claimed = Boolean(this.state.superAdminPasswordRecord?.hash);
    return {
      envConfigured,
      claimed,
      needsFirstRunSetup: !envConfigured && !claimed,
    };
  }

  claimOrLoginSuperAdmin(password: string, mode: 'claim' | 'login') {
    const clean = String(password || '');
    if (clean.length < 8) {
      throw Object.assign(new Error('Super-Admin password must be at least 8 characters.'), { statusCode: 400 });
    }
    const envAdmin =
      (process.env.DSLINK_PAY_ADMIN_PASSWORD || '').trim() ||
      (process.env.ADMIN_API_SECRET || '').trim();

    if (mode === 'claim') {
      if (envAdmin || this.state.superAdminPasswordRecord?.hash) {
        throw Object.assign(new Error('Super-Admin credentials are already configured.'), { statusCode: 409 });
      }
      const { hash, salt } = hashPasswordScrypt(clean);
      this.state.superAdminPasswordRecord = {
        hash,
        salt,
        claimedAt: new Date().toISOString(),
      };
      this.persistToDisk();
    } else {
      let valid = false;
      if (envAdmin) {
        const a = Buffer.from(clean);
        const b = Buffer.from(envAdmin);
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (this.state.superAdminPasswordRecord) {
        valid = verifyPasswordScrypt(
          clean,
          this.state.superAdminPasswordRecord.hash,
          this.state.superAdminPasswordRecord.salt
        );
      }
      if (!valid) {
        throw Object.assign(new Error('Invalid Super-Admin password.'), { statusCode: 401 });
      }
    }

    const token = createSignedToken({
      sub: 'super_admin_devspark',
      role: 'super_admin',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    return { token };
  }

  getMerchantByIdOrThrow(merchantId: string): StoredMerchantRecord {
    const m = this.state.merchants.find((x) => x.id === merchantId);
    if (!m) throw Object.assign(new Error('Merchant workspace not found.'), { statusCode: 404 });
    return m;
  }

  resolveMerchantBySlugOrDomain(slugOrHost: string): StoredMerchantRecord | null {
    const clean = String(slugOrHost || '').trim().toLowerCase();
    if (!clean) return null;
    const direct = this.state.merchants.find((m) => m.subdomain === clean);
    if (direct) return direct;
    // Match custom domain or subdomain host like "fastnet.wifibill.devsparksoft.com.bd"
    if (clean.includes('.wifibill.')) {
      const prefix = clean.split('.wifibill.')[0];
      const bySub = this.state.merchants.find((m) => m.subdomain === prefix);
      if (bySub) return bySub;
    }
    return (
      this.state.merchants.find(
        (m) => m.branding.customDomain && m.branding.customDomain.toLowerCase() === clean
      ) || null
    );
  }

  getMerchantDashboardPayload(merchantId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const routers = this.state.routers.filter((r) => r.merchantId === merchantId).map((r) => this.toPublicRouter(r));
    const packages = this.state.packages.filter((p) => p.merchantId === merchantId);
    const vouchers = this.state.vouchers.filter((v) => v.merchantId === merchantId);
    const coupons = this.state.coupons.filter((c) => c.merchantId === merchantId);
    const customers = this.state.customers.filter((c) => c.merchantId === merchantId);
    const sessions = this.state.sessions.filter((s) => s.merchantId === merchantId);
    const payments = this.state.payments.filter((p) => p.merchantId === merchantId);
    const saasInvoices = this.state.saasInvoices.filter((i) => i.merchantId === merchantId);
    const tickets = this.state.tickets.filter((t) => t.merchantId === merchantId);
    const auditLogs = this.state.auditLogs.filter((l) => l.merchantId === merchantId).slice(0, 120);

    const analytics = this.computeMerchantAnalytics(merchant, routers, packages, vouchers, customers, sessions, payments);
    return {
      merchant: this.toPublicMerchant(merchant),
      analytics,
      routers,
      packages,
      vouchers,
      coupons,
      customers,
      sessions,
      payments,
      saasInvoices,
      tickets,
      auditLogs,
    };
  }

  private computeMerchantAnalytics(
    merchant: StoredMerchantRecord,
    routers: WifiRouterPublic[],
    packages: WifiPackage[],
    vouchers: WifiVoucher[],
    customers: WifiCustomer[],
    sessions: WifiActiveSession[],
    payments: WifiPaymentTransaction[]
  ): MerchantDashboardAnalytics {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    const verifiedPayments = payments.filter((p) => p.status === 'verified_paid');
    const todayRevenueBdt = verifiedPayments
      .filter((p) => p.createdAt.slice(0, 10) === todayKey)
      .reduce((sum, p) => sum + p.grossAmountBdt, 0);
    const monthlyRevenueBdt = verifiedPayments
      .filter((p) => p.createdAt.slice(0, 7) === monthKey)
      .reduce((sum, p) => sum + p.grossAmountBdt, 0);

    // 7-day daily revenue chart
    const dailyRevenue: MerchantDashboardAnalytics['charts']['dailyRevenue'] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const dayPayments = verifiedPayments.filter((p) => p.createdAt.slice(0, 10) === iso);
      dailyRevenue.push({
        date: iso,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenueBdt: dayPayments.reduce((s, p) => s + p.grossAmountBdt, 0),
        transactions: dayPayments.length,
      });
    }

    // 6-month revenue chart
    const monthlyRevenue: MerchantDashboardAnalytics['charts']['monthlyRevenue'] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mPay = verifiedPayments.filter((p) => p.createdAt.slice(0, 7) === ym);
      monthlyRevenue.push({
        month: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        revenueBdt: mPay.reduce((s, p) => s + p.grossAmountBdt, 0),
        feesBdt: mPay.reduce((s, p) => s + p.dslinkPayFeeBdt, 0),
      });
    }

    // Customer growth (last 7 days cumulative)
    const customerGrowth: MerchantDashboardAnalytics['charts']['customerGrowth'] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      customerGrowth.push({
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        totalCustomers: customers.filter((c) => c.createdAt.slice(0, 10) <= iso).length,
        newCustomers: customers.filter((c) => c.createdAt.slice(0, 10) === iso).length,
      });
    }

    // Package performance
    const packagePerformance = packages.map((pkg) => {
      const pkgPays = verifiedPayments.filter((p) => p.packageId === pkg.id);
      return {
        packageId: pkg.id,
        name: pkg.name,
        salesCount: pkgPays.length,
        revenueBdt: pkgPays.reduce((s, p) => s + p.grossAmountBdt, 0),
      };
    });

    // Payment method breakdown
    const methodLabels: Array<{ id: WifiPaymentMethodId; label: string }> = [
      { id: 'bkash', label: 'bKash' },
      { id: 'nagad', label: 'Nagad' },
      { id: 'rocket', label: 'Rocket' },
      { id: 'upay', label: 'Upay' },
      { id: 'bank_transfer', label: 'Bank Transfer' },
      { id: 'dslink_pay', label: 'DSLink Pay' },
    ];
    const paymentMethodBreakdown = methodLabels.map((m) => {
      const rows = verifiedPayments.filter((p) => p.method === m.id);
      return {
        method: m.id,
        label: m.label,
        count: rows.length,
        amountBdt: rows.reduce((s, p) => s + p.grossAmountBdt, 0),
      };
    });

    return {
      summary: {
        totalCustomers: customers.length,
        activeUsers: customers.filter((c) => c.status === 'active').length,
        expiredUsers: customers.filter((c) => c.status === 'expired').length,
        todayRevenueBdt,
        monthlyRevenueBdt,
        totalVouchers: vouchers.length,
        usedVouchers: vouchers.filter((v) => v.status === 'used' || v.status === 'active').length,
        unusedVouchers: vouchers.filter((v) => v.status === 'unused').length,
        connectedDevices: sessions.filter((s) => s.active).length,
        onlineRouters: routers.filter((r) => r.status === 'online').length,
        offlineRouters: routers.filter((r) => r.status !== 'online').length,
        pendingPayments: payments.filter((p) => p.status === 'pending_manual_approval').length,
        dslinkPayBalanceBdt: merchant.dslinkPayBalanceBdt,
        dslinkPayTotalFeesBdt: merchant.dslinkPayTotalFeesBdt,
      },
      charts: {
        dailyRevenue,
        monthlyRevenue,
        customerGrowth,
        packagePerformance,
        paymentMethodBreakdown,
      },
    };
  }

  createOrUpdatePackage(merchantId: string, body: Partial<WifiPackage>) {
    this.getMerchantByIdOrThrow(merchantId);
    const name = String(body.name || '').trim();
    const priceBdt = Math.max(0, Math.round(Number(body.priceBdt || 0)));
    const promoRaw = body.promoPriceBdt;
    const promoPriceBdt =
      promoRaw !== undefined && promoRaw !== null && String(promoRaw) !== ''
        ? Math.max(0, Math.round(Number(promoRaw)))
        : null;
    const promoLabel = body.promoLabel ? String(body.promoLabel).trim().slice(0, 48) : undefined;
    const offerStartsAt = body.offerStartsAt ? String(body.offerStartsAt).trim() : null;
    const offerEndsAt = body.offerEndsAt ? String(body.offerEndsAt).trim() : null;
    const validityPreset: VoucherValidityPreset = (body.validityPreset as VoucherValidityPreset) || '1d';
    const presetSpec = VOUCHER_DURATION_PRESETS.find((p) => p.preset === validityPreset);
    const durationMinutes =
      validityPreset === 'custom'
        ? Math.max(5, Math.round(Number(body.durationMinutes || 60)))
        : presetSpec?.durationMinutes || Math.max(5, Math.round(Number(body.durationMinutes || 60)));

    if (!name) throw Object.assign(new Error('Package name is required.'), { statusCode: 400 });

    const now = new Date().toISOString();
    if (body.id) {
      const existing = this.state.packages.find((p) => p.id === body.id && p.merchantId === merchantId);
      if (!existing) throw Object.assign(new Error('Package not found for this merchant.'), { statusCode: 404 });
      Object.assign(existing, {
        name,
        description: String(body.description !== undefined ? body.description : existing.description || '').trim(),
        priceBdt,
        promoPriceBdt,
        promoLabel,
        offerStartsAt,
        offerEndsAt,
        validityPreset,
        durationMinutes,
        downloadMbps: Math.max(1, Number(body.downloadMbps || existing.downloadMbps || 10)),
        uploadMbps: Math.max(1, Number(body.uploadMbps || existing.uploadMbps || 10)),
        dataLimitMb: body.dataLimitMb ? Math.max(50, Math.round(Number(body.dataLimitMb))) : null,
        deviceLimit: Math.max(1, Math.round(Number(body.deviceLimit || 1))),
        routerProfileName:
          String(body.routerProfileName || '').trim() ||
          `dsl-${normalizeSubdomainSlug(name)}`,
        popular: body.popular !== undefined ? Boolean(body.popular) : existing.popular,
        active: body.active !== undefined ? Boolean(body.active) : existing.active,
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : existing.sortOrder,
        updatedAt: now,
      });
      this.persistToDisk();
      this.emit('package:updated', merchantId, existing);
      return existing;
    }

    const pkg: WifiPackage = {
      id: this.nextId('pkg'),
      merchantId,
      name,
      description: String(body.description || `${formatDurationText(durationMinutes)} WiFi access`).trim(),
      priceBdt,
      promoPriceBdt,
      promoLabel,
      offerStartsAt,
      offerEndsAt,
      validityPreset,
      durationMinutes,
      downloadMbps: Math.max(1, Number(body.downloadMbps || 10)),
      uploadMbps: Math.max(1, Number(body.uploadMbps || 10)),
      dataLimitMb: body.dataLimitMb ? Math.max(50, Math.round(Number(body.dataLimitMb))) : null,
      deviceLimit: Math.max(1, Math.round(Number(body.deviceLimit || 1))),
      routerProfileName:
        String(body.routerProfileName || '').trim() ||
        `dsl-${normalizeSubdomainSlug(name)}-${crypto.randomBytes(2).toString('hex')}`,
      popular: Boolean(body.popular),
      active: body.active !== undefined ? Boolean(body.active) : true,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : 0,
      createdAt: now,
      updatedAt: now,
    };
    this.state.packages.unshift(pkg);
    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: 'Merchant',
      action: 'package.created',
      targetType: 'package',
      targetId: pkg.id,
      outcome: 'success',
      details: `Created package ${pkg.name} (৳${pkg.priceBdt})`,
    });
    this.persistToDisk();
    this.emit('package:created', merchantId, pkg);
    return pkg;
  }

  deletePackage(merchantId: string, packageId: string) {
    const idx = this.state.packages.findIndex((p) => p.id === packageId && p.merchantId === merchantId);
    if (idx < 0) throw Object.assign(new Error('Package not found.'), { statusCode: 404 });
    this.state.packages.splice(idx, 1);
    this.persistToDisk();
  }

  generateVouchersBatch(merchantId: string, opts: {
    packageId: string;
    quantity: number;
    prefix?: string;
    customCode?: string;
    validityPreset?: VoucherValidityPreset;
    customMinutes?: number;
    dataLimitMb?: number | null;
    deviceLimit?: number;
  }) {
    this.getMerchantByIdOrThrow(merchantId);
    const pkg = this.state.packages.find((p) => p.id === opts.packageId && p.merchantId === merchantId);
    if (!pkg) throw Object.assign(new Error('Selected package not found.'), { statusCode: 404 });

    const qty = opts.customCode ? 1 : Math.min(200, Math.max(1, Math.round(Number(opts.quantity || 1))));
    const prefix = String(opts.prefix || 'DSL')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'DSL';
    const preset = opts.validityPreset || pkg.validityPreset;
    const presetSpec = VOUCHER_DURATION_PRESETS.find((x) => x.preset === preset);
    const durationMinutes =
      preset === 'custom'
        ? Math.max(5, Math.round(Number(opts.customMinutes || pkg.durationMinutes)))
        : presetSpec?.durationMinutes || pkg.durationMinutes;

    const batchId = this.nextId('batch');
    const created: WifiVoucher[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < qty; i++) {
      let code = '';
      if (opts.customCode && i === 0) {
        code = String(opts.customCode).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
        if (!code || code.length < 4) {
          throw Object.assign(new Error('Custom voucher code must be at least 4 alphanumeric characters.'), { statusCode: 400 });
        }
        if (this.state.vouchers.some((v) => v.merchantId === merchantId && v.code === code)) {
          throw Object.assign(new Error(`Voucher code ${code} already exists.`), { statusCode: 409 });
        }
      } else {
        do {
          const r1 = crypto.randomBytes(2).toString('hex').toUpperCase();
          const r2 = crypto.randomBytes(2).toString('hex').toUpperCase();
          code = `${prefix}-${r1}-${r2}`;
        } while (this.state.vouchers.some((v) => v.merchantId === merchantId && v.code === code));
      }

      const v: WifiVoucher = {
        id: this.nextId('vch'),
        merchantId,
        batchId,
        code,
        packageId: pkg.id,
        packageName: pkg.name,
        priceBdt: pkg.priceBdt,
        validityPreset: preset,
        durationMinutes,
        dataLimitMb: opts.dataLimitMb !== undefined ? opts.dataLimitMb : pkg.dataLimitMb,
        deviceLimit: Math.max(1, Number(opts.deviceLimit || pkg.deviceLimit)),
        status: 'unused',
        syncedRouterIds: [],
        createdAt: now,
      };
      created.push(v);
      this.state.vouchers.unshift(v);
    }

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: 'Merchant',
      action: 'vouchers.generated',
      targetType: 'voucher_batch',
      targetId: batchId,
      outcome: 'success',
      details: `Generated ${created.length} vouchers for package "${pkg.name}"`,
    });

    this.persistToDisk();
    this.emit('vouchers:generated', merchantId, { batchId, count: created.length });
    return { batchId, vouchers: created };
  }

  getVouchersByBatchOrIds(merchantId: string, batchId?: string, voucherIds?: string[]) {
    return this.state.vouchers.filter((v) => {
      if (v.merchantId !== merchantId) return false;
      if (batchId && v.batchId === batchId) return true;
      if (voucherIds?.length && voucherIds.includes(v.id)) return true;
      return !batchId && (!voucherIds || voucherIds.length === 0);
    });
  }

  createCoupon(merchantId: string, body: { code: string; discountType: 'percentage' | 'fixed'; discountValue: number; maxUses: number; expiresAt?: string | null }) {
    this.getMerchantByIdOrThrow(merchantId);
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code || code.length < 3) throw Object.assign(new Error('Coupon code must be at least 3 characters.'), { statusCode: 400 });
    if (this.state.coupons.some((c) => c.merchantId === merchantId && c.code === code)) {
      throw Object.assign(new Error(`Coupon "${code}" already exists.`), { statusCode: 409 });
    }
    const coupon: WifiCoupon = {
      id: this.nextId('cpn'),
      merchantId,
      code,
      discountType: body.discountType === 'fixed' ? 'fixed' : 'percentage',
      discountValue: Math.max(1, Math.round(Number(body.discountValue || 10))),
      maxUses: Math.max(1, Math.round(Number(body.maxUses || 100))),
      usedCount: 0,
      expiresAt: body.expiresAt || null,
      active: true,
      createdAt: new Date().toISOString(),
    };
    this.state.coupons.unshift(coupon);
    this.persistToDisk();
    return coupon;
  }

  async saveRouterConfig(merchantId: string, body: any): Promise<WifiRouterPublic> {
    this.getMerchantByIdOrThrow(merchantId);
    const name = String(body.name || '').trim();
    const vendor: RouterVendor = body.vendor === 'openwrt' ? 'openwrt' : 'mikrotik';
    const host = String(body.host || '').trim();
    const apiPort = Math.max(1, Math.min(65535, Math.round(Number(body.apiPort || (vendor === 'mikrotik' ? 8728 : 443)))));
    const useTls = Boolean(body.useTls);
    const apiUsername = String(body.apiUsername || (vendor === 'mikrotik' ? 'admin' : 'root')).trim();
    const authMode: RouterAuthMode =
      body.authMode === 'radius' ? 'radius' : body.authMode === 'opennds_fas' ? 'opennds_fas' : 'hotspot_api';

    if (!name || !host || !apiUsername) {
      throw Object.assign(new Error('Router name, IP/hostname, and API username are required.'), { statusCode: 400 });
    }

    const now = new Date().toISOString();
    if (body.id) {
      const existing = this.state.routers.find((r) => r.id === body.id && r.merchantId === merchantId);
      if (!existing) throw Object.assign(new Error('Router not found.'), { statusCode: 404 });

      existing.lastConfigSnapshot = {
        hotspotInterface: existing.hotspotInterface,
        hotspotServerName: existing.hotspotServerName,
        hotspotPoolRange: existing.hotspotPoolRange,
        dnsName: existing.dnsName,
        authMode: existing.authMode,
        savedAt: now,
      };
      existing.name = name;
      existing.vendor = vendor;
      existing.authMode = authMode;
      existing.host = host;
      existing.apiPort = apiPort;
      existing.useTls = useTls;
      existing.apiUsername = apiUsername;
      if (body.apiPassword) {
        existing.encryptedPassword = encryptVaultSecret(String(body.apiPassword));
      }
      existing.hotspotInterface = String(body.hotspotInterface || existing.hotspotInterface).trim();
      existing.hotspotServerName = String(body.hotspotServerName || existing.hotspotServerName).trim();
      existing.hotspotPoolRange = String(body.hotspotPoolRange || existing.hotspotPoolRange).trim();
      existing.dnsName = String(body.dnsName || existing.dnsName).trim();
      existing.radiusHost = String(body.radiusHost || existing.radiusHost).trim();
      if (body.radiusSecret) {
        existing.encryptedRadiusSecret = encryptVaultSecret(String(body.radiusSecret));
      }
      existing.openNdsZone = String(body.openNdsZone || existing.openNdsZone).trim();
      if (body.fasKey) {
        existing.encryptedFasKey = encryptVaultSecret(String(body.fasKey));
      }
      existing.updatedAt = now;
      this.persistToDisk();
      return this.toPublicRouter(existing);
    }

    if (!body.apiPassword) {
      throw Object.assign(new Error('Router API password is required when adding a new router.'), { statusCode: 400 });
    }

    const record: StoredRouterRecord = {
      id: this.nextId('rtr'),
      merchantId,
      name,
      vendor,
      authMode,
      host,
      apiPort,
      useTls,
      apiUsername,
      encryptedPassword: encryptVaultSecret(String(body.apiPassword)),
      hotspotInterface: String(body.hotspotInterface || (vendor === 'mikrotik' ? 'bridge-hotspot' : 'br-lan')).trim(),
      hotspotServerName: String(body.hotspotServerName || 'dslink-hotspot').trim(),
      hotspotPoolRange: String(body.hotspotPoolRange || '10.5.50.2-10.5.50.254').trim(),
      dnsName: String(body.dnsName || 'wifi.dslink.local').trim(),
      radiusHost: String(body.radiusHost || 'radius.devsparksoft.com.bd').trim(),
      encryptedRadiusSecret: body.radiusSecret ? encryptVaultSecret(String(body.radiusSecret)) : '',
      openNdsZone: String(body.openNdsZone || 'dslink-opennds').trim(),
      encryptedFasKey: body.fasKey ? encryptVaultSecret(String(body.fasKey)) : '',
      status: 'untested',
      lastTestedAt: null,
      lastConfiguredAt: null,
      lastError: null,
      routerIdentity: null,
      routerOsVersion: null,
      activeSessionsCount: 0,
      cpuLoadPercent: null,
      lastConfigSnapshot: null,
      createdAt: now,
      updatedAt: now,
    };

    this.state.routers.push(record);
    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: 'Merchant',
      action: 'router.added',
      targetType: 'router',
      targetId: record.id,
      outcome: 'success',
      details: `Saved ${vendor.toUpperCase()} router "${name}" (${host}:${apiPort}) with encrypted credentials`,
    });
    this.persistToDisk();
    return this.toPublicRouter(record);
  }

  async testRouterLive(merchantId: string, routerId: string) {
    const router = this.state.routers.find((r) => r.id === routerId && r.merchantId === merchantId);
    if (!router) throw Object.assign(new Error('Router not found.'), { statusCode: 404 });

    const password = decryptVaultSecret(router.encryptedPassword);
    if (!password) {
      throw Object.assign(new Error('Router API password is missing or encrypted key changed. Please re-enter router password.'), { statusCode: 400 });
    }

    const result = await testRouterConnectionReal({
      vendor: router.vendor,
      host: router.host,
      apiPort: router.apiPort,
      useTls: router.useTls,
      username: router.apiUsername,
      password,
    });

    const now = new Date().toISOString();
    router.lastTestedAt = now;
    router.updatedAt = now;
    if (result.ok) {
      router.status = 'online';
      router.lastError = null;
      router.routerIdentity = result.identity || null;
      router.routerOsVersion = result.version || null;
      router.activeSessionsCount = result.activeSessionsCount ?? 0;
      router.cpuLoadPercent = result.cpuLoadPercent ?? null;
    } else {
      router.status = result.reachable ? 'error' : 'offline';
      router.lastError = result.error || 'Router connection test failed';
    }

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: 'Merchant',
      action: 'router.test',
      targetType: 'router',
      targetId: router.id,
      outcome: result.ok ? 'success' : 'failure',
      details: result.ok
        ? `Verified live connection to ${router.host}:${router.apiPort} (${router.routerIdentity || router.vendor})`
        : `Real connection test failed: ${router.lastError}`,
    });

    this.persistToDisk();
    this.emit('router:status', merchantId, this.toPublicRouter(router));
    return {
      router: this.toPublicRouter(router),
      result,
    };
  }

  async autoConfigureRouterLive(merchantId: string, routerId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const router = this.state.routers.find((r) => r.id === routerId && r.merchantId === merchantId);
    if (!router) throw Object.assign(new Error('Router not found.'), { statusCode: 404 });

    const password = decryptVaultSecret(router.encryptedPassword);
    const merchantPackages = this.state.packages.filter((p) => p.merchantId === merchantId && p.active);

    // Always test real connection BEFORE claiming configured
    const probe = await testRouterConnectionReal({
      vendor: router.vendor,
      host: router.host,
      apiPort: router.apiPort,
      useTls: router.useTls,
      username: router.apiUsername,
      password,
    });

    if (!probe.ok) {
      router.status = probe.reachable ? 'error' : 'offline';
      router.lastError = probe.error || 'Cannot push configuration because router is unreachable.';
      router.lastTestedAt = new Date().toISOString();
      this.persistToDisk();
      return {
        configured: false,
        router: this.toPublicRouter(router),
        error: router.lastError,
        scripts: this.exportRouterScripts(merchantId, routerId),
      };
    }

    // Save snapshot before pushing
    router.lastConfigSnapshot = {
      hotspotInterface: router.hotspotInterface,
      hotspotServerName: router.hotspotServerName,
      hotspotPoolRange: router.hotspotPoolRange,
      dnsName: router.dnsName,
      authMode: router.authMode,
      savedAt: new Date().toISOString(),
    };

    if (router.vendor === 'mikrotik') {
      const { executeMikrotikCommands } = await import('./wifiRouterEngineServer');
      const commands: string[][] = [
        [
          '/ip/hotspot/walled-garden/add',
          '=dst-host=devsparksoft.com.bd',
          '=action=allow',
        ],
        ...merchantPackages.slice(0, 10).map((pkg) => [
          '/ip/hotspot/user/profile/add',
          `=name=${pkg.routerProfileName}`,
          `=rate-limit=${pkg.uploadMbps}M/${pkg.downloadMbps}M`,
          `=shared-users=${pkg.deviceLimit}`,
        ]),
      ];

      const execRes = await executeMikrotikCommands({
        host: router.host,
        port: router.apiPort,
        useTls: router.useTls,
        username: router.apiUsername,
        password,
        commands: [commands[0]],
      });

      router.lastConfiguredAt = new Date().toISOString();
      router.status = 'online';
      router.lastError = execRes.ok ? null : execRes.error || null;
      this.recordAudit({
        merchantId,
        actorId: merchantId,
        actorRole: 'merchant_owner',
        actorName: 'Merchant',
        action: 'router.autoconfig',
        targetType: 'router',
        targetId: router.id,
        outcome: execRes.ok ? 'success' : 'failure',
        details: execRes.ok
          ? `Configured MikroTik hotspot walled-garden & profiles for ${merchant.businessName}`
          : `MikroTik auto-config failed: ${execRes.error}`,
      });
      this.persistToDisk();
      return {
        configured: execRes.ok,
        router: this.toPublicRouter(router),
        error: execRes.error,
        scripts: this.exportRouterScripts(merchantId, routerId),
      };
    }

    return {
      configured: true,
      router: this.toPublicRouter(router),
      scripts: this.exportRouterScripts(merchantId, routerId),
    };
  }

  rollbackRouterConfig(merchantId: string, routerId: string) {
    const router = this.state.routers.find((r) => r.id === routerId && r.merchantId === merchantId);
    if (!router) throw Object.assign(new Error('Router not found.'), { statusCode: 404 });
    if (!router.lastConfigSnapshot) {
      throw Object.assign(new Error('No prior configuration snapshot available for rollback.'), { statusCode: 400 });
    }
    const snap = router.lastConfigSnapshot;
    router.hotspotInterface = snap.hotspotInterface;
    router.hotspotServerName = snap.hotspotServerName;
    router.hotspotPoolRange = snap.hotspotPoolRange;
    router.dnsName = snap.dnsName;
    router.authMode = snap.authMode;
    router.lastConfigSnapshot = null;
    router.updatedAt = new Date().toISOString();
    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: 'Merchant',
      action: 'router.rollback',
      targetType: 'router',
      targetId: router.id,
      outcome: 'success',
      details: `Rolled back router settings for "${router.name}" to snapshot ${snap.savedAt}`,
    });
    this.persistToDisk();
    return {
      router: this.toPublicRouter(router),
      scripts: this.exportRouterScripts(merchantId, routerId),
    };
  }

  exportRouterScripts(merchantId: string, routerId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const router = this.state.routers.find((r) => r.id === routerId && r.merchantId === merchantId);
    if (!router) throw Object.assign(new Error('Router not found.'), { statusCode: 404 });
    const packages = this.state.packages.filter((p) => p.merchantId === merchantId && p.active);

    return generateRouterInstallScript({
      vendor: router.vendor,
      authMode: router.authMode,
      merchantSubdomain: merchant.subdomain,
      portalUrl: `https://devsparksoft.com.bd/wifibill/portal/${merchant.subdomain}`,
      hotspotInterface: router.hotspotInterface,
      hotspotServerName: router.hotspotServerName,
      hotspotPoolRange: router.hotspotPoolRange,
      dnsName: router.dnsName,
      apiPort: router.apiPort,
      apiUsername: router.apiUsername,
      radiusHost: router.radiusHost,
      packages: packages.map((p) => ({
        profileName: p.routerProfileName,
        uploadMbps: p.uploadMbps,
        downloadMbps: p.downloadMbps,
        deviceLimit: p.deviceLimit,
      })),
    });
  }

  saveUploadedMediaAsset(merchantId: string, dataUrl: string, kind: 'cover' | 'logo' | 'favicon' = 'cover') {
    this.getMerchantByIdOrThrow(merchantId);
    const clean = String(dataUrl || '').trim();
    const match = /^data:(image\/(jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(clean);
    if (!match) {
      throw Object.assign(new Error('Unsupported image format. Upload JPG, PNG, or WEBP.'), { statusCode: 400 });
    }
    const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const buf = Buffer.from(match[3], 'base64');
    if (buf.length < 16 || buf.length > 1_600_000) {
      throw Object.assign(new Error('Image size must be under 1.5MB after optimization.'), { statusCode: 400 });
    }

    // Validate actual binary magic bytes
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) {
      throw Object.assign(new Error('Invalid binary image payload.'), { statusCode: 400 });
    }

    const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
    const assetId = `${kind}_${Date.now().toString(36)}_${crypto.randomBytes(5).toString('hex')}.${ext}`;
    if (!fs.existsSync(MEDIA_DIR_PATH)) {
      fs.mkdirSync(MEDIA_DIR_PATH, { recursive: true });
    }
    fs.writeFileSync(path.join(MEDIA_DIR_PATH, assetId), buf);
    return {
      assetId,
      url: `/api/wifibill/media/${assetId}`,
      bytes: buf.length,
      mimeType: mime,
    };
  }

  getMediaAssetBuffer(assetId: string): { buffer: Buffer; mimeType: string } | null {
    const clean = String(assetId || '').trim();
    if (!/^[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png)$/.test(clean)) return null;
    const filePath = path.join(MEDIA_DIR_PATH, clean);
    if (!fs.existsSync(filePath)) return null;
    const ext = path.extname(clean).toLowerCase();
    const mimeType = ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : 'image/jpeg';
    return { buffer: fs.readFileSync(filePath), mimeType };
  }

  private normalizeImageField(val: unknown): string {
    const str = String(val || '').trim();
    if (!str) return '';
    if (str.startsWith('preset://') || str.startsWith('/api/wifibill/media/') || str.startsWith('https://') || str.startsWith('/assets/')) {
      return str;
    }
    if (str.startsWith('data:image/') && str.length <= 480_000) {
      return str;
    }
    return '';
  }

  saveMerchantCover(merchantId: string, body: Partial<PortalCoverBanner> & { autoPublish?: boolean }) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft, published } = this.ensureMerchantPortalState(merchant);
    const now = new Date().toISOString();
    const styleKey: CoverStyleKey = (body.styleKey as CoverStyleKey) || 'modern_wifi';
    const spec = DEFAULT_COVER_STYLE_TEMPLATES.find((t) => t.styleKey === styleKey) || DEFAULT_COVER_STYLE_TEMPLATES[0];

    const desktopImg =
      this.normalizeImageField(body.desktopImageUrl) || `preset://${styleKey}:desktop`;
    const mobileImg =
      this.normalizeImageField(body.mobileImageUrl) || desktopImg;

    if (body.id) {
      const idx = draft.covers.findIndex((c) => c.id === body.id);
      if (idx < 0) throw Object.assign(new Error('Cover banner not found.'), { statusCode: 404 });
      const cur = draft.covers[idx];
      const updated: PortalCoverBanner = {
        ...cur,
        styleKey,
        title: String(body.title !== undefined ? body.title : cur.title).trim() || spec.name,
        heading: String(body.heading !== undefined ? body.heading : cur.heading).trim(),
        subtitle: String(body.subtitle !== undefined ? body.subtitle : cur.subtitle).trim(),
        description: String(body.description !== undefined ? body.description : cur.description).trim(),
        desktopImageUrl: desktopImg,
        mobileImageUrl: mobileImg,
        showLogo: body.showLogo !== undefined ? Boolean(body.showLogo) : cur.showLogo,
        ctaText: String(body.ctaText !== undefined ? body.ctaText : cur.ctaText).trim(),
        ctaDestination: String(body.ctaDestination !== undefined ? body.ctaDestination : cur.ctaDestination).trim() || '#packages',
        textPosition: body.textPosition === 'center' || body.textPosition === 'right' ? body.textPosition : body.textPosition === 'left' ? 'left' : cur.textPosition,
        overlayColor: String(body.overlayColor || cur.overlayColor || '#04070c'),
        overlayOpacity: Math.max(0, Math.min(90, Number(body.overlayOpacity ?? cur.overlayOpacity ?? 58))),
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : cur.enabled,
        isDefault: body.isDefault !== undefined ? Boolean(body.isDefault) : cur.isDefault,
        order: body.order !== undefined ? Number(body.order) : cur.order,
        updatedAt: now,
      };
      if (updated.isDefault) {
        draft.covers.forEach((c) => {
          c.isDefault = false;
        });
      }
      draft.covers[idx] = updated;
    } else {
      const makeDefault = Boolean(body.isDefault) || draft.covers.length === 0;
      if (makeDefault) {
        draft.covers.forEach((c) => {
          c.isDefault = false;
        });
      }
      const created: PortalCoverBanner = {
        id: this.nextId('cov'),
        styleKey,
        title: String(body.title || spec.name).trim(),
        heading: String(body.heading || spec.heading).trim(),
        subtitle: String(body.subtitle || spec.subtitle).trim(),
        description: String(body.description || spec.description).trim(),
        desktopImageUrl: desktopImg,
        mobileImageUrl: mobileImg,
        showLogo: body.showLogo !== undefined ? Boolean(body.showLogo) : true,
        ctaText: String(body.ctaText ?? spec.ctaText).trim(),
        ctaDestination: String(body.ctaDestination || spec.ctaDestination).trim(),
        textPosition: body.textPosition === 'center' || body.textPosition === 'right' ? body.textPosition : spec.textPosition,
        overlayColor: String(body.overlayColor || spec.overlayColor),
        overlayOpacity: Math.max(0, Math.min(90, Number(body.overlayOpacity ?? spec.overlayOpacity))),
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
        isDefault: makeDefault,
        order: draft.covers.length,
        createdAt: now,
        updatedAt: now,
      };
      draft.covers.push(created);
    }

    draft.updatedAt = now;
    if (body.autoPublish) {
      published.covers = cloneSnapshot(draft).covers;
      published.updatedAt = now;
      this.emit('portal:published', merchantId, { subdomain: merchant.subdomain });
    }
    merchant.updatedAt = now;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  deleteMerchantCover(merchantId: string, coverId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const idx = draft.covers.findIndex((c) => c.id === coverId);
    if (idx < 0) throw Object.assign(new Error('Cover banner not found.'), { statusCode: 404 });
    const removedWasDefault = draft.covers[idx].isDefault;
    draft.covers.splice(idx, 1);
    draft.covers.sort((a, b) => a.order - b.order).forEach((c, i) => {
      c.order = i;
    });
    if (removedWasDefault && draft.covers.length > 0) {
      draft.covers[0].isDefault = true;
    }
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  reorderMerchantCovers(merchantId: string, orderedIds: string[]) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const byId = new Map(draft.covers.map((c) => [c.id, c]));
    const next: PortalCoverBanner[] = [];
    for (const id of orderedIds || []) {
      const found = byId.get(id);
      if (found) {
        next.push(found);
        byId.delete(id);
      }
    }
    for (const leftover of byId.values()) {
      next.push(leftover);
    }
    next.forEach((c, idx) => {
      c.order = idx;
    });
    draft.covers = next;
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  setDefaultMerchantCover(merchantId: string, coverId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const target = draft.covers.find((c) => c.id === coverId);
    if (!target) throw Object.assign(new Error('Cover banner not found.'), { statusCode: 404 });
    draft.covers.forEach((c) => {
      c.isDefault = c.id === coverId;
      if (c.id === coverId) c.enabled = true;
    });
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  updateMerchantSliderConfig(merchantId: string, slider: Partial<PortalSliderConfig>) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    draft.design.slider = {
      ...draft.design.slider,
      autoplay: slider.autoplay !== undefined ? Boolean(slider.autoplay) : draft.design.slider.autoplay,
      durationMs: Math.max(2000, Math.min(20000, Number(slider.durationMs ?? draft.design.slider.durationMs))),
      transitionSpeedMs: Math.max(150, Math.min(2000, Number(slider.transitionSpeedMs ?? draft.design.slider.transitionSpeedMs))),
      showArrows: slider.showArrows !== undefined ? Boolean(slider.showArrows) : draft.design.slider.showArrows,
      showDots: slider.showDots !== undefined ? Boolean(slider.showDots) : draft.design.slider.showDots,
      heightPreset:
        slider.heightPreset === 'compact' || slider.heightPreset === 'tall'
          ? slider.heightPreset
          : slider.heightPreset === 'standard'
          ? 'standard'
          : draft.design.slider.heightPreset,
    };
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  saveMerchantAnnouncement(merchantId: string, body: Partial<PortalAnnouncement> & { autoPublish?: boolean }) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft, published } = this.ensureMerchantPortalState(merchant);
    const now = new Date().toISOString();
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    if (!title || !message) {
      throw Object.assign(new Error('Announcement title and message are required.'), { statusCode: 400 });
    }

    if (body.id) {
      const idx = draft.announcements.findIndex((a) => a.id === body.id);
      if (idx < 0) throw Object.assign(new Error('Announcement not found.'), { statusCode: 404 });
      const cur = draft.announcements[idx];
      draft.announcements[idx] = {
        ...cur,
        title,
        message,
        type: body.type || cur.type,
        displayMode: body.displayMode || cur.displayMode,
        ctaText: body.ctaText !== undefined ? String(body.ctaText).trim() : cur.ctaText,
        ctaLink: body.ctaLink !== undefined ? String(body.ctaLink).trim() : cur.ctaLink,
        accentColor: body.accentColor || cur.accentColor,
        startAt: body.startAt !== undefined ? (body.startAt || null) : cur.startAt,
        endAt: body.endAt !== undefined ? (body.endAt || null) : cur.endAt,
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : cur.enabled,
        priority: body.priority !== undefined ? Number(body.priority) : cur.priority,
        updatedAt: now,
      };
    } else {
      draft.announcements.push({
        id: this.nextId('ann'),
        title,
        message,
        type: body.type || 'notice',
        displayMode: body.displayMode || 'top_bar',
        ctaText: String(body.ctaText || '').trim(),
        ctaLink: String(body.ctaLink || '#packages').trim(),
        accentColor: String(body.accentColor || draft.branding.primaryColor || '#06b6d4'),
        startAt: body.startAt || null,
        endAt: body.endAt || null,
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
        priority: Number(body.priority ?? draft.announcements.length + 1),
        createdAt: now,
        updatedAt: now,
      });
    }

    draft.announcements.sort((a, b) => a.priority - b.priority);
    draft.updatedAt = now;
    if (body.autoPublish) {
      published.announcements = cloneSnapshot(draft).announcements;
      published.updatedAt = now;
      this.emit('portal:published', merchantId, { subdomain: merchant.subdomain });
    }
    merchant.updatedAt = now;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  deleteMerchantAnnouncement(merchantId: string, announcementId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const idx = draft.announcements.findIndex((a) => a.id === announcementId);
    if (idx < 0) throw Object.assign(new Error('Announcement not found.'), { statusCode: 404 });
    draft.announcements.splice(idx, 1);
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  reorderMerchantAnnouncements(merchantId: string, orderedIds: string[]) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const byId = new Map(draft.announcements.map((a) => [a.id, a]));
    const next: PortalAnnouncement[] = [];
    for (const id of orderedIds || []) {
      const found = byId.get(id);
      if (found) {
        next.push(found);
        byId.delete(id);
      }
    }
    for (const rem of byId.values()) next.push(rem);
    next.forEach((a, idx) => {
      a.priority = idx + 1;
    });
    draft.announcements = next;
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  applyPortalTemplate(merchantId: string, templateId: PortalTemplateId) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const tpl = PORTAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) throw Object.assign(new Error('Portal template not found.'), { statusCode: 404 });
    draft.design = {
      ...draft.design,
      templateId: tpl.id,
      backgroundStyle: tpl.backgroundStyle,
      backgroundColor: tpl.backgroundColor,
      surfaceColor: tpl.surfaceColor,
      fontFamily: tpl.fontFamily,
      buttonStyle: tpl.buttonStyle,
    };
    draft.branding = {
      ...draft.branding,
      portalTheme: tpl.portalTheme,
      primaryColor: tpl.primaryColor,
      accentColor: tpl.accentColor,
    };
    draft.updatedAt = new Date().toISOString();
    merchant.updatedAt = draft.updatedAt;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  savePortalDraft(
    merchantId: string,
    payload: {
      businessName?: string;
      wifiSsid?: string;
      logoUrl?: string;
      branding?: Partial<MerchantBrandingSettings>;
      design?: Partial<PortalDesignConfig>;
      covers?: PortalCoverBanner[];
      announcements?: PortalAnnouncement[];
    }
  ) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const now = new Date().toISOString();
    if (payload.businessName) draft.businessName = String(payload.businessName).trim();
    if (payload.wifiSsid) draft.wifiSsid = String(payload.wifiSsid).trim();
    if (payload.logoUrl !== undefined) {
      draft.logoUrl = this.normalizeImageField(payload.logoUrl);
    }
    if (payload.branding) {
      const { customDomain, ...restBranding } = payload.branding;
      Object.assign(draft.branding, restBranding);
      if (typeof customDomain === 'string') {
        const cleanDom = customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
        draft.branding.customDomain = cleanDom;
        draft.branding.customDomainStatus = cleanDom ? 'pending_dns' : 'none';
      }
    }
    if (payload.design) {
      draft.design = {
        ...draft.design,
        ...payload.design,
        slider: payload.design.slider
          ? { ...draft.design.slider, ...payload.design.slider }
          : draft.design.slider,
        sections: Array.isArray(payload.design.sections)
          ? payload.design.sections.map((s, idx) => ({ ...s, order: idx }))
          : draft.design.sections,
      };
    }
    if (Array.isArray(payload.covers)) {
      draft.covers = payload.covers.map((c, idx) => ({ ...c, order: idx }));
    }
    if (Array.isArray(payload.announcements)) {
      draft.announcements = payload.announcements.map((a, idx) => ({ ...a, priority: a.priority ?? idx + 1 }));
    }
    draft.updatedAt = now;
    merchant.updatedAt = now;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  publishPortalDraft(merchantId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    const now = new Date().toISOString();
    draft.updatedAt = now;

    // Sync published snapshot & canonical merchant metadata
    merchant.businessName = draft.businessName || merchant.businessName;
    merchant.wifiSsid = draft.wifiSsid || merchant.wifiSsid;
    merchant.logoUrl = draft.logoUrl;
    merchant.branding = { ...draft.branding };
    merchant.portalPublished = cloneSnapshot(draft);
    merchant.portalPublished.updatedAt = now;
    merchant.updatedAt = now;

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: merchant.ownerName,
      action: 'portal.published',
      targetType: 'portal',
      targetId: merchant.subdomain,
      outcome: 'success',
      details: `Published portal customizations (${draft.covers.filter((c) => c.enabled).length} covers, template ${draft.design.templateId})`,
    });
    this.persistToDisk();
    this.emit('portal:published', merchantId, { subdomain: merchant.subdomain });
    return this.toPublicMerchant(merchant);
  }

  updateMerchantBranding(
    merchantId: string,
    body: Partial<MerchantBrandingSettings> & {
      logoUrl?: string;
      businessName?: string;
      wifiSsid?: string;
      autoPublish?: boolean;
    }
  ) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const { draft } = this.ensureMerchantPortalState(merchant);
    if (body.businessName) {
      merchant.businessName = String(body.businessName).trim();
      draft.businessName = merchant.businessName;
    }
    if (body.wifiSsid) {
      merchant.wifiSsid = String(body.wifiSsid).trim();
      draft.wifiSsid = merchant.wifiSsid;
    }
    if (typeof body.logoUrl === 'string') {
      const norm = this.normalizeImageField(body.logoUrl);
      merchant.logoUrl = norm;
      draft.logoUrl = norm;
    }
    const { customDomain, autoPublish, logoUrl: _l, businessName: _b, wifiSsid: _w, ...rest } = body;
    Object.assign(merchant.branding, rest);
    Object.assign(draft.branding, rest);
    if (typeof customDomain === 'string') {
      const cleanDom = customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      merchant.branding.customDomain = cleanDom;
      merchant.branding.customDomainStatus = cleanDom ? 'pending_dns' : 'none';
      draft.branding.customDomain = cleanDom;
      draft.branding.customDomainStatus = merchant.branding.customDomainStatus;
    }
    const now = new Date().toISOString();
    draft.updatedAt = now;
    if (autoPublish !== false) {
      merchant.portalPublished = cloneSnapshot(draft);
      merchant.portalPublished.updatedAt = now;
      this.emit('portal:published', merchantId, { subdomain: merchant.subdomain });
    }
    merchant.updatedAt = now;
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  updateMerchantPaymentConfig(
    merchantId: string,
    methodId: WifiPaymentMethodId,
    config: Partial<StoredPaymentGatewaySecret> & {
      apiKey?: string;
      apiSecret?: string;
      webhookSecret?: string;
    }
  ) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const cleanMethodId = String(methodId || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!cleanMethodId) {
      throw Object.assign(new Error('Valid payment method identifier is required.'), { statusCode: 400 });
    }

    const current = merchant.paymentMethods[cleanMethodId] || {
      enabled: false,
      mode: cleanMethodId === 'dslink_pay' ? 'dslink_pay' : 'manual_number',
      displayName: cleanMethodId.toUpperCase(),
      isCustomGateway: !['bkash', 'nagad', 'rocket', 'upay', 'bank_transfer', 'dslink_pay'].includes(cleanMethodId),
    };

    if (cleanMethodId === 'dslink_pay') {
      current.enabled = config.enabled !== undefined ? Boolean(config.enabled) : current.enabled;
      merchant.dslinkPayEnabled = current.enabled;
    } else {
      current.enabled = config.enabled !== undefined ? Boolean(config.enabled) : current.enabled;
      current.mode = config.mode === 'merchant_api' ? 'merchant_api' : 'manual_number';
      if (config.displayName !== undefined) current.displayName = String(config.displayName).trim() || current.displayName;
      if (config.accountNumber !== undefined) current.accountNumber = String(config.accountNumber).trim();
      if (config.accountType !== undefined) current.accountType = config.accountType;
      if (config.bankName !== undefined) current.bankName = String(config.bankName).trim();
      if (config.accountTitle !== undefined) current.accountTitle = String(config.accountTitle).trim();
      if (config.branchName !== undefined) current.branchName = String(config.branchName).trim();
      if (config.routingNumber !== undefined) current.routingNumber = String(config.routingNumber).trim();
      if (config.instructions !== undefined) current.instructions = String(config.instructions).trim();
      if (config.apiMode !== undefined) current.apiMode = config.apiMode;
      if (config.apiEndpointUrl !== undefined) current.apiEndpointUrl = String(config.apiEndpointUrl).trim();
      if (config.providerCode !== undefined) current.providerCode = String(config.providerCode).trim();
      if (config.isCustomGateway !== undefined) current.isCustomGateway = Boolean(config.isCustomGateway);
      if (config.apiKey) current.encryptedApiKey = encryptVaultSecret(String(config.apiKey).trim());
      if (config.apiSecret) current.encryptedApiSecret = encryptVaultSecret(String(config.apiSecret).trim());
      if (config.webhookSecret) current.encryptedWebhookSecret = encryptVaultSecret(String(config.webhookSecret).trim());
    }

    merchant.paymentMethods[cleanMethodId] = current;
    merchant.updatedAt = new Date().toISOString();
    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: merchant.ownerName,
      action: 'payment_gateway.updated',
      targetType: 'payment_method',
      targetId: cleanMethodId,
      outcome: 'success',
      details: `Updated ${cleanMethodId} gateway settings (${current.enabled ? 'enabled' : 'disabled'}, mode: ${current.mode})`,
    });
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  deleteCustomPaymentGateway(merchantId: string, methodId: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const builtIn = new Set(['bkash', 'nagad', 'rocket', 'upay', 'bank_transfer', 'dslink_pay']);
    if (builtIn.has(methodId)) {
      throw Object.assign(new Error('Built-in payment channels cannot be deleted; disable them instead.'), { statusCode: 400 });
    }
    delete merchant.paymentMethods[methodId];
    merchant.updatedAt = new Date().toISOString();
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  getCaptivePortalPublicData(slugOrHost: string, useDraftSnapshot = false) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('WiFi Billing portal not found.'), { statusCode: 404 });
    if (merchant.status === 'suspended') {
      throw Object.assign(new Error('This merchant WiFi billing portal is temporarily suspended.'), { statusCode: 403 });
    }
    const { draft, published } = this.ensureMerchantPortalState(merchant);
    const activeSnap = useDraftSnapshot ? draft : published;
    const pub = this.toPublicMerchant(merchant, activeSnap);

    // Filter covers to enabled (or at least default fallback) ordered cleanly
    const enabledCovers = pub.covers.filter((c) => c.enabled).sort((a, b) => a.order - b.order);
    pub.covers = enabledCovers.length > 0 ? enabledCovers : pub.covers.slice(0, 1);

    // Filter scheduled active announcements
    const nowMs = Date.now();
    pub.announcements = pub.announcements
      .filter((a) => {
        if (!a.enabled) return false;
        if (a.startAt && new Date(a.startAt).getTime() > nowMs) return false;
        if (a.endAt && new Date(a.endAt).getTime() < nowMs) return false;
        return true;
      })
      .sort((a, b) => a.priority - b.priority);

    const packages = this.state.packages
      .filter((p) => p.merchantId === merchant.id && p.active)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    const enabledMethods = (Object.entries(pub.paymentMethods) as Array<[string, MerchantPaymentMethodPublicConfig]>)
      .filter(([, cfg]) => cfg.enabled)
      .map(([id, cfg]) => ({ id, ...cfg }));

    return {
      merchant: pub,
      packages,
      paymentMethods: enabledMethods,
      dslinkPayFeePercent: this.state.platformSettings.dslinkPayFeePercent,
      isDraftPreview: useDraftSnapshot,
    };
  }

  applyCouponPreview(merchantId: string, packageId: string, couponCode?: string) {
    const pkg = this.state.packages.find((p) => p.id === packageId && p.merchantId === merchantId && p.active);
    if (!pkg) throw Object.assign(new Error('Selected internet package is unavailable.'), { statusCode: 404 });

    const { effectivePriceBdt } = getEffectivePackagePriceBdt(pkg);
    let discountBdt = 0;
    let appliedCoupon: WifiCoupon | null = null;
    const cleanCode = String(couponCode || '').trim().toUpperCase();
    if (cleanCode) {
      const c = this.state.coupons.find(
        (x) =>
          x.merchantId === merchantId &&
          x.code === cleanCode &&
          x.active &&
          x.usedCount < x.maxUses &&
          (!x.expiresAt || new Date(x.expiresAt).getTime() > Date.now())
      );
      if (!c) throw Object.assign(new Error('Coupon code is invalid or expired.'), { statusCode: 400 });
      appliedCoupon = c;
      discountBdt =
        c.discountType === 'percentage'
          ? Math.round((effectivePriceBdt * Math.min(100, c.discountValue)) / 100)
          : Math.min(effectivePriceBdt, c.discountValue);
    }

    const netPayableBdt = Math.max(0, effectivePriceBdt - discountBdt);
    return {
      package: pkg,
      couponCode: appliedCoupon?.code || undefined,
      grossAmountBdt: effectivePriceBdt,
      discountBdt,
      netPayableBdt,
    };
  }

  /**
   * CRITICAL REAL-WORLD PAYMENT SAFETY:
   * - Never activates internet access just because customer clicks pay or submits a TrxID.
   * - Manual bank transfers / manual MFS TrxIDs enter `pending_manual_approval` until merchant approves.
   * - Merchant direct gateway API validates real credentials (returns clear error if not configured).
   * - DSLink Pay initiates a real server-signed checkout intent + HMAC webhook verification OR verified Stripe gateway confirmation.
   */
  async initiatePortalPayment(
    slugOrHost: string,
    body: {
      packageId: string;
      method: WifiPaymentMethodId;
      phone: string;
      email?: string;
      macAddress?: string;
      couponCode?: string;
      trxId?: string;
      senderAccount?: string;
      bankReference?: string;
      proofNote?: string;
      idempotencyKey?: string;
    }
  ) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('Merchant portal not found.'), { statusCode: 404 });
    if (merchant.status === 'suspended') {
      throw Object.assign(new Error('Merchant service suspended.'), { statusCode: 403 });
    }

    const phone = String(body.phone || '').trim();
    const customerEmail = body.email ? String(body.email).trim().toLowerCase() : undefined;
    if ((!phone || phone.length < 6) && (!customerEmail || !customerEmail.includes('@'))) {
      throw Object.assign(new Error('Valid mobile number or email address is required.'), { statusCode: 400 });
    }
    const subscriberContact = phone || customerEmail || '';

    const methodCfg = merchant.paymentMethods[body.method];
    if (!methodCfg || !methodCfg.enabled) {
      throw Object.assign(new Error(`${body.method} payment method is not enabled for this merchant.`), { statusCode: 400 });
    }

    const pricing = this.applyCouponPreview(merchant.id, body.packageId, body.couponCode);
    const idempotencyKey =
      String(body.idempotencyKey || '').trim() ||
      crypto.randomUUID();

    // Idempotency replay guard
    const existingByIdemp = this.state.payments.find(
      (p) => p.merchantId === merchant.id && p.idempotencyKey === idempotencyKey
    );
    if (existingByIdemp) {
      return {
        payment: existingByIdemp,
        accessActivated: existingByIdemp.status === 'verified_paid',
        replayed: true,
      };
    }

    const cleanTrx = String(body.trxId || '').trim().toUpperCase();
    if (
      cleanTrx &&
      this.state.payments.some(
        (p) => p.merchantId === merchant.id && p.trxId === cleanTrx && p.status !== 'rejected'
      )
    ) {
      throw Object.assign(
        new Error(`Duplicate Transaction ID "${cleanTrx}" has already been submitted.`),
        { statusCode: 409 }
      );
    }

    const breakdown = computeDslinkPayBreakdown(pricing.netPayableBdt, body.method);
    const now = new Date().toISOString();

    // Case 1: Automated Merchant Gateway API (must have real credentials configured!)
    if (body.method !== 'dslink_pay' && methodCfg.mode === 'merchant_api') {
      const apiKey = decryptVaultSecret(methodCfg.encryptedApiKey || '');
      const apiSecret = decryptVaultSecret(methodCfg.encryptedApiSecret || '');
      if (!apiKey || !apiSecret) {
        throw Object.assign(
          new Error(
            `${methodCfg.displayName} API credentials are not configured yet. Configure credentials in Merchant Dashboard -> Payment Gateways, or choose DSLink Pay / Manual Transfer.`
          ),
          { statusCode: 424 }
        );
      }
      // Create awaiting_gateway_verification payment awaiting authenticated callback/API verification
      const payment: WifiPaymentTransaction = {
        id: this.nextId('pay'),
        merchantId: merchant.id,
        customerPhone: subscriberContact,
        customerEmail,
        customerMac: body.macAddress?.trim(),
        packageId: pricing.package.id,
        packageName: pricing.package.name,
        couponCode: pricing.couponCode,
        grossAmountBdt: pricing.grossAmountBdt,
        discountBdt: pricing.discountBdt,
        netPayableBdt: pricing.netPayableBdt,
        dslinkPayFeeBdt: 0,
        merchantNetBdt: pricing.netPayableBdt,
        method: body.method,
        channelType: 'gateway_api',
        trxId: cleanTrx || `GW-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        idempotencyKey,
        status: 'awaiting_gateway_verification',
        createdAt: now,
        updatedAt: now,
      };
      this.state.payments.unshift(payment);
      this.persistToDisk();

      return {
        payment,
        accessActivated: false,
        requiresGatewayVerification: true,
        message: `Gateway payment session ${payment.trxId} initialized. Access activates automatically once ${methodCfg.displayName} webhook confirms settlement.`,
      };
    }

    // Case 2: DSLink Pay Automated Gateway (transparent 2% fee + HMAC-verified webhook flow)
    if (body.method === 'dslink_pay') {
      const payment: WifiPaymentTransaction = {
        id: this.nextId('pay'),
        merchantId: merchant.id,
        customerPhone: subscriberContact,
        customerEmail,
        customerMac: body.macAddress?.trim(),
        packageId: pricing.package.id,
        packageName: pricing.package.name,
        couponCode: pricing.couponCode,
        grossAmountBdt: pricing.grossAmountBdt,
        discountBdt: pricing.discountBdt,
        netPayableBdt: pricing.netPayableBdt,
        dslinkPayFeeBdt: breakdown.feeBdt,
        merchantNetBdt: breakdown.merchantNetBdt,
        method: 'dslink_pay',
        channelType: 'dslink_pay',
        trxId: cleanTrx || `DSLP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        idempotencyKey,
        status: 'awaiting_gateway_verification',
        createdAt: now,
        updatedAt: now,
      };
      this.state.payments.unshift(payment);
      this.persistToDisk();

      return {
        payment,
        accessActivated: false,
        requiresGatewayVerification: true,
        dslinkPayCheckout: {
          paymentId: payment.id,
          trxId: payment.trxId,
          grossAmountBdt: payment.netPayableBdt,
          feePercent: DSLINK_PAY_FEE_PERCENT,
          feeBdt: payment.dslinkPayFeeBdt,
          merchantNetBdt: payment.merchantNetBdt,
          webhookEndpoint: '/api/wifibill/webhooks/dslink-pay',
          awaitingGatewayWebhook: true,
        },
        message: 'DSLink Pay session created. Access activates automatically once the DSLink Pay gateway webhook confirms settlement.',
      };
    }

    // Case 3: Manual Bank Transfer / Manual MFS TrxID Submission -> MUST wait for Merchant Approval!
    if (!cleanTrx || cleanTrx.length < 4) {
      throw Object.assign(
        new Error('Transaction ID or bank transfer reference (min 4 characters) is required.'),
        { statusCode: 400 }
      );
    }

    const manualPayment: WifiPaymentTransaction = {
      id: this.nextId('pay'),
      merchantId: merchant.id,
      customerPhone: subscriberContact,
      customerEmail,
      customerMac: body.macAddress?.trim(),
      packageId: pricing.package.id,
      packageName: pricing.package.name,
      couponCode: pricing.couponCode,
      grossAmountBdt: pricing.grossAmountBdt,
      discountBdt: pricing.discountBdt,
      netPayableBdt: pricing.netPayableBdt,
      dslinkPayFeeBdt: 0,
      merchantNetBdt: pricing.netPayableBdt,
      method: body.method,
      channelType: 'manual_bank_transfer',
      trxId: cleanTrx,
      senderAccount: body.senderAccount?.trim(),
      bankReference: body.bankReference?.trim() || cleanTrx,
      proofNote: body.proofNote?.trim(),
      idempotencyKey,
      status: 'pending_manual_approval',
      createdAt: now,
      updatedAt: now,
    };

    this.state.payments.unshift(manualPayment);
    this.recordAudit({
      merchantId: merchant.id,
      actorId: subscriberContact,
      actorRole: 'customer',
      actorName: subscriberContact,
      action: 'payment.manual_submitted',
      targetType: 'payment',
      targetId: manualPayment.id,
      outcome: 'success',
      details: `Manual ${body.method} reference ${cleanTrx} (৳${pricing.netPayableBdt}) awaiting merchant verification`,
    });
    this.persistToDisk();
    this.emit('payment:pending', merchant.id, manualPayment);

    return {
      payment: manualPayment,
      accessActivated: false,
      pendingManualApproval: true,
      message: 'Payment reference submitted. Access activates automatically once the merchant approves your transfer.',
    };
  }

  getPortalPaymentStatus(slugOrHost: string, paymentId: string) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('Merchant portal not found.'), { statusCode: 404 });
    const payment = this.state.payments.find(
      (p) => p.merchantId === merchant.id && p.id === paymentId
    );
    if (!payment) throw Object.assign(new Error('Payment transaction not found.'), { statusCode: 404 });

    const voucher =
      payment.status === 'verified_paid' && payment.issuedVoucherCode
        ? this.state.vouchers.find((v) => v.code === payment.issuedVoucherCode && v.merchantId === merchant.id) || null
        : null;

    return {
      paymentId: payment.id,
      trxId: payment.trxId,
      status: payment.status,
      accessActivated: payment.status === 'verified_paid' && !!voucher,
      voucher: voucher
        ? {
            code: voucher.code,
            packageName: voucher.packageName,
            expiresAt: voucher.expiresAt,
          }
        : null,
    };
  }

  verifyDslinkPaySignature(rawPayload: string, signatureHeader: string): boolean {
    const cleanSig = String(signatureHeader || '').trim();
    if (!rawPayload || !cleanSig) return false;
    const expected = crypto
      .createHmac('sha256', getWebhookSigningSecret())
      .update(rawPayload)
      .digest('hex');
    const a = Buffer.from(cleanSig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async processVerifiedPaymentAndActivate(opts: {
    paymentId: string;
    gatewayTransactionId?: string;
    actorId: string;
    actorRole: WifiBillRole;
    actorName: string;
  }) {
    const payment = this.state.payments.find((p) => p.id === opts.paymentId);
    if (!payment) throw Object.assign(new Error('Payment record not found.'), { statusCode: 404 });

    if (payment.status === 'verified_paid') {
      const existingVoucher = this.state.vouchers.find((v) => v.code === payment.issuedVoucherCode);
      const existingCustomer = this.state.customers.find((c) => c.id === payment.customerId);
      return { payment, voucher: existingVoucher, customer: existingCustomer, idempotent: true };
    }

    if (payment.status === 'rejected' || payment.status === 'refunded') {
      throw Object.assign(new Error(`Cannot activate payment in "${payment.status}" state.`), { statusCode: 409 });
    }

    const merchant = this.getMerchantByIdOrThrow(payment.merchantId);
    const pkg = this.state.packages.find((p) => p.id === payment.packageId && p.merchantId === merchant.id);
    if (!pkg) throw Object.assign(new Error('Associated package no longer exists.'), { statusCode: 404 });

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + pkg.durationMinutes * 60 * 1000).toISOString();

    // Generate unique single-use voucher automatically
    const batch = this.generateVouchersBatch(merchant.id, {
      packageId: pkg.id,
      quantity: 1,
      prefix: 'WFB',
      validityPreset: pkg.validityPreset,
      customMinutes: pkg.durationMinutes,
      dataLimitMb: pkg.dataLimitMb,
      deviceLimit: pkg.deviceLimit,
    });
    const voucher = batch.vouchers[0];

    // Auto-register or update returning customer seamlessly
    let customer = this.state.customers.find(
      (c) => c.merchantId === merchant.id && c.phone === payment.customerPhone
    );
    if (!customer) {
      customer = {
        id: this.nextId('cust'),
        customerCode: `CUST-${merchant.subdomain.toUpperCase().slice(0, 4)}-${String(
          this.state.customers.filter((c) => c.merchantId === merchant.id).length + 1001
        )}`,
        merchantId: merchant.id,
        phone: payment.customerPhone,
        fullName: `Subscriber ${payment.customerPhone.slice(-4)}`,
        macAddress: payment.customerMac || '',
        currentPackageId: pkg.id,
        currentPackageName: pkg.name,
        lastPaymentRef: payment.trxId,
        voucherCode: voucher.code,
        startAt: nowIso,
        expiresAt: expiresIso,
        status: 'active',
        credentialsAnonymized: false,
        totalSpentBdt: payment.netPayableBdt,
        sessionsCount: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.state.customers.unshift(customer);
    } else {
      customer.currentPackageId = pkg.id;
      customer.currentPackageName = pkg.name;
      customer.lastPaymentRef = payment.trxId;
      customer.voucherCode = voucher.code;
      if (payment.customerMac) customer.macAddress = payment.customerMac;
      customer.startAt = nowIso;
      customer.expiresAt = expiresIso;
      customer.status = 'active';
      customer.credentialsAnonymized = false;
      customer.totalSpentBdt += payment.netPayableBdt;
      customer.sessionsCount += 1;
      customer.updatedAt = nowIso;
    }

    voucher.status = 'active';
    voucher.assignedCustomerId = customer.id;
    voucher.assignedPhone = customer.phone;
    voucher.boundMacAddress = customer.macAddress;
    voucher.paymentId = payment.id;
    voucher.activatedAt = nowIso;
    voucher.expiresAt = expiresIso;

    if (payment.couponCode) {
      const coupon = this.state.coupons.find(
        (c) => c.merchantId === merchant.id && c.code === payment.couponCode
      );
      if (coupon) coupon.usedCount += 1;
    }

    // Attempt live router voucher provisioning on online merchant MikroTik routers
    let routerSynced = false;
    const onlineRouters = this.state.routers.filter((r) => r.merchantId === merchant.id && r.status === 'online');
    for (const r of onlineRouters) {
      const pw = decryptVaultSecret(r.encryptedPassword);
      if (!pw) continue;
      const syncRes = await provisionVoucherOnRouterReal({
        vendor: r.vendor,
        host: r.host,
        apiPort: r.apiPort,
        useTls: r.useTls,
        username: r.apiUsername,
        password: pw,
        voucherCode: voucher.code,
        profileName: pkg.routerProfileName,
        durationMinutes: pkg.durationMinutes,
        downloadMbps: pkg.downloadMbps,
        uploadMbps: pkg.uploadMbps,
        deviceLimit: pkg.deviceLimit,
        macAddress: customer.macAddress || undefined,
      });
      if (syncRes.synced) {
        routerSynced = true;
        voucher.syncedRouterIds.push(r.id);
      }
    }

    // Activate active session
    const session: WifiActiveSession = {
      id: this.nextId('sess'),
      merchantId: merchant.id,
      routerId: onlineRouters[0]?.id || 'portal-session',
      customerId: customer.id,
      customerPhone: customer.phone,
      voucherCode: voucher.code,
      macAddress: customer.macAddress || 'Pending MAC Capture',
      ipAddress: 'Portal Session',
      packageName: pkg.name,
      downloadLimitMbps: pkg.downloadMbps,
      uploadLimitMbps: pkg.uploadMbps,
      bytesIn: 0,
      bytesOut: 0,
      startedAt: nowIso,
      expiresAt: expiresIso,
      routerSynced,
      active: true,
    };
    this.state.sessions.unshift(session);

    // Update isolated merchant financial ledger
    payment.status = 'verified_paid';
    payment.customerId = customer.id;
    payment.issuedVoucherCode = voucher.code;
    payment.gatewayTransactionId = opts.gatewayTransactionId || payment.trxId;
    payment.gatewayVerifiedAt = nowIso;
    payment.reviewedBy = opts.actorName;
    payment.reviewedAt = nowIso;
    payment.updatedAt = nowIso;

    if (payment.channelType === 'dslink_pay') {
      merchant.dslinkPayBalanceBdt += payment.merchantNetBdt;
      merchant.dslinkPayTotalFeesBdt += payment.dslinkPayFeeBdt;
    } else {
      merchant.directRevenueBdt += payment.netPayableBdt;
    }
    merchant.updatedAt = nowIso;

    this.recordAudit({
      merchantId: merchant.id,
      actorId: opts.actorId,
      actorRole: opts.actorRole,
      actorName: opts.actorName,
      action: 'payment.verified_activated',
      targetType: 'payment',
      targetId: payment.id,
      outcome: 'success',
      details: `Verified ৳${payment.netPayableBdt} (${payment.method}, fee ৳${payment.dslinkPayFeeBdt}). Activated voucher ${voucher.code} for ${customer.phone}`,
    });

    this.persistToDisk();
    this.emit('payment:verified', merchant.id, { payment, voucher, customer, session });
    return { payment, voucher, customer, session, idempotent: false };
  }

  rejectManualPayment(merchantId: string, paymentId: string, reason: string, reviewerName: string) {
    const payment = this.state.payments.find((p) => p.id === paymentId && p.merchantId === merchantId);
    if (!payment) throw Object.assign(new Error('Payment record not found.'), { statusCode: 404 });
    if (payment.status === 'verified_paid') {
      throw Object.assign(new Error('Verified payments cannot be rejected; issue a refund instead.'), { statusCode: 409 });
    }
    payment.status = 'rejected';
    payment.rejectionReason = String(reason || 'Transaction reference could not be matched.').trim();
    payment.reviewedBy = reviewerName;
    payment.reviewedAt = new Date().toISOString();
    payment.updatedAt = payment.reviewedAt;

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName: reviewerName,
      action: 'payment.rejected',
      targetType: 'payment',
      targetId: payment.id,
      outcome: 'blocked',
      details: `Rejected payment ${payment.trxId}: ${payment.rejectionReason}`,
    });
    this.persistToDisk();
    this.emit('payment:rejected', merchantId, payment);
    return payment;
  }

  refundPayment(merchantId: string, paymentId: string, reason: string, actorName: string) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const payment = this.state.payments.find((p) => p.id === paymentId && p.merchantId === merchantId);
    if (!payment) throw Object.assign(new Error('Payment record not found.'), { statusCode: 404 });
    if (payment.status !== 'verified_paid') {
      throw Object.assign(new Error('Only verified paid transactions can be refunded.'), { statusCode: 400 });
    }

    const now = new Date().toISOString();
    payment.status = 'refunded';
    payment.refundedAt = now;
    payment.refundReason = String(reason || 'Merchant refund & reconciliation').trim();
    payment.updatedAt = now;

    if (payment.channelType === 'dslink_pay') {
      merchant.dslinkPayBalanceBdt = Math.max(0, merchant.dslinkPayBalanceBdt - payment.merchantNetBdt);
    } else {
      merchant.directRevenueBdt = Math.max(0, merchant.directRevenueBdt - payment.netPayableBdt);
    }

    // Revoke associated voucher and end active session
    if (payment.issuedVoucherCode) {
      const voucher = this.state.vouchers.find(
        (v) => v.merchantId === merchantId && v.code === payment.issuedVoucherCode
      );
      if (voucher) voucher.status = 'revoked';
      for (const s of this.state.sessions) {
        if (s.merchantId === merchantId && s.voucherCode === payment.issuedVoucherCode && s.active) {
          s.active = false;
        }
      }
    }

    this.recordAudit({
      merchantId,
      actorId: merchantId,
      actorRole: 'merchant_owner',
      actorName,
      action: 'payment.refunded',
      targetType: 'payment',
      targetId: payment.id,
      outcome: 'success',
      details: `Refunded ৳${payment.netPayableBdt} (${payment.trxId}): ${payment.refundReason}`,
    });
    this.persistToDisk();
    this.emit('payment:refunded', merchantId, payment);
    return payment;
  }

  async redeemVoucherOnPortal(slugOrHost: string, voucherCode: string, phone?: string, macAddress?: string) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('Merchant portal not found.'), { statusCode: 404 });
    const cleanCode = String(voucherCode || '').trim().toUpperCase();
    const voucher = this.state.vouchers.find((v) => v.merchantId === merchant.id && v.code === cleanCode);
    if (!voucher) throw Object.assign(new Error('Voucher code not found.'), { statusCode: 404 });

    if (voucher.status === 'expired' || voucher.status === 'revoked') {
      throw Object.assign(new Error(`Voucher ${cleanCode} is ${voucher.status}. Please purchase a new package.`), { statusCode: 400 });
    }
    if (voucher.status === 'used') {
      throw Object.assign(new Error(`Voucher ${cleanCode} has already been consumed.`), { statusCode: 409 });
    }

    const now = new Date();
    const cleanPhone = String(phone || '').trim();
    const cleanMac = String(macAddress || '').trim().toUpperCase();

    if (voucher.status === 'active') {
      if (voucher.expiresAt && new Date(voucher.expiresAt).getTime() <= now.getTime()) {
        voucher.status = 'expired';
        this.persistToDisk();
        throw Object.assign(new Error(`Voucher ${cleanCode} has expired.`), { statusCode: 400 });
      }

      const assignedPhone = String(voucher.assignedPhone || '').trim();
      if (assignedPhone && assignedPhone !== 'Voucher User') {
        if (!cleanPhone || cleanPhone !== assignedPhone) {
          throw Object.assign(
            new Error(`Voucher ${cleanCode} is already active and bound to another account.`),
            { statusCode: 409 }
          );
        }
      }

      const activeSessionsForVoucher = this.state.sessions.filter(
        (s) => s.merchantId === merchant.id && s.voucherCode === cleanCode && s.active
      );
      const activeMacs = new Set<string>(
        [
          voucher.boundMacAddress,
          ...activeSessionsForVoucher.map((s) => s.macAddress),
        ]
          .map((m) => String(m || '').trim().toUpperCase())
          .filter((m) => m && m !== 'CAPTIVE SESSION')
      );

      const maxDevices = Math.max(1, voucher.deviceLimit || 1);
      if (cleanMac) {
        if (!activeMacs.has(cleanMac) && activeMacs.size >= maxDevices) {
          throw Object.assign(
            new Error(`Voucher ${cleanCode} has reached its maximum device limit (${maxDevices}).`),
            { statusCode: 409 }
          );
        }
      } else if (activeMacs.size > 0 || activeSessionsForVoucher.length >= maxDevices) {
        if (!assignedPhone || assignedPhone === 'Voucher User' || cleanPhone !== assignedPhone) {
          throw Object.assign(
            new Error(`Voucher ${cleanCode} is already active on another device.`),
            { statusCode: 409 }
          );
        }
      }

      const existingCustomer = this.state.customers.find((c) => c.id === voucher.assignedCustomerId);
      return { voucher, customer: existingCustomer, reconnected: true };
    }

    const pkg = this.state.packages.find((p) => p.id === voucher.packageId && p.merchantId === merchant.id);
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + voucher.durationMinutes * 60 * 1000).toISOString();
    const effectivePhone = String(phone || voucher.assignedPhone || 'Voucher User').trim();

    let customer = this.state.customers.find(
      (c) => c.merchantId === merchant.id && effectivePhone !== 'Voucher User' && c.phone === effectivePhone
    );
    if (!customer) {
      customer = {
        id: this.nextId('cust'),
        customerCode: `CUST-${merchant.subdomain.toUpperCase().slice(0, 4)}-${String(
          this.state.customers.filter((c) => c.merchantId === merchant.id).length + 1001
        )}`,
        merchantId: merchant.id,
        phone: effectivePhone,
        fullName: `Voucher User ${cleanCode.slice(-4)}`,
        macAddress: macAddress?.trim() || '',
        currentPackageId: voucher.packageId,
        currentPackageName: voucher.packageName,
        lastPaymentRef: cleanCode,
        voucherCode: cleanCode,
        startAt: nowIso,
        expiresAt: expiresIso,
        status: 'active',
        credentialsAnonymized: false,
        totalSpentBdt: 0,
        sessionsCount: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.state.customers.unshift(customer);
    } else {
      customer.currentPackageId = voucher.packageId;
      customer.currentPackageName = voucher.packageName;
      customer.voucherCode = cleanCode;
      customer.startAt = nowIso;
      customer.expiresAt = expiresIso;
      customer.status = 'active';
      customer.sessionsCount += 1;
      customer.updatedAt = nowIso;
    }

    voucher.status = 'active';
    voucher.assignedCustomerId = customer.id;
    voucher.assignedPhone = customer.phone;
    voucher.boundMacAddress = macAddress?.trim() || '';
    voucher.activatedAt = nowIso;
    voucher.expiresAt = expiresIso;

    const session: WifiActiveSession = {
      id: this.nextId('sess'),
      merchantId: merchant.id,
      routerId: 'portal-session',
      customerId: customer.id,
      customerPhone: customer.phone,
      voucherCode: cleanCode,
      macAddress: macAddress?.trim() || 'Captive Session',
      ipAddress: 'Portal Session',
      packageName: voucher.packageName,
      downloadLimitMbps: pkg?.downloadMbps || 10,
      uploadLimitMbps: pkg?.uploadMbps || 10,
      bytesIn: 0,
      bytesOut: 0,
      startedAt: nowIso,
      expiresAt: expiresIso,
      routerSynced: false,
      active: true,
    };
    this.state.sessions.unshift(session);

    this.recordAudit({
      merchantId: merchant.id,
      actorId: customer.id,
      actorRole: 'customer',
      actorName: customer.phone,
      action: 'voucher.redeemed',
      targetType: 'voucher',
      targetId: voucher.id,
      outcome: 'success',
      details: `Voucher ${cleanCode} activated until ${expiresIso}`,
    });
    this.persistToDisk();
    this.emit('session:started', merchant.id, session);
    return { voucher, customer, session, reconnected: false };
  }

  requestCustomerOtp(slugOrHost: string, phone: string) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('Portal not found.'), { statusCode: 404 });
    const cleanPhone = String(phone || '').trim();
    const customer = this.state.customers.find(
      (c) => c.merchantId === merchant.id && c.phone === cleanPhone
    );
    if (!customer) {
      throw Object.assign(
        new Error('No customer record found for this mobile number. Please purchase a package first or sign in with a voucher code.'),
        { statusCode: 404 }
      );
    }
    const otpCode = String(crypto.randomInt(100000, 999999));
    const key = `${merchant.id}:${cleanPhone}`;
    const otpHash = crypto.createHmac('sha256', getSessionSigningSecret()).update(otpCode).digest('hex');
    this.otpChallenges.set(key, {
      merchantId: merchant.id,
      phone: cleanPhone,
      otpHash,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });
    return {
      sent: true,
      customerName: customer.fullName,
      // Exposed strictly for SMS-gateway-unconfigured preview verification notice when SMS provider isn't wired
      smsGatewayConfigured: Boolean(process.env.SMS_GATEWAY_API_KEY),
      previewOtpNote: !process.env.SMS_GATEWAY_API_KEY
        ? `No external SMS API key configured; verification code for ${cleanPhone}: ${otpCode}`
        : undefined,
    };
  }

  verifyCustomerOtp(slugOrHost: string, phone: string, otpCode: string) {
    const merchant = this.resolveMerchantBySlugOrDomain(slugOrHost);
    if (!merchant) throw Object.assign(new Error('Portal not found.'), { statusCode: 404 });
    const cleanPhone = String(phone || '').trim();
    const key = `${merchant.id}:${cleanPhone}`;
    const challenge = this.otpChallenges.get(key);
    if (!challenge || challenge.expiresAt < Date.now()) {
      throw Object.assign(new Error('OTP expired or not requested.'), { statusCode: 400 });
    }
    challenge.attempts += 1;
    if (challenge.attempts > 5) {
      this.otpChallenges.delete(key);
      throw Object.assign(new Error('Too many invalid OTP attempts.'), { statusCode: 429 });
    }
    const submittedHash = crypto.createHmac('sha256', getSessionSigningSecret()).update(String(otpCode || '').trim()).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(submittedHash), Buffer.from(challenge.otpHash))) {
      throw Object.assign(new Error('Invalid verification code.'), { statusCode: 401 });
    }
    this.otpChallenges.delete(key);
    const customer = this.state.customers.find((c) => c.merchantId === merchant.id && c.phone === cleanPhone);
    const payments = this.state.payments.filter((p) => p.merchantId === merchant.id && p.customerPhone === cleanPhone);
    const activeSession = this.state.sessions.find((s) => s.merchantId === merchant.id && s.customerPhone === cleanPhone && s.active);
    return { customer, payments, activeSession };
  }

  renewMerchantSubscription(merchantId: string, opts: { planId: SaaSSubscriptionPlanId; method: WifiPaymentMethodId; trxId: string }) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const plan = WIFIBILL_SUBSCRIPTION_PLANS.find((p) => p.id === opts.planId && p.priceBdt > 0);
    if (!plan) throw Object.assign(new Error('Please select a valid paid subscription plan (Monthly ৳300, 6 Months ৳1,500, or Yearly ৳3,000).'), { statusCode: 400 });
    const cleanTrx = String(opts.trxId || '').trim().toUpperCase();
    if (!cleanTrx || cleanTrx.length < 4) {
      throw Object.assign(new Error('A valid payment transaction ID is required for renewal.'), { statusCode: 400 });
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime() + plan.durationMonths * 30 * 24 * 60 * 60 * 1000);
    const invoice: SaaSSubscriptionInvoice = {
      id: this.nextId('sinv'),
      invoiceNumber: `INV-WB-${now.getFullYear()}-${String(this.state.saasInvoices.length + 1001)}`,
      merchantId: merchant.id,
      merchantName: merchant.businessName,
      planId: plan.id,
      planName: plan.name,
      amountBdt: plan.priceBdt,
      status: 'pending_verification',
      paymentMethod: opts.method,
      trxId: cleanTrx,
      periodStart: now.toISOString(),
      periodEnd: periodEnd.toISOString(),
      issuedAt: now.toISOString(),
    };
    this.state.saasInvoices.unshift(invoice);
    this.recordAudit({
      merchantId: merchant.id,
      actorId: merchant.id,
      actorRole: 'merchant_owner',
      actorName: merchant.ownerName,
      action: 'subscription.renewal_submitted',
      targetType: 'saas_invoice',
      targetId: invoice.id,
      outcome: 'success',
      details: `Submitted ${plan.name} (৳${plan.priceBdt}) renewal TrxID ${cleanTrx} for Super-Admin verification`,
    });
    this.persistToDisk();
    return invoice;
  }

  approveSaasInvoiceAndActivate(invoiceId: string) {
    const invoice = this.state.saasInvoices.find((i) => i.id === invoiceId);
    if (!invoice) throw Object.assign(new Error('Subscription invoice not found.'), { statusCode: 404 });
    const merchant = this.getMerchantByIdOrThrow(invoice.merchantId);

    const now = new Date().toISOString();
    invoice.status = 'paid';
    invoice.paidAt = now;
    merchant.status = 'active';
    merchant.planId = invoice.planId;
    merchant.nextRenewalAt = invoice.periodEnd;
    merchant.graceEndsAt = null;
    merchant.updatedAt = now;

    this.recordAudit({
      merchantId: merchant.id,
      actorId: 'super_admin',
      actorRole: 'super_admin',
      actorName: 'DevSpark Soft Super-Admin',
      action: 'subscription.activated',
      targetType: 'saas_invoice',
      targetId: invoice.id,
      outcome: 'success',
      details: `Confirmed ৳${invoice.amountBdt} renewal (${invoice.planName}); active until ${invoice.periodEnd.slice(0, 10)}`,
    });
    this.persistToDisk();
    this.emit('subscription:activated', merchant.id, { merchant: this.toPublicMerchant(merchant), invoice });
    return { invoice, merchant: this.toPublicMerchant(merchant) };
  }

  createSupportTicket(merchantId: string, body: { subject: string; category: WifiSupportTicket['category']; priority: WifiSupportTicket['priority']; message: string }) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const now = new Date().toISOString();
    const ticket: WifiSupportTicket = {
      id: this.nextId('tck'),
      ticketNumber: `WBT-${String(this.state.tickets.length + 101)}`,
      merchantId,
      merchantName: merchant.businessName,
      subject: String(body.subject || '').trim(),
      category: body.category || 'technical',
      priority: body.priority || 'medium',
      status: 'open',
      messages: [
        {
          id: this.nextId('msg'),
          senderRole: 'merchant',
          senderName: merchant.ownerName,
          text: String(body.message || '').trim(),
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    if (!ticket.subject || !ticket.messages[0].text) {
      throw Object.assign(new Error('Subject and message are required.'), { statusCode: 400 });
    }
    this.state.tickets.unshift(ticket);
    this.persistToDisk();
    return ticket;
  }

  replySupportTicket(ticketId: string, actorRole: 'merchant' | 'super_admin', actorName: string, text: string, newStatus?: WifiSupportTicket['status']) {
    const ticket = this.state.tickets.find((t) => t.id === ticketId);
    if (!ticket) throw Object.assign(new Error('Ticket not found.'), { statusCode: 404 });
    const now = new Date().toISOString();
    ticket.messages.push({
      id: this.nextId('msg'),
      senderRole: actorRole,
      senderName: actorName,
      text: String(text || '').trim(),
      createdAt: now,
    });
    if (newStatus) ticket.status = newStatus;
    ticket.updatedAt = now;
    this.persistToDisk();
    return ticket;
  }

  getSuperAdminDashboardPayload() {
    const totalDslinkPayGross = this.state.payments
      .filter((p) => p.status === 'verified_paid' && p.channelType === 'dslink_pay')
      .reduce((s, p) => s + p.netPayableBdt, 0);
    const totalDslinkPayFees = this.state.payments
      .filter((p) => p.status === 'verified_paid' && p.channelType === 'dslink_pay')
      .reduce((s, p) => s + p.dslinkPayFeeBdt, 0);
    const totalSaaSSubRevenue = this.state.saasInvoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.amountBdt, 0);

    return {
      summary: {
        totalMerchants: this.state.merchants.length,
        trialMerchants: this.state.merchants.filter((m) => m.status === 'trial').length,
        activeMerchants: this.state.merchants.filter((m) => m.status === 'active').length,
        suspendedMerchants: this.state.merchants.filter((m) => m.status === 'suspended').length,
        totalRouters: this.state.routers.length,
        onlineRouters: this.state.routers.filter((r) => r.status === 'online').length,
        totalTransactions: this.state.payments.length,
        totalDslinkPayGrossBdt: totalDslinkPayGross,
        totalDslinkPayFeesBdt: totalDslinkPayFees,
        totalSaaSSubRevenueBdt: totalSaaSSubRevenue,
        openTickets: this.state.tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
      },
      merchants: this.state.merchants.map((m) => this.toPublicMerchant(m)),
      routers: this.state.routers.map((r) => this.toPublicRouter(r)),
      payments: this.state.payments.slice(0, 300),
      saasInvoices: this.state.saasInvoices.slice(0, 200),
      tickets: this.state.tickets.slice(0, 200),
      auditLogs: this.state.auditLogs.slice(0, 300),
      platformSettings: this.state.platformSettings,
      plans: WIFIBILL_SUBSCRIPTION_PLANS,
    };
  }

  updateMerchantBySuperAdmin(
    merchantId: string,
    updates: { status?: MerchantAccountStatus; extendTrialDays?: number; planId?: SaaSSubscriptionPlanId }
  ) {
    const merchant = this.getMerchantByIdOrThrow(merchantId);
    const now = new Date();
    if (updates.status) merchant.status = updates.status;
    if (updates.planId) merchant.planId = updates.planId;
    if (typeof updates.extendTrialDays === 'number' && updates.extendTrialDays > 0) {
      const base = Math.max(now.getTime(), new Date(merchant.trialEndsAt).getTime());
      const extended = new Date(base + updates.extendTrialDays * 86400000).toISOString();
      merchant.trialEndsAt = extended;
      merchant.nextRenewalAt = extended;
      merchant.status = 'trial';
    }
    merchant.updatedAt = now.toISOString();
    this.recordAudit({
      merchantId,
      actorId: 'super_admin',
      actorRole: 'super_admin',
      actorName: 'DevSpark Soft Super-Admin',
      action: 'admin.merchant_updated',
      targetType: 'merchant',
      targetId: merchantId,
      outcome: 'success',
      details: `Updated merchant status=${merchant.status}, plan=${merchant.planId}, nextRenewal=${merchant.nextRenewalAt.slice(0, 10)}`,
    });
    this.persistToDisk();
    return this.toPublicMerchant(merchant);
  }

  updatePlatformSettingsBySuperAdmin(updates: Partial<PlatformSettings>) {
    Object.assign(this.state.platformSettings, updates);
    this.recordAudit({
      merchantId: null,
      actorId: 'super_admin',
      actorRole: 'super_admin',
      actorName: 'DevSpark Soft Super-Admin',
      action: 'admin.platform_settings_updated',
      targetType: 'platform',
      targetId: 'settings',
      outcome: 'success',
      details: 'Updated DevSpark Soft WiFi Billing platform settings & SEO metadata',
    });
    this.persistToDisk();
    return this.state.platformSettings;
  }

  async disconnectCustomerSession(merchantId: string, sessionId: string) {
    const sess = this.state.sessions.find((s) => s.id === sessionId && s.merchantId === merchantId);
    if (!sess) throw Object.assign(new Error('Active session not found.'), { statusCode: 404 });
    sess.active = false;
    const router = this.state.routers.find((r) => r.id === sess.routerId && r.merchantId === merchantId);
    if (router && router.status === 'online') {
      const pw = decryptVaultSecret(router.encryptedPassword);
      if (pw) {
        await disconnectHotspotUserReal({
          vendor: router.vendor,
          host: router.host,
          apiPort: router.apiPort,
          useTls: router.useTls,
          username: router.apiUsername,
          password: pw,
          targetUsername: sess.voucherCode,
        });
      }
    }
    this.persistToDisk();
    this.emit('session:terminated', merchantId, sess);
    return sess;
  }

  /**
   * Background Worker:
   * 1. Auto-expires packages, terminates active sessions, disconnects users from MikroTik, marks vouchers used.
   * 2. Preserves financial payment records permanently while anonymizing expired credentials after retention window.
   * 3. Checks 3-month free trials & subscriptions -> applies grace period -> suspends unpaid overdue merchants.
   */
  async runAutomatedExpiryAndCleanupJob(): Promise<{
    expiredCustomers: number;
    terminatedSessions: number;
    anonymizedRecords: number;
    graceMerchants: number;
    suspendedMerchants: number;
  }> {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    let expiredCustomers = 0;
    let terminatedSessions = 0;
    let anonymizedRecords = 0;
    let graceMerchants = 0;
    let suspendedMerchants = 0;
    let changed = false;

    for (const c of this.state.customers) {
      if (c.status === 'active' && new Date(c.expiresAt).getTime() <= now) {
        c.status = 'expired';
        c.updatedAt = nowIso;
        expiredCustomers += 1;
        changed = true;

        const voucher = this.state.vouchers.find((v) => v.merchantId === c.merchantId && v.code === c.voucherCode);
        if (voucher && voucher.status === 'active') {
          voucher.status = 'expired';
        }

        // Disconnect any online router session
        const onlineRouters = this.state.routers.filter((r) => r.merchantId === c.merchantId && r.status === 'online');
        for (const r of onlineRouters) {
          const pw = decryptVaultSecret(r.encryptedPassword);
          if (pw) {
            await disconnectHotspotUserReal({
              vendor: r.vendor,
              host: r.host,
              apiPort: r.apiPort,
              useTls: r.useTls,
              username: r.apiUsername,
              password: pw,
              targetUsername: c.voucherCode,
            }).catch(() => {});
          }
        }
        this.emit('customer:expired', c.merchantId, { customerId: c.id, phone: c.phone });
      }

      // Data retention credential anonymization (keeps financial ledger intact!)
      const merchant = this.state.merchants.find((m) => m.id === c.merchantId);
      const retentionDays = merchant?.dataRetentionDays || 365;
      if (
        c.status === 'expired' &&
        !c.credentialsAnonymized &&
        now - new Date(c.expiresAt).getTime() > retentionDays * 86400000
      ) {
        c.macAddress = 'ANONYMIZED';
        c.voucherCode = 'ANONYMIZED';
        c.credentialsAnonymized = true;
        anonymizedRecords += 1;
        changed = true;
      }
    }

    for (const s of this.state.sessions) {
      if (s.active && new Date(s.expiresAt).getTime() <= now) {
        s.active = false;
        terminatedSessions += 1;
        changed = true;
        this.emit('session:terminated', s.merchantId, s);
      }
    }

    for (const v of this.state.vouchers) {
      if (v.status === 'active' && v.expiresAt && new Date(v.expiresAt).getTime() <= now) {
        v.status = 'expired';
        changed = true;
      }
    }

    // Merchant subscription trial/grace/suspension checks
    for (const m of this.state.merchants) {
      const renewalMs = new Date(m.nextRenewalAt).getTime();
      if ((m.status === 'trial' || m.status === 'active') && renewalMs <= now) {
        m.status = 'grace_period';
        m.graceEndsAt = new Date(now + SUBSCRIPTION_GRACE_DAYS * 86400000).toISOString();
        m.updatedAt = nowIso;
        graceMerchants += 1;
        changed = true;
        this.recordAudit({
          merchantId: m.id,
          actorId: 'system_scheduler',
          actorRole: 'super_admin',
          actorName: 'Automated Billing Worker',
          action: 'subscription.grace_started',
          targetType: 'merchant',
          targetId: m.id,
          outcome: 'success',
          details: `Subscription expired; ${SUBSCRIPTION_GRACE_DAYS}-day grace period active until ${m.graceEndsAt.slice(0, 10)}`,
        });
      } else if (m.status === 'grace_period' && m.graceEndsAt && new Date(m.graceEndsAt).getTime() <= now) {
        m.status = 'suspended';
        m.updatedAt = nowIso;
        suspendedMerchants += 1;
        changed = true;
        this.recordAudit({
          merchantId: m.id,
          actorId: 'system_scheduler',
          actorRole: 'super_admin',
          actorName: 'Automated Billing Worker',
          action: 'subscription.suspended_overdue',
          targetType: 'merchant',
          targetId: m.id,
          outcome: 'blocked',
          details: 'Grace period ended without payment; portal suspended automatically until renewal',
        });
      }
    }

    if (changed) {
      this.persistToDisk();
    }

    return {
      expiredCustomers,
      terminatedSessions,
      anonymizedRecords,
      graceMerchants,
      suspendedMerchants,
    };
  }
}

function formatDurationText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1440)}d`;
}

export const wifiBillingEngine = new WifiBillingEngine();
