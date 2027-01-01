import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type express from 'express';
import {
  DEFAULT_NAMED_AI_TEAM,
  WEBSITE_CHAT_INACTIVITY_TIMEOUT_MS,
  type AIOpsBackgroundJobRecord,
  type AIOpsTeamAndSupportSettings,
  type ArifErrorDraftFixRecord,
  type FarahDailyCeoSummaryRecord,
  type NamedAIAgentId,
  type NamedAIAgentProfile,
  type OwnerApprovalRequestRecord,
  type WebsiteChatMessageItem,
  type WebsiteChatThreadRecord,
} from './aiOpsTypes';
import {
  OFFICIAL_SUPPORT_WHATSAPP_DIGITS,
  OFFICIAL_SUPPORT_WHATSAPP_DISPLAY,
  buildHumanEscalationAnnouncementText,
  buildSupportTicketWhatsAppUrl,
  sanitizeForSupportMessage,
  type DSLinkSupportIssueCategory,
  type DSLinkSupportTicketRecord,
} from './supportTicketTypes';

import { upstashRedis } from './upstashRedisServer';
import {
  VIRTUAL_SUPPORT_PERSONAS,
  buildVirtualPersonaWelcome,
  getVirtualAgentPersonaById,
  type VirtualAgentPersona,
} from './humanSupportTeam';

export const CUSTOMER_AUTOMATED_SENDER_NAME = 'DSLink AI Support';
export const CUSTOMER_WELCOME_GREETING_BN =
  'হ্যালো! আমি DSLink AI Support (AI সহকারী)। Starlink কিট, দাম, অর্ডার বা টেকনিক্যাল যেকোনো বিষয়ে কীভাবে সাহায্য করতে পারি?';
export const CUSTOMER_WELCOME_GREETING_EN =
  'Hello! Welcome to DSLink Support. I am DSLink AI Support, an AI assistant. How can I help you today?';

export function formatStaffDisplaySenderName(rawName?: string | null): string {
  const cleaned = String(rawName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+from\s+DSLink\s+Support$/i, '')
    .trim();
  const baseName = cleaned && !cleaned.includes('@') ? cleaned : cleaned ? cleaned.split('@')[0] : 'Support Agent';
  return `${baseName} from DSLink Support`;
}

export function stripLegacyAiIntroPrefixes(raw: string): string {
  return String(raw || '')
    .replace(/^আমি DEVSPARK LINK \(DSLink\)-এর AI সহকারী।\s*/i, '')
    .replace(/^আমি DEVSPARK LINK \(DSLink\)-এর সাপোর্ট সহকারী।\s*/i, '')
    .replace(/^I am DEVSPARK LINK \(DSLink\)'s AI Assistant\.\s*/i, '')
    .replace(/^I am DEVSPARK LINK \(DSLink\)'s Support Assistant\.\s*/i, '')
    .replace(
      /^হ্যালো,\s*আমি\s+(?:Nadia|Sami|Rafi|Tania|AI Operations),\s*DSLink-এর\s+AI[^\n।]*[।.]?\s*(?:[^\n]*শেয়ার করেছেন[^\n]*\n*)?/i,
      '',
    )
    .replace(
      /^Hello,\s*I(?:'m| am)\s+(?:Nadia|Sami|Rafi|Tania|DSLink AI Operations),?\s*(?:DSLink(?:'s)?\s+)?AI[^\n.]*\.?\s*(?:[^\n]*shared your case summary[^\n]*\n*)?/i,
      '',
    )
    .trim();
}

const KB_READY_WELCOME_BN =
  'হ্যালো! DSLink সাপোর্ট নলেজ বেসে স্বাগতম। আপনার প্রশ্ন লিখুন — আমাদের সাপোর্ট এজেন্ট চ্যাটে যুক্ত হয়ে উত্তর দেবেন।';
const KB_READY_WELCOME_EN =
  'Hi! Welcome to DSLink Support Knowledge Base. Send a message and a support agent will join to help you.';

function buildKbReadyWelcome(lang: 'bn' | 'en'): string {
  return lang === 'en' ? KB_READY_WELCOME_EN : KB_READY_WELCOME_BN;
}

function isLegacyOrCurrentWelcomeText(text: string): boolean {
  const t = String(text || '').trim();
  if (!t) return false;
  return (
    t === KB_READY_WELCOME_BN ||
    t === KB_READY_WELCOME_EN ||
    t === CUSTOMER_WELCOME_GREETING_BN ||
    t === CUSTOMER_WELCOME_GREETING_EN ||
    /^হ্যালো!\s*DSLink\s*সাপোর্ট\s*নলেজ\s*বেসে\s*স্বাগতম/.test(t) ||
    /^Hi!\s*Welcome\s*to\s*DSLink\s*Support\s*Knowledge\s*Base/i.test(t) ||
    /^হ্যালো!\s*আমি\s+.+,\s*DSLink Customer Support থেকে বলছি[।.]/.test(t) ||
    /^Hi!\s*I'm\s+.+\s+from\s+DSLink Customer Support\./i.test(t) ||
    /^হ্যালো,\s*আমি\s+Nadia,\s*DSLink(?:-এর\s+AI\s*লাইভ\s*সাপোর্ট|\s+Support\s+থেকে)[।.]\s*(?:কী\s+সমস্যা\s+হচ্ছে\s+বলবেন|কীভাবে\s+সাহায্য\s+করতে\s+পারি)\??$/i.test(
      t,
    ) ||
    /^Hello,\s*I(?:'m| am)\s+Nadia,?\s*(?:from\s+DSLink\s+Support|DSLink(?:'s)?\s+AI\s+Live\s+Support)\.\s*How can I help you(?: today)?\?$/i.test(
      t,
    )
  );
}

const COORDINATOR_STORE_PATH = path.join(
  os.tmpdir(),
  'dslink-live-support-coordinator.json',
);

export interface LiveSupportCoordinatorState {
  teamSettings: AIOpsTeamAndSupportSettings;
  websiteChats: WebsiteChatThreadRecord[];
  backgroundJobs: AIOpsBackgroundJobRecord[];
  arifDraftFixes: ArifErrorDraftFixRecord[];
  farahDailySummaries: FarahDailyCeoSummaryRecord[];
  processedIdempotencyKeys: string[];
  workerStatus: {
    workerId: string;
    workerOnline: boolean;
    storefrontOfflineSimulated: boolean;
    lastHeartbeatAt: string;
    lastSweepAt: string;
    restoredUnfinishedJobsCount: number;
    archivedChatsSweepCount: number;
    deduplicatedJobsCount: number;
  };
}

function buildInitialTeamSettings(): AIOpsTeamAndSupportSettings {
  return {
    specialistWhatsappDisplay: OFFICIAL_SUPPORT_WHATSAPP_DISPLAY,
    specialistWhatsappDigits: OFFICIAL_SUPPORT_WHATSAPP_DIGITS,
    websiteChatTimeoutMs: WEBSITE_CHAT_INACTIVITY_TIMEOUT_MS,
    namedTeam: DEFAULT_NAMED_AI_TEAM.map((agent) => ({
      ...agent,
      responsibilitiesBn: [...agent.responsibilitiesBn],
      responsibilitiesEn: [...agent.responsibilitiesEn],
      allowedTools: [...agent.allowedTools],
    })),
    updatedAt: new Date().toISOString(),
  };
}

class LiveSupportCoordinatorRuntime {
  private state: LiveSupportCoordinatorState = {
    teamSettings: buildInitialTeamSettings(),
    websiteChats: [],
    backgroundJobs: [],
    arifDraftFixes: [],
    farahDailySummaries: [],
    processedIdempotencyKeys: [],
    workerStatus: {
      workerId: 'dslink-bg-ops-worker-primary',
      workerOnline: true,
      storefrontOfflineSimulated: false,
      lastHeartbeatAt: new Date().toISOString(),
      lastSweepAt: new Date().toISOString(),
      restoredUnfinishedJobsCount: 0,
      archivedChatsSweepCount: 0,
      deduplicatedJobsCount: 0,
    },
  };

  private backgroundTimer: NodeJS.Timeout | null = null;
  private personaCursor = 0;

  constructor() {
    this.loadFromDisk();
    this.restoreUnfinishedJobsOnStartup();
    this.startBackgroundSweepLoop();
  }

  public loadFromDisk(): void {
    try {
      if (!fs.existsSync(COORDINATOR_STORE_PATH)) return;
      const raw = fs.readFileSync(COORDINATOR_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;

      if (parsed.teamSettings && typeof parsed.teamSettings === 'object') {
        const mergedTeam =
          Array.isArray(parsed.teamSettings.namedTeam) &&
          parsed.teamSettings.namedTeam.length > 0
            ? parsed.teamSettings.namedTeam.map((agent: NamedAIAgentProfile) =>
                agent.agentId === 'nadia'
                  ? {
                      ...agent,
                      greetingBn: CUSTOMER_WELCOME_GREETING_BN,
                      greetingEn: CUSTOMER_WELCOME_GREETING_EN,
                    }
                  : agent,
              )
            : buildInitialTeamSettings().namedTeam;
        this.state.teamSettings = {
          ...buildInitialTeamSettings(),
          ...parsed.teamSettings,
          namedTeam: mergedTeam,
        };
      }
      if (Array.isArray(parsed.websiteChats)) {
        this.state.websiteChats = parsed.websiteChats;
      }
      if (Array.isArray(parsed.backgroundJobs)) {
        this.state.backgroundJobs = parsed.backgroundJobs;
      }
      if (Array.isArray(parsed.arifDraftFixes)) {
        this.state.arifDraftFixes = parsed.arifDraftFixes;
      }
      if (Array.isArray(parsed.farahDailySummaries)) {
        this.state.farahDailySummaries = parsed.farahDailySummaries;
      }
      if (Array.isArray(parsed.processedIdempotencyKeys)) {
        this.state.processedIdempotencyKeys = parsed.processedIdempotencyKeys;
      }
      if (parsed.workerStatus && typeof parsed.workerStatus === 'object') {
        this.state.workerStatus = {
          ...this.state.workerStatus,
          ...parsed.workerStatus,
        };
      }
      if (typeof parsed.personaCursor === 'number' && Number.isFinite(parsed.personaCursor)) {
        this.personaCursor = Math.max(0, Math.floor(parsed.personaCursor));
      } else if (Array.isArray(parsed.websiteChats)) {
        this.personaCursor = parsed.websiteChats.length;
      }
    } catch {
      // Ignore corrupt disk cache
    }
  }

  public persistToDisk(): void {
    try {
      fs.writeFileSync(
        COORDINATOR_STORE_PATH,
        JSON.stringify({
          ...this.state,
          personaCursor: this.personaCursor,
          websiteChats: this.state.websiteChats.slice(0, 300),
          backgroundJobs: this.state.backgroundJobs.slice(0, 300),
          processedIdempotencyKeys: this.state.processedIdempotencyKeys.slice(-1000),
        }),
        'utf-8',
      );
    } catch {
      // Ignore ephemeral disk write errors
    }
  }

  /**
   * Returns the conversation's already-persisted virtual agent persona so it NEVER changes mid-conversation.
   * Assigns a persona strictly once when a thread does not yet have one (round-robin across the 35-persona pool).
   */
  public getOrAssignThreadPersona(
    thread: WebsiteChatThreadRecord,
    requestedPersonaId?: string,
  ): VirtualAgentPersona {
    if (thread.personaId) {
      const matched = getVirtualAgentPersonaById(thread.personaId);
      if (matched) return matched;
    }
    if (thread.personaName) {
      const byName = VIRTUAL_SUPPORT_PERSONAS.find(
        (p) => p.name.toLowerCase() === String(thread.personaName).toLowerCase(),
      );
      if (byName) {
        thread.personaId = byName.id;
        thread.personaRoleTitle = byName.roleTitle;
        thread.personaDepartment = byName.department;
        return byName;
      }
    }

    const chosen =
      getVirtualAgentPersonaById(requestedPersonaId) ||
      VIRTUAL_SUPPORT_PERSONAS[this.personaCursor % VIRTUAL_SUPPORT_PERSONAS.length];
    this.personaCursor = (this.personaCursor + 1) % VIRTUAL_SUPPORT_PERSONAS.length;
    thread.personaId = chosen.id;
    thread.personaName = chosen.name;
    thread.personaRoleTitle = chosen.roleTitle;
    thread.personaDepartment = chosen.department;
    return chosen;
  }

  private pickNextPersona(requestedPersonaId?: string): VirtualAgentPersona {
    const requested = getVirtualAgentPersonaById(requestedPersonaId);
    if (requested) {
      const idx = VIRTUAL_SUPPORT_PERSONAS.findIndex((p) => p.id === requested.id);
      if (idx >= 0) {
        this.personaCursor = (idx + 1) % VIRTUAL_SUPPORT_PERSONAS.length;
      }
      return requested;
    }
    const lastThreadPersonaId = this.state.websiteChats[0]?.personaId;
    let candidate = VIRTUAL_SUPPORT_PERSONAS[this.personaCursor % VIRTUAL_SUPPORT_PERSONAS.length];
    if (lastThreadPersonaId && candidate.id === lastThreadPersonaId && VIRTUAL_SUPPORT_PERSONAS.length > 1) {
      this.personaCursor = (this.personaCursor + 1) % VIRTUAL_SUPPORT_PERSONAS.length;
      candidate = VIRTUAL_SUPPORT_PERSONAS[this.personaCursor % VIRTUAL_SUPPORT_PERSONAS.length];
    }
    this.personaCursor = (this.personaCursor + 1) % VIRTUAL_SUPPORT_PERSONAS.length;
    return candidate;
  }

  private startBackgroundSweepLoop(): void {
    if (this.backgroundTimer) clearInterval(this.backgroundTimer);
    this.backgroundTimer = setInterval(() => {
      this.runWebsiteChatInactivityArchiveSweep();
      this.state.workerStatus.lastHeartbeatAt = new Date().toISOString();
    }, 15000);
    if (typeof this.backgroundTimer.unref === 'function') {
      this.backgroundTimer.unref();
    }
  }

  // ============================================================================
  // 1. NAMED AI TEAM CONFIGURATION & SPECIALIST WHATSAPP SETTINGS
  // ============================================================================

  public getTeamSettings(): AIOpsTeamAndSupportSettings {
    return this.state.teamSettings;
  }

  public getNamedAgentProfile(agentId: NamedAIAgentId): NamedAIAgentProfile {
    const found = this.state.teamSettings.namedTeam.find(
      (a) => a.agentId === agentId,
    );
    if (found) return found;
    return (
      DEFAULT_NAMED_AI_TEAM.find((a) => a.agentId === agentId) ||
      DEFAULT_NAMED_AI_TEAM[0]
    );
  }

  public updateTeamSettings(input: {
    specialistWhatsappDisplay?: string;
    specialistWhatsappDigits?: string;
    websiteChatTimeoutMs?: number;
    namedTeam?: Array<Partial<NamedAIAgentProfile> & { agentId: NamedAIAgentId }>;
  }): AIOpsTeamAndSupportSettings {
    const current = this.state.teamSettings;

    if (typeof input.specialistWhatsappDisplay === 'string' && input.specialistWhatsappDisplay.trim()) {
      current.specialistWhatsappDisplay = input.specialistWhatsappDisplay.trim();
      const extractedDigits = current.specialistWhatsappDisplay.replace(/\D/g, '');
      if (extractedDigits.length >= 10) {
        current.specialistWhatsappDigits = extractedDigits;
      }
    }
    if (typeof input.specialistWhatsappDigits === 'string' && input.specialistWhatsappDigits.trim()) {
      const cleanDigits = input.specialistWhatsappDigits.replace(/\D/g, '');
      if (cleanDigits.length >= 10) {
        current.specialistWhatsappDigits = cleanDigits;
      }
    }
    if (
      typeof input.websiteChatTimeoutMs === 'number' &&
      input.websiteChatTimeoutMs >= 60 * 1000
    ) {
      current.websiteChatTimeoutMs = Math.round(input.websiteChatTimeoutMs);
    }

    if (Array.isArray(input.namedTeam)) {
      current.namedTeam = current.namedTeam.map((existing) => {
        const patch = input.namedTeam?.find((p) => p.agentId === existing.agentId);
        if (!patch) return existing;
        const nextName =
          typeof patch.name === 'string' && patch.name.trim()
            ? patch.name.trim()
            : existing.name;
        const nextRoleTitleBn =
          typeof patch.roleTitleBn === 'string' && patch.roleTitleBn.trim()
            ? patch.roleTitleBn.trim()
            : existing.roleTitleBn;
        const nextRoleTitleEn =
          typeof patch.roleTitleEn === 'string' && patch.roleTitleEn.trim()
            ? patch.roleTitleEn.trim()
            : existing.roleTitleEn;

        return {
          ...existing,
          ...patch,
          name: nextName,
          roleTitleBn: nextRoleTitleBn,
          roleTitleEn: nextRoleTitleEn,
          greetingBn:
            typeof patch.greetingBn === 'string' && patch.greetingBn.trim()
              ? patch.greetingBn.trim()
              : `হ্যালো, আমি ${nextName}, DSLink-এর ${nextRoleTitleBn}। কী সমস্যা হচ্ছে বলবেন?`,
          greetingEn:
            typeof patch.greetingEn === 'string' && patch.greetingEn.trim()
              ? patch.greetingEn.trim()
              : `Hello, I am ${nextName}, DSLink's ${nextRoleTitleEn}. How can I help you today?`,
          responsibilitiesBn: Array.isArray(patch.responsibilitiesBn)
            ? patch.responsibilitiesBn
            : existing.responsibilitiesBn,
          responsibilitiesEn: Array.isArray(patch.responsibilitiesEn)
            ? patch.responsibilitiesEn
            : existing.responsibilitiesEn,
          allowedTools: Array.isArray(patch.allowedTools)
            ? patch.allowedTools
            : existing.allowedTools,
          enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
          requiresOwnerApprovalForChanges:
            typeof patch.requiresOwnerApprovalForChanges === 'boolean'
              ? patch.requiresOwnerApprovalForChanges
              : existing.requiresOwnerApprovalForChanges,
        };
      });
    }

    current.updatedAt = new Date().toISOString();
    this.persistToDisk();
    return current;
  }

  // ============================================================================
  // 2. NAMED AGENT ROUTING, ONE-TIME INTRODUCTION & INTERNAL CASE SUMMARY
  // ============================================================================

  /**
   * Routes a customer inquiry to the right Named AI Team member:
   * - nadia (Nadia, AI Live Support): first contact, general Q&A, initial intake
   * - sami (Sami, AI Sales): kit/plan comparisons, prices, stock, order drafts
   * - rafi (Rafi, AI Technical Expert): Starlink hardware, dish, power, Wi-Fi, activation, signal troubleshooting
   * - tania (Tania, AI Supervisor): unresolved after troubleshooting, requires staff access/judgment, or customer requests specialist
   * - ai_operations (AI Operations): payment verification, courier pickup/tracking, stock reservations
   */
  public determineTargetNamedAgent(params: {
    message: string;
    currentAgentId?: NamedAIAgentId;
    troubleshootingTurnCount: number;
    shouldEscalateToSpecialist: boolean;
    explicitToolAction?: string;
  }): {
    targetAgentId: NamedAIAgentId;
    assignedQueue: string;
    handoffReasonBn?: string;
    handoffReasonEn?: string;
  } {
    const lower = String(params.message || '').toLowerCase();

    // 1. Escalation / Unresolved after troubleshooting / Specialist request -> Tania, AI Supervisor
    const asksForSpecialistOrSupervisor =
      params.shouldEscalateToSpecialist ||
      /(specialist|supervisor|tania|বিশেষজ্ঞ|সুপারভাইজার|মানুষের সাথে|হিউম্যান এজেন্ট|human agent|live agent|কাজ করছে না এখনো|সমাধান হয়নি|still not working|not resolved|unresolved)/i.test(
        lower,
      ) ||
      (params.currentAgentId === 'rafi' &&
        params.troubleshootingTurnCount >= 1 &&
        /(এখনো|কাজ করছে না|হচ্ছে না|প্রবলেম|সমস্যা থাকছে|still|not working|same issue|failed|লাল বাতি)/i.test(
          lower,
        ));

    if (asksForSpecialistOrSupervisor) {
      return {
        targetAgentId: 'tania',
        assignedQueue: 'Tania (AI Supervisor) -> DSLink Specialist Escalation Queue',
        handoffReasonBn:
          'বিষয়টি বিশেষজ্ঞ টিম বা স্টাফ অ্যাক্সেসের প্রয়োজন হওয়ায় AI সুপারভাইজার Tania-এর কাছে হস্তান্তর করা হয়েছে।',
        handoffReasonEn:
          'Transferred to Tania (AI Supervisor) for specialist review and escalation.',
      };
    }

    // 2. Technical Troubleshooting (Starlink hardware, power, Wi-Fi, cable, offline, red light, activation, obstruction) -> Rafi, AI Technical Expert
    const isTechnicalIssue =
      /(কাজ করছে না|সিগন্যাল|নেট আসছে না|পাওয়ার|রাউটার|ডিশ|অ্যান্টেনা|কেবল|তার|অফলাইন|offline|searching|disconnected|red light|লাল বাতি|wifi|ওয়াইফাই|স্পিড কম|slow speed|obstruction|অ্যাক্টিভেশন সমস্যা|activation error|boot|reboot|রিস্টার্ট|hardware issue|নষ্ট|ত্রুটি)/i.test(
        lower,
      );

    if (isTechnicalIssue) {
      return {
        targetAgentId: 'rafi',
        assignedQueue: 'Rafi (AI Technical Expert — Starlink Hardware & Connectivity)',
        handoffReasonBn:
          'Starlink হার্ডওয়্যার, পাওয়ার, Wi-Fi ও কানেক্টিভিটি ট্রাবলশুটিংয়ের জন্য AI টেকনিক্যাল এক্সপার্ট Rafi যুক্ত হয়েছেন।',
        handoffReasonEn:
          'Connected with Rafi (AI Technical Expert) for Starlink hardware, power, Wi-Fi, and connectivity troubleshooting.',
      };
    }

    // 3. Payment verification, courier tracking, order status, invoice -> AI Operations
    const isOperationsIntent =
      params.explicitToolAction === 'check_order' ||
      params.explicitToolAction === 'check_order_status' ||
      params.explicitToolAction === 'check_payment' ||
      params.explicitToolAction === 'check_payment_status' ||
      /\b(DSL-[A-Z0-9-]+|ORD-[A-Z0-9-]+|INV-[A-Z0-9-]+|REQ-[A-Z0-9-]+)\b/i.test(lower) ||
      /(ট্র্যাকিং|কুরিয়ার|কুরিয়ার|পেমেন্ট যাচাই|পেমেন্ট স্ট্যাটাস|ডেলিভারি স্ট্যাটাস|tracking|courier|steadfast|consignment|trxid|payment verification|অর্ডার স্ট্যাটাস)/i.test(
        lower,
      );

    if (isOperationsIntent) {
      return {
        targetAgentId: 'ai_operations',
        assignedQueue: 'AI Operations (Orders, Payments, Inventory & Courier)',
        handoffReasonBn:
          'অর্ডার, পেমেন্ট যাচাই ও কুরিয়ার ট্র্যাকিংয়ের জন্য AI Operations যুক্ত হয়েছে।',
        handoffReasonEn:
          'Connected with AI Operations for order, payment verification, and courier tracking.',
      };
    }

    // 4. Sales, kit/plan comparisons, prices, stock, order drafts -> Sami, AI Sales
    const isSalesOrComparisonIntent =
      params.explicitToolAction === 'add_to_cart' ||
      params.explicitToolAction === 'create_order' ||
      /(দাম কত|কত টাকা|কিনতে চাই|অর্ডার করতে|তুলনা|পার্থক্য|কোনটা ভালো|স্টক আছে|রেন্টাল|ভাড়া|প্ল্যান|সাবস্ক্রিপশন|রোমিং|mini|standard 4x|price|buy|purchase|compare|stock|order draft|quote|হিসাব)/i.test(
        lower,
      );

    if (isSalesOrComparisonIntent) {
      return {
        targetAgentId: 'sami',
        assignedQueue: 'Sami (AI Sales — Kit Comparison, Pricing, Stock & Order Drafts)',
        handoffReasonBn:
          'কিট ও প্ল্যান তুলনা, দাম, স্টক যাচাই এবং অর্ডার ড্রাফটের জন্য AI সেলস স্পেশালিস্ট Sami যুক্ত হয়েছেন।',
        handoffReasonEn:
          'Connected with Sami (AI Sales) for kit comparisons, pricing, stock checks, and order drafts.',
      };
    }

    // 5. Default first contact -> Nadia, AI Live Support
    return {
      targetAgentId: 'nadia',
      assignedQueue: 'Nadia (AI Live Support — First Contact & Triage)',
    };
  }

  /**
   * Formats the customer-facing reply:
   * - Never repeats the opening greeting or prepends internal AI role/handoff intros to customers.
   * - Strips legacy boilerplate so replies are natural, direct, and concise.
   * - Keeps internal routing metadata strictly for admin panel visibility.
   */
  public formatNamedAgentNaturalReply(params: {
    rawReply: string;
    language: 'bn' | 'en';
    activeAgent: NamedAIAgentProfile;
    previousAgentId?: NamedAIAgentId;
    alreadyIntroducedAgents: NamedAIAgentId[];
    caseSummary?: string;
    customerLastMessage: string;
    isEscalationReply?: boolean;
  }): {
    formattedReply: string;
    introducedThisTurn: boolean;
    internalHandoffNote?: string;
  } {
    const {
      rawReply,
      language,
      activeAgent,
      previousAgentId,
      caseSummary,
      customerLastMessage,
    } = params;

    const cleanedBody = stripLegacyAiIntroPrefixes(rawReply);

    const agentChanged =
      Boolean(previousAgentId) && previousAgentId !== activeAgent.agentId;
    let internalHandoffNote: string | undefined;

    if (agentChanged && previousAgentId) {
      const prevAgent = this.getNamedAgentProfile(previousAgentId);
      const conciseTopic = sanitizeForSupportMessage(
        caseSummary || customerLastMessage || '',
      ).slice(0, 120);
      internalHandoffNote =
        language === 'bn'
          ? `Internal route: ${prevAgent.name} (${prevAgent.roleTitleEn}) -> ${activeAgent.name} (${activeAgent.roleTitleEn}) | Topic: ${conciseTopic || 'General'}`
          : `Internal route: ${prevAgent.name} (${prevAgent.roleTitleEn}) -> ${activeAgent.name} (${activeAgent.roleTitleEn}) | Topic: ${conciseTopic || 'General'}`;
    }

    return {
      formattedReply: cleanedBody || String(rawReply || '').trim(),
      introducedThisTurn: false,
      internalHandoffNote,
    };
  }

  /**
   * Produces a customer-safe view of any conversation thread (including legacy/archived threads):
   * - Normalizes every automated sender to "Nadia from DSLink Support" (no AI badges/subtitles/internal roles).
   * - Formats real staff messages as "<Staff Name> from DSLink Support".
   * - Deduplicates any legacy repeated welcome messages so only one greeting appears per conversation.
   */
  public sanitizeThreadForCustomerView(
    thread: WebsiteChatThreadRecord,
  ): WebsiteChatThreadRecord {
    const persona = this.getOrAssignThreadPersona(thread);
    let seenWelcome = false;
    const cleanedMessages: WebsiteChatMessageItem[] = [];

    for (const rawMsg of thread.messages || []) {
      const role = rawMsg.role || rawMsg.sender || 'assistant';
      const isUser = role === 'user';
      const isSystem = role === 'system';
      const isStaff =
        !isSystem &&
        (role === 'staff' ||
          (role !== 'user' && rawMsg.isAi === false && Boolean(rawMsg.staffName || rawMsg.agentName)));

      if (isUser) {
        cleanedMessages.push({
          ...rawMsg,
          role: 'user',
          sender: 'user',
        });
        continue;
      }

      if (isSystem) {
        cleanedMessages.push({
          ...rawMsg,
          role: 'system',
          sender: 'system',
          isAi: false,
          isAiGenerated: false,
        });
        continue;
      }

      if (isStaff) {
        const rawStaff = rawMsg.staffName || rawMsg.agentName || 'Support Agent';
        const cleanStaff = rawStaff.replace(/\s+from\s+DSLink\s+Support$/i, '').trim();
        const roleTitle = String(rawMsg.agentRoleTitle || '').trim();
        const displayName = roleTitle ? cleanStaff : formatStaffDisplaySenderName(rawStaff);
        cleanedMessages.push({
          ...rawMsg,
          role: 'staff',
          sender: 'staff',
          isAi: false,
          isAiGenerated: false,
          staffName: cleanStaff,
          agentName: displayName,
          displaySenderName: displayName,
          agentRoleTitle: roleTitle,
        });
        continue;
      }

      const rawText = String(rawMsg.text || '').trim();
      const isWelcome =
        rawMsg.id === 'welcome-msg' ||
        rawMsg.isWelcomeGreeting === true ||
        rawMsg.id.startsWith('MSG-INIT-') ||
        isLegacyOrCurrentWelcomeText(rawText);

      if (isWelcome) {
        if (seenWelcome) {
          continue;
        }
        seenWelcome = true;
        const looksEnglish =
          !/[\u0980-\u09FF]/.test(rawText) && rawText.length > 0;
        cleanedMessages.push({
          ...rawMsg,
          id: 'welcome-msg',
          role: 'assistant',
          sender: 'assistant',
          isWelcomeGreeting: true,
          text: buildKbReadyWelcome(looksEnglish ? 'en' : 'bn'),
          agentName: 'DSLink Support',
          displaySenderName: 'DSLink Support',
          agentRoleTitle: 'Knowledge Base',
          isAi: true,
          isAiGenerated: true,
        });
        continue;
      }

      const cleanedText = stripLegacyAiIntroPrefixes(rawText) || rawText;
      cleanedMessages.push({
        ...rawMsg,
        role: 'assistant',
        sender: 'assistant',
        text: cleanedText,
        agentName: persona.name,
        displaySenderName: persona.name,
        agentRoleTitle: persona.roleTitle,
        isAi: true,
        isAiGenerated: true,
      });
    }

    return {
      ...thread,
      personaId: persona.id,
      personaName: persona.name,
      personaRoleTitle: persona.roleTitle,
      personaDepartment: persona.department,
      activeAgentName: persona.name,
      activeAgentRoleTitle: persona.roleTitle,
      activeAgentTitle: persona.roleTitle,
      messages: cleanedMessages,
    };
  }

  // ============================================================================
  // 3. FIVE-MINUTE WEBSITE CHAT AUTO-ARCHIVE, RECENTS & STRICT OWNERSHIP
  // ============================================================================

  public hashBrowserSessionToken(token: string): string {
    const clean = String(token || '').trim();
    if (!clean) return '';
    return crypto.createHash('sha256').update(`dslink-chat-session:${clean}`).digest('hex');
  }

  public extractCallerIdentity(req: express.Request): {
    ownerAccountId?: string;
    browserSessionToken?: string;
    ownerBrowserSessionHash?: string;
    isAdmin: boolean;
  } {
    const headerAccount = String(
      req.headers['x-customer-account-id'] ||
        req.body?.customerContext?.authenticatedCustomerId ||
        req.query?.accountId ||
        '',
    ).trim();
    const ownerAccountId =
      headerAccount && headerAccount.toLowerCase() !== 'guest'
        ? headerAccount
        : undefined;

    let rawSessionToken = String(
      req.headers['x-chat-session-token'] ||
        req.body?.chatSessionToken ||
        req.query?.sessionToken ||
        '',
    ).trim();

    if (!rawSessionToken && req.headers.cookie) {
      const m = String(req.headers.cookie).match(
        /(?:^|;\s*)dslink_chat_session=([^;]+)/,
      );
      if (m && m[1]) {
        rawSessionToken = decodeURIComponent(m[1].trim());
      }
    }

    const ownerBrowserSessionHash = rawSessionToken
      ? this.hashBrowserSessionToken(rawSessionToken)
      : undefined;

    return {
      ownerAccountId,
      browserSessionToken: rawSessionToken || undefined,
      ownerBrowserSessionHash,
      isAdmin: false,
    };
  }

  /**
   * Enforces strict ownership on every history/continue/delete request:
   * - If the thread belongs to a signed-in account (`thread.ownerAccountId`), only that account can access it.
   * - If the thread belongs to a guest browser session (`thread.ownerBrowserSessionHash`), only that browser session (or an account that later signed in on the same browser session) can access it.
   * - Any other account or browser session is denied (403 Forbidden).
   */
  public verifyChatThreadOwnership(
    thread: WebsiteChatThreadRecord,
    caller: {
      ownerAccountId?: string;
      ownerBrowserSessionHash?: string;
      isAdmin?: boolean;
    },
  ): { allowed: boolean; reason?: string } {
    if (caller.isAdmin) return { allowed: true };

    if (thread.ownerAccountId) {
      if (caller.ownerAccountId && caller.ownerAccountId === thread.ownerAccountId) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason:
          'Access denied: This conversation belongs to another customer account.',
      };
    }

    if (thread.ownerBrowserSessionHash) {
      // If thread was created as guest without accountId, another signed-in account with a DIFFERENT browser session must be blocked
      if (
        caller.ownerBrowserSessionHash &&
        caller.ownerBrowserSessionHash === thread.ownerBrowserSessionHash
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason:
          'Access denied: This guest conversation belongs to a different browser session.',
      };
    }

    return {
      allowed: false,
      reason: 'Access denied: Conversation ownership credentials missing.',
    };
  }

  /**
   * Five-Minute Website Chat Inactivity Auto-Archive Sweep:
   * - Archives any active website chat where the server timestamp of the last customer message (`lastCustomerMessageAt`)
   *   is older than 5 minutes (`teamSettings.websiteChatTimeoutMs`, default 300,000 ms).
   * - Automated agent messages NEVER restart `lastCustomerMessageAt`.
   * - Archiving a conversation NEVER closes or modifies any linked support ticket!
   */
  public runWebsiteChatInactivityArchiveSweep(nowMs = Date.now()): {
    archivedCount: number;
    archivedConversationIds: string[];
    checkedAt: string;
  } {
    const timeoutMs =
      this.state.teamSettings.websiteChatTimeoutMs ||
      WEBSITE_CHAT_INACTIVITY_TIMEOUT_MS;
    const nowIso = new Date(nowMs).toISOString();
    const archivedConversationIds: string[] = [];

    for (const chat of this.state.websiteChats) {
      if (chat.channel !== 'website_chat') continue;
      if (chat.status !== 'active') continue;

      const lastCustMs = new Date(
        chat.lastCustomerMessageAt || chat.createdAt,
      ).getTime();
      if (Number.isFinite(lastCustMs) && nowMs - lastCustMs >= timeoutMs) {
        if (this.isAgentCurrentlyInThread(chat)) {
          const inferredLang = this.inferThreadLanguage(chat);
          this.appendAgentSystemEvent(chat, 'left', inferredLang, nowMs);
        }
        chat.status = 'archived';
        chat.archivedAt = nowIso;
        archivedConversationIds.push(chat.conversationId);
      }
    }

    this.state.workerStatus.lastSweepAt = nowIso;
    if (archivedConversationIds.length > 0) {
      this.state.workerStatus.archivedChatsSweepCount +=
        archivedConversationIds.length;
      this.persistToDisk();
    }

    return {
      archivedCount: archivedConversationIds.length,
      archivedConversationIds,
      checkedAt: nowIso,
    };
  }

  /**
   * Lists the caller's current active chat (if not timed out) and their Recent Chats (archived or active threads).
   * Filters strictly by the caller's `ownerAccountId` or `ownerBrowserSessionHash`.
   */
  public listCustomerWebsiteChats(params: {
    ownerAccountId?: string;
    ownerBrowserSessionHash?: string;
    allTickets: DSLinkSupportTicketRecord[];
    nowMs?: number;
  }): {
    activeChat: WebsiteChatThreadRecord | null;
    recentChats: Array<{
      conversationId: string;
      topic: string;
      status: 'active' | 'archived';
      activeAgentId: NamedAIAgentId;
      activeAgentName: string;
      activeAgentRoleTitle: string;
      personaId?: string;
      personaName?: string;
      personaRoleTitle?: string;
      lastCustomerMessageAt: string;
      lastActivityAt: string;
      archivedAt?: string;
      linkedTicketId?: string;
      linkedTicketStatus?: string;
      staffTakeoverActive?: boolean;
      messageCount: number;
      previewText: string;
    }>;
  } {
    this.runWebsiteChatInactivityArchiveSweep(params.nowMs);

    if (!params.ownerAccountId && !params.ownerBrowserSessionHash) {
      return { activeChat: null, recentChats: [] };
    }

    const ownedThreads = this.state.websiteChats.filter((t) => {
      if (t.status === 'deleted') return false;
      return this.verifyChatThreadOwnership(t, {
        ownerAccountId: params.ownerAccountId,
        ownerBrowserSessionHash: params.ownerBrowserSessionHash,
      }).allowed;
    });

    // Sync live ticket status and purge orphaned ticket references so deleted/test tickets never reappear
    let clearedAnyOrphan = false;
    for (const thread of ownedThreads) {
      if (thread.linkedTicketId) {
        const liveTicket = params.allTickets.find(
          (tk) =>
            tk.ticketId.toUpperCase() === thread.linkedTicketId?.toUpperCase(),
        );
        if (liveTicket) {
          thread.linkedTicketStatus = liveTicket.status;
          thread.staffTakeoverActive = Boolean(liveTicket.staffTakeoverActive);
        } else {
          thread.linkedTicketId = undefined;
          thread.linkedTicketStatus = undefined;
          thread.staffTakeoverActive = false;
          clearedAnyOrphan = true;
        }
      }
    }
    if (clearedAnyOrphan) {
      this.persistToDisk();
    }

    const validTicketIds = new Set(
      params.allTickets.map((tk) => tk.ticketId.toUpperCase()),
    );
    const stripOrphanedMessageTickets = (
      thread: WebsiteChatThreadRecord,
    ): WebsiteChatThreadRecord => {
      const sanitized = this.sanitizeThreadForCustomerView(thread);
      return {
        ...sanitized,
        messages: sanitized.messages.map((m) => {
          if (
            m.ticket?.ticketId &&
            !validTicketIds.has(m.ticket.ticketId.toUpperCase())
          ) {
            const { ticket: _removed, ...rest } = m;
            return rest;
          }
          return m;
        }),
      };
    };

    // Only surface an activeChat if it actually contains at least one customer message
    const activeChatRaw =
      ownedThreads.find(
        (t) =>
          t.status === 'active' &&
          Array.isArray(t.messages) &&
          t.messages.some((m) => (m.role || m.sender) === 'user'),
      ) || null;
    const activeChat = activeChatRaw
      ? stripOrphanedMessageTickets(activeChatRaw)
      : null;

    const recentChats = ownedThreads
      .sort(
        (a, b) =>
          new Date(b.lastActivityAt).getTime() -
          new Date(a.lastActivityAt).getTime(),
      )
      .map((t) => {
        const sanitized = this.sanitizeThreadForCustomerView(t);
        const lastMsg = sanitized.messages[sanitized.messages.length - 1];
        return {
          conversationId: sanitized.conversationId,
          topic: sanitized.topic || 'DSLink Support',
          status:
            sanitized.status === 'active'
              ? ('active' as const)
              : ('archived' as const),
          activeAgentId: sanitized.activeAgentId,
          activeAgentName: sanitized.personaName || sanitized.activeAgentName,
          activeAgentRoleTitle: sanitized.personaRoleTitle || 'DSLink Customer Support',
          personaId: sanitized.personaId,
          personaName: sanitized.personaName,
          personaRoleTitle: sanitized.personaRoleTitle,
          lastCustomerMessageAt: sanitized.lastCustomerMessageAt || sanitized.createdAt,
          lastActivityAt: sanitized.lastActivityAt,
          archivedAt: sanitized.archivedAt,
          linkedTicketId: sanitized.linkedTicketId,
          linkedTicketStatus: sanitized.linkedTicketStatus,
          staffTakeoverActive: sanitized.staffTakeoverActive,
          messageCount: sanitized.messages.length,
          previewText: lastMsg
            ? String(lastMsg.text || '').slice(0, 120)
            : sanitized.topic,
        };
      });

    return {
      activeChat,
      recentChats,
    };
  }

  public getWebsiteChatThreadById(conversationId: string): WebsiteChatThreadRecord | undefined {
    const clean = String(conversationId || '').trim();
    return this.state.websiteChats.find(
      (c) => c.conversationId === clean && c.status !== 'deleted',
    );
  }

  public listWebsiteChatThreadsForAdmin(): WebsiteChatThreadRecord[] {
    return this.state.websiteChats
      .filter((c) => c.status !== 'deleted')
      .slice()
      .sort((a, b) =>
        String(b.lastActivityAt || b.createdAt || '').localeCompare(
          String(a.lastActivityAt || a.createdAt || ''),
        ),
      );
  }

  /**
   * Gets or creates an active website chat thread for an incoming customer message.
   * If the referenced conversation was already auto-archived (>= 5 minutes since last customer message),
   * starts a fresh conversation thread automatically while keeping the previous one in Recents!
   */
  public getOrCreateActiveWebsiteChatForCustomerMessage(params: {
    requestedConversationId?: string;
    requestedPersonaId?: string;
    ownerAccountId?: string;
    ownerBrowserSessionHash?: string;
    customerName?: string;
    customerPhone?: string;
    customerMessage: string;
    language: 'bn' | 'en';
    nowMs?: number;
  }): {
    thread: WebsiteChatThreadRecord;
    wasAutoArchivedAndReset: boolean;
    previousArchivedConversationId?: string;
  } {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // First sweep any expired chats
    this.runWebsiteChatInactivityArchiveSweep(nowMs);

    let wasAutoArchivedAndReset = false;
    let previousArchivedConversationId: string | undefined;

    if (params.requestedConversationId) {
      const existing = this.state.websiteChats.find(
        (c) =>
          c.conversationId === params.requestedConversationId &&
          c.status !== 'deleted',
      );
      if (existing) {
        const ownership = this.verifyChatThreadOwnership(existing, {
          ownerAccountId: params.ownerAccountId,
          ownerBrowserSessionHash: params.ownerBrowserSessionHash,
        });
        if (ownership.allowed) {
          if (existing.status === 'active') {
            // Upgrade guest thread to account if customer signed in on the same browser
            if (params.ownerAccountId && !existing.ownerAccountId) {
              existing.ownerAccountId = params.ownerAccountId;
            }
            return {
              thread: existing,
              wasAutoArchivedAndReset: false,
            };
          } else if (existing.status === 'archived') {
            wasAutoArchivedAndReset = true;
            previousArchivedConversationId = existing.conversationId;
          }
        }
      }
    }

    // Create a fresh website chat thread assigned to a persistent virtual Bangladeshi persona
    const nadia = this.getNamedAgentProfile('nadia');
    const assignedPersona = this.pickNextPersona(params.requestedPersonaId);
    const newConvId =
      params.requestedConversationId &&
      !this.state.websiteChats.some(
        (c) => c.conversationId === params.requestedConversationId,
      )
        ? params.requestedConversationId
        : `CONV-${nowMs.toString(36).toUpperCase()}-${crypto
            .randomBytes(2)
            .toString('hex')
            .toUpperCase()}`;

    const cleanTopic =
      sanitizeForSupportMessage(params.customerMessage).slice(0, 72) ||
      'DSLink Support';

    const initialGreetingMsg: WebsiteChatMessageItem = {
      id: 'welcome-msg',
      role: 'assistant',
      sender: 'assistant',
      isWelcomeGreeting: true,
      text: buildKbReadyWelcome(params.language),
      createdAt: nowIso,
      timestamp: nowIso,
      agentId: nadia.agentId,
      agentName: 'DSLink Support',
      displaySenderName: 'DSLink Support',
      agentRoleTitle: 'Knowledge Base',
      isAi: true,
      isAiGenerated: true,
    };

    const thread: WebsiteChatThreadRecord = {
      conversationId: newConvId,
      channel: 'website_chat',
      ownerAccountId: params.ownerAccountId,
      ownerBrowserSessionHash:
        params.ownerBrowserSessionHash ||
        this.hashBrowserSessionToken(`anon-${newConvId}`),
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      topic: cleanTopic,
      status: 'active',
      activeAgentId: 'nadia',
      activeAgentName: assignedPersona.name,
      activeAgentRoleTitle: assignedPersona.roleTitle,
      personaId: assignedPersona.id,
      personaName: assignedPersona.name,
      personaRoleTitle: assignedPersona.roleTitle,
      personaDepartment: assignedPersona.department,
      introducedAgents: ['nadia'],
      caseSummary: cleanTopic,
      troubleshootingStepsCompleted: [],
      internalRoutingLog: [],
      messages: [initialGreetingMsg],
      lastCustomerMessageAt: nowIso,
      lastActivityAt: nowIso,
      createdAt: nowIso,
    };

    this.state.websiteChats.unshift(thread);
    this.persistToDisk();

    return {
      thread,
      wasAutoArchivedAndReset,
      previousArchivedConversationId,
    };
  }

  private inferThreadLanguage(thread: WebsiteChatThreadRecord): 'bn' | 'en' {
    const msgs = Array.isArray(thread.messages) ? thread.messages : [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i];
      if ((m.role || m.sender) === 'user' && m.text) {
        return /[\u0980-\u09FF]/.test(String(m.text)) ? 'bn' : 'en';
      }
    }
    const welcome = msgs.find((m) => m.id === 'welcome-msg' || m.isWelcomeGreeting);
    if (welcome?.text) {
      return /[\u0980-\u09FF]/.test(String(welcome.text)) ? 'bn' : 'en';
    }
    return 'bn';
  }

  public isAgentCurrentlyInThread(thread: WebsiteChatThreadRecord): boolean {
    if (thread.status !== 'active') return false;
    const msgs = Array.isArray(thread.messages) ? thread.messages : [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i];
      if ((m.role || m.sender) !== 'system') continue;
      const id = String(m.id || '');
      const text = String(m.text || '');
      if (
        id.startsWith('SYS-LEAVE-') ||
        /left the chat|বের হয়েছেন|লিভ নিয়েছেন/i.test(text)
      ) {
        return false;
      }
      if (
        id.startsWith('SYS-JOIN-') ||
        /joined the chat|যুক্ত হয়েছেন|জয়েন করেছেন/i.test(text)
      ) {
        return true;
      }
    }
    return false;
  }

  public appendAgentSystemEvent(
    thread: WebsiteChatThreadRecord,
    eventType: 'joined' | 'left',
    language: 'bn' | 'en',
    nowMs = Date.now(),
  ): WebsiteChatMessageItem {
    const persona = this.getOrAssignThreadPersona(thread);
    const nowIso = new Date(nowMs).toISOString();
    const idPrefix = eventType === 'joined' ? 'SYS-JOIN' : 'SYS-LEAVE';
    const text =
      eventType === 'joined'
        ? language === 'en'
          ? `${persona.name} joined the chat`
          : `${persona.name} চ্যাটে যুক্ত হয়েছেন`
        : language === 'en'
        ? `${persona.name} left the chat · Send a message anytime to connect again`
        : `${persona.name} চ্যাট থেকে বের হয়েছেন · আবার মেসেজ দিলে সাপোর্ট এজেন্ট যুক্ত হবেন`;

    const sysMsg: WebsiteChatMessageItem = {
      id: `${idPrefix}-${nowMs.toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`,
      role: 'system',
      sender: 'system',
      text,
      createdAt: nowIso,
      timestamp: nowIso,
      staffName: persona.name,
      agentName: persona.name,
      displaySenderName: persona.name,
      agentRoleTitle: 'DSLink Customer Support',
      isAi: false,
      isAiGenerated: false,
    };

    thread.messages.push(sysMsg);
    thread.lastActivityAt = nowIso;
    return sysMsg;
  }

  /**
   * Appends a customer message and updates `lastCustomerMessageAt` (server timestamp).
   * If no support agent is currently in the chat, automatically joins the thread's assigned persona right after the user message.
   */
  public recordCustomerMessageOnWebsiteChat(params: {
    thread: WebsiteChatThreadRecord;
    messageText: string;
    language?: 'bn' | 'en';
    nowMs?: number;
  }): {
    userMessage: WebsiteChatMessageItem;
    agentJoinedEvent: WebsiteChatMessageItem | null;
  } {
    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const shouldAgentJoin = !this.isAgentCurrentlyInThread(params.thread);

    const item: WebsiteChatMessageItem = {
      id: `MSG-USR-${nowMs.toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`,
      role: 'user',
      sender: 'user',
      text: String(params.messageText || '').trim(),
      createdAt: nowIso,
      timestamp: nowIso,
    };
    params.thread.messages.push(item);
    params.thread.lastCustomerMessageAt = nowIso;
    params.thread.lastActivityAt = nowIso;

    let agentJoinedEvent: WebsiteChatMessageItem | null = null;
    if (shouldAgentJoin) {
      const eventLang: 'bn' | 'en' =
        params.language === 'en' || params.language === 'bn'
          ? params.language
          : /[\u0980-\u09FF]/.test(item.text)
          ? 'bn'
          : this.inferThreadLanguage(params.thread);
      agentJoinedEvent = this.appendAgentSystemEvent(
        params.thread,
        'joined',
        eventLang,
        nowMs + 1,
      );
    }

    if (
      !params.thread.topic ||
      params.thread.topic === 'DSLink Support' ||
      params.thread.topic === 'Starlink লাইভ সাপোর্ট' ||
      params.thread.topic === 'Starlink Live Support' ||
      /^(hello|hi|hey|হ্যালো|হাই|সালাম|আসসালামু আলাইকুম)$/i.test(params.thread.topic)
    ) {
      const candidateTopic = sanitizeForSupportMessage(params.messageText).slice(0, 72);
      if (candidateTopic.length >= 3) {
        params.thread.topic = candidateTopic;
      }
    }

    params.thread.caseSummary = [
      params.thread.topic,
      sanitizeForSupportMessage(params.messageText).slice(0, 140),
    ]
      .filter(Boolean)
      .join(' — ')
      .slice(0, 240);

    // Sync 5-minute website chat inactivity timer to Upstash Redis (non-blocking resilient fallback)
    const timeoutMs =
      this.state.teamSettings.websiteChatTimeoutMs ||
      WEBSITE_CHAT_INACTIVITY_TIMEOUT_MS;
    upstashRedis
      .touchWebsiteChatInactivityTimer(params.thread.conversationId, timeoutMs, nowIso)
      .catch(() => {});

    this.persistToDisk();
    return { userMessage: item, agentJoinedEvent };
  }

  /**
   * Appends an AI or Staff message WITHOUT resetting `lastCustomerMessageAt`.
   * Automated agent messages never restart the 5-minute customer inactivity timer.
   */
  public recordAgentOrStaffMessageOnWebsiteChat(params: {
    thread: WebsiteChatThreadRecord;
    text: string;
    agentId?: NamedAIAgentId;
    agentName: string;
    staffName?: string;
    agentRoleTitle: string;
    isAi: boolean;
    ticket?: DSLinkSupportTicketRecord;
    orderSummary?: any;
    toolExecuted?: any;
    dynamicCards?: any;
    nowMs?: number;
  }): WebsiteChatMessageItem {
    const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
    const threadPersona = this.getOrAssignThreadPersona(params.thread);
    const staffRoleTitle = params.isAi ? threadPersona.roleTitle : String(params.agentRoleTitle || '').trim();
    const cleanStaffName = params.isAi
      ? undefined
      : String(params.staffName || params.agentName || 'Support Agent')
          .replace(/\s+from\s+DSLink\s+Support$/i, '')
          .trim();
    const displaySenderName = params.isAi
      ? threadPersona.name
      : staffRoleTitle
      ? cleanStaffName || 'Support Agent'
      : formatStaffDisplaySenderName(params.staffName || params.agentName);

    const item: WebsiteChatMessageItem = {
      id: `MSG-AGT-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`,
      role: params.isAi ? 'assistant' : 'staff',
      sender: params.isAi ? 'assistant' : 'staff',
      text: String(params.text || '').trim(),
      createdAt: nowIso,
      timestamp: nowIso,
      agentId: params.agentId,
      agentName: displaySenderName,
      displaySenderName,
      staffName: cleanStaffName,
      agentRoleTitle: staffRoleTitle,
      isAi: params.isAi,
      isAiGenerated: params.isAi,
      ticket: params.ticket,
      orderSummary: params.orderSummary,
      toolExecuted: params.toolExecuted,
      dynamicCards: params.dynamicCards,
    };

    params.thread.messages.push(item);
    // Notice: we update lastActivityAt for sorting, NEVER lastCustomerMessageAt!
    params.thread.lastActivityAt = nowIso;

    if (params.agentId) {
      if (params.thread.activeAgentId !== params.agentId) {
        if (!Array.isArray(params.thread.internalRoutingLog)) {
          params.thread.internalRoutingLog = [];
        }
        params.thread.internalRoutingLog.push({
          timestamp: nowIso,
          fromAgentId: params.thread.activeAgentId,
          toAgentId: params.agentId,
          reason: params.agentRoleTitle,
        });
      }
      params.thread.activeAgentId = params.agentId;
      params.thread.activeAgentName = threadPersona.name;
      params.thread.activeAgentRoleTitle = threadPersona.roleTitle;
      if (!params.thread.introducedAgents.includes(params.agentId)) {
        params.thread.introducedAgents.push(params.agentId);
      }
    }

    if (params.ticket) {
      params.thread.linkedTicketId = params.ticket.ticketId;
      params.thread.linkedTicketStatus = params.ticket.status;
      params.thread.staffTakeoverActive = Boolean(
        params.ticket.staffTakeoverActive || params.ticket.aiPaused,
      );
    }

    this.persistToDisk();
    return item;
  }

  /**
   * Explicitly resumes an archived recent chat ("Continue chat") and resets its customer timer to now.
   */
  public continueArchivedWebsiteChat(params: {
    conversationId: string;
    ownerAccountId?: string;
    ownerBrowserSessionHash?: string;
    nowMs?: number;
  }): {
    ok: boolean;
    status?: number;
    error?: string;
    thread?: WebsiteChatThreadRecord;
  } {
    const thread = this.state.websiteChats.find(
      (c) =>
        c.conversationId === params.conversationId && c.status !== 'deleted',
    );
    if (!thread) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }

    const ownership = this.verifyChatThreadOwnership(thread, {
      ownerAccountId: params.ownerAccountId,
      ownerBrowserSessionHash: params.ownerBrowserSessionHash,
    });
    if (!ownership.allowed) {
      return { ok: false, status: 403, error: ownership.reason };
    }

    // Archive any other currently active chat for this same owner so the resumed thread becomes the active one
    const nowIso = new Date(params.nowMs ?? Date.now()).toISOString();
    for (const other of this.state.websiteChats) {
      if (
        other.conversationId !== thread.conversationId &&
        other.status === 'active' &&
        this.verifyChatThreadOwnership(other, {
          ownerAccountId: params.ownerAccountId,
          ownerBrowserSessionHash: params.ownerBrowserSessionHash,
        }).allowed
      ) {
        other.status = 'archived';
        other.archivedAt = nowIso;
      }
    }

    thread.status = 'active';
    thread.archivedAt = undefined;
    thread.lastCustomerMessageAt = nowIso;
    thread.lastActivityAt = nowIso;
    this.persistToDisk();

    return { ok: true, thread };
  }

  /**
   * Ends the current agent session cleanly by appending an agent-left system notice
   * and archiving the thread. Sending a new message later connects a support agent again.
   */
  public leaveWebsiteChatSession(params: {
    conversationId: string;
    ownerAccountId?: string;
    ownerBrowserSessionHash?: string;
    language?: 'bn' | 'en';
    nowMs?: number;
  }): {
    ok: boolean;
    status?: number;
    error?: string;
    thread?: WebsiteChatThreadRecord;
    leftEvent?: WebsiteChatMessageItem | null;
  } {
    const thread = this.state.websiteChats.find(
      (c) =>
        c.conversationId === params.conversationId && c.status !== 'deleted',
    );
    if (!thread) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }

    const ownership = this.verifyChatThreadOwnership(thread, {
      ownerAccountId: params.ownerAccountId,
      ownerBrowserSessionHash: params.ownerBrowserSessionHash,
    });
    if (!ownership.allowed) {
      return { ok: false, status: 403, error: ownership.reason };
    }

    const nowMs = params.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();
    let leftEvent: WebsiteChatMessageItem | null = null;
    if (this.isAgentCurrentlyInThread(thread)) {
      const lang: 'bn' | 'en' =
        params.language === 'en' || params.language === 'bn'
          ? params.language
          : this.inferThreadLanguage(thread);
      leftEvent = this.appendAgentSystemEvent(thread, 'left', lang, nowMs);
    }

    thread.status = 'archived';
    thread.archivedAt = nowIso;
    thread.lastActivityAt = nowIso;
    this.persistToDisk();

    return { ok: true, thread, leftEvent };
  }

  /**
   * Separate "Delete Chat" action for customers who want to remove a conversation from their history,
   * completely separate from the 5-minute auto-archive.
   * Never deletes or closes any linked support ticket in the support desk.
   */
  public deleteCustomerWebsiteChat(params: {
    conversationId: string;
    ownerAccountId?: string;
    ownerBrowserSessionHash?: string;
  }): {
    ok: boolean;
    status?: number;
    error?: string;
    deletedConversationId?: string;
  } {
    const thread = this.state.websiteChats.find(
      (c) =>
        c.conversationId === params.conversationId && c.status !== 'deleted',
    );
    if (!thread) {
      return { ok: false, status: 404, error: 'Conversation not found.' };
    }

    const ownership = this.verifyChatThreadOwnership(thread, {
      ownerAccountId: params.ownerAccountId,
      ownerBrowserSessionHash: params.ownerBrowserSessionHash,
    });
    if (!ownership.allowed) {
      return { ok: false, status: 403, error: ownership.reason };
    }

    thread.status = 'deleted';
    thread.deletedAt = new Date().toISOString();
    this.persistToDisk();

    return {
      ok: true,
      deletedConversationId: thread.conversationId,
    };
  }

  // ============================================================================
  // 4. STAFF TAKEOVER ON ESCALATED TICKETS (PAUSES AI REPLIES)
  // ============================================================================

  public linkTicketAndPauseAutomation(params: {
    thread: WebsiteChatThreadRecord;
    ticket: DSLinkSupportTicketRecord;
  }): void {
    const { thread, ticket } = params;
    thread.linkedTicketId = ticket.ticketId;
    thread.linkedTicketStatus = ticket.status;
    thread.staffTakeoverActive = true;
    ticket.staffTakeoverActive = true;
    ticket.aiPaused = true;
    ticket.humanHandoffRequested = true;
    this.persistToDisk();
  }

  public recordHumanExpertJoinedOnTicket(params: {
    ticket: DSLinkSupportTicketRecord;
    expertName: string;
    expertRoleTitle: string;
    department: string;
    initialReplyText?: string;
  }): WebsiteChatThreadRecord | undefined {
    const nowIso = new Date().toISOString();
    const { ticket, expertName, expertRoleTitle, department, initialReplyText } = params;
    const cleanName = String(expertName || 'Support Specialist')
      .replace(/\s+from\s+DSLink\s+Support$/i, '')
      .trim();
    const cleanRole =
      String(expertRoleTitle || '').trim() ||
      `${department || 'DSLink Support'} Expert`;

    const linkedThread = this.state.websiteChats.find(
      (c) =>
        c.linkedTicketId?.toUpperCase() === ticket.ticketId.toUpperCase() ||
        c.conversationId === ticket.conversationReference,
    );

    const joinText = 'Your specialized support expert has joined the conversation.';

    if (linkedThread) {
      linkedThread.linkedTicketId = ticket.ticketId;
      linkedThread.linkedTicketStatus = ticket.status;
      linkedThread.staffTakeoverActive = true;
      linkedThread.staffTakeoverBy = cleanName;
      linkedThread.lastActivityAt = nowIso;

      const alreadyLoggedJoin = linkedThread.messages.some(
        (m) =>
          (m.role === 'system' || m.sender === 'system') &&
          m.ticketId === ticket.ticketId &&
          m.staffName === cleanName,
      );

      if (!alreadyLoggedJoin) {
        linkedThread.messages.push({
          id: `SYS-JOIN-${Date.now().toString(36).toUpperCase()}`,
          role: 'system',
          sender: 'system',
          text: joinText,
          createdAt: nowIso,
          timestamp: nowIso,
          agentName: cleanName,
          staffName: cleanName,
          displaySenderName: cleanName,
          agentRoleTitle: cleanRole,
          ticketId: ticket.ticketId,
          isAi: false,
          isAiGenerated: false,
        });
      }

      if (initialReplyText && initialReplyText.trim()) {
        this.recordAgentOrStaffMessageOnWebsiteChat({
          thread: linkedThread,
          text: initialReplyText.trim(),
          agentName: cleanName,
          staffName: cleanName,
          agentRoleTitle: cleanRole,
          isAi: false,
          ticket,
        });
      }
    }

    const alreadyInHistory = ticket.conversationHistory.some(
      (h) =>
        (h.sender === 'system' || h.role === 'system') &&
        h.text === joinText &&
        h.staffName === cleanName,
    );
    if (!alreadyInHistory) {
      ticket.conversationHistory.push({
        id: `SYS-JOIN-${Date.now().toString(36).toUpperCase()}`,
        sender: 'system',
        role: 'system',
        senderName: cleanName,
        staffName: cleanName,
        text: joinText,
        timestamp: nowIso,
      });
    }

    if (initialReplyText && initialReplyText.trim()) {
      ticket.conversationHistory.push({
        id: `STAFF-${Date.now().toString(36).toUpperCase()}`,
        sender: 'staff',
        role: 'staff',
        senderName: cleanName,
        staffName: cleanName,
        text: initialReplyText.trim(),
        timestamp: nowIso,
      });
    }

    this.persistToDisk();
    return linkedThread;
  }

  public setTicketStaffTakeover(params: {
    ticket: DSLinkSupportTicketRecord;
    active: boolean;
    staffActor: string;
    agentRoleTitle?: string;
    staffReplyText?: string;
  }): DSLinkSupportTicketRecord {
    const nowIso = new Date().toISOString();
    const { ticket, active, staffActor, agentRoleTitle, staffReplyText } = params;
    const cleanStaffName = String(staffActor || 'Support Agent')
      .replace(/\s+from\s+DSLink\s+Support$/i, '')
      .trim();
    const resolvedRoleTitle =
      String(agentRoleTitle || ticket.assignedAgentRoleTitle || '').trim() ||
      (ticket.assignedDepartment ? `${ticket.assignedDepartment} Expert` : '');
    const staffDisplaySender = resolvedRoleTitle
      ? cleanStaffName
      : formatStaffDisplaySenderName(cleanStaffName);

    ticket.staffTakeoverActive = active;
    ticket.aiPaused = active;
    if (active) {
      ticket.staffTakeoverBy = cleanStaffName;
      ticket.staffTakeoverAt = nowIso;
      ticket.humanAgentAccepted = true;
      ticket.humanAgentAcceptedAt = ticket.humanAgentAcceptedAt || nowIso;
      ticket.handoffStatus = 'staff_takeover_active';
      ticket.status = 'In Progress';
      ticket.assignedAgent = cleanStaffName;
      ticket.assignedAgentName = cleanStaffName;
      if (resolvedRoleTitle) {
        ticket.assignedAgentRoleTitle = resolvedRoleTitle;
      }
    } else {
      ticket.handoffStatus =
        ticket.status === 'Resolved' || ticket.status === 'Closed'
          ? 'resolved'
          : 'ticket_created';
    }
    ticket.updatedAt = nowIso;

    ticket.handoffEvents.push({
      timestamp: nowIso,
      channel: 'admin_dashboard',
      actor: 'human_agent',
      note: active
        ? `Staff takeover active by ${cleanStaffName}. Automated replies paused on ticket ${ticket.ticketId}.`
        : `Staff takeover released by ${cleanStaffName}. Automated support resumed on ticket ${ticket.ticketId}.`,
    });

    // Sync with any linked website chat thread
    const linkedThread = this.state.websiteChats.find(
      (c) =>
        c.linkedTicketId?.toUpperCase() === ticket.ticketId.toUpperCase() ||
        c.conversationId === ticket.conversationReference,
    );

    if (linkedThread) {
      linkedThread.linkedTicketId = ticket.ticketId;
      linkedThread.linkedTicketStatus = ticket.status;
      linkedThread.staffTakeoverActive = active;
      linkedThread.staffTakeoverBy = active ? cleanStaffName : undefined;

      if (staffReplyText && staffReplyText.trim()) {
        this.recordAgentOrStaffMessageOnWebsiteChat({
          thread: linkedThread,
          text: staffReplyText.trim(),
          agentName: staffDisplaySender,
          staffName: cleanStaffName,
          agentRoleTitle: resolvedRoleTitle,
          isAi: false,
          ticket,
        });
      }
    }

    if (staffReplyText && staffReplyText.trim()) {
      ticket.conversationHistory.push({
        id: `STAFF-${Date.now().toString(36).toUpperCase()}`,
        sender: 'staff',
        role: 'staff',
        senderName: cleanStaffName,
        staffName: cleanStaffName,
        text: staffReplyText.trim(),
        timestamp: nowIso,
      });
    }

    this.persistToDisk();
    return ticket;
  }

  // ============================================================================
  // 5. PERSISTENT BACKGROUND WORKER, ARIF (AI DEVELOPER) & FARAH (AI CEO)
  // ============================================================================

  /**
   * Restores unfinished (`queued` or `running`) jobs on worker startup or restart
   * so queued work is never lost and duplicate execution is prevented via `idempotencyKey`.
   */
  public restoreUnfinishedJobsOnStartup(): {
    restoredCount: number;
    restoredJobIds: string[];
  } {
    const restoredJobIds: string[] = [];
    const nowIso = new Date().toISOString();

    for (const job of this.state.backgroundJobs) {
      if (job.status === 'running' || job.status === 'queued') {
        if (
          job.idempotencyKey &&
          this.state.processedIdempotencyKeys.includes(job.idempotencyKey)
        ) {
          job.status = 'completed';
          job.completedAt = nowIso;
          job.resultSummary = 'Already completed before restart (idempotency verified).';
        } else {
          job.status = 'queued';
          job.restoredAfterRestart = true;
          restoredJobIds.push(job.jobId);
        }
      }
    }

    if (restoredJobIds.length > 0) {
      this.state.workerStatus.restoredUnfinishedJobsCount += restoredJobIds.length;
      this.persistToDisk();
    }

    return {
      restoredCount: restoredJobIds.length,
      restoredJobIds,
    };
  }

  public enqueueBackgroundJob(params: {
    jobType: AIOpsBackgroundJobRecord['jobType'];
    idempotencyKey: string;
    agentId: NamedAIAgentId;
    payloadSummary: string;
    executeNow?: boolean;
    simulateStorefrontOffline?: boolean;
  }): {
    job: AIOpsBackgroundJobRecord;
    deduplicated: boolean;
  } {
    const cleanKey = String(params.idempotencyKey || '').trim();
    const existing = this.state.backgroundJobs.find(
      (j) => j.idempotencyKey === cleanKey,
    );
    if (existing) {
      this.state.workerStatus.deduplicatedJobsCount += 1;
      this.persistToDisk();
      return { job: existing, deduplicated: true };
    }

    const nowIso = new Date().toISOString();
    const job: AIOpsBackgroundJobRecord = {
      jobId: `JOB-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`,
      jobType: params.jobType,
      idempotencyKey: cleanKey,
      agentId: params.agentId,
      status: 'queued',
      payloadSummary: params.payloadSummary,
      attempts: 0,
      maxAttempts: 3,
      processedWhileStorefrontOffline:
        Boolean(params.simulateStorefrontOffline) ||
        this.state.workerStatus.storefrontOfflineSimulated,
      restoredAfterRestart: false,
      createdAt: nowIso,
    };

    this.state.backgroundJobs.unshift(job);
    if (params.executeNow !== false) {
      this.processSingleBackgroundJob(job);
    } else {
      this.persistToDisk();
    }

    return { job, deduplicated: false };
  }

  private processSingleBackgroundJob(job: AIOpsBackgroundJobRecord): void {
    if (this.state.processedIdempotencyKeys.includes(job.idempotencyKey)) {
      job.status = 'completed';
      job.completedAt = new Date().toISOString();
      job.resultSummary = 'Deduplicated by idempotency lock (prevented duplicate execution).';
      this.persistToDisk();
      return;
    }

    const nowIso = new Date().toISOString();
    job.status = 'running';
    job.startedAt = nowIso;
    job.attempts += 1;
    job.processedWhileStorefrontOffline =
      job.processedWhileStorefrontOffline ||
      this.state.workerStatus.storefrontOfflineSimulated;

    if (job.jobType === 'chat_timeout_archive') {
      const sweep = this.runWebsiteChatInactivityArchiveSweep();
      job.resultSummary = `Archived ${sweep.archivedCount} inactive website chat(s) (>= 5m idle) without closing linked tickets.`;
    } else {
      const agent = this.getNamedAgentProfile(job.agentId);
      job.resultSummary = `Processed by ${agent.name} (${agent.roleTitleEn}) on persistent background worker${
        job.processedWhileStorefrontOffline ? ' [Storefront Offline Mode]' : ''
      }.`;
    }

    job.status = 'completed';
    job.completedAt = new Date().toISOString();
    this.state.processedIdempotencyKeys.push(job.idempotencyKey);
    this.persistToDisk();
  }

  public processPendingBackgroundJobs(options?: {
    simulateWorkerRestartFirst?: boolean;
    simulateStorefrontOffline?: boolean;
  }): {
    restoredBeforeRun: number;
    processedCount: number;
    archivedChatsCount: number;
    storefrontOfflineMode: boolean;
    jobs: AIOpsBackgroundJobRecord[];
  } {
    if (typeof options?.simulateStorefrontOffline === 'boolean') {
      this.state.workerStatus.storefrontOfflineSimulated =
        options.simulateStorefrontOffline;
    }

    let restoredBeforeRun = 0;
    if (options?.simulateWorkerRestartFirst) {
      const res = this.restoreUnfinishedJobsOnStartup();
      restoredBeforeRun = res.restoredCount;
    }

    const sweep = this.runWebsiteChatInactivityArchiveSweep();
    let processedCount = 0;

    for (const job of this.state.backgroundJobs) {
      if (job.status === 'queued' || job.status === 'running') {
        this.processSingleBackgroundJob(job);
        processedCount += 1;
      }
    }

    this.state.workerStatus.lastHeartbeatAt = new Date().toISOString();
    this.persistToDisk();

    return {
      restoredBeforeRun,
      processedCount,
      archivedChatsCount: sweep.archivedCount,
      storefrontOfflineMode: this.state.workerStatus.storefrontOfflineSimulated,
      jobs: this.state.backgroundJobs.slice(0, 50),
    };
  }

  /**
   * Arif, AI Developer:
   * Monitors application errors and prepares draft fixes.
   * Strictly requires Owner Approval before any production change is applied.
   */
  public recordArifApplicationErrorDraftFix(params: {
    errorReference?: string;
    routeOrComponent: string;
    errorMessage: string;
    proposedFixSummaryBn?: string;
    proposedFixSummaryEn?: string;
    proposedPatchPreview?: string;
    createOwnerApproval: (req: {
      type: 'production_code_fix';
      referenceId: string;
      requestedByAgent: 'management';
      reason: string;
      amountBdt?: number;
    }) => OwnerApprovalRequestRecord;
  }): {
    draftFix: ArifErrorDraftFixRecord;
    ownerApproval: OwnerApprovalRequestRecord;
  } {
    const arif = this.getNamedAgentProfile('arif');
    const nowIso = new Date().toISOString();
    const fixId = `FIX-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const errorReference =
      String(params.errorReference || '').trim() ||
      `ERR-${Date.now().toString(36).toUpperCase()}`;

    const proposedFixSummaryBn =
      params.proposedFixSummaryBn ||
      `${arif.name} (${arif.roleTitleBn}) "${params.routeOrComponent}"-এর ত্রুটি বিশ্লেষণ করে একটি ড্রাফট ফিক্স প্রস্তুত করেছেন। প্রোডাকশনে প্রয়োগের জন্য ওনার অ্যাপ্রুভাল প্রয়োজন।`;
    const proposedFixSummaryEn =
      params.proposedFixSummaryEn ||
      `${arif.name} (${arif.roleTitleEn}) analyzed the exception in "${params.routeOrComponent}" and prepared a guarded draft fix. Requires Owner Approval before production deployment.`;

    const ownerApproval = params.createOwnerApproval({
      type: 'production_code_fix',
      referenceId: fixId,
      requestedByAgent: 'management',
      reason: `[${arif.name} — ${arif.roleTitleEn}] Production fix approval required for ${errorReference} on ${params.routeOrComponent}: ${proposedFixSummaryEn}`,
    });

    const draftFix: ArifErrorDraftFixRecord = {
      fixId,
      errorReference,
      routeOrComponent: params.routeOrComponent,
      errorMessage: params.errorMessage,
      rootCauseAnalysis: `Detected runtime exception in ${params.routeOrComponent} (${params.errorMessage}). Prepared null-safe fallback and configuration check.`,
      proposedFixSummaryBn,
      proposedFixSummaryEn,
      proposedPatchPreview:
        params.proposedPatchPreview ||
        `// Draft Fix ${fixId} prepared by ${arif.name} (${arif.roleTitleEn})\n// Target: ${params.routeOrComponent}\n// Status: Awaiting Owner Approval (${ownerApproval.approvalId})`,
      status: 'pending_owner_approval',
      ownerApprovalId: ownerApproval.approvalId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.state.arifDraftFixes.unshift(draftFix);
    this.persistToDisk();

    return { draftFix, ownerApproval };
  }

  public syncArifDraftFixWithOwnerApproval(
    approvalId: string,
    decision: 'approved' | 'rejected',
    ownerEmail: string,
  ): ArifErrorDraftFixRecord | undefined {
    const found = this.state.arifDraftFixes.find(
      (f) => f.ownerApprovalId === approvalId || f.fixId === approvalId,
    );
    if (!found) return undefined;
    found.status =
      decision === 'approved' ? 'approved_for_production' : 'rejected';
    found.approvedByOwner = ownerEmail;
    found.updatedAt = new Date().toISOString();
    this.persistToDisk();
    return found;
  }

  /**
   * Farah, AI CEO:
   * Coordinates agents and sends the owner daily summaries of sales, orders,
   * support, inventory, and operational failures.
   */
  public generateFarahDailyCeoSummary(params: {
    confirmedOrdersCount: number;
    confirmedRevenueBdt: number;
    openSupportTicketsCount: number;
    specialistHandoffsCount: number;
    staffTakeoversCount: number;
    lowStockSkusCount: number;
    failedJobsOrExceptionsCount: number;
    pendingOwnerApprovalsCount: number;
  }): FarahDailyCeoSummaryRecord {
    const farah = this.getNamedAgentProfile('farah');
    const nowIso = new Date().toISOString();
    const date = nowIso.slice(0, 10);

    const headlineBn = `${farah.name} (${farah.roleTitleBn}) দৈনিক অপারেশন রিপোর্ট (${date}): মোট কনফার্মড অর্ডার ${params.confirmedOrdersCount}টি (৳${params.confirmedRevenueBdt.toLocaleString('en-US')}), ওপেন সাপোর্ট টিকিট ${params.openSupportTicketsCount}টি, বিশেষজ্ঞ হ্যান্ডঅফ ${params.specialistHandoffsCount}টি, স্টাফ টেকওভার ${params.staffTakeoversCount}টি, লো-স্টক সতর্কতা ${params.lowStockSkusCount}টি এবং ওনার অ্যাপ্রুভাল অপেক্ষমাণ ${params.pendingOwnerApprovalsCount}টি।`;
    const headlineEn = `${farah.name} (${farah.roleTitleEn}) Daily Executive Summary (${date}): ${params.confirmedOrdersCount} confirmed orders (৳${params.confirmedRevenueBdt.toLocaleString('en-US')}), ${params.openSupportTicketsCount} open support tickets, ${params.specialistHandoffsCount} specialist WhatsApp handoffs, ${params.staffTakeoversCount} active staff takeovers, ${params.lowStockSkusCount} low-stock SKUs, ${params.failedJobsOrExceptionsCount} operational failures, and ${params.pendingOwnerApprovalsCount} pending owner approvals.`;

    const summary: FarahDailyCeoSummaryRecord = {
      summaryId: `CEO-${Date.now().toString(36).toUpperCase()}`,
      date,
      generatedByAgent: `${farah.name} (${farah.roleTitleEn})`,
      headlineBn,
      headlineEn,
      metrics: params,
      generatedAt: nowIso,
    };

    this.state.farahDailySummaries.unshift(summary);
    if (this.state.farahDailySummaries.length > 30) {
      this.state.farahDailySummaries.length = 30;
    }
    this.persistToDisk();
    return summary;
  }

  public getDashboardSnapshot(allTickets: DSLinkSupportTicketRecord[]) {
    this.runWebsiteChatInactivityArchiveSweep();
    const specialistHandoffs = allTickets.filter(
      (t) =>
        t.status === 'Waiting for Support Agent' ||
        t.status === 'Agent Assigned' ||
        t.status === 'In Progress' ||
        t.status === 'Waiting for Customer' ||
        t.status === 'Investigating' ||
        t.status === 'Awaiting Human Support' ||
        t.status === 'WhatsApp Handoff Initiated' ||
        t.status === 'Human Support In Progress' ||
        t.staffTakeoverActive,
    );

    return {
      teamSettings: this.state.teamSettings,
      workerStatus: this.state.workerStatus,
      backgroundJobs: this.state.backgroundJobs.slice(0, 60),
      arifDraftFixes: this.state.arifDraftFixes.slice(0, 30),
      farahDailySummaries: this.state.farahDailySummaries.slice(0, 15),
      specialistHandoffs: specialistHandoffs.slice(0, 50),
      websiteChatsCount: {
        active: this.state.websiteChats.filter((c) => c.status === 'active').length,
        archived: this.state.websiteChats.filter((c) => c.status === 'archived').length,
        deleted: this.state.websiteChats.filter((c) => c.status === 'deleted').length,
      },
    };
  }

  /**
   * Builds a specialist WhatsApp handoff payload for an escalated ticket using the configurable
   * specialist WhatsApp number (`+880 1326-370218` initial default) and containing ONLY
   * the ticket ID and short non-sensitive issue category in the URL-encoded query string.
   */
  public applySpecialistHandoffConfigToTicket(
    ticket: DSLinkSupportTicketRecord,
    language: 'bn' | 'en',
    assignedQueue?: string,
  ): {
    ticket: DSLinkSupportTicketRecord;
    escalationAnnouncementText: string;
    whatsappButtonLabelBn: string;
    whatsappButtonLabelEn: string;
  } {
    const settings = this.state.teamSettings;

    // Never overwrite unassigned tickets with a fake/AI agent name.
    // Only keep assignedAgentName if a real verified human agent is assigned.
    if (!ticket.assignedAgentId && ticket.assignedAgent === 'Unassigned') {
      ticket.assignedAgentName = undefined;
      ticket.assignedAgentRoleTitle = undefined;
    }
    ticket.assignedQueue =
      assignedQueue ||
      ticket.assignedDepartment ||
      ticket.assignedQueue ||
      'Starlink Technical Support';
    ticket.specialistWhatsappDisplay = settings.specialistWhatsappDisplay;
    ticket.specialistWhatsappDigits = settings.specialistWhatsappDigits;
    if (!ticket.handoffStatus || ticket.handoffStatus === 'not_escalated') {
      ticket.handoffStatus = 'ticket_created';
    }

    ticket.whatsappUrl = buildSupportTicketWhatsAppUrl({
      ticketId: ticket.ticketId,
      customerName: ticket.customerName,
      issueCategory: ticket.issueCategory as DSLinkSupportIssueCategory,
      issueSummary: ticket.issueSummary,
      troubleshootingPerformed: ticket.troubleshootingPerformed,
      specialistWhatsappDigits: settings.specialistWhatsappDigits,
    });

    const escalationAnnouncementText = buildHumanEscalationAnnouncementText(
      ticket.ticketId,
      language,
      settings.specialistWhatsappDisplay,
    );

    return {
      ticket,
      escalationAnnouncementText,
      whatsappButtonLabelBn: 'বিশেষজ্ঞ টিমকে WhatsApp করুন',
      whatsappButtonLabelEn: 'WhatsApp Specialist Team',
    };
  }
}

export const liveSupportCoordinator = new LiveSupportCoordinatorRuntime();
