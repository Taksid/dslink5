import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  ShieldCheck,
  RefreshCw,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Users,
  KeyRound,
} from 'lucide-react';
import {
  supabaseBrowser,
  isSupabaseBrowserConfigured,
} from '../lib/supabaseBrowser';

interface StaffAgentRow {
  user_id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'superadmin' | 'agent' | 'support_agent' | 'retailer';
  status: 'active' | 'suspended' | 'invited';
  created_at: string;
}

interface AdminStaffAgentsPanelProps {
  adminEmail: string;
}

export const AdminStaffAgentsPanel: React.FC<AdminStaffAgentsPanelProps> = ({
  adminEmail,
}) => {
  const [agents, setAgents] = useState<StaffAgentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Supabase Auth admin session state (used in production for server-verified JWT RBAC)
  const [accessToken, setAccessToken] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.sessionStorage.getItem('dslink_admin_jwt') || '';
  });
  const [signedInEmail, setSignedInEmail] = useState<string>('');
  const [loginEmail, setLoginEmail] = useState(adminEmail || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Create Agent form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'agent' | 'support_agent' | 'admin' | 'superadmin' | 'retailer'>('agent');
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'x-admin-email': adminEmail,
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return headers;
  };

  useEffect(() => {
    // Hydrate Supabase browser session if already signed in
    const sb = supabaseBrowser;
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => {
      if (data?.session?.access_token) {
        setAccessToken(data.session.access_token);
        setSignedInEmail(data.session.user?.email || '');
      }
    }).catch(() => {});
  }, []);

  const loadAgents = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/agents', {
        headers: buildAuthHeaders(),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(
          data?.error ||
            `Could not load staff accounts (HTTP ${res.status}). Sign in with an authorized admin account.`
        );
        setAgents([]);
        return;
      }
      setAgents(Array.isArray(data.agents) ? data.agents : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while loading staff accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [accessToken, adminEmail]);

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      // Prefer direct Supabase Auth sign-in in browser when publishable key is present,
      // falling back to /api/admin/login so both configurations work smoothly.
      const sb = supabaseBrowser;
      if (sb && isSupabaseBrowserConfigured) {
        const { data, error } = await sb.auth.signInWithPassword({
          email: loginEmail.trim().toLowerCase(),
          password: loginPassword,
        });
        if (error || !data?.session?.access_token) {
          setErrorMsg(error?.message || 'Invalid admin email or password.');
          return;
        }
        const token = data.session.access_token;
        // Verify admin role strictly on server
        const meRes = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const meData = await meRes.json().catch(() => null);
        if (!meRes.ok || !meData?.authenticated) {
          await sb.auth.signOut().catch(() => {});
          setErrorMsg(meData?.error || 'This account does not have admin permission.');
          return;
        }
        setAccessToken(token);
        setSignedInEmail(meData.email || loginEmail.trim().toLowerCase());
        window.sessionStorage.setItem('dslink_admin_jwt', token);
        setLoginPassword('');
        setSuccessMsg(`Signed in as verified admin (${meData.email}).`);
        return;
      }

      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          password: loginPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.accessToken) {
        setErrorMsg(data?.error || 'Admin sign-in failed.');
        return;
      }
      setAccessToken(data.accessToken);
      setSignedInEmail(data.user?.email || loginEmail.trim().toLowerCase());
      window.sessionStorage.setItem('dslink_admin_jwt', data.accessToken);
      setLoginPassword('');
      setSuccessMsg(`Signed in as verified admin (${data.user?.email}).`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    const sb = supabaseBrowser;
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    window.sessionStorage.removeItem('dslink_admin_jwt');
    setAccessToken('');
    setSignedInEmail('');
    setSuccessMsg('Signed out of Supabase admin session.');
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'POST',
        headers: {
          ...buildAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || `Failed to create agent (HTTP ${res.status}).`);
        return;
      }
      setSuccessMsg(data.message || `Agent account created for ${email.trim().toLowerCase()}.`);
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('agent');
      await loadAgents();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while creating agent.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (agent: StaffAgentRow) => {
    setUpdatingId(agent.user_id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const nextStatus = agent.status === 'active' ? 'suspended' : 'active';
      const res = await fetch(`/api/admin/agents/${encodeURIComponent(agent.user_id)}`, {
        method: 'PATCH',
        headers: {
          ...buildAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not update staff status.');
        return;
      }
      setSuccessMsg(`Updated ${agent.email} to ${nextStatus}.`);
      await loadAgents();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error updating staff account.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Admin Supabase Session Verification Card */}
      <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Admin Session &amp; Supabase Staff Access
              </h2>
              <p className="text-neutral-400">
                Creating or updating staff accounts is verified on the server using Supabase Auth and role permissions.
              </p>
            </div>
          </div>
          {accessToken ? (
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-mono">
                Verified Admin: {signedInEmail || adminEmail}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-neutral-200 hover:bg-white/10 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <span className="px-2.5 py-1 rounded bg-amber-950/40 border border-amber-500/30 text-amber-200">
              Sign in with Supabase Admin credentials for production access
            </span>
          )}
        </div>

        {!accessToken && (
          <form onSubmit={handleAdminSignIn} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Admin email"
              className="bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-400"
            />
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Admin password"
              className="bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Signing in...' : 'Admin Sign In'}</span>
            </button>
          </form>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4 text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Create Agent Form */}
      <form
        onSubmit={handleCreateAgent}
        className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-white/10 pb-3">
          <UserPlus className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Create Staff / Agent Account</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-neutral-400 mb-1">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rahim Support"
              className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-neutral-400 mb-1">Work Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="agent@devsparksoft.com.bd"
              className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-neutral-400 mb-1">Temporary Password (8+ chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-emerald-400"
            />
          </div>
          <div>
            <label className="block text-neutral-400 mb-1">Role *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white outline-none focus:border-emerald-400"
            >
              <option value="agent">Agent (Order &amp; Fulfillment)</option>
              <option value="support_agent">Support Agent (Tickets &amp; Chat)</option>
              <option value="retailer">Retailer Staff</option>
              <option value="admin">Admin (Full Access)</option>
              <option value="superadmin">Super Admin (Owner / Full Access)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-neutral-400">
            Accounts are created in Supabase Auth and assigned their role in <code className="text-neutral-200">staff_profiles</code>.
          </p>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            <span>{creating ? 'Creating Agent...' : 'Create Agent'}</span>
          </button>
        </div>
      </form>

      {/* Staff Directory Table */}
      <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">
              Staff &amp; Agent Directory ({agents.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={loadAgents}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-neutral-200 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {agents.length === 0 ? (
          <p className="text-neutral-400 py-6 text-center">
            {loading
              ? 'Loading staff accounts...'
              : 'No staff or agent accounts found yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-neutral-400 uppercase">
                  <th className="py-2.5 px-3">Name &amp; Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Created</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {agents.map((agent) => (
                  <tr key={agent.user_id}>
                    <td className="py-3 px-3">
                      <div className="font-bold text-white">{agent.full_name}</div>
                      <div className="font-mono text-[11px] text-neutral-400">{agent.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-cyan-200 font-mono uppercase">
                        <ShieldCheck className="w-3 h-3" />
                        {agent.role}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase ${
                          agent.status === 'active'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {agent.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-neutral-400">
                      {agent.created_at ? new Date(agent.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        disabled={updatingId === agent.user_id}
                        onClick={() => handleToggleStatus(agent)}
                        className="px-3 py-1.5 rounded-lg border border-white/20 text-neutral-200 hover:bg-white/10 font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {agent.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminStaffAgentsPanel;
