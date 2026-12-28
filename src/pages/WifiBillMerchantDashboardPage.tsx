import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Router,
  Shield,
  Ticket,
  Trash2,
  Users,
  Wifi,
  X,
} from 'lucide-react';
const WifiBillAnalyticsCharts = lazy(() =>
  import('../components/WifiBillCharts').then((m) => ({
    default: m.WifiBillAnalyticsCharts,
  }))
);
const WifiBillCoverManagerTab = lazy(() =>
  import('../components/WifiBillCoverManagerTab').then((m) => ({
    default: m.WifiBillCoverManagerTab,
  }))
);
const WifiBillAnnouncementManagerTab = lazy(() =>
  import('../components/WifiBillAnnouncementManagerTab').then((m) => ({
    default: m.WifiBillAnnouncementManagerTab,
  }))
);
const WifiBillPageBuilderTab = lazy(() =>
  import('../components/WifiBillPageBuilderTab').then((m) => ({
    default: m.WifiBillPageBuilderTab,
  }))
);
import { WifiPaymentLogo } from '../components/WifiPaymentLogos';
import {
  getWifiMerchantToken,
  setWifiMerchantToken,
  useWifiBillWebSocket,
  wifiBillingApi,
} from '../lib/wifiBillingApi';
import {
  DSLINK_PAY_FEE_PERCENT,
  VOUCHER_DURATION_PRESETS,
  WIFIBILL_SUBSCRIPTION_PLANS,
  type MerchantDashboardAnalytics,
  type SaaSSubscriptionInvoice,
  type SaaSSubscriptionPlanId,
  type VoucherValidityPreset,
  type WifiActiveSession,
  type WifiAuditLog,
  type WifiCoupon,
  type WifiCustomer,
  type WifiMerchantPublic,
  type WifiPackage,
  type WifiPaymentMethodId,
  type WifiPaymentTransaction,
  type WifiRouterPublic,
  type WifiSupportTicket,
  type WifiVoucher,
  formatBdTaka,
  formatMinutesHuman,
  getEffectivePackagePriceBdt,
} from '../lib/wifiBillingTypes';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

export type DashTab =
  | 'overview'
  | 'routers'
  | 'packages'
  | 'vouchers'
  | 'customers'
  | 'payments'
  | 'covers'
  | 'announcements'
  | 'builder'
  | 'branding'
  | 'subscription'
  | 'tickets'
  | 'audit';

const DASH_TAB_ROUTES: Partial<Record<DashTab, string>> = {
  overview: '/wifibill/dashboard',
  routers: '/wifibill/routers',
  packages: '/wifibill/packages',
  vouchers: '/wifibill/vouchers',
  customers: '/wifibill/customers',
  payments: '/wifibill/payments',
  covers: '/wifibill/covers',
  announcements: '/wifibill/announcements',
  builder: '/wifibill/builder',
  branding: '/wifibill/settings',
};

interface WifiBillMerchantDashboardPageProps {
  initialTab?: DashTab;
  onNavigate: (path: string) => void;
}

export const WifiBillMerchantDashboardPage: React.FC<WifiBillMerchantDashboardPageProps> = ({
  initialTab = 'overview',
  onNavigate,
}) => {
  const [tab, setTab] = useState<DashTab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [merchant, setMerchant] = useState<WifiMerchantPublic | null>(null);
  const [analytics, setAnalytics] = useState<MerchantDashboardAnalytics | null>(null);
  const [routers, setRouters] = useState<WifiRouterPublic[]>([]);
  const [packages, setPackages] = useState<WifiPackage[]>([]);
  const [vouchers, setVouchers] = useState<WifiVoucher[]>([]);
  const [coupons, setCoupons] = useState<WifiCoupon[]>([]);
  const [customers, setCustomers] = useState<WifiCustomer[]>([]);
  const [sessions, setSessions] = useState<WifiActiveSession[]>([]);
  const [payments, setPayments] = useState<WifiPaymentTransaction[]>([]);
  const [saasInvoices, setSaasInvoices] = useState<SaaSSubscriptionInvoice[]>([]);
  const [tickets, setTickets] = useState<WifiSupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<WifiAuditLog[]>([]);

  // Router Wizard Form
  const [routerForm, setRouterForm] = useState({
    name: '',
    vendor: 'mikrotik' as 'mikrotik' | 'openwrt',
    authMode: 'hotspot_api' as 'hotspot_api' | 'radius' | 'opennds_fas',
    host: '',
    apiPort: 8728,
    useTls: false,
    apiUsername: 'admin',
    apiPassword: '',
    hotspotInterface: 'bridge-hotspot',
    hotspotServerName: 'dslink-hotspot',
    hotspotPoolRange: '10.5.50.2-10.5.50.254',
    dnsName: 'wifi.dslink.local',
    radiusHost: 'radius.devsparksoft.com.bd',
    radiusSecret: '',
    openNdsZone: 'dslink-opennds',
    fasKey: '',
  });
  const [routerScripts, setRouterScripts] = useState<{
    routerName: string;
    installScript: string;
    rollbackScript: string;
    fileName: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Package & Coupon Forms
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState({
    name: '',
    description: '',
    priceBdt: 30,
    promoPriceBdt: '',
    promoLabel: '',
    offerStartsAt: '',
    offerEndsAt: '',
    validityPreset: '1d' as VoucherValidityPreset,
    durationMinutes: 1440,
    downloadMbps: 10,
    uploadMbps: 10,
    dataLimitMb: '',
    deviceLimit: 1,
    popular: false,
    active: true,
    sortOrder: 0,
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: 15,
    maxUses: 50,
  });

  // Voucher Generator Form
  const [vchForm, setVchForm] = useState({
    packageId: '',
    quantity: 10,
    prefix: 'DSL',
    customCode: '',
    validityPreset: '1d' as VoucherValidityPreset,
    customMinutes: 1440,
    deviceLimit: 1,
  });

  // Payment Gateway Configuration Form
  const [selectedGwId, setSelectedGwId] = useState<WifiPaymentMethodId>('bkash');
  const [newCustomGwName, setNewCustomGwName] = useState('');
  const [gwForm, setGwForm] = useState({
    enabled: true,
    mode: 'manual_number' as 'merchant_api' | 'manual_number' | 'dslink_pay',
    displayName: 'bKash',
    accountNumber: '',
    accountType: 'Merchant' as 'Merchant' | 'Personal' | 'Agent' | 'Bank' | 'Custom API',
    bankName: '',
    accountTitle: '',
    branchName: '',
    routingNumber: '',
    instructions: '',
    apiKey: '',
    apiSecret: '',
    webhookSecret: '',
    apiEndpointUrl: '',
    providerCode: '',
    isCustomGateway: false,
  });

  // Branding Form
  const [brandForm, setBrandForm] = useState({
    businessName: '',
    wifiSsid: '',
    logoUrl: '',
    primaryColor: '#0284c7',
    accentColor: '#0f172a',
    portalTheme: 'dark' as 'dark' | 'light',
    welcomeHeadline: '',
    welcomeSubtitle: '',
    supportPhone: '',
    supportWhatsapp: '',
    supportEmail: '',
    termsAndConditions: '',
    voucherCardFooter: '',
    customDomain: '',
  });

  // Subscription Renewal Form
  const [renewForm, setRenewForm] = useState({
    planId: 'monthly_300' as SaaSSubscriptionPlanId,
    method: 'bkash' as WifiPaymentMethodId,
    trxId: '',
  });

  // Ticket Form
  const [ticketForm, setTicketForm] = useState({
    subject: '',
    category: 'router' as WifiSupportTicket['category'],
    priority: 'medium' as WifiSupportTicket['priority'],
    message: '',
  });
  const [ticketReplyText, setTicketReplyText] = useState<Record<string, string>>({});

  const loadDashboard = useCallback(async () => {
    const token = getWifiMerchantToken();
    if (!token) {
      setAuthError('Please sign in to access your Merchant Dashboard.');
      setLoading(false);
      return;
    }
    try {
      const data = await wifiBillingApi.getMerchantDashboard();
      setMerchant(data.merchant);
      setAnalytics(data.analytics);
      setRouters(data.routers || []);
      setPackages(data.packages || []);
      setVouchers(data.vouchers || []);
      setCoupons(data.coupons || []);
      setCustomers(data.customers || []);
      setSessions(data.sessions || []);
      setPayments(data.payments || []);
      setSaasInvoices(data.saasInvoices || []);
      setTickets(data.tickets || []);
      setAuditLogs(data.auditLogs || []);

      if (data.packages?.length && !vchForm.packageId) {
        setVchForm((prev) => ({ ...prev, packageId: data.packages[0].id }));
      }
      setBrandForm({
        businessName: data.merchant.businessName,
        wifiSsid: data.merchant.wifiSsid,
        logoUrl: data.merchant.logoUrl || '',
        primaryColor: data.merchant.branding.primaryColor,
        accentColor: data.merchant.branding.accentColor,
        portalTheme: data.merchant.branding.portalTheme,
        welcomeHeadline: data.merchant.branding.welcomeHeadline,
        welcomeSubtitle: data.merchant.branding.welcomeSubtitle,
        supportPhone: data.merchant.branding.supportPhone,
        supportWhatsapp: data.merchant.branding.supportWhatsapp,
        supportEmail: data.merchant.branding.supportEmail,
        termsAndConditions: data.merchant.branding.termsAndConditions,
        voucherCardFooter: data.merchant.branding.voucherCardFooter,
        customDomain: data.merchant.branding.customDomain || '',
      });
      setAuthError(null);
    } catch (err: any) {
      if (err?.status === 401) {
        setWifiMerchantToken(null);
        setAuthError('Your session expired. Please sign in again.');
      } else {
        setNotice({ kind: 'err', text: err?.message || 'Failed to refresh dashboard.' });
      }
    } finally {
      setLoading(false);
    }
  }, [vchForm.packageId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Live WebSocket auto-refresh for payments, sessions, and router telemetry
  const { connected: wsConnected } = useWifiBillWebSocket(getWifiMerchantToken(), () => {
    loadDashboard();
  });

  // Load selected payment method into gwForm
  useEffect(() => {
    if (!merchant) return;
    const cfg = merchant.paymentMethods[selectedGwId];
    if (!cfg) return;
    setGwForm({
      enabled: cfg.enabled,
      mode: cfg.mode,
      displayName: cfg.displayName,
      accountNumber: cfg.accountNumber || '',
      accountType: cfg.accountType || 'Merchant',
      bankName: cfg.bankName || '',
      accountTitle: cfg.accountTitle || '',
      branchName: cfg.branchName || '',
      routingNumber: cfg.routingNumber || '',
      instructions: cfg.instructions || '',
      apiKey: '',
      apiSecret: '',
      webhookSecret: '',
      apiEndpointUrl: '',
      providerCode: cfg.providerCode || '',
      isCustomGateway: Boolean(cfg.isCustomGateway),
    });
  }, [selectedGwId, merchant]);

  const showOk = (text: string) => setNotice({ kind: 'ok', text });
  const showErr = (text: string) => setNotice({ kind: 'err', text });

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
        <SiteHeader sectionLabel="WiFi Billing Console" onNavigate={onNavigate} />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-2.5">
            <div className="w-8 h-8 mx-auto rounded-full border-2 border-slate-700 border-t-cyan-400 animate-spin" />
            <p className="text-xs font-mono text-slate-400">Loading Merchant Workspace...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (authError || !merchant || !analytics) {
    return (
      <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
        <SiteHeader sectionLabel="WiFi Billing Console" onNavigate={onNavigate} />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 text-center space-y-4 shadow-xl">
            <Wifi className="w-10 h-10 text-cyan-400 mx-auto" />
            <h1 className="text-xl font-bold text-white">Merchant Authentication Required</h1>
            <p className="text-sm text-slate-300">{authError}</p>
            <div className="flex flex-wrap gap-3 justify-center pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/wifibill/login')}
                className="min-h-[44px] px-5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold cursor-pointer transition-colors"
              >
                Merchant Sign In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/wifibill/register')}
                className="min-h-[44px] px-5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 text-slate-100 text-sm font-semibold cursor-pointer transition-colors"
              >
                Register 3 Months Free
              </button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const trialDaysLeft = Math.max(
    0,
    Math.ceil((new Date(merchant.nextRenewalAt).getTime() - Date.now()) / 86400000)
  );

  const navItems: Array<{ id: DashTab; label: string; icon: React.ComponentType<any>; badge?: number }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
    { id: 'covers', label: 'Cover Manager (Banners)', icon: ImageIcon, badge: (merchant.covers || []).filter((c) => c.enabled).length },
    { id: 'announcements', label: 'Announcements & Offers', icon: Bell, badge: (merchant.announcements || []).filter((a) => a.enabled).length },
    { id: 'builder', label: 'Visual Page Builder', icon: LayoutTemplate },
    { id: 'routers', label: 'Routers (MikroTik / OpenWrt)', icon: Router, badge: routers.length },
    { id: 'packages', label: 'Packages & Coupons', icon: Activity, badge: packages.length },
    { id: 'vouchers', label: 'Vouchers & QR PDF', icon: Ticket, badge: vouchers.length },
    { id: 'customers', label: 'Customers & Sessions', icon: Users, badge: sessions.filter((s) => s.active).length },
    { id: 'payments', label: 'Payments & Gateways', icon: CreditCard, badge: analytics.summary.pendingPayments },
    { id: 'branding', label: 'Portal & Branding', icon: Palette },
    { id: 'subscription', label: 'Subscription & Trial', icon: FileText },
    { id: 'tickets', label: 'Support Tickets', icon: HelpCircle },
    { id: 'audit', label: 'Audit Logs', icon: Shield },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader sectionLabel="WiFi Billing Console" onNavigate={onNavigate} />

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'fixed inset-0 z-50 flex' : 'hidden lg:flex'
          } lg:w-64 lg:shrink-0 flex-col bg-[#070b12] border-r border-slate-800`}
        >
          {sidebarOpen && (
            <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between gap-2 lg:hidden">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-300">
                Merchant Console
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          <div className="p-4 border-b border-slate-800 space-y-1">
            <div className="text-sm font-bold text-white truncate">{merchant.businessName}</div>
            <div className="text-[11px] font-mono text-cyan-400 truncate">
              /{merchant.subdomain} · {merchant.status.toUpperCase()}
            </div>
            <div className="text-[11px] text-slate-400">
              {trialDaysLeft} days remaining · {wsConnected ? 'Live Sync Active' : 'Polling Sync'}
            </div>
          </div>

          <nav aria-label="Merchant Dashboard Navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setSidebarOpen(false);
                    const targetRoute = DASH_TAB_ROUTES[item.id];
                    if (targetRoute) {
                      onNavigate(targetRoute);
                    }
                  }}
                  className={`w-full min-h-[42px] px-3 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-400 text-[#04131a] font-bold'
                      : 'text-slate-300 font-semibold hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                        active ? 'bg-[#04131a]/15 text-[#04131a]' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-800 space-y-2">
            <a
              href={merchant.portalPath}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(merchant.portalPath);
              }}
              className="min-h-[40px] w-full px-3 rounded-lg border border-slate-700 bg-[#0b0f17] text-xs font-semibold inline-flex items-center justify-between text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 transition-colors"
            >
              <span>Open Captive Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                setWifiMerchantToken(null);
                onNavigate('/wifibill/login');
              }}
              className="min-h-[40px] w-full px-3 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="bg-[#070b12] border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-700 text-slate-200 cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="text-xs font-mono text-cyan-400 truncate">
                  DSLink WiFi Billing / {merchant.subdomain}.wifibill.devsparksoft.com.bd
                </div>
                <h1 className="text-sm sm:text-base font-bold text-white truncate">
                  {navItems.find((i) => i.id === tab)?.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => loadDashboard()}
                className="min-h-[40px] px-3 rounded-lg border border-slate-700 bg-[#0b0f17] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 hover:border-cyan-400/60 hover:text-cyan-300 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-6">
          {notice && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                notice.kind === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span>{notice.text}</span>
              <button type="button" onClick={() => setNotice(null)} className="cursor-pointer font-bold">
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW & CHARTS */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-4">
                {[
                  { label: 'Total Customers', val: analytics.summary.totalCustomers, sub: `${analytics.summary.activeUsers} active · ${analytics.summary.expiredUsers} expired` },
                  { label: "Today's Revenue", val: formatBdTaka(analytics.summary.todayRevenueBdt), sub: `Monthly: ${formatBdTaka(analytics.summary.monthlyRevenueBdt)}` },
                  { label: 'Voucher Inventory', val: analytics.summary.totalVouchers, sub: `${analytics.summary.unusedVouchers} unused · ${analytics.summary.usedVouchers} used` },
                  { label: 'Routers & Devices', val: `${analytics.summary.onlineRouters}/${routers.length}`, sub: `${analytics.summary.connectedDevices} live sessions` },
                  { label: 'DSLink Pay Balance', val: formatBdTaka(analytics.summary.dslinkPayBalanceBdt), sub: `Pending reviews: ${analytics.summary.pendingPayments}` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-4 space-y-1"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{kpi.label}</div>
                    <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {kpi.val}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{kpi.sub}</div>
                  </div>
                ))}
              </div>

              <Suspense fallback={null}>
                <WifiBillAnalyticsCharts charts={analytics.charts} />
              </Suspense>
            </div>
          )}

          {/* COVER MANAGER TAB */}
          {tab === 'covers' && (
            <Suspense fallback={<div className="p-6 text-xs text-slate-400">Loading cover studio...</div>}>
              <WifiBillCoverManagerTab
                merchant={merchant}
                onRefresh={loadDashboard}
                onNotice={(k, t) => setNotice({ kind: k, text: t })}
              />
            </Suspense>
          )}

          {/* ANNOUNCEMENT MANAGER TAB */}
          {tab === 'announcements' && (
            <Suspense fallback={<div className="p-6 text-xs text-slate-400">Loading announcements...</div>}>
              <WifiBillAnnouncementManagerTab
                merchant={merchant}
                onRefresh={loadDashboard}
                onNotice={(k, t) => setNotice({ kind: k, text: t })}
              />
            </Suspense>
          )}

          {/* VISUAL LIVE PAGE BUILDER TAB */}
          {tab === 'builder' && (
            <Suspense fallback={<div className="p-6 text-xs text-slate-400">Loading page builder...</div>}>
              <WifiBillPageBuilderTab
                merchant={merchant}
                packages={packages}
                onRefresh={loadDashboard}
                onNotice={(k, t) => setNotice({ kind: k, text: t })}
                onNavigate={onNavigate}
              />
            </Suspense>
          )}

          {/* TAB 2: EASY ROUTER SETUP WIZARD */}
          {tab === 'routers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusyAction(true);
                  try {
                    await wifiBillingApi.saveRouter(routerForm);
                    showOk('Router saved with AES-256-GCM encrypted credentials. Run "Test Connection" to verify reachability.');
                    setRouterForm((p) => ({ ...p, apiPassword: '', radiusSecret: '', fasKey: '' }));
                    await loadDashboard();
                  } catch (err: any) {
                    showErr(err?.message || 'Failed to save router.');
                  } finally {
                    setBusyAction(false);
                  }
                }}
                className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Easy Router Setup Wizard (MikroTik &amp; OpenWrt)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real TCP/TLS/ubus verification only — connections never fake online status if unreachable.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Router Vendor *</label>
                    <select
                      value={routerForm.vendor}
                      onChange={(e) => {
                        const v = e.target.value as 'mikrotik' | 'openwrt';
                        setRouterForm((p) => ({
                          ...p,
                          vendor: v,
                          apiPort: v === 'mikrotik' ? 8728 : 443,
                          apiUsername: v === 'mikrotik' ? 'admin' : 'root',
                          authMode: v === 'mikrotik' ? 'hotspot_api' : 'opennds_fas',
                        }));
                      }}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    >
                      <option value="mikrotik">MikroTik RouterOS</option>
                      <option value="openwrt">OpenWrt / OpenNDS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Auth Mode *</label>
                    <select
                      value={routerForm.authMode}
                      onChange={(e) => setRouterForm({ ...routerForm, authMode: e.target.value as any })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    >
                      <option value="hotspot_api">Hotspot API</option>
                      <option value="radius">RADIUS Sync</option>
                      <option value="opennds_fas">OpenNDS FAS</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Router Friendly Name *</label>
                  <input
                    type="text"
                    required
                    value={routerForm.name}
                    onChange={(e) => setRouterForm({ ...routerForm, name: e.target.value })}
                    placeholder="Zone 1 MikroTik RB4011"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold mb-1">Public IP or DDNS Host *</label>
                    <input
                      type="text"
                      required
                      value={routerForm.host}
                      onChange={(e) => setRouterForm({ ...routerForm, host: e.target.value })}
                      placeholder="103.x.x.x or zone1.sn.mynetname.net"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">API Port *</label>
                    <input
                      type="number"
                      required
                      value={routerForm.apiPort}
                      onChange={(e) => setRouterForm({ ...routerForm, apiPort: Number(e.target.value) })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">API Username *</label>
                    <input
                      type="text"
                      required
                      value={routerForm.apiUsername}
                      onChange={(e) => setRouterForm({ ...routerForm, apiUsername: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">API Password *</label>
                    <input
                      type="password"
                      required
                      value={routerForm.apiPassword}
                      onChange={(e) => setRouterForm({ ...routerForm, apiPassword: e.target.value })}
                      placeholder="Encrypted on save"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Hotspot Interface</label>
                    <input
                      type="text"
                      value={routerForm.hotspotInterface}
                      onChange={(e) => setRouterForm({ ...routerForm, hotspotInterface: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">IP Pool Range</label>
                    <input
                      type="text"
                      value={routerForm.hotspotPoolRange}
                      onChange={(e) => setRouterForm({ ...routerForm, hotspotPoolRange: e.target.value })}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={routerForm.useTls}
                    onChange={(e) => setRouterForm({ ...routerForm, useTls: e.target.checked })}
                  />
                  <span>Use TLS (RouterOS API-SSL 8729 / OpenWrt HTTPS)</span>
                </label>

                <button
                  type="submit"
                  disabled={busyAction}
                  className="min-h-[44px] w-full rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  Save Router Credentials
                </button>
              </form>

              <div className="xl:col-span-7 space-y-4">
                {routers.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-6 text-sm text-slate-500">
                    No routers added yet. Add your MikroTik or OpenWrt router on the left to test connectivity, push hotspot rules, and export `.rsc` / `opennds` installation scripts.
                  </div>
                ) : (
                  routers.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {r.name} ({r.vendor.toUpperCase()})
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            {r.host}:{r.apiPort} · Auth: {r.authMode} · User: {r.apiUsername}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold px-2.5 py-1 rounded ${
                            r.status === 'online'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : r.status === 'untested'
                              ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {r.status.toUpperCase()}
                        </span>
                      </div>

                      {r.lastError && (
                        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{r.lastError}</span>
                        </div>
                      )}

                      {r.routerIdentity && (
                        <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                          Identity: {r.routerIdentity} · OS: {r.routerOsVersion} · Active: {r.activeSessionsCount}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await wifiBillingApi.testRouter(r.id);
                              if (res.result?.ok) showOk(`Connected to ${r.name}!`);
                              else showErr(res.result?.error || 'Router test failed.');
                              await loadDashboard();
                            } catch (err: any) {
                              showErr(err?.message || 'Test request failed.');
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Test Connection
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await wifiBillingApi.configureRouter(r.id);
                              if (res.configured) showOk('Hotspot profile & walled-garden pushed to router.');
                              else showErr(res.error || 'Configuration failed; router unreachable.');
                              if (res.scripts) {
                                setRouterScripts({
                                  routerName: r.name,
                                  ...res.scripts,
                                });
                              }
                              await loadDashboard();
                            } catch (err: any) {
                              showErr(err?.message || 'Configure failed.');
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Auto-Configure Hotspot
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await wifiBillingApi.getRouterScripts(r.id);
                              setRouterScripts({
                                routerName: r.name,
                                installScript: res.installScript,
                                rollbackScript: res.rollbackScript,
                                fileName: res.fileName,
                              });
                            } catch (err: any) {
                              showErr(err?.message || 'Script export failed.');
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Export Config &amp; Rollback
                        </button>
                        {r.rollbackAvailable && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await wifiBillingApi.rollbackRouter(r.id);
                                showOk(`Rolled back ${r.name} configuration snapshot.`);
                                await loadDashboard();
                              } catch (err: any) {
                                showErr(err?.message || 'Rollback failed.');
                              }
                            }}
                            className="min-h-[38px] px-3 rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Rollback Snapshot</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {routerScripts && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-sky-400">
                        Exported Script: {routerScripts.routerName} ({routerScripts.fileName})
                      </span>
                      <button
                        type="button"
                        onClick={() => setRouterScripts(null)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono bg-slate-950 p-3 rounded-lg overflow-x-auto max-h-60">
                      {routerScripts.installScript}
                    </pre>
                    <div className="text-xs font-mono text-amber-300">Rollback Script</div>
                    <pre className="text-[11px] font-mono bg-slate-950 p-3 rounded-lg overflow-x-auto max-h-40">
                      {routerScripts.rollbackScript}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: PACKAGES & COUPONS (WITH PROMOTIONS, SCHEDULES & LIVE EDIT) */}
          {tab === 'packages' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5 space-y-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await wifiBillingApi.savePackage({
                        ...(editingPkgId ? { id: editingPkgId } : {}),
                        ...pkgForm,
                        promoPriceBdt: pkgForm.promoPriceBdt ? Number(pkgForm.promoPriceBdt) : null,
                        offerStartsAt: pkgForm.offerStartsAt ? new Date(pkgForm.offerStartsAt).toISOString() : null,
                        offerEndsAt: pkgForm.offerEndsAt ? new Date(pkgForm.offerEndsAt).toISOString() : null,
                        dataLimitMb: pkgForm.dataLimitMb ? Number(pkgForm.dataLimitMb) : null,
                      });
                      showOk(
                        editingPkgId
                          ? `Package "${pkgForm.name}" updated live on your portal.`
                          : `Package "${pkgForm.name}" published.`
                      );
                      setEditingPkgId(null);
                      setPkgForm({
                        name: '',
                        description: '',
                        priceBdt: 30,
                        promoPriceBdt: '',
                        promoLabel: '',
                        offerStartsAt: '',
                        offerEndsAt: '',
                        validityPreset: '1d',
                        durationMinutes: 1440,
                        downloadMbps: 10,
                        uploadMbps: 10,
                        dataLimitMb: '',
                        deviceLimit: 1,
                        popular: false,
                        active: true,
                        sortOrder: packages.length,
                      });
                      await loadDashboard();
                    } catch (err: any) {
                      showErr(err?.message || 'Failed to save package.');
                    }
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">
                      {editingPkgId ? 'Edit Internet Package' : 'Create Internet Package'}
                    </h2>
                    {editingPkgId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPkgId(null);
                          setPkgForm({
                            name: '',
                            description: '',
                            priceBdt: 30,
                            promoPriceBdt: '',
                            promoLabel: '',
                            offerStartsAt: '',
                            offerEndsAt: '',
                            validityPreset: '1d',
                            durationMinutes: 1440,
                            downloadMbps: 10,
                            uploadMbps: 10,
                            dataLimitMb: '',
                            deviceLimit: 1,
                            popular: false,
                            active: true,
                            sortOrder: packages.length,
                          });
                        }}
                        className="text-xs text-cyan-400 hover:underline cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Package Name *</label>
                      <input
                        type="text"
                        required
                        value={pkgForm.name}
                        onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                        placeholder="1 Day Super 10Mbps"
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Regular Price (BDT) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={pkgForm.priceBdt}
                        onChange={(e) => setPkgForm({ ...pkgForm, priceBdt: Number(e.target.value) })}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Description</label>
                    <input
                      type="text"
                      value={pkgForm.description}
                      onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                      placeholder="Fast HD streaming + unlimited browsing"
                      className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                  </div>

                  {/* Promotional Price & Schedule */}
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Promo Price (BDT, Opt.)</label>
                      <input
                        type="number"
                        min={1}
                        placeholder="e.g. 20"
                        value={pkgForm.promoPriceBdt}
                        onChange={(e) => setPkgForm({ ...pkgForm, promoPriceBdt: e.target.value })}
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Promo Label</label>
                      <input
                        type="text"
                        placeholder="Weekend Flash"
                        value={pkgForm.promoLabel}
                        onChange={(e) => setPkgForm({ ...pkgForm, promoLabel: e.target.value })}
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Offer Starts</label>
                      <input
                        type="datetime-local"
                        value={pkgForm.offerStartsAt}
                        onChange={(e) => setPkgForm({ ...pkgForm, offerStartsAt: e.target.value })}
                        className="w-full min-h-[38px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Offer Ends</label>
                      <input
                        type="datetime-local"
                        value={pkgForm.offerEndsAt}
                        onChange={(e) => setPkgForm({ ...pkgForm, offerEndsAt: e.target.value })}
                        className="w-full min-h-[38px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Validity Preset</label>
                      <select
                        value={pkgForm.validityPreset}
                        onChange={(e) => {
                          const preset = e.target.value as VoucherValidityPreset;
                          const spec = VOUCHER_DURATION_PRESETS.find((x) => x.preset === preset);
                          setPkgForm({
                            ...pkgForm,
                            validityPreset: preset,
                            durationMinutes: spec?.durationMinutes || pkgForm.durationMinutes,
                          });
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                      >
                        {VOUCHER_DURATION_PRESETS.map((v) => (
                          <option key={v.preset} value={v.preset}>{v.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Custom Minutes</label>
                      <input
                        type="number"
                        min={5}
                        disabled={pkgForm.validityPreset !== 'custom'}
                        value={pkgForm.durationMinutes}
                        onChange={(e) => setPkgForm({ ...pkgForm, durationMinutes: Number(e.target.value) })}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Down Mbps</label>
                      <input type="number" min={1} value={pkgForm.downloadMbps} onChange={(e) => setPkgForm({ ...pkgForm, downloadMbps: Number(e.target.value) })} className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Up Mbps</label>
                      <input type="number" min={1} value={pkgForm.uploadMbps} onChange={(e) => setPkgForm({ ...pkgForm, uploadMbps: Number(e.target.value) })} className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Data MB</label>
                      <input type="number" placeholder="Unlim" value={pkgForm.dataLimitMb} onChange={(e) => setPkgForm({ ...pkgForm, dataLimitMb: e.target.value })} className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Devices</label>
                      <input type="number" min={1} value={pkgForm.deviceLimit} onChange={(e) => setPkgForm({ ...pkgForm, deviceLimit: Number(e.target.value) })} className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pkgForm.popular}
                        onChange={(e) => setPkgForm({ ...pkgForm, popular: e.target.checked })}
                      />
                      <span>Feature as Popular</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pkgForm.active}
                        onChange={(e) => setPkgForm({ ...pkgForm, active: e.target.checked })}
                      />
                      <span>Active on Captive Portal</span>
                    </label>
                  </div>

                  <button type="submit" className="min-h-[42px] w-full rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Plus className="w-4 h-4" />
                    <span>{editingPkgId ? 'Save Package Updates' : 'Publish Internet Package'}</span>
                  </button>
                </form>

                {/* Coupon Creator */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await wifiBillingApi.createCoupon(couponForm);
                      showOk(`Coupon "${couponForm.code.toUpperCase()}" created.`);
                      setCouponForm({ ...couponForm, code: '' });
                      await loadDashboard();
                    } catch (err: any) {
                      showErr(err?.message || 'Failed to create coupon.');
                    }
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4"
                >
                  <h2 className="text-base font-bold">Create Promo Coupon</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" required placeholder="WELCOME20" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    <select value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as any })} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed BDT (৳)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" min={1} value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })} placeholder="Discount Value" className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                    <input type="number" min={1} value={couponForm.maxUses} onChange={(e) => setCouponForm({ ...couponForm, maxUses: Number(e.target.value) })} placeholder="Max Uses" className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                  </div>
                  <button type="submit" className="min-h-[42px] w-full rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    Create Coupon Code
                  </button>
                </form>
              </div>

              <div className="xl:col-span-7 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-3">
                  <h3 className="text-sm font-bold">Internet Packages ({packages.length})</h3>
                  {packages.length === 0 ? (
                    <p className="text-xs text-slate-500">No packages published yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {packages.map((p) => {
                        const pricing = getEffectivePackagePriceBdt(p);
                        return (
                          <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                            <div>
                              <div className="text-sm font-bold flex items-center gap-2">
                                <span>{p.name}</span>
                                {!p.active && <span className="text-[10px] font-mono text-rose-400">DISABLED</span>}
                                {p.popular && <span className="text-[10px] font-mono text-cyan-400">POPULAR</span>}
                              </div>
                              <div className="text-xs font-mono text-slate-500">
                                {pricing.promoActive ? (
                                  <>
                                    <span className="line-through mr-1">{formatBdTaka(pricing.originalPriceBdt)}</span>
                                    <span className="text-emerald-400 font-bold mr-1">
                                      {formatBdTaka(pricing.effectivePriceBdt)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="mr-1">{formatBdTaka(p.priceBdt)}</span>
                                )}
                                · {formatMinutesHuman(p.durationMinutes)} · {p.downloadMbps}/{p.uploadMbps} Mbps · {p.deviceLimit} device(s)
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await wifiBillingApi.savePackage({ ...p, active: !p.active });
                                  await loadDashboard();
                                }}
                                className="px-2.5 py-1 rounded border border-slate-700 text-[11px] font-semibold cursor-pointer"
                              >
                                {p.active ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPkgId(p.id);
                                  setPkgForm({
                                    name: p.name,
                                    description: p.description || '',
                                    priceBdt: p.priceBdt,
                                    promoPriceBdt: p.promoPriceBdt != null ? String(p.promoPriceBdt) : '',
                                    promoLabel: p.promoLabel || '',
                                    offerStartsAt: p.offerStartsAt ? p.offerStartsAt.slice(0, 16) : '',
                                    offerEndsAt: p.offerEndsAt ? p.offerEndsAt.slice(0, 16) : '',
                                    validityPreset: p.validityPreset,
                                    durationMinutes: p.durationMinutes,
                                    downloadMbps: p.downloadMbps,
                                    uploadMbps: p.uploadMbps,
                                    dataLimitMb: p.dataLimitMb != null ? String(p.dataLimitMb) : '',
                                    deviceLimit: p.deviceLimit,
                                    popular: p.popular,
                                    active: p.active,
                                    sortOrder: p.sortOrder ?? 0,
                                  });
                                }}
                                className="p-2 text-cyan-400 hover:bg-cyan-500/10 rounded-lg cursor-pointer"
                                aria-label={`Edit ${p.name}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await wifiBillingApi.deletePackage(p.id);
                                  await loadDashboard();
                                }}
                                className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                                aria-label={`Delete ${p.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {coupons.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-2">
                    <h3 className="text-sm font-bold">Active Coupons</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {coupons.map((c) => (
                        <div key={c.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex justify-between font-mono">
                          <span className="font-bold">{c.code}</span>
                          <span>{c.discountType === 'percentage' ? `${c.discountValue}%` : formatBdTaka(c.discountValue)} · {c.usedCount}/{c.maxUses}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: VOUCHERS & QR PDF EXPORT */}
          {tab === 'vouchers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await wifiBillingApi.generateVouchers(vchForm);
                    showOk(`Generated ${res.vouchers.length} vouchers (Batch ${res.batchId}).`);
                    setVchForm((p) => ({ ...p, customCode: '' }));
                    await loadDashboard();
                  } catch (err: any) {
                    showErr(err?.message || 'Voucher generation failed.');
                  }
                }}
                className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4"
              >
                <h2 className="text-base font-bold">Voucher &amp; QR Card Generator</h2>
                <div>
                  <label className="block text-xs font-semibold mb-1">Package *</label>
                  <select
                    required
                    value={vchForm.packageId}
                    onChange={(e) => setVchForm({ ...vchForm, packageId: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <option value="">Select package...</option>
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({formatBdTaka(p.priceBdt)})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Quantity (1–200)</label>
                    <input type="number" min={1} max={200} value={vchForm.quantity} onChange={(e) => setVchForm({ ...vchForm, quantity: Number(e.target.value) })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Code Prefix</label>
                    <input type="text" maxLength={6} value={vchForm.prefix} onChange={(e) => setVchForm({ ...vchForm, prefix: e.target.value.toUpperCase() })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Custom Single Code (Optional)</label>
                  <input type="text" value={vchForm.customCode} onChange={(e) => setVchForm({ ...vchForm, customCode: e.target.value.toUpperCase() })} placeholder="Leave blank for random bulk" className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs" />
                </div>
                <button type="submit" className="min-h-[44px] w-full rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer">
                  Generate Vouchers
                </button>
                {vouchers.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const blob = await wifiBillingApi.downloadVouchersPdf();
                        downloadBlob(blob, `dslink-vouchers-${merchant.subdomain}.pdf`);
                      } catch (err: any) {
                        showErr(err?.message || 'PDF download failed.');
                      }
                    }}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Printable QR PDF Cards</span>
                  </button>
                )}
              </form>

              <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold">Voucher Ledger ({vouchers.length})</h3>
                  <span className="text-xs font-mono text-slate-500">{analytics.summary.unusedVouchers} ready</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4">Code</th>
                        <th className="py-2.5 px-4">Package</th>
                        <th className="py-2.5 px-4">Validity</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4">Subscriber</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {vouchers.slice(0, 60).map((v) => (
                        <tr key={v.id}>
                          <td className="py-2.5 px-4 font-mono font-bold">{v.code}</td>
                          <td className="py-2.5 px-4">{v.packageName} ({formatBdTaka(v.priceBdt)})</td>
                          <td className="py-2.5 px-4 font-mono">{formatMinutesHuman(v.durationMinutes)}</td>
                          <td className="py-2.5 px-4 font-mono uppercase">{v.status}</td>
                          <td className="py-2.5 px-4 font-mono">{v.assignedPhone || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CUSTOMERS & ACTIVE SESSIONS */}
          {tab === 'customers' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-bold">Active Hotspot Sessions ({sessions.filter((s) => s.active).length})</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4">Phone</th>
                        <th className="py-2.5 px-4">Voucher</th>
                        <th className="py-2.5 px-4">Package</th>
                        <th className="py-2.5 px-4">MAC / IP</th>
                        <th className="py-2.5 px-4">Expires</th>
                        <th className="py-2.5 px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {sessions.filter((s) => s.active).map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-4 font-mono">{s.customerPhone}</td>
                          <td className="py-2.5 px-4 font-mono font-bold">{s.voucherCode}</td>
                          <td className="py-2.5 px-4">{s.packageName}</td>
                          <td className="py-2.5 px-4 font-mono">{s.macAddress}</td>
                          <td className="py-2.5 px-4 font-mono">{new Date(s.expiresAt).toLocaleString()}</td>
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={async () => {
                                await wifiBillingApi.disconnectSession(s.id);
                                showOk(`Session ${s.voucherCode} disconnected.`);
                                await loadDashboard();
                              }}
                              className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                            >
                              Disconnect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-sm font-bold">Auto-Registered WiFi Customers ({customers.length})</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4">ID</th>
                        <th className="py-2.5 px-4">Phone</th>
                        <th className="py-2.5 px-4">Package</th>
                        <th className="py-2.5 px-4">Total Spent</th>
                        <th className="py-2.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 px-4 font-mono">{c.customerCode}</td>
                          <td className="py-2.5 px-4 font-mono">{c.phone}</td>
                          <td className="py-2.5 px-4">{c.currentPackageName}</td>
                          <td className="py-2.5 px-4 font-mono">{formatBdTaka(c.totalSpentBdt)}</td>
                          <td className="py-2.5 px-4 font-mono uppercase">{c.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: PAYMENT GATEWAYS & TRANSACTIONS */}
          {tab === 'payments' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold">Payment Gateways &amp; Channels</h2>
                  <button
                    type="button"
                    onClick={async () => {
                      const name = newCustomGwName.trim() || 'SSLCommerz / Custom';
                      const cleanId = `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20)}`;
                      await wifiBillingApi.updatePaymentMethod(cleanId, {
                        enabled: true,
                        mode: 'merchant_api',
                        displayName: name,
                        accountType: 'Custom API',
                        isCustomGateway: true,
                      });
                      setNewCustomGwName('');
                      setSelectedGwId(cleanId);
                      showOk(`Custom gateway "${name}" added.`);
                      await loadDashboard();
                    }}
                    className="min-h-[30px] px-2.5 rounded-lg bg-cyan-400/15 hover:bg-cyan-400 hover:text-[#04131a] text-cyan-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Custom Gateway</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={newCustomGwName}
                  onChange={(e) => setNewCustomGwName(e.target.value)}
                  placeholder="Optional custom gateway name (e.g. SSLCommerz, Stripe, PipraPay)"
                  className="w-full min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.keys(merchant.paymentMethods || {}).map((id) => {
                    const cfg = merchant.paymentMethods[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedGwId(id)}
                        className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left flex items-center gap-2 text-xs font-bold cursor-pointer ${
                          selectedGwId === id
                            ? 'border-cyan-400 bg-cyan-500/10 text-cyan-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <WifiPaymentLogo methodId={id} displayName={cfg?.displayName} size="sm" />
                        <span className="truncate">{cfg?.displayName || id}</span>
                      </button>
                    );
                  })}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await wifiBillingApi.updatePaymentMethod(selectedGwId, gwForm);
                      showOk(`Saved ${gwForm.displayName || selectedGwId} configuration.`);
                      await loadDashboard();
                    } catch (err: any) {
                      showErr(err?.message || 'Save failed.');
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gwForm.enabled}
                        onChange={(e) => setGwForm({ ...gwForm, enabled: e.target.checked })}
                      />
                      <span>Enable {gwForm.displayName} on Captive Portal</span>
                    </label>
                    {gwForm.isCustomGateway && (
                      <button
                        type="button"
                        onClick={async () => {
                          await wifiBillingApi.deletePaymentMethod(selectedGwId);
                          setSelectedGwId('bkash');
                          showOk('Custom gateway removed.');
                          await loadDashboard();
                        }}
                        className="text-rose-400 hover:underline font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {selectedGwId === 'dslink_pay' ? (
                    <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/30 text-xs">
                      DSLink Pay handles automated verification &amp; instant WiFi activation with a transparent {DSLINK_PAY_FEE_PERCENT}% processing fee.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-semibold mb-1">Channel Mode</label>
                          <select
                            value={gwForm.mode}
                            onChange={(e) => setGwForm({ ...gwForm, mode: e.target.value as any })}
                            className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          >
                            <option value="manual_number">Manual Number / TrxID</option>
                            <option value="merchant_api">Direct API Gateway</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">Account Type</label>
                          <select
                            value={gwForm.accountType}
                            onChange={(e) => setGwForm({ ...gwForm, accountType: e.target.value as any })}
                            className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          >
                            <option value="Personal">Personal (Send Money)</option>
                            <option value="Agent">Agent (Cash Out)</option>
                            <option value="Merchant">Merchant (Payment)</option>
                            <option value="Bank">Bank Transfer</option>
                            <option value="Custom API">Custom API</option>
                          </select>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={gwForm.displayName}
                        onChange={(e) => setGwForm({ ...gwForm, displayName: e.target.value })}
                        placeholder="Display Name (e.g. bKash, Nagad, SSLCommerz)"
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={gwForm.accountNumber}
                        onChange={(e) => setGwForm({ ...gwForm, accountNumber: e.target.value })}
                        placeholder="Wallet / Bank Account Number"
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      />
                      {gwForm.mode === 'merchant_api' && (
                        <div className="space-y-2">
                          <input type="url" value={gwForm.apiEndpointUrl} onChange={(e) => setGwForm({ ...gwForm, apiEndpointUrl: e.target.value })} placeholder="API Base URL (Optional)" className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                          <input type="text" value={gwForm.apiKey} onChange={(e) => setGwForm({ ...gwForm, apiKey: e.target.value })} placeholder="API Key (AES-256 encrypted)" className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                          <input type="password" value={gwForm.apiSecret} onChange={(e) => setGwForm({ ...gwForm, apiSecret: e.target.value })} placeholder="API Secret" className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                        </div>
                      )}
                      {selectedGwId === 'bank_transfer' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input type="text" value={gwForm.bankName} onChange={(e) => setGwForm({ ...gwForm, bankName: e.target.value })} placeholder="Bank Name" className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                          <input type="text" value={gwForm.accountTitle} onChange={(e) => setGwForm({ ...gwForm, accountTitle: e.target.value })} placeholder="Account Title" className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                          <input type="text" value={gwForm.branchName} onChange={(e) => setGwForm({ ...gwForm, branchName: e.target.value })} placeholder="Branch Name" className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                          <input type="text" value={gwForm.routingNumber} onChange={(e) => setGwForm({ ...gwForm, routingNumber: e.target.value })} placeholder="Routing No." className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                        </div>
                      )}
                      <input
                        type="text"
                        value={gwForm.instructions}
                        onChange={(e) => setGwForm({ ...gwForm, instructions: e.target.value })}
                        placeholder="Customer checkout instructions"
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                    </>
                  )}
                  <button type="submit" className="min-h-[40px] w-full rounded-lg bg-sky-600 text-white font-bold cursor-pointer">
                    Save Gateway Config
                  </button>
                </form>
              </div>

              <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold">Payment Verification &amp; Ledger ({payments.length})</h3>
                  <span className="text-xs font-mono text-amber-500">
                    {analytics.summary.pendingPayments} pending manual approval
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold">
                          {p.packageName} · {formatBdTaka(p.netPayableBdt)} ({p.method.toUpperCase()})
                        </div>
                        <div className="font-mono text-slate-500">
                          Phone: {p.customerPhone} · TrxID: {p.trxId} · Status: {p.status}
                        </div>
                        {p.dslinkPayFeeBdt > 0 && (
                          <div className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                            DSLink Pay 2% Fee: {formatBdTaka(p.dslinkPayFeeBdt)} · Net Payout: {formatBdTaka(p.merchantNetBdt)}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {p.status === 'pending_manual_approval' && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await wifiBillingApi.approvePayment(p.id);
                                showOk(`Approved payment ${p.trxId}; WiFi access activated.`);
                                await loadDashboard();
                              }}
                              className="min-h-[34px] px-3 rounded bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              Approve &amp; Activate
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await wifiBillingApi.rejectPayment(p.id, 'Unmatched transfer reference');
                                showOk(`Rejected ${p.trxId}.`);
                                await loadDashboard();
                              }}
                              className="min-h-[34px] px-3 rounded bg-rose-500/15 text-rose-600 font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {p.status === 'verified_paid' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await wifiBillingApi.refundPayment(p.id, 'Merchant reconciled refund');
                              showOk(`Refunded ${p.trxId} and revoked voucher.`);
                              await loadDashboard();
                            }}
                            className="min-h-[34px] px-3 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: PORTAL & BRANDING CUSTOMIZATION */}
          {tab === 'branding' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await wifiBillingApi.updateBranding(brandForm);
                  showOk('Captive Portal branding & custom domain settings saved.');
                  await loadDashboard();
                } catch (err: any) {
                  showErr(err?.message || 'Branding update failed.');
                }
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-6 space-y-4 max-w-3xl"
            >
              <h2 className="text-base font-bold">Captive Portal Branding &amp; Custom Domain</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Business Name</label>
                  <input type="text" value={brandForm.businessName} onChange={(e) => setBrandForm({ ...brandForm, businessName: e.target.value })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WiFi SSID</label>
                  <input type="text" value={brandForm.wifiSsid} onChange={(e) => setBrandForm({ ...brandForm, wifiSsid: e.target.value })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Primary Brand Color</label>
                  <input type="color" value={brandForm.primaryColor} onChange={(e) => setBrandForm({ ...brandForm, primaryColor: e.target.value })} className="h-[40px] w-full rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Portal Theme</label>
                  <select value={brandForm.portalTheme} onChange={(e) => setBrandForm({ ...brandForm, portalTheme: e.target.value as any })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                    <option value="dark">Dark Navy</option>
                    <option value="light">Light Clean</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Phone / WhatsApp</label>
                  <input type="text" value={brandForm.supportPhone} onChange={(e) => setBrandForm({ ...brandForm, supportPhone: e.target.value })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Custom Portal Domain (CNAME)</label>
                  <input type="text" value={brandForm.customDomain} onChange={(e) => setBrandForm({ ...brandForm, customDomain: e.target.value })} placeholder="wifi.yourdomain.com.bd" className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono" />
                </div>
              </div>
              <div className="text-xs">
                <label className="block font-semibold mb-1">Welcome Headline</label>
                <input type="text" value={brandForm.welcomeHeadline} onChange={(e) => setBrandForm({ ...brandForm, welcomeHeadline: e.target.value })} className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <div className="text-xs">
                <label className="block font-semibold mb-1">Captive Portal Terms &amp; Conditions</label>
                <textarea rows={3} value={brandForm.termsAndConditions} onChange={(e) => setBrandForm({ ...brandForm, termsAndConditions: e.target.value })} className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              </div>
              <button type="submit" className="min-h-[44px] px-6 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer">
                Save Branding Changes
              </button>
            </form>
          )}

          {/* TAB 8: SUBSCRIPTION & TRIAL BILLING */}
          {tab === 'subscription' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-4">
                <h2 className="text-base font-bold">Subscription &amp; Trial Countdown</h2>
                <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/30 space-y-1 text-xs">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    Current Plan: {merchant.planId} ({merchant.status.toUpperCase()})
                  </div>
                  <div className="font-mono">
                    {trialDaysLeft} days remaining · Next Renewal: {merchant.nextRenewalAt.slice(0, 10)}
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await wifiBillingApi.renewSubscription(renewForm.planId, renewForm.method, renewForm.trxId);
                      showOk('SaaS renewal submitted for DevSpark Soft Super-Admin confirmation.');
                      setRenewForm({ ...renewForm, trxId: '' });
                      await loadDashboard();
                    } catch (err: any) {
                      showErr(err?.message || 'Renewal failed.');
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <div className="font-bold">Renew SaaS Plan Early</div>
                  <select
                    value={renewForm.planId}
                    onChange={(e) => setRenewForm({ ...renewForm, planId: e.target.value as SaaSSubscriptionPlanId })}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    {WIFIBILL_SUBSCRIPTION_PLANS.filter((p) => p.priceBdt > 0).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} — {formatBdTaka(p.priceBdt)}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={renewForm.trxId}
                    onChange={(e) => setRenewForm({ ...renewForm, trxId: e.target.value })}
                    placeholder="Payment Transaction ID (bKash/Nagad/Bank)"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                  />
                  <button type="submit" className="min-h-[42px] w-full rounded-lg bg-sky-600 text-white font-bold cursor-pointer">
                    Submit Renewal Payment
                  </button>
                </form>
              </div>

              <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-3">
                <h3 className="text-sm font-bold">DevSpark Soft SaaS Invoices ({saasInvoices.length})</h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {saasInvoices.map((inv) => (
                    <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold font-mono">{inv.invoiceNumber} · {inv.planName}</div>
                        <div className="text-slate-500">
                          {formatBdTaka(inv.amountBdt)} · Status: {inv.status.toUpperCase()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const blob = await wifiBillingApi.downloadSaasInvoicePdf(inv.id);
                          downloadBlob(blob, `${inv.invoiceNumber}.pdf`);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await wifiBillingApi.createTicket(ticketForm);
                  showOk('Support ticket submitted to DevSpark Soft NOC.');
                  setTicketForm({ subject: '', category: 'router', priority: 'medium', message: '' });
                  await loadDashboard();
                }}
                className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-3 text-xs"
              >
                <h2 className="text-base font-bold">Open Technical Support Ticket</h2>
                <input type="text" required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} placeholder="Subject" className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value as any })} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                    <option value="router">Router / MikroTik / OpenWrt</option>
                    <option value="payment">Payments / DSLink Pay</option>
                    <option value="subscription">Subscription Billing</option>
                    <option value="technical">Technical</option>
                  </select>
                  <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value as any })} className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <textarea required rows={3} value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} placeholder="Describe issue..." className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
                <button type="submit" className="min-h-[42px] w-full rounded-lg bg-sky-600 text-white font-bold cursor-pointer">
                  Submit Ticket
                </button>
              </form>

              <div className="xl:col-span-7 space-y-4">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{t.ticketNumber}: {t.subject}</span>
                      <span className="uppercase font-mono">{t.status}</span>
                    </div>
                    <div className="space-y-2">
                      {t.messages.map((m) => (
                        <div key={m.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900">
                          <span className="font-bold">{m.senderName}:</span> {m.text}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={ticketReplyText[t.id] || ''}
                        onChange={(e) => setTicketReplyText({ ...ticketReplyText, [t.id]: e.target.value })}
                        placeholder="Reply..."
                        className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const txt = ticketReplyText[t.id];
                          if (!txt) return;
                          await wifiBillingApi.replyTicket(t.id, txt);
                          setTicketReplyText({ ...ticketReplyText, [t.id]: '' });
                          await loadDashboard();
                        }}
                        className="px-4 rounded-lg bg-sky-600 text-white font-bold cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 10: AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-bold">Isolated Tenant Audit Logs</h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-3.5 flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{log.action}</span>{' '}
                      <span className="text-slate-700 dark:text-slate-300">— {log.details}</span>
                    </div>
                    <span className="font-mono text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default WifiBillMerchantDashboardPage;
