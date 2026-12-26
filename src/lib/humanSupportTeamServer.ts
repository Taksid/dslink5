import crypto from 'crypto';
import {
  DEFAULT_AGENT_PERMISSIONS,
  HUMAN_SUPPORT_AVAILABILITIES,
  HUMAN_SUPPORT_DEPARTMENTS,
  HUMAN_SUPPORT_PERMISSIONS,
  normalizeDepartmentName,
  type HumanSupportAgentRecord,
  type HumanSupportAgentWithMetrics,
  type HumanSupportAvailability,
  type HumanSupportDepartment,
  type HumanSupportPermission,
  type SupportTeamNotificationRecord,
} from './humanSupportTeam';
import type { DSLinkSupportTicketRecord } from './supportTicketTypes';

export interface HumanSupportTeamSnapshot {
  agents: HumanSupportAgentRecord[];
  notifications: SupportTeamNotificationRecord[];
}

const MAX_NOTIFICATIONS = 250;
const VALID_PERMS = new Set<string>(HUMAN_SUPPORT_PERMISSIONS.map((p) => p.id));

function isOpenTicket(t: DSLinkSupportTicketRecord): boolean {
  return t.status !== 'Resolved' && t.status !== 'Closed' && t.status !== 'AI Resolved';
}

function normalizeAvailability(raw?: string): HumanSupportAvailability {
  if ((HUMAN_SUPPORT_AVAILABILITIES as readonly string[]).includes(String(raw || ''))) {
    return raw as HumanSupportAvailability;
  }
  return 'Offline';
}

function normalizeDepartments(raw: unknown): HumanSupportDepartment[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<HumanSupportDepartment>();
  for (const item of raw) {
    const str = String(item || '').trim();
    if ((HUMAN_SUPPORT_DEPARTMENTS as readonly string[]).includes(str)) {
      unique.add(str as HumanSupportDepartment);
    }
  }
  return Array.from(unique);
}

function normalizePermissions(raw: unknown): HumanSupportPermission[] {
  if (!Array.isArray(raw)) return [...DEFAULT_AGENT_PERMISSIONS];
  const unique = new Set<HumanSupportPermission>();
  for (const item of raw) {
    const str = String(item || '').trim();
    if (VALID_PERMS.has(str)) unique.add(str as HumanSupportPermission);
  }
  return unique.size > 0 ? Array.from(unique) : [...DEFAULT_AGENT_PERMISSIONS];
}

export class HumanSupportTeamManager {
  // Starts EMPTY intentionally — zero fake online/verified accounts are ever seeded.
  private agents: HumanSupportAgentRecord[] = [];
  private notifications: SupportTeamNotificationRecord[] = [];

  exportSnapshot(): HumanSupportTeamSnapshot {
    return {
      agents: this.agents.map((a) => ({
        ...a,
        departments: [...a.departments],
        permissions: [...a.permissions],
      })),
      notifications: this.notifications.slice(0, MAX_NOTIFICATIONS).map((n) => ({ ...n })),
    };
  }

  hydrateSnapshot(snapshot?: Partial<HumanSupportTeamSnapshot> | null): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    if (Array.isArray(snapshot.agents)) {
      this.agents = snapshot.agents
        .filter((a) => a && typeof a.agentId === 'string' && typeof a.name === 'string' && a.email)
        .map((a) => ({
          ...a,
          departments: normalizeDepartments(a.departments),
          availability: normalizeAvailability(a.availability),
          isVerified: Boolean(a.isVerified),
          permissions: normalizePermissions(a.permissions),
        }));
    }
    if (Array.isArray(snapshot.notifications)) {
      this.notifications = snapshot.notifications
        .filter((n) => n && typeof n.id === 'string' && typeof n.ticketId === 'string')
        .slice(0, MAX_NOTIFICATIONS);
    }
  }

  clearAllForTests(): void {
    this.agents = [];
    this.notifications = [];
  }

  getAgentById(agentId?: string | null): HumanSupportAgentRecord | undefined {
    if (!agentId) return undefined;
    const clean = String(agentId).trim();
    return this.agents.find((a) => a.agentId === clean);
  }

  listAgentsRaw(): HumanSupportAgentRecord[] {
    return this.agents.slice();
  }

  listAgentsWithMetrics(tickets: DSLinkSupportTicketRecord[]): HumanSupportAgentWithMetrics[] {
    return this.agents.map((agent) => {
      const assigned = (tickets || []).filter(
        (t) =>
          t.assignedAgentId === agent.agentId ||
          (!t.assignedAgentId &&
            t.assignedAgentName &&
            t.assignedAgentName.trim().toLowerCase() === agent.name.trim().toLowerCase()),
      );
      const open = assigned.filter(isOpenTicket);
      const awaitingAccept = open.filter(
        (t) => t.status === 'Agent Assigned' && !t.humanAgentAccepted,
      );
      const inProgress = open.filter(
        (t) => t.status === 'In Progress' || t.status === 'Waiting for Customer' || Boolean(t.humanAgentAccepted),
      );
      const resolved = assigned.filter(
        (t) => t.status === 'Resolved' || t.status === 'Closed',
      );
      return {
        ...agent,
        departments: [...agent.departments],
        permissions: [...agent.permissions],
        metrics: {
          activeTickets: open.length,
          awaitingAcceptTickets: awaitingAccept.length,
          inProgressTickets: inProgress.length,
          resolvedTickets: resolved.length,
          totalAssignedTickets: assigned.length,
        },
      };
    });
  }

  createAgent(
    input: {
      name: string;
      email: string;
      phone?: string;
      whatsappDigits?: string;
      roleTitle?: string;
      location?: string;
      departments: unknown;
      availability?: string;
      isVerified?: boolean;
      permissions?: unknown;
    },
    adminActor: string,
  ): { ok: true; agent: HumanSupportAgentRecord } | { ok: false; error: string } {
    const name = String(input.name || '').trim().slice(0, 80);
    const email = String(input.email || '').trim().toLowerCase().slice(0, 120);
    if (!name) return { ok: false, error: 'Agent full name is required.' };
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'A valid real work email is required for every human agent.' };
    }
    if (this.agents.some((a) => a.email.toLowerCase() === email)) {
      return { ok: false, error: `An agent account with email ${email} already exists.` };
    }
    const departments = normalizeDepartments(input.departments);
    if (departments.length === 0) {
      return { ok: false, error: 'Assign at least one specialized department.' };
    }

    const nowIso = new Date().toISOString();
    const isVerified = Boolean(input.isVerified);
    // Security & truthfulness guard: unverified agents can NEVER be set Available.
    const requestedAvail = normalizeAvailability(input.availability);
    const availability: HumanSupportAvailability = isVerified ? requestedAvail : 'Offline';

    const agent: HumanSupportAgentRecord = {
      agentId: `AGT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name,
      email,
      ...(input.phone ? { phone: String(input.phone).trim().slice(0, 32) } : {}),
      ...(input.whatsappDigits
        ? { whatsappDigits: String(input.whatsappDigits).replace(/\D/g, '').slice(0, 20) }
        : {}),
      roleTitle: String(input.roleTitle || 'Support Specialist').trim().slice(0, 80),
      location: String(input.location || 'Bangladesh').trim().slice(0, 60),
      departments,
      availability,
      isVerified,
      permissions: normalizePermissions(input.permissions),
      ...(isVerified ? { verifiedAt: nowIso, verifiedBy: adminActor } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.agents.unshift(agent);
    return { ok: true, agent };
  }

  updateAgent(
    agentId: string,
    patch: Partial<{
      name: string;
      email: string;
      phone: string;
      whatsappDigits: string;
      roleTitle: string;
      location: string;
      departments: unknown;
      availability: string;
      isVerified: boolean;
      permissions: unknown;
    }>,
    adminActor: string,
  ): { ok: true; agent: HumanSupportAgentRecord } | { ok: false; error: string } {
    const agent = this.getAgentById(agentId);
    if (!agent) return { ok: false, error: 'Human agent profile not found.' };

    if (typeof patch.name === 'string' && patch.name.trim()) {
      agent.name = patch.name.trim().slice(0, 80);
    }
    if (typeof patch.email === 'string' && patch.email.trim()) {
      const nextEmail = patch.email.trim().toLowerCase().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return { ok: false, error: 'Please provide a valid work email address.' };
      }
      if (this.agents.some((a) => a.agentId !== agent.agentId && a.email.toLowerCase() === nextEmail)) {
        return { ok: false, error: `Email ${nextEmail} is already used by another agent.` };
      }
      agent.email = nextEmail;
    }
    if (typeof patch.phone === 'string') {
      agent.phone = patch.phone.trim().slice(0, 32) || undefined;
    }
    if (typeof patch.whatsappDigits === 'string') {
      agent.whatsappDigits = patch.whatsappDigits.replace(/\D/g, '').slice(0, 20) || undefined;
    }
    if (typeof patch.roleTitle === 'string' && patch.roleTitle.trim()) {
      agent.roleTitle = patch.roleTitle.trim().slice(0, 80);
    }
    if (typeof patch.location === 'string' && patch.location.trim()) {
      agent.location = patch.location.trim().slice(0, 60);
    }
    if (patch.departments !== undefined) {
      const nextDepts = normalizeDepartments(patch.departments);
      if (nextDepts.length === 0) {
        return { ok: false, error: 'Agent must remain assigned to at least one department.' };
      }
      agent.departments = nextDepts;
    }
    if (patch.permissions !== undefined) {
      agent.permissions = normalizePermissions(patch.permissions);
    }
    if (typeof patch.isVerified === 'boolean') {
      agent.isVerified = patch.isVerified;
      if (patch.isVerified && !agent.verifiedAt) {
        agent.verifiedAt = new Date().toISOString();
        agent.verifiedBy = adminActor;
      }
      if (!patch.isVerified) {
        agent.availability = 'Offline';
      }
    }
    if (patch.availability !== undefined) {
      const nextAvail = normalizeAvailability(patch.availability);
      if (nextAvail === 'Available' && !agent.isVerified) {
        return {
          ok: false,
          error: 'Verify this human employee before marking them Available for customer routing.',
        };
      }
      agent.availability = nextAvail;
    }

    agent.updatedAt = new Date().toISOString();
    return { ok: true, agent };
  }

  deleteAgent(
    agentId: string,
    tickets: DSLinkSupportTicketRecord[],
  ): { ok: true; unassignedCount: number; removedAgentName: string } | { ok: false; error: string } {
    const idx = this.agents.findIndex((a) => a.agentId === agentId);
    if (idx === -1) return { ok: false, error: 'Human agent profile not found.' };

    const [removed] = this.agents.splice(idx, 1);
    let unassignedCount = 0;
    const nowIso = new Date().toISOString();
    for (const t of tickets || []) {
      if (t.assignedAgentId === removed.agentId && isOpenTicket(t)) {
        t.assignedAgentId = undefined;
        t.assignedAgent = 'Unassigned';
        t.assignedAgentName = undefined;
        t.assignedAgentRoleTitle = undefined;
        t.humanAgentAccepted = false;
        t.status = 'Waiting for Support Agent';
        t.updatedAt = nowIso;
        t.handoffEvents.push({
          timestamp: nowIso,
          channel: 'admin_dashboard',
          actor: 'system',
          note: `Returned to pending unassigned queue after ${removed.name} was removed from the active roster.`,
        });
        this.pushNotification({
          type: 'unassigned_queue_alert',
          ticketId: t.ticketId,
          department: t.assignedDepartment || 'Starlink Technical Support',
          title: `Ticket ${t.ticketId} returned to pending queue`,
          message: `${removed.name} was removed. Ticket is waiting for an available specialist.`,
        });
        unassignedCount += 1;
      }
    }

    return { ok: true, unassignedCount, removedAgentName: removed.name };
  }

  /**
   * Finds ONLY a verified, Available real human agent in the matching department,
   * balancing by fewest open tickets. Returns null if no real specialist is currently available.
   */
  findBestAvailableAgent(
    departmentInput: string,
    tickets: DSLinkSupportTicketRecord[],
  ): HumanSupportAgentRecord | null {
    const department = normalizeDepartmentName(departmentInput);
    const eligible = this.agents.filter(
      (a) =>
        a.isVerified === true &&
        a.availability === 'Available' &&
        a.departments.includes(department),
    );
    if (eligible.length === 0) return null;

    const scored = eligible.map((agent) => {
      const openCount = (tickets || []).filter(
        (t) => isOpenTicket(t) && t.assignedAgentId === agent.agentId,
      ).length;
      const lastMs = agent.lastAssignedAt ? Date.parse(agent.lastAssignedAt) : 0;
      return { agent, openCount, lastMs };
    });

    scored.sort((a, b) => {
      if (a.openCount !== b.openCount) return a.openCount - b.openCount;
      return a.lastMs - b.lastMs;
    });

    return scored[0].agent;
  }

  /**
   * Assigns a newly created ticket to the best verified Available specialist in the matching
   * department, OR leaves it strictly Unassigned in 'Waiting for Support Agent' and alerts admins.
   */
  routeTicketToDepartmentSpecialist(
    ticket: DSLinkSupportTicketRecord,
    departmentInput: string,
    tickets: DSLinkSupportTicketRecord[],
  ): {
    department: HumanSupportDepartment;
    assignedAgent: HumanSupportAgentRecord | null;
    notification: SupportTeamNotificationRecord;
  } {
    const department = normalizeDepartmentName(departmentInput);
    const bestAgent = this.findBestAvailableAgent(department, tickets);
    const nowIso = new Date().toISOString();

    ticket.assignedDepartment = department;
    ticket.assignedQueue = department;
    ticket.humanAgentAccepted = false;

    if (bestAgent) {
      bestAgent.lastAssignedAt = nowIso;
      bestAgent.updatedAt = nowIso;
      ticket.assignedAgentId = bestAgent.agentId;
      ticket.assignedAgent = bestAgent.name;
      ticket.assignedAgentName = bestAgent.name;
      ticket.assignedAgentRoleTitle = bestAgent.roleTitle;
      ticket.status = 'Agent Assigned';
      ticket.handoffEvents.push({
        timestamp: nowIso,
        channel: 'admin_dashboard',
        actor: 'system',
        note: `Routed to ${department} and assigned to verified specialist ${bestAgent.name} (${bestAgent.roleTitle}). Waiting for agent acceptance before notifying customer they joined.`,
      });
      const notification = this.pushNotification({
        type: 'agent_assigned',
        ticketId: ticket.ticketId,
        department,
        targetAgentId: bestAgent.agentId,
        targetAgentName: bestAgent.name,
        title: `New ticket ${ticket.ticketId} assigned to ${bestAgent.name}`,
        message: `${department}: ${ticket.issueSummary.slice(0, 140)}`,
      });
      return { department, assignedAgent: bestAgent, notification };
    }

    ticket.assignedAgentId = undefined;
    ticket.assignedAgent = 'Unassigned';
    ticket.assignedAgentName = undefined;
    ticket.assignedAgentRoleTitle = undefined;
    ticket.status = 'Waiting for Support Agent';
    ticket.handoffEvents.push({
      timestamp: nowIso,
      channel: 'admin_dashboard',
      actor: 'system',
      note: `Queued in ${department} pending queue — no verified human specialist is currently Available. Administrators notified.`,
    });
    const notification = this.pushNotification({
      type: 'unassigned_queue_alert',
      ticketId: ticket.ticketId,
      department,
      title: `Action needed: ${ticket.ticketId} unassigned (${department})`,
      message: `No verified ${department} specialist is currently Available. Ticket kept in pending queue.`,
    });
    return { department, assignedAgent: null, notification };
  }

  pushNotification(params: {
    type: SupportTeamNotificationRecord['type'];
    ticketId: string;
    department: string;
    targetAgentId?: string;
    targetAgentName?: string;
    title: string;
    message: string;
  }): SupportTeamNotificationRecord {
    const record: SupportTeamNotificationRecord = {
      id: `NTF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      type: params.type,
      ticketId: params.ticketId,
      department: params.department,
      ...(params.targetAgentId ? { targetAgentId: params.targetAgentId } : {}),
      ...(params.targetAgentName ? { targetAgentName: params.targetAgentName } : {}),
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 320),
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.notifications.unshift(record);
    if (this.notifications.length > MAX_NOTIFICATIONS) {
      this.notifications.length = MAX_NOTIFICATIONS;
    }
    return record;
  }

  listNotifications(limit = 50): SupportTeamNotificationRecord[] {
    return this.notifications.slice(0, Math.max(1, Math.min(200, limit)));
  }

  markNotificationsRead(ids?: string[]): number {
    let count = 0;
    const set = Array.isArray(ids) && ids.length > 0 ? new Set(ids) : null;
    for (const n of this.notifications) {
      if (!n.read && (!set || set.has(n.id))) {
        n.read = true;
        count += 1;
      }
    }
    return count;
  }

  getUnreadCount(): number {
    return this.notifications.filter((n) => !n.read).length;
  }
}

export const humanSupportTeam = new HumanSupportTeamManager();
