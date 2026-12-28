import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { getSupabaseBrowserClient } from '../lib/supabaseBrowser';
import { formatBdt } from '../lib/pricingConfig';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';

export type CustomerAccountInitialMode = 'login' | 'register' | 'forgot' | 'account';

interface CustomerAccountPageProps {
  initialMode?: CustomerAccountInitialMode;
  onNavigate?: (path: string) => void;
}

interface CustomerOrderRow {
  orderId: string;
  productName?: string;
  status?: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
  totalAmount?: number;
  createdAt?: string;
  countryCode?: string;
}

/**
 * Unified Customer Account, Sign-In, Registration, Forgot Password & Order History page.
 * Powered exclusively by real Supabase Auth + authenticated /api/my-orders backend endpoint.
 */
export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  initialMode = 'account',
  onNavigate,
}) => {
  const { language, t3 } = useGeoLanguage();
  const isBn = language === 'bn';

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>(() =>
    initialMode === 'register' || initialMode === 'forgot' ? initialMode : 'login'
  );
  const [checkingSession, setCheckingSession] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [orders, setOrders] = useState<CustomerOrderRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const supabase = getSupabaseBrowserClient();

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const go = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.history.pushState({}, '', hrefFor(path));
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const fetchMyOrders = async (token: string) => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await fetch('/api/my-orders', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setOrdersError(data?.error || 'Could not load your orders. Please try again.');
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setOrdersError('Network error while loading orders.');
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) {
        if (active) setCheckingSession(false);
        return;
      }
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        const session = data?.session;
        if (session?.user?.email && session.access_token) {
          setUserEmail(session.user.email);
          setUserName(String(session.user.user_metadata?.full_name || ''));
          setAccessToken(session.access_token);
          fetchMyOrders(session.access_token);
        }
      } catch {
        // Ignore session bootstrap errors
      } finally {
        if (active) setCheckingSession(false);
      }
    })();

    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user?.email && session.access_token) {
        setUserEmail(session.user.email);
        setUserName(String(session.user.user_metadata?.full_name || ''));
        setAccessToken(session.access_token);
        fetchMyOrders(session.access_token);
      } else {
        setUserEmail(null);
        setUserName('');
        setAccessToken(null);
        setOrders([]);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(isBn ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.');
      return;
    }

    if (!supabase) {
      setErrorMsg(
        isBn
          ? 'অ্যাকাউন্ট লগইন বর্তমানে উপলভ্য নয়। অর্ডার ট্র্যাক করতে Order ID ব্যবহার করুন।'
          : 'Account sign-in is temporarily unavailable. You can still track orders directly by Order ID.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (authMode === 'login') {
        if (password.length < 6) {
          setErrorMsg(isBn ? 'পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setErrorMsg(error.message || 'Sign-in failed. Please check your credentials.');
          return;
        }
        setPassword('');
        setInfoMsg(isBn ? 'সফলভাবে লগইন হয়েছে।' : 'Signed in successfully.');
      } else if (authMode === 'register') {
        if (password.length < 8) {
          setErrorMsg(
            isBn
              ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'
              : 'Password must be at least 8 characters.'
          );
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/account`,
          },
        });
        if (error) {
          setErrorMsg(error.message || 'Could not create account.');
          return;
        }
        setPassword('');
        if (!data.session) {
          setInfoMsg(
            isBn
              ? 'অ্যাকাউন্ট তৈরি হয়েছে! ইমেইল ইনবক্সে ভেরিফিকেশন লিংকটি চেক করুন।'
              : 'Account created! Please check your email inbox to confirm your account.'
          );
          setAuthMode('login');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (error) {
          setErrorMsg(error.message || 'Could not send reset email.');
          return;
        }
        setInfoMsg(
          isBn
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।'
            : 'Password reset link has been sent to your email.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setAccessToken(null);
    setOrders([]);
    setInfoMsg(isBn ? 'আপনি লগআউট হয়েছেন।' : 'You have been signed out.');
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={t3('কাস্টমার ড্যাশবোর্ড', 'အကောင့်', 'Account')}
        onNavigate={onNavigate}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 pt-5 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:py-10 space-y-5 min-w-0"
      >
        {checkingSession ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-8 flex items-center justify-center gap-3 text-sm text-slate-300">
            <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" aria-hidden="true" />
            <span>{isBn ? 'লোড হচ্ছে...' : 'Checking your account session...'}</span>
          </div>
        ) : userEmail ? (
          <>
            <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-cyan-300" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                    {userName || (isBn ? 'কাস্টমার অ্যাকাউন্ট' : 'Customer Dashboard')}
                  </h1>
                  <p className="text-xs text-slate-400 truncate font-mono">{userEmail}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={hrefFor('/track')}
                  onClick={(e) => go(e, '/track')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 text-xs font-semibold text-slate-100"
                >
                  <Search className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                  <span>{isBn ? 'ট্র্যাক' : 'Track'}</span>
                </a>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-rose-400/60 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isBn ? 'লগআউট' : 'Sign Out'}</span>
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  <span>{isBn ? 'আমার অর্ডারসমূহ' : 'Order History'}</span>
                </h2>
                {accessToken && (
                  <button
                    type="button"
                    onClick={() => fetchMyOrders(accessToken)}
                    disabled={ordersLoading}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
                  </button>
                )}
              </div>

              {ordersError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ordersError}</span>
                </div>
              )}

              {ordersLoading ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  {isBn ? 'অর্ডার তালিকা লোড হচ্ছে...' : 'Loading your orders...'}
                </div>
              ) : orders.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#06090f] p-6 text-center space-y-3">
                  <p className="text-sm text-slate-300">
                    {isBn
                      ? 'এই ইমেইলে এখনো কোনো অর্ডার পাওয়া যায়নি।'
                      : 'No orders are linked to this account email yet.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <a
                      href={hrefFor('/kits')}
                      onClick={(e) => go(e, '/kits')}
                      className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold"
                    >
                      {isBn ? 'Starlink কিট দেখুন' : 'Browse Starlink Kits'}
                    </a>
                    <a
                      href={hrefFor('/track')}
                      onClick={(e) => go(e, '/track')}
                      className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
                    >
                      {isBn ? 'Order ID দিয়ে ট্র্যাক করুন' : 'Track by Order ID'}
                    </a>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#06090f]">
                  {orders.map((order) => (
                    <div
                      key={order.orderId}
                      className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyan-300">
                            {order.orderId}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-medium">
                            {order.paymentStatus || order.status || 'Pending'}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-white truncate">
                          {order.productName || 'DSLink Starlink Order'}
                        </div>
                        {order.createdAt && (
                          <div className="text-[11px] text-slate-400 font-mono">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        {typeof order.totalAmount === 'number' && (
                          <span className="font-mono font-bold tabular-nums text-sm text-white">
                            {formatBdt(order.totalAmount)}
                          </span>
                        )}
                        <a
                          href={`/track?orderId=${encodeURIComponent(order.orderId)}`}
                          onClick={(e) =>
                            go(e, `/track?orderId=${encodeURIComponent(order.orderId)}`)
                          }
                          className="inline-flex items-center justify-center min-h-[38px] px-3 rounded-lg border border-cyan-400/40 bg-cyan-400/10 hover:bg-cyan-400/20 text-xs font-semibold text-cyan-200 whitespace-nowrap"
                        >
                          {isBn ? 'ট্র্যাক' : 'Track'}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="max-w-md mx-auto w-full rounded-2xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-7 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  {authMode === 'login'
                    ? isBn
                      ? 'লগইন'
                      : 'Sign In'
                    : authMode === 'register'
                    ? isBn
                      ? 'রেজিস্টার'
                      : 'Create Account'
                    : isBn
                    ? 'পাসওয়ার্ড রিসেট'
                    : 'Reset Password'}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>DSLink</span>
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Account access mode"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-slate-800 bg-[#04070c]"
              >
                {(
                  [
                    { id: 'login', label: isBn ? 'লগইন' : 'Sign In' },
                    { id: 'register', label: isBn ? 'রেজিস্টার' : 'Register' },
                    { id: 'forgot', label: isBn ? 'রিসেট' : 'Reset' },
                  ] as const
                ).map((tab) => {
                  const active = authMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setErrorMsg(null);
                        setInfoMsg(null);
                        setAuthMode(tab.id);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-400 text-[#04131a]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{infoMsg}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5" noValidate>
              {authMode === 'register' && (
                <div className="space-y-1">
                  <label htmlFor="cust-name" className="block text-xs font-medium text-slate-300">
                    {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isBn ? 'আপনার নাম' : 'Your full name'}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-700 bg-[#04070c] text-sm text-white focus:border-cyan-400"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="cust-email" className="block text-xs font-medium text-slate-300">
                  {isBn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                </label>
                <input
                  id="cust-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-700 bg-[#04070c] text-sm text-white focus:border-cyan-400"
                />
              </div>

              {authMode !== 'forgot' && (
                <div className="space-y-1">
                  <label htmlFor="cust-password" className="block text-xs font-medium text-slate-300">
                    {isBn ? 'পাসওয়ার্ড' : 'Password'}
                  </label>
                  <input
                    id="cust-password"
                    type="password"
                    required
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authMode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-700 bg-[#04070c] text-sm text-white focus:border-cyan-400"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? isBn
                    ? 'অপেক্ষা করুন...'
                    : 'Please wait...'
                  : authMode === 'login'
                  ? isBn
                    ? 'লগইন'
                    : 'Sign In'
                  : authMode === 'register'
                  ? isBn
                    ? 'অ্যাকাউন্ট তৈরি করুন'
                    : 'Create Account'
                  : isBn
                  ? 'রিসেট লিংক পাঠান'
                  : 'Send Reset Link'}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              {authMode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setAuthMode('register');
                    }}
                    className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer min-h-[36px]"
                  >
                    {isBn ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'Create account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setAuthMode('forgot');
                    }}
                    className="hover:text-white cursor-pointer min-h-[36px]"
                  >
                    {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    setAuthMode('login');
                  }}
                  className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer min-h-[36px]"
                >
                  {isBn ? '← লগইনে ফিরে যান' : '← Back to sign in'}
                </button>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#06090f] p-3.5 text-xs text-slate-300 flex items-center justify-between gap-3">
              <span>
                {isBn ? 'অর্ডার করেছেন? সরাসরি ট্র্যাক করুন।' : 'Ordered as a guest? Track directly.'}
              </span>
              <a
                href={hrefFor('/track')}
                onClick={(e) => go(e, '/track')}
                className="text-cyan-300 hover:text-cyan-200 font-semibold whitespace-nowrap"
              >
                {isBn ? 'ট্র্যাক →' : 'Track →'}
              </a>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CustomerAccountPage;
