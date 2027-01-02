import type { Express, Request, Response } from "express";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

export type PayAdminRole = "superadmin" | "finance" | "operations" | "support";

export interface PayMerchantRecord {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  status: "pending" | "approved" | "suspended";
  kycVerified: boolean;
  feePercent: number;
  settlementMethod: string;
  settlementAccount: string;
  webhookUrl: string;
  webhookEnabled: boolean;
  apiKeyPrefix?: string;
  apiKeyHash?: string;
  apiKeyCreatedAt?: string;
  apiKeyActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayAgentRecord {
  id: string;
  agentName: string;
  provider: "bKash" | "Nagad" | "Rocket" | "Upay" | "Bank";
  walletNumber: string;
  accountType: "Agent" | "Merchant" | "Personal";
  dailyLimitBdt: number;
  commissionPercent: number;
  status: "active" | "paused" | "suspended";
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayDepositRecord {
  id: string;
  merchantOrCustomer: string;
  contact: string;
  provider: string;
  reference: string;
  amountBdt: number;
  status: "pending" | "approved" | "rejected";
  fundsConfirmed?: boolean;
  note: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayWithdrawalRecord {
  id: string;
  beneficiaryName: string;
  beneficiaryType: "merchant" | "agent" | "partner";
  provider: string;
  accountNumber: string;
  amountBdt: number;
  feeBdt: number;
  netAmountBdt: number;
  status: "pending" | "processing" | "paid" | "rejected";
  payoutReference?: string;
  note: string;
  processedBy?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayGatewayProviderSetting {
  id: string;
  name: string;
  enabled: boolean;
  displayLabel: string;
  accountNumberDisplay: string;
  feePercent: number;
  instructions: string;
  supportsAutoVerify: boolean;
  envSecretName?: string;
}

export interface PayApiLogRecord {
  id: string;
  at: string;
  merchantId?: string;
  event: string;
  method: string;
  endpoint: string;
  statusCode: number;
  actor: string;
  detail: string;
}

export interface PayNotificationRecord {
  id: string;
  title: string;
  message: string;
  channel: "dashboard" | "email" | "sms";
  severity: "info" | "success" | "warning" | "error";
  recipient?: string;
  read: boolean;
  createdAt: string;
}

export interface PayAdminAccountRecord {
  email: string;
  displayName: string;
  role: PayAdminRole;
  permissions: string[];
  active: boolean;
  isPrimaryOwner: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface PayActivityLogRecord {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  ip: string;
}

export interface PaySystemSettings {
  brandName: string;
  supportEmail: string;
  supportPhone: string;
  timezone: string;
  defaultCurrency: "BDT" | "USD";
  defaultLinkExpiryHours: number;
  requireFundsConfirmation: boolean;
  requireMismatchNote: boolean;
  platformFeePercent: number;
  agentCommissionPercent: number;
  maintenanceMode: boolean;
  updatedAt: string;
}

interface PayOpsStore {
  merchants: PayMerchantRecord[];
  agents: PayAgentRecord[];
  deposits: PayDepositRecord[];
  withdrawals: PayWithdrawalRecord[];
  providers: PayGatewayProviderSetting[];
  apiLogs: PayApiLogRecord[];
  notifications: PayNotificationRecord[];
  adminAccounts: PayAdminAccountRecord[];
  activityLogs: PayActivityLogRecord[];
  systemSettings: PaySystemSettings;
}

const PAY_OPS_STORE_PATH = path.join(os.tmpdir(), "dslink-pay-ops-store.json");

const ROLE_DEFAULT_PERMISSIONS: Record<PayAdminRole, string[]> = {
  superadmin: ["all"],
  finance: ["payments.verify", "deposits.manage", "withdrawals.manage", "reports.export", "commissions.view"],
  operations: ["merchants.manage", "agents.manage", "orders.manage", "customers.view", "reports.export"],
  support: ["payments.view", "customers.view", "notifications.send", "logs.view"],
};

const DEFAULT_PROVIDERS: PayGatewayProviderSetting[] = [
  {
    id: "bkash",
    name: "bKash",
    enabled: true,
    displayLabel: "bKash Merchant / Send Money",
    accountNumberDisplay: "",
    feePercent: 1.5,
    instructions: "Send the exact amount and enter the bKash Transaction ID (TrxID).",
    supportsAutoVerify: false,
    envSecretName: "BKASH_APP_SECRET",
  },
  {
    id: "nagad",
    name: "Nagad",
    enabled: true,
    displayLabel: "Nagad Merchant / Send Money",
    accountNumberDisplay: "",
    feePercent: 1.25,
    instructions: "Send the exact amount and submit your Nagad TrxID for verification.",
    supportsAutoVerify: false,
    envSecretName: "NAGAD_PRIVATE_KEY",
  },
  {
    id: "rocket",
    name: "Rocket",
    enabled: true,
    displayLabel: "DBBL Rocket",
    accountNumberDisplay: "",
    feePercent: 1.5,
    instructions: "Complete Rocket payment and submit your transaction reference number.",
    supportsAutoVerify: false,
    envSecretName: "ROCKET_API_KEY",
  },
  {
    id: "upay",
    name: "Upay",
    enabled: true,
    displayLabel: "Upay Wallet",
    accountNumberDisplay: "",
    feePercent: 1.25,
    instructions: "Pay via Upay wallet and submit the transaction reference.",
    supportsAutoVerify: false,
    envSecretName: "UPAY_API_KEY",
  },
  {
    id: "bangla_qr",
    name: "Bangla QR",
    enabled: true,
    displayLabel: "Bangla QR (Any Bank / MFS App)",
    accountNumberDisplay: "",
    feePercent: 0.75,
    instructions: "Scan Bangla QR from any supported banking or MFS app and submit the reference.",
    supportsAutoVerify: false,
  },
  {
    id: "bank_transfer",
    name: "NPSB / Bank Transfer",
    enabled: true,
    displayLabel: "NPSB / BEFTN / Bank Deposit",
    accountNumberDisplay: "",
    feePercent: 0.0,
    instructions: "Transfer via NPSB or bank deposit and upload your bank reference or slip.",
    supportsAutoVerify: false,
  },
  {
    id: "stripe",
    name: "International Card (Stripe)",
    enabled: true,
    displayLabel: "Visa / Mastercard / Amex (Stripe)",
    accountNumberDisplay: "",
    feePercent: 2.9,
    instructions: "Automated card verification via Stripe Checkout.",
    supportsAutoVerify: true,
    envSecretName: "STRIPE_SECRET_KEY",
  },
];

function createDefaultStore(primaryOwnerEmails: string[]): PayOpsStore {
  const nowIso = new Date().toISOString();
  return {
    merchants: [],
    agents: [],
    deposits: [],
    withdrawals: [],
    providers: DEFAULT_PROVIDERS.map((p) => ({ ...p })),
    apiLogs: [],
    notifications: [],
    adminAccounts: primaryOwnerEmails.map((email, idx) => ({
      email,
      displayName: email.split("@")[0],
      role: "superadmin" as PayAdminRole,
      permissions: ["all"],
      active: true,
      isPrimaryOwner: idx === 0 || email.toLowerCase() === "taksidwalid150@gmail.com",
      addedAt: nowIso,
      updatedAt: nowIso,
    })),
    activityLogs: [],
    systemSettings: {
      brandName: "DSLink Pay",
      supportEmail: "support@devsparksoft.com.bd",
      supportPhone: "+880 1326-370218",
      timezone: "Asia/Dhaka",
      defaultCurrency: "BDT",
      defaultLinkExpiryHours: 72,
      requireFundsConfirmation: true,
      requireMismatchNote: true,
      platformFeePercent: 2.0,
      agentCommissionPercent: 0.5,
      maintenanceMode: false,
      updatedAt: nowIso,
    },
  };
}

function loadStore(primaryOwnerEmails: string[]): PayOpsStore {
  try {
    if (fs.existsSync(PAY_OPS_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(PAY_OPS_STORE_PATH, "utf-8"));
      const base = createDefaultStore(primaryOwnerEmails);
      const mergedAdmins: PayAdminAccountRecord[] = Array.isArray(raw.adminAccounts)
        ? raw.adminAccounts
        : base.adminAccounts;
      for (const email of primaryOwnerEmails) {
        if (!mergedAdmins.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
          mergedAdmins.push({
            email,
            displayName: email.split("@")[0],
            role: "superadmin",
            permissions: ["all"],
            active: true,
            isPrimaryOwner: email.toLowerCase() === "taksidwalid150@gmail.com",
            addedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      return {
        merchants: Array.isArray(raw.merchants) ? raw.merchants : [],
        agents: Array.isArray(raw.agents) ? raw.agents : [],
        deposits: Array.isArray(raw.deposits) ? raw.deposits : [],
        withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals : [],
        providers: Array.isArray(raw.providers) && raw.providers.length > 0 ? raw.providers : base.providers,
        apiLogs: Array.isArray(raw.apiLogs) ? raw.apiLogs : [],
        notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
        adminAccounts: mergedAdmins,
        activityLogs: Array.isArray(raw.activityLogs) ? raw.activityLogs : [],
        systemSettings: { ...base.systemSettings, ...(raw.systemSettings || {}) },
      };
    }
  } catch (err: any) {
    console.error("[PayOpsStore] Load failed, using defaults:", err?.message || err);
  }
  return createDefaultStore(primaryOwnerEmails);
}

function saveStore(store: PayOpsStore): void {
  try {
    const tmp = `${PAY_OPS_STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf-8");
    fs.renameSync(tmp, PAY_OPS_STORE_PATH);
  } catch (err: any) {
    console.error("[PayOpsStore] Persist failed:", err?.message || err);
  }
}

function csvCell(value: unknown): string {
  const s = String(value ?? "");
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function sanitizeHttpUrl(raw: unknown): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
  } catch {
    // ignore invalid URL
  }
  return "";
}

function maskMerchant(m: PayMerchantRecord) {
  const { apiKeyHash, ...safe } = m;
  return {
    ...safe,
    hasApiKey: Boolean(apiKeyHash && m.apiKeyActive !== false),
  };
}

export interface TestCleanupCandidate {
  type: "order" | "payment_request" | "draft";
  id: string;
  label: string;
  reason: string;
  amount?: number;
  status?: string;
  createdAt?: string;
}

const KNOWN_TEST_PHONES = new Set([
  "01711000002",
  "01799253829",
  "01899253829",
  "01999253829",
  "01712345001",
  "01811223344",
  "01740011498",
]);
const KNOWN_TEST_NAME_MARKERS = ["test rental", "test verify", "verify xmas", "demo user", "test order", "dummy customer"];

function detectTestReasonForOrder(o: any): string | null {
  const name = String(o?.customerName || o?.fullName || "").trim().toLowerCase();
  const phone = String(o?.customerPhone || o?.phone || "").replace(/\D+/g, "");
  const email = String(o?.customerEmail || o?.email || "").trim().toLowerCase();
  const idem = String(o?.checkoutIdempotencyKey || "").trim().toUpperCase();
  for (const m of KNOWN_TEST_NAME_MARKERS) {
    if (name.includes(m)) return `Matched test label "${m}"`;
  }
  if (email.endsWith("@example.com") || email.endsWith("@test.com")) return "Test domain email";
  if (idem.startsWith("VERIFY-")) return "Verification test idempotency key";
  if (phone && KNOWN_TEST_PHONES.has(phone)) return `Known test phone (${phone})`;
  return null;
}

export interface RegisterDSLinkPayAdminOpsDeps {
  app: Express;
  isAuthorizedAdminRequest: (req: Request) => boolean;
  getAuthorizedAdminEmails: () => Set<string>;
  getOrders: () => any[];
  getPaymentRequests: () => any[];
  getCheckoutDrafts: () => any[];
  getEmailJobs: () => any[];
  persistMainStore: () => void;
  mainStoreFilePath: string;
  sendEmail?: (params: { to: string; subject: string; html: string; text?: string }) => Promise<{ ok: boolean; error?: string }>;
  extractClientIp: (req: Request) => string;
}

export function registerDSLinkPayAdminOpsRoutes(deps: RegisterDSLinkPayAdminOpsDeps): void {
  const primaryEmails = Array.from(deps.getAuthorizedAdminEmails());
  const store = loadStore(primaryEmails);

  const requireAdmin = (req: Request, res: Response): string | null => {
    if (!deps.isAuthorizedAdminRequest(req)) {
      res.status(403).json({ success: false, error: "Authorized DSLink administrator required." });
      return null;
    }
    return String(req.headers["x-admin-email"] || (req as any)?.__verifiedAdmin?.email || "admin").trim().toLowerCase();
  };

  const logActivity = (req: Request, actor: string, action: string, target: string, detail: string) => {
    store.activityLogs.unshift({
      id: `ACT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      at: new Date().toISOString(),
      actor,
      action,
      target,
      detail: detail.slice(0, 400),
      ip: deps.extractClientIp(req),
    });
    if (store.activityLogs.length > 500) store.activityLogs.length = 500;
  };

  const pushNotification = (
    title: string,
    message: string,
    severity: "info" | "success" | "warning" | "error" = "info",
    channel: "dashboard" | "email" | "sms" = "dashboard",
    recipient?: string
  ) => {
    store.notifications.unshift({
      id: `NTF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      title,
      message,
      channel,
      severity,
      recipient,
      read: false,
      createdAt: new Date().toISOString(),
    });
    if (store.notifications.length > 200) store.notifications.length = 200;
  };

  const buildUnifiedTransactions = () => {
    const orders = deps.getOrders();
    const prs = deps.getPaymentRequests();
    const orderById = new Map(orders.map((o) => [String(o.orderId || ""), o]));

    return prs
      .map((r) => {
        const linked = r.orderId ? orderById.get(String(r.orderId)) : undefined;
        const ml = r.manualLink || {};
        const customerName = String(
          ml.customerName ||
            r.customerName ||
            r.subscriberName ||
            linked?.fullName ||
            linked?.customerName ||
            r.draft?.customerName ||
            (r.subscriptionPlanName ? "DSLink Subscriber" : "Customer")
        );
        const customerPhone = String(
          ml.whatsappNumber ||
            r.customerPhone ||
            linked?.phone ||
            linked?.customerPhone ||
            r.draft?.phone ||
            ""
        );
        const customerEmail = String(
          ml.customerEmail ||
            r.customerEmail ||
            linked?.email ||
            linked?.customerEmail ||
            r.draft?.email ||
            ""
        );
        return {
          id: String(r.id || ""),
          orderId: String(r.orderId || ""),
          requestRef: String(r.requestRef || r.invoiceNumber || r.id || ""),
          invoiceNumber: String(r.invoiceNumber || linked?.invoiceNumber || ""),
          customerName,
          customerPhone,
          customerEmail,
          address: String(ml.address || linked?.address || ""),
          purpose: String(
            ml.paymentPurpose || r.subscriptionPlanName || linked?.productName || linked?.kitName || "DSLink Payment"
          ),
          category: String(ml.paymentCategory || (r.isManualPaymentLink ? "Manual Link" : r.paymentType || "Order")),
          provider: String(r.selectedInstitutionName || r.submittedMethod || (r.stripePaymentIntentId ? "Card (Stripe)" : "DSLink Pay")),
          methodCode: String(r.submittedMethod || r.selectedInstitutionId || ""),
          reference: String(r.submittedTrxId || r.stripePaymentIntentId || ""),
          currency: String(r.currency || "BDT"),
          expectedAmount: Number(r.requestedAmount ?? r.requestedAmountBdt ?? 0) || 0,
          receivedAmount: Number(r.verifiedAmount ?? r.verifiedAmountBdt ?? 0) || 0,
          status: String(r.status || "pending"),
          note: String(r.note || ""),
          rejectionReason: String(r.rejectionReason || ""),
          proofId: r.latestProofId ? String(r.latestProofId) : undefined,
          subscriptionBillingPeriod: r.subscriptionBillingPeriod ? String(r.subscriptionBillingPeriod) : undefined,
          isManualPaymentLink: Boolean(r.isManualPaymentLink),
          hasLinkedOrder: Boolean(linked),
          reviewHistory: Array.isArray(r.reviewHistory) ? r.reviewHistory : [],
          createdAt: String(r.createdAt || ""),
          submittedAt: r.submittedAt ? String(r.submittedAt) : undefined,
          verifiedAt: r.verifiedAt ? String(r.verifiedAt) : undefined,
        };
      })
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  };

  const buildCustomers = () => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        email: string;
        address: string;
        totalOrders: number;
        totalTransactions: number;
        totalPaidBdt: number;
        pendingAmountBdt: number;
        lastActivityAt: string;
        status: "active" | "pending";
        transactions: any[];
      }
    >();

    const txns = buildUnifiedTransactions();
    for (const t of txns) {
      const cleanEmail = t.customerEmail.trim().toLowerCase();
      const cleanPhone = t.customerPhone.replace(/[^\d+]/g, "");
      const key = cleanEmail || cleanPhone || t.customerName.trim().toLowerCase();
      if (!key) continue;
      let existing = map.get(key);
      if (!existing) {
        existing = {
          key,
          name: t.customerName || "Customer",
          phone: t.customerPhone,
          email: t.customerEmail,
          address: t.address,
          totalOrders: 0,
          totalTransactions: 0,
          totalPaidBdt: 0,
          pendingAmountBdt: 0,
          lastActivityAt: t.createdAt,
          status: "active",
          transactions: [],
        };
        map.set(key, existing);
      }
      if (!existing.phone && t.customerPhone) existing.phone = t.customerPhone;
      if (!existing.email && t.customerEmail) existing.email = t.customerEmail;
      if (!existing.address && t.address) existing.address = t.address;
      existing.totalTransactions += 1;
      if (t.status === "paid") {
        existing.totalPaidBdt += t.receivedAmount || t.expectedAmount;
      } else if (t.status === "under_review" || t.status === "pending") {
        existing.pendingAmountBdt += t.expectedAmount;
        existing.status = "pending";
      }
      if ((t.createdAt || "") > (existing.lastActivityAt || "")) {
        existing.lastActivityAt = t.createdAt;
      }
      existing.transactions.push({
        id: t.id,
        invoiceNumber: t.invoiceNumber || t.requestRef,
        amount: t.status === "paid" ? t.receivedAmount || t.expectedAmount : t.expectedAmount,
        currency: t.currency,
        status: t.status,
        provider: t.provider,
        reference: t.reference,
        createdAt: t.createdAt,
      });
    }

    for (const o of deps.getOrders()) {
      const cleanEmail = String(o.customerEmail || o.email || "").trim().toLowerCase();
      const cleanPhone = String(o.customerPhone || o.phone || "").replace(/[^\d+]/g, "");
      const key = cleanEmail || cleanPhone || String(o.customerName || o.fullName || "").trim().toLowerCase();
      if (!key) continue;
      let existing = map.get(key);
      if (!existing) {
        existing = {
          key,
          name: String(o.customerName || o.fullName || "Customer"),
          phone: String(o.customerPhone || o.phone || ""),
          email: String(o.customerEmail || o.email || ""),
          address: String(o.address || ""),
          totalOrders: 0,
          totalTransactions: 0,
          totalPaidBdt: 0,
          pendingAmountBdt: 0,
          lastActivityAt: String(o.createdAt || ""),
          status: "active",
          transactions: [],
        };
        map.set(key, existing);
      }
      existing.totalOrders += 1;
      if ((o.createdAt || "") > (existing.lastActivityAt || "")) {
        existing.lastActivityAt = String(o.createdAt || "");
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      (b.lastActivityAt || "").localeCompare(a.lastActivityAt || "")
    );
  };

  // ================= 1. UNIFIED OVERVIEW =================
  deps.app.get("/api/admin/pay-ops/overview", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    res.setHeader("Cache-Control", "no-store");

    const transactions = buildUnifiedTransactions();
    const customers = buildCustomers();
    const orders = deps.getOrders();
    const todayPrefix = new Date().toISOString().slice(0, 10);

    const paidTxns = transactions.filter((t) => t.status === "paid");
    const pendingTxns = transactions.filter((t) => t.status === "under_review" || t.status === "pending");
    const failedTxns = transactions.filter(
      (t) => t.status === "cancelled" || t.status === "rejected" || t.status === "expired"
    );
    const todayTxns = transactions.filter((t) => (t.createdAt || "").startsWith(todayPrefix));

    const totalRevenueBdt = paidTxns.reduce((sum, t) => sum + (t.receivedAmount || t.expectedAmount), 0);
    const pendingAmountBdt = pendingTxns.reduce((sum, t) => sum + t.expectedAmount, 0);
    const todayRevenueBdt = todayTxns
      .filter((t) => t.status === "paid")
      .reduce((sum, t) => sum + (t.receivedAmount || t.expectedAmount), 0);

    const platformRevenueBdt = Math.round(
      totalRevenueBdt * (store.systemSettings.platformFeePercent / 100)
    );
    const agentCommissionBdt = Math.round(
      totalRevenueBdt * (store.systemSettings.agentCommissionPercent / 100)
    );

    const providerStatuses = store.providers.map((p) => ({
      ...p,
      envConfigured: p.envSecretName ? Boolean(process.env[p.envSecretName]) : true,
    }));

    return res.json({
      success: true,
      stats: {
        totalTransactions: transactions.length,
        totalOrders: orders.length,
        totalRevenueBdt,
        pendingCount: pendingTxns.length,
        pendingAmountBdt,
        successfulCount: paidTxns.length,
        failedCount: failedTxns.length,
        todayTransactions: todayTxns.length,
        todayRevenueBdt,
        activeMerchants: store.merchants.filter((m) => m.status === "approved").length,
        activeAgents: store.agents.filter((a) => a.status === "active").length,
        pendingDeposits: store.deposits.filter((d) => d.status === "pending").length,
        pendingWithdrawals: store.withdrawals.filter((w) => w.status === "pending" || w.status === "processing").length,
        platformRevenueBdt,
        agentCommissionBdt,
        unreadNotifications: store.notifications.filter((n) => !n.read).length,
      },
      transactions,
      customers,
      merchants: store.merchants.map(maskMerchant),
      agents: store.agents,
      deposits: store.deposits,
      withdrawals: store.withdrawals,
      providers: providerStatuses,
      apiLogs: store.apiLogs.slice(0, 150),
      notifications: store.notifications.slice(0, 100),
      emailJobs: deps.getEmailJobs().slice(0, 100),
      adminAccounts: store.adminAccounts,
      activityLogs: store.activityLogs.slice(0, 200),
      systemSettings: store.systemSettings,
    });
  });

  // ================= 2. MERCHANTS CRUD + API KEYS =================
  deps.app.post("/api/admin/pay-ops/merchants", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const businessName = String(req.body?.businessName || "").trim().slice(0, 140);
    const ownerName = String(req.body?.ownerName || "").trim().slice(0, 120);
    const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 160);
    const phone = String(req.body?.phone || "").trim().slice(0, 30);
    if (!businessName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: "Business name and valid email are required." });
    }
    const feePercent = Math.max(0, Math.min(25, Number(req.body?.feePercent ?? store.systemSettings.platformFeePercent) || 0));
    const nowIso = new Date().toISOString();
    const merchant: PayMerchantRecord = {
      id: `MRC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      businessName,
      ownerName: ownerName || businessName,
      email,
      phone,
      status: req.body?.status === "approved" ? "approved" : "pending",
      kycVerified: Boolean(req.body?.kycVerified),
      feePercent,
      settlementMethod: String(req.body?.settlementMethod || "NPSB Bank Transfer").slice(0, 80),
      settlementAccount: String(req.body?.settlementAccount || "").slice(0, 120),
      webhookUrl: sanitizeHttpUrl(req.body?.webhookUrl),
      webhookEnabled: Boolean(req.body?.webhookEnabled && sanitizeHttpUrl(req.body?.webhookUrl)),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.merchants.unshift(merchant);
    logActivity(req, actor, "merchant_created", merchant.id, `Created merchant ${businessName} (${email})`);
    pushNotification("New Merchant Registered", `${businessName} (${email}) added to DSLink Pay.`, "info");
    saveStore(store);
    return res.json({ success: true, merchant: maskMerchant(merchant) });
  });

  deps.app.patch("/api/admin/pay-ops/merchants/:id", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const merchant = store.merchants.find((m) => m.id === req.params.id);
    if (!merchant) return res.status(404).json({ success: false, error: "Merchant not found." });

    const { businessName, ownerName, phone, status, kycVerified, feePercent, settlementMethod, settlementAccount, webhookUrl, webhookEnabled } = req.body || {};
    if (typeof businessName === "string" && businessName.trim()) merchant.businessName = businessName.trim().slice(0, 140);
    if (typeof ownerName === "string") merchant.ownerName = ownerName.trim().slice(0, 120);
    if (typeof phone === "string") merchant.phone = phone.trim().slice(0, 30);
    if (status === "pending" || status === "approved" || status === "suspended") merchant.status = status;
    if (typeof kycVerified === "boolean") merchant.kycVerified = kycVerified;
    if (feePercent !== undefined) merchant.feePercent = Math.max(0, Math.min(25, Number(feePercent) || 0));
    if (typeof settlementMethod === "string") merchant.settlementMethod = settlementMethod.slice(0, 80);
    if (typeof settlementAccount === "string") merchant.settlementAccount = settlementAccount.slice(0, 120);
    if (webhookUrl !== undefined) merchant.webhookUrl = sanitizeHttpUrl(webhookUrl);
    if (typeof webhookEnabled === "boolean") merchant.webhookEnabled = webhookEnabled && Boolean(merchant.webhookUrl);
    merchant.updatedAt = new Date().toISOString();

    logActivity(req, actor, "merchant_updated", merchant.id, `Updated ${merchant.businessName} (status=${merchant.status}, verified=${merchant.kycVerified})`);
    saveStore(store);
    return res.json({ success: true, merchant: maskMerchant(merchant) });
  });

  deps.app.post("/api/admin/pay-ops/merchants/:id/api-key", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const merchant = store.merchants.find((m) => m.id === req.params.id);
    if (!merchant) return res.status(404).json({ success: false, error: "Merchant not found." });

    const rawKey = `dslk_live_${crypto.randomBytes(24).toString("base64url")}`;
    merchant.apiKeyPrefix = `${rawKey.slice(0, 16)}…`;
    merchant.apiKeyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
    merchant.apiKeyCreatedAt = new Date().toISOString();
    merchant.apiKeyActive = true;
    merchant.updatedAt = merchant.apiKeyCreatedAt;

    store.apiLogs.unshift({
      id: `API-${Date.now().toString(36).toUpperCase()}`,
      at: merchant.apiKeyCreatedAt,
      merchantId: merchant.id,
      event: "api_key_rotated",
      method: "POST",
      endpoint: `/api/admin/pay-ops/merchants/${merchant.id}/api-key`,
      statusCode: 200,
      actor,
      detail: `Generated new key ${merchant.apiKeyPrefix} for ${merchant.businessName}`,
    });
    logActivity(req, actor, "merchant_api_key_generated", merchant.id, `Issued new API key (${merchant.apiKeyPrefix})`);
    saveStore(store);

    return res.json({
      success: true,
      apiKey: rawKey, // Returned once only — stored strictly as SHA-256 hash
      merchant: maskMerchant(merchant),
    });
  });

  deps.app.delete("/api/admin/pay-ops/merchants/:id/api-key", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const merchant = store.merchants.find((m) => m.id === req.params.id);
    if (!merchant) return res.status(404).json({ success: false, error: "Merchant not found." });
    merchant.apiKeyActive = false;
    merchant.apiKeyHash = undefined;
    merchant.updatedAt = new Date().toISOString();
    store.apiLogs.unshift({
      id: `API-${Date.now().toString(36).toUpperCase()}`,
      at: merchant.updatedAt,
      merchantId: merchant.id,
      event: "api_key_revoked",
      method: "DELETE",
      endpoint: `/api/admin/pay-ops/merchants/${merchant.id}/api-key`,
      statusCode: 200,
      actor,
      detail: `Revoked API key for ${merchant.businessName}`,
    });
    logActivity(req, actor, "merchant_api_key_revoked", merchant.id, `Revoked API key for ${merchant.businessName}`);
    saveStore(store);
    return res.json({ success: true, merchant: maskMerchant(merchant) });
  });

  deps.app.delete("/api/admin/pay-ops/merchants/:id", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const idx = store.merchants.findIndex((m) => m.id === req.params.id);
    if (idx < 0) return res.status(404).json({ success: false, error: "Merchant not found." });
    const [removed] = store.merchants.splice(idx, 1);
    logActivity(req, actor, "merchant_deleted", removed.id, `Deleted merchant ${removed.businessName}`);
    saveStore(store);
    return res.json({ success: true });
  });

  // ================= 3. AGENTS CRUD (bKash, Nagad, Rocket, Upay, Bank) =================
  deps.app.post("/api/admin/pay-ops/agents", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const agentName = String(req.body?.agentName || "").trim().slice(0, 120);
    const provider = ["bKash", "Nagad", "Rocket", "Upay", "Bank"].includes(req.body?.provider)
      ? req.body.provider
      : "bKash";
    const walletNumber = String(req.body?.walletNumber || "").trim().slice(0, 40);
    if (!agentName || !walletNumber) {
      return res.status(400).json({ success: false, error: "Agent name and wallet/account number are required." });
    }
    const nowIso = new Date().toISOString();
    const agent: PayAgentRecord = {
      id: `AGT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      agentName,
      provider,
      walletNumber,
      accountType: ["Agent", "Merchant", "Personal"].includes(req.body?.accountType) ? req.body.accountType : "Agent",
      dailyLimitBdt: Math.max(0, Number(req.body?.dailyLimitBdt ?? 200000) || 0),
      commissionPercent: Math.max(0, Math.min(15, Number(req.body?.commissionPercent ?? store.systemSettings.agentCommissionPercent) || 0)),
      status: req.body?.status === "paused" || req.body?.status === "suspended" ? req.body.status : "active",
      notes: String(req.body?.notes || "").trim().slice(0, 240),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.agents.unshift(agent);
    logActivity(req, actor, "agent_created", agent.id, `Added ${provider} agent ${agentName} (${walletNumber})`);
    saveStore(store);
    return res.json({ success: true, agent });
  });

  deps.app.patch("/api/admin/pay-ops/agents/:id", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const agent = store.agents.find((a) => a.id === req.params.id);
    if (!agent) return res.status(404).json({ success: false, error: "Agent not found." });
    if (typeof req.body?.agentName === "string" && req.body.agentName.trim()) agent.agentName = req.body.agentName.trim().slice(0, 120);
    if (typeof req.body?.walletNumber === "string" && req.body.walletNumber.trim()) agent.walletNumber = req.body.walletNumber.trim().slice(0, 40);
    if (req.body?.status === "active" || req.body?.status === "paused" || req.body?.status === "suspended") agent.status = req.body.status;
    if (req.body?.dailyLimitBdt !== undefined) agent.dailyLimitBdt = Math.max(0, Number(req.body.dailyLimitBdt) || 0);
    if (req.body?.commissionPercent !== undefined) agent.commissionPercent = Math.max(0, Math.min(15, Number(req.body.commissionPercent) || 0));
    if (typeof req.body?.notes === "string") agent.notes = req.body.notes.trim().slice(0, 240);
    agent.updatedAt = new Date().toISOString();
    logActivity(req, actor, "agent_updated", agent.id, `Updated ${agent.provider} agent ${agent.agentName} (${agent.status})`);
    saveStore(store);
    return res.json({ success: true, agent });
  });

  deps.app.delete("/api/admin/pay-ops/agents/:id", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const idx = store.agents.findIndex((a) => a.id === req.params.id);
    if (idx < 0) return res.status(404).json({ success: false, error: "Agent not found." });
    const [removed] = store.agents.splice(idx, 1);
    logActivity(req, actor, "agent_deleted", removed.id, `Deleted ${removed.provider} agent ${removed.agentName}`);
    saveStore(store);
    return res.json({ success: true });
  });

  // ================= 4. DEPOSITS =================
  deps.app.post("/api/admin/pay-ops/deposits", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const amountBdt = Math.round(Number(req.body?.amountBdt) || 0);
    const merchantOrCustomer = String(req.body?.merchantOrCustomer || "").trim().slice(0, 140);
    const reference = String(req.body?.reference || "").trim().slice(0, 80);
    if (!merchantOrCustomer || amountBdt <= 0) {
      return res.status(400).json({ success: false, error: "Account name and positive deposit amount are required." });
    }
    const nowIso = new Date().toISOString();
    const deposit: PayDepositRecord = {
      id: `DEP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      merchantOrCustomer,
      contact: String(req.body?.contact || "").trim().slice(0, 80),
      provider: String(req.body?.provider || "bKash").trim().slice(0, 60),
      reference,
      amountBdt,
      status: "pending",
      note: String(req.body?.note || "").trim().slice(0, 240),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.deposits.unshift(deposit);
    logActivity(req, actor, "deposit_logged", deposit.id, `Logged deposit ৳${amountBdt} from ${merchantOrCustomer}`);
    saveStore(store);
    return res.json({ success: true, deposit });
  });

  deps.app.post("/api/admin/pay-ops/deposits/:id/review", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const dep = store.deposits.find((d) => d.id === req.params.id);
    if (!dep) return res.status(404).json({ success: false, error: "Deposit not found." });
    if (dep.status !== "pending") return res.status(409).json({ success: false, error: "Deposit has already been reviewed." });
    const decision = req.body?.decision === "approved" ? "approved" : "rejected";
    if (decision === "approved" && req.body?.fundsConfirmed !== true) {
      return res.status(400).json({ success: false, error: "Confirm funds received before approving deposit." });
    }
    dep.status = decision;
    dep.fundsConfirmed = decision === "approved";
    dep.reviewedBy = actor;
    dep.reviewedAt = new Date().toISOString();
    dep.updatedAt = dep.reviewedAt;
    if (req.body?.note) dep.note = String(req.body.note).trim().slice(0, 240);
    logActivity(req, actor, `deposit_${decision}`, dep.id, `৳${dep.amountBdt} (${dep.merchantOrCustomer})`);
    pushNotification(`Deposit ${decision === "approved" ? "Approved" : "Rejected"}`, `${dep.id} · ৳${dep.amountBdt.toLocaleString("en-US")} (${dep.merchantOrCustomer})`, decision === "approved" ? "success" : "warning");
    saveStore(store);
    return res.json({ success: true, deposit: dep });
  });

  // ================= 5. WITHDRAWALS =================
  deps.app.post("/api/admin/pay-ops/withdrawals", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const amountBdt = Math.round(Number(req.body?.amountBdt) || 0);
    const beneficiaryName = String(req.body?.beneficiaryName || "").trim().slice(0, 140);
    const accountNumber = String(req.body?.accountNumber || "").trim().slice(0, 80);
    if (!beneficiaryName || !accountNumber || amountBdt <= 0) {
      return res.status(400).json({ success: false, error: "Beneficiary name, account number, and valid amount are required." });
    }
    const feeBdt = Math.max(0, Math.round(Number(req.body?.feeBdt) || 0));
    const nowIso = new Date().toISOString();
    const withdrawal: PayWithdrawalRecord = {
      id: `WDR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      beneficiaryName,
      beneficiaryType: req.body?.beneficiaryType === "agent" || req.body?.beneficiaryType === "partner" ? req.body.beneficiaryType : "merchant",
      provider: String(req.body?.provider || "bKash").trim().slice(0, 60),
      accountNumber,
      amountBdt,
      feeBdt,
      netAmountBdt: Math.max(0, amountBdt - feeBdt),
      status: "pending",
      note: String(req.body?.note || "").trim().slice(0, 240),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.withdrawals.unshift(withdrawal);
    logActivity(req, actor, "withdrawal_created", withdrawal.id, `Withdrawal ৳${amountBdt} to ${beneficiaryName}`);
    saveStore(store);
    return res.json({ success: true, withdrawal });
  });

  deps.app.post("/api/admin/pay-ops/withdrawals/:id/status", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const w = store.withdrawals.find((x) => x.id === req.params.id);
    if (!w) return res.status(404).json({ success: false, error: "Withdrawal not found." });
    if (w.status === "paid" || w.status === "rejected") {
      return res.status(409).json({ success: false, error: "Withdrawal is already finalized." });
    }
    const status = req.body?.status;
    if (!["processing", "paid", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, error: "Invalid status." });
    }
    if (status === "paid" && !String(req.body?.payoutReference || "").trim()) {
      return res.status(400).json({ success: false, error: "Payout TrxID / bank reference is required to mark Paid." });
    }
    w.status = status;
    if (req.body?.payoutReference) w.payoutReference = String(req.body.payoutReference).trim().slice(0, 100);
    if (req.body?.note) w.note = String(req.body.note).trim().slice(0, 240);
    w.processedBy = actor;
    w.processedAt = new Date().toISOString();
    w.updatedAt = w.processedAt;
    logActivity(req, actor, `withdrawal_${status}`, w.id, `৳${w.netAmountBdt} to ${w.beneficiaryName}`);
    saveStore(store);
    return res.json({ success: true, withdrawal: w });
  });

  // ================= 6. GATEWAY PROVIDER SETTINGS (no secrets accepted/exposed!) =================
  deps.app.patch("/api/admin/pay-ops/providers/:id", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const provider = store.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ success: false, error: "Provider not found." });
    if (typeof req.body?.enabled === "boolean") provider.enabled = req.body.enabled;
    if (typeof req.body?.displayLabel === "string" && req.body.displayLabel.trim()) provider.displayLabel = req.body.displayLabel.trim().slice(0, 100);
    if (typeof req.body?.accountNumberDisplay === "string") provider.accountNumberDisplay = req.body.accountNumberDisplay.trim().slice(0, 80);
    if (req.body?.feePercent !== undefined) provider.feePercent = Math.max(0, Math.min(20, Number(req.body.feePercent) || 0));
    if (typeof req.body?.instructions === "string") provider.instructions = req.body.instructions.trim().slice(0, 300);
    logActivity(req, actor, "gateway_provider_updated", provider.id, `enabled=${provider.enabled}, fee=${provider.feePercent}%`);
    saveStore(store);
    return res.json({
      success: true,
      provider: {
        ...provider,
        envConfigured: provider.envSecretName ? Boolean(process.env[provider.envSecretName]) : true,
      },
    });
  });

  // ================= 7. NOTIFICATIONS =================
  deps.app.post("/api/admin/pay-ops/notifications/read-all", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    for (const n of store.notifications) n.read = true;
    saveStore(store);
    return res.json({ success: true });
  });

  deps.app.post("/api/admin/pay-ops/notifications/send", async (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const title = String(req.body?.title || "").trim().slice(0, 140);
    const message = String(req.body?.message || "").trim().slice(0, 800);
    const channel = req.body?.channel === "email" ? "email" : "dashboard";
    const recipient = String(req.body?.recipient || "").trim().toLowerCase().slice(0, 160);
    if (!title || !message) {
      return res.status(400).json({ success: false, error: "Title and message are required." });
    }
    if (channel === "email") {
      if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        return res.status(400).json({ success: false, error: "A valid recipient email is required." });
      }
      if (!deps.sendEmail) {
        return res.status(503).json({ success: false, error: "Email delivery service is not configured." });
      }
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const sent = await deps.sendEmail({
        to: recipient,
        subject: title,
        html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;"><h2>${esc(title)}</h2><p style="white-space:pre-line;">${esc(message)}</p><hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/><p style="color:#64748b;font-size:12px;">Sent by ${esc(store.systemSettings.brandName)}</p></div>`,
        text: `${title}\n\n${message}`,
      });
      if (!sent.ok) {
        return res.status(502).json({ success: false, error: sent.error || "Email dispatch failed." });
      }
    }
    pushNotification(title, message, "info", channel, recipient || undefined);
    logActivity(req, actor, "notification_sent", channel, `${title}${recipient ? ` -> ${recipient}` : ""}`);
    saveStore(store);
    return res.json({ success: true, notifications: store.notifications.slice(0, 100) });
  });

  // ================= 8. ADMIN MANAGEMENT (RBAC) =================
  deps.app.post("/api/admin/pay-ops/admins", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const email = String(req.body?.email || "").trim().toLowerCase();
    const displayName = String(req.body?.displayName || "").trim().slice(0, 80);
    const role: PayAdminRole = ["superadmin", "finance", "operations", "support"].includes(req.body?.role)
      ? req.body.role
      : "operations";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: "Valid admin email is required." });
    }
    if (store.adminAccounts.some((a) => a.email.toLowerCase() === email)) {
      return res.status(409).json({ success: false, error: "Admin account already exists." });
    }
    const nowIso = new Date().toISOString();
    const record: PayAdminAccountRecord = {
      email,
      displayName: displayName || email.split("@")[0],
      role,
      permissions: ROLE_DEFAULT_PERMISSIONS[role],
      active: true,
      isPrimaryOwner: false,
      addedAt: nowIso,
      updatedAt: nowIso,
    };
    store.adminAccounts.push(record);
    deps.getAuthorizedAdminEmails().add(email);
    logActivity(req, actor, "admin_added", email, `Role: ${role}`);
    saveStore(store);
    return res.json({ success: true, admin: record });
  });

  deps.app.patch("/api/admin/pay-ops/admins/:email", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const targetEmail = decodeURIComponent(req.params.email).trim().toLowerCase();
    const record = store.adminAccounts.find((a) => a.email.toLowerCase() === targetEmail);
    if (!record) return res.status(404).json({ success: false, error: "Admin not found." });
    if (req.body?.role && ["superadmin", "finance", "operations", "support"].includes(req.body.role)) {
      if (record.isPrimaryOwner && req.body.role !== "superadmin") {
        return res.status(400).json({ success: false, error: "Primary owner role must remain superadmin." });
      }
      record.role = req.body.role;
      record.permissions = ROLE_DEFAULT_PERMISSIONS[record.role];
    }
    if (typeof req.body?.active === "boolean") {
      if (record.isPrimaryOwner && !req.body.active) {
        return res.status(400).json({ success: false, error: "Primary owner cannot be deactivated." });
      }
      record.active = req.body.active;
      if (record.active) deps.getAuthorizedAdminEmails().add(record.email.toLowerCase());
      else deps.getAuthorizedAdminEmails().delete(record.email.toLowerCase());
    }
    if (typeof req.body?.displayName === "string" && req.body.displayName.trim()) {
      record.displayName = req.body.displayName.trim().slice(0, 80);
    }
    record.updatedAt = new Date().toISOString();
    logActivity(req, actor, "admin_updated", targetEmail, `role=${record.role}, active=${record.active}`);
    saveStore(store);
    return res.json({ success: true, admin: record });
  });

  // ================= 9. SYSTEM SETTINGS =================
  deps.app.patch("/api/admin/pay-ops/settings", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const s = store.systemSettings;
    if (typeof req.body?.brandName === "string" && req.body.brandName.trim()) s.brandName = req.body.brandName.trim().slice(0, 80);
    if (typeof req.body?.supportEmail === "string" && req.body.supportEmail.trim()) s.supportEmail = req.body.supportEmail.trim().slice(0, 120);
    if (typeof req.body?.supportPhone === "string" && req.body.supportPhone.trim()) s.supportPhone = req.body.supportPhone.trim().slice(0, 40);
    if (typeof req.body?.timezone === "string" && req.body.timezone.trim()) s.timezone = req.body.timezone.trim().slice(0, 60);
    if (req.body?.defaultCurrency === "BDT" || req.body?.defaultCurrency === "USD") s.defaultCurrency = req.body.defaultCurrency;
    if (req.body?.defaultLinkExpiryHours !== undefined) s.defaultLinkExpiryHours = Math.max(1, Math.min(720, Math.round(Number(req.body.defaultLinkExpiryHours) || 72)));
    if (typeof req.body?.requireFundsConfirmation === "boolean") s.requireFundsConfirmation = req.body.requireFundsConfirmation;
    if (typeof req.body?.requireMismatchNote === "boolean") s.requireMismatchNote = req.body.requireMismatchNote;
    if (req.body?.platformFeePercent !== undefined) s.platformFeePercent = Math.max(0, Math.min(25, Number(req.body.platformFeePercent) || 0));
    if (req.body?.agentCommissionPercent !== undefined) s.agentCommissionPercent = Math.max(0, Math.min(15, Number(req.body.agentCommissionPercent) || 0));
    if (typeof req.body?.maintenanceMode === "boolean") s.maintenanceMode = req.body.maintenanceMode;
    s.updatedAt = new Date().toISOString();
    logActivity(req, actor, "system_settings_updated", "system", `brand=${s.brandName}, fee=${s.platformFeePercent}%`);
    saveStore(store);
    return res.json({ success: true, systemSettings: s });
  });

  // ================= 10. CSV REPORTS EXPORT =================
  deps.app.get("/api/admin/pay-ops/reports/export", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const fromDate = String(req.query.from || "").trim();
    const toDate = String(req.query.to || "").trim();
    const statusFilter = String(req.query.status || "ALL").trim().toLowerCase();

    const rows = buildUnifiedTransactions().filter((t) => {
      if (statusFilter !== "all" && t.status.toLowerCase() !== statusFilter) return false;
      const day = (t.createdAt || "").slice(0, 10);
      if (fromDate && day && day < fromDate) return false;
      if (toDate && day && day > toDate) return false;
      return true;
    });

    const header = [
      "Payment ID",
      "Order ID",
      "Invoice",
      "Customer",
      "Phone",
      "Email",
      "Provider",
      "Reference",
      "Currency",
      "Expected Amount",
      "Received Amount",
      "Status",
      "Created At",
      "Verified At",
    ].map(csvCell).join(",");

    const lines = rows.map((t) =>
      [
        t.id,
        t.orderId,
        t.invoiceNumber || t.requestRef,
        t.customerName,
        t.customerPhone,
        t.customerEmail,
        t.provider,
        t.reference,
        t.currency,
        t.expectedAmount,
        t.receivedAmount,
        t.status,
        t.createdAt,
        t.verifiedAt || "",
      ].map(csvCell).join(",")
    );

    logActivity(req, actor, "report_exported", "transactions.csv", `Exported ${rows.length} rows`);
    saveStore(store);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="dslink-pay-report-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader("Cache-Control", "no-store");
    return res.send([header, ...lines].join("\r\n"));
  });

  // ================= 11. SAFE TEST-DATA CLEANUP (DRY-RUN + BACKUP + EXECUTE) =================
  const collectTestCandidates = (): TestCleanupCandidate[] => {
    const candidates: TestCleanupCandidate[] = [];
    const testOrderIds = new Set<string>();
    for (const o of deps.getOrders()) {
      const reason = detectTestReasonForOrder(o);
      if (reason) {
        const oid = String(o.orderId || "");
        testOrderIds.add(oid);
        candidates.push({
          type: "order",
          id: oid,
          label: `${o.customerName || o.fullName || "Unknown"} · ${o.phone || o.customerPhone || ""}`,
          reason,
          amount: Number(o.totalAmount || o.orderTotalBdt || 0) || 0,
          status: String(o.status || ""),
          createdAt: String(o.createdAt || ""),
        });
      }
    }
    for (const p of deps.getPaymentRequests()) {
      const pid = String(p.id || "");
      if (pid.startsWith("mpay_") || pid.startsWith("PR-SUB-")) continue;
      if (p.orderId && testOrderIds.has(String(p.orderId))) {
        candidates.push({
          type: "payment_request",
          id: pid,
          label: `${p.orderId} · ${p.invoiceNumber || p.requestRef || ""}`,
          reason: `Dependent on test order ${p.orderId}`,
          amount: Number(p.requestedAmount || 0) || 0,
          status: String(p.status || ""),
          createdAt: String(p.createdAt || ""),
        });
      }
    }
    for (const d of deps.getCheckoutDrafts()) {
      const reason = detectTestReasonForOrder(d);
      if (reason) {
        candidates.push({
          type: "draft",
          id: String(d.draftId || ""),
          label: `${d.customerName || d.fullName || "Draft"} · ${d.phone || ""}`,
          reason,
          status: String(d.status || ""),
          createdAt: String(d.createdAt || ""),
        });
      }
    }
    return candidates;
  };

  deps.app.get("/api/admin/pay-ops/cleanup/preview", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    res.setHeader("Cache-Control", "no-store");
    const candidates = collectTestCandidates();
    return res.json({
      success: true,
      count: candidates.length,
      candidates,
      preservedRealCount: deps.getPaymentRequests().filter((p) => {
        const pid = String(p.id || "");
        return pid.startsWith("mpay_") || pid.startsWith("PR-SUB-");
      }).length,
    });
  });

  deps.app.post("/api/admin/pay-ops/cleanup/execute", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    if (req.body?.confirmed !== true) {
      return res.status(400).json({ success: false, error: "Explicit confirmation is required before removing test records." });
    }
    const candidates = collectTestCandidates();
    if (candidates.length === 0) {
      return res.json({ success: true, removedCount: 0, backupPath: null, message: "No confirmed test records remain." });
    }

    // Create timestamped backup BEFORE deleting
    let backupFile = "";
    try {
      if (fs.existsSync(deps.mainStoreFilePath)) {
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        backupFile = path.join(os.tmpdir(), `dslink-server-store.backup-${stamp}.json`);
        fs.copyFileSync(deps.mainStoreFilePath, backupFile);
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: `Backup failed, cleanup aborted: ${err?.message || "IO error"}` });
    }

    const orderIdsToRemove = new Set(candidates.filter((c) => c.type === "order").map((c) => c.id));
    const prIdsToRemove = new Set(candidates.filter((c) => c.type === "payment_request").map((c) => c.id));
    const draftIdsToRemove = new Set(candidates.filter((c) => c.type === "draft").map((c) => c.id));

    const orders = deps.getOrders();
    for (let i = orders.length - 1; i >= 0; i--) {
      if (orderIdsToRemove.has(String(orders[i]?.orderId || ""))) orders.splice(i, 1);
    }
    const prs = deps.getPaymentRequests();
    for (let i = prs.length - 1; i >= 0; i--) {
      if (prIdsToRemove.has(String(prs[i]?.id || ""))) prs.splice(i, 1);
    }
    const drafts = deps.getCheckoutDrafts();
    for (let i = drafts.length - 1; i >= 0; i--) {
      if (draftIdsToRemove.has(String(drafts[i]?.draftId || ""))) drafts.splice(i, 1);
    }

    deps.persistMainStore();
    logActivity(
      req,
      actor,
      "test_data_cleanup_executed",
      "database",
      `Removed ${orderIdsToRemove.size} orders, ${prIdsToRemove.size} payment requests, ${draftIdsToRemove.size} drafts. Backup created.`
    );
    pushNotification(
      "Test Data Cleanup Completed",
      `Removed ${candidates.length} confirmed test record(s). Production payment records were preserved.`,
      "success"
    );
    saveStore(store);

    return res.json({
      success: true,
      removedOrders: orderIdsToRemove.size,
      removedPaymentRequests: prIdsToRemove.size,
      removedDrafts: draftIdsToRemove.size,
      removedCount: candidates.length,
      backupCreated: Boolean(backupFile),
    });
  });

  // ================= 12. STANDALONE PAYMENT VERIFICATION (e.g. PR-SUB-* without linked kit order) =================
  deps.app.post("/api/admin/pay-ops/standalone-requests/:id/review", (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const reqId = String(req.params.id || "").trim();
    const prs = deps.getPaymentRequests();
    const target = prs.find((p) => String(p.id || "") === reqId);
    if (!target) {
      return res.status(404).json({ success: false, error: "Payment request not found." });
    }
    const action = String(req.body?.action || "").trim().toLowerCase();
    if (!["verify", "reject", "cancel"].includes(action)) {
      return res.status(400).json({ success: false, error: "Invalid review action." });
    }

    const nowIso = new Date().toISOString();
    if (!Array.isArray(target.reviewHistory)) target.reviewHistory = [];

    if (action === "verify") {
      if (target.status === "paid" || target.status === "verified") {
        return res.status(409).json({ success: false, error: "This payment is already approved and verified." });
      }
      if (req.body?.confirmFundsReceived !== true && req.body?.fundsReceivedConfirmed !== true) {
        return res.status(400).json({
          success: false,
          error: "Confirm that funds have been received before approving this manual payment.",
        });
      }
      const expectedAmt = Number(target.requestedAmount ?? target.requestedAmountBdt ?? 0) || 0;
      const receivedRaw = req.body?.verifiedAmount;
      const verifiedAmount =
        receivedRaw !== undefined && Number.isFinite(Number(receivedRaw)) && Number(receivedRaw) > 0
          ? Number(receivedRaw)
          : expectedAmt;

      target.status = "paid";
      target.verifiedAmount = verifiedAmount;
      if (String(target.currency || "BDT").toUpperCase() === "BDT") {
        target.verifiedAmountBdt = verifiedAmount;
      }
      target.verifiedAt = nowIso;
      target.verifiedBy = actor;
      target.updatedAt = nowIso;
      target.reviewHistory.push({
        at: nowIso,
        action: "verified",
        actor,
        reference: String(target.submittedTrxId || ""),
        expectedAmount: expectedAmt,
        verifiedAmount,
        note: String(req.body?.note || "Funds confirmed in statement and approved manually").slice(0, 300),
      });

      deps.persistMainStore();
      logActivity(
        req,
        actor,
        "standalone_payment_verified",
        reqId,
        `Approved ${target.invoiceNumber || reqId} (${verifiedAmount} ${target.currency || "BDT"})`
      );
      pushNotification(
        "Payment Approved",
        `${target.invoiceNumber || reqId} verified for ${verifiedAmount} ${target.currency || "BDT"} by ${actor}.`,
        "success"
      );
      saveStore(store);
      return res.json({
        success: true,
        status: "paid",
        message: `Payment ${target.invoiceNumber || reqId} approved and marked paid.`,
      });
    }

    const reason = String(req.body?.reason || "").trim().slice(0, 300);
    if (action === "reject" && !reason) {
      return res.status(400).json({ success: false, error: "A rejection reason is required so the customer can resubmit." });
    }
    if (target.status === "paid" || target.status === "verified") {
      return res.status(409).json({ success: false, error: "Cannot reject or cancel an already paid transaction." });
    }

    target.status = action === "reject" ? "rejected" : "cancelled";
    target.rejectionReason = reason || "Cancelled by DSLink administrator.";
    target.updatedAt = nowIso;
    target.reviewHistory.push({
      at: nowIso,
      action: target.status,
      actor,
      note: target.rejectionReason,
    });

    deps.persistMainStore();
    logActivity(
      req,
      actor,
      `standalone_payment_${target.status}`,
      reqId,
      `${target.invoiceNumber || reqId}: ${target.rejectionReason}`
    );
    pushNotification(
      action === "reject" ? "Payment Rejected" : "Payment Cancelled",
      `${target.invoiceNumber || reqId} marked ${target.status} by ${actor}.`,
      "warning"
    );
    saveStore(store);
    return res.json({
      success: true,
      status: target.status,
      message: `Payment ${target.invoiceNumber || reqId} marked ${target.status}.`,
    });
  });
}
