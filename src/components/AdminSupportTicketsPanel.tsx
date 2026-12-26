import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  DSLINK_TICKET_STATUSES,
  type DSLinkSupportTicketRecord,
  type DSLinkSupportTicketStatus,
} from '../lib/supportTicketTypes';
import {
  HUMAN_SUPPORT_DEPARTMENTS,
  type BangladeshiRosterTemplate,
  type HumanSupportAgentWithMetrics,
  type SupportTeamNotificationRecord,
} from '../lib/humanSupportTeam';
import { AdminHumanExpertsTab } from './AdminHumanExpertsTab';

interface AdminSupportTicketsPanelProps {
  adminHeaders: () => Record<string, string>;
}

function getStatusBadgeClass(status: DSLinkSupportTicketStatus): string {
  switch (status) {
    case 'AI Resolved':
    case 'Resolved':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'Agent Assigned':
    case 'WhatsApp Handoff Initiated':
      return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40';
    case 'In Progress':
    case 'Human Support In Progress':
      return 'bg-blue-500/20 text-blue-300 border-blue-400/40';
    case 'Waiting for Customer':
      return 'bg-purple-500/20 text-purple-300 border-purple-400/40';
    case 'Investigating':
    case 'AI Investigating':
      return 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40';
    case 'Closed':
      return 'bg-slate-700/40 text-slate-300 border-slate-600';
    case 'Waiting for Support Agent':
    case 'Awaiting Human Support':
    default:
      return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
  }
}

export const AdminSupportTicketsPanel: React.FC<AdminSupportTicketsPanelProps> = ({
  adminHeaders,
}) => {
  const [activeTab, setActiveTab] = useState<'tickets' | 'team' | 'notifications'>('tickets');
  const [agents, setAgents] = useState<HumanSupportAgentWithMetrics[]>([]);
  const [rosterTemplates, setRosterTemplates] = useState<readonly BangladeshiRosterTemplate[]>([]);
  const [notifications, setNotifications] = useState<SupportTeamNotificationRecord[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const [tickets, setTickets] = useState<DSLinkSupportTicketRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('ticket') || '';
    }
    return '';
  });
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Edit controls for selected ticket
  const [agentInput, setAgentInput] = useState<string>('');
  const [reassignAgentId, setReassignAgentId] = useState<string>('');
  const [reassignDept, setReassignDept] = useState<string>('Starlink Technical Support');
  const [statusInput, setStatusInput] = useState<DSLinkSupportTicketStatus>('Waiting for Support Agent');
  const [internalNoteInput, setInternalNoteInput] = useState<string>('');
  const [staffNameInput, setStaffNameInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem('dslink_staff_display_name') || '';
    }
    return '';
  });
  const [staffReplyInput, setStaffReplyInput] = useState<string>('');
  const [sendingReply, setSendingReply] = useState<boolean>(false);
  const [suggestingReply, setSuggestingReply] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const handleSuggestReply = async (ticketId: string) => {
    setSuggestingReply(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticketId)}/suggest-reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...adminHeaders() },
        },
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data.suggestion) {
        setStaffReplyInput(data.suggestion);
        setStatusFeedback('AI draft inserted — review before sending.');
      } else {
        setErrorMsg(data?.error || 'Could not generate suggested reply.');
      }
    } finally {
      setSuggestingReply(false);
    }
  };

  const handleReturnToAi = async (ticketId: string) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticketId)}/return-to-ai`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...adminHeaders() },
          body: JSON.stringify({ staffName: staffNameInput.trim() || 'Admin' }),
        },
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setStatusFeedback(`Control of ${ticketId} returned to DSLink AI Support.`);
        await loadTickets();
      } else {
        setErrorMsg(data?.error || 'Failed to return ticket to AI.');
      }
    } finally {
      setSaving(false);
    }
  };

  const loadTeamAndNotifications = async () => {
    try {
      const res = await fetch('/api/admin/support/agents', {
        headers: { ...adminHeaders(), Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setAgents(Array.isArray(data.agents) ? data.agents : []);
        setRosterTemplates(Array.isArray(data.rosterTemplates) ? data.rosterTemplates : []);
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setUnreadNotifications(Number(data.unreadNotificationsCount || 0));
      }
    } catch {
      // Keep current team state if background fetch fails
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      const res = await fetch('/api/admin/support/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminHeaders() },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        await loadTeamAndNotifications();
      }
    } catch {
      // ignore
    }
  };

  const handleAcceptTicket = async (ticket: DSLinkSupportTicketRecord) => {
    setSaving(true);
    setErrorMsg(null);
    setStatusFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticket.ticketId)}/accept`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...adminHeaders() },
          body: JSON.stringify({
            agentId: ticket.assignedAgentId || undefined,
            staffName: staffNameInput.trim() || undefined,
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not accept ticket.');
        return;
      }
      setStatusFeedback(`Accepted ticket ${ticket.ticketId}. Status is now In Progress.`);
      await Promise.all([loadTickets(), loadTeamAndNotifications()]);
    } finally {
      setSaving(false);
    }
  };

  const handleReassignTicket = async (ticketId: string) => {
    setSaving(true);
    setErrorMsg(null);
    setStatusFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticketId)}/reassign`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...adminHeaders() },
          body: JSON.stringify({
            department: reassignDept,
            agentId: reassignAgentId || 'UNASSIGNED',
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not reassign ticket.');
        return;
      }
      setStatusFeedback(
        `Ticket ${ticketId} routed to ${data.ticket.assignedDepartment} (${data.ticket.assignedAgent}).`,
      );
      await Promise.all([loadTickets(), loadTeamAndNotifications()]);
    } finally {
      setSaving(false);
    }
  };

  const loadTickets = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/support/tickets?${params.toString()}`, {
        headers: {
          ...adminHeaders(),
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not load support tickets.');
      } else {
        const list: DSLinkSupportTicketRecord[] = Array.isArray(data.tickets)
          ? data.tickets
          : [];
        setTickets(list);
        if (list.length > 0) {
          const currentExists = list.some((t) => t.ticketId === selectedTicketId);
          const nextSelected = currentExists ? selectedTicketId! : list[0].ticketId;
          setSelectedTicketId(nextSelected);
          const activeObj = list.find((t) => t.ticketId === nextSelected);
          if (activeObj) {
            setAgentInput(activeObj.assignedAgent || 'Unassigned');
            setStatusInput(activeObj.status);
          }
        } else {
          setSelectedTicketId(null);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to connect to Support Ticket API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
    loadTeamAndNotifications();
  }, [statusFilter]);

  const filteredTickets = useMemo(() => {
    if (departmentFilter === 'ALL') return tickets;
    return tickets.filter((t) => (t.assignedDepartment || '') === departmentFilter);
  }, [tickets, departmentFilter]);

  const selectedTicket = useMemo(
    () => filteredTickets.find((t) => t.ticketId === selectedTicketId) || null,
    [filteredTickets, selectedTicketId],
  );

  useEffect(() => {
    if (selectedTicket) {
      setAgentInput(selectedTicket.assignedAgent || '');
      setReassignAgentId(selectedTicket.assignedAgentId || 'UNASSIGNED');
      setReassignDept(selectedTicket.assignedDepartment || 'Starlink Technical Support');
      setStatusInput(selectedTicket.status);
    }
  }, [selectedTicket?.ticketId]);

  const handleUpdateTicket = async (
    ticketId: string,
    payload: {
      status?: DSLinkSupportTicketStatus;
      assignedAgent?: string;
      internalNote?: string;
    },
  ) => {
    setSaving(true);
    setStatusFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticketId)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
          },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not update support ticket.');
      } else {
        setStatusFeedback(
          `Ticket ${data.ticket.ticketId} updated (Status: ${data.ticket.status}, Agent: ${data.ticket.assignedAgent}).`,
        );
        if (payload.internalNote) {
          setInternalNoteInput('');
        }
        await loadTickets();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while updating ticket.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendStaffReply = async (ticketId: string) => {
    const cleanName = staffNameInput.trim();
    const cleanReply = staffReplyInput.trim();
    if (!cleanName) {
      setErrorMsg('Please enter your Staff Name before replying to the customer.');
      return;
    }
    if (!cleanReply) {
      setErrorMsg('Please write a reply message.');
      return;
    }

    setSendingReply(true);
    setStatusFeedback(null);
    setErrorMsg(null);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('dslink_staff_display_name', cleanName);
      }
      const res = await fetch(
        `/api/admin/support/tickets/${encodeURIComponent(ticketId)}/reply`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
          },
          body: JSON.stringify({
            staffName: cleanName,
            message: cleanReply,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not send staff reply.');
      } else {
        setStaffReplyInput('');
        setStatusFeedback(
          `Reply sent to customer as "${data.displaySenderName || `${cleanName} from DSLink Support`}". Automated replies remain paused.`,
        );
        await loadTickets();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while sending staff reply.');
    } finally {
      setSendingReply(false);
    }
  };

  // Summary metrics
  const metrics = useMemo(() => {
    const awaitingCount = tickets.filter(
      (t) =>
        t.status === 'Waiting for Support Agent' ||
        t.status === 'Awaiting Human Support' ||
        t.status === 'WhatsApp Handoff Initiated',
    ).length;
    const inProgressCount = tickets.filter(
      (t) =>
        t.status === 'Investigating' ||
        t.status === 'Agent Assigned' ||
        t.status === 'In Progress' ||
        t.status === 'Waiting for Customer' ||
        t.status === 'Human Support In Progress' ||
        t.status === 'AI Investigating',
    ).length;
    const resolvedCount = tickets.filter(
      (t) => t.status === 'Resolved' || t.status === 'AI Resolved' || t.status === 'Closed',
    ).length;
    const unassignedCount = tickets.filter(
      (t) =>
        (!t.assignedAgentId || t.assignedAgent === 'Unassigned') &&
        t.status !== 'Resolved' &&
        t.status !== 'Closed' &&
        t.status !== 'AI Resolved',
    ).length;
    return {
      total: tickets.length,
      awaitingCount,
      inProgressCount,
      resolvedCount,
      unassignedCount,
    };
  }, [tickets]);

  return (
    <div className="space-y-6 text-xs">
      {/* Top Banner & Metrics */}
      <div className="rounded-2xl border border-cyan-500/30 bg-[#070E1B] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px] font-mono uppercase tracking-wider">
              <Ticket className="w-3.5 h-3.5" />
              <span>SPECIALIZED HUMAN SUPPORT TEAMS &amp; TICKET ROUTING</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white mt-1.5">
              DEVSPARK LINK — Support Tickets &amp; Verified Human Experts
            </h2>
            <p className="text-slate-400 mt-0.5">
              DSLink AI Support handles customers first and routes unresolved issues sequentially (starting at DS-13779) to 7 specialized human departments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadTickets();
                loadTeamAndNotifications();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              activeTab === 'tickets'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Support Tickets ({metrics.total})</span>
            {metrics.unassignedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-mono">
                {metrics.unassignedCount} pending
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('team');
              loadTeamAndNotifications();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              activeTab === 'team'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Human Experts ({agents.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('notifications');
              loadTeamAndNotifications();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              activeTab === 'notifications'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Team Alerts</span>
            {unreadNotifications > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-mono">
                {unreadNotifications}
              </span>
            )}
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-slate-400">Total Escalated Tickets</div>
            <div className="text-2xl font-mono font-extrabold text-white mt-1">
              {metrics.total}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30">
            <div className="text-amber-300">Waiting for Support Agent</div>
            <div className="text-2xl font-mono font-extrabold text-amber-300 mt-1">
              {metrics.awaitingCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/30">
            <div className="text-blue-300">Assigned / In Progress</div>
            <div className="text-2xl font-mono font-extrabold text-blue-300 mt-1">
              {metrics.inProgressCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30">
            <div className="text-emerald-300">Resolved / Closed</div>
            <div className="text-2xl font-mono font-extrabold text-emerald-300 mt-1">
              {metrics.resolvedCount}
            </div>
          </div>
        </div>

        {/* Search by Ticket ID & Status Filter Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadTickets();
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Ticket ID (e.g. DSL-SUP-20261202-0001), Customer Name, Order ID, or Issue..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-semibold"
          >
            <option value="ALL">All Departments (7)</option>
            {HUMAN_SUPPORT_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-semibold"
          >
            <option value="ALL">All Statuses ({DSLINK_TICKET_STATUSES.length})</option>
            {DSLINK_TICKET_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
          >
            Search
          </button>
        </form>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200">
            {errorMsg}
          </div>
        )}
        {statusFeedback && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-200">
            {statusFeedback}
          </div>
        )}
      </div>

      {activeTab === 'team' ? (
        <AdminHumanExpertsTab
          agents={agents}
          rosterTemplates={rosterTemplates}
          adminHeaders={adminHeaders}
          onRefreshAll={async () => {
            await Promise.all([loadTickets(), loadTeamAndNotifications()]);
          }}
        />
      ) : activeTab === 'notifications' ? (
        <div className="rounded-2xl border border-slate-800 bg-[#070E1B] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Team &amp; Unassigned Queue Alerts</h3>
              <p className="text-[11px] text-slate-400">
                Real notifications generated whenever a ticket is routed to a specialist or held in the pending unassigned queue.
              </p>
            </div>
            {unreadNotifications > 0 && (
              <button
                type="button"
                onClick={handleMarkNotificationsRead}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer"
              >
                Mark all read ({unreadNotifications})
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-500">No notifications yet.</div>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border flex flex-wrap items-start justify-between gap-2 ${
                    n.type === 'unassigned_queue_alert'
                      ? 'bg-amber-950/25 border-amber-500/35'
                      : n.read
                      ? 'bg-slate-900/60 border-slate-800'
                      : 'bg-cyan-950/25 border-cyan-500/35'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-white">{n.title}</div>
                    <div className="text-[11px] text-slate-300">{n.message}</div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {n.department} · {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(n.ticketId);
                      setActiveTab('tickets');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-[11px] cursor-pointer"
                  >
                    Open {n.ticketId}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      /* Main Split View: Ticket List (Left) + Ticket Detail Inspector (Right) */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Escalated Tickets List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#070E1B] p-4 space-y-3 max-h-[780px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="font-bold text-white text-sm">
              Escalated Support Tickets ({filteredTickets.length})
            </h3>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Ticket className="w-8 h-8 text-slate-600 mx-auto" />
              <p>No support tickets match the current search/filter.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTickets.map((t) => {
                const isSelected = t.ticketId === selectedTicketId;
                return (
                  <button
                    key={t.ticketId}
                    type="button"
                    onClick={() => setSelectedTicketId(t.ticketId)}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-cyan-950/40 border-cyan-400/60 shadow-lg'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-cyan-300 text-xs">
                        {t.ticketId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getStatusBadgeClass(
                          t.status,
                        )}`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <div className="font-bold text-white line-clamp-1">
                      {t.issueCategory} — {t.productOrService}
                    </div>
                    <p className="text-slate-300 line-clamp-2 leading-snug">
                      {t.issueSummary}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400 border-t border-slate-800/80">
                      <span>
                        Customer: <strong className="text-slate-200">{t.customerName}</strong>
                      </span>
                      <span>
                        Agent: <strong className="text-cyan-300">{t.assignedAgent}</strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Ticket Detail, AI Summary, Conversation History, Assignment & Notes */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#070E1B] p-5 space-y-5">
          {!selectedTicket ? (
            <div className="py-20 text-center text-slate-400">
              Select a support ticket on the left to inspect its AI summary, conversation history, and management controls.
            </div>
          ) : (
            <>
              {/* Ticket Header & Quick Resolve Action */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-base text-white">
                      {selectedTicket.ticketId}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${getStatusBadgeClass(
                        selectedTicket.status,
                      )}`}
                    >
                      {selectedTicket.status}
                    </span>
                    {selectedTicket.priority && (
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                          selectedTicket.priority === 'Critical'
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            : selectedTicket.priority === 'High'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                            : selectedTicket.priority === 'Low'
                            ? 'bg-slate-700/40 text-slate-300 border-slate-600'
                            : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
                        }`}
                      >
                        {selectedTicket.priority} Priority
                      </span>
                    )}
                  </div>
                  {selectedTicket.aiInvestigation && (
                    <p className="text-[11px] text-cyan-200/80 mt-1">
                      {selectedTicket.aiInvestigation}
                    </p>
                  )}
                  {(selectedTicket.assignedDepartment || selectedTicket.recommendedSolution) && (
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-300">
                      {selectedTicket.assignedDepartment && (
                        <div>
                          <strong className="text-slate-200">Department:</strong>{' '}
                          {selectedTicket.assignedDepartment}
                        </div>
                      )}
                      {selectedTicket.recommendedSolution && (
                        <div>
                          <strong className="text-emerald-300">Recommended Solution:</strong>{' '}
                          {selectedTicket.recommendedSolution}
                        </div>
                      )}
                    </div>
                  )}
                  <p className="text-slate-400 mt-1">
                    Created: {new Date(selectedTicket.createdAt).toLocaleString()} • Last Updated:{' '}
                    {new Date(selectedTicket.updatedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedTicket.humanAgentAccepted &&
                    selectedTicket.status !== 'Resolved' &&
                    selectedTicket.status !== 'Closed' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleAcceptTicket(selectedTicket)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold cursor-pointer transition"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Accept Ticket</span>
                      </button>
                    )}
                  {selectedTicket.status !== 'Resolved' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleUpdateTicket(selectedTicket.ticketId, {
                          status: 'Resolved',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Mark as Resolved</span>
                    </button>
                  )}
                  <a
                    href={selectedTicket.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-bold"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>WhatsApp Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Customer, Order & Product Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="text-[11px] text-slate-400">Customer &amp; Account</div>
                  <div className="font-bold text-white">{selectedTicket.customerName}</div>
                  <div className="text-[11px] font-mono text-slate-400">
                    ID: {selectedTicket.authenticatedCustomerId}
                  </div>
                  {selectedTicket.customerPhone && (
                    <div className="text-[11px] text-cyan-300">
                      Phone: {selectedTicket.customerPhone}
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="text-[11px] text-slate-400">Order / Kit Reference</div>
                  <div className="font-mono font-bold text-white">
                    {selectedTicket.orderId || 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {selectedTicket.productOrService}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                  <div className="text-[11px] text-slate-400">Issue Category &amp; Ref</div>
                  <div className="font-bold text-cyan-300">
                    {selectedTicket.issueCategory}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    Conv: {selectedTicket.conversationReference}
                  </div>
                </div>
              </div>

              {/* AI-Generated Issue Summary & Troubleshooting Performed */}
              <div className="p-4 rounded-xl bg-slate-900/95 border border-cyan-500/30 space-y-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                    AI-Generated Issue Summary
                  </div>
                  <p className="text-white text-sm leading-relaxed">
                    {selectedTicket.issueSummary}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">
                    Troubleshooting Performed by AI Agent
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {selectedTicket.troubleshootingPerformed}
                  </p>
                </div>

                {selectedTicket.relevantErrorMessages &&
                  selectedTicket.relevantErrorMessages !== 'None reported' && (
                    <div className="pt-2 border-t border-slate-800">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Relevant Error Messages</span>
                      </div>
                      <p className="font-mono text-amber-200">
                        {selectedTicket.relevantErrorMessages}
                      </p>
                    </div>
                  )}
              </div>

              {/* Live Staff Reply to Customer Chat */}
              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-white flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    <span>Reply Directly to Customer Chat</span>
                  </h4>
                  <span className="text-[11px] text-emerald-300 font-medium">
                    {selectedTicket.staffTakeoverActive || selectedTicket.aiPaused
                      ? 'Automated replies paused'
                      : 'Sending a reply pauses automated replies'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">
                      Staff Member Name (shown to customer)
                    </label>
                    <input
                      type="text"
                      value={staffNameInput}
                      onChange={(e) => setStaffNameInput(e.target.value)}
                      placeholder="e.g. Tanvir Hasan"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="text-[11px] text-slate-400 pb-2">
                      Customer sees:{' '}
                      <strong className="text-emerald-300">
                        {staffNameInput.trim() || 'Your Name'} from DSLink Support
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={staffReplyInput}
                    onChange={(e) => setStaffReplyInput(e.target.value)}
                    placeholder="Write your reply to the customer in Bangla or English..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={suggestingReply}
                        onClick={() => handleSuggestReply(selectedTicket.ticketId)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/35 text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{suggestingReply ? 'Drafting...' : 'AI Suggest Reply'}</span>
                      </button>
                      {selectedTicket.staffTakeoverActive && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleReturnToAi(selectedTicket.ticketId)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Return to AI</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={sendingReply || !staffNameInput.trim() || !staffReplyInput.trim()}
                      onClick={() => handleSendStaffReply(selectedTicket.ticketId)}
                      className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {sendingReply
                          ? 'Sending...'
                          : `Send Reply as ${staffNameInput.trim() || 'Staff'}`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Specialized Department Routing & Ticket Reassignment */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-cyan-400" />
                  <span>Reassign Department / Verified Human Expert &amp; Status</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Specialized Department
                    </label>
                    <select
                      value={reassignDept}
                      onChange={(e) => setReassignDept(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-semibold"
                    >
                      {HUMAN_SUPPORT_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Verified Human Specialist
                    </label>
                    <select
                      value={reassignAgentId}
                      onChange={(e) => setReassignAgentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-semibold"
                    >
                      <option value="UNASSIGNED">Unassigned (Pending Queue)</option>
                      {agents
                        .filter((a) => a.isVerified)
                        .map((a) => (
                          <option key={a.agentId} value={a.agentId}>
                            {a.name} ({a.availability})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleReassignTicket(selectedTicket.ticketId)}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer transition"
                    >
                      {saving ? 'Routing...' : 'Route / Reassign Ticket'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Ticket Status
                    </label>
                    <select
                      value={statusInput}
                      onChange={(e) =>
                        setStatusInput(e.target.value as DSLinkSupportTicketStatus)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-semibold"
                    >
                      {DSLINK_TICKET_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Display Assignee Label
                    </label>
                    <input
                      type="text"
                      value={agentInput}
                      onChange={(e) => setAgentInput(e.target.value)}
                      placeholder="Unassigned"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        handleUpdateTicket(selectedTicket.ticketId, {
                          status: statusInput,
                          assignedAgent: agentInput.trim() || 'Unassigned',
                        })
                      }
                      className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold cursor-pointer transition"
                    >
                      {saving ? 'Saving...' : 'Save Status'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Internal Support Notes */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>
                    Internal Agent Notes ({selectedTicket.internalNotes?.length || 0})
                  </span>
                </h4>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={internalNoteInput}
                    onChange={(e) => setInternalNoteInput(e.target.value)}
                    placeholder="Add an internal support note (never exposed publicly)..."
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                  <button
                    type="button"
                    disabled={saving || !internalNoteInput.trim()}
                    onClick={() =>
                      handleUpdateTicket(selectedTicket.ticketId, {
                        internalNote: internalNoteInput.trim(),
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Add Note</span>
                  </button>
                </div>

                {Array.isArray(selectedTicket.internalNotes) &&
                  selectedTicket.internalNotes.length > 0 && (
                    <div className="space-y-2 pt-1 max-h-40 overflow-y-auto">
                      {selectedTicket.internalNotes.map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span className="font-bold text-cyan-300">{n.author}</span>
                            <span>{new Date(n.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-200">{n.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              {/* Conversation History & Handoff Audit Trail */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
                <h4 className="font-bold text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  <span>
                    Customer &amp; AI Conversation History (
                    {selectedTicket.conversationHistory?.length || 0} turns)
                  </span>
                </h4>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {Array.isArray(selectedTicket.conversationHistory) &&
                  selectedTicket.conversationHistory.length > 0 ? (
                    selectedTicket.conversationHistory.map((turn, idx) => {
                      const role = turn.sender || turn.role || 'assistant';
                      const isUser = role === 'user';
                      const isSystem = role === 'system';
                      const isStaff = role === 'staff';
                      const label = isUser
                        ? turn.senderName || selectedTicket.customerName || 'Customer'
                        : isSystem
                        ? `System • ${turn.staffName || turn.senderName || 'Support Expert Joined'}`
                        : isStaff
                        ? `${turn.staffName || turn.senderName || 'Support Staff'} (Human Specialist)`
                        : turn.senderName || 'DSLink Customer Support';
                      return (
                        <div
                          key={turn.id || idx}
                          className={`p-2.5 rounded-lg border ${
                            isUser
                              ? 'bg-cyan-950/30 border-cyan-500/30 text-cyan-100'
                              : isSystem
                              ? 'bg-emerald-950/45 border-emerald-400/40 text-emerald-200'
                              : isStaff
                              ? 'bg-emerald-950/30 border-emerald-500/35 text-emerald-100'
                              : 'bg-slate-950 border-slate-800 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span
                              className={`font-bold ${
                                isStaff ? 'text-emerald-300' : 'uppercase'
                              }`}
                            >
                              {label}
                            </span>
                            <span>{turn.timestamp}</span>
                          </div>
                          <p className="whitespace-pre-line leading-relaxed break-words">
                            {turn.text}
                          </p>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-slate-500">No prior conversation turns recorded.</p>
                  )}
                </div>

                {Array.isArray(selectedTicket.handoffEvents) &&
                  selectedTicket.handoffEvents.length > 0 && (
                    <div className="pt-2 border-t border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-400">
                        Handoff Event Log:
                      </div>
                      {selectedTicket.handoffEvents.map((ev, i) => (
                        <div
                          key={i}
                          className="text-[11px] text-slate-300 flex items-center justify-between gap-2 bg-slate-950 px-2.5 py-1.5 rounded border border-slate-800"
                        >
                          <span>
                            [{ev.channel.toUpperCase()}] {ev.note}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 shrink-0">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
