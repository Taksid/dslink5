import Stripe from "stripe";
import crypto from "crypto";

export interface StripeAdditionalChargeRecord {
  eventId: string;
  sessionId: string;
  paymentIntentId?: string;
  amountMinor: number;
  currency: string;
  livemode: boolean;
  reconciledAt: string;
}

export interface StripeOrderLike {
  orderId: string;
  invoiceNumber?: string;
  orderAccessToken?: string;
  customerEmail?: string;
  email?: string;
  customerPhone?: string;
  phone?: string;
  productId?: string;
  productName?: string;
  items?: Array<{
    productId: string;
    name: string;
    variantLabel?: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  subtotal: number;
   subtotalAmount?: number;
  shippingFee: number;
  shippingFeeAmount?: number;
  discount?: number;
  discountAmount?: number;
  tax?: number;
  taxAmount?: number;
  totalAmount: number;
  orderTotalAmount?: number;
  currency?: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus?: string;
  paymentMethod?: string;
  trxId?: string;
  stripeSessionId?: string;
  stripeSessionUrl?: string;
  stripeSessionCreatedAt?: string;
  stripeSessionAttempt?: number;
  stripePaymentIntentId?: string;
  stripeExpectedAmountMinor?: number;
  stripeExpectedCurrency?: string;
  stripeExpectedLivemode?: boolean;
  stripePaymentStatus?: string;
  stripePaidAt?: string;
  lastStripeEventId?: string;
  reconciledAdditionalCharges?: StripeAdditionalChargeRecord[];
  hasAdditionalChargeReconciled?: boolean;
}

export interface StripePaymentRequestLike {
  id: string;
  token: string;
  requestRef?: string;
  orderId: string;
  draftId?: string;
  invoiceNumber?: string;
  paymentType: "full" | "advance" | "remaining" | "subscription";
  requestedAmountBdt: number;
  requestedAmount?: number;
  requestedAmountMinor?: number;
  currency: "BDT" | "USD" | string;
  status: string;
  expiresAt: string;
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
  reconciledAdditionalCharges?: StripeAdditionalChargeRecord[];
  hasAdditionalChargeReconciled?: boolean;
  updatedAt: string;
}

const SUPPORTED_STRIPE_CURRENCIES = new Set(["bdt", "usd"]);
const STRIPE_SESSION_REUSE_WINDOW_MS = 25 * 60 * 1000; // 25 minutes

// Concurrency guard to protect against concurrent checkout requests and repeated double-clicks
const inFlightSessionLocks = new Map<string, Promise<CreateStripeSessionResult>>();
const inFlightPaymentIntentLocks = new Map<string, Promise<CreateStripePaymentIntentResult>>();

/**
 * Determines whether Stripe card checkout is enabled.
 * - Explicitly returns false if STRIPE_ENABLED is "false" or "0".
 * - Returns true if STRIPE_ENABLED is "true" or "1", OR if STRIPE_SECRET_KEY is configured.
 */
export function isStripeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const rawFlag = String(env.STRIPE_ENABLED || "").trim().toLowerCase();
  if (rawFlag === "false" || rawFlag === "0") return false;
  if (rawFlag === "true" || rawFlag === "1") return true;
  return Boolean(String(env.STRIPE_SECRET_KEY || "").trim());
}

/**
 * True ONLY when Stripe is enabled AND a non-empty STRIPE_SECRET_KEY is configured.
 */
export function isStripeConfiguredAndEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return isStripeEnabled(env) && Boolean(String(env.STRIPE_SECRET_KEY || "").trim());
}

/**
 * Infers expected Stripe livemode from a configured secret key when available.
 * - sk_live_... / rk_live_... -> true
 * - sk_test_... / rk_test_... -> false
 */
export function inferLivemodeFromSecretKey(env: NodeJS.ProcessEnv = process.env): boolean | undefined {
  const secretKey = String(env.STRIPE_SECRET_KEY || "").trim();
  if (secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_")) return true;
  if (secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_")) return false;
  return undefined;
}

export function getStripeClient(env: NodeJS.ProcessEnv = process.env): Stripe | null {
  const secretKey = String(env.STRIPE_SECRET_KEY || "").trim();
  if (!secretKey) return null;
  return new Stripe(secretKey, {
    maxNetworkRetries: 1,
  });
}

/**
 * Returns the public Stripe publishable key (pk_test_... or pk_live_...) safe for Stripe Elements in the browser.
 * Never returns secret keys (sk_* / rk_*).
 */
export function getStripePublishableKey(env: NodeJS.ProcessEnv = process.env): string {
  const candidate = String(
    env.STRIPE_PUBLISHABLE_KEY || env.VITE_STRIPE_PUBLISHABLE_KEY || ""
  ).trim();
  if (candidate.startsWith("pk_")) return candidate;
  return "";
}

/**
 * Resolves the public application base URL for Stripe return URLs (`success_url`, `cancel_url`).
 * Prefers configured `PUBLIC_APP_URL` (or `APP_URL`) from server runtime environment,
 * falling back to the incoming request origin.
 */
export function resolvePublicAppOrigin(
  requestOrigin: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const configured = String(env.PUBLIC_APP_URL || env.APP_URL || "").trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // Fallback to requestOrigin if PUBLIC_APP_URL is malformed
    }
  }
  return String(requestOrigin || "https://devsparksoft.com.bd").replace(/\/+$/, "");
}

export function generateOrderAccessToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function isOrderAuthorizedForStripe(
  order: StripeOrderLike,
  auth?: {
    accessToken?: string;
    email?: string;
    phone?: string;
    isAdmin?: boolean;
  }
): boolean {
  if (!auth) return false;
  if (auth.isAdmin) return true;
  const storedToken = String(order.orderAccessToken || "").trim();
  const providedToken = String(auth.accessToken || "").trim();
  if (storedToken && providedToken) {
    const a = Buffer.from(storedToken);
    const b = Buffer.from(providedToken);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  const storedEmail = String(order.customerEmail || order.email || "").trim().toLowerCase();
  const providedEmail = String(auth.email || "").trim().toLowerCase();
  const storedPhone = String(order.customerPhone || order.phone || "").replace(/\D+/g, "");
  const providedPhone = String(auth.phone || "").replace(/\D+/g, "");
  if (storedPhone && providedPhone && storedPhone.length >= 8 && storedPhone === providedPhone) {
    return true;
  }
  if (storedEmail && providedEmail && storedEmail === providedEmail) {
    return true;
  }
  return false;
}

/**
 * Computes the authoritative order amount in integer minor units (100 poisha = 1 BDT, 100 cents = 1 USD)
 * strictly from server-side order data. Never silently converts currency or hardcodes rates.
 */
export function computeAuthoritativeStripeAmount(order: StripeOrderLike): {
  amountMinor: number;
  currency: string;
  validCurrency: boolean;
} {
  const currency = String(order.currency || "bdt").trim().toLowerCase();
  const validCurrency = SUPPORTED_STRIPE_CURRENCIES.has(currency);

  const subtotal = Math.max(0, Number(order.subtotalAmount ?? order.subtotal) || 0);
  const shipping = Math.max(0, Number(order.shippingFeeAmount ?? order.shippingFee) || 0);
  const discount = Math.max(0, Number(order.discountAmount ?? order.discount) || 0);
  const tax = Math.max(0, Number(order.taxAmount ?? order.tax) || 0);
  const computedMajor = Math.max(0, subtotal + shipping + tax - discount);

  const rawTotal = Number(order.orderTotalAmount ?? order.totalAmount);
  const authoritativeMajor =
    Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : computedMajor;

  // Both BDT and USD are two-decimal currencies in Stripe (1 unit = 100 minor units).
  return {
    amountMinor: Math.round(authoritativeMajor * 100),
    currency,
    validCurrency,
  };
}

/**
 * Builds Stripe Checkout line items exclusively from server-side order/draft snapshot data
 * in integer minor units, preserving product prices, quantities, shipping fees, taxes, and discounts.
 * Guarantees that the sum of line_items (unit_amount * quantity) equals targetAmountMinor.
 */
export function buildServerStripeLineItems(params: {
  entity: any;
  order?: StripeOrderLike;
  paymentRequest?: StripePaymentRequestLike;
  currency: string;
  targetAmountMinor: number;
}): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const { entity, order, paymentRequest, currency, targetAmountMinor } = params;
  const source = entity || order;
  const isPartialOrSubscription =
    paymentRequest &&
    (paymentRequest.paymentType === "advance" ||
      paymentRequest.paymentType === "remaining" ||
      paymentRequest.paymentType === "subscription");

  if (!isPartialOrSubscription && source) {
    const rawItems = Array.isArray(source.items) ? source.items : [];
    const shippingMajor = Math.max(
      0,
      Number(source.shippingFeeAmount ?? source.shippingFee ?? 0) || 0
    );
    const taxMajor = Math.max(0, Number(source.taxAmount ?? source.tax ?? 0) || 0);
    const discountMajor = Math.max(
      0,
      Number(source.discountAmount ?? source.discount ?? 0) || 0
    );

    if (rawItems.length > 0 && discountMajor === 0) {
      const candidateLines: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
      let runningMinor = 0;

      for (const item of rawItems) {
        const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
        const unitMinor = Math.round(Math.max(0, Number(item.unitPrice) || 0) * 100);
        if (unitMinor > 0) {
          runningMinor += unitMinor * qty;
          candidateLines.push({
            quantity: qty,
            price_data: {
              currency,
              unit_amount: unitMinor,
              product_data: {
                name: String(item.name || item.productId || "Starlink Kit").slice(0, 180),
                ...(item.variantLabel
                  ? { description: String(item.variantLabel).slice(0, 200) }
                  : {}),
                metadata: {
                  productId: String(item.productId || ""),
                },
              },
            },
          });
        }
      }

      const shippingMinor = Math.round(shippingMajor * 100);
      if (shippingMinor > 0) {
        runningMinor += shippingMinor;
        candidateLines.push({
          quantity: 1,
          price_data: {
            currency,
            unit_amount: shippingMinor,
            product_data: {
              name:
                currency === "usd"
                  ? "International Courier Shipping (DHL Express / FedEx)"
                  : "Delivery & Shipping Fee",
            },
          },
        });
      }

      const taxMinor = Math.round(taxMajor * 100);
      if (taxMinor > 0) {
        runningMinor += taxMinor;
        candidateLines.push({
          quantity: 1,
          price_data: {
            currency,
            unit_amount: taxMinor,
            product_data: {
              name: "Applicable Taxes & Duties",
            },
          },
        });
      }

      if (candidateLines.length > 0 && runningMinor === targetAmountMinor) {
        return candidateLines;
      }
    }
  }

  // Fallback or discounted/partial/subscription single consolidated line item with full breakdown description
  const displayRef =
    paymentRequest?.requestRef ||
    paymentRequest?.orderId ||
    order?.orderId ||
    paymentRequest?.draftId ||
    paymentRequest?.id ||
    "Order";
  const typeText =
    paymentRequest?.paymentType === "advance"
      ? "Advance Payment"
      : paymentRequest?.paymentType === "remaining"
      ? "Remaining Balance"
      : paymentRequest?.paymentType === "subscription"
      ? "Rental Subscription"
      : "Full Payment";

  const itemSummary =
    Array.isArray(source?.items) && source.items.length > 0
      ? source.items
          .map((it: any) => `${it.name || it.productId} ×${it.quantity || 1}`)
          .join(", ")
      : String(source?.productName || order?.productName || `DSLink Order #${displayRef}`);

  return [
    {
      quantity: 1,
      price_data: {
        currency,
        unit_amount: targetAmountMinor,
        product_data: {
          name:
            paymentRequest
              ? `DSLink Pay #${displayRef} — ${typeText}`.slice(0, 180)
              : String(order?.productName || `DSLink Order #${displayRef}`).slice(0, 180),
          description: itemSummary.slice(0, 200),
        },
      },
    },
  ];
}

export interface CreateStripeSessionResult {
  httpStatus: number;
  success: boolean;
  error?: string;
  sessionId?: string;
  url?: string | null;
  reused?: boolean;
}

/**
 * Creates (or reuses) a Stripe-hosted Checkout Session from an existing, authorized, server-validated order.
 * Protects against concurrent checkout requests and repeated clicks.
 */
export async function createStripeCheckoutSessionForOrder(params: {
  order: StripeOrderLike | undefined;
  origin: string;
  auth: { accessToken?: string; email?: string; phone?: string; isAdmin?: boolean };
  idempotencyKey?: string;
  env?: NodeJS.ProcessEnv;
  stripeClientOverride?: Stripe | null;
  onOrderMutated?: (order: StripeOrderLike) => Promise<void> | void;
}): Promise<CreateStripeSessionResult> {
  const env = params.env || process.env;

  if (!isStripeEnabled(env)) {
    return {
      httpStatus: 403,
      success: false,
      error: "Stripe Checkout is currently disabled.",
    };
  }

  const order = params.order;
  if (!order) {
    return {
      httpStatus: 404,
      success: false,
      error: "Order not found.",
    };
  }

  if (!isOrderAuthorizedForStripe(order, params.auth)) {
    return {
      httpStatus: 403,
      success: false,
      error: "Order authorization failed. Verify that you own this order or have a valid checkout token.",
    };
  }

  const lockKey = `order:${order.orderId}`;
  const existingLock = inFlightSessionLocks.get(lockKey);
  if (existingLock) {
    return existingLock;
  }

  const task = (async (): Promise<CreateStripeSessionResult> => {
    const lowerPayStatus = String(order.paymentStatus || "").toLowerCase();
    const lowerStatus = String(order.status || "").toLowerCase();
    if (lowerPayStatus.includes("paid") || lowerStatus === "cancelled" || lowerStatus === "rejected") {
      return {
        httpStatus: 409,
        success: false,
        error: `Order #${order.orderId} is not eligible for Stripe payment (status: ${order.paymentStatus || order.status}).`,
      };
    }

    const { amountMinor, currency, validCurrency } = computeAuthoritativeStripeAmount(order);
    if (!validCurrency) {
      return {
        httpStatus: 400,
        success: false,
        error: `Unsupported checkout currency configuration: ${currency.toUpperCase()}. Only BDT and USD are supported for Stripe card payments.`,
      };
    }

    if (amountMinor <= 0) {
      return {
        httpStatus: 400,
        success: false,
        error: "Order amount due must be greater than zero.",
      };
    }

    const stripe = params.stripeClientOverride ?? getStripeClient(env);
    if (!stripe) {
      return {
        httpStatus: 503,
        success: false,
        error: "Stripe credentials are not configured on the server.",
      };
    }

    // Reuse an open session when its order total and currency are unchanged
    const createdMs = order.stripeSessionCreatedAt ? Date.parse(order.stripeSessionCreatedAt) : 0;
    const canReuseOrderSession =
      Boolean(order.stripeSessionId) &&
      Boolean(order.stripeSessionUrl) &&
      order.stripePaymentStatus === "pending" &&
      order.stripeExpectedAmountMinor === amountMinor &&
      order.stripeExpectedCurrency === currency &&
      Number.isFinite(createdMs) &&
      Date.now() - createdMs < STRIPE_SESSION_REUSE_WINDOW_MS;

    if (canReuseOrderSession && order.stripeSessionId && order.stripeSessionUrl) {
      return {
        httpStatus: 200,
        success: true,
        sessionId: order.stripeSessionId,
        url: order.stripeSessionUrl,
        reused: true,
      };
    }

    const prevAttempt = Math.max(1, Number(order.stripeSessionAttempt) || 1);
    const nextAttempt =
      order.stripePaymentStatus === "expired" || order.stripePaymentStatus === "failed"
        ? prevAttempt + 1
        : prevAttempt;

    const cleanOrigin = resolvePublicAppOrigin(params.origin, env);
    const encodedOrderId = encodeURIComponent(order.orderId);
    const successUrl = `${cleanOrigin}/checkout?stripe=success&orderId=${encodedOrderId}&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${cleanOrigin}/checkout?stripe=cancel&orderId=${encodedOrderId}`;

    const lineItems = buildServerStripeLineItems({
      entity: order,
      order,
      currency,
      targetAmountMinor: amountMinor,
    });

    const safeIdemSuffix = String(
      params.idempotencyKey || `v${nextAttempt}_${amountMinor}_${currency}`
    )
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64);
    const idempotencyKey = `dslink_cs_${order.orderId}_${safeIdemSuffix}`;

    const customerEmail = String(order.customerEmail || order.email || "").trim();

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      payment_method_options: {
        card: {
          request_three_d_secure: "automatic",
        },
      },
      client_reference_id: order.orderId,
        customer_email: customerEmail.includes("@") ? customerEmail : undefined,
        line_items: lineItems,
        metadata: {
          merchant: "DEV SPARK SOFT LIMITED (DSLink)",
          orderId: order.orderId,
          ...(order.invoiceNumber ? { invoiceNumber: order.invoiceNumber } : {}),
          attempt: String(nextAttempt),
          expectedAmountMinor: String(amountMinor),
          expectedCurrency: currency,
        },
      success_url: successUrl,
      cancel_url: cancelUrl,
    };

    const session = await stripe.checkout.sessions.create(sessionParams, { idempotencyKey });

    const inferredLivemode =
      typeof (session as any).livemode === "boolean"
        ? Boolean((session as any).livemode)
        : inferLivemodeFromSecretKey(env);

    const nowIso = new Date().toISOString();
    order.stripeSessionId = session.id;
    order.stripeSessionUrl = session.url || undefined;
    order.stripeSessionCreatedAt = nowIso;
    order.stripeSessionAttempt = nextAttempt;
    order.stripeExpectedAmountMinor = amountMinor;
    order.stripeExpectedCurrency = currency;
    if (typeof inferredLivemode === "boolean") {
      order.stripeExpectedLivemode = inferredLivemode;
    }
    order.stripePaymentStatus = "pending";
    order.paymentMethod = "stripe";

    if (params.onOrderMutated) {
      await params.onOrderMutated(order);
    }

    return {
      httpStatus: 200,
      success: true,
      sessionId: session.id,
      url: session.url,
      reused: false,
    };
  })();

  inFlightSessionLocks.set(lockKey, task);
  try {
    return await task;
  } finally {
    inFlightSessionLocks.delete(lockKey);
  }
}

/**
 * Creates (or safely reuses) a Stripe-hosted Checkout Session for a DSLink Pay payment request.
 * - Verifies guest checkout token / payment request ownership.
 * - Uses ONLY server-saved items, shipping, discounts, taxes, amount, and currency in integer minor units.
 * - Protects against concurrent requests & repeated clicks via in-flight lock + open session reuse + stable idempotency key.
 * - Returns to /pay/<token>?stripe=success|cancel without marking paid client-side.
 */
export async function createStripeCheckoutSessionForPaymentRequest(params: {
  paymentRequest: StripePaymentRequestLike | undefined;
  order: StripeOrderLike | undefined;
  draft?: any;
  origin: string;
  env?: NodeJS.ProcessEnv;
  stripeClientOverride?: Stripe | null;
  onMutated?: (
    paymentRequest: StripePaymentRequestLike,
    order: StripeOrderLike | undefined
  ) => Promise<void> | void;
}): Promise<CreateStripeSessionResult> {
  const env = params.env || process.env;

  if (!isStripeEnabled(env)) {
    return {
      httpStatus: 403,
      success: false,
      error: "Card payments via Stripe are currently disabled.",
    };
  }

  const reqRec = params.paymentRequest;
  const order = params.order;
  const draft = params.draft;
  if (!reqRec) {
    return {
      httpStatus: 404,
      success: false,
      error: "Payment request not found.",
    };
  }

  const lockKey = `pr:${reqRec.id}`;
  const existingLock = inFlightSessionLocks.get(lockKey);
  if (existingLock) {
    return existingLock;
  }

  const task = (async (): Promise<CreateStripeSessionResult> => {
    if (reqRec.status === "paid") {
      return {
        httpStatus: 409,
        success: false,
        error: "এই পেমেন্ট লিংকের পেমেন্ট ইতিমধ্যে নিশ্চিত হয়েছে। (This payment link is already paid.)",
      };
    }
    if (reqRec.status === "under_review") {
      return {
        httpStatus: 409,
        success: false,
        error: "আপনার পেমেন্ট রেফারেন্স ইতিমধ্যে যাচাই চলছে। (A payment reference is already under review.)",
      };
    }
    if (reqRec.status === "cod_selected") {
      return {
        httpStatus: 409,
        success: false,
        error: "এই অর্ডারের জন্য ক্যাশ অন ডেলিভারি নির্বাচিত হয়েছে। (Cash on Delivery has already been selected.)",
      };
    }
    if (reqRec.status === "expired" || reqRec.status === "revoked" || reqRec.status === "cancelled") {
      return {
        httpStatus: 410,
        success: false,
        error: "এই পেমেন্ট লিংকটি আর সক্রিয় নয়। (This payment link is expired or no longer active.)",
      };
    }

    const expMs = Date.parse(reqRec.expiresAt);
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return {
        httpStatus: 410,
        success: false,
        error: "এই পেমেন্ট লিংকের মেয়াদ শেষ হয়ে গেছে। (This payment link has expired.)",
      };
    }

    const currency = String(reqRec.currency || "bdt").trim().toLowerCase();
    if (!SUPPORTED_STRIPE_CURRENCIES.has(currency)) {
      return {
        httpStatus: 400,
        success: false,
        error: `Unsupported Stripe payment currency: ${currency.toUpperCase()}. Only BDT and USD are supported.`,
      };
    }

    const storedMajor =
      typeof reqRec.requestedAmount === "number" && Number.isFinite(reqRec.requestedAmount)
        ? Math.max(0, reqRec.requestedAmount)
        : Math.max(0, Number(reqRec.requestedAmountBdt) || 0);
    const amountMinor =
      typeof reqRec.requestedAmountMinor === "number" &&
      Number.isFinite(reqRec.requestedAmountMinor) &&
      reqRec.requestedAmountMinor > 0
        ? Math.round(reqRec.requestedAmountMinor)
        : Math.round(storedMajor * 100);

    if (amountMinor <= 0) {
      return {
        httpStatus: 400,
        success: false,
        error: "Payment request amount must be greater than zero.",
      };
    }

    const stripe = params.stripeClientOverride ?? getStripeClient(env);
    if (!stripe) {
      return {
        httpStatus: 503,
        success: false,
        error: "Stripe card payments are not configured on the server.",
      };
    }

    // Retry-safe session reuse when an open session exists and total + currency are unchanged
    const createdMs = reqRec.stripeSessionCreatedAt ? Date.parse(reqRec.stripeSessionCreatedAt) : 0;
    const canReuseExisting =
      Boolean(reqRec.stripeSessionId) &&
      Boolean(reqRec.stripeSessionUrl) &&
      reqRec.stripePaymentStatus === "pending" &&
      reqRec.stripeExpectedAmountMinor === amountMinor &&
      reqRec.stripeExpectedCurrency === currency &&
      Number.isFinite(createdMs) &&
      Date.now() - createdMs < STRIPE_SESSION_REUSE_WINDOW_MS;

    if (canReuseExisting && reqRec.stripeSessionId && reqRec.stripeSessionUrl) {
      return {
        httpStatus: 200,
        success: true,
        sessionId: reqRec.stripeSessionId,
        url: reqRec.stripeSessionUrl,
        reused: true,
      };
    }

    const prevAttempt = Math.max(1, Number(reqRec.stripeSessionAttempt) || 1);
    const nextAttempt =
      reqRec.stripePaymentStatus === "expired" || reqRec.stripePaymentStatus === "failed"
        ? prevAttempt + 1
        : prevAttempt;

    const cleanOrigin = resolvePublicAppOrigin(params.origin, env);
    const encodedToken = encodeURIComponent(reqRec.token);
    const successUrl = `${cleanOrigin}/pay/${encodedToken}?stripe=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${cleanOrigin}/pay/${encodedToken}?stripe=cancel`;

    const displayRef = reqRec.requestRef || reqRec.orderId || reqRec.draftId || reqRec.id;
    const entity = order || draft;
    const customerEmail = String(
      order?.customerEmail || order?.email || draft?.customerEmail || draft?.email || ""
    ).trim();

    const lineItems = buildServerStripeLineItems({
      entity,
      order,
      paymentRequest: reqRec,
      currency,
      targetAmountMinor: amountMinor,
    });

    const idempotencyKey = `dslink_pr_${reqRec.id}_v${nextAttempt}_${amountMinor}_${currency}`;

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      payment_method_options: {
        card: {
          request_three_d_secure: "automatic",
        },
      },
      client_reference_id: displayRef,
        ...(customerEmail.includes("@") ? { customer_email: customerEmail } : {}),
        line_items: lineItems,
        metadata: {
          merchant: "DEV SPARK SOFT LIMITED (DSLink)",
          requestRef: displayRef,
          orderId: reqRec.orderId || "",
          draftId: reqRec.draftId || "",
          paymentRequestId: reqRec.id,
          ...(reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber
            ? {
                invoiceNumber: String(
                  reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber
                ),
              }
            : {}),
          paymentType: reqRec.paymentType,
          attempt: String(nextAttempt),
          expectedAmountMinor: String(amountMinor),
          expectedCurrency: currency,
        },
      success_url: successUrl,
      cancel_url: cancelUrl,
    };

    const session = await stripe.checkout.sessions.create(sessionParams, { idempotencyKey });

    const inferredLivemode =
      typeof (session as any).livemode === "boolean"
        ? Boolean((session as any).livemode)
        : inferLivemodeFromSecretKey(env);

    const nowIso = new Date().toISOString();
    reqRec.stripeSessionId = session.id;
    reqRec.stripeSessionUrl = session.url || undefined;
    reqRec.stripeSessionCreatedAt = nowIso;
    reqRec.stripeSessionAttempt = nextAttempt;
    reqRec.stripeExpectedAmountMinor = amountMinor;
    reqRec.stripeExpectedCurrency = currency;
    if (typeof inferredLivemode === "boolean") {
      reqRec.stripeExpectedLivemode = inferredLivemode;
    }
    reqRec.stripePaymentStatus = "pending";
    reqRec.updatedAt = nowIso;

    if (order) {
      order.stripeSessionId = session.id;
      order.stripeSessionUrl = session.url || undefined;
      order.stripeSessionCreatedAt = nowIso;
      order.stripeSessionAttempt = nextAttempt;
      order.stripeExpectedAmountMinor = amountMinor;
      order.stripeExpectedCurrency = currency;
      if (typeof inferredLivemode === "boolean") {
        order.stripeExpectedLivemode = inferredLivemode;
      }
      order.stripePaymentStatus = "pending";
    }

    if (params.onMutated) {
      await params.onMutated(reqRec, order);
    }

    return {
      httpStatus: 200,
      success: true,
      sessionId: session.id,
      url: session.url,
      reused: false,
    };
  })();

  inFlightSessionLocks.set(lockKey, task);
  try {
    return await task;
  } finally {
    inFlightSessionLocks.delete(lockKey);
  }
}

export interface CreateStripePaymentIntentResult {
  httpStatus: number;
  success: boolean;
  error?: string;
  paymentIntentId?: string;
  clientSecret?: string | null;
  publishableKey?: string;
  amountMinor?: number;
  currency?: string;
  reused?: boolean;
}

/**
 * Creates (or safely reuses) a Stripe PaymentIntent for embedded Stripe Elements inline card entry
 * on /pay/[token]. Strictly calculates amount and currency in integer minor units on the server.
 */
export async function createStripePaymentIntentForPaymentRequest(params: {
  paymentRequest: StripePaymentRequestLike | undefined;
  order: StripeOrderLike | undefined;
  draft?: any;
  env?: NodeJS.ProcessEnv;
  stripeClientOverride?: Stripe | null;
  onMutated?: (
    paymentRequest: StripePaymentRequestLike,
    order: StripeOrderLike | undefined
  ) => Promise<void> | void;
}): Promise<CreateStripePaymentIntentResult> {
  const env = params.env || process.env;

  if (!isStripeEnabled(env)) {
    return {
      httpStatus: 403,
      success: false,
      error: "Card payments via Stripe are currently disabled.",
    };
  }

  const reqRec = params.paymentRequest;
  const order = params.order;
  const draft = params.draft;
  if (!reqRec) {
    return {
      httpStatus: 404,
      success: false,
      error: "Payment request not found.",
    };
  }

  const lockKey = `pi:${reqRec.id}`;
  const existingLock = inFlightPaymentIntentLocks.get(lockKey);
  if (existingLock) {
    return existingLock;
  }

  const task = (async (): Promise<CreateStripePaymentIntentResult> => {
    if (reqRec.status === "paid") {
      return {
        httpStatus: 409,
        success: false,
        error: "এই পেমেন্ট লিংকের পেমেন্ট ইতিমধ্যে নিশ্চিত হয়েছে।",
      };
    }
    if (reqRec.status === "under_review") {
      return {
        httpStatus: 409,
        success: false,
        error: "আপনার পেমেন্ট রেফারেন্স ইতিমধ্যে যাচাই চলছে।",
      };
    }
    if (reqRec.status === "cod_selected") {
      return {
        httpStatus: 409,
        success: false,
        error: "এই অর্ডারের জন্য ক্যাশ অন ডেলিভারি নির্বাচিত হয়েছে।",
      };
    }
    if (reqRec.status === "expired" || reqRec.status === "revoked" || reqRec.status === "cancelled") {
      return {
        httpStatus: 410,
        success: false,
        error: "এই পেমেন্ট লিংকটি বর্তমানে উপলভ্য নয়।",
      };
    }

    const expMs = Date.parse(reqRec.expiresAt);
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return {
        httpStatus: 410,
        success: false,
        error: "এই পেমেন্ট লিংকটি বর্তমানে উপলভ্য নয়।",
      };
    }

    const currency = String(reqRec.currency || "bdt").trim().toLowerCase();
    if (!SUPPORTED_STRIPE_CURRENCIES.has(currency)) {
      return {
        httpStatus: 400,
        success: false,
        error: `Unsupported Stripe payment currency: ${currency.toUpperCase()}.`,
      };
    }

    const storedMajor =
      typeof reqRec.requestedAmount === "number" && Number.isFinite(reqRec.requestedAmount)
        ? Math.max(0, reqRec.requestedAmount)
        : Math.max(0, Number(reqRec.requestedAmountBdt) || 0);
    const amountMinor =
      typeof reqRec.requestedAmountMinor === "number" &&
      Number.isFinite(reqRec.requestedAmountMinor) &&
      reqRec.requestedAmountMinor > 0
        ? Math.round(reqRec.requestedAmountMinor)
        : Math.round(storedMajor * 100);

    if (amountMinor <= 0) {
      return {
        httpStatus: 400,
        success: false,
        error: "Payment amount must be greater than zero.",
      };
    }

    const stripe = params.stripeClientOverride ?? getStripeClient(env);
    if (!stripe) {
      return {
        httpStatus: 503,
        success: false,
        error: "Stripe card payments are not configured on the server.",
      };
    }

    const publishableKey = getStripePublishableKey(env);

    // Reuse an active PaymentIntent if amount and currency match
    const createdMs = reqRec.stripePaymentIntentCreatedAt
      ? Date.parse(reqRec.stripePaymentIntentCreatedAt)
      : 0;
    const canReuseIntent =
      Boolean(reqRec.stripePaymentIntentId) &&
      Boolean(reqRec.stripePaymentIntentClientSecret) &&
      reqRec.stripePaymentStatus === "pending" &&
      reqRec.stripeExpectedAmountMinor === amountMinor &&
      reqRec.stripeExpectedCurrency === currency &&
      Number.isFinite(createdMs) &&
      Date.now() - createdMs < STRIPE_SESSION_REUSE_WINDOW_MS;

    if (canReuseIntent && reqRec.stripePaymentIntentId && reqRec.stripePaymentIntentClientSecret) {
      return {
        httpStatus: 200,
        success: true,
        paymentIntentId: reqRec.stripePaymentIntentId,
        clientSecret: reqRec.stripePaymentIntentClientSecret,
        publishableKey,
        amountMinor,
        currency,
        reused: true,
      };
    }

    const prevAttempt = Math.max(1, Number(reqRec.stripeSessionAttempt) || 1);
    const nextAttempt =
      reqRec.stripePaymentStatus === "failed" ||
      reqRec.stripePaymentStatus === "expired" ||
      (reqRec.stripeExpectedAmountMinor && reqRec.stripeExpectedAmountMinor !== amountMinor)
        ? prevAttempt + 1
        : prevAttempt;

    const displayRef = reqRec.requestRef || reqRec.orderId || reqRec.draftId || reqRec.id;
    const customerEmail = String(
      order?.customerEmail || order?.email || draft?.customerEmail || draft?.email || ""
    ).trim();

    const idempotencyKey = `dslink_pi_${reqRec.id}_v${nextAttempt}_${amountMinor}_${currency}`;

    const piParams: Stripe.PaymentIntentCreateParams = {
      amount: amountMinor,
      currency,
      automatic_payment_methods: { enabled: true },
      payment_method_options: {
        card: {
          request_three_d_secure: "automatic",
        },
      },
      description: `DSLink Pay #${displayRef} (${reqRec.paymentType})`,
      ...(customerEmail.includes("@") ? { receipt_email: customerEmail } : {}),
      metadata: {
          merchant: "DEV SPARK SOFT LIMITED (DSLink)",
          requestRef: displayRef,
          orderId: reqRec.orderId || "",
          draftId: reqRec.draftId || "",
          paymentRequestId: reqRec.id,
          ...(reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber
            ? {
                invoiceNumber: String(
                  reqRec.invoiceNumber || order?.invoiceNumber || draft?.invoiceNumber
                ),
              }
            : {}),
          paymentType: reqRec.paymentType,
          attempt: String(nextAttempt),
          expectedAmountMinor: String(amountMinor),
          expectedCurrency: currency,
        },
    };
    let paymentIntent: Stripe.PaymentIntent;
    try {
      paymentIntent = await stripe.paymentIntents.create(piParams, { idempotencyKey });
    } catch (err: any) {
      console.error("[DSLink Stripe] PaymentIntent creation failed:", err?.message || err);
      const statusCode =
        typeof err?.statusCode === "number" && err.statusCode >= 400 && err.statusCode < 500
          ? err.statusCode
          : 502;
      return {
        httpStatus: statusCode,
        success: false,
        error:
          err?.raw?.message ||
          err?.message ||
          "Could not initialize card payment session. Please try again.",
      };
    }

    const inferredLivemode =
      typeof (paymentIntent as any).livemode === "boolean"
        ? Boolean((paymentIntent as any).livemode)
        : inferLivemodeFromSecretKey(env);

    const nowIso = new Date().toISOString();
    reqRec.stripePaymentIntentId = paymentIntent.id;
    reqRec.stripePaymentIntentClientSecret = paymentIntent.client_secret || undefined;
    reqRec.stripePaymentIntentCreatedAt = nowIso;
    reqRec.stripeSessionAttempt = nextAttempt;
    reqRec.stripeExpectedAmountMinor = amountMinor;
    reqRec.stripeExpectedCurrency = currency;
    if (typeof inferredLivemode === "boolean") {
      reqRec.stripeExpectedLivemode = inferredLivemode;
    }
    reqRec.stripePaymentStatus = "pending";
    reqRec.updatedAt = nowIso;

    if (order) {
      order.stripePaymentIntentId = paymentIntent.id;
      order.stripeExpectedAmountMinor = amountMinor;
      order.stripeExpectedCurrency = currency;
      if (typeof inferredLivemode === "boolean") {
        order.stripeExpectedLivemode = inferredLivemode;
      }
      order.stripePaymentStatus = "pending";
    }

    if (params.onMutated) {
      await params.onMutated(reqRec, order);
    }

    return {
      httpStatus: 200,
      success: true,
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret,
      publishableKey,
      amountMinor,
      currency,
      reused: false,
    };
  })();

  inFlightPaymentIntentLocks.set(lockKey, task);
  try {
    return await task;
  } finally {
    inFlightPaymentIntentLocks.delete(lockKey);
  }
}

export interface WebhookProcessResult {
  httpStatus: number;
  received: boolean;
  duplicate?: boolean;
  duplicateChargeReconciled?: boolean;
  handled?: boolean;
  action?: string;
  orderId?: string;
  paymentRequestId?: string;
  error?: string;
}

/**
 * Verifies Stripe webhook signature against the untouched raw Buffer body,
 * deduplicates events by event.id, and reconciles payment ONLY when payment_status === 'paid'
 * and the order ID, Checkout Session ID, amount_total, currency, and live/test mode match
 * the stored payment attempt.
 * Also safely reconciles a second successful charge for the same order without triggering
 * fulfillment twice or silently dropping the charge.
 */
export async function handleVerifiedStripeWebhook(params: {
  rawBody: Buffer | string;
  signatureHeader: string | undefined;
  findOrder: (orderId?: string, sessionId?: string) => StripeOrderLike | undefined;
  findPaymentRequest?: (
    paymentRequestId?: string,
    sessionId?: string
  ) => StripePaymentRequestLike | undefined;
  onPaymentRequestPaid?: (
    paymentRequest: StripePaymentRequestLike,
    order: StripeOrderLike | undefined,
    session: Stripe.Checkout.Session,
    eventId: string
  ) => Promise<StripeOrderLike | void> | StripeOrderLike | void;
  onOrderPaid?: (
    order: StripeOrderLike,
    session: Stripe.Checkout.Session,
    eventId: string
  ) => Promise<void> | void;
  processedEventIds: Set<string>;
  onPersist: (order: StripeOrderLike | null, eventId: string, action: string) => Promise<void> | void;
  env?: NodeJS.ProcessEnv;
  stripeClientOverride?: Stripe | null;
}): Promise<WebhookProcessResult> {
  const env = params.env || process.env;
  const webhookSecret = String(env.STRIPE_WEBHOOK_SECRET || "").trim();
  const signature = String(params.signatureHeader || "").trim();

  if (!webhookSecret) {
    return {
      httpStatus: 503,
      received: false,
      error: "Stripe webhook secret is not configured.",
    };
  }
  if (!signature) {
    return {
      httpStatus: 400,
      received: false,
      error: "Missing stripe-signature header.",
    };
  }

  const stripe =
    params.stripeClientOverride ??
    getStripeClient(env) ??
    new Stripe("sk_test_webhook_verify_only");

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(params.rawBody, signature, webhookSecret);
  } catch (err: any) {
    return {
      httpStatus: 400,
      received: false,
      error: `Webhook signature verification failed: ${err?.message || "invalid signature"}`,
    };
  }

  // Idempotent duplicate event guard
  if (params.processedEventIds.has(event.id)) {
    return {
      httpStatus: 200,
      received: true,
      duplicate: true,
      handled: false,
      action: "duplicate_ignored",
    };
  }

  const eventType = event.type;
  if (
    eventType === "checkout.session.completed" ||
    eventType === "checkout.session.async_payment_succeeded" ||
    eventType === "checkout.session.expired" ||
    eventType === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderIdFromMeta = (session.metadata?.orderId || "").trim() || undefined;
    const paymentRequestIdFromMeta = (session.metadata?.paymentRequestId || "").trim() || undefined;
    const paymentRequest = params.findPaymentRequest
      ? params.findPaymentRequest(paymentRequestIdFromMeta, session.id)
      : undefined;
    const order = params.findOrder(
      orderIdFromMeta || paymentRequest?.orderId || session.client_reference_id || undefined,
      session.id
    );

    if (!paymentRequest && !order) {
      params.processedEventIds.add(event.id);
      await params.onPersist(null, event.id, "order_not_found");
      return {
        httpStatus: 200,
        received: true,
        handled: false,
        action: "order_not_found",
        orderId: orderIdFromMeta,
        paymentRequestId: paymentRequestIdFromMeta,
      };
    }

    if (
      eventType === "checkout.session.expired" ||
      eventType === "checkout.session.async_payment_failed"
    ) {
      const failStatus = eventType === "checkout.session.expired" ? "expired" : "failed";
      // Out-of-order safety: never downgrade an already-paid payment request or order
      if (paymentRequest && paymentRequest.status !== "paid") {
        paymentRequest.stripePaymentStatus = failStatus;
        paymentRequest.lastStripeEventId = event.id;
        paymentRequest.updatedAt = new Date().toISOString();
      }
      if (order && !String(order.paymentStatus || "").toLowerCase().includes("paid")) {
        order.stripePaymentStatus = failStatus;
        order.lastStripeEventId = event.id;
      }
      params.processedEventIds.add(event.id);
      await params.onPersist(order || null, event.id, eventType);
      return {
        httpStatus: 200,
        received: true,
        handled: true,
        action: eventType,
        orderId: order?.orderId,
        paymentRequestId: paymentRequest?.id,
      };
    }

    // Confirm payment ONLY when payment_status === 'paid' (or async_payment_succeeded)
    const isPaidEvent =
      eventType === "checkout.session.async_payment_succeeded" ||
      session.payment_status === "paid";

    if (!isPaidEvent) {
      params.processedEventIds.add(event.id);
      await params.onPersist(order || null, event.id, "awaiting_async_payment");
      return {
        httpStatus: 200,
        received: true,
        handled: true,
        action: "awaiting_async_payment",
        orderId: order?.orderId,
        paymentRequestId: paymentRequest?.id,
      };
    }

    const eventLivemode =
      typeof event.livemode === "boolean"
        ? event.livemode
        : typeof (session as any).livemode === "boolean"
        ? Boolean((session as any).livemode)
        : undefined;
    const configuredKeyLivemode = inferLivemodeFromSecretKey(env);

    // DSLink Pay Payment Request reconciliation path (supports draft-backed, full, advance, remaining & subscription in BDT/USD)
    if (paymentRequest) {
      const storedMajor =
        typeof paymentRequest.requestedAmount === "number"
          ? paymentRequest.requestedAmount
          : Number(paymentRequest.requestedAmountBdt) || 0;
      const expectedAmount =
        typeof paymentRequest.stripeExpectedAmountMinor === "number"
          ? paymentRequest.stripeExpectedAmountMinor
          : typeof paymentRequest.requestedAmountMinor === "number"
          ? paymentRequest.requestedAmountMinor
          : Math.round(Math.max(0, storedMajor) * 100);
      const expectedCurrency = String(
        paymentRequest.stripeExpectedCurrency || paymentRequest.currency || "bdt"
      ).toLowerCase();
      const sessionCurrency = String(session.currency || "").toLowerCase();
      const expectedLivemode =
        typeof paymentRequest.stripeExpectedLivemode === "boolean"
          ? paymentRequest.stripeExpectedLivemode
          : configuredKeyLivemode;

      const livemodeMatches =
        typeof expectedLivemode === "boolean" && typeof eventLivemode === "boolean"
          ? eventLivemode === expectedLivemode
          : true;
      const orderAndReqMetaMatches =
        (!orderIdFromMeta || !paymentRequest.orderId || orderIdFromMeta === paymentRequest.orderId) &&
        (!paymentRequestIdFromMeta || paymentRequestIdFromMeta === paymentRequest.id);
      const amountMatches = session.amount_total === expectedAmount;
      const currencyMatches = sessionCurrency === expectedCurrency;

      // Check if paymentRequest is ALREADY paid:
      // - If it's the SAME session/payment_intent -> idempotent already_paid_noop
      // - If it's a SECOND distinct successful charge for the same order/payment request -> reconcile without triggering fulfillment twice!
      if (paymentRequest.status === "paid") {
        const incomingPi =
          typeof session.payment_intent === "string" ? session.payment_intent : undefined;
        const isDistinctSecondCharge =
          (paymentRequest.stripeSessionId && session.id !== paymentRequest.stripeSessionId) ||
          (incomingPi &&
            paymentRequest.stripePaymentIntentId &&
            incomingPi !== paymentRequest.stripePaymentIntentId);

        if (isDistinctSecondCharge && orderAndReqMetaMatches && amountMatches && currencyMatches && livemodeMatches) {
          const chargeRecord: StripeAdditionalChargeRecord = {
            eventId: event.id,
            sessionId: session.id,
            paymentIntentId: incomingPi,
            amountMinor: Number(session.amount_total) || expectedAmount,
            currency: sessionCurrency,
            livemode: Boolean(eventLivemode),
            reconciledAt: new Date().toISOString(),
          };
          if (!Array.isArray(paymentRequest.reconciledAdditionalCharges)) {
            paymentRequest.reconciledAdditionalCharges = [];
          }
          paymentRequest.reconciledAdditionalCharges.push(chargeRecord);
          paymentRequest.hasAdditionalChargeReconciled = true;
          paymentRequest.lastStripeEventId = event.id;
          paymentRequest.updatedAt = chargeRecord.reconciledAt;

          if (order) {
            if (!Array.isArray(order.reconciledAdditionalCharges)) {
              order.reconciledAdditionalCharges = [];
            }
            order.reconciledAdditionalCharges.push(chargeRecord);
            order.hasAdditionalChargeReconciled = true;
            order.lastStripeEventId = event.id;
          }

          params.processedEventIds.add(event.id);
          await params.onPersist(
            order || null,
            event.id,
            "second_charge_reconciled_no_double_fulfillment"
          );
          return {
            httpStatus: 200,
            received: true,
            duplicateChargeReconciled: true,
            handled: true,
            action: "second_charge_reconciled_no_double_fulfillment",
            orderId: order?.orderId || paymentRequest.orderId || undefined,
            paymentRequestId: paymentRequest.id,
          };
        }

        params.processedEventIds.add(event.id);
        await params.onPersist(order || null, event.id, "already_paid_noop");
        return {
          httpStatus: 200,
          received: true,
          duplicate: true,
          handled: false,
          action: "already_paid_noop",
          orderId: order?.orderId || paymentRequest.orderId || undefined,
          paymentRequestId: paymentRequest.id,
        };
      }

      const sessionMatchesRequest =
        (!paymentRequest.stripeSessionId || paymentRequest.stripeSessionId === session.id) &&
        orderAndReqMetaMatches;

      if (!sessionMatchesRequest || !amountMatches || !currencyMatches || !livemodeMatches) {
        params.processedEventIds.add(event.id);
        paymentRequest.stripePaymentStatus = "mismatch_flagged";
        paymentRequest.lastStripeEventId = event.id;
        paymentRequest.updatedAt = new Date().toISOString();
        if (order) {
          order.stripePaymentStatus = "mismatch_flagged";
          order.lastStripeEventId = event.id;
        }
        await params.onPersist(order || null, event.id, "verification_mismatch");
        return {
          httpStatus: 400,
          received: false,
          handled: false,
          action: "verification_mismatch",
          orderId: order?.orderId || paymentRequest.orderId || undefined,
          paymentRequestId: paymentRequest.id,
          error:
            "Stripe session ID, order ID, amount, currency, or live/test mode did not match stored payment request.",
        };
      }

      const nowIso = new Date().toISOString();
      paymentRequest.stripeSessionId = session.id;
      paymentRequest.stripePaymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : undefined;
      paymentRequest.stripePaymentStatus = "paid";
      paymentRequest.lastStripeEventId = event.id;
      paymentRequest.updatedAt = nowIso;

      let finalOrder: StripeOrderLike | undefined = order;
      if (params.onPaymentRequestPaid) {
        const returned = await params.onPaymentRequestPaid(
          paymentRequest,
          order,
          session,
          event.id
        );
        if (returned) finalOrder = returned;
      }

      if (finalOrder) {
        finalOrder.stripeSessionId = session.id;
        finalOrder.stripePaymentIntentId = paymentRequest.stripePaymentIntentId;
        finalOrder.stripePaymentStatus = "paid";
        finalOrder.stripePaidAt = paymentRequest.updatedAt;
        finalOrder.lastStripeEventId = event.id;
      }

      params.processedEventIds.add(event.id);
      await params.onPersist(finalOrder || null, event.id, "payment_request_confirmed");
      return {
        httpStatus: 200,
        received: true,
        handled: true,
        action: "payment_request_confirmed",
        orderId: finalOrder?.orderId || paymentRequest.orderId || undefined,
        paymentRequestId: paymentRequest.id,
      };
    }

    if (!order) {
      params.processedEventIds.add(event.id);
      await params.onPersist(null, event.id, "order_not_found");
      return {
        httpStatus: 200,
        received: true,
        handled: false,
        action: "order_not_found",
        orderId: orderIdFromMeta,
      };
    }

    // Direct order reconciliation path
    const expectedAmount =
      typeof order.stripeExpectedAmountMinor === "number"
        ? order.stripeExpectedAmountMinor
        : computeAuthoritativeStripeAmount(order).amountMinor;
    const expectedCurrency = String(
      order.stripeExpectedCurrency || order.currency || "bdt"
    ).toLowerCase();
    const sessionCurrency = String(session.currency || "").toLowerCase();
    const expectedLivemode =
      typeof order.stripeExpectedLivemode === "boolean"
        ? order.stripeExpectedLivemode
        : configuredKeyLivemode;

    const livemodeMatches =
      typeof expectedLivemode === "boolean" && typeof eventLivemode === "boolean"
        ? eventLivemode === expectedLivemode
        : true;
    const orderMetaMatches = !orderIdFromMeta || orderIdFromMeta === order.orderId;
    const amountMatches = session.amount_total === expectedAmount;
    const currencyMatches = sessionCurrency === expectedCurrency;

    // Check if direct order is ALREADY paid:
    // Reconcile a second distinct successful charge without triggering fulfillment twice!
    if (String(order.paymentStatus || "").toLowerCase().includes("paid")) {
      const incomingPi =
        typeof session.payment_intent === "string" ? session.payment_intent : undefined;
      const isDistinctSecondCharge =
        (order.stripeSessionId && session.id !== order.stripeSessionId) ||
        (incomingPi && order.stripePaymentIntentId && incomingPi !== order.stripePaymentIntentId);

      if (isDistinctSecondCharge && orderMetaMatches && amountMatches && currencyMatches && livemodeMatches) {
        const chargeRecord: StripeAdditionalChargeRecord = {
          eventId: event.id,
          sessionId: session.id,
          paymentIntentId: incomingPi,
          amountMinor: Number(session.amount_total) || expectedAmount,
          currency: sessionCurrency,
          livemode: Boolean(eventLivemode),
          reconciledAt: new Date().toISOString(),
        };
        if (!Array.isArray(order.reconciledAdditionalCharges)) {
          order.reconciledAdditionalCharges = [];
        }
        order.reconciledAdditionalCharges.push(chargeRecord);
        order.hasAdditionalChargeReconciled = true;
        order.lastStripeEventId = event.id;

        params.processedEventIds.add(event.id);
        await params.onPersist(
          order,
          event.id,
          "second_charge_reconciled_no_double_fulfillment"
        );
        return {
          httpStatus: 200,
          received: true,
          duplicateChargeReconciled: true,
          handled: true,
          action: "second_charge_reconciled_no_double_fulfillment",
          orderId: order.orderId,
        };
      }

      params.processedEventIds.add(event.id);
      await params.onPersist(order, event.id, "already_paid_noop");
      return {
        httpStatus: 200,
        received: true,
        duplicate: true,
        handled: false,
        action: "already_paid_noop",
        orderId: order.orderId,
      };
    }

    const sessionMatchesOrder =
      (!order.stripeSessionId || order.stripeSessionId === session.id) && orderMetaMatches;

    if (!sessionMatchesOrder || !amountMatches || !currencyMatches || !livemodeMatches) {
      params.processedEventIds.add(event.id);
      order.stripePaymentStatus = "mismatch_flagged";
      order.lastStripeEventId = event.id;
      await params.onPersist(order, event.id, "verification_mismatch");
      return {
        httpStatus: 400,
        received: false,
        handled: false,
        action: "verification_mismatch",
        orderId: order.orderId,
        error:
          "Stripe session ID, order ID, amount, currency, or live/test mode did not match stored order.",
      };
    }

    const nowIso = new Date().toISOString();
    order.paymentMethod = "stripe";
    order.paymentStatus = "Paid (Stripe Verified)";
    order.status = "Confirmed";
    order.stripeSessionId = session.id;
    order.stripePaymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : undefined;
    order.stripePaymentStatus = "paid";
    order.stripePaidAt = nowIso;
    order.lastStripeEventId = event.id;
    order.trxId = order.stripePaymentIntentId || session.id;

    if (params.onOrderPaid) {
      await params.onOrderPaid(order, session, event.id);
    }

    params.processedEventIds.add(event.id);
    await params.onPersist(order, event.id, "payment_confirmed");
    return {
      httpStatus: 200,
      received: true,
      handled: true,
      action: "payment_confirmed",
      orderId: order.orderId,
    };
  }

  // Embedded Stripe Elements PaymentIntent lifecycle events
  if (
    eventType === "payment_intent.succeeded" ||
    eventType === "payment_intent.payment_failed" ||
    eventType === "payment_intent.canceled"
  ) {
    const pi = event.data.object as Stripe.PaymentIntent;
    const orderIdFromMeta = (pi.metadata?.orderId || "").trim() || undefined;
    const paymentRequestIdFromMeta = (pi.metadata?.paymentRequestId || "").trim() || undefined;
    const paymentRequest = params.findPaymentRequest
      ? params.findPaymentRequest(paymentRequestIdFromMeta, pi.id)
      : undefined;
    const order = params.findOrder(
      orderIdFromMeta || paymentRequest?.orderId || undefined,
      pi.id
    );

    if (!paymentRequest && !order) {
      params.processedEventIds.add(event.id);
      await params.onPersist(null, event.id, "order_not_found");
      return {
        httpStatus: 200,
        received: true,
        handled: false,
        action: "order_not_found",
        orderId: orderIdFromMeta,
        paymentRequestId: paymentRequestIdFromMeta,
      };
    }

    if (eventType === "payment_intent.payment_failed" || eventType === "payment_intent.canceled") {
      const failStatus = eventType === "payment_intent.canceled" ? "expired" : "failed";
      if (paymentRequest && paymentRequest.status !== "paid") {
        paymentRequest.stripePaymentStatus = failStatus;
        paymentRequest.lastStripeEventId = event.id;
        paymentRequest.updatedAt = new Date().toISOString();
      }
      if (order && !String(order.paymentStatus || "").toLowerCase().includes("paid")) {
        order.stripePaymentStatus = failStatus;
        order.lastStripeEventId = event.id;
      }
      params.processedEventIds.add(event.id);
      await params.onPersist(order || null, event.id, eventType);
      return {
        httpStatus: 200,
        received: true,
        handled: true,
        action: eventType,
        orderId: order?.orderId,
        paymentRequestId: paymentRequest?.id,
      };
    }

    const eventLivemode =
      typeof event.livemode === "boolean"
        ? event.livemode
        : typeof (pi as any).livemode === "boolean"
        ? Boolean((pi as any).livemode)
        : undefined;
    const configuredKeyLivemode = inferLivemodeFromSecretKey(env);
    const piAmountReceived = Number(pi.amount_received || pi.amount || 0);
    const piCurrency = String(pi.currency || "").toLowerCase();

    if (paymentRequest) {
      const storedMajor =
        typeof paymentRequest.requestedAmount === "number"
          ? paymentRequest.requestedAmount
          : Number(paymentRequest.requestedAmountBdt) || 0;
      const expectedAmount =
        typeof paymentRequest.stripeExpectedAmountMinor === "number"
          ? paymentRequest.stripeExpectedAmountMinor
          : typeof paymentRequest.requestedAmountMinor === "number"
          ? paymentRequest.requestedAmountMinor
          : Math.round(Math.max(0, storedMajor) * 100);
      const expectedCurrency = String(
        paymentRequest.stripeExpectedCurrency || paymentRequest.currency || "bdt"
      ).toLowerCase();
      const expectedLivemode =
        typeof paymentRequest.stripeExpectedLivemode === "boolean"
          ? paymentRequest.stripeExpectedLivemode
          : configuredKeyLivemode;

      const livemodeMatches =
        typeof expectedLivemode === "boolean" && typeof eventLivemode === "boolean"
          ? eventLivemode === expectedLivemode
          : true;
      const orderAndReqMetaMatches =
        (!orderIdFromMeta || !paymentRequest.orderId || orderIdFromMeta === paymentRequest.orderId) &&
        (!paymentRequestIdFromMeta || paymentRequestIdFromMeta === paymentRequest.id);
      const amountMatches = piAmountReceived === expectedAmount;
      const currencyMatches = piCurrency === expectedCurrency;

      if (paymentRequest.status === "paid") {
        const isDistinctSecondCharge =
          Boolean(paymentRequest.stripePaymentIntentId) &&
          paymentRequest.stripePaymentIntentId !== pi.id;
        if (isDistinctSecondCharge && orderAndReqMetaMatches && amountMatches && currencyMatches && livemodeMatches) {
          const chargeRecord: StripeAdditionalChargeRecord = {
            eventId: event.id,
            sessionId: pi.id,
            paymentIntentId: pi.id,
            amountMinor: piAmountReceived,
            currency: piCurrency,
            livemode: Boolean(eventLivemode),
            reconciledAt: new Date().toISOString(),
          };
          paymentRequest.reconciledAdditionalCharges = [
            ...(paymentRequest.reconciledAdditionalCharges || []),
            chargeRecord,
          ];
          paymentRequest.hasAdditionalChargeReconciled = true;
          paymentRequest.lastStripeEventId = event.id;
          paymentRequest.updatedAt = chargeRecord.reconciledAt;
          if (order) {
            order.reconciledAdditionalCharges = [
              ...(order.reconciledAdditionalCharges || []),
              chargeRecord,
            ];
            order.hasAdditionalChargeReconciled = true;
            order.lastStripeEventId = event.id;
          }
          params.processedEventIds.add(event.id);
          await params.onPersist(order || null, event.id, "second_charge_reconciled_no_double_fulfillment");
          return {
            httpStatus: 200,
            received: true,
            duplicateChargeReconciled: true,
            handled: true,
            action: "second_charge_reconciled_no_double_fulfillment",
            orderId: order?.orderId || paymentRequest.orderId || undefined,
            paymentRequestId: paymentRequest.id,
          };
        }
        params.processedEventIds.add(event.id);
        await params.onPersist(order || null, event.id, "already_paid_noop");
        return {
          httpStatus: 200,
          received: true,
          duplicate: true,
          handled: false,
          action: "already_paid_noop",
          orderId: order?.orderId || paymentRequest.orderId || undefined,
          paymentRequestId: paymentRequest.id,
        };
      }

      const piMatchesRequest =
        (!paymentRequest.stripePaymentIntentId || paymentRequest.stripePaymentIntentId === pi.id) &&
        orderAndReqMetaMatches;

      if (!piMatchesRequest || !amountMatches || !currencyMatches || !livemodeMatches) {
        params.processedEventIds.add(event.id);
        paymentRequest.stripePaymentStatus = "mismatch_flagged";
        paymentRequest.lastStripeEventId = event.id;
        paymentRequest.updatedAt = new Date().toISOString();
        if (order) {
          order.stripePaymentStatus = "mismatch_flagged";
          order.lastStripeEventId = event.id;
        }
        await params.onPersist(order || null, event.id, "verification_mismatch");
        return {
          httpStatus: 400,
          received: false,
          handled: false,
          action: "verification_mismatch",
          orderId: order?.orderId || paymentRequest.orderId || undefined,
          paymentRequestId: paymentRequest.id,
          error: "Stripe PaymentIntent ID, amount, currency, or live/test mode did not match stored payment request.",
        };
      }

      const nowIso = new Date().toISOString();
      paymentRequest.stripePaymentIntentId = pi.id;
      paymentRequest.stripePaymentStatus = "paid";
      paymentRequest.lastStripeEventId = event.id;
      paymentRequest.updatedAt = nowIso;

      // Adapt PaymentIntent into session-like payload for unified onPaymentRequestPaid callback
      const syntheticSession = {
        id: pi.id,
        payment_intent: pi.id,
        amount_total: piAmountReceived,
        currency: piCurrency,
        payment_status: "paid",
        metadata: pi.metadata,
      } as unknown as Stripe.Checkout.Session;

      let finalOrder: StripeOrderLike | undefined = order;
      if (params.onPaymentRequestPaid) {
        const returned = await params.onPaymentRequestPaid(
          paymentRequest,
          order,
          syntheticSession,
          event.id
        );
        if (returned) finalOrder = returned;
      }

      if (finalOrder) {
        finalOrder.stripePaymentIntentId = pi.id;
        finalOrder.stripePaymentStatus = "paid";
        finalOrder.stripePaidAt = nowIso;
        finalOrder.lastStripeEventId = event.id;
      }

      params.processedEventIds.add(event.id);
      await params.onPersist(finalOrder || null, event.id, "payment_intent_confirmed");
      return {
        httpStatus: 200,
        received: true,
        handled: true,
        action: "payment_intent_confirmed",
        orderId: finalOrder?.orderId || paymentRequest.orderId || undefined,
        paymentRequestId: paymentRequest.id,
      };
    }
  }

  params.processedEventIds.add(event.id);
  await params.onPersist(null, event.id, `ignored_${eventType}`);
  return {
    httpStatus: 200,
    received: true,
    handled: false,
    action: `ignored_${eventType}`,
  };
}
