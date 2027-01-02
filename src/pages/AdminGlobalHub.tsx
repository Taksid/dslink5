import React, { Suspense, lazy, useEffect, useState, useMemo } from 'react';
import {
  ShieldCheck,
  Truck,
  RefreshCw,
  Download,
  Lock,
  Save,
  ClipboardList,
  DollarSign,
  Users,
  FileCheck,
  Package,
  Printer,
  CreditCard,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  Building2,
  Menu,
  X,
  Sun,
  Moon,
  Bell,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Clock,
  Smartphone,
  ArrowDownLeft,
  ArrowUpRight,
  Percent,
  BarChart3,
  Settings,
  Activity,
  KeyRound,
  LogOut,
  Headphones,
  BookOpen,
  Globe,
  Layers,
  Sparkles,
  MessageSquare,
  Phone,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { AdminLoginScreen, type VerifiedAdminAuthResult } from '../components/AdminLoginScreen';
import type { PayAdminModuleId } from '../components/payAdmin/types';
const AdminDSLinkPayPanel = lazy(() =>
  import('../components/AdminDSLinkPayPanel').then((m) => ({ default: m.AdminDSLinkPayPanel }))
);
const AdminRentalChristmasPanel = lazy(() =>
  import('../components/AdminRentalChristmasPanel').then((m) => ({
    default: m.AdminRentalChristmasPanel,
  }))
);
const AdminSubscriberBillingPanel = lazy(
  () => import('../components/AdminSubscriberBillingPanel')
);
const AdminTopUpFulfillmentPanel = lazy(() =>
  import('../components/AdminTopUpFulfillmentPanel').then((m) => ({
    default: m.AdminTopUpFulfillmentPanel,
  }))
);
const AdminRetailerHubPanel = lazy(() =>
  import('../components/AdminRetailerHubPanel').then((m) => ({
    default: m.AdminRetailerHubPanel,
  }))
);
const AdminThermalPrinterHub = lazy(() =>
  import('../components/AdminThermalPrinterHub').then((m) => ({
    default: m.AdminThermalPrinterHub,
  }))
);
const AdminKnowledgeBasePanel = lazy(() =>
  import('../components/AdminKnowledgeBasePanel').then((m) => ({
    default: m.AdminKnowledgeBasePanel,
  }))
);
const AdminSupportTicketsPanel = lazy(() =>
  import('../components/AdminSupportTicketsPanel').then((m) => ({
    default: m.AdminSupportTicketsPanel,
  }))
);
const AdminStaffAgentsPanel = lazy(() =>
  import('../components/AdminStaffAgentsPanel').then((m) => ({
    default: m.AdminStaffAgentsPanel,
  }))
);
const AdminAIOperationsPanel = lazy(() =>
  import('../components/AdminAIOperationsPanel').then((m) => ({
    default: m.AdminAIOperationsPanel,
  }))
);
const AdminWhatsAppControlCenter = lazy(() =>
  import('../components/AdminWhatsAppControlCenter').then((m) => ({
    default: m.AdminWhatsAppControlCenter,
  }))
);
const AdminApiConfigPanel = lazy(() =>
  import('../components/AdminApiConfigPanel').then((m) => ({
    default: m.AdminApiConfigPanel,
  }))
);
const AdminOwnerDashboard = lazy(() =>
  import('../components/AdminOwnerDashboard').then((m) => ({
    default: m.AdminOwnerDashboard,
  }))
);
const AdminUnifiedInbox = lazy(() =>
  import('../components/AdminUnifiedInbox').then((m) => ({
    default: m.AdminUnifiedInbox,
  }))
);
const AdminTeamOperations = lazy(() =>
  import('../components/AdminTeamOperations').then((m) => ({
    default: m.AdminTeamOperations,
  }))
);
const AdminCallingSatisfaction = lazy(() =>
  import('../components/AdminCallingSatisfaction').then((m) => ({
    default: m.AdminCallingSatisfaction,
  }))
);
const AdminSeoPreviewCard = lazy(() =>
  import('../components/AdminSeoPreviewCard').then((m) => ({
    default: m.AdminSeoPreviewCard,
  }))
);
const WifiBillSuperAdminPage = lazy(() =>
  import('./WifiBillSuperAdminPage').then((m) => ({
    default: m.WifiBillSuperAdminPage,
  }))
);
import { syncAdminProductPriceToServer, useCentralPricing, formatBdt } from '../lib/pricingConfig';
import {
  supabaseBrowser,
  getAdminAuthHeaders,
  getAdminAuthHeadersSync,
  getAdminAccessToken,
  getAdminSessionEmail,
  setAdminSession,
  clearAdminSession,
  verifyAdminMagicTokenFromUrlOnce,
} from '../lib/supabaseBrowser';
import {
  resolveAdminSectionFromLocation,
  sanitizeAdminNextPath,
  type AdminSectionId,
} from '../lib/adminAccessMode';

interface AdminGlobalHubProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

export const AdminGlobalHubPage: React.FC<AdminGlobalHubProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { standard4xPrice, miniKitPrice, rentalKitPrice, refreshPricing } = useCentralPricing();

  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>('checking');
  const [authConfig, setAuthConfig] = useState<{
    supabaseConfigured: boolean;
    needsInitialSetup: boolean;
  }>({ supabaseConfigured: false, needsInitialSetup: false });
  const [adminEmail, setAdminEmail] = useState<string>(() => getAdminSessionEmail());
  const [adminRole, setAdminRole] = useState<string>('admin');
  const [adminExpiresAt, setAdminExpiresAt] = useState<number>(0);
  const [overview, setOverview] = useState<any | null>(null);
  const [warrantySearch, setWarrantySearch] = useState('');
  const [resellerAdminData, setResellerAdminData] = useState<{
    applications: any[];
    resellerOrders: any[];
    withdrawals: any[];
    settings: {
      hardwareDiscountPercent: number;
      enabledCurrencies: string[];
      enabledPayoutMethods: string[];
    };
  }>({
    applications: [],
    resellerOrders: [],
    withdrawals: [],
    settings: {
      hardwareDiscountPercent: 15,
      enabledCurrencies: ['BDT', 'USD', 'GBP', 'EUR', 'AED', 'SGD', 'MYR', 'MMK', 'CNY'],
      enabledPayoutMethods: ['bKash', 'Nagad', 'Rocket', 'Bank Payout via NPSB'],
    },
  });

  const [activeSection, setActiveSection] = useState<AdminSectionId>(() =>
    resolveAdminSectionFromLocation()
  );

  // Classic SaaS Shell State (Sidebar, Mobile Drawer, Dual Theme, DSLink Pay Sub-Module)
  const [paySubModule, setPaySubModule] = useState<PayAdminModuleId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem('dslink_admin_sidebar_collapsed') === '1'; } catch { return false; }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('dslink_admin_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch { /* ignore */ }
    return 'dark';
  });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [topbarBadges, setTopbarBadges] = useState<{ pending: number; unread: number }>({
    pending: 0,
    unread: 0,
  });

  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Application filters
  const [appTypeFilter, setAppTypeFilter] = useState<string>('ALL');
  const [appCountryFilter, setAppCountryFilter] = useState<string>('ALL');
  const [appStatusFilter, setAppStatusFilter] = useState<string>('ALL');

  // Order filters
  const [orderResellerFilter, setOrderResellerFilter] = useState<string>('ALL');
  const [orderCountryFilter, setOrderCountryFilter] = useState<string>('ALL');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState<string>('ALL');
  const [orderFulfillmentFilter, setOrderFulfillmentFilter] = useState<string>('ALL');

  // Bulk Print Selection
  const [selectedOrderIdsForPrint, setSelectedOrderIdsForPrint] = useState<string[]>([]);
  const [printMode, setPrintMode] = useState<'shipping-label' | 'packing-slip'>('shipping-label');

  // Pricing & Shipping forms
  const [stdPriceInput, setStdPriceInput] = useState(String(standard4xPrice));
  const [miniPriceInput, setMiniPriceInput] = useState(String(miniKitPrice));
  const [rentalPriceInput, setRentalPriceInput] = useState(String(rentalKitPrice));
  const [discountPercentInput, setDiscountPercentInput] = useState('15');
  const [intlFeeInput, setIntlFeeInput] = useState('2500');
  const [blockedInput, setBlockedInput] = useState('KP,SY,IR,CU,AF');
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    setStdPriceInput(String(standard4xPrice));
    setMiniPriceInput(String(miniKitPrice));
    setRentalPriceInput(String(rentalKitPrice));
  }, [standard4xPrice, miniKitPrice, rentalKitPrice]);

  // Apply noindex to admin panel & sync Light/Dark theme class (restore dark on exit for public storefront)
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = 'Admin Global Operations & DSLink Pay | DSLink';
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = 'noindex, nofollow, noarchive';
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (adminTheme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try { localStorage.setItem('dslink_admin_theme', adminTheme); } catch { /* ignore */ }
    return () => {
      root.classList.add('dark');
    };
  }, [adminTheme]);

  useEffect(() => {
    try { localStorage.setItem('dslink_admin_sidebar_collapsed', sidebarCollapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !adminEmail.trim()) return;
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAdminAuthHeaders(adminEmail.trim());
        const res = await fetch('/api/admin/pay-ops/overview', { headers, cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!cancelled && res.ok && data?.success && data.stats) {
          setTopbarBadges({
            pending: Number(data.stats.pendingCount || 0),
            unread: Number(data.stats.unreadNotifications || 0),
          });
        }
      } catch {
        // non-blocking badge fetch
      }
    })();
    return () => { cancelled = true; };
  }, [authStatus, adminEmail, activeSection, paySubModule]);

  const redirectToAdminLogin = (reason?: string) => {
    clearAdminSession();
    setAdminEmail('');
    setAdminRole('admin');
    setAdminExpiresAt(0);
    setOverview(null);
    setResellerAdminData({
      applications: [],
      resellerOrders: [],
      withdrawals: [],
      settings: {
        hardwareDiscountPercent: 15,
        enabledCurrencies: ['BDT', 'USD', 'GBP', 'EUR', 'AED', 'SGD', 'MYR', 'MMK', 'CNY'],
        enabledPayoutMethods: ['bKash', 'Nagad', 'Rocket', 'Bank Payout via NPSB'],
      },
    });
    if (reason) setAuthError(reason);
    setAuthStatus('unauthenticated');
    if (typeof window !== 'undefined') {
      const p = window.location.pathname;
      const hasMagic = new URLSearchParams(window.location.search).has('magic_token');
      if (p !== '/hugli/login' && p !== '/hugli/auth' && p !== '/hugli/reset-password' && !hasMagic) {
        const currentTarget = `${window.location.pathname}${window.location.search}`;
        const nextUrl = `/hugli/login?next=${encodeURIComponent(sanitizeAdminNextPath(currentTarget))}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
  };

  // Strict auth bootstrap: verify existing session with server before rendering ANY admin UI
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const statusRes = await fetch('/api/admin/auth/status', { cache: 'no-store' });
        const statusData = await statusRes.json().catch(() => null);
        if (active && statusData) {
          setAuthConfig({
            supabaseConfigured: Boolean(statusData.supabaseConfigured),
            needsInitialSetup: Boolean(statusData.needsInitialSetup),
          });
        }

        // Check recovery link URL — never auto-bypass into dashboard
        if (typeof window !== 'undefined') {
          const isRecovery =
            window.location.pathname === '/hugli/reset-password' ||
            window.location.hash.includes('type=recovery');
          if (isRecovery) {
            if (active) setAuthStatus('unauthenticated');
            return;
          }

          // Check single-use magic_token BEFORE redirecting — deduplicated across remounts
          const magicAttempt = verifyAdminMagicTokenFromUrlOnce();
          if (magicAttempt.hasMagicToken && magicAttempt.promise) {
            const verifyOutcome = await magicAttempt.promise;
            if (!verifyOutcome.ok || !verifyOutcome.accessToken) {
              if (active) {
                redirectToAdminLogin(
                  verifyOutcome.error ||
                    'This authentication link is invalid or has already been used. Please request a new link.'
                );
              }
              return;
            }
            const verifiedToken = verifyOutcome.accessToken;
            const verifiedEmail = verifyOutcome.email || '';
            const verifiedRole = verifyOutcome.role || 'admin';
            const expMs = Number(verifyOutcome.expiresAt || 0);
            const targetPath = sanitizeAdminNextPath(
              verifyOutcome.nextPath || magicAttempt.fallbackNext
            );
            setAdminSession(verifiedToken, verifiedEmail, expMs);
            if (active) {
              window.history.replaceState({}, '', targetPath);
              const [tp, tq = ''] = targetPath.split('?');
              setActiveSection(resolveAdminSectionFromLocation(tp, tq));
              setAdminEmail(verifiedEmail);
              setAdminRole(verifiedRole);
              setAdminExpiresAt(expMs);
              setAuthError(null);
              setAuthStatus('authenticated');
            }
            return;
          }
        }

        let token = getAdminAccessToken();
        if (!token && supabaseBrowser) {
          const { data } = await supabaseBrowser.auth.getSession().catch(() => ({ data: { session: null } }));
          if (data?.session?.access_token) {
            token = data.session.access_token;
          }
        }

        const meRes = await fetch('/api/admin/me', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const meData = await meRes.json().catch(() => null);
        if (!meRes.ok || !meData?.authenticated) {
          if (token && supabaseBrowser) {
            await supabaseBrowser.auth.signOut().catch(() => {});
          }
          if (active) {
            redirectToAdminLogin(
              token ? 'Your admin session has expired. Please sign in again.' : undefined
            );
          }
          return;
        }

        const verifiedEmail = String(meData.email || '');
        const expMs = Number(meData.expiresAt || 0);
        setAdminSession(token, verifiedEmail, expMs);
        if (active) {
          setAdminEmail(verifiedEmail);
          setAdminRole(String(meData.role || 'admin'));
          setAdminExpiresAt(expMs);
          setAuthError(null);
          setAuthStatus('authenticated');
        }
      } catch {
        if (active) redirectToAdminLogin('Unable to verify admin session. Please sign in.');
      }
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Periodic session expiration check while authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    const interval = window.setInterval(() => {
      if (adminExpiresAt > 0 && Date.now() >= adminExpiresAt) {
        redirectToAdminLogin('Your admin session has expired. Please sign in again.');
      }
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [authStatus, adminExpiresAt]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setActiveSection(resolveAdminSectionFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectSection = (nextSection: AdminSectionId) => {
    setActiveSection(nextSection);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.pathname = `/hugli/${nextSection}`;
        url.searchParams.delete('tab');
        url.searchParams.delete('magic_token');
        url.searchParams.delete('next');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // ignore history error
      }
    }
  };

  const buildSyncAdminHeaders = (extra?: Record<string, string>): Record<string, string> =>
    getAdminAuthHeadersSync(adminEmail, extra);

  const handleAuthenticated = (auth: VerifiedAdminAuthResult) => {
    setAdminSession(auth.token, auth.email, auth.expiresAt);
    setAdminEmail(auth.email);
    setAdminRole(auth.role);
    setAdminExpiresAt(auth.expiresAt);
    setAuthError(null);
    setStatusMsg(null);
    setAuthConfig((prev) => ({ ...prev, needsInitialSetup: false }));
    setAuthStatus('authenticated');

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const nextTarget = sanitizeAdminNextPath(auth.nextPath || params.get('next'));
      if (
        window.location.pathname === '/hugli/login' ||
        window.location.pathname === '/hugli/auth' ||
        window.location.pathname === '/hugli/reset-password' ||
        Boolean(auth.nextPath)
      ) {
        window.history.replaceState({}, '', nextTarget);
        const [np, nq = ''] = nextTarget.split('?');
        setActiveSection(resolveAdminSectionFromLocation(np, nq));
      }
    }
  };

  const handleAdminSignOut = async () => {
    const token = getAdminAccessToken();
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // Proceed with local cleanup even if network call fails
    }
    if (supabaseBrowser) {
      await supabaseBrowser.auth.signOut().catch(() => {});
    }
    setStatusMsg(null);
    redirectToAdminLogin();
  };

  const loadAllAdminData = async () => {
    setLoading(true);
    setAuthError(null);
    const parseJsonSafe = async (res: Response) => {
      const text = await res.text();
      try {
        return text ? JSON.parse(text) : null;
      } catch {
        return null;
      }
    };
    try {
      const headers = await getAdminAuthHeaders(adminEmail);
      const [overviewRes, resellerRes] = await Promise.all([
        fetch('/api/admin/overview', {
          headers,
          cache: 'no-store',
        }),
        fetch('/api/admin/reseller/overview', {
          headers,
          cache: 'no-store',
        }).catch(() => null),
      ]);

      if (overviewRes.status === 401 || overviewRes.status === 403) {
        redirectToAdminLogin('Your session expired or lacks permission. Please sign in again.');
        return;
      }

      const overviewData = await parseJsonSafe(overviewRes);
      const resellerData = resellerRes ? await parseJsonSafe(resellerRes) : null;

      if (!overviewRes.ok || !overviewData?.success) {
        const statusHint = !overviewData ? ` (HTTP ${overviewRes.status})` : '';
        setAuthError(
          overviewData?.error ||
            `Admin API returned an unexpected response${statusHint}. Please retry.`
        );
        setOverview(null);
      } else {
        setOverview(overviewData);
        setIntlFeeInput(String(overviewData.shippingConfig?.internationalFeeBdt ?? 2500));
        setBlockedInput((overviewData.shippingConfig?.blockedCountries || []).join(','));
        if (resellerRes && resellerRes.ok && resellerData?.success) {
          setResellerAdminData({
            applications: resellerData.applications || [],
            resellerOrders: resellerData.resellerOrders || [],
            withdrawals: resellerData.withdrawals || [],
            settings: resellerData.settings || resellerAdminData.settings,
          });
          setDiscountPercentInput(String(resellerData.settings?.hardwareDiscountPercent ?? 15));
          if (selectedOrderIdsForPrint.length === 0 && (resellerData.resellerOrders || []).length > 0) {
            setSelectedOrderIdsForPrint([resellerData.resellerOrders[0].id]);
          }
        }
      }
    } catch (err: any) {
      setAuthError(
        `Failed to connect to admin API (${err?.message || 'network error'}). Check server connectivity and retry.`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authStatus === 'authenticated') {
      loadAllAdminData();
    }
  }, [authStatus]);

  const handleApplicationDecision = async (applicationId: string, status: string) => {
    setStatusMsg(null);
    const headers = await getAdminAuthHeaders(adminEmail, { 'Content-Type': 'application/json' });
    const res = await fetch(`/api/admin/reseller/applications/${encodeURIComponent(applicationId)}/status`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ status }),
    });
    if (res.status === 401) {
      redirectToAdminLogin('Your session has expired. Please sign in again.');
      return;
    }
    const data = await res.json();
    if (res.ok && data?.success) {
      setStatusMsg(`Application ${data.application.referenceNumber} updated to ${status}.`);
      loadAllAdminData();
    } else {
      setStatusMsg(data?.error || 'Could not update application status.');
    }
  };

  const handleResellerOrderUpdate = async (
    orderId: string,
    updates: {
      paymentStatus?: string;
      fulfillmentStatus?: string;
      trackingNumber?: string;
      carrierName?: string;
    }
  ) => {
    setStatusMsg(null);
    const headers = await getAdminAuthHeaders(adminEmail, { 'Content-Type': 'application/json' });
    const res = await fetch(`/api/admin/reseller/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updates),
    });
    if (res.status === 401) {
      redirectToAdminLogin('Your session has expired. Please sign in again.');
      return;
    }
    const data = await res.json();
    if (res.ok && data?.success) {
      setStatusMsg(
        `Order ${data.order.orderNumber} updated — Payment: ${data.order.paymentStatus}, Fulfillment: ${data.order.fulfillmentStatus}, Profit: ${data.order.profitStatus}.`
      );
      loadAllAdminData();
    } else {
      setStatusMsg(data?.error || 'Could not update reseller order.');
    }
  };

  const handleWithdrawalDecision = async (
    withdrawalId: string,
    status: 'Processing' | 'Completed' | 'Failed' | 'Rejected',
    adminNote?: string
  ) => {
    setStatusMsg(null);
    const headers = await getAdminAuthHeaders(adminEmail, { 'Content-Type': 'application/json' });
    const res = await fetch(`/api/admin/reseller/withdrawals/${encodeURIComponent(withdrawalId)}/status`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        status,
        adminNote,
        callbackIdempotencyKey: `ADM-WD-${withdrawalId}-${status}`,
      }),
    });
    if (res.status === 401) {
      redirectToAdminLogin('Your session has expired. Please sign in again.');
      return;
    }
    const data = await res.json();
    if (res.ok && data?.success) {
      setStatusMsg(`Withdrawal ${data.withdrawal.reference} marked ${status}.`);
      loadAllAdminData();
    } else {
      setStatusMsg(data?.error || 'Could not update withdrawal.');
    }
  };

  const handleSaveResellerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const headers = await getAdminAuthHeaders(adminEmail, { 'Content-Type': 'application/json' });
    const res = await fetch('/api/admin/reseller/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        hardwareDiscountPercent: Number(discountPercentInput),
      }),
    });
    if (res.status === 401) {
      redirectToAdminLogin('Your session has expired. Please sign in again.');
      return;
    }
    const data = await res.json();
    if (res.ok && data?.success) {
      setStatusMsg(`Reseller hardware discount updated to ${discountPercentInput}% across catalog.`);
      loadAllAdminData();
    } else {
      setStatusMsg(data?.error || 'Could not update reseller settings.');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await syncAdminProductPriceToServer('starlink-standard-4x', Number(stdPriceInput), { adminEmail });
      await syncAdminProductPriceToServer('starlink-mini-kit', Number(miniPriceInput), { adminEmail });
      await syncAdminProductPriceToServer('starlink-rental-kit', Number(rentalPriceInput), { adminEmail });
      await refreshPricing();
      setStatusMsg('Centralized product prices updated across storefront, cart, checkout, and reseller catalog.');
      loadAllAdminData();
    } catch (err: any) {
      setStatusMsg(err?.message || 'Error saving product pricing.');
    }
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const blockedCountries = blockedInput
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const headers = await getAdminAuthHeaders(adminEmail, { 'Content-Type': 'application/json' });
    const res = await fetch('/api/shipping/config', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        internationalFeeBdt: Number(intlFeeInput),
        blockedCountries,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      setStatusMsg('Worldwide shipping fee and restricted-country rules updated.');
      loadAllAdminData();
    } else {
      setStatusMsg(data?.error || 'Failed to update shipping config.');
    }
  };

  const handleExportBackup = async () => {
    const headers = await getAdminAuthHeaders(adminEmail);
    const res = await fetch('/api/admin/backup', {
      headers,
    });
    if (res.status === 401) {
      redirectToAdminLogin('Your session has expired. Please sign in again.');
      return;
    }
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dslink-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Filtered Applications
  const filteredApplications = useMemo(() => {
    return resellerAdminData.applications.filter((app) => {
      if (appTypeFilter !== 'ALL' && app.applicationType !== appTypeFilter) return false;
      if (appCountryFilter !== 'ALL' && app.countryCode !== appCountryFilter) return false;
      if (appStatusFilter !== 'ALL' && app.status !== appStatusFilter) return false;
      return true;
    });
  }, [resellerAdminData.applications, appTypeFilter, appCountryFilter, appStatusFilter]);

  // Filtered Reseller Orders
  const filteredResellerOrders = useMemo(() => {
    return resellerAdminData.resellerOrders.filter((ord) => {
      if (orderResellerFilter !== 'ALL' && ord.resellerId !== orderResellerFilter) return false;
      if (orderCountryFilter !== 'ALL' && ord.shippingAddress?.countryCode !== orderCountryFilter) return false;
      if (orderPaymentFilter !== 'ALL' && ord.paymentStatus !== orderPaymentFilter) return false;
      if (orderFulfillmentFilter !== 'ALL' && ord.fulfillmentStatus !== orderFulfillmentFilter) return false;
      return true;
    });
  }, [
    resellerAdminData.resellerOrders,
    orderResellerFilter,
    orderCountryFilter,
    orderPaymentFilter,
    orderFulfillmentFilter,
  ]);

  const ordersToPrint = useMemo(() => {
    return resellerAdminData.resellerOrders.filter((o) =>
      selectedOrderIdsForPrint.includes(o.id)
    );
  }, [resellerAdminData.resellerOrders, selectedOrderIdsForPrint]);

  const toggleSelectOrderForPrint = (id: string) => {
    setSelectedOrderIdsForPrint((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  if (authStatus === 'checking') {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
        <SiteHeader
          sectionLabel="Private Admin Portal"
          onNavigate={onNavigate}
          onBackToMainSite={onBackToMainSite}
        />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center space-y-3">
            <Lock className="w-7 h-7 text-emerald-400 mx-auto animate-pulse" />
            <p className="text-xs font-mono text-slate-400">Verifying administrator session...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (authStatus !== 'authenticated') {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
        <SiteHeader
          sectionLabel="Private Admin Sign In"
          onNavigate={onNavigate}
          onBackToMainSite={onBackToMainSite}
        />
        <main className="flex-1 flex items-center justify-center">
          <AdminLoginScreen
            needsInitialSetup={authConfig.needsInitialSetup}
            supabaseConfigured={authConfig.supabaseConfigured}
            initialError={authError}
            onAuthenticated={handleAuthenticated}
          />
        </main>
        <Footer />
      </div>
    );
  }

  const payNavItems: Array<{ id: PayAdminModuleId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pending', label: 'Pending Payments', icon: Clock, badge: topbarBadges.pending || undefined },
    { id: 'payments', label: 'Payment Management', icon: CreditCard },
    { id: 'transactions', label: 'Transactions', icon: ClipboardList },
    { id: 'merchants', label: 'Merchants', icon: Building2 },
    { id: 'agents', label: 'Agents', icon: Smartphone },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'deposits', label: 'Deposits', icon: ArrowDownLeft },
    { id: 'withdrawals', label: 'Withdrawals', icon: ArrowUpRight },
    { id: 'commissions', label: 'Commissions', icon: Percent },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'gateway-settings', label: 'Gateway Settings', icon: ShieldCheck },
    { id: 'api-management', label: 'API & Webhooks', icon: KeyRound },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: topbarBadges.unread || undefined },
    { id: 'admins', label: 'Admin Roles', icon: Lock },
    { id: 'activity-logs', label: 'Activity Logs', icon: Activity },
    { id: 'system-settings', label: 'System Settings', icon: Settings },
  ];

  const otherGroups: Array<{
    title: string;
    items: Array<{ id: AdminSectionId; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      title: 'Business Automation',
      items: [
        { id: 'owner-dashboard', label: 'Owner Dashboard', icon: LayoutDashboard },
        { id: 'unified-inbox', label: 'Unified Inbox', icon: MessageSquare },
        { id: 'team-ops', label: 'Team & Attendance', icon: Users },
        { id: 'calling-payments', label: 'Calling & Payments', icon: Phone },
      ],
    },
    {
      title: 'Operations',
      items: [
        { id: 'ai-operations', label: 'AI Operations', icon: Sparkles },
        { id: 'whatsapp-control', label: 'WhatsApp & Messenger', icon: MessageSquare },
        { id: 'support-tickets', label: 'Support Tickets', icon: Headphones },
        { id: 'knowledge-base', label: 'Knowledge Base', icon: BookOpen },
        { id: 'top-up-fulfillment', label: 'Starlink Top-Up', icon: RefreshCw },
        { id: 'thermal-printer', label: 'Thermal Printer', icon: Printer },
      ],
    },
    {
      title: 'Commerce & Partners',
      items: [
        { id: 'retailer-applications', label: 'Retailer Applications', icon: FileCheck },
        { id: 'retailer-accounts', label: 'Retailer Accounts', icon: Users },
        { id: 'retailer-orders', label: 'Retailer Orders', icon: Package },
        { id: 'activation-queue', label: 'Activation Queue', icon: CheckCircle2 },
        { id: 'commission-ledger', label: 'Commission Ledger', icon: DollarSign },
        { id: 'payout-requests', label: 'Payout Requests', icon: ArrowUpRight },
        { id: 'subscriber-billing', label: 'Subscriber Billing', icon: CreditCard },
        { id: 'subscribers', label: 'Subscribers', icon: Users },
        { id: 'packages-catalogs', label: 'Packages & Kits', icon: Layers },
        { id: 'rental-christmas', label: 'Rental & New Year', icon: Package },
        { id: 'global-operations', label: 'Pricing & Warranty', icon: Globe },
      ],
    },
    {
      title: 'Platform',
      items: [
        { id: 'api-config', label: 'API & Integrations', icon: KeyRound },
        { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
        { id: 'staff-agents', label: 'Staff & Agents', icon: ShieldCheck },
        { id: 'seo-settings', label: 'SEO & Preview', icon: Globe },
        { id: 'wifibill-admin', label: 'WiFi Billing Admin', icon: Truck },
      ],
    },
  ];

  const selectPayModule = (mod: PayAdminModuleId) => {
    setPaySubModule(mod);
    handleSelectSection('dslink-pay');
    setMobileMenuOpen(false);
  };

  const selectGlobalSection = (sec: AdminSectionId) => {
    handleSelectSection(sec);
    setMobileMenuOpen(false);
  };

  const activeBreadcrumb = (() => {
    if (activeSection === 'dslink-pay') {
      const m = payNavItems.find((p) => p.id === paySubModule);
      return `DSLink Pay / ${m?.label || 'Dashboard'}`;
    }
    for (const g of otherGroups) {
      const hit = g.items.find((i) => i.id === activeSection);
      if (hit) return `${g.title} / ${hit.label}`;
    }
    return 'Admin Operations';
  })();

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3">
        {!collapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-xs">
              DS
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-bold text-slate-900 dark:text-white">DSLink Pay</div>
              <div className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">Admin Console</div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-xs">
            DS
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((v) => !v)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        <div>
          {!collapsed ? (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              DSLink Pay
            </div>
          ) : null}
          <div className="space-y-0.5">
            {payNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === 'dslink-pay' && paySubModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPayModule(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed ? <span className="min-w-0 flex-1 truncate text-left">{item.label}</span> : null}
                  {!collapsed && item.badge ? (
                    <span className="font-mono text-[10px] font-bold tabular-nums text-amber-700 dark:text-amber-400">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {otherGroups.map((group) => (
          <div key={group.title}>
            {!collapsed ? (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.title}
              </div>
            ) : (
              <div className="my-2 border-t border-slate-200 dark:border-slate-800" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectGlobalSection(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span className="min-w-0 flex-1 truncate text-left">{item.label}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Quick Links */}
      <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-2 space-y-1">
        <a
          href="/"
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70 ${collapsed ? 'justify-center px-0' : ''}`}
        >
          <Globe className="h-4 w-4 shrink-0" />
          {!collapsed ? <span className="truncate">Storefront</span> : null}
        </a>
        <button
          type="button"
          onClick={handleAdminSignOut}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 ${collapsed ? 'justify-center px-0' : ''}`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed ? <span className="truncate">Sign Out</span> : null}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#070b12] text-slate-900 dark:text-slate-100 font-sans flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col sticky top-0 h-[100dvh] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] transition-[width] duration-200 print:hidden ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[256px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-[100] flex lg:hidden print:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex h-full w-[268px] flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute right-2.5 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0b101a]/95 px-4 backdrop-blur-sm sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
              {activeBreadcrumb}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {topbarBadges.pending > 0 ? (
              <button
                type="button"
                onClick={() => selectPayModule('pending')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{topbarBadges.pending}</span> Pending
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => selectPayModule('notifications')}
              title="Notifications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
              {topbarBadges.unread > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white">
                  {topbarBadges.unread > 9 ? '9+' : topbarBadges.unread}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setAdminTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={adminTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {adminTheme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => selectPayModule('system-settings')}
              title="System Settings"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[10px] font-bold text-white uppercase">
                  {(adminEmail || 'A').charAt(0)}
                </span>
                <span className="hidden md:inline max-w-[140px] truncate">{adminEmail}</span>
              </button>
              {profileMenuOpen ? (
                <div
                  className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1320] p-1.5 shadow-xl z-50 text-xs"
                  onMouseLeave={() => setProfileMenuOpen(false)}
                >
                  <div className="border-b border-slate-100 dark:border-slate-800 px-2.5 py-2">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{adminEmail}</div>
                    <div className="text-[11px] text-slate-500 capitalize">
                      {adminRole}{adminExpiresAt > 0 ? ` · Expires ${new Date(adminExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                    </div>
                  </div>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); loadAllAdminData(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh Data
                  </button>
                  {overview ? (
                    <button type="button" onClick={() => { setProfileMenuOpen(false); handleExportBackup(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Download className="h-3.5 w-3.5" /> Export JSON Backup
                    </button>
                  ) : null}
                  <button type="button" onClick={() => { setProfileMenuOpen(false); selectPayModule('system-settings'); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Settings className="h-3.5 w-3.5" /> System Settings
                  </button>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); handleAdminSignOut(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40">
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-5 sm:px-6 sm:py-6 space-y-5">
          {authError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-200 print:hidden">
              {authError}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/20 p-3.5 text-xs text-emerald-700 dark:text-emerald-200 print:hidden">
              {statusMsg}
            </div>
          )}

          <Suspense
            fallback={
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] p-8 text-center text-xs font-mono text-slate-500 dark:text-slate-400">
                Loading module...
              </div>
            }
          >
        <>
        {/* ================= SECTION: OWNER AI OPERATIONS CONTROL CENTER ================= */}
        {activeSection === 'ai-operations' && (
          <AdminAIOperationsPanel
            adminEmail={adminEmail}
            adminHeaders={() => buildSyncAdminHeaders()}
          />
        )}

        {/* ================= SECTION: WHATSAPP & MESSENGER AUTOMATION CONTROL CENTER ================= */}
        {activeSection === 'whatsapp-control' && (
          <AdminWhatsAppControlCenter
            adminEmail={adminEmail}
            onOpenAiOps={() => selectGlobalSection('ai-operations')}
          />
        )}

        {/* ================= SECTION: API & INTEGRATIONS CREDENTIAL MATRIX ================= */}
        {activeSection === 'api-config' && (
          <AdminApiConfigPanel adminEmail={adminEmail} mode="api-config" />
        )}

        {activeSection === 'owner-dashboard' && (
          <AdminOwnerDashboard adminEmail={adminEmail} />
        )}

        {activeSection === 'unified-inbox' && (
          <AdminUnifiedInbox adminEmail={adminEmail} />
        )}

        {activeSection === 'team-ops' && (
          <AdminTeamOperations adminEmail={adminEmail} />
        )}

        {activeSection === 'calling-payments' && (
          <AdminCallingSatisfaction adminEmail={adminEmail} />
        )}

        {/* ================= SECTION: REPORTS & ANALYTICS ================= */}
        {activeSection === 'reports-analytics' && (
          <AdminApiConfigPanel adminEmail={adminEmail} mode="reports" />
        )}

        {/* ================= SECTION: SUPABASE STAFF & AGENT ACCOUNTS ================= */}
        {activeSection === 'staff-agents' && (
          <AdminStaffAgentsPanel adminEmail={adminEmail} />
        )}

        {/* ================= SECTION: AI SUPPORT TICKETS & WHATSAPP ESCALATION DASHBOARD ================= */}
        {activeSection === 'support-tickets' && (
          <AdminSupportTicketsPanel adminHeaders={() => buildSyncAdminHeaders()} />
        )}

        {/* ================= SECTION: KNOWLEDGE BASE & AI SUPPORT AGENT STUDIO ================= */}
        {activeSection === 'knowledge-base' && (
          <AdminKnowledgeBasePanel adminHeaders={() => buildSyncAdminHeaders()} />
        )}

        {/* ================= SECTION: RETAILER, DROPSHIPPING & ACTIVATION HUB ================= */}
        {activeSection === 'retailer-applications' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="applications" />
        )}
        {activeSection === 'retailer-accounts' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="accounts" />
        )}
        {activeSection === 'retailer-orders' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="orders" />
        )}
        {activeSection === 'activation-queue' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="activation-queue" />
        )}
        {activeSection === 'commission-ledger' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="commission-ledger" />
        )}
        {activeSection === 'payout-requests' && (
          <AdminRetailerHubPanel adminEmail={adminEmail} initialSubTab="payout-requests" />
        )}

        {/* ================= SECTION: SUBSCRIBER BILLING SYSTEM ================= */}
        {activeSection === 'subscriber-billing' && (
          <AdminSubscriberBillingPanel
            key="sub-panel-dashboard"
            adminEmail={adminEmail}
            initialSubTab="dashboard"
          />
        )}
        {activeSection === 'subscribers' && (
          <AdminSubscriberBillingPanel
            key="sub-panel-subscribers"
            adminEmail={adminEmail}
            initialSubTab="subscribers"
          />
        )}
        {activeSection === 'packages-catalogs' && (
          <AdminSubscriberBillingPanel
            key="sub-panel-catalogs"
            adminEmail={adminEmail}
            initialSubTab="catalogs"
          />
        )}
        {activeSection === 'top-up-fulfillment' && (
          <AdminTopUpFulfillmentPanel adminHeaders={buildSyncAdminHeaders()} />
        )}

        {/* ================= SECTION 0: DSLINK PAY & CUSTOMER ORDERS ================= */}
        {activeSection === 'dslink-pay' && (
          <AdminDSLinkPayPanel
            adminEmail={adminEmail}
            onNavigate={onNavigate}
            activeSubModule={paySubModule}
            onSelectSubModule={setPaySubModule}
          />
        )}

        {/* ================= SECTION 0B: 50MM STICKER MAKER & THERMAL PRINTER HUB ================= */}
        {activeSection === 'thermal-printer' && (
          <AdminThermalPrinterHub adminEmail={adminEmail} />
        )}

        {/* ================= SECTION 1: RESELLER MANAGEMENT ================= */}
        {activeSection === 'reseller-management' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
                <div className="text-slate-400">Approved Resellers</div>
                <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                  {resellerAdminData.applications.filter((a) => a.status === 'Approved').length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
                <div className="text-slate-400">Hardware Discount Rate</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">
                  {resellerAdminData.settings.hardwareDiscountPercent}% (Pay {100 - resellerAdminData.settings.hardwareDiscountPercent}%)
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
                <div className="text-slate-400">Total Reseller Orders</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">
                  {resellerAdminData.resellerOrders.length}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
                <div className="text-slate-400">Payout Requests</div>
                <div className="text-2xl font-mono font-bold text-amber-300 mt-1">
                  {resellerAdminData.withdrawals.length}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSaveResellerSettings}
              className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs"
            >
              <h2 className="text-sm font-bold text-white">
                Reseller Wholesale Discount, Currencies &amp; Payout Configuration
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-400 mb-1">
                    Hardware Discount Percentage (Default: 15% → Reseller pays 85%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={discountPercentInput}
                    onChange={(e) => setDiscountPercentInput(e.target.value)}
                    className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Enabled Currencies (BDT Accounting Base)</label>
                  <input
                    type="text"
                    readOnly
                    value={resellerAdminData.settings.enabledCurrencies.join(', ')}
                    className="w-full bg-[#04070c] border border-slate-800 rounded-lg px-3 py-2 text-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Enabled Payout Channels</label>
                  <input
                    type="text"
                    readOnly
                    value={resellerAdminData.settings.enabledPayoutMethods.join(', ')}
                    className="w-full bg-[#04070c] border border-slate-800 rounded-lg px-3 py-2 text-slate-300"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Update Reseller Program Rules
              </button>
            </form>

            {/* Active Resellers Directory */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-white">Reseller Accounts &amp; Balances</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase">
                      <th className="py-2.5 px-3">Ref / Company</th>
                      <th className="py-2.5 px-3">Type / Country</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Pending Profit</th>
                      <th className="py-2.5 px-3">Available Balance</th>
                      <th className="py-2.5 px-3">Withdrawn Total</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {resellerAdminData.applications.map((acc) => (
                      <tr key={acc.id}>
                        <td className="py-3 px-3">
                          <div className="font-bold text-white">{acc.companyName}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {acc.referenceNumber} · {acc.businessEmail}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="uppercase font-mono text-slate-300">
                            {acc.applicationType} ({acc.countryCode})
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              acc.status === 'Approved'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                            }`}
                          >
                            {acc.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-amber-300">
                          BDT {(acc.pendingProfitBdt || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-emerald-300">
                          BDT {(acc.availableBalanceBdt || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-mono text-white">
                          BDT {(acc.withdrawnTotalBdt || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleApplicationDecision(acc.id, 'Approved')}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplicationDecision(acc.id, 'Suspended')}
                            className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-600 text-white font-bold cursor-pointer"
                          >
                            Suspend
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= SECTION 2: APPLICATIONS ================= */}
        {activeSection === 'applications' && (
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Reseller, Authorized Retailer &amp; Business Partnership Applications
                </h2>
                <p className="text-slate-400">
                  Filter and update reseller &amp; partner applications.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={appTypeFilter}
                  onChange={(e) => setAppTypeFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                >
                  <option value="ALL">All Types</option>
                  <option value="reseller">Reseller</option>
                  <option value="authorized_retailer">Authorized Retailer</option>
                  <option value="business_partnership">Business Partnership</option>
                </select>
                <select
                  value={appCountryFilter}
                  onChange={(e) => setAppCountryFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                >
                  <option value="ALL">All Countries</option>
                  <option value="BD">Bangladesh (BD)</option>
                  <option value="US">United States (US)</option>
                  <option value="GB">United Kingdom (GB)</option>
                  <option value="AE">UAE (AE)</option>
                  <option value="SG">Singapore (SG)</option>
                </select>
                <select
                  value={appStatusFilter}
                  onChange={(e) => setAppStatusFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Responded">Responded</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredApplications.map((app) => (
                <div
                  key={app.id}
                  className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-emerald-400">{app.referenceNumber}</span>
                      <span className="font-bold text-white text-sm">{app.companyName}</span>
                      <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200 font-mono">
                        {app.applicationType}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-bold">
                        {app.status}
                      </span>
                    </div>
                    <p className="text-slate-300">
                      Contact: {app.contactName} · {app.businessEmail} · {app.phone} · Country: {app.countryCode}
                    </p>
                    <p className="text-slate-400">
                      Address: {app.businessAddress} | Channels: {app.salesChannels} | Est. Volume:{' '}
                      {app.estimatedMonthlyVolume}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {app.applicationType === 'reseller' ? (
                      <>
                        {['Pending', 'Approved', 'Rejected', 'Suspended'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleApplicationDecision(app.id, st)}
                            className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                              app.status === st
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white/10 hover:bg-white/20 text-slate-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </>
                    ) : (
                      <>
                        {['Pending', 'Under Review', 'Responded', 'Approved'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleApplicationDecision(app.id, st)}
                            className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                              app.status === st
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white/10 hover:bg-white/20 text-slate-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= SECTION 3: PENDING RESELLER ORDERS ================= */}
        {activeSection === 'pending-reseller-orders' && (
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Reseller Customer Orders &amp; Profit Release Control
                </h2>
                <p className="text-slate-400">
                  Profit unlocks only when Delivered and Verified / Paid.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={orderCountryFilter}
                  onChange={(e) => setOrderCountryFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="ALL">All Countries</option>
                  <option value="BD">Bangladesh (BD)</option>
                  <option value="US">United States (US)</option>
                  <option value="GB">United Kingdom (GB)</option>
                </select>
                <select
                  value={orderPaymentFilter}
                  onChange={(e) => setOrderPaymentFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="ALL">All Payment Statuses</option>
                  <option value="Pending COD">Pending COD</option>
                  <option value="Awaiting Payment">Awaiting Payment</option>
                  <option value="Verified / Paid">Verified / Paid</option>
                  <option value="Refunded">Refunded</option>
                </select>
                <select
                  value={orderFulfillmentFilter}
                  onChange={(e) => setOrderFulfillmentFilter(e.target.value)}
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="ALL">All Fulfillment Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Processing">Processing</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Returned">Returned</option>
                </select>
              </div>
            </div>

            {filteredResellerOrders.length === 0 ? (
              <p className="text-slate-400 py-8 text-center">No matching reseller orders.</p>
            ) : (
              <div className="space-y-4">
                {filteredResellerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-white text-sm">{ord.orderNumber}</span>
                        <span className="px-2 py-0.5 rounded bg-white/10 text-emerald-300 font-bold">
                          Reseller: {ord.resellerCompany}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-500/30 font-bold">
                          Profit: {ord.profitStatus} (BDT {ord.totalHardwareProfitBdt.toLocaleString()})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderIdsForPrint([ord.id]);
                          setActiveSection('print-labels');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Branded Shipping Label
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-300">
                      <div>
                        <div className="text-neutral-500 font-bold">Customer &amp; 10-Field Shipping Address</div>
                        <div>
                          {ord.shippingAddress.fullName} ({ord.shippingAddress.phone})
                        </div>
                        <div>
                          {ord.shippingAddress.houseFlat}, {ord.shippingAddress.roadStreet},{' '}
                          {ord.shippingAddress.area}
                        </div>
                        <div>
                          {ord.shippingAddress.cityDistrict}, {ord.shippingAddress.stateDivision}{' '}
                          {ord.shippingAddress.postalCode}, {ord.shippingAddress.countryCode}
                        </div>
                      </div>
                      <div>
                        <div className="text-neutral-500 font-bold">Products &amp; Financial Breakdown</div>
                        {ord.items.map((it: any, i: number) => (
                          <div key={i}>
                            {it.name} × {it.quantity}
                          </div>
                        ))}
                        <div className="mt-1 font-mono text-[11px]">
                          Cost: BDT {ord.totalResellerCostBdt.toLocaleString()} | Customer Total: BDT{' '}
                          {ord.totalCustomerSellingBdt.toLocaleString()} | Collector: {ord.paymentCollector}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Payment:</span>
                          <select
                            value={ord.paymentStatus}
                            onChange={(e) =>
                              handleResellerOrderUpdate(ord.id, { paymentStatus: e.target.value })
                            }
                            className="bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white font-bold"
                          >
                            <option value="Pending COD">Pending COD</option>
                            <option value="Awaiting Payment">Awaiting Payment</option>
                            <option value="Verified / Paid">Verified / Paid</option>
                            <option value="Failed">Failed</option>
                            <option value="Refunded">Refunded</option>
                          </select>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-400">Fulfillment:</span>
                          <select
                            value={ord.fulfillmentStatus}
                            onChange={(e) =>
                              handleResellerOrderUpdate(ord.id, { fulfillmentStatus: e.target.value })
                            }
                            className="bg-[#0b0f17] border border-slate-700 rounded px-2 py-1 text-white font-bold"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="Returned">Returned</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleResellerOrderUpdate(ord.id, {
                              paymentStatus: 'Verified / Paid',
                              fulfillmentStatus: 'Delivered',
                            })
                          }
                          className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Confirm Delivery &amp; Payment (Release Profit)
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= SECTION 4: PRINT LABELS (INDIVIDUAL & BULK) ================= */}
        {activeSection === 'print-labels' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Reseller-Branded Shipping Labels &amp; Packing Slips (Individual &amp; Bulk Print)
                  </h2>
                  <p className="text-slate-400">
                    Print reseller-branded shipping labels or packing slips (wholesale costs omitted).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintMode('shipping-label')}
                    className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                      printMode === 'shipping-label' ? 'bg-cyan-400 text-[#04131a]' : 'bg-white/10 text-white'
                    }`}
                  >
                    Shipping Labels
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintMode('packing-slip')}
                    className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                      printMode === 'packing-slip' ? 'bg-cyan-400 text-[#04131a]' : 'bg-white/10 text-white'
                    }`}
                  >
                    Packing Slips
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Selected ({ordersToPrint.length})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedOrderIdsForPrint(resellerAdminData.resellerOrders.map((o) => o.id))
                  }
                  className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                >
                  Select All Orders
                </button>
                {resellerAdminData.resellerOrders.map((ord) => (
                  <label
                    key={ord.id}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer ${
                      selectedOrderIdsForPrint.includes(ord.id)
                        ? 'border-emerald-500 bg-emerald-950/40 text-white'
                        : 'border-slate-800 bg-[#04070c] text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedOrderIdsForPrint.includes(ord.id)}
                      onChange={() => toggleSelectOrderForPrint(ord.id)}
                    />
                    <span className="font-mono font-bold">{ord.orderNumber}</span>
                    <span>({ord.brandingSnapshot?.companyName || ord.resellerCompany})</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Printable Branded Sheets */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {ordersToPrint.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white text-slate-900 rounded-xl border-2 border-slate-900 p-6 space-y-4 shadow-lg"
                >
                  <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
                    <div className="flex items-center gap-3">
                      {ord.brandingSnapshot?.logoUrl && (
                        <img
                          src={ord.brandingSnapshot.logoUrl}
                          alt={ord.brandingSnapshot.companyName}
                          className="w-12 h-12 object-contain border border-slate-300 rounded p-1"
                        />
                      )}
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                          FROM (AUTHORIZED SENDER)
                        </div>
                        <div className="text-base font-extrabold text-slate-900">
                          {ord.brandingSnapshot?.companyName || ord.resellerCompany}
                        </div>
                        <div className="text-xs text-slate-700">
                          {ord.brandingSnapshot?.businessAddress}
                        </div>
                        <div className="text-xs text-slate-700">
                          Tel: {ord.brandingSnapshot?.phone}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2.5 py-1 rounded bg-slate-900 text-white font-mono font-bold text-xs">
                        {printMode === 'shipping-label' ? 'CARRIER SHIPPING LABEL' : 'PACKING SLIP'}
                      </span>
                      <div className="font-mono font-extrabold text-sm mt-1">{ord.orderNumber}</div>
                      <div className="text-[11px] text-slate-600">
                        Carrier: {ord.carrierName || (ord.shippingAddress.countryCode === 'BD' ? 'Steadfast / Pathao' : 'DHL Express')}
                      </div>
                    </div>
                  </div>

                  {/* Recipient 10-Field Address Box */}
                  <div className="p-4 rounded-lg bg-slate-100 border border-slate-300 space-y-1 text-xs">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                      DELIVER TO RECIPIENT
                    </div>
                    <div className="text-base font-extrabold text-slate-900">
                      {ord.shippingAddress.fullName}
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      Tel: {ord.shippingAddress.phone}
                    </div>
                    <div className="text-slate-800">
                      {ord.shippingAddress.houseFlat}, {ord.shippingAddress.roadStreet}
                    </div>
                    <div className="text-slate-800">
                      {ord.shippingAddress.area}, {ord.shippingAddress.cityDistrict}
                    </div>
                    <div className="font-bold text-slate-900">
                      {ord.shippingAddress.stateDivision} — Postal Code: {ord.shippingAddress.postalCode} ·{' '}
                      {ord.shippingAddress.countryCode}
                    </div>
                    {ord.shippingAddress.landmarkNote && (
                      <div className="text-slate-700 pt-1 border-t border-slate-300 mt-1">
                        Delivery Note: {ord.shippingAddress.landmarkNote}
                      </div>
                    )}
                  </div>

                  {/* Contents & COD Instruction (Never shows reseller cost or profit!) */}
                  <div className="space-y-2 text-xs">
                    <div className="font-bold uppercase text-slate-600">Package Contents</div>
                    {ord.items.map((it: any, idx: number) => (
                      <div key={idx} className="flex justify-between border-b border-slate-200 pb-1">
                        <span className="font-bold text-slate-900">
                          {it.name} ({it.sku})
                        </span>
                        <span className="font-mono font-bold">QTY: {it.quantity}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t-2 border-slate-900 text-xs">
                    <div>
                      <span className="text-slate-600">Payment Mode:</span>{' '}
                      <strong className="text-slate-900">{ord.paymentMethod}</strong>
                    </div>
                    <div className="text-right font-mono font-extrabold text-sm">
                      {ord.paymentMethod === 'COD'
                        ? `COD TO COLLECT: BDT ${ord.codAmountToCollectBdt.toLocaleString()}`
                        : 'PREPAID — DO NOT COLLECT CASH'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= SECTION 5 & 6: WITHDRAWALS & PAYOUT HISTORY ================= */}
        {(activeSection === 'withdrawals' || activeSection === 'payout-history') && (
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs">
            <h2 className="text-base font-bold text-white">
              {activeSection === 'withdrawals'
                ? 'Active Reseller Withdrawal Requests (bKash, Nagad, Rocket & Bank NPSB)'
                : 'Completed & Historical Payout Ledger'}
            </h2>
            <p className="text-slate-400">
              Failed or Rejected payouts automatically restore reserved balance.
            </p>
            <div className="space-y-3">
              {resellerAdminData.withdrawals
                .filter((w) =>
                  activeSection === 'withdrawals'
                    ? w.status === 'Pending' || w.status === 'Processing'
                    : true
                )
                .map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white text-sm">{w.reference}</span>
                        <span className="px-2 py-0.5 rounded bg-white/10 text-emerald-300 font-bold">
                          {w.method}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-bold">
                          {w.status}
                        </span>
                      </div>
                      <p className="text-slate-300 mt-1">
                        Account: {w.accountDetails?.accountName} · {w.accountDetails?.accountNumber}{' '}
                        {w.accountDetails?.bankName ? `(${w.accountDetails.bankName})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono font-extrabold text-base text-white">
                        BDT {w.amountBdt.toLocaleString()}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleWithdrawalDecision(w.id, 'Processing')}
                          className="px-2.5 py-1.5 rounded bg-blue-700 hover:bg-blue-600 text-white font-bold cursor-pointer"
                        >
                          Processing
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWithdrawalDecision(w.id, 'Completed')}
                          className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Complete Payout
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWithdrawalDecision(w.id, 'Failed', 'Payout failed; balance restored')}
                          className="px-2.5 py-1.5 rounded bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                        >
                          Fail &amp; Restore Balance
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ================= SECTION: RENTAL & CHRISTMAS 2026 ================= */}
        {activeSection === 'rental-christmas' && (
          <AdminRentalChristmasPanel adminEmail={adminEmail} />
        )}

        {/* ================= SECTION: SEO & OPENGRAPH SHARE SETTINGS ================= */}
        {activeSection === 'seo-settings' && (
          <AdminSeoPreviewCard defaultRoutePath="/" />
        )}

        {/* ================= SECTION: WIFI BILLING SUPER ADMIN ================= */}
        {activeSection === 'wifibill-admin' && (
          <WifiBillSuperAdminPage
            embedded
            onNavigate={(path) => {
              if (onNavigate) onNavigate(path);
              else if (typeof window !== 'undefined') window.location.assign(path);
            }}
          />
        )}

        {/* ================= SECTION 7: GLOBAL OPERATIONS ================= */}
        {activeSection === 'global-operations' && (
          <div className="space-y-6">
            <AdminSeoPreviewCard defaultRoutePath="/" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSavePricing}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs"
              >
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  <span>Centralized Product Pricing (BDT)</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Standard 4X</span>
                    <input
                      type="number"
                      value={stdPriceInput}
                      onChange={(e) => setStdPriceInput(e.target.value)}
                      className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Mini Kit</span>
                    <input
                      type="number"
                      value={miniPriceInput}
                      onChange={(e) => setMiniPriceInput(e.target.value)}
                      className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Rental Kit</span>
                    <input
                      type="number"
                      value={rentalPriceInput}
                      onChange={(e) => setRentalPriceInput(e.target.value)}
                      className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Prices Everywhere</span>
                </button>
              </form>

              <form
                onSubmit={handleSaveShipping}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs"
              >
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Truck className="w-4 h-4" />
                  <span>Worldwide Shipping &amp; Carrier Rules</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Intl DHL/FedEx Fee (BDT)</span>
                    <input
                      type="number"
                      value={intlFeeInput}
                      onChange={(e) => setIntlFeeInput(e.target.value)}
                      className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400 block">Inquiry-Only Country Codes</span>
                    <input
                      type="text"
                      value={blockedInput}
                      onChange={(e) => setBlockedInput(e.target.value)}
                      className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Update Shipping Rules</span>
                </button>
              </form>
            </div>

            {/* Warranty Registrations & Claims Preview */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-emerald-400" />
                  <span>
                    Warranty Registrations ({(overview?.warrantyRegistrations || []).length}) &amp; Claims (
                    {(overview?.warrantyClaims || []).length})
                  </span>
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={warrantySearch}
                    onChange={(e) => setWarrantySearch(e.target.value)}
                    placeholder="Search serial, customer, product..."
                    className="w-full bg-[#04070c] border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-white outline-none"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase">
                      <th className="py-2 px-3">Serial / ID</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Product</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {(overview?.warrantyRegistrations || [])
                      .filter((w: any) => {
                        const q = warrantySearch.trim().toLowerCase();
                        if (!q) return true;
                        return `${w.serialNumber || ''} ${w.customerName || ''} ${w.productName || ''}`
                          .toLowerCase()
                          .includes(q);
                      })
                      .map((w: any, i: number) => (
                        <tr key={w.id || i}>
                          <td className="py-2.5 px-3 font-mono text-cyan-300">
                            {w.serialNumber || w.id}
                          </td>
                          <td className="py-2.5 px-3 text-white">
                            {w.customerName || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300">
                            {w.productName || 'Starlink Kit'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-semibold">
                              {w.status || 'Active'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    {(overview?.warrantyRegistrations || []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400">
                          No warranty registrations recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        </>
        </Suspense>
        </main>
      </div>
    </div>
  );
};

export default AdminGlobalHubPage;
