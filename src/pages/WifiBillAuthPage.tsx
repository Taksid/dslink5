import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Upload } from 'lucide-react';
import { wifiBillingApi } from '../lib/wifiBillingApi';
import { normalizeSubdomainSlug } from '../lib/wifiBillingTypes';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

interface WifiBillAuthPageProps {
  initialMode: 'register' | 'login';
  onNavigate: (path: string) => void;
}

export const WifiBillAuthPage: React.FC<WifiBillAuthPageProps> = ({ initialMode, onNavigate }) => {
  const [mode, setMode] = useState<'register' | 'login'>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Registration state
  const [reg, setReg] = useState({
    businessName: '',
    ownerName: '',
    email: '',
    mobile: '',
    password: '',
    address: '',
    wifiSsid: '',
    subdomain: '',
    logoUrl: '',
  });
  const [subdomainEdited, setSubdomainEdited] = useState(false);

  // Login state
  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: '',
  });

  const handleBusinessNameChange = (val: string) => {
    setReg((prev) => ({
      ...prev,
      businessName: val,
      subdomain: subdomainEdited ? prev.subdomain : normalizeSubdomainSlug(val),
    }));
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 350 * 1024) {
      setError('Logo file must be 350KB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/')) {
        setError(null);
        setReg((prev) => ({ ...prev, logoUrl: result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await wifiBillingApi.registerMerchant({
        ...reg,
        subdomain: normalizeSubdomainSlug(reg.subdomain || reg.businessName),
      });
      onNavigate('/wifibill/dashboard?welcome=trial');
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please check all required fields.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await wifiBillingApi.loginMerchant(loginForm.identifier, loginForm.password);
      onNavigate('/wifibill/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewSlug = normalizeSubdomainSlug(reg.subdomain || reg.businessName) || 'yournetwork';

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader sectionLabel="WiFi Billing" onNavigate={onNavigate} />

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Onboarding Checklist */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
              DSLink WiFi Billing · Merchant Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {mode === 'register'
                ? 'Launch Your WiFi Billing Portal Free for 3 Months'
                : 'Sign In to Your WiFi Billing Dashboard'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Every merchant account runs inside an isolated multi-tenant workspace with separate customers, routers, vouchers, and financial ledgers.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Included Automatically On Sign-Up
            </div>
            {[
              '3-Month Free Trial (৳0 · first 90 days unlocked)',
              `Dedicated captive portal (${previewSlug}.wifibill.devsparksoft.com.bd)`,
              'MikroTik RouterOS API & OpenWrt OpenNDS setup wizard',
              'Printable QR voucher PDF generator & coupon engine',
              'Direct bKash/Nagad/Bank OR DSLink Pay (2% fee)',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 text-xs text-slate-400 flex items-center gap-3">
            <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>
              Router API passwords and merchant gateway secrets are encrypted with AES-256-GCM server-side and never exposed to browsers.
            </span>
          </div>
        </div>

        {/* Right: Auth Card */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 shadow-xl">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-900 border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  onNavigate('/wifibill/register');
                }}
                className={`min-h-[42px] rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Register New Merchant
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  onNavigate('/wifibill/login');
                }}
                className={`min-h-[42px] rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Merchant Login
              </button>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            {mode === 'register' ? (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Business / ISP Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={reg.businessName}
                      onChange={(e) => handleBusinessNameChange(e.target.value)}
                      placeholder="FastNet Zone BD"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Owner Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={reg.ownerName}
                      onChange={(e) => setReg({ ...reg, ownerName: e.target.value })}
                      placeholder="Md. Mahmudul Hasan"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={reg.email}
                      onChange={(e) => setReg({ ...reg, email: e.target.value })}
                      placeholder="owner@fastnet.com.bd"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={reg.mobile}
                      onChange={(e) => setReg({ ...reg, mobile: e.target.value })}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      WiFi Network Name (SSID) *
                    </label>
                    <input
                      type="text"
                      required
                      value={reg.wifiSsid}
                      onChange={(e) => setReg({ ...reg, wifiSsid: e.target.value })}
                      placeholder="FastNet_5G_Hotspot"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Dashboard Password (min 8 chars) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={reg.password}
                      onChange={(e) => setReg({ ...reg, password: e.target.value })}
                      placeholder="Strong password"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Business Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={reg.address}
                    onChange={(e) => setReg({ ...reg, address: e.target.value })}
                    placeholder="House 12, Mirpur-10, Dhaka"
                    className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Subdomain Selection *
                    </label>
                    <input
                      type="text"
                      required
                      value={reg.subdomain}
                      onChange={(e) => {
                        setSubdomainEdited(true);
                        setReg({ ...reg, subdomain: normalizeSubdomainSlug(e.target.value) });
                      }}
                      placeholder="fastnet"
                      className="w-full min-h-[42px] px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                    <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-1 truncate">
                      {previewSlug}.wifibill.devsparksoft.com.bd
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Business Logo (Optional, max 350KB)
                    </label>
                    <label className="min-h-[42px] px-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-sky-500">
                      <Upload className="w-4 h-4 text-sky-500 shrink-0" />
                      <span className="truncate">{reg.logoUrl ? 'Logo attached (click to replace)' : 'Upload PNG / JPG logo'}</span>
                      <input type="file" accept="image/*" onChange={handleLogoFileChange} className="hidden" />
                    </label>
                  </div>
                </div>

                {reg.logoUrl && (
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <img src={reg.logoUrl} alt="Logo preview" className="w-10 h-10 rounded object-contain bg-white" />
                    <span className="text-xs text-slate-600 dark:text-slate-300">Portal branding preview ready</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{submitting ? 'Provisioning Workspace...' : 'Create Account & Activate 3-Month Free Trial'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email, Mobile Number, or Subdomain *
                  </label>
                  <input
                    type="text"
                    required
                    value={loginForm.identifier}
                    onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                    placeholder="owner@fastnet.com.bd or fastnet"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{submitting ? 'Signing In...' : 'Sign In to Merchant Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default WifiBillAuthPage;
