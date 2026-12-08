import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Cpu,
  CreditCard,
  Layers,
  Lock,
  QrCode,
  Router,
  Users,
  Wifi,
} from 'lucide-react';
import { wifiBillingApi } from '../lib/wifiBillingApi';
import {
  DSLINK_PAY_FEE_PERCENT,
  WIFIBILL_SUBSCRIPTION_PLANS,
  computeDslinkPayBreakdown,
  formatBdTaka,
} from '../lib/wifiBillingTypes';
import { WIFIBILL_HERO_IMAGE, WIFIBILL_ROUTER_IMAGE } from '../lib/wifiBillAssets';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

interface WifiBillLandingPageProps {
  onNavigate: (path: string) => void;
}

const FAQ_ITEMS = [
  {
    q: 'How does the 3-month free trial work for new merchants?',
    a: 'Every newly registered WiFi merchant receives an isolated workspace, subdomain portal, full MikroTik/OpenWrt wizard, and voucher generator completely free for the first 90 days. Afterward, choose ৳300/month, ৳1,500/6 months, or ৳3,000/year.',
  },
  {
    q: 'Which routers and hotspot authentication protocols are supported?',
    a: 'DSLink WiFi Billing integrates natively with MikroTik RouterOS (Binary API TCP 8728 / TLS 8729, Hotspot Server, User Profiles, Active Session sync) and OpenWrt routers (ubus JSON-RPC, OpenNDS Captive Portal FAS, and RADIUS authentication).',
  },
  {
    q: 'Can I use my own bKash, Nagad, Rocket, or Bank Transfer accounts?',
    a: 'Yes. Configure your own bKash, Nagad, Rocket, Upay API credentials or manual transfer numbers with 0% platform transaction fee. Or enable DSLink Pay anytime with automatic webhook confirmation at a flat 2% processing fee.',
  },
  {
    q: 'Are manual Bank Transfers or fake payment clicks ever auto-activated?',
    a: 'Never. Manual transfers stay in pending approval until you verify and approve them in your Merchant Dashboard. Automated gateways only activate internet access after verified cryptographic webhook confirmation.',
  },
  {
    q: 'Can I print QR voucher cards in PDF and enforce MAC/device limits?',
    a: 'Yes. Generate single or bulk random/custom vouchers by time (1h to 30d or custom), data cap, and simultaneous device limit, then download print-ready A4 QR PDF cards in one click.',
  },
];

export const WifiBillLandingPage: React.FC<WifiBillLandingPageProps> = ({ onNavigate }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [routerImgFailed, setRouterImgFailed] = useState(false);

  // Live platform metrics fetched from backend
  const [publicSnapshot, setPublicSnapshot] = useState<any>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  // Interactive Merchant Pricing & DSLink Pay Calculator
  const [calcDailyVouchers, setCalcDailyVouchers] = useState(60);
  const [calcAvgTicketBdt, setCalcAvgTicketBdt] = useState(30);
  const [calcChannel, setCalcChannel] = useState<'dslink_pay' | 'bkash'>('dslink_pay');

  useEffect(() => {
    let active = true;
    wifiBillingApi
      .getPublicMetrics()
      .then((res) => {
        if (active) setPublicSnapshot(res?.data || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMetrics(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const calcResult = useMemo(() => {
    const monthlyGross = calcDailyVouchers * calcAvgTicketBdt * 30;
    const perTx = computeDslinkPayBreakdown(calcAvgTicketBdt, calcChannel);
    const monthlyFee = calcChannel === 'dslink_pay' ? Math.round((monthlyGross * DSLINK_PAY_FEE_PERCENT) / 100) : 0;
    return {
      monthlyGross,
      monthlyFee,
      monthlyNet: monthlyGross - monthlyFee,
      perTx,
    };
  }, [calcDailyVouchers, calcAvgTicketBdt, calcChannel]);

  const liveStats = publicSnapshot?.liveStats || {
    merchantsRegistered: 0,
    activeMerchants: 0,
    routersConfigured: 0,
    onlineRouters: 0,
    packagesPublished: 0,
    totalCustomers: 0,
    activeSessions: 0,
    totalVouchersIssued: 0,
    verifiedRevenueBdt: 0,
  };

  const publicPortals: Array<{ businessName: string; subdomain: string; wifiSsid: string; portalPath: string }> =
    publicSnapshot?.publicPortals || [];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col selection:bg-cyan-400 selection:text-[#04131a] overflow-x-clip">
      <SiteHeader sectionLabel="WiFi Billing" onNavigate={onNavigate} />

      <main id="main-content" className="flex-1">
        {/* Software Product Sub-Bar inside DEVSPARK LINK */}
        <div className="border-b border-slate-800/80 bg-[#070b12]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <nav aria-label="WiFi Billing Sections" className="flex flex-wrap items-center gap-4 sm:gap-6 text-slate-300 font-medium">
              <a href="#features" className="hover:text-cyan-300 whitespace-nowrap transition-colors">Features</a>
              <a href="#routers" className="hover:text-cyan-300 whitespace-nowrap transition-colors">MikroTik &amp; OpenWrt</a>
              <a href="#pricing" className="hover:text-cyan-300 whitespace-nowrap transition-colors">Pricing</a>
              <a href="#faq" className="hover:text-cyan-300 whitespace-nowrap transition-colors">FAQ</a>
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="/wifibill/login"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/wifibill/login');
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-300 font-semibold inline-flex items-center whitespace-nowrap transition-colors"
              >
                Merchant Login
              </a>
              <a
                href="/wifibill/register"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/wifibill/register');
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <span>Start 3-Month Free Trial</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Hero Section */}
        <section className="py-12 sm:py-16 lg:py-20 border-b border-slate-800/80 bg-gradient-to-b from-[#04070c] via-[#070f1d] to-[#04070c]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                DSLink WiFi Billing · Developed by DevSpark Soft
              </p>

              <h1
                className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]"
                style={{ textWrap: 'balance' } as React.CSSProperties}
              >
                Automated Multi-Tenant MikroTik &amp; OpenWrt WiFi Billing SaaS
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-[60ch]">
                Launch your own branded hotspot portal inside DEVSPARK LINK with automated bKash, Nagad, Rocket, Upay, Bank Transfer &amp; DSLink Pay verification, QR voucher cards, and real-time router synchronization. First 3 months completely free.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/wifibill/register"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/wifibill/register');
                  }}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <span>Create Merchant Account (Free 3 Months)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="/wifibill/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/wifibill/dashboard');
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400/60 hover:bg-slate-900 text-slate-100 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <span>Open Merchant Dashboard</span>
                </a>
              </div>

              {/* Single-row real live platform stats */}
              <div className="pt-6 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                    {loadingMetrics ? '—' : liveStats.merchantsRegistered}
                  </div>
                  <div className="text-xs text-slate-400">Active Merchants</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                    {loadingMetrics ? '—' : liveStats.routersConfigured}
                  </div>
                  <div className="text-xs text-slate-400">Routers Linked</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                    {loadingMetrics ? '—' : liveStats.totalVouchersIssued}
                  </div>
                  <div className="text-xs text-slate-400">Vouchers Issued</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-400">
                    90 Days
                  </div>
                  <div className="text-xs text-slate-400">Free Trial Included</div>
                </div>
              </div>
            </div>

            {/* Hero Showcase Image + Quick Specs */}
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-2xl">
                {!heroImgFailed ? (
                  <img
                    src={WIFIBILL_HERO_IMAGE}
                    alt="DSLink WiFi Billing MikroTik & OpenWrt Cloud Gateway Infrastructure"
                    className="w-full aspect-video object-cover"
                    onError={() => setHeroImgFailed(true)}
                  />
                ) : (
                  <div className="w-full aspect-video bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 flex flex-col items-center justify-center p-8 text-center">
                    <Wifi className="w-12 h-12 text-sky-400 mb-3" />
                    <div className="text-lg font-bold text-white">DSLink WiFi Billing Cloud NOC</div>
                    <p className="text-xs text-slate-400 mt-1">MikroTik RouterOS API · OpenWrt OpenNDS · RADIUS</p>
                  </div>
                )}
                <div className="px-5 py-3.5 bg-slate-950/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-300">
                  <span>Portal URL: merchant.wifibill.devsparksoft.com.bd</span>
                  <span className="text-sky-400">AES-256-GCM Encrypted Vault</span>
                </div>
              </div>

              {publicPortals.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-4">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Live Registered Merchant Captive Portals
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {publicPortals.map((p) => (
                      <a
                        key={p.subdomain}
                        href={p.portalPath}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(p.portalPath);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-sky-500 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Wifi className="w-3.5 h-3.5 text-sky-500" />
                        <span>{p.businessName}</span>
                        <span className="font-mono text-[11px] text-slate-500">/{p.subdomain}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Platform Capabilities */}
        <section id="features" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                Complete WiFi SaaS Architecture
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                Built for ISPs, Cafes, Hostels &amp; Multi-Zone Operators
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: Layers,
                  title: 'Isolated Multi-Tenant Portals',
                  desc: 'Dedicated merchant dashboard, custom logo & theme, unique subdomain portal, custom domain binding, and isolated billing ledgers.',
                },
                {
                  icon: QrCode,
                  title: 'QR Voucher Cards & A4 PDF Export',
                  desc: 'Create single or batch random/custom vouchers by time (1h–30d or custom), data cap, and device limit with printable QR PDF sheets.',
                },
                {
                  icon: CreditCard,
                  title: 'bKash, Nagad, Rocket, Upay & DSLink Pay',
                  desc: 'Use your own merchant gateway API (0% fee) or enable instant verified DSLink Pay (2% fee). Manual Bank Transfers use verified merchant approval.',
                },
                {
                  icon: Users,
                  title: 'Auto Customer Registration & OTP',
                  desc: 'Verified payments register subscribers automatically, link MAC/device limits, send access credentials, and let returning users check sessions via OTP.',
                },
                {
                  icon: Cpu,
                  title: 'Automated Expiry & Router Disconnect',
                  desc: 'Background worker monitors expiration timestamps, closes sessions, disconnects users from MikroTik, and anonymizes aged credentials per policy.',
                },
                {
                  icon: Lock,
                  title: 'Zero-Trust Cryptographic Security',
                  desc: 'Router credentials stored via AES-256-GCM, SSRF metadata blocking on router tests, HMAC-SHA256 webhook verification, and duplicate TrxID locks.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-6 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{feat.desc}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* MikroTik & OpenWrt Compatibility + Interactive Fee/Profit Calculator */}
        <section id="routers" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#070d19]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* MikroTik + OpenWrt Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                  Real Hardware Integration
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                  MikroTik RouterOS &amp; OpenWrt Easy Setup Wizard
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Test live API connectivity before applying changes, export ready-to-paste RouterOS <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">.rsc</code> or OpenWrt <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">opennds</code> config scripts, and roll back configuration snapshots anytime.
                </p>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                {!routerImgFailed ? (
                  <img
                    src={WIFIBILL_ROUTER_IMAGE}
                    alt="MikroTik RouterOS and OpenWrt Wireless Access Point Hotspot Gateway"
                    className="w-full aspect-[4/3] object-cover"
                    onError={() => setRouterImgFailed(true)}
                  />
                ) : (
                  <div className="w-full aspect-[4/3] bg-slate-900 flex items-center justify-center">
                    <Router className="w-12 h-12 text-sky-400" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-[#0b1220] space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white">MikroTik RouterOS</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Binary API TCP 8728 / TLS 8729, Hotspot walled-garden, rate-limited user profiles, live voucher sync &amp; instant disconnect.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-[#0b1220] space-y-1.5">
                  <div className="font-bold text-slate-900 dark:text-white">OpenWrt &amp; OpenNDS</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    JSON-RPC <code className="font-mono">ubus</code> health check, OpenNDS FAS SHA-256 token verification, RADIUS &amp; UCI setup export.
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Revenue & DSLink Pay 2% Fee Calculator */}
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1220] p-6 sm:p-8 space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Live Hotspot Revenue &amp; 2% DSLink Pay Calculator
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Model your monthly collections and compare direct merchant gateways (0% platform fee) vs managed DSLink Pay (2% fee).
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1.5">
                      <span className="text-slate-700 dark:text-slate-300">Vouchers / Packages Sold Per Day</span>
                      <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">{calcDailyVouchers} / day</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={500}
                      step={5}
                      value={calcDailyVouchers}
                      onChange={(e) => setCalcDailyVouchers(Number(e.target.value))}
                      className="w-full accent-sky-600 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1.5">
                      <span className="text-slate-700 dark:text-slate-300">Average Package Price (BDT)</span>
                      <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">{formatBdTaka(calcAvgTicketBdt)}</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={500}
                      step={5}
                      value={calcAvgTicketBdt}
                      onChange={(e) => setCalcAvgTicketBdt(Number(e.target.value))}
                      className="w-full accent-sky-600 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setCalcChannel('dslink_pay')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold text-left cursor-pointer transition-colors ${
                        calcChannel === 'dslink_pay'
                          ? 'border-sky-600 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      DSLink Pay Gateway (2% Fee)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcChannel('bkash')}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold text-left cursor-pointer transition-colors ${
                        calcChannel === 'bkash'
                          ? 'border-sky-600 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Own Merchant Gateway (0% SaaS Fee)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Monthly Gross</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {formatBdTaka(calcResult.monthlyGross)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      DSLink Pay Fee ({calcChannel === 'dslink_pay' ? '2%' : '0%'})
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                      {formatBdTaka(calcResult.monthlyFee)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Net Merchant Payout</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatBdTaka(calcResult.monthlyNet)}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Single Voucher Example: Customer pays {formatBdTaka(calcResult.perTx.grossBdt)} · Fee {formatBdTaka(calcResult.perTx.feeBdt)} · You keep {formatBdTaka(calcResult.perTx.merchantNetBdt)}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SaaS Pricing Section */}
        <section id="pricing" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                Simple Transparent SaaS Pricing
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white">
                First 3 Months Completely Free. Scale From ৳300/Month.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No hidden router taxes. Automated 7-day grace window before suspension on overdue accounts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {WIFIBILL_SUBSCRIPTION_PLANS.map((plan) => {
                const highlight = plan.id === 'yearly_3000' || plan.id === 'trial_free';
                return (
                  <article
                    key={plan.id}
                    className={`rounded-xl border p-6 flex flex-col justify-between space-y-6 ${
                      highlight
                        ? 'border-cyan-400/70 bg-[#0b1322] shadow-lg shadow-cyan-500/10'
                        : 'border-slate-800 bg-[#0b0f17]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs font-mono text-cyan-300">{plan.nameBn}</div>
                        <h3 className="text-lg font-bold text-white mt-0.5">{plan.name}</h3>
                        <p className="text-xs text-slate-400 mt-1">{plan.targetAudience}</p>
                      </div>

                      <div className="pb-4 border-b border-slate-800">
                        <div className="text-3xl font-extrabold font-mono tabular-nums text-white">
                          {plan.priceBdt === 0 ? '৳0' : formatBdTaka(plan.priceBdt)}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">{plan.cadenceLabel}</div>
                      </div>

                      <ul className="space-y-2.5 text-xs text-slate-300">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate('/wifibill/register')}
                      className={`min-h-[44px] w-full rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        highlight
                          ? 'bg-cyan-400 hover:bg-cyan-300 text-[#04131a]'
                          : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                    >
                      {plan.id === 'trial_free' ? 'Start Free 90-Day Trial' : 'Register With Free Trial'}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#070d19]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                5-Minute Deployment Flow
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                How DSLink WiFi Billing Works End-to-End
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              {[
                {
                  step: '01',
                  title: 'Register & Claim Subdomain',
                  text: 'Create your business account and activate 3 months free along with your branded captive portal subdomain.',
                },
                {
                  step: '02',
                  title: 'Connect MikroTik / OpenWrt',
                  text: 'Run our Easy Router Setup Wizard to verify TCP/TLS or ubus connectivity and download your config scripts.',
                },
                {
                  step: '03',
                  title: 'Configure Plans & Payments',
                  text: 'Set speed limits, validity presets, coupons, your own bKash/Nagad/Bank credentials, or DSLink Pay (2%).',
                },
                {
                  step: '04',
                  title: 'Automated Billing & Expiry',
                  text: 'Customers pay or redeem QR vouchers, get instant router access, and expire automatically when time runs out.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0b1220] p-5 space-y-2.5"
                >
                  <div className="text-xs font-mono font-bold text-sky-600 dark:text-sky-400">STEP {item.step}</div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800/80">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-sky-600 dark:text-sky-400">
                Frequently Asked Questions
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Questions From Bangladeshi Hotspot &amp; ISP Operators
              </h2>
            </div>

            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full min-h-[52px] px-5 py-3.5 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-900 dark:text-white cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default WifiBillLandingPage;
