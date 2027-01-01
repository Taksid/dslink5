import React, { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  supabaseBrowser,
  isSupabaseBrowserConfigured,
  getCanonicalAuthRedirectUrl,
} from '../lib/supabaseBrowser';

export interface VerifiedAdminAuthResult {
  token: string;
  email: string;
  role: string;
  expiresAt: number;
  authMethod: string;
  nextPath?: string;
}

interface AdminLoginScreenProps {
  needsInitialSetup: boolean;
  supabaseConfigured: boolean;
  initialError?: string | null;
  onAuthenticated: (auth: VerifiedAdminAuthResult) => void;
}

type LoginViewMode = 'magic' | 'login' | 'setup' | 'forgot' | 'recovery';

function extractRecoveryTokenFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (hashParams.get('type') === 'recovery' && hashParams.get('access_token')) {
      return hashParams.get('access_token') || '';
    }
    const queryParams = new URLSearchParams(window.location.search);
    if (queryParams.get('type') === 'recovery' && queryParams.get('access_token')) {
      return queryParams.get('access_token') || '';
    }
  } catch {
    // ignore URL parse error
  }
  return '';
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  needsInitialSetup,
  supabaseConfigured,
  initialError,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<LoginViewMode>(() => {
    if (extractRecoveryTokenFromUrl()) return 'recovery';
    return 'magic';
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingMagic, setVerifyingMagic] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError || null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [recoveryToken, setRecoveryToken] = useState(() => extractRecoveryTokenFromUrl());

  useEffect(() => {
    if (initialError) setErrorMsg(initialError);
  }, [initialError]);

  useEffect(() => {
    if (extractRecoveryTokenFromUrl()) {
      setRecoveryToken(extractRecoveryTokenFromUrl());
      setMode('recovery');
      return;
    }
    if (!needsInitialSetup && mode === 'setup') {
      setMode('magic');
    }
  }, [needsInitialSetup]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let magicToken = '';
    try {
      const params = new URLSearchParams(window.location.search);
      magicToken = (params.get('magic_token') || '').trim();
      if (magicToken) {
        params.delete('magic_token');
        const nextSearch = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
        );
      }
    } catch {
      return;
    }
    if (!magicToken) return;

    let active = true;
    setVerifyingMagic(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    fetch('/api/admin/magic-link/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: magicToken }),
    })
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => null) }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data?.success || !data?.accessToken) {
          setErrorMsg(
            data?.error || 'This login link is invalid, expired, or has already been used. Request a new link below.'
          );
          setMode('magic');
          return;
        }
        onAuthenticated({
          token: String(data.accessToken),
          email: String(data.user?.email || ''),
          role: String(data.user?.role || 'admin'),
          expiresAt: Number(data.expiresAt || 0),
          authMethod: String(data.authMethod || 'magic_link'),
          nextPath: typeof data.nextPath === 'string' ? data.nextPath : undefined,
        });
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('Could not verify your sign-in link right now. Please request a new link.');
        setMode('magic');
      })
      .finally(() => {
        if (active) setVerifyingMagic(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid authorized admin email address.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const nextParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next') || '/hugli'
          : '/hugli';
      const res = await fetch('/api/admin/magic-link/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, next: nextParam }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(
          data?.error || 'Unable to send login link. Please confirm your email is authorized.'
        );
        return;
      }
      setSuccessMsg(
        data.message ||
          'A single-use authentication link has been sent to your email. Click the link in your inbox to sign in automatically.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while sending login link. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIdentifier = email.trim().toLowerCase();
    if (!cleanIdentifier || !password) {
      setErrorMsg('Please enter both your admin username or email and password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      let token = '';
      let expiresAt = 0;
      const looksLikeEmail = cleanIdentifier.includes('@');

      if (!looksLikeEmail || !(supabaseBrowser && isSupabaseBrowserConfigured && supabaseConfigured)) {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanIdentifier, email: cleanIdentifier, password }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success || !data?.accessToken) {
          setErrorMsg(data?.error || 'Invalid admin username or password.');
          return;
        }
        token = data.accessToken;
        expiresAt = Number(data.expiresAt || 0);
      } else {
        const { data, error } = await supabaseBrowser.auth.signInWithPassword({
          email: cleanIdentifier,
          password,
        });
        if (error || !data?.session?.access_token) {
          // Fallback to server-side admin credential verification for authorized emails
          const res = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cleanIdentifier, email: cleanIdentifier, password }),
          });
          const fallbackData = await res.json().catch(() => null);
          if (!res.ok || !fallbackData?.success || !fallbackData?.accessToken) {
            setErrorMsg(fallbackData?.error || error?.message || 'Invalid admin email or password.');
            return;
          }
          token = fallbackData.accessToken;
          expiresAt = Number(fallbackData.expiresAt || 0);
        } else {
          token = data.session.access_token;
          expiresAt = data.session.expires_at ? data.session.expires_at * 1000 : 0;
        }
      }

      const meRes = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const meData = await meRes.json().catch(() => null);
      if (!meRes.ok || !meData?.authenticated) {
        if (supabaseBrowser) await supabaseBrowser.auth.signOut().catch(() => {});
        setErrorMsg(meData?.error || 'Access denied. This account does not have admin privileges.');
        return;
      }

      setPassword('');
      onAuthenticated({
        token,
        email: String(meData.email || cleanIdentifier),
        role: String(meData.role || 'admin'),
        expiresAt: Number(meData.expiresAt || expiresAt || 0),
        authMethod: String(meData.authMethod || 'admin_session'),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify admin credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid owner email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Admin password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.accessToken) {
        setErrorMsg(data?.error || 'Could not complete initial admin setup.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated({
        token: data.accessToken,
        email: data.user?.email || cleanEmail,
        role: data.user?.role || 'superadmin',
        expiresAt: Number(data.expiresAt || 0),
        authMethod: String(data.authMethod || 'admin_session'),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Initial admin setup failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter your authorized admin email address.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const redirectTo = getCanonicalAuthRedirectUrl('/hugli/reset-password');
      if (supabaseBrowser && isSupabaseBrowserConfigured && supabaseConfigured) {
        const { error } = await supabaseBrowser.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });
        if (error) {
          setErrorMsg(error.message || 'Could not send reset email.');
          return;
        }
        setSuccessMsg(
          'If that email is an authorized admin account, a password reset link has been sent to your inbox.'
        );
        return;
      }

      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, redirectTo }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(
          data?.error ||
            'Password reset email is not available until Supabase Auth is configured on the server.'
        );
        return;
      }
      setSuccessMsg(
        data.message ||
          'If that email is an authorized admin account, a password reset link has been sent.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (supabaseBrowser && isSupabaseBrowserConfigured) {
        const { error } = await supabaseBrowser.auth.updateUser({ password });
        if (!error) {
          setPassword('');
          setConfirmPassword('');
          setSuccessMsg('Password updated successfully. You can now sign in.');
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', '/hugli/login');
          }
          setMode('login');
          return;
        }
      }

      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: recoveryToken, newPassword: password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not reset password. Your recovery link may have expired.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setRecoveryToken('');
      setSuccessMsg(data.message || 'Password updated successfully. You can now sign in.');
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/hugli/login');
      }
      setMode('login');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto py-12 sm:py-20 px-4">
      <div className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2.5">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
            {mode === 'forgot' || mode === 'recovery' ? (
              <KeyRound className="w-6 h-6 text-cyan-400" />
            ) : (
              <Lock className="w-6 h-6 text-emerald-400" />
            )}
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400">
            DEVSPARKLINK PRIVATE ADMIN
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            {verifyingMagic
              ? 'Verifying Sign-In Link'
              : mode === 'setup'
              ? 'Create Owner Admin Account'
              : mode === 'forgot'
              ? 'Reset Admin Password'
              : mode === 'recovery'
              ? 'Set New Admin Password'
              : mode === 'magic'
              ? 'Admin Email Sign In'
              : 'Administrator Sign In'}
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            {verifyingMagic
              ? 'Checking your single-use authentication token with the server...'
              : mode === 'setup'
              ? 'No admin password is configured yet. Create your private owner credentials to lock down all admin modules.'
              : mode === 'forgot'
              ? 'Enter your authorized admin email address to receive a password recovery link.'
              : mode === 'recovery'
              ? 'Choose a strong new password (at least 8 characters) for your admin account.'
              : mode === 'magic'
              ? 'Enter your authorized admin email to receive a one-click authentication link via email.'
              : 'Authentication is strictly required to access DEVSPARKLINK administration, orders, billing, and support tools.'}
          </p>
        </div>

        {verifyingMagic && (
          <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/25 p-5 text-center space-y-2.5">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin mx-auto" />
            <p className="text-xs text-cyan-200">Verifying sign-in link...</p>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-950/35 p-3.5 text-xs text-red-200 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-xs text-emerald-200 flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {!verifyingMagic && mode === 'magic' && (
          <form onSubmit={handleMagicLinkSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-magic-email" className="block text-xs font-semibold text-slate-300">
                Authorized Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-magic-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter authorized admin email"
                  className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white outline-none transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending Login Link...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>Send Login Link</span>
                </>
              )}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setMode(needsInitialSetup ? 'setup' : 'login');
                }}
                className="text-xs text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                {needsInitialSetup ? 'Set up password instead' : 'Use password instead'}
              </button>
            </div>
          </form>
        )}

        {!verifyingMagic && mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-login-email" className="block text-xs font-semibold text-slate-300">
                Admin Username or Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-login-email"
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin username or email"
                  className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="admin-login-password" className="block text-xs font-semibold text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setMode('forgot');
                  }}
                  className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your admin password"
                  className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl pl-9 pr-10 py-2.5 text-sm text-white outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In to Admin Panel</span>
                </>
              )}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setMode('magic');
                }}
                className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                Use email login link
              </button>
            </div>
          </form>
        )}

        {mode === 'setup' && (
          <form onSubmit={handleSetupSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-setup-email" className="block text-xs font-semibold text-slate-300">
                Owner Admin Email
              </label>
              <input
                id="admin-setup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@devsparksoft.com.bd"
                className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-setup-password" className="block text-xs font-semibold text-slate-300">
                New Admin Password (min 8 characters)
              </label>
              <div className="relative">
                <input
                  id="admin-setup-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a strong password"
                  className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 pr-10 py-2.5 text-sm text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-setup-confirm" className="block text-xs font-semibold text-slate-300">
                Confirm Password
              </label>
              <input
                id="admin-setup-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full bg-[#04070c] border border-slate-700 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Setting up...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Create Password &amp; Enter Admin</span>
                </>
              )}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-forgot-email" className="block text-xs font-semibold text-slate-300">
                Authorized Admin Email
              </label>
              <input
                id="admin-forgot-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@devsparksoft.com.bd"
                className="w-full bg-[#04070c] border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <span>Send Password Reset Link</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setMode('login');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to sign in</span>
            </button>
          </form>
        )}

        {mode === 'recovery' && (
          <form onSubmit={handleRecoverySubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-recovery-password" className="block text-xs font-semibold text-slate-300">
                New Password (min 8 characters)
              </label>
              <input
                id="admin-recovery-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full bg-[#04070c] border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-recovery-confirm" className="block text-xs font-semibold text-slate-300">
                Confirm New Password
              </label>
              <input
                id="admin-recovery-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full bg-[#04070c] border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <span>Update Password</span>
              )}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-800/70 text-center text-[11px] text-neutral-500">
          {supabaseConfigured
            ? 'Protected by Supabase Auth & server-side role verification.'
            : 'Protected by server-side password verification & expiring Bearer sessions.'}
        </div>
      </div>
    </div>
  );
};
