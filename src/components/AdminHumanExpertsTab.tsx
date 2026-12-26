import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_AGENT_PERMISSIONS,
  HUMAN_SUPPORT_AVAILABILITIES,
  HUMAN_SUPPORT_DEPARTMENTS,
  HUMAN_SUPPORT_DEPARTMENT_META,
  HUMAN_SUPPORT_PERMISSIONS,
  type BangladeshiRosterTemplate,
  type HumanSupportAgentWithMetrics,
  type HumanSupportAvailability,
  type HumanSupportDepartment,
  type HumanSupportPermission,
} from '../lib/humanSupportTeam';

interface AdminHumanExpertsTabProps {
  agents: HumanSupportAgentWithMetrics[];
  rosterTemplates: readonly BangladeshiRosterTemplate[];
  adminHeaders: () => Record<string, string>;
  onRefreshAll: () => Promise<void>;
}

function getAvailabilityBadgeClass(avail: HumanSupportAvailability): string {
  switch (avail) {
    case 'Available':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'Busy':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600';
  }
}

export const AdminHumanExpertsTab: React.FC<AdminHumanExpertsTabProps> = ({
  agents,
  rosterTemplates,
  adminHeaders,
  onRefreshAll,
}) => {
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [showTemplates, setShowTemplates] = useState<boolean>(true);
  const [templateDeptFilter, setTemplateDeptFilter] = useState<string>('ALL');

  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [roleTitle, setRoleTitle] = useState<string>('Support Specialist');
  const [location, setLocation] = useState<string>('Dhaka');
  const [departments, setDepartments] = useState<HumanSupportDepartment[]>([
    'Starlink Technical Support',
  ]);
  const [availability, setAvailability] = useState<HumanSupportAvailability>('Offline');
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<HumanSupportPermission[]>([
    ...DEFAULT_AGENT_PERMISSIONS,
  ]);

  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingAgentId(null);
    setName('');
    setEmail('');
    setPhone('');
    setRoleTitle('Support Specialist');
    setLocation('Dhaka');
    setDepartments(['Starlink Technical Support']);
    setAvailability('Offline');
    setIsVerified(false);
    setPermissions([...DEFAULT_AGENT_PERMISSIONS]);
  };

  const openAddFromTemplate = (tpl: BangladeshiRosterTemplate) => {
    resetForm();
    setName(tpl.name);
    setRoleTitle(tpl.roleTitle);
    setLocation(tpl.city);
    setDepartments([tpl.department]);
    setAvailability('Offline');
    setIsVerified(false);
    setFormOpen(true);
    setErrorMsg(null);
    setFeedback(
      `Template "${tpl.name}" loaded — enter this employee's real work email and verify them before marking Available.`,
    );
  };

  const openEditAgent = (agent: HumanSupportAgentWithMetrics) => {
    setEditingAgentId(agent.agentId);
    setName(agent.name);
    setEmail(agent.email);
    setPhone(agent.phone || '');
    setRoleTitle(agent.roleTitle);
    setLocation(agent.location);
    setDepartments([...agent.departments]);
    setAvailability(agent.availability);
    setIsVerified(agent.isVerified);
    setPermissions([...agent.permissions]);
    setFormOpen(true);
    setErrorMsg(null);
    setFeedback(null);
  };

  const toggleDepartment = (dept: HumanSupportDepartment) => {
    setDepartments((prev) =>
      prev.includes(dept)
        ? prev.length > 1
          ? prev.filter((d) => d !== dept)
          : prev
        : [...prev, dept],
    );
  };

  const togglePermission = (perm: HumanSupportPermission) => {
    setPermissions((prev) =>
      prev.includes(perm)
        ? prev.length > 1
          ? prev.filter((p) => p !== perm)
          : prev
        : [...prev, perm],
    );
  };

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const endpoint = editingAgentId
        ? `/api/admin/support/agents/${encodeURIComponent(editingAgentId)}`
        : '/api/admin/support/agents';
      const method = editingAgentId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', ...adminHeaders() },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          roleTitle: roleTitle.trim(),
          location: location.trim(),
          departments,
          availability: isVerified ? availability : 'Offline',
          isVerified,
          permissions,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not save human agent profile.');
        return;
      }
      setFeedback(
        editingAgentId
          ? `Updated specialist profile for ${data.agent.name}.`
          : `Added real human specialist ${data.agent.name} (${data.agent.isVerified ? 'Verified' : 'Unverified / Offline'}).`,
      );
      setFormOpen(false);
      resetForm();
      await onRefreshAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error saving human agent.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (
    agentId: string,
    patch: { availability?: HumanSupportAvailability; isVerified?: boolean },
  ) => {
    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/support/agents/${encodeURIComponent(agentId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...adminHeaders() },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not update specialist status.');
        return;
      }
      setFeedback(
        `Updated ${data.agent.name}: ${data.agent.isVerified ? 'Verified' : 'Unverified'} · ${data.agent.availability}.`,
      );
      await onRefreshAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAgent = async (agent: HumanSupportAgentWithMetrics) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Remove ${agent.name} from active human support roster? Any open assigned tickets will safely return to the pending unassigned queue.`,
      )
    ) {
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/support/agents/${encodeURIComponent(agent.agentId)}`,
        {
          method: 'DELETE',
          headers: { ...adminHeaders() },
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not remove specialist.');
        return;
      }
      setFeedback(
        `Removed ${data.removedAgentName}. ${data.unassignedCount || 0} open ticket(s) returned to pending queue.`,
      );
      await onRefreshAll();
    } finally {
      setSaving(false);
    }
  };

  const filteredAgents = useMemo(() => {
    if (departmentFilter === 'ALL') return agents;
    return agents.filter((a) =>
      a.departments.includes(departmentFilter as HumanSupportDepartment),
    );
  }, [agents, departmentFilter]);

  const filteredTemplates = useMemo(() => {
    if (templateDeptFilter === 'ALL') return rosterTemplates;
    return rosterTemplates.filter((t) => t.department === templateDeptFilter);
  }, [rosterTemplates, templateDeptFilter]);

  const teamStats = useMemo(() => {
    const verified = agents.filter((a) => a.isVerified).length;
    const available = agents.filter((a) => a.isVerified && a.availability === 'Available').length;
    const activeLoad = agents.reduce((sum, a) => sum + a.metrics.activeTickets, 0);
    const resolvedTotal = agents.reduce((sum, a) => sum + a.metrics.resolvedTickets, 0);
    return { total: agents.length, verified, available, activeLoad, resolvedTotal };
  }, [agents]);

  return (
    <div className="space-y-5 text-xs">
      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
          <div className="text-slate-400">Active Roster Accounts</div>
          <div className="text-2xl font-mono font-extrabold text-white mt-1">
            {teamStats.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {teamStats.verified} verified employee(s)
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30">
          <div className="text-emerald-300">Verified &amp; Available Now</div>
          <div className="text-2xl font-mono font-extrabold text-emerald-300 mt-1">
            {teamStats.available}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Eligible for auto-routing
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30">
          <div className="text-cyan-300">Assigned Active Load</div>
          <div className="text-2xl font-mono font-extrabold text-cyan-300 mt-1">
            {teamStats.activeLoad}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Open tickets held</div>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/30">
          <div className="text-blue-300">Resolved by Human Team</div>
          <div className="text-2xl font-mono font-extrabold text-blue-300 mt-1">
            {teamStats.resolvedTotal}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Verified ticket history</div>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-slate-800 bg-[#070E1B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span>Real Human Specialist Team ({agents.length})</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Only verified real human employees marked <strong>Available</strong> receive automatic ticket assignments. Unassigned tickets stay in the pending queue with admin alerts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-semibold"
            >
              <option value="ALL">All 7 Departments</option>
              {HUMAN_SUPPORT_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Real Agent</span>
            </button>
            <button
              type="button"
              onClick={onRefreshAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200">
            {errorMsg}
          </div>
        )}
        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200">
            {feedback}
          </div>
        )}

        {/* Add / Edit Real Human Agent Form */}
        {formOpen && (
          <form
            onSubmit={handleSaveAgent}
            className="p-4 rounded-xl bg-slate-900/95 border border-cyan-500/35 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-white flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-cyan-400" />
                <span>
                  {editingAgentId ? 'Edit Human Agent Profile' : 'Onboard Real Human Support Agent'}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Real employee full name"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@devsparksoft.com.bd"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Phone / WhatsApp</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+8801..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">City / Base</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Dhaka"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Role Title</label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Senior Starlink Technical Specialist"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-300 mb-1">Availability</label>
                <select
                  value={isVerified ? availability : 'Offline'}
                  disabled={!isVerified}
                  onChange={(e) => setAvailability(e.target.value as HumanSupportAvailability)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white disabled:opacity-50"
                >
                  {HUMAN_SUPPORT_AVAILABILITIES.map((av) => (
                    <option key={av} value={av}>
                      {av}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={isVerified}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIsVerified(next);
                      if (!next) setAvailability('Offline');
                    }}
                    className="rounded border-slate-600"
                  />
                  <span>Verified Real Employee</span>
                </label>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-300 mb-1.5 font-semibold">
                Specialized Departments ({departments.length} selected)
              </div>
              <div className="flex flex-wrap gap-2">
                {HUMAN_SUPPORT_DEPARTMENTS.map((dept) => {
                  const active = departments.includes(dept);
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => toggleDepartment(dept)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {dept}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-slate-300 mb-1.5 font-semibold">
                Agent Permissions ({permissions.length} enabled)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {HUMAN_SUPPORT_PERMISSIONS.map((perm) => (
                  <label
                    key={perm.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={permissions.includes(perm.id)}
                      onChange={() => togglePermission(perm.id)}
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingAgentId
                  ? 'Save Changes'
                  : 'Create Agent Account'}
              </button>
            </div>
          </form>
        )}

        {/* Active Agents Table */}
        {filteredAgents.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-slate-900/50 border border-dashed border-slate-800 text-slate-400 space-y-2">
            <UserCheck className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="font-semibold text-slate-300">
              No verified human specialist accounts added yet{departmentFilter !== 'ALL' ? ` in ${departmentFilter}` : ''}.
            </p>
            <p className="text-[11px] max-w-lg mx-auto">
              No fake agents are marked online automatically. Add real employees above—or use the 35 Bangladeshi onboarding templates below to prefill profiles with real work emails.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredAgents.map((agent) => (
              <div
                key={agent.agentId}
                className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white text-sm">{agent.name}</span>
                      {agent.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                          <ShieldOff className="w-3 h-3" />
                          Unverified
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getAvailabilityBadgeClass(
                          agent.availability,
                        )}`}
                      >
                        {agent.availability}
                      </span>
                    </div>
                    <div className="text-[11px] text-cyan-300 mt-0.5">{agent.roleTitle}</div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {agent.email} {agent.location ? `· ${agent.location}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditAgent(agent)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      title="Edit profile & permissions"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDeleteAgent(agent)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-red-300 cursor-pointer"
                      title="Remove agent"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {agent.departments.map((dept) => (
                    <span
                      key={dept}
                      className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] text-slate-200 font-medium"
                    >
                      {dept}
                    </span>
                  ))}
                </div>

                {/* Live Performance Metrics */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center">
                  <div>
                    <div className="text-[10px] text-slate-400">Active</div>
                    <div className="font-mono font-bold text-white">{agent.metrics.activeTickets}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-amber-300">Pending Accept</div>
                    <div className="font-mono font-bold text-amber-300">{agent.metrics.awaitingAcceptTickets}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-blue-300">In Progress</div>
                    <div className="font-mono font-bold text-blue-300">{agent.metrics.inProgressTickets}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-emerald-300">Resolved</div>
                    <div className="font-mono font-bold text-emerald-300">{agent.metrics.resolvedTickets}</div>
                  </div>
                </div>

                {/* Quick Status Toggles */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      handleQuickPatch(agent.agentId, { isVerified: !agent.isVerified })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>{agent.isVerified ? 'Mark Unverified' : 'Verify Employee'}</span>
                  </button>
                  <select
                    value={agent.availability}
                    disabled={saving || !agent.isVerified}
                    onChange={(e) =>
                      handleQuickPatch(agent.agentId, {
                        availability: e.target.value as HumanSupportAvailability,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-semibold text-white disabled:opacity-40"
                  >
                    {HUMAN_SUPPORT_AVAILABILITIES.map((av) => (
                      <option key={av} value={av}>
                        {av}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7 Specialized Departments Overview */}
      <div className="rounded-2xl border border-slate-800 bg-[#070E1B] p-4 space-y-3">
        <h3 className="text-sm font-bold text-white">7 Specialized Support Departments</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {HUMAN_SUPPORT_DEPARTMENT_META.map((dept) => {
            const deptAgents = agents.filter((a) => a.departments.includes(dept.name));
            const availNow = deptAgents.filter(
              (a) => a.isVerified && a.availability === 'Available',
            ).length;
            return (
              <div
                key={dept.id}
                className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{dept.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      availNow > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {availNow}/{deptAgents.length} online
                  </span>
                </div>
                <div className="text-[11px] text-cyan-300">{dept.expertLabel}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{dept.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 35 Bangladeshi Roster Onboarding Templates */}
      <div className="rounded-2xl border border-slate-800 bg-[#070E1B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              Bangladeshi Human Roster Templates ({rosterTemplates.length} profiles)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Onboarding templates only — none are active, online, or assigned tickets until you verify a real employee with their real work email.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={templateDeptFilter}
              onChange={(e) => setTemplateDeptFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-[11px] font-semibold"
            >
              <option value="ALL">All Departments ({rosterTemplates.length})</option>
              {HUMAN_SUPPORT_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowTemplates((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold cursor-pointer"
            >
              {showTemplates ? 'Hide Templates' : 'Show Templates'}
            </button>
          </div>
        </div>

        {showTemplates && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto pr-1">
            {filteredTemplates.map((tpl) => {
              const alreadyOnboarded = agents.some(
                (a) => a.name.trim().toLowerCase() === tpl.name.trim().toLowerCase(),
              );
              return (
                <div
                  key={tpl.code}
                  className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100 truncate">{tpl.name}</div>
                    <div className="text-[10px] text-cyan-300 truncate">{tpl.department}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {tpl.roleTitle} · {tpl.city}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyOnboarded}
                    onClick={() => openAddFromTemplate(tpl)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-40 text-cyan-200 text-[10px] font-bold shrink-0 cursor-pointer transition"
                  >
                    {alreadyOnboarded ? 'Onboarded' : 'Use Template'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
