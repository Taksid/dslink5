// @ts-nocheck
import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { Resend } from "resend";
import {
  createSignedPaymentProofUrl,
  fetchCheckoutDraftFromSupabase,
  fetchCustomerOrdersFromSupabase,
  fetchOrderFromSupabase,
  fetchOrdersFromSupabase,
  fetchPayAdminAuthRecordFromSupabase,
  fetchPaymentProofByIdFromSupabase,
  fetchPaymentRequestByIdFromSupabase,
  fetchPaymentRequestByTokenFromSupabase,
  fetchPaymentRequestsFromSupabase,
  findOrderByIdempotencyKeyInSupabase,
  findPaymentRequestByConfirmationRefFromSupabase,
  findPaymentRequestByIdempotencyKeyFromSupabase,
  findPaymentRequestByOrderIdFromSupabase,
  getSupabaseAdminClient,
  getSupabasePublicServerClient,
  getSupabaseServerConfig,
  isSupabaseServerConfigured,
  persistCheckoutDraftToSupabase,
  persistOrderToSupabase,
  persistPayAdminAuthRecordToSupabase,
  persistPaymentAuditLogToSupabase,
  persistPaymentProofToSupabase,
  persistPaymentRequestToSupabase,
  persistSupportTicketToSupabase,
  PRIVATE_PAYMENT_PROOFS_BUCKET,
  updatePaymentProofStatusInSupabase,
  uploadPaymentProofToPrivateStorage,
  verifySupabaseBearerAdmin,
  verifySupabaseBearerUser,
} from "./src/lib/supabaseServer";
import { upstashRedis } from "./src/lib/upstashRedisServer";
import fs from "fs";
import os from "os";
import crypto from "crypto";
import {
  RENTAL_PRICING_2026,
  CHRISTMAS_OFFER_2026,
  calculateChristmasOfferBreakdown,
  isChristmasEligiblePlan,
  getChristmasPlanById,
  normalizeBdPhoneKey,
  normalizeEmailKey,
  type KitInventoryItem,
  type KitPoolType,
  type KitSerialStatus,
  type ChristmasClaimRecord,
  type RentalCommitmentRecord,
  type CancellationRequestRecord,
  type RefundRecord,
} from "./src/lib/christmasOffer2026";

const loadFirebaseConfigSafe = (): Record<string, any> => {
  const candidates = [
    path.join(process.cwd(), "firebase-applet-config.json"),
    path.join(process.cwd(), "..", "firebase-applet-config.json"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, "utf-8"));
      }
    } catch {
      // ignore malformed or unreadable config and try fallback
    }
  }
  return {
    apiKey: process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || "",
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "",
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || "(default)",
  };
};
import {
  GSC_VERIFICATION_CODE,
  buildDomainHtmlDocument,
  generateRobotsTxt,
  generateSitemapXml,
  resolveDomainFromRequest,
} from "./src/lib/domainConfig";
import {
  CentralPricingSnapshot,
  createDefaultPricingSnapshot,
  resolveRetiredProductId,
} from "./src/lib/pricingShared";
import {
  INTERNATIONAL_SHIPPING_FEE_BDT,
  SHIPPING_COUNTRIES,
  calculateShipping,
  getCarriersForCountry,
  getCountryConfig,
  isCODAvailable,
  isCarrierSupported,
  normalizeCountryCode,
} from "./src/lib/shippingShared";
import {
  convertFromBdt,
  getFallbackRatesMap,
  normalizeCurrencyCode,
} from "./src/lib/currencyShared";
import { normalizeValidIsoCountry } from "./src/lib/heroGeoCopy";
import {
  generateManualPaymentInvoicePdfBuffer,
  type ManualPaymentCategory,
} from "./src/lib/manualPayInvoicePdf";
import {
  isKnownSiteRoute,
  isPrivateOrNonIndexablePath,
  parseLocalePath,
} from "./src/lib/localeRouting";
import { parsePublicRetailerRoute } from "./src/data/isoCountries";
import {
  createInitialRetailerSystemState,
  registerRetailerSystemRoutes,
  type RetailerSystemState,
} from "./src/lib/retailerSystemServer";
import { registerDSLinkPayAdminOpsRoutes } from "./src/lib/dslinkPayAdminOpsServer";
import { registerProductionAutomationRoutes } from "./src/lib/productionAutomationServer";
import { registerBusinessAutomationRoutes } from "./src/lib/businessAutomationServer";
import {
  registerSteadfastCourierRoutes,
  type SteadfastOrderLike,
} from "./src/lib/steadfastCourierServer";
import {
  createStripeCheckoutSessionForOrder,
  createStripeCheckoutSessionForPaymentRequest,
  createStripePaymentIntentForPaymentRequest,
  generateOrderAccessToken,
  getStripePublishableKey,
  handleVerifiedStripeWebhook,
  isStripeConfiguredAndEnabled,
  isStripeEnabled,
  resolvePublicAppOrigin,
} from "./src/lib/stripeServer";
import {
  TOP_UP_PAYMENT_METHOD_IDS,
  buildTopUpWhatsAppSupportUrl,
  createDefaultTopUpAdminConfig,
  getSupportChatAvailability,
  type StarlinkTopUpFulfillmentStatus,
  type SupportChatThread,
  type TopUpAdminConfig,
  type TopUpPaymentMethodId,
} from "./src/lib/topUpConfig";
import {
  DSLINK_PAY_MESSAGES_BN,
  EXACT_BANGLA_QR_IMAGE_URL,
  VERIFIED_BANGLA_QR_MERCHANT_ID,
  VERIFIED_BANGLA_QR_MERCHANT_NAME,
  VERIFIED_BANGLA_QR_PHONE,
  buildPaymentRequestShareMessage,
  buildWhatsAppShareUrl,
  formatPayAmount,
  type DSLinkEmailJobType,
  type DSLinkInvoiceRecord,
  type DSLinkInvoiceRevision,
  type DSLinkInvoiceStatusBadge,
  type DSLinkPayBankTransferConfig,
  type DSLinkPayConfigDiagnostics,
  type DSLinkPayCurrency,
  type DSLinkPayDraftSummaryAdmin,
  type DSLinkPayEmailJob,
  type DSLinkPayMethod,
  type DSLinkPayNpsbCityBankConfig,
  type DSLinkPayRentalBreakdown,
  type DSLinkPayRequestAdmin,
  type DSLinkPayRequestPublic,
  type DSLinkPayReviewEntry,
  type DSLinkPayStatus,
  type DSLinkPayType,
} from "./src/lib/dslinkPayConfig";
import {
  SEQUENTIAL_NUMBER_BASELINE,
  TRANSACTIONAL_ADMIN_EMAIL,
  TRANSACTIONAL_FROM_EMAIL,
  formatInvoiceMoney,
  generateUniqueInvoiceNumber,
  issueOrUpdateInvoiceRevision,
  loadInvoicePdfFromPrivateStorage,
  parseSequentialNumber,
  renderInvoiceRevisionPdfBuffer,
  saveInvoicePdfToPrivateStorage,
} from "./src/lib/invoicePdfServer";
import {
  DEFAULT_BDT_TO_USD_RATE,
  DEFAULT_RENTAL_SHIPPING_FEE_BDT,
  RENTAL_SUBSCRIPTION_PLANS,
  computeEligibleMethodsForPaymentRequest,
  convertBdtToUsdServer,
  convertUsdToBdtServer,
  evaluateCheckoutEligibility,
  normalizeBdtPerUsdRate,
  roundCurrencyAmount,
  toMinorUnits,
  type DSLinkPricingAndShippingRulesConfig,
  type EvaluatedCartLine,
  type RentalActivationCollectionRule,
} from "./src/lib/dslinkPayRules";
import {
  getEligiblePlansForProduct,
  isAccessoryProductId,
} from "./src/lib/servicePlans";
import {
  PUBLIC_BILLING_POLICY_PARAGRAPHS_BN,
  PUBLIC_BILLING_POLICY_PARAGRAPHS_EN,
  computeDSLinkPayTenPercentRule,
  formatSubscriberMoney,
  getDhakaDateParts,
  getMonthlyCycleDueDateDhaka,
  type BillingKitCategory,
  type BillingKitModel,
  type BillingPackageCatalogItem,
  type DSLinkPayTenPercentConfig,
  type SubscriberBillingInvoice,
  type SubscriberRecord,
} from "./src/lib/subscriberBillingTypes";
import {
  SUBSCRIBER_BILLING_REPLY_TO,
  activateSubscription,
  applyCreditToSubscriberInvoice,
  applyPaymentToSubscriberInvoice,
  computePriorUnpaidInvoicesForSubscription,
  computeSubscriberBillingDashboardMetrics,
  confirmSubscriptionSuspension,
  createInitialSubscriberBillingStore,
  dispatchSubscriberBillingEmailPair,
  issueMonthlyInvoiceForCycle,
  recalculateSubscriberInvoiceAmounts,
  retrySubscriberBillingEmailJob,
  reviewSubscriberPaymentConfirmation,
  runSubscriberBillingScheduler,
  submitSubscriberPaymentConfirmation,
  upsertSubscriberRecord,
  type SubscriberBillingExternalCallbacks,
  type SubscriberBillingStoreState,
} from "./src/lib/subscriberBillingEngine";
import { renderSubscriberBillingInvoicePdfBuffer } from "./src/lib/subscriberPdfServer";
import { buildWhiteEmailTemplate } from "./src/lib/whiteEmailTemplates";
import {
  createDefaultKnowledgeBaseRecord,
  syncKnowledgeBaseWithPricingCatalog,
  type DSLinkKnowledgeBaseRecord,
} from "./src/lib/knowledgeBaseConfig";
import { registerKnowledgeBaseAndAISupportRoutes } from "./src/lib/knowledgeBaseServer";
import { dslinkIntelligence } from "./src/lib/dslinkSupportIntelligenceServer";
import { humanSupportTeam } from "./src/lib/humanSupportTeamServer";
import { registerAIOperationsSystem } from "./src/lib/aiOpsEngineServer";
import {
  attachWifiBillingWebSocket,
  registerWifiBillingRoutes,
} from "./src/lib/wifiBillingRoutesServer";

// Legacy Firestore is disabled by default (Supabase is primary) and only loaded dynamically if opted in.
let legacyFirebaseApp: any = null;
let firestoreDbInstance: any = null;
let legacyFirestoreSdk: any = null;
let firestoreAvailability: "unknown" | "available" | "unavailable" =
  process.env.ENABLE_LEGACY_FIRESTORE === "true" ? "unknown" : "unavailable";
let firestoreProbePromise: Promise<any | null> | null = null;

const loadLegacyFirestoreSdk = async () => {
  if (legacyFirestoreSdk) return legacyFirestoreSdk;
  const appModuleName = "firebase/" + "app";
  const firestoreModuleName = "firebase/" + "firestore";
  const [appMod, firestoreMod] = await Promise.all([
    import(appModuleName),
    import(firestoreModuleName),
  ]);
  if (typeof firestoreMod.setLogLevel === "function") {
    firestoreMod.setLogLevel("silent");
  }
  legacyFirestoreSdk = { appMod, firestoreMod };
  return legacyFirestoreSdk;
};

const disableFirestoreGracefully = (reason: string) => {
  if (firestoreAvailability !== "unavailable") {
    firestoreAvailability = "unavailable";
    console.info(
      `[Firestore] Server-side Firestore disabled (${reason}); using primary Supabase/local store.`
    );
  }
  const activeDb = firestoreDbInstance;
  firestoreDbInstance = null;
  if (activeDb && legacyFirestoreSdk?.firestoreMod?.terminate) {
    legacyFirestoreSdk.firestoreMod.terminate(activeDb).catch(() => {});
  }
};

const isFirestoreUnavailableError = (err: any): boolean => {
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    code === "not-found" ||
    code === "unavailable" ||
    code === "failed-precondition" ||
    msg.includes("5 not_found") ||
    msg.includes("does not exist") ||
    msg.includes("econnreset")
  );
};

const getActiveFirestoreDb = async (): Promise<any | null> => {
  if (process.env.ENABLE_LEGACY_FIRESTORE !== "true") return null;
  if (firestoreAvailability === "unavailable") return null;
  if (firestoreAvailability === "available" && firestoreDbInstance) {
    return firestoreDbInstance;
  }
  if (firestoreProbePromise) return firestoreProbePromise;

  firestoreProbePromise = (async () => {
    try {
      const firebaseConfig = loadFirebaseConfigSafe();
      const projectId = (firebaseConfig as any)?.projectId;
      const apiKey = (firebaseConfig as any)?.apiKey;
      const configuredFirestoreDatabaseId =
        typeof (firebaseConfig as any)?.firestoreDatabaseId === "string" &&
        (firebaseConfig as any).firestoreDatabaseId.trim()
          ? (firebaseConfig as any).firestoreDatabaseId.trim()
          : "(default)";

      if (!projectId || !apiKey) {
        disableFirestoreGracefully("missing firebase projectId/apiKey");
        return null;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(
        configuredFirestoreDatabaseId
      )}/documents/products?pageSize=1&key=${encodeURIComponent(apiKey)}`;

      const resp = await fetch(probeUrl, { signal: controller.signal });
      clearTimeout(timer);

      if (resp.status === 404) {
        const bodyText = await resp.text().catch(() => "");
        if (
          bodyText.toLowerCase().includes("does not exist") ||
          bodyText.toLowerCase().includes("not_found")
        ) {
          disableFirestoreGracefully(
            `database ${configuredFirestoreDatabaseId} not found in ${projectId}`
          );
          return null;
        }
      }

      if (resp.ok || resp.status === 403) {
        const sdk = await loadLegacyFirestoreSdk();
        if (!legacyFirebaseApp) {
          legacyFirebaseApp = sdk.appMod.initializeApp(firebaseConfig);
        }
        firestoreDbInstance = sdk.firestoreMod.getFirestore(
          legacyFirebaseApp,
          configuredFirestoreDatabaseId
        );
        firestoreAvailability = "available";
        return firestoreDbInstance;
      }

      disableFirestoreGracefully(`probe HTTP ${resp.status}`);
      return null;
    } catch (err: any) {
      disableFirestoreGracefully(err?.message || "probe error");
      return null;
    } finally {
      firestoreProbePromise = null;
    }
  })();

  return firestoreProbePromise;
};

const LOCAL_STORE_PATH = path.join(os.tmpdir(), "dslink-server-store.json");

// Exact approved Bengali voiceover script (Standard 4X = ৳41,500)
const APPROVED_VOICEOVER_SCRIPT =
  "DSLINK থেকে Starlink Standard 4X Kit কিনুন মাত্র একচল্লিশ হাজার পাঁচশ টাকায়। অর্ডার ও ডেলিভারি জানতে WhatsApp-এ মেসেজ দিন।";

let cachedVoiceoverBase64: string | null = null;

// In-memory stores (merged with Firestore where available; never deletes existing orders)
const inMemoryOrders: any[] = [];
const inMemoryInquiries: any[] = [];
interface ServerCheckoutDraft {
  draftId: string;
  checkoutIdempotencyKey?: string;
  customerName: string;
  fullName: string;
  customerPhone: string;
  phone: string;
  customerEmail: string;
  email: string;
  address: string;
  district: string;
  shippingAddress: Record<string, any>;
  countryCode: string;
  countryName: string;
  carriers: string[];
  currency: DSLinkPayCurrency;
  isRentalOrder: boolean;
  hasBdResidential: boolean;
  codAvailable: boolean;
  codAdvanceRequiredAmount: number;
  codRemainingOnDeliveryAmount: number;
  rentalBreakdown?: DSLinkPayRentalBreakdown;
  productId: string;
  productName: string;
  kitName: string;
  items: EvaluatedCartLine[];
  quantity: number;
  subtotalBdt: number;
  shippingFeeBdt: number;
  orderTotalBdt: number;
  subtotalAmount: number;
  shippingFeeAmount: number;
  orderTotalAmount: number;
  payableNowAmount: number;
  remainingDueLaterAmount: number;
  displayCurrency: string;
  estimatedConvertedTotal: number;
  status: "draft" | "converted_to_order" | "cancelled";
  finalOrderId?: string;
  invoiceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

interface ServerPaymentRequestRecord {
  id: string;
  token: string;
  requestRef: string;
  orderId: string;
  draftId?: string;
  invoiceNumber?: string;
  paymentType: DSLinkPayType;
  requestedAmountBdt: number;
  requestedAmount: number;
  requestedAmountMinor: number;
  currency: DSLinkPayCurrency;
  eligibleMethods: DSLinkPayMethod[];
  status: DSLinkPayStatus;
  checkoutIdempotencyKey?: string;
  createdBy: string;
  expiresAt: string;
  rentalBreakdown?: DSLinkPayRentalBreakdown;
  codAdvanceRequiredAmount?: number;
  codRemainingOnDeliveryAmount?: number;
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  subscriptionBillingPeriod?: string;
  submittedMethod?: DSLinkPayMethod;
  submittedTrxId?: string;
  normalizedTrxId?: string;
  senderBankName?: string;
  selectedInstitutionId?: string;
  selectedInstitutionName?: string;
  senderHint?: string;
  submittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  verifiedAmountBdt?: number;
  verifiedAmount?: number;
  paymentPlanMode?: "full" | "advance_30";
  advancePercent?: number;
  reconciliationRequired?: boolean;
  reconciliationNote?: string;
  confirmationRef?: string;
  reviewHistory?: DSLinkPayReviewEntry[];
  rejectionReason?: string;
  cancellationReason?: string;
  revokedReason?: string;
  replacedById?: string;
  note?: string;
  stripeSessionId?: string;
  stripeSessionUrl?: string;
  stripeSessionCreatedAt?: string;
  stripeSessionAttempt?: number;
  stripeExpectedAmountMinor?: number;
  stripeExpectedCurrency?: string;
  stripeExpectedLivemode?: boolean;
  stripePaymentIntentId?: string;
  stripePaymentIntentClientSecret?: string;
  stripePaymentIntentCreatedAt?: string;
  stripePaymentStatus?: string;
  lastStripeEventId?: string;
  subscriberInvoiceId?: string;
  isManualPaymentLink?: boolean;
  manualLink?: {
    paymentCategory: ManualPaymentCategory;
    customerName: string;
    customerEmail: string;
    kitNumber?: string;
    address?: string;
    whatsappNumber?: string;
    paymentPurpose: string;
    idempotencyKey?: string;
  };
  customerUserId?: string;
  customerEmail?: string;
  paymentProofs?: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    status: "pending_verification" | "verified" | "rejected";
    uploadedAt: string;
    verifiedBy?: string;
    verifiedAt?: string;
    rejectionReason?: string;
    storageBacked: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface ServerPaymentProofRecord {
  id: string;
  paymentRequestId: string;
  orderId?: string;
  draftId?: string;
  customerUserId?: string;
  customerEmail?: string;
  storageBucket: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  trxId?: string;
  paymentMethod?: string;
  expectedAmount: number;
  currency: string;
  status: "pending_verification" | "verified" | "rejected";
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  storageBacked: boolean;
  localPreviewDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

const inMemoryPaymentProofs: ServerPaymentProofRecord[] = [];

const ALLOWED_PROOF_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

function matchesProofMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (!buf || buf.length < 4) return false;
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  return false;
}

function parseAndValidatePaymentProofUpload(input: any):
  | { ok: true; buffer: Buffer; mimeType: string; safeFileName: string; displayFileName: string; fileSizeBytes: number }
  | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid payment proof payload." };
  }
  const rawDataUrl = String(input.dataUrl || input.base64 || "").trim();
  const declaredMime = String(input.mimeType || "").trim().toLowerCase();
  const rawName = String(input.fileName || "payment-proof").trim();

  let mimeType = declaredMime;
  let base64Body = rawDataUrl;
  const dataUrlMatch = /^data:([a-z0-9/+.-]+);base64,([a-z0-9+/=\s]+)$/i.exec(rawDataUrl);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2].replace(/\s+/g, "");
  } else {
    base64Body = rawDataUrl.replace(/\s+/g, "");
  }

  const ext = ALLOWED_PROOF_MIME_TYPES[mimeType];
  if (!ext) {
    return {
      ok: false,
      error: "Only JPG, PNG, WebP screenshots or PDF receipts are allowed for payment proof.",
    };
  }
  if (!base64Body || base64Body.length > 7_500_000) {
    return { ok: false, error: "Payment proof file is missing or exceeds the 5 MB size limit." };
  }

  const buffer = Buffer.from(base64Body, "base64");
  if (!buffer.length || buffer.length > MAX_PAYMENT_PROOF_BYTES) {
    return { ok: false, error: "Payment proof file must be between 1 byte and 5 MB." };
  }
  if (!matchesProofMagicBytes(buffer, mimeType)) {
    return {
      ok: false,
      error: "Uploaded file contents do not match a valid JPG, PNG, WebP, or PDF payment receipt.",
    };
  }

  const baseName = path
    .basename(rawName)
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 64) || "payment_proof";
  const safeFileName = `${baseName}.${ext}`;

  return {
    ok: true,
    buffer,
    mimeType,
    safeFileName,
    displayFileName: safeFileName,
    fileSizeBytes: buffer.length,
  };
}

let manualPayAdminPasswordRecord: {
  salt: string;
  hash: string;
  sessionSecret?: string;
  updatedAt?: string;
} | null = null;

interface AdminPanelPasswordRecord {
  email: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface ActiveAdminSessionRecord {
  email: string;
  userId: string;
  role: string;
  authMethod: "admin_session";
  expiresAt: number;
}

const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ADMIN_SESSION_TTL_SEC = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
const ADMIN_SESSION_COOKIE_NAME = "dslink_admin_session";
let adminPanelPasswordRecord: AdminPanelPasswordRecord | null = null;
const activeAdminSessions = new Map<string, ActiveAdminSessionRecord>();
const revokedAdminSessionJtis = new Map<string, number>();
const EPHEMERAL_ADMIN_TOKEN_SECRET = crypto.randomBytes(32);

const getAdminTokenSigningSecret = (): Buffer => {
  const candidates = [
    process.env.ADMIN_SESSION_SECRET,
    process.env.SESSION_SECRET,
    process.env.ADMIN_API_SECRET,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.RESEND_API_KEY,
    process.env.ADMIN_PANEL_PASSWORD,
    process.env.DSLINK_PAY_ADMIN_PASSWORD,
    process.env.FIREBASE_PRIVATE_KEY,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  if (candidates.length > 0) {
    return crypto
      .createHmac("sha256", candidates[0])
      .update("dslink-admin-token-signing-key-v2", "utf8")
      .digest();
  }
  return EPHEMERAL_ADMIN_TOKEN_SECRET;
};

const signAdminPayload = (prefix: "dsadm2" | "dsmag2", payload: Record<string, any>): string => {
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", getAdminTokenSigningSecret())
    .update(`${prefix}.${payloadB64}`, "utf8")
    .digest("base64url");
  return `${prefix}.${payloadB64}.${sigB64}`;
};

const verifySignedAdminPayload = <T = Record<string, any>>(
  rawToken: string,
  expectedPrefix: "dsadm2" | "dsmag2"
): T | null => {
  const clean = String(rawToken || "").trim();
  const parts = clean.split(".");
  if (parts.length !== 3 || parts[0] !== expectedPrefix) return null;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  try {
    const expectedSigB64 = crypto
      .createHmac("sha256", getAdminTokenSigningSecret())
      .update(`${expectedPrefix}.${payloadB64}`, "utf8")
      .digest("base64url");
    const providedBuf = Buffer.from(sigB64, "utf8");
    const expectedBuf = Buffer.from(expectedSigB64, "utf8");
    if (providedBuf.length !== expectedBuf.length || providedBuf.length === 0) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as T;
  } catch {
    return null;
  }
};

const parseRequestCookies = (cookieHeader?: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const raw = String(cookieHeader || "");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = part.slice(eqIdx + 1).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
};

const isAdminLocalHttpRequest = (req: express.Request): boolean => {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const isHttps = req.secure || forwardedProto === "https";
  if (isHttps) return false;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
};

const setAdminHttpOnlySessionCookie = (req: express.Request, res: express.Response, token: string): void => {
  const encoded = encodeURIComponent(token);
  const secureFlag = isAdminLocalHttpRequest(req) ? "" : "; Secure";
  res.append(
    "Set-Cookie",
    `${ADMIN_SESSION_COOKIE_NAME}=${encoded}; HttpOnly; SameSite=Lax${secureFlag}; Path=/; Max-Age=${ADMIN_SESSION_TTL_SEC}`
  );
};

const clearAdminHttpOnlySessionCookie = (req: express.Request, res: express.Response): void => {
  const secureFlag = isAdminLocalHttpRequest(req) ? "" : "; Secure";
  res.append(
    "Set-Cookie",
    `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax${secureFlag}; Path=/; Max-Age=0`
  );
};

const verifyAdminCookieOriginSafety = (req: express.Request): boolean => {
  const method = String(req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const expectedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (!expectedHost) return false;
  const originHeader = String(req.headers.origin || "").trim();
  if (originHeader) {
    try {
      return new URL(originHeader).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  const refererHeader = String(req.headers.referer || "").trim();
  if (refererHeader) {
    try {
      return new URL(refererHeader).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
};

const hashAdminSessionToken = (rawToken: string): string =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

const hashAdminPanelPassword = (password: string, saltHex?: string): { salt: string; hash: string } => {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash: derived };
};

const verifyAdminPanelPasswordHash = (password: string, salt: string, expectedHashHex: string): boolean => {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
};

const timingSafeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
};

const getConfiguredEnvAdminUsername = (): string =>
  String(process.env.ADMIN_PANEL_USERNAME || "").trim().toLowerCase();

const getConfiguredEnvAdminPassword = (): string =>
  String(
    process.env.ADMIN_PANEL_PASSWORD ||
      process.env.DSLINK_PAY_ADMIN_PASSWORD ||
      ""
  ).trim();

const hasLocalAdminPasswordConfigured = (): boolean =>
  Boolean(getConfiguredEnvAdminPassword() || adminPanelPasswordRecord?.hash);

const issueAdminSessionToken = (email: string, role = "admin", userId = "local-admin"): {
  token: string;
  expiresAt: number;
} => {
  const now = Date.now();
  // Prune expired sessions and revocations lazily
  for (const [k, s] of activeAdminSessions.entries()) {
    if (s.expiresAt <= now) activeAdminSessions.delete(k);
  }
  for (const [jti, exp] of revokedAdminSessionJtis.entries()) {
    if (exp <= now) revokedAdminSessionJtis.delete(jti);
  }
  const cleanEmail = email.trim().toLowerCase();
  const expiresAt = now + ADMIN_SESSION_TTL_MS;
  const jti = crypto.randomBytes(12).toString("hex");
  const token = signAdminPayload("dsadm2", {
    v: 2,
    email: cleanEmail,
    userId,
    role,
    authMethod: "admin_session",
    iat: now,
    exp: expiresAt,
    jti,
  });
  activeAdminSessions.set(hashAdminSessionToken(token), {
    email: cleanEmail,
    userId,
    role,
    authMethod: "admin_session",
    expiresAt,
  });
  return { token, expiresAt };
};

const verifyAdminSessionToken = (rawToken: string): ActiveAdminSessionRecord | null => {
  const clean = String(rawToken || "").trim();
  if (!clean) return null;

  if (clean.startsWith("dsadm2.")) {
    const payload = verifySignedAdminPayload<{
      v?: number;
      email?: string;
      userId?: string;
      role?: string;
      authMethod?: string;
      exp?: number;
      jti?: string;
    }>(clean, "dsadm2");
    if (!payload || payload.v !== 2) return null;
    const email = String(payload.email || "").trim().toLowerCase();
    const role = String(payload.role || "admin").trim().toLowerCase();
    const exp = Number(payload.exp || 0);
    const jti = String(payload.jti || "").trim();
    if (!email || !Number.isFinite(exp) || Date.now() >= exp) return null;
    if (jti && revokedAdminSessionJtis.has(jti)) return null;
    if (role !== "admin" && role !== "superadmin" && !AUTHORIZED_ADMIN_EMAILS.has(email)) {
      return null;
    }
    return {
      email,
      userId: String(payload.userId || "local-admin"),
      role,
      authMethod: "admin_session",
      expiresAt: exp,
    };
  }

  if (!clean.startsWith("dsadm_")) return null;
  const key = hashAdminSessionToken(clean);
  const session = activeAdminSessions.get(key);
  if (!session) return null;
  if (Date.now() >= session.expiresAt) {
    activeAdminSessions.delete(key);
    return null;
  }
  return session;
};

const revokeAdminSessionToken = (rawToken: string): boolean => {
  const clean = String(rawToken || "").trim();
  if (!clean) return false;
  if (clean.startsWith("dsadm2.")) {
    const payload = verifySignedAdminPayload<{ exp?: number; jti?: string }>(clean, "dsadm2");
    if (payload?.jti) {
      revokedAdminSessionJtis.set(
        String(payload.jti),
        Number(payload.exp) || Date.now() + ADMIN_SESSION_TTL_MS
      );
      return true;
    }
  }
  return activeAdminSessions.delete(hashAdminSessionToken(clean));
};

// Single-use expiring admin magic-link tokens (signed cross-instance dsmag2.* + local replay cache)
interface AdminMagicLoginTokenRecord {
  email: string;
  nextPath: string;
  expiresAt: number;
  used: boolean;
  purpose: "login" | "order_alert";
  createdAt: string;
}

const ADMIN_MAGIC_TOKENS_FILE = path.join(os.tmpdir(), "dslink-admin-magic-tokens.json");
const ADMIN_MAGIC_USED_FILE = path.join(os.tmpdir(), "dslink-admin-magic-used.json");
const adminMagicLoginTokens = new Map<string, AdminMagicLoginTokenRecord>();
const consumedAdminMagicJtis = new Map<string, number>();

const loadAdminMagicTokensFromDisk = () => {
  try {
    if (fs.existsSync(ADMIN_MAGIC_TOKENS_FILE)) {
      const raw = JSON.parse(fs.readFileSync(ADMIN_MAGIC_TOKENS_FILE, "utf8"));
      const now = Date.now();
      if (raw && typeof raw === "object") {
        for (const [hash, rec] of Object.entries(raw)) {
          const entry = rec as AdminMagicLoginTokenRecord;
          if (entry && entry.email && entry.expiresAt > now && !entry.used) {
            adminMagicLoginTokens.set(hash, entry);
          }
        }
      }
    }
    if (fs.existsSync(ADMIN_MAGIC_USED_FILE)) {
      const usedRaw = JSON.parse(fs.readFileSync(ADMIN_MAGIC_USED_FILE, "utf8"));
      const now = Date.now();
      if (usedRaw && typeof usedRaw === "object") {
        for (const [jti, exp] of Object.entries(usedRaw)) {
          const expMs = Number(exp || 0);
          if (jti && expMs > now) {
            consumedAdminMagicJtis.set(jti, expMs);
          }
        }
      }
    }
  } catch {
    // ignore corrupt/missing token store
  }
};

const persistAdminMagicTokensToDisk = () => {
  try {
    const now = Date.now();
    const out: Record<string, AdminMagicLoginTokenRecord> = {};
    for (const [hash, rec] of adminMagicLoginTokens.entries()) {
      if (rec.expiresAt > now && !rec.used) {
        out[hash] = rec;
      } else if (rec.expiresAt <= now) {
        adminMagicLoginTokens.delete(hash);
      }
    }
    fs.writeFileSync(ADMIN_MAGIC_TOKENS_FILE, JSON.stringify(out), "utf8");

    const usedOut: Record<string, number> = {};
    for (const [jti, expMs] of consumedAdminMagicJtis.entries()) {
      if (expMs > now) {
        usedOut[jti] = expMs;
      } else {
        consumedAdminMagicJtis.delete(jti);
      }
    }
    fs.writeFileSync(ADMIN_MAGIC_USED_FILE, JSON.stringify(usedOut), "utf8");
  } catch {
    // non-blocking
  }
};

loadAdminMagicTokensFromDisk();

const sanitizeAdminRedirectPath = (candidate?: unknown): string => {
  const raw = String(candidate || "").trim();
  if (!raw || !raw.startsWith("/hugli")) return "/hugli";
  if (raw.startsWith("/hugli/login") || raw.startsWith("/hugli/reset-password")) return "/hugli";
  if (raw.startsWith("//") || raw.includes("\\")) return "/hugli";
  return raw;
};

const resolveTrustedAdminAppOrigin = (req?: express.Request): string => {
  const isTrustedHost = (host: string) => {
    const h = host.toLowerCase();
    return (
      h === "devsparksoft.com.bd" ||
      h.endsWith(".devsparksoft.com.bd") ||
      h === "dslink.cyou" ||
      h.endsWith(".dslink.cyou") ||
      h.endsWith(".vercel.app") ||
      h.endsWith(".run.app") ||
      h === "localhost" ||
      h === "127.0.0.1"
    );
  };
  if (req) {
    const originHeader = String(req.headers.origin || "").trim();
    if (originHeader) {
      try {
        const parsed = new URL(originHeader);
        if (isTrustedHost(parsed.hostname)) {
          return parsed.origin.replace(/\/+$/, "");
        }
      } catch {
        // ignore invalid origin
      }
    }
    const fwdHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    const cleanHostname = fwdHost.split(":")[0].toLowerCase();
    if (cleanHostname && isTrustedHost(cleanHostname)) {
      const proto =
        cleanHostname === "localhost" || cleanHostname === "127.0.0.1"
          ? String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim()
          : "https";
      return `${proto}://${fwdHost}`.replace(/\/+$/, "");
    }
  }
  return "https://devsparksoft.com.bd";
};

const createAdminMagicLoginUrl = (
  nextPath = "/hugli",
  opts?: {
    email?: string;
    ttlMs?: number;
    purpose?: "login" | "order_alert";
    origin?: string;
  }
): string => {
  const email = String(opts?.email || "taksidwalid150@gmail.com").trim().toLowerCase();
  const safeNext = sanitizeAdminRedirectPath(nextPath);
  const purpose = opts?.purpose || "order_alert";
  const ttlMs = opts?.ttlMs ?? (purpose === "login" ? 30 * 60 * 1000 : 48 * 60 * 60 * 1000);
  const now = Date.now();
  const expiresAt = now + ttlMs;
  const jti = crypto.randomBytes(12).toString("hex");
  const rawToken = signAdminPayload("dsmag2", {
    v: 2,
    email,
    nextPath: safeNext,
    purpose,
    iat: now,
    exp: expiresAt,
    jti,
  });
  const hash = hashAdminSessionToken(rawToken);
  adminMagicLoginTokens.set(hash, {
    email,
    nextPath: safeNext,
    expiresAt,
    used: false,
    purpose,
    createdAt: new Date(now).toISOString(),
  });
  persistAdminMagicTokensToDisk();
  const baseOrigin = String(opts?.origin || "https://devsparksoft.com.bd").replace(/\/+$/, "");
  return `${baseOrigin}/hugli/login?magic_token=${encodeURIComponent(rawToken)}&next=${encodeURIComponent(safeNext)}`;
};

interface CheckoutConfirmationRecord {
  ref: string;
  paymentRequestId: string;
  orderId: string;
  invoiceNumber?: string;
  completionType: "manual" | "card" | "cod";
  createdAt: string;
  expiresAt: string;
}

let orderSequenceCounter = SEQUENTIAL_NUMBER_BASELINE;
let invoiceSequenceCounter = SEQUENTIAL_NUMBER_BASELINE;
const inMemoryConfirmations = new Map<string, CheckoutConfirmationRecord>();
const paymentMutationLocks = new Map<string, Promise<any>>();

const withPaymentLock = async <T>(lockKey: string, task: () => Promise<T>): Promise<T> => {
  const prev = paymentMutationLocks.get(lockKey) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.catch(() => undefined).then(() => gate);
  paymentMutationLocks.set(lockKey, chained);
  await prev.catch(() => undefined);
  try {
    return await task();
  } finally {
    release();
    if (paymentMutationLocks.get(lockKey) === chained) {
      paymentMutationLocks.delete(lockKey);
    }
  }
};

const allocateNextOrderNumber = (): string => {
  const used = new Set(inMemoryOrders.map((o) => String(o.orderId || "").toUpperCase()));
  let highest = Math.max(SEQUENTIAL_NUMBER_BASELINE, orderSequenceCounter);
  for (const ord of inMemoryOrders) {
    const parsed = parseSequentialNumber(ord.orderId, "DSL");
    if (parsed !== null && parsed > highest) {
      highest = parsed;
    }
  }
  let next = highest + 1;
  while (used.has(`DSL-${next}`)) {
    next += 1;
  }
  orderSequenceCounter = next;
  return `DSL-${next}`;
};

const allocateNextInvoiceNumber = (): string => {
  const nextInv = generateUniqueInvoiceNumber(inMemoryInvoices, invoiceSequenceCounter);
  const parsed = parseSequentialNumber(nextInv, "INV");
  if (parsed !== null && parsed > invoiceSequenceCounter) {
    invoiceSequenceCounter = parsed;
  }
  return nextInv;
};

const issueCheckoutConfirmationRef = (
  reqRec: ServerPaymentRequestRecord,
  order: any,
  completionType: "manual" | "card" | "cod"
): string => {
  const existingRef = reqRec.confirmationRef;
  const nowIso = new Date().toISOString();
  (reqRec as any).confirmationCompletionType = completionType;
  (reqRec as any).confirmationIssuedAt = nowIso;
  if (existingRef && inMemoryConfirmations.has(existingRef)) {
    const existing = inMemoryConfirmations.get(existingRef)!;
    existing.orderId = order?.orderId || reqRec.orderId || existing.orderId;
    existing.invoiceNumber = order?.invoiceNumber || reqRec.invoiceNumber || existing.invoiceNumber;
    existing.completionType = completionType;
    existing.expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    return existingRef;
  }
  const ref = crypto.randomBytes(16).toString("hex");
  reqRec.confirmationRef = ref;
  inMemoryConfirmations.set(ref, {
    ref,
    paymentRequestId: reqRec.id,
    orderId: order?.orderId || reqRec.orderId || reqRec.requestRef,
    invoiceNumber: order?.invoiceNumber || reqRec.invoiceNumber,
    completionType,
    createdAt: nowIso,
    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
  });
  return ref;
};

const inMemoryCheckoutDrafts: ServerCheckoutDraft[] = [];
const inMemoryPaymentRequests: ServerPaymentRequestRecord[] = [];
const inMemoryInvoices: DSLinkInvoiceRecord[] = [];
const inMemoryEmailJobs: DSLinkPayEmailJob[] = [];
const processedStripeEventIds = new Set<string>();
const subscriberBillingStore: SubscriberBillingStoreState =
  createInitialSubscriberBillingStore();
let topUpConfig: TopUpAdminConfig = createDefaultTopUpAdminConfig();
const supportChatThreads: SupportChatThread[] = [];
const serverAuditLogs: Array<{
  id: string;
  action: string;
  actor: string;
  target: string;
  details: Record<string, any>;
  ip: string;
  createdAt: string;
}> = [];

let serverShippingConfig = {
  bangladeshFeeBdt: 0,
  internationalFeeBdt: INTERNATIONAL_SHIPPING_FEE_BDT,
  bangladeshCarriers: ["Steadfast Courier", "Pathao Courier"],
  internationalCarriers: ["DHL Express", "FedEx"],
  blockedCountries: ["KP", "SY", "IR", "CU", "AF"],
  updatedAt: new Date().toISOString(),
};

let serverAnnouncements: Array<{
  id: string;
  title: string;
  message: string;
  active: boolean;
  updatedAt: string;
}> = [
  {
    id: "ann-global-shipping",
    title: "Bangladesh FREE Delivery & Worldwide DHL / FedEx",
    message:
      "FREE delivery & COD across Bangladesh (Steadfast/Pathao). Worldwide shipping ৳2,500 via DHL Express / FedEx (Prepaid).",
    active: true,
    updatedAt: new Date().toISOString(),
  },
];

let serverRoamingPackages: Array<{
  id: string;
  name: string;
  nameBn?: string;
  tier: string;
  monthlyPriceBdt: number;
  dataCap: string;
  coverage: string;
  eligibleFor90DayGuarantee: boolean;
  active: boolean;
  isNew?: boolean;
  requiresOlderKitIdVerification?: boolean;
  description: string;
  descriptionBn?: string;
}> = [
  {
    id: "roam-30-days",
    name: "Roam — 30 Days",
    nameBn: "Roam — ৩০ দিন",
    tier: "30-Day Roaming",
    monthlyPriceBdt: 12000,
    dataCap: "Unlimited Standard Roaming Data (Up to 30 days abroad)",
    coverage: "Approved Starlink Roam Coverage Zones",
    eligibleFor90DayGuarantee: true,
    active: true,
    description: "Usable abroad for up to 30 days, subject to approved coverage.",
    descriptionBn: "বিদেশে সর্বোচ্চ ৩০ দিন ব্যবহার করা যাবে, অনুমোদিত কভারেজ সাপেক্ষে।",
  },
  {
    id: "roam-unlimited",
    name: "Roam Unlimited",
    nameBn: "Roam Unlimited",
    tier: "Unlimited Roaming",
    monthlyPriceBdt: 25000,
    dataCap: "No roaming day limit on eligible new kits",
    coverage: "Approved Starlink Roam Coverage Zones",
    eligibleFor90DayGuarantee: true,
    active: true,
    isNew: true,
    requiresOlderKitIdVerification: true,
    description:
      "New plan starting today. No roaming day limit on eligible new kits, subject to approved coverage. Eligibility for older kits must be verified using the Kit ID.",
    descriptionBn:
      "আজ থেকে নতুন প্ল্যান। যোগ্য নতুন কিটে রোমিংয়ের দিনের সীমা নেই, অনুমোদিত কভারেজ সাপেক্ষে। পুরোনো কিটের যোগ্যতা Kit ID দিয়ে যাচাই করতে হবে।",
  },
  {
    id: "roam-global-priority",
    name: "Global Priority",
    nameBn: "Global Priority",
    tier: "Global Enterprise",
    monthlyPriceBdt: 32000,
    dataCap: "50GB (৳32,000) · 1TB (৳125,000) · 5TB (৳590,000)",
    coverage: "Multi-Continent Priority Roaming (Subject to Local Law & Approved Coverage)",
    eligibleFor90DayGuarantee: true,
    active: true,
    description:
      "High-priority international roaming for NGOs, maritime vessels, media crews, and multinational deployments.",
    descriptionBn:
      "অনুমোদিত আন্তর্জাতিক স্থল ও সমুদ্র কভারেজ এলাকায় এন্টারপ্রাইজ গ্লোবাল প্রাওরিটি কানেক্টিভিটি।",
  },
];

const warrantyRegistrations: Array<{
  id: string;
  kitSerial: string;
  orderId: string;
  kitType: "purchase" | "rental";
  kitModel: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  purchaseDate: string;
  expiresAt: string;
  activeRentalAgreement: boolean;
  status: "Active" | "Expired" | "Revoked";
  createdAt: string;
}> = [];

const warrantyClaims: Array<{
  id: string;
  kitSerial: string;
  orderId: string;
  kitType: "purchase" | "rental";
  kitModel: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  issueCategory: string;
  diagnostics: string;
  evidenceFiles: Array<{ name: string; mimeType: string; sizeBytes: number }>;
  status: "Submitted" | "Under Review" | "Approved" | "Replacement Dispatched" | "Rejected";
  replacementTrackingNumber?: string;
  replacementCourier?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}> = [];

const refundClaims: Array<{
  id: string;
  orderId: string;
  kitSerial: string;
  kitType: "purchase" | "rental";
  roamingPackageId: string;
  activationDate: string;
  daysSinceActivation: number;
  countryCode: string;
  restrictionReport: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  evidenceFiles: Array<{ name: string; mimeType: string; sizeBytes: number }>;
  status: "Submitted" | "Under Review" | "Approved" | "Refund Processed" | "Rejected";
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}> = [];

let exchangeRatesCache: {
  base: "BDT";
  rates: Record<string, number>;
  source: "live" | "cached_live" | "fallback";
  updatedAt: string;
  fetchedAtMs: number;
  lastLiveAtMs: number;
} = {
  base: "BDT",
  rates: getFallbackRatesMap(),
  source: "fallback",
  updatedAt: "",
  fetchedAtMs: 0,
  lastLiveAtMs: 0,
};

const ALLOWED_EVIDENCE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "application/pdf",
]);
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB per file

const validateEvidenceList = (rawFiles: unknown): {
  valid: boolean;
  error?: string;
  files: Array<{ name: string; mimeType: string; sizeBytes: number }>;
} => {
  if (!rawFiles) return { valid: true, files: [] };
  if (!Array.isArray(rawFiles)) return { valid: false, error: "Evidence must be an array.", files: [] };
  if (rawFiles.length > 5) return { valid: false, error: "Maximum 5 evidence files allowed.", files: [] };
  const cleaned: Array<{ name: string; mimeType: string; sizeBytes: number }> = [];
  for (const item of rawFiles) {
    if (!item || typeof item !== "object") continue;
    const name = String((item as any).name || "evidence").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const mimeType = String((item as any).mimeType || "").toLowerCase().trim();
    const sizeBytes = Number((item as any).sizeBytes) || 0;
    if (!ALLOWED_EVIDENCE_MIMES.has(mimeType)) {
      return {
        valid: false,
        error: `Unsupported evidence file type: ${mimeType}. Allowed: JPG, PNG, WEBP, MP4, WEBM, PDF.`,
        files: [],
      };
    }
    if (sizeBytes < 0 || sizeBytes > MAX_EVIDENCE_BYTES) {
      return {
        valid: false,
        error: `Evidence file "${name}" exceeds the 5 MB limit.`,
        files: [],
      };
    }
    cleaned.push({ name, mimeType, sizeBytes });
  }
  return { valid: true, files: cleaned };
};

const recordAuditLog = (
  action: string,
  actor: string,
  target: string,
  details: Record<string, any>,
  ip = "server"
) => {
  const entry = {
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    action,
    actor,
    target,
    details,
    ip,
    createdAt: new Date().toISOString(),
  };
  serverAuditLogs.unshift(entry);
  if (serverAuditLogs.length > 500) serverAuditLogs.pop();
  return entry;
};

const rateLimitWindows = new Map<string, number[]>();
const rateLimitMutation = (maxPerMinute = 40): express.RequestHandler => (req, res, next) => {
  const ip = String(req.headers["x-forwarded-for"] || req.ip || "local").split(",")[0].trim();
  const key = `${ip}::${req.path}`;
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateLimitWindows.get(key) || []).filter((ts) => ts > windowStart);
  if (recent.length >= maxPerMinute) {
    return res.status(429).json({
      success: false,
      error: "Too many requests. Please wait a moment and try again.",
    });
  }
  recent.push(now);
  rateLimitWindows.set(key, recent);
  next();
};

const getLiveExchangeRates = async (): Promise<
  | {
      ok: true;
      base: "BDT";
      rates: Record<string, number>;
      source: "live" | "cached_live";
      stale: boolean;
      updatedAt: string;
    }
  | {
      ok: false;
      code: "EXCHANGE_RATE_UPSTREAM_UNAVAILABLE";
      error: string;
    }
> => {
  const now = Date.now();
  const sixHoursMs = 6 * 60 * 60 * 1000;
  const maxStaleLiveMs = 24 * 60 * 60 * 1000;

  if (
    exchangeRatesCache.lastLiveAtMs > 0 &&
    now - exchangeRatesCache.lastLiveAtMs < sixHoursMs
  ) {
    return {
      ok: true,
      base: "BDT",
      rates: exchangeRatesCache.rates,
      source: "live",
      stale: false,
      updatedAt: exchangeRatesCache.updatedAt,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch("https://open.er-api.com/v6/latest/BDT", { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) {
      const json: any = await resp.json();
      if (json?.rates && typeof json.rates === "object") {
        const updatedAt = new Date().toISOString();
        exchangeRatesCache = {
          base: "BDT",
          rates: { ...getFallbackRatesMap(), ...json.rates, BDT: 1 },
          source: "live",
          updatedAt,
          fetchedAtMs: now,
          lastLiveAtMs: now,
        };
        return {
          ok: true,
          base: "BDT",
          rates: exchangeRatesCache.rates,
          source: "live",
          stale: false,
          updatedAt,
        };
      }
    }
  } catch {
    // Upstream rate provider error handled explicitly below
  }

  if (
    exchangeRatesCache.lastLiveAtMs > 0 &&
    now - exchangeRatesCache.lastLiveAtMs < maxStaleLiveMs
  ) {
    return {
      ok: true,
      base: "BDT",
      rates: exchangeRatesCache.rates,
      source: "cached_live",
      stale: true,
      updatedAt: exchangeRatesCache.updatedAt,
    };
  }

  return {
    ok: false,
    code: "EXCHANGE_RATE_UPSTREAM_UNAVAILABLE",
    error: "Live currency exchange rates are temporarily unavailable.",
  };
};

// In-memory store for Facebook Ads / Pixel & CAPI config
let serverFbAdsConfig = {
  pixelId: process.env.VITE_FB_PIXEL_ID || "1841420273874673",
  appId: process.env.VITE_FB_APP_ID || "948271630592814",
  pageId: "104928374650192",
  adAccountId: "act_38492019482",
  campaignName: "DSLINK_Starlink_Standard_4X_BD_41500",
  adSetName: "BD_All_64_Districts_18_55_Tech_ISP",
  capiEnabled: true,
  testEventCode: "TEST84920",
  currency: "BDT",
  productValue: 41500,
  whatsappNumber: "+880 1326-370218",
  domainUrl: "dslink.cyou",
};

const recentCapiEvents: Array<{
  id: string;
  eventName: string;
  eventTime: number;
  value: number;
  currency: string;
  contentName: string;
  fbclid?: string;
  utmCampaign?: string;
  status: string;
}> = [];

// Admin email recipient for all order & site activity notifications via Resend API
const ADMIN_NOTIFICATION_EMAIL = "taksidwalid150@gmail.com";
const AUTHORIZED_ADMIN_EMAILS = new Set([
  "taksidwalid150@gmail.com",
  "artem.berezinsky@gmail.com",
  "sales@devsparksoft.com.bd",
  "admin@devsparksoft.com.bd",
  "admin@dslink.cyou",
]);

// Centralized authoritative server-side pricing store (hydrated from local store & Firestore when available)
const serverPricingCatalog: CentralPricingSnapshot = createDefaultPricingSnapshot();
const retailerSystemState: RetailerSystemState = createInitialRetailerSystemState();
let knowledgeBasePublished: DSLinkKnowledgeBaseRecord = createDefaultKnowledgeBaseRecord(
  serverPricingCatalog.products
);
let knowledgeBaseDraft: DSLinkKnowledgeBaseRecord = {
  ...createDefaultKnowledgeBaseRecord(serverPricingCatalog.products),
  status: "draft",
};
const inMemorySupportTickets: any[] = [];
let supportTicketSequenceCounter = 13779;
const inMemoryChristmasClaims: ChristmasClaimRecord[] = [];
const inMemoryKitInventory: KitInventoryItem[] = [];
const inMemoryRentalCommitments: RentalCommitmentRecord[] = [];
const inMemoryCancellationRequests: CancellationRequestRecord[] = [];
const inMemoryRefundRecords: RefundRecord[] = [];
const inMemoryCampaignAuditLogs: Array<{
  id: string;
  action: string;
  actor: string;
  targetId: string;
  details: Record<string, any>;
  ip: string;
  createdAt: string;
}> = [];
let christmasClaimSequenceCounter = 2001;
let hasHydratedPricingFromDb = false;

const loadLocalStore = () => {
  try {
    if (!fs.existsSync(LOCAL_STORE_PATH)) return;
    const raw = fs.readFileSync(LOCAL_STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.orders)) {
      inMemoryOrders.push(...parsed.orders);
    }
    if (Array.isArray(parsed?.checkoutDrafts)) {
      inMemoryCheckoutDrafts.push(...parsed.checkoutDrafts);
    }
    if (Array.isArray(parsed?.paymentRequests)) {
      for (const rawReq of parsed.paymentRequests) {
        if (!rawReq || typeof rawReq !== "object") continue;
        const curr: DSLinkPayCurrency = rawReq.currency === "USD" ? "USD" : "BDT";
        const reqAmt =
          typeof rawReq.requestedAmount === "number" && Number.isFinite(rawReq.requestedAmount)
            ? rawReq.requestedAmount
            : Number(rawReq.requestedAmountBdt || 0);
        inMemoryPaymentRequests.push({
          ...rawReq,
          requestRef: String(rawReq.requestRef || rawReq.orderId || rawReq.draftId || rawReq.id),
          currency: curr,
          requestedAmount: reqAmt,
          requestedAmountMinor:
            typeof rawReq.requestedAmountMinor === "number" && rawReq.requestedAmountMinor > 0
              ? rawReq.requestedAmountMinor
              : toMinorUnits(reqAmt, curr),
        });
      }
    }
    if (Array.isArray(parsed?.invoices)) {
      inMemoryInvoices.push(...parsed.invoices);
    }
    if (Array.isArray(parsed?.emailJobs)) {
      inMemoryEmailJobs.push(...parsed.emailJobs);
    }
    if (Array.isArray(parsed?.inquiries)) {
      inMemoryInquiries.push(...parsed.inquiries);
    }
    if (Array.isArray(parsed?.warrantyRegistrations)) {
      warrantyRegistrations.push(...parsed.warrantyRegistrations);
    }
    if (Array.isArray(parsed?.warrantyClaims)) {
      warrantyClaims.push(...parsed.warrantyClaims);
    }
    if (Array.isArray(parsed?.refundClaims)) {
      refundClaims.push(...parsed.refundClaims);
    }
    if (Array.isArray(parsed?.processedStripeEventIds)) {
      parsed.processedStripeEventIds.forEach((evId: unknown) => {
        if (typeof evId === "string" && evId.trim()) {
          processedStripeEventIds.add(evId.trim());
        }
      });
    }
    if (parsed?.pricingProducts && typeof parsed.pricingProducts === "object") {
      Object.entries(parsed.pricingProducts).forEach(([id, prod]: [string, any]) => {
        if (prod && typeof prod.price === "number" && Number.isFinite(prod.price)) {
          const canonical = serverPricingCatalog.products[id];
          if (canonical) {
            if (canonical.retired || id === "starlink-mini-bd-residential" || id === "starlink-standard-v5") {
              serverPricingCatalog.products[id] = {
                ...canonical,
                id,
                active: false,
                stock: 0,
                retired: true,
              };
              return;
            }
            const normalizedPrice =
              id === "starlink-standard-4x-bd-residential" &&
              (Math.round(prod.price) === 11500 ||
                Math.round(prod.price) === 12500 ||
                Math.round(prod.price) === 18500 ||
                Math.round(prod.price) === 26000)
                ? 25000
                : id === "starlink-rental-kit" &&
                  (Math.round(prod.price) === 0 ||
                    Math.round(prod.price) === 2700 ||
                    Math.round(prod.price) === 2800 ||
                    Math.round(prod.price) === 3000)
                ? RENTAL_PRICING_2026.activationFeeBdt
                : Math.round(prod.price);
            serverPricingCatalog.products[id] = {
              ...canonical,
              ...prod,
              id,
              name: canonical.name,
              nameBn: canonical.nameBn,
              shortName: canonical.shortName,
              variantLabel: canonical.variantLabel,
              variantType: canonical.variantType,
              detailUrl: canonical.detailUrl,
              price: normalizedPrice,
              // Enforce approved DSLink product media only — scrub all legacy/mock/external hotlink URLs
              image: (() => {
                const rawImg = typeof prod.image === "string" ? prod.image.trim() : "";
                if (canonical.awaitingApprovedPhoto) {
                  return "";
                }
                if (
                  !rawImg ||
                  rawImg === "/assets/catalog/starlink-standard-4x-bd-residential.jpg" ||
                  rawImg === "/assets/catalog/starlink-standard-4x-bd-residential.png" ||
                  rawImg.includes("i.ibb.co.com") ||
                  (!rawImg.startsWith("/assets/catalog/") && !rawImg.includes(".supabase.co/storage/")) ||
                  rawImg.includes("/assets/products/") ||
                  rawImg.includes("starlink_rental_kit_showcase") ||
                  rawImg.includes("starlink_mini_rental_kit") ||
                  rawImg.includes("starlink.com/public-files")
                ) {
                  return canonical.image;
                }
                return rawImg;
              })(),
              awaitingApprovedPhoto: Boolean(canonical.awaitingApprovedPhoto),
              sku: canonical.sku || prod.sku,
              parentImage: canonical.parentImage,
              fallbackImage: canonical.fallbackImage,
              imageAlt: canonical.imageAlt || prod.imageAlt,
              officialSourceUrl: canonical.officialSourceUrl || prod.officialSourceUrl,
              referencePrice: canonical.referencePrice ?? prod.referencePrice,
            };
          } else {
            serverPricingCatalog.products[id] = { ...prod, id };
          }
        }
      });
    }
    if (parsed?.subscriberBilling && typeof parsed.subscriberBilling === "object") {
      const sb = parsed.subscriberBilling;
      if (Array.isArray(sb.kitModels) && sb.kitModels.length > 0) {
        subscriberBillingStore.kitModels = sb.kitModels;
      }
      if (Array.isArray(sb.kitCategories) && sb.kitCategories.length > 0) {
        subscriberBillingStore.kitCategories = sb.kitCategories;
      }
      if (Array.isArray(sb.packages) && sb.packages.length > 0) {
        subscriberBillingStore.packages = sb.packages;
      }
      if (Array.isArray(sb.subscribers)) {
        subscriberBillingStore.subscribers = sb.subscribers;
      }
      if (Array.isArray(sb.invoices)) {
        subscriberBillingStore.invoices = sb.invoices;
      }
      if (Array.isArray(sb.emailJobs)) {
        subscriberBillingStore.emailJobs = sb.emailJobs;
      }
      if (sb.tenPercentConfig && typeof sb.tenPercentConfig === "object") {
        subscriberBillingStore.tenPercentConfig = {
          ...subscriberBillingStore.tenPercentConfig,
          ...sb.tenPercentConfig,
        };
      }
      if (Array.isArray(sb.schedulerLogs)) {
        subscriberBillingStore.schedulerLogs = sb.schedulerLogs;
      }
    }
    if (parsed?.topUpConfig && typeof parsed.topUpConfig === "object") {
      const defaults = createDefaultTopUpAdminConfig();
      topUpConfig = {
        ...defaults,
        ...parsed.topUpConfig,
        paymentMethods: {
          ...defaults.paymentMethods,
          ...(parsed.topUpConfig.paymentMethods || {}),
        },
        supportChat: {
          ...defaults.supportChat,
          ...(parsed.topUpConfig.supportChat || {}),
        },
      };
    }
    if (Array.isArray(parsed?.supportChatThreads)) {
      supportChatThreads.length = 0;
      supportChatThreads.push(...parsed.supportChatThreads.slice(0, 500));
    }
    if (typeof parsed?.orderSequenceCounter === "number" && parsed.orderSequenceCounter > orderSequenceCounter) {
      orderSequenceCounter = parsed.orderSequenceCounter;
    }
    if (typeof parsed?.invoiceSequenceCounter === "number" && parsed.invoiceSequenceCounter > invoiceSequenceCounter) {
      invoiceSequenceCounter = parsed.invoiceSequenceCounter;
    }
    if (Array.isArray(parsed?.confirmations)) {
      parsed.confirmations.forEach((c: CheckoutConfirmationRecord) => {
        if (c && c.ref) inMemoryConfirmations.set(c.ref, c);
      });
    }
    if (Array.isArray(parsed?.christmasClaims)) {
      inMemoryChristmasClaims.push(...parsed.christmasClaims);
    }
    if (Array.isArray(parsed?.kitInventory)) {
      inMemoryKitInventory.push(...parsed.kitInventory);
    }
    if (Array.isArray(parsed?.rentalCommitments)) {
      inMemoryRentalCommitments.push(...parsed.rentalCommitments);
    }
    if (Array.isArray(parsed?.cancellationRequests)) {
      inMemoryCancellationRequests.push(...parsed.cancellationRequests);
    }
    if (Array.isArray(parsed?.refundRecords)) {
      inMemoryRefundRecords.push(...parsed.refundRecords);
    }
    if (Array.isArray(parsed?.campaignAuditLogs)) {
      inMemoryCampaignAuditLogs.push(...parsed.campaignAuditLogs.slice(0, 500));
    }
    if (
      typeof parsed?.christmasClaimSequenceCounter === "number" &&
      parsed.christmasClaimSequenceCounter > christmasClaimSequenceCounter
    ) {
      christmasClaimSequenceCounter = parsed.christmasClaimSequenceCounter;
    }
    if (parsed?.retailerSystem && typeof parsed.retailerSystem === "object") {
      const rs = parsed.retailerSystem;
      if (typeof rs.nextSeq === "number" && rs.nextSeq > retailerSystemState.nextSeq) {
        retailerSystemState.nextSeq = rs.nextSeq;
      }
      if (Array.isArray(rs.applications)) {
        retailerSystemState.applications.push(...rs.applications);
      }
      if (Array.isArray(rs.orders)) {
        retailerSystemState.orders.push(...rs.orders);
      }
      if (Array.isArray(rs.ledger)) {
        retailerSystemState.ledger.push(...rs.ledger);
      }
      if (Array.isArray(rs.payouts)) {
        retailerSystemState.payouts.push(...rs.payouts);
      }
      if (Array.isArray(rs.emailJobs)) {
        retailerSystemState.emailJobs.push(...rs.emailJobs);
      }
    }
    if (
      parsed?.manualPayAdminPasswordRecord &&
      typeof parsed.manualPayAdminPasswordRecord.salt === "string" &&
      typeof parsed.manualPayAdminPasswordRecord.hash === "string"
    ) {
      manualPayAdminPasswordRecord = {
        salt: parsed.manualPayAdminPasswordRecord.salt,
        hash: parsed.manualPayAdminPasswordRecord.hash,
        ...(typeof parsed.manualPayAdminPasswordRecord.sessionSecret === "string" &&
        parsed.manualPayAdminPasswordRecord.sessionSecret
          ? { sessionSecret: parsed.manualPayAdminPasswordRecord.sessionSecret }
          : {}),
        ...(typeof parsed.manualPayAdminPasswordRecord.updatedAt === "string"
          ? { updatedAt: parsed.manualPayAdminPasswordRecord.updatedAt }
          : {}),
      };
    }
    if (
      parsed?.adminPanelPasswordRecord &&
      typeof parsed.adminPanelPasswordRecord.email === "string" &&
      typeof parsed.adminPanelPasswordRecord.salt === "string" &&
      typeof parsed.adminPanelPasswordRecord.hash === "string"
    ) {
      adminPanelPasswordRecord = {
        email: parsed.adminPanelPasswordRecord.email.trim().toLowerCase(),
        salt: parsed.adminPanelPasswordRecord.salt,
        hash: parsed.adminPanelPasswordRecord.hash,
        updatedAt:
          typeof parsed.adminPanelPasswordRecord.updatedAt === "string"
            ? parsed.adminPanelPasswordRecord.updatedAt
            : new Date().toISOString(),
      };
    }
    if (parsed?.knowledgeBasePublished && typeof parsed.knowledgeBasePublished === "object") {
      knowledgeBasePublished = syncKnowledgeBaseWithPricingCatalog(
        {
          ...createDefaultKnowledgeBaseRecord(serverPricingCatalog.products),
          ...parsed.knowledgeBasePublished,
        },
        serverPricingCatalog.products
      );
    } else {
      knowledgeBasePublished = syncKnowledgeBaseWithPricingCatalog(
        knowledgeBasePublished,
        serverPricingCatalog.products
      );
    }
    if (parsed?.knowledgeBaseDraft && typeof parsed.knowledgeBaseDraft === "object") {
      knowledgeBaseDraft = {
        ...knowledgeBasePublished,
        ...parsed.knowledgeBaseDraft,
        status: "draft",
      };
    } else {
      knowledgeBaseDraft = {
        ...knowledgeBasePublished,
        status: "draft",
      };
    }
    if (Array.isArray(parsed?.supportTickets)) {
      inMemorySupportTickets.length = 0;
      inMemorySupportTickets.push(...parsed.supportTickets.slice(0, 1000));
    }
    let maxExistingTicketNum = 13778;
    for (const tk of inMemorySupportTickets) {
      const m = /^DS-(\d+)$/i.exec(String(tk?.ticketId || '').trim());
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxExistingTicketNum) {
          maxExistingTicketNum = n;
        }
      }
    }
    const storedCounter =
      typeof parsed?.supportTicketSequenceCounter === "number" &&
      Number.isFinite(parsed.supportTicketSequenceCounter)
        ? Math.floor(parsed.supportTicketSequenceCounter)
        : 13779;
    supportTicketSequenceCounter = Math.max(
      13779,
      storedCounter,
      maxExistingTicketNum + 1,
    );
    if (parsed?.dslinkIntelligenceSnapshot && typeof parsed.dslinkIntelligenceSnapshot === "object") {
      dslinkIntelligence.hydrateSnapshot(parsed.dslinkIntelligenceSnapshot);
    }
    if (parsed?.humanSupportTeamSnapshot && typeof parsed.humanSupportTeamSnapshot === "object") {
      humanSupportTeam.hydrateSnapshot(parsed.humanSupportTeamSnapshot);
    }
  } catch {
    // Ignore corrupt or unreadable temp store and keep canonical defaults
  }
};

const persistLocalStore = (): boolean => {
  try {
    const payload = {
      updatedAt: new Date().toISOString(),
      orderSequenceCounter,
      invoiceSequenceCounter,
      confirmations: Array.from(inMemoryConfirmations.values()).slice(-200),
      orders: inMemoryOrders.slice(0, 500),
      checkoutDrafts: inMemoryCheckoutDrafts.slice(0, 500),
      paymentRequests: inMemoryPaymentRequests.slice(0, 1000),
      invoices: inMemoryInvoices.slice(0, 1000),
      emailJobs: inMemoryEmailJobs.slice(0, 500),
      inquiries: inMemoryInquiries.slice(0, 500),
      warrantyRegistrations: warrantyRegistrations.slice(0, 500),
      warrantyClaims: warrantyClaims.slice(0, 500),
      refundClaims: refundClaims.slice(0, 500),
      processedStripeEventIds: Array.from(processedStripeEventIds).slice(-1000),
      pricingProducts: serverPricingCatalog.products,
      subscriberBilling: {
        kitModels: subscriberBillingStore.kitModels,
        kitCategories: subscriberBillingStore.kitCategories,
        packages: subscriberBillingStore.packages,
        subscribers: subscriberBillingStore.subscribers.slice(0, 1000),
        invoices: subscriberBillingStore.invoices.slice(0, 2000),
        emailJobs: subscriberBillingStore.emailJobs.slice(0, 1500),
        tenPercentConfig: subscriberBillingStore.tenPercentConfig,
        schedulerLogs: subscriberBillingStore.schedulerLogs.slice(0, 50),
      },
      topUpConfig,
      supportChatThreads: supportChatThreads.slice(0, 500),
      retailerSystem: {
        nextSeq: retailerSystemState.nextSeq,
        applications: retailerSystemState.applications.slice(0, 500),
        orders: retailerSystemState.orders.slice(0, 1000),
        ledger: retailerSystemState.ledger.slice(0, 2000),
        payouts: retailerSystemState.payouts.slice(0, 1000),
        emailJobs: retailerSystemState.emailJobs.slice(0, 500),
      },
      knowledgeBasePublished,
      knowledgeBaseDraft,
      supportTickets: inMemorySupportTickets.slice(0, 1000),
      supportTicketSequenceCounter,
      christmasClaims: inMemoryChristmasClaims.slice(0, 1000),
      kitInventory: inMemoryKitInventory.slice(0, 2000),
      rentalCommitments: inMemoryRentalCommitments.slice(0, 1000),
      cancellationRequests: inMemoryCancellationRequests.slice(0, 1000),
      refundRecords: inMemoryRefundRecords.slice(0, 1000),
      campaignAuditLogs: inMemoryCampaignAuditLogs.slice(0, 500),
      christmasClaimSequenceCounter,
      dslinkIntelligenceSnapshot: dslinkIntelligence.exportSnapshot(),
      humanSupportTeamSnapshot: humanSupportTeam.exportSnapshot(),
      ...(manualPayAdminPasswordRecord ? { manualPayAdminPasswordRecord } : {}),
      ...(adminPanelPasswordRecord ? { adminPanelPasswordRecord } : {}),
    };
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(payload), "utf-8");
    return true;
  } catch (err) {
    console.error("[DSLink Store] Failed to persist local store:", err);
    return false;
  }
};

loadLocalStore();

const hydratePricingFromFirestore = async () => {
  if (hasHydratedPricingFromDb) return;
  hasHydratedPricingFromDb = true;
  try {
    const activeDb = await getActiveFirestoreDb();
    if (!activeDb || !legacyFirestoreSdk?.firestoreMod) return;

    const { getDocs, collection } = legacyFirestoreSdk.firestoreMod;
    const snap = await getDocs(collection(activeDb, "products"));
    snap.forEach((docSnap: any) => {
      const data = docSnap.data() as any;
      const id = docSnap.id;
      const numericPrice = Number(data?.price);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) return;

      // Always keep retired products disabled
      if (id === "starlink-mini-bd-residential" || id === "starlink-standard-v5" || id === "standard-v5") {
        if (serverPricingCatalog.products[id]) {
          serverPricingCatalog.products[id] = {
            ...serverPricingCatalog.products[id],
            active: false,
            stock: 0,
            retired: true,
          };
        }
        return;
      }

      // Guard against legacy outdated prices for the core kits if untouched in old DB records
      const legacyOutdatedCorePrices: Record<string, number[]> = {
        "starlink-rental-kit": [0, 2700, 2800, 3000],
        "starlink-standard-4x": [39999, 40500, 47000, 49500],
        "starlink-standard-4x-bd-residential": [11500, 12500, 18500, 26000],
        "starlink-mini-kit": [22500, 26500],
      };
      if (legacyOutdatedCorePrices[id]?.includes(Math.round(numericPrice))) {
        return;
      }

      if (serverPricingCatalog.products[id]) {
        const canonical = serverPricingCatalog.products[id];
        serverPricingCatalog.products[id] = {
          ...canonical,
          price: Math.round(numericPrice),
          ...(typeof data.active === "boolean" ? { active: data.active } : {}),
          ...(Number.isFinite(Number(data.stock)) ? { stock: Number(data.stock) } : {}),
        };
      } else {
        serverPricingCatalog.products[id] = {
          id,
          name: String(data.name || id),
          nameBn: String(data.name || id),
          category: id.includes("rental") ? "rental" : "purchase",
          price: Math.round(numericPrice),
          billingType: id.includes("rental") ? "one-time" : "purchase",
          codEligible: !id.includes("rental"),
          globalDeliveryAvailable: !id.includes("rental"),
          description: String(data.description || ""),
          descriptionBn: String(data.description || ""),
          image: Array.isArray(data.images) && data.images[0] ? String(data.images[0]) : "",
          stock: Number(data.stock) || 10,
          active: data.active !== false,
        };
      }
    });
  } catch (err: any) {
    disableFirestoreGracefully(err?.message || "hydration failed");
  }
};

const resolveAuthoritativeProduct = (
  productId?: string,
  productName?: string,
  variantHint?: string
) => {
  const idClean = String(productId || "").trim().toLowerCase();
  const nameClean = String(productName || "").trim().toLowerCase();
  const hintClean = String(variantHint || "").trim().toLowerCase();

  // Check retired product/variant first — never silently substitute a different kit or price
  const retiredId =
    resolveRetiredProductId(idClean, hintClean) ||
    (nameClean.includes("standard v5") || nameClean.includes("v5")
      ? "starlink-standard-v5"
      : (nameClean.includes("mini") &&
          (nameClean.includes("bangladesh residential") ||
            nameClean.includes("bd residential") ||
            nameClean.includes("9,500") ||
            nameClean.includes("9500")))
      ? "starlink-mini-bd-residential"
      : null);
  if (retiredId && serverPricingCatalog.products[retiredId]) {
    return serverPricingCatalog.products[retiredId];
  }

  if (idClean && serverPricingCatalog.products[idClean]) {
    return serverPricingCatalog.products[idClean];
  }
  if (idClean.includes("rental") || nameClean.includes("rental")) {
    return serverPricingCatalog.products["starlink-rental-kit"];
  }
  const isBdResidentialHint =
    idClean.includes("bd-residential") ||
    idClean.includes("bangladesh-residential") ||
    hintClean === "bd-residential" ||
    hintClean === "bangladesh-residential" ||
    nameClean.includes("bangladesh residential") ||
    nameClean.includes("bd residential") ||
    nameClean.includes("starlink standard 4x bangladesh");

  if (
    idClean.includes("mini") ||
    (nameClean.includes("mini") && !nameClean.includes("router"))
  ) {
    if (isBdResidentialHint && serverPricingCatalog.products["starlink-mini-bd-residential"]) {
      return serverPricingCatalog.products["starlink-mini-bd-residential"];
    }
    return serverPricingCatalog.products["starlink-mini-kit"];
  }
  if (
    idClean.includes("standard") ||
    nameClean.includes("standard") ||
    nameClean.includes("4x")
  ) {
    if (
      isBdResidentialHint &&
      serverPricingCatalog.products["starlink-standard-4x-bd-residential"]
    ) {
      return serverPricingCatalog.products["starlink-standard-4x-bd-residential"];
    }
    return serverPricingCatalog.products["starlink-standard-4x"];
  }
  if (idClean.includes("high-performance") || nameClean.includes("high performance")) {
    return serverPricingCatalog.products["starlink-high-performance"];
  }
  const byName = Object.values(serverPricingCatalog.products).find(
    (p) => p.name.toLowerCase() === nameClean || p.id.toLowerCase() === idClean
  );
  return byName || serverPricingCatalog.products["starlink-standard-4x"];
};

const isAuthorizedAdminRequest = (req: express.Request): boolean => {
  const verified = (req as any)?.__verifiedAdmin || (req as any)?.__supabaseAdminVerified;
  if (verified && typeof verified.ok === "boolean") {
    return verified.ok;
  }
  const envSecret = String(process.env.ADMIN_API_SECRET || "").trim();
  const reqSecret = String(req.headers["x-admin-secret"] || "").trim();
  if (envSecret && reqSecret && timingSafeStringEqual(reqSecret, envSecret)) {
    return true;
  }
  return false;
};

/**
 * Strict server-side admin verification for ALL privileged admin endpoints.
 * NEVER accepts bare x-admin-email headers or request body emails for authentication.
 * Requires one of:
 * 1. Verified server-issued expiring admin session Bearer token (`dsadm_*`).
 * 2. Cryptographically verified Supabase Auth Bearer JWT with active admin/superadmin role.
 * 3. Timing-safe `x-admin-secret` matching non-empty `process.env.ADMIN_API_SECRET`.
 */
const verifyStrictAdminCaller = async (
  req: express.Request
): Promise<{
  authorized: boolean;
  actorEmail?: string;
  actorUserId?: string;
  role?: string;
  expiresAt?: number;
  authMethod?: "supabase_jwt" | "admin_session" | "admin_secret";
  error?: string;
}> => {
  const authHeader = String(req.headers.authorization || "").trim();
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();

    // 1. Check server-issued password-verified / magic-link admin session token
    const session = verifyAdminSessionToken(token);
    if (session) {
      return {
        authorized: true,
        actorEmail: session.email,
        actorUserId: session.userId,
        role: session.role,
        expiresAt: session.expiresAt,
        authMethod: "admin_session",
      };
    }

    // 2. Check cryptographic Supabase Admin JWT
    if (token.split(".").length === 3 && !token.startsWith("dsadm2.")) {
      const verified = await verifySupabaseBearerAdmin(authHeader, AUTHORIZED_ADMIN_EMAILS);
      if (verified.ok) {
        return {
          authorized: true,
          actorEmail: verified.email,
          actorUserId: verified.userId,
          role: verified.role || "admin",
          authMethod: "supabase_jwt",
        };
      }
      return {
        authorized: false,
        error: "Admin permission required. Your account does not have admin privileges.",
      };
    }

    return {
      authorized: false,
      error: "Invalid or expired admin session. Please sign in again.",
    };
  }

  // 2b. HttpOnly same-origin admin session cookie fallback
  const cookies = parseRequestCookies(req.headers.cookie);
  const cookieToken = String(cookies[ADMIN_SESSION_COOKIE_NAME] || "").trim();
  if (cookieToken && verifyAdminCookieOriginSafety(req)) {
    const cookieSession = verifyAdminSessionToken(cookieToken);
    if (cookieSession) {
      return {
        authorized: true,
        actorEmail: cookieSession.email,
        actorUserId: cookieSession.userId,
        role: cookieSession.role,
        expiresAt: cookieSession.expiresAt,
        authMethod: "admin_session",
      };
    }
  }

  // 3. Optional server-to-server ADMIN_API_SECRET (timing-safe)
  const envSecret = String(process.env.ADMIN_API_SECRET || "").trim();
  const reqSecret = String(req.headers["x-admin-secret"] || "").trim();
  if (envSecret && reqSecret && timingSafeStringEqual(reqSecret, envSecret)) {
    return {
      authorized: true,
      actorEmail: ADMIN_NOTIFICATION_EMAIL,
      role: "admin",
      authMethod: "admin_secret",
    };
  }

  return {
    authorized: false,
    error: "Admin sign-in required. Please log in with an authorized admin account.",
  };
};

const escapeEmailHtml = (val: unknown): string =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getDhakaTimestamp = (): string =>
  new Date().toLocaleString("en-US", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "medium",
  });

const sendResendEmailSafe = async (params: {
  from?: string;
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: Buffer | string }>;
}) => {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.warn("[Resend] RESEND_API_KEY is not configured in server environment; skipping outbound email.");
    return { data: null, error: null, skipped: true };
  }
  const resend = new Resend(resendApiKey);
  const recipients = Array.isArray(params.to) ? params.to : [params.to];
  const primaryFrom = params.from
    ? params.from
    : process.env.SENDER_EMAIL
    ? `DevSpark Link <${process.env.SENDER_EMAIL}>`
    : TRANSACTIONAL_FROM_EMAIL;
  const effectiveReplyTo =
    params.replyTo && params.replyTo.includes("@")
      ? params.replyTo
      : SUBSCRIBER_BILLING_REPLY_TO;
  const plainTextFallback =
    params.text ||
    params.html
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const firstAttempt = await resend.emails.send({
    from: primaryFrom,
    to: recipients,
    subject: params.subject,
    html: params.html,
    text: plainTextFallback,
    ...(params.attachments && params.attachments.length > 0
      ? { attachments: params.attachments }
      : {}),
    replyTo: effectiveReplyTo,
  });

  if (firstAttempt?.error && primaryFrom !== "DevSpark Link <onboarding@resend.dev>") {
    console.warn(
      "[Resend] Primary sender failed, retrying with onboarding@resend.dev:",
      firstAttempt.error
    );
    return resend.emails.send({
      from: "DevSpark Link <onboarding@resend.dev>",
      to: recipients,
      subject: params.subject,
      html: params.html,
      text: plainTextFallback,
      ...(params.attachments && params.attachments.length > 0
        ? { attachments: params.attachments }
        : {}),
      replyTo: effectiveReplyTo,
    });
  }

  return firstAttempt;
};

const buildAdminNotificationHtml = (opts: {
  badge: string;
  heading: string;
  summary?: string;
  rows: Array<{ label: string; value: string; highlight?: boolean }>;
  dslinkPayUrl?: string;
  adminAuthUrl?: string;
  adminAuthButtonLabel?: string;
}): string => {
  const rendered = buildWhiteEmailTemplate({
    customerName: "Admin",
    templateKey: "order_confirmation_pending_invoice",
    subject: opts.heading,
    heading: opts.heading,
    leadText:
      opts.summary ||
      "Official transactional notification from DevSpark Link (DEV SPARK SOFT LIMITED).",
    statusBadgeLabel: opts.badge,
    statusBadgeTone: "info",
    summaryRows: [
      ...opts.rows.filter((r) => r.value !== ""),
      { label: "Time (Asia/Dhaka)", value: getDhakaTimestamp() },
    ],
    dslinkPayUrl: opts.dslinkPayUrl,
    billingPolicyUrl: "https://devsparksoft.com.bd/billing-policy",
    appOrigin: "https://devsparksoft.com.bd",
  });
  if (!opts.adminAuthUrl) {
    return rendered.html;
  }
  const safeUrl = escapeEmailHtml(opts.adminAuthUrl);
  const safeLabel = escapeEmailHtml(opts.adminAuthButtonLabel || "One-Click Login to Admin Panel (/hugli)");
  const ctaBlock = `
<div style="max-width:600px;margin:16px auto 0 auto;padding:18px 20px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">
    DSLink Admin Quick Access · Single-Use Auth Link
  </div>
  <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:#0891b2;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;">
    ${safeLabel}
  </a>
  <div style="margin-top:10px;font-size:11px;color:#475569;word-break:break-all;">
    Direct link: <a href="${safeUrl}" style="color:#0e7490;text-decoration:underline;">${safeUrl}</a>
  </div>
</div>`;
  if (rendered.html.includes("<!-- Footer -->")) {
    return rendered.html.replace("<!-- Footer -->", `${ctaBlock}\n          <!-- Footer -->`);
  }
  if (rendered.html.includes("</body>")) {
    return rendered.html.replace("</body>", `${ctaBlock}</body>`);
  }
  return `${rendered.html}${ctaBlock}`;
};

// Deduplication trackers to prevent duplicate Resend emails from rapid retries/double-fires
const recentOrderEmailCache = new Map<string, number>();
const recentActivityEmailCache = new Map<string, number>();

export const app = express();

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  // Normalize subpath API and asset requests (/retailer/api/*, /sub/api/*, /retailer/assets/*, /sub/assets/*)
  // so subpath apps served at https://devsparksoft.com.bd/retailer or /sub hit the canonical backend & assets cleanly.
  app.use((req, _res, next) => {
    if (/^\/(retailer|sub)\/api(\/|\?|$)/i.test(req.url)) {
      req.url = req.url.replace(/^\/(retailer|sub)\/api/i, "/api");
    }
    if (
      typeof req.originalUrl === "string" &&
      /^\/(retailer|sub)\/api(\/|\?|$)/i.test(req.originalUrl)
    ) {
      req.originalUrl = req.originalUrl.replace(/^\/(retailer|sub)\/api/i, "/api");
    }
    if (/^\/(retailer|sub)\/assets\//i.test(req.url)) {
      req.url = req.url.replace(/^\/(retailer|sub)\/assets\//i, "/assets/");
    }
    next();
  });

  // Trusted-origin CORS & preflight handling for DSLink storefront/admin domains (never wildcard on authenticated routes)
  app.use("/api", (req, res, next) => {
    const origin = String(req.headers.origin || "").trim();
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        const host = parsedOrigin.hostname.toLowerCase();
        const isTrusted =
          host === "devsparksoft.com.bd" ||
          host.endsWith(".devsparksoft.com.bd") ||
          host === "dslink.cyou" ||
          host.endsWith(".dslink.cyou") ||
          host.endsWith(".vercel.app") ||
          host.endsWith(".run.app") ||
          host === "localhost" ||
          host === "127.0.0.1";
        if (isTrusted) {
          res.setHeader("Access-Control-Allow-Origin", origin);
          res.setHeader("Vary", "Origin");
          res.setHeader("Access-Control-Allow-Credentials", "true");
          res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
          res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, x-admin-email, x-admin-secret, x-retailer-token, x-requested-with"
          );
        }
      } catch {
        // Ignore malformed Origin header
      }
    }
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ ok: true, status: "ok" });
  });

  let onDSLinkPayRequestPaidViaStripe:
    | ((
        reqRec: ServerPaymentRequestRecord,
        order: any,
        paymentRef: string
      ) => Promise<any> | any)
    | null = null;
  let onDirectOrderPaidViaStripe:
    | ((
        order: any,
        session: any
      ) => Promise<void> | void)
    | null = null;

  // Stripe Webhook MUST receive the untouched raw Buffer body BEFORE express.json() parses requests
  const rawWebhookParser = express.raw({ type: "application/json", limit: "2mb" });
  app.post(
    "/api/stripe/webhook",
    (req, res, next) => {
      if (req.body !== undefined) {
        (req as any)._body = true;
        return next();
      }
      return rawWebhookParser(req, res, next);
    },
    async (req, res) => {
      const signatureHeader =
        typeof req.headers["stripe-signature"] === "string"
          ? req.headers["stripe-signature"]
          : undefined;
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === "string" ? req.body : JSON.stringify(req.body || {}));

      const result = await handleVerifiedStripeWebhook({
        rawBody,
        signatureHeader,
        processedEventIds: processedStripeEventIds,
        findPaymentRequest: (paymentRequestId, sessionOrPiId) =>
          inMemoryPaymentRequests.find(
            (r) =>
              (paymentRequestId && r.id === paymentRequestId) ||
              (sessionOrPiId &&
                (r.stripeSessionId === sessionOrPiId || r.stripePaymentIntentId === sessionOrPiId))
          ),
        findOrder: (orderId, sessionOrPiId) =>
          inMemoryOrders.find(
            (o) =>
              (orderId && o.orderId === orderId) ||
              (sessionOrPiId &&
                (o.stripeSessionId === sessionOrPiId || o.stripePaymentIntentId === sessionOrPiId))
          ),
        onPaymentRequestPaid: async (paymentReq, order, session) => {
          const matchedReq = inMemoryPaymentRequests.find((r) => r.id === paymentReq.id);
          if (!matchedReq) return undefined;
          const paymentRef =
            typeof session.payment_intent === "string" && session.payment_intent.trim()
              ? session.payment_intent.trim()
              : session.id;
          if (onDSLinkPayRequestPaidViaStripe) {
            return await onDSLinkPayRequestPaidViaStripe(matchedReq, order, paymentRef);
          }
          return order;
        },
        onOrderPaid: async (order, session) => {
          if (onDirectOrderPaidViaStripe) {
            await onDirectOrderPaidViaStripe(order, session);
          }
        },
        onPersist: async (order, eventId, action) => {
          persistLocalStore();
          recordAuditLog(
            `stripe_webhook_${action}`,
            "stripe_webhook",
            order?.orderId || eventId,
            {
              eventId,
              action,
              paymentStatus: order?.paymentStatus,
              stripeSessionId: order?.stripeSessionId,
            },
            "stripe"
          );
          if (order) {
            const activeDb = await getActiveFirestoreDb();
            if (activeDb && legacyFirestoreSdk?.firestoreMod) {
              try {
                const { setDoc, doc } = legacyFirestoreSdk.firestoreMod;
                await setDoc(doc(activeDb, "orders", order.orderId), order, { merge: true });
              } catch (dbErr: any) {
                if (isFirestoreUnavailableError(dbErr)) {
                  disableFirestoreGracefully(dbErr?.message || "stripe webhook persist failed");
                }
              }
            }
          }
        },
      });

      return res.status(result.httpStatus).json(result);
    }
  );

  const jsonBodyParser = express.json({ limit: "8mb" });
  app.use((req, res, next) => {
    if (req.body !== undefined) {
      if (typeof req.body === "string" && req.body.trim()) {
        try {
          req.body = JSON.parse(req.body);
        } catch {
          // leave string body as-is
        }
      } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        try {
          req.body = JSON.parse(req.body.toString("utf-8"));
        } catch {
          // leave buffer body as-is
        }
      }
      (req as any)._body = true;
      return next();
    }
    return jsonBodyParser(req, res, next);
  });

  // Pre-verify admin Bearer tokens OR same-origin HttpOnly admin session cookie once per API request
  app.use("/api", async (req, _res, next) => {
    const authHeader = String(req.headers.authorization || "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      const session = verifyAdminSessionToken(token);
      if (session) {
        const verified = {
          ok: true,
          email: session.email,
          userId: session.userId,
          role: session.role,
          expiresAt: session.expiresAt,
          authMethod: "admin_session",
        };
        (req as any).__verifiedAdmin = verified;
        (req as any).__supabaseAdminVerified = verified;
      } else if (token.split(".").length === 3 && !token.startsWith("dsadm2.")) {
        try {
          const verified = await verifySupabaseBearerAdmin(authHeader, AUTHORIZED_ADMIN_EMAILS);
          (req as any).__verifiedAdmin = verified;
          (req as any).__supabaseAdminVerified = verified;
        } catch {
          (req as any).__verifiedAdmin = { ok: false };
          (req as any).__supabaseAdminVerified = { ok: false };
        }
      } else {
        (req as any).__verifiedAdmin = { ok: false };
        (req as any).__supabaseAdminVerified = { ok: false };
      }
      return next();
    }

    const cookies = parseRequestCookies(req.headers.cookie);
    const cookieToken = String(cookies[ADMIN_SESSION_COOKIE_NAME] || "").trim();
    if (cookieToken && verifyAdminCookieOriginSafety(req)) {
      const cookieSession = verifyAdminSessionToken(cookieToken);
      if (cookieSession) {
        const verified = {
          ok: true,
          email: cookieSession.email,
          userId: cookieSession.userId,
          role: cookieSession.role,
          expiresAt: cookieSession.expiresAt,
          authMethod: "admin_session",
        };
        (req as any).__verifiedAdmin = verified;
        (req as any).__supabaseAdminVerified = verified;
      }
    }
    next();
  });

  // Centralized mandatory auth gate for EVERY /api/admin/* endpoint
  const PUBLIC_ADMIN_AUTH_PATHS = new Set([
    "/auth/status",
    "/setup",
    "/login",
    "/logout",
    "/forgot-password",
    "/reset-password",
    "/magic-link/request",
    "/magic-link/verify",
    "/me",
  ]);
  app.use("/api/admin", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    const subPath = (req.path || "/").replace(/\/+$/, "") || "/";
    if (PUBLIC_ADMIN_AUTH_PATHS.has(subPath)) {
      return next();
    }
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_AUTH_REQUIRED",
        error: "Admin sign-in required. Please log in with an authorized admin account.",
      });
    }
    return next();
  });

  // Trusted platform/edge IP geolocation resolver (country-level only; never collects, caches, or returns raw IPs).
  const VARY_GEO_HEADERS =
    "cf-ipcountry, x-vercel-ip-country, x-appengine-country, cloudfront-viewer-country, fastly-client-country, x-country-code";

  // Helper kept strictly for existing admin audit log compatibility (not used for geo personalization)
  const extractClientIp = (req: express.Request): string => {
    const xff = req.headers["x-forwarded-for"];
    const rawList = Array.isArray(xff) ? xff.join(",") : xff || "";
    const first = rawList.split(",")[0]?.trim() || "";
    return first || "server";
  };

  const resolveVisitorCountryFromRequest = (req: express.Request): {
    countryCode: string | null;
    source: string;
  } => {
    // Allow explicit test override in dev/preview via ?country= or x-test-country header
    const isProdRuntime = process.env.NODE_ENV === "production";
    if (!isProdRuntime || req.headers["x-test-country"] || typeof req.query.country === "string") {
      if (typeof req.query.country === "string") {
        const valid = normalizeValidIsoCountry(req.query.country);
        return {
          countryCode: valid,
          source: valid ? "query_simulation" : "invalid_default",
        };
      }
      const testHeader = Array.isArray(req.headers["x-test-country"])
        ? req.headers["x-test-country"][0]
        : (req.headers["x-test-country"] as string | undefined);
      if (typeof testHeader === "string" && testHeader.trim() !== "") {
        const valid = normalizeValidIsoCountry(testHeader);
        return {
          countryCode: valid,
          source: valid ? "test_header" : "invalid_default",
        };
      }
    }

    const trustedHeaders: Array<[string, string | string[] | undefined]> = [
      ["cf-ipcountry", req.headers["cf-ipcountry"]],
      ["x-vercel-ip-country", req.headers["x-vercel-ip-country"]],
      ["x-appengine-country", req.headers["x-appengine-country"]],
      ["cloudfront-viewer-country", req.headers["cloudfront-viewer-country"]],
      ["fastly-client-country", req.headers["fastly-client-country"]],
      ["x-country-code", req.headers["x-country-code"]],
    ];

    for (const [headerName, raw] of trustedHeaders) {
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (typeof value === "string" && value.trim() !== "") {
        const valid = normalizeValidIsoCountry(value);
        if (valid) {
          return {
            countryCode: valid,
            source: `edge_header:${headerName}`,
          };
        }
        return {
          countryCode: null,
          source: `invalid_header:${headerName}`,
        };
      }
    }

    return {
      countryCode: null,
      source: "unavailable",
    };
  };

  // Helper to resolve domain from incoming Express request
  const getRequestDomain = (req: express.Request) => {
    const rawHost =
      (req.headers["x-forwarded-host"] as string) ||
      req.headers.host ||
      req.hostname ||
      "";
    const queryDomain = typeof req.query.domain === "string" ? req.query.domain : "";
    return resolveDomainFromRequest(rawHost, req.path, queryDomain);
  };

  // Set X-Robots-Tag header for public vs private/checkout/admin/retailer-portal routes
  app.use((req, res, next) => {
    const lowerPath = req.path.toLowerCase();
    if (
      lowerPath === "/hugli" ||
      lowerPath.startsWith("/hugli/") ||
      lowerPath === "/admin" ||
      lowerPath.startsWith("/admin/") ||
      lowerPath.startsWith("/api/admin")
    ) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
      return next();
    }
    if (lowerPath.startsWith("/api")) {
      return next();
    }
    const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase();
    const isRetailerSubdomain = rawHost.startsWith("retailer.");
    if (isRetailerSubdomain || isPrivateOrNonIndexablePath(req.path)) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    } else {
      res.setHeader(
        "X-Robots-Tag",
        "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
      );
    }
    next();
  });

  // Permanent 301 redirects:
  // 0) www.devsparksoft.com.bd, dslink.cyou, www.dslink.cyou -> https://devsparksoft.com.bd (single hop, preserves path + query)
  // 1) retailer.devsparksoft.com.bd, reseller.devsparksoft.com.bd -> https://devsparksoft.com.bd/retailer... (without double-prefixing)
  // 1b) sub.devsparksoft.com.bd -> https://devsparksoft.com.bd/sub... (without double-prefixing)
  // 2) /resell, /resell/*, /reseller -> /retailer (and /reseller/portal|login|set-password -> /retailer/...)
  // 3) Country/language slug canonicalization (/us/ -> /USA/, /bd -> /BD/, /BD/bn/ -> /BD/)
  // 4) Non-canonical locale aliases (/en -> /, /zh-cn -> /zh-hans)
  const CANONICAL_PRIMARY_HOST = "devsparksoft.com.bd";
  const REDIRECT_TO_PRIMARY_HOSTS = new Set([
    "www.devsparksoft.com.bd",
    "dslink.cyou",
    "www.dslink.cyou",
  ]);

  const resolveCanonicalPathRedirect = (
    inputPath: string,
    inputQs: string
  ): { path: string; qs: string; redirected: boolean } => {
    const cleanPath = inputPath.startsWith("/") ? inputPath : `/${inputPath}`;
    const lowerNoTrail = cleanPath.toLowerCase().replace(/\/+$/, "") || "/";

    // Legacy /resell & /reseller routes -> single-hop canonical /retailer destinations
    if (lowerNoTrail === "/resell/authorized-retailer") {
      return {
        path: "/retailer",
        qs: inputQs || "?inquiry=authorized-retailer",
        redirected: true,
      };
    }
    if (lowerNoTrail === "/resell/business-partnership") {
      return {
        path: "/retailer",
        qs: inputQs || "?inquiry=business-partnership",
        redirected: true,
      };
    }
    if (lowerNoTrail === "/resell" || lowerNoTrail.startsWith("/resell/")) {
      return { path: "/retailer", qs: inputQs, redirected: true };
    }
    if (lowerNoTrail === "/reseller") {
      return { path: "/retailer", qs: inputQs, redirected: true };
    }
    if (lowerNoTrail.startsWith("/reseller/")) {
      const sub = lowerNoTrail.slice("/reseller/".length);
      const mapped =
        sub === "login"
          ? "/retailer/login"
          : sub === "set-password" || sub === "reset-password"
          ? "/retailer/set-password"
          : "/retailer/portal";
      return { path: mapped, qs: inputQs, redirected: true };
    }

    // Country retailer routes (e.g. /BD/ -> /BD, /us/ -> /USA, /BD/bn -> /BD, preserves /BN & /MY)
    const parsedRetailer = parsePublicRetailerRoute(cleanPath);
    if (
      parsedRetailer?.kind === "redirect_to_canonical" &&
      parsedRetailer.redirectTarget &&
      parsedRetailer.redirectTarget !== cleanPath
    ) {
      return { path: parsedRetailer.redirectTarget, qs: inputQs, redirected: true };
    }
    if (parsedRetailer?.kind === "country" || parsedRetailer?.kind === "worldwide") {
      return { path: cleanPath, qs: inputQs, redirected: false };
    }

    // Locale prefix normalization (/en -> /, /zh-cn -> /zh-hans, /bn/wifibill -> /wifibill, /bn/retailer -> /retailer)
    const parsed = parseLocalePath(cleanPath);
    if (parsed.canonicalRedirectPath && parsed.canonicalRedirectPath !== cleanPath) {
      return { path: parsed.canonicalRedirectPath, qs: inputQs, redirected: true };
    }

    return { path: cleanPath, qs: inputQs, redirected: false };
  };

  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api/") || req.path.startsWith("/assets/")) return next();

    const safeOriginalUrl =
      typeof req.originalUrl === "string" &&
      req.originalUrl.startsWith("/") &&
      !req.originalUrl.startsWith("//")
        ? req.originalUrl
        : "/";
    const queryIndex = safeOriginalUrl.indexOf("?");
    const qs = queryIndex >= 0 ? safeOriginalUrl.slice(queryIndex) : "";
    const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .split(":")[0]
      .trim()
      .toLowerCase();

    if (REDIRECT_TO_PRIMARY_HOSTS.has(rawHost)) {
      const resolved = resolveCanonicalPathRedirect(req.path, qs);
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(301, `https://${CANONICAL_PRIMARY_HOST}${resolved.path}${resolved.qs}`);
    }

    if (
      rawHost === "retailer.devsparksoft.com.bd" ||
      rawHost === "reseller.devsparksoft.com.bd" ||
      rawHost.startsWith("retailer.") ||
      rawHost.startsWith("reseller.")
    ) {
      const pathOnly = req.path.replace(/\/+$/, "") || "/";
      const lowerPath = pathOnly.toLowerCase();
      let targetPath = "/retailer";
      if (
        lowerPath === "/" ||
        lowerPath === "/retailer" ||
        lowerPath === "/reseller" ||
        lowerPath === "/resell"
      ) {
        targetPath = "/retailer";
      } else if (
        lowerPath === "/reseller/reset-password" ||
        lowerPath === "/reseller/set-password" ||
        lowerPath === "/set-password" ||
        lowerPath === "/reset-password"
      ) {
        targetPath = "/retailer/set-password";
      } else if (lowerPath === "/reseller/login" || lowerPath === "/login") {
        targetPath = "/retailer/login";
      } else if (
        lowerPath === "/reseller/portal" ||
        lowerPath === "/portal" ||
        lowerPath === "/dashboard"
      ) {
        targetPath = "/retailer/portal";
      } else if (lowerPath.startsWith("/retailer/")) {
        targetPath = pathOnly;
      } else if (lowerPath.startsWith("/reseller/")) {
        targetPath = `/retailer/${pathOnly.slice("/reseller/".length)}`;
      } else {
        targetPath = `/retailer${pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`}`;
      }
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(301, `https://${CANONICAL_PRIMARY_HOST}${targetPath}${qs}`);
    }

    if (rawHost === "sub.devsparksoft.com.bd" || rawHost.startsWith("sub.")) {
      const pathOnly = req.path.replace(/\/+$/, "") || "/";
      const lowerPath = pathOnly.toLowerCase();
      let targetPath = "/sub";
      if (lowerPath === "/" || lowerPath === "/sub") {
        targetPath = "/sub";
      } else if (lowerPath.startsWith("/sub/")) {
        targetPath = pathOnly;
      } else {
        targetPath = `/sub${pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`}`;
      }
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(301, `https://${CANONICAL_PRIMARY_HOST}${targetPath}${qs}`);
    }

    const resolved = resolveCanonicalPathRedirect(req.path, qs);
    if (resolved.redirected && `${resolved.path}${resolved.qs}` !== `${req.path}${qs}`) {
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.redirect(301, `${resolved.path}${resolved.qs}`);
    }
    next();
  });

  // Google Search Console HTML file verification for both domains
  app.get(`/${GSC_VERIFICATION_CODE}.html`, (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(`google-site-verification: ${GSC_VERIFICATION_CODE}.html`);
  });

  // Domain-aware robots.txt
  app.get("/robots.txt", (req, res) => {
    const domain = getRequestDomain(req);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(generateRobotsTxt(domain));
  });

  // Domain-aware sitemap.xml
  app.get("/sitemap.xml", (req, res) => {
    const domain = getRequestDomain(req);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(generateSitemapXml(domain));
  });

  // Clean offline fallback page (HTTP 200 with no redirect, matching sw.js precache and Vercel cleanUrls)
  app.get(["/offline", "/offline.html"], (_req, res) => {
    const distOffline = path.join(process.cwd(), "dist", "offline.html");
    const publicOffline = path.join(process.cwd(), "public", "offline.html");
    const target = fs.existsSync(distOffline) ? distOffline : publicOffline;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (fs.existsSync(target)) {
      return res.status(200).sendFile(target);
    }
    return res.status(404).send("Offline page not found");
  });

  // SEO Verification API endpoint for automated inspection
  app.get("/api/seo-verify", (req, res) => {
    const domain = getRequestDomain(req);
    res.json({
      status: "ok",
      httpStatus: 200,
      resolvedDomain: domain,
      canonicalUrl: `https://${domain}/`,
      robotsTxtUrl: `https://${domain}/robots.txt`,
      sitemapXmlUrl: `https://${domain}/sitemap.xml`,
      gscVerificationFile: `https://${domain}/${GSC_VERIFICATION_CODE}.html`,
      robotsDirective: "index, follow",
      noindexPresent: false,
      crossDomainRedirect: false,
    });
  });

  // Country-level geolocation endpoint (no raw IP stored or returned; bypasses shared cache)
  app.get("/api/geo", (req, res) => {
    const visitorCountry = resolveVisitorCountryFromRequest(req);
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Vary", VARY_GEO_HEADERS);
    res.json({
      success: true,
      countryCode: visitorCountry.countryCode,
      source: visitorCountry.source,
    });
  });

  // Public safe payment & checkout rules configuration (never exposes secrets; stripeEnabled defaults to false)
  app.get("/api/payments/config", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const rentalShippingFeeBdt = Math.max(
      0,
      Math.round(
        Number(process.env.DSLINK_RENTAL_SHIPPING_FEE_BDT ?? DEFAULT_RENTAL_SHIPPING_FEE_BDT) ||
          DEFAULT_RENTAL_SHIPPING_FEE_BDT
      )
    );
    const rentalActivationCollectionRule: RentalActivationCollectionRule =
      String(process.env.DSLINK_RENTAL_ACTIVATION_RULE || "upfront").trim().toLowerCase() ===
      "on_activation"
        ? "on_activation"
        : "upfront";
    const codAdvanceBdt = Math.max(0, Math.round(Number(process.env.DSLINK_COD_ADVANCE_BDT || 0) || 0));
    const parsedUsdRate = Number(process.env.DSLINK_USD_RATE);
    const bdtToUsdRate = normalizeBdtPerUsdRate(parsedUsdRate);
    const rawIntlUsd = process.env.DSLINK_INTL_SHIPPING_USD;
    const parsedIntlUsd =
      rawIntlUsd !== undefined && String(rawIntlUsd).trim() !== "" ? Number(rawIntlUsd) : null;
    const internationalShippingUsd =
      typeof parsedIntlUsd === "number" && Number.isFinite(parsedIntlUsd) && parsedIntlUsd >= 0
        ? roundCurrencyAmount(parsedIntlUsd, "USD")
        : convertBdtToUsdServer(serverShippingConfig.internationalFeeBdt, bdtToUsdRate);

    return res.json({
      success: true,
      stripeEnabled: isStripeEnabled(),
      stripeConfigured: isStripeConfiguredAndEnabled(),
      rules: {
        bangladeshPurchaseShippingBdt: serverShippingConfig.bangladeshFeeBdt,
        bangladeshRentalShippingBdt: rentalShippingFeeBdt,
        internationalShippingBdt: serverShippingConfig.internationalFeeBdt,
        internationalShippingUsd,
        bdtToUsdRate,
        rentalActivationCollectionRule,
        codAdvanceBdt,
        blockedCountries: serverShippingConfig.blockedCountries,
      },
      rentalPlans: RENTAL_SUBSCRIPTION_PLANS,
    });
  });

  // Stripe-Hosted Checkout Session Creation (rejected BEFORE any Stripe API call when STRIPE_ENABLED !== "true")
  app.post("/api/stripe/create-checkout-session", rateLimitMutation(20), async (req, res) => {
    // Enforce hard kill-switch immediately before any Stripe SDK initialization or API call
    if (!isStripeEnabled()) {
      return res.status(403).json({
        success: false,
        error: "Stripe Checkout is currently disabled.",
      });
    }

    const orderId = String(req.body?.orderId || "").trim();
    if (!orderId) {
      return res.status(400).json({ success: false, error: "orderId is required." });
    }

    const order = inMemoryOrders.find((o) => o.orderId === orderId);
    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "devsparksoft.com.bd")
      .split(",")[0]
      .trim();
    const origin = `${proto}://${host}`;

    const result = await createStripeCheckoutSessionForOrder({
      order,
      origin,
      auth: {
        accessToken: String(req.body?.orderAccessToken || req.headers["x-order-token"] || ""),
        email: String(req.body?.email || ""),
        phone: String(req.body?.phone || ""),
        isAdmin: isAuthorizedAdminRequest(req),
      },
      idempotencyKey: String(req.headers["idempotency-key"] || req.body?.idempotencyKey || ""),
      onOrderMutated: async (updatedOrder) => {
        persistLocalStore();
        recordAuditLog(
          "stripe_checkout_session_created",
          updatedOrder.customerEmail || updatedOrder.customerPhone || "customer",
          updatedOrder.orderId,
          {
            stripeSessionId: updatedOrder.stripeSessionId,
            expectedAmountMinor: updatedOrder.stripeExpectedAmountMinor,
            expectedCurrency: updatedOrder.stripeExpectedCurrency,
          },
          extractClientIp(req)
        );
      },
    });

    return res.status(result.httpStatus).json({
      success: result.success,
      ...(result.sessionId ? { sessionId: result.sessionId } : {}),
      ...(result.url ? { url: result.url } : {}),
      ...(result.error ? { error: result.error } : {}),
    });
  });

  const isOrderOwnedByCustomer = (
    order: any,
    identity: { userId?: string; email?: string }
  ): boolean => {
    if (!order) return false;
    const orderUid = String(order.customerUserId || order.customer_user_id || "").trim();
    if (identity.userId && orderUid && orderUid === identity.userId) return true;
    const orderEmail = String(order.customerEmail || order.email || "").trim().toLowerCase();
    const userEmail = String(identity.email || "").trim().toLowerCase();
    if (userEmail && orderEmail && orderEmail === userEmail) return true;
    return false;
  };

  const toSafeCustomerOrderSummary = (order: any) => {
    const linkedReqs = inMemoryPaymentRequests.filter((r) => r.orderId === order.orderId);
    const proofs = linkedReqs.flatMap((r) => (Array.isArray(r.paymentProofs) ? r.paymentProofs : []));
    return {
      orderId: order.orderId,
      invoiceNumber: order.invoiceNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus || "Pending",
      paymentMethod: order.paymentMethod,
      countryCode: order.countryCode,
      currency: order.currency || "BDT",
      carriers: order.carriers || [],
      productId: order.productId,
      productName: order.productName,
      items: order.items || [],
      subtotal: order.subtotal,
      shippingFee: order.shippingFee,
      totalAmount: order.totalAmount,
      paidAmount: order.paidAmount || 0,
      remainingBalanceAmount: order.remainingBalanceAmount ?? order.totalAmount,
      stripePaymentStatus: order.stripePaymentStatus,
      paymentProofs: proofs,
      createdAt: order.createdAt,
    };
  };

  // Authenticated Customer "My Orders" endpoint (strictly returns ONLY the signed-in customer's own orders)
  app.get("/api/my-orders", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const authUser = await verifySupabaseBearerUser(
      req.headers.authorization,
      AUTHORIZED_ADMIN_EMAILS
    );
    if (!authUser.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Sign in to view your orders.",
      });
    }

    const dbOrders = await fetchCustomerOrdersFromSupabase({
      userId: authUser.userId,
      email: authUser.email,
      limit: 50,
    });
    const seen = new Set(dbOrders.map((o: any) => o.orderId));
    const localOwned = inMemoryOrders.filter(
      (o) => !seen.has(o.orderId) && isOrderOwnedByCustomer(o, authUser)
    );
    const combined = [...localOwned, ...dbOrders].sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );

    return res.json({
      success: true,
      orders: combined.map(toSafeCustomerOrderSummary),
    });
  });

  // Customer-isolated short-lived signed URL for viewing ONLY their own uploaded payment proof
  app.get("/api/my-orders/:orderId/proofs/:proofId/signed-url", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const orderId = String(req.params.orderId || "").trim();
    const proofId = String(req.params.proofId || "").trim();
    const isAdminHeader = isAuthorizedAdminRequest(req);
    const authUser = await verifySupabaseBearerUser(
      req.headers.authorization,
      AUTHORIZED_ADMIN_EMAILS
    );
    if (!isAdminHeader && !authUser.authenticated) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    let order = inMemoryOrders.find((o) => o.orderId === orderId);
    if (!order && orderId) {
      order = await fetchOrderFromSupabase(orderId);
    }
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }

    const isStaff = isAdminHeader || authUser.isStaff;
    if (!isStaff && !isOrderOwnedByCustomer(order, authUser)) {
      return res.status(403).json({
        success: false,
        error: "You do not have permission to access payment proofs for another customer's order.",
      });
    }

    let proof: any = inMemoryPaymentProofs.find((p) => p.id === proofId);
    if (!proof) {
      const dbProof = await fetchPaymentProofByIdFromSupabase(proofId);
      if (dbProof) {
        proof = {
          id: dbProof.id,
          orderId: dbProof.order_id,
          paymentRequestId: dbProof.payment_request_id,
          storagePath: dbProof.storage_path,
          fileName: dbProof.file_name,
          mimeType: dbProof.mime_type,
          status: dbProof.status,
          storageBacked: true,
        };
      }
    }
    if (!proof || (proof.orderId && proof.orderId !== orderId)) {
      return res.status(404).json({ success: false, error: "Payment proof not found for this order." });
    }

    if (proof.storageBacked && proof.storagePath) {
      const signed = await createSignedPaymentProofUrl(proof.storagePath, 300);
      if (!signed.success || !signed.signedUrl) {
        return res.status(500).json({
          success: false,
          error: signed.error || "Could not generate signed URL for payment proof.",
        });
      }
      return res.json({
        success: true,
        proofId: proof.id,
        fileName: proof.fileName,
        mimeType: proof.mimeType,
        status: proof.status,
        signedUrl: signed.signedUrl,
        expiresIn: signed.expiresIn || 300,
      });
    }

    if (proof.localPreviewDataUrl) {
      return res.json({
        success: true,
        proofId: proof.id,
        fileName: proof.fileName,
        mimeType: proof.mimeType,
        status: proof.status,
        signedUrl: proof.localPreviewDataUrl,
        expiresIn: 300,
      });
    }

    return res.status(404).json({ success: false, error: "Payment proof file is unavailable." });
  });

  // Safe Order Status Lookup with owner/token/contact verification (blocks unauthorized order enumeration)
  app.get("/api/orders/:orderId/status", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const orderId = String(req.params.orderId || "").trim();
    let order = inMemoryOrders.find((o) => o.orderId === orderId);
    if (!order && orderId) {
      const fromSupabase = await fetchOrderFromSupabase(orderId);
      if (fromSupabase) {
        order = fromSupabase;
        if (!inMemoryOrders.some((o) => o.orderId === fromSupabase.orderId)) {
          inMemoryOrders.unshift(fromSupabase);
        }
      }
    }
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }

    // Verify caller authorization: staff/admin, authenticated order owner, orderAccessToken, or matching phone/email
    const isAdminHeader = isAuthorizedAdminRequest(req);
    const authUser = !isAdminHeader
      ? await verifySupabaseBearerUser(req.headers.authorization, AUTHORIZED_ADMIN_EMAILS)
      : { authenticated: true, isStaff: true, isAdmin: true, role: "admin" };

    const providedToken = String(req.query.token || "").trim();
    const providedPhoneDigits = String(req.query.phone || "").replace(/[^0-9]/g, "");
    const providedEmail = String(req.query.email || "").trim().toLowerCase();

    const orderPhoneDigits = String(order.customerPhone || order.phone || "").replace(/[^0-9]/g, "");
    const orderEmail = String(order.customerEmail || order.email || "").trim().toLowerCase();

    const tokenMatches = Boolean(
      providedToken && order.orderAccessToken && providedToken === String(order.orderAccessToken)
    );
    const phoneMatches = Boolean(
      providedPhoneDigits.length >= 8 &&
        orderPhoneDigits.length >= 8 &&
        orderPhoneDigits.slice(-8) === providedPhoneDigits.slice(-8)
    );
    const emailMatches = Boolean(providedEmail && orderEmail && providedEmail === orderEmail);
    const ownerMatches = authUser.authenticated && isOrderOwnedByCustomer(order, authUser);

    if (!isAdminHeader && !authUser.isStaff && !ownerMatches && !tokenMatches && !phoneMatches && !emailMatches) {
      return res.status(403).json({
        success: false,
        code: "ORDER_VERIFICATION_REQUIRED",
        error:
          "Please sign in or enter the mobile number / email used when placing this order to view its status.",
      });
    }

    return res.json({
      success: true,
      order: toSafeCustomerOrderSummary(order),
    });
  });

  // Centralized Pricing API (Single Source of Truth for Frontend, Cart, Checkout & Admin)
  app.get("/api/pricing", async (_req, res) => {
    await hydratePricingFromFirestore();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      pricing: serverPricingCatalog,
    });
  });

  app.put("/api/pricing/:productId", async (req, res) => {
    await hydratePricingFromFirestore();
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_AUTH_REQUIRED",
        error: "Admin sign-in required to update pricing.",
      });
    }

    const productId = String(req.params.productId || "").trim();
    if (!productId || productId.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(productId)) {
      return res.status(400).json({ success: false, error: "Invalid product ID." });
    }

    const numericPrice = Number(req.body?.price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0 || numericPrice > 5_000_000) {
      return res.status(400).json({ success: false, error: "Invalid price value." });
    }

    const roundedPrice = Math.round(numericPrice);
    const existing = serverPricingCatalog.products[productId];
    const nowIso = new Date().toISOString();

    serverPricingCatalog.products[productId] = existing
      ? {
          ...existing,
          price: roundedPrice,
          ...(req.body?.name ? { name: String(req.body.name).slice(0, 140) } : {}),
          ...(req.body?.description ? { description: String(req.body.description).slice(0, 600) } : {}),
          ...(typeof req.body?.active === "boolean" ? { active: req.body.active } : {}),
          ...(Number.isFinite(Number(req.body?.stock)) ? { stock: Math.max(0, Math.round(Number(req.body.stock))) } : {}),
        }
      : {
          id: productId,
          name: String(req.body?.name || productId).slice(0, 140),
          nameBn: String(req.body?.name || productId).slice(0, 140),
          category: productId.includes("rental") ? "rental" : "purchase",
          price: roundedPrice,
          billingType: productId.includes("rental") ? "one-time" : "purchase",
          codEligible: !productId.includes("rental"),
          globalDeliveryAvailable: !productId.includes("rental"),
          description: String(req.body?.description || "").slice(0, 600),
          descriptionBn: String(req.body?.description || "").slice(0, 600),
          image: "",
          stock: Math.max(0, Math.round(Number(req.body?.stock) || 10)),
          active: req.body?.active !== false,
        };

    serverPricingCatalog.version += 1;
    serverPricingCatalog.updatedAt = nowIso;

    if (productId === "starlink-standard-4x") {
      serverFbAdsConfig.productValue = roundedPrice;
    }

    // Automatically synchronize published & draft Knowledge Base with central pricing update
    knowledgeBasePublished = syncKnowledgeBaseWithPricingCatalog(
      {
        ...knowledgeBasePublished,
        version: (knowledgeBasePublished.version || 1) + 1,
        updatedAt: nowIso,
        publishedAt: nowIso,
      },
      serverPricingCatalog.products
    );
    knowledgeBaseDraft = syncKnowledgeBaseWithPricingCatalog(
      {
        ...knowledgeBaseDraft,
        updatedAt: nowIso,
      },
      serverPricingCatalog.products
    );

    persistLocalStore();

    const activeDb = await getActiveFirestoreDb();
    if (activeDb && legacyFirestoreSdk?.firestoreMod) {
      try {
        const { setDoc, doc } = legacyFirestoreSdk.firestoreMod;
        await setDoc(
          doc(activeDb, "products", productId),
          {
            price: roundedPrice,
            name: serverPricingCatalog.products[productId].name,
            updatedAt: nowIso,
          },
          { merge: true }
        );
      } catch (dbErr: any) {
        if (isFirestoreUnavailableError(dbErr)) {
          disableFirestoreGracefully(dbErr?.message || "pricing sync failed");
        }
      }
    }

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      success: true,
      product: serverPricingCatalog.products[productId],
      pricing: serverPricingCatalog,
    });
  });

  // Global Exchange Rates API (6h live cache; explicit 503 when upstream fails and no live cache exists)
  app.get("/api/exchange-rates", async (_req, res) => {
    const rates = await getLiveExchangeRates();
    if (!rates.ok) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({
        success: false,
        code: rates.code,
        error: rates.error,
      });
    }
    res.setHeader("Cache-Control", rates.stale ? "no-store" : "public, max-age=1800");
    return res.json({
      success: true,
      base: rates.base,
      rates: rates.rates,
      source: rates.source,
      ...(rates.stale ? { stale: true } : {}),
      updatedAt: rates.updatedAt,
    });
  });

  // Global Shipping Configuration & Country Rules API
  app.get("/api/shipping/config", (_req, res) => {
    const blocked = new Set(serverShippingConfig.blockedCountries);
    const countries = SHIPPING_COUNTRIES.map((c) => ({
      ...c,
      shippingFeeBdt: c.code === "BD" ? serverShippingConfig.bangladeshFeeBdt : serverShippingConfig.internationalFeeBdt,
      carrierAvailable: c.carrierAvailable && !blocked.has(c.code),
    }));
    res.json({
      success: true,
      config: serverShippingConfig,
      countries,
    });
  });

  app.put("/api/shipping/config", rateLimitMutation(30), (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({
        success: false,
        code: "ADMIN_AUTH_REQUIRED",
        error: "Admin sign-in required.",
      });
    }
    const { internationalFeeBdt, blockedCountries } = req.body || {};
    if (internationalFeeBdt !== undefined) {
      const fee = Number(internationalFeeBdt);
      if (!Number.isFinite(fee) || fee < 0 || fee > 100_000) {
        return res.status(400).json({ success: false, error: "Invalid international shipping fee." });
      }
      serverShippingConfig.internationalFeeBdt = Math.round(fee);
    }
    if (Array.isArray(blockedCountries)) {
      serverShippingConfig.blockedCountries = blockedCountries
        .map((c: unknown) => normalizeCountryCode(String(c)))
        .filter((c: string) => c !== "BD");
    }
    serverShippingConfig.updatedAt = new Date().toISOString();
    const actorEmail = String((req as any).__verifiedAdmin?.email || ADMIN_NOTIFICATION_EMAIL);
    recordAuditLog(
      "shipping_config_updated",
      actorEmail,
      "shipping_config",
      serverShippingConfig,
      extractClientIp(req)
    );
    return res.json({ success: true, config: serverShippingConfig });
  });

  // Delivery Inquiry Endpoint for Destinations Without Standard DHL/FedEx Support
  app.post("/api/shipping/inquiry", rateLimitMutation(20), async (req, res) => {
    try {
      const {
        fullName = "",
        email = "",
        phone = "",
        countryCode = "",
        city = "",
        productId = "starlink-standard-4x",
        notes = "",
      } = req.body || {};
      if (!String(fullName).trim() || !String(phone).trim() || !String(countryCode).trim()) {
        return res.status(400).json({
          success: false,
          error: "Full name, phone/WhatsApp, and destination country are required.",
        });
      }
      const normalizedCountry = normalizeCountryCode(countryCode);
      const inquiryId = `DLV-${Math.floor(100000 + Math.random() * 900000)}`;
      const record = {
        inquiryId,
        type: "delivery_inquiry",
        fullName: String(fullName).trim().slice(0, 120),
        email: String(email).trim().slice(0, 140),
        phone: String(phone).trim().slice(0, 40),
        countryCode: normalizedCountry,
        countryName: getCountryConfig(normalizedCountry).name,
        city: String(city).trim().slice(0, 100),
        productId: String(productId).trim().slice(0, 80),
        notes: String(notes).trim().slice(0, 1000),
        status: "Pending Logistics Review",
        createdAt: new Date().toISOString(),
      };
      inMemoryInquiries.unshift(record);
      recordAuditLog("delivery_inquiry_submitted", record.email || record.phone, inquiryId, {
        countryCode: normalizedCountry,
        productId: record.productId,
      }, extractClientIp(req));

      // Strict Notification Rule: Only (1) requested password reset and (2) new reseller order submitted send outbound emails.
      return res.json({
        success: true,
        inquiryId,
        inquiry: record,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Inquiry submission failed." });
    }
  });

  // Authoritative Server-Side Order Total & Country-Based Shipping Calculator
  app.post("/api/pricing/calculate", async (req, res) => {
    await hydratePricingFromFirestore();
    const {
      productId,
      productName,
      quantity = 1,
      items,
      countryCode,
      district = "Dhaka",
      currency = "BDT",
    } = req.body || {};

    const resolvedCountry = countryCode
      ? normalizeCountryCode(countryCode)
      : normalizeCountryCode(
          String(district || "").toLowerCase().includes("international") ||
            String(district || "").toLowerCase().includes("worldwide")
            ? "US"
            : "BD"
        );

    const blockedSet = new Set(serverShippingConfig.blockedCountries);
    const carrierAvailable = isCarrierSupported(resolvedCountry) && !blockedSet.has(resolvedCountry);
    const carriers = carrierAvailable ? getCarriersForCountry(resolvedCountry) : [];

    let subtotal = 0;
    let isRental = false;
    let lineItems: Array<{ productId: string; name: string; unitPrice: number; quantity: number; lineTotal: number }> = [];

    if (Array.isArray(items) && items.length > 0) {
      for (const rawItem of items.slice(0, 20)) {
        const qty = Math.min(20, Math.max(1, Math.floor(Number(rawItem?.quantity) || 1)));
        const prod = resolveAuthoritativeProduct(rawItem?.productId, rawItem?.name);
        if (prod.category === "rental") isRental = true;
        const lineTotal = prod.price * qty;
        subtotal += lineTotal;
        lineItems.push({
          productId: prod.id,
          name: prod.name,
          unitPrice: prod.price,
          quantity: qty,
          lineTotal,
        });
      }
    } else {
      const qty = Math.min(50, Math.max(1, Math.floor(Number(quantity) || 1)));
      const product = resolveAuthoritativeProduct(productId, productName);
      isRental = product.category === "rental";
      subtotal = product.price * qty;
      lineItems.push({
        productId: product.id,
        name: product.name,
        unitPrice: product.price,
        quantity: qty,
        lineTotal: subtotal,
      });
    }

    const shippingFee = calculateShipping(resolvedCountry, serverShippingConfig.internationalFeeBdt);
    const codAvailable = isCODAvailable(resolvedCountry, isRental);
    const totalAmount = subtotal + shippingFee;
    const ratesSnap = await getLiveExchangeRates();
    const targetCurrency = normalizeCurrencyCode(currency);
    const converted = convertFromBdt(totalAmount, targetCurrency, ratesSnap.rates);

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      success: true,
      productId: lineItems[0]?.productId || "starlink-standard-4x",
      productName: lineItems[0]?.name || "Starlink Standard Kit 4X (Purchase)",
      unitPrice: lineItems[0]?.unitPrice ?? 41500,
      quantity: lineItems.reduce((s, l) => s + l.quantity, 0),
      items: lineItems,
      countryCode: resolvedCountry,
      countryName: getCountryConfig(resolvedCountry).name,
      carrierAvailable,
      inquiryRequired: !carrierAvailable,
      carriers,
      subtotal,
      shippingFee,
      deliveryFee: shippingFee,
      discount: 0,
      totalAmount,
      currency: "BDT",
      displayCurrency: targetCurrency,
      estimatedConvertedTotal: converted.amount,
      exchangeRate: converted.rate,
      isConvertedEstimate: converted.isEstimate,
      codAvailable,
      paymentPolicy: codAvailable
        ? "COD or Prepaid Available"
        : isRental
        ? "Bangla QR Prepaid Only"
        : "Advance Payment Only (COD Not Available)",
      globalDeliveryAvailable: true,
      monthlySubscriptionSeparate: true,
      pricingVersion: serverPricingCatalog.version,
    });
  });

  // 24-Month DSLink Replacement Warranty APIs (Purchase & Rental Kits)
  app.post("/api/warranty/register", rateLimitMutation(25), async (req, res) => {
    const {
      kitSerial = "",
      orderId = "",
      kitType = "purchase",
      kitModel = "Starlink Standard Kit 4X",
      customerName = "",
      customerEmail = "",
      customerPhone = "",
      purchaseDate = new Date().toISOString().slice(0, 10),
      activeRentalAgreement = false,
    } = req.body || {};

    const cleanSerial = String(kitSerial).trim().toUpperCase();
    if (cleanSerial.length < 5 || cleanSerial.length > 60 || !/^[A-Z0-9_-]+$/.test(cleanSerial)) {
      return res.status(400).json({
        success: false,
        error: "Valid KIT serial number is required (alphanumeric, e.g., KIT00123456).",
      });
    }
    if (!String(customerName).trim() || !String(customerPhone).trim()) {
      return res.status(400).json({ success: false, error: "Customer name and phone are required." });
    }
    const normalizedType = kitType === "rental" ? "rental" : "purchase";
    if (normalizedType === "rental" && !activeRentalAgreement) {
      return res.status(400).json({
        success: false,
        error: "An active DSLink rental agreement is required to register a Rental Kit warranty.",
      });
    }

    const startDate = new Date(purchaseDate);
    const validStart = Number.isNaN(startDate.getTime()) ? new Date() : startDate;
    const expires = new Date(validStart);
    expires.setMonth(expires.getMonth() + 24);

    const record = {
      id: `WRN-${Math.floor(100000 + Math.random() * 900000)}`,
      kitSerial: cleanSerial,
      orderId: String(orderId).trim().slice(0, 40) || "DIRECT",
      kitType: normalizedType as "purchase" | "rental",
      kitModel: String(kitModel).trim().slice(0, 120),
      customerName: String(customerName).trim().slice(0, 120),
      customerEmail: String(customerEmail).trim().slice(0, 140),
      customerPhone: String(customerPhone).trim().slice(0, 40),
      purchaseDate: validStart.toISOString().slice(0, 10),
      expiresAt: expires.toISOString().slice(0, 10),
      activeRentalAgreement: normalizedType === "rental" ? Boolean(activeRentalAgreement) : true,
      status: expires.getTime() >= Date.now() ? ("Active" as const) : ("Expired" as const),
      createdAt: new Date().toISOString(),
    };

    const existingIdx = warrantyRegistrations.findIndex((w) => w.kitSerial === cleanSerial);
    if (existingIdx >= 0) {
      warrantyRegistrations[existingIdx] = record;
    } else {
      warrantyRegistrations.unshift(record);
    }

    recordAuditLog("warranty_registered", record.customerEmail || record.customerPhone, cleanSerial, {
      kitType: normalizedType,
      orderId: record.orderId,
    }, extractClientIp(req));

    return res.json({ success: true, registration: record });
  });

  app.get("/api/warranty/verify/:serial", (req, res) => {
    const cleanSerial = String(req.params.serial || "").trim().toUpperCase();
    const reg = warrantyRegistrations.find((w) => w.kitSerial === cleanSerial);
    if (!reg) {
      return res.status(404).json({
        success: false,
        found: false,
        error: "KIT serial number not found in DSLink warranty registry. Please register your kit first.",
      });
    }
    const expiresMs = new Date(reg.expiresAt).getTime();
    const daysRemaining = Math.max(0, Math.ceil((expiresMs - Date.now()) / (24 * 60 * 60 * 1000)));
    const eligible = reg.status === "Active" && daysRemaining > 0 && (reg.kitType === "purchase" || reg.activeRentalAgreement);
    return res.json({
      success: true,
      found: true,
      eligible,
      daysRemaining,
      warrantyTermMonths: 24,
      providerNotice:
        "24-Month DSLink Replacement Warranty (DEV SPARK SOFT LIMITED) — separate from official SpaceX/Starlink manufacturer warranty.",
      registration: reg,
    });
  });

  app.post("/api/warranty/claims", rateLimitMutation(15), async (req, res) => {
    const {
      kitSerial = "",
      orderId = "",
      kitType = "purchase",
      kitModel = "Starlink Standard Kit 4X",
      customerName = "",
      customerEmail = "",
      customerPhone = "",
      issueCategory = "Hardware Failure",
      diagnostics = "",
      evidenceFiles = [],
    } = req.body || {};

    const cleanSerial = String(kitSerial).trim().toUpperCase();
    if (cleanSerial.length < 5) {
      return res.status(400).json({ success: false, error: "Valid KIT serial number is required." });
    }
    if (!String(customerName).trim() || !String(customerPhone).trim() || !String(diagnostics).trim()) {
      return res.status(400).json({
        success: false,
        error: "Customer name, phone/WhatsApp, and diagnostic details are required.",
      });
    }
    const evidenceCheck = validateEvidenceList(evidenceFiles);
    if (!evidenceCheck.valid) {
      return res.status(400).json({ success: false, error: evidenceCheck.error });
    }

    const claim = {
      id: `WCL-${Math.floor(100000 + Math.random() * 900000)}`,
      kitSerial: cleanSerial,
      orderId: String(orderId).trim().slice(0, 40),
      kitType: (kitType === "rental" ? "rental" : "purchase") as "purchase" | "rental",
      kitModel: String(kitModel).trim().slice(0, 120),
      customerName: String(customerName).trim().slice(0, 120),
      customerEmail: String(customerEmail).trim().slice(0, 140),
      customerPhone: String(customerPhone).trim().slice(0, 40),
      issueCategory: String(issueCategory).trim().slice(0, 100),
      diagnostics: String(diagnostics).trim().slice(0, 2000),
      evidenceFiles: evidenceCheck.files,
      status: "Submitted" as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    warrantyClaims.unshift(claim);
    recordAuditLog("warranty_claim_submitted", claim.customerEmail || claim.customerPhone, claim.id, {
      kitSerial: claim.kitSerial,
      kitType: claim.kitType,
      evidenceCount: claim.evidenceFiles.length,
    }, extractClientIp(req));

    return res.json({ success: true, claim });
  });

  app.get("/api/warranty/claims", (req, res) => {
    const serial = String(req.query.serial || "").trim().toUpperCase();
    const email = String(req.query.email || "").trim().toLowerCase();
    const orderId = String(req.query.orderId || "").trim().toUpperCase();

    if (isAuthorizedAdminRequest(req) && !serial && !email && !orderId) {
      return res.json({ success: true, claims: warrantyClaims, registrations: warrantyRegistrations });
    }

    const filtered = warrantyClaims.filter((c) => {
      if (serial && c.kitSerial === serial) return true;
      if (email && c.customerEmail.toLowerCase() === email) return true;
      if (orderId && c.orderId.toUpperCase() === orderId) return true;
      return !serial && !email && !orderId;
    });
    return res.json({ success: true, claims: filtered });
  });

  app.put("/api/warranty/claims/:id", rateLimitMutation(30), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const claim = warrantyClaims.find((c) => c.id === req.params.id);
    if (!claim) return res.status(404).json({ success: false, error: "Warranty claim not found." });

    const { status, replacementTrackingNumber, replacementCourier, adminNotes } = req.body || {};
    const validStatuses = ["Submitted", "Under Review", "Approved", "Replacement Dispatched", "Rejected"];
    if (status && validStatuses.includes(status)) claim.status = status;
    if (replacementTrackingNumber !== undefined) claim.replacementTrackingNumber = String(replacementTrackingNumber).slice(0, 80);
    if (replacementCourier !== undefined) claim.replacementCourier = String(replacementCourier).slice(0, 60);
    if (adminNotes !== undefined) claim.adminNotes = String(adminNotes).slice(0, 600);
    claim.updatedAt = new Date().toISOString();

    recordAuditLog("warranty_claim_updated", String(req.headers["x-admin-email"] || "admin"), claim.id, {
      status: claim.status,
      replacementTrackingNumber: claim.replacementTrackingNumber,
    }, extractClientIp(req));

    return res.json({ success: true, claim });
  });

  // Roaming Packages & 90-Day Roaming Money-Back Guarantee APIs (Purchased Kits + Eligible Roaming Only; Rental Excluded)
  app.get("/api/roaming/packages", (_req, res) => {
    res.json({ success: true, packages: serverRoamingPackages.filter((p) => p.active) });
  });

  // Older Kit ID Verification Request for Roam Unlimited (never prematurely marks a kit as eligible)
  app.post("/api/roam-unlimited/kit-eligibility", rateLimitMutation(30), (req, res) => {
    const rawKitId = String(req.body?.kitId || "").trim();
    const productName = String(req.body?.productName || "Starlink Kit").trim().slice(0, 120);
    if (!rawKitId || rawKitId.length < 4 || rawKitId.length > 64) {
      return res.status(400).json({
        success: false,
        eligible: null,
        status: "invalid_kit_id",
        error: "Please provide a valid Kit ID.",
        errorBn: "অনুগ্রহ করে সঠিক Kit ID লিখুন।",
      });
    }
    const referenceId = `DSL-KIT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    recordAuditLog(
      "roam_unlimited_kit_eligibility_requested",
      "customer",
      referenceId,
      { kitId: rawKitId, productName },
      extractClientIp(req)
    );
    return res.json({
      success: true,
      eligible: null,
      status: "pending_verification",
      referenceId,
      kitId: rawKitId,
      messageEn:
        "Verification required: older kit eligibility for Roam Unlimited must be confirmed by DSLink Support using your Kit ID.",
      messageBn:
        "যাচাই প্রয়োজন: পুরোনো কিটের Roam Unlimited যোগ্যতা DSLink সাপোর্ট টিম আপনার Kit ID যাচাই করে নিশ্চিত করবে।",
      supportWhatsApp: "+880 1326-370218",
    });
  });

  app.put("/api/roaming/packages", rateLimitMutation(30), (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const { packages } = req.body || {};
    if (!Array.isArray(packages)) {
      return res.status(400).json({ success: false, error: "Packages array required." });
    }
    serverRoamingPackages = packages.slice(0, 20).map((p: any) => ({
      id: String(p.id || `roam-${Date.now()}`).slice(0, 60),
      name: String(p.name || "Roaming Package").slice(0, 120),
      tier: String(p.tier || "Roaming").slice(0, 60),
      monthlyPriceBdt: Math.max(0, Math.round(Number(p.monthlyPriceBdt) || 0)),
      dataCap: String(p.dataCap || "").slice(0, 120),
      coverage: String(p.coverage || "").slice(0, 200),
      eligibleFor90DayGuarantee: Boolean(p.eligibleFor90DayGuarantee),
      active: p.active !== false,
      description: String(p.description || "").slice(0, 500),
    }));
    recordAuditLog("roaming_packages_updated", String(req.headers["x-admin-email"] || "admin"), "roaming_packages", {
      count: serverRoamingPackages.length,
    }, extractClientIp(req));
    return res.json({ success: true, packages: serverRoamingPackages });
  });

  const evaluate90DayRoamingEligibility = (params: {
    kitType?: string;
    roamingPackageId?: string;
    activationDate?: string;
  }) => {
    const normalizedType = params.kitType === "rental" ? "rental" : "purchase";
    if (normalizedType === "rental") {
      return {
        eligible: false,
        daysSinceActivation: 0,
        reason: "Rental Kits are NOT eligible for the 90-Day Roaming Money-Back Guarantee.",
      };
    }
    const pkg = serverRoamingPackages.find((p) => p.id === params.roamingPackageId && p.eligibleFor90DayGuarantee);
    if (!pkg) {
      return {
        eligible: false,
        daysSinceActivation: 0,
        reason: "A qualifying DSLink Roaming Package is required for the 90-Day Roaming Money-Back Guarantee.",
      };
    }
    const act = new Date(String(params.activationDate || ""));
    if (Number.isNaN(act.getTime())) {
      return {
        eligible: false,
        daysSinceActivation: 0,
        reason: "Please provide a valid roaming activation date.",
      };
    }
    const days = Math.floor((Date.now() - act.getTime()) / (24 * 60 * 60 * 1000));
    if (days < 0) {
      return { eligible: false, daysSinceActivation: days, reason: "Activation date cannot be in the future." };
    }
    if (days > 90) {
      return {
        eligible: false,
        daysSinceActivation: days,
        reason: `The 90-day guarantee window has elapsed (${days} days since activation).`,
      };
    }
    return {
      eligible: true,
      daysSinceActivation: days,
      daysRemaining: 90 - days,
      roamingPackage: pkg,
      reason: `Eligible (${days} of 90 days elapsed; ${90 - days} days remaining in guarantee window).`,
    };
  };

  app.post("/api/refunds/check-eligibility", (req, res) => {
    const result = evaluate90DayRoamingEligibility(req.body || {});
    return res.json({ success: true, ...result });
  });

  app.post("/api/refunds/claims", rateLimitMutation(15), async (req, res) => {
    const {
      orderId = "",
      kitSerial = "",
      kitType = "purchase",
      roamingPackageId = "",
      activationDate = "",
      countryCode = "MM",
      restrictionReport = "",
      customerName = "",
      customerEmail = "",
      customerPhone = "",
      evidenceFiles = [],
    } = req.body || {};

    const eligibility = evaluate90DayRoamingEligibility({ kitType, roamingPackageId, activationDate });
    if (!eligibility.eligible) {
      return res.status(400).json({
        success: false,
        eligible: false,
        error: eligibility.reason,
      });
    }
    if (!String(orderId).trim() || !String(customerName).trim() || !String(customerPhone).trim() || !String(restrictionReport).trim()) {
      return res.status(400).json({
        success: false,
        error: "Order ID, customer details, and country restriction report are required.",
      });
    }
    const evidenceCheck = validateEvidenceList(evidenceFiles);
    if (!evidenceCheck.valid) {
      return res.status(400).json({ success: false, error: evidenceCheck.error });
    }

    const claim = {
      id: `RFD-${Math.floor(100000 + Math.random() * 900000)}`,
      orderId: String(orderId).trim().slice(0, 40),
      kitSerial: String(kitSerial).trim().toUpperCase().slice(0, 60),
      kitType: "purchase" as const,
      roamingPackageId: String(roamingPackageId).trim(),
      activationDate: String(activationDate).trim(),
      daysSinceActivation: eligibility.daysSinceActivation,
      countryCode: normalizeCountryCode(countryCode),
      restrictionReport: String(restrictionReport).trim().slice(0, 2000),
      customerName: String(customerName).trim().slice(0, 120),
      customerEmail: String(customerEmail).trim().slice(0, 140),
      customerPhone: String(customerPhone).trim().slice(0, 40),
      evidenceFiles: evidenceCheck.files,
      status: "Submitted" as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    refundClaims.unshift(claim);
    recordAuditLog("roaming_refund_claim_submitted", claim.customerEmail || claim.customerPhone, claim.id, {
      orderId: claim.orderId,
      roamingPackageId: claim.roamingPackageId,
      countryCode: claim.countryCode,
      daysSinceActivation: claim.daysSinceActivation,
    }, extractClientIp(req));

    return res.json({ success: true, claim });
  });

  app.get("/api/refunds/claims", (req, res) => {
    const orderId = String(req.query.orderId || "").trim().toUpperCase();
    const email = String(req.query.email || "").trim().toLowerCase();
    if (isAuthorizedAdminRequest(req) && !orderId && !email) {
      return res.json({ success: true, claims: refundClaims });
    }
    const filtered = refundClaims.filter((c) => {
      if (orderId && c.orderId.toUpperCase() === orderId) return true;
      if (email && c.customerEmail.toLowerCase() === email) return true;
      return !orderId && !email;
    });
    return res.json({ success: true, claims: filtered });
  });

  app.put("/api/refunds/claims/:id", rateLimitMutation(30), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const claim = refundClaims.find((c) => c.id === req.params.id);
    if (!claim) return res.status(404).json({ success: false, error: "Refund claim not found." });
    const { status, adminNotes } = req.body || {};
    const validStatuses = ["Submitted", "Under Review", "Approved", "Refund Processed", "Rejected"];
    if (status && validStatuses.includes(status)) claim.status = status;
    if (adminNotes !== undefined) claim.adminNotes = String(adminNotes).slice(0, 600);
    claim.updatedAt = new Date().toISOString();

    recordAuditLog("roaming_refund_claim_updated", String(req.headers["x-admin-email"] || "admin"), claim.id, {
      status: claim.status,
    }, extractClientIp(req));

    return res.json({ success: true, claim });
  });

  // Admin Announcements, Audit Logs, Overview & Backup Export (RBAC Protected)
  app.get("/api/announcements", (_req, res) => {
    res.json({ success: true, announcements: serverAnnouncements.filter((a) => a.active) });
  });

  app.put("/api/admin/announcements", rateLimitMutation(30), (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const { announcements } = req.body || {};
    if (!Array.isArray(announcements)) {
      return res.status(400).json({ success: false, error: "Announcements array required." });
    }
    serverAnnouncements = announcements.slice(0, 10).map((a: any) => ({
      id: String(a.id || `ann-${Date.now()}`),
      title: String(a.title || "").slice(0, 160),
      message: String(a.message || "").slice(0, 500),
      active: Boolean(a.active),
      updatedAt: new Date().toISOString(),
    }));
    recordAuditLog("announcements_updated", String(req.headers["x-admin-email"] || "admin"), "announcements", {
      count: serverAnnouncements.length,
    }, extractClientIp(req));
    return res.json({ success: true, announcements: serverAnnouncements });
  });

  app.get("/api/admin/audit-logs", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    res.json({ success: true, logs: serverAuditLogs.slice(0, 200) });
  });

  app.get("/api/admin/overview", async (req, res) => {
    const strictCheck = await verifyStrictAdminCaller(req);
    if (!strictCheck.authorized) {
      return res.status(403).json({
        success: false,
        error: strictCheck.error || "Admin authorization required.",
      });
    }
    const supabaseOrders = await fetchOrdersFromSupabase(200);
    const seenOrderIds = new Set(supabaseOrders.map((o: any) => o.orderId || o.id));
    const mergedOrders = [
      ...inMemoryOrders.filter((o) => !seenOrderIds.has(o.orderId)),
      ...supabaseOrders,
    ];
    res.json({
      success: true,
      supabaseConfigured: isSupabaseServerConfigured(),
      counts: {
        orders: mergedOrders.length,
        inquiries: inMemoryInquiries.length,
        warrantyRegistrations: warrantyRegistrations.length,
        warrantyClaims: warrantyClaims.length,
        refundClaims: refundClaims.length,
        roamingPackages: serverRoamingPackages.length,
        products: Object.keys(serverPricingCatalog.products).length,
        auditLogs: serverAuditLogs.length,
      },
      shippingConfig: serverShippingConfig,
      announcements: serverAnnouncements,
      roamingPackages: serverRoamingPackages,
      warrantyRegistrations: warrantyRegistrations.slice(0, 100),
      warrantyClaims: warrantyClaims.slice(0, 100),
      refundClaims: refundClaims.slice(0, 100),
      inquiries: inMemoryInquiries.slice(0, 100),
      orders: mergedOrders.slice(0, 200),
      subscribers: subscriberBillingStore.subscribers.slice(0, 300),
      invoices: subscriberBillingStore.invoices.slice(0, 300),
      auditLogs: serverAuditLogs.slice(0, 100),
    });
  });

  // ============================================================================
  // PRIVATE ADMIN AUTH (SUPABASE AUTH + PASSWORD-VERIFIED SESSION FALLBACK)
  // ============================================================================
  app.get("/api/admin/auth/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const supabaseConfigured = isSupabaseServerConfigured();
    const hasLocalPassword = hasLocalAdminPasswordConfigured();
    return res.json({
      success: true,
      supabaseConfigured,
      needsInitialSetup: !supabaseConfigured && !hasLocalPassword,
      passwordFallbackEnabled: hasLocalPassword,
      authMode: hasLocalPassword && !supabaseConfigured ? "server_password" : supabaseConfigured ? "hybrid" : "server_password",
    });
  });

  app.post("/api/admin/setup", rateLimitMutation(10), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    if (isSupabaseServerConfigured()) {
      return res.status(403).json({
        success: false,
        error: "Supabase Auth is active on this server. Sign in with your authorized Supabase admin account.",
      });
    }
    if (hasLocalAdminPasswordConfigured()) {
      return res.status(403).json({
        success: false,
        error: "Initial admin setup is already completed and locked.",
      });
    }
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid admin email address.",
      });
    }
    if (!password || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        error: "Admin password must be at least 8 characters.",
      });
    }
    const { salt, hash } = hashAdminPanelPassword(password);
    adminPanelPasswordRecord = {
      email,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    persistLocalStore();
    const session = issueAdminSessionToken(email, "superadmin", "owner-setup");
    setAdminHttpOnlySessionCookie(req, res, session.token);
    recordAuditLog("admin_initial_setup_completed", email, "admin_auth", {}, extractClientIp(req));
    return res.status(201).json({
      success: true,
      accessToken: session.token,
      expiresAt: session.expiresAt,
      authMethod: "admin_session",
      user: {
        id: "owner-setup",
        email,
        fullName: email,
        role: "superadmin",
      },
    });
  });

  app.post("/api/admin/login", rateLimitMutation(15), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const identifier = String(req.body?.username || req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: "Username/email and password are required.",
      });
    }

    // 1. Verify server-configured admin credentials (env username/password or salted scrypt hash record)
    const envUsername = getConfiguredEnvAdminUsername();
    const envPassword = getConfiguredEnvAdminPassword();
    let authenticated = false;
    let role = "admin";
    const envUserAllowed =
      (envUsername && timingSafeStringEqual(identifier, envUsername)) ||
      AUTHORIZED_ADMIN_EMAILS.has(identifier);

    if (envPassword && envUserAllowed && timingSafeStringEqual(password, envPassword)) {
      authenticated = true;
      role = "superadmin";
    } else if (
      adminPanelPasswordRecord &&
      timingSafeStringEqual(identifier, adminPanelPasswordRecord.email) &&
      verifyAdminPanelPasswordHash(password, adminPanelPasswordRecord.salt, adminPanelPasswordRecord.hash)
    ) {
      authenticated = true;
      role = "superadmin";
    }

    if (authenticated) {
      const session = issueAdminSessionToken(identifier, role, "local-admin");
      setAdminHttpOnlySessionCookie(req, res, session.token);
      recordAuditLog("admin_login_success", identifier, "admin_auth", { method: "server_password" }, extractClientIp(req));
      return res.json({
        success: true,
        accessToken: session.token,
        expiresAt: session.expiresAt,
        authMethod: "admin_session",
        user: {
          id: "local-admin",
          email: identifier,
          fullName: identifier,
          role,
        },
      });
    }

    // 2. Supabase Auth email sign-in for authorized staff/admin email accounts
    const pubClient = getSupabasePublicServerClient();
    const adminClient = getSupabaseAdminClient();
    if (identifier.includes("@") && pubClient && adminClient) {
      try {
        const { data, error } = await pubClient.auth.signInWithPassword({ email: identifier, password });
        if (error || !data?.session?.access_token || !data?.user?.id) {
          return res.status(401).json({
            success: false,
            error: "Invalid admin username/email or password.",
          });
        }
        const userId = data.user.id;
        const { data: profile } = await adminClient
          .from("staff_profiles")
          .select("role, status, full_name")
          .eq("user_id", userId)
          .maybeSingle();

        const isAdminRole =
          (profile &&
            profile.status === "active" &&
            (profile.role === "admin" || profile.role === "superadmin")) ||
          AUTHORIZED_ADMIN_EMAILS.has(identifier);

        if (!isAdminRole) {
          return res.status(403).json({
            success: false,
            error: "Access denied. This account does not have admin privileges.",
          });
        }

        const expMs = data.session.expires_at ? data.session.expires_at * 1000 : Date.now() + ADMIN_SESSION_TTL_MS;
        return res.json({
          success: true,
          accessToken: data.session.access_token,
          expiresAt: expMs,
          authMethod: "supabase_jwt",
          user: {
            id: userId,
            email: identifier,
            fullName: profile?.full_name || data.user.user_metadata?.full_name || identifier,
            role: profile?.role || "admin",
          },
        });
      } catch (err: any) {
        return res.status(500).json({
          success: false,
          error: err?.message || "Admin sign-in failed.",
        });
      }
    }

    return res.status(401).json({
      success: false,
      error: "Invalid admin username/email or password.",
    });
  });

  app.post("/api/admin/logout", (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const authHeader = String(req.headers.authorization || "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      revokeAdminSessionToken(authHeader.slice(7).trim());
    }
    const cookies = parseRequestCookies(req.headers.cookie);
    const cookieToken = String(cookies[ADMIN_SESSION_COOKIE_NAME] || "").trim();
    if (cookieToken) {
      revokeAdminSessionToken(cookieToken);
    }
    clearAdminHttpOnlySessionCookie(req, res);
    return res.json({ success: true });
  });

  // Resend API Magic-Link Sign-In (only authorized admin emails, e.g. taksidwalid150@gmail.com)
  app.post("/api/admin/magic-link/request", rateLimitMutation(10), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const email = String(req.body?.email || "").trim().toLowerCase();
    const requestedNext = sanitizeAdminRedirectPath(req.body?.next || "/hugli");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid administrator email address.",
      });
    }

    if (!AUTHORIZED_ADMIN_EMAILS.has(email)) {
      recordAuditLog("admin_magic_link_denied", email, "admin_auth", { reason: "unauthorized_email" }, extractClientIp(req));
      return res.status(403).json({
        success: false,
        code: "ADMIN_EMAIL_NOT_AUTHORIZED",
        error: "This email is not authorized for administrator access.",
      });
    }

    if (!String(process.env.RESEND_API_KEY || "").trim()) {
      return res.status(503).json({
        success: false,
        code: "RESEND_NOT_CONFIGURED",
        error: "Resend API key (RESEND_API_KEY) is not configured on the server yet.",
      });
    }

    const origin = resolveTrustedAdminAppOrigin(req);
    const magicUrl = createAdminMagicLoginUrl(requestedNext, {
      email,
      ttlMs: 30 * 60 * 1000,
      purpose: "login",
      origin,
    });

    try {
      const sendRes: any = await sendResendEmailSafe({
        to: email,
        subject: "DSLink Admin Login Link — /hugli (Expires in 30 min)",
        html: buildAdminNotificationHtml({
          badge: "DSLINK ADMIN · ONE-TIME LOGIN LINK",
          heading: "Sign In to DSLink Admin Panel (/hugli)",
          summary:
            "Click the button below to automatically sign in to your DSLink Admin Panel. This link is single-use and expires in 30 minutes.",
          rows: [
            { label: "Authorized Email", value: email, highlight: true },
            { label: "Destination", value: requestedNext },
            { label: "Expires In", value: "30 minutes (single-use)" },
          ],
          adminAuthUrl: magicUrl,
          adminAuthButtonLabel: "Auto-Login to Admin Panel (/hugli)",
        }),
        text: `Sign in to DSLink Admin Panel (${requestedNext}):\n${magicUrl}\n\nThis link is single-use and expires in 30 minutes.`,
      });
      if (sendRes?.error) {
        return res.status(502).json({
          success: false,
          error: `Resend email failed: ${String(sendRes.error?.message || sendRes.error)}`,
        });
      }
      recordAuditLog("admin_magic_link_sent", email, "admin_auth", { nextPath: requestedNext }, extractClientIp(req));
      return res.json({
        success: true,
        message: "Authentication link sent via Resend API. Open your email and click the link to auto-login.",
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to send authentication email.",
      });
    }
  });

  app.post("/api/admin/magic-link/verify", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const rawToken = String(req.body?.token || "").trim();
    if (
      !rawToken ||
      (!rawToken.startsWith("dsmag_") && !rawToken.startsWith("dsmag2.")) ||
      rawToken.length < 20
    ) {
      return res.status(400).json({
        success: false,
        code: "INVALID_MAGIC_TOKEN",
        error: "Invalid authentication link.",
      });
    }

    // 1. Cross-instance HMAC-signed magic token (`dsmag2.<payload>.<sig>`)
    if (rawToken.startsWith("dsmag2.")) {
      const payload = verifySignedAdminPayload<{
        v?: number;
        email?: string;
        nextPath?: string;
        purpose?: "login" | "order_alert";
        exp?: number;
        jti?: string;
      }>(rawToken, "dsmag2");

      if (!payload || payload.v !== 2 || !payload.email || !payload.jti) {
        return res.status(401).json({
          success: false,
          code: "MAGIC_TOKEN_NOT_FOUND",
          error: "This authentication link is invalid or has already been used. Please request a new link.",
        });
      }

      const email = String(payload.email).trim().toLowerCase();
      const exp = Number(payload.exp || 0);
      const jti = String(payload.jti).trim();
      const purpose = payload.purpose === "order_alert" ? "order_alert" : "login";
      const safeNext = sanitizeAdminRedirectPath(payload.nextPath || "/hugli");

      if (!Number.isFinite(exp) || Date.now() >= exp) {
        return res.status(401).json({
          success: false,
          code: "MAGIC_TOKEN_EXPIRED",
          error: "This authentication link has expired. Please request a new link.",
        });
      }
      if (!AUTHORIZED_ADMIN_EMAILS.has(email)) {
        return res.status(403).json({
          success: false,
          error: "This account is no longer authorized for admin access.",
        });
      }

      // Single-use replay check (local memory/disk + distributed Upstash Redis SET NX when configured)
      const localExp = consumedAdminMagicJtis.get(jti);
      if (localExp && localExp > Date.now()) {
        return res.status(401).json({
          success: false,
          code: "MAGIC_TOKEN_USED",
          error: "This authentication link has already been used. Please request a new link.",
        });
      }

      if (upstashRedis.isConfigured()) {
        const remainingSec = Math.max(60, Math.ceil((exp - Date.now()) / 1000));
        const claim = await upstashRedis.claimIdempotencyKey(`dslink:magic_used:${jti}`, remainingSec, email);
        if (claim.mode === "upstash_rest" && claim.duplicate) {
          consumedAdminMagicJtis.set(jti, exp);
          persistAdminMagicTokensToDisk();
          return res.status(401).json({
            success: false,
            code: "MAGIC_TOKEN_USED",
            error: "This authentication link has already been used. Please request a new link.",
          });
        }
      }

      consumedAdminMagicJtis.set(jti, exp);
      const tokenHash = hashAdminSessionToken(rawToken);
      adminMagicLoginTokens.delete(tokenHash);
      persistAdminMagicTokensToDisk();

      const session = issueAdminSessionToken(email, "superadmin", "magic-link-admin");
      setAdminHttpOnlySessionCookie(req, res, session.token);
      recordAuditLog(
        "admin_magic_link_login_success",
        email,
        "admin_auth",
        { purpose, nextPath: safeNext },
        extractClientIp(req)
      );
      return res.json({
        success: true,
        accessToken: session.token,
        expiresAt: session.expiresAt,
        nextPath: safeNext,
        authMethod: "admin_session",
        user: {
          id: "magic-link-admin",
          email,
          fullName: email,
          role: "superadmin",
        },
      });
    }

    // 2. Legacy in-memory/disk `dsmag_*` fallback
    const tokenHash = hashAdminSessionToken(rawToken);
    const record = adminMagicLoginTokens.get(tokenHash);
    if (!record) {
      return res.status(401).json({
        success: false,
        code: "MAGIC_TOKEN_NOT_FOUND",
        error: "This authentication link is invalid or has already been used. Please request a new link.",
      });
    }
    if (record.used) {
      return res.status(401).json({
        success: false,
        code: "MAGIC_TOKEN_USED",
        error: "This authentication link has already been used. Please request a new link.",
      });
    }
    if (Date.now() >= record.expiresAt) {
      adminMagicLoginTokens.delete(tokenHash);
      persistAdminMagicTokensToDisk();
      return res.status(401).json({
        success: false,
        code: "MAGIC_TOKEN_EXPIRED",
        error: "This authentication link has expired. Please request a new link.",
      });
    }
    if (!AUTHORIZED_ADMIN_EMAILS.has(record.email)) {
      return res.status(403).json({
        success: false,
        error: "This account is no longer authorized for admin access.",
      });
    }

    // Consume atomically (strictly single-use)
    record.used = true;
    adminMagicLoginTokens.delete(tokenHash);
    persistAdminMagicTokensToDisk();

    const session = issueAdminSessionToken(record.email, "superadmin", "magic-link-admin");
    setAdminHttpOnlySessionCookie(req, res, session.token);
    recordAuditLog(
      "admin_magic_link_login_success",
      record.email,
      "admin_auth",
      { purpose: record.purpose, nextPath: record.nextPath },
      extractClientIp(req)
    );
    return res.json({
      success: true,
      accessToken: session.token,
      expiresAt: session.expiresAt,
      nextPath: sanitizeAdminRedirectPath(record.nextPath),
      authMethod: "admin_session",
      user: {
        id: "magic-link-admin",
        email: record.email,
        fullName: record.email,
        role: "superadmin",
      },
    });
  });

  app.post("/api/admin/forgot-password", rateLimitMutation(10), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid email address.",
      });
    }
    const pubClient = getSupabasePublicServerClient();
    if (!pubClient) {
      return res.status(503).json({
        success: false,
        code: "RESET_REQUIRES_SUPABASE",
        error: "Email password reset requires Supabase Auth configuration. Update ADMIN_PANEL_PASSWORD in your server environment to rotate the admin password.",
      });
    }
    try {
      const origin = String(req.body?.redirectTo || "").trim();
      const safeRedirect = origin.startsWith("https://") || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")
        ? origin
        : undefined;
      await pubClient.auth.resetPasswordForEmail(email, safeRedirect ? { redirectTo: safeRedirect } : undefined);
    } catch {
      // Never leak whether email exists
    }
    return res.json({
      success: true,
      message: "If that email is an authorized admin account, a password reset link has been sent.",
    });
  });

  app.post("/api/admin/reset-password", rateLimitMutation(10), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const accessToken = String(req.body?.accessToken || "").trim();
    const newPassword = String(req.body?.newPassword || "");
    if (!accessToken) {
      return res.status(400).json({
        success: false,
        error: "Valid password recovery token is required.",
      });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        error: "New password must be at least 8 characters.",
      });
    }
    const adminClient = getSupabaseAdminClient();
    if (!adminClient) {
      return res.status(503).json({
        success: false,
        error: "Password reset requires Supabase Auth configuration.",
      });
    }
    try {
      const { data: userData, error: userErr } = await adminClient.auth.getUser(accessToken);
      if (userErr || !userData?.user?.id) {
        return res.status(401).json({
          success: false,
          error: "Recovery link is invalid or has expired. Please request a new reset email.",
        });
      }
      const { error: updateErr } = await adminClient.auth.admin.updateUserById(userData.user.id, {
        password: newPassword,
      });
      if (updateErr) {
        return res.status(400).json({
          success: false,
          error: updateErr.message || "Could not update password.",
        });
      }
      return res.json({
        success: true,
        message: "Password updated successfully. You can now sign in with your new password.",
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to reset password.",
      });
    }
  });

  app.get("/api/admin/me", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const check = await verifyStrictAdminCaller(req);
    if (!check.authorized) {
      return res.status(401).json({
        authenticated: false,
        error: check.error || "Not authenticated.",
      });
    }
    return res.json({
      authenticated: true,
      email: check.actorEmail,
      userId: check.actorUserId || null,
      role: check.role || "admin",
      expiresAt: check.expiresAt || null,
      authMethod: check.authMethod,
      supabaseConfigured: isSupabaseServerConfigured(),
    });
  });

  app.get("/api/admin/agents", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const caller = await verifyStrictAdminCaller(req);
    if (!caller.authorized) {
      return res.status(403).json({
        success: false,
        error: caller.error || "Only authorized admins can view staff accounts.",
      });
    }
    const adminClient = getSupabaseAdminClient();
    const cfg = getSupabaseServerConfig();
    if (!adminClient) {
      return res.status(503).json({
        success: false,
        supabaseConfigured: false,
        missingEnvVars: [
          ...(!cfg.hasUrl ? ["SUPABASE_URL"] : []),
          ...(!cfg.hasServiceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
        ],
        agents: [],
        error: "Supabase server credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured on this server.",
      });
    }
    try {
      const { data, error } = await adminClient
        .from("staff_profiles")
        .select("user_id, email, full_name, role, status, created_by, created_at, updated_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) {
        return res.status(500).json({
          success: false,
          supabaseConfigured: true,
          error: `Could not load staff profiles from Supabase: ${error.message}`,
        });
      }
      return res.json({
        success: true,
        supabaseConfigured: true,
        agents: data || [],
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        supabaseConfigured: true,
        error: err?.message || "Failed to load staff accounts.",
      });
    }
  });

  app.post("/api/admin/agents", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const caller = await verifyStrictAdminCaller(req);
    if (!caller.authorized) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN_ADMIN_ONLY",
        error: caller.error || "Only authorized admins can create staff or agent accounts.",
      });
    }

    const fullName = String(req.body?.fullName || req.body?.name || "").trim().slice(0, 120);
    const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 160);
    const password = String(req.body?.password || "");
    const requestedRole = String(req.body?.role || "agent").trim().toLowerCase();
    const ALLOWED_STAFF_ROLES = new Set(["agent", "support_agent", "admin", "superadmin", "retailer"]);
    const role = ALLOWED_STAFF_ROLES.has(requestedRole) ? requestedRole : "";

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({
        success: false,
        code: "INVALID_FULL_NAME",
        error: "Full name is required (at least 2 characters).",
      });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_EMAIL",
        error: "A valid email address is required.",
      });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PASSWORD",
        error: "Password must be between 8 and 128 characters.",
      });
    }
    if (!role) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ROLE",
        error: "Invalid role. Allowed roles: agent, support_agent, admin, superadmin, retailer.",
      });
    }

    const adminClient = getSupabaseAdminClient();
    const cfg = getSupabaseServerConfig();
    if (!adminClient) {
      return res.status(503).json({
        success: false,
        code: "SUPABASE_NOT_CONFIGURED",
        missingEnvVars: [
          ...(!cfg.hasUrl ? ["SUPABASE_URL"] : []),
          ...(!cfg.hasServiceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
        ],
        error:
          "Supabase Admin API is not configured on the server. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel environment variables.",
      });
    }

    try {
      let targetUserId = "";
      let recoveredFromPartialFailure = false;

      // 1. Check if a staff_profiles row already exists for this email before creating Auth user
      const { data: existingProfileByEmail, error: preCheckErr } = await adminClient
        .from("staff_profiles")
        .select("user_id, email, role, status")
        .eq("email", email)
        .maybeSingle();

      if (preCheckErr && !/does not exist/i.test(preCheckErr.message || "")) {
        return res.status(500).json({
          success: false,
          code: "PROFILE_CHECK_FAILED",
          error: `Could not verify existing staff profile: ${preCheckErr.message}`,
        });
      }
      if (preCheckErr && /does not exist/i.test(preCheckErr.message || "")) {
        return res.status(503).json({
          success: false,
          code: "MIGRATION_REQUIRED",
          error:
            "The staff_profiles table does not exist in Supabase yet. Apply supabase/migrations/002_dslink_production_schema_and_rls.sql first.",
        });
      }

      if (existingProfileByEmail) {
        return res.status(409).json({
          success: false,
          code: "DUPLICATE_EMAIL",
          error: `A staff account for ${email} already exists (${existingProfileByEmail.role}).`,
        });
      }

      // 2. Create user in Supabase Auth
      const { data: createdAuth, error: createAuthError } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role,
        },
        app_metadata: {
          role,
        },
      });

      if (createAuthError) {
        const msg = String(createAuthError.message || "").toLowerCase();
        const isDuplicateAuthEmail =
          msg.includes("already been registered") ||
          msg.includes("already exists") ||
          msg.includes("duplicate") ||
          createAuthError.status === 422;

        if (isDuplicateAuthEmail) {
          // Recover cleanly if a previous attempt created the Auth user but failed writing staff_profiles
          const { data: listedUsers, error: listErr } = await adminClient.auth.admin.listUsers({
            page: 1,
            perPage: 1000,
          });
          const existingAuthUser =
            !listErr && Array.isArray(listedUsers?.users)
              ? listedUsers.users.find((u: any) => String(u.email || "").toLowerCase() === email)
              : null;

          if (!existingAuthUser?.id) {
            return res.status(409).json({
              success: false,
              code: "DUPLICATE_EMAIL",
              error: `An account with email ${email} already exists in Supabase Auth.`,
            });
          }

          const { data: existingProfileByUid } = await adminClient
            .from("staff_profiles")
            .select("user_id, email, role")
            .eq("user_id", existingAuthUser.id)
            .maybeSingle();

          if (existingProfileByUid) {
            return res.status(409).json({
              success: false,
              code: "DUPLICATE_EMAIL",
              error: `A staff account for ${email} already exists (${existingProfileByUid.role}).`,
            });
          }

          // Auth user exists without a staff_profiles row -> retryable partial-failure recovery!
          targetUserId = existingAuthUser.id;
          recoveredFromPartialFailure = true;
          const { error: updateErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName, role },
            app_metadata: { role },
          });
          if (updateErr) {
            return res.status(400).json({
              success: false,
              code: "AUTH_UPDATE_FAILED",
              error: updateErr.message || "Could not update existing Supabase Auth account.",
            });
          }
        } else {
          return res.status(400).json({
            success: false,
            code: "AUTH_CREATE_FAILED",
            error: createAuthError.message || "Could not create Supabase Auth account.",
          });
        }
      } else {
        targetUserId = createdAuth?.user?.id || "";
      }

      if (!targetUserId) {
        return res.status(500).json({
          success: false,
          code: "AUTH_USER_ID_MISSING",
          error: "Supabase Auth did not return a user ID.",
        });
      }

      // 3. Upsert server-controlled role in public.staff_profiles
      const nowIso = new Date().toISOString();
      const { data: savedProfile, error: profileError } = await adminClient
        .from("staff_profiles")
        .upsert(
          {
            user_id: targetUserId,
            email,
            full_name: fullName,
            role,
            status: "active",
            created_by: caller.actorUserId || null,
            updated_at: nowIso,
          },
          { onConflict: "user_id" }
        )
        .select("user_id, email, full_name, role, status, created_by, created_at, updated_at")
        .single();

      if (profileError) {
        return res.status(500).json({
          success: false,
          code: "PROFILE_WRITE_FAILED",
          retryable: true,
          userId: targetUserId,
          error: `Auth account was created, but saving the staff profile failed (${profileError.message}). Submit the form again with the same email to retry profile setup safely.`,
        });
      }

      recordAuditLog(
        recoveredFromPartialFailure ? "staff_agent_profile_recovered" : "staff_agent_created",
        caller.actorEmail || "admin",
        email,
        { userId: targetUserId, role, recovered: recoveredFromPartialFailure },
        extractClientIp(req)
      );

      return res.status(recoveredFromPartialFailure ? 200 : 201).json({
        success: true,
        recovered: recoveredFromPartialFailure,
        agent: savedProfile,
        message: recoveredFromPartialFailure
          ? `Recovered existing account for ${email} and saved ${role} role.`
          : `Staff account created for ${email} with role "${role}".`,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        code: "AGENT_CREATE_EXCEPTION",
        error: err?.message || "Unexpected error while creating staff account.",
      });
    }
  });

  app.patch("/api/admin/agents/:userId", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const caller = await verifyStrictAdminCaller(req);
    if (!caller.authorized) {
      return res.status(403).json({
        success: false,
        error: caller.error || "Only authorized admins can update staff accounts.",
      });
    }
    const userId = String(req.params.userId || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(userId)) {
      return res.status(400).json({ success: false, error: "Invalid user ID." });
    }
    const adminClient = getSupabaseAdminClient();
    if (!adminClient) {
      return res.status(503).json({ success: false, error: "Supabase admin client not configured." });
    }
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (req.body?.role) {
      const role = String(req.body.role).trim().toLowerCase();
      if (!["agent", "support_agent", "admin", "superadmin", "retailer"].includes(role)) {
        return res.status(400).json({ success: false, error: "Invalid role." });
      }
      updates.role = role;
    }
    if (req.body?.status) {
      const status = String(req.body.status).trim().toLowerCase();
      if (!["active", "suspended"].includes(status)) {
        return res.status(400).json({ success: false, error: "Invalid status." });
      }
      updates.status = status;
    }
    const { data, error } = await adminClient
      .from("staff_profiles")
      .update(updates)
      .eq("user_id", userId)
      .select("user_id, email, full_name, role, status, created_by, created_at, updated_at")
      .single();
    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    if (updates.role) {
      await adminClient.auth.admin
        .updateUserById(userId, { app_metadata: { role: updates.role } })
        .catch(() => {});
    }
    return res.json({ success: true, agent: data });
  });

  app.get("/api/admin/backup", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    await hydratePricingFromFirestore();
    recordAuditLog("admin_backup_exported", String(req.headers["x-admin-email"] || "admin"), "backup", {}, extractClientIp(req));
    res.setHeader("Content-Disposition", `attachment; filename="dslink-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      pricing: serverPricingCatalog,
      shippingConfig: serverShippingConfig,
      roamingPackages: serverRoamingPackages,
      announcements: serverAnnouncements,
      orders: inMemoryOrders,
      warrantyRegistrations,
      warrantyClaims,
      refundClaims,
      inquiries: inMemoryInquiries,
      auditLogs: serverAuditLogs,
    });
  });

  // Get & Update Facebook SDK + Ads Configuration
  app.get("/api/fb-ads-config", (_req, res) => {
    res.json({
      success: true,
      config: serverFbAdsConfig,
      recentEvents: recentCapiEvents.slice(0, 20),
    });
  });

  // Get orders (strictly scoped: authorized staff/admin receive all orders; signed-in customers receive ONLY their own orders)
  app.get("/api/orders", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const isAdminHeader = isAuthorizedAdminRequest(req);
    const authUser = !isAdminHeader
      ? await verifySupabaseBearerUser(req.headers.authorization, AUTHORIZED_ADMIN_EMAILS)
      : { authenticated: true, isAdmin: true, isStaff: true, role: "admin" };

    if (!isAdminHeader && !authUser.authenticated) {
      return res.status(401).json({
        success: false,
        error: "Authentication required to access orders.",
      });
    }

    if (!isAdminHeader && !authUser.isStaff) {
      try {
        const customerOrders = await fetchCustomerOrdersFromSupabase({
          userId: authUser.userId,
          email: authUser.email,
          limit: 50,
        });
        const seenIds = new Set(customerOrders.map((o: any) => o.orderId || o.id));
        const localOwned = inMemoryOrders.filter(
          (o) => !seenIds.has(o.orderId) && isOrderOwnedByCustomer(o, authUser)
        );
        return res.json({
          success: true,
          orders: [...localOwned, ...customerOrders].map(toSafeCustomerOrderSummary),
          inquiries: [],
        });
      } catch {
        return res.json({
          success: true,
          orders: inMemoryOrders
            .filter((o) => isOrderOwnedByCustomer(o, authUser))
            .map(toSafeCustomerOrderSummary),
          inquiries: [],
        });
      }
    }

    try {
      const supabaseOrders = await fetchOrdersFromSupabase(250);
      const existingOrderIds = new Set(
        supabaseOrders.map((o: any) => o.orderId || o.id)
      );
      const mergedOrders = [
        ...inMemoryOrders.filter((o) => !existingOrderIds.has(o.orderId)),
        ...supabaseOrders,
      ];

      res.json({
        success: true,
        orders: mergedOrders,
        inquiries: inMemoryInquiries,
      });
    } catch {
      res.json({
        success: true,
        orders: inMemoryOrders,
        inquiries: inMemoryInquiries,
      });
    }
  });

  app.post("/api/fb-ads-config", (req, res) => {
    const body = req.body || {};
    const authoritativeStdPrice =
      serverPricingCatalog.products["starlink-standard-4x"]?.price ?? 41500;
    serverFbAdsConfig = {
      ...serverFbAdsConfig,
      ...body,
      productValue: authoritativeStdPrice,
    };
    res.json({
      success: true,
      config: serverFbAdsConfig,
    });
  });

  // Corporate Inquiry Endpoint (Zero Automatic Notification per Section 7)
  app.post("/api/corporate-inquiry", async (req, res) => {
    try {
      const {
        name = "",
        company = "",
        phone = "",
        email = "",
        service = "Enterprise Software / ERP",
        message = "",
        domain = "devsparksoft.com.bd",
      } = req.body || {};

      const inquiryId = `DSS-${Math.floor(100000 + Math.random() * 900000)}`;
      const record = {
        inquiryId,
        name,
        company,
        phone,
        email,
        service,
        message,
        domain,
        createdAt: new Date().toISOString(),
      };

      inMemoryInquiries.unshift(record);

      return res.json({
        success: true,
        inquiryId,
        message: "Corporate inquiry registered",
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to process corporate inquiry",
      });
    }
  });

  // Activity Endpoint — disabled per Section 7 (Zero automatic notifications)
  app.post("/api/activity-notify", async (_req, res) => {
    return res.json({ success: true, disabledByNotificationPolicy: true });
  });

  // Support Ticket Submission Endpoint — Saves to store and sends separate Customer & Admin notifications
  app.post("/api/support/submit-ticket", async (req, res) => {
    try {
      const body = req.body || {};
      const ticketId = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
      const customerName = String(body.name || body.customerName || "Website Visitor").trim();
      const customerPhone = String(body.phone || body.mobile || body.customerPhone || "").trim();
      const customerEmail = String(body.email || body.customerEmail || "").trim();
      const subject = String(body.subject || body.issueType || body.issueCategory || "Support Request").trim();
      const message = String(body.message || body.description || "").trim();
      const orderId = String(body.orderId || "").trim();
      const status = "Open";

      const record = {
        inquiryId: ticketId,
        ticketId,
        type: "support_ticket",
        status,
        name: customerName,
        phone: customerPhone,
        email: customerEmail,
        subject,
        message,
        orderId,
        createdAt: new Date().toISOString(),
      };

      inMemoryInquiries.unshift(record);
      persistLocalStore();
      await persistSupportTicketToSupabase(record);

      const customerMail = buildSupportTicketTransactionalEmailContent({
        recipientRole: "customer",
        ticketId,
        customerName,
        customerEmail,
        customerPhone,
        subject,
        message,
        status,
        orderId: orderId || undefined,
      });
      const adminMail = buildSupportTicketTransactionalEmailContent({
        recipientRole: "admin",
        ticketId,
        customerName,
        customerEmail,
        customerPhone,
        subject,
        message,
        status,
        orderId: orderId || undefined,
      });

      const { customerJob, adminJob } = await enqueueTransactionalEmailPair({
        eventType: "support_ticket_opened",
        recordId: ticketId,
        requestRef: ticketId,
        ticketId,
        ...(orderId ? { orderId } : {}),
        customerEmail,
        customerSubject: customerMail.subject,
        customerHtml: customerMail.html,
        adminSubject: adminMail.subject,
        adminHtml: adminMail.html,
      });

      return res.json({
        success: true,
        ticketId,
        status,
        emailJobs: {
          customer: customerJob,
          admin: adminJob,
        },
        message: "Support ticket submitted successfully",
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to submit ticket" });
    }
  });

  // Sponsor / WhatsApp Comment Submission Endpoint — Saves without automatic email
  app.post("/api/sponsor-comments", async (req, res) => {
    try {
      const { name = "", email = "", whatsappNumber = "", comment = "" } = req.body || {};
      const commentId = `MSG-${Math.floor(100000 + Math.random() * 900000)}`;
      inMemoryInquiries.unshift({
        inquiryId: commentId,
        type: "sponsor_comment",
        name,
        email,
        phone: whatsappNumber,
        message: comment,
        createdAt: new Date().toISOString(),
      });

      return res.json({
        success: true,
        id: commentId,
        message: "ধন্যবাদ! আপনার তথ্য সফলভাবে জমা হয়েছে।",
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Submission failed" });
    }
  });

  // Main Checkout Order Invoice Endpoint (Saves order without automatic outbound email per Section 7)
  app.post("/api/invoices/process-order", rateLimitMutation(30), async (req, res) => {
    try {
      await hydratePricingFromFirestore();
      const order = req.body?.order || req.body || {};
      const orderId = order.orderId || order.id || allocateNextOrderNumber();
      const resolvedCountry = order.countryCode
        ? normalizeCountryCode(order.countryCode)
        : normalizeCountryCode(
            String(order.district || "").toLowerCase().includes("international") ||
              String(order.district || "").toLowerCase().includes("worldwide")
              ? "US"
              : "BD"
          );
      const blockedSet = new Set(serverShippingConfig.blockedCountries);
      const carrierAvailable = isCarrierSupported(resolvedCountry) && !blockedSet.has(resolvedCountry);
      if (!carrierAvailable) {
        return res.status(400).json({
          success: false,
          inquiryRequired: true,
          error: `Direct DHL/FedEx checkout is unavailable for ${getCountryConfig(resolvedCountry).name}. Please submit a Delivery Inquiry.`,
        });
      }

      const qty = Math.min(50, Math.max(1, Math.floor(Number(order.quantity) || 1)));
      const matchedProduct = resolveAuthoritativeProduct(
        order.productId,
        order.kitName || order.productName
      );
      const authoritativeUnitPrice = matchedProduct.price;
      const subtotal = authoritativeUnitPrice * qty;
      const isRental = matchedProduct.category === "rental";
      const shippingFee = calculateShipping(resolvedCountry, serverShippingConfig.internationalFeeBdt);
      const codAvailable = isCODAvailable(resolvedCountry, isRental);
      const authoritativeTotal = subtotal + shippingFee;
      const effectivePaymentMethod =
        String(order.paymentMethod || "").toLowerCase().includes("cod") && !codAvailable
          ? "international_prepaid"
          : order.paymentMethod || (codAvailable ? "cod" : "international_prepaid");

      const record = {
        ...order,
        orderId,
        productId: matchedProduct.id,
        countryCode: resolvedCountry,
        countryName: getCountryConfig(resolvedCountry).name,
        carriers: getCarriersForCountry(resolvedCountry),
        unitPrice: authoritativeUnitPrice,
        quantity: qty,
        subtotal,
        discount: 0,
        shippingFee,
        codAvailable,
        paymentMethod: effectivePaymentMethod,
        originalPrice: subtotal,
        totalAmount: authoritativeTotal,
        price: authoritativeTotal,
        createdAt: order.createdAt || new Date().toISOString(),
      };

      const saveResult = await persistOrderToSupabase(record);
      if (saveResult.configured && !saveResult.success) {
        return res.status(500).json({
          success: false,
          error: `Could not save your order to the database right now (${saveResult.error || "storage error"}). Please try again.`,
        });
      }
      if (!inMemoryOrders.some((o) => o.orderId === orderId)) {
        inMemoryOrders.unshift(record);
      }
      persistLocalStore();

      recordAuditLog("order_processed", order.email || order.phone || "customer", orderId, {
        productId: matchedProduct.id,
        countryCode: resolvedCountry,
        shippingFee,
        totalAmount: authoritativeTotal,
      }, extractClientIp(req));

      return res.json({
        success: true,
        orderId,
        countryCode: resolvedCountry,
        unitPrice: authoritativeUnitPrice,
        quantity: qty,
        subtotal,
        shippingFee,
        codAvailable,
        totalAmount: authoritativeTotal,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Order processing error" });
    }
  });

  // Generic Send-Email Endpoint — disabled per Section 7 (Only password reset & reseller orders send email)
  app.post("/api/send-email", async (_req, res) => {
    return res.json({ success: true, disabledByNotificationPolicy: true });
  });

  // Facebook Conversions API (CAPI) Event Sender
  const sendToFbCapi = async (eventData: any, userData: any = {}) => {
    const { pixelId, capiEnabled } = serverFbAdsConfig;
    const accessToken = process.env.FB_ACCESS_TOKEN;

    if (!capiEnabled || !pixelId || !accessToken) {
      return;
    }

    const crypto = await import("crypto");
    const hash = (val: string) => {
      if (!val) return undefined;
      return crypto
        .createHash("sha256")
        .update(val.trim().toLowerCase())
        .digest("hex");
    };

    const payload = {
      data: [
        {
          event_name: eventData.eventName,
          event_time: eventData.eventTime || Math.floor(Date.now() / 1000),
          action_source: "website",
          event_id: eventData.eventId,
          event_source_url: `https://${serverFbAdsConfig.domainUrl}${eventData.path || "/promos"}`,
          user_data: {
            em: userData.email ? [hash(userData.email)] : undefined,
            ph: userData.phone ? [hash(userData.phone)] : undefined,
            client_user_agent: eventData.userAgent,
            client_ip_address: eventData.ip,
            fbc: eventData.fbc,
            fbp: eventData.fbp,
          },
          custom_data: {
            value: eventData.value,
            currency: eventData.currency || "BDT",
            content_name: eventData.contentName,
            content_category: "Satellite Internet",
            content_ids: ["starlink-standard-4x"],
            content_type: "product",
            order_id: eventData.orderId,
            utm_campaign: eventData.utmCampaign,
          },
        },
      ],
      test_event_code: serverFbAdsConfig.testEventCode || undefined,
    };

    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${accessToken}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      return await response.json();
    } catch (error) {
      console.error(`[CAPI] Error sending event ${eventData.eventName}:`, error);
      return null;
    }
  };

  // Facebook Conversions API (CAPI) Event Receiver
  app.post("/api/fb-capi", async (req, res) => {
    const {
      eventName = "PageView",
      value = 41500,
      currency = "BDT",
      contentName = "Starlink Standard 4X Kit",
      fbclid,
      fbc,
      fbp,
      utmCampaign,
      eventId,
      userData = {},
    } = req.body || {};

    const eventTime = Math.floor(Date.now() / 1000);
    const entry = {
      id:
        eventId ||
        `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      eventName,
      eventTime,
      value: Number(value) || 41500,
      currency,
      contentName,
      fbclid,
      utmCampaign,
      status: "sending_to_meta",
    };

    recentCapiEvents.unshift({ ...entry, status: "processed_ok" });
    if (recentCapiEvents.length > 50) recentCapiEvents.pop();

    sendToFbCapi(
      {
        eventName,
        eventTime,
        eventId: entry.id,
        value,
        currency,
        contentName,
        fbc: fbc || (fbclid ? `fb.1.${eventTime}.${fbclid}` : undefined),
        fbp,
        utmCampaign,
        userAgent: req.headers["user-agent"],
        ip: req.ip || req.headers["x-forwarded-for"],
      },
      userData
    );

    res.json({
      success: true,
      event: entry,
      pixelId: serverFbAdsConfig.pixelId,
    });
  });

  // ============================================================================
  // DSLINK PAY — SERVER HELPERS (RULES, DRAFTS, ATOMIC ORDERS, EMAIL OUTBOX)
  // ============================================================================
  const CANONICAL_PAY_ORIGIN = "https://devsparksoft.com.bd";
  const PAY_TOKEN_REGEX = /^[A-Za-z0-9_-]{32,128}$/;
  const TRX_ID_REGEX = /^[A-Z0-9_-]{4,64}$/;

  const generateSecurePayToken = (): string =>
    crypto.randomBytes(32).toString("base64url");

  const normalizeTrxId = (raw: unknown): string =>
    String(raw ?? "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");

  const getDSLinkRulesConfig = (): DSLinkPricingAndShippingRulesConfig => {
    const rawRentalShip = process.env.DSLINK_RENTAL_SHIPPING_FEE_BDT;
    const parsedRentalShip =
      rawRentalShip !== undefined && String(rawRentalShip).trim() !== ""
        ? Number(rawRentalShip)
        : DEFAULT_RENTAL_SHIPPING_FEE_BDT;
    const bangladeshRentalShippingBdt =
      Number.isFinite(parsedRentalShip) && parsedRentalShip >= 0
        ? Math.round(parsedRentalShip)
        : DEFAULT_RENTAL_SHIPPING_FEE_BDT;

    // Rental kits are strictly advance-payment only (4,200 activation + 2,800 shipping = 7,000 BDT)
    const rentalActivationCollectionRule: RentalActivationCollectionRule = "upfront";

    const codAdvanceBdt = Math.max(0, Math.round(Number(process.env.DSLINK_COD_ADVANCE_BDT || 0) || 0));

    const parsedUsdRate = Number(process.env.DSLINK_USD_RATE);
    const bdtToUsdRate = normalizeBdtPerUsdRate(parsedUsdRate);

    const rawIntlUsd = process.env.DSLINK_INTL_SHIPPING_USD;
    const parsedIntlUsd =
      rawIntlUsd !== undefined && String(rawIntlUsd).trim() !== "" ? Number(rawIntlUsd) : null;
    const internationalShippingUsd =
      typeof parsedIntlUsd === "number" && Number.isFinite(parsedIntlUsd) && parsedIntlUsd >= 0
        ? roundCurrencyAmount(parsedIntlUsd, "USD")
        : null;

    return {
      bangladeshPurchaseShippingBdt: Math.max(0, Math.round(Number(serverShippingConfig.bangladeshFeeBdt) || 0)),
      bangladeshRentalShippingBdt,
      internationalShippingBdt: Math.max(0, Math.round(Number(serverShippingConfig.internationalFeeBdt) || 0)),
      internationalShippingUsd,
      bdtToUsdRate,
      rentalActivationCollectionRule,
      codAdvanceBdt,
      blockedCountries: serverShippingConfig.blockedCountries,
    };
  };

  const getDSLinkConfigDiagnostics = (): DSLinkPayConfigDiagnostics => {
    const rules = getDSLinkRulesConfig();
    const stripeEnabled = isStripeEnabled();
    const stripeSecretConfigured = Boolean(String(process.env.STRIPE_SECRET_KEY || "").trim());
    const stripeWebhookSecretConfigured = Boolean(String(process.env.STRIPE_WEBHOOK_SECRET || "").trim());
    const emailApiConfigured = Boolean(String(process.env.RESEND_API_KEY || "").trim());
    const senderEmailConfigured = Boolean(String(process.env.SENDER_EMAIL || "").trim());

    const internationalShippingUsd =
      typeof rules.internationalShippingUsd === "number"
        ? rules.internationalShippingUsd
        : convertBdtToUsdServer(rules.internationalShippingBdt, rules.bdtToUsdRate);

    const warnings: string[] = [];
    if (!stripeEnabled) {
      warnings.push("STRIPE_ENABLED is false — Card payments are hidden in Bangladesh and unavailable for international USD checkouts.");
    } else {
      if (!stripeSecretConfigured) {
        warnings.push("STRIPE_SECRET_KEY is missing — Card checkout sessions cannot be created.");
      }
      if (!stripeWebhookSecretConfigured) {
        warnings.push("STRIPE_WEBHOOK_SECRET is missing — Stripe webhook confirmation cannot verify payments.");
      }
    }
    if (!emailApiConfigured) {
      warnings.push("RESEND_API_KEY is not configured — confirmation and cancellation emails will be recorded as skipped_unconfigured until configured.");
    }
    if (!senderEmailConfigured) {
      warnings.push("SENDER_EMAIL is not configured — outbound email will fall back to Resend default sender.");
    }
    if (!process.env.DSLINK_USD_RATE) {
      warnings.push(`DSLINK_USD_RATE is not explicitly set — using default server USD conversion rate (${DEFAULT_BDT_TO_USD_RATE} BDT/USD).`);
    }
    if (!process.env.DSLINK_INTL_SHIPPING_USD) {
      warnings.push(`DSLINK_INTL_SHIPPING_USD is not explicitly set — converting ৳${rules.internationalShippingBdt} shipping to $${internationalShippingUsd.toFixed(2)} USD.`);
    }

    return {
      stripeEnabled,
      stripeSecretConfigured,
      stripeWebhookSecretConfigured,
      emailApiConfigured,
      senderEmailConfigured,
      rentalShippingFeeBdt: rules.bangladeshRentalShippingBdt,
      rentalActivationCollectionRule: rules.rentalActivationCollectionRule,
      internationalShippingBdt: rules.internationalShippingBdt,
      internationalShippingUsd,
      bdtToUsdRate: rules.bdtToUsdRate,
      codAdvanceBdt: rules.codAdvanceBdt,
      warnings,
    };
  };

  const getBankTransferConfig = (): DSLinkPayBankTransferConfig => {
    const bankName = String(process.env.DSLINK_BANK_NAME || "").trim();
    const accountName = String(process.env.DSLINK_BANK_ACCOUNT_NAME || "").trim();
    const accountNumber = String(process.env.DSLINK_BANK_ACCOUNT_NUMBER || "").trim();
    const branchName = String(process.env.DSLINK_BANK_BRANCH_NAME || "").trim();
    const routingNumber = String(process.env.DSLINK_BANK_ROUTING_NUMBER || "").trim();
    const directAccountConfigured = Boolean(bankName && accountNumber);
    return {
      recipientName: VERIFIED_BANGLA_QR_MERCHANT_NAME,
      merchantQrId: VERIFIED_BANGLA_QR_MERCHANT_ID,
      supportPhone: VERIFIED_BANGLA_QR_PHONE,
      directAccountConfigured,
      ...(directAccountConfigured
        ? {
            bankName,
            accountName: accountName || VERIFIED_BANGLA_QR_MERCHANT_NAME,
            accountNumber,
            ...(branchName ? { branchName } : {}),
            ...(routingNumber ? { routingNumber } : {}),
          }
        : {}),
    };
  };

  /**
   * NPSB — City Bank Direct Transfer configuration.
   * Returned EXCLUSIVELY inside merchant.npsbCityBank for the dedicated NPSB modal
   * (never rendered on the main page or inside Citytouch / Bangla QR modals).
   */
  const getNpsbCityBankConfig = (): DSLinkPayNpsbCityBankConfig => {
    const enabledFlag = String(process.env.DSLINK_NPSB_ENABLED ?? "true").trim().toLowerCase();
    if (enabledFlag === "false" || enabledFlag === "0") {
      return {
        available: false,
        bankName: "City Bank",
        accountName: "",
        accountNumber: "",
      };
    }
    const accountName = String(
      process.env.DSLINK_NPSB_CITY_BANK_ACCOUNT_NAME ||
        process.env.DSLINK_BANK_ACCOUNT_NAME ||
        "WALID HASAN TAKSID"
    ).trim();
    const accountNumber = String(
      process.env.DSLINK_NPSB_CITY_BANK_ACCOUNT_NUMBER ||
        process.env.DSLINK_BANK_ACCOUNT_NUMBER ||
        "2104227151001"
    ).trim();
    const branchName = String(
      process.env.DSLINK_NPSB_CITY_BANK_BRANCH ||
        process.env.DSLINK_BANK_BRANCH_NAME ||
        "BAGERHAT SUB BRANCH (BAGERHAT)"
    ).trim();
    const routingNumber = String(
      process.env.DSLINK_NPSB_CITY_BANK_ROUTING ||
        process.env.DSLINK_BANK_ROUTING_NUMBER ||
        "225471548"
    ).trim();
    const available = Boolean(accountName && accountNumber);
    return {
      available,
      bankName: "City Bank",
      accountName,
      accountNumber,
      ...(branchName ? { branchName } : {}),
      ...(routingNumber ? { routingNumber } : {}),
    };
  };

  const getAdvancePercentConfig = (): number => {
    const raw = Number(process.env.DSLINK_ADVANCE_PERCENT ?? 30);
    if (!Number.isFinite(raw) || raw <= 0 || raw >= 100) return 30;
    return Math.round(raw);
  };

  const computeAdvanceAmountsInMinorUnits = (
    orderTotalAmount: number,
    currency: DSLinkPayCurrency,
    percent: number = getAdvancePercentConfig()
  ): {
    advanceAmount: number;
    advanceAmountMinor: number;
    remainingAfterAdvanceAmount: number;
  } => {
    const totalMinor = toMinorUnits(orderTotalAmount, currency);
    if (currency === "BDT") {
      // Exact integer BDT rounding in minor units (e.g. 41,500 * 30% = 12,450 BDT = 1,245,000 poisha; remaining = 29,050 BDT)
      const advanceBdt = Math.round((Math.round(orderTotalAmount) * percent) / 100);
      const remainingBdt = Math.max(0, Math.round(orderTotalAmount) - advanceBdt);
      return {
        advanceAmount: advanceBdt,
        advanceAmountMinor: advanceBdt * 100,
        remainingAfterAdvanceAmount: remainingBdt,
      };
    }
    const advanceMinor = Math.round((totalMinor * percent) / 100);
    const remainingMinor = Math.max(0, totalMinor - advanceMinor);
    return {
      advanceAmount: roundCurrencyAmount(advanceMinor / 100, currency),
      advanceAmountMinor: advanceMinor,
      remainingAfterAdvanceAmount: roundCurrencyAmount(remainingMinor / 100, currency),
    };
  };

  const isOrderRental = (entity: any): boolean => {
    if (!entity) return false;
    if (entity.isRentalOrder === true || entity.source === "rental_checkout") return true;
    const itemsList = Array.isArray(entity.items) ? entity.items : [];
    if (
      itemsList.some(
        (it: any) =>
          it?.productClass === "rental" ||
          String(it?.productId || "").toLowerCase().includes("rental") ||
          String(it?.variantLabel || "").toLowerCase().includes("rental") ||
          String(it?.name || "").toLowerCase().includes("rental")
      )
    ) {
      return true;
    }
    return String(entity.productId || "").toLowerCase().includes("rental");
  };

  const getSubscriberBillingCallbacks = (reqOriginOverride?: string): SubscriberBillingExternalCallbacks => ({
    persistStore: () => {
      persistLocalStore();
    },
    getAppOrigin: () => {
      // Always emit canonical production HTTPS origin in transactional emails & links (never localhost)
      const candidates = [
        process.env.PUBLIC_APP_URL,
        process.env.APP_URL,
        reqOriginOverride,
        CANONICAL_PAY_ORIGIN,
      ];
      for (const candidate of candidates) {
        const clean = String(candidate || "").trim().replace(/\/+$/, "");
        if (!clean) continue;
        if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(clean)) {
          continue;
        }
        if (/^https:\/\//i.test(clean)) {
          return clean;
        }
      }
      return CANONICAL_PAY_ORIGIN.replace(/\/+$/, "");
    },
    ensureDSLinkPayCheckoutRequest: (
      invoice: SubscriberBillingInvoice,
      tenPercentConfig: DSLinkPayTenPercentConfig
    ) => {
      const tenRule = invoice.topUpTenPercentApplied
        ? computeDSLinkPayTenPercentRule({
            currentInvoiceBalance: invoice.remainingBalanceAmount,
            currency: invoice.currency,
            invoiceKind: invoice.invoiceKind,
            config: { ...tenPercentConfig, enabled: false, mode: "inactive" },
          })
        : computeDSLinkPayTenPercentRule(
            invoice.remainingBalanceAmount,
            invoice.invoiceKind,
            tenPercentConfig,
            invoice.currency
          );
      const payableNow = roundCurrencyAmount(
        Math.max(
          0,
          tenRule.ruleApplied
            ? tenRule.payableNowAmount
            : invoice.remainingBalanceAmount
        ),
        invoice.currency
      );
      const payableMinor = toMinorUnits(payableNow, invoice.currency);
      const payableBdt =
        invoice.currency === "BDT"
          ? Math.round(payableNow)
          : convertUsdToBdtServer(payableNow, getDSLinkRulesConfig().bdtToUsdRate);

      const stripeLiveAndEnabled =
        isStripeConfiguredAndEnabled() &&
        Boolean(topUpConfig.paymentMethods.card?.enabled);
      const anyWalletEnabled = (["bkash", "nagad", "upay", "rocket"] as const).some(
        (id) => Boolean(topUpConfig.paymentMethods[id]?.enabled)
      );
      const bankEnabled =
        Boolean(topUpConfig.paymentMethods.bank_transfer?.enabled) &&
        Boolean(getNpsbCityBankConfig().available || getBankTransferConfig().directAccountConfigured);

      const rawMethods = computeEligibleMethodsForPaymentRequest({
        countryCode: invoice.countryCode || (invoice.currency === "USD" ? "US" : "BD"),
        currency: invoice.currency,
        isRentalOrder: true,
        paymentType: "subscription",
        codAvailable: false,
        requestedAmount: payableNow,
        remainingBalanceAmount: invoice.remainingBalanceAmount,
        stripeCardEnabled: stripeLiveAndEnabled,
      });
      const eligibleMethods = rawMethods.filter((m) => {
        if (m === "bangla_qr") return anyWalletEnabled;
        if (m === "bank_transfer") return bankEnabled;
        if (m === "card") return stripeLiveAndEnabled;
        return true;
      });

      let existing = inMemoryPaymentRequests.find(
        (r) =>
          (r.subscriberInvoiceId && r.subscriberInvoiceId === invoice.id) ||
          (invoice.dslinkPayRequestId && r.id === invoice.dslinkPayRequestId) ||
          (invoice.dslinkPayToken && r.token === invoice.dslinkPayToken)
      );

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      if (existing) {
        existing.subscriberInvoiceId = invoice.id;
        existing.invoiceNumber = invoice.invoiceNumber;
        existing.requestRef = invoice.invoiceNumber;
        existing.currency = invoice.currency;
        existing.requestedAmount = payableNow;
        existing.requestedAmountMinor = payableMinor;
        existing.requestedAmountBdt = payableBdt;
        existing.eligibleMethods = eligibleMethods;
        existing.expiresAt = new Date(nowMs + 30 * 24 * 3600 * 1000).toISOString();
        if (invoice.remainingBalanceAmount <= 0 || invoice.status === "paid") {
          existing.status = "paid";
        } else if (invoice.status === "under_review") {
          existing.status = "under_review";
        } else if (existing.status === "expired" || existing.status === "paid") {
          existing.status = "pending";
        }
        // Clear stale or mismatched Stripe session so opening the link or clicking card creates a fresh session
        const stripeAgeMs = existing.stripeSessionCreatedAt
          ? nowMs - Date.parse(existing.stripeSessionCreatedAt)
          : 0;
        if (
          existing.stripeExpectedAmountMinor !== payableMinor ||
          existing.stripeExpectedCurrency !== invoice.currency.toLowerCase() ||
          stripeAgeMs > 23 * 3600 * 1000
        ) {
          existing.stripeSessionId = undefined;
          existing.stripeSessionUrl = undefined;
          existing.stripeSessionCreatedAt = undefined;
        }
        existing.updatedAt = nowIso;
        persistLocalStore();
        return { token: existing.token, requestId: existing.id };
      }

      const id = `PR-SUB-${nowMs}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const token = generateSecurePayToken();
      const created: ServerPaymentRequestRecord = {
        id,
        token,
        requestRef: invoice.invoiceNumber,
        orderId: "",
        invoiceNumber: invoice.invoiceNumber,
        subscriberInvoiceId: invoice.id,
        paymentType: "subscription",
        requestedAmount: payableNow,
        requestedAmountMinor: payableMinor,
        requestedAmountBdt: payableBdt,
        currency: invoice.currency,
        eligibleMethods,
        status:
          invoice.remainingBalanceAmount <= 0 || invoice.status === "paid"
            ? "paid"
            : invoice.status === "under_review"
            ? "under_review"
            : "pending",
        subscriptionPlanId: invoice.subscriptionId,
        subscriptionPlanName: `${invoice.packageName}${
          invoice.packageVariantLabel ? ` (${invoice.packageVariantLabel})` : ""
        } — ${invoice.documentTitle}`,
        subscriptionBillingPeriod: invoice.billingCycle,
        createdBy: "subscriber_billing_engine",
        expiresAt: new Date(nowMs + 30 * 24 * 3600 * 1000).toISOString(),
        note: `${invoice.documentTitle} · Kit ${invoice.starlinkKitNumber}`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      inMemoryPaymentRequests.unshift(created);
      persistLocalStore();
      return { token: created.token, requestId: created.id };
    },
    createAdminAuthLink: (nextPath: string) =>
      createAdminMagicLoginUrl(nextPath, {
        email: ADMIN_NOTIFICATION_EMAIL,
        purpose: "order_alert",
      }),
    sendEmailMessage: async ({ to, subject, html, text, replyTo, attachments }) => {
      try {
        const res: any = await sendResendEmailSafe({
          from: TRANSACTIONAL_FROM_EMAIL,
          to,
          subject,
          html,
          text,
          replyTo,
          attachments: attachments?.map((a) => ({
            filename: a.filename,
            content: Buffer.from(a.contentBase64, "base64"),
          })),
        });
        if (res?.skipped) {
          return {
            sent: false,
            errorMessage: "RESEND_API_KEY is not configured in server environment.",
          };
        }
        if (res?.error) {
          return {
            sent: false,
            errorMessage: String(res.error?.message || res.error || "Resend API error"),
          };
        }
        return {
          sent: true,
          providerMessageId: String(res?.data?.id || `resend_${Date.now()}`),
        };
      } catch (err: any) {
        return {
          sent: false,
          errorMessage: String(err?.message || err || "Email exception"),
        };
      }
    },
  });

  const resolveRequestContext = (reqRec: ServerPaymentRequestRecord): {
    order?: any;
    draft?: ServerCheckoutDraft;
    subscriberInvoice?: SubscriberBillingInvoice;
    entity?: any;
  } => {
    const subscriberInvoice = reqRec.subscriberInvoiceId
      ? subscriberBillingStore.invoices.find((i) => i.id === reqRec.subscriberInvoiceId)
      : undefined;
    if (subscriberInvoice) {
      // Sync live balance and 10% DSLink Pay rule whenever the checkout link is resolved
      recalculateSubscriberInvoiceAmounts(subscriberInvoice);
      getSubscriberBillingCallbacks().ensureDSLinkPayCheckoutRequest(
        subscriberInvoice,
        subscriberBillingStore.tenPercentConfig
      );
      const syntheticEntity = {
        orderId: subscriberInvoice.invoiceNumber,
        invoiceNumber: subscriberInvoice.invoiceNumber,
        customerName: subscriberInvoice.customerName,
        fullName: subscriberInvoice.customerName,
        customerEmail: subscriberInvoice.customerEmail,
        email: subscriberInvoice.customerEmail,
        customerPhone: subscriberInvoice.customerWhatsapp,
        phone: subscriberInvoice.customerWhatsapp,
        countryCode: subscriberInvoice.currency === "USD" ? "US" : "BD",
        countryName: subscriberInvoice.currency === "USD" ? "International" : "Bangladesh",
        currency: subscriberInvoice.currency,
        isRentalOrder: true,
        codAvailable: false,
        productName: `${subscriberInvoice.documentTitle} · ${subscriberInvoice.packageName} (${subscriberInvoice.starlinkKitNumber})`,
        subtotalAmount: subscriberInvoice.subtotalAmount,
        shippingFeeAmount: 0,
        orderTotalAmount: subscriberInvoice.totalAmount,
        totalAmount: subscriberInvoice.totalAmount,
        paidAmount: subscriberInvoice.paidAmount,
        remainingBalanceAmount: subscriberInvoice.remainingBalanceAmount,
        items: subscriberInvoice.lineItems.map((li) => ({
          productId: li.id,
          name: li.label,
          variantLabel: li.description,
          productClass: "rental",
          quantity: li.quantity,
          unitPrice: li.unitAmount,
          lineTotal: li.lineTotal,
          currency: subscriberInvoice.currency,
        })),
      };
      return {
        subscriberInvoice,
        entity: syntheticEntity,
      };
    }

    if (reqRec.isManualPaymentLink && reqRec.manualLink) {
      const m = reqRec.manualLink;
      const syntheticManualEntity = {
        orderId: reqRec.invoiceNumber || reqRec.requestRef,
        invoiceNumber: reqRec.invoiceNumber,
        customerName: m.customerName,
        fullName: m.customerName,
        customerEmail: m.customerEmail,
        email: m.customerEmail,
        customerPhone: m.whatsappNumber || "",
        phone: m.whatsappNumber || "",
        countryCode: "BD",
        countryName: "Bangladesh",
        currency: "BDT" as DSLinkPayCurrency,
        isRentalOrder: false,
        isManualPaymentLink: true,
        codAvailable: false,
        productName: `${m.paymentCategory} — ${m.paymentPurpose}`,
        subtotalAmount: reqRec.requestedAmount,
        shippingFeeAmount: 0,
        orderTotalAmount: reqRec.requestedAmount,
        totalAmount: reqRec.requestedAmount,
        subtotalBdt: reqRec.requestedAmountBdt,
        shippingFeeBdt: 0,
        orderTotalBdt: reqRec.requestedAmountBdt,
        paidAmount: reqRec.status === "paid" ? reqRec.requestedAmount : 0,
        remainingBalanceAmount: reqRec.status === "paid" ? 0 : reqRec.requestedAmount,
        items: [
          {
            productId: "manual-payment-link",
            name: `${m.paymentCategory}: ${m.paymentPurpose}`,
            variantLabel: m.kitNumber ? `KIT: ${m.kitNumber}` : m.paymentCategory,
            quantity: 1,
            unitPrice: reqRec.requestedAmount,
            lineTotal: reqRec.requestedAmount,
            currency: "BDT" as DSLinkPayCurrency,
          },
        ],
      };
      return {
        entity: syntheticManualEntity,
      };
    }

    const order = reqRec.orderId
      ? inMemoryOrders.find((o) => o.orderId === reqRec.orderId)
      : undefined;
    const draft = reqRec.draftId
      ? inMemoryCheckoutDrafts.find((d) => d.draftId === reqRec.draftId)
      : undefined;
    const resolvedOrder =
      order || (draft?.finalOrderId ? inMemoryOrders.find((o) => o.orderId === draft.finalOrderId) : undefined);
    return { order: resolvedOrder, draft, entity: resolvedOrder || draft };
  };

  const getOrderCurrency = (entity: any): DSLinkPayCurrency => {
    const explicit = String(entity?.currency || "").trim().toUpperCase();
    if (explicit === "USD") return "USD";
    if (explicit === "BDT") return "BDT";
    const cc = normalizeCountryCode(entity?.countryCode || "BD");
    return cc === "BD" ? "BDT" : "USD";
  };

  const recomputeOrderPaymentSummary = (order: any) => {
    if (!order) {
      return {
        currency: "BDT" as DSLinkPayCurrency,
        orderTotalAmount: 0,
        paidAmount: 0,
        remainingBalanceAmount: 0,
        paidAmountBdt: 0,
        remainingBalanceBdt: 0,
      };
    }
    const currency = getOrderCurrency(order);
    const orderTotalAmount = roundCurrencyAmount(
      Number(order.orderTotalAmount ?? order.totalAmount ?? order.price ?? 0) || 0,
      currency
    );
    const orderTotalBdt = Math.max(0, Math.round(Number(order.orderTotalBdt ?? order.totalAmount ?? order.price ?? 0) || 0));

    // Only non-subscription payment requests count toward the hardware/shipping order balance
    const orderRequests = inMemoryPaymentRequests.filter(
      (r) => r.orderId === order.orderId && r.paymentType !== "subscription"
    );
    const paidFromRequests = roundCurrencyAmount(
      orderRequests
        .filter((r) => r.status === "paid")
        .reduce(
          (sum, r) =>
            sum +
            Math.max(
              0,
              Number(r.verifiedAmount ?? r.requestedAmount ?? r.verifiedAmountBdt ?? r.requestedAmountBdt ?? 0) || 0
            ),
          0
        ),
      currency
    );

    const legacyFullPaid =
      paidFromRequests === 0 &&
      (order.paymentStatus === "Paid" || order.paymentStatus === "Paid (Stripe Verified)")
        ? orderTotalAmount
        : 0;

    const paidAmount = roundCurrencyAmount(Math.min(orderTotalAmount, paidFromRequests + legacyFullPaid), currency);
    const remainingBalanceAmount = roundCurrencyAmount(Math.max(0, orderTotalAmount - paidAmount), currency);

    const paidAmountBdt = currency === "BDT" ? Math.round(paidAmount) : Math.round(orderTotalBdt * (orderTotalAmount > 0 ? paidAmount / orderTotalAmount : 0));
    const remainingBalanceBdt = currency === "BDT" ? Math.round(remainingBalanceAmount) : Math.max(0, orderTotalBdt - paidAmountBdt);

    order.currency = currency;
    order.orderTotalAmount = orderTotalAmount;
    order.paidAmount = paidAmount;
    order.remainingBalanceAmount = remainingBalanceAmount;
    order.paidAmountBdt = paidAmountBdt;
    order.remainingBalanceBdt = remainingBalanceBdt;

    const hasUnderReview = orderRequests.some((r) => r.status === "under_review");
    const hasCodSelected = orderRequests.some((r) => r.status === "cod_selected");

    if (orderTotalAmount > 0 && remainingBalanceAmount === 0) {
      if (order.paymentStatus !== "Paid (Stripe Verified)") {
        order.paymentStatus = "Paid";
      }
      order.codAmountToCollectBdt = 0;
      if (order.status === "Awaiting Payment" || order.status === "Pending Confirmation" || order.status === "Payment Under Review") {
        order.status = "Confirmed";
      }
      // Sync Christmas Special Offer 2026 claim strictly after full advance payment verification
      if (order.offerId === CHRISTMAS_OFFER_2026.offerId) {
        const linkedClaim = inMemoryChristmasClaims.find((c) => c.orderId === order.orderId);
        if (linkedClaim && !linkedClaim.paymentVerified) {
          const nowPaidIso = new Date().toISOString();
          linkedClaim.paymentVerified = true;
          linkedClaim.paymentVerifiedAt = nowPaidIso;
          linkedClaim.paymentVerifiedBy = linkedClaim.paymentVerifiedBy || "payment_gateway";
          if (linkedClaim.status === "awaiting_payment") {
            linkedClaim.status = "paid_awaiting_allocation";
          }
          linkedClaim.updatedAt = nowPaidIso;
          persistLocalStore();
        }
      }
    } else if (paidAmount > 0) {
      order.paymentStatus =
        isOrderRental(order) && order.rentalBreakdown?.activationCollectionRule === "on_activation"
          ? "Shipping Paid (Activation Due Later)"
          : "Advance Paid (Partial)";
      order.codAmountToCollectBdt = order.codAvailable ? remainingBalanceBdt : 0;
      if (order.status === "Awaiting Payment" || order.status === "Payment Under Review") {
        order.status = isOrderRental(order) ? "Confirmed" : "Advance Paid";
      }
    } else if (hasUnderReview) {
      order.paymentStatus = "Under Verification";
      order.status = "Payment Under Review";
    } else if (hasCodSelected) {
      order.paymentStatus = "Pending COD Collection";
      order.paymentMethod = "cod";
      order.codAmountToCollectBdt = order.codAvailable ? remainingBalanceBdt : 0;
      order.status = "Pending Confirmation";
    } else if (order.paymentMethod !== "cod") {
      order.paymentStatus = "Awaiting Payment";
      order.codAmountToCollectBdt = 0;
    }

    return {
      currency,
      orderTotalAmount,
      paidAmount,
      remainingBalanceAmount,
      paidAmountBdt,
      remainingBalanceBdt,
    };
  };

  const makeSafeErrorRef = () =>
    `ERR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  // ============================================================================
  // AUTOMATIC A4 PDF INVOICES & TRANSACTIONAL EMAIL OUTBOX (CUSTOMER + ADMIN)
  // ============================================================================
  const findInvoiceRecordForEntity = (opts: {
    invoiceNumber?: string;
    orderId?: string;
    draftId?: string;
  }): DSLinkInvoiceRecord | undefined => {
    const invNo = String(opts.invoiceNumber || "").trim();
    const ordId = String(opts.orderId || "").trim();
    const drfId = String(opts.draftId || "").trim();
    return inMemoryInvoices.find(
      (inv) =>
        (invNo && inv.invoiceNumber === invNo) ||
        (ordId && inv.orderId === ordId) ||
        (drfId && inv.draftId === drfId)
    );
  };

  const getOrLoadInvoiceRevisionPdfBuffer = async (
    rev: DSLinkInvoiceRevision
  ): Promise<Buffer> => {
    const cached = loadInvoicePdfFromPrivateStorage(rev.pdfStorageFileName);
    if (cached && cached.length > 0) {
      return cached;
    }
    const rendered = await renderInvoiceRevisionPdfBuffer(rev);
    saveInvoicePdfToPrivateStorage(rev.pdfStorageFileName, rendered);
    return rendered;
  };

  const buildInvoiceTransactionalEmailContent = (params: {
    eventType: "trxid_submitted" | "payment_verified" | "order_confirmed" | "admin_invoice_issued";
    recipientRole: "customer" | "admin";
    revision: DSLinkInvoiceRevision;
    order?: any;
    paymentRequest?: ServerPaymentRequestRecord;
  }): { subject: string; html: string } => {
    const { eventType, recipientRole, revision } = params;
    const curr = revision.currency;
    const invNo = revision.invoiceNumber;
    const refNo = revision.orderId || revision.referenceNumber;
    const badge = revision.paymentStatusBadge;
    const grandTotalStr = formatInvoiceMoney(revision.grandTotalAmount, curr);
    const verifiedStr = formatInvoiceMoney(revision.verifiedAmountReceived, curr);
    const dueNowStr = formatInvoiceMoney(revision.currentAmountDue, curr);
    const remainingStr = formatInvoiceMoney(revision.remainingBalanceAmount, curr);

    const itemsSummaryText = revision.items
      .map(
        (it) =>
          `${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ""} × ${it.quantity} = ${formatInvoiceMoney(it.lineTotal, curr)}`
      )
      .join(" | ");

    let subject = "";
    let heading = "";
    let badgeHeader = "";
    let summary = "";

    if (eventType === "trxid_submitted") {
      subject =
        recipientRole === "admin"
          ? `[ADMIN] নতুন ম্যানুয়াল পেমেন্ট যাচাইয়ের অপেক্ষায় — ${refNo} (${invNo})`
          : `পেমেন্টের তথ্য জমা হয়েছে — ${refNo}`;
      badgeHeader = "DSLINK PAY · পেমেন্ট যাচাই চলছে";
      heading = `পেমেন্টের তথ্য জমা হয়েছে — ${refNo}`;
      summary =
        recipientRole === "admin"
          ? `Customer ${revision.customer.name} submitted reference ${revision.submittedTrxId || "N/A"} (${revision.submittedProviderName || "Bangla QR / NPSB"}) for ${refNo}. Review & verify in DSLink Admin.`
          : `প্রিয় ${revision.customer.name}, আপনার পেমেন্টের তথ্য (${revision.submittedTrxId || "N/A"}) জমা হয়েছে। যাচাই শেষে নিশ্চিত করা হবে। আপনার A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`;
    } else if (eventType === "payment_verified") {
      const isFullPaid = revision.remainingBalanceAmount === 0;
      subject =
        recipientRole === "admin"
          ? `[ADMIN] ${isFullPaid ? "সম্পূর্ণ পেমেন্ট নিশ্চিত" : "অগ্রিম পেমেন্ট নিশ্চিত"} — ${refNo} · ${invNo}`
          : isFullPaid
          ? `সম্পূর্ণ পেমেন্ট নিশ্চিত — ${refNo}`
          : `অগ্রিম পেমেন্ট নিশ্চিত — ${refNo}`;
      badgeHeader = isFullPaid
        ? `DSLINK PAY · সম্পূর্ণ পরিশোধিত (${invNo})`
        : `DSLINK PAY · অগ্রিম পরিশোধিত (${invNo})`;
      heading = isFullPaid
        ? `সম্পূর্ণ পেমেন্ট নিশ্চিত — ${refNo}`
        : `অগ্রিম পেমেন্ট নিশ্চিত — ${refNo}`;
      summary =
        recipientRole === "admin"
          ? `Payment verified for ${refNo} (${invNo}, Rev #${revision.revision}). Verified received: ${verifiedStr}. Remaining balance: ${remainingStr}.`
          : isFullPaid
          ? `প্রিয় ${revision.customer.name}, আপনার অর্ডার ${refNo}-এর সম্পূর্ণ পেমেন্ট (${verifiedStr}) নিশ্চিত হয়েছে। আপডেট করা A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`
          : `প্রিয় ${revision.customer.name}, আপনার অর্ডার ${refNo}-এর অগ্রিম পেমেন্ট (${verifiedStr}) নিশ্চিত হয়েছে। বাকি ব্যালেন্স: ${remainingStr}। আপডেট করা A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`;
    } else if (eventType === "order_confirmed") {
      const isCod = String(badge).toUpperCase().includes("DUE ON DELIVERY");
      subject =
        recipientRole === "admin"
          ? `[ADMIN] অর্ডার গ্রহণ করা হয়েছে — ${refNo} (${invNo})`
          : `অর্ডার গ্রহণ করা হয়েছে — ${refNo}`;
      badgeHeader = `DSLINK ORDER CONFIRMED · ${badge}`;
      heading = `অর্ডার গ্রহণ করা হয়েছে — ${refNo}`;
      summary =
        recipientRole === "admin"
          ? `Order ${refNo} has been confirmed for ${revision.customer.name}. Payment status: ${badge}. Amount due: ${dueNowStr}.`
          : isCod
          ? `প্রিয় ${revision.customer.name}, আপনার ক্যাশ অন ডেলিভারি অর্ডার ${refNo} গ্রহণ করা হয়েছে। ডেলিভারির সময় পরিশোধযোগ্য: ${dueNowStr}। আপনার A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`
          : `প্রিয় ${revision.customer.name}, আপনার অর্ডার ${refNo} গ্রহণ করা হয়েছে। আপনার A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`;
    } else {
      subject =
        recipientRole === "admin"
          ? `[ADMIN] Invoice ${invNo} (Rev #${revision.revision}) Issued — ${refNo}`
          : `অর্ডার গ্রহণ করা হয়েছে — ${refNo}`;
      badgeHeader = `DSLINK OFFICIAL INVOICE · ${badge}`;
      heading = `Official Invoice ${invNo} (Rev #${revision.revision})`;
      summary =
        recipientRole === "admin"
          ? `Invoice ${invNo} (Rev #${revision.revision}) was issued/sent for ${refNo}. Status: ${badge}.`
          : `প্রিয় ${revision.customer.name}, আপনার অর্ডার ${refNo}-এর অফিসিয়াল DevSpark Link A4 PDF ইনভয়েস (${invNo}) সংযুক্ত করা হয়েছে।`;
    }

    const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
      { label: "Invoice Number", value: `${invNo} (Revision #${revision.revision})`, highlight: true },
      { label: revision.orderId ? "Final Order Number" : "Payment Reference", value: `#${refNo}`, highlight: true },
      { label: "Payment Status", value: String(badge), highlight: true },
      { label: "Customer", value: revision.customer.name },
      ...(revision.customer.phone ? [{ label: "Phone", value: revision.customer.phone }] : []),
      ...(revision.customer.email ? [{ label: "Email", value: revision.customer.email }] : []),
      ...(revision.customer.address ? [{ label: "Delivery Address", value: revision.customer.address }] : []),
      { label: "Ordered Items", value: itemsSummaryText },
      { label: "Shipping Fee", value: formatInvoiceMoney(revision.shippingFeeAmount, curr) },
      { label: "Grand Total", value: grandTotalStr, highlight: true },
      { label: "Verified Amount Received", value: verifiedStr, highlight: revision.verifiedAmountReceived > 0 },
      { label: "Current Amount Due", value: dueNowStr, highlight: revision.currentAmountDue > 0 },
      { label: "Remaining Balance", value: remainingStr, highlight: true },
      ...(revision.paymentReference || revision.submittedTrxId
        ? [
            {
              label: "Payment Reference",
              value: `${revision.paymentReference || revision.submittedTrxId}${
                revision.submittedProviderName ? ` (${revision.submittedProviderName})` : ""
              }`,
            },
          ]
        : []),
      ...(revision.paidAt
        ? [
            {
              label: "Paid Date",
              value: revision.paidAt,
            },
          ]
        : []),
      { label: "Attached PDF Invoice", value: revision.fileName },
      { label: "Issued At (Dhaka)", value: getDhakaTimestamp() },
      ...(recipientRole === "admin"
        ? [
            {
              label: "One-Click Admin Order Link",
              value: `https://devsparksoft.com.bd/hugli/dslink-pay?ref=${encodeURIComponent(refNo)}`,
            },
          ]
        : [
            {
              label: "Support & Help",
              value: `WhatsApp ${VERIFIED_BANGLA_QR_PHONE} · sales@devsparksoft.com.bd`,
            },
          ]),
    ];

    const adminMagicLink =
      recipientRole === "admin"
        ? createAdminMagicLoginUrl(`/hugli/dslink-pay?ref=${encodeURIComponent(refNo)}`, {
            email: ADMIN_NOTIFICATION_EMAIL,
            purpose: "order_alert",
          })
        : undefined;

    return {
      subject,
      html: buildAdminNotificationHtml({
        badge: badgeHeader,
        heading,
        summary,
        rows,
        ...(adminMagicLink
          ? {
              adminAuthUrl: adminMagicLink,
              adminAuthButtonLabel: `Open Order #${refNo} in Admin (/hugli)`,
            }
          : {}),
      }),
    };
  };

  function buildSupportTicketTransactionalEmailContent(params: {
    recipientRole: "customer" | "admin";
    ticketId: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    subject: string;
    message: string;
    status: string;
    orderId?: string;
  }): { subject: string; html: string } {
    const adminLink = `https://devsparksoft.com.bd/hugli?tab=support&ticket=${encodeURIComponent(params.ticketId)}`;
    if (params.recipientRole === "customer") {
      return {
        subject: `DSLink Support Ticket Opened — #${params.ticketId}: ${params.subject}`,
        html: buildAdminNotificationHtml({
          badge: "DEVSPARK LINK SUPPORT · TICKET CONFIRMATION",
          heading: `Support Ticket #${params.ticketId} Received`,
          summary: `Dear ${params.customerName}, your support request has been opened with DevSpark Link. Our engineering and billing team will respond shortly.`,
          rows: [
            { label: "Ticket Number", value: `#${params.ticketId}`, highlight: true },
            { label: "Subject", value: params.subject, highlight: true },
            { label: "Ticket Status", value: params.status, highlight: true },
            ...(params.orderId ? [{ label: "Related Order", value: `#${params.orderId}` }] : []),
            { label: "Submitted Message", value: params.message || "N/A" },
            { label: "Opened At (Dhaka)", value: getDhakaTimestamp() },
            { label: "Urgent Support", value: `WhatsApp ${VERIFIED_BANGLA_QR_PHONE} · sales@devsparksoft.com.bd` },
          ],
        }),
      };
    }

    const ticketAdminMagicLink =
      params.recipientRole === "admin"
        ? createAdminMagicLoginUrl(`/hugli/support-tickets?ticket=${encodeURIComponent(params.ticketId)}`, {
            email: ADMIN_NOTIFICATION_EMAIL,
            purpose: "order_alert",
          })
        : undefined;

    return {
      subject: `[ADMIN] New Support Ticket #${params.ticketId} — ${params.subject}`,
      html: buildAdminNotificationHtml({
        badge: "DEVSPARK LINK ADMIN · NEW SUPPORT TICKET",
        heading: `Support Ticket #${params.ticketId} Opened`,
        summary: `A new customer support ticket has been submitted on devsparksoft.com.bd.`,
        rows: [
          { label: "Ticket Reference", value: `#${params.ticketId}`, highlight: true },
          { label: "Status", value: params.status, highlight: true },
          { label: "Subject", value: params.subject, highlight: true },
          { label: "Customer Name", value: params.customerName },
          ...(params.customerPhone ? [{ label: "Customer Phone", value: params.customerPhone }] : []),
          ...(params.customerEmail ? [{ label: "Customer Email", value: params.customerEmail }] : []),
          ...(params.orderId ? [{ label: "Order Reference", value: `#${params.orderId}` }] : []),
          { label: "Message / Description", value: params.message || "N/A" },
          { label: "Opened At (Dhaka)", value: getDhakaTimestamp() },
        ],
        ...(ticketAdminMagicLink
          ? {
              adminAuthUrl: ticketAdminMagicLink,
              adminAuthButtonLabel: `Open Ticket #${params.ticketId} in Admin (/hugli)`,
            }
          : {}),
      }),
    };
  }

  const buildDSLinkPayEmailContent = (params: {
    type: DSLinkEmailJobType;
    requestRef: string;
    orderId?: string;
    amount: number;
    currency: DSLinkPayCurrency;
    trxId?: string;
    cancellationReason?: string;
    customerName?: string;
  }): { subject: string; html: string } => {
    const formattedAmt = `${formatPayAmount(params.amount, params.currency)} ${params.currency}`;
    const greeting = params.customerName ? `Dear ${params.customerName},` : "Dear Customer,";
    if (params.type !== "payment_cancelled") {
      const finalOrder = params.orderId || params.requestRef;
      return {
        subject: `DSLink Order Confirmed — #${finalOrder} (${formattedAmt})`,
        html: buildAdminNotificationHtml({
          badge: "DSLINK PAY · PAYMENT CONFIRMED",
          heading: `Order #${finalOrder} Confirmed`,
          summary: `${greeting} Your payment of ${formattedAmt} has been verified by DevSpark Link.`,
          rows: [
            { label: "Final Order Number", value: `#${finalOrder}`, highlight: true },
            { label: "Verified Amount", value: formattedAmt, highlight: true },
            ...(params.trxId ? [{ label: "Payment Reference", value: params.trxId }] : []),
            { label: "Confirmed At (Dhaka)", value: getDhakaTimestamp() },
            { label: "Support", value: `WhatsApp ${VERIFIED_BANGLA_QR_PHONE} · devsparksoft.com.bd` },
          ],
        }),
      };
    }

    return {
      subject: `DSLink Payment Request Cancelled — #${params.requestRef}`,
      html: buildAdminNotificationHtml({
        badge: "DSLINK PAY · PAYMENT REQUEST CANCELLED",
        heading: `Payment Request #${params.requestRef} Cancelled`,
        summary: `${greeting} Your DSLink Pay payment request #${params.requestRef} has been cancelled and closed.`,
        rows: [
          { label: "Request Reference", value: `#${params.requestRef}`, highlight: true },
          { label: "Requested Amount", value: formattedAmt },
          {
            label: "Cancellation Reason",
            value: params.cancellationReason || "Cancelled by DevSpark Link team.",
            highlight: true,
          },
          { label: "Updated At (Dhaka)", value: getDhakaTimestamp() },
          { label: "Need Help?", value: `WhatsApp ${VERIFIED_BANGLA_QR_PHONE} · devsparksoft.com.bd` },
        ],
      }),
    };
  };

  async function deliverEmailJobViaRestApi(
    job: DSLinkPayEmailJob,
    htmlOverride?: string,
    pdfBufferOverride?: Buffer
  ): Promise<DSLinkPayEmailJob> {
    const cleanRecipient = String(job.recipientEmail || "").trim();
    if (!cleanRecipient || !cleanRecipient.includes("@")) {
      job.status = "skipped_missing_email";
      job.lastError = "Customer email is missing on record; customer copy skipped.";
      job.updatedAt = new Date().toISOString();
      persistLocalStore();
      return job;
    }

    job.attempts += 1;
    job.updatedAt = new Date().toISOString();
    const htmlToSend = htmlOverride || job.htmlBody || "";
    if (htmlToSend && !job.htmlBody) {
      job.htmlBody = htmlToSend;
    }

    let attachments: Array<{ filename: string; content: Buffer }> | undefined;
    if (job.invoiceNumber && job.invoiceRevision) {
      let pdfBuf = pdfBufferOverride;
      if (!pdfBuf) {
        const invRec = inMemoryInvoices.find((i) => i.invoiceNumber === job.invoiceNumber);
        const revRec = invRec?.revisions.find((r) => r.revision === job.invoiceRevision);
        if (revRec) {
          pdfBuf = await getOrLoadInvoiceRevisionPdfBuffer(revRec);
        }
      }
      if (pdfBuf && pdfBuf.length > 0) {
        const filename = job.attachmentFileName || `DSLink-Invoice-${job.invoiceNumber}.pdf`;
        job.attachmentFileName = filename;
        attachments = [{ filename, content: pdfBuf }];
      }
    }

    try {
      const result: any = await sendResendEmailSafe({
        from: job.senderEmail || TRANSACTIONAL_FROM_EMAIL,
        to: cleanRecipient,
        subject: job.subject,
        html: htmlToSend,
        ...(attachments ? { attachments } : {}),
      });
      if (result?.skipped) {
        job.status = "skipped_unconfigured";
        job.lastError = "RESEND_API_KEY is not configured in server environment.";
      } else if (result?.error) {
        job.status = "failed";
        job.lastError = String(result.error?.message || result.error || "Resend API error").slice(0, 300);
      } else {
        job.status = "sent";
        job.providerMessageId = String(result?.data?.id || "");
        job.sentAt = new Date().toISOString();
        job.lastError = undefined;
      }
    } catch (err: any) {
      job.status = "failed";
      job.lastError = String(err?.message || err || "Email delivery exception").slice(0, 300);
    }
    job.updatedAt = new Date().toISOString();
    persistLocalStore();
    return job;
  }

  /**
   * Enqueues and sends separate Customer and Admin email jobs after DB commit.
   * Deduplicates by (eventType, recordId, recipientRole, invoiceRevision).
   * If customer email is missing, records the skipped customer send and still sends the admin copy.
   */
  async function enqueueTransactionalEmailPair(params: {
    eventType: DSLinkEmailJobType;
    recordId: string;
    requestRef: string;
    paymentRequestId?: string;
    orderId?: string;
    draftId?: string;
    ticketId?: string;
    customerEmail?: string;
    customerSubject: string;
    customerHtml: string;
    adminSubject: string;
    adminHtml: string;
    invoiceRevision?: DSLinkInvoiceRevision;
    pdfBuffer?: Buffer;
    forceRedeliver?: boolean;
  }): Promise<{ customerJob: DSLinkPayEmailJob; adminJob: DSLinkPayEmailJob }> {
    const revNum = params.invoiceRevision?.revision ?? 0;
    const invNo = params.invoiceRevision?.invoiceNumber;
    const attachmentName = invNo ? `DSLink-Invoice-${invNo}.pdf` : undefined;
    const nowIso = new Date().toISOString();

    const processSingleRecipient = async (
      role: "customer" | "admin",
      rawEmail: string,
      subject: string,
      html: string
    ): Promise<DSLinkPayEmailJob> => {
      const cleanEmail = String(rawEmail || "").trim();
      const dedupeKey = `${params.eventType}:${params.recordId}:${role}:${revNum}`;

      let job = inMemoryEmailJobs.find((j) => j.dedupeKey === dedupeKey);
      if (job) {
        // Update email/content if previously missing or retrying
        if (cleanEmail && !job.recipientEmail) {
          job.recipientEmail = cleanEmail;
        }
        job.subject = subject;
        job.htmlBody = html;
        if (!params.forceRedeliver && (job.status === "sent" || job.status === "skipped_missing_email")) {
          return job;
        }
        return deliverEmailJobViaRestApi(job, html, params.pdfBuffer);
      }

      job = {
        id: `EML-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        type: params.eventType,
        dedupeKey,
        recipientRole: role,
        senderEmail: TRANSACTIONAL_FROM_EMAIL,
        paymentRequestId: params.paymentRequestId || params.recordId,
        requestRef: params.requestRef,
        ...(params.orderId ? { orderId: params.orderId } : {}),
        ...(params.draftId ? { draftId: params.draftId } : {}),
        ...(params.ticketId ? { ticketId: params.ticketId } : {}),
        ...(invNo ? { invoiceNumber: invNo } : {}),
        ...(revNum > 0 ? { invoiceRevision: revNum } : {}),
        ...(attachmentName ? { attachmentFileName: attachmentName } : {}),
        recipientEmail: cleanEmail,
        subject,
        htmlBody: html,
        status: !cleanEmail || !cleanEmail.includes("@") ? "skipped_missing_email" : "queued",
        attempts: 0,
        ...(!cleanEmail || !cleanEmail.includes("@")
          ? { lastError: "Customer email is missing on record; customer copy skipped." }
          : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      inMemoryEmailJobs.unshift(job);
      persistLocalStore();

      if (job.status === "skipped_missing_email") {
        return job;
      }
      return deliverEmailJobViaRestApi(job, html, params.pdfBuffer);
    };

    const customerJob = await processSingleRecipient(
      "customer",
      params.customerEmail || "",
      params.customerSubject,
      params.customerHtml
    );
    const adminJob = await processSingleRecipient(
      "admin",
      TRANSACTIONAL_ADMIN_EMAIL,
      params.adminSubject,
      params.adminHtml
    );

    return { customerJob, adminJob };
  };

  const enqueueAndSendDSLinkEmailJob = async (params: {
    type: "payment_confirmed" | "payment_cancelled";
    paymentRequestId: string;
    requestRef: string;
    orderId?: string;
    recipientEmail: string;
    amount: number;
    currency: DSLinkPayCurrency;
    trxId?: string;
    cancellationReason?: string;
    customerName?: string;
  }): Promise<DSLinkPayEmailJob | null> => {
    const cleanEmail = String(params.recipientEmail || "").trim();
    const dedupeKey = `${params.type}:${params.paymentRequestId}:customer:0`;
    const existing = inMemoryEmailJobs.find(
      (j) =>
        j.dedupeKey === dedupeKey ||
        (j.paymentRequestId === params.paymentRequestId &&
          j.type === params.type &&
          (!j.recipientRole || j.recipientRole === "customer"))
    );
    const { subject, html } = buildDSLinkPayEmailContent(params);
    if (existing) {
      if (existing.status === "sent" || existing.status === "skipped_missing_email") {
        return existing;
      }
      return deliverEmailJobViaRestApi(existing, html);
    }

    const nowIso = new Date().toISOString();
    const job: DSLinkPayEmailJob = {
      id: `EML-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
      type: params.type,
      dedupeKey,
      recipientRole: "customer",
      senderEmail: TRANSACTIONAL_FROM_EMAIL,
      paymentRequestId: params.paymentRequestId,
      requestRef: params.requestRef,
      ...(params.orderId ? { orderId: params.orderId } : {}),
      recipientEmail: cleanEmail,
      subject,
      htmlBody: html,
      status: !cleanEmail || !cleanEmail.includes("@") ? "skipped_missing_email" : "queued",
      attempts: 0,
      ...(!cleanEmail || !cleanEmail.includes("@")
        ? { lastError: "Customer email is missing on record; customer copy skipped." }
        : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    inMemoryEmailJobs.unshift(job);
    persistLocalStore();
    if (job.status === "skipped_missing_email") {
      return job;
    }
    return deliverEmailJobViaRestApi(job, html);
  };

  const createFinalOrderFromDraft = (
    draft: ServerCheckoutDraft,
    opts: {
      paymentMethod: string;
      paymentStatus: string;
      orderStatus: string;
      trxId?: string;
      senderBankName?: string;
      senderNumber?: string;
    }
  ) => {
    // Strictly idempotent: never create two final orders from the same checkout draft
    if (draft.finalOrderId) {
      const existing = inMemoryOrders.find((o) => o.orderId === draft.finalOrderId);
      if (existing) return existing;
    }

    const orderId = allocateNextOrderNumber();
    const nowIso = new Date().toISOString();
    const carriedInvoiceNumber =
      draft.invoiceNumber ||
      findInvoiceRecordForEntity({ draftId: draft.draftId })?.invoiceNumber ||
      allocateNextInvoiceNumber();
    draft.invoiceNumber = carriedInvoiceNumber;

    const orderDoc: any = {
      orderId,
      draftId: draft.draftId,
      invoiceNumber: carriedInvoiceNumber,
      orderAccessToken: generateOrderAccessToken(),
      checkoutIdempotencyKey: draft.checkoutIdempotencyKey,
      ...((draft as any).customerUserId ? { customerUserId: (draft as any).customerUserId } : {}),
      customerName: draft.customerName,
      fullName: draft.fullName,
      customerPhone: draft.customerPhone,
      phone: draft.phone,
      customerEmail: draft.customerEmail,
      email: draft.email,
      address: draft.address,
      district: draft.district,
      shippingAddress: draft.shippingAddress,
      countryCode: draft.countryCode,
      countryName: draft.countryName,
      carriers: draft.carriers,
      currency: draft.currency,
      isRentalOrder: draft.isRentalOrder,
      ...(draft.rentalBreakdown ? { rentalBreakdown: draft.rentalBreakdown } : {}),
      codAvailable: draft.codAvailable,
      codAdvanceRequiredAmount: draft.codAdvanceRequiredAmount,
      codRemainingOnDeliveryAmount: draft.codRemainingOnDeliveryAmount,
      paymentMethod: opts.paymentMethod,
      paymentStatus: opts.paymentStatus,
      fulfillmentStatus: "Pending",
      paidAmount: 0,
      remainingBalanceAmount: draft.orderTotalAmount,
      paidAmountBdt: 0,
      remainingBalanceBdt: draft.orderTotalBdt,
      codAmountToCollectBdt:
        opts.paymentMethod === "cod" ? draft.codRemainingOnDeliveryAmount || draft.orderTotalBdt : 0,
      trxId: opts.trxId || "",
      senderBankName: opts.senderBankName || "",
      senderNumber: opts.senderNumber || "",
      productId: draft.productId,
      kitName: draft.kitName,
      productName: draft.productName,
      servicePlanId: (draft as any).servicePlanId ?? null,
      servicePlanName: (draft as any).servicePlanName ?? null,
      servicePlanFeeBdt: Number((draft as any).servicePlanFeeBdt || 0),
      items: draft.items,
      unitPrice: draft.items[0]?.unitPrice ?? draft.subtotalAmount,
      quantity: draft.quantity,
      subtotal: draft.subtotalAmount,
      subtotalBdt: draft.subtotalBdt,
      shippingFee: draft.shippingFeeAmount,
      shippingFeeBdt: draft.shippingFeeBdt,
      discount: 0,
      totalAmount: draft.orderTotalAmount,
      orderTotalAmount: draft.orderTotalAmount,
      orderTotalBdt: draft.orderTotalBdt,
      price: draft.orderTotalAmount,
      displayCurrency: draft.displayCurrency,
      estimatedConvertedTotal: draft.estimatedConvertedTotal,
      status: opts.orderStatus,
      source: draft.isRentalOrder ? "rental_checkout" : draft.items.length > 1 ? "cart_checkout" : "promos_or_dslink",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // Carry invoiceNumber forward onto any existing DSLinkInvoiceRecord for this draft
    const existingInv = findInvoiceRecordForEntity({
      invoiceNumber: carriedInvoiceNumber,
      draftId: draft.draftId,
    });
    if (existingInv) {
      existingInv.orderId = orderId;
      existingInv.updatedAt = nowIso;
    }

    inMemoryOrders.unshift(orderDoc);
    draft.status = "converted_to_order";
    draft.finalOrderId = orderId;
    draft.updatedAt = nowIso;
    return orderDoc;
  };

  // ============================================================================
  // ATOMIC PAYMENT VERIFICATION & ORDER FINALIZATION (ADMIN + STRIPE WEBHOOK)
  // ============================================================================
  const finalizeVerifiedPaymentRequest = async (params: {
    reqRec: ServerPaymentRequestRecord;
    verifiedBy: string;
    methodOverride?: DSLinkPayMethod;
    trxId?: string;
    verifiedAmount?: number;
    note?: string;
    isStripeVerified?: boolean;
    fundsReceivedConfirmed?: boolean;
    ip?: string;
  }): Promise<{
    ok: boolean;
    httpStatus: number;
    error?: string;
    order?: any;
    emailJob?: DSLinkPayEmailJob | null;
    adminEmailJob?: DSLinkPayEmailJob | null;
    invoiceRevision?: DSLinkInvoiceRevision;
    verifiedAmount?: number;
  }> => withPaymentLock(`pay:${params.reqRec.id}`, async () => {
    const { reqRec } = params;
    if (reqRec.status === "paid") {
      return {
        ok: false,
        httpStatus: 409,
        error: "This payment request is already verified and marked paid.",
      };
    }
    if (reqRec.status === "revoked" || reqRec.status === "cancelled" || reqRec.status === "expired") {
      return {
        ok: false,
        httpStatus: 409,
        error: `Cannot verify a ${reqRec.status} payment request. Reissue a new link if needed.`,
      };
    }

    const ctx = resolveRequestContext(reqRec);
    if (!ctx.order && !ctx.draft && !ctx.subscriberInvoice && !reqRec.isManualPaymentLink) {
      return {
        ok: false,
        httpStatus: 404,
        error: "Associated checkout draft, order, or subscriber invoice not found.",
      };
    }

    // Duplicate transaction ID verification guard (never credit the same verified TrxID twice)
    const finalTrxRaw = String(params.trxId || reqRec.submittedTrxId || "").trim();
    const normTrx = finalTrxRaw ? normalizeTrxId(finalTrxRaw) : "";
    if (normTrx) {
      const conflict = findDuplicateTrxIdConflict(normTrx, {
        excludeRequestId: reqRec.id,
        excludeOrderId: ctx.order?.orderId,
      });
      if (conflict) {
        return {
          ok: false,
          httpStatus: 409,
          error: `Duplicate verified Transaction ID detected (already used on #${conflict.conflictOrderId}).`,
        };
      }
      reqRec.submittedTrxId = finalTrxRaw.slice(0, 64);
      reqRec.normalizedTrxId = normTrx;
    }

    // If this payment request belongs to a Subscriber Billing Invoice, reconcile it once to that subscriber invoice!
    if (ctx.subscriberInvoice) {
      const nowIso = new Date().toISOString();
      const verifiedAmt =
        typeof params.verifiedAmount === "number" &&
        Number.isFinite(params.verifiedAmount) &&
        params.verifiedAmount > 0
          ? roundCurrencyAmount(params.verifiedAmount, reqRec.currency)
          : reqRec.requestedAmount;

      reqRec.status = "paid";
      if (params.methodOverride) reqRec.submittedMethod = params.methodOverride;
      if (params.isStripeVerified) {
        reqRec.submittedMethod = "card";
        reqRec.selectedInstitutionId = "stripe-card";
        reqRec.selectedInstitutionName = "Card (Stripe)";
        reqRec.stripePaymentStatus = "paid";
      }
      reqRec.submittedAt = reqRec.submittedAt || nowIso;
      reqRec.verifiedAt = nowIso;
      reqRec.verifiedBy = params.verifiedBy;
      reqRec.verifiedAmount = verifiedAmt;
      reqRec.verifiedAmountBdt =
        reqRec.currency === "BDT"
          ? Math.round(verifiedAmt)
          : reqRec.requestedAmountBdt;
      reqRec.rejectionReason = undefined;
      if (params.note) reqRec.note = String(params.note).trim().slice(0, 200);
      reqRec.updatedAt = nowIso;

      const payRef = String(
        reqRec.stripePaymentIntentId ||
          reqRec.submittedTrxId ||
          reqRec.stripeSessionId ||
          reqRec.id
      ).trim();

      await applyPaymentToSubscriberInvoice({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(),
        invoiceId: ctx.subscriberInvoice.id,
        amount: verifiedAmt,
        method: params.isStripeVerified
          ? "DSLink Pay · Card (Stripe)"
          : reqRec.submittedMethod === "bank_transfer"
          ? `DSLink Pay · Bank (${reqRec.selectedInstitutionName || "Bangla QR"})`
          : `DSLink Pay · MFS (${reqRec.selectedInstitutionName || "Bangla QR"})`,
        transactionReference: payRef,
        recordedBy: params.verifiedBy,
        notes: params.note,
        eventUniquenessKey: `DSLINK_PAY:${reqRec.id}:${payRef}`,
        applyTenPercentRule: true,
      });

      persistLocalStore();
      return {
        ok: true,
        httpStatus: 200,
        order: ctx.entity,
        verifiedAmount: verifiedAmt,
      };
    }

    // Standalone Manual Payment Link reconciliation (marks invoice & link PAID and blocks double payment)
    if (reqRec.isManualPaymentLink && reqRec.manualLink) {
      const nowIso = new Date().toISOString();
      const verifiedAmt = reqRec.requestedAmount;
      reqRec.status = "paid";
      if (params.methodOverride) reqRec.submittedMethod = params.methodOverride;
      if (params.isStripeVerified) {
        reqRec.submittedMethod = "card";
        reqRec.selectedInstitutionId = "stripe-card";
        reqRec.selectedInstitutionName = "Card (Stripe)";
        reqRec.stripePaymentStatus = "paid";
      }
      reqRec.submittedAt = reqRec.submittedAt || nowIso;
      reqRec.verifiedAt = nowIso;
      reqRec.verifiedBy = params.verifiedBy;
      reqRec.verifiedAmount = verifiedAmt;
      reqRec.verifiedAmountBdt = Math.round(verifiedAmt);
      reqRec.rejectionReason = undefined;
      if (params.note) reqRec.note = String(params.note).trim().slice(0, 200);
      reqRec.updatedAt = nowIso;
      if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
      reqRec.reviewHistory.push({
        at: nowIso,
        action: params.isStripeVerified ? "stripe_paid" : "approved",
        actor: params.verifiedBy,
        expectedAmount: reqRec.requestedAmount,
        verifiedAmount: verifiedAmt,
        reference: reqRec.stripePaymentIntentId || reqRec.submittedTrxId || reqRec.stripeSessionId,
        note: params.note || "Manual payment link marked as Paid",
      });
      issueCheckoutConfirmationRef(reqRec, ctx.entity, params.isStripeVerified ? "card" : "manual");
      await persistPaymentRequestRecord(reqRec);
      persistLocalStore();
      return {
        ok: true,
        httpStatus: 200,
        order: ctx.entity,
        verifiedAmount: verifiedAmt,
      };
    }

    // Atomically create EXACTLY ONE final order if this payment request is linked to a draft
    let order = ctx.order;
    if (!order && ctx.draft) {
      order = createFinalOrderFromDraft(ctx.draft, {
        paymentMethod: params.isStripeVerified
          ? "stripe"
          : params.methodOverride || reqRec.submittedMethod || "bangla_qr",
        paymentStatus: params.isStripeVerified ? "Paid (Stripe Verified)" : "Paid",
        orderStatus: "Confirmed",
        trxId: reqRec.submittedTrxId,
        senderBankName: reqRec.selectedInstitutionName,
        senderNumber: reqRec.senderHint,
      });
      reqRec.orderId = order.orderId;
      reqRec.requestRef = order.orderId;
    }

    if (!order) {
      return { ok: false, httpStatus: 500, error: "Could not materialize order for payment." };
    }

    // Ensure order carries a unique sequential invoiceNumber (reusing existing invoice number for balance payments)
    if (!order.invoiceNumber) {
      order.invoiceNumber =
        ctx.draft?.invoiceNumber ||
        reqRec.invoiceNumber ||
        findInvoiceRecordForEntity({ orderId: order.orderId, draftId: ctx.draft?.draftId })?.invoiceNumber ||
        allocateNextInvoiceNumber();
    }
    reqRec.invoiceNumber = order.invoiceNumber;

    const currency = reqRec.currency;
    const nowIso = new Date().toISOString();

    let verifiedAmt = reqRec.requestedAmount;
    const expectedAmt = reqRec.requestedAmount;
    if (reqRec.paymentType !== "subscription") {
      const preSummary = recomputeOrderPaymentSummary(order);
      if (typeof params.verifiedAmount === "number" && Number.isFinite(params.verifiedAmount) && params.verifiedAmount > 0) {
        verifiedAmt = roundCurrencyAmount(
          Math.min(preSummary.remainingBalanceAmount || reqRec.requestedAmount, params.verifiedAmount),
          currency
        );
      } else {
        verifiedAmt = roundCurrencyAmount(
          Math.min(preSummary.remainingBalanceAmount || reqRec.requestedAmount, reqRec.requestedAmount),
          currency
        );
      }
    } else if (typeof params.verifiedAmount === "number" && Number.isFinite(params.verifiedAmount) && params.verifiedAmount > 0) {
      verifiedAmt = roundCurrencyAmount(params.verifiedAmount, currency);
    }

    const amountMismatch = Math.abs(verifiedAmt - expectedAmt) > (currency === "USD" ? 0.01 : 0.5);
    reqRec.reconciliationRequired = amountMismatch;
    reqRec.reconciliationNote = amountMismatch
      ? `Expected ${formatPayAmount(expectedAmt, currency)}, verified ${formatPayAmount(verifiedAmt, currency)}. Flagged for reconciliation.`
      : undefined;

    reqRec.status = "paid";
    if (params.methodOverride) reqRec.submittedMethod = params.methodOverride;
    if (params.isStripeVerified) {
      reqRec.submittedMethod = "card";
      reqRec.selectedInstitutionId = "stripe-card";
      reqRec.selectedInstitutionName = "Card (Stripe)";
      reqRec.stripePaymentStatus = "paid";
    }
    reqRec.submittedAt = reqRec.submittedAt || nowIso;
    reqRec.verifiedAt = nowIso;
    reqRec.verifiedBy = params.verifiedBy;
    reqRec.verifiedAmount = verifiedAmt;
    reqRec.verifiedAmountBdt = currency === "BDT" ? Math.round(verifiedAmt) : reqRec.requestedAmountBdt;
    reqRec.rejectionReason = undefined;
    if (params.note) reqRec.note = String(params.note).trim().slice(0, 200);
    reqRec.updatedAt = nowIso;
    if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
    reqRec.reviewHistory.push({
      at: nowIso,
      action: amountMismatch ? "reconciled" : params.isStripeVerified ? "stripe_paid" : "approved",
      actor: params.verifiedBy,
      expectedAmount: expectedAmt,
      verifiedAmount: verifiedAmt,
      amountMismatch,
      reference: reqRec.stripePaymentIntentId || reqRec.submittedTrxId || reqRec.stripeSessionId,
      note: params.note || reqRec.reconciliationNote,
    });
    issueCheckoutConfirmationRef(reqRec, order, params.isStripeVerified ? "card" : "manual");

    if (reqRec.submittedTrxId) {
      order.trxId = reqRec.submittedTrxId;
    }
    if (params.isStripeVerified) {
      order.paymentMethod = "stripe";
    } else if (reqRec.submittedMethod) {
      order.paymentMethod = reqRec.submittedMethod;
    }

    let badge: DSLinkInvoiceStatusBadge = "PAID";
    let verifiedReceivedTotal = verifiedAmt;
    let remainingBalanceTotal = 0;
    let currentDueNow = 0;

    if (reqRec.paymentType === "subscription") {
      // Apply verified rental subscription directly to the SAME rental order (never create a second order)
      order.subscriptionPaymentStatus = "Paid";
      order.activeSubscriptionPlanId = reqRec.subscriptionPlanId || "bd_residential_standard";
      order.activeSubscriptionPlan = reqRec.subscriptionPlanName || "Bangladesh Residential Standard";
      order.subscriptionBillingPeriod = reqRec.subscriptionBillingPeriod || nowIso.slice(0, 7);
      order.subscriptionPaidAt = nowIso;
      if (!Array.isArray(order.paidSubscriptionPeriods)) {
        order.paidSubscriptionPeriods = [];
      }
      if (!order.paidSubscriptionPeriods.includes(order.subscriptionBillingPeriod)) {
        order.paidSubscriptionPeriods.push(order.subscriptionBillingPeriod);
      }
      order.updatedAt = nowIso;
      badge = "PAID";
      verifiedReceivedTotal = verifiedAmt;
      remainingBalanceTotal = 0;
      currentDueNow = 0;
    } else {
      const updatedSummary = recomputeOrderPaymentSummary(order);
      if (params.isStripeVerified && updatedSummary.remainingBalanceAmount === 0) {
        order.paymentStatus = "Paid (Stripe Verified)";
        order.status = "Confirmed";
      }
      verifiedReceivedTotal = updatedSummary.paidAmount;
      remainingBalanceTotal = updatedSummary.remainingBalanceAmount;
      currentDueNow = updatedSummary.remainingBalanceAmount;
      badge = updatedSummary.remainingBalanceAmount > 0 ? "PARTIALLY PAID" : "PAID";
    }

    // Update any attached payment proofs to verified & append Supabase payment audit log
    if (Array.isArray(reqRec.paymentProofs) && reqRec.paymentProofs.length > 0) {
      reqRec.paymentProofs = reqRec.paymentProofs.map((p) => ({
        ...p,
        status: "verified",
        verifiedBy: params.verifiedBy,
        verifiedAt: nowIso,
      }));
    }
    for (const proof of inMemoryPaymentProofs) {
      if (proof.paymentRequestId === reqRec.id) {
        proof.orderId = order.orderId;
        proof.status = "verified";
        proof.verifiedBy = params.verifiedBy;
        proof.verifiedAt = nowIso;
        proof.updatedAt = nowIso;
      }
    }

    // Commit verified payment & order state FIRST so a PDF or email error can never undo a verified payment
    persistLocalStore();
    await persistOrderToSupabase(order);
    if (ctx.draft) {
      await persistCheckoutDraftToSupabase(ctx.draft);
    }
    await persistPaymentRequestToSupabase(reqRec);
    await updatePaymentProofStatusInSupabase({
      paymentRequestId: reqRec.id,
      orderId: order.orderId,
      status: "verified",
      verifiedBy: params.verifiedBy,
    });
    await persistPaymentAuditLogToSupabase({
      paymentRequestId: reqRec.id,
      orderId: order.orderId,
      draftId: reqRec.draftId,
      eventType: params.isStripeVerified ? "stripe_payment_verified" : "staff_payment_verified",
      actor: params.verifiedBy,
      previousStatus: "under_review",
      nextStatus: "paid",
      expectedAmount: expectedAmt,
      verifiedAmount: verifiedAmt,
      currency,
      paymentMethod: params.isStripeVerified ? "stripe" : reqRec.submittedMethod || "bangla_qr",
      reference: String(
        reqRec.stripePaymentIntentId || reqRec.submittedTrxId || reqRec.stripeSessionId || ""
      ).trim(),
      metadata: { amountMismatch, note: params.note || null },
    });

    const paymentReference = String(
      reqRec.stripePaymentIntentId || reqRec.submittedTrxId || reqRec.stripeSessionId || ""
    ).trim();

    let revisionRecord: DSLinkInvoiceRevision | undefined;
    let customerJob: DSLinkPayEmailJob | undefined;
    let adminJob: DSLinkPayEmailJob | undefined;

    try {
      // Generate & save the updated A4 PDF Invoice Revision carrying the same invoiceNumber forward
      const issued = await issueOrUpdateInvoiceRevision({
        invoicesStore: inMemoryInvoices,
        entity: order,
        order,
        draft: ctx.draft,
        paymentRequest: reqRec,
        triggerEvent: reqRec.paymentType === "subscription" ? "subscription_billed" : "payment_verified",
        paymentStatusBadge: badge,
        verifiedAmountReceived: verifiedReceivedTotal,
        currentAmountDue: currentDueNow,
        remainingBalanceAmount: remainingBalanceTotal,
        submittedTrxId: reqRec.submittedTrxId,
        submittedProviderName: reqRec.selectedInstitutionName,
        paymentMethodLabel: params.isStripeVerified
          ? "Card (Stripe)"
          : reqRec.submittedMethod === "bank_transfer"
          ? "Bank Transfer / Bangla QR"
          : "MFS / Bangla QR",
        paidAt: nowIso,
        paymentReference: paymentReference || undefined,
      });
      revisionRecord = issued.revisionRecord;
      persistLocalStore();

      recordAuditLog(
        params.isStripeVerified ? "stripe_dslink_pay_verified" : "admin_dslink_pay_verified",
        params.verifiedBy,
        order.orderId,
        {
          paymentRequestId: reqRec.id,
          draftId: reqRec.draftId || null,
          invoiceNumber: issued.invoiceRecord.invoiceNumber,
          invoiceRevision: issued.revisionRecord.revision,
          paymentStatusBadge: badge,
          paymentType: reqRec.paymentType,
          verifiedAmount: verifiedAmt,
          currency,
          trxId: reqRec.submittedTrxId || null,
          paymentReference: paymentReference || null,
        },
        params.ip || "server"
      );

      // Combined Payment Verified + Order Confirmed email per recipient (1 customer + 1 admin)
      const recipientEmail = String(order.email || order.customerEmail || ctx.draft?.email || "").trim();
      const customerMail = buildInvoiceTransactionalEmailContent({
        eventType: "payment_verified",
        recipientRole: "customer",
        revision: issued.revisionRecord,
        order,
        paymentRequest: reqRec,
      });
      const adminMail = buildInvoiceTransactionalEmailContent({
        eventType: "payment_verified",
        recipientRole: "admin",
        revision: issued.revisionRecord,
        order,
        paymentRequest: reqRec,
      });

      const emailRes = await enqueueTransactionalEmailPair({
        eventType: "payment_verified",
        recordId: reqRec.id,
        requestRef: order.orderId,
        paymentRequestId: reqRec.id,
        orderId: order.orderId,
        draftId: reqRec.draftId,
        customerEmail: recipientEmail,
        customerSubject: customerMail.subject,
        customerHtml: customerMail.html,
        adminSubject: adminMail.subject,
        adminHtml: adminMail.html,
        invoiceRevision: issued.revisionRecord,
        pdfBuffer: issued.pdfBuffer,
      });
      customerJob = emailRes.customerJob;
      adminJob = emailRes.adminJob;
    } catch (invoiceOrEmailErr: any) {
      recordAuditLog(
        "payment_verified_invoice_or_email_error",
        params.verifiedBy,
        order.orderId,
        {
          paymentRequestId: reqRec.id,
          error: invoiceOrEmailErr?.message || "Invoice or email dispatch error after verified payment",
        },
        params.ip || "server"
      );
    }

    return {
      ok: true,
      httpStatus: 200,
      order,
      emailJob: customerJob,
      adminEmailJob: adminJob,
      invoiceRevision: revisionRecord,
      verifiedAmount: verifiedAmt,
    };
  });

  onDSLinkPayRequestPaidViaStripe = async (reqRec, _order, paymentRef) => {
    const res = await finalizeVerifiedPaymentRequest({
      reqRec,
      verifiedBy: "stripe_webhook",
      methodOverride: "card",
      trxId: paymentRef.slice(0, 64),
      verifiedAmount: reqRec.requestedAmount,
      isStripeVerified: true,
      ip: "stripe",
    });
    return res.order;
  };

  onDirectOrderPaidViaStripe = async (order, session) => {
    if (!order) return;
    try {
      const nowIso = order.stripeVerifiedAt || new Date().toISOString();
      const currency = getOrderCurrency(order);
      const totalAmt = roundCurrencyAmount(
        Number(order.orderTotalAmount ?? order.totalAmount ?? order.price ?? 0) || 0,
        currency
      );
      const paymentReference =
        typeof session?.payment_intent === "string" && session.payment_intent.trim()
          ? session.payment_intent.trim()
          : String(order.stripePaymentIntentId || session?.id || order.stripeSessionId || "").trim();

      const { revisionRecord, pdfBuffer } = await issueOrUpdateInvoiceRevision({
        invoicesStore: inMemoryInvoices,
        entity: order,
        order,
        triggerEvent: "payment_verified",
        paymentStatusBadge: "PAID",
        verifiedAmountReceived: totalAmt,
        currentAmountDue: 0,
        remainingBalanceAmount: 0,
        submittedTrxId: paymentReference || undefined,
        submittedProviderName: "Card (Stripe)",
        paymentMethodLabel: "Card (Stripe)",
        paidAt: nowIso,
        paymentReference: paymentReference || undefined,
      });
      persistLocalStore();

      const recipientEmail = String(order.email || order.customerEmail || "").trim();
      const customerMail = buildInvoiceTransactionalEmailContent({
        eventType: "payment_verified",
        recipientRole: "customer",
        revision: revisionRecord,
        order,
      });
      const adminMail = buildInvoiceTransactionalEmailContent({
        eventType: "payment_verified",
        recipientRole: "admin",
        revision: revisionRecord,
        order,
      });

      await enqueueTransactionalEmailPair({
        eventType: "payment_verified",
        recordId: order.orderId,
        requestRef: order.orderId,
        orderId: order.orderId,
        customerEmail: recipientEmail,
        customerSubject: customerMail.subject,
        customerHtml: customerMail.html,
        adminSubject: adminMail.subject,
        adminHtml: adminMail.html,
        invoiceRevision: revisionRecord,
        pdfBuffer,
      });
    } catch (err: any) {
      recordAuditLog(
        "stripe_direct_order_invoice_or_email_error",
        "stripe_webhook",
        order.orderId,
        { error: err?.message || "Direct order invoice/email failed after payment verification" },
        "stripe"
      );
    }
  };

  const evaluateRequestExpiry = (reqRec: ServerPaymentRequestRecord): boolean => {
    if (reqRec.status === "pending" || reqRec.status === "rejected") {
      const expMs = Date.parse(reqRec.expiresAt);
      if (Number.isFinite(expMs) && Date.now() > expMs) {
        reqRec.status = "expired";
        reqRec.updatedAt = new Date().toISOString();
        persistLocalStore();
        return true;
      }
    }
    return false;
  };

  const findDuplicateTrxIdConflict = (
    normalized: string,
    opts?: { excludeRequestId?: string; excludeOrderId?: string }
  ): { conflictOrderId: string; conflictRequestId?: string } | null => {
    if (!normalized) return null;
    const reqConflict = inMemoryPaymentRequests.find(
      (r) =>
        r.id !== opts?.excludeRequestId &&
        (r.status === "under_review" || r.status === "paid") &&
        r.normalizedTrxId === normalized
    );
    if (reqConflict) {
      return {
        conflictOrderId: reqConflict.orderId || reqConflict.requestRef,
        conflictRequestId: reqConflict.id,
      };
    }
    const orderConflict = inMemoryOrders.find((o) => {
      if (opts?.excludeOrderId && o.orderId === opts.excludeOrderId) return false;
      const orderNorm = normalizeTrxId(o.trxId);
      if (!orderNorm || orderNorm !== normalized) return false;
      const st = String(o.paymentStatus || "").toLowerCase();
      return st.includes("paid") || st.includes("verif") || st.includes("review");
    });
    if (orderConflict) {
      return { conflictOrderId: orderConflict.orderId };
    }
    return null;
  };

  const revokeActivePaymentRequestsForOrder = (
    orderId: string,
    reason: string,
    replacedById?: string,
    opts?: { includeSubscriptions?: boolean }
  ): number => {
    const now = new Date().toISOString();
    let count = 0;
    for (const r of inMemoryPaymentRequests) {
      if (
        r.orderId === orderId &&
        (opts?.includeSubscriptions ? true : r.paymentType !== "subscription") &&
        (r.status === "pending" || r.status === "rejected")
      ) {
        r.status = "revoked";
        r.revokedReason = reason;
        if (replacedById) r.replacedById = replacedById;
        r.updatedAt = now;
        count += 1;
      }
    }
    return count;
  };

  const buildEntityItemsSummary = (entity: any, currency: DSLinkPayCurrency) => {
    if (Array.isArray(entity?.items) && entity.items.length > 0) {
      return entity.items.map((it: any) => ({
        productId: String(it.productId || entity.productId || "starlink-kit"),
        name: String(it.name || entity.productName || "Starlink Kit"),
        ...(it.variantLabel ? { variantLabel: String(it.variantLabel) } : {}),
        ...(it.productClass ? { productClass: it.productClass } : {}),
        quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
        unitPrice: roundCurrencyAmount(Number(it.unitPrice ?? entity.unitPrice ?? 0) || 0, currency),
        lineTotal: roundCurrencyAmount(
          Number(
            it.lineTotal ??
              (Number(it.unitPrice ?? entity.unitPrice ?? 0) * Math.max(1, Number(it.quantity) || 1))
          ) || 0,
          currency
        ),
        currency,
      }));
    }
    const qty = Math.max(1, Math.round(Number(entity?.quantity) || 1));
    const unit = roundCurrencyAmount(
      Number(entity?.unitPrice ?? entity?.subtotalAmount ?? entity?.subtotal ?? entity?.totalAmount ?? 0) || 0,
      currency
    );
    return [
      {
        productId: String(entity?.productId || "starlink-kit"),
        name: String(entity?.productName || "Starlink Kit"),
        quantity: qty,
        unitPrice: unit,
        lineTotal: roundCurrencyAmount(unit * qty, currency),
        currency,
      },
    ];
  };

  const computeLiveEligibleMethodsForRequest = (
    reqRec: ServerPaymentRequestRecord,
    entity: any
  ): { eligibleMethods: DSLinkPayMethod[]; stripeCardEnabled: boolean; cardUnavailableForDestination: boolean } => {
    const countryCode = normalizeCountryCode(entity?.countryCode || "BD");
    const isBangladesh = countryCode === "BD";
    const stripeActive =
      isStripeConfiguredAndEnabled() &&
      Boolean(topUpConfig.paymentMethods.card?.enabled);
    const anyWalletEnabled = (["bkash", "nagad", "upay", "rocket"] as const).some(
      (id) => Boolean(topUpConfig.paymentMethods[id]?.enabled)
    );
    const bankEnabled =
      Boolean(topUpConfig.paymentMethods.bank_transfer?.enabled) &&
      Boolean(getNpsbCityBankConfig().available || getBankTransferConfig().directAccountConfigured);
    const acceptsNow = reqRec.status === "pending" || reqRec.status === "rejected";
    const stripeCardEnabled = stripeActive && acceptsNow;

    const orderTotal = roundCurrencyAmount(
      Number(entity?.orderTotalAmount ?? entity?.totalAmount ?? reqRec.requestedAmount) || 0,
      reqRec.currency
    );
    const remaining =
      typeof entity?.remainingBalanceAmount === "number"
        ? entity.remainingBalanceAmount
        : orderTotal;

    const rawMethods = computeEligibleMethodsForPaymentRequest({
      countryCode,
      currency: reqRec.currency,
      isRentalOrder: isOrderRental(entity),
      paymentType:
        reqRec.paymentPlanMode === "advance_30" &&
        !isOrderRental(entity) &&
        Boolean(entity?.codAvailable) &&
        countryCode === "BD" &&
        reqRec.currency === "BDT"
          ? "full"
          : reqRec.paymentType,
      codAvailable:
        !reqRec.isManualPaymentLink && Boolean(entity?.codAvailable) && !isOrderRental(entity),
      requestedAmount:
        reqRec.paymentPlanMode === "advance_30" &&
        !reqRec.isManualPaymentLink &&
        !isOrderRental(entity) &&
        Boolean(entity?.codAvailable) &&
        countryCode === "BD" &&
        reqRec.currency === "BDT"
          ? remaining
          : reqRec.requestedAmount,
      remainingBalanceAmount: remaining,
      stripeCardEnabled: stripeActive,
    });
    const methods = rawMethods.filter((m) => {
      if (m === "bangla_qr") return anyWalletEnabled;
      if (m === "bank_transfer") return bankEnabled;
      if (m === "card") return stripeActive;
      return true;
    });

    return {
      eligibleMethods: methods,
      stripeCardEnabled,
      cardUnavailableForDestination: (!isBangladesh || reqRec.currency === "USD") && !stripeActive,
    };
  };

  const toPublicPaymentRequest = (
    reqRec: ServerPaymentRequestRecord,
    order?: any,
    draft?: ServerCheckoutDraft
  ): DSLinkPayRequestPublic => {
    evaluateRequestExpiry(reqRec);
    const entity = order || draft;
    const currency: DSLinkPayCurrency = reqRec.currency === "USD" ? "USD" : "BDT";
    const countryCode = normalizeCountryCode(entity?.countryCode || "BD");
    const countryName = String(entity?.countryName || getCountryConfig(countryCode).name);

    let paidAmount = 0;
    let remainingBalanceAmount = reqRec.requestedAmount;
    let orderTotalAmount = roundCurrencyAmount(
      Number(entity?.orderTotalAmount ?? entity?.totalAmount ?? entity?.price ?? reqRec.requestedAmount) || 0,
      currency
    );
    let subtotalAmount = roundCurrencyAmount(
      Number(entity?.subtotalAmount ?? entity?.subtotal ?? orderTotalAmount) || 0,
      currency
    );
    let shippingFeeAmount = roundCurrencyAmount(
      Number(entity?.shippingFeeAmount ?? entity?.shippingFee ?? 0) || 0,
      currency
    );
    let paidAmountBdt = 0;
    let remainingBalanceBdt = reqRec.requestedAmountBdt;
    let orderTotalBdt = Math.max(0, Math.round(Number(entity?.orderTotalBdt ?? entity?.totalAmount ?? reqRec.requestedAmountBdt) || 0));
    let subtotalBdt = Math.max(0, Math.round(Number(entity?.subtotalBdt ?? entity?.subtotal ?? orderTotalBdt) || 0));
    let shippingFeeBdt = Math.max(0, Math.round(Number(entity?.shippingFeeBdt ?? entity?.shippingFee ?? 0) || 0));

    if (order) {
      const summary = recomputeOrderPaymentSummary(order);
      paidAmount = summary.paidAmount;
      remainingBalanceAmount =
        reqRec.paymentType === "subscription"
          ? reqRec.status === "paid"
            ? 0
            : reqRec.requestedAmount
          : summary.remainingBalanceAmount;
      orderTotalAmount =
        reqRec.paymentType === "subscription" ? reqRec.requestedAmount : summary.orderTotalAmount;
      paidAmountBdt = summary.paidAmountBdt;
      remainingBalanceBdt =
        reqRec.paymentType === "subscription"
          ? reqRec.status === "paid"
            ? 0
            : reqRec.requestedAmountBdt
          : summary.remainingBalanceBdt;
    } else if (draft) {
      paidAmount = 0;
      remainingBalanceAmount = draft.orderTotalAmount;
      paidAmountBdt = 0;
      remainingBalanceBdt = draft.orderTotalBdt;
    }

    const remainingAfterThisPaymentAmount =
      reqRec.status === "paid"
        ? remainingBalanceAmount
        : roundCurrencyAmount(Math.max(0, remainingBalanceAmount - reqRec.requestedAmount), currency);
    const remainingAfterThisPaymentBdt =
      reqRec.status === "paid"
        ? remainingBalanceBdt
        : Math.max(0, Math.round(remainingBalanceBdt - reqRec.requestedAmountBdt));

    const items =
      reqRec.paymentType === "subscription"
        ? [
            {
              productId: reqRec.subscriptionPlanId || "rental-subscription",
              name: reqRec.subscriptionPlanName || "Starlink Rental Monthly Subscription",
              variantLabel: reqRec.subscriptionBillingPeriod
                ? `Billing Period: ${reqRec.subscriptionBillingPeriod}`
                : "Monthly Plan",
              productClass: "rental" as const,
              quantity: 1,
              unitPrice: reqRec.requestedAmount,
              lineTotal: reqRec.requestedAmount,
              currency,
            },
          ]
        : buildEntityItemsSummary(entity, currency);

    const productSummary =
      reqRec.paymentType === "subscription"
        ? `${reqRec.subscriptionPlanName || "Starlink Rental Subscription"} (${reqRec.subscriptionBillingPeriod || "Monthly"})`
        : String(entity?.productName || "").trim() ||
          items.map((i: any) => `${i.name} × ${i.quantity}`).join(", ");

    const { eligibleMethods, stripeCardEnabled, cardUnavailableForDestination } =
      computeLiveEligibleMethodsForRequest(reqRec, entity);

    const isDraftOnly = !order && Boolean(draft);
    const rentalBreakdown = reqRec.rentalBreakdown || entity?.rentalBreakdown;
    const subscriberInv = reqRec.subscriberInvoiceId
      ? subscriberBillingStore.invoices.find((i) => i.id === reqRec.subscriberInvoiceId)
      : undefined;

    if (subscriberInv) {
      paidAmount = subscriberInv.paidAmount;
      remainingBalanceAmount = subscriberInv.remainingBalanceAmount;
      orderTotalAmount = subscriberInv.totalAmount;
      subtotalAmount = subscriberInv.subtotalAmount;
    }

    const tenRule =
      subscriberInv &&
      !subscriberInv.topUpTenPercentApplied &&
      subscriberInv.status !== "paid"
        ? computeDSLinkPayTenPercentRule(
            subscriberInv.remainingBalanceAmount,
            subscriberInv.invoiceKind,
            subscriberBillingStore.tenPercentConfig,
            subscriberInv.currency
          )
        : undefined;

    if (reqRec.isManualPaymentLink && reqRec.manualLink) {
      paidAmount = reqRec.status === "paid" ? reqRec.requestedAmount : 0;
      remainingBalanceAmount = reqRec.status === "paid" ? 0 : reqRec.requestedAmount;
      orderTotalAmount = reqRec.requestedAmount;
      subtotalAmount = reqRec.requestedAmount;
      shippingFeeAmount = 0;
      paidAmountBdt = reqRec.status === "paid" ? reqRec.requestedAmountBdt : 0;
      remainingBalanceBdt = reqRec.status === "paid" ? 0 : reqRec.requestedAmountBdt;
      orderTotalBdt = reqRec.requestedAmountBdt;
      subtotalBdt = reqRec.requestedAmountBdt;
      shippingFeeBdt = 0;
    }

    const advancePercent = reqRec.advancePercent || getAdvancePercentConfig();
    const isRental = !reqRec.isManualPaymentLink && isOrderRental(entity);
    const advanceEligible =
      !reqRec.isManualPaymentLink &&
      !isRental &&
      !subscriberInv &&
      reqRec.paymentType !== "subscription" &&
      reqRec.paymentType !== "remaining" &&
      paidAmount === 0 &&
      orderTotalAmount > 0;
    const advanceCalc = computeAdvanceAmountsInMinorUnits(orderTotalAmount, currency, advancePercent);
    const resolvedInvoiceNumber =
      reqRec.invoiceNumber ||
      order?.invoiceNumber ||
      draft?.invoiceNumber ||
      findInvoiceRecordForEntity({ orderId: order?.orderId, draftId: draft?.draftId })?.invoiceNumber;

    // STRICT ZERO-PII PUBLIC PAYLOAD: No customer name, phone, email, address, or senderHint.
    return {
      id: reqRec.id,
      token: reqRec.token,
      requestRef: reqRec.orderId || reqRec.requestRef || reqRec.draftId || reqRec.id,
      orderId: reqRec.orderId || "",
      ...(resolvedInvoiceNumber ? { invoiceNumber: resolvedInvoiceNumber } : {}),
      ...(reqRec.draftId ? { draftId: reqRec.draftId } : {}),
      isDraftOnly,
      items,
      productSummary,
      currency,
      subtotalAmount:
        subscriberInv
          ? subscriberInv.subtotalAmount
          : reqRec.paymentType === "subscription"
          ? reqRec.requestedAmount
          : subtotalAmount,
      shippingFeeAmount: reqRec.paymentType === "subscription" ? 0 : shippingFeeAmount,
      orderTotalAmount,
      paidAmount,
      remainingBalanceAmount,
      requestedAmount: reqRec.requestedAmount,
      requestedAmountMinor: reqRec.requestedAmountMinor,
      remainingAfterThisPaymentAmount:
        subscriberInv && tenRule?.ruleApplied
          ? tenRule.remainingAfterPayableNowAmount
          : remainingAfterThisPaymentAmount,
      paymentPlanMode:
        reqRec.paymentPlanMode || (reqRec.paymentType === "advance" ? "advance_30" : "full"),
      advanceEligible,
      advancePercent,
      advanceAmount: advanceCalc.advanceAmount,
      remainingAfterAdvanceAmount: advanceCalc.remainingAfterAdvanceAmount,
      subtotalBdt: reqRec.paymentType === "subscription" ? reqRec.requestedAmountBdt : subtotalBdt,
      shippingFeeBdt: reqRec.paymentType === "subscription" ? 0 : shippingFeeBdt,
      orderTotalBdt: reqRec.paymentType === "subscription" ? reqRec.requestedAmountBdt : orderTotalBdt,
      paidAmountBdt,
      remainingBalanceBdt,
      requestedAmountBdt: reqRec.requestedAmountBdt,
      remainingAfterThisPaymentBdt,
      paymentType: reqRec.paymentType,
      status: reqRec.status,
      eligibleMethods,
      stripeCardEnabled,
      ...(stripeCardEnabled ? { stripePublishableKey: getStripePublishableKey() } : {}),
      cardUnavailableForDestination,
      ...(reqRec.stripePaymentStatus ? { stripePaymentStatus: reqRec.stripePaymentStatus } : {}),
      isRentalOrder: isRental,
      ...(reqRec.isManualPaymentLink && reqRec.manualLink
        ? {
            isManualPaymentLink: true,
            manualPaymentCategory: reqRec.manualLink.paymentCategory,
            manualPaymentPurpose: reqRec.manualLink.paymentPurpose,
            ...(reqRec.manualLink.kitNumber ? { manualKitNumber: reqRec.manualLink.kitNumber } : {}),
            manualCustomerName: reqRec.manualLink.customerName,
          }
        : {}),
      ...(rentalBreakdown ? { rentalBreakdown } : {}),
      ...((entity as any)?.servicePlanId || (rentalBreakdown as any)?.monthlyPlanId
        ? {
            servicePlanId: String(
              (entity as any)?.servicePlanId || (rentalBreakdown as any)?.monthlyPlanId
            ),
          }
        : {}),
      ...((entity as any)?.servicePlanName || (rentalBreakdown as any)?.monthlyPlanName
        ? {
            servicePlanName: String(
              (entity as any)?.servicePlanName || (rentalBreakdown as any)?.monthlyPlanName
            ),
          }
        : {}),
      ...(Number((entity as any)?.servicePlanFeeBdt || (rentalBreakdown as any)?.monthlyPlanFeeBdt || 0) > 0
        ? {
            servicePlanFeeBdt: Number(
              (entity as any)?.servicePlanFeeBdt || (rentalBreakdown as any)?.monthlyPlanFeeBdt
            ),
          }
        : {}),
      ...(reqRec.subscriptionPlanId ? { subscriptionPlanId: reqRec.subscriptionPlanId } : {}),
      ...(reqRec.subscriptionPlanName ? { subscriptionPlanName: reqRec.subscriptionPlanName } : {}),
      ...(reqRec.subscriptionBillingPeriod
        ? { subscriptionBillingPeriod: reqRec.subscriptionBillingPeriod }
        : {}),
      ...(typeof reqRec.codAdvanceRequiredAmount === "number" && reqRec.codAdvanceRequiredAmount > 0
        ? {
            codAdvanceRequiredAmount: reqRec.codAdvanceRequiredAmount,
            codRemainingOnDeliveryAmount: reqRec.codRemainingOnDeliveryAmount ?? 0,
          }
        : {}),
      countryCode,
      countryName,
      ...(reqRec.submittedMethod ? { submittedMethod: reqRec.submittedMethod } : {}),
      ...(reqRec.submittedTrxId ? { submittedTrxId: reqRec.submittedTrxId } : {}),
      ...(reqRec.senderBankName ? { senderBankName: reqRec.senderBankName } : {}),
      ...(reqRec.selectedInstitutionId ? { selectedInstitutionId: reqRec.selectedInstitutionId } : {}),
      ...(reqRec.selectedInstitutionName ? { selectedInstitutionName: reqRec.selectedInstitutionName } : {}),
      ...(reqRec.rejectionReason ? { rejectionReason: reqRec.rejectionReason } : {}),
      ...(reqRec.cancellationReason ? { cancellationReason: reqRec.cancellationReason } : {}),
      ...(reqRec.reconciliationRequired ? { reconciliationRequired: true } : {}),
      ...(reqRec.reconciliationNote ? { reconciliationNote: reqRec.reconciliationNote } : {}),
      ...(reqRec.confirmationRef ? { confirmationRef: reqRec.confirmationRef } : {}),
      storefrontReturnUrl: resolvePublicAppOrigin(CANONICAL_PAY_ORIGIN),
      ...(Array.isArray(reqRec.reviewHistory) && reqRec.reviewHistory.length > 0
        ? { reviewHistory: reqRec.reviewHistory }
        : {}),
      ...(Array.isArray(reqRec.paymentProofs) && reqRec.paymentProofs.length > 0
        ? {
            paymentProofs: reqRec.paymentProofs,
            latestPaymentProof: reqRec.paymentProofs[reqRec.paymentProofs.length - 1],
          }
        : {}),
      merchant: {
        name: VERIFIED_BANGLA_QR_MERCHANT_NAME,
        banglaQrMerchantId:
          currency === "BDT" &&
          (eligibleMethods.includes("bangla_qr") || eligibleMethods.includes("bank_transfer"))
            ? VERIFIED_BANGLA_QR_MERCHANT_ID
            : "",
        banglaQrImageUrl:
          currency === "BDT" &&
          (eligibleMethods.includes("bangla_qr") || eligibleMethods.includes("bank_transfer"))
            ? EXACT_BANGLA_QR_IMAGE_URL
            : "",
        supportPhone: VERIFIED_BANGLA_QR_PHONE,
        enabledWalletIds: (["bkash", "nagad", "upay", "rocket"] as const).filter((id) =>
          Boolean(topUpConfig.paymentMethods[id]?.enabled)
        ),
        methodConfig: Object.fromEntries(
          TOP_UP_PAYMENT_METHOD_IDS.map((id) => [
            id,
            {
              id,
              enabled: Boolean(topUpConfig.paymentMethods[id]?.enabled),
              labelEn: topUpConfig.paymentMethods[id]?.labelEn,
              labelBn: topUpConfig.paymentMethods[id]?.labelBn,
              displayLabel: topUpConfig.paymentMethods[id]?.displayLabel,
              accountDetails: topUpConfig.paymentMethods[id]?.accountDetails,
              instructionsEn: topUpConfig.paymentMethods[id]?.instructionsEn,
              instructionsBn: topUpConfig.paymentMethods[id]?.instructionsBn,
            },
          ])
        ),
        ...(currency === "BDT" && eligibleMethods.includes("bank_transfer")
          ? {
              bankTransfer: getBankTransferConfig(),
              npsbCityBank: getNpsbCityBankConfig(),
            }
          : {}),
      },
      expiresAt: reqRec.expiresAt,
      createdAt: reqRec.createdAt,
      updatedAt: reqRec.updatedAt,
      ...(reqRec.submittedAt ? { submittedAt: reqRec.submittedAt } : {}),
      ...(reqRec.verifiedAt ? { verifiedAt: reqRec.verifiedAt } : {}),
      ...(reqRec.revokedReason ? { revokedReason: reqRec.revokedReason } : {}),
      billingPolicyUrl: "/billing-policy",
      whatsappSupportUrl: buildTopUpWhatsAppSupportUrl(
        reqRec.invoiceNumber || reqRec.orderId || reqRec.requestRef || reqRec.id
      ),
      ...(subscriberInv
        ? {
            subscriberInvoiceId: subscriberInv.id,
            subscriberInvoiceUrl: `/invoice/${encodeURIComponent(subscriberInv.id)}${
              subscriberInv.publicAccessToken
                ? `?token=${encodeURIComponent(subscriberInv.publicAccessToken)}`
                : ""
            }`,
            orderCategory: subscriberInv.orderCategory || "subscription",
            starlinkTopUpStatus: subscriberInv.starlinkTopUpStatus || "not_applicable",
            discountAmount: Number(subscriberInv.discountCreditAmount) || 0,
            serviceFeeAmount: Number(subscriberInv.serviceFeeAmount) || 0,
            topUpTenPercentApplied: Boolean(subscriberInv.topUpTenPercentApplied),
            ...(tenRule && tenRule.ruleApplied && subscriberInv.status !== "paid"
              ? {
                  tenPercentBreakdown: {
                    mode: tenRule.mode,
                    originalBalanceAmount: tenRule.originalAmount,
                    adjustmentLabel: tenRule.adjustmentLabel,
                    adjustmentAmount: tenRule.adjustmentAmount,
                    payableNowAmount: tenRule.payableNowAmount,
                    remainingAfterPayableNowAmount:
                      tenRule.remainingAfterPayableNowAmount,
                  },
                }
              : {}),
          }
        : {}),
    };
  };

  const toDraftAdminSummary = (draft: ServerCheckoutDraft): DSLinkPayDraftSummaryAdmin => {
    const invRec = findInvoiceRecordForEntity({
      invoiceNumber: draft.invoiceNumber,
      draftId: draft.draftId,
      orderId: draft.finalOrderId,
    });
    return {
      draftId: draft.draftId,
      ...(invRec?.invoiceNumber || draft.invoiceNumber
        ? { invoiceNumber: invRec?.invoiceNumber || draft.invoiceNumber }
        : {}),
      ...(invRec?.latestRevision ? { latestInvoiceRevision: invRec.latestRevision } : {}),
      customerName: draft.fullName || draft.customerName || "Customer",
      phone: draft.phone || draft.customerPhone || "",
      email: draft.email || draft.customerEmail || "",
      countryCode: draft.countryCode,
      countryName: draft.countryName,
      address: draft.address || "",
      currency: draft.currency,
      totalAmount: draft.orderTotalAmount,
      isRentalOrder: draft.isRentalOrder,
      ...(draft.finalOrderId ? { finalOrderId: draft.finalOrderId } : {}),
      createdAt: draft.createdAt,
    };
  };

  const toAdminPaymentRequest = (
    reqRec: ServerPaymentRequestRecord,
    order?: any,
    draft?: ServerCheckoutDraft
  ): DSLinkPayRequestAdmin => {
    const pub = toPublicPaymentRequest(reqRec, order, draft);
    const payPath = `/pay/${reqRec.token}`;
    const payUrl = `${CANONICAL_PAY_ORIGIN}${payPath}`;
    const whatsappShareMessage = buildPaymentRequestShareMessage({
      orderId: pub.orderId,
      requestRef: pub.requestRef,
      requestedAmount: pub.requestedAmount,
      requestedAmountBdt: pub.requestedAmountBdt,
      currency: pub.currency,
      payUrl,
      paymentType: pub.paymentType,
      remainingAfterThisPaymentAmount: pub.remainingAfterThisPaymentAmount,
      remainingAfterThisPaymentBdt: pub.remainingAfterThisPaymentBdt,
    });
    const phone = order?.phone || order?.customerPhone || draft?.phone || draft?.customerPhone;
    const whatsappShareUrl = buildWhatsAppShareUrl(whatsappShareMessage, phone);
    const invRec = findInvoiceRecordForEntity({
      invoiceNumber: reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber,
      orderId: order?.orderId || reqRec.orderId,
      draftId: draft?.draftId || reqRec.draftId,
    });
    return {
      ...pub,
      payPath,
      payUrl,
      createdBy: reqRec.createdBy,
      ...(reqRec.senderHint ? { senderHint: reqRec.senderHint } : {}),
      ...(reqRec.verifiedBy ? { verifiedBy: reqRec.verifiedBy } : {}),
      ...(typeof reqRec.verifiedAmount === "number" ? { verifiedAmount: reqRec.verifiedAmount } : {}),
      ...(typeof reqRec.verifiedAmountBdt === "number" ? { verifiedAmountBdt: reqRec.verifiedAmountBdt } : {}),
      ...(reqRec.note ? { note: reqRec.note } : {}),
      ...(reqRec.replacedById ? { replacedById: reqRec.replacedById } : {}),
      ...(invRec?.invoiceNumber || reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber
        ? {
            invoiceNumber:
              invRec?.invoiceNumber || reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber,
          }
        : {}),
      ...(invRec?.latestRevision ? { latestInvoiceRevision: invRec.latestRevision } : {}),
      ...(draft ? { draft: toDraftAdminSummary(draft) } : {}),
      whatsappShareMessage,
      whatsappShareUrl,
    };
  };

  const persistPaymentRequestRecord = async (record: ServerPaymentRequestRecord) => {
    persistLocalStore();
    return await persistPaymentRequestToSupabase(record);
  };

  /**
   * Hydrates a payment request and its associated checkout draft / order from Supabase
   * on serverless cold starts when the in-memory cache does not yet hold the record.
   */
  const hydratePaymentRequestByToken = async (
    token: string
  ): Promise<ServerPaymentRequestRecord | undefined> => {
    let reqRec = inMemoryPaymentRequests.find((r) => r.token === token);
    if (!reqRec) {
      const fromDb = await fetchPaymentRequestByTokenFromSupabase(token);
      if (fromDb && fromDb.id) {
        reqRec = fromDb as ServerPaymentRequestRecord;
        if (!inMemoryPaymentRequests.some((r) => r.id === reqRec!.id)) {
          inMemoryPaymentRequests.unshift(reqRec);
        }
      }
    }
    if (!reqRec) return undefined;

    if (reqRec.draftId && !inMemoryCheckoutDrafts.some((d) => d.draftId === reqRec!.draftId)) {
      const draftFromDb = await fetchCheckoutDraftFromSupabase(reqRec.draftId);
      if (draftFromDb?.draftId) {
        inMemoryCheckoutDrafts.unshift(draftFromDb);
      }
    }
    if (reqRec.orderId && !inMemoryOrders.some((o) => o.orderId === reqRec!.orderId)) {
      const orderFromDb = await fetchOrderFromSupabase(reqRec.orderId);
      if (orderFromDb?.orderId) {
        inMemoryOrders.unshift(orderFromDb);
      }
    }
    return reqRec;
  };

  const hydrateOrderByOrderId = async (orderId: string): Promise<any | undefined> => {
    const clean = String(orderId || "").trim();
    if (!clean) return undefined;
    let order = inMemoryOrders.find((o) => o.orderId === clean);
    if (!order) {
      const fromDb = await fetchOrderFromSupabase(clean);
      if (fromDb?.orderId) {
        order = fromDb;
        if (!inMemoryOrders.some((o) => o.orderId === fromDb.orderId)) {
          inMemoryOrders.unshift(fromDb);
        }
      }
    }
    if (order) {
      const linkedReq = await findPaymentRequestByOrderIdFromSupabase(order.orderId);
      if (linkedReq?.id && !inMemoryPaymentRequests.some((r) => r.id === linkedReq.id)) {
        inMemoryPaymentRequests.unshift(linkedReq);
      }
    }
    return order;
  };

  const hydratePaymentRequestById = async (
    id: string
  ): Promise<ServerPaymentRequestRecord | undefined> => {
    const clean = String(id || "").trim();
    if (!clean) return undefined;
    let reqRec = inMemoryPaymentRequests.find((r) => r.id === clean);
    if (!reqRec) {
      const fromDb = await fetchPaymentRequestByIdFromSupabase(clean);
      if (fromDb?.id) {
        reqRec = fromDb as ServerPaymentRequestRecord;
        if (!inMemoryPaymentRequests.some((r) => r.id === reqRec!.id)) {
          inMemoryPaymentRequests.unshift(reqRec);
        }
      }
    }
    if (!reqRec) return undefined;
    if (reqRec.draftId && !inMemoryCheckoutDrafts.some((d) => d.draftId === reqRec!.draftId)) {
      const draftFromDb = await fetchCheckoutDraftFromSupabase(reqRec.draftId);
      if (draftFromDb?.draftId) {
        inMemoryCheckoutDrafts.unshift(draftFromDb);
      }
    }
    if (reqRec.orderId) {
      await hydrateOrderByOrderId(reqRec.orderId);
    }
    return reqRec;
  };

  const hydrateAdminPaySnapshotFromSupabase = async (): Promise<void> => {
    if (!isSupabaseServerConfigured()) return;
    const [dbOrders, dbPayReqs] = await Promise.all([
      fetchOrdersFromSupabase(200),
      fetchPaymentRequestsFromSupabase(300),
    ]);
    for (const o of dbOrders) {
      if (o?.orderId && !inMemoryOrders.some((m) => m.orderId === o.orderId)) {
        inMemoryOrders.push(o);
      }
    }
    for (const r of dbPayReqs) {
      if (r?.id && !inMemoryPaymentRequests.some((m) => m.id === r.id)) {
        inMemoryPaymentRequests.push(r as ServerPaymentRequestRecord);
      }
    }
  };

  const createPaymentRequestForDraft = async (opts: {
    draft: ServerCheckoutDraft;
    expiresInHours?: number;
    createdBy: string;
    checkoutIdempotencyKey?: string;
    note?: string;
  }): Promise<ServerPaymentRequestRecord> => {
    const { draft } = opts;
    if (!draft.invoiceNumber) {
      draft.invoiceNumber = generateUniqueInvoiceNumber(inMemoryInvoices);
    }
    const currency = draft.currency;
    const requestedAmount = roundCurrencyAmount(draft.payableNowAmount, currency);
    const requestedAmountBdt =
      currency === "BDT" ? Math.round(requestedAmount) : Math.round(draft.orderTotalBdt);
    const hours = Math.min(720, Math.max(1, Number(opts.expiresInHours) || 72));
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const id = `PR-${nowMs}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const eligibleMethods = computeEligibleMethodsForPaymentRequest({
      countryCode: draft.countryCode,
      currency,
      isRentalOrder: draft.isRentalOrder,
      paymentType: "full",
      codAvailable: draft.codAvailable,
      requestedAmount,
      remainingBalanceAmount: draft.orderTotalAmount,
      stripeCardEnabled: isStripeConfiguredAndEnabled(),
    });

    const record: ServerPaymentRequestRecord = {
      id,
      token: generateSecurePayToken(),
      requestRef: draft.draftId,
      orderId: "",
      draftId: draft.draftId,
      invoiceNumber: draft.invoiceNumber,
      paymentType: "full",
      requestedAmount,
      requestedAmountMinor: toMinorUnits(requestedAmount, currency),
      requestedAmountBdt,
      currency,
      eligibleMethods,
      status: "pending",
      ...(draft.rentalBreakdown ? { rentalBreakdown: draft.rentalBreakdown } : {}),
      ...(draft.codAdvanceRequiredAmount > 0
        ? {
            codAdvanceRequiredAmount: draft.codAdvanceRequiredAmount,
            codRemainingOnDeliveryAmount: draft.codRemainingOnDeliveryAmount,
          }
        : {}),
      ...(opts.checkoutIdempotencyKey ? { checkoutIdempotencyKey: opts.checkoutIdempotencyKey } : {}),
      createdBy: opts.createdBy,
      expiresAt: new Date(nowMs + hours * 3600 * 1000).toISOString(),
      ...(opts.note ? { note: opts.note } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    inMemoryPaymentRequests.unshift(record);
    await persistPaymentRequestRecord(record);
    return record;
  };

  const createPaymentRequestForOrder = async (opts: {
    order: any;
    paymentType: DSLinkPayType;
    requestedAmount: number;
    currency?: DSLinkPayCurrency;
    expiresInHours?: number;
    createdBy: string;
    checkoutIdempotencyKey?: string;
    note?: string;
    revokePreviousReason?: string;
    subscriptionPlanId?: string;
    subscriptionPlanName?: string;
    subscriptionBillingPeriod?: string;
  }): Promise<ServerPaymentRequestRecord> => {
    if (!opts.order.invoiceNumber) {
      opts.order.invoiceNumber =
        findInvoiceRecordForEntity({ orderId: opts.order.orderId, draftId: opts.order.draftId })?.invoiceNumber ||
        generateUniqueInvoiceNumber(inMemoryInvoices);
    }
    const summary = recomputeOrderPaymentSummary(opts.order);
    const currency: DSLinkPayCurrency = opts.currency || summary.currency;
    const amount = roundCurrencyAmount(Math.max(0.5, Number(opts.requestedAmount) || 0), currency);
    const hours = Math.min(720, Math.max(1, Number(opts.expiresInHours) || 72));
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const id = `PR-${nowMs}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    if (opts.revokePreviousReason && opts.paymentType !== "subscription") {
      revokeActivePaymentRequestsForOrder(opts.order.orderId, opts.revokePreviousReason, id);
    }

    const eligibleMethods = computeEligibleMethodsForPaymentRequest({
      countryCode: normalizeCountryCode(opts.order.countryCode || "BD"),
      currency,
      isRentalOrder: isOrderRental(opts.order),
      paymentType: opts.paymentType,
      codAvailable: Boolean(opts.order.codAvailable) && !isOrderRental(opts.order),
      requestedAmount: amount,
      remainingBalanceAmount: summary.remainingBalanceAmount,
      stripeCardEnabled: isStripeConfiguredAndEnabled(),
    });

    const record: ServerPaymentRequestRecord = {
      id,
      token: generateSecurePayToken(),
      requestRef: opts.order.orderId,
      orderId: opts.order.orderId,
      ...(opts.order.draftId ? { draftId: opts.order.draftId } : {}),
      invoiceNumber: opts.order.invoiceNumber,
      paymentType: opts.paymentType,
      requestedAmount: amount,
      requestedAmountMinor: toMinorUnits(amount, currency),
      requestedAmountBdt:
        currency === "BDT"
          ? Math.round(amount)
          : convertUsdToBdtServer(amount, getDSLinkRulesConfig().bdtToUsdRate),
      currency,
      eligibleMethods,
      status: "pending",
      ...(opts.order.rentalBreakdown ? { rentalBreakdown: opts.order.rentalBreakdown } : {}),
      ...(opts.subscriptionPlanId ? { subscriptionPlanId: opts.subscriptionPlanId } : {}),
      ...(opts.subscriptionPlanName ? { subscriptionPlanName: opts.subscriptionPlanName } : {}),
      ...(opts.subscriptionBillingPeriod ? { subscriptionBillingPeriod: opts.subscriptionBillingPeriod } : {}),
      ...(opts.checkoutIdempotencyKey ? { checkoutIdempotencyKey: opts.checkoutIdempotencyKey } : {}),
      createdBy: opts.createdBy,
      expiresAt: new Date(nowMs + hours * 3600 * 1000).toISOString(),
      ...(opts.note ? { note: opts.note } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    inMemoryPaymentRequests.unshift(record);
    await persistPaymentRequestRecord(record);
    return record;
  };

  /**
   * Creates or reuses ONE single subscription payment request on the SAME rental order
   * for a given plan & billing period. Both "Mark Delivered" and "Start Activation" call this
   * exact helper so both events ALWAYS resolve to the same payment request.
   */
  const createOrReuseRentalSubscriptionRequest = async (opts: {
    order: any;
    planId?: string;
    billingPeriod?: string;
    createdBy: string;
  }): Promise<{ paymentRequest: ServerPaymentRequestRecord; reused: boolean }> => {
    const plan =
      RENTAL_SUBSCRIPTION_PLANS.find((p) => p.id === String(opts.planId || "").trim()) ||
      RENTAL_SUBSCRIPTION_PLANS[0];
    const billingPeriod =
      String(opts.billingPeriod || "").trim().slice(0, 32) ||
      new Date().toISOString().slice(0, 7); // YYYY-MM

    const existing = inMemoryPaymentRequests.find((r) => {
      evaluateRequestExpiry(r);
      return (
        r.orderId === opts.order.orderId &&
        r.paymentType === "subscription" &&
        r.subscriptionPlanId === plan.id &&
        r.subscriptionBillingPeriod === billingPeriod &&
        (r.status === "pending" || r.status === "under_review" || r.status === "paid" || r.status === "rejected")
      );
    });

    if (existing) {
      return { paymentRequest: existing, reused: true };
    }

    const created = await createPaymentRequestForOrder({
      order: opts.order,
      paymentType: "subscription",
      requestedAmount: plan.monthlyFeeBdt,
      currency: "BDT",
      expiresInHours: 168,
      createdBy: opts.createdBy,
      subscriptionPlanId: plan.id,
      subscriptionPlanName: plan.name,
      subscriptionBillingPeriod: billingPeriod,
      note: `Rental subscription (${plan.name}, ${billingPeriod})`,
    });

    return { paymentRequest: created, reused: false };
  };

  // Public Checkout Endpoint (Cart -> Validated Address -> Checkout Draft -> DSLink Pay Link)
  app.post("/api/promos/order", rateLimitMutation(25), async (req, res) => {
    try {
      await hydratePricingFromFirestore();
      const {
        orderId: requestedOrderId,
        fullName: rawFullName = "",
        customerName: rawCustomerName = "",
        phone: rawPhone = "",
        customerPhone: rawCustomerPhone = "",
        email: rawEmail = "",
        address: rawAddress = "",
        deliveryAddress: rawDeliveryAddress = "",
        district: rawDistrict = "",
        shippingAddress,
        countryCode,
        paymentMethod: rawPaymentMethod = "",
        trxId = "",
        senderBankName = "",
        senderNumber = "",
        productId = "",
        productName = "Starlink Standard 4X USA Kit + Roam Unlimited Internet",
        quantity = 1,
        items,
        currency = "BDT",
        checkoutIdempotencyKey = "",
      } = req.body || {};

      const addrObj =
        shippingAddress && typeof shippingAddress === "object" ? shippingAddress : null;
      const bnDigitsMap: Record<string, string> = {
        "০": "0",
        "১": "1",
        "২": "2",
        "৩": "3",
        "৪": "4",
        "৫": "5",
        "৬": "6",
        "৭": "7",
        "৮": "8",
        "৯": "9",
      };
      const fullName = String(rawFullName || rawCustomerName || addrObj?.fullName || "")
        .trim()
        .slice(0, 140);
      const phone = String(rawPhone || rawCustomerPhone || addrObj?.phone || "")
        .replace(/[০-৯]/g, (d) => bnDigitsMap[d] ?? d)
        .trim()
        .slice(0, 30);
      const email = String(rawEmail || "").trim().slice(0, 160);
      const fallbackCombinedAddr = addrObj
        ? [
            addrObj.houseFlat,
            addrObj.roadStreet,
            addrObj.area,
            addrObj.cityDistrict,
            addrObj.stateDivision,
            addrObj.postalCode,
          ]
            .map((v: any) => String(v || "").trim())
            .filter(Boolean)
            .join(", ")
        : "";
      const address = String(rawAddress || rawDeliveryAddress || fallbackCombinedAddr || "")
        .trim()
        .slice(0, 500);
      const district = String(rawDistrict || addrObj?.cityDistrict || "Bangladesh")
        .trim()
        .slice(0, 80);

      // Payment method is chosen inside DSLink Pay on the next step — empty/omitted paymentMethod MUST NEVER block step 1
      const normalizedRequestedPayment = String(rawPaymentMethod || "")
        .trim()
        .toLowerCase();
      const paymentMethod =
        !normalizedRequestedPayment ||
        normalizedRequestedPayment === "pending" ||
        normalizedRequestedPayment === "dslink_pay"
          ? "dslink_pay"
          : normalizedRequestedPayment;

      const cleanIdempotencyKey = String(checkoutIdempotencyKey || "").trim().slice(0, 128);
      const resolvedCountry = countryCode
        ? normalizeCountryCode(countryCode)
        : normalizeCountryCode(
            String(district || "").toLowerCase().includes("international") ||
              String(district || "").toLowerCase().includes("worldwide")
              ? "US"
              : "BD"
          );

      // Strictly validate ONLY the 3 required customer fields: Name, Mobile Number, and Full Delivery Address
      const fieldErrors: { fullName?: string; phone?: string; address?: string } = {};
      if (!fullName) {
        fieldErrors.fullName = "আপনার নাম লিখুন।";
      }
      if (!phone) {
        fieldErrors.phone = "আপনার মোবাইল নম্বর লিখুন।";
      } else {
        const hasInvalidPhoneChars =
          /[^0-9+\-\s().]/.test(phone) ||
          phone.indexOf("+") > 0 ||
          (phone.match(/\+/g) || []).length > 1;
        const phoneDigits = phone.replace(/[^0-9]/g, "");
        const allSameDigits = phoneDigits.length > 0 && /^(\d)\1+$/.test(phoneDigits);
        const validPhoneForCountry =
          !hasInvalidPhoneChars &&
          !allSameDigits &&
          (resolvedCountry === "BD"
            ? /^(01[3-9]\d{8}|8801[3-9]\d{8})$/.test(phoneDigits)
            : phoneDigits.length >= 7 && phoneDigits.length <= 15);
        if (!validPhoneForCountry) {
          fieldErrors.phone = "সঠিক মোবাইল নম্বর লিখুন।";
        }
      }
      if (!address) {
        fieldErrors.address = "আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।";
      }

      if (Object.keys(fieldErrors).length > 0) {
        const firstError =
          fieldErrors.fullName || fieldErrors.phone || fieldErrors.address || "সঠিক তথ্য দিন।";
        return res.status(400).json({
          success: false,
          code: "CUSTOMER_FIELD_VALIDATION_FAILED",
          error: firstError,
          fieldErrors,
        });
      }

      // Resolve authoritative catalog products strictly on server and block retired variants
      const catalogEntries: Array<{ product: any; quantity: number }> = [];
      if (Array.isArray(items) && items.length > 0) {
        for (const rawItem of items.slice(0, 20)) {
          const itemQty = Math.min(20, Math.max(1, Math.floor(Number(rawItem?.quantity) || 1)));
          const retiredItemCheck = resolveRetiredProductId(rawItem?.productId, rawItem?.variant);
          const prod = resolveAuthoritativeProduct(
            rawItem?.productId,
            rawItem?.name,
            rawItem?.variant
          );
          if (retiredItemCheck || !prod || prod.retired || prod.active === false || prod.stock <= 0) {
            return res.status(409).json({
              success: false,
              optionUnavailable: true,
              retired: true,
              productId: retiredItemCheck || prod?.id || rawItem?.productId,
              error: `${prod?.name || rawItem?.name || rawItem?.productId} has been retired and is unavailable for new orders.`,
              errorBn: DSLINK_PAY_MESSAGES_BN.optionUnavailable,
            });
          }
          catalogEntries.push({ product: prod, quantity: itemQty });
        }
      } else {
        const qty = Math.min(50, Math.max(1, Math.floor(Number(quantity) || 1)));
        const retiredDirectCheck = resolveRetiredProductId(productId, req.body?.variant);
        const matchedProduct = resolveAuthoritativeProduct(
          productId,
          productName,
          req.body?.variant
        );
        if (
          retiredDirectCheck ||
          !matchedProduct ||
          matchedProduct.retired ||
          matchedProduct.active === false ||
          matchedProduct.stock <= 0
        ) {
          return res.status(409).json({
            success: false,
            optionUnavailable: true,
            retired: true,
            productId: retiredDirectCheck || matchedProduct?.id || productId,
            error: `${matchedProduct?.name || productName || productId} has been retired and is unavailable for new orders.`,
            errorBn: DSLINK_PAY_MESSAGES_BN.optionUnavailable,
          });
        }
        catalogEntries.push({ product: matchedProduct, quantity: qty });
      }

      // Resolve service-plan ID separately from kit variant ID
      const SERVICE_PLAN_CATALOG: Record<
        string,
        { id: string; name: string; monthlyFeeBdt: number }
      > = {
        "residential-lite": {
          id: "residential-lite",
          name: "Residential Lite",
          monthlyFeeBdt: 4200,
        },
        residential: {
          id: "residential",
          name: "Residential",
          monthlyFeeBdt: 6000,
        },
        "residential-unlimited": {
          id: "residential",
          name: "Residential",
          monthlyFeeBdt: 6000,
        },
        "roam-50gb": {
          id: "roam-50gb",
          name: "Roam 50GB",
          monthlyFeeBdt: 6000,
        },
        "roam-30-days": {
          id: "roam-30-days",
          name: "Roam — 30 Days",
          monthlyFeeBdt: 12000,
        },
        "roam-unlimited": {
          id: "roam-unlimited",
          name: "Roam Unlimited",
          monthlyFeeBdt: 25000,
        },
        "local-priority": {
          id: "local-priority",
          name: "Local Priority",
          monthlyFeeBdt: 14000,
        },
        "global-priority": {
          id: "global-priority",
          name: "Global Priority",
          monthlyFeeBdt: 32000,
        },
      };

      const rawServicePlanId =
        req.body?.servicePlanId ??
        req.body?.selectedPlanId ??
        req.body?.rentalSubscriptionPlanId ??
        (Array.isArray(items)
          ? items.find((i: any) => Boolean(i?.servicePlanId))?.servicePlanId
          : "") ??
        "";
      const normalizedPlanKey = String(rawServicePlanId || "")
        .trim()
        .toLowerCase()
        .replace(/_/g, "-");
      const resolvedServicePlan = normalizedPlanKey
        ? SERVICE_PLAN_CATALOG[normalizedPlanKey] || null
        : null;

      const hasRentalInOrder = catalogEntries.some(
        (entry) =>
          entry.product.id === "starlink-rental-kit" || entry.product.category === "rental"
      );

      if (hasRentalInOrder) {
        const hasInvalidRentalKit = catalogEntries.some(
          (entry) =>
            (entry.product.category === "rental" || entry.product.id.includes("rental")) &&
            entry.product.id !== "starlink-rental-kit"
        );
        if (hasInvalidRentalKit) {
          return res.status(400).json({
            success: false,
            code: "RENTAL_KIT_RESTRICTED",
            error: "Rental is available only for Starlink Standard 4X.",
            errorBn: "রেন্টাল শুধুমাত্র Starlink Standard 4X কিটের জন্য প্রযোজ্য।",
          });
        }
        if (resolvedCountry !== "BD") {
          return res.status(400).json({
            success: false,
            code: "RENTAL_BD_ONLY",
            error: "Starlink Standard 4X Rental is available in Bangladesh (BD) only.",
          });
        }
        if (
          !resolvedServicePlan ||
          (resolvedServicePlan.id !== "residential-lite" &&
            resolvedServicePlan.id !== "residential")
        ) {
          return res.status(400).json({
            success: false,
            code: "RENTAL_PLAN_REQUIRED",
            error: "একটি সার্ভিস প্যাকেজ নির্বাচন করুন",
            errorBn: "একটি সার্ভিস প্যাকেজ নির্বাচন করুন",
            fieldErrors: {
              servicePlan: "একটি সার্ভিস প্যাকেজ নির্বাচন করুন",
            },
          });
        }
      } else if (normalizedPlanKey && !resolvedServicePlan) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SERVICE_PLAN",
          error: `Unknown service plan "${rawServicePlanId}".`,
        });
      }

      const rules = getDSLinkRulesConfig();
      const evaluation = evaluateCheckoutEligibility({
        countryCode: resolvedCountry,
        items: catalogEntries,
        rules,
        stripeCardEnabled: isStripeConfiguredAndEnabled(),
      });

      if (!evaluation.valid) {
        return res.status(400).json({
          success: false,
          inquiryRequired: !evaluation.carrierSupported,
          error: evaluation.error || "Checkout items or destination are not eligible.",
          errorBn: evaluation.errorBn,
          ineligibleItems: evaluation.ineligibleItems,
          countryCode: evaluation.countryCode,
        });
      }

      // Idempotent Checkout Reuse: Refreshing or rapid double-clicking reuses the SAME active draft/order & DSLink Pay link!
      const normalizedPhoneDigits = phone.replace(/[^0-9]/g, "");
      const normalizedAddressKey = address.toLowerCase().replace(/\s+/g, " ");
      const itemsFingerprint = evaluation.items
        .map((i) => `${i.productId}:${i.quantity}`)
        .sort()
        .join(",");
      const recentDuplicateCutoffMs = Date.now() - 60_000;

      let existingReq = inMemoryPaymentRequests.find((r) => {
        evaluateRequestExpiry(r);
        if (r.status !== "pending" && r.status !== "under_review" && r.status !== "cod_selected") {
          return false;
        }
        if (r.currency !== evaluation.currency) return false;
        const ctx = resolveRequestContext(r);
        if (!ctx.entity || ctx.entity.countryCode !== evaluation.countryCode) return false;

        // Match 1: Explicit client idempotency key
        if (
          cleanIdempotencyKey.length >= 8 &&
          r.checkoutIdempotencyKey === cleanIdempotencyKey
        ) {
          return true;
        }

        // Match 2: Automatic 60-second server-side duplicate guard for identical customer + kit + total
        const createdMs = Date.parse(String(r.createdAt || ""));
        if (Number.isFinite(createdMs) && createdMs >= recentDuplicateCutoffMs) {
          const entityPhoneDigits = String(
            ctx.entity.phone || ctx.entity.customerPhone || ""
          ).replace(/[^0-9]/g, "");
          const entityAddrKey = String(ctx.entity.address || "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ");
          const entityItemsKey = Array.isArray(ctx.entity.items)
            ? ctx.entity.items
                .map((i: any) => `${i.productId}:${i.quantity}`)
                .sort()
                .join(",")
            : `${ctx.entity.productId}:${ctx.entity.quantity || 1}`;
          if (
            entityPhoneDigits === normalizedPhoneDigits &&
            entityAddrKey === normalizedAddressKey &&
            entityItemsKey === itemsFingerprint &&
            Math.abs(Number(ctx.entity.orderTotalAmount || 0) - evaluation.orderTotalAmount) < 0.01
          ) {
            return true;
          }
        }
        return false;
      });

      // Cross-instance serverless idempotency check in Supabase
      if (!existingReq && cleanIdempotencyKey.length >= 8) {
        const dbPayReq = await findPaymentRequestByIdempotencyKeyFromSupabase(cleanIdempotencyKey);
        if (dbPayReq?.token) {
          const hydrated = await hydratePaymentRequestByToken(dbPayReq.token);
          if (hydrated) {
            evaluateRequestExpiry(hydrated);
            if (
              hydrated.status === "pending" ||
              hydrated.status === "under_review" ||
              hydrated.status === "cod_selected"
            ) {
              existingReq = hydrated;
            }
          }
        } else {
          const dbOrder = await findOrderByIdempotencyKeyInSupabase(cleanIdempotencyKey);
          if (dbOrder?.orderId) {
            if (!inMemoryOrders.some((o) => o.orderId === dbOrder.orderId)) {
              inMemoryOrders.unshift(dbOrder);
            }
            let linkedReq = inMemoryPaymentRequests.find((r) => {
              evaluateRequestExpiry(r);
              return (
                r.orderId === dbOrder.orderId &&
                (r.status === "pending" || r.status === "under_review" || r.status === "cod_selected")
              );
            });
            if (!linkedReq) {
              const dbReqByOrder = await findPaymentRequestByOrderIdFromSupabase(dbOrder.orderId);
              if (dbReqByOrder?.id) {
                evaluateRequestExpiry(dbReqByOrder);
                if (
                  dbReqByOrder.status === "pending" ||
                  dbReqByOrder.status === "under_review" ||
                  dbReqByOrder.status === "cod_selected"
                ) {
                  linkedReq = dbReqByOrder;
                  if (!inMemoryPaymentRequests.some((r) => r.id === dbReqByOrder.id)) {
                    inMemoryPaymentRequests.unshift(dbReqByOrder);
                  }
                }
              }
            }
            if (!linkedReq) {
              linkedReq = await createPaymentRequestForOrder({
                order: dbOrder,
                paymentType: "full",
                requestedAmount: dbOrder.orderTotalAmount ?? dbOrder.totalAmount ?? evaluation.orderTotalAmount,
                currency: (dbOrder.currency || evaluation.currency) as DSLinkPayCurrency,
                expiresInHours: 72,
                createdBy: "customer_checkout_retry",
                checkoutIdempotencyKey: cleanIdempotencyKey || undefined,
              });
            }
            const retryPayMeta = toAdminPaymentRequest(linkedReq, dbOrder);
            return res.json({
              success: true,
              reused: true,
              isDraftOnly: false,
              orderId: dbOrder.orderId,
              orderAccessToken: dbOrder.orderAccessToken,
              invoiceNumber: dbOrder.invoiceNumber,
              requestRef: dbOrder.orderId,
              status: dbOrder.status || "Awaiting Payment",
              paymentStatus: dbOrder.paymentStatus || "Awaiting Payment",
              fulfillmentStatus: dbOrder.fulfillmentStatus || "Pending",
              countryCode: dbOrder.countryCode || evaluation.countryCode,
              carriers: dbOrder.carriers || getCarriersForCountry(evaluation.countryCode),
              codAvailable: evaluation.codAvailable,
              currency: dbOrder.currency || evaluation.currency,
              paymentMethod: dbOrder.paymentMethod || paymentMethod,
              productId: dbOrder.productId,
              productName: dbOrder.productName,
              servicePlanId: dbOrder.servicePlanId ?? (resolvedServicePlan ? resolvedServicePlan.id : null),
              servicePlanName: dbOrder.servicePlanName ?? (resolvedServicePlan ? resolvedServicePlan.name : null),
              servicePlanFeeBdt: dbOrder.servicePlanFeeBdt ?? (resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0),
              items: dbOrder.items || evaluation.items,
              quantity: dbOrder.quantity || 1,
              subtotal: dbOrder.subtotal ?? evaluation.subtotalAmount,
              shippingFee: dbOrder.shippingFee ?? evaluation.shippingFeeAmount,
              totalAmount: dbOrder.totalAmount ?? evaluation.orderTotalAmount,
              payableNowAmount: retryPayMeta.requestedAmount,
              rentalBreakdown: dbOrder.rentalBreakdown ?? evaluation.rentalBreakdown,
              eligibleMethods: retryPayMeta.eligibleMethods,
              cardUnavailableForDestination: retryPayMeta.cardUnavailableForDestination,
              paymentRequest: {
                id: retryPayMeta.id,
                token: retryPayMeta.token,
                requestRef: retryPayMeta.requestRef,
                payPath: retryPayMeta.payPath,
                payUrl: retryPayMeta.payUrl,
                status: retryPayMeta.status,
                requestedAmount: retryPayMeta.requestedAmount,
                requestedAmountBdt: retryPayMeta.requestedAmountBdt,
                currency: retryPayMeta.currency,
                eligibleMethods: retryPayMeta.eligibleMethods,
                cardUnavailableForDestination: retryPayMeta.cardUnavailableForDestination,
                expiresAt: retryPayMeta.expiresAt,
              },
              message: "Reused existing saved order (duplicate submission prevented).",
            });
          }
        }
      }

      if (existingReq) {
        const ctx = resolveRequestContext(existingReq);
        if (ctx.entity && ctx.entity.countryCode === evaluation.countryCode) {
          const adminPay = toAdminPaymentRequest(existingReq, ctx.order, ctx.draft);
          return res.json({
            success: true,
            reused: true,
            isDraftOnly: adminPay.isDraftOnly,
            draftId: ctx.draft?.draftId,
            invoiceNumber: adminPay.invoiceNumber,
            requestRef: adminPay.requestRef,
            orderId: adminPay.orderId,
            ...(ctx.order?.orderAccessToken ? { orderAccessToken: ctx.order.orderAccessToken } : {}),
            status: ctx.order?.status || "Awaiting Payment",
            paymentStatus: ctx.order?.paymentStatus || "Awaiting Payment",
            fulfillmentStatus: ctx.order?.fulfillmentStatus || "Pending",
            countryCode: evaluation.countryCode,
            carriers: ctx.entity.carriers,
            codAvailable: evaluation.codAvailable,
            currency: evaluation.currency,
            paymentMethod,
            productId: ctx.entity.productId,
            productName: ctx.entity.productName,
            servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
            servicePlanName: resolvedServicePlan ? resolvedServicePlan.name : null,
            servicePlanFeeBdt: resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0,
            items: evaluation.items,
            quantity: ctx.entity.quantity,
            subtotal: evaluation.subtotalAmount,
            shippingFee: evaluation.shippingFeeAmount,
            totalAmount: evaluation.orderTotalAmount,
            payableNowAmount: adminPay.requestedAmount,
            rentalBreakdown: evaluation.rentalBreakdown,
            eligibleMethods: adminPay.eligibleMethods,
            cardUnavailableForDestination: adminPay.cardUnavailableForDestination,
            paymentRequest: {
              id: adminPay.id,
              token: adminPay.token,
              requestRef: adminPay.requestRef,
              payPath: adminPay.payPath,
              payUrl: adminPay.payUrl,
              status: adminPay.status,
              requestedAmount: adminPay.requestedAmount,
              requestedAmountBdt: adminPay.requestedAmountBdt,
              currency: adminPay.currency,
              eligibleMethods: adminPay.eligibleMethods,
              cardUnavailableForDestination: adminPay.cardUnavailableForDestination,
              expiresAt: adminPay.expiresAt,
            },
            message: "Reused existing active DSLink Pay payment request.",
          });
        }
      }

      const primaryItem = evaluation.items[0];
      const totalQty = evaluation.items.reduce((sum, i) => sum + i.quantity, 0);
      const ratesSnap = await getLiveExchangeRates();
      const targetCurrency = normalizeCurrencyCode(currency);
      const converted = convertFromBdt(evaluation.orderTotalBdt, targetCurrency, ratesSnap.rates);
      const normalizedAddressObj = {
        fullName,
        phone,
        houseFlat: String(addrObj?.houseFlat || address).trim(),
        roadStreet: String(addrObj?.roadStreet || "").trim(),
        area: String(addrObj?.area || "").trim(),
        cityDistrict: String(addrObj?.cityDistrict || district || "").trim(),
        stateDivision: String(addrObj?.stateDivision || "").trim(),
        postalCode: String(addrObj?.postalCode || "").trim(),
        countryCode: evaluation.countryCode,
      };
      const kitSummary =
        evaluation.items.length > 1
          ? evaluation.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")
          : primaryItem.name;

      // ORDER-FIRST DSLINK PAY FLOW:
      // Persist the authoritative order & order_items directly to Supabase when customer clicks Continue Pay,
      // then attach the scoped DSLink Pay link to that exact order so tracking, retries, COD, and online payments share one record.
      if (paymentMethod === "dslink_pay" || paymentMethod === "bangla_qr" || paymentMethod === "international_prepaid") {
        // Always generate internal order IDs automatically (ignore any client-supplied orderId)
        const orderId = allocateNextOrderNumber();
        const uniqueInvoiceNumber = allocateNextInvoiceNumber();
        const orderAccessToken = generateOrderAccessToken();
        const nowIso = new Date().toISOString();
        const requestedPlanMode =
          String(req.body?.paymentPlanMode || "").trim() === "advance_30" && !evaluation.hasRental
            ? "advance_30"
            : "full";
        const advPercent = getAdvancePercentConfig();
        const advCalc = computeAdvanceAmountsInMinorUnits(
          evaluation.orderTotalAmount,
          evaluation.currency,
          advPercent
        );
        const effectivePayableNow =
          requestedPlanMode === "advance_30"
            ? advCalc.advanceAmount
            : evaluation.payableNowAmount;
        const verifiedBuyer = await verifySupabaseBearerUser(
          req.headers.authorization,
          AUTHORIZED_ADMIN_EMAILS
        );
        const resolvedCustomerEmail = email || verifiedBuyer.email || "";
        const rentalBreakdownPayload = evaluation.rentalBreakdown
          ? {
              ...evaluation.rentalBreakdown,
              ...(resolvedServicePlan
                ? {
                    monthlyPlanId: resolvedServicePlan.id,
                    monthlyPlanName: resolvedServicePlan.name,
                    monthlyPlanFeeBdt: resolvedServicePlan.monthlyFeeBdt,
                  }
                : {}),
            }
          : undefined;

        const orderDoc: any = {
          orderId,
          invoiceNumber: uniqueInvoiceNumber,
          orderAccessToken,
          ...(verifiedBuyer.authenticated && verifiedBuyer.userId
            ? { customerUserId: verifiedBuyer.userId }
            : {}),
          ...(cleanIdempotencyKey ? { checkoutIdempotencyKey: cleanIdempotencyKey } : {}),
          customerName: fullName,
          fullName,
          customerPhone: phone,
          phone,
          customerEmail: resolvedCustomerEmail,
          email: resolvedCustomerEmail,
          address,
          district,
          shippingAddress: normalizedAddressObj,
          countryCode: evaluation.countryCode,
          countryName: evaluation.countryName,
          carriers: getCarriersForCountry(evaluation.countryCode),
          currency: evaluation.currency,
          isRentalOrder: evaluation.hasRental,
          ...(rentalBreakdownPayload ? { rentalBreakdown: rentalBreakdownPayload } : {}),
          codAvailable: evaluation.codAvailable,
          codAdvanceRequiredAmount: evaluation.codAdvanceRequiredAmount,
          codRemainingOnDeliveryAmount: evaluation.codRemainingOnDeliveryAmount,
          paymentMethod: "dslink_pay",
          paymentStatus: "Awaiting Payment",
          fulfillmentStatus: "Pending",
          paidAmount: 0,
          remainingBalanceAmount: evaluation.orderTotalAmount,
          paidAmountBdt: 0,
          remainingBalanceBdt: evaluation.orderTotalBdt,
          codAmountToCollectBdt: 0,
          trxId: "",
          senderBankName: "",
          senderNumber: "",
          productId: primaryItem.productId,
          kitName: evaluation.items.map((i) => `${i.name} ×${i.quantity}`).join(", "),
          productName: kitSummary,
          servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
          servicePlanName: resolvedServicePlan ? resolvedServicePlan.name : null,
          servicePlanFeeBdt: resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0,
          items: evaluation.items,
          unitPrice: primaryItem.unitPrice,
          quantity: totalQty,
          subtotal: evaluation.subtotalAmount,
          subtotalBdt: evaluation.subtotalBdt,
          shippingFee: evaluation.shippingFeeAmount,
          shippingFeeBdt: evaluation.shippingFeeBdt,
          discount: 0,
          totalAmount: evaluation.orderTotalAmount,
          orderTotalAmount: evaluation.orderTotalAmount,
          orderTotalBdt: evaluation.orderTotalBdt,
          price: evaluation.orderTotalAmount,
          displayCurrency: targetCurrency,
          estimatedConvertedTotal: converted.amount,
          status: "Awaiting Payment",
          source: evaluation.hasRental
            ? "rental_checkout"
            : evaluation.items.length > 1
            ? "cart_checkout"
            : "promos_or_dslink",
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        const orderSaveResult = await persistOrderToSupabase(orderDoc);
        if (process.env.VERCEL === "1" && !orderSaveResult.configured) {
          const errorRef = makeSafeErrorRef();
          console.error("[Checkout] Supabase not configured in Vercel production:", { errorRef, orderId });
          return res.status(503).json({
            success: false,
            code: "SUPABASE_NOT_CONFIGURED",
            errorRef,
            error: "Order database is temporarily unavailable. Please retry shortly.",
          });
        }
        if (orderSaveResult.configured && !orderSaveResult.success) {
          const errorRef = makeSafeErrorRef();
          console.error("[Checkout] Supabase order save failed:", {
            errorRef,
            orderId,
            error: orderSaveResult.error,
          });
          return res.status(500).json({
            success: false,
            code: "SUPABASE_ORDER_SAVE_FAILED",
            errorRef,
            error: "Could not save your order right now. Please retry shortly.",
          });
        }

        inMemoryOrders.unshift(orderDoc);

        const requestedPayType: DSLinkPayType = requestedPlanMode === "advance_30" ? "advance" : "full";
        const payRequest = await createPaymentRequestForOrder({
          order: orderDoc,
          paymentType: requestedPayType,
          requestedAmount: effectivePayableNow,
          currency: evaluation.currency,
          expiresInHours: 72,
          createdBy: "customer_checkout",
          checkoutIdempotencyKey: cleanIdempotencyKey || undefined,
        });
        if (requestedPlanMode === "advance_30") {
          payRequest.paymentType = "advance";
          payRequest.paymentPlanMode = "advance_30";
          payRequest.advancePercent = advPercent;
          payRequest.requestedAmount = advCalc.advanceAmount;
          payRequest.requestedAmountMinor = advCalc.advanceAmountMinor;
          payRequest.requestedAmountBdt =
            evaluation.currency === "BDT"
              ? Math.round(advCalc.advanceAmount)
              : Math.round((evaluation.orderTotalBdt * advPercent) / 100);
        } else {
          payRequest.paymentPlanMode = "full";
          payRequest.advancePercent = advPercent;
        }
        const payReqSave = await persistPaymentRequestRecord(payRequest);
        if ((process.env.VERCEL === "1" && !payReqSave.configured) || (payReqSave.configured && !payReqSave.success)) {
          const oIdx = inMemoryOrders.findIndex((o) => o.orderId === orderDoc.orderId);
          if (oIdx >= 0) inMemoryOrders.splice(oIdx, 1);
          const pIdx = inMemoryPaymentRequests.findIndex((p) => p.id === payRequest.id);
          if (pIdx >= 0) inMemoryPaymentRequests.splice(pIdx, 1);
          const errorRef = makeSafeErrorRef();
          console.error("[Checkout] Supabase payment request save failed:", {
            errorRef,
            orderId,
            error: payReqSave.error,
          });
          return res.status(payReqSave.configured ? 500 : 503).json({
            success: false,
            code: payReqSave.configured ? "SUPABASE_PAYMENT_REQUEST_SAVE_FAILED" : "SUPABASE_NOT_CONFIGURED",
            errorRef,
            error: "Could not initialize your payment link right now. Please retry shortly.",
          });
        }
        const payAdminMeta = toAdminPaymentRequest(payRequest, orderDoc);

        // Issue Revision #1 Pending Payment PDF invoice & send customer + admin emails
        try {
          const { revisionRecord, pdfBuffer } = await issueOrUpdateInvoiceRevision({
            invoicesStore: inMemoryInvoices,
            entity: orderDoc,
            order: orderDoc,
            paymentRequest: payRequest,
            triggerEvent: "order_created",
            paymentStatusBadge: "PENDING PAYMENT",
            verifiedAmountReceived: 0,
            currentAmountDue: payRequest.requestedAmount,
            remainingBalanceAmount: orderDoc.orderTotalAmount,
            paymentMethodLabel:
              payRequest.currency === "USD"
                ? "Card (Stripe)"
                : "DSLink Pay (Bangla QR / Bank / Card)",
          });
          persistLocalStore();

          const customerMail = buildInvoiceTransactionalEmailContent({
            eventType: "admin_invoice_issued",
            recipientRole: "customer",
            revision: revisionRecord,
            order: orderDoc,
            paymentRequest: payRequest,
          });
          const adminMail = buildInvoiceTransactionalEmailContent({
            eventType: "admin_invoice_issued",
            recipientRole: "admin",
            revision: revisionRecord,
            order: orderDoc,
            paymentRequest: payRequest,
          });

          await enqueueTransactionalEmailPair({
            eventType: "admin_invoice_issued",
            recordId: payRequest.id,
            requestRef: orderDoc.orderId,
            paymentRequestId: payRequest.id,
            orderId: orderDoc.orderId,
            customerEmail: resolvedCustomerEmail,
            customerSubject: `DSLink Invoice ${uniqueInvoiceNumber} (Pending Payment) — Order #${orderId}`,
            customerHtml: customerMail.html,
            adminSubject: `[ADMIN] New Order ${orderId} (${uniqueInvoiceNumber}) Awaiting Payment`,
            adminHtml: adminMail.html,
            invoiceRevision: revisionRecord,
            pdfBuffer,
          });
        } catch (pendingInvErr: any) {
          recordAuditLog(
            "checkout_order_pending_invoice_error",
            "customer_checkout",
            orderId,
            { error: pendingInvErr?.message || "Pending payment invoice generation error" },
            extractClientIp(req)
          );
        }

        recordAuditLog(
          "checkout_order_created",
          "customer_checkout",
          orderId,
          {
            invoiceNumber: uniqueInvoiceNumber,
            countryCode: evaluation.countryCode,
            currency: evaluation.currency,
            payableNowAmount: payAdminMeta.requestedAmount,
            orderTotalAmount: evaluation.orderTotalAmount,
            isRentalOrder: evaluation.hasRental,
            productId: primaryItem.productId,
            servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
            paymentRequestId: payRequest.id,
          },
          extractClientIp(req)
        );

        return res.json({
          success: true,
          reused: false,
          isDraftOnly: false,
          orderId,
          orderAccessToken,
          invoiceNumber: uniqueInvoiceNumber,
          requestRef: orderId,
          status: orderDoc.status,
          paymentStatus: orderDoc.paymentStatus,
          fulfillmentStatus: orderDoc.fulfillmentStatus,
          countryCode: evaluation.countryCode,
          carriers: orderDoc.carriers,
          codAvailable: evaluation.codAvailable,
          currency: evaluation.currency,
          paymentMethod: "dslink_pay",
          productId: primaryItem.productId,
          productName: kitSummary,
          servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
          servicePlanName: resolvedServicePlan ? resolvedServicePlan.name : null,
          servicePlanFeeBdt: resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0,
          items: evaluation.items,
          unitPrice: primaryItem.unitPrice,
          quantity: totalQty,
          subtotal: evaluation.subtotalAmount,
          shippingFee: evaluation.shippingFeeAmount,
          totalAmount: evaluation.orderTotalAmount,
          payableNowAmount: payAdminMeta.requestedAmount,
          rentalBreakdown: orderDoc.rentalBreakdown,
          eligibleMethods: payAdminMeta.eligibleMethods,
          cardUnavailableForDestination: payAdminMeta.cardUnavailableForDestination,
          displayCurrency: targetCurrency,
          estimatedConvertedTotal: converted.amount,
          paymentRequest: {
            id: payAdminMeta.id,
            token: payAdminMeta.token,
            requestRef: payAdminMeta.requestRef,
            payPath: payAdminMeta.payPath,
            payUrl: payAdminMeta.payUrl,
            status: payAdminMeta.status,
            requestedAmount: payAdminMeta.requestedAmount,
            requestedAmountBdt: payAdminMeta.requestedAmountBdt,
            currency: payAdminMeta.currency,
            eligibleMethods: payAdminMeta.eligibleMethods,
            cardUnavailableForDestination: payAdminMeta.cardUnavailableForDestination,
            expiresAt: payAdminMeta.expiresAt,
          },
          message: "Order saved and DSLink Pay payment link created.",
        });
      }

      // Direct COD checkout (ONLY allowed for eligible BD purchase kits when no advance is required)
      if (paymentMethod === "cod" && (!evaluation.codAvailable || evaluation.hasRental)) {
        return res.status(400).json({
          success: false,
          error: evaluation.hasRental
            ? "Rental kits require advance payment of ৳7,000 (৳4,200 activation + ৳2,800 shipping). Cash on Delivery (COD) is not allowed."
            : "Cash on Delivery is not eligible for this destination or kit type.",
        });
      }

      // Always generate internal order IDs automatically (ignore any client-supplied orderId)
      const orderId = allocateNextOrderNumber();
      const uniqueInvoiceNumber = allocateNextInvoiceNumber();
      const orderAccessToken = generateOrderAccessToken();
      const orderDoc: any = {
        orderId,
        invoiceNumber: uniqueInvoiceNumber,
        orderAccessToken,
        checkoutIdempotencyKey: cleanIdempotencyKey || undefined,
        customerName: fullName,
        fullName,
        customerPhone: phone,
        phone,
        customerEmail: email,
        email,
        address,
        district,
        shippingAddress: normalizedAddressObj,
        countryCode: evaluation.countryCode,
        countryName: evaluation.countryName,
        carriers: getCarriersForCountry(evaluation.countryCode),
        currency: evaluation.currency,
        isRentalOrder: evaluation.hasRental,
        codAvailable: evaluation.codAvailable,
        paymentMethod: "cod",
        paymentStatus: "Pending COD Collection",
        fulfillmentStatus: "Pending",
        paidAmount: 0,
        remainingBalanceAmount: evaluation.orderTotalAmount,
        paidAmountBdt: 0,
        remainingBalanceBdt: evaluation.orderTotalBdt,
        codAmountToCollectBdt: evaluation.orderTotalBdt,
        trxId,
        senderBankName,
        senderNumber,
        productId: primaryItem.productId,
        kitName: evaluation.items.map((i) => `${i.name} ×${i.quantity}`).join(", "),
        productName: kitSummary,
        servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
        servicePlanName: resolvedServicePlan ? resolvedServicePlan.name : null,
        servicePlanFeeBdt: resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0,
        items: evaluation.items,
        unitPrice: primaryItem.unitPrice,
        quantity: totalQty,
        subtotal: evaluation.subtotalAmount,
        subtotalBdt: evaluation.subtotalBdt,
        shippingFee: evaluation.shippingFeeAmount,
        shippingFeeBdt: evaluation.shippingFeeBdt,
        discount: 0,
        totalAmount: evaluation.orderTotalAmount,
        orderTotalAmount: evaluation.orderTotalAmount,
        orderTotalBdt: evaluation.orderTotalBdt,
        price: evaluation.orderTotalAmount,
        displayCurrency: targetCurrency,
        estimatedConvertedTotal: converted.amount,
        status: "Confirmed",
        source: evaluation.items.length > 1 ? "cart_checkout" : "promos_or_dslink",
        createdAt: new Date().toISOString(),
      };

      // Save order to Supabase FIRST — never show order confirmation if database save fails!
      const orderSaveResult = await persistOrderToSupabase(orderDoc);
      if (process.env.VERCEL === "1" && !orderSaveResult.configured) {
        const errorRef = makeSafeErrorRef();
        console.error("[Checkout] Direct COD Supabase not configured on Vercel:", { errorRef, orderId });
        return res.status(503).json({
          success: false,
          code: "SUPABASE_NOT_CONFIGURED",
          errorRef,
          error: "Order database is temporarily unavailable. Your order has not been confirmed—please retry shortly.",
        });
      }
      if (orderSaveResult.configured && !orderSaveResult.success) {
        const errorRef = makeSafeErrorRef();
        console.error("[Checkout] Direct COD Supabase order save failed:", {
          errorRef,
          orderId,
          error: orderSaveResult.error,
        });
        return res.status(500).json({
          success: false,
          code: "SUPABASE_ORDER_SAVE_FAILED",
          errorRef,
          error: "Could not save your order right now. Your order has not been confirmed—please retry shortly.",
        });
      }

      inMemoryOrders.unshift(orderDoc);
      persistLocalStore();

      const payRequest = await createPaymentRequestForOrder({
        order: orderDoc,
        paymentType: "full",
        requestedAmount: evaluation.payableNowAmount,
        currency: evaluation.currency,
        expiresInHours: 72,
        createdBy: "customer_checkout",
        checkoutIdempotencyKey: cleanIdempotencyKey || undefined,
      });

      // Generate A4 PDF Invoice & Send COD Order Confirmation Emails
      let revisionRecord: DSLinkInvoiceRevision | undefined;
      try {
        const issued = await issueOrUpdateInvoiceRevision({
          invoicesStore: inMemoryInvoices,
          entity: orderDoc,
          order: orderDoc,
          paymentRequest: payRequest,
          triggerEvent: "cod_confirmed",
          paymentStatusBadge: "PAYMENT DUE ON DELIVERY",
          verifiedAmountReceived: 0,
          currentAmountDue: evaluation.orderTotalAmount,
          remainingBalanceAmount: evaluation.orderTotalAmount,
          paymentMethodLabel: "Cash on Delivery (COD)",
        });
        revisionRecord = issued.revisionRecord;
        persistLocalStore();

        const customerMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "customer",
          revision: issued.revisionRecord,
          order: orderDoc,
          paymentRequest: payRequest,
        });
        const adminMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "admin",
          revision: issued.revisionRecord,
          order: orderDoc,
          paymentRequest: payRequest,
        });

        await enqueueTransactionalEmailPair({
          eventType: "order_confirmed",
          recordId: orderDoc.orderId,
          requestRef: orderDoc.orderId,
          paymentRequestId: payRequest.id,
          orderId: orderDoc.orderId,
          customerEmail: email,
          customerSubject: customerMail.subject,
          customerHtml: customerMail.html,
          adminSubject: adminMail.subject,
          adminHtml: adminMail.html,
          invoiceRevision: issued.revisionRecord,
          pdfBuffer: issued.pdfBuffer,
        });
      } catch (codInvErr: any) {
        recordAuditLog(
          "checkout_cod_invoice_or_email_error",
          "customer_checkout",
          orderId,
          { error: codInvErr?.message || "COD invoice/email generation failed" },
          extractClientIp(req)
        );
      }

      const payAdminMeta = toAdminPaymentRequest(payRequest, orderDoc);

      return res.json({
        success: true,
        reused: false,
        isDraftOnly: false,
        orderId,
        invoiceNumber: orderDoc.invoiceNumber,
        invoiceRevision: revisionRecord?.revision ?? 1,
        requestRef: orderId,
        orderAccessToken,
        status: orderDoc.status,
        paymentStatus: orderDoc.paymentStatus,
        fulfillmentStatus: orderDoc.fulfillmentStatus,
        countryCode: evaluation.countryCode,
        carriers: orderDoc.carriers,
        codAvailable: evaluation.codAvailable,
        currency: evaluation.currency,
        paymentMethod: orderDoc.paymentMethod,
        productId: primaryItem.productId,
        productName: orderDoc.productName,
        servicePlanId: resolvedServicePlan ? resolvedServicePlan.id : null,
        servicePlanName: resolvedServicePlan ? resolvedServicePlan.name : null,
        servicePlanFeeBdt: resolvedServicePlan ? resolvedServicePlan.monthlyFeeBdt : 0,
        items: evaluation.items,
        unitPrice: primaryItem.unitPrice,
        quantity: totalQty,
        subtotal: evaluation.subtotalAmount,
        shippingFee: evaluation.shippingFeeAmount,
        totalAmount: evaluation.orderTotalAmount,
        displayCurrency: targetCurrency,
        estimatedConvertedTotal: converted.amount,
        paymentRequest: {
          id: payAdminMeta.id,
          token: payAdminMeta.token,
          requestRef: payAdminMeta.requestRef,
          payPath: payAdminMeta.payPath,
          payUrl: payAdminMeta.payUrl,
          status: payAdminMeta.status,
          requestedAmount: payAdminMeta.requestedAmount,
          requestedAmountBdt: payAdminMeta.requestedAmountBdt,
          currency: payAdminMeta.currency,
          eligibleMethods: payAdminMeta.eligibleMethods,
          expiresAt: payAdminMeta.expiresAt,
        },
        message: "Order saved and DSLink Pay payment link created.",
      });
    } catch (error: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[Checkout] Promo order endpoint error:", {
        errorRef,
        message: error?.message || String(error),
      });
      return res.status(500).json({
        success: false,
        code: "CHECKOUT_ORDER_ERROR",
        errorRef,
        error: "Could not place your order right now. Please retry shortly.",
      });
    }
  });

  // ============================================================================
  // DSLINK PAY — PUBLIC SCOPED PAYMENT LINK ENDPOINTS (ZERO PII, NO LOGIN NEEDED)
  // ============================================================================
  // Storefront product/variant availability & authoritative server price check (supports POST and GET)
  const handleValidateSelection: express.RequestHandler = (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const rawId = String(
      req.body?.variantId ||
        req.body?.productId ||
        req.query?.variantId ||
        req.query?.productId ||
        ""
    ).trim();
    const variantHint = String(req.body?.variant || req.query?.variant || "")
      .trim()
      .toLowerCase();

    // Check retired products/variants first — never silently substitute another kit or price
    const retiredId = resolveRetiredProductId(rawId, variantHint);
    if (retiredId) {
      return res.status(409).json({
        success: false,
        optionUnavailable: true,
        retired: true,
        productId: retiredId,
        error: DSLINK_PAY_MESSAGES_BN.optionUnavailable,
      });
    }

    let productId = rawId;
    if (
      rawId === "starlink-standard-4x" &&
      (variantHint === "bd-residential" || variantHint === "bangladesh-residential")
    ) {
      productId = "starlink-standard-4x-bd-residential";
    } else if (rawId === "starlink-standard-4x" && variantHint === "rental") {
      productId = "starlink-rental-kit";
    }
    const quantity = Math.max(
      1,
      Math.min(20, Math.floor(Number(req.body?.quantity ?? req.query?.quantity) || 1))
    );
    const prod =
      serverPricingCatalog.products[productId] ||
      (productId
        ? resolveAuthoritativeProduct(productId, req.body?.productName, variantHint)
        : undefined);
    if (!prod || !productId || !serverPricingCatalog.products[prod.id]) {
      return res.status(404).json({
        success: false,
        error: DSLINK_PAY_MESSAGES_BN.optionUnavailable,
      });
    }
    if (prod.active === false || prod.retired || prod.stock < quantity) {
      return res.status(409).json({
        success: false,
        optionUnavailable: true,
        retired: Boolean(prod.retired),
        error: DSLINK_PAY_MESSAGES_BN.optionUnavailable,
      });
    }
    const rawServicePlanId = String(
      req.body?.servicePlanId ?? req.query?.servicePlanId ?? ""
    )
      .trim()
      .toLowerCase()
      .replace(/_/g, "-");
    const paymentMethodHint = String(
      req.body?.paymentMethod ?? req.query?.paymentMethod ?? ""
    )
      .trim()
      .toLowerCase()
      .replace(/[-\s]+/g, "_");

    const eligiblePlans = getEligiblePlansForProduct(prod.id);
    let matchedPlan = null;
    if (rawServicePlanId) {
      matchedPlan = eligiblePlans.find((p) => p.id === rawServicePlanId) || null;
      if (!matchedPlan) {
        return res.status(400).json({
          success: false,
          code: "INCOMPATIBLE_SERVICE_PLAN",
          error: "Selected monthly plan is not compatible with this product.",
          eligiblePlanIds: eligiblePlans.map((p) => p.id),
        });
      }
    }

    const isRentalProduct = prod.category === "rental";
    const isAccessoryProduct =
      prod.category === "accessory" || isAccessoryProductId(prod.id);
    const isCodSelected = paymentMethodHint === "cod" || paymentMethodHint === "cash_on_delivery";
    const isBanglaQrOrUnset =
      !paymentMethodHint ||
      paymentMethodHint === "bangla_qr" ||
      paymentMethodHint === "banglaqr";

    let promoEligible = false;
    let promoReason = "Eligible on qualifying purchase-kit orders paid in advance via Bangla QR.";
    if (isRentalProduct) {
      promoReason = "Rental kits are excluded from the 3-Month Service Credit Promo.";
    } else if (isAccessoryProduct) {
      promoReason = "Accessories are excluded from the 3-Month Service Credit Promo.";
    } else if (isCodSelected) {
      promoReason = "Cash on Delivery (COD) orders are excluded. Advance payment via Bangla QR is required.";
    } else if (!isBanglaQrOrUnset) {
      promoReason = "Advance payment via Bangla QR is required to qualify for this promo.";
    } else {
      promoEligible = true;
    }

    const monthlyPlanFeeBdt = matchedPlan ? matchedPlan.monthlyFeeBdt : 0;

    return res.json({
      success: true,
      product: {
        id: prod.id,
        name: prod.name,
        variantLabel: prod.variantLabel,
        price: prod.price,
        referencePrice: prod.referencePrice,
        category: prod.category,
        stock: prod.stock,
        active: prod.active,
        image: prod.image,
      },
      servicePlanId: matchedPlan ? matchedPlan.id : null,
      servicePlan: matchedPlan
        ? {
            id: matchedPlan.id,
            nameEn: matchedPlan.nameEn,
            nameBn: matchedPlan.nameBn,
            monthlyFeeBdt: matchedPlan.monthlyFeeBdt,
          }
        : null,
      eligiblePlanIds: eligiblePlans.map((p) => p.id),
      quantity,
      lineTotal: Math.round(prod.price * quantity),
      firstMonthTotalWithPlan: Math.round(prod.price * quantity) + monthlyPlanFeeBdt,
      promoEligibility: {
        id: "three_month_service_credit",
        eligible: promoEligible,
        requiresPaymentMethod: "bangla_qr",
        excludedCategories: ["rental", "accessory"],
        excludedPaymentMethods: ["cod"],
        reason: promoReason,
      },
    });
  };
  app.post("/api/storefront/validate-selection", handleValidateSelection);
  app.get("/api/storefront/validate-selection", handleValidateSelection);

  // Resolve short-lived checkout confirmation reference for the storefront Order Confirmed popup
  app.get("/api/pay/confirmation/:ref", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const ref = String(req.params.ref || "").trim();
    if (!/^[a-f0-9]{16,64}$/i.test(ref)) {
      return res.status(404).json({ success: false, error: "Confirmation not found." });
    }
    let rec = inMemoryConfirmations.get(ref);
    let reqRec = rec ? inMemoryPaymentRequests.find((r) => r.id === rec!.paymentRequestId) : undefined;
    if (!rec) {
      const dbReq = await findPaymentRequestByConfirmationRefFromSupabase(ref);
      if (dbReq?.id) {
        reqRec = dbReq as ServerPaymentRequestRecord;
        if (!inMemoryPaymentRequests.some((r) => r.id === reqRec!.id)) {
          inMemoryPaymentRequests.unshift(reqRec);
        }
        rec = {
          ref,
          paymentRequestId: reqRec.id,
          orderId: reqRec.orderId || reqRec.requestRef,
          invoiceNumber: reqRec.invoiceNumber,
          completionType:
            (reqRec as any).confirmationCompletionType ||
            (reqRec.status === "cod_selected"
              ? "cod"
              : reqRec.stripePaymentIntentId || reqRec.stripeSessionId
              ? "card"
              : "manual"),
          createdAt: (reqRec as any).confirmationIssuedAt || reqRec.updatedAt || reqRec.createdAt,
          expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        };
        inMemoryConfirmations.set(ref, rec);
      }
    }
    if (!rec) {
      return res.status(404).json({ success: false, error: "Confirmation expired or not found." });
    }
    if (!reqRec) {
      reqRec = await hydratePaymentRequestById(rec.paymentRequestId);
    }
    const order = await hydrateOrderByOrderId(reqRec?.orderId || rec.orderId);
    let draft = reqRec?.draftId
      ? inMemoryCheckoutDrafts.find((d) => d.draftId === reqRec!.draftId)
      : undefined;
    if (!draft && reqRec?.draftId) {
      draft = (await fetchCheckoutDraftFromSupabase(reqRec.draftId)) || undefined;
    }
    const summary = order ? recomputeOrderPaymentSummary(order) : null;
    const currency: DSLinkPayCurrency = (reqRec?.currency || order?.currency || "BDT") === "USD" ? "USD" : "BDT";
    const orderTotalAmount = summary?.orderTotalAmount ?? order?.orderTotalAmount ?? draft?.orderTotalAmount ?? reqRec?.requestedAmount ?? 0;
    const paidAmount = summary?.paidAmount ?? 0;
    const remainingBalanceAmount = summary?.remainingBalanceAmount ?? Math.max(0, orderTotalAmount - paidAmount);

    let paymentStatusCode: "under_review" | "advance_paid" | "fully_paid" | "cod_due" = "under_review";
    let paymentStatusLabelBn: string = DSLINK_PAY_MESSAGES_BN.statusUnderReview;

    if (reqRec?.status === "cod_selected" || rec.completionType === "cod") {
      paymentStatusCode = "cod_due";
      paymentStatusLabelBn = DSLINK_PAY_MESSAGES_BN.statusCodDue;
    } else if (reqRec?.status === "paid") {
      if (remainingBalanceAmount > 0) {
        paymentStatusCode = "advance_paid";
        paymentStatusLabelBn = DSLINK_PAY_MESSAGES_BN.statusAdvancePaid;
      } else {
        paymentStatusCode = "fully_paid";
        paymentStatusLabelBn = DSLINK_PAY_MESSAGES_BN.statusFullyPaid;
      }
    }

    return res.json({
      success: true,
      confirmation: {
        ref: rec.ref,
        orderNumber: order?.orderId || reqRec?.orderId || rec.orderId,
        invoiceNumber: order?.invoiceNumber || reqRec?.invoiceNumber || rec.invoiceNumber || "",
        paymentStatusCode,
        paymentStatusLabelBn,
        paidAmount,
        remainingBalanceAmount,
        orderTotalAmount,
        currency,
        completionType: rec.completionType,
        createdAt: rec.createdAt,
      },
    });
  });

  // Switch eligible payment request between Full Payment (100%) and 30% Advance on /pay/:token
  app.post("/api/pay/:token/select-payment-plan", rateLimitMutation(30), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const token = String(req.params.token || "").trim();
    if (!PAY_TOKEN_REGEX.test(token)) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const reqRec = await hydratePaymentRequestByToken(token);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    evaluateRequestExpiry(reqRec);
    if (reqRec.status !== "pending" && reqRec.status !== "rejected") {
      return res.status(409).json({
        success: false,
        error: "এই পেমেন্ট রিকোয়েস্টের ধরন এখন পরিবর্তন করা যাবে না।",
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    }
    if (
      reqRec.isManualPaymentLink ||
      isOrderRental(ctx.entity) ||
      reqRec.paymentType === "subscription" ||
      reqRec.paymentType === "remaining"
    ) {
      return res.status(400).json({
        success: false,
        error: "এই পেমেন্ট লিংকের জন্য নির্ধারিত অঙ্ক পরিবর্তন করা যাবে না।",
      });
    }
    const mode = String(req.body?.paymentPlanMode || "full").trim() === "advance_30" ? "advance_30" : "full";
    const orderTotal = roundCurrencyAmount(
      Number(ctx.entity.orderTotalAmount ?? ctx.entity.totalAmount ?? reqRec.requestedAmount) || 0,
      reqRec.currency
    );
    const advPercent = getAdvancePercentConfig();
    const advCalc = computeAdvanceAmountsInMinorUnits(orderTotal, reqRec.currency, advPercent);
    const nextAmount = mode === "advance_30" ? advCalc.advanceAmount : orderTotal;
    const nextMinor = mode === "advance_30" ? advCalc.advanceAmountMinor : toMinorUnits(orderTotal, reqRec.currency);
    const amountChanged = nextMinor !== reqRec.requestedAmountMinor;

    reqRec.paymentPlanMode = mode;
    reqRec.advancePercent = advPercent;
    reqRec.paymentType = mode === "advance_30" ? "advance" : "full";
    reqRec.requestedAmount = nextAmount;
    reqRec.requestedAmountMinor = nextMinor;
    reqRec.requestedAmountBdt =
      reqRec.currency === "BDT"
        ? Math.round(nextAmount)
        : convertUsdToBdtServer(nextAmount, getDSLinkRulesConfig().bdtToUsdRate);
    if (amountChanged) {
      // Force fresh Stripe PaymentIntent / Checkout Session for the updated amount
      reqRec.stripePaymentIntentId = undefined;
      reqRec.stripePaymentIntentClientSecret = undefined;
      reqRec.stripeSessionId = undefined;
      reqRec.stripeSessionUrl = undefined;
      reqRec.stripeExpectedAmountMinor = undefined;
      reqRec.stripePaymentStatus = undefined;
    }
    reqRec.updatedAt = new Date().toISOString();
    await persistPaymentRequestRecord(reqRec);

    return res.json({
      success: true,
      paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
    });
  });

  // Embedded Stripe Elements PaymentIntent creation for /pay/:token Card tab
  app.post("/api/pay/:token/create-payment-intent", rateLimitMutation(30), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (!isStripeEnabled()) {
      return res.status(403).json({
        success: false,
        error: "Card payments via Stripe are currently disabled.",
      });
    }
    const token = String(req.params.token || "").trim();
    if (!PAY_TOKEN_REGEX.test(token)) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const reqRec = await hydratePaymentRequestByToken(token);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    evaluateRequestExpiry(reqRec);
    if (reqRec.status === "paid") {
      return res.status(409).json({
        success: false,
        error: "এই পেমেন্ট লিংকের পেমেন্ট ইতিমধ্যে সম্পন্ন হয়েছে।",
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    }
    if (reqRec.status === "cancelled" || reqRec.status === "revoked" || reqRec.status === "expired") {
      return res.status(410).json({
        success: false,
        error: "এই পেমেন্ট লিংকটি বাতিল বা মেয়াদোত্তীর্ণ হয়েছে।",
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    }
    const { eligibleMethods } = computeLiveEligibleMethodsForRequest(reqRec, ctx.entity);
    if (!eligibleMethods.includes("card")) {
      return res.status(403).json({
        success: false,
        error: "Card payment is not eligible or not configured for this payment request.",
      });
    }

    try {
      const result = await createStripePaymentIntentForPaymentRequest({
        paymentRequest: reqRec,
        order: ctx.order,
        draft: ctx.draft,
        onMutated: async () => {
          await persistPaymentRequestRecord(reqRec);
          recordAuditLog(
            "dslink_pay_stripe_pi_created",
            "customer",
            reqRec.requestRef,
            {
              paymentRequestId: reqRec.id,
              stripePaymentIntentId: reqRec.stripePaymentIntentId,
              requestedAmount: reqRec.requestedAmount,
              currency: reqRec.currency,
            },
            extractClientIp(req)
          );
        },
      });

      return res.status(result.httpStatus).json({
        success: result.success,
        ...(result.paymentIntentId ? { paymentIntentId: result.paymentIntentId } : {}),
        ...(result.clientSecret ? { clientSecret: result.clientSecret } : {}),
        ...(result.publishableKey ? { publishableKey: result.publishableKey } : {}),
        ...(typeof result.amountMinor === "number" ? { amountMinor: result.amountMinor } : {}),
        ...(result.currency ? { currency: result.currency } : {}),
        ...(typeof result.reused === "boolean" ? { reused: result.reused } : {}),
        ...(result.error ? { error: result.error } : {}),
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    } catch (err: any) {
      console.error("[DSLink Pay] Unexpected PaymentIntent route error:", err?.message || err);
      return res.status(502).json({
        success: false,
        error: "Could not initialize card payment right now. Please try again.",
      });
    }
  });

  app.get("/api/pay/:token", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const token = String(req.params.token || "").trim();
    if (!token || token.startsWith("__sys_") || !PAY_TOKEN_REGEX.test(token)) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const reqRec = await hydratePaymentRequestByToken(token);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: DSLINK_PAY_MESSAGES_BN.linkUnavailable });
    }
    return res.json({
      success: true,
      paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
    });
  });

  app.post("/api/pay/:token/submit", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const token = String(req.params.token || "").trim();
      if (!token || token.startsWith("__sys_") || !PAY_TOKEN_REGEX.test(token)) {
        return res.status(404).json({ success: false, error: "Invalid payment link." });
      }
      const reqRec = await hydratePaymentRequestByToken(token);
      if (!reqRec) {
        return res.status(404).json({ success: false, error: "Payment link not found." });
      }
      const ctx = resolveRequestContext(reqRec);
      if (!ctx.entity) {
        return res.status(404).json({ success: false, error: "Associated order or draft not found." });
      }

      evaluateRequestExpiry(reqRec);

      if (reqRec.status === "paid") {
        return res.status(409).json({
          success: false,
          error: "এই পেমেন্ট লিংকের পেমেন্ট ইতিমধ্যে নিশ্চিত হয়েছে। (This payment link is already paid.)",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.status === "expired") {
        return res.status(410).json({
          success: false,
          error: "এই পেমেন্ট লিংকের মেয়াদ শেষ হয়ে গেছে। (This payment link has expired.)",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.status === "revoked" || reqRec.status === "cancelled") {
        return res.status(410).json({
          success: false,
          error: "পেমেন্ট রিকোয়েস্ট বাতিল হয়েছে। নতুন পেমেন্ট জমা দেওয়া যাবে না। (This payment request is cancelled or no longer active.)",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.status === "under_review") {
        return res.status(409).json({
          success: false,
          error: "পেমেন্ট যাচাই চলছে। আপনার ট্রানজেকশন আইডি ইতিমধ্যে জমা হয়েছে।",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.status === "cod_selected") {
        return res.status(409).json({
          success: false,
          error: "এই অর্ডারের জন্য ক্যাশ অন ডেলিভারি নির্বাচিত হয়েছে।",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }

      const {
        method = "bangla_qr",
        trxId = "",
        bankTransferReference = "",
        senderBankName = "",
        institutionId = "",
        institutionName = "",
        senderHint = "",
        proofFile = null,
      } = req.body || {};

      const isNpsbSubmission = String(institutionId || "").trim().toLowerCase() === "npsb-city-bank";
      const resolvedMethod: DSLinkPayMethod = isNpsbSubmission
        ? "bank_transfer"
        : method === "bank_transfer"
        ? "bank_transfer"
        : "bangla_qr";

      if (resolvedMethod !== "bangla_qr" && resolvedMethod !== "bank_transfer") {
        return res.status(400).json({
          success: false,
          error: "Select an eligible MFS, Bangla QR, or NPSB bank option.",
        });
      }

      if (isNpsbSubmission && !getNpsbCityBankConfig().available) {
        return res.status(503).json({
          success: false,
          error: DSLINK_PAY_MESSAGES_BN.npsbUnavailable,
        });
      }

      // Strictly enforce server-side method eligibility (blocks MFS/Bank/QR/TrxID for international USD requests!)
      const { eligibleMethods } = computeLiveEligibleMethodsForRequest(reqRec, ctx.entity);
      if (!eligibleMethods.includes(resolvedMethod) || reqRec.currency !== "BDT") {
        return res.status(400).json({
          success: false,
          error: "MFS, Bank, and Bangla QR payments are not eligible for this destination or currency.",
        });
      }

      const rawTrx = String(trxId || bankTransferReference || "").trim();
      const normTrx = normalizeTrxId(rawTrx);
      if (!normTrx || !TRX_ID_REGEX.test(normTrx)) {
        return res.status(400).json({
          success: false,
          error: isNpsbSubmission
            ? DSLINK_PAY_MESSAGES_BN.bankRefRequired
            : DSLINK_PAY_MESSAGES_BN.trxIdRequired,
        });
      }

      // Validate optional payment proof screenshot/receipt BEFORE mutating payment status
      let parsedProof:
        | { buffer: Buffer; mimeType: string; safeFileName: string; displayFileName: string; fileSizeBytes: number }
        | null = null;
      if (proofFile) {
        const validatedProof = parseAndValidatePaymentProofUpload(proofFile);
        if (!validatedProof.ok) {
          return res.status(400).json({
            success: false,
            code: "INVALID_PAYMENT_PROOF",
            error: validatedProof.error,
          });
        }
        parsedProof = validatedProof;
      }

      const duplicate = findDuplicateTrxIdConflict(normTrx, {
        excludeRequestId: reqRec.id,
        excludeOrderId: ctx.order?.orderId,
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          error: "এই ট্রানজেকশন আইডি ইতিমধ্যে অন্য একটি রিকোয়েস্টে ব্যবহৃত হয়েছে। সঠিক রেফারেন্স দিন অথবা সাপোর্টে যোগাযোগ করুন।",
        });
      }

      // Upload proof BEFORE final status mutation when a file is attached
      let proofUploadResult: Awaited<ReturnType<typeof uploadPaymentProofToPrivateStorage>> | null = null;
      if (parsedProof) {
        proofUploadResult = await uploadPaymentProofToPrivateStorage({
          buffer: parsedProof.buffer,
          mimeType: parsedProof.mimeType,
          safeFileName: parsedProof.safeFileName,
          paymentRequestId: reqRec.id,
          orderId: ctx.order?.orderId || reqRec.orderId || undefined,
          draftId: ctx.draft?.draftId || reqRec.draftId || undefined,
        });

        if (proofUploadResult.configured && !proofUploadResult.success) {
          return res.status(500).json({
            success: false,
            code: "PAYMENT_PROOF_UPLOAD_FAILED",
            error: `Could not upload your payment proof securely (${proofUploadResult.error || "storage error"}). Please try again.`,
          });
        }
      }

      const cleanSenderBank = String(senderBankName || "").trim().slice(0, 120);
      const nowIso = new Date().toISOString();
      reqRec.status = "under_review";
      reqRec.submittedMethod = resolvedMethod;
      reqRec.submittedTrxId = rawTrx.slice(0, 64);
      reqRec.normalizedTrxId = normTrx;
      reqRec.senderBankName = cleanSenderBank || undefined;
      reqRec.selectedInstitutionId =
        String(institutionId || "").trim().slice(0, 64) ||
        (isNpsbSubmission ? "npsb-city-bank" : undefined);
      reqRec.selectedInstitutionName =
        String(institutionName || "").trim().slice(0, 120) ||
        (isNpsbSubmission ? "NPSB — City Bank Transfer" : undefined);
      reqRec.senderHint = String(senderHint || cleanSenderBank || "").trim().slice(0, 80) || undefined;
      reqRec.rejectionReason = undefined;
      reqRec.submittedAt = nowIso;
      reqRec.updatedAt = nowIso;
      if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
      reqRec.reviewHistory.push({
        at: nowIso,
        action: "submitted",
        actor: "customer",
        expectedAmount: reqRec.requestedAmount,
        reference: reqRec.submittedTrxId,
        note: isNpsbSubmission
          ? `NPSB — City Bank Transfer${cleanSenderBank ? ` (Sender Bank: ${cleanSenderBank})` : ""}${parsedProof ? ` · Proof: ${parsedProof.displayFileName}` : ""}`
          : `${reqRec.selectedInstitutionName || "Bangla QR"}${parsedProof ? ` · Proof: ${parsedProof.displayFileName}` : ""}`,
      });

      let verifiedPaidSoFar = 0;
      let remainingBalanceSoFar = reqRec.requestedAmount;

      if (ctx.subscriberInvoice) {
        await submitSubscriberPaymentConfirmation({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(),
          invoiceId: ctx.subscriberInvoice.id,
          paymentMethod: resolvedMethod === "bank_transfer" ? "bank_transfer" : "dslink_pay_manual",
          transactionReference: reqRec.submittedTrxId,
          amountReported: reqRec.requestedAmount,
          notes: reqRec.selectedInstitutionName
            ? `${reqRec.selectedInstitutionName}${reqRec.senderHint ? ` (${reqRec.senderHint})` : ""}`
            : reqRec.senderHint,
          submittedByEmail: ctx.subscriberInvoice.customerEmail,
        });
        issueCheckoutConfirmationRef(reqRec, ctx.entity, "manual");
        await persistPaymentRequestRecord(reqRec);
        return res.json({
          success: true,
          invoiceNumber: ctx.subscriberInvoice.invoiceNumber,
          invoiceRevision: 1,
          confirmationRef: reqRec.confirmationRef,
          message: DSLINK_PAY_MESSAGES_BN.manualSubmitSuccess,
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }

      if (reqRec.isManualPaymentLink && reqRec.manualLink) {
        issueCheckoutConfirmationRef(reqRec, ctx.entity, "manual");
        await persistPaymentRequestRecord(reqRec);
        persistLocalStore();
        recordAuditLog(
          "dslink_manual_pay_reference_submitted",
          "customer",
          reqRec.invoiceNumber || reqRec.requestRef,
          {
            paymentRequestId: reqRec.id,
            invoiceNumber: reqRec.invoiceNumber,
            method: resolvedMethod,
            trxId: reqRec.submittedTrxId,
            requestedAmount: reqRec.requestedAmount,
          },
          extractClientIp(req)
        );
        return res.json({
          success: true,
          invoiceNumber: reqRec.invoiceNumber,
          confirmationRef: reqRec.confirmationRef,
          message: DSLINK_PAY_MESSAGES_BN.manualSubmitSuccess,
          paymentRequest: toPublicPaymentRequest(reqRec),
        });
      }

      // Materialize sequential DSL-XXXXX order record in Under Review status (paidAmount remains 0 until finance verifies)
      let order = ctx.order;
      if (!order && ctx.draft) {
        order = createFinalOrderFromDraft(ctx.draft, {
          paymentMethod: isNpsbSubmission ? "npsb_city_bank" : resolvedMethod,
          paymentStatus: "Under Review",
          orderStatus: "Pending Verification",
          trxId: reqRec.submittedTrxId,
          senderBankName: cleanSenderBank || reqRec.selectedInstitutionName,
          senderNumber: reqRec.senderHint,
        });
        reqRec.orderId = order.orderId;
        reqRec.requestRef = order.orderId;
        reqRec.invoiceNumber = order.invoiceNumber;
        ctx.order = order;
      }

      if (order) {
        order.paymentMethod = isNpsbSubmission ? "npsb_city_bank" : resolvedMethod;
        order.trxId = reqRec.submittedTrxId;
        if (cleanSenderBank || reqRec.selectedInstitutionName) {
          order.senderBankName = cleanSenderBank || reqRec.selectedInstitutionName;
        }
        if (reqRec.senderHint) order.senderNumber = reqRec.senderHint;
        const summary = recomputeOrderPaymentSummary(order);
        verifiedPaidSoFar = reqRec.paymentType === "subscription" ? 0 : summary.paidAmount;
        remainingBalanceSoFar =
          reqRec.paymentType === "subscription" ? reqRec.requestedAmount : summary.remainingBalanceAmount;
        issueCheckoutConfirmationRef(reqRec, order, "manual");
      } else if (ctx.draft) {
        verifiedPaidSoFar = 0;
        remainingBalanceSoFar = ctx.draft.orderTotalAmount;
        issueCheckoutConfirmationRef(reqRec, ctx.draft, "manual");
      }

      if (parsedProof && proofUploadResult) {
        const proofId = `PRF-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
        const customerUid =
          (order as any)?.customerUserId || (ctx.draft as any)?.customerUserId || reqRec.customerUserId;
        const customerEmail = String(
          order?.customerEmail || order?.email || ctx.draft?.customerEmail || ctx.draft?.email || ""
        ).trim();

        const proofRecord: ServerPaymentProofRecord = {
          id: proofId,
          paymentRequestId: reqRec.id,
          orderId: order?.orderId || reqRec.orderId || undefined,
          draftId: ctx.draft?.draftId || reqRec.draftId || undefined,
          customerUserId: customerUid,
          customerEmail: customerEmail || undefined,
          storageBucket: proofUploadResult.storageBucket || PRIVATE_PAYMENT_PROOFS_BUCKET,
          storagePath: proofUploadResult.storagePath,
          fileName: parsedProof.displayFileName,
          mimeType: parsedProof.mimeType,
          fileSizeBytes: parsedProof.fileSizeBytes,
          trxId: reqRec.submittedTrxId,
          paymentMethod: isNpsbSubmission ? "npsb_city_bank" : resolvedMethod,
          expectedAmount: reqRec.requestedAmount,
          currency: reqRec.currency,
          status: "pending_verification",
          storageBacked: proofUploadResult.success,
          ...(!proofUploadResult.configured
            ? {
                localPreviewDataUrl: `data:${parsedProof.mimeType};base64,${parsedProof.buffer.toString("base64")}`,
              }
            : {}),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        inMemoryPaymentProofs.unshift(proofRecord);

        if (!Array.isArray(reqRec.paymentProofs)) reqRec.paymentProofs = [];
        reqRec.paymentProofs.push({
          id: proofRecord.id,
          fileName: proofRecord.fileName,
          mimeType: proofRecord.mimeType,
          fileSizeBytes: proofRecord.fileSizeBytes,
          status: "pending_verification",
          uploadedAt: nowIso,
          storageBacked: proofRecord.storageBacked,
        });

        await persistPaymentProofToSupabase({
          id: proofRecord.id,
          paymentRequestId: proofRecord.paymentRequestId,
          orderId: proofRecord.orderId,
          draftId: proofRecord.draftId,
          customerUserId: proofRecord.customerUserId,
          customerEmail: proofRecord.customerEmail,
          storageBucket: proofRecord.storageBucket,
          storagePath: proofRecord.storagePath,
          fileName: proofRecord.fileName,
          mimeType: proofRecord.mimeType,
          fileSizeBytes: proofRecord.fileSizeBytes,
          trxId: proofRecord.trxId,
          paymentMethod: proofRecord.paymentMethod,
          expectedAmount: proofRecord.expectedAmount,
          currency: proofRecord.currency,
          status: "pending_verification",
          auditHistory: [
            {
              at: nowIso,
              event: "proof_uploaded",
              actor: "customer",
              trxId: proofRecord.trxId,
            },
          ],
          createdAt: nowIso,
        });
      }

      if (order) {
        const orderPersist = await persistOrderToSupabase(order);
        if (process.env.VERCEL === "1" && !orderPersist.configured) {
          const errorRef = makeSafeErrorRef();
          return res.status(503).json({
            success: false,
            code: "SUPABASE_NOT_CONFIGURED",
            errorRef,
            error: "Order database is temporarily unavailable. Please try submitting again shortly.",
          });
        }
        if (orderPersist.configured && !orderPersist.success) {
          return res.status(500).json({
            success: false,
            code: "SUPABASE_ORDER_SAVE_FAILED",
            error: `Could not save your order to Supabase (${orderPersist.error || "storage error"}). Please try submitting again.`,
          });
        }
      }
      if (ctx.draft) {
        await persistCheckoutDraftToSupabase(ctx.draft);
      }
      await persistPaymentRequestRecord(reqRec);
      await persistPaymentAuditLogToSupabase({
        paymentRequestId: reqRec.id,
        orderId: order?.orderId || reqRec.orderId || undefined,
        draftId: ctx.draft?.draftId || reqRec.draftId || undefined,
        eventType: parsedProof ? "customer_payment_and_proof_submitted" : "customer_payment_submitted",
        actor: "customer",
        previousStatus: "pending",
        nextStatus: "under_review",
        expectedAmount: reqRec.requestedAmount,
        currency: reqRec.currency,
        paymentMethod: isNpsbSubmission ? "npsb_city_bank" : resolvedMethod,
        reference: reqRec.submittedTrxId,
        metadata: {
          hasProofUpload: Boolean(parsedProof),
          proofFileName: parsedProof?.displayFileName || null,
          institutionId: reqRec.selectedInstitutionId || null,
        },
      });

      // Generate A4 PDF Invoice Revision & Queue Emails cleanly post-commit
      let invoiceRecord: DSLinkInvoiceRecord | undefined;
      let revisionRecord: DSLinkInvoiceRevision | undefined;
      try {
        const issued = await issueOrUpdateInvoiceRevision({
          invoicesStore: inMemoryInvoices,
          entity: order || ctx.draft,
          order,
          draft: ctx.draft,
          paymentRequest: reqRec,
          triggerEvent: "trxid_submitted",
          paymentStatusBadge: "PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে",
          verifiedAmountReceived: verifiedPaidSoFar,
          currentAmountDue: reqRec.requestedAmount,
          remainingBalanceAmount: remainingBalanceSoFar,
          submittedTrxId: reqRec.submittedTrxId,
          submittedProviderName: isNpsbSubmission
            ? `NPSB — City Bank Transfer${cleanSenderBank ? ` · ${cleanSenderBank}` : ""}`
            : reqRec.selectedInstitutionName,
          paymentMethodLabel: isNpsbSubmission
            ? "NPSB — City Bank Transfer"
            : resolvedMethod === "bank_transfer"
            ? "Bank Transfer / Bangla QR"
            : "MFS / Bangla QR",
        });
        invoiceRecord = issued.invoiceRecord;
        revisionRecord = issued.revisionRecord;
        persistLocalStore();

        const customerEmail = String(
          ctx.order?.email || ctx.order?.customerEmail || ctx.draft?.email || ctx.draft?.customerEmail || ""
        ).trim();
        const customerMail = buildInvoiceTransactionalEmailContent({
          eventType: "trxid_submitted",
          recipientRole: "customer",
          revision: issued.revisionRecord,
          order: ctx.order,
          paymentRequest: reqRec,
        });
        const adminMail = buildInvoiceTransactionalEmailContent({
          eventType: "trxid_submitted",
          recipientRole: "admin",
          revision: issued.revisionRecord,
          order: ctx.order,
          paymentRequest: reqRec,
        });

        await enqueueTransactionalEmailPair({
          eventType: "trxid_submitted",
          recordId: reqRec.id,
          requestRef: reqRec.orderId || reqRec.requestRef,
          paymentRequestId: reqRec.id,
          orderId: reqRec.orderId || undefined,
          draftId: reqRec.draftId,
          customerEmail,
          customerSubject: customerMail.subject,
          customerHtml: customerMail.html,
          adminSubject: adminMail.subject,
          adminHtml: adminMail.html,
          invoiceRevision: issued.revisionRecord,
          pdfBuffer: issued.pdfBuffer,
        });
      } catch (invOrMailErr: any) {
        recordAuditLog(
          "dslink_pay_submit_invoice_or_email_error",
          "customer",
          reqRec.requestRef,
          { error: invOrMailErr?.message || "Invoice/email generation failed after TrxID submission" },
          extractClientIp(req)
        );
      }

      recordAuditLog(
        "dslink_pay_reference_submitted",
        "customer",
        reqRec.requestRef,
        {
          paymentRequestId: reqRec.id,
          draftId: reqRec.draftId || null,
          orderId: reqRec.orderId || null,
          invoiceNumber: invoiceRecord?.invoiceNumber || reqRec.invoiceNumber || order?.invoiceNumber || null,
          invoiceRevision: revisionRecord?.revision ?? null,
          method,
          trxId: reqRec.submittedTrxId,
          institution: reqRec.selectedInstitutionName || null,
          requestedAmount: reqRec.requestedAmount,
          currency: reqRec.currency,
        },
        extractClientIp(req)
      );

      return res.json({
        success: true,
        orderId: reqRec.orderId || undefined,
        invoiceNumber: invoiceRecord?.invoiceNumber || reqRec.invoiceNumber || order?.invoiceNumber,
        invoiceRevision: revisionRecord?.revision ?? 1,
        confirmationRef: reqRec.confirmationRef,
        message: DSLINK_PAY_MESSAGES_BN.manualSubmitSuccess,
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[DSLink Pay] TrxID submission failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        code: "PAYMENT_SUBMIT_ERROR",
        errorRef,
        error: "পেমেন্টের তথ্য জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }
  });

  // Allow customer who selected Cash on Delivery (COD) to pay online anytime via the same DSLink Pay link
  app.post("/api/pay/:token/pay-online-instead", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const token = String(req.params.token || "").trim();
      if (!PAY_TOKEN_REGEX.test(token)) {
        return res.status(404).json({ success: false, error: "Invalid payment link." });
      }
      const reqRec = await hydratePaymentRequestByToken(token);
      if (!reqRec) {
        return res.status(404).json({ success: false, error: "Payment link not found." });
      }
      const ctx = resolveRequestContext(reqRec);
      if (!ctx.entity) {
        return res.status(404).json({ success: false, error: "Associated order or draft not found." });
      }
      if (reqRec.status !== "cod_selected") {
        return res.json({
          success: true,
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      const nowIso = new Date().toISOString();
      reqRec.status = "pending";
      reqRec.updatedAt = nowIso;
      if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
      reqRec.reviewHistory.push({
        at: nowIso,
        action: "reopened_for_online_pay",
        actor: "customer",
        expectedAmount: reqRec.requestedAmount,
        note: "Customer opted to pay online via DSLink Pay alongside COD order",
      });
      await persistPaymentRequestRecord(reqRec);
      return res.json({
        success: true,
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[DSLink Pay] pay-online-instead failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        errorRef,
        error: "অনলাইন পেমেন্ট অপশন চালু করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }
  });

  app.post("/api/pay/:token/select-cod", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const token = String(req.params.token || "").trim();
      if (!PAY_TOKEN_REGEX.test(token)) {
        return res.status(404).json({ success: false, error: "Invalid payment link." });
      }
      const reqRec = await hydratePaymentRequestByToken(token);
      if (!reqRec) {
        return res.status(404).json({ success: false, error: "Payment link not found." });
      }
      const ctx = resolveRequestContext(reqRec);
      if (!ctx.entity) {
        return res.status(404).json({ success: false, error: "Associated order or draft not found." });
      }

      evaluateRequestExpiry(reqRec);

      const { eligibleMethods } = computeLiveEligibleMethodsForRequest(reqRec, ctx.entity);
      if (reqRec.isManualPaymentLink || !eligibleMethods.includes("cod")) {
        return res.status(400).json({
          success: false,
          error: "এই পেমেন্ট লিংকের জন্য ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য নয়। (Cash on Delivery is not eligible for this payment request.)",
        });
      }
      if (reqRec.status === "cod_selected") {
        return res.json({
          success: true,
          reused: true,
          orderId: ctx.order?.orderId || reqRec.orderId,
          invoiceNumber: reqRec.invoiceNumber || ctx.order?.invoiceNumber,
          confirmationRef: reqRec.confirmationRef,
          message: DSLINK_PAY_MESSAGES_BN.codAccepted,
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.status !== "pending" && reqRec.status !== "rejected") {
        return res.status(409).json({
          success: false,
          error: "এই পেমেন্ট লিংকটি আর পরিবর্তনযোগ্য নয়।",
          paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
        });
      }
      if (reqRec.codAdvanceRequiredAmount && reqRec.codAdvanceRequiredAmount > 0) {
        return res.status(400).json({
          success: false,
          error: `ক্যাশ অন ডেলিভারির আগে অগ্রিম ৳${reqRec.codAdvanceRequiredAmount.toLocaleString("en-US")} পরিশোধ করতে হবে।`,
        });
      }

      let order = ctx.order;
      if (!order && ctx.draft) {
        order = createFinalOrderFromDraft(ctx.draft, {
          paymentMethod: "cod",
          paymentStatus: "Pending COD Collection",
          orderStatus: "Confirmed",
        });
        reqRec.orderId = order.orderId;
        reqRec.requestRef = order.orderId;
      }

      const nowIso = new Date().toISOString();
      // Always settle full due-on-delivery balance when customer chooses Cash on Delivery (COD)
      const fullDueAmount = roundCurrencyAmount(
        Number(order?.orderTotalAmount ?? ctx.draft?.orderTotalAmount ?? reqRec.requestedAmount) ||
          reqRec.requestedAmount,
        reqRec.currency === "USD" ? "USD" : "BDT"
      );
      const fullDueBdt = Math.max(
        0,
        Math.round(
          Number(order?.orderTotalBdt ?? ctx.draft?.orderTotalBdt ?? reqRec.requestedAmountBdt) ||
            reqRec.requestedAmountBdt
        )
      );
      reqRec.paymentPlanMode = "full";
      reqRec.paymentType = "full";
      reqRec.requestedAmount = fullDueAmount;
      reqRec.requestedAmountMinor = Math.round(fullDueAmount * 100);
      reqRec.requestedAmountBdt = fullDueBdt;
      reqRec.status = "cod_selected";
      reqRec.submittedMethod = "cod";
      reqRec.submittedAt = nowIso;
      reqRec.updatedAt = nowIso;
      if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
      reqRec.reviewHistory.push({
        at: nowIso,
        action: "cod_confirmed",
        actor: "customer",
        expectedAmount: reqRec.requestedAmount,
        note: "Cash on Delivery selected",
      });

      let codPaidSoFar = 0;
      let codDueOnDelivery = reqRec.requestedAmount;

      if (order) {
        order.paymentMethod = "cod";
        order.status = "Confirmed";
        const summary = recomputeOrderPaymentSummary(order);
        codPaidSoFar = summary.paidAmount;
        codDueOnDelivery = summary.remainingBalanceAmount;
        reqRec.invoiceNumber = order.invoiceNumber;
        issueCheckoutConfirmationRef(reqRec, order, "cod");
      }

      if (order) {
        const codSave = await persistOrderToSupabase(order);
        if (process.env.VERCEL === "1" && !codSave.configured) {
          const errorRef = makeSafeErrorRef();
          return res.status(503).json({
            success: false,
            code: "SUPABASE_NOT_CONFIGURED",
            errorRef,
            error: "Order database is temporarily unavailable. Please try again shortly.",
          });
        }
        if (codSave.configured && !codSave.success) {
          return res.status(500).json({
            success: false,
            code: "SUPABASE_ORDER_SAVE_FAILED",
            error: `Could not confirm your COD order in Supabase (${codSave.error || "storage error"}). Please try again.`,
          });
        }
      }
      if (ctx.draft) {
        await persistCheckoutDraftToSupabase(ctx.draft);
      }
      await persistPaymentRequestRecord(reqRec);

      // Generate A4 PDF Invoice Revision marked "PAYMENT DUE ON DELIVERY" carrying invoiceNumber forward
      let invoiceRecord: DSLinkInvoiceRecord | undefined;
      let revisionRecord: DSLinkInvoiceRevision | undefined;
      try {
        const issued = await issueOrUpdateInvoiceRevision({
          invoicesStore: inMemoryInvoices,
          entity: order || ctx.draft,
          order,
          draft: ctx.draft,
          paymentRequest: reqRec,
          triggerEvent: "cod_confirmed",
          paymentStatusBadge: "PAYMENT DUE ON DELIVERY",
          verifiedAmountReceived: codPaidSoFar,
          currentAmountDue: codDueOnDelivery,
          remainingBalanceAmount: codDueOnDelivery,
          paymentMethodLabel: "Cash on Delivery (COD)",
        });
        invoiceRecord = issued.invoiceRecord;
        revisionRecord = issued.revisionRecord;
        persistLocalStore();

        const customerEmail = String(
          order?.email || order?.customerEmail || ctx.draft?.email || ctx.draft?.customerEmail || ""
        ).trim();
        const customerMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "customer",
          revision: issued.revisionRecord,
          order,
          paymentRequest: reqRec,
        });
        const adminMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "admin",
          revision: issued.revisionRecord,
          order,
          paymentRequest: reqRec,
        });

        await enqueueTransactionalEmailPair({
          eventType: "order_confirmed",
          recordId: order?.orderId || reqRec.id,
          requestRef: order?.orderId || reqRec.requestRef,
          paymentRequestId: reqRec.id,
          orderId: order?.orderId,
          draftId: reqRec.draftId,
          customerEmail,
          customerSubject: customerMail.subject,
          customerHtml: customerMail.html,
          adminSubject: adminMail.subject,
          adminHtml: adminMail.html,
          invoiceRevision: issued.revisionRecord,
          pdfBuffer: issued.pdfBuffer,
        });
      } catch (codInvErr: any) {
        recordAuditLog(
          "dslink_pay_cod_invoice_or_email_error",
          "customer",
          reqRec.orderId || reqRec.requestRef,
          { error: codInvErr?.message || "COD invoice/email generation failed" },
          extractClientIp(req)
        );
      }

      recordAuditLog(
        "dslink_pay_cod_selected",
        "customer",
        reqRec.orderId || reqRec.requestRef,
        {
          paymentRequestId: reqRec.id,
          invoiceNumber: invoiceRecord?.invoiceNumber || order?.invoiceNumber || reqRec.invoiceNumber || null,
          invoiceRevision: revisionRecord?.revision ?? null,
          codAmountBdt: order?.codAmountToCollectBdt ?? reqRec.requestedAmountBdt,
        },
        extractClientIp(req)
      );

      return res.json({
        success: true,
        orderId: order?.orderId || reqRec.orderId,
        invoiceNumber: invoiceRecord?.invoiceNumber || order?.invoiceNumber || reqRec.invoiceNumber,
        invoiceRevision: revisionRecord?.revision ?? 1,
        confirmationRef: reqRec.confirmationRef,
        message: DSLINK_PAY_MESSAGES_BN.codAccepted,
        paymentRequest: toPublicPaymentRequest(reqRec, order, ctx.draft),
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[DSLink Pay] select-cod failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        code: "COD_SELECT_ERROR",
        errorRef,
        error: "ক্যাশ অন ডেলিভারি নিশ্চিত করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }
  });

  // DSLink Pay — Start COD Advance Payment Request when COD requires an upfront advance (BD purchase kits only)
  app.post("/api/pay/:token/start-cod-advance", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const token = String(req.params.token || "").trim();
      if (!PAY_TOKEN_REGEX.test(token)) {
        return res.status(404).json({ success: false, error: "Invalid payment link." });
      }
      const reqRec = await hydratePaymentRequestByToken(token);
      if (!reqRec) {
        return res.status(404).json({ success: false, error: "Payment link not found." });
      }
      const ctx = resolveRequestContext(reqRec);
      if (!ctx.entity) {
        return res.status(404).json({ success: false, error: "Associated order or draft not found." });
      }
      evaluateRequestExpiry(reqRec);
      const { eligibleMethods } = computeLiveEligibleMethodsForRequest(reqRec, ctx.entity);
      if (!eligibleMethods.includes("cod") || reqRec.currency !== "BDT") {
        return res.status(400).json({
          success: false,
          error: "এই অর্ডারের জন্য ক্যাশ অন ডেলিভারি (COD) প্রযোজ্য নয়।",
        });
      }
      if (reqRec.status !== "pending" && reqRec.status !== "rejected") {
        return res.status(409).json({
          success: false,
          error: "এই পেমেন্ট লিংকটি আর পরিবর্তনযোগ্য নয়।",
        });
      }
      const advanceAmt = Number(reqRec.codAdvanceRequiredAmount || 0);
      if (advanceAmt <= 0 || advanceAmt >= reqRec.requestedAmount) {
        return res.status(400).json({
          success: false,
          error: "এই অর্ডারের জন্য আলাদা COD অগ্রিম প্রয়োজন নেই।",
        });
      }

      // Reuse an existing active advance request for the same draft/order if present
      const existingAdvance = inMemoryPaymentRequests.find(
        (r) =>
          r.paymentType === "advance" &&
          r.requestedAmount === advanceAmt &&
          ((reqRec.orderId && r.orderId === reqRec.orderId) ||
            (reqRec.draftId && r.draftId === reqRec.draftId)) &&
          !evaluateRequestExpiry(r) &&
          (r.status === "pending" || r.status === "under_review")
      );
      if (existingAdvance) {
        return res.json({
          success: true,
          reused: true,
          payPath: `/pay/${existingAdvance.token}`,
          paymentRequest: toPublicPaymentRequest(existingAdvance, ctx.order, ctx.draft),
        });
      }

      const nowIso = new Date().toISOString();
      const advanceReq: ServerPaymentRequestRecord = {
        id: `PR-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        token: generateSecurePayToken(),
        orderId: reqRec.orderId || "",
        draftId: reqRec.draftId,
        requestRef: reqRec.orderId || reqRec.draftId || reqRec.requestRef,
        paymentType: "advance",
        currency: "BDT",
        requestedAmount: advanceAmt,
        requestedAmountMinor: toMinorUnits(advanceAmt, "BDT"),
        requestedAmountBdt: Math.round(advanceAmt),
        eligibleMethods: eligibleMethods.filter((m) => m !== "cod"),
        codAdvanceRequiredAmount: advanceAmt,
        codRemainingOnDeliveryAmount: Math.max(0, Math.round(reqRec.requestedAmount - advanceAmt)),
        status: "pending",
        expiresAt: reqRec.expiresAt,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: "customer_cod_advance",
        note: `COD Advance (Remaining ৳${Math.max(0, Math.round(reqRec.requestedAmount - advanceAmt))} due on delivery)`,
      };
      inMemoryPaymentRequests.unshift(advanceReq);
      await persistPaymentRequestRecord(advanceReq);

      return res.json({
        success: true,
        reused: false,
        payPath: `/pay/${advanceReq.token}`,
        paymentRequest: toPublicPaymentRequest(advanceReq, ctx.order, ctx.draft),
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[DSLink Pay] start-cod-advance failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        errorRef,
        error: "COD অগ্রিম পেমেন্ট লিংক তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      });
    }
  });

  // DSLink Pay — Stripe-Hosted Card Checkout Session (BDT & USD, Draft or Order; Disabled when STRIPE_ENABLED !== "true")
  app.post("/api/pay/:token/stripe-checkout", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");

    if (!isStripeEnabled()) {
      return res.status(403).json({
        success: false,
        error: "Card payments via Stripe are currently disabled.",
      });
    }

    const token = String(req.params.token || "").trim();
    if (!PAY_TOKEN_REGEX.test(token)) {
      return res.status(404).json({ success: false, error: "Invalid payment link." });
    }
    const reqRec = await hydratePaymentRequestByToken(token);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "Payment link not found." });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: "Associated order or draft not found." });
    }

    evaluateRequestExpiry(reqRec);
    if (reqRec.status === "paid") {
      return res.status(409).json({
        success: false,
        error: "এই পেমেন্ট লিংকের পেমেন্ট ইতিমধ্যে সম্পন্ন হয়েছে।",
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    }
    if (reqRec.status === "cancelled" || reqRec.status === "revoked" || reqRec.status === "expired") {
      return res.status(410).json({
        success: false,
        error: "এই পেমেন্ট লিংকটি বাতিল বা মেয়াদোত্তীর্ণ হয়েছে।",
        paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
      });
    }

    const { eligibleMethods } = computeLiveEligibleMethodsForRequest(reqRec, ctx.entity);
    if (!eligibleMethods.includes("card")) {
      return res.status(403).json({
        success: false,
        error: "Card payment is not eligible or not configured for this payment request.",
      });
    }

    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
      .split(",")[0]
      .trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "devsparksoft.com.bd")
      .split(",")[0]
      .trim();
    const origin = `${proto}://${host}`;

    const result = await createStripeCheckoutSessionForPaymentRequest({
      paymentRequest: reqRec,
      order: ctx.order,
      draft: ctx.draft,
      origin,
      onMutated: async () => {
        await persistPaymentRequestRecord(reqRec);
        recordAuditLog(
          "dslink_pay_stripe_session_created",
          "customer",
          reqRec.requestRef,
          {
            paymentRequestId: reqRec.id,
            stripeSessionId: reqRec.stripeSessionId,
            requestedAmount: reqRec.requestedAmount,
            currency: reqRec.currency,
          },
          extractClientIp(req)
        );
      },
    });

    return res.status(result.httpStatus).json({
      success: result.success,
      ...(result.sessionId ? { sessionId: result.sessionId } : {}),
      ...(result.url ? { url: result.url } : {}),
      ...(typeof result.reused === "boolean" ? { reused: result.reused } : {}),
      ...(result.error ? { error: result.error } : {}),
      paymentRequest: toPublicPaymentRequest(reqRec, ctx.order, ctx.draft),
    });
  });

  // ============================================================================
  // Manual Payment Link Admin Portal APIs (/pay Admin Login + Link Management)
  // ============================================================================
  const PAY_ADMIN_COOKIE_NAME = "dslink_pay_admin_session";
  const PAY_ADMIN_REDIS_AUTH_KEY = "dslink:pay_admin:auth_record";
  const PAY_ADMIN_SESSION_TTL_SEC = 12 * 60 * 60;
  const EPHEMERAL_PAY_ADMIN_SESSION_SECRET = crypto.randomBytes(32).toString("hex");

  const getConfiguredPayAdminPassword = (): string =>
    String(process.env.DSLINK_PAY_ADMIN_PASSWORD || "").trim();

  const isPayAdminConfiguredViaEnv = (): boolean => getConfiguredPayAdminPassword().length > 0;

  const getPayAdminSessionSecret = (): string => {
    const explicitSecret = String(
      process.env.SESSION_SECRET || process.env.ADMIN_API_SECRET || ""
    ).trim();
    if (explicitSecret) return explicitSecret;

    const envPass = getConfiguredPayAdminPassword();
    if (envPass) {
      return crypto
        .createHash("sha256")
        .update(`dslink-pay-admin-session:${envPass}`, "utf8")
        .digest("hex");
    }

    if (manualPayAdminPasswordRecord?.sessionSecret) {
      return manualPayAdminPasswordRecord.sessionSecret;
    }

    return EPHEMERAL_PAY_ADMIN_SESSION_SECRET;
  };

  let lastPayAdminAuthHydrateMs = 0;
  const hydratePayAdminAuthRecord = async (force = false): Promise<void> => {
    if (isPayAdminConfiguredViaEnv()) return;
    if (
      !force &&
      manualPayAdminPasswordRecord &&
      manualPayAdminPasswordRecord.sessionSecret &&
      Date.now() - lastPayAdminAuthHydrateMs < 30_000
    ) {
      return;
    }
    try {
      const fromSupabase = await fetchPayAdminAuthRecordFromSupabase();
      if (fromSupabase && fromSupabase.salt && fromSupabase.hash) {
        manualPayAdminPasswordRecord = {
          salt: fromSupabase.salt,
          hash: fromSupabase.hash,
          ...(fromSupabase.sessionSecret ? { sessionSecret: fromSupabase.sessionSecret } : {}),
          ...(fromSupabase.updatedAt ? { updatedAt: fromSupabase.updatedAt } : {}),
        };
        lastPayAdminAuthHydrateMs = Date.now();
        persistLocalStore();
        return;
      }
    } catch {
      // ignore transient Supabase fetch errors and check Redis fallback
    }
    try {
      const fromRedis = await upstashRedis.getJson<{
        salt?: string;
        hash?: string;
        sessionSecret?: string;
        updatedAt?: string;
      }>(PAY_ADMIN_REDIS_AUTH_KEY);
      if (fromRedis && typeof fromRedis.salt === "string" && typeof fromRedis.hash === "string") {
        manualPayAdminPasswordRecord = {
          salt: fromRedis.salt,
          hash: fromRedis.hash,
          ...(typeof fromRedis.sessionSecret === "string" && fromRedis.sessionSecret
            ? { sessionSecret: fromRedis.sessionSecret }
            : {}),
          ...(typeof fromRedis.updatedAt === "string" ? { updatedAt: fromRedis.updatedAt } : {}),
        };
        lastPayAdminAuthHydrateMs = Date.now();
        persistLocalStore();
      }
    } catch {
      // ignore transient Redis errors
    }
  };

  const hydrateManualPaymentLinksFromSupabase = async (): Promise<void> => {
    try {
      const rows = await fetchPaymentRequestsFromSupabase(300);
      if (!Array.isArray(rows) || rows.length === 0) return;
      for (const row of rows) {
        if (!row || !row.id || !row.isManualPaymentLink || !row.manualLink) continue;
        const existingIdx = inMemoryPaymentRequests.findIndex((r) => r.id === row.id);
        if (existingIdx === -1) {
          inMemoryPaymentRequests.push(row as ServerPaymentRequestRecord);
        } else {
          const existingTime = new Date(inMemoryPaymentRequests[existingIdx].updatedAt || 0).getTime();
          const dbTime = new Date(row.updatedAt || 0).getTime();
          if (dbTime > existingTime) {
            inMemoryPaymentRequests[existingIdx] = row as ServerPaymentRequestRecord;
          }
        }
      }
    } catch {
      // keep existing in-memory list on transient DB failure
    }
  };

  const parseCookieHeader = (cookieHeader: string | undefined): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    for (const part of cookieHeader.split(";")) {
      const eq = part.indexOf("=");
      if (eq === -1) continue;
      const key = part.slice(0, eq).trim();
      const val = part.slice(eq + 1).trim();
      if (!key) continue;
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
    return out;
  };

  const isLocalHttpRequest = (req: express.Request): boolean => {
    const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    const isHttps = req.secure || forwardedProto === "https";
    if (isHttps) return false;
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
  };

  const setPayAdminSessionCookie = (req: express.Request, res: express.Response, token: string): void => {
    const encoded = encodeURIComponent(token);
    if (isLocalHttpRequest(req)) {
      res.setHeader(
        "Set-Cookie",
        `${PAY_ADMIN_COOKIE_NAME}=${encoded}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${PAY_ADMIN_SESSION_TTL_SEC}`
      );
      return;
    }
    res.setHeader(
      "Set-Cookie",
      `${PAY_ADMIN_COOKIE_NAME}=${encoded}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${PAY_ADMIN_SESSION_TTL_SEC}`
    );
  };

  const clearPayAdminSessionCookie = (req: express.Request, res: express.Response): void => {
    if (isLocalHttpRequest(req)) {
      res.setHeader(
        "Set-Cookie",
        `${PAY_ADMIN_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
      );
      return;
    }
    res.setHeader(
      "Set-Cookie",
      `${PAY_ADMIN_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
    );
  };

  const verifySameOriginOrCustomHeader = (req: express.Request): boolean => {
    const method = String(req.method || "GET").toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
    const xRequestedWith = String(req.headers["x-requested-with"] || "").trim();
    if (xRequestedWith) return true;

    const expectedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (!expectedHost) return false;

    const originHeader = String(req.headers.origin || "").trim();
    if (originHeader) {
      try {
        return new URL(originHeader).host.toLowerCase() === expectedHost;
      } catch {
        return false;
      }
    }

    const refererHeader = String(req.headers.referer || "").trim();
    if (refererHeader) {
      try {
        return new URL(refererHeader).host.toLowerCase() === expectedHost;
      } catch {
        return false;
      }
    }

    return false;
  };

  const verifyPayAdminPassword = (candidate: string): boolean => {
    const clean = String(candidate || "");
    if (!clean) return false;
    const envPass = getConfiguredPayAdminPassword();
    if (envPass) {
      const a = crypto.createHash("sha256").update(clean, "utf8").digest();
      const b = crypto.createHash("sha256").update(envPass, "utf8").digest();
      return crypto.timingSafeEqual(a, b);
    }
    if (manualPayAdminPasswordRecord) {
      try {
        const derived = crypto.scryptSync(clean, manualPayAdminPasswordRecord.salt, 64);
        const expected = Buffer.from(manualPayAdminPasswordRecord.hash, "hex");
        if (derived.length !== expected.length) return false;
        return crypto.timingSafeEqual(derived, expected);
      } catch {
        return false;
      }
    }
    return false;
  };

  const issuePayAdminSessionToken = (): string => {
    const payload = Buffer.from(
      JSON.stringify({
        role: "dslink_pay_admin",
        iat: Date.now(),
        exp: Date.now() + PAY_ADMIN_SESSION_TTL_SEC * 1000,
      })
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", getPayAdminSessionSecret())
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  };

  const verifyPayAdminSessionToken = (token?: string | null): boolean => {
    if (!token || !token.includes(".")) return false;
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return false;
    const expectedSig = crypto
      .createHmac("sha256", getPayAdminSessionSecret())
      .update(payload)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    try {
      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      return (
        parsed?.role === "dslink_pay_admin" &&
        typeof parsed?.exp === "number" &&
        Date.now() < parsed.exp
      );
    } catch {
      return false;
    }
  };

  const extractPayAdminBearer = (req: express.Request): string => {
    const auth = String(req.headers.authorization || "").trim();
    if (auth.toLowerCase().startsWith("bearer ")) {
      return auth.slice(7).trim();
    }
    return "";
  };

  const extractPayAdminAuth = (req: express.Request): { token: string; source: "bearer" | "cookie" | "none" } => {
    const bearer = extractPayAdminBearer(req);
    if (bearer) return { token: bearer, source: "bearer" };
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[PAY_ADMIN_COOKIE_NAME] || "";
    if (cookieToken) return { token: cookieToken, source: "cookie" };
    return { token: "", source: "none" };
  };

  const requirePayAdminAuth = (req: express.Request, res: express.Response): boolean => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const { token, source } = extractPayAdminAuth(req);
    if (!verifyPayAdminSessionToken(token)) {
      res.status(401).json({
        success: false,
        error: "অ্যাডমিন সেশন যাচাই হয়নি। অনুগ্রহ করে আবার লগইন করুন।",
      });
      return false;
    }
    if (source === "cookie" && !verifySameOriginOrCustomHeader(req)) {
      res.status(403).json({
        success: false,
        error: "অননুমোদিত অনুরোধ ব্লক করা হয়েছে। পেজটি রিলোড করে আবার চেষ্টা করুন।",
      });
      return false;
    }
    return true;
  };

  const buildManualLinkShareableUrl = (token: string): string => {
    const base = String(CANONICAL_PAY_ORIGIN || "https://devsparksoft.com.bd").replace(/\/+$/, "");
    return `${base}/pay/${token}`;
  };

  const buildManualLinkWhatsAppMessage = (reqRec: ServerPaymentRequestRecord): string => {
    const m = reqRec.manualLink!;
    const payUrl = buildManualLinkShareableUrl(reqRec.token);
    const amountFormatted = `৳${Math.round(reqRec.requestedAmount).toLocaleString("en-US")}`;
    const lines = [
      `আসসালামু আলাইকুম ${m.customerName},`,
      `DevSpark Link (DSLink Pay) থেকে আপনার পেমেন্ট লিংক তৈরি করা হয়েছে।`,
      ``,
      `ইনভয়েস নম্বর: ${reqRec.invoiceNumber || reqRec.requestRef}`,
      `পেমেন্টের ধরন: ${m.paymentCategory}`,
      `বিবরণ: ${m.paymentPurpose}`,
      ...(m.kitNumber ? [`KIT Number: ${m.kitNumber}`] : []),
      `মোট টাকা: ${amountFormatted} (BDT)`,
      ``,
      `পেমেন্ট লিংক: ${payUrl}`,
      ``,
      `লিংকে ক্লিক করে পেমেন্ট সম্পন্ন করুন। ধন্যবাদ — DevSpark Link`,
    ];
    return lines.join("\n");
  };

  const serializeManualPaymentLinkForAdmin = (reqRec: ServerPaymentRequestRecord) => {
    evaluateRequestExpiry(reqRec);
    const m = reqRec.manualLink!;
    return {
      id: reqRec.id,
      token: reqRec.token,
      invoiceNumber: reqRec.invoiceNumber || reqRec.requestRef,
      requestRef: reqRec.requestRef,
      paymentCategory: m.paymentCategory,
      customerName: m.customerName,
      customerEmail: m.customerEmail,
      kitNumber: m.kitNumber || "",
      address: m.address || "",
      whatsappNumber: m.whatsappNumber || "",
      paymentPurpose: m.paymentPurpose,
      amountBdt: reqRec.requestedAmount,
      currency: "BDT",
      status: reqRec.status,
      paymentUrl: buildManualLinkShareableUrl(reqRec.token),
      payPath: `/pay/${reqRec.token}`,
      whatsappMessage: buildManualLinkWhatsAppMessage(reqRec),
      submittedMethod: reqRec.submittedMethod || "",
      submittedTrxId: reqRec.submittedTrxId || "",
      selectedInstitutionName: reqRec.selectedInstitutionName || "",
      verifiedAt: reqRec.verifiedAt || "",
      verifiedBy: reqRec.verifiedBy || "",
      cancellationReason: reqRec.cancellationReason || "",
      createdAt: reqRec.createdAt,
      updatedAt: reqRec.updatedAt,
    };
  };

  app.get("/api/pay-admin/auth/status", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    await hydratePayAdminAuthRecord();
    const configuredViaEnv = isPayAdminConfiguredViaEnv();
    const setupRequired = !configuredViaEnv && !manualPayAdminPasswordRecord;
    const { token } = extractPayAdminAuth(req);
    const authenticated = verifyPayAdminSessionToken(token);
    return res.json({
      success: true,
      configuredViaEnv,
      setupRequired,
      authenticated,
    });
  });

  app.post("/api/pay-admin/auth/setup", rateLimitMutation(10), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    await hydratePayAdminAuthRecord(true);
    if (isPayAdminConfiguredViaEnv() || manualPayAdminPasswordRecord) {
      return res.status(409).json({
        success: false,
        error: "অ্যাডমিন পাসওয়ার্ড ইতিমধ্যে সেট করা আছে। পাসওয়ার্ড দিয়ে লগইন করুন।",
      });
    }
    const password = String(req.body?.password || "").trim();
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।",
      });
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    const sessionSecret = crypto.randomBytes(32).toString("hex");
    const updatedAt = new Date().toISOString();
    manualPayAdminPasswordRecord = { salt, hash, sessionSecret, updatedAt };
    lastPayAdminAuthHydrateMs = Date.now();
    persistLocalStore();

    await Promise.allSettled([
      persistPayAdminAuthRecordToSupabase(manualPayAdminPasswordRecord),
      upstashRedis.setJson(PAY_ADMIN_REDIS_AUTH_KEY, manualPayAdminPasswordRecord, 0),
    ]);

    const token = issuePayAdminSessionToken();
    setPayAdminSessionCookie(req, res, token);
    recordAuditLog("dslink_pay_admin_setup", "pay_admin", "pay_portal", {}, extractClientIp(req));
    return res.status(201).json({
      success: true,
      authenticated: true,
      token,
    });
  });

  app.post("/api/pay-admin/auth/login", rateLimitMutation(15), async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    await hydratePayAdminAuthRecord();
    if (!isPayAdminConfiguredViaEnv() && !manualPayAdminPasswordRecord) {
      return res.status(409).json({
        success: false,
        setupRequired: true,
        error: "প্রথমে অ্যাডমিন পাসওয়ার্ড সেট করুন অথবা Vercel-এ DSLINK_PAY_ADMIN_PASSWORD কনফিগার করুন।",
      });
    }
    const password = String(req.body?.password || "");
    if (!password.trim()) {
      return res.status(400).json({
        success: false,
        error: "অ্যাডমিন পাসওয়ার্ড লিখুন।",
      });
    }
    if (!verifyPayAdminPassword(password)) {
      recordAuditLog("dslink_pay_admin_login_failed", "anonymous", "pay_portal", {}, extractClientIp(req));
      return res.status(401).json({
        success: false,
        error: "পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।",
      });
    }
    const token = issuePayAdminSessionToken();
    setPayAdminSessionCookie(req, res, token);
    recordAuditLog("dslink_pay_admin_login_ok", "pay_admin", "pay_portal", {}, extractClientIp(req));
    return res.json({
      success: true,
      authenticated: true,
      token,
    });
  });

  app.post("/api/pay-admin/auth/logout", (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    clearPayAdminSessionCookie(req, res);
    return res.json({ success: true });
  });

  app.get("/api/pay-admin/links", async (req, res) => {
    await hydratePayAdminAuthRecord();
    if (!requirePayAdminAuth(req, res)) return;
    await hydrateManualPaymentLinksFromSupabase();
    const links = inMemoryPaymentRequests
      .filter((r) => Boolean(r.isManualPaymentLink && r.manualLink))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((r) => serializeManualPaymentLinkForAdmin(r));
    return res.json({
      success: true,
      links,
    });
  });

  app.post("/api/pay-admin/links", rateLimitMutation(30), async (req, res) => {
    await hydratePayAdminAuthRecord();
    if (!requirePayAdminAuth(req, res)) return;
    await hydrateManualPaymentLinksFromSupabase();

    const body = req.body || {};
    const validCategories: ManualPaymentCategory[] = ["Top-up", "Sales", "Paid Support"];
    const paymentCategory = String(body.paymentCategory || "").trim() as ManualPaymentCategory;
    const customerName = String(body.customerName || "").trim();
    const customerEmail = String(body.customerEmail || "").trim().toLowerCase();
    const kitNumber = String(body.kitNumber || "").trim().slice(0, 80);
    const address = String(body.address || "").trim().slice(0, 300);
    const whatsappNumber = String(body.whatsappNumber || "").trim().slice(0, 40);
    const paymentPurpose = String(body.paymentPurpose || "").trim().slice(0, 600);
    const rawAmount = Number(body.amountBdt);
    const idempotencyKey = String(body.idempotencyKey || "").trim().slice(0, 120);

    const fieldErrors: Record<string, string> = {};
    if (!validCategories.includes(paymentCategory)) {
      fieldErrors.paymentCategory = "পেমেন্টের ধরন নির্বাচন করুন (Top-up / Sales / Paid Support)।";
    }
    if (!customerName) {
      fieldErrors.customerName = "কাস্টমারের নাম লিখুন।";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!customerEmail) {
      fieldErrors.customerEmail = "ইমেইল লিখুন।";
    } else if (!emailRegex.test(customerEmail)) {
      fieldErrors.customerEmail = "সঠিক ইমেইল ঠিকানা লিখুন।";
    }
    if (!paymentPurpose) {
      fieldErrors.paymentPurpose = "কিসের জন্য পেমেন্ট নেওয়া হচ্ছে তা লিখুন।";
    }
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      fieldErrors.amountBdt = "শূন্যের বেশি সঠিক টাকার অঙ্ক (BDT) লিখুন।";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        success: false,
        error: "অনুগ্রহ করে প্রয়োজনীয় ঘরগুলো সঠিকভাবে পূরণ করুন।",
        fieldErrors,
      });
    }

    const amountBdt = Math.round(rawAmount);

    // Idempotency & rapid duplicate click guard (prevents creating duplicate invoices/links)
    const duplicateCutoff = Date.now() - 60_000;
    const existingDuplicate = inMemoryPaymentRequests.find((r) => {
      if (!r.isManualPaymentLink || !r.manualLink) return false;
      if (idempotencyKey && r.manualLink.idempotencyKey === idempotencyKey) return true;
      const createdMs = new Date(r.createdAt).getTime();
      return (
        createdMs >= duplicateCutoff &&
        r.status === "pending" &&
        r.manualLink.paymentCategory === paymentCategory &&
        r.manualLink.customerEmail === customerEmail &&
        r.manualLink.paymentPurpose === paymentPurpose &&
        Math.round(r.requestedAmount) === amountBdt
      );
    });

    if (existingDuplicate) {
      return res.status(200).json({
        success: true,
        duplicatePrevented: true,
        link: serializeManualPaymentLinkForAdmin(existingDuplicate),
      });
    }

    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const invoiceNumber = allocateNextInvoiceNumber();
    const token = crypto.randomBytes(16).toString("hex");

    const record: ServerPaymentRequestRecord = {
      id: `mpay_${crypto.randomBytes(8).toString("hex")}`,
      token,
      requestRef: invoiceNumber,
      invoiceNumber,
      currency: "BDT",
      requestedAmount: amountBdt,
      requestedAmountMinor: toMinorUnits(amountBdt, "BDT"),
      requestedAmountBdt: amountBdt,
      paymentPlanMode: "full",
      paymentType: "full",
      status: "pending",
      eligibleMethods: ["bangla_qr", "bank_transfer"],
      expiresAt,
      isManualPaymentLink: true,
      manualLink: {
        paymentCategory,
        customerName: customerName.slice(0, 120),
        customerEmail: customerEmail.slice(0, 160),
        ...(kitNumber ? { kitNumber } : {}),
        ...(address ? { address } : {}),
        ...(whatsappNumber ? { whatsappNumber } : {}),
        paymentPurpose,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    inMemoryPaymentRequests.unshift(record);
    await persistPaymentRequestRecord(record);
    persistLocalStore();

    recordAuditLog(
      "dslink_manual_payment_link_created",
      "pay_admin",
      invoiceNumber,
      {
        paymentRequestId: record.id,
        invoiceNumber,
        paymentCategory,
        amountBdt,
      },
      extractClientIp(req)
    );

    return res.status(201).json({
      success: true,
      duplicatePrevented: false,
      link: serializeManualPaymentLinkForAdmin(record),
    });
  });

  app.post("/api/pay-admin/links/:id/cancel", rateLimitMutation(20), async (req, res) => {
    await hydratePayAdminAuthRecord();
    if (!requirePayAdminAuth(req, res)) return;
    await hydrateManualPaymentLinksFromSupabase();
    const id = String(req.params.id || "").trim();
    const reqRec = inMemoryPaymentRequests.find(
      (r) => r.isManualPaymentLink && r.manualLink && (r.id === id || r.token === id)
    );
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "পেমেন্ট লিংক পাওয়া যায়নি।" });
    }
    if (reqRec.status === "paid") {
      return res.status(409).json({
        success: false,
        error: "ইতিমধ্যে পরিশোধিত (Paid) লিংক বাতিল করা যাবে না।",
        link: serializeManualPaymentLinkForAdmin(reqRec),
      });
    }
    reqRec.status = "cancelled";
    reqRec.cancellationReason =
      String(req.body?.reason || "").trim().slice(0, 200) || "Cancelled by admin";
    reqRec.updatedAt = new Date().toISOString();
    await persistPaymentRequestRecord(reqRec);
    persistLocalStore();
    recordAuditLog(
      "dslink_manual_payment_link_cancelled",
      "pay_admin",
      reqRec.invoiceNumber || reqRec.id,
      { paymentRequestId: reqRec.id },
      extractClientIp(req)
    );
    return res.json({
      success: true,
      link: serializeManualPaymentLinkForAdmin(reqRec),
    });
  });

  app.post("/api/pay-admin/links/:id/mark-paid", rateLimitMutation(20), async (req, res) => {
    await hydratePayAdminAuthRecord();
    if (!requirePayAdminAuth(req, res)) return;
    await hydrateManualPaymentLinksFromSupabase();
    const id = String(req.params.id || "").trim();
    const reqRec = inMemoryPaymentRequests.find(
      (r) => r.isManualPaymentLink && r.manualLink && (r.id === id || r.token === id)
    );
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "পেমেন্ট লিংক পাওয়া যায়নি।" });
    }
    if (reqRec.status === "cancelled" || reqRec.status === "revoked") {
      return res.status(409).json({
        success: false,
        error: "বাতিল করা লিংক Paid হিসেবে মার্ক করা যাবে না।",
        link: serializeManualPaymentLinkForAdmin(reqRec),
      });
    }
    if (reqRec.status === "paid") {
      return res.json({
        success: true,
        alreadyPaid: true,
        link: serializeManualPaymentLinkForAdmin(reqRec),
      });
    }
    const note = String(req.body?.note || "").trim().slice(0, 200) || "Verified by Pay Admin";
    try {
      const result = await finalizeVerifiedPaymentRequest({
        reqRec,
        verifiedBy: "pay_admin",
        verifiedAmount: reqRec.requestedAmount,
        note,
      });
      if (!result.ok) {
        return res.status(result.httpStatus || 500).json({
          success: false,
          error: result.error || "পেমেন্ট নিশ্চিত করা যায়নি।",
        });
      }
      recordAuditLog(
        "dslink_manual_payment_link_marked_paid",
        "pay_admin",
        reqRec.invoiceNumber || reqRec.id,
        { paymentRequestId: reqRec.id, amountBdt: reqRec.requestedAmount },
        extractClientIp(req)
      );
      return res.json({
        success: true,
        link: serializeManualPaymentLinkForAdmin(reqRec),
      });
    } catch (err: any) {
      console.error("[DSLink Pay Admin] mark-paid failed:", err?.message || err);
      return res.status(500).json({
        success: false,
        error: "পেমেন্ট নিশ্চিত করা যায়নি। আবার চেষ্টা করুন।",
      });
    }
  });

  app.get("/api/pay-admin/links/:id/invoice.pdf", async (req, res) => {
    await hydratePayAdminAuthRecord();
    if (!requirePayAdminAuth(req, res)) return;
    await hydrateManualPaymentLinksFromSupabase();
    const id = String(req.params.id || "").trim();
    const reqRec = inMemoryPaymentRequests.find(
      (r) => r.isManualPaymentLink && r.manualLink && (r.id === id || r.token === id)
    );
    if (!reqRec || !reqRec.manualLink) {
      return res.status(404).json({ success: false, error: "ইনভয়েস পাওয়া যায়নি।" });
    }
    try {
      const m = reqRec.manualLink;
      const invoiceNumber = reqRec.invoiceNumber || reqRec.requestRef;
      const pdfBuffer = await generateManualPaymentInvoicePdfBuffer({
        invoiceNumber,
        requestRef: reqRec.requestRef,
        paymentCategory: m.paymentCategory,
        customerName: m.customerName,
        customerEmail: m.customerEmail,
        kitNumber: m.kitNumber,
        address: m.address,
        whatsappNumber: m.whatsappNumber,
        paymentPurpose: m.paymentPurpose,
        amountBdt: reqRec.requestedAmount,
        status: reqRec.status,
        paymentUrl: buildManualLinkShareableUrl(reqRec.token),
        createdAt: reqRec.createdAt,
        verifiedAt: reqRec.verifiedAt,
        submittedTrxId: reqRec.submittedTrxId,
        submittedMethod: reqRec.submittedMethod,
      });
      const safeFile = invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="DSLink-Invoice-${safeFile}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err: any) {
      console.error("[DSLink Pay Admin] PDF generation failed:", err?.message || err);
      return res.status(500).json({
        success: false,
        error: "ইনভয়েস PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।",
      });
    }
  });

  // Rental Activation Trigger — creates or reuses the EXACT SAME subscription payment request as Delivery
  app.post("/api/rental/orders/:orderId/start-activation", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const orderId = String(req.params.orderId || "").trim();
      const order = await hydrateOrderByOrderId(orderId);
      if (!order) {
        return res.status(404).json({ success: false, error: "Rental order not found." });
      }
      if (!isOrderRental(order)) {
        return res.status(400).json({ success: false, error: "Order is not a Starlink Rental order." });
      }

      const { planId, billingPeriod } = req.body || {};
      const { paymentRequest, reused } = await createOrReuseRentalSubscriptionRequest({
        order,
        planId,
        billingPeriod,
        createdBy: "rental_activation",
      });

      order.activationStartedAt = order.activationStartedAt || new Date().toISOString();
      persistLocalStore();

      recordAuditLog(
        "rental_activation_subscription_request",
        "customer_or_staff",
        order.orderId,
        {
          paymentRequestId: paymentRequest.id,
          reused,
          planId: paymentRequest.subscriptionPlanId,
          billingPeriod: paymentRequest.subscriptionBillingPeriod,
        },
        extractClientIp(req)
      );

      const adminMeta = toAdminPaymentRequest(paymentRequest, order);
      return res.json({
        success: true,
        reused,
        orderId: order.orderId,
        paymentRequest: {
          id: adminMeta.id,
          token: adminMeta.token,
          requestRef: adminMeta.requestRef,
          payPath: adminMeta.payPath,
          payUrl: adminMeta.payUrl,
          status: adminMeta.status,
          requestedAmount: adminMeta.requestedAmount,
          currency: adminMeta.currency,
          subscriptionPlanId: adminMeta.subscriptionPlanId,
          subscriptionPlanName: adminMeta.subscriptionPlanName,
          subscriptionBillingPeriod: adminMeta.subscriptionBillingPeriod,
        },
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[Rental Activation] start-activation failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        errorRef,
        error: "Could not start rental activation payment link right now. Please retry.",
      });
    }
  });

  // ============================================================================
  // CHRISTMAS SPECIAL OFFER 2026 & RENTAL/KIT LIFECYCLE APIS
  // ============================================================================
  const recordCampaignAudit = (
    action: string,
    actor: string,
    targetId: string,
    details: Record<string, any>,
    ip: string
  ) => {
    inMemoryCampaignAuditLogs.unshift({
      id: `CAUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      action,
      actor,
      targetId,
      details,
      ip,
      createdAt: new Date().toISOString(),
    });
    if (inMemoryCampaignAuditLogs.length > 500) {
      inMemoryCampaignAuditLogs.length = 500;
    }
    recordAuditLog(action, actor, targetId, details, ip);
  };

  const getChristmasShippingFeeBdt = (): number => {
    const rawEnv = process.env.DSLINK_CHRISTMAS_SHIPPING_FEE_BDT;
    if (rawEnv !== undefined && String(rawEnv).trim() !== "") {
      const parsed = Number(rawEnv);
      if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
    }
    return Math.max(0, Math.round(Number(serverShippingConfig.bangladeshFeeBdt) || 0));
  };

  const addMonthsIso = (startIso: string, months: number): string => {
    const dt = new Date(startIso);
    if (Number.isNaN(dt.getTime())) {
      const now = new Date();
      now.setMonth(now.getMonth() + months);
      return now.toISOString();
    }
    dt.setMonth(dt.getMonth() + months);
    return dt.toISOString();
  };

  // Seed default empty serial inventory summary helper
  const getAvailableFreeKitCount = (): number =>
    inMemoryKitInventory.filter(
      (k) => k.pool === "christmas_2026" && k.status === "available"
    ).length;

  const findDuplicateChristmasClaim = (phoneKey: string, emailKey: string): ChristmasClaimRecord | undefined => {
    return inMemoryChristmasClaims.find((c) => {
      if (c.status === "cancelled" || c.status === "refunded") return false;
      const phoneMatch = phoneKey.length >= 10 && c.phoneKey === phoneKey;
      const emailMatch = emailKey.length >= 5 && emailKey.includes("@") && c.emailKey === emailKey;
      return phoneMatch || emailMatch;
    });
  };

  // Public: Offer configuration & live pricing
  app.get("/api/christmas-offer/config", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const shippingFeeBdt = getChristmasShippingFeeBdt();
    const availableFreeKits = getAvailableFreeKitCount();
    const activeClaimsCount = inMemoryChristmasClaims.filter(
      (c) => c.status !== "cancelled" && c.status !== "refunded"
    ).length;

    return res.json({
      success: true,
      offer: {
        ...CHRISTMAS_OFFER_2026,
        shippingFeeBdt,
        availableFreeKits,
        activeClaimsCount,
        plans: CHRISTMAS_OFFER_2026.eligiblePlans.map((plan) => ({
          ...plan,
          breakdown: calculateChristmasOfferBreakdown(plan.id, shippingFeeBdt),
        })),
      },
      rentalPricing: RENTAL_PRICING_2026,
    });
  });

  // Public: Eligibility check (validates plan + duplicate claim status)
  app.post("/api/christmas-offer/check-eligibility", rateLimitMutation(40), (req, res) => {
    const planId = String(req.body?.planId || "").trim().toLowerCase();
    const phoneKey = normalizeBdPhoneKey(req.body?.phone);
    const emailKey = normalizeEmailKey(req.body?.email);

    if (!isChristmasEligiblePlan(planId)) {
      return res.status(400).json({
        success: false,
        eligible: false,
        code: "INELIGIBLE_PLAN",
        error: "New Year Offer is valid ONLY for Bangladesh home plans: Residential Lite (৳4,200/mo) and Residential (৳6,000/mo).",
      });
    }

    const dup = findDuplicateChristmasClaim(phoneKey, emailKey);
    if (dup) {
      return res.status(409).json({
        success: false,
        eligible: false,
        code: "DUPLICATE_CLAIM",
        existingOrderId: dup.orderId,
        error: "An active New Year Offer claim already exists for this phone number or email address.",
      });
    }

    const shippingFeeBdt = getChristmasShippingFeeBdt();
    return res.json({
      success: true,
      eligible: true,
      breakdown: calculateChristmasOfferBreakdown(planId, shippingFeeBdt),
    });
  });

  // Public: Create Christmas Special Offer 2026 Order (strict backend calculation, 0 BDT hardware, no COD, auto order ID)
  app.post("/api/christmas-offer/order", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const rawPlanId = String(req.body?.planId || "").trim().toLowerCase();
      const fullName = String(req.body?.fullName || req.body?.customerName || "").trim().slice(0, 140);
      const rawPhone = String(req.body?.phone || req.body?.customerPhone || "").trim().slice(0, 30);
      const phoneKey = normalizeBdPhoneKey(rawPhone);
      const rawEmail = String(req.body?.email || req.body?.customerEmail || "").trim().slice(0, 160);
      const emailKey = normalizeEmailKey(rawEmail);
      const address = String(req.body?.address || req.body?.deliveryAddress || "").trim().slice(0, 500);
      const district = String(req.body?.district || "Bangladesh").trim().slice(0, 80);
      const requestedMethod = String(req.body?.paymentMethod || "").trim().toLowerCase();

      // Reject any COD attempt explicitly
      if (requestedMethod === "cod" || requestedMethod === "cash_on_delivery") {
        return res.status(400).json({
          success: false,
          code: "COD_NOT_ALLOWED",
          error: "Cash on Delivery (COD) is not available for the New Year Offer. Advance online payment of 6 months service is required (Bangladesh Home Only).",
        });
      }

      // Strictly enforce eligible plans ONLY
      const plan = getChristmasPlanById(rawPlanId);
      if (!plan) {
        return res.status(400).json({
          success: false,
          code: "INELIGIBLE_PLAN",
          error: "New Year Offer is ONLY eligible for Bangladesh Home Residential Lite (৳4,200/mo) and Residential (৳6,000/mo) 6-month packs.",
        });
      }

      // Validate required fields
      const fieldErrors: Record<string, string> = {};
      if (!fullName || fullName.length < 2) fieldErrors.fullName = "Please enter your full name.";
      if (!/^01[3-9]\d{8}$/.test(phoneKey)) {
        fieldErrors.phone = "Please enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).";
      }
      if (!emailKey || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailKey)) {
        fieldErrors.email = "Please enter a valid email address (used for claim verification and invoice).";
      }
      if (!address || address.length < 8) {
        fieldErrors.address = "Please enter your complete Bangladesh delivery address.";
      }
      if (Object.keys(fieldErrors).length > 0) {
        return res.status(400).json({
          success: false,
          code: "VALIDATION_ERROR",
          fieldErrors,
          error: Object.values(fieldErrors)[0],
        });
      }

      // Atomic duplicate claim guard
      const duplicate = findDuplicateChristmasClaim(phoneKey, emailKey);
      if (duplicate) {
        return res.status(409).json({
          success: false,
          code: "DUPLICATE_CLAIM",
          existingOrderId: duplicate.orderId,
          error: "You already have an active New Year Offer claim registered with this mobile number or email.",
        });
      }

      // Authoritative server-side breakdown — NEVER trust client hardware price, totals, or order ID
      const shippingFeeBdt = getChristmasShippingFeeBdt();
      const breakdown = calculateChristmasOfferBreakdown(plan.id, shippingFeeBdt)!;
      const orderId = allocateNextOrderNumber();
      const claimId = `XMAS26-${christmasClaimSequenceCounter++}`;
      const uniqueInvoiceNumber = allocateNextInvoiceNumber();
      const orderAccessToken = generateOrderAccessToken();
      const nowIso = new Date().toISOString();

      const orderDoc: any = {
        orderId,
        invoiceNumber: uniqueInvoiceNumber,
        orderAccessToken,
        offerId: CHRISTMAS_OFFER_2026.offerId,
        offerTitle: CHRISTMAS_OFFER_2026.title,
        christmasClaimId: claimId,
        customerName: fullName,
        fullName,
        customerPhone: phoneKey,
        phone: phoneKey,
        customerEmail: emailKey,
        email: emailKey,
        address,
        district,
        shippingAddress: {
          fullName,
          phone: phoneKey,
          houseFlat: address,
          roadStreet: "",
          area: "",
          cityDistrict: district,
          stateDivision: "",
          postalCode: "",
          countryCode: "BD",
        },
        countryCode: "BD",
        countryName: "Bangladesh",
        carriers: getCarriersForCountry("BD"),
        currency: "BDT",
        isRentalOrder: false,
        isChristmasOffer2026: true,
        codAvailable: false,
        codAdvanceRequiredAmount: 0,
        codRemainingOnDeliveryAmount: 0,
        paymentMethod: "dslink_pay",
        paymentStatus: "Awaiting Payment",
        fulfillmentStatus: "Pending",
        paidAmount: 0,
        remainingBalanceAmount: breakdown.totalPayableBdt,
        paidAmountBdt: 0,
        remainingBalanceBdt: breakdown.totalPayableBdt,
        codAmountToCollectBdt: 0,
        productId: CHRISTMAS_OFFER_2026.productId,
        productName: `Free Starlink Standard 4X Kit + ${plan.name} (6-Month Advance · BD Home Only)`,
        kitName: `Free Starlink Standard 4X Kit (৳0) + ${plan.name} × 6 Months`,
        servicePlanId: plan.id,
        servicePlanName: plan.name,
        servicePlanFeeBdt: plan.monthlyFeeBdt,
        commitmentMonths: 6,
        items: [
          {
            productId: CHRISTMAS_OFFER_2026.productId,
            name: "Starlink Standard 4X Kit (New Year Offer Free Kit — BD Home Only)",
            variantLabel: "FREE Hardware Offer (6-Mo Pack)",
            productClass: "bd_residential",
            quantity: 1,
            unitPriceBdt: 0,
            lineTotalBdt: 0,
            unitPrice: 0,
            lineTotal: 0,
            currency: "BDT",
          },
          {
            productId: `new-year-plan-${plan.id}`,
            name: `${plan.name} — 6 Months Advance Service (Bangladesh Home Only)`,
            variantLabel: `৳${plan.monthlyFeeBdt.toLocaleString("en-US")}/mo × 6`,
            productClass: "bd_residential",
            quantity: 6,
            unitPriceBdt: plan.monthlyFeeBdt,
            lineTotalBdt: breakdown.serviceAdvanceTotalBdt,
            unitPrice: plan.monthlyFeeBdt,
            lineTotal: breakdown.serviceAdvanceTotalBdt,
            currency: "BDT",
          },
        ],
        unitPrice: 0,
        quantity: 1,
        hardwarePriceBdt: 0,
        subtotal: breakdown.serviceAdvanceTotalBdt,
        subtotalBdt: breakdown.serviceAdvanceTotalBdt,
        shippingFee: breakdown.shippingFeeBdt,
        shippingFeeBdt: breakdown.shippingFeeBdt,
        discount: CHRISTMAS_OFFER_2026.referenceHardwarePriceBdt,
        totalAmount: breakdown.totalPayableBdt,
        orderTotalAmount: breakdown.totalPayableBdt,
        orderTotalBdt: breakdown.totalPayableBdt,
        price: breakdown.totalPayableBdt,
        status: "Awaiting Payment",
        source: "christmas_special_2026",
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const claimRecord: ChristmasClaimRecord = {
        id: claimId,
        offerId: CHRISTMAS_OFFER_2026.offerId,
        orderId,
        customerName: fullName,
        phone: phoneKey,
        phoneKey,
        email: emailKey,
        emailKey,
        address,
        district,
        planId: plan.id,
        planName: plan.name,
        monthlyFeeBdt: plan.monthlyFeeBdt,
        advanceMonths: 6,
        hardwarePriceBdt: 0,
        serviceAdvanceBdt: breakdown.serviceAdvanceTotalBdt,
        shippingFeeBdt: breakdown.shippingFeeBdt,
        totalPayableBdt: breakdown.totalPayableBdt,
        paymentVerified: false,
        status: "awaiting_payment",
        commitmentMonths: 6,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const orderSaveResult = await persistOrderToSupabase(orderDoc);
      if (orderSaveResult.configured && !orderSaveResult.success) {
        return res.status(500).json({
          success: false,
          error: "Could not save your Christmas Offer order right now. Please retry shortly.",
        });
      }

      inMemoryOrders.unshift(orderDoc);
      inMemoryChristmasClaims.unshift(claimRecord);

      const payRequest = await createPaymentRequestForOrder({
        order: orderDoc,
        paymentType: "full",
        requestedAmount: breakdown.totalPayableBdt,
        currency: "BDT",
        expiresInHours: 72,
        createdBy: "christmas_offer_2026",
      });
      payRequest.paymentPlanMode = "full";
      await persistPaymentRequestRecord(payRequest);
      persistLocalStore();

      recordCampaignAudit(
        "christmas_2026_claim_created",
        emailKey,
        claimId,
        { orderId, planId: plan.id, totalPayableBdt: breakdown.totalPayableBdt, hardwarePriceBdt: 0 },
        extractClientIp(req)
      );

      const payMeta = toAdminPaymentRequest(payRequest, orderDoc);
      return res.json({
        success: true,
        claimId,
        orderId,
        orderAccessToken,
        invoiceNumber: uniqueInvoiceNumber,
        breakdown,
        paymentRequest: {
          id: payMeta.id,
          token: payMeta.token,
          requestRef: payMeta.requestRef,
          payPath: payMeta.payPath,
          payUrl: payMeta.payUrl,
          status: payMeta.status,
          requestedAmount: payMeta.requestedAmount,
          currency: payMeta.currency,
          eligibleMethods: payMeta.eligibleMethods,
          expiresAt: payMeta.expiresAt,
        },
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[Christmas Offer 2026] Order failed:", { errorRef, message: err?.message });
      return res.status(500).json({
        success: false,
        errorRef,
        error: "Unable to create Christmas Special Offer order right now. Please retry.",
      });
    }
  });

  // Public: Customer cancellation request (enforces 3-month minimum commitment for Christmas 2026)
  app.post("/api/orders/:orderId/cancellation-request", rateLimitMutation(15), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const orderId = String(req.params.orderId || "").trim().toUpperCase();
    const phoneKey = normalizeBdPhoneKey(req.body?.phone);
    const reason = String(req.body?.reason || "").trim().slice(0, 600);

    if (!orderId || !phoneKey || reason.length < 5) {
      return res.status(400).json({
        success: false,
        error: "Please provide your Order ID, registered mobile number, and cancellation reason.",
      });
    }

    const order = inMemoryOrders.find((o) => String(o.orderId || "").toUpperCase() === orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order ID not found." });
    }

    const orderPhoneKey = normalizeBdPhoneKey(order.customerPhone || order.phone);
    if (!orderPhoneKey || orderPhoneKey !== phoneKey) {
      return res.status(403).json({
        success: false,
        error: "Mobile number does not match the registered order.",
      });
    }

    const existingPending = inMemoryCancellationRequests.find(
      (r) => String(r.orderId).toUpperCase() === orderId && r.status === "pending"
    );
    if (existingPending) {
      return res.status(409).json({
        success: false,
        error: "A cancellation request is already pending review for this order.",
        request: existingPending,
      });
    }

    const claim = inMemoryChristmasClaims.find((c) => String(c.orderId).toUpperCase() === orderId);
    const commitment = inMemoryRentalCommitments.find((c) => String(c.orderId).toUpperCase() === orderId);
    const isChristmas = Boolean(claim || order.isChristmasOffer2026);
    const isRental = Boolean(isOrderRental(order));
    const commitmentEndAt = claim?.commitmentEndAt || commitment?.endsAt;
    const commitmentMonths = claim?.commitmentMonths || commitment?.commitmentMonths || (isChristmas ? 6 : 0);

    let eligibleForCancellation = true;
    if (isChristmas && commitmentEndAt) {
      eligibleForCancellation = Date.now() >= new Date(commitmentEndAt).getTime();
    } else if (isChristmas && !commitmentEndAt) {
      // Commitment hasn't completed from activation yet
      eligibleForCancellation = !claim?.paymentVerified;
    }

    const nowIso = new Date().toISOString();
    const record: CancellationRequestRecord = {
      id: `CXL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      orderId: order.orderId,
      orderType: isChristmas ? "christmas_2026" : isRental ? "rental" : "standard",
      customerName: String(order.customerName || order.fullName || "Customer"),
      phone: phoneKey,
      phoneKey,
      reason,
      commitmentMonths,
      commitmentEndAt,
      eligibleForCancellation,
      status: "pending",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    inMemoryCancellationRequests.unshift(record);
    if (claim) {
      claim.status = "cancellation_requested";
      claim.updatedAt = nowIso;
    }
    if (commitment) {
      commitment.status = "cancellation_requested";
      commitment.updatedAt = nowIso;
    }
    persistLocalStore();

    recordCampaignAudit(
      "cancellation_request_submitted",
      phoneKey,
      record.id,
      { orderId: order.orderId, eligibleForCancellation, commitmentEndAt },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      request: record,
      message: eligibleForCancellation
        ? "Cancellation request submitted and queued for admin review."
        : commitmentEndAt
        ? `Cancellation request logged for review. Note: your ${commitmentMonths || 6}-month minimum commitment ends on ${new Date(commitmentEndAt).toLocaleDateString("en-GB")}.`
        : "Cancellation request logged. Note: New Year Offer free-kit packs carry a 6-month minimum service commitment after activation.",
    });
  });

  // ----------------------------------------------------------------------------
  // PROTECTED ADMIN ENDPOINTS — Rental Kit Orders, Christmas Offers, Serials,
  // Payment Verification, Shipping, Activation, Commitments, Cancellations & Refunds
  // (Automatically gated by app.use("/api/admin", ...) AND verified explicitly)
  // ----------------------------------------------------------------------------
  app.get("/api/admin/rental-christmas/overview", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    res.setHeader("Cache-Control", "no-store");

    const rentalOrders = inMemoryOrders
      .filter((o) => isOrderRental(o))
      .map((o) => {
        recomputeOrderPaymentSummary(o);
        const commitment = inMemoryRentalCommitments.find((c) => c.orderId === o.orderId);
        return {
          ...o,
          commitment: commitment || null,
        };
      });

    const christmasClaims = inMemoryChristmasClaims.map((claim) => {
      const order = inMemoryOrders.find((o) => o.orderId === claim.orderId);
      if (order) recomputeOrderPaymentSummary(order);
      return {
        ...claim,
        orderStatus: order?.status || "Awaiting Payment",
        paymentStatus: order?.paymentStatus || "Awaiting Payment",
        paidAmountBdt: order?.paidAmountBdt || 0,
      };
    });

    const summary = {
      rentalOrdersCount: rentalOrders.length,
      rentalPaidCount: rentalOrders.filter((o) => o.paymentStatus === "Paid" || o.paidAmountBdt >= RENTAL_PRICING_2026.totalAdvanceBdt).length,
      christmasClaimsCount: christmasClaims.length,
      christmasPaidAwaitingAllocation: christmasClaims.filter((c) => c.status === "paid_awaiting_allocation").length,
      availableFreeKits: getAvailableFreeKitCount(),
      availableRentalKits: inMemoryKitInventory.filter((k) => k.pool === "rental" && k.status === "available").length,
      activeCommitmentsCount: inMemoryRentalCommitments.filter((c) => c.status === "active").length,
      pendingCancellationsCount: inMemoryCancellationRequests.filter((c) => c.status === "pending").length,
      pendingRefundsCount: inMemoryRefundRecords.filter((r) => r.status === "pending" || r.status === "approved").length,
    };

    return res.json({
      success: true,
      summary,
      rentalPricing: RENTAL_PRICING_2026,
      christmasOffer: {
        ...CHRISTMAS_OFFER_2026,
        shippingFeeBdt: getChristmasShippingFeeBdt(),
      },
      rentalOrders,
      christmasClaims,
      kitInventory: inMemoryKitInventory,
      commitments: inMemoryRentalCommitments,
      cancellationRequests: inMemoryCancellationRequests,
      refundRecords: inMemoryRefundRecords,
      auditLogs: inMemoryCampaignAuditLogs.slice(0, 150),
    });
  });

  app.get("/api/admin/kit-inventory", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    return res.json({ success: true, items: inMemoryKitInventory });
  });

  app.post("/api/admin/kit-inventory", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const serialNumber = String(req.body?.serialNumber || "").trim().toUpperCase();
    const model = String(req.body?.model || "Starlink Standard 4X").trim().slice(0, 100);
    const poolRaw = String(req.body?.pool || "christmas_2026").trim().toLowerCase();
    const pool: KitPoolType =
      poolRaw === "rental" || poolRaw === "purchase" ? poolRaw : "christmas_2026";
    const notes = String(req.body?.notes || "").trim().slice(0, 300);

    if (serialNumber.length < 5) {
      return res.status(400).json({ success: false, error: "Serial number must be at least 5 characters." });
    }
    if (inMemoryKitInventory.some((k) => k.serialNumber === serialNumber)) {
      return res.status(409).json({ success: false, error: "This serial number already exists in inventory." });
    }

    const nowIso = new Date().toISOString();
    const item: KitInventoryItem = {
      id: `KIT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      serialNumber,
      model,
      pool,
      status: "available",
      notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    inMemoryKitInventory.unshift(item);
    persistLocalStore();

    const actor = String(req.headers["x-admin-email"] || "admin");
    recordCampaignAudit("kit_inventory_added", actor, item.id, { serialNumber, pool, model }, extractClientIp(req));
    return res.json({ success: true, item });
  });

  app.patch("/api/admin/kit-inventory/:id", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const item = inMemoryKitInventory.find((k) => k.id === req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: "Inventory item not found." });
    }
    const allowedStatuses: KitSerialStatus[] = ["available", "allocated", "shipped", "active", "returned"];
    if (req.body?.status && allowedStatuses.includes(req.body.status)) {
      item.status = req.body.status;
    }
    if (req.body?.pool && ["christmas_2026", "rental", "purchase"].includes(req.body.pool)) {
      item.pool = req.body.pool;
    }
    if (typeof req.body?.notes === "string") {
      item.notes = req.body.notes.trim().slice(0, 300);
    }
    item.updatedAt = new Date().toISOString();
    persistLocalStore();

    const actor = String(req.headers["x-admin-email"] || "admin");
    recordCampaignAudit("kit_inventory_updated", actor, item.id, { status: item.status, pool: item.pool }, extractClientIp(req));
    return res.json({ success: true, item });
  });

  app.post("/api/admin/christmas-offers/:claimId/allocate-kit", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const claim = inMemoryChristmasClaims.find((c) => c.id === req.params.claimId);
    if (!claim) {
      return res.status(404).json({ success: false, error: "Christmas offer claim not found." });
    }
    if (!claim.paymentVerified) {
      return res.status(400).json({
        success: false,
        error: `${claim.commitmentMonths || 6}-month advance payment must be verified before allocating a free kit.`,
      });
    }

    const requestedSerial = String(req.body?.serialNumber || "").trim().toUpperCase();
    const kit = requestedSerial
      ? inMemoryKitInventory.find((k) => k.serialNumber === requestedSerial && k.status === "available")
      : inMemoryKitInventory.find((k) => k.pool === "christmas_2026" && k.status === "available");

    if (!kit) {
      return res.status(400).json({
        success: false,
        error: requestedSerial
          ? `Serial "${requestedSerial}" is not available in kit inventory.`
          : "No available New Year Offer free kits in inventory. Add serial numbers first.",
      });
    }

    const actor = String(req.headers["x-admin-email"] || "admin");
    const nowIso = new Date().toISOString();

    kit.status = "allocated";
    kit.assignedOrderId = claim.orderId;
    kit.assignedClaimId = claim.id;
    kit.assignedCustomerName = claim.customerName;
    kit.updatedAt = nowIso;

    claim.allocatedSerial = kit.serialNumber;
    claim.allocatedAt = nowIso;
    claim.allocatedBy = actor;
    claim.status = "allocated";
    claim.updatedAt = nowIso;

    const order = inMemoryOrders.find((o) => o.orderId === claim.orderId);
    if (order) {
      order.kitSerial = kit.serialNumber;
      order.allocatedAt = nowIso;
      order.updatedAt = nowIso;
    }

    persistLocalStore();
    recordCampaignAudit(
      "christmas_free_kit_allocated",
      actor,
      claim.id,
      { orderId: claim.orderId, serialNumber: kit.serialNumber },
      extractClientIp(req)
    );
    return res.json({ success: true, claim, kit });
  });

  app.post("/api/admin/rental-christmas/orders/:orderId/verify-payment", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const order = inMemoryOrders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    const actor = String(req.headers["x-admin-email"] || "admin");
    const nowIso = new Date().toISOString();
    const reference = String(req.body?.reference || "").trim().slice(0, 100);
    const totalBdt = Number(order.orderTotalBdt || order.totalAmount || 0);

    order.paymentStatus = "Paid";
    order.paidAmount = totalBdt;
    order.paidAmountBdt = totalBdt;
    order.remainingBalanceAmount = 0;
    order.remainingBalanceBdt = 0;
    order.status = "Confirmed";
    order.paymentVerifiedAt = nowIso;
    order.paymentVerifiedBy = actor;
    if (reference) order.trxId = reference;
    order.updatedAt = nowIso;

    // Also mark linked payment requests verified
    for (const pr of inMemoryPaymentRequests) {
      if (pr.orderId === order.orderId && pr.status !== "verified") {
        pr.status = "verified";
        pr.verifiedAt = nowIso;
        pr.verifiedBy = actor;
        if (reference) pr.submittedTrxId = reference;
      }
    }

    // Update linked Christmas claim
    const claim = inMemoryChristmasClaims.find((c) => c.orderId === order.orderId);
    if (claim) {
      claim.paymentVerified = true;
      claim.paymentVerifiedAt = nowIso;
      claim.paymentVerifiedBy = actor;
      if (claim.status === "awaiting_payment") {
        claim.status = "paid_awaiting_allocation";
      }
      claim.updatedAt = nowIso;
    }

    await persistOrderToSupabase(order);
    persistLocalStore();

    recordCampaignAudit(
      "order_payment_verified",
      actor,
      order.orderId,
      { amountBdt: totalBdt, reference, isChristmasOffer: Boolean(claim) },
      extractClientIp(req)
    );
    return res.json({ success: true, order, claim: claim || null });
  });

  app.post("/api/admin/rental-christmas/orders/:orderId/shipping", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const order = inMemoryOrders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    const carrier = String(req.body?.carrier || "Steadfast").trim().slice(0, 60);
    const trackingNumber = String(req.body?.trackingNumber || "").trim().slice(0, 100);
    const shippingStatus = String(req.body?.shippingStatus || "Shipped").trim().slice(0, 50);
    const nowIso = new Date().toISOString();
    const actor = String(req.headers["x-admin-email"] || "admin");

    order.shippingCarrier = carrier;
    order.trackingNumber = trackingNumber;
    order.fulfillmentStatus = shippingStatus;
    order.shippedAt = order.shippedAt || nowIso;
    order.updatedAt = nowIso;

    const claim = inMemoryChristmasClaims.find((c) => c.orderId === order.orderId);
    if (claim) {
      claim.shippingCarrier = carrier;
      claim.trackingNumber = trackingNumber;
      claim.shippingStatus = shippingStatus;
      if (shippingStatus.toLowerCase() === "shipped" && claim.status === "allocated") {
        claim.status = "shipped";
      }
      claim.updatedAt = nowIso;
      if (claim.allocatedSerial) {
        const kit = inMemoryKitInventory.find((k) => k.serialNumber === claim.allocatedSerial);
        if (kit && kit.status === "allocated") {
          kit.status = "shipped";
          kit.updatedAt = nowIso;
        }
      }
    }

    await persistOrderToSupabase(order);
    persistLocalStore();

    recordCampaignAudit(
      "order_shipping_updated",
      actor,
      order.orderId,
      { carrier, trackingNumber, shippingStatus },
      extractClientIp(req)
    );
    return res.json({ success: true, order, claim: claim || null });
  });

  app.post("/api/admin/rental-christmas/orders/:orderId/activate", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const order = inMemoryOrders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    if (order.paymentStatus !== "Paid" && Number(order.paidAmountBdt || 0) <= 0) {
      return res.status(400).json({
        success: false,
        error: "Advance payment must be verified before activating the kit.",
      });
    }

    const nowIso = new Date().toISOString();
    const actor = String(req.headers["x-admin-email"] || "admin");
    const kitSerial = String(req.body?.kitSerial || order.kitSerial || "").trim().toUpperCase();
    const claim = inMemoryChristmasClaims.find((c) => c.orderId === order.orderId);
    const isChristmas = Boolean(claim || order.isChristmasOffer2026);
    const commitmentMonths = isChristmas ? (claim?.commitmentMonths || order.commitmentMonths || 6) : 1;
    const endsAt = addMonthsIso(nowIso, commitmentMonths);

    order.fulfillmentStatus = "Active";
    order.activatedAt = nowIso;
    order.activatedBy = actor;
    if (kitSerial) order.kitSerial = kitSerial;
    order.commitmentStartAt = nowIso;
    order.commitmentEndAt = endsAt;
    order.updatedAt = nowIso;

    if (claim) {
      claim.status = "active";
      claim.activatedAt = nowIso;
      claim.commitmentStartAt = nowIso;
      claim.commitmentEndAt = endsAt;
      if (kitSerial) claim.allocatedSerial = kitSerial;
      claim.updatedAt = nowIso;
    }

    if (kitSerial) {
      const kit = inMemoryKitInventory.find((k) => k.serialNumber === kitSerial);
      if (kit) {
        kit.status = "active";
        kit.assignedOrderId = order.orderId;
        kit.assignedCustomerName = String(order.customerName || order.fullName || "");
        kit.updatedAt = nowIso;
      }
    }

    let commitment = inMemoryRentalCommitments.find((c) => c.orderId === order.orderId);
    if (!commitment) {
      commitment = {
        id: `CMT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        orderId: order.orderId,
        orderType: isChristmas ? "christmas_2026" : "rental",
        customerName: String(order.customerName || order.fullName || "Customer"),
        phone: String(order.customerPhone || order.phone || ""),
        email: String(order.customerEmail || order.email || ""),
        planId: String(order.servicePlanId || claim?.planId || "residential-lite"),
        planName: String(order.servicePlanName || claim?.planName || "Residential Lite"),
        monthlyFeeBdt: Number(order.servicePlanFeeBdt || claim?.monthlyFeeBdt || 4200),
        commitmentMonths,
        startedAt: nowIso,
        endsAt,
        kitSerial: kitSerial || undefined,
        status: "active",
        updatedAt: nowIso,
      };
      inMemoryRentalCommitments.unshift(commitment);
    } else {
      commitment.startedAt = nowIso;
      commitment.endsAt = endsAt;
      commitment.kitSerial = kitSerial || commitment.kitSerial;
      commitment.status = "active";
      commitment.updatedAt = nowIso;
    }

    await persistOrderToSupabase(order);
    persistLocalStore();

    recordCampaignAudit(
      "order_kit_activated",
      actor,
      order.orderId,
      { kitSerial, commitmentMonths, endsAt, orderType: commitment.orderType },
      extractClientIp(req)
    );
    return res.json({ success: true, order, claim: claim || null, commitment });
  });

  app.post("/api/admin/rental-christmas/cancellations/:id/decision", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const record = inMemoryCancellationRequests.find((c) => c.id === req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, error: "Cancellation request not found." });
    }
    const decision = String(req.body?.decision || "").trim().toLowerCase();
    const adminNote = String(req.body?.adminNote || "").trim().slice(0, 500);
    const forceOverride = Boolean(req.body?.forceOverride);

    if (decision !== "approved" && decision !== "rejected") {
      return res.status(400).json({ success: false, error: 'Decision must be "approved" or "rejected".' });
    }

    if (
      decision === "approved" &&
      record.orderType === "christmas_2026" &&
      !record.eligibleForCancellation &&
      !forceOverride
    ) {
      return res.status(400).json({
        success: false,
        error: `${record.commitmentMonths || 6}-month minimum commitment has not completed yet. Use override only for approved exceptions.`,
      });
    }

    const nowIso = new Date().toISOString();
    const actor = String(req.headers["x-admin-email"] || "admin");

    record.status = decision;
    record.adminNote = adminNote;
    record.decidedBy = actor;
    record.decidedAt = nowIso;
    record.updatedAt = nowIso;

    const claim = inMemoryChristmasClaims.find((c) => c.orderId === record.orderId);
    const commitment = inMemoryRentalCommitments.find((c) => c.orderId === record.orderId);
    if (decision === "approved") {
      if (claim) {
        claim.status = "cancelled";
        claim.updatedAt = nowIso;
      }
      if (commitment) {
        commitment.status = "cancelled";
        commitment.updatedAt = nowIso;
      }
      const order = inMemoryOrders.find((o) => o.orderId === record.orderId);
      if (order) {
        order.status = "Cancelled";
        order.updatedAt = nowIso;
      }
    } else {
      if (claim && claim.status === "cancellation_requested") {
        claim.status = claim.activatedAt ? "active" : claim.allocatedSerial ? "allocated" : "paid_awaiting_allocation";
        claim.updatedAt = nowIso;
      }
      if (commitment && commitment.status === "cancellation_requested") {
        commitment.status = "active";
        commitment.updatedAt = nowIso;
      }
    }

    persistLocalStore();
    recordCampaignAudit(
      "cancellation_request_decided",
      actor,
      record.id,
      { orderId: record.orderId, decision, forceOverride, adminNote },
      extractClientIp(req)
    );
    return res.json({ success: true, request: record });
  });

  app.post("/api/admin/rental-christmas/refunds", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const orderId = String(req.body?.orderId || "").trim().toUpperCase();
    const amountBdt = Math.round(Number(req.body?.amountBdt) || 0);
    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    const method = String(req.body?.method || "Bank Transfer / MFS").trim().slice(0, 80);

    const order = inMemoryOrders.find((o) => String(o.orderId || "").toUpperCase() === orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    if (amountBdt <= 0 || !reason) {
      return res.status(400).json({ success: false, error: "Valid refund amount and reason are required." });
    }

    const nowIso = new Date().toISOString();
    const actor = String(req.headers["x-admin-email"] || "admin");
    const refund: RefundRecord = {
      id: `RFD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      orderId: order.orderId,
      customerName: String(order.customerName || order.fullName || "Customer"),
      phone: String(order.customerPhone || order.phone || ""),
      amountBdt,
      reason,
      method,
      status: "pending",
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    inMemoryRefundRecords.unshift(refund);
    persistLocalStore();
    recordCampaignAudit(
      "refund_created",
      actor,
      refund.id,
      { orderId: order.orderId, amountBdt, reason },
      extractClientIp(req)
    );
    return res.json({ success: true, refund });
  });

  app.patch("/api/admin/rental-christmas/refunds/:id", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const refund = inMemoryRefundRecords.find((r) => r.id === req.params.id);
    if (!refund) {
      return res.status(404).json({ success: false, error: "Refund record not found." });
    }
    const allowedStatuses = ["pending", "approved", "processed", "rejected"];
    const nextStatus = String(req.body?.status || "").trim().toLowerCase();
    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: "Invalid refund status." });
    }

    const actor = String(req.headers["x-admin-email"] || "admin");
    const nowIso = new Date().toISOString();
    refund.status = nextStatus as RefundRecord["status"];
    if (typeof req.body?.reference === "string") refund.reference = req.body.reference.trim().slice(0, 100);
    if (typeof req.body?.adminNote === "string") refund.adminNote = req.body.adminNote.trim().slice(0, 500);
    if (nextStatus === "processed") {
      refund.processedBy = actor;
      refund.processedAt = nowIso;
      const claim = inMemoryChristmasClaims.find((c) => c.orderId === refund.orderId);
      if (claim) {
        claim.status = "refunded";
        claim.updatedAt = nowIso;
      }
      const order = inMemoryOrders.find((o) => o.orderId === refund.orderId);
      if (order) {
        order.paymentStatus = "Refunded";
        order.updatedAt = nowIso;
      }
    }
    refund.updatedAt = nowIso;
    persistLocalStore();

    recordCampaignAudit(
      "refund_status_updated",
      actor,
      refund.id,
      { orderId: refund.orderId, status: refund.status, reference: refund.reference },
      extractClientIp(req)
    );
    return res.json({ success: true, refund });
  });

  app.get("/api/admin/rental-christmas/audit-logs", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Authorized DSLink admin required." });
    }
    return res.json({ success: true, logs: inMemoryCampaignAuditLogs.slice(0, 200) });
  });

  // ============================================================================
  // DSLINK PAY — AUTHORIZED STAFF / ADMIN MANAGEMENT ENDPOINTS
  // ============================================================================
  // Private Server-Side PDF Invoice Streaming (Authorized Admin or Scoped Token)
  app.get("/api/invoices/:invoiceNumber/pdf", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");

    const invoiceNumber = String(req.params.invoiceNumber || "").trim();
    const invRec = inMemoryInvoices.find((i) => i.invoiceNumber === invoiceNumber);
    if (!invRec || invRec.revisions.length === 0) {
      return res.status(404).json({ success: false, error: "Invoice record not found." });
    }

    const isAdmin = isAuthorizedAdminRequest(req);

    const queryToken = String(req.query.token || "").trim();
    const queryOrderToken = String(req.query.orderAccessToken || "").trim();

    let isScopedCustomer = false;
    if (!isAdmin) {
      if (queryToken && PAY_TOKEN_REGEX.test(queryToken)) {
        const matchedReq = await hydratePaymentRequestByToken(queryToken);
        if (
          matchedReq &&
          (matchedReq.invoiceNumber === invoiceNumber ||
            (invRec.orderId && matchedReq.orderId === invRec.orderId) ||
            (invRec.draftId && matchedReq.draftId === invRec.draftId))
        ) {
          isScopedCustomer = true;
        }
      }
      if (!isScopedCustomer && queryOrderToken && invRec.orderId) {
        const matchedOrd = await hydrateOrderByOrderId(invRec.orderId);
        if (matchedOrd && matchedOrd.orderAccessToken === queryOrderToken) {
          isScopedCustomer = true;
        }
      }
    }

    if (!isAdmin && !isScopedCustomer) {
      return res.status(403).json({
        success: false,
        error: "Authorized DSLink admin or valid payment/order token required to access private invoice PDF.",
      });
    }

    const requestedRevNum = Number(req.query.revision);
    const revRec =
      Number.isFinite(requestedRevNum) && requestedRevNum > 0
        ? invRec.revisions.find((r) => r.revision === requestedRevNum)
        : invRec.revisions[invRec.revisions.length - 1];

    if (!revRec) {
      return res.status(404).json({ success: false, error: "Requested invoice revision not found." });
    }

    try {
      const pdfBuf = await getOrLoadInvoiceRevisionPdfBuffer(revRec);
      const downloadName = `DSLink-Invoice-${invRec.invoiceNumber}.pdf`;
      const dispositionType = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", String(pdfBuf.length));
      res.setHeader("Content-Disposition", `${dispositionType}; filename="${downloadName}"`);
      return res.status(200).send(pdfBuf);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to load invoice PDF revision.",
      });
    }
  });

  app.get("/api/admin/dslink-pay/orders", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    res.setHeader("Cache-Control", "no-store");
    await hydrateAdminPaySnapshotFromSupabase();

    const ordersWithPay = inMemoryOrders.map((order) => {
      const summary = recomputeOrderPaymentSummary(order);
      const requests = inMemoryPaymentRequests
        .filter((r) => r.orderId === order.orderId)
        .map((r) => {
          const draft = r.draftId
            ? inMemoryCheckoutDrafts.find((d) => d.draftId === r.draftId)
            : undefined;
          return toAdminPaymentRequest(r, order, draft);
        });
      const invRec = findInvoiceRecordForEntity({
        invoiceNumber: order.invoiceNumber,
        orderId: order.orderId,
        draftId: order.draftId,
      });
      return {
        orderId: order.orderId,
        draftId: order.draftId,
        invoiceNumber: invRec?.invoiceNumber || order.invoiceNumber,
        latestInvoiceRevision: invRec?.latestRevision || 0,
        invoiceRevisions: invRec
          ? invRec.revisions.map((r) => ({
              revision: r.revision,
              issuedAt: r.issuedAt,
              triggerEvent: r.triggerEvent,
              paymentStatusBadge: r.paymentStatusBadge,
              fileName: r.fileName,
              pdfSizeBytes: r.pdfSizeBytes,
            }))
          : [],
        customerName: order.fullName || order.customerName || "Customer",
        phone: order.phone || order.customerPhone || "",
        email: order.email || order.customerEmail || "",
        countryCode: order.countryCode || "BD",
        countryName: order.countryName || getCountryConfig(order.countryCode || "BD").name,
        currency: summary.currency,
        productName: order.productName || order.kitName || "Starlink Kit",
        items: buildEntityItemsSummary(order, summary.currency),
        subtotal: roundCurrencyAmount(Number(order.subtotal ?? order.totalAmount ?? 0) || 0, summary.currency),
        shippingFee: roundCurrencyAmount(Number(order.shippingFee ?? 0) || 0, summary.currency),
        totalAmount: summary.orderTotalAmount,
        paidAmount: summary.paidAmount,
        remainingBalanceAmount: summary.remainingBalanceAmount,
        paidAmountBdt: summary.paidAmountBdt,
        remainingBalanceBdt: summary.remainingBalanceBdt,
        codAvailable: Boolean(order.codAvailable) && !isOrderRental(order),
        isRentalOrder: isOrderRental(order),
        rentalBreakdown: order.rentalBreakdown,
        subscriptionPaymentStatus: order.subscriptionPaymentStatus,
        activeSubscriptionPlan: order.activeSubscriptionPlan,
        subscriptionBillingPeriod: order.subscriptionBillingPeriod,
        deliveredAt: order.deliveredAt,
        paymentMethod: order.paymentMethod || "bangla_qr",
        paymentStatus: order.paymentStatus || "Awaiting Payment",
        fulfillmentStatus: order.fulfillmentStatus || "Pending",
        status: order.status || "Pending",
        createdAt: order.createdAt,
        paymentRequests: requests,
      };
    });

    const allRequests = inMemoryPaymentRequests
      .map((r) => {
        const ctx = resolveRequestContext(r);
        return ctx.entity ? toAdminPaymentRequest(r, ctx.order, ctx.draft) : null;
      })
      .filter(Boolean) as DSLinkPayRequestAdmin[];

    const pendingPayments = allRequests.filter(
      (r) => r.status === "under_review" || (r.isDraftOnly && r.status === "pending")
    );

    const drafts = inMemoryCheckoutDrafts.map(toDraftAdminSummary);

    return res.json({
      success: true,
      orders: ordersWithPay,
      drafts,
      paymentRequests: allRequests,
      pendingPayments,
      invoices: inMemoryInvoices.slice(0, 200),
      emailJobs: inMemoryEmailJobs.slice(0, 150),
      diagnostics: getDSLinkConfigDiagnostics(),
      rentalPlans: RENTAL_SUBSCRIPTION_PLANS,
    });
  });

  // Admin Issue or Resend A4 PDF Invoice (reuses selected saved PDF revision when resending!)
  app.post("/api/admin/dslink-pay/orders/:orderId/issue-invoice", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const targetRef = String(req.params.orderId || "").trim();

    const order = await hydrateOrderByOrderId(targetRef);
    const draft = !order
      ? inMemoryCheckoutDrafts.find((d) => d.draftId === targetRef || d.finalOrderId === targetRef) ||
        (await fetchCheckoutDraftFromSupabase(targetRef)) ||
        undefined
      : order.draftId
      ? inMemoryCheckoutDrafts.find((d) => d.draftId === order.draftId) ||
        (await fetchCheckoutDraftFromSupabase(order.draftId)) ||
        undefined
      : undefined;
    const entity = order || draft;

    if (!entity) {
      return res.status(404).json({ success: false, error: "Order or checkout draft not found." });
    }

    const requestedRevisionNum = Number(req.body?.revision);
    const forceNewRevision = req.body?.regenerate === true;

    let invRec = findInvoiceRecordForEntity({
      invoiceNumber: order?.invoiceNumber || draft?.invoiceNumber,
      orderId: order?.orderId,
      draftId: draft?.draftId,
    });

    let revRec: DSLinkInvoiceRevision | undefined;
    let pdfBuffer: Buffer | undefined;
    let reusedExistingRevision = false;

    if (invRec && !forceNewRevision) {
      if (Number.isFinite(requestedRevisionNum) && requestedRevisionNum > 0) {
        revRec = invRec.revisions.find((r) => r.revision === requestedRevisionNum);
      } else if (invRec.revisions.length > 0) {
        revRec = invRec.revisions[invRec.revisions.length - 1];
      }
      if (revRec) {
        pdfBuffer = await getOrLoadInvoiceRevisionPdfBuffer(revRec);
        reusedExistingRevision = true;
      }
    }

    if (!revRec || !pdfBuffer) {
      // Determine current payment status badge & verified amounts from actual saved order/draft state
      let badge: DSLinkInvoiceStatusBadge = "PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে";
      let verifiedPaid = 0;
      let currentDue = 0;
      let remainingBal = 0;
      let submittedTrxId: string | undefined;
      let submittedProvider: string | undefined;
      let methodLabel = "DSLink Pay";

      const relatedReq = inMemoryPaymentRequests.find(
        (r) =>
          (order && r.orderId === order.orderId) ||
          (draft && r.draftId === draft.draftId)
      );

      if (order) {
        const summary = recomputeOrderPaymentSummary(order);
        verifiedPaid = summary.paidAmount;
        remainingBal = summary.remainingBalanceAmount;
        currentDue = summary.remainingBalanceAmount;
        submittedTrxId = order.trxId || relatedReq?.submittedTrxId;
        submittedProvider = order.senderBankName || relatedReq?.selectedInstitutionName;
        if (summary.remainingBalanceAmount === 0 && summary.orderTotalAmount > 0) {
          badge = "PAID";
        } else if (summary.paidAmount > 0) {
          badge = "PARTIALLY PAID";
        } else if (order.paymentMethod === "cod") {
          badge = "PAYMENT DUE ON DELIVERY";
          methodLabel = "Cash on Delivery (COD)";
        } else {
          badge = "PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে";
        }
      } else if (draft) {
        verifiedPaid = 0;
        remainingBal = draft.orderTotalAmount;
        currentDue = draft.payableNowAmount;
        submittedTrxId = relatedReq?.submittedTrxId;
        submittedProvider = relatedReq?.selectedInstitutionName;
        badge = "PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে";
      }

      const issued = await issueOrUpdateInvoiceRevision({
        invoicesStore: inMemoryInvoices,
        entity,
        order,
        draft,
        paymentRequest: relatedReq,
        triggerEvent: "admin_issued",
        paymentStatusBadge: badge,
        verifiedAmountReceived: verifiedPaid,
        currentAmountDue: currentDue,
        remainingBalanceAmount: remainingBal,
        submittedTrxId,
        submittedProviderName: submittedProvider,
        paymentMethodLabel: methodLabel,
      });
      invRec = issued.invoiceRecord;
      revRec = issued.revisionRecord;
      pdfBuffer = issued.pdfBuffer;
      persistLocalStore();
    }

    const customerEmail = String(
      order?.email || order?.customerEmail || draft?.email || draft?.customerEmail || ""
    ).trim();

    const customerMail = buildInvoiceTransactionalEmailContent({
      eventType: "admin_invoice_issued",
      recipientRole: "customer",
      revision: revRec,
      order,
    });
    const adminMail = buildInvoiceTransactionalEmailContent({
      eventType: "admin_invoice_issued",
      recipientRole: "admin",
      revision: revRec,
      order,
    });

    const { customerJob, adminJob } = await enqueueTransactionalEmailPair({
      eventType: "admin_invoice_issued",
      recordId: order?.orderId || draft?.draftId || invRec!.invoiceNumber,
      requestRef: order?.orderId || draft?.draftId || invRec!.invoiceNumber,
      orderId: order?.orderId,
      draftId: draft?.draftId,
      customerEmail,
      customerSubject: customerMail.subject,
      customerHtml: customerMail.html,
      adminSubject: adminMail.subject,
      adminHtml: adminMail.html,
      invoiceRevision: revRec,
      pdfBuffer,
      forceRedeliver: true,
    });

    recordAuditLog(
      reusedExistingRevision ? "admin_invoice_resent" : "admin_invoice_issued",
      adminEmail,
      order?.orderId || draft?.draftId || invRec!.invoiceNumber,
      {
        invoiceNumber: invRec!.invoiceNumber,
        revision: revRec.revision,
        reusedExistingRevision,
        paymentStatusBadge: revRec.paymentStatusBadge,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      reusedExistingRevision,
      invoiceNumber: invRec!.invoiceNumber,
      revision: revRec.revision,
      invoiceRevision: revRec,
      pdfUrl: `/api/invoices/${encodeURIComponent(invRec!.invoiceNumber)}/pdf?revision=${revRec.revision}`,
      emailJobs: {
        customer: customerJob,
        admin: adminJob,
      },
      message: reusedExistingRevision
        ? `Resent saved PDF invoice ${invRec!.invoiceNumber} (Rev #${revRec.revision}) to customer and admin.`
        : `Issued and emailed new PDF invoice ${invRec!.invoiceNumber} (Rev #${revRec.revision}).`,
    });
  });

  // Admin Confirm Order -> Emails Order Confirmation & PDF Invoice to Customer & Admin
  app.post("/api/admin/dslink-pay/orders/:orderId/confirm", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    try {
      const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
      const order = await hydrateOrderByOrderId(req.params.orderId);
      if (!order) {
        return res.status(404).json({ success: false, error: "Order not found." });
      }

      order.status = "Confirmed";
      order.updatedAt = new Date().toISOString();
      const summary = recomputeOrderPaymentSummary(order);
      await persistOrderToSupabase(order);
      persistLocalStore();
      const draft = order.draftId
        ? inMemoryCheckoutDrafts.find((d) => d.draftId === order.draftId)
        : undefined;
      const relatedReq = inMemoryPaymentRequests.find((r) => r.orderId === order.orderId);

      const badge: DSLinkInvoiceStatusBadge =
        summary.remainingBalanceAmount === 0 && summary.orderTotalAmount > 0
          ? "PAID"
          : summary.paidAmount > 0
          ? "PARTIALLY PAID"
          : order.paymentMethod === "cod"
          ? "PAYMENT DUE ON DELIVERY"
          : "PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে";

      let invoiceRecord: DSLinkInvoiceRecord | undefined;
      let revisionRecord: DSLinkInvoiceRevision | undefined;
      let customerJob: DSLinkPayEmailJob | undefined;
      let adminJob: DSLinkPayEmailJob | undefined;

      try {
        const issued = await issueOrUpdateInvoiceRevision({
          invoicesStore: inMemoryInvoices,
          entity: order,
          order,
          draft,
          paymentRequest: relatedReq,
          triggerEvent: order.paymentMethod === "cod" ? "cod_confirmed" : "order_confirmed",
          paymentStatusBadge: badge,
          verifiedAmountReceived: summary.paidAmount,
          currentAmountDue: summary.remainingBalanceAmount,
          remainingBalanceAmount: summary.remainingBalanceAmount,
          submittedTrxId: order.trxId || relatedReq?.submittedTrxId,
          submittedProviderName: order.senderBankName || relatedReq?.selectedInstitutionName,
          paymentMethodLabel:
            order.paymentMethod === "cod" ? "Cash on Delivery (COD)" : "DSLink Pay",
        });
        invoiceRecord = issued.invoiceRecord;
        revisionRecord = issued.revisionRecord;
        persistLocalStore();

        const customerEmail = String(order.email || order.customerEmail || "").trim();
        const customerMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "customer",
          revision: issued.revisionRecord,
          order,
          paymentRequest: relatedReq,
        });
        const adminMail = buildInvoiceTransactionalEmailContent({
          eventType: "order_confirmed",
          recipientRole: "admin",
          revision: issued.revisionRecord,
          order,
          paymentRequest: relatedReq,
        });

        const emailRes = await enqueueTransactionalEmailPair({
          eventType: "order_confirmed",
          recordId: order.orderId,
          requestRef: order.orderId,
          paymentRequestId: relatedReq?.id,
          orderId: order.orderId,
          draftId: order.draftId,
          customerEmail,
          customerSubject: customerMail.subject,
          customerHtml: customerMail.html,
          adminSubject: adminMail.subject,
          adminHtml: adminMail.html,
          invoiceRevision: issued.revisionRecord,
          pdfBuffer: issued.pdfBuffer,
        });
        customerJob = emailRes.customerJob;
        adminJob = emailRes.adminJob;
      } catch (invErr: any) {
        recordAuditLog(
          "admin_order_confirm_invoice_or_email_error",
          adminEmail,
          order.orderId,
          { error: invErr?.message || "Admin order confirm invoice/email failed" },
          extractClientIp(req)
        );
      }

      recordAuditLog(
        "admin_order_confirmed",
        adminEmail,
        order.orderId,
        {
          invoiceNumber: invoiceRecord?.invoiceNumber || order.invoiceNumber || null,
          revision: revisionRecord?.revision ?? null,
          paymentStatusBadge: badge,
        },
        extractClientIp(req)
      );

      return res.json({
        success: true,
        orderId: order.orderId,
        status: order.status,
        invoiceNumber: invoiceRecord?.invoiceNumber || order.invoiceNumber,
        invoiceRevision: revisionRecord,
        emailJobs: {
          customer: customerJob,
          admin: adminJob,
        },
      });
    } catch (err: any) {
      const errorRef = makeSafeErrorRef();
      console.error("[DSLink Pay Admin] Order confirm failed:", {
        errorRef,
        message: err?.message || String(err),
      });
      return res.status(500).json({
        success: false,
        errorRef,
        error: "Could not confirm order right now.",
      });
    }
  });

  app.post("/api/admin/dslink-pay/requests", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const {
      orderId = "",
      paymentType = "full",
      amount,
      amountBdt,
      expiresInHours = 72,
      note = "",
      planId,
      billingPeriod,
    } = req.body || {};

    const order = await hydrateOrderByOrderId(String(orderId).trim());
    if (!order) {
      return res.status(404).json({ success: false, error: "Selected order not found." });
    }

    const rental = isOrderRental(order);
    const resolvedType: DSLinkPayType =
      paymentType === "advance"
        ? "advance"
        : paymentType === "remaining"
        ? "remaining"
        : paymentType === "subscription"
        ? "subscription"
        : "full";

    if (resolvedType === "subscription") {
      if (!rental) {
        return res.status(400).json({
          success: false,
          error: "Subscription payment links are only eligible for Starlink Rental orders.",
        });
      }
      const { paymentRequest, reused } = await createOrReuseRentalSubscriptionRequest({
        order,
        planId,
        billingPeriod,
        createdBy: adminEmail,
      });
      return res.json({
        success: true,
        reused,
        paymentRequest: toAdminPaymentRequest(paymentRequest, order),
        message: reused
          ? "Reused existing active rental subscription link for this plan & billing period."
          : "Rental subscription DSLink Pay link created.",
      });
    }

    const summary = recomputeOrderPaymentSummary(order);
    if (summary.remainingBalanceAmount <= 0) {
      return res.status(400).json({
        success: false,
        error: "This order is already fully paid. No additional payment request can be created.",
      });
    }

    if (resolvedType === "advance" && rental) {
      return res.status(400).json({
        success: false,
        error: "Rental orders do not support partial advance splits — collect full shipping/activation fee or remaining balance.",
      });
    }

    const currency = summary.currency;
    let requestedAmount = summary.remainingBalanceAmount;
    if (resolvedType === "advance") {
      const rawAmt = amount !== undefined ? amount : amountBdt;
      const parsedAmount = roundCurrencyAmount(Number(rawAmt), currency);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount >= summary.remainingBalanceAmount) {
        return res.status(400).json({
          success: false,
          error: `Advance amount must be greater than 0 and less than remaining balance (${formatPayAmount(summary.remainingBalanceAmount, currency)} ${currency}).`,
        });
      }
      requestedAmount = parsedAmount;
    }

    const created = await createPaymentRequestForOrder({
      order,
      paymentType: resolvedType,
      requestedAmount,
      currency,
      expiresInHours: Number(expiresInHours) || 72,
      createdBy: adminEmail,
      note: String(note || "").trim().slice(0, 200) || undefined,
      revokePreviousReason: "Superseded by a new staff payment request",
    });

    recordAuditLog(
      "admin_dslink_pay_request_created",
      adminEmail,
      order.orderId,
      {
        paymentRequestId: created.id,
        paymentType: resolvedType,
        requestedAmount,
        currency,
        expiresAt: created.expiresAt,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      paymentRequest: toAdminPaymentRequest(created, order),
      message: "DSLink Pay link created. Share it with the customer via Copy Link or WhatsApp.",
    });
  });

  // Mark Rental Order Delivered -> Automatically creates or reuses ONE subscription payment request on the same rental order
  app.post("/api/admin/dslink-pay/orders/:orderId/mark-delivered", rateLimitMutation(30), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const order = await hydrateOrderByOrderId(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }

    const nowIso = new Date().toISOString();
    order.fulfillmentStatus = "Delivered";
    order.deliveredAt = order.deliveredAt || nowIso;
    order.updatedAt = nowIso;

    let subscriptionPayRequest: DSLinkPayRequestAdmin | null = null;
    let subscriptionReused = false;
    if (isOrderRental(order)) {
      const { planId, billingPeriod } = req.body || {};
      const result = await createOrReuseRentalSubscriptionRequest({
        order,
        planId,
        billingPeriod,
        createdBy: adminEmail,
      });
      subscriptionReused = result.reused;
      subscriptionPayRequest = toAdminPaymentRequest(result.paymentRequest, order);
    }

    await persistOrderToSupabase(order);
    persistLocalStore();
    recordAuditLog(
      "admin_order_marked_delivered",
      adminEmail,
      order.orderId,
      {
        isRentalOrder: isOrderRental(order),
        subscriptionPaymentRequestId: subscriptionPayRequest?.id || null,
        subscriptionReused,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      orderId: order.orderId,
      fulfillmentStatus: order.fulfillmentStatus,
      deliveredAt: order.deliveredAt,
      subscriptionReused,
      subscriptionPaymentRequest: subscriptionPayRequest,
    });
  });

  app.post("/api/admin/dslink-pay/requests/:id/verify", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const reqRec = await hydratePaymentRequestById(req.params.id);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }

    const { trxId, verifiedAmount, verifiedAmountBdt, note, fundsReceivedConfirmed, confirmFundsReceived } =
      req.body || {};
    const isFundsConfirmed = fundsReceivedConfirmed === true || confirmFundsReceived === true;
    if (!isFundsConfirmed) {
      return res.status(400).json({
        success: false,
        error: "Confirm that funds have been received before approving this manual payment.",
      });
    }
    const parsedVerified =
      verifiedAmount !== undefined
        ? Number(verifiedAmount)
        : verifiedAmountBdt !== undefined
        ? Number(verifiedAmountBdt)
        : undefined;

    const outcome = await finalizeVerifiedPaymentRequest({
      reqRec,
      verifiedBy: adminEmail,
      trxId,
      verifiedAmount: Number.isFinite(parsedVerified) ? parsedVerified : undefined,
      note,
      fundsReceivedConfirmed: true,
      ip: extractClientIp(req),
    });

    if (!outcome.ok || !outcome.order) {
      return res.status(outcome.httpStatus).json({
        success: false,
        error: outcome.error || "Could not verify payment request.",
      });
    }

    const order = outcome.order;
    const summary = recomputeOrderPaymentSummary(order);
    const ctx = resolveRequestContext(reqRec);

    return res.json({
      success: true,
      message: `Payment confirmed (${formatPayAmount(outcome.verifiedAmount || reqRec.requestedAmount, reqRec.currency)} ${reqRec.currency}). Final order #${order.orderId}.`,
      orderId: order.orderId,
      invoiceNumber: order.invoiceNumber,
      invoiceRevision: outcome.invoiceRevision || null,
      reconciliationRequired: Boolean(reqRec.reconciliationRequired),
      paymentRequest: toAdminPaymentRequest(reqRec, order, ctx.draft),
      emailJob: outcome.emailJob || null,
      adminEmailJob: outcome.adminEmailJob || null,
      orderSummary: {
        orderId: order.orderId,
        invoiceNumber: order.invoiceNumber,
        currency: summary.currency,
        totalAmount: summary.orderTotalAmount,
        paidAmount: summary.paidAmount,
        remainingBalanceAmount: summary.remainingBalanceAmount,
        paidAmountBdt: summary.paidAmountBdt,
        remainingBalanceBdt: summary.remainingBalanceBdt,
        paymentStatus: order.paymentStatus,
      },
    });
  });

  app.post("/api/admin/dslink-pay/requests/:id/reject", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const reqRec = await hydratePaymentRequestById(req.params.id);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: "Associated order or draft not found." });
    }
    if (reqRec.status === "paid") {
      return res.status(409).json({ success: false, error: "Cannot reject an already verified paid request." });
    }

    const reason = String(req.body?.reason || "").trim().slice(0, 240);
    if (!reason) {
      return res.status(400).json({
        success: false,
        error: "A customer-visible rejection reason is required.",
      });
    }
    const nowIso = new Date().toISOString();
    reqRec.status = "rejected";
    reqRec.rejectionReason = reason;
    reqRec.normalizedTrxId = undefined;
    reqRec.updatedAt = nowIso;
    if (!Array.isArray(reqRec.reviewHistory)) reqRec.reviewHistory = [];
    reqRec.reviewHistory.push({
      at: nowIso,
      action: "rejected",
      actor: adminEmail,
      expectedAmount: reqRec.requestedAmount,
      reference: reqRec.submittedTrxId,
      reason,
    });

    if (Array.isArray(reqRec.paymentProofs) && reqRec.paymentProofs.length > 0) {
      reqRec.paymentProofs = reqRec.paymentProofs.map((p) => ({
        ...p,
        status: "rejected",
        verifiedBy: adminEmail,
        verifiedAt: nowIso,
        rejectionReason: reason,
      }));
    }
    for (const proof of inMemoryPaymentProofs) {
      if (proof.paymentRequestId === reqRec.id) {
        proof.status = "rejected";
        proof.verifiedBy = adminEmail;
        proof.verifiedAt = nowIso;
        proof.rejectionReason = reason;
        proof.updatedAt = nowIso;
      }
    }

    if (ctx.order) recomputeOrderPaymentSummary(ctx.order);
    await persistPaymentRequestRecord(reqRec);
    await updatePaymentProofStatusInSupabase({
      paymentRequestId: reqRec.id,
      orderId: reqRec.orderId || undefined,
      status: "rejected",
      verifiedBy: adminEmail,
      rejectionReason: reason,
    });
    await persistPaymentAuditLogToSupabase({
      paymentRequestId: reqRec.id,
      orderId: reqRec.orderId || undefined,
      draftId: reqRec.draftId,
      eventType: "staff_payment_rejected",
      actor: adminEmail,
      previousStatus: "under_review",
      nextStatus: "rejected",
      expectedAmount: reqRec.requestedAmount,
      currency: reqRec.currency,
      paymentMethod: reqRec.submittedMethod || "bangla_qr",
      reference: reqRec.submittedTrxId,
      metadata: { reason },
    });

    const refNo = reqRec.orderId || reqRec.requestRef;
    const customerEmail = String(
      ctx.order?.email || ctx.order?.customerEmail || ctx.draft?.email || ctx.draft?.customerEmail || ""
    ).trim();
    const payUrl = `${resolvePublicAppOrigin(CANONICAL_PAY_ORIGIN)}/pay/${reqRec.token}`;
    const rejectHtml = buildAdminNotificationHtml({
      badge: "DSLINK PAY · পেমেন্ট যাচাইয়ের আপডেট",
      heading: `পেমেন্ট যাচাইয়ের আপডেট — ${refNo}`,
      summary: `আপনার জমা দেওয়া পেমেন্ট রেফারেন্স যাচাই করা যায়নি। অনুগ্রহ করে নিচের কারণ দেখে সঠিক রেফারেন্স পুনরায় জমা দিন।`,
      rows: [
        { label: "অর্ডার / রেফারেন্স", value: refNo, highlight: true },
        { label: "কারণ (Rejection Reason)", value: reason, highlight: true },
        { label: "পুনরায় জমা দেওয়ার লিংক", value: payUrl },
      ],
    });
    await enqueueTransactionalEmailPair({
      eventType: "payment_cancelled",
      recordId: `${reqRec.id}_reject_${reqRec.reviewHistory.length}`,
      requestRef: refNo,
      paymentRequestId: reqRec.id,
      orderId: reqRec.orderId || undefined,
      draftId: reqRec.draftId,
      customerEmail,
      customerSubject: `পেমেন্ট যাচাইয়ের আপডেট — ${refNo}`,
      customerHtml: rejectHtml,
      adminSubject: `[ADMIN] পেমেন্ট প্রত্যাখ্যান করা হয়েছে — ${refNo}`,
      adminHtml: rejectHtml,
    });

    recordAuditLog(
      "admin_dslink_pay_rejected",
      adminEmail,
      reqRec.requestRef,
      { paymentRequestId: reqRec.id, reason },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      paymentRequest: toAdminPaymentRequest(reqRec, ctx.order, ctx.draft),
    });
  });

  // Authorized Staff/Admin short-lived signed URL for inspecting private customer payment proofs
  app.get("/api/admin/dslink-pay/proofs/:proofId/signed-url", async (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const isAdminHeader = isAuthorizedAdminRequest(req);
    const authUser = !isAdminHeader
      ? await verifySupabaseBearerUser(req.headers.authorization, AUTHORIZED_ADMIN_EMAILS)
      : { authenticated: true, isStaff: true, isAdmin: true, role: "admin" };

    if (!isAdminHeader && !authUser.isStaff) {
      return res.status(403).json({
        success: false,
        error: "Authorized DSLink staff or admin required to inspect payment proofs.",
      });
    }

    const proofId = String(req.params.proofId || "").trim();
    let proof: any = inMemoryPaymentProofs.find((p) => p.id === proofId);
    if (!proof && proofId) {
      const dbProof = await fetchPaymentProofByIdFromSupabase(proofId);
      if (dbProof) {
        proof = {
          id: dbProof.id,
          orderId: dbProof.order_id,
          paymentRequestId: dbProof.payment_request_id,
          storagePath: dbProof.storage_path,
          fileName: dbProof.file_name,
          mimeType: dbProof.mime_type,
          status: dbProof.status,
          storageBacked: true,
        };
      }
    }
    if (!proof) {
      return res.status(404).json({ success: false, error: "Payment proof not found." });
    }

    if (proof.storageBacked && proof.storagePath) {
      const signed = await createSignedPaymentProofUrl(proof.storagePath, 300);
      if (!signed.success || !signed.signedUrl) {
        return res.status(500).json({
          success: false,
          error: signed.error || "Could not create signed URL for payment proof.",
        });
      }
      return res.json({
        success: true,
        proofId: proof.id,
        fileName: proof.fileName,
        mimeType: proof.mimeType,
        status: proof.status,
        signedUrl: signed.signedUrl,
        expiresIn: signed.expiresIn || 300,
      });
    }

    if (proof.localPreviewDataUrl) {
      return res.json({
        success: true,
        proofId: proof.id,
        fileName: proof.fileName,
        mimeType: proof.mimeType,
        status: proof.status,
        signedUrl: proof.localPreviewDataUrl,
        expiresIn: 300,
      });
    }

    return res.status(404).json({ success: false, error: "Payment proof file is unavailable." });
  });

  app.post("/api/admin/dslink-pay/requests/:id/cancel", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const reqRec = await hydratePaymentRequestById(req.params.id);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: "Associated order or draft not found." });
    }
    if (reqRec.status === "paid") {
      return res.status(409).json({ success: false, error: "Cannot cancel an already paid request." });
    }

    const cancellationReason =
      String(req.body?.reason || "").trim().slice(0, 240) ||
      "পেমেন্ট রিকোয়েস্ট DSLink টিম দ্বারা বাতিল করা হয়েছে।";

    const nowIso = new Date().toISOString();
    reqRec.status = "cancelled";
    reqRec.cancellationReason = cancellationReason;
    reqRec.revokedReason = cancellationReason;
    reqRec.normalizedTrxId = undefined;
    reqRec.updatedAt = nowIso;

    if (ctx.draft && !ctx.draft.finalOrderId) {
      ctx.draft.status = "cancelled";
      ctx.draft.updatedAt = nowIso;
    }
    if (ctx.order) {
      recomputeOrderPaymentSummary(ctx.order);
    }

    // Commit state BEFORE queuing/sending cancellation email
    await persistPaymentRequestRecord(reqRec);

    recordAuditLog(
      "admin_dslink_pay_cancelled",
      adminEmail,
      reqRec.requestRef,
      { paymentRequestId: reqRec.id, cancellationReason },
      extractClientIp(req)
    );

    const recipientEmail = String(
      ctx.order?.email || ctx.order?.customerEmail || ctx.draft?.email || ""
    ).trim();
    const emailJob = await enqueueAndSendDSLinkEmailJob({
      type: "payment_cancelled",
      paymentRequestId: reqRec.id,
      requestRef: reqRec.requestRef,
      orderId: ctx.order?.orderId,
      recipientEmail,
      amount: reqRec.requestedAmount,
      currency: reqRec.currency,
      cancellationReason,
      customerName: ctx.order?.fullName || ctx.draft?.fullName,
    });

    return res.json({
      success: true,
      paymentRequest: toAdminPaymentRequest(reqRec, ctx.order, ctx.draft),
      emailJob: emailJob || null,
    });
  });

  // Safe Email Delivery Retry (never duplicates invoices, payments, orders, or support tickets)
  app.post("/api/admin/dslink-pay/email-jobs/:jobId/retry", rateLimitMutation(30), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const job = inMemoryEmailJobs.find((j) => j.id === req.params.jobId);
    if (!job) {
      return res.status(404).json({ success: false, error: "Email job not found." });
    }

    let html = job.htmlBody;
    if (!html) {
      const reqRec = inMemoryPaymentRequests.find((r) => r.id === job.paymentRequestId);
      const ctx = reqRec ? resolveRequestContext(reqRec) : {};
      const built = buildDSLinkPayEmailContent({
        type: job.type,
        requestRef: job.requestRef,
        orderId: job.orderId,
        amount: reqRec?.verifiedAmount ?? reqRec?.requestedAmount ?? 0,
        currency: reqRec?.currency || "BDT",
        trxId: reqRec?.submittedTrxId,
        cancellationReason: reqRec?.cancellationReason,
        customerName: ctx.order?.fullName || ctx.draft?.fullName,
      });
      html = built.html;
    }

    const updated = await deliverEmailJobViaRestApi(job, html);
    return res.json({
      success: true,
      emailJob: updated,
    });
  });

  app.post("/api/admin/dslink-pay/requests/:id/expire", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const reqRec = await hydratePaymentRequestById(req.params.id);
    if (!reqRec) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }
    const ctx = resolveRequestContext(reqRec);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: "Associated order or draft not found." });
    }
    if (reqRec.status === "paid") {
      return res.status(409).json({ success: false, error: "Cannot expire an already paid request." });
    }

    reqRec.expiresAt = new Date(Date.now() - 1000).toISOString();
    reqRec.status = "expired";
    reqRec.updatedAt = new Date().toISOString();
    await persistPaymentRequestRecord(reqRec);

    return res.json({
      success: true,
      paymentRequest: toAdminPaymentRequest(reqRec, ctx.order, ctx.draft),
    });
  });

  app.post("/api/admin/dslink-pay/requests/:id/reissue", rateLimitMutation(40), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const oldReq = await hydratePaymentRequestById(req.params.id);
    if (!oldReq) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }
    const ctx = resolveRequestContext(oldReq);
    if (!ctx.entity) {
      return res.status(404).json({ success: false, error: "Associated order or draft not found." });
    }

    let created: ServerPaymentRequestRecord;
    if (ctx.order) {
      const summary = recomputeOrderPaymentSummary(ctx.order);
      if (oldReq.paymentType !== "subscription" && summary.remainingBalanceAmount <= 0) {
        return res.status(400).json({ success: false, error: "Order is already fully paid." });
      }
      const nextType: DSLinkPayType =
        req.body?.paymentType === "advance" && !isOrderRental(ctx.order)
          ? "advance"
          : oldReq.paymentType;
      const requestedAmount =
        oldReq.paymentType === "subscription"
          ? oldReq.requestedAmount
          : nextType === "advance" && Number(req.body?.amount ?? req.body?.amountBdt) > 0
          ? roundCurrencyAmount(Number(req.body?.amount ?? req.body?.amountBdt), summary.currency)
          : summary.remainingBalanceAmount;

      created = await createPaymentRequestForOrder({
        order: ctx.order,
        paymentType: nextType,
        requestedAmount,
        currency: oldReq.currency,
        expiresInHours: Number(req.body?.expiresInHours) || 72,
        createdBy: adminEmail,
        revokePreviousReason: "Reissued with a fresh payment link",
        subscriptionPlanId: oldReq.subscriptionPlanId,
        subscriptionPlanName: oldReq.subscriptionPlanName,
        subscriptionBillingPeriod: oldReq.subscriptionBillingPeriod,
      });
    } else if (ctx.draft) {
      created = await createPaymentRequestForDraft({
        draft: ctx.draft,
        expiresInHours: Number(req.body?.expiresInHours) || 72,
        createdBy: adminEmail,
      });
    } else {
      return res.status(404).json({ success: false, error: "Associated record not found." });
    }

    if (oldReq.status === "pending" || oldReq.status === "rejected" || oldReq.status === "under_review") {
      oldReq.status = "revoked";
      oldReq.revokedReason = "Reissued with a fresh payment link";
      oldReq.replacedById = created.id;
      oldReq.updatedAt = new Date().toISOString();
      await persistPaymentRequestRecord(oldReq);
    }

    recordAuditLog(
      "admin_dslink_pay_reissued",
      adminEmail,
      created.requestRef,
      {
        oldPaymentRequestId: oldReq.id,
        newPaymentRequestId: created.id,
        requestedAmount: created.requestedAmount,
        currency: created.currency,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      paymentRequest: toAdminPaymentRequest(created, ctx.order, ctx.draft),
    });
  });

  // Update order amount/shipping -> automatically revokes active links & issues a fresh DSLink Pay link
  app.patch("/api/admin/dslink-pay/orders/:orderId", rateLimitMutation(30), async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Authorized DSLink admin required." });
    }
    const adminEmail = String(req.headers["x-admin-email"] || "admin").trim();
    const order = await hydrateOrderByOrderId(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }

    const currency = getOrderCurrency(order);
    const { totalAmount, shippingFee, reason } = req.body || {};
    const newShipping =
      typeof shippingFee === "number" && Number.isFinite(shippingFee) && shippingFee >= 0
        ? roundCurrencyAmount(shippingFee, currency)
        : roundCurrencyAmount(Number(order.shippingFee || 0), currency);
    const newTotal =
      typeof totalAmount === "number" && Number.isFinite(totalAmount) && totalAmount > 0
        ? roundCurrencyAmount(totalAmount, currency)
        : roundCurrencyAmount(Math.max(0, Number(order.subtotal || 0) + newShipping), currency);

    order.shippingFee = newShipping;
    order.totalAmount = newTotal;
    order.orderTotalAmount = newTotal;
    order.price = newTotal;
    if (currency === "BDT") {
      order.shippingFeeBdt = Math.round(newShipping);
      order.orderTotalBdt = Math.round(newTotal);
    }
    const summary = recomputeOrderPaymentSummary(order);
    await persistOrderToSupabase(order);

    let newPaymentRequest: DSLinkPayRequestAdmin | null = null;
    if (summary.remainingBalanceAmount > 0) {
      const created = await createPaymentRequestForOrder({
        order,
        paymentType: summary.paidAmount > 0 ? "remaining" : "full",
        requestedAmount: summary.remainingBalanceAmount,
        currency,
        expiresInHours: 72,
        createdBy: adminEmail,
        revokePreviousReason: String(reason || "Order amount updated by DSLink staff").slice(0, 160),
      });
      newPaymentRequest = toAdminPaymentRequest(created, order);
    } else {
      revokeActivePaymentRequestsForOrder(order.orderId, "Order settled after adjustment");
    }

    persistLocalStore();
    recordAuditLog(
      "admin_order_amount_updated",
      adminEmail,
      order.orderId,
      {
        newTotal,
        newShipping,
        currency,
        remainingBalanceAmount: summary.remainingBalanceAmount,
        newPaymentRequestId: newPaymentRequest?.id || null,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      orderId: order.orderId,
      currency,
      totalAmount: order.totalAmount,
      shippingFee: order.shippingFee,
      paidAmount: summary.paidAmount,
      remainingBalanceAmount: summary.remainingBalanceAmount,
      paidAmountBdt: summary.paidAmountBdt,
      remainingBalanceBdt: summary.remainingBalanceBdt,
      paymentRequest: newPaymentRequest,
    });
  });

  // Dedicated Test Email Endpoint — Disabled per strict 2-workflow notification policy
  app.post("/api/test-email", async (_req, res) => {
    return res.json({
      success: true,
      disabledByNotificationPolicy: true,
      message: "Only (1) requested password reset and (2) new reseller order submitted trigger outbound emails.",
    });
  });

  // ============================================================================
  // LOGO.DEV OFFICIAL INSTITUTION LOGO PROXY (/api/logo/:domain)
  // ============================================================================
  app.get("/api/logo/:domain", async (req, res) => {
    const cleanDomain = String(req.params.domain || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, "");
    const size = Math.min(256, Math.max(32, Number(req.query.size) || 128));
    const token =
      process.env.LOGO_DEV_TOKEN ||
      process.env.VITE_LOGO_DEV_TOKEN ||
      "pk_X-1ZO13GSgeOoUrIuJ6GMQ";

    try {
      const logoDevUrl = `https://img.logo.dev/${encodeURIComponent(cleanDomain)}?token=${encodeURIComponent(token)}&size=${size}&format=png`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const upstream = await fetch(logoDevUrl, { signal: controller.signal });
      clearTimeout(timer);

      if (upstream.ok) {
        const contentType = upstream.headers.get("content-type") || "image/png";
        const arrayBuf = await upstream.arrayBuffer();
        if (arrayBuf.byteLength > 100) {
          res.setHeader("Content-Type", contentType);
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.status(200).send(Buffer.from(arrayBuf));
        }
      }
    } catch {
      // Fallback to official brand SVG mark in client on upstream error
    }
    return res.status(404).end();
  });

  // ============================================================================
  // DSLINK STARLINK RESELLER PORTAL, RETAILER & PARTNERSHIP APPLICATIONS
  // ============================================================================
  let resellerProgramSettings = {
    hardwareDiscountPercent: 15, // Approved resellers pay 85% of DSLink public price
    enabledCurrencies: ["BDT", "USD", "GBP", "EUR", "AED", "SGD", "MYR", "MMK", "CNY"],
    enabledPayoutMethods: ["bKash", "Nagad", "Rocket", "Bank Payout via NPSB"],
  };

  interface ResellerAccount {
    id: string;
    referenceNumber: string;
    applicationType: "reseller" | "authorized_retailer" | "business_partnership";
    status: "Pending" | "Approved" | "Rejected" | "Suspended" | "Under Review" | "Responded";
    contactName: string;
    businessEmail: string;
    password: string;
    phone: string;
    companyName: string;
    businessAddress: string;
    countryCode: string;
    salesChannels: string;
    estimatedMonthlyVolume: string;
    website?: string;
    logoUrl?: string;
    businessLocations?: string;
    productsOfInterest?: string;
    targetMarkets?: string;
    productCategories?: string;
    proposalSummary?: string;
    branding: {
      companyName: string;
      logoUrl: string;
      businessAddress: string;
      phone: string;
      website: string;
    };
    pendingProfitBdt: number;
    availableBalanceBdt: number;
    reservedWithdrawalBdt: number;
    withdrawnTotalBdt: number;
    savedCustomPrices: Record<string, number>;
    createdAt: string;
  }

  const resellerAccounts: ResellerAccount[] = [];

  const resellerSessions = new Map<string, string>(); // token -> resellerId
  const resellerOrders: any[] = [];
  const resellerOrderIdempotency = new Map<string, any>(); // idempotencyKey -> order
  const resellerWithdrawals: any[] = [];
  const resellerWithdrawalIdempotency = new Map<string, any>();
  const resellerLedger: any[] = [];
  const passwordResetTokens = new Map<
    string,
    { resellerId: string; email: string; expiresAtMs: number; used: boolean }
  >();

  const buildResellerCatalog = () => {
    const discountPct = resellerProgramSettings.hardwareDiscountPercent;
    const payMultiplier = (100 - discountPct) / 100; // 0.85 for 15% discount
    const stdPublic = serverPricingCatalog.products["starlink-standard-4x"]?.price ?? 41500;
    const miniPublic = serverPricingCatalog.products["starlink-mini-kit"]?.price ?? 21500;

    return [
      {
        id: "starlink-standard-4x",
        sku: "SL-STD-4X",
        name: "Starlink Standard Kit 4X (Gen 3 Wi-Fi 6)",
        category: "hardware_kit" as const,
        publicPriceBdt: stdPublic,
        resellerCostBdt: Math.round(stdPublic * payMultiplier),
        discountPercent: discountPct,
        defaultCustomerSellingPriceBdt: stdPublic,
        description: "Outright Starlink Standard Kit 4X hardware with 15% reseller discount.",
      },
      {
        id: "starlink-mini-kit",
        sku: "SL-MINI-KIT",
        name: "Starlink Mini Kit (Portable Integrated Wi-Fi)",
        category: "hardware_kit" as const,
        publicPriceBdt: miniPublic,
        resellerCostBdt: Math.round(miniPublic * payMultiplier),
        discountPercent: discountPct,
        defaultCustomerSellingPriceBdt: miniPublic,
        description: "Compact portable Starlink Mini Kit with 15% reseller discount.",
      },
      {
        id: "acc-ethernet-adapter",
        sku: "SL-ACC-ETH",
        name: "Starlink Gen 3 Ethernet & PoE Surge Adapter",
        category: "accessory" as const,
        publicPriceBdt: 6500,
        resellerCostBdt: Math.round(6500 * payMultiplier),
        discountPercent: discountPct,
        defaultCustomerSellingPriceBdt: 6500,
        description: "Official Starlink accessory with 15% reseller discount.",
      },
      {
        id: "plan-roam-regional",
        sku: "SL-PLAN-ROAM",
        name: "Starlink Roam Unlimited Monthly Subscription Plan (Fixed Fee)",
        category: "subscription_plan" as const,
        publicPriceBdt: 12000,
        resellerCostBdt: 12000,
        discountPercent: 0,
        defaultCustomerSellingPriceBdt: 12000,
        description: "Fixed subscription plan fee (0% hardware discount).",
      },
    ];
  };

  const getAuthenticatedReseller = (req: express.Request): ResellerAccount | null => {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return null;
    const resellerId = resellerSessions.get(token);
    if (!resellerId) return null;
    return resellerAccounts.find((r) => r.id === resellerId) || null;
  };

  // 1. Submit Online Application (Reseller, Authorized Retailer, or Business Partnership) — ZERO automatic email
  app.post("/api/reseller/applications", rateLimitMutation(20), (req, res) => {
    const body = req.body || {};
    const applicationTypeRaw = String(body.applicationType || "reseller").trim();
    const applicationType: "reseller" | "authorized_retailer" | "business_partnership" =
      applicationTypeRaw === "authorized_retailer" || applicationTypeRaw === "business_partnership"
        ? applicationTypeRaw
        : "reseller";

    const contactName = String(body.contactName || "").trim();
    const businessEmail = String(body.businessEmail || "").trim().toLowerCase();
    const password = String(body.password || "").trim();
    const phone = String(body.phone || "").trim();
    const companyName = String(body.companyName || "").trim();
    const businessAddress = String(body.businessAddress || "").trim();
    const countryCode = normalizeCountryCode(body.countryCode || "BD");
    const salesChannels = String(body.salesChannels || "Retail & B2B").trim();
    const estimatedMonthlyVolume = String(body.estimatedMonthlyVolume || "10+ Kits").trim();

    if (!contactName || !businessEmail || !phone || !companyName || !businessAddress) {
      return res.status(400).json({
        success: false,
        error: "Contact name, business email, phone with country code, company name, and full business address are required.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Please create a portal password of at least 8 characters.",
      });
    }

    const existing = resellerAccounts.find((a) => a.businessEmail === businessEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        code: "RESELLER_ACCOUNT_EXISTS",
        error: "An application already exists for this business email. Please sign in to the partner portal with your password.",
      });
    }

    const refPrefix =
      applicationType === "authorized_retailer"
        ? "DSL-RET"
        : applicationType === "business_partnership"
        ? "DSL-PRT"
        : "DSL-RES";
    const referenceNumber = `${refPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newAccount: ResellerAccount = {
      id: `RES-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referenceNumber,
      applicationType,
      status: "Pending",
      contactName,
      businessEmail,
      password,
      phone,
      companyName,
      businessAddress,
      countryCode,
      salesChannels,
      estimatedMonthlyVolume,
      website: String(body.website || "").trim(),
      logoUrl: String(body.logoUrl || "").trim(),
      businessLocations: String(body.businessLocations || "").trim(),
      productsOfInterest: String(body.productsOfInterest || "").trim(),
      targetMarkets: String(body.targetMarkets || "").trim(),
      productCategories: String(body.productCategories || "").trim(),
      proposalSummary: String(body.proposalSummary || "").trim(),
      branding: {
        companyName,
        logoUrl: String(body.logoUrl || "").trim(),
        businessAddress,
        phone,
        website: String(body.website || "").trim(),
      },
      pendingProfitBdt: 0,
      availableBalanceBdt: 0,
      reservedWithdrawalBdt: 0,
      withdrawnTotalBdt: 0,
      savedCustomPrices: {},
      createdAt: new Date().toISOString(),
    };

    resellerAccounts.unshift(newAccount);
    const token = `RSTOK-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    resellerSessions.set(token, newAccount.id);

    recordAuditLog(
      "reseller_application_submitted",
      businessEmail,
      referenceNumber,
      { applicationType, companyName, countryCode, status: "Pending" },
      extractClientIp(req)
    );

    // Strict Notification Rule: Application submissions generate zero automatic emails.
    return res.json({
      success: true,
      referenceNumber,
      status: newAccount.status,
      applicationType: newAccount.applicationType,
      token,
    });
  });

  // 2. Reseller Sign In
  app.post("/api/reseller/login", rateLimitMutation(25), (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const account = resellerAccounts.find(
      (a) => a.businessEmail === email && a.password === password
    );
    if (!account) {
      return res.status(401).json({
        success: false,
        error: "Invalid business email or password.",
      });
    }
    const token = `RSTOK-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    resellerSessions.set(token, account.id);
    return res.json({
      success: true,
      token,
      referenceNumber: account.referenceNumber,
      status: account.status,
    });
  });

  // 3. ALLOWED EMAIL WORKFLOW #1: Requested Password Reset (Single-Use Expiring Link, Rate-Limited, Identical Message)
  app.post("/api/reseller/password-reset/request", rateLimitMutation(8), async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const identicalResponseMessage =
      "If an account exists for that business email address, a single-use password reset link has been sent.";

    const account = resellerAccounts.find((a) => a.businessEmail === email);
    if (account) {
      const resetToken = `PRST-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      const expiresAtMs = Date.now() + 30 * 60 * 1000; // 30 minutes expiry
      passwordResetTokens.set(resetToken, {
        resellerId: account.id,
        email: account.businessEmail,
        expiresAtMs,
        used: false,
      });

      const resetUrl = `https://devsparksoft.com.bd/retailer/set-password?token=${encodeURIComponent(resetToken)}`;
      try {
        await sendResendEmailSafe({
          to: account.businessEmail,
          subject: "DSLink Reseller Portal — Single-Use Password Reset Link",
          html: buildAdminNotificationHtml({
            badge: "PASSWORD RESET REQUEST",
            heading: "Reset Your DSLink Reseller Portal Password",
            summary:
              "A password reset was requested for your DSLink Reseller account. This link is single-use and expires in 30 minutes.",
            rows: [
              { label: "Company", value: account.companyName },
              { label: "Application Reference", value: account.referenceNumber },
              { label: "Single-Use Reset Link", value: resetUrl, highlight: true },
              { label: "Reset Token", value: resetToken, highlight: true },
            ],
          }),
        });
      } catch (err) {
        console.error("[Password Reset] Resend error:", err);
      }

      recordAuditLog(
        "password_reset_requested",
        account.businessEmail,
        account.referenceNumber,
        { expiresInMinutes: 30 },
        extractClientIp(req)
      );
    }

    // Always return the exact same response for registered and unregistered email addresses
    return res.json({
      success: true,
      message: identicalResponseMessage,
    });
  });

  app.post("/api/reseller/password-reset/confirm", rateLimitMutation(10), (req, res) => {
    const token = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!token || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        error: "Valid reset token and a password of at least 6 characters are required.",
      });
    }

    const tokenRecord = passwordResetTokens.get(token);
    if (!tokenRecord || tokenRecord.used || Date.now() > tokenRecord.expiresAtMs) {
      return res.status(400).json({
        success: false,
        error: "This password reset link is invalid, expired, or has already been used.",
      });
    }

    const account = resellerAccounts.find((a) => a.id === tokenRecord.resellerId);
    if (!account) {
      return res.status(400).json({
        success: false,
        error: "Invalid reset token.",
      });
    }

    tokenRecord.used = true;
    account.password = newPassword;

    recordAuditLog(
      "password_reset_completed",
      account.businessEmail,
      account.referenceNumber,
      {},
      extractClientIp(req)
    );

    return res.json({
      success: true,
      message: "Password updated. You can now sign in.",
    });
  });

  // 4. Reseller Portal Dashboard Data (Strictly Scoped to Authenticated Reseller)
  app.get("/api/reseller/dashboard", (req, res) => {
    const reseller = getAuthenticatedReseller(req);
    if (!reseller) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const isApproved = reseller.status === "Approved" && reseller.applicationType === "reseller";
    const catalog = isApproved ? buildResellerCatalog() : [];
    const scopedOrders = resellerOrders.filter((o) => o.resellerId === reseller.id);
    const scopedWithdrawals = resellerWithdrawals.filter((w) => w.resellerId === reseller.id);
    const scopedLedger = resellerLedger.filter((l) => l.resellerId === reseller.id);

    const { password: _omitted, ...safeProfile } = reseller;
    return res.json({
      success: true,
      profile: safeProfile,
      catalog,
      orders: scopedOrders,
      withdrawals: scopedWithdrawals,
      ledger: scopedLedger,
    });
  });

  // 5. Save Default Customer Selling Price per Product
  app.post("/api/reseller/catalog/custom-price", (req, res) => {
    const reseller = getAuthenticatedReseller(req);
    if (!reseller) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }
    if (reseller.status !== "Approved" || reseller.applicationType !== "reseller") {
      return res.status(403).json({
        success: false,
        error: "Reseller pricing is enabled only after admin approval.",
      });
    }

    const productId = String(req.body?.productId || "").trim();
    const customerSellingPriceBdt = Math.round(Number(req.body?.customerSellingPriceBdt) || 0);
    const catalog = buildResellerCatalog();
    const item = catalog.find((c) => c.id === productId);
    if (!item) {
      return res.status(404).json({ success: false, error: "Catalog product not found." });
    }
    if (customerSellingPriceBdt < item.resellerCostBdt) {
      return res.status(400).json({
        success: false,
        error: `Customer selling price cannot be below your reseller cost of BDT ${item.resellerCostBdt}.`,
      });
    }

    reseller.savedCustomPrices[productId] = customerSellingPriceBdt;
    return res.json({
      success: true,
      savedCustomPrices: reseller.savedCustomPrices,
    });
  });

  // 6. Update Reseller Branding Settings
  app.put("/api/reseller/branding", (req, res) => {
    const reseller = getAuthenticatedReseller(req);
    if (!reseller) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }
    const body = req.body || {};
    reseller.branding = {
      companyName: String(body.companyName || reseller.companyName).trim(),
      logoUrl: String(body.logoUrl || "").trim(),
      businessAddress: String(body.businessAddress || reseller.businessAddress).trim(),
      phone: String(body.phone || reseller.phone).trim(),
      website: String(body.website || "").trim(),
    };
    return res.json({
      success: true,
      branding: reseller.branding,
    });
  });

  // 7. ALLOWED EMAIL WORKFLOW #2: Submit New Reseller Customer Order (Server-Calculated Profit + Resend Fulfillment Email)
  app.post("/api/reseller/orders", rateLimitMutation(25), async (req, res) => {
    const reseller = getAuthenticatedReseller(req);
    if (!reseller) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }
    if (reseller.status !== "Approved" || reseller.applicationType !== "reseller") {
      return res.status(403).json({
        success: false,
        error: "Ordering is enabled strictly after your reseller application is Approved.",
      });
    }

    const body = req.body || {};
    const idempotencyKey = String(body.idempotencyKey || "").trim();
    if (idempotencyKey && resellerOrderIdempotency.has(idempotencyKey)) {
      return res.json({
        success: true,
        deduplicated: true,
        order: resellerOrderIdempotency.get(idempotencyKey),
      });
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ success: false, error: "At least one product item is required." });
    }

    const addr = body.shippingAddress || {};
    const requiredAddrFields = [
      "fullName",
      "phone",
      "houseFlat",
      "roadStreet",
      "area",
      "cityDistrict",
      "stateDivision",
      "postalCode",
      "countryCode",
    ];
    for (const field of requiredAddrFields) {
      if (!String(addr[field] || "").trim()) {
        return res.status(400).json({
          success: false,
          error: `Complete 10-field shipping address required: missing ${field}.`,
        });
      }
    }

    const catalog = buildResellerCatalog();
    let totalResellerCostBdt = 0;
    let totalCustomerSellingBdt = 0;
    let totalHardwareProfitBdt = 0;
    const computedItems: any[] = [];

    for (const entry of rawItems) {
      const catItem = catalog.find((c) => c.id === entry.productId);
      if (!catItem) {
        return res.status(400).json({
          success: false,
          error: `Invalid catalog product: ${entry.productId}`,
        });
      }
      const quantity = Math.max(1, Math.min(100, Math.floor(Number(entry.quantity) || 1)));
      // Authoritative server calculation: Reseller pays 85% of public price for hardware/accessories, fixed fee for subscription plan
      const resellerUnitCostBdt = catItem.resellerCostBdt;
      const requestedSelling = Number(entry.customerUnitSellingPriceBdt);
      const customerUnitSellingPriceBdt =
        catItem.category === "subscription_plan"
          ? catItem.publicPriceBdt
          : Number.isFinite(requestedSelling) && requestedSelling >= resellerUnitCostBdt
          ? Math.round(requestedSelling)
          : reseller.savedCustomPrices[catItem.id] ?? catItem.defaultCustomerSellingPriceBdt;

      const lineResellerCostBdt = resellerUnitCostBdt * quantity;
      const lineCustomerTotalBdt = customerUnitSellingPriceBdt * quantity;
      const lineHardwareProfitBdt =
        catItem.category === "subscription_plan"
          ? 0
          : (customerUnitSellingPriceBdt - resellerUnitCostBdt) * quantity;

      totalResellerCostBdt += lineResellerCostBdt;
      totalCustomerSellingBdt += lineCustomerTotalBdt;
      totalHardwareProfitBdt += lineHardwareProfitBdt;

      computedItems.push({
        productId: catItem.id,
        sku: catItem.sku,
        name: catItem.name,
        category: catItem.category,
        quantity,
        publicPriceBdt: catItem.publicPriceBdt,
        resellerUnitCostBdt,
        customerUnitSellingPriceBdt,
        lineResellerCostBdt,
        lineCustomerTotalBdt,
        lineHardwareProfitBdt,
      });
    }

    const paymentMethod: "COD" | "BANGLA_QR_ADVANCE" =
      body.paymentMethod === "BANGLA_QR_ADVANCE" ? "BANGLA_QR_ADVANCE" : "COD";
    const paymentCollector: "dslink" | "reseller" =
      paymentMethod === "BANGLA_QR_ADVANCE" && body.paymentCollector === "reseller"
        ? "reseller"
        : "dslink";

    const orderNumber = `RSL-${Math.floor(100000 + Math.random() * 900000)}`;
    const orderRecord = {
      id: `RO-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      orderNumber,
      resellerId: reseller.id,
      resellerReference: reseller.referenceNumber,
      resellerCompany: reseller.branding.companyName || reseller.companyName,
      createdAt: new Date().toISOString(),
      items: computedItems,
      shippingAddress: {
        fullName: String(addr.fullName).trim(),
        phone: String(addr.phone).trim(),
        houseFlat: String(addr.houseFlat).trim(),
        roadStreet: String(addr.roadStreet).trim(),
        area: String(addr.area).trim(),
        cityDistrict: String(addr.cityDistrict).trim(),
        stateDivision: String(addr.stateDivision).trim(),
        postalCode: String(addr.postalCode).trim(),
        countryCode: normalizeCountryCode(addr.countryCode),
        landmarkNote: String(addr.landmarkNote || "").trim(),
      },
      paymentMethod,
      paymentCollector,
      transactionId: String(body.transactionId || "").trim() || undefined,
      paymentStatus: paymentMethod === "COD" ? "Pending COD" : "Awaiting Payment",
      fulfillmentStatus: "Pending",
      totalResellerCostBdt,
      totalCustomerSellingBdt,
      totalHardwareProfitBdt,
      codAmountToCollectBdt: paymentMethod === "COD" ? totalCustomerSellingBdt : 0,
      profitStatus:
        paymentCollector === "reseller" ? "Settled Directly by Reseller" : "Pending",
      profitReleasedToBalance: false,
      currencyCode: String(body.currencyCode || "BDT"),
      exchangeRateUsed: Number(body.exchangeRateUsed) || 1,
      // Immutable snapshot of reseller branding at order time
      brandingSnapshot: { ...reseller.branding },
      carrierName:
        normalizeCountryCode(addr.countryCode) === "BD"
          ? "Steadfast / Pathao Courier"
          : "DHL Express / FedEx",
    };

    // STEP 1: Save the order FIRST before sending the fulfillment email
    resellerOrders.unshift(orderRecord);
    if (idempotencyKey) {
      resellerOrderIdempotency.set(idempotencyKey, orderRecord);
    }

    if (paymentCollector === "dslink" && totalHardwareProfitBdt > 0) {
      reseller.pendingProfitBdt += totalHardwareProfitBdt;
      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "PROFIT_PENDING",
        amountBdt: totalHardwareProfitBdt,
        orderNumber,
        note: `Pending hardware profit recorded for order ${orderNumber} (releases after Delivery + Payment confirmation).`,
        createdAt: new Date().toISOString(),
      });
    } else if (paymentCollector === "reseller") {
      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "DIRECT_SETTLEMENT",
        amountBdt: totalHardwareProfitBdt,
        orderNumber,
        note: `Reseller collected customer payment directly and retained BDT ${totalHardwareProfitBdt} margin; recorded without crediting available balance again.`,
        createdAt: new Date().toISOString(),
      });
    }

    // STEP 2: Send ALLOWED EMAIL WORKFLOW #2 to DSLink fulfillment inbox via Resend API
    const fulfillmentInbox =
      process.env.FULFILLMENT_EMAIL || ADMIN_NOTIFICATION_EMAIL;
    const adminOrderLink = createAdminMagicLoginUrl(
      `/hugli/retailer-orders?order=${encodeURIComponent(orderNumber)}`,
      { email: fulfillmentInbox, purpose: "order_alert" }
    );
    const fullFormattedAddress = `${orderRecord.shippingAddress.houseFlat}, ${orderRecord.shippingAddress.roadStreet}, ${orderRecord.shippingAddress.area}, ${orderRecord.shippingAddress.cityDistrict}, ${orderRecord.shippingAddress.stateDivision} ${orderRecord.shippingAddress.postalCode}, ${orderRecord.shippingAddress.countryCode}`;

    try {
      await sendResendEmailSafe({
        to: fulfillmentInbox,
        subject: `[NEW RESELLER ORDER ${orderNumber}] ${orderRecord.resellerCompany} — Ship to ${orderRecord.shippingAddress.fullName}`,
        html: buildAdminNotificationHtml({
          badge: "RESELLER FULFILLMENT DISPATCH",
          heading: `New Reseller Order ${orderNumber}`,
          summary:
            "Order saved in DSLink Reseller Portal. Click the authenticated link below to open the order and print the shipping label.",
          rows: [
            { label: "Order Number", value: orderNumber, highlight: true },
            { label: "Reseller Company", value: `${orderRecord.resellerCompany} (${reseller.referenceNumber})`, highlight: true },
            {
              label: "Products & Quantities",
              value: computedItems.map((i) => `${i.name} (${i.sku}) × ${i.quantity}`).join(" | "),
            },
            { label: "Customer Name", value: orderRecord.shippingAddress.fullName },
            { label: "Customer Phone", value: orderRecord.shippingAddress.phone, highlight: true },
            { label: "Full 10-Field Shipping Address", value: fullFormattedAddress },
            { label: "Delivery Notes / Landmark", value: orderRecord.shippingAddress.landmarkNote || "None" },
            { label: "Payment Method & Status", value: `${paymentMethod} (${orderRecord.paymentStatus})` },
            {
              label: "COD Amount to Collect",
              value: `BDT ${orderRecord.codAmountToCollectBdt.toLocaleString()}`,
              highlight: paymentMethod === "COD",
            },
          ],
          adminAuthUrl: adminOrderLink,
          adminAuthButtonLabel: `Open Reseller Order ${orderNumber} (/hugli)`,
        }),
      });
    } catch (emailErr) {
      console.error("[Reseller Order Fulfillment Email] Resend error:", emailErr);
    }

    recordAuditLog(
      "reseller_order_submitted",
      reseller.businessEmail,
      orderNumber,
      {
        totalResellerCostBdt,
        totalCustomerSellingBdt,
        totalHardwareProfitBdt,
        paymentMethod,
        paymentCollector,
      },
      extractClientIp(req)
    );

    return res.json({
      success: true,
      order: orderRecord,
    });
  });

  // 8. Reseller Withdrawals (Reserve Balance During Processing; Restore on Failure; Idempotent)
  app.post("/api/reseller/withdrawals", rateLimitMutation(15), (req, res) => {
    const reseller = getAuthenticatedReseller(req);
    if (!reseller) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }
    if (reseller.status !== "Approved" || reseller.applicationType !== "reseller") {
      return res.status(403).json({
        success: false,
        error: "Withdrawals are enabled strictly after reseller approval.",
      });
    }

    const body = req.body || {};
    const idempotencyKey = String(body.idempotencyKey || "").trim();
    if (idempotencyKey && resellerWithdrawalIdempotency.has(idempotencyKey)) {
      return res.json({
        success: true,
        deduplicated: true,
        withdrawal: resellerWithdrawalIdempotency.get(idempotencyKey),
      });
    }

    const amountBdt = Math.round(Number(body.amountBdt) || 0);
    if (amountBdt <= 0) {
      return res.status(400).json({ success: false, error: "Invalid withdrawal amount." });
    }
    if (amountBdt > reseller.availableBalanceBdt) {
      return res.status(400).json({
        success: false,
        error: `Requested withdrawal (BDT ${amountBdt}) exceeds your available balance (BDT ${reseller.availableBalanceBdt}).`,
      });
    }

    const validMethods = ["bKash", "Nagad", "Rocket", "Bank Payout via NPSB"];
    const method = validMethods.includes(body.method) ? body.method : "bKash";
    const accountDetails = body.accountDetails || {};
    if (!String(accountDetails.accountName || "").trim() || !String(accountDetails.accountNumber || "").trim()) {
      return res.status(400).json({
        success: false,
        error: "Account holder name and account/wallet number are required.",
      });
    }

    // Reserve balance immediately
    reseller.availableBalanceBdt -= amountBdt;
    reseller.reservedWithdrawalBdt += amountBdt;

    const reference = `WDR-${Math.floor(100000 + Math.random() * 900000)}`;
    const withdrawal = {
      id: `WD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reference,
      resellerId: reseller.id,
      resellerCompany: reseller.companyName,
      amountBdt,
      method,
      accountDetails: {
        accountName: String(accountDetails.accountName).trim(),
        accountNumber: String(accountDetails.accountNumber).trim(),
        bankName: accountDetails.bankName ? String(accountDetails.bankName).trim() : undefined,
        branchName: accountDetails.branchName ? String(accountDetails.branchName).trim() : undefined,
        routingNumber: accountDetails.routingNumber ? String(accountDetails.routingNumber).trim() : undefined,
      },
      status: "Processing" as const,
      processedCallbacks: [] as string[],
      createdAt: new Date().toISOString(),
    };

    resellerWithdrawals.unshift(withdrawal);
    if (idempotencyKey) {
      resellerWithdrawalIdempotency.set(idempotencyKey, withdrawal);
    }

    resellerLedger.unshift({
      id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      resellerId: reseller.id,
      type: "WITHDRAWAL_RESERVED",
      amountBdt,
      withdrawalRef: reference,
      note: `Reserved BDT ${amountBdt} for ${method} payout (${withdrawal.accountDetails.accountNumber}).`,
      createdAt: new Date().toISOString(),
    });

    // Strict Notification Rule: Withdrawal requests generate zero automatic emails.
    return res.json({
      success: true,
      withdrawal,
      availableBalanceBdt: reseller.availableBalanceBdt,
      reservedWithdrawalBdt: reseller.reservedWithdrawalBdt,
    });
  });

  // 9. Admin Reseller Overview & Management Endpoints (RBAC Protected)
  app.get("/api/admin/reseller/overview", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const safeAccounts = resellerAccounts.map(({ password: _p, ...rest }) => rest);
    return res.json({
      success: true,
      applications: safeAccounts,
      resellerOrders,
      withdrawals: resellerWithdrawals,
      ledger: resellerLedger.slice(0, 200),
      settings: resellerProgramSettings,
    });
  });

  app.put("/api/admin/reseller/settings", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const pct = Number(req.body?.hardwareDiscountPercent);
    if (Number.isFinite(pct) && pct >= 1 && pct <= 50) {
      resellerProgramSettings.hardwareDiscountPercent = Math.round(pct);
    }
    return res.json({
      success: true,
      settings: resellerProgramSettings,
    });
  });

  app.put("/api/admin/reseller/applications/:id/status", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const account = resellerAccounts.find((a) => a.id === req.params.id || a.referenceNumber === req.params.id);
    if (!account) {
      return res.status(404).json({ success: false, error: "Application not found." });
    }
    const validStatuses = ["Pending", "Approved", "Rejected", "Suspended", "Under Review", "Responded"];
    const nextStatus = String(req.body?.status || "").trim();
    if (!validStatuses.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: "Invalid application status." });
    }
    account.status = nextStatus as any;

    recordAuditLog(
      "reseller_application_status_updated",
      String(req.headers["x-admin-email"] || "admin"),
      account.referenceNumber,
      { status: nextStatus },
      extractClientIp(req)
    );

    const { password: _p, ...safeAccount } = account;
    return res.json({
      success: true,
      application: safeAccount,
    });
  });

  // Update Reseller Order Payment / Fulfillment Status & Release Profit Strictly When BOTH Delivered AND Verified / Paid
  app.put("/api/admin/reseller/orders/:id/status", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const ord = resellerOrders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
    if (!ord) {
      return res.status(404).json({ success: false, error: "Reseller order not found." });
    }
    const reseller = resellerAccounts.find((a) => a.id === ord.resellerId);
    if (!reseller) {
      return res.status(404).json({ success: false, error: "Associated reseller account not found." });
    }

    const { paymentStatus, fulfillmentStatus, trackingNumber, carrierName } = req.body || {};
    if (paymentStatus) ord.paymentStatus = String(paymentStatus);
    if (fulfillmentStatus) ord.fulfillmentStatus = String(fulfillmentStatus);
    if (trackingNumber !== undefined) ord.trackingNumber = String(trackingNumber);
    if (carrierName !== undefined) ord.carrierName = String(carrierName);

    // Profit Release Rule: Release reseller profit ONLY after BOTH delivery ('Delivered') and payment ('Verified / Paid') are confirmed
    const bothConfirmed =
      ord.fulfillmentStatus === "Delivered" && ord.paymentStatus === "Verified / Paid";

    if (
      bothConfirmed &&
      !ord.profitReleasedToBalance &&
      ord.paymentCollector === "dslink" &&
      ord.totalHardwareProfitBdt > 0
    ) {
      ord.profitReleasedToBalance = true;
      ord.profitStatus = "Released";
      reseller.pendingProfitBdt = Math.max(0, reseller.pendingProfitBdt - ord.totalHardwareProfitBdt);
      reseller.availableBalanceBdt += ord.totalHardwareProfitBdt;

      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "PROFIT_RELEASED",
        amountBdt: ord.totalHardwareProfitBdt,
        orderNumber: ord.orderNumber,
        note: `Delivery & Payment confirmed for ${ord.orderNumber}. Released BDT ${ord.totalHardwareProfitBdt} hardware profit to Available Balance.`,
        createdAt: new Date().toISOString(),
      });
    }

    // Handle Return / Refund Adjustments
    if (
      (ord.fulfillmentStatus === "Returned" ||
        ord.fulfillmentStatus === "Cancelled" ||
        ord.paymentStatus === "Refunded") &&
      ord.profitStatus !== "Reversed" &&
      ord.paymentCollector === "dslink" &&
      ord.totalHardwareProfitBdt > 0
    ) {
      if (ord.profitReleasedToBalance) {
        ord.profitReleasedToBalance = false;
        reseller.availableBalanceBdt = Math.max(
          0,
          reseller.availableBalanceBdt - ord.totalHardwareProfitBdt
        );
      } else {
        reseller.pendingProfitBdt = Math.max(
          0,
          reseller.pendingProfitBdt - ord.totalHardwareProfitBdt
        );
      }
      ord.profitStatus = "Reversed";
      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "RETURN_ADJUSTMENT",
        amountBdt: -ord.totalHardwareProfitBdt,
        orderNumber: ord.orderNumber,
        note: `Order ${ord.orderNumber} marked ${ord.fulfillmentStatus} / ${ord.paymentStatus}; reversed BDT ${ord.totalHardwareProfitBdt} profit.`,
        createdAt: new Date().toISOString(),
      });
    }

    return res.json({
      success: true,
      order: ord,
      resellerBalances: {
        pendingProfitBdt: reseller.pendingProfitBdt,
        availableBalanceBdt: reseller.availableBalanceBdt,
      },
    });
  });

  // Update Reseller Withdrawal Status (Idempotent; Restores Balance on Failure/Rejection)
  app.put("/api/admin/reseller/withdrawals/:id/status", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    const withdrawal = resellerWithdrawals.find(
      (w) => w.id === req.params.id || w.reference === req.params.id
    );
    if (!withdrawal) {
      return res.status(404).json({ success: false, error: "Withdrawal not found." });
    }
    const reseller = resellerAccounts.find((a) => a.id === withdrawal.resellerId);
    if (!reseller) {
      return res.status(404).json({ success: false, error: "Reseller not found." });
    }

    const nextStatus = String(req.body?.status || "").trim();
    const callbackKey = String(req.body?.callbackIdempotencyKey || `${withdrawal.id}-${nextStatus}`);

    // Prevent duplicate balance changes on retries or callbacks
    if (withdrawal.processedCallbacks.includes(callbackKey)) {
      return res.json({
        success: true,
        deduplicated: true,
        withdrawal,
        resellerBalances: {
          availableBalanceBdt: reseller.availableBalanceBdt,
          reservedWithdrawalBdt: reseller.reservedWithdrawalBdt,
          withdrawnTotalBdt: reseller.withdrawnTotalBdt,
        },
      });
    }

    if (withdrawal.status === "Completed" || withdrawal.status === "Failed" || withdrawal.status === "Rejected") {
      return res.json({
        success: true,
        alreadyFinalized: true,
        withdrawal,
      });
    }

    withdrawal.processedCallbacks.push(callbackKey);
    if (req.body?.adminNote) {
      withdrawal.adminNote = String(req.body.adminNote);
    }

    if (nextStatus === "Completed") {
      withdrawal.status = "Completed";
      withdrawal.processedAt = new Date().toISOString();
      reseller.reservedWithdrawalBdt = Math.max(
        0,
        reseller.reservedWithdrawalBdt - withdrawal.amountBdt
      );
      reseller.withdrawnTotalBdt += withdrawal.amountBdt;

      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "WITHDRAWAL_COMPLETED",
        amountBdt: withdrawal.amountBdt,
        withdrawalRef: withdrawal.reference,
        note: `Payout ${withdrawal.reference} via ${withdrawal.method} completed.`,
        createdAt: new Date().toISOString(),
      });
    } else if (nextStatus === "Failed" || nextStatus === "Rejected") {
      withdrawal.status = nextStatus;
      withdrawal.processedAt = new Date().toISOString();
      // Restore reserved balance back to available balance
      reseller.reservedWithdrawalBdt = Math.max(
        0,
        reseller.reservedWithdrawalBdt - withdrawal.amountBdt
      );
      reseller.availableBalanceBdt += withdrawal.amountBdt;

      resellerLedger.unshift({
        id: `LDG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        resellerId: reseller.id,
        type: "WITHDRAWAL_RESTORED",
        amountBdt: withdrawal.amountBdt,
        withdrawalRef: withdrawal.reference,
        note: `Payout ${withdrawal.reference} marked ${nextStatus}; restored BDT ${withdrawal.amountBdt} to Available Balance.`,
        createdAt: new Date().toISOString(),
      });
    } else if (nextStatus === "Processing") {
      withdrawal.status = "Processing";
    }

    return res.json({
      success: true,
      withdrawal,
      resellerBalances: {
        availableBalanceBdt: reseller.availableBalanceBdt,
        reservedWithdrawalBdt: reseller.reservedWithdrawalBdt,
        withdrawnTotalBdt: reseller.withdrawnTotalBdt,
      },
    });
  });

  // Gemini TTS Endpoint for the Approved DSLINK Bengali Voiceover
  app.post("/api/tts/dslink-ad", async (req, res) => {
    try {
      const voiceName = req.body?.voiceName || "Kore";

      if (cachedVoiceoverBase64 && !req.body?.forceRefresh) {
        return res.json({
          success: true,
          audioBase64: cachedVoiceoverBase64,
          mimeType: "audio/wav",
          script: APPROVED_VOICEOVER_SCRIPT,
          cached: true,
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          success: false,
          error: "GEMINI_API_KEY is not configured on the server.",
          script: APPROVED_VOICEOVER_SCRIPT,
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        apiVersion: "v1beta",
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: APPROVED_VOICEOVER_SCRIPT,
                speechMetadata: {
                  style:
                    "Clear, articulate, warm, trustworthy Bengali commercial announcer. Pronounce 'একচল্লিশ হাজার পাঁচশ টাকায়' clearly and accurately at a natural broadcast pace.",
                },
              } as any,
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(500).json({
          success: false,
          error: "No audio payload returned from Gemini TTS model.",
          script: APPROVED_VOICEOVER_SCRIPT,
        });
      }

      cachedVoiceoverBase64 = base64Audio;

      return res.json({
        success: true,
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        script: APPROVED_VOICEOVER_SCRIPT,
        cached: false,
      });
    } catch (error: any) {
      console.error("Gemini TTS error:", error?.message || error);
      return res.status(500).json({
        success: false,
        error: error?.message || "Failed to generate TTS audio",
        script: APPROVED_VOICEOVER_SCRIPT,
      });
    }
  });

  // ============================================================================
  // SUBSCRIBER BILLING SYSTEM — PUBLIC & ADMIN ENDPOINTS + ASIA/DHAKA SCHEDULER
  // ============================================================================
  const getRequestOrigin = (req: express.Request): string => {
    const envUrl = String(process.env.PUBLIC_APP_URL || process.env.APP_URL || "").trim();
    if (envUrl) return envUrl.replace(/\/+$/, "");
    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
      .split(",")[0]
      .trim();
    const host = String(
      req.headers["x-forwarded-host"] || req.headers.host || "devsparksoft.com.bd"
    )
      .split(",")[0]
      .trim();
    return `${proto}://${host}`;
  };

  const getAdminEmailFromReq = (req: express.Request): string =>
    String(
      req.headers["x-admin-email"] ||
        req.body?.adminEmail ||
        req.query?.adminEmail ||
        "sales@devsparksoft.com.bd"
    )
      .trim()
      .toLowerCase();

  // Public Billing Policy endpoint
  app.get("/api/billing/public-policy", (_req, res) => {
    return res.json({
      success: true,
      brand: "DevSpark Link",
      legalBusinessName: "DEV SPARK SOFT LIMITED",
      defaultCurrency: "BDT",
      billingTimezone: "Asia/Dhaka",
      supportEmail: SUBSCRIBER_BILLING_REPLY_TO,
      paragraphsEn: PUBLIC_BILLING_POLICY_PARAGRAPHS_EN,
      paragraphsBn: PUBLIC_BILLING_POLICY_PARAGRAPHS_BN,
      tenPercentConfig: subscriberBillingStore.tenPercentConfig,
    });
  });

  // Public / Customer Scoped Subscriber Invoice View (Strictly excludes privateStaffNotes & validates opaque token)
  app.get("/api/billing/invoices/:id/public", (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const idOrNum = String(req.params.id || "").trim();
    const invoice = subscriberBillingStore.invoices.find(
      (i) => i.id === idOrNum || i.invoiceNumber === idOrNum
    );
    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: "Subscriber invoice not found.",
      });
    }

    const isAdmin = isAuthorizedAdminRequest(req);
    const providedToken = String(req.query.token || "").trim();
    if (!isAdmin && invoice.publicAccessToken && providedToken !== invoice.publicAccessToken) {
      return res.status(403).json({
        success: false,
        error: "Valid invoice access token is required to view this invoice.",
      });
    }

    recalculateSubscriberInvoiceAmounts(invoice);
    const sub = subscriberBillingStore.subscribers.find(
      (s) => s.id === invoice.subscriptionId
    );
    if (sub) {
      invoice.priorUnpaidInvoices = computePriorUnpaidInvoicesForSubscription(
        subscriberBillingStore,
        sub,
        invoice.id
      );
    }

    const origin = getRequestOrigin(req);
    if (invoice.remainingBalanceAmount > 0 && invoice.status !== "waived" && invoice.status !== "cancelled") {
      const link = getSubscriberBillingCallbacks(origin).ensureDSLinkPayCheckoutRequest(
        invoice,
        subscriberBillingStore.tenPercentConfig
      );
      invoice.dslinkPayToken = link.token;
      invoice.dslinkPayRequestId = link.requestId;
    }

    const tenRule =
      invoice.topUpTenPercentApplied || invoice.status === "paid"
        ? computeDSLinkPayTenPercentRule({
            currentInvoiceBalance: invoice.remainingBalanceAmount,
            currency: invoice.currency,
            invoiceKind: invoice.invoiceKind,
            config: {
              ...subscriberBillingStore.tenPercentConfig,
              enabled: false,
              mode: "inactive",
            },
          })
        : computeDSLinkPayTenPercentRule(
            invoice.remainingBalanceAmount,
            invoice.invoiceKind,
            subscriberBillingStore.tenPercentConfig,
            invoice.currency
          );

    const dslinkPayUrl =
      invoice.dslinkPayToken &&
      invoice.remainingBalanceAmount > 0 &&
      invoice.status !== "paid" &&
      invoice.status !== "waived" &&
      invoice.status !== "cancelled"
        ? `/pay/${encodeURIComponent(invoice.dslinkPayToken)}`
        : null;

    const showStarlinkButton =
      invoice.invoiceKind === "monthly" &&
      Boolean(invoice.eligibleForStarlinkDirectPay) &&
      invoice.remainingBalanceAmount > 0 &&
      invoice.status !== "paid" &&
      invoice.status !== "waived";

    return res.json({
      success: true,
      invoice: {
        ...invoice,
        dslinkPayUrl,
        starlinkBillingUrl: showStarlinkButton
          ? "https://www.starlink.com/billing"
          : null,
        showStarlinkButton,
        starlinkHelperText:
          "Pay directly in your Starlink account. If you already paid, submit your payment confirmation to DevSpark Link for review.",
        billingPolicyUrl: "/billing-policy",
        whatsappSupportUrl: buildTopUpWhatsAppSupportUrl(invoice.invoiceNumber),
        pdfDownloadUrl: `/api/billing/invoices/${encodeURIComponent(invoice.id)}/pdf${
          invoice.publicAccessToken
            ? `?token=${encodeURIComponent(invoice.publicAccessToken)}`
            : ""
        }`,
        tenPercentBreakdown: tenRule,
      },
      tenPercentConfig: subscriberBillingStore.tenPercentConfig,
    });
  });

  // Public / Customer Submit Payment Confirmation ("Submit Payment Confirmation" on Invoice Page)
  app.post(
    "/api/billing/invoices/:id/submit-confirmation",
    rateLimitMutation(20),
    async (req, res) => {
      try {
        const idOrNum = String(req.params.id || "").trim();
        const invoice = subscriberBillingStore.invoices.find(
          (i) => i.id === idOrNum || i.invoiceNumber === idOrNum
        );
        if (!invoice) {
          return res.status(404).json({
            success: false,
            error: "Subscriber invoice not found.",
          });
        }

        const {
          paymentMethod = "starlink_direct",
          transactionReference = "",
          amountReported,
          notes = "",
          evidenceUrl = "",
          submittedByEmail = "",
        } = req.body || {};

        const origin = getRequestOrigin(req);
        const result = await submitSubscriberPaymentConfirmation({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(origin),
          invoiceId: invoice.id,
          paymentMethod,
          transactionReference,
          amountReported:
            Number(amountReported) > 0
              ? Number(amountReported)
              : invoice.remainingBalanceAmount,
          notes,
          evidenceUrl,
          submittedByEmail,
        });

        return res.json({
          success: true,
          message:
            "Payment confirmation submitted. Your invoice is now marked Payment Under Review.",
          invoice: result.invoice,
          confirmation: result.confirmation,
        });
      } catch (err: any) {
        return res.status(400).json({
          success: false,
          error: err?.message || "Failed to submit payment confirmation.",
        });
      }
    }
  );

  // Subscriber Billing A4 PDF Invoice / Receipt Download
  app.get("/api/billing/invoices/:id/pdf", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store, private");
      const idOrNum = String(req.params.id || "").trim();
      const invoice = subscriberBillingStore.invoices.find(
        (i) => i.id === idOrNum || i.invoiceNumber === idOrNum
      );
      if (!invoice) {
        return res.status(404).json({
          success: false,
          error: "Subscriber invoice not found.",
        });
      }

      const isAdmin = isAuthorizedAdminRequest(req);
      const token = String(req.query.token || "").trim();
      const expectedToken = invoice.publicAccessToken || invoice.viewToken;
      if (
        !isAdmin &&
        expectedToken &&
        (!token || token !== expectedToken)
      ) {
        return res.status(403).json({
          success: false,
          error: "Invalid or missing invoice access token.",
        });
      }

      const origin = getRequestOrigin(req);
      const pdfBuffer = await renderSubscriberBillingInvoicePdfBuffer(
        invoice,
        subscriberBillingStore.tenPercentConfig,
        origin
      );

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${invoice.invoiceNumber}.pdf"`
      );
      return res.send(pdfBuffer);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to render subscriber PDF invoice.",
      });
    }
  });

  // =========================================================================
  // TOP UP STARLINK WITH 10% OFF & LOCAL PAYMENTS + 15-MIN CHAT SUPPORT APIs
  // =========================================================================

  const getTopUpPaymentMethodStatuses = (countryCodeRaw: string) => {
    const countryCode = normalizeCountryCode(countryCodeRaw || "BD");
    const isBD = countryCode === "BD";
    const stripeLive = isStripeConfiguredAndEnabled();
    const bankLive = Boolean(
      getNpsbCityBankConfig().available || getBankTransferConfig().directAccountConfigured
    );

    return TOP_UP_PAYMENT_METHOD_IDS.map((id) => {
      const cfg = topUpConfig.paymentMethods[id];
      const isConfigured =
        id === "card"
          ? stripeLive
          : id === "bank_transfer"
          ? bankLive
          : true;
      const countryEligible = isBD
        ? cfg.supportedCountries.includes("BD") || cfg.supportedCountries.includes("*")
        : cfg.supportedCountries.includes("*") || cfg.supportedCountries.includes(countryCode);
      const available = Boolean(cfg.enabled) && isConfigured && countryEligible;

      return {
        ...cfg,
        isConfigured,
        countryEligible,
        available,
        configNote:
          id === "card" && !stripeLive
            ? "Needs Stripe configuration (STRIPE_ENABLED, STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET)"
            : id === "bank_transfer" && !bankLive
            ? "Bank transfer channel disabled in server environment"
            : "Live & configured",
      };
    });
  };

  const convertTopUpBdtToUsd = (bdtAmount: number): number => {
    return convertBdtToUsdServer(bdtAmount, getDSLinkRulesConfig().bdtToUsdRate);
  };

  const calculateServerTopUpQuote = (params: {
    countryCode: string;
    packageId: string;
    packageVariantId?: string;
    billingMode?: "one_time" | "monthly";
  }) => {
    const countryCode = normalizeCountryCode(params.countryCode || "BD");
    const isBD = countryCode === "BD";
    const currency: "BDT" | "USD" = isBD ? "BDT" : "USD";

    const pkg = subscriberBillingStore.packages.find(
      (p) => p.id === params.packageId && p.active
    );
    if (!pkg) {
      return {
        eligible: false,
        error: "Selected Starlink package is not available.",
      };
    }

    // Destination eligibility: Bangladesh supports all active packages; outside BD only roaming & priority packages
    const isBdOnlyPackage =
      pkg.id === "pkg-residential-lite" || pkg.id === "pkg-residential";
    if (!isBD && isBdOnlyPackage) {
      return {
        eligible: false,
        error:
          "Bangladesh Residential plans are only eligible for kits operating in Bangladesh. Please select Roam or Global Priority for international destinations.",
      };
    }

    const activeVariants = (pkg.variants || []).filter((v) => v.active);
    const selectedVariant =
      activeVariants.find((v) => v.id === params.packageVariantId) ||
      activeVariants[0];

    const baseBdt = Number(selectedVariant?.monthlyFee ?? pkg.monthlyFee) || 0;
    const originalAmount =
      currency === "USD" ? convertTopUpBdtToUsd(baseBdt) : Math.round(baseBdt);

    const discountEligible =
      Boolean(topUpConfig.tenPercentOfferEnabled) &&
      Array.isArray(topUpConfig.eligiblePackageIds) &&
      topUpConfig.eligiblePackageIds.includes(pkg.id);

    const discountPercent = discountEligible
      ? Math.max(0, Math.min(50, Number(topUpConfig.tenPercentDiscountRate) || 10))
      : 0;

    const discountAmount = discountEligible
      ? currency === "USD"
        ? roundCurrencyAmount((originalAmount * discountPercent) / 100, "USD")
        : Math.round((originalAmount * discountPercent) / 100)
      : 0;

    const serviceFeeAmount =
      currency === "USD"
        ? roundCurrencyAmount(Number(topUpConfig.serviceFeeUsd) || 0, "USD")
        : Math.round(Number(topUpConfig.serviceFeeBdt) || 0);

    const finalPayableAmount = roundCurrencyAmount(
      Math.max(0, originalAmount - discountAmount + serviceFeeAmount),
      currency
    );

    const methodStatuses = getTopUpPaymentMethodStatuses(countryCode);
    const eligiblePaymentMethods = methodStatuses.filter((m) => m.available);

    return {
      eligible: true,
      countryCode,
      currency,
      packageId: pkg.id,
      packageName: pkg.name,
      packageVariantId: selectedVariant?.id || "",
      packageVariantLabel: selectedVariant?.name || pkg.dataAllowance,
      dataAllowance: selectedVariant?.dataAllowance || pkg.dataAllowance,
      billingMode: params.billingMode === "monthly" ? "monthly" : "one_time",
      discountEligible,
      discountPercent,
      discountReason: discountEligible
        ? "Eligible for DSLink 10% Starlink Top-Up discount"
        : "Standard catalog rate (not included in 10% promotional list)",
      applyTenPercentToFutureMonthly: Boolean(
        discountEligible && topUpConfig.applyTenPercentToFutureMonthly
      ),
      originalAmount,
      discountAmount,
      serviceFeeAmount,
      finalPayableAmount,
      eligiblePaymentMethods,
      noConfiguredPaymentMethods: eligiblePaymentMethods.length === 0,
    };
  };

  // Public Top-Up Catalog, Destination Eligibility, Live Payment Methods & Chat Availability
  app.get("/api/top-up/catalog", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const countryCode = normalizeCountryCode(String(req.query.country || "BD"));
    const isBD = countryCode === "BD";
    const currency: "BDT" | "USD" = isBD ? "BDT" : "USD";

    const eligiblePackages = subscriberBillingStore.packages
      .filter((pkg) => {
        if (!pkg.active) return false;
        if (!isBD && (pkg.id === "pkg-residential-lite" || pkg.id === "pkg-residential")) {
          return false;
        }
        return true;
      })
      .map((pkg) => {
        const discountEligible =
          Boolean(topUpConfig.tenPercentOfferEnabled) &&
          topUpConfig.eligiblePackageIds.includes(pkg.id);
        const discountPercent = discountEligible
          ? Math.max(0, Math.min(50, Number(topUpConfig.tenPercentDiscountRate) || 10))
          : 0;

        const variants = (pkg.variants || [])
          .filter((v) => v.active)
          .map((v) => {
            const orig =
              currency === "USD" ? convertTopUpBdtToUsd(v.monthlyFee) : Math.round(v.monthlyFee);
            const disc = discountEligible
              ? currency === "USD"
                ? roundCurrencyAmount((orig * discountPercent) / 100, "USD")
                : Math.round((orig * discountPercent) / 100)
              : 0;
            const fee =
              currency === "USD"
                ? roundCurrencyAmount(Number(topUpConfig.serviceFeeUsd) || 0, "USD")
                : Math.round(Number(topUpConfig.serviceFeeBdt) || 0);
            return {
              id: v.id,
              name: v.name,
              dataAllowance: v.dataAllowance,
              currency,
              originalAmount: orig,
              discountPercent,
              discountAmount: disc,
              serviceFeeAmount: fee,
              finalPayableAmount: roundCurrencyAmount(Math.max(0, orig - disc + fee), currency),
            };
          });

        const primary = variants[0];
        const origFallback =
          currency === "USD" ? convertTopUpBdtToUsd(pkg.monthlyFee) : Math.round(pkg.monthlyFee);
        const discFallback = discountEligible
          ? currency === "USD"
            ? roundCurrencyAmount((origFallback * discountPercent) / 100, "USD")
            : Math.round((origFallback * discountPercent) / 100)
          : 0;

        return {
          id: pkg.id,
          name: pkg.name,
          code: pkg.code,
          dataAllowance: pkg.dataAllowance,
          tierConfigurable: pkg.tierConfigurable,
          discountEligible,
          discountPercent,
          currency,
          originalAmount: primary?.originalAmount ?? origFallback,
          discountAmount: primary?.discountAmount ?? discFallback,
          serviceFeeAmount:
            primary?.serviceFeeAmount ??
            (currency === "USD"
              ? roundCurrencyAmount(Number(topUpConfig.serviceFeeUsd) || 0, "USD")
              : Math.round(Number(topUpConfig.serviceFeeBdt) || 0)),
          finalPayableAmount:
            primary?.finalPayableAmount ??
            roundCurrencyAmount(Math.max(0, origFallback - discFallback), currency),
          variants,
        };
      });

    const allMethods = getTopUpPaymentMethodStatuses(countryCode);
    const eligiblePaymentMethods = allMethods.filter((m) => m.available);

    return res.json({
      success: true,
      countryCode,
      currency,
      tenPercentOfferEnabled: Boolean(topUpConfig.tenPercentOfferEnabled),
      tenPercentDiscountRate: Number(topUpConfig.tenPercentDiscountRate) || 10,
      applyTenPercentToFutureMonthly: Boolean(topUpConfig.applyTenPercentToFutureMonthly),
      packages: eligiblePackages,
      paymentMethods: eligiblePaymentMethods,
      supportChat: getSupportChatAvailability(topUpConfig.supportChat),
      countries: [
        { code: "BD", name: "Bangladesh", nameBn: "বাংলাদেশ" },
        { code: "US", name: "United States", nameBn: "যুক্তরাষ্ট্র" },
        { code: "GB", name: "United Kingdom", nameBn: "যুক্তরাজ্য" },
        { code: "AE", name: "United Arab Emirates", nameBn: "সংযুক্ত আরব আমিরাত" },
        { code: "SG", name: "Singapore", nameBn: "সিঙ্গাপুর" },
        { code: "MY", name: "Malaysia", nameBn: "মালয়েশিয়া" },
        { code: "AU", name: "Australia", nameBn: "অস্ট্রেলিয়া" },
        { code: "CA", name: "Canada", nameBn: "কানাডা" },
        { code: "DE", name: "Germany", nameBn: "জার্মানি" },
        { code: "MM", name: "Myanmar", nameBn: "মিয়ানমার" },
      ],
    });
  });

  // Server-Side Top-Up Price Breakdown Quote
  app.post("/api/top-up/quote", rateLimitMutation(60), (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const { countryCode = "BD", packageId = "", packageVariantId = "", billingMode = "one_time" } =
      req.body || {};
    const quote = calculateServerTopUpQuote({
      countryCode: String(countryCode),
      packageId: String(packageId),
      packageVariantId: String(packageVariantId || ""),
      billingMode: billingMode === "monthly" ? "monthly" : "one_time",
    });
    if (!quote.eligible) {
      return res.status(400).json({ success: false, ...quote });
    }
    return res.json({ success: true, quote });
  });

  // Create Public Top-Up Starlink Order + Pending Invoice + Email + DSLink Pay Link
  app.post("/api/top-up/orders", rateLimitMutation(20), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body || {};
      // Security safeguard: explicitly reject Starlink credentials/passwords if ever submitted
      if (body.starlinkPassword || body.password || body.starlinkAccountPassword) {
        return res.status(400).json({
          success: false,
          error:
            "Never share your Starlink password. Keep any Starlink sign-in strictly on starlink.com.",
        });
      }

      const customerName = String(body.customerName || "").trim();
      const starlinkAccountEmail = String(body.starlinkAccountEmail || "").trim().toLowerCase();
      const invoiceEmail = String(body.invoiceEmail || "").trim().toLowerCase();
      const whatsappNumber = String(body.whatsappNumber || "").trim();
      const kitOrServiceLineId = String(body.kitOrServiceLineId || "").trim().toUpperCase();
      const kitOrigin: "dslink" | "external" =
        body.kitOrigin === "dslink" ? "dslink" : "external";
      const countryCode = normalizeCountryCode(String(body.countryCode || "BD"));
      const packageId = String(body.packageId || "").trim();
      const packageVariantId = String(body.packageVariantId || "").trim();
      const billingMode: "one_time" | "monthly" =
        body.billingMode === "monthly" ? "monthly" : "one_time";
      const idempotencyKey = String(body.idempotencyKey || "").trim().slice(0, 80);

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (customerName.length < 2 || customerName.length > 120) {
        return res.status(400).json({ success: false, error: "Please enter a valid customer name." });
      }
      if (!emailRegex.test(starlinkAccountEmail)) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid Starlink account email address.",
        });
      }
      if (!emailRegex.test(invoiceEmail)) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid invoice email address.",
        });
      }
      if (whatsappNumber.replace(/[^\d+]/g, "").length < 8) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid WhatsApp number with country code.",
        });
      }
      if (kitOrServiceLineId.length < 4 || kitOrServiceLineId.length > 64) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid Starlink Kit ID or Service Line ID.",
        });
      }

      // Idempotency guard: avoid duplicate invoices/emails on retry
      if (idempotencyKey) {
        const existingInv = subscriberBillingStore.invoices.find(
          (i) => i.idempotencyKey === idempotencyKey
        );
        if (existingInv) {
          const origin = getSubscriberBillingCallbacks().getAppOrigin();
          const viewPath = `/invoice/${encodeURIComponent(existingInv.id)}?token=${encodeURIComponent(
            existingInv.publicAccessToken || ""
          )}`;
          const payPath = existingInv.dslinkPayToken
            ? `/pay/${encodeURIComponent(existingInv.dslinkPayToken)}`
            : null;
          return res.json({
            success: true,
            idempotentReplay: true,
            orderRef: existingInv.invoiceNumber,
            invoiceId: existingInv.id,
            invoiceNumber: existingInv.invoiceNumber,
            status: existingInv.status,
            starlinkTopUpStatus: existingInv.starlinkTopUpStatus || "awaiting_payment",
            currency: existingInv.currency,
            originalAmount: existingInv.subtotalAmount,
            discountAmount: existingInv.discountCreditAmount,
            serviceFeeAmount: existingInv.serviceFeeAmount || 0,
            finalPayableAmount: existingInv.totalAmount,
            viewInvoicePath: viewPath,
            viewInvoiceUrl: `${origin}${viewPath}`,
            dslinkPayPath: payPath,
            dslinkPayUrl: payPath ? `${origin}${payPath}` : null,
            whatsappSupportUrl: buildTopUpWhatsAppSupportUrl(existingInv.invoiceNumber),
          });
        }
      }

      const quote = calculateServerTopUpQuote({
        countryCode,
        packageId,
        packageVariantId,
        billingMode,
      });
      if (!quote.eligible) {
        return res.status(400).json({ success: false, error: quote.error });
      }
      if (quote.noConfiguredPaymentMethods) {
        return res.status(503).json({
          success: false,
          error:
            "No payment method is currently live for the selected destination. Please contact DSLink support in chat.",
        });
      }

      const nowIso = new Date().toISOString();
      const todayDhaka = getDhakaDateParts().dateStr;
      const dhakaParts = getDhakaDateParts();
      const currentCycleYm = `${dhakaParts.year}-${String(dhakaParts.month).padStart(2, "0")}`;

      // Keep separate kits separate under the same customerId
      const existingSameCustomer = subscriberBillingStore.subscribers.find(
        (s) => s.customerEmail.trim().toLowerCase() === invoiceEmail
      );
      const customerId =
        existingSameCustomer?.customerId ||
        `cust_${crypto.randomBytes(5).toString("hex")}`;

      let subscriber = subscriberBillingStore.subscribers.find(
        (s) =>
          s.customerEmail.trim().toLowerCase() === invoiceEmail &&
          String(s.starlinkKitNumber || s.kitNumber || "").trim().toUpperCase() ===
            kitOrServiceLineId
      );

      const defaultCategoryId =
        countryCode === "BD" ? "cat-bd-purchase" : "cat-global-roaming-purchase";
      const catObj =
        subscriberBillingStore.kitCategories.find((c) => c.id === defaultCategoryId) ||
        subscriberBillingStore.kitCategories[0];
      const modelObj = subscriberBillingStore.kitModels[0];

      const qCurrency: "BDT" | "USD" = quote.currency || "BDT";
      const qPackageId = String(quote.packageId || packageId);
      const qPackageName = String(quote.packageName || "Starlink Package");
      const qPackageVariantId = quote.packageVariantId || undefined;
      const qPackageVariantLabel = quote.packageVariantLabel || "";
      const qDataAllowance = String(quote.dataAllowance || "Unlimited");
      const qOriginalAmount = Number(quote.originalAmount || 0);
      const qDiscountAmount = Number(quote.discountAmount || 0);
      const qServiceFeeAmount = Number(quote.serviceFeeAmount || 0);
      const qFinalPayableAmount = Number(quote.finalPayableAmount || 0);

      let activeSubscriber: SubscriberRecord;
      if (!subscriber) {
        activeSubscriber = {
          id: `sub_${crypto.randomBytes(6).toString("hex")}`,
          customerId,
          customerName,
          customerEmail: invoiceEmail,
          customerWhatsapp: whatsappNumber,
          languagePreference: "bilingual",
          kitNumber: kitOrServiceLineId,
          starlinkKitNumber: kitOrServiceLineId,
          kitModelId: modelObj?.id || "model-starlink-mini",
          kitModelName:
            kitOrigin === "external"
              ? "Customer-Owned Starlink Kit (External)"
              : modelObj?.name || "Starlink Kit",
          kitCategoryId: catObj?.id || defaultCategoryId,
          kitCategoryName:
            kitOrigin === "external"
              ? "External / Third-Party Starlink Kit"
              : catObj?.name || "Bangladesh Purchase",
          packageId: qPackageId,
          packageName: qPackageName,
          packageVariantId: qPackageVariantId,
          packageVariantLabel: qPackageVariantLabel,
          dataAllowance: qDataAllowance,
          currency: qCurrency,
          agreedMonthlyFee: qOriginalAmount,
          agreedActivationFee: 0,
          priceConfirmed: true,
          priceConfirmedBy: "top_up_starlink_checkout",
          priceConfirmedAt: nowIso,
          priceOverrideHistory: [],
          serviceStartDate: todayDhaka,
          actualServiceStartDate: todayDhaka,
          firstBillingCycle: currentCycleYm,
          firstEligibleBillingCycle: currentCycleYm,
          isExistingSubscriberNoHistory: kitOrigin === "external",
          prorationPolicy: "none",
          proratedPartialMonthAmount: 0,
          activationCount: 0,
          activationFeeStatus: "waived",
          starlinkAccountEmail,
          kitOrigin,
          countryCode,
          billingMode,
          pendingMonthlyActivation: billingMode === "monthly",
          applyTopUpTenPercentToFutureMonthly: Boolean(
            quote.applyTenPercentToFutureMonthly
          ),
          // Stay Draft until first payment is verified; one-time records never emit recurring monthly invoices
          status: "Draft",
          flaggedForSuspensionReview: false,
          allowPayWithStarlink: true,
          eligibleForStarlinkDirectPay: true,
          openingBalance: 0,
          adjustments: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        subscriberBillingStore.subscribers.unshift(activeSubscriber);
      } else {
        activeSubscriber = subscriber;
        activeSubscriber.customerName = customerName;
        activeSubscriber.customerWhatsapp = whatsappNumber;
        activeSubscriber.starlinkAccountEmail = starlinkAccountEmail;
        activeSubscriber.kitOrigin = kitOrigin;
        activeSubscriber.countryCode = countryCode;
        activeSubscriber.packageId = qPackageId;
        activeSubscriber.packageName = qPackageName;
        activeSubscriber.packageVariantId = qPackageVariantId;
        activeSubscriber.packageVariantLabel = qPackageVariantLabel;
        activeSubscriber.dataAllowance = qDataAllowance;
        activeSubscriber.currency = qCurrency;
        activeSubscriber.agreedMonthlyFee = qOriginalAmount;
        if (billingMode === "monthly") {
          activeSubscriber.billingMode = "monthly";
          if (activeSubscriber.status !== "Active") {
            activeSubscriber.pendingMonthlyActivation = true;
          }
          activeSubscriber.applyTopUpTenPercentToFutureMonthly = Boolean(
            quote.applyTenPercentToFutureMonthly
          );
        }
        activeSubscriber.updatedAt = nowIso;
      }

      const invoiceId = `inv_topup_${crypto.randomBytes(6).toString("hex")}`;
      const dateCompact = todayDhaka.replace(/-/g, "");
      const usedNums = new Set(subscriberBillingStore.invoices.map((i) => i.invoiceNumber));
      let invoiceNumber = `DSL-TOP-${dateCompact}-${crypto.randomInt(100000, 999999)}`;
      while (usedNums.has(invoiceNumber)) {
        invoiceNumber = `DSL-TOP-${dateCompact}-${crypto.randomInt(100000, 999999)}`;
      }
      const publicAccessToken = crypto.randomBytes(16).toString("hex");

      const invoice: SubscriberBillingInvoice = {
        id: invoiceId,
        uniquenessKey: idempotencyKey
          ? `TOPUP:${idempotencyKey}`
          : `TOPUP:${activeSubscriber.id}:${nowIso}:${crypto.randomBytes(3).toString("hex")}`,
        invoiceNumber,
        viewToken: publicAccessToken,
        publicAccessToken,
        invoiceKind: "manual",
        documentTitle: "Monthly Subscription Invoice",
        subscriptionId: activeSubscriber.id,
        customerId: activeSubscriber.customerId,
        customerName,
        customerEmail: invoiceEmail,
        customerWhatsapp: whatsappNumber,
        kitNumber: kitOrServiceLineId,
        starlinkKitNumber: kitOrServiceLineId,
        kitModelName: activeSubscriber.kitModelName,
        kitCategoryName: activeSubscriber.kitCategoryName,
        packageName: qPackageName,
        packageVariantLabel: qPackageVariantLabel,
        dataAllowance: qDataAllowance,
        billingCycle: currentCycleYm,
        billingPeriodLabel:
          billingMode === "monthly"
            ? `${currentCycleYm} (Initial Top-Up + Future Monthly 29th)`
            : `${currentCycleYm} (One-Time Starlink Top-Up)`,
        billingPeriodStart: todayDhaka,
        billingPeriodEnd: getMonthlyCycleDueDateDhaka(dhakaParts.year, dhakaParts.month),
        issueDate: todayDhaka,
        dueDate: todayDhaka,
        currency: qCurrency,
        lineItems: [
          {
            id: "line_topup_pkg",
            label: `Starlink Top-Up — ${qPackageName}`,
            description: `${qPackageName}${
              qPackageVariantLabel ? ` (${qPackageVariantLabel})` : ""
            } · Kit/Service Line: ${kitOrServiceLineId}`,
            quantity: 1,
            unitAmount: qOriginalAmount,
            lineTotal: qOriginalAmount,
            kind: "subscription",
          },
        ],
        subtotalAmount: qOriginalAmount,
        surchargeAmount: 0,
        serviceFeeAmount: qServiceFeeAmount,
        discountCreditAmount: qDiscountAmount,
        appliedCreditAmount: 0,
        totalAmount: qFinalPayableAmount,
        paidAmount: 0,
        remainingBalanceAmount: qFinalPayableAmount,
        tenPercentModeApplied: quote.discountEligible ? "discount" : "inactive",
        topUpTenPercentApplied: Boolean(quote.discountEligible),
        orderCategory: "starlink_topup",
        billingMode,
        kitOrigin,
        starlinkAccountEmail,
        countryCode,
        idempotencyKey: idempotencyKey || undefined,
        starlinkTopUpStatus: "awaiting_payment",
        status: "unpaid",
        eligibleForStarlinkDirectPay: false,
        appliedPayments: [],
        appliedCredits: [],
        paymentConfirmations: [],
        priorUnpaidInvoices: computePriorUnpaidInvoicesForSubscription(
          subscriberBillingStore,
          activeSubscriber,
          invoiceId
        ),
        remindersSent: {},
        createdBy: "public_top_up_starlink",
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const callbacks = getSubscriberBillingCallbacks();
      const payLink = callbacks.ensureDSLinkPayCheckoutRequest(
        invoice,
        subscriberBillingStore.tenPercentConfig
      );
      invoice.dslinkPayToken = payLink.token;
      invoice.dslinkPayRequestId = payLink.requestId;

      subscriberBillingStore.invoices.unshift(invoice);
      persistLocalStore();

      const emailRes = await dispatchSubscriberBillingEmailPair({
        state: subscriberBillingStore,
        callbacks,
        templateKey: "topup_pending_invoice",
        uniquenessPrefix: `TOPUP_PENDING:${invoice.id}`,
        subscriber: activeSubscriber,
        invoice,
        attachInvoicePdf: true,
        extraSummaryRows: [
          { label: "Starlink Account Email", value: starlinkAccountEmail },
          {
            label: "Kit Origin",
            value:
              kitOrigin === "dslink"
                ? "Purchased / Activated via DSLink"
                : "Purchased / Activated Elsewhere",
          },
          {
            label: "Billing Mode",
            value:
              billingMode === "monthly"
                ? "Monthly Recurring (29th Asia/Dhaka — activates after verified payment)"
                : "One-Time Starlink Top-Up",
          },
          { label: "Starlink Top-Up Status", value: "Awaiting Payment" },
        ],
      });

      const canonicalOrigin = callbacks.getAppOrigin();
      const viewInvoicePath = `/invoice/${encodeURIComponent(invoice.id)}?token=${encodeURIComponent(
        publicAccessToken
      )}`;
      const dslinkPayPath = `/pay/${encodeURIComponent(payLink.token)}`;

      return res.status(201).json({
        success: true,
        orderRef: invoice.invoiceNumber,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        subscriberId: activeSubscriber.id,
        customerId: activeSubscriber.customerId,
        status: invoice.status,
        starlinkTopUpStatus: invoice.starlinkTopUpStatus,
        currency: invoice.currency,
        originalAmount: invoice.subtotalAmount,
        discountEligible: quote.discountEligible,
        discountPercent: quote.discountPercent,
        discountAmount: invoice.discountCreditAmount,
        serviceFeeAmount: invoice.serviceFeeAmount || 0,
        finalPayableAmount: invoice.totalAmount,
        viewInvoicePath,
        viewInvoiceUrl: `${canonicalOrigin}${viewInvoicePath}`,
        dslinkPayPath,
        dslinkPayUrl: `${canonicalOrigin}${dslinkPayPath}`,
        whatsappSupportUrl: buildTopUpWhatsAppSupportUrl(invoice.invoiceNumber),
        emailStatus: {
          customerJobId: emailRes.customerJob?.id || null,
          customerStatus: emailRes.customerJob?.status || "skipped",
          internalJobId: emailRes.internalJob?.id || null,
          internalStatus: emailRes.internalJob?.status || "skipped",
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Failed to create Starlink top-up order.",
      });
    }
  });

  // Public 15-Minute Customer Support Chat APIs
  app.get("/api/support-chat/status", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.json({
      success: true,
      supportChat: getSupportChatAvailability(topUpConfig.supportChat),
    });
  });

  app.post("/api/support-chat/messages", rateLimitMutation(25), (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const body = req.body || {};
    const text = String(body.text || "").trim().slice(0, 1200);
    if (!text) {
      return res.status(400).json({ success: false, error: "Please enter a message." });
    }
    const nowIso = new Date().toISOString();
    const existingThreadId = String(body.threadId || "").trim();
    const existingToken = String(body.accessToken || "").trim();

    let thread = existingThreadId
      ? supportChatThreads.find(
          (t) => t.id === existingThreadId && t.accessToken === existingToken
        )
      : undefined;

    if (!thread) {
      const customerName = String(body.customerName || "Customer").trim().slice(0, 100);
      const customerContact = String(body.customerContact || "").trim().slice(0, 120);
      const orderRef = String(body.orderRef || "").trim().slice(0, 64) || undefined;
      const availability = getSupportChatAvailability(topUpConfig.supportChat);
      thread = {
        id: `chat_${crypto.randomBytes(6).toString("hex")}`,
        accessToken: crypto.randomBytes(16).toString("hex"),
        customerName: customerName || "Customer",
        customerContact,
        orderRef,
        pageSource: "/top-up-starlink",
        status: "open",
        messages: [
          {
            id: `cmsg_${crypto.randomBytes(5).toString("hex")}`,
            sender: "system",
            senderName: "DSLink Support",
            text: availability.activeMessageBn,
            createdAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      supportChatThreads.unshift(thread);
    }

    thread.messages.push({
      id: `cmsg_${crypto.randomBytes(5).toString("hex")}`,
      sender: "customer",
      senderName: thread.customerName,
      text,
      createdAt: nowIso,
    });
    thread.status = "open";
    thread.updatedAt = nowIso;
    persistLocalStore();

    return res.status(201).json({
      success: true,
      thread: {
        id: thread.id,
        accessToken: thread.accessToken,
        customerName: thread.customerName,
        orderRef: thread.orderRef,
        status: thread.status,
        messages: thread.messages,
        updatedAt: thread.updatedAt,
      },
      supportChat: getSupportChatAvailability(topUpConfig.supportChat),
    });
  });

  app.get("/api/support-chat/threads/:threadId", (req, res) => {
    res.setHeader("Cache-Control", "no-store, private");
    const threadId = String(req.params.threadId || "").trim();
    const token = String(req.query.token || "").trim();
    const isAdmin = isAuthorizedAdminRequest(req);
    const thread = supportChatThreads.find((t) => t.id === threadId);
    if (!thread) {
      return res.status(404).json({ success: false, error: "Chat thread not found." });
    }
    if (!isAdmin && thread.accessToken !== token) {
      return res.status(403).json({ success: false, error: "Unauthorized chat thread access." });
    }
    return res.json({
      success: true,
      thread: {
        id: thread.id,
        customerName: thread.customerName,
        orderRef: thread.orderRef,
        status: thread.status,
        messages: thread.messages,
        updatedAt: thread.updatedAt,
      },
      supportChat: getSupportChatAvailability(topUpConfig.supportChat),
    });
  });

  // Admin: Top-Up Config, Live Method Diagnostics, Fulfillment Queue & Chat Threads
  app.get("/api/admin/top-up/overview", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Unauthorized admin access." });
    }
    res.setHeader("Cache-Control", "no-store, private");
    const topUpInvoices = subscriberBillingStore.invoices
      .filter((inv) => inv.orderCategory === "starlink_topup")
      .map((inv) => {
        const reqRec = inMemoryPaymentRequests.find(
          (r) => r.subscriberInvoiceId === inv.id || r.token === inv.dslinkPayToken
        );
        return {
          ...inv,
          dslinkPayStatus: reqRec?.status || inv.status,
          submittedMethod: reqRec?.submittedMethod || null,
          submittedTrxId: reqRec?.submittedTrxId || null,
          paymentRequestId: reqRec?.id || inv.dslinkPayRequestId || null,
        };
      });

    return res.json({
      success: true,
      topUpConfig,
      methodDiagnostics: getTopUpPaymentMethodStatuses("BD"),
      internationalMethodDiagnostics: getTopUpPaymentMethodStatuses("US"),
      supportChatStatus: getSupportChatAvailability(topUpConfig.supportChat),
      packages: subscriberBillingStore.packages,
      topUpOrders: topUpInvoices,
      chatThreads: supportChatThreads.slice(0, 100),
    });
  });

  app.put("/api/admin/top-up/config", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Unauthorized admin access." });
    }
    const body = req.body || {};
    const nowIso = new Date().toISOString();

    if (typeof body.tenPercentOfferEnabled === "boolean") {
      topUpConfig.tenPercentOfferEnabled = body.tenPercentOfferEnabled;
    }
    if (typeof body.tenPercentDiscountRate === "number") {
      topUpConfig.tenPercentDiscountRate = Math.max(0, Math.min(50, body.tenPercentDiscountRate));
    }
    if (typeof body.applyTenPercentToFutureMonthly === "boolean") {
      topUpConfig.applyTenPercentToFutureMonthly = body.applyTenPercentToFutureMonthly;
    }
    if (Array.isArray(body.eligiblePackageIds)) {
      topUpConfig.eligiblePackageIds = body.eligiblePackageIds.map((x: any) => String(x));
    }
    if (typeof body.serviceFeeBdt === "number") {
      topUpConfig.serviceFeeBdt = Math.max(0, Math.round(body.serviceFeeBdt));
    }
    if (typeof body.serviceFeeUsd === "number") {
      topUpConfig.serviceFeeUsd = Math.max(0, Number(body.serviceFeeUsd.toFixed(2)));
    }
    if (body.paymentMethods && typeof body.paymentMethods === "object") {
      for (const id of TOP_UP_PAYMENT_METHOD_IDS) {
        const patch = body.paymentMethods[id];
        if (patch && typeof patch === "object") {
          topUpConfig.paymentMethods[id] = {
            ...topUpConfig.paymentMethods[id],
            enabled:
              typeof patch.enabled === "boolean"
                ? patch.enabled
                : topUpConfig.paymentMethods[id].enabled,
            accountDetails:
              typeof patch.accountDetails === "string"
                ? patch.accountDetails.trim().slice(0, 240)
                : topUpConfig.paymentMethods[id].accountDetails,
            instructionsEn:
              typeof patch.instructionsEn === "string"
                ? patch.instructionsEn.trim().slice(0, 500)
                : topUpConfig.paymentMethods[id].instructionsEn,
            instructionsBn:
              typeof patch.instructionsBn === "string"
                ? patch.instructionsBn.trim().slice(0, 500)
                : topUpConfig.paymentMethods[id].instructionsBn,
          };
        }
      }
    }
    if (body.supportChat && typeof body.supportChat === "object") {
      const sc = body.supportChat;
      topUpConfig.supportChat = {
        ...topUpConfig.supportChat,
        enabled: typeof sc.enabled === "boolean" ? sc.enabled : topUpConfig.supportChat.enabled,
        forceAway:
          typeof sc.forceAway === "boolean" ? sc.forceAway : topUpConfig.supportChat.forceAway,
        openHourDhaka:
          typeof sc.openHourDhaka === "number"
            ? Math.max(0, Math.min(23, Math.floor(sc.openHourDhaka)))
            : topUpConfig.supportChat.openHourDhaka,
        closeHourDhaka:
          typeof sc.closeHourDhaka === "number"
            ? Math.max(1, Math.min(24, Math.floor(sc.closeHourDhaka)))
            : topUpConfig.supportChat.closeHourDhaka,
        onlineMessageBn:
          typeof sc.onlineMessageBn === "string" && sc.onlineMessageBn.trim()
            ? sc.onlineMessageBn.trim().slice(0, 400)
            : topUpConfig.supportChat.onlineMessageBn,
        awayMessageBn:
          typeof sc.awayMessageBn === "string" && sc.awayMessageBn.trim()
            ? sc.awayMessageBn.trim().slice(0, 400)
            : topUpConfig.supportChat.awayMessageBn,
        onlineMessageEn:
          typeof sc.onlineMessageEn === "string" && sc.onlineMessageEn.trim()
            ? sc.onlineMessageEn.trim().slice(0, 400)
            : topUpConfig.supportChat.onlineMessageEn,
        awayMessageEn:
          typeof sc.awayMessageEn === "string" && sc.awayMessageEn.trim()
            ? sc.awayMessageEn.trim().slice(0, 400)
            : topUpConfig.supportChat.awayMessageEn,
      };
    }

    topUpConfig.updatedAt = nowIso;
    topUpConfig.updatedBy = String(req.headers["x-admin-email"] || "admin");
    persistLocalStore();

    return res.json({
      success: true,
      topUpConfig,
      methodDiagnostics: getTopUpPaymentMethodStatuses("BD"),
      supportChatStatus: getSupportChatAvailability(topUpConfig.supportChat),
    });
  });

  // Admin: Update Independent Starlink Top-Up Fulfillment Queue Status (queued -> processing -> completed)
  app.post("/api/admin/top-up/fulfillment/:invoiceId", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Unauthorized admin access." });
    }
    const invoiceId = String(req.params.invoiceId || "").trim();
    const invoice = subscriberBillingStore.invoices.find(
      (i) => i.id === invoiceId || i.invoiceNumber === invoiceId
    );
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Top-up invoice not found." });
    }
    const nextStatus = String(req.body?.status || "").trim() as StarlinkTopUpFulfillmentStatus;
    const allowed: StarlinkTopUpFulfillmentStatus[] = [
      "awaiting_payment",
      "queued",
      "processing",
      "completed",
    ];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({ success: false, error: "Invalid fulfillment status." });
    }
    // Enforce independent payment check: cannot process or complete before DSLink payment is verified!
    if (
      (nextStatus === "queued" || nextStatus === "processing" || nextStatus === "completed") &&
      invoice.status !== "paid"
    ) {
      return res.status(409).json({
        success: false,
        error:
          "Cannot queue, process, or complete Starlink top-up fulfillment until DSLink payment is verified/paid.",
      });
    }

    const nowIso = new Date().toISOString();
    invoice.starlinkTopUpStatus = nextStatus;
    if (typeof req.body?.notes === "string") {
      invoice.starlinkFulfillmentNotes = req.body.notes.trim().slice(0, 400);
    }
    if (nextStatus === "completed") {
      invoice.starlinkFulfilledAt = nowIso;
      invoice.starlinkFulfilledBy = String(req.headers["x-admin-email"] || "admin");
    }
    invoice.updatedAt = nowIso;
    persistLocalStore();

    return res.json({
      success: true,
      invoice,
    });
  });

  // Admin: Reply to Customer Support Chat Thread
  app.post("/api/admin/support-chat/threads/:threadId/reply", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(401).json({ success: false, error: "Unauthorized admin access." });
    }
    const threadId = String(req.params.threadId || "").trim();
    const thread = supportChatThreads.find((t) => t.id === threadId);
    if (!thread) {
      return res.status(404).json({ success: false, error: "Chat thread not found." });
    }
    const text = String(req.body?.text || "").trim().slice(0, 1200);
    if (!text) {
      return res.status(400).json({ success: false, error: "Reply message cannot be empty." });
    }
    const nowIso = new Date().toISOString();
    thread.messages.push({
      id: `cmsg_${crypto.randomBytes(5).toString("hex")}`,
      sender: "support",
      text,
      createdAt: nowIso,
    });
    if (req.body?.closeThread === true) {
      thread.status = "resolved";
    }
    thread.updatedAt = nowIso;
    persistLocalStore();

    return res.json({ success: true, thread });
  });

  // Admin Overview: Catalogs, Subscribers, Combined Customer Balances, Invoices, Dashboard Metrics, 10% Config, Email Outbox
  app.get("/api/admin/billing/overview", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        error: "Authorized admin access required.",
      });
    }

    const refDate =
      typeof req.query.referenceDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(req.query.referenceDate)
        ? req.query.referenceDate
        : getDhakaDateParts().dateStr;

    const metrics = computeSubscriberBillingDashboardMetrics(
      subscriberBillingStore,
      refDate
    );

    // Combined customer balance by currency across multiple kits/subscriptions
    const customerBalances: Record<
      string,
      {
        customerId: string;
        customerName: string;
        customerEmail: string;
        customerWhatsapp: string;
        kitsCount: number;
        balancesByCurrency: {
          BDT: {
            activationUnpaid: number;
            monthlyUnpaid: number;
            totalCombinedUnpaid: number;
          };
          USD: {
            activationUnpaid: number;
            monthlyUnpaid: number;
            totalCombinedUnpaid: number;
          };
        };
      }
    > = {};

    for (const sub of subscriberBillingStore.subscribers) {
      if (!customerBalances[sub.customerId]) {
        customerBalances[sub.customerId] = {
          customerId: sub.customerId,
          customerName: sub.customerName,
          customerEmail: sub.customerEmail,
          customerWhatsapp: sub.customerWhatsapp,
          kitsCount: 0,
          balancesByCurrency: {
            BDT: {
              activationUnpaid: 0,
              monthlyUnpaid: 0,
              totalCombinedUnpaid: 0,
            },
            USD: {
              activationUnpaid: 0,
              monthlyUnpaid: 0,
              totalCombinedUnpaid: 0,
            },
          },
        };
      }
      customerBalances[sub.customerId].kitsCount += 1;
    }

    for (const inv of subscriberBillingStore.invoices) {
      if (
        inv.status === "cancelled" ||
        inv.status === "paid" ||
        inv.status === "waived" ||
        inv.remainingBalanceAmount <= 0
      ) {
        continue;
      }
      const entry = customerBalances[inv.customerId];
      if (!entry) continue;
      const bucket = entry.balancesByCurrency[inv.currency] || entry.balancesByCurrency.BDT;
      if (inv.invoiceKind === "activation") {
        bucket.activationUnpaid += inv.remainingBalanceAmount;
      } else {
        bucket.monthlyUnpaid += inv.remainingBalanceAmount;
      }
      bucket.totalCombinedUnpaid += inv.remainingBalanceAmount;
    }

    return res.json({
      success: true,
      metrics,
      kitModels: subscriberBillingStore.kitModels,
      kitCategories: subscriberBillingStore.kitCategories,
      packages: subscriberBillingStore.packages,
      subscribers: subscriberBillingStore.subscribers,
      customerBalances: Object.values(customerBalances),
      invoices: subscriberBillingStore.invoices,
      emailJobs: subscriberBillingStore.emailJobs,
      tenPercentConfig: subscriberBillingStore.tenPercentConfig,
      schedulerLogs: subscriberBillingStore.schedulerLogs,
    });
  });

  // Admin: Create or Update Package Catalog Item
  app.post("/api/admin/billing/catalog/packages", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    const body = req.body || {};
    const name = String(body.name || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, error: "Package name is required." });
    }
    const id =
      String(body.id || "").trim() ||
      `pkg_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();

    const existingIdx = subscriberBillingStore.packages.findIndex((p) => p.id === id);
    const pkgItem: BillingPackageCatalogItem = {
      id,
      name,
      code:
        String(body.code || "").trim() ||
        name.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
      currency: body.currency === "USD" ? "USD" : "BDT",
      monthlyFee: Math.max(0, Number(body.monthlyFee) || 0),
      defaultActivationFee: Math.max(0, Number(body.defaultActivationFee) || 0),
      dataAllowanceLabel: String(body.dataAllowanceLabel || "Standard Data").trim(),
      isTierConfigurable: Boolean(body.isTierConfigurable),
      variants: Array.isArray(body.variants) ? body.variants : [],
      eligibleCategoryIds: Array.isArray(body.eligibleCategoryIds)
        ? body.eligibleCategoryIds
        : subscriberBillingStore.kitCategories.map((c) => c.id),
      active: body.active !== false,
      description: String(body.description || "").trim(),
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      subscriberBillingStore.packages[existingIdx] = pkgItem;
    } else {
      subscriberBillingStore.packages.push(pkgItem);
    }

    // Sync category eligiblePackageIds
    for (const cat of subscriberBillingStore.kitCategories) {
      if (pkgItem.eligibleCategoryIds.includes(cat.id)) {
        if (!cat.eligiblePackageIds.includes(pkgItem.id)) {
          cat.eligiblePackageIds.push(pkgItem.id);
        }
      } else {
        cat.eligiblePackageIds = cat.eligiblePackageIds.filter((pid) => pid !== pkgItem.id);
      }
    }

    persistLocalStore();
    return res.json({
      success: true,
      package: pkgItem,
      packages: subscriberBillingStore.packages,
    });
  });

  // Admin: Create or Update Kit Model
  app.post("/api/admin/billing/catalog/kit-models", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    const body = req.body || {};
    const name = String(body.name || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, error: "Kit model name is required." });
    }
    const id =
      String(body.id || "").trim() ||
      `model_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const modelItem: BillingKitModel = {
      id,
      name,
      code:
        String(body.code || "").trim() ||
        name.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
      active: body.active !== false,
      description: String(body.description || "").trim(),
      createdAt: new Date().toISOString(),
    };
    const idx = subscriberBillingStore.kitModels.findIndex((m) => m.id === id);
    if (idx >= 0) {
      subscriberBillingStore.kitModels[idx] = modelItem;
    } else {
      subscriberBillingStore.kitModels.push(modelItem);
    }
    persistLocalStore();
    return res.json({
      success: true,
      kitModel: modelItem,
      kitModels: subscriberBillingStore.kitModels,
    });
  });

  // Admin: Create or Update Kit Category & Package Eligibility
  app.post("/api/admin/billing/catalog/kit-categories", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    const body = req.body || {};
    const name = String(body.name || "").trim();
    if (!name) {
      return res.status(400).json({ success: false, error: "Kit category name is required." });
    }
    const id =
      String(body.id || "").trim() ||
      `cat_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const eligiblePackageIds: string[] = Array.isArray(body.eligiblePackageIds)
      ? body.eligiblePackageIds
      : subscriberBillingStore.packages.map((p) => p.id);

    const catItem: BillingKitCategory = {
      id,
      name,
      code:
        String(body.code || "").trim() ||
        name.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
      active: body.active !== false,
      eligiblePackageIds,
      defaultStarlinkDirectPayEligible:
        body.defaultStarlinkDirectPayEligible !== false,
      createdAt: new Date().toISOString(),
    };
    const idx = subscriberBillingStore.kitCategories.findIndex((c) => c.id === id);
    if (idx >= 0) {
      subscriberBillingStore.kitCategories[idx] = catItem;
    } else {
      subscriberBillingStore.kitCategories.push(catItem);
    }

    // Sync package eligibleCategoryIds
    for (const pkg of subscriberBillingStore.packages) {
      if (eligiblePackageIds.includes(pkg.id)) {
        if (!pkg.eligibleCategoryIds.includes(catItem.id)) {
          pkg.eligibleCategoryIds.push(catItem.id);
        }
      } else {
        pkg.eligibleCategoryIds = pkg.eligibleCategoryIds.filter((cid) => cid !== catItem.id);
      }
    }

    persistLocalStore();
    return res.json({
      success: true,
      kitCategory: catItem,
      kitCategories: subscriberBillingStore.kitCategories,
    });
  });

  // Admin: Create or Update Subscriber Record
  app.post("/api/admin/billing/subscribers", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const body = req.body || {};
      if (!body.customerName || !body.customerEmail || !body.starlinkKitNumber) {
        return res.status(400).json({
          success: false,
          error:
            "Customer name, email, and Starlink kit number are required.",
        });
      }
      const origin = getRequestOrigin(req);
      const sub = upsertSubscriberRecord({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        payload: body,
        adminEmail: getAdminEmailFromReq(req),
      });
      return res.json({
        success: true,
        subscriber: sub,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to save subscriber.",
      });
    }
  });

  // Admin: Create Invoice with Automatic Customer Creation & Idempotency
  app.post("/api/admin/invoices/create-with-customer", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Admin authorization required." });
    }
    try {
      const body = req.body || {};
      const idempotencyKey = String(body.idempotencyKey || "").trim();
      if (idempotencyKey) {
        const existingInv = subscriberBillingStore.invoices.find((i: any) => i.idempotencyKey === idempotencyKey);
        if (existingInv) {
          return res.json({ success: true, reused: true, invoice: existingInv });
        }
      }

      const normalizeBdPhoneDigits = (raw: unknown): string => {
        const digits = String(raw || "").replace(/[^0-9]/g, "");
        if (digits.startsWith("8801") && digits.length === 13) return digits.slice(2);
        if (digits.startsWith("01") && digits.length === 11) return digits;
        return digits;
      };

      const customerMode = body.customerMode || "new";
      let customerRecord: any = null;

      if (customerMode === "existing" && body.customer?.customerId) {
        customerRecord = subscriberBillingStore.subscribers.find((s: any) => s.customerId === body.customer.customerId);
      }

      if (!customerRecord) {
        const custData = body.customer || {};
        const custName = String(custData.name || custData.customerName || "Valued Customer").trim();
        const custPhone = String(custData.phone || custData.customerWhatsapp || "+8801700000000").trim();
        const custEmail = String(custData.email || custData.customerEmail || "").trim();
        const custAddress = String(custData.address || custData.deliveryAddress || "Dhaka, Bangladesh").trim();
        const custKit = String(custData.kitNumber || custData.starlinkKitNumber || `KIT${Math.floor(10000000 + Math.random() * 90000000)}`).trim();
        const normalizedIncomingPhone = normalizeBdPhoneDigits(custPhone);

        const matched = subscriberBillingStore.subscribers.find((s: any) => {
          const existingPhone = normalizeBdPhoneDigits(s.customerWhatsapp || s.phone);
          const phoneMatch = Boolean(normalizedIncomingPhone && existingPhone && existingPhone === normalizedIncomingPhone);
          const emailMatch = Boolean(
            custEmail &&
              s.customerEmail &&
              s.customerEmail.toLowerCase() === custEmail.toLowerCase()
          );
          return phoneMatch || emailMatch;
        });

        if (matched) {
          customerRecord = matched;
        } else {
          const newCustId = `CUST-${Math.floor(1000 + Math.random() * 9000)}`;
          const effectiveEmail = custEmail || `${newCustId.toLowerCase()}@dslink.local`;
          customerRecord = {
            id: `SUB-${Math.floor(1000 + Math.random() * 9000)}`,
            customerId: newCustId,
            customerName: custName,
            customerEmail: effectiveEmail,
            customerWhatsapp: custPhone,
            kitNumber: custKit,
            starlinkKitNumber: custKit,
            kitModelId: "model-starlink-mini",
            kitModelName: "Starlink Standard 4X / Mini",
            kitCategoryId: "cat-bd-purchase",
            kitCategoryName: "Bangladesh Purchase",
            packageId: "pkg-residential",
            packageName: "Residential",
            dataAllowance: "Unlimited",
            currency: "BDT",
            agreedMonthlyFee: 6000,
            agreedActivationFee: 3000,
            priceConfirmed: true,
            serviceStartDate: new Date().toISOString().slice(0, 10),
            firstBillingCycle: new Date().toISOString().slice(0, 7),
            isExistingSubscriberNoHistory: false,
            prorationPolicy: "none",
            proratedPartialMonthAmount: 0,
            activationCount: 1,
            status: "Active",
            flaggedForSuspensionReview: false,
            allowPayWithStarlink: true,
            openingBalance: 0,
            adjustments: [],
            address: custAddress,
            deliveryAddress: custAddress,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          subscriberBillingStore.subscribers.unshift(customerRecord);
        }
      }

      const invId = `INV-${Math.floor(10000 + Math.random() * 90000)}`;
      const invNumber = allocateNextInvoiceNumber();
      const items = Array.isArray(body.items) && body.items.length > 0 ? body.items : [{ name: "Starlink Kit", quantity: 1, unitPrice: 41500 }];
      const subtotal = items.reduce((sum: number, it: any) => sum + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1), 0);
      const shipping = Number(body.shippingFeeBdt) || 0;
      const discount = Number(body.discountBdt) || 0;
      const total = subtotal + shipping - discount;
      const paid = Number(body.amountPaidBdt) || 0;

      const newInvoice = {
        id: invId,
        uniquenessKey: `ADMIN-INV:${invId}`,
        invoiceNumber: invNumber,
        viewToken: crypto.randomBytes(16).toString("hex"),
        invoiceKind: "manual",
        documentTitle: "Monthly Subscription Invoice" as const,
        subscriptionId: customerRecord.id,
        customerId: customerRecord.customerId,
        customerName: customerRecord.customerName,
        customerEmail: customerRecord.customerEmail,
        customerWhatsapp: customerRecord.customerWhatsapp,
        kitNumber: customerRecord.kitNumber,
        starlinkKitNumber: customerRecord.starlinkKitNumber,
        kitModelName: customerRecord.kitModelName || "Starlink",
        kitCategoryName: customerRecord.kitCategoryName || "Purchase",
        packageName: customerRecord.packageName || "Residential",
        billingCycle: new Date().toISOString().slice(0, 7),
        billingPeriodLabel: "Thermal Admin Invoice",
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        currency: "BDT" as const,
        lineItems: items.map((it: any, idx: number) => ({
          id: `LI-${idx}`,
          description: it.name || "Item",
          quantity: Number(it.quantity) || 1,
          unitAmount: Number(it.unitPrice) || 0,
          lineTotal: (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1),
          kind: "subscription" as const,
        })),
        subtotalAmount: subtotal,
        surchargeAmount: 0,
        discountCreditAmount: discount,
        appliedCreditAmount: 0,
        totalAmount: total,
        paidAmount: paid,
        remainingBalanceAmount: Math.max(0, total - paid),
        status: paid >= total ? "paid" : "unpaid",
        paymentStatus: body.paymentStatus || (paid >= total ? "Paid / Verified" : "Awaiting Payment"),
        address: customerRecord.address || customerRecord.deliveryAddress || "Bangladesh",
        deliveryAddress: customerRecord.address || customerRecord.deliveryAddress || "Bangladesh",
        eligibleForStarlinkDirectPay: true,
        appliedPayments: paid > 0 ? [{ id: `PAY-${Date.now()}`, eventUniquenessKey: `PAY-${Date.now()}`, amount: paid, currency: "BDT", method: "manual_admin", reference: "Admin POS", recordedBy: "Admin", paidAt: new Date().toISOString() }] : [],
        appliedCredits: [],
        paymentConfirmations: [],
        idempotencyKey,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      subscriberBillingStore.invoices.unshift(newInvoice);
      persistLocalStore();

      return res.json({ success: true, invoice: newInvoice, customer: customerRecord });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || "Failed to create invoice." });
    }
  });

  // Admin: Activate Subscriber Subscription (Triggers One-Time Activation Charge once per activation)
  app.post("/api/admin/billing/subscribers/:id/activate", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const subscriptionId = String(req.params.id || "").trim();
      const {
        activationFeeHandling,
        collectedPaymentMethod,
        collectedTransactionRef,
        allowExplicitReactivationCharge = false,
      } = req.body || {};

      const origin = getRequestOrigin(req);
      const result = await activateSubscription({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        subscriptionId,
        activationFeeHandling,
        collectedPaymentMethod,
        collectedTransactionRef,
        allowExplicitReactivationCharge: Boolean(allowExplicitReactivationCharge),
        adminEmail: getAdminEmailFromReq(req),
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to activate subscription.",
      });
    }
  });

  // Admin: Update Subscription Status or Confirm Service Suspension
  app.post("/api/admin/billing/subscribers/:id/status", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const subscriptionId = String(req.params.id || "").trim();
      const { status, reason = "" } = req.body || {};
      const origin = getRequestOrigin(req);
      const adminEmail = getAdminEmailFromReq(req);

      if (status === "Suspended") {
        const suspended = await confirmSubscriptionSuspension({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(origin),
          subscriptionId,
          reason,
          adminEmail,
        });
        return res.json({
          success: true,
          subscriber: suspended,
        });
      }

      const sub = subscriberBillingStore.subscribers.find(
        (s) => s.id === subscriptionId
      );
      if (!sub) {
        return res.status(404).json({
          success: false,
          error: "Subscription not found.",
        });
      }

      if (status === "Active" && sub.status === "Draft") {
        const actRes = await activateSubscription({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(origin),
          subscriptionId,
          adminEmail,
        });
        return res.json({
          success: true,
          subscriber: actRes.subscriber,
          activationInvoice: actRes.activationInvoice,
        });
      }

      sub.status = status;
      if (status === "Active") {
        sub.flaggedForSuspensionReview = false;
      }
      sub.updatedAt = new Date().toISOString();
      persistLocalStore();
      return res.json({
        success: true,
        subscriber: sub,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to update subscription status.",
      });
    }
  });

  // Admin: Issue Monthly Invoice (or Manual Invoice) for a Subscriber
  app.post(
    "/api/admin/billing/subscribers/:id/issue-monthly-invoice",
    async (req, res) => {
      if (!isAuthorizedAdminRequest(req)) {
        return res.status(403).json({ success: false, error: "Unauthorized." });
      }
      try {
        const subscriptionId = String(req.params.id || "").trim();
        const sub = subscriberBillingStore.subscribers.find(
          (s) => s.id === subscriptionId
        );
        if (!sub) {
          return res.status(404).json({
            success: false,
            error: "Subscriber not found.",
          });
        }

        const billingCycle =
          String(req.body?.billingCycle || "").trim() ||
          getDhakaDateParts().dateStr.slice(0, 7);
        const sendEmailNow = req.body?.sendEmailNow !== false;
        const origin = getRequestOrigin(req);
        const callbacks = getSubscriberBillingCallbacks(origin);

        const { invoice, newlyCreated } = issueMonthlyInvoiceForCycle({
          state: subscriberBillingStore,
          callbacks,
          subscriber: sub,
          billingCycle,
        });

        if (sendEmailNow) {
          await dispatchSubscriberBillingEmailPair({
            state: subscriberBillingStore,
            callbacks,
            templateKey: "monthly_invoice_day1",
            uniquenessPrefix: `MANUAL_SEND:${invoice.id}:${Date.now()}`,
            subscriber: sub,
            invoice,
            stage: "day1_issued",
            attachInvoicePdf: true,
          });
          (invoice.remindersSent ??= {}).day1_issued =
            invoice.remindersSent.day1_issued || new Date().toISOString();
          invoice.lastReminderStage = "day1_issued";
          persistLocalStore();
        }

        return res.json({
          success: true,
          invoice,
          newlyCreated,
        });
      } catch (err: any) {
        return res.status(400).json({
          success: false,
          error: err?.message || "Failed to issue monthly invoice.",
        });
      }
    }
  );

  // Admin: Record Partial or Full Verified Payment on Subscriber Invoice
  app.post("/api/admin/billing/invoices/:id/record-payment", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const invoiceId = String(req.params.id || "").trim();
      const {
        amount,
        method = "Manual Verified Payment",
        transactionReference = "",
        notes = "",
        eventUniquenessKey,
        applyTenPercentRule = false,
      } = req.body || {};

      const origin = getRequestOrigin(req);
      const result = await applyPaymentToSubscriberInvoice({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        invoiceId,
        amount: Number(amount),
        method,
        transactionReference,
        recordedBy: getAdminEmailFromReq(req),
        notes,
        eventUniquenessKey,
        applyTenPercentRule: Boolean(applyTenPercentRule),
      });

      return res.json({
        success: true,
        ...result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to record payment.",
      });
    }
  });

  // Admin: Apply Credit or Adjustment to Subscriber Invoice
  app.post("/api/admin/billing/invoices/:id/apply-credit", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const invoiceId = String(req.params.id || "").trim();
      const { amount, reason } = req.body || {};
      const origin = getRequestOrigin(req);
      const updated = applyCreditToSubscriberInvoice({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        invoiceId,
        amount: Number(amount),
        reason: String(reason || ""),
        issuedBy: getAdminEmailFromReq(req),
      });
      return res.json({
        success: true,
        invoice: updated,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to apply credit.",
      });
    }
  });

  // Admin: Approve or Reject Customer Payment Confirmation
  app.post(
    "/api/admin/billing/invoices/:id/review-confirmation",
    async (req, res) => {
      if (!isAuthorizedAdminRequest(req)) {
        return res.status(403).json({ success: false, error: "Unauthorized." });
      }
      try {
        const invoiceId = String(req.params.id || "").trim();
        const {
          confirmationId,
          decision,
          approvedAmount,
          rejectionReason,
        } = req.body || {};

        const origin = getRequestOrigin(req);
        const updated = await reviewSubscriberPaymentConfirmation({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(origin),
          invoiceId,
          confirmationId: String(confirmationId || ""),
          decision: decision === "approved" ? "approved" : "rejected",
          approvedAmount:
            approvedAmount !== undefined ? Number(approvedAmount) : undefined,
          rejectionReason,
          adminEmail: getAdminEmailFromReq(req),
        });

        return res.json({
          success: true,
          invoice: updated,
        });
      } catch (err: any) {
        return res.status(400).json({
          success: false,
          error: err?.message || "Failed to review payment confirmation.",
        });
      }
    }
  );

  // Admin: Send Manual Reminder or Invoice Email
  app.post("/api/admin/billing/invoices/:id/send-reminder", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const invoiceId = String(req.params.id || "").trim();
      const inv = subscriberBillingStore.invoices.find((i) => i.id === invoiceId);
      if (!inv) {
        return res.status(404).json({
          success: false,
          error: "Invoice not found.",
        });
      }
      const sub = subscriberBillingStore.subscribers.find(
        (s) => s.id === inv.subscriptionId
      );
      const stage = req.body?.stage || "day1_issued";
      const templateMap: Record<string, any> = {
        day1_issued: "monthly_invoice_day1",
        day2_overdue: "overdue_reminder_day2",
        day3_suspension_alert: "suspension_alert_day3",
        day4_final_warning: "final_suspension_warning_day4",
        activation_invoice: "activation_invoice",
      };
      const templateKey =
        templateMap[stage] ||
        (inv.invoiceKind === "activation"
          ? "activation_invoice"
          : "monthly_invoice_day1");

      const origin = getRequestOrigin(req);
      const jobs = await dispatchSubscriberBillingEmailPair({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        templateKey,
        uniquenessPrefix: `MANUAL_REMINDER:${inv.id}:${stage}:${Date.now()}`,
        subscriber: sub,
        invoice: inv,
        stage,
        attachInvoicePdf: true,
      });

      return res.json({
        success: true,
        ...jobs,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to send manual reminder.",
      });
    }
  });

  // Admin: Configure DSLink Pay 10% Setting
  app.post("/api/admin/billing/ten-percent-config", (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    const {
      mode = "inactive",
      applyToMonthlyInvoices = true,
      applyToActivationInvoices = false,
    } = req.body || {};

    const validModes = ["inactive", "surcharge", "discount", "partial_10_percent_now"];
    const nextMode = validModes.includes(mode) ? mode : "inactive";

    subscriberBillingStore.tenPercentConfig = {
      mode: nextMode as DSLinkPayTenPercentConfig["mode"],
      applyToMonthlyInvoices: Boolean(applyToMonthlyInvoices),
      applyToActivationInvoices: Boolean(applyToActivationInvoices),
      updatedAt: new Date().toISOString(),
      updatedBy: getAdminEmailFromReq(req),
    };

    // Sync all open subscriber invoice DSLink Pay links so live checkout reflects the new 10% setting
    const origin = getRequestOrigin(req);
    const callbacks = getSubscriberBillingCallbacks(origin);
    for (const inv of subscriberBillingStore.invoices) {
      if (
        inv.remainingBalanceAmount > 0 &&
        inv.status !== "paid" &&
        inv.status !== "waived" &&
        inv.status !== "cancelled"
      ) {
        const link = callbacks.ensureDSLinkPayCheckoutRequest(
          inv,
          subscriberBillingStore.tenPercentConfig
        );
        inv.dslinkPayToken = link.token;
        inv.dslinkPayRequestId = link.requestId;
      }
    }

    persistLocalStore();
    return res.json({
      success: true,
      tenPercentConfig: subscriberBillingStore.tenPercentConfig,
    });
  });

  // Admin: Run / Simulate Monthly Billing & 4-Day Notification Scheduler (Asia/Dhaka)
  app.post("/api/admin/billing/scheduler/run", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const targetDateDhaka =
        typeof req.body?.targetDateDhaka === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(req.body.targetDateDhaka.trim())
          ? req.body.targetDateDhaka.trim()
          : getDhakaDateParts().dateStr;

      const origin = getRequestOrigin(req);
      const runLog = await runSubscriberBillingScheduler({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        targetDateDhaka,
      });

      return res.json({
        success: true,
        runLog,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || "Scheduler execution failed.",
      });
    }
  });

  // Admin: Retry a Single Failed Recipient Email Job (Isolated Per Recipient)
  app.post("/api/admin/billing/email-jobs/:id/retry", async (req, res) => {
    if (!isAuthorizedAdminRequest(req)) {
      return res.status(403).json({ success: false, error: "Unauthorized." });
    }
    try {
      const jobId = String(req.params.id || "").trim();
      const origin = getRequestOrigin(req);
      const job = await retrySubscriberBillingEmailJob({
        state: subscriberBillingStore,
        callbacks: getSubscriberBillingCallbacks(origin),
        jobId,
      });
      return res.json({
        success: true,
        job,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || "Failed to retry email job.",
      });
    }
  });

  // Periodic background scheduler check in Asia/Dhaka timezone (runs every 15 minutes in long-running Node; skipped on Vercel serverless)
  let lastAutoSchedulerDateDhaka = "";
  if (!process.env.VERCEL) {
    const schedulerTimer = setInterval(() => {
      const todayDhaka = getDhakaDateParts().dateStr;
      if (
        subscriberBillingStore.subscribers.some((s) => s.status === "Active") &&
        lastAutoSchedulerDateDhaka !== todayDhaka
      ) {
        lastAutoSchedulerDateDhaka = todayDhaka;
        runSubscriberBillingScheduler({
          state: subscriberBillingStore,
          callbacks: getSubscriberBillingCallbacks(),
          targetDateDhaka: todayDhaka,
        }).catch((err) =>
          console.error("[SubscriberBilling] Auto scheduler error:", err)
        );
      }
    }, 15 * 60 * 1000);
    schedulerTimer.unref?.();
  }

  // Register complete Retailer Onboarding, Portal, Dropshipping, Activation Queue, Commissions & Payout APIs
  registerRetailerSystemRoutes({
    app,
    state: retailerSystemState,
    persistState: persistLocalStore,
    isAdminRequest: isAuthorizedAdminRequest,
    createAdminAuthLink: (nextPath: string) =>
      createAdminMagicLoginUrl(nextPath, {
        email: ADMIN_NOTIFICATION_EMAIL,
        purpose: "order_alert",
      }),
    sendTransactionalEmail: async ({ to, subject, html, text }) => {
      try {
        const result: any = await sendResendEmailSafe({ to, subject, html, text });
        if (result?.error) {
          return { ok: false, error: String(result.error?.message || result.error) };
        }
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || "Email send failed" };
      }
    },
    getLiveCatalogProducts: () => serverPricingCatalog.products,
    onSyncOrderToMainQueue: (retailerOrder) => {
      const mappedOrderId = retailerOrder.orderNumber || retailerOrder.orderRef;
      const matchedRetailer = retailerSystemState.applications.find(
        (r) => r.id === retailerOrder.retailerId
      );
      const totalMinor =
        Number(
          retailerOrder.pricing?.customerTotalMinor ??
            retailerOrder.customerTotalMinor ??
            0
        ) || 0;
      const totalBdt =
        retailerOrder.currency === "BDT"
          ? Math.round(totalMinor / 100)
          : Math.round((totalMinor / 100) * 122);
      const totalMajor = Math.round(totalMinor) / 100;
      const fStatus = retailerOrder.fulfillmentStatus || retailerOrder.orderStatus || "pending";
      const mappedStatus =
        fStatus === "delivered"
          ? "Delivered"
          : fStatus === "shipped"
          ? "Shipped"
          : fStatus === "cancelled" || fStatus === "refunded"
          ? "Cancelled"
          : "Processing";
      const mappedPaymentStatus =
        retailerOrder.paymentStatus === "paid" || (retailerOrder.paymentStatus as string) === "verified"
          ? "Verified Paid"
          : retailerOrder.paymentStatus === "refunded"
          ? "Refunded"
          : String(retailerOrder.paymentMethod || "").toLowerCase().includes("cod")
          ? "COD Pending Delivery"
          : "Pending Verification";
      const existingIdx = inMemoryOrders.findIndex(
        (o) => o.orderId === mappedOrderId || o.retailerOrderId === retailerOrder.id
      );
      const syncedRecord = {
        ...(existingIdx >= 0 ? inMemoryOrders[existingIdx] : {}),
        orderId: mappedOrderId,
        retailerOrderId: retailerOrder.id,
        retailerId: retailerOrder.retailerId,
        retailerReferenceNumber:
          matchedRetailer?.reference || retailerOrder.retailerId,
        retailerBusinessName: retailerOrder.retailerBusinessName,
        retailerEmail: matchedRetailer?.email || "",
        orderSource: "retailer_portal",
        customerName: retailerOrder.customerName,
        fullName: retailerOrder.customerName,
        customerPhone: retailerOrder.customerPhone,
        phone: retailerOrder.customerPhone,
        customerEmail: retailerOrder.customerEmail,
        email: retailerOrder.customerEmail,
        address: retailerOrder.deliveryAddress,
        serviceAddress: retailerOrder.serviceAddress,
        starlinkSetupEmail: retailerOrder.starlinkSetupEmail,
        countryCode: retailerOrder.countryIso2 || retailerOrder.destinationCountryIso2,
        countryName: retailerOrder.countryName,
        productId: retailerOrder.productId,
        productName: retailerOrder.productName,
        kitName: retailerOrder.kitName || retailerOrder.productName,
        packagePlanId: retailerOrder.selectedPlanId,
        packagePlanName: retailerOrder.selectedPlanName,
        orderMode: retailerOrder.orderMode,
        quantity: retailerOrder.quantity,
        currency: retailerOrder.currency,
        totalAmount: totalMajor,
        orderTotalAmount: totalMajor,
        orderTotalBdt: totalBdt,
        paymentMethod: retailerOrder.paymentMethod,
        paymentStatus: mappedPaymentStatus,
        status: mappedStatus,
        fulfillmentStatus: mappedStatus,
        activationStatus: retailerOrder.activationStatus,
        courierName: retailerOrder.courierName,
        trackingNumber: retailerOrder.trackingNumber,
        steadfast: retailerOrder.steadfast,
        commissionRatePercent:
          retailerOrder.pricing?.commissionRatePercent ??
          retailerOrder.commissionRatePercent ??
          10,
        commissionMinor:
          retailerOrder.pricing?.commissionMinor ??
          retailerOrder.commissionMinor ??
          0,
        commissionStatus: retailerOrder.commissionStatus,
        createdAt: retailerOrder.createdAt,
        updatedAt: retailerOrder.updatedAt,
      };
      if (existingIdx >= 0) {
        inMemoryOrders[existingIdx] = syncedRecord;
      } else {
        inMemoryOrders.unshift(syncedRecord);
      }
    },
    onAuditLog: (entry) => {
      recordAuditLog(
        entry.action,
        entry.actor,
        entry.target || "retailer_system",
        entry.details || {}
      );
    },
  });

  // Register DSLink Pay Complete Admin Operations APIs (Merchants, Agents, Customers, Deposits, Withdrawals, Gateways, API Keys, Commissions, Reports, Notifications, RBAC, Activity Logs, Cleanup)
  registerDSLinkPayAdminOpsRoutes({
    app,
    isAuthorizedAdminRequest,
    getAuthorizedAdminEmails: () => AUTHORIZED_ADMIN_EMAILS,
    getOrders: () => inMemoryOrders,
    getPaymentRequests: () => inMemoryPaymentRequests,
    getCheckoutDrafts: () => inMemoryCheckoutDrafts,
    getEmailJobs: () => inMemoryEmailJobs,
    persistMainStore: persistLocalStore,
    mainStoreFilePath: LOCAL_STORE_PATH,
    sendEmail: async ({ to, subject, html, text }) => {
      try {
        const result: any = await sendResendEmailSafe({ to, subject, html, text });
        if (result?.error) {
          return { ok: false, error: String(result.error?.message || result.error) };
        }
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || "Email send failed" };
      }
    },
    extractClientIp,
  });

  // Register Real Production AI Automation, WhatsApp Control Center, Integration Health & Business Analytics APIs
  registerProductionAutomationRoutes({
    app,
    isAuthorizedAdminRequest,
    getOrders: () => inMemoryOrders,
    getPaymentRequests: () => inMemoryPaymentRequests,
    getCatalogProducts: () => Object.values(serverPricingCatalog.products || {}),
  });

  // Register Complete DSLink Business Automation (3 Human Employees, Shifts, Attendance, Tasks & Evidence, Unified WA/FB/Web Inbox using existing free AI + KB, Manual Personal Payments, Company PBX Calling, Customer Satisfaction, AI Supervisor & Owner Dashboard)
  registerBusinessAutomationRoutes({
    app,
    isAuthorizedAdminRequest,
    getKnowledgeBasePublished: () => knowledgeBasePublished,
    getOrders: () => inMemoryOrders,
    addOrder: (order) => {
      inMemoryOrders.unshift(order);
    },
    getPaymentRequests: () => inMemoryPaymentRequests,
    addPaymentRequest: (pr) => {
      inMemoryPaymentRequests.unshift(pr);
    },
    getCatalogProducts: () => Object.values(serverPricingCatalog.products || {}),
    getSupportTickets: () => inMemorySupportTickets,
    addSupportTicket: (ticket) => {
      inMemorySupportTickets.unshift(ticket);
    },
    persistMainStore: persistLocalStore,
    recordAuditLog: (action, actor, target, details) => {
      recordAuditLog(action, actor, target, details || {});
    },
    extractClientIp,
  });

  // Steadfast Courier Booking & Tracking (Bangladesh Local Delivery — Server-Side Env Credentials Only)
  const mapRetailerOrderToSteadfastLike = (
    o: (typeof retailerSystemState.orders)[number]
  ): SteadfastOrderLike => {
    const totalBdt = Math.round((o.pricing?.customerTotalMinor || 0) / 100);
    const isPaid = o.paymentStatus === "paid";
    return {
      id: o.id,
      orderRef: o.orderRef,
      source: "retailer",
      countryIso2: (o.countryIso2 || o.destinationCountryIso2 || "BD").toUpperCase(),
      isRental: o.orderMode === "bd_rental",
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerEmail: o.customerEmail,
      deliveryAddress: o.deliveryAddress,
      productName: o.productName || o.kitName || "Starlink Kit",
      paymentMethod: o.paymentMethod || "",
      paymentStatus: o.paymentStatus || "unpaid",
      fulfillmentStatus: o.fulfillmentStatus || "pending",
      orderTotalBdt: totalBdt,
      paidBdt: isPaid ? totalBdt : 0,
      steadfast: o.steadfast,
    };
  };

  const mapMainOrderToSteadfastLike = (o: any): SteadfastOrderLike => {
    const totalBdt = Math.round(
      Number(o.orderTotalBdt ?? o.orderTotalAmount ?? o.totalAmount ?? 0)
    );
    const paidBdt = Math.round(Number(o.paidAmountBdt ?? o.paidAmount ?? 0));
    const remainingCod =
      typeof o.remainingCodBdt === "number"
        ? o.remainingCodBdt
        : typeof o.codRemainingOnDeliveryAmount === "number"
        ? o.codRemainingOnDeliveryAmount
        : undefined;
    return {
      id: String(o.orderId || o.id || ""),
      orderRef: String(o.orderId || o.orderRef || o.id || ""),
      source: "main",
      countryIso2: String(o.countryCode || o.destinationCountryIso2 || "BD").toUpperCase(),
      isRental: Boolean(
        o.isRentalOrder ||
          o.orderMode === "bd_rental" ||
          String(o.productId || "").toLowerCase().includes("rental")
      ),
      customerName: String(o.customerName || o.fullName || ""),
      customerPhone: String(o.customerPhone || o.phone || ""),
      customerEmail: String(o.customerEmail || o.email || ""),
      deliveryAddress: String(o.address || o.deliveryAddress || ""),
      productName: String(o.productName || o.kitName || "Starlink Kit"),
      paymentMethod: String(o.paymentMethod || ""),
      paymentStatus: String(o.paymentStatus || ""),
      fulfillmentStatus: String(o.fulfillmentStatus || o.status || "pending"),
      orderTotalBdt: totalBdt,
      paidBdt,
      remainingCodBdt: remainingCod,
      steadfast: o.steadfast,
    };
  };

  registerSteadfastCourierRoutes({
    app,
    isAdminRequest: isAuthorizedAdminRequest,
    findOrderById: (orderIdOrRef) => {
      const rOrd = retailerSystemState.orders.find(
        (o) => o.id === orderIdOrRef || o.orderRef === orderIdOrRef || o.orderNumber === orderIdOrRef
      );
      if (rOrd) return mapRetailerOrderToSteadfastLike(rOrd);
      const mOrd = inMemoryOrders.find(
        (o) =>
          o.orderId === orderIdOrRef ||
          o.id === orderIdOrRef ||
          o.retailerOrderId === orderIdOrRef
      );
      if (mOrd) return mapMainOrderToSteadfastLike(mOrd);
      return null;
    },
    findOrderBySteadfastKey: ({ consignmentId, invoice, trackingCode }) => {
      const matches = (sf: any) =>
        Boolean(
          sf &&
            ((consignmentId && sf.consignmentId === consignmentId) ||
              (invoice && sf.merchantInvoice === invoice) ||
              (trackingCode && sf.trackingCode === trackingCode))
        );
      const rOrd = retailerSystemState.orders.find((o) => matches(o.steadfast));
      if (rOrd) return mapRetailerOrderToSteadfastLike(rOrd);
      const mOrd = inMemoryOrders.find((o) => matches(o.steadfast));
      if (mOrd) return mapMainOrderToSteadfastLike(mOrd);
      return null;
    },
    saveOrderShipment: (orderLike, shipment) => {
      const now = new Date().toISOString();
      const mappedFulfillment =
        shipment.milestone === "Delivered"
          ? "delivered"
          : shipment.milestone === "Returned"
          ? "refunded"
          : shipment.milestone === "Picked Up" || shipment.milestone === "In Transit"
          ? "shipped"
          : "packed";

      const rOrd = retailerSystemState.orders.find(
        (o) => o.id === orderLike.id || o.orderRef === orderLike.orderRef
      );
      if (rOrd) {
        rOrd.steadfast = shipment;
        rOrd.courierName = "Steadfast Courier";
        if (shipment.trackingCode) {
          rOrd.trackingNumber = shipment.trackingCode;
        }
        if (rOrd.fulfillmentStatus === "pending" || mappedFulfillment !== "packed") {
          rOrd.fulfillmentStatus = mappedFulfillment;
        }
        rOrd.updatedAt = now;
        persistRetailerSystemState();
      }

      const mOrd = inMemoryOrders.find(
        (o) =>
          o.orderId === orderLike.orderRef ||
          o.orderId === orderLike.id ||
          o.retailerOrderId === orderLike.id
      );
      if (mOrd) {
        mOrd.steadfast = shipment;
        mOrd.courierName = "Steadfast Courier";
        if (shipment.trackingCode) {
          mOrd.trackingNumber = shipment.trackingCode;
        }
        mOrd.fulfillmentStatus = shipment.milestone;
        mOrd.updatedAt = now;
      }
    },
    onAuditLog: (action, target, details) => {
      recordAuditLog(action, "admin", target, details);
    },
  });

  // Register unified DSLink Knowledge Base (/api/knowledge-base, /api/knowledge-base/export.txt, /api/admin/knowledge-base/*), Support Tickets (/api/support/tickets/*, /api/admin/support/tickets/*) & AI Support Agent (/api/ai/chat)
  registerKnowledgeBaseAndAISupportRoutes({
    app,
    serverPricingCatalog,
    isAuthorizedAdminRequest,
    getKnowledgeBasePublished: () => knowledgeBasePublished,
    setKnowledgeBasePublished: (next) => {
      knowledgeBasePublished = next;
    },
    getKnowledgeBaseDraft: () => knowledgeBaseDraft,
    setKnowledgeBaseDraft: (next) => {
      knowledgeBaseDraft = next;
    },
    getSupportTickets: () => inMemorySupportTickets,
    getNextSupportTicketSeq: () => supportTicketSequenceCounter++,
    getInMemoryOrders: () => inMemoryOrders,
    getInMemoryPaymentRequests: () => inMemoryPaymentRequests,
    getInMemoryInvoices: () => inMemoryInvoices,
    getWarrantyRegistrations: () => warrantyRegistrations,
    getWarrantyClaims: () => warrantyClaims,
    getSubscriberBillingStore: () => subscriberBillingStore,
    persistLocalStore,
    recordAuditLog: (action, actor, target, details) => {
      recordAuditLog(action, actor, target, details || {});
    },
  });

  // Register unified AI Operations System (FreeModel Claude client, 7 Role-Scoped Agents, Optional Facebook & WhatsApp Omnichannel, Order Pipeline, Payment Verification, Owner Approvals, Courier Auto-Pickup, and Owner Dashboard APIs)
  try {
    registerAIOperationsSystem({
      app,
      getLiveCatalogProducts: () => serverPricingCatalog.products,
      getInMemoryOrders: () => inMemoryOrders,
      getSupportTickets: () => inMemorySupportTickets,
      isAuthorizedAdminRequest,
    });
  } catch (aiOpsInitErr: any) {
    console.warn(
      "[DSLink Server] Non-fatal AI Operations initialization warning (core website, checkout & AI chat remain operational):",
      aiOpsInitErr?.message || aiOpsInitErr
    );
  }

  // Register DSLink WiFi Billing SaaS APIs (multi-tenant merchants, routers, vouchers, portals, DSLink Pay, super-admin)
  registerWifiBillingRoutes({
    app,
    isAuthorizedAdminRequest,
  });

  // Authoritative JSON 404 handler for any unmatched /api/* route (never falls back to HTML)
  app.all("/api/*", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({
      success: false,
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  const distPath = path.join(process.cwd(), "dist");
  const isVercel = Boolean(process.env.VERCEL);
  const isProduction = process.env.NODE_ENV === "production";

  if (isVercel) {
    // On Vercel serverless (/api/index), Vercel's CDN serves dist/* static files.
    // Never start Vite dev middleware or attempt to bind a TCP port inside a serverless function.
  } else if (isProduction && fs.existsSync(distPath)) {
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders(res, filePath) {
          if (
            filePath.endsWith("sw.js") ||
            filePath.endsWith("manifest.json") ||
            filePath.endsWith("retailer-manifest.json")
          ) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          }
        },
      })
    );
    app.get("*", async (req, res, next) => {
      if (
        req.path.startsWith("/api") ||
        req.path.startsWith("/assets/") ||
        /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(req.path)
      ) {
        return next();
      }
      const domain = getRequestDomain(req);
      const indexPath = path.join(distPath, "index.html");
      if (fs.existsSync(indexPath)) {
        const knownRoute = isKnownSiteRoute(req.path);
        const isNoindex = !knownRoute || isPrivateOrNonIndexablePath(req.path);
        const visitorCountry = resolveVisitorCountryFromRequest(req);
        const rawHtml = fs.readFileSync(indexPath, "utf-8");
        const renderedHtml = buildDomainHtmlDocument(rawHtml, domain, req.path, visitorCountry, {
          isNotFound: !knownRoute,
        });
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "private, no-store, max-age=0");
        res.setHeader("Vary", VARY_GEO_HEADERS);
        if (isNoindex) {
          const lp = req.path.toLowerCase();
          const isStrictAdminPath =
            lp === "/hugli" || lp.startsWith("/hugli/") || lp === "/admin" || lp.startsWith("/admin/");
          res.setHeader(
            "X-Robots-Tag",
            isStrictAdminPath ? "noindex, nofollow, noarchive, nosnippet" : "noindex, nofollow"
          );
          if (isStrictAdminPath) {
            res.setHeader("Referrer-Policy", "no-referrer");
          }
        }
        res.status(knownRoute ? 200 : 404).send(renderedHtml);
      } else {
        next();
      }
    });
  } else {
    // Start Vite middleware initialization dynamically only in local development.
    // Indirect specifier prevents Vercel serverless nft bundler from tracing dev-only Vite dependencies.
    const vitePkgName = "vite";
    const vitePromise = import(/* @vite-ignore */ vitePkgName).then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true, allowedHosts: true, hmr: false, ws: false },
        appType: "custom",
      })
    );
    vitePromise.catch((err) => {
      console.error("[DSLink Server] Vite initialization error:", err?.message || err);
    });

    // HMR and WebSockets are disabled in this runtime environment.
    // Vite-transformed CSS modules still import updateStyle/removeStyle/createHotContext
    // from /@vite/client; serve a lightweight zero-WebSocket shim so CSS loads cleanly
    // without attempting a failing WebSocket connection.
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.status(200).send(`
const sheetsMap = new Map();

export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    if (style.parentNode) style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (!queryToInject || url.includes(queryToInject)) return url;
  return url + (url.includes('?') ? '&' : '?') + queryToInject;
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    // Serve public/ static assets (catalog images, hero WebPs, favicons, manifest) immediately
    // so images never stall behind Vite startup or fall through to the HTML catch-all.
    const publicDirPath = path.join(process.cwd(), "public");
    if (fs.existsSync(publicDirPath)) {
      app.use(express.static(publicDirPath, { index: false }));
    }

    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });

    app.get("*", async (req, res, next) => {
      if (
        req.path.startsWith("/api") ||
        req.path.startsWith("/src/") ||
        req.path.startsWith("/assets/") ||
        req.path.startsWith("/@") ||
        req.path.startsWith("/node_modules/") ||
        /\.(?:js|mjs|cjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(req.path)
      ) {
        return next();
      }
      try {
        const vite = await vitePromise;
        const domain = getRequestDomain(req);
        const knownRoute = isKnownSiteRoute(req.path);
        const isNoindex = !knownRoute || isPrivateOrNonIndexablePath(req.path);
        const visitorCountry = resolveVisitorCountryFromRequest(req);
        const indexPath = path.join(process.cwd(), "index.html");
        const rawTemplate = fs.readFileSync(indexPath, "utf-8");
        const domainHtml = buildDomainHtmlDocument(rawTemplate, domain, req.path, visitorCountry, {
          isNotFound: !knownRoute,
        });
        const transformedHtml = (
          await vite.transformIndexHtml(req.originalUrl, domainHtml)
        ).replace(/<script[^>]*src="\/@vite\/client"[^>]*><\/script>\s*/gi, "");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "private, no-store, max-age=0");
        res.setHeader("Vary", VARY_GEO_HEADERS);
        if (isNoindex) {
          const lp = req.path.toLowerCase();
          const isStrictAdminPath =
            lp === "/hugli" || lp.startsWith("/hugli/") || lp === "/admin" || lp.startsWith("/admin/");
          res.setHeader(
            "X-Robots-Tag",
            isStrictAdminPath ? "noindex, nofollow, noarchive, nosnippet" : "noindex, nofollow"
          );
          if (isStrictAdminPath) {
            res.setHeader("Referrer-Policy", "no-referrer");
          }
        }
        res.status(knownRoute ? 200 : 404).send(transformedHtml);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("[DSLink Server] Unhandled route error:", err?.message || err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: "Internal server error." });
    }
  });

  if (!process.env.VERCEL) {
    const httpServer = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
    attachWifiBillingWebSocket(httpServer);
    httpServer.on("error", (err: any) => {
      console.error("[DSLink Server] HTTP listener error:", err?.message || err);
    });
  }
}

process.on("unhandledRejection", (reason) => {
  console.error("[DSLink Server] Unhandled promise rejection:", reason);
});

export const serverReady = startServer().catch((err) => {
  console.error("[DSLink Server] Fatal startup error:", err);
  if (!process.env.VERCEL) {
    process.exit(1);
  }
});

export default app;
