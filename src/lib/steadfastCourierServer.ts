import crypto from 'crypto';
import type { Express, Request, Response } from 'express';

export type SteadfastMilestone =
  | 'Parcel Booked'
  | 'Pickup Requested'
  | 'Picked Up'
  | 'In Transit'
  | 'Delivered'
  | 'Returned';

export interface SteadfastShipmentEvent {
  milestone: SteadfastMilestone;
  providerStatus?: string;
  note: string;
  actor: string;
  timestamp: string;
}

export interface SteadfastShipmentRecord {
  provider: 'steadfast';
  merchantInvoice: string;
  consignmentId?: string;
  trackingCode?: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmountBdt: number;
  deliveryType: 0 | 1;
  bookingState: 'booked' | 'timeout_pending_reconcile';
  milestone: SteadfastMilestone;
  providerStatus: string;
  pickupMode: 'merchant_portal_confirmation';
  pickupRequestedAt?: string;
  pickedUpAt?: string;
  pickupReference?: string;
  pickupRiderNote?: string;
  bookedAt: string;
  lastSyncedAt?: string;
  events: SteadfastShipmentEvent[];
}

export interface SteadfastOrderLike {
  id: string;
  orderRef: string;
  source: 'main' | 'retailer';
  countryIso2: string;
  isRental: boolean;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress: string;
  productName: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  orderTotalBdt: number;
  paidBdt: number;
  remainingCodBdt?: number;
  steadfast?: SteadfastShipmentRecord;
}

export interface SteadfastEligibilityResult {
  eligible: boolean;
  reason?: string;
  merchantInvoice: string;
  normalizedPhone: string;
  recipientName: string;
  recipientAddress: string;
  codAmountBdt: number;
  isPrepaid: boolean;
  isCod: boolean;
  warnings: string[];
}

export type SteadfastFetchFn = (
  url: string,
  init?: RequestInit
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export interface SteadfastClientConfig {
  apiKey: string;
  apiSecret: string;
  baseUrl: string;
  webhookToken: string;
  timeoutMs: number;
  fetchImpl: SteadfastFetchFn;
}

export function getSteadfastConfigFromEnv(
  overrides?: Partial<SteadfastClientConfig>
): SteadfastClientConfig {
  const baseUrl = String(
    overrides?.baseUrl ||
      process.env.STEADFAST_API_BASE_URL ||
      'https://portal.packzy.com/api/v1'
  )
    .trim()
    .replace(/\/+$/, '');

  return {
    apiKey: String(overrides?.apiKey ?? process.env.STEADFAST_API_KEY ?? '').trim(),
    apiSecret: String(overrides?.apiSecret ?? process.env.STEADFAST_API_SECRET ?? '').trim(),
    baseUrl,
    webhookToken: String(
      overrides?.webhookToken ?? process.env.STEADFAST_WEBHOOK_TOKEN ?? ''
    ).trim(),
    timeoutMs: overrides?.timeoutMs ?? 12000,
    fetchImpl:
      overrides?.fetchImpl ||
      ((url, init) => fetch(url, init) as Promise<{ ok: boolean; status: number; text: () => Promise<string> }>),
  };
}

export function isSteadfastConfigured(cfg?: SteadfastClientConfig): boolean {
  const c = cfg || getSteadfastConfigFromEnv();
  return Boolean(c.apiKey && c.apiSecret);
}

/**
 * Normalizes Bangladesh mobile phone numbers into Steadfast's required 11-digit format (01XXXXXXXXX).
 */
export function normalizeBangladeshPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('88') && digits.length === 13) {
    return digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `0${digits}`;
  }
  return digits;
}

export function isValidBangladeshMobile(phone11: string): boolean {
  return /^01[3-9]\d{8}$/.test(phone11);
}

export function buildSteadfastMerchantInvoice(orderRef: string): string {
  const clean = String(orderRef || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 42);
  return `DSL-SF-${clean || 'ORD'}`;
}

export function mapSteadfastProviderStatusToMilestone(
  providerStatus: string,
  existingMilestone?: SteadfastMilestone
): SteadfastMilestone {
  const s = String(providerStatus || '').trim().toLowerCase();
  if (
    s === 'delivered' ||
    s === 'delivered_approval_pending' ||
    s === 'partial_delivered' ||
    s === 'partial_delivered_approval_pending'
  ) {
    return 'Delivered';
  }
  if (
    s === 'cancelled' ||
    s === 'cancelled_approval_pending' ||
    s === 'returned' ||
    s === 'return'
  ) {
    return 'Returned';
  }
  if (
    s === 'in_transit' ||
    s === 'transit' ||
    s === 'out_for_delivery' ||
    s === 'hold'
  ) {
    return 'In Transit';
  }
  if (s === 'picked_up' || s === 'picked') {
    return 'Picked Up';
  }
  if (s === 'pickup_requested') {
    return 'Pickup Requested';
  }
  // Steadfast returns "in_review" or "pending" immediately after create_order
  if (existingMilestone === 'Pickup Requested' || existingMilestone === 'Picked Up') {
    return existingMilestone;
  }
  return 'Parcel Booked';
}

/**
 * Server-authoritative eligibility & COD calculation for Bangladesh Steadfast bookings.
 * - Rejects non-Bangladesh orders (must use DHL Express / FedEx).
 * - Rejects unverified manual payments (Bangla QR / bank transfer pending review) and unpaid rentals.
 * - Sets COD = 0 for fully prepaid orders.
 * - Computes exact collectible COD balance for eligible BD purchase COD orders.
 */
export function evaluateSteadfastOrderEligibility(
  order: SteadfastOrderLike,
  overrides?: {
    recipientName?: string;
    recipientPhone?: string;
    recipientAddress?: string;
  }
): SteadfastEligibilityResult {
  const warnings: string[] = [];
  const country = String(order.countryIso2 || '').trim().toUpperCase();
  const recipientName = String(overrides?.recipientName ?? order.customerName ?? '').trim();
  const normalizedPhone = normalizeBangladeshPhone(
    overrides?.recipientPhone ?? order.customerPhone ?? ''
  );
  const recipientAddress = String(
    overrides?.recipientAddress ?? order.deliveryAddress ?? ''
  ).trim();
  const merchantInvoice =
    order.steadfast?.merchantInvoice || buildSteadfastMerchantInvoice(order.orderRef || order.id);

  const methodLower = String(order.paymentMethod || '').trim().toLowerCase();
  const statusLower = String(order.paymentStatus || '').trim().toLowerCase();
  const fulfillmentLower = String(order.fulfillmentStatus || '').trim().toLowerCase();

  const isCodMethod =
    methodLower === 'cod' ||
    methodLower.includes('cash on delivery') ||
    methodLower.includes('cod');
  const isPaid =
    statusLower === 'paid' ||
    statusLower === 'verified paid' ||
    statusLower === 'completed' ||
    statusLower === 'succeeded';
  const isManualPending =
    statusLower === 'pending_verification' ||
    statusLower === 'pending verification' ||
    statusLower === 'under_review' ||
    statusLower === 'under review' ||
    statusLower === 'awaiting payment' ||
    statusLower === 'awaiting_payment' ||
    statusLower === 'unpaid';
  const isPartiallyPaidAdvance =
    statusLower.includes('advance') ||
    statusLower.includes('partial') ||
    (order.paidBdt > 0 && order.paidBdt < order.orderTotalBdt);

  if (country !== 'BD') {
    return {
      eligible: false,
      reason: `Steadfast Courier is only available for Bangladesh (BD) orders. International order (${country || 'INTL'}) must use DHL Express / FedEx.`,
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: isPaid,
      isCod: isCodMethod,
      warnings,
    };
  }

  if (fulfillmentLower === 'cancelled' || fulfillmentLower === 'refunded' || statusLower === 'refunded') {
    return {
      eligible: false,
      reason: 'Cancelled or refunded orders cannot be booked with Steadfast Courier.',
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: false,
      isCod: false,
      warnings,
    };
  }

  if (!recipientName || recipientName.length < 2) {
    return {
      eligible: false,
      reason: 'Recipient full name is required before booking Steadfast consignment.',
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: isPaid,
      isCod: isCodMethod,
      warnings,
    };
  }

  if (!isValidBangladeshMobile(normalizedPhone)) {
    return {
      eligible: false,
      reason: `Valid 11-digit Bangladesh mobile number (01XXXXXXXXX) is required. Got "${normalizedPhone || 'empty'}".`,
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: isPaid,
      isCod: isCodMethod,
      warnings,
    };
  }

  if (!recipientAddress || recipientAddress.length < 6) {
    return {
      eligible: false,
      reason: 'Complete Bangladesh delivery address is required before booking Steadfast consignment.',
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: isPaid,
      isCod: isCodMethod,
      warnings,
    };
  }

  // Rental orders strictly exclude COD and require verified payment first
  if (order.isRental) {
    if (!isPaid) {
      return {
        eligible: false,
        reason:
          'Rental orders exclude Cash on Delivery and require verified advance payment before courier booking.',
        merchantInvoice,
        normalizedPhone,
        recipientName,
        recipientAddress,
        codAmountBdt: 0,
        isPrepaid: false,
        isCod: false,
        warnings,
      };
    }
    return {
      eligible: true,
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: true,
      isCod: false,
      warnings,
    };
  }

  // Fully prepaid purchase order -> COD amount MUST be 0
  if (isPaid) {
    return {
      eligible: true,
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: 0,
      isPrepaid: true,
      isCod: false,
      warnings,
    };
  }

  // Eligible Bangladesh purchase COD order (either full COD or remaining balance after verified 30% advance)
  if (isCodMethod || statusLower === 'cod pending delivery' || isPartiallyPaidAdvance) {
    // If customer chose manual advance (e.g. 30% Bangla QR) and it's still pending review (paidBdt === 0 and not pure COD), block!
    if (!isCodMethod && isManualPending && order.paidBdt <= 0) {
      return {
        eligible: false,
        reason:
          'Manual payment is still awaiting admin verification. Verify payment before booking Steadfast Courier.',
        merchantInvoice,
        normalizedPhone,
        recipientName,
        recipientAddress,
        codAmountBdt: 0,
        isPrepaid: false,
        isCod: false,
        warnings,
      };
    }

    const derivedCod =
      typeof order.remainingCodBdt === 'number' && order.remainingCodBdt >= 0
        ? Math.round(order.remainingCodBdt)
        : Math.max(0, Math.round(order.orderTotalBdt - Math.max(0, order.paidBdt || 0)));

    if (derivedCod > 0) {
      warnings.push(`Steadfast will collect ৳${derivedCod.toLocaleString('en-US')} COD on delivery.`);
    }

    return {
      eligible: true,
      merchantInvoice,
      normalizedPhone,
      recipientName,
      recipientAddress,
      codAmountBdt: derivedCod,
      isPrepaid: derivedCod === 0,
      isCod: derivedCod > 0,
      warnings,
    };
  }

  // Non-COD manual payment still unverified -> block booking
  return {
    eligible: false,
    reason:
      'Order payment has not been verified yet. Verify manual Bangla QR / Bank Transfer payment before booking Steadfast Courier.',
    merchantInvoice,
    normalizedPhone,
    recipientName,
    recipientAddress,
    codAmountBdt: 0,
    isPrepaid: false,
    isCod: false,
    warnings,
  };
}

// Per-order in-flight mutex to eliminate duplicate bookings on double-click / concurrent retries
const inFlightBookings = new Set<string>();

async function steadfastApiRequest(
  cfg: SteadfastClientConfig,
  method: 'GET' | 'POST',
  endpointPath: string,
  body?: Record<string, any>
): Promise<{
  ok: boolean;
  timedOut?: boolean;
  httpStatus: number;
  data?: any;
  error?: string;
}> {
  if (!cfg.apiKey || !cfg.apiSecret) {
    return {
      ok: false,
      httpStatus: 503,
      error:
        'Steadfast Courier API credentials (STEADFAST_API_KEY / STEADFAST_API_SECRET) are not configured on the server.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const res = await cfg.fetchImpl(`${cfg.baseUrl}${endpointPath}`, {
      method,
      headers: {
        'Api-Key': cfg.apiKey,
        'Secret-Key': cfg.apiSecret,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const rawText = await res.text();
    let parsed: any = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = { raw: rawText.slice(0, 200) };
    }
    if (!res.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        data: parsed,
        error:
          parsed?.message ||
          parsed?.errors?.invoice?.[0] ||
          `Steadfast API returned HTTP ${res.status}`,
      };
    }
    return { ok: true, httpStatus: res.status, data: parsed };
  } catch (err: any) {
    const isAbort =
      err?.name === 'AbortError' ||
      String(err?.message || '').toLowerCase().includes('timeout') ||
      String(err?.message || '').toLowerCase().includes('abort');
    return {
      ok: false,
      timedOut: isAbort,
      httpStatus: isAbort ? 504 : 502,
      error: isAbort
        ? 'Steadfast API request timed out. Reconcile by merchant invoice before retrying to prevent duplicate booking.'
        : 'Could not reach Steadfast Courier API. Please retry shortly.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function reconcileSteadfastByInvoice(
  order: SteadfastOrderLike,
  cfg?: SteadfastClientConfig,
  actor = 'admin'
): Promise<{
  found: boolean;
  shipment?: SteadfastShipmentRecord;
  providerStatus?: string;
  error?: string;
}> {
  const clientCfg = cfg || getSteadfastConfigFromEnv();
  const invoice =
    order.steadfast?.merchantInvoice || buildSteadfastMerchantInvoice(order.orderRef || order.id);

  const res = await steadfastApiRequest(
    clientCfg,
    'GET',
    `/status_by_invoice/${encodeURIComponent(invoice)}`
  );

  if (!res.ok) {
    return { found: false, error: res.error };
  }

  const deliveryStatus = String(
    res.data?.delivery_status || res.data?.consignment?.status || ''
  ).trim();
  const consignment = res.data?.consignment;

  if (!deliveryStatus && !consignment?.consignment_id) {
    return { found: false, error: 'No existing Steadfast consignment found for this invoice.' };
  }

  const now = new Date().toISOString();
  const existing = order.steadfast;
  const milestone = mapSteadfastProviderStatusToMilestone(
    deliveryStatus || 'in_review',
    existing?.milestone
  );

  const shipment: SteadfastShipmentRecord = {
    provider: 'steadfast',
    merchantInvoice: invoice,
    consignmentId:
      String(consignment?.consignment_id || res.data?.consignment_id || existing?.consignmentId || '').trim() ||
      undefined,
    trackingCode:
      String(consignment?.tracking_code || res.data?.tracking_code || existing?.trackingCode || '').trim() ||
      undefined,
    recipientName: existing?.recipientName || order.customerName,
    recipientPhone: existing?.recipientPhone || normalizeBangladeshPhone(order.customerPhone),
    recipientAddress: existing?.recipientAddress || order.deliveryAddress,
    codAmountBdt:
      typeof existing?.codAmountBdt === 'number'
        ? existing.codAmountBdt
        : Number(consignment?.cod_amount || 0),
    deliveryType: existing?.deliveryType ?? 0,
    bookingState: 'booked',
    milestone,
    providerStatus: deliveryStatus || existing?.providerStatus || 'in_review',
    pickupMode: 'merchant_portal_confirmation',
    pickupRequestedAt: existing?.pickupRequestedAt,
    pickedUpAt: existing?.pickedUpAt,
    pickupReference: existing?.pickupReference,
    pickupRiderNote: existing?.pickupRiderNote,
    bookedAt: existing?.bookedAt || now,
    lastSyncedAt: now,
    events: [
      ...(existing?.events || []),
      {
        milestone,
        providerStatus: deliveryStatus || 'reconciled',
        note: `Reconciled existing Steadfast consignment by invoice ${invoice}`,
        actor,
        timestamp: now,
      },
    ],
  };

  return { found: true, shipment, providerStatus: deliveryStatus };
}

export async function bookSteadfastParcelForOrder(params: {
  order: SteadfastOrderLike;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  note?: string;
  deliveryType?: 0 | 1;
  actor?: string;
  config?: SteadfastClientConfig;
}): Promise<{
  ok: boolean;
  httpStatus: number;
  alreadyBooked?: boolean;
  reconciled?: boolean;
  shipment?: SteadfastShipmentRecord;
  error?: string;
}> {
  const { order, note, deliveryType = 0, actor = 'admin' } = params;
  const cfg = params.config || getSteadfastConfigFromEnv();
  const lockKey = `${order.source}:${order.id}`;

  // 1. Idempotency: if already booked with consignmentId or trackingCode, never create duplicate
  if (
    order.steadfast &&
    order.steadfast.bookingState === 'booked' &&
    (order.steadfast.consignmentId || order.steadfast.trackingCode)
  ) {
    return {
      ok: true,
      httpStatus: 200,
      alreadyBooked: true,
      shipment: order.steadfast,
    };
  }

  // 2. Concurrent in-flight lock
  if (inFlightBookings.has(lockKey)) {
    return {
      ok: false,
      httpStatus: 409,
      error: 'A Steadfast booking request is already in progress for this order. Please wait.',
    };
  }

  // 3. Server-side eligibility & COD calculation
  const eligibility = evaluateSteadfastOrderEligibility(order, {
    recipientName: params.recipientName,
    recipientPhone: params.recipientPhone,
    recipientAddress: params.recipientAddress,
  });

  if (!eligibility.eligible) {
    return {
      ok: false,
      httpStatus: 400,
      error: eligibility.reason || 'Order is not eligible for Steadfast Courier booking.',
    };
  }

  inFlightBookings.add(lockKey);
  try {
    // 4. If a previous attempt timed out, ALWAYS reconcile via /status_by_invoice first!
    if (order.steadfast?.bookingState === 'timeout_pending_reconcile') {
      const reconciled = await reconcileSteadfastByInvoice(order, cfg, actor);
      if (reconciled.found && reconciled.shipment) {
        return {
          ok: true,
          httpStatus: 200,
          reconciled: true,
          shipment: reconciled.shipment,
        };
      }
    }

    const payload = {
      invoice: eligibility.merchantInvoice,
      recipient_name: eligibility.recipientName,
      recipient_phone: eligibility.normalizedPhone,
      recipient_address: eligibility.recipientAddress,
      cod_amount: eligibility.codAmountBdt,
      recipient_email: order.customerEmail || undefined,
      item_description: order.productName || 'Starlink Hardware Kit',
      note: (note || `DSLink Order ${order.orderRef}`).slice(0, 220),
      delivery_type: deliveryType,
    };

    const res = await steadfastApiRequest(cfg, 'POST', '/create_order', payload);
    const now = new Date().toISOString();

    if (!res.ok) {
      if (res.timedOut) {
        // Save timeout marker so next retry reconciles by merchant invoice first
        const pendingShipment: SteadfastShipmentRecord = {
          provider: 'steadfast',
          merchantInvoice: eligibility.merchantInvoice,
          recipientName: eligibility.recipientName,
          recipientPhone: eligibility.normalizedPhone,
          recipientAddress: eligibility.recipientAddress,
          codAmountBdt: eligibility.codAmountBdt,
          deliveryType,
          bookingState: 'timeout_pending_reconcile',
          milestone: 'Parcel Booked',
          providerStatus: 'timeout_pending_reconcile',
          pickupMode: 'merchant_portal_confirmation',
          bookedAt: now,
          events: [
            ...(order.steadfast?.events || []),
            {
              milestone: 'Parcel Booked',
              providerStatus: 'timeout_pending_reconcile',
              note: 'Steadfast booking timed out; reconciliation required before retrying.',
              actor,
              timestamp: now,
            },
          ],
        };
        return {
          ok: false,
          httpStatus: 504,
          shipment: pendingShipment,
          error: res.error,
        };
      }
      return {
        ok: false,
        httpStatus: res.httpStatus >= 400 ? res.httpStatus : 502,
        error: res.error || 'Steadfast booking failed.',
      };
    }

    const consignment = res.data?.consignment || res.data || {};
    const consignmentId = String(consignment.consignment_id || '').trim();
    const trackingCode = String(consignment.tracking_code || '').trim();
    const providerStatus = String(consignment.status || 'in_review').trim();

    if (!consignmentId && !trackingCode) {
      return {
        ok: false,
        httpStatus: 502,
        error:
          res.data?.message ||
          'Steadfast API succeeded without returning a consignment_id or tracking_code.',
      };
    }

    const milestone = mapSteadfastProviderStatusToMilestone(providerStatus);
    const shipment: SteadfastShipmentRecord = {
      provider: 'steadfast',
      merchantInvoice: eligibility.merchantInvoice,
      consignmentId: consignmentId || undefined,
      trackingCode: trackingCode || undefined,
      recipientName: eligibility.recipientName,
      recipientPhone: eligibility.normalizedPhone,
      recipientAddress: eligibility.recipientAddress,
      codAmountBdt: eligibility.codAmountBdt,
      deliveryType,
      bookingState: 'booked',
      milestone,
      providerStatus,
      pickupMode: 'merchant_portal_confirmation',
      bookedAt: now,
      lastSyncedAt: now,
      events: [
        ...(order.steadfast?.events || []),
        {
          milestone,
          providerStatus,
          note: `Booked Steadfast consignment #${consignmentId || 'N/A'} (Tracking: ${trackingCode || 'pending'}, COD: ৳${eligibility.codAmountBdt})`,
          actor,
          timestamp: now,
        },
      ],
    };

    return { ok: true, httpStatus: 200, shipment };
  } finally {
    inFlightBookings.delete(lockKey);
  }
}

export async function syncSteadfastStatusForOrder(params: {
  order: SteadfastOrderLike;
  actor?: string;
  config?: SteadfastClientConfig;
}): Promise<{
  ok: boolean;
  httpStatus: number;
  shipment?: SteadfastShipmentRecord;
  error?: string;
}> {
  const { order, actor = 'admin' } = params;
  const cfg = params.config || getSteadfastConfigFromEnv();
  const existing = order.steadfast;
  if (!existing) {
    return {
      ok: false,
      httpStatus: 400,
      error: 'Order does not have a Steadfast consignment yet.',
    };
  }

  const endpoint = existing.consignmentId
    ? `/status_by_cid/${encodeURIComponent(existing.consignmentId)}`
    : existing.trackingCode
    ? `/status_by_trackingcode/${encodeURIComponent(existing.trackingCode)}`
    : `/status_by_invoice/${encodeURIComponent(existing.merchantInvoice)}`;

  const res = await steadfastApiRequest(cfg, 'GET', endpoint);
  if (!res.ok) {
    return { ok: false, httpStatus: res.httpStatus, error: res.error };
  }

  const deliveryStatus = String(
    res.data?.delivery_status || res.data?.status || existing.providerStatus || 'in_review'
  ).trim();
  const now = new Date().toISOString();
  const milestone = mapSteadfastProviderStatusToMilestone(deliveryStatus, existing.milestone);

  const changed = milestone !== existing.milestone || deliveryStatus !== existing.providerStatus;
  const updated: SteadfastShipmentRecord = {
    ...existing,
    bookingState: 'booked',
    milestone,
    providerStatus: deliveryStatus,
    lastSyncedAt: now,
    events: changed
      ? [
          ...existing.events,
          {
            milestone,
            providerStatus: deliveryStatus,
            note: `Tracking refreshed from Steadfast (${deliveryStatus})`,
            actor,
            timestamp: now,
          },
        ]
      : existing.events,
  };

  return { ok: true, httpStatus: 200, shipment: updated };
}

/**
 * Records pickup coordination completed in the Steadfast Merchant Portal (since Steadfast API v1
 * does not expose a programmatic pickup-request endpoint).
 */
export function recordSteadfastPickupConfirmation(params: {
  existing: SteadfastShipmentRecord;
  stage: 'Pickup Requested' | 'Picked Up';
  pickupReference?: string;
  note?: string;
  actor?: string;
}): SteadfastShipmentRecord {
  const { existing, stage, pickupReference, note, actor = 'admin' } = params;
  const now = new Date().toISOString();
  const next: SteadfastShipmentRecord = {
    ...existing,
    milestone:
      existing.milestone === 'Delivered' || existing.milestone === 'Returned'
        ? existing.milestone
        : stage,
    pickupRequestedAt:
      stage === 'Pickup Requested' ? existing.pickupRequestedAt || now : existing.pickupRequestedAt || now,
    pickedUpAt: stage === 'Picked Up' ? now : existing.pickedUpAt,
    pickupReference: pickupReference?.trim() || existing.pickupReference,
    pickupRiderNote: note?.trim() || existing.pickupRiderNote,
    lastSyncedAt: now,
    events: [
      ...existing.events,
      {
        milestone: stage,
        providerStatus: stage === 'Picked Up' ? 'picked_up' : 'pickup_requested',
        note:
          note?.trim() ||
          (stage === 'Picked Up'
            ? 'Confirmed parcel handed over to Steadfast pickup rider.'
            : 'Recorded pickup request placed in Steadfast Merchant Portal.'),
        actor,
        timestamp: now,
      },
    ],
  };
  return next;
}

export function verifySteadfastWebhookToken(req: Request, expectedToken: string): boolean {
  if (!expectedToken) return false;
  const authHeader = String(req.headers.authorization || '').trim();
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const headerToken = String(req.headers['x-steadfast-token'] || '').trim();
  const provided = bearer || headerToken;
  if (!provided || provided.length !== expectedToken.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expectedToken, 'utf8'));
  } catch {
    return false;
  }
}

export interface RegisterSteadfastRoutesOptions {
  app: Express;
  isAdminRequest: (req: Request) => boolean;
  findOrderById: (orderIdOrRef: string) => SteadfastOrderLike | null;
  findOrderBySteadfastKey: (params: {
    consignmentId?: string;
    invoice?: string;
    trackingCode?: string;
  }) => SteadfastOrderLike | null;
  saveOrderShipment: (order: SteadfastOrderLike, shipment: SteadfastShipmentRecord) => void;
  onAuditLog?: (action: string, target: string, details: Record<string, any>) => void;
  configOverride?: Partial<SteadfastClientConfig>;
}

export function registerSteadfastCourierRoutes(opts: RegisterSteadfastRoutesOptions): void {
  const {
    app,
    isAdminRequest,
    findOrderById,
    findOrderBySteadfastKey,
    saveOrderShipment,
    onAuditLog,
    configOverride,
  } = opts;

  const getCfg = () => getSteadfastConfigFromEnv(configOverride);

  // Admin: Check Steadfast integration readiness (NEVER returns API key or secret)
  app.get('/api/admin/steadfast/config', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const cfg = getCfg();
    return res.json({
      success: true,
      configured: isSteadfastConfigured(cfg),
      baseUrl: cfg.baseUrl,
      pickupMode: 'merchant_portal_confirmation',
      merchantPortalUrl: 'https://portal.packzy.com',
      webhookConfigured: Boolean(cfg.webhookToken),
    });
  });

  // Admin: Preview recipient details, eligibility & server-derived COD before booking
  app.get('/api/admin/steadfast/orders/:orderId/preview', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = findOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const preview = evaluateSteadfastOrderEligibility(order);
    return res.json({
      success: true,
      configured: isSteadfastConfigured(getCfg()),
      pickupMode: 'merchant_portal_confirmation',
      order: {
        id: order.id,
        orderRef: order.orderRef,
        source: order.source,
        countryIso2: order.countryIso2,
        isRental: order.isRental,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderTotalBdt: order.orderTotalBdt,
        paidBdt: order.paidBdt,
      },
      preview,
      shipment: order.steadfast || null,
    });
  });

  // Admin: Book Steadfast Consignment (idempotent, duplicate-safe, server-derived COD)
  app.post('/api/admin/steadfast/orders/:orderId/book', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = findOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const body = req.body || {};
    const result = await bookSteadfastParcelForOrder({
      order,
      recipientName: typeof body.recipientName === 'string' ? body.recipientName : undefined,
      recipientPhone: typeof body.recipientPhone === 'string' ? body.recipientPhone : undefined,
      recipientAddress: typeof body.recipientAddress === 'string' ? body.recipientAddress : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
      deliveryType: body.deliveryType === 1 ? 1 : 0,
      actor: 'admin',
      config: getCfg(),
    });

    if (result.shipment) {
      saveOrderShipment(order, result.shipment);
    }

    if (!result.ok) {
      onAuditLog?.('STEADFAST_BOOKING_FAILED', order.orderRef, {
        error: result.error,
        httpStatus: result.httpStatus,
      });
      return res.status(result.httpStatus).json({
        success: false,
        error: result.error,
        shipment: result.shipment || order.steadfast || null,
      });
    }

    onAuditLog?.(
      result.alreadyBooked
        ? 'STEADFAST_BOOKING_IDEMPOTENT_HIT'
        : result.reconciled
        ? 'STEADFAST_BOOKING_RECONCILED'
        : 'STEADFAST_PARCEL_BOOKED',
      order.orderRef,
      {
        consignmentId: result.shipment?.consignmentId,
        trackingCode: result.shipment?.trackingCode,
        codAmountBdt: result.shipment?.codAmountBdt,
        merchantInvoice: result.shipment?.merchantInvoice,
      }
    );

    return res.json({
      success: true,
      alreadyBooked: Boolean(result.alreadyBooked),
      reconciled: Boolean(result.reconciled),
      shipment: result.shipment,
    });
  });

  // Admin: Reconcile timed-out booking by merchant invoice
  app.post('/api/admin/steadfast/orders/:orderId/reconcile', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = findOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const rec = await reconcileSteadfastByInvoice(order, getCfg(), 'admin');
    if (!rec.found || !rec.shipment) {
      return res.status(404).json({
        success: false,
        error: rec.error || 'No Steadfast consignment found for this invoice.',
      });
    }
    saveOrderShipment(order, rec.shipment);
    onAuditLog?.('STEADFAST_BOOKING_RECONCILED', order.orderRef, {
      consignmentId: rec.shipment.consignmentId,
      trackingCode: rec.shipment.trackingCode,
      providerStatus: rec.providerStatus,
    });
    return res.json({ success: true, shipment: rec.shipment });
  });

  // Admin: Refresh live delivery status from Steadfast
  app.post('/api/admin/steadfast/orders/:orderId/sync-status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = findOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const result = await syncSteadfastStatusForOrder({
      order,
      actor: 'admin',
      config: getCfg(),
    });
    if (!result.ok || !result.shipment) {
      return res.status(result.httpStatus).json({ success: false, error: result.error });
    }
    saveOrderShipment(order, result.shipment);
    onAuditLog?.('STEADFAST_STATUS_SYNCED', order.orderRef, {
      milestone: result.shipment.milestone,
      providerStatus: result.shipment.providerStatus,
    });
    return res.json({ success: true, shipment: result.shipment });
  });

  // Admin: Record Pickup Requested / Picked Up confirmation from Steadfast Merchant Portal
  app.post('/api/admin/steadfast/orders/:orderId/pickup', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAdminRequest(req)) {
      return res.status(403).json({ success: false, error: 'Admin authentication required.' });
    }
    const order = findOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    if (!order.steadfast || order.steadfast.bookingState !== 'booked') {
      return res.status(400).json({
        success: false,
        error: 'Book a Steadfast consignment before recording pickup status.',
      });
    }
    const stageRaw = String(req.body?.stage || '').trim();
    const stage: 'Pickup Requested' | 'Picked Up' =
      stageRaw === 'Picked Up' ? 'Picked Up' : 'Pickup Requested';

    const updated = recordSteadfastPickupConfirmation({
      existing: order.steadfast,
      stage,
      pickupReference:
        typeof req.body?.pickupReference === 'string' ? req.body.pickupReference : undefined,
      note: typeof req.body?.note === 'string' ? req.body.note : undefined,
      actor: 'admin',
    });
    saveOrderShipment(order, updated);
    onAuditLog?.('STEADFAST_PICKUP_RECORDED', order.orderRef, {
      stage,
      pickupReference: updated.pickupReference,
    });
    return res.json({ success: true, shipment: updated });
  });

  // Webhook: Authenticated Steadfast Delivery Status Callback (idempotent)
  app.post('/api/webhooks/steadfast', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getCfg();
    if (!verifySteadfastWebhookToken(req, cfg.webhookToken)) {
      return res.status(401).json({ success: false, error: 'Invalid Steadfast webhook token.' });
    }
    const body = req.body || {};
    const consignmentId = body.consignment_id ? String(body.consignment_id).trim() : undefined;
    const invoice = body.invoice ? String(body.invoice).trim() : undefined;
    const trackingCode = body.tracking_code ? String(body.tracking_code).trim() : undefined;
    const status = String(body.status || body.delivery_status || '').trim();

    if (!consignmentId && !invoice && !trackingCode) {
      return res.status(400).json({
        success: false,
        error: 'Missing consignment_id, invoice, or tracking_code in webhook payload.',
      });
    }

    const order = findOrderBySteadfastKey({ consignmentId, invoice, trackingCode });
    if (!order || !order.steadfast) {
      return res.status(404).json({ success: false, error: 'Matching consignment not found.' });
    }

    const now = new Date().toISOString();
    const milestone = mapSteadfastProviderStatusToMilestone(status, order.steadfast.milestone);
    const alreadyRecorded =
      order.steadfast.providerStatus === status && order.steadfast.milestone === milestone;

    if (!alreadyRecorded) {
      const updated: SteadfastShipmentRecord = {
        ...order.steadfast,
        consignmentId: consignmentId || order.steadfast.consignmentId,
        trackingCode: trackingCode || order.steadfast.trackingCode,
        bookingState: 'booked',
        milestone,
        providerStatus: status || order.steadfast.providerStatus,
        lastSyncedAt: now,
        events: [
          ...order.steadfast.events,
          {
            milestone,
            providerStatus: status,
            note:
              String(body.tracking_message || '').trim() ||
              `Steadfast webhook update: ${status || milestone}`,
            actor: 'steadfast_webhook',
            timestamp: now,
          },
        ],
      };
      saveOrderShipment(order, updated);
      onAuditLog?.('STEADFAST_WEBHOOK_STATUS_UPDATED', order.orderRef, {
        consignmentId: updated.consignmentId,
        milestone,
        providerStatus: status,
      });
    }

    return res.json({
      success: true,
      idempotent: alreadyRecorded,
      orderRef: order.orderRef,
      milestone,
    });
  });
}
