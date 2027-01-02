export type AdminSectionId =
  | 'ai-operations'
  | 'staff-agents'
  | 'support-tickets'
  | 'knowledge-base'
  | 'retailer-applications'
  | 'retailer-accounts'
  | 'retailer-orders'
  | 'activation-queue'
  | 'commission-ledger'
  | 'payout-requests'
  | 'subscriber-billing'
  | 'subscribers'
  | 'packages-catalogs'
  | 'top-up-fulfillment'
  | 'dslink-pay'
  | 'thermal-printer'
  | 'reseller-management'
  | 'applications'
  | 'pending-reseller-orders'
  | 'print-labels'
  | 'withdrawals'
  | 'payout-history'
  | 'rental-christmas'
  | 'seo-settings'
  | 'wifibill-admin'
  | 'whatsapp-control'
  | 'api-config'
  | 'reports-analytics'
  | 'owner-dashboard'
  | 'unified-inbox'
  | 'team-ops'
  | 'calling-payments'
  | 'global-operations';

/**
 * Normalizes any /hugli/* path or ?tab= value to one of the canonical AdminSectionId values.
 */
export function resolveAdminSectionFromLocation(
  pathnameInput?: string,
  searchInput?: string
): AdminSectionId {
  const pathname = String(
    pathnameInput ?? (typeof window !== 'undefined' ? window.location.pathname : '')
  )
    .trim()
    .toLowerCase()
    .replace(/\/+$/, '');
  const search = String(
    searchInput ?? (typeof window !== 'undefined' ? window.location.search : '')
  );
  const params = new URLSearchParams(search);
  const tabParam = (params.get('tab') || '').trim().toLowerCase();

  const key = tabParam || pathname.replace(/^\/hugli\/?/, '');

  if (key === 'ai-operations' || key === 'ai-ops' || key === 'operations') {
    return 'ai-operations';
  }
  if (
    key === 'staff-agents' ||
    key === 'agents' ||
    key === 'staff' ||
    key === 'users'
  ) {
    return 'staff-agents';
  }
  if (
    key === 'support-tickets' ||
    key === 'tickets' ||
    Boolean(params.get('ticket'))
  ) {
    return 'support-tickets';
  }
  if (
    key === 'knowledge-base' ||
    key === 'knowledge' ||
    key === 'kb' ||
    key === 'ai-support' ||
    key === 'faq'
  ) {
    return 'knowledge-base';
  }
  if (key === 'retailer-applications' || key === 'retailers') {
    return 'retailer-applications';
  }
  if (key === 'retailer-accounts') return 'retailer-accounts';
  if (key === 'retailer-orders') return 'retailer-orders';
  if (key === 'activation-queue' || key === 'activations') return 'activation-queue';
  if (key === 'commission-ledger' || key === 'commissions') return 'commission-ledger';
  if (key === 'payout-requests' || key === 'payouts') return 'payout-requests';
  if (key === 'subscriber-billing' || key === 'billing') return 'subscriber-billing';
  if (key === 'subscribers') return 'subscribers';
  if (key === 'packages' || key === 'packages-catalogs' || key === 'catalogs') {
    return 'packages-catalogs';
  }
  if (key === 'top-up' || key === 'top-up-fulfillment') return 'top-up-fulfillment';
  if (key === 'dslink-pay' || key === 'pay' || key === 'orders') return 'dslink-pay';
  if (
    key === 'thermal-printer' ||
    key === 'printer' ||
    key === 'sticker' ||
    key === 'stickers' ||
    key === 'sticker-maker'
  ) {
    return 'thermal-printer';
  }
  if (key === 'print-labels') return 'print-labels';
  if (key === 'pending-reseller-orders') return 'pending-reseller-orders';
  if (key === 'reseller-management') return 'reseller-management';
  if (
    key === 'rental-christmas' ||
    key === 'rental-orders' ||
    key === 'christmas-offers' ||
    key === 'christmas-2026' ||
    key === 'free-kits' ||
    key === 'commitments' ||
    key === 'cancellations' ||
    key === 'refunds'
  ) {
    return 'rental-christmas';
  }
  if (
    key === 'seo' ||
    key === 'seo-settings' ||
    key === 'seo-preview' ||
    key === 'opengraph' ||
    key === 'settings'
  ) {
    return 'seo-settings';
  }
  if (
    key === 'wifibill' ||
    key === 'wifibill-admin' ||
    key === 'wifi-billing' ||
    key === 'wifibill/admin'
  ) {
    return 'wifibill-admin';
  }
  if (
    key === 'whatsapp' ||
    key === 'whatsapp-control' ||
    key === 'whatsapp-center' ||
    key === 'messenger'
  ) {
    return 'whatsapp-control';
  }
  if (
    key === 'api-config' ||
    key === 'integrations' ||
    key === 'api-settings'
  ) {
    return 'api-config';
  }
  if (
    key === 'reports-analytics' ||
    key === 'reports' ||
    key === 'analytics'
  ) {
    return 'reports-analytics';
  }
  if (key === 'owner-dashboard' || key === 'owner' || key === 'business') {
    return 'owner-dashboard';
  }
  if (key === 'unified-inbox' || key === 'inbox') {
    return 'unified-inbox';
  }
  if (key === 'team-ops' || key === 'employees' || key === 'attendance' || key === 'shifts' || key === 'tasks') {
    return 'team-ops';
  }
  if (key === 'calling-payments' || key === 'calling' || key === 'pbx' || key === 'manual-payments' || key === 'satisfaction') {
    return 'calling-payments';
  }
  if (
    key === 'global-operations' ||
    key === 'pricing' ||
    key === 'warranty' ||
    key === 'storefront'
  ) {
    return 'global-operations';
  }
  return 'knowledge-base';
}

export const ADMIN_BASE_PATH = '/hugli';

export const ALL_ADMIN_GLOBAL_ROUTES: ReadonlySet<string> = new Set([
  '/hugli',
  '/hugli/login',
  '/hugli/auth',
  '/hugli/reset-password',
  '/hugli/global',
  '/hugli/ai-ops',
  '/hugli/ai-operations',
  '/hugli/knowledge',
  '/hugli/knowledge-base',
  '/hugli/kb',
  '/hugli/faq',
  '/hugli/tickets',
  '/hugli/support-tickets',
  '/hugli/users',
  '/hugli/agents',
  '/hugli/staff',
  '/hugli/staff-agents',
  '/hugli/retailers',
  '/hugli/retailer-applications',
  '/hugli/retailer-accounts',
  '/hugli/retailer-orders',
  '/hugli/activation-queue',
  '/hugli/commission-ledger',
  '/hugli/payout-requests',
  '/hugli/billing',
  '/hugli/subscriber-billing',
  '/hugli/subscribers',
  '/hugli/packages',
  '/hugli/packages-catalogs',
  '/hugli/top-up',
  '/hugli/top-up-fulfillment',
  '/hugli/dslink-pay',
  '/hugli/pay',
  '/hugli/thermal-printer',
  '/hugli/printer',
  '/hugli/stickers',
  '/hugli/pricing',
  '/hugli/warranty',
  '/hugli/rental-christmas',
  '/hugli/rental-orders',
  '/hugli/christmas-offers',
  '/hugli/seo',
  '/hugli/seo-settings',
  '/hugli/seo-preview',
  '/hugli/settings',
  '/hugli/wifibill',
  '/hugli/wifibill-admin',
  '/hugli/wifi-billing',
  '/hugli/whatsapp',
  '/hugli/whatsapp-control',
  '/hugli/whatsapp-center',
  '/hugli/messenger',
  '/hugli/api-config',
  '/hugli/integrations',
  '/hugli/api-settings',
  '/hugli/reports',
  '/hugli/reports-analytics',
  '/hugli/analytics',
  '/hugli/owner-dashboard',
  '/hugli/owner',
  '/hugli/unified-inbox',
  '/hugli/inbox',
  '/hugli/team-ops',
  '/hugli/employees',
  '/hugli/attendance',
  '/hugli/shifts',
  '/hugli/tasks',
  '/hugli/calling-payments',
  '/hugli/calling',
  '/hugli/satisfaction',
  '/hugli/global-operations',
]);

export function isAdminGlobalPathname(normalizedPath: string): boolean {
  const clean = normalizedPath.replace(/\/+$/, '').toLowerCase() || '/';
  return ALL_ADMIN_GLOBAL_ROUTES.has(clean);
}

export function sanitizeAdminNextPath(candidate?: string | null): string {
  const raw = String(candidate || '').trim();
  if (!raw || !raw.startsWith('/hugli')) return '/hugli';
  if (
    raw.startsWith('/hugli/login') ||
    raw.startsWith('/hugli/auth') ||
    raw.startsWith('/hugli/reset-password')
  ) {
    return '/hugli';
  }
  if (raw.startsWith('//') || raw.includes('\\')) return '/hugli';
  return raw;
}
