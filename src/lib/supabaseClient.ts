/**
 * Server-compatible Supabase exports (no hardcoded secrets, no import.meta).
 * Browser code should import from './supabaseBrowser'.
 */
export {
  getSupabaseAdminClient,
  getSupabasePublicServerClient,
  getSupabaseServerConfig,
  isSupabaseServerConfigured,
  persistOrderToSupabase,
  fetchOrderFromSupabase,
  fetchOrdersFromSupabase,
  findOrderByIdempotencyKeyInSupabase,
  persistCheckoutDraftToSupabase,
  fetchCheckoutDraftFromSupabase,
  persistPaymentRequestToSupabase,
  fetchPaymentRequestByTokenFromSupabase,
  findPaymentRequestByIdempotencyKeyFromSupabase,
  persistSupportTicketToSupabase,
  verifySupabaseBearerAdmin,
  fetchPublishedFaqsFromSupabase,
} from './supabaseServer';
