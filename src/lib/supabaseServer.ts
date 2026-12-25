import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase client & persistence layer.
 * Reads credentials strictly from server-side process.env (never hardcoded, never bundled in browser).
 */
let cachedAdminClient: SupabaseClient | null | undefined;
let cachedPublicClient: SupabaseClient | null | undefined;

function readServerEnv(names: string[]): string {
  if (typeof process === 'undefined' || !process.env) return '';
  for (const name of names) {
    const val = String(process.env[name] || '').trim();
    if (val) return val;
  }
  return '';
}

const SUPABASE_URL_ENV_NAMES = [
  'SUPABASE_URL',
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
];

const SUPABASE_SERVICE_ROLE_ENV_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_KEY',
  'VITE_SUPABASE_SERVICE_ROLE_KEY',
];

const SUPABASE_ANON_ENV_NAMES = [
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
];

export function getSupabaseServerConfig() {
  const url = readServerEnv(SUPABASE_URL_ENV_NAMES);
  const serviceRoleKey = readServerEnv(SUPABASE_SERVICE_ROLE_ENV_NAMES);
  const anonKey = readServerEnv(SUPABASE_ANON_ENV_NAMES);
  return {
    url,
    hasUrl: Boolean(url),
    hasServiceRoleKey: Boolean(serviceRoleKey),
    hasAnonKey: Boolean(anonKey),
    configured: Boolean(url && serviceRoleKey),
    publicConfigured: Boolean(url && (anonKey || serviceRoleKey)),
  };
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (cachedAdminClient) return cachedAdminClient;
  const url = readServerEnv(SUPABASE_URL_ENV_NAMES);
  const serviceRoleKey = readServerEnv(SUPABASE_SERVICE_ROLE_ENV_NAMES);
  if (!url || !serviceRoleKey) {
    return null;
  }
  cachedAdminClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedAdminClient;
}

export function getSupabasePublicServerClient(): SupabaseClient | null {
  if (cachedPublicClient) return cachedPublicClient;
  const url = readServerEnv(SUPABASE_URL_ENV_NAMES);
  const key = readServerEnv([
    ...SUPABASE_ANON_ENV_NAMES,
    ...SUPABASE_SERVICE_ROLE_ENV_NAMES,
  ]);
  if (!url || !key) {
    return null;
  }
  cachedPublicClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cachedPublicClient;
}

export function isSupabaseServerConfigured(): boolean {
  return Boolean(getSupabaseAdminClient());
}

export interface SupabasePersistResult<T = any> {
  success: boolean;
  configured: boolean;
  data?: T;
  error?: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeUuidOrNull(value: unknown): string | null {
  const s = String(value || '').trim();
  return UUID_REGEX.test(s) ? s : null;
}

export async function persistOrderToSupabase(orderRecord: any): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase service role not configured' };
  }
  const orderId = String(orderRecord?.orderId || orderRecord?.id || '').trim();
  if (!orderId) {
    return { success: false, configured: true, error: 'Missing orderId' };
  }

  try {
    const customerUserId = normalizeUuidOrNull(orderRecord.customerUserId || orderRecord.customer_user_id);
    const row: Record<string, any> = {
      order_id: orderId,
      customer_user_id: customerUserId,
      customer_name: String(orderRecord.customerName || orderRecord.fullName || orderRecord.name || '').slice(0, 255),
      customer_email: String(orderRecord.customerEmail || orderRecord.email || '').slice(0, 255) || null,
      customer_phone: String(orderRecord.customerPhone || orderRecord.phone || '').slice(0, 50) || null,
      product_id: String(orderRecord.productId || '').slice(0, 100) || null,
      product_name: String(orderRecord.productName || orderRecord.kitName || '').slice(0, 255) || null,
      total_amount: Number(orderRecord.totalAmount ?? orderRecord.orderTotalAmount ?? orderRecord.price ?? 0) || 0,
      status: String(orderRecord.status || 'Confirmed').slice(0, 50),
      idempotency_key: orderRecord.checkoutIdempotencyKey ? String(orderRecord.checkoutIdempotencyKey).slice(0, 128) : null,
      invoice_number: orderRecord.invoiceNumber ? String(orderRecord.invoiceNumber).slice(0, 64) : null,
      order_access_token: orderRecord.orderAccessToken ? String(orderRecord.orderAccessToken).slice(0, 128) : null,
      country_code: String(orderRecord.countryCode || 'BD').slice(0, 10),
      currency: String(orderRecord.currency || 'BDT').slice(0, 10),
      payment_method: String(orderRecord.paymentMethod || 'dslink_pay').slice(0, 50),
      payment_status: String(orderRecord.paymentStatus || 'Pending').slice(0, 64),
      fulfillment_status: String(orderRecord.fulfillmentStatus || 'Pending').slice(0, 64),
      subtotal: Number(orderRecord.subtotal ?? 0) || 0,
      shipping_fee: Number(orderRecord.shippingFee ?? 0) || 0,
      paid_amount: Number(orderRecord.paidAmount ?? 0) || 0,
      remaining_balance: Number(orderRecord.remainingBalanceAmount ?? orderRecord.totalAmount ?? 0) || 0,
      items: Array.isArray(orderRecord.items) ? orderRecord.items : [],
      payload: orderRecord,
      created_at: orderRecord.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await client
      .from('orders')
      .upsert(row, { onConflict: 'order_id' })
      .select('order_id, id, status')
      .single();

    if (error) {
      // Fallback for installations that only ran 001_initial_schema.sql (fewer columns)
      if (error.message && /column .* does not exist/i.test(error.message)) {
        const minimalRow = {
          order_id: row.order_id,
          customer_name: row.customer_name,
          customer_email: row.customer_email,
          customer_phone: row.customer_phone,
          product_id: row.product_id,
          product_name: row.product_name,
          total_amount: row.total_amount,
          status: row.status,
          payload: orderRecord,
          created_at: row.created_at,
          updated_at: row.updated_at,
        };
        const retry = await client
          .from('orders')
          .upsert(minimalRow, { onConflict: 'order_id' })
          .select('order_id, id, status')
          .single();
        if (retry.error) {
          console.error('[Supabase] Order upsert failed:', retry.error.message);
          return { success: false, configured: true, error: retry.error.message };
        }
        return { success: true, configured: true, data: retry.data };
      }
      console.error('[Supabase] Order upsert failed:', error.message);
      return { success: false, configured: true, error: error.message };
    }

    // Best-effort sync of normalized public.order_items (migration 003)
    if (Array.isArray(orderRecord.items) && orderRecord.items.length > 0) {
      try {
        const itemRows = orderRecord.items.map((it: any) => {
          const qty = Math.max(1, Number(it?.quantity || 1));
          const unitPrice = Number(it?.unitPrice ?? it?.price ?? 0) || 0;
          const lineTotal = Number(it?.lineTotal ?? unitPrice * qty) || 0;
          return {
            order_id: orderId,
            product_id: String(it?.productId || it?.id || 'unknown').slice(0, 100),
            sku: it?.sku ? String(it.sku).slice(0, 64) : null,
            product_name: String(it?.name || it?.productName || 'Starlink Hardware').slice(0, 255),
            variant_label: it?.variantLabel ? String(it.variantLabel).slice(0, 120) : null,
            quantity: qty,
            unit_price: unitPrice,
            line_total: lineTotal,
            currency: String(orderRecord.currency || 'BDT').slice(0, 10),
          };
        });
        await client.from('order_items').upsert(itemRows, { onConflict: 'order_id,product_id' });
      } catch {
        // Ignore if 003 migration has not been applied yet
      }
    }

    return { success: true, configured: true, data };
  } catch (err: any) {
    console.error('[Supabase] Order persist exception:', err?.message || err);
    return { success: false, configured: true, error: err?.message || 'Supabase order save error' };
  }
}

export async function fetchOrderFromSupabase(orderId: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !orderId) return null;
  try {
    const { data, error } = await client
      .from('orders')
      .select('payload, order_id, status, payment_status, fulfillment_status, total_amount, created_at')
      .eq('order_id', orderId)
      .maybeSingle();
    if (error || !data) return null;
    if (data.payload && typeof data.payload === 'object') {
      return { ...data.payload, orderId: data.order_id };
    }
    return {
      orderId: data.order_id,
      status: data.status,
      paymentStatus: data.payment_status,
      fulfillmentStatus: data.fulfillment_status,
      totalAmount: data.total_amount,
      createdAt: data.created_at,
    };
  } catch {
    return null;
  }
}

export async function findOrderByIdempotencyKeyInSupabase(idempotencyKey: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !idempotencyKey) return null;
  try {
    const { data, error } = await client
      .from('orders')
      .select('payload, order_id')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    if (error || !data) return null;
    return data.payload && typeof data.payload === 'object'
      ? { ...data.payload, orderId: data.order_id }
      : null;
  } catch {
    return null;
  }
}

export async function fetchOrdersFromSupabase(limit = 250): Promise<any[]> {
  const client = getSupabaseAdminClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('orders')
      .select('payload, order_id, customer_name, customer_email, customer_phone, product_id, product_name, total_amount, status, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data.map((row: any) =>
      row.payload && typeof row.payload === 'object'
        ? { ...row.payload, orderId: row.order_id }
        : {
            orderId: row.order_id,
            customerName: row.customer_name,
            customerEmail: row.customer_email,
            customerPhone: row.customer_phone,
            productId: row.product_id,
            productName: row.product_name,
            totalAmount: row.total_amount,
            status: row.status,
            createdAt: row.created_at,
          }
    );
  } catch {
    return [];
  }
}

export async function persistCheckoutDraftToSupabase(draft: any): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase service role not configured' };
  }
  const draftId = String(draft?.draftId || '').trim();
  if (!draftId) {
    return { success: false, configured: true, error: 'Missing draftId' };
  }
  try {
    const { data, error } = await client
      .from('checkout_drafts')
      .upsert(
        {
          draft_id: draftId,
          idempotency_key: draft.checkoutIdempotencyKey ? String(draft.checkoutIdempotencyKey).slice(0, 128) : null,
          invoice_number: draft.invoiceNumber ? String(draft.invoiceNumber).slice(0, 64) : null,
          status: String(draft.status || 'draft').slice(0, 40),
          final_order_id: draft.finalOrderId ? String(draft.finalOrderId).slice(0, 100) : null,
          payload: draft,
          created_at: draft.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'draft_id' }
      )
      .select('draft_id')
      .single();
    if (error) {
      return { success: false, configured: true, error: error.message };
    }
    return { success: true, configured: true, data };
  } catch (err: any) {
    return { success: false, configured: true, error: err?.message || 'Draft save error' };
  }
}

export async function fetchCheckoutDraftFromSupabase(draftId: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !draftId) return null;
  try {
    const { data, error } = await client
      .from('checkout_drafts')
      .select('payload')
      .eq('draft_id', draftId)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function persistPaymentRequestToSupabase(reqRec: any): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase service role not configured' };
  }
  const id = String(reqRec?.id || '').trim();
  if (!id || !reqRec?.token) {
    return { success: false, configured: true, error: 'Missing payment request id or token' };
  }
  try {
    const { data, error } = await client
      .from('payment_requests')
      .upsert(
        {
          id,
          token: String(reqRec.token),
          request_ref: String(reqRec.requestRef || reqRec.orderId || reqRec.draftId || id).slice(0, 100),
          order_id: reqRec.orderId ? String(reqRec.orderId).slice(0, 100) : null,
          draft_id: reqRec.draftId ? String(reqRec.draftId).slice(0, 100) : null,
          idempotency_key: reqRec.checkoutIdempotencyKey
            ? String(reqRec.checkoutIdempotencyKey).slice(0, 128)
            : null,
          status: String(reqRec.status || 'pending').slice(0, 40),
          currency: String(reqRec.currency || 'BDT').slice(0, 10),
          requested_amount: Number(reqRec.requestedAmount ?? 0) || 0,
          payload: reqRec,
          expires_at: reqRec.expiresAt || null,
          created_at: reqRec.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('id, token')
      .single();
    if (error) {
      return { success: false, configured: true, error: error.message };
    }
    return { success: true, configured: true, data };
  } catch (err: any) {
    return { success: false, configured: true, error: err?.message || 'Payment request save error' };
  }
}

export async function fetchPaymentRequestByTokenFromSupabase(token: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !token) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('token', token)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function findPaymentRequestByIdempotencyKeyFromSupabase(
  idempotencyKey: string
): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !idempotencyKey) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('idempotency_key', idempotencyKey)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function findPaymentRequestByOrderIdFromSupabase(orderId: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !orderId) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function fetchPaymentRequestByIdFromSupabase(id: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !id) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('id', id)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function fetchPaymentRequestsFromSupabase(limit = 300): Promise<any[]> {
  const client = getSupabaseAdminClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .not('id', 'like', '__sys_%')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data
      .map((row: any) => row?.payload)
      .filter(
        (p: any) =>
          p &&
          typeof p === 'object' &&
          p.id &&
          !String(p.id).startsWith('__sys_')
      );
  } catch {
    return [];
  }
}

export const SYS_PAY_ADMIN_AUTH_ID = '__sys_pay_admin_auth__';

export interface StoredPayAdminAuthRecord {
  salt: string;
  hash: string;
  sessionSecret?: string;
  updatedAt?: string;
}

export async function persistPayAdminAuthRecordToSupabase(
  record: StoredPayAdminAuthRecord
): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase not configured' };
  }
  const nowIso = new Date().toISOString();
  try {
    const { error } = await client
      .from('payment_requests')
      .upsert(
        {
          id: SYS_PAY_ADMIN_AUTH_ID,
          token: SYS_PAY_ADMIN_AUTH_ID,
          request_ref: 'SYSTEM_CONFIG',
          status: 'system',
          currency: 'BDT',
          requested_amount: 0,
          payload: {
            kind: 'pay_admin_auth',
            salt: record.salt,
            hash: record.hash,
            ...(record.sessionSecret ? { sessionSecret: record.sessionSecret } : {}),
            updatedAt: record.updatedAt || nowIso,
          },
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );
    if (error) {
      return { success: false, configured: true, error: error.message };
    }
    return { success: true, configured: true };
  } catch (err: any) {
    return { success: false, configured: true, error: err?.message || String(err) };
  }
}

export async function fetchPayAdminAuthRecordFromSupabase(): Promise<StoredPayAdminAuthRecord | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('id', SYS_PAY_ADMIN_AUTH_ID)
      .maybeSingle();
    if (error || !data?.payload) return null;
    const p = data.payload;
    if (typeof p.salt === 'string' && p.salt && typeof p.hash === 'string' && p.hash) {
      return {
        salt: p.salt,
        hash: p.hash,
        ...(typeof p.sessionSecret === 'string' && p.sessionSecret
          ? { sessionSecret: p.sessionSecret }
          : {}),
        ...(typeof p.updatedAt === 'string' ? { updatedAt: p.updatedAt } : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function findPaymentRequestByConfirmationRefFromSupabase(ref: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !ref) return null;
  try {
    const { data, error } = await client
      .from('payment_requests')
      .select('payload')
      .eq('payload->>confirmationRef', ref)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data?.payload) return null;
    return data.payload;
  } catch {
    return null;
  }
}

export async function persistSupportTicketToSupabase(ticket: any): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase not configured' };
  }
  const ticketId = String(ticket?.ticketId || ticket?.inquiryId || '').trim();
  if (!ticketId) {
    return { success: false, configured: true, error: 'Missing ticketId' };
  }
  try {
    const { data, error } = await client
      .from('support_tickets')
      .upsert(
        {
          ticket_id: ticketId,
          name: String(ticket.name || ticket.customerName || 'Website Visitor').slice(0, 255),
          email: String(ticket.email || ticket.customerEmail || '').slice(0, 255) || null,
          phone: String(ticket.phone || ticket.customerPhone || '').slice(0, 50) || null,
          subject: String(ticket.subject || ticket.issueCategory || 'Support Request'),
          message: String(ticket.message || ticket.issueSummary || ''),
          status: String(ticket.status || 'Open').slice(0, 50),
          created_at: ticket.createdAt || new Date().toISOString(),
        },
        { onConflict: 'ticket_id' }
      )
      .select('ticket_id')
      .single();
    if (error) {
      return { success: false, configured: true, error: error.message };
    }
    return { success: true, configured: true, data };
  } catch (err: any) {
    return { success: false, configured: true, error: err?.message || 'Support ticket save error' };
  }
}

export interface SupabaseStaffProfile {
  user_id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'superadmin' | 'agent' | 'support_agent' | 'retailer';
  status: 'active' | 'suspended' | 'invited';
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
}

/**
 * Verifies a Supabase Auth access token (Bearer JWT) and checks whether the caller
 * holds an active admin/superadmin role in public.staff_profiles (or authorized admin email list).
 */
export async function verifySupabaseBearerAdmin(
  authHeader: string | undefined,
  authorizedAdminEmails: Set<string>
): Promise<{ ok: boolean; email?: string; userId?: string; role?: string }> {
  const raw = String(authHeader || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) return { ok: false };
  const jwt = raw.slice(7).trim();
  if (!jwt || jwt.length < 20) return { ok: false };

  const client = getSupabaseAdminClient();
  if (!client) return { ok: false };

  try {
    const { data, error } = await client.auth.getUser(jwt);
    if (error || !data?.user?.id) return { ok: false };
    const userId = data.user.id;
    const email = String(data.user.email || '').trim().toLowerCase();

    // Check server-controlled role in staff_profiles first
    const { data: profile } = await client
      .from('staff_profiles')
      .select('role, status')
      .eq('user_id', userId)
      .maybeSingle();

    if (
      profile &&
      profile.status === 'active' &&
      (profile.role === 'admin' || profile.role === 'superadmin')
    ) {
      return { ok: true, email, userId, role: profile.role };
    }

    if (email && authorizedAdminEmails.has(email)) {
      return { ok: true, email, userId, role: 'admin' };
    }

    return { ok: false, email, userId, role: profile?.role || 'user' };
  } catch {
    return { ok: false };
  }
}

export interface SupabaseKnowledgeBaseFaq {
  id: string;
  category: string;
  question_en: string;
  question_bn: string;
  answer_en: string;
  answer_bn: string;
  keywords: string[];
  published: boolean;
  sort_order: number;
}

let cachedFaqs: { items: SupabaseKnowledgeBaseFaq[]; fetchedAt: number } | null = null;

export async function fetchPublishedFaqsFromSupabase(): Promise<SupabaseKnowledgeBaseFaq[]> {
  if (cachedFaqs && Date.now() - cachedFaqs.fetchedAt < 60_000) {
    return cachedFaqs.items;
  }
  const client = getSupabasePublicServerClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('knowledge_base_faqs')
      .select('id, category, question_en, question_bn, answer_en, answer_bn, keywords, published, sort_order')
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .limit(100);
    if (error || !Array.isArray(data)) return [];
    const items: SupabaseKnowledgeBaseFaq[] = data.map((row: any) => ({
      id: String(row.id),
      category: String(row.category || 'general'),
      question_en: String(row.question_en || ''),
      question_bn: String(row.question_bn || ''),
      answer_en: String(row.answer_en || ''),
      answer_bn: String(row.answer_bn || ''),
      keywords: Array.isArray(row.keywords) ? row.keywords.map(String) : [],
      published: Boolean(row.published),
      sort_order: Number(row.sort_order) || 100,
    }));
    cachedFaqs = { items, fetchedAt: Date.now() };
    return items;
  } catch {
    return [];
  }
}

/**
 * Verifies ANY Supabase Auth Bearer JWT (customer, retailer, support agent, or admin).
 * Returns verified identity and server-controlled role from public.staff_profiles.
 */
export async function verifySupabaseBearerUser(
  authHeader: string | undefined,
  authorizedAdminEmails: Set<string>
): Promise<{
  authenticated: boolean;
  userId?: string;
  email?: string;
  role: string;
  isAdmin: boolean;
  isStaff: boolean;
}> {
  const raw = String(authHeader || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) {
    return { authenticated: false, role: 'anonymous', isAdmin: false, isStaff: false };
  }
  const jwt = raw.slice(7).trim();
  if (!jwt || jwt.length < 20) {
    return { authenticated: false, role: 'anonymous', isAdmin: false, isStaff: false };
  }
  const client = getSupabaseAdminClient();
  if (!client) {
    return { authenticated: false, role: 'anonymous', isAdmin: false, isStaff: false };
  }
  try {
    const { data, error } = await client.auth.getUser(jwt);
    if (error || !data?.user?.id) {
      return { authenticated: false, role: 'anonymous', isAdmin: false, isStaff: false };
    }
    const userId = data.user.id;
    const email = String(data.user.email || '').trim().toLowerCase();
    const { data: profile } = await client
      .from('staff_profiles')
      .select('role, status')
      .eq('user_id', userId)
      .maybeSingle();

    const activeProfileRole =
      profile && profile.status === 'active' ? String(profile.role || 'customer') : null;
    const isAdmin =
      activeProfileRole === 'admin' ||
      activeProfileRole === 'superadmin' ||
      Boolean(email && authorizedAdminEmails.has(email));
    const isStaff =
      isAdmin || activeProfileRole === 'agent' || activeProfileRole === 'support_agent';

    return {
      authenticated: true,
      userId,
      email,
      role: isAdmin ? activeProfileRole || 'admin' : activeProfileRole || 'customer',
      isAdmin,
      isStaff,
    };
  } catch {
    return { authenticated: false, role: 'anonymous', isAdmin: false, isStaff: false };
  }
}

export async function fetchCustomerOrdersFromSupabase(params: {
  userId?: string;
  email?: string;
  limit?: number;
}): Promise<any[]> {
  const client = getSupabaseAdminClient();
  if (!client) return [];
  const cleanUserId = normalizeUuidOrNull(params.userId);
  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (!cleanUserId && !cleanEmail) return [];

  try {
    const limit = Math.min(100, Math.max(1, params.limit || 50));
    const results: any[] = [];
    const seen = new Set<string>();

    if (cleanUserId) {
      const { data } = await client
        .from('orders')
        .select('payload, order_id, customer_name, customer_email, product_id, product_name, total_amount, status, payment_status, fulfillment_status, created_at')
        .eq('customer_user_id', cleanUserId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (Array.isArray(data)) {
        for (const row of data) {
          if (seen.has(row.order_id)) continue;
          seen.add(row.order_id);
          results.push(
            row.payload && typeof row.payload === 'object'
              ? { ...row.payload, orderId: row.order_id }
              : {
                  orderId: row.order_id,
                  customerName: row.customer_name,
                  customerEmail: row.customer_email,
                  productId: row.product_id,
                  productName: row.product_name,
                  totalAmount: row.total_amount,
                  status: row.status,
                  paymentStatus: row.payment_status,
                  fulfillmentStatus: row.fulfillment_status,
                  createdAt: row.created_at,
                }
          );
        }
      }
    }

    if (cleanEmail) {
      const { data } = await client
        .from('orders')
        .select('payload, order_id, customer_name, customer_email, product_id, product_name, total_amount, status, payment_status, fulfillment_status, created_at')
        .ilike('customer_email', cleanEmail)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (Array.isArray(data)) {
        for (const row of data) {
          if (seen.has(row.order_id)) continue;
          seen.add(row.order_id);
          results.push(
            row.payload && typeof row.payload === 'object'
              ? { ...row.payload, orderId: row.order_id }
              : {
                  orderId: row.order_id,
                  customerName: row.customer_name,
                  customerEmail: row.customer_email,
                  productId: row.product_id,
                  productName: row.product_name,
                  totalAmount: row.total_amount,
                  status: row.status,
                  paymentStatus: row.payment_status,
                  fulfillmentStatus: row.fulfillment_status,
                  createdAt: row.created_at,
                }
          );
        }
      }
    }

    return results.sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  } catch {
    return [];
  }
}

export const PRIVATE_PAYMENT_PROOFS_BUCKET = 'payment-proofs';

export async function uploadPaymentProofToPrivateStorage(params: {
  buffer: Buffer;
  mimeType: string;
  safeFileName: string;
  paymentRequestId: string;
  orderId?: string;
  draftId?: string;
}): Promise<{
  success: boolean;
  configured: boolean;
  storageBucket: string;
  storagePath: string;
  error?: string;
}> {
  const client = getSupabaseAdminClient();
  const folder = String(params.orderId || params.draftId || params.paymentRequestId || 'unassigned')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  const storagePath = `proofs/${folder}/${Date.now()}_${params.safeFileName}`;

  if (!client) {
    return {
      success: false,
      configured: false,
      storageBucket: PRIVATE_PAYMENT_PROOFS_BUCKET,
      storagePath,
      error: 'Supabase service role not configured',
    };
  }

  try {
    const { error } = await client.storage
      .from(PRIVATE_PAYMENT_PROOFS_BUCKET)
      .upload(storagePath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (error) {
      return {
        success: false,
        configured: true,
        storageBucket: PRIVATE_PAYMENT_PROOFS_BUCKET,
        storagePath,
        error: error.message,
      };
    }

    return {
      success: true,
      configured: true,
      storageBucket: PRIVATE_PAYMENT_PROOFS_BUCKET,
      storagePath,
    };
  } catch (err: any) {
    return {
      success: false,
      configured: true,
      storageBucket: PRIVATE_PAYMENT_PROOFS_BUCKET,
      storagePath,
      error: err?.message || 'Storage upload failed',
    };
  }
}

export async function createSignedPaymentProofUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<{
  success: boolean;
  configured: boolean;
  signedUrl?: string;
  expiresIn?: number;
  error?: string;
}> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase not configured' };
  }
  const cleanPath = String(storagePath || '').trim().replace(/^\/+/, '');
  if (!cleanPath || cleanPath.includes('..')) {
    return { success: false, configured: true, error: 'Invalid storage path' };
  }
  const ttl = Math.min(900, Math.max(60, Math.round(expiresInSeconds)));
  try {
    const { data, error } = await client.storage
      .from(PRIVATE_PAYMENT_PROOFS_BUCKET)
      .createSignedUrl(cleanPath, ttl);
    if (error || !data?.signedUrl) {
      return {
        success: false,
        configured: true,
        error: error?.message || 'Could not generate signed URL',
      };
    }
    return {
      success: true,
      configured: true,
      signedUrl: data.signedUrl,
      expiresIn: ttl,
    };
  } catch (err: any) {
    return {
      success: false,
      configured: true,
      error: err?.message || 'Signed URL generation error',
    };
  }
}

export async function persistPaymentProofToSupabase(proof: {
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
  status: 'pending_verification' | 'verified' | 'rejected';
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  auditHistory?: any[];
  createdAt?: string;
}): Promise<SupabasePersistResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { success: false, configured: false, error: 'Supabase service role not configured' };
  }
  try {
    const { data, error } = await client
      .from('payment_proofs')
      .upsert(
        {
          id: proof.id,
          payment_request_id: proof.paymentRequestId,
          order_id: proof.orderId || null,
          draft_id: proof.draftId || null,
          customer_user_id: normalizeUuidOrNull(proof.customerUserId),
          customer_email: proof.customerEmail ? proof.customerEmail.trim().toLowerCase().slice(0, 255) : null,
          storage_bucket: proof.storageBucket || PRIVATE_PAYMENT_PROOFS_BUCKET,
          storage_path: proof.storagePath,
          file_name: proof.fileName.slice(0, 255),
          mime_type: proof.mimeType.slice(0, 100),
          file_size_bytes: Math.max(0, Math.round(proof.fileSizeBytes)),
          trx_id: proof.trxId ? proof.trxId.slice(0, 120) : null,
          payment_method: proof.paymentMethod ? proof.paymentMethod.slice(0, 50) : null,
          expected_amount: Number(proof.expectedAmount || 0),
          currency: String(proof.currency || 'BDT').slice(0, 10),
          status: proof.status,
          verified_by: proof.verifiedBy || null,
          verified_at: proof.verifiedAt || null,
          rejection_reason: proof.rejectionReason || null,
          audit_history: Array.isArray(proof.auditHistory) ? proof.auditHistory : [],
          created_at: proof.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('id, status')
      .single();

    if (error) {
      return { success: false, configured: true, error: error.message };
    }
    return { success: true, configured: true, data };
  } catch (err: any) {
    return { success: false, configured: true, error: err?.message || 'Payment proof save error' };
  }
}

export async function updatePaymentProofStatusInSupabase(params: {
  paymentRequestId: string;
  orderId?: string;
  status: 'verified' | 'rejected';
  verifiedBy: string;
  rejectionReason?: string;
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client || !params.paymentRequestId) return;
  try {
    const nowIso = new Date().toISOString();
    await client
      .from('payment_proofs')
      .update({
        status: params.status,
        order_id: params.orderId || undefined,
        verified_by: params.verifiedBy,
        verified_at: nowIso,
        rejection_reason: params.rejectionReason || null,
        updated_at: nowIso,
      })
      .eq('payment_request_id', params.paymentRequestId);
  } catch {
    // Non-blocking if migration 003 not yet applied
  }
}

export async function fetchPaymentProofByIdFromSupabase(proofId: string): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !proofId) return null;
  try {
    const { data, error } = await client
      .from('payment_proofs')
      .select('*')
      .eq('id', proofId)
      .maybeSingle();
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function persistPaymentAuditLogToSupabase(entry: {
  paymentRequestId?: string;
  orderId?: string;
  draftId?: string;
  eventType: string;
  actor: string;
  previousStatus?: string;
  nextStatus?: string;
  expectedAmount?: number;
  verifiedAmount?: number;
  currency?: string;
  paymentMethod?: string;
  reference?: string;
  metadata?: Record<string, any>;
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from('payment_audit_logs').insert({
      payment_request_id: entry.paymentRequestId || null,
      order_id: entry.orderId || null,
      draft_id: entry.draftId || null,
      event_type: entry.eventType.slice(0, 64),
      actor: entry.actor.slice(0, 160),
      previous_status: entry.previousStatus ? entry.previousStatus.slice(0, 40) : null,
      next_status: entry.nextStatus ? entry.nextStatus.slice(0, 40) : null,
      expected_amount: typeof entry.expectedAmount === 'number' ? entry.expectedAmount : null,
      verified_amount: typeof entry.verifiedAmount === 'number' ? entry.verifiedAmount : null,
      currency: entry.currency ? entry.currency.slice(0, 10) : 'BDT',
      payment_method: entry.paymentMethod ? entry.paymentMethod.slice(0, 50) : null,
      reference: entry.reference ? entry.reference.slice(0, 160) : null,
      metadata: entry.metadata || {},
    });
  } catch {
    // Ignore gracefully if 003 migration not yet applied
  }
}

export async function persistWhatsAppSessionToSupabase(record: {
  accountNumber: string;
  connectionStatus: string;
  linkedPhoneDisplay?: string;
  deviceLabel?: string;
  pairedByOwner?: string;
  pairedAt?: string;
  encryptedSessionBlob?: string | null;
  encryptionIv?: string | null;
  encryptionAuthTag?: string | null;
  activeWorkerId?: string | null;
  workerLockExpiresAt?: string | null;
  outboundPaused: boolean;
  disconnectReason?: string | null;
}): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client || !record.accountNumber) return false;
  try {
    const { error } = await client.from('whatsapp_web_sessions').upsert(
      {
        account_number: record.accountNumber,
        connection_status: record.connectionStatus,
        linked_phone_display: record.linkedPhoneDisplay || null,
        device_label: record.deviceLabel || null,
        paired_by_owner: record.pairedByOwner || null,
        paired_at: record.pairedAt || null,
        encrypted_session_blob: record.encryptedSessionBlob ?? null,
        encryption_iv: record.encryptionIv ?? null,
        encryption_auth_tag: record.encryptionAuthTag ?? null,
        active_worker_id: record.activeWorkerId ?? null,
        worker_lock_expires_at: record.workerLockExpiresAt ?? null,
        outbound_paused: Boolean(record.outboundPaused),
        disconnect_reason: record.disconnectReason ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'account_number' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchWhatsAppSessionFromSupabase(
  accountNumber: string,
): Promise<any | null> {
  const client = getSupabaseAdminClient();
  if (!client || !accountNumber) return null;
  try {
    const { data, error } = await client
      .from('whatsapp_web_sessions')
      .select('*')
      .eq('account_number', accountNumber)
      .maybeSingle();
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}

export async function persistWhatsAppConversationToSupabase(conv: {
  conversationId: string;
  customerPhone: string;
  customerName: string;
  preferredLanguage: string;
  activeAgentRole: string;
  aiPaused: boolean;
  pausedByStaff?: string;
  pausedReason?: string;
  linkedDraftRef?: string;
  linkedOrderId?: string;
  linkedTicketId?: string;
  lastActivityAt: string;
  createdAt?: string;
}): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client || !conv.conversationId) return false;
  try {
    const { error } = await client.from('whatsapp_conversations').upsert(
      {
        conversation_id: conv.conversationId,
        customer_phone: conv.customerPhone,
        customer_name: conv.customerName || 'WhatsApp Customer',
        preferred_language: conv.preferredLanguage || 'bn',
        active_agent_role: conv.activeAgentRole || 'customer_support',
        ai_paused: Boolean(conv.aiPaused),
        paused_by_staff: conv.pausedByStaff || null,
        paused_reason: conv.pausedReason || null,
        linked_draft_ref: conv.linkedDraftRef || null,
        linked_order_id: conv.linkedOrderId || null,
        linked_ticket_id: conv.linkedTicketId || null,
        last_activity_at: conv.lastActivityAt || new Date().toISOString(),
        created_at: conv.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'conversation_id' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function persistWhatsAppMessageToSupabase(msg: {
  stableMessageId: string;
  providerMessageId?: string;
  conversationId: string;
  direction: 'inbound' | 'outbound';
  senderType: 'customer' | 'ai_agent' | 'staff' | 'system';
  agentRole?: string;
  recipientPhone: string;
  senderPhone: string;
  messageText: string;
  language: string;
  deliveryStatus: string;
  attempts: number;
  lastError?: string;
  reconciledAfterTimeout?: boolean;
  referenceId?: string;
  createdAt?: string;
}): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client || !msg.stableMessageId) return false;
  try {
    const { error } = await client.from('whatsapp_messages').upsert(
      {
        stable_message_id: msg.stableMessageId,
        provider_message_id: msg.providerMessageId || null,
        conversation_id: msg.conversationId,
        direction: msg.direction,
        sender_type: msg.senderType,
        agent_role: msg.agentRole || null,
        recipient_phone: msg.recipientPhone,
        sender_phone: msg.senderPhone,
        message_text: msg.messageText,
        language: msg.language || 'bn',
        delivery_status: msg.deliveryStatus,
        attempts: msg.attempts,
        last_error: msg.lastError || null,
        reconciled_after_timeout: Boolean(msg.reconciledAfterTimeout),
        reference_id: msg.referenceId || null,
        created_at: msg.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'stable_message_id' },
    );
    return !error;
  } catch {
    return false;
  }
}


