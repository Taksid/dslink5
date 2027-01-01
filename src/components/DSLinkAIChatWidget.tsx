import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  MoreVertical,
  Paperclip,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { OFFICIAL_HEADER_LOGO_URL } from '../lib/domainShared';
import { formatBdt } from '../lib/knowledgeBaseConfig';
import type {
  DSLinkAIChatOrderSummary,
  DSLinkAIChatResponsePayload,
  DSLinkDynamicChatCards,
} from '../lib/knowledgeBaseServer';
import type {
  DSLinkClientActionDirective,
  DSLinkSupportConversationTurn,
  DSLinkSupportTicketRecord,
  DSLinkSupportTicketStatus,
} from '../lib/supportTicketTypes';
import { addItemToCart, clearCart } from '../lib/cartStore';
import { OPEN_DSLINK_AI_CHAT_EVENT } from '../lib/chatEvents';
import {
  VIRTUAL_SUPPORT_PERSONAS,
  buildVirtualPersonaWelcome,
  getVirtualAgentPersonaById,
  pickRandomVirtualAgentPersona,
  type VirtualAgentPersona,
} from '../lib/humanSupportTeam';

const SUPPORT_BROWSER_SESSION_TOKEN_KEY = 'dslink_chat_session_token_v1';
const SUPPORT_LANG_STORAGE_KEY = 'dslink_support_lang_v1';

export const AUTOMATED_SENDER_LABEL = VIRTUAL_SUPPORT_PERSONAS[0].name;

export const WELCOME_GREETING_BN = buildVirtualPersonaWelcome(
  VIRTUAL_SUPPORT_PERSONAS[0].name,
  'bn',
);

export const WELCOME_GREETING_EN = buildVirtualPersonaWelcome(
  VIRTUAL_SUPPORT_PERSONAS[0].name,
  'en',
);

export const CHAT_UI_STRINGS = {
  bn: {
    chatTitle: 'DSLink Support',
    welcome: WELCOME_GREETING_BN,
    newChat: 'নতুন চ্যাট',
    recentChats: 'Recent Chats',
    endChat: 'এজেন্ট লিভ / চ্যাট শেষ করুন',
    languageLabel: 'ভাষা: বাংলা',
    switchLangAction: 'English-এ পরিবর্তন করুন',
    continueChat: 'Continue chat',
    deleteChat: 'Delete Chat',
    inputPlaceholder: 'আপনার প্রশ্ন লিখুন...',
    inputPlaceholderWaiting: 'এজেন্টের জন্য আরও তথ্য লিখুন...',
    send: 'পাঠান',
    stop: 'বন্ধ করুন',
    retry: 'আবার চেষ্টা',
    attach: 'ফাইল যুক্ত করুন',
    copy: 'কপি',
    copied: 'কপি হয়েছে',
    regenerate: 'নতুন উত্তর',
    jumpToLatest: 'নিচে যান',
    quickPromptsTitle: 'এক ট্যাপে জানতে চাইলে বেছে নিন',
    quickPrompts: [
      {
        id: 'kits-price',
        label: 'Starlink কিট ও দাম জানুন',
        prompt: 'Starlink কিটগুলোর বর্তমান দাম কত?',
      },
      {
        id: 'monthly-plans',
        label: 'মাসিক প্ল্যান ও স্পিড',
        prompt: 'Starlink-এর মাসিক ইন্টারনেট প্ল্যান ও চার্জ কত?',
      },
      {
        id: 'rental-info',
        label: 'মাসিক ভাড়া (Rental) নিয়ম',
        prompt: 'Starlink Rental নেওয়ার নিয়ম ও খরচ কত?',
      },
      {
        id: 'order-delivery',
        label: 'ডেলিভারি ও অর্ডার নিয়ম',
        prompt: 'ডেলিভারি সময় কতদিন এবং কীভাবে অর্ডার করব?',
      },
    ],
    errorDefault:
      'সংযোগে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    checkoutButton: 'চেকআউট করুন',
    whatsappButton: 'WhatsApp-এ সাপোর্টে যোগাযোগ করুন',
  },
  en: {
    chatTitle: 'DSLink Support',
    welcome: WELCOME_GREETING_EN,
    newChat: 'New Chat',
    recentChats: 'Recent Chats',
    endChat: 'End chat (agent leaves)',
    languageLabel: 'Language: English',
    switchLangAction: 'Switch to বাংলা',
    continueChat: 'Continue chat',
    deleteChat: 'Delete Chat',
    inputPlaceholder: 'Ask anything about Starlink...',
    inputPlaceholderWaiting: 'Add extra details for the agent...',
    send: 'Send',
    stop: 'Stop',
    retry: 'Retry',
    attach: 'Attach file',
    copy: 'Copy',
    copied: 'Copied',
    regenerate: 'Retry',
    jumpToLatest: 'Latest',
    quickPromptsTitle: 'Tap a quick topic to start',
    quickPrompts: [
      {
        id: 'kits-price',
        label: 'Starlink Kits & Prices',
        prompt: 'What are the current Starlink kit prices?',
      },
      {
        id: 'monthly-plans',
        label: 'Monthly Plans & Speed',
        prompt: 'What are the monthly Starlink plans and speeds?',
      },
      {
        id: 'rental-info',
        label: 'Starlink Rental Info',
        prompt: 'How does Starlink monthly rental work and what is the fee?',
      },
      {
        id: 'order-delivery',
        label: 'Order & Delivery Time',
        prompt: 'How do I place an order and how long does delivery take?',
      },
    ],
    errorDefault: 'Temporary connection issue. Please try again.',
    checkoutButton: 'Proceed to Checkout',
    whatsappButton: 'Contact Support on WhatsApp',
  },
};

export function detectBrowserPreferredLanguage(): 'bn' | 'en' {
  if (typeof window === 'undefined') {
    return 'bn';
  }
  try {
    const saved = window.localStorage.getItem(SUPPORT_LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'bn') {
      return saved;
    }
  } catch {
    // ignore storage read error
  }
  return 'bn';
}

export function getOrCreateBrowserChatSessionToken(): string {
  if (typeof window === 'undefined') return 'server-render-token';
  try {
    const existing = window.localStorage.getItem(
      SUPPORT_BROWSER_SESSION_TOKEN_KEY,
    );
    if (existing && existing.trim().length >= 12) {
      return existing.trim();
    }
    const generated = `BCHAT-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(SUPPORT_BROWSER_SESSION_TOKEN_KEY, generated);
    document.cookie = `dslink_chat_session=${encodeURIComponent(
      generated,
    )}; Path=/; Max-Age=2592000; SameSite=Lax`;
    return generated;
  } catch {
    return `BCHAT-FALLBACK-${Date.now().toString(36)}`;
  }
}

export function getSignedInCustomerAccountId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const directId = window.localStorage.getItem('dslink_customer_account_id');
    if (directId && directId.trim()) return directId.trim();
    const rawUser =
      window.localStorage.getItem('dslink_customer_user') ||
      window.localStorage.getItem('dslink_auth_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return String(parsed.id);
      if (parsed?.email) return String(parsed.email);
    }
  } catch {
    // ignore
  }
  return undefined;
}

function isStandalonePwaMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
  } catch {
    return false;
  }
}

function formatStaffDisplayLabel(rawName?: string): string {
  const clean = String(rawName || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+from\s+DSLink\s+Support$/i, '')
    .trim();
  if (!clean) return 'Support Agent from DSLink Support';
  const base = clean.includes('@') ? clean.split('@')[0] : clean;
  return `${base} from DSLink Support`;
}

function stripLegacyAiPrefixForRender(raw: string): string {
  return String(raw || '')
    .replace(/^আমি DEVSPARK LINK \(DSLink\)-এর AI সহকারী।\s*/i, '')
    .replace(/^আমি DEVSPARK LINK \(DSLink\)-এর সাপোর্ট সহকারী।\s*/i, '')
    .replace(/^I am DEVSPARK LINK \(DSLink\)'s AI Assistant\.\s*/i, '')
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

function isLeftSystemMessage(msg: ChatMessageItem): boolean {
  if (msg.sender !== 'system') return false;
  return (
    String(msg.id || '').startsWith('SYS-LEAVE-') ||
    /left the chat|বের হয়েছেন|লিভ নিয়েছেন/i.test(String(msg.text || ''))
  );
}

function isJoinSystemMessage(msg: ChatMessageItem): boolean {
  if (msg.sender !== 'system') return false;
  return (
    String(msg.id || '').startsWith('SYS-JOIN-') ||
    /joined the chat|যুক্ত হয়েছেন|জয়েন করেছেন/i.test(String(msg.text || ''))
  );
}

function isAgentCurrentlyJoined(
  msgs: ChatMessageItem[],
  status?: 'active' | 'archived',
): boolean {
  if (status === 'archived') return false;
  for (let i = msgs.length - 1; i >= 0; i -= 1) {
    const m = msgs[i];
    if (m.sender !== 'system') continue;
    if (isLeftSystemMessage(m)) return false;
    if (isJoinSystemMessage(m)) return true;
  }
  return false;
}

function isWelcomeGreetingText(text: string): boolean {
  const t = String(text || '').trim();
  if (!t) return false;
  return (
    t === KB_READY_WELCOME_BN ||
    t === KB_READY_WELCOME_EN ||
    t === WELCOME_GREETING_BN ||
    t === WELCOME_GREETING_EN ||
    /^হ্যালো!\s*DSLink\s*সাপোর্ট\s*নলেজ\s*বেসে\s*স্বাগতম/.test(t) ||
    /^Hi!\s*Welcome\s*to\s*DSLink\s*Support\s*Knowledge\s*Base/i.test(t) ||
    /^হ্যালো!\s*আমি\s+.+,\s*DSLink Customer Support থেকে বলছি[।.]/.test(t) ||
    /^Hi!\s*I'm\s+.+\s+from\s+DSLink Customer Support\./i.test(t) ||
    /^হ্যালো!\s*আমি DSLink AI Support/.test(t) ||
    /^Hello!\s*I am DSLink AI Support/.test(t) ||
    /^হ্যালো,\s*আমি\s+Nadia,\s*DSLink(?:-এর\s+AI\s*লাইভ\s*সাপোর্ট|\s+Support\s+থেকে)[।.]\s*(?:কী\s+সমস্যা\s+হচ্ছে\s+বলবেন|কীভাবে\s+সাহায্য\s+করতে\s+পারি)\??$/i.test(
      t,
    ) ||
    /^Hello,\s*I(?:'m| am)\s+Nadia,?\s*(?:from\s+DSLink\s+Support|DSLink(?:'s)?\s+AI\s+Live\s+Support)\.\s*How can I help you(?: today)?\?$/i.test(
      t,
    )
  );
}

export interface ChatAttachmentMeta {
  name: string;
  sizeBytes: number;
  mimeType: string;
}

export interface ChatMessageItem {
  id: string;
  sender: 'assistant' | 'user' | 'staff' | 'system';
  senderLabel?: string;
  staffName?: string;
  agentRoleTitle?: string;
  text: string;
  timestamp: string;
  isWelcomeGreeting?: boolean;
  isStreaming?: boolean;
  hasError?: boolean;
  promptText?: string;
  orderSummary?: DSLinkAIChatOrderSummary;
  ticket?: DSLinkSupportTicketRecord;
  dynamicCards?: DSLinkDynamicChatCards;
  attachment?: ChatAttachmentMeta;
}

export interface SupportConversationSession {
  id: string;
  title: string;
  persona: VirtualAgentPersona;
  status?: 'active' | 'archived';
  lastCustomerMessageAt?: string;
  updatedAt: string;
  linkedTicketId?: string;
  linkedTicketStatus?: string;
  linkedTicket?: DSLinkSupportTicketRecord | null;
  showTicket?: boolean;
  explicitTicketLookup?: boolean;
  staffTakeoverActive?: boolean;
  staffTakeoverBy?: string;
  messages: ChatMessageItem[];
}

export interface RecentServerChatSummary {
  conversationId: string;
  topic: string;
  status: 'active' | 'archived';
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
}

function resolvePersonaFromServerData(
  personaObj?: any,
  personaId?: string | null,
  personaName?: string | null,
): VirtualAgentPersona {
  if (personaObj && personaObj.id && personaObj.name) {
    const matched = getVirtualAgentPersonaById(personaObj.id);
    if (matched) return matched;
  }
  const byId = getVirtualAgentPersonaById(personaId);
  if (byId) return byId;
  if (personaName) {
    const byName = VIRTUAL_SUPPORT_PERSONAS.find(
      (p) => p.name.toLowerCase() === String(personaName).toLowerCase(),
    );
    if (byName) return byName;
  }
  return VIRTUAL_SUPPORT_PERSONAS[0];
}

function createInitialWelcomeMessage(
  lang: 'bn' | 'en',
  _persona: VirtualAgentPersona,
): ChatMessageItem {
  return {
    id: 'welcome-msg',
    sender: 'assistant',
    senderLabel: 'DSLink Support',
    agentRoleTitle: 'Knowledge Base',
    isWelcomeGreeting: true,
    text: buildKbReadyWelcome(lang),
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

function createFreshSession(
  lang: 'bn' | 'en',
  excludePersonaId?: string | null,
): SupportConversationSession {
  const persona = pickRandomVirtualAgentPersona(excludePersonaId);
  const id = `CONV-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  return {
    id,
    title: lang === 'bn' ? 'নতুন চ্যাট' : 'New Chat',
    persona,
    status: 'active',
    updatedAt: new Date().toISOString(),
    linkedTicketId: undefined,
    linkedTicketStatus: undefined,
    linkedTicket: null,
    showTicket: false,
    explicitTicketLookup: false,
    staffTakeoverActive: false,
    staffTakeoverBy: undefined,
    messages: [createInitialWelcomeMessage(lang, persona)],
  };
}

function isConfirmedActiveTicketForConversation(
  ticket: DSLinkSupportTicketRecord | null | undefined,
  conversationId: string,
  messages: ChatMessageItem[],
  allowExplicitLookup = false,
): ticket is DSLinkSupportTicketRecord {
  if (!ticket) return false;
  if (!ticket.ticketId || !ticket.status || !ticket.createdAt) return false;
  if (ticket.createdSuccessfully !== true) return false;
  if (
    ticket.status === 'Resolved' ||
    ticket.status === 'Closed' ||
    ticket.status === 'AI Resolved'
  ) {
    return false;
  }
  if (
    !allowExplicitLookup &&
    ticket.conversationReference &&
    conversationId &&
    ticket.conversationReference !== conversationId
  ) {
    return false;
  }
  const hasCustomerMessage = messages.some(
    (m) => m.sender === 'user' && String(m.text || '').trim().length > 0,
  );
  if (!allowExplicitLookup && !hasCustomerMessage) {
    return false;
  }
  return true;
}

/**
 * Clean Markdown renderer with safe wrapping for long Bangla and English strings.
 */
const StreamMarkdownRenderer: React.FC<{ content: string }> = React.memo(
  ({ content }) => {
    const renderInline = (line: string): React.ReactNode[] => {
      const tokenRegex =
        /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/g;
      const parts = line.split(tokenRegex);
      return parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[13px] text-cyan-200 break-all"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        const mdLinkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (mdLinkMatch) {
          return (
            <a
              key={idx}
              href={mdLinkMatch[2]}
              target={mdLinkMatch[2].startsWith('http') ? '_blank' : undefined}
              rel={
                mdLinkMatch[2].startsWith('http')
                  ? 'noopener noreferrer'
                  : undefined
              }
              className="text-cyan-400 hover:text-cyan-300 underline underline-offset-4 break-words transition-colors"
            >
              {mdLinkMatch[1]}
            </a>
          );
        }
        if (/^https?:\/\/[^\s)]+$/.test(part)) {
          return (
            <a
              key={idx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400 hover:text-cyan-300 underline underline-offset-4 break-all transition-colors"
            >
              {part}
            </a>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });
    };

    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      if (
        trimmed.startsWith('|') &&
        i + 1 < lines.length &&
        lines[i + 1].trim().startsWith('|')
      ) {
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          tableLines.push(lines[i].trim());
          i++;
        }
        const rows = tableLines
          .filter((l) => !/^\|[\s:-]+\|/.test(l.replace(/\|/g, '|')))
          .filter((l) => !/^[|\s:-]+$/.test(l))
          .map((l) =>
            l
              .replace(/^\|/, '')
              .replace(/\|$/, '')
              .split('|')
              .map((c) => c.trim()),
          );

        if (rows.length > 0) {
          const header = rows[0];
          const body = rows.slice(1);
          elements.push(
            <div
              key={`tbl-${i}`}
              className="my-2.5 max-w-full overflow-x-auto rounded-xl border border-slate-800/70 bg-[#0D131F]"
            >
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-800/70 text-slate-300 bg-white/[0.03]">
                    {header.map((h, hIdx) => (
                      <th key={hIdx} className="py-2 px-2.5 font-semibold">
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                {body.length > 0 && (
                  <tbody className="divide-y divide-white/[0.06]">
                    {body.map((r, rIdx) => (
                      <tr key={rIdx}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2 px-2.5 text-slate-200">
                            {renderInline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>
            </div>,
          );
          continue;
        }
      }

      if (/^([•\-*]|\d+[.)]|[১-৯]+[.)])\s+/.test(trimmed)) {
        const listItems: string[] = [];
        while (
          i < lines.length &&
          /^([•\-*]|\d+[.)]|[১-৯]+[.)])\s+/.test(lines[i].trim())
        ) {
          listItems.push(
            lines[i]
              .trim()
              .replace(/^([•\-*]|\d+[.)]|[১-৯]+[.)])\s+/, ''),
          );
          i++;
        }
        elements.push(
          <ul
            key={`ul-${i}`}
            className="my-2 space-y-1.5 pl-4 list-disc marker:text-cyan-400/80"
          >
            {listItems.map((item, idx) => (
              <li
                key={idx}
                className="text-[14.5px] sm:text-[15px] leading-[1.65] text-slate-200 pl-0.5 break-words [overflow-wrap:anywhere]"
              >
                {renderInline(item)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      if (/^#{1,3}\s+/.test(trimmed)) {
        const headingText = trimmed.replace(/^#{1,3}\s+/, '');
        elements.push(
          <h4
            key={`h-${i}`}
            className="mt-2.5 mb-1 text-[15px] font-semibold text-white tracking-tight break-words [overflow-wrap:anywhere]"
          >
            {renderInline(headingText)}
          </h4>,
        );
        i++;
        continue;
      }

      elements.push(
        <p
          key={`p-${i}`}
          className="text-[14.5px] sm:text-[15px] leading-[1.65] text-slate-200 break-words [overflow-wrap:anywhere]"
        >
          {renderInline(trimmed)}
        </p>,
      );
      i++;
    }

    return <div className="space-y-2.5 min-w-0 max-w-full">{elements}</div>;
  },
);

interface DSLinkAIChatWidgetProps {
  mode?: 'widget' | 'page';
  onNavigate?: (path: string) => void;
  hasMobileBottomNav?: boolean;
}

export const DSLinkAIChatWidget: React.FC<DSLinkAIChatWidgetProps> = ({
  mode = 'widget',
  onNavigate,
  hasMobileBottomNav = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(mode === 'page');
  const [isExpandedDesktop, setIsExpandedDesktop] = useState<boolean>(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState<boolean>(false);
  const [showRecentsDrawer, setShowRecentsDrawer] = useState<boolean>(false);
  const [pdpStickyBarActive, setPdpStickyBarActive] = useState<boolean>(false);
  const [galleryZoomOpen, setGalleryZoomOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncLayoutFlags = () => {
      setPdpStickyBarActive(document.body.dataset.dsPdpStickyBar === 'true');
      setGalleryZoomOpen(document.body.dataset.dsGalleryZoomOpen === 'true');
    };
    syncLayoutFlags();
    window.addEventListener('dslink:ui-layout-change', syncLayoutFlags);
    return () => window.removeEventListener('dslink:ui-layout-change', syncLayoutFlags);
  }, []);

  const [isMobileOrPwa, setIsMobileOrPwa] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 640 || isStandalonePwaMode();
  });
  const [viewportRect, setViewportRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    isKeyboardOpen: boolean;
  } | null>(null);

  const [browserLang, setBrowserLangState] = useState<'bn' | 'en'>(() =>
    detectBrowserPreferredLanguage(),
  );
  const uiStrings = CHAT_UI_STRINGS[browserLang];

  const [browserSessionToken] = useState<string>(() =>
    getOrCreateBrowserChatSessionToken(),
  );
  const isStreamingRef = useRef<boolean>(false);
  const lastSubmittedRef = useRef<{ text: string; at: number } | null>(null);

  const [activeSession, setActiveSession] =
    useState<SupportConversationSession>(() => createFreshSession(browserLang));
  const [recentChats, setRecentChats] = useState<RecentServerChatSummary[]>([]);
  const [specialistWhatsappDisplay, setSpecialistWhatsappDisplay] =
    useState<string>('+880 1326-370218');
  const [specialistWhatsappDigits, setSpecialistWhatsappDigits] =
    useState<string>('8801326370218');
  const [autoResetNotice, setAutoResetNotice] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);

  const [input, setInput] = useState('');
  const [isComposerFocused, setIsComposerFocused] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [waitingFirstToken, setWaitingFirstToken] = useState(false);
  const [investigationStatus, setInvestigationStatus] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [pendingAttachment, setPendingAttachment] =
    useState<ChatAttachmentMeta | null>(null);
  const [addedToCartProductId, setAddedToCartProductId] = useState<
    string | null
  >(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const baselineViewportHeightRef = useRef<number>(0);
  const lastViewportWidthRef = useRef<number>(0);

  const messages = activeSession.messages;

  // Track responsive viewport & mobile visualViewport reliably across iOS Safari (resizes-visual) & Android Chrome (resizes-content)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const updateLayoutMetrics = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        const mobileOrStandalone =
          window.innerWidth < 640 || isStandalonePwaMode();
        setIsMobileOrPwa(mobileOrStandalone);

        if (mobileOrStandalone || mode === 'page') {
          const vv = window.visualViewport;
          const height = Math.max(
            240,
            Math.round(vv ? vv.height : window.innerHeight),
          );
          const width = Math.max(
            280,
            Math.round(vv ? vv.width : window.innerWidth),
          );
          const top = Math.max(0, Math.round(vv ? vv.offsetTop : 0));
          const left = Math.max(0, Math.round(vv ? vv.offsetLeft : 0));

          if (
            Math.abs(width - lastViewportWidthRef.current) > 40 ||
            baselineViewportHeightRef.current === 0
          ) {
            lastViewportWidthRef.current = width;
            baselineViewportHeightRef.current = Math.max(
              height,
              window.innerHeight,
            );
          } else if (height > baselineViewportHeightRef.current) {
            baselineViewportHeightRef.current = height;
          }

          const heightDropFromInner = window.innerHeight - height;
          const heightDropFromBaseline =
            baselineViewportHeightRef.current - height;
          const isKeyboardOpen =
            heightDropFromInner > 120 ||
            heightDropFromBaseline > 130 ||
            (isComposerFocused && heightDropFromBaseline > 80);

          setViewportRect({ top, left, width, height, isKeyboardOpen });
        } else {
          setViewportRect(null);
        }
      });
    };

    updateLayoutMetrics();
    window.addEventListener('resize', updateLayoutMetrics);
    window.addEventListener('orientationchange', updateLayoutMetrics);
    window.visualViewport?.addEventListener('resize', updateLayoutMetrics);
    window.visualViewport?.addEventListener('scroll', updateLayoutMetrics);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateLayoutMetrics);
      window.removeEventListener('orientationchange', updateLayoutMetrics);
      window.visualViewport?.removeEventListener('resize', updateLayoutMetrics);
      window.visualViewport?.removeEventListener('scroll', updateLayoutMetrics);
    };
  }, [isOpen, mode, isComposerFocused]);

  // Strongly lock background page scroll on iOS Safari & Android Chrome when mobile chat is open
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const isRealMobileWidgetOpen =
      isOpen &&
      mode === 'widget' &&
      isMobileOrPwa;

    if (!isRealMobileWidgetOpen) return;

    const savedScrollY = window.scrollY || window.pageYOffset || 0;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyLeft = document.body.style.left;
    const prevBodyRight = document.body.style.right;
    const prevBodyWidth = document.body.style.width;
    const prevOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.documentElement.style.overscrollBehavior = prevOverscroll;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.left = prevBodyLeft;
      document.body.style.right = prevBodyRight;
      document.body.style.width = prevBodyWidth;
      window.scrollTo(0, savedScrollY);
    };
  }, [isOpen, isMobileOrPwa, mode]);

  const buildAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      'x-chat-session-token': browserSessionToken,
    };
    const accountId = getSignedInCustomerAccountId();
    if (accountId) {
      headers['x-customer-account-id'] = accountId;
    }
    return headers;
  }, [browserSessionToken]);

  /**
   * Normalizes both new and previously saved/archived server threads:
   * - Automated sender is always "Nadia from DSLink Support" (zero AI badges/subtitles)
   * - Staff sender is always "<Staff Name> from DSLink Support"
   * - Deduplicates any legacy duplicate welcome greetings so only one welcome exists
   */
  const convertServerThreadToSession = useCallback(
    (thread: any, ticketObj?: DSLinkSupportTicketRecord): SupportConversationSession => {
      const threadPersona = resolvePersonaFromServerData(
        thread.persona,
        thread.personaId,
        thread.personaName || thread.activeAgentName,
      );
      const normalizedMessages: ChatMessageItem[] = [];
      let seenWelcome = false;

      if (Array.isArray(thread.messages) && thread.messages.length > 0) {
        for (const m of thread.messages) {
          const role = m.role || m.sender || 'assistant';
          const isUser = role === 'user';
          const isSystem = role === 'system';
          const isStaff =
            !isSystem &&
            (role === 'staff' ||
              (!isUser && m.isAi === false && Boolean(m.staffName || m.agentName)));
          const ts = m.createdAt || m.timestamp
            ? new Date(m.createdAt || m.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '';

          if (isUser) {
            normalizedMessages.push({
              id: String(m.id || `u-${normalizedMessages.length}`),
              sender: 'user',
              text: String(m.text || ''),
              timestamp: ts,
              attachment: m.attachment,
            });
            continue;
          }

          if (isSystem) {
            const expertRaw = m.staffName || m.agentName || '';
            const expertClean = String(expertRaw)
              .replace(/\s+from\s+DSLink\s+Support$/i, '')
              .trim();
            normalizedMessages.push({
              id: String(m.id || `sys-${normalizedMessages.length}`),
              sender: 'system',
              staffName: expertClean || undefined,
              senderLabel: expertClean || String(m.senderName || 'DSLink Support'),
              agentRoleTitle: m.agentRoleTitle
                ? String(m.agentRoleTitle).trim()
                : undefined,
              text: String(
                m.text || 'Your specialized support expert has joined the conversation.',
              ),
              timestamp: ts,
            });
            continue;
          }

          if (isStaff) {
            const rawStaff = m.staffName || m.displaySenderName || m.agentName;
            const cleanStaff = String(rawStaff || '')
              .replace(/\s+from\s+DSLink\s+Support$/i, '')
              .trim();
            const roleTitle = m.agentRoleTitle
              ? String(m.agentRoleTitle).trim()
              : undefined;
            normalizedMessages.push({
              id: String(m.id || `s-${normalizedMessages.length}`),
              sender: 'staff',
              staffName: cleanStaff,
              senderLabel:
                roleTitle && cleanStaff
                  ? cleanStaff
                  : formatStaffDisplayLabel(rawStaff),
              agentRoleTitle: roleTitle,
              text: String(m.text || ''),
              timestamp: ts,
              ticket: m.ticket,
            });
            continue;
          }

          const rawText = String(m.text || '').trim();
          const isWelcome =
            m.id === 'welcome-msg' ||
            m.isWelcomeGreeting === true ||
            String(m.id || '').startsWith('MSG-INIT-') ||
            isWelcomeGreetingText(rawText);

          if (isWelcome) {
            if (seenWelcome) continue;
            seenWelcome = true;
            const looksEnglish =
              !/[\u0980-\u09FF]/.test(rawText) && rawText.length > 0;
            normalizedMessages.push({
              id: 'welcome-msg',
              sender: 'assistant',
              senderLabel: 'DSLink Support',
              agentRoleTitle: 'Knowledge Base',
              isWelcomeGreeting: true,
              text: buildKbReadyWelcome(looksEnglish ? 'en' : 'bn'),
              timestamp: ts,
            });
            continue;
          }

          const cleanedText = stripLegacyAiPrefixForRender(rawText) || rawText;
          if (!cleanedText && !m.ticket && !m.orderSummary && !m.dynamicCards) {
            continue;
          }

          normalizedMessages.push({
            id: String(m.id || `a-${normalizedMessages.length}`),
            sender: 'assistant',
            senderLabel: threadPersona.name,
            text: cleanedText,
            timestamp: ts,
            ticket: m.ticket,
            orderSummary: m.orderSummary,
            dynamicCards: m.dynamicCards,
          });
        }
      }

      if (normalizedMessages.length === 0) {
        normalizedMessages.push(createInitialWelcomeMessage(browserLang, threadPersona));
      }

      const candidateTicket =
        ticketObj ||
        [...normalizedMessages].reverse().find((m) => Boolean(m.ticket))?.ticket ||
        null;
      const confirmedTicket = isConfirmedActiveTicketForConversation(
        candidateTicket,
        String(thread.conversationId),
        normalizedMessages,
        false,
      )
        ? candidateTicket
        : null;

      return {
        id: String(thread.conversationId),
        title: String(thread.topic || 'DSLink Support'),
        persona: threadPersona,
        status: thread.status === 'archived' ? 'archived' : 'active',
        lastCustomerMessageAt: thread.lastCustomerMessageAt,
        updatedAt: String(thread.lastActivityAt || new Date().toISOString()),
        linkedTicketId: confirmedTicket?.ticketId,
        linkedTicketStatus: confirmedTicket?.status,
        linkedTicket: confirmedTicket,
        showTicket: Boolean(confirmedTicket),
        explicitTicketLookup: false,
        staffTakeoverActive: Boolean(
          confirmedTicket &&
            (thread.staffTakeoverActive ||
              confirmedTicket.staffTakeoverActive ||
              confirmedTicket.aiPaused),
        ),
        staffTakeoverBy: confirmedTicket
          ? thread.staffTakeoverBy || confirmedTicket.staffTakeoverBy
          : undefined,
        messages: normalizedMessages,
      };
    },
    [browserLang],
  );

  // Sync with server-side 5-minute chat timeout & Recents list
  const syncChatsWithServer = useCallback(
    async (options?: { adoptActiveIfPresent?: boolean }) => {
      if (isStreamingRef.current) return;
      try {
        const res = await fetch('/api/support/chats', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...buildAuthHeaders(),
          },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.success) return;

        if (data.specialistWhatsappDisplay) {
          setSpecialistWhatsappDisplay(data.specialistWhatsappDisplay);
        }
        if (data.specialistWhatsappDigits) {
          setSpecialistWhatsappDigits(data.specialistWhatsappDigits);
        }
        if (Array.isArray(data.recentChats)) {
          setRecentChats(data.recentChats);
        }

        setActiveSession((prev) => {
          const matchedInRecents = Array.isArray(data.recentChats)
            ? data.recentChats.find(
                (r: RecentServerChatSummary) => r.conversationId === prev.id,
              )
            : undefined;

          if (
            prev.status === 'active' &&
            prev.messages.some((m) => m.sender === 'user') &&
            (!data.activeChat || data.activeChat.conversationId !== prev.id) &&
            matchedInRecents?.status === 'archived'
          ) {
            setAutoResetNotice(
              browserLang === 'bn'
                ? '৫ মিনিট নতুন মেসেজ না থাকায় আগের চ্যাটটি Recent Chats-এ সংরক্ষিত হয়েছে।'
                : 'Your previous chat was archived to Recent Chats after 5 minutes of inactivity.',
            );
            return createFreshSession(browserLang, prev.persona?.id);
          }

          // Never silently overwrite a fresh empty chat with an old ticketed session on mount/focus.
          // Previous conversations remain available explicitly in Recent Chats.
          return prev;
        });
      } catch {
        // Non-fatal offline/network error
      }
    },
    [browserLang, buildAuthHeaders],
  );

  useEffect(() => {
    syncChatsWithServer({ adoptActiveIfPresent: false });
    const interval = setInterval(() => {
      syncChatsWithServer({ adoptActiveIfPresent: false });
    }, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncChatsWithServer({ adoptActiveIfPresent: false });
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncChatsWithServer]);

  // Poll active thread every 4s while waiting for or chatting with a live staff agent
  useEffect(() => {
    if (!isOpen) return;
    if (!activeSession.linkedTicketId && !activeSession.staffTakeoverActive) {
      return;
    }

    const pollThread = async () => {
      if (isStreamingRef.current) return;
      try {
        const res = await fetch(
          `/api/support/chats/${encodeURIComponent(activeSession.id)}`,
          {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              ...buildAuthHeaders(),
            },
          },
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data?.success && data?.thread) {
          const synced = convertServerThreadToSession(data.thread, data.ticket);
          setActiveSession((prev) => {
            if (prev.id !== synced.id) return prev;
            if (
              synced.messages.length !== prev.messages.length ||
              synced.linkedTicketStatus !== prev.linkedTicketStatus ||
              synced.staffTakeoverBy !== prev.staffTakeoverBy ||
              synced.linkedTicket?.humanAgentAccepted !==
                prev.linkedTicket?.humanAgentAccepted ||
              synced.linkedTicket?.assignedAgentId !==
                prev.linkedTicket?.assignedAgentId
            ) {
              return synced;
            }
            return prev;
          });
        }
      } catch {
        // ignore transient poll errors
      }
    };

    const timer = setInterval(pollThread, 4000);
    return () => clearInterval(timer);
  }, [
    isOpen,
    activeSession.id,
    activeSession.linkedTicketId,
    activeSession.staffTakeoverActive,
    buildAuthHeaders,
    convertServerThreadToSession,
  ]);

  const setSupportLanguage = useCallback((nextLang: 'bn' | 'en') => {
    setBrowserLangState(nextLang);
    try {
      window.localStorage.setItem(SUPPORT_LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage write errors
    }
    setActiveSession((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === 'welcome-msg' || m.isWelcomeGreeting
          ? {
              ...m,
              senderLabel: 'DSLink Support',
              agentRoleTitle: 'Knowledge Base',
              text: buildKbReadyWelcome(nextLang),
            }
          : m,
      ),
    }));
  }, []);

  const navigateHelper = useCallback(
    (targetPath: string) => {
      if (onNavigate) {
        onNavigate(targetPath);
      } else if (typeof window !== 'undefined') {
        window.history.pushState({}, '', targetPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    },
    [onNavigate],
  );

  const updateActiveSessionMessages = useCallback(
    (
      updater: (prev: ChatMessageItem[]) => ChatMessageItem[],
      metaPatch?: Partial<SupportConversationSession>,
    ) => {
      setActiveSession((prev) => {
        const nextMsgs = updater(prev.messages);
        return {
          ...prev,
          ...(metaPatch || {}),
          updatedAt: new Date().toISOString(),
          messages: nextMsgs,
        };
      });
    },
    [],
  );

  // Check if URL contains ?ticket=DS-...&ref=...
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ticketIdParam = params.get('ticket');
    const refParam = params.get('ref');
    if (ticketIdParam) {
      if (mode === 'widget') {
        setIsOpen(true);
      }
      fetch(
        `/api/support/tickets/${encodeURIComponent(ticketIdParam)}${
          refParam ? `?ref=${encodeURIComponent(refParam)}` : ''
        }`,
      )
        .then((r) => r.json())
        .then((data) => {
          if (data?.success && data?.ticket) {
            const loadedTicket: DSLinkSupportTicketRecord = data.ticket;
            updateActiveSessionMessages(
              (prev) => {
                if (
                  prev.some(
                    (m) =>
                      m.ticket && m.ticket.ticketId === loadedTicket.ticketId,
                  )
                ) {
                  return prev;
                }
                return [
                  ...prev,
                  {
                    id: `ticket-ref-${loadedTicket.ticketId}`,
                    sender: 'assistant',
                    senderLabel: activeSession.persona?.name || VIRTUAL_SUPPORT_PERSONAS[0].name,
                    text: `Ticket ${loadedTicket.ticketId} — ${loadedTicket.status}`,
                    timestamp: new Date().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    ticket: loadedTicket,
                  },
                ];
              },
              {
                linkedTicketId: loadedTicket.ticketId,
                linkedTicketStatus: loadedTicket.status,
                linkedTicket: { ...loadedTicket, createdSuccessfully: true },
                showTicket: true,
                explicitTicketLookup: true,
                staffTakeoverActive: Boolean(
                  loadedTicket.staffTakeoverActive || loadedTicket.aiPaused,
                ),
              },
            );
          }
        })
        .catch(() => {});
    }
  }, [mode, updateActiveSessionMessages]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 120;
    setShowScrollToBottom(distanceFromBottom > 160);
  };

  const scrollToBottomIfNear = useCallback((force = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (force || isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      if (force) {
        isNearBottomRef.current = true;
        setShowScrollToBottom(false);
      }
    }
  }, []);

  useEffect(() => {
    scrollToBottomIfNear(false);
  }, [
    messages,
    isOpen,
    viewportRect?.height,
    viewportRect?.isKeyboardOpen,
    scrollToBottomIfNear,
  ]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!input) {
      el.style.height = '44px';
      el.style.overflowY = 'hidden';
      return;
    }
    el.style.height = '44px';
    const nextHeight = Math.min(128, Math.max(44, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 128 ? 'auto' : 'hidden';
    if (isNearBottomRef.current) {
      requestAnimationFrame(() => scrollToBottomIfNear(false));
    }
  }, [input, scrollToBottomIfNear]);

  const executeClientAction = useCallback(
    (action?: DSLinkClientActionDirective) => {
      if (!action) return;
      if (action.type === 'ADD_TO_CART' && action.productId) {
        addItemToCart({
          productId: action.productId,
          name: action.productName || action.productId,
          category: action.category || 'purchase',
          quantity: action.quantity || 1,
          unitPriceOverrideBdt: action.unitPriceBdt,
          servicePlanId: action.servicePlanId,
          servicePlanName: action.servicePlanName,
          servicePlanFeeBdt: action.servicePlanFeeBdt,
        });
      } else if (action.type === 'CLEAR_CART') {
        clearCart();
      } else if (action.type === 'NAVIGATE' && action.path) {
        navigateHelper(action.path);
      }
    },
    [navigateHelper],
  );

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    isStreamingRef.current = false;
    setIsStreaming(false);
    setWaitingFirstToken(false);
    updateActiveSessionMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
    );
  };

  // Send message & consume SSE stream (or silently append when human handoff / staff takeover is active)
  const sendChatMessage = useCallback(
    async (
      rawText: string,
      options?: {
        skipAddingUserBubble?: boolean;
      },
    ) => {
      const trimmed = rawText.trim();
      const attachmentToSend = pendingAttachment;
      if ((!trimmed && !attachmentToSend) || isStreamingRef.current) return;

      const nowMs = Date.now();
      if (
        !options?.skipAddingUserBubble &&
        lastSubmittedRef.current &&
        lastSubmittedRef.current.text === trimmed &&
        nowMs - lastSubmittedRef.current.at < 1400
      ) {
        return;
      }
      if (!options?.skipAddingUserBubble) {
        lastSubmittedRef.current = { text: trimmed, at: nowMs };
      }

      setAutoResetNotice(null);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const nowTime = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const userDisplay =
        trimmed ||
        (attachmentToSend ? `সংযুক্ত ফাইল: ${attachmentToSend.name}` : '');
      const effectiveMessage = attachmentToSend
        ? `${trimmed ? `${trimmed} ` : ''}[Attachment: ${
            attachmentToSend.name
          } (${Math.max(1, Math.round(attachmentToSend.sizeBytes / 1024))} KB)]`
        : trimmed;

      const uniqueBase = Date.now();
      const clientMessageId = `CMSG-${uniqueBase.toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
      const userMsg: ChatMessageItem = {
        id: `u-${uniqueBase}`,
        sender: 'user',
        text: userDisplay,
        timestamp: nowTime,
        ...(attachmentToSend ? { attachment: attachmentToSend } : {}),
      };

      const automationAlreadyPaused = Boolean(activeSession.staffTakeoverActive);
      const currentPersona = activeSession.persona || VIRTUAL_SUPPORT_PERSONAS[0];
      const shouldOptimisticallyJoin = !isAgentCurrentlyJoined(
        messages,
        activeSession.status,
      );
      const localJoinMsgId = `SYS-JOIN-LOCAL-${uniqueBase}`;
      const optimisticJoinMsg: ChatMessageItem | null = shouldOptimisticallyJoin
        ? {
            id: localJoinMsgId,
            sender: 'system',
            staffName: currentPersona.name,
            senderLabel: currentPersona.name,
            agentRoleTitle: 'DSLink Customer Support',
            text:
              browserLang === 'en'
                ? `${currentPersona.name} joined the chat`
                : `${currentPersona.name} চ্যাটে যুক্ত হয়েছেন`,
            timestamp: nowTime,
          }
        : null;
      const assistantMsgId = `a-${uniqueBase + 1}`;
      const placeholderAssistantMsg: ChatMessageItem = {
        id: assistantMsgId,
        sender: 'assistant',
        senderLabel: currentPersona.name,
        text: '',
        timestamp: nowTime,
        isStreaming: true,
        hasError: false,
        promptText: effectiveMessage,
      };

      const historySnapshot: DSLinkSupportConversationTurn[] = [
        ...messages,
        ...(options?.skipAddingUserBubble ? [] : [userMsg]),
      ]
        .filter((m) => m.text.trim().length > 0 && !m.hasError && m.sender !== 'system')
        .slice(-14)
        .map((m) => ({
          id: m.id,
          sender:
            m.sender === 'user'
              ? 'user'
              : m.sender === 'staff'
              ? 'staff'
              : 'assistant',
          text: m.text,
          timestamp: m.timestamp,
        }));

      isNearBottomRef.current = true;
      isStreamingRef.current = true;
      setIsStreaming(true);
      setWaitingFirstToken(!automationAlreadyPaused);
      setInvestigationStatus(null);

      updateActiveSessionMessages(
        (prev) => [
          ...prev,
          ...(options?.skipAddingUserBubble ? [] : [userMsg]),
          ...(optimisticJoinMsg ? [optimisticJoinMsg] : []),
          ...(automationAlreadyPaused ? [] : [placeholderAssistantMsg]),
        ],
        {
          status: 'active',
          title:
            activeSession.title === 'নতুন চ্যাট' ||
            activeSession.title === 'New Chat'
              ? userDisplay.slice(0, 48)
              : activeSession.title,
        },
      );

      if (!options?.skipAddingUserBubble) {
        setInput('');
        setPendingAttachment(null);
        setShowScrollToBottom(false);
        if (isMobileOrPwa && typeof document !== 'undefined') {
          if (document.activeElement === textareaRef.current) {
            textareaRef.current?.blur();
          }
        }
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      let timedOut = false;
      const clientSafetyTimer = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 58000);

      let streamedText = '';
      let completedViaStream = false;
      let streamExplicitError: string | null = null;
      let toolActionApplied = false;

      const applyCompletedPayload = (
        finalPayload: DSLinkAIChatResponsePayload,
        fallbackText?: string,
      ) => {
        setWaitingFirstToken(false);
        setInvestigationStatus(null);
        const resolvedPersona = finalPayload.persona
          ? resolvePersonaFromServerData(
              finalPayload.persona,
              finalPayload.persona.id,
              finalPayload.persona.name,
            )
          : currentPersona;
        const resolvedSenderName =
          finalPayload.displaySenderName || resolvedPersona.name;

        if (finalPayload.language === 'bn' || finalPayload.language === 'en') {
          setSupportLanguage(finalPayload.language);
        }
        if (finalPayload.specialistWhatsappDisplay) {
          setSpecialistWhatsappDisplay(finalPayload.specialistWhatsappDisplay);
        }
        if (finalPayload.specialistWhatsappDigits) {
          setSpecialistWhatsappDigits(finalPayload.specialistWhatsappDigits);
        }
        if (finalPayload.clientAction && !toolActionApplied) {
          toolActionApplied = true;
          executeClientAction(finalPayload.clientAction);
        }

        // If automated replies are paused for human support, remove any empty assistant placeholder
        if (
          finalPayload.silentCustomerMessageSaved ||
          (finalPayload.aiPausedByStaffTakeover && !finalPayload.reply?.trim())
        ) {
          updateActiveSessionMessages(
            (prev) => prev.filter((m) => m.id !== assistantMsgId),
            {
              id: finalPayload.conversationId || activeSession.id,
              persona: resolvedPersona,
              status: 'active',
              staffTakeoverActive: true,
              ...(finalPayload.ticket
                ? {
                    linkedTicketId: finalPayload.ticket.ticketId,
                    linkedTicketStatus: finalPayload.ticket.status,
                    linkedTicket: finalPayload.ticket,
                  }
                : {}),
            },
          );
          return;
        }

        const cleanReply =
          stripLegacyAiPrefixForRender(
            finalPayload.reply || fallbackText || streamedText || '',
          ) ||
          finalPayload.reply ||
          fallbackText ||
          streamedText ||
          '';

        const syncServerJoinedEvent = (
          prev: ChatMessageItem[],
          evt?: DSLinkAIChatResponsePayload['agentJoinedEvent'],
        ): ChatMessageItem[] => {
          if (!evt || !evt.id) return prev;
          const alreadyExists = prev.some((m) => m.id === evt.id);
          const formattedEvt: ChatMessageItem = {
            id: evt.id,
            sender: 'system',
            staffName: evt.staffName || resolvedPersona.name,
            senderLabel: evt.staffName || resolvedPersona.name,
            agentRoleTitle: evt.agentRoleTitle || 'DSLink Customer Support',
            text: evt.text,
            timestamp: evt.timestamp
              ? new Date(evt.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : nowTime,
          };
          if (alreadyExists) {
            return prev.filter((m) => m.id !== localJoinMsgId);
          }
          if (prev.some((m) => m.id === localJoinMsgId)) {
            return prev.map((m) => (m.id === localJoinMsgId ? formattedEvt : m));
          }
          const assistantIdx = prev.findIndex((m) => m.id === assistantMsgId);
          if (assistantIdx >= 0) {
            const copy = [...prev];
            copy.splice(assistantIdx, 0, formattedEvt);
            return copy;
          }
          return [...prev, formattedEvt];
        };

        updateActiveSessionMessages(
          (prev) =>
            syncServerJoinedEvent(prev, finalPayload.agentJoinedEvent).map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    senderLabel: resolvedSenderName,
                    text: cleanReply,
                    isStreaming: false,
                    hasError: false,
                    ...(finalPayload.orderSummary
                      ? { orderSummary: finalPayload.orderSummary }
                      : {}),
                    ...(finalPayload.ticket
                      ? { ticket: finalPayload.ticket }
                      : {}),
                    ...(finalPayload.dynamicCards
                      ? { dynamicCards: finalPayload.dynamicCards }
                      : {}),
                  }
                : m,
            ),
          {
            id: finalPayload.conversationId || activeSession.id,
            persona: resolvedPersona,
            status: 'active',
            staffTakeoverActive: Boolean(finalPayload.aiPausedByStaffTakeover),
            ...(finalPayload.ticket?.ticketId &&
            finalPayload.ticket?.createdSuccessfully === true
              ? {
                  linkedTicketId: finalPayload.ticket.ticketId,
                  linkedTicketStatus: finalPayload.ticket.status,
                  linkedTicket: finalPayload.ticket,
                  showTicket: true,
                }
              : {}),
          },
        );
      };

      const processSseBlock = (evtBlock: string) => {
        const dataLines = evtBlock
          .split(/\r?\n/)
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).trim());
        if (dataLines.length === 0) return;

        const rawJson = dataLines.join('\n').trim();
        if (!rawJson) return;

        try {
          const parsed = JSON.parse(rawJson);
          if (parsed.type === 'meta') {
            if (parsed.language === 'bn' || parsed.language === 'en') {
              setSupportLanguage(parsed.language);
            }
            if (parsed.persona || parsed.agentJoinedEvent) {
              const serverPersona = parsed.persona
                ? resolvePersonaFromServerData(
                    parsed.persona,
                    parsed.persona.id,
                    parsed.persona.name,
                  )
                : currentPersona;
              setActiveSession((prev) => {
                let nextMsgs = prev.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, senderLabel: serverPersona.name }
                    : m,
                );
                if (parsed.agentJoinedEvent?.id) {
                  const evt = parsed.agentJoinedEvent;
                  const formattedEvt: ChatMessageItem = {
                    id: evt.id,
                    sender: 'system',
                    staffName: evt.staffName || serverPersona.name,
                    senderLabel: evt.staffName || serverPersona.name,
                    agentRoleTitle: evt.agentRoleTitle || 'DSLink Customer Support',
                    text: evt.text,
                    timestamp: evt.timestamp
                      ? new Date(evt.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : nowTime,
                  };
                  if (nextMsgs.some((m) => m.id === evt.id)) {
                    nextMsgs = nextMsgs.filter((m) => m.id !== localJoinMsgId);
                  } else if (nextMsgs.some((m) => m.id === localJoinMsgId)) {
                    nextMsgs = nextMsgs.map((m) =>
                      m.id === localJoinMsgId ? formattedEvt : m,
                    );
                  } else {
                    const assistantIdx = nextMsgs.findIndex(
                      (m) => m.id === assistantMsgId,
                    );
                    if (assistantIdx >= 0) {
                      nextMsgs.splice(assistantIdx, 0, formattedEvt);
                    } else {
                      nextMsgs.push(formattedEvt);
                    }
                  }
                }
                return {
                  ...prev,
                  persona: serverPersona,
                  messages: nextMsgs,
                };
              });
            }
          } else if (
            parsed.type === 'status' &&
            parsed.phase === 'investigating' &&
            typeof parsed.message === 'string'
          ) {
            setInvestigationStatus(parsed.message);
          } else if (
            parsed.type === 'delta' &&
            typeof parsed.text === 'string'
          ) {
            streamedText += parsed.text;
            setWaitingFirstToken(false);
            setInvestigationStatus(null);
            updateActiveSessionMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: streamedText, hasError: false }
                  : m,
              ),
            );
          } else if (parsed.type === 'error') {
            setInvestigationStatus(null);
            streamExplicitError = String(
              parsed.error || uiStrings.errorDefault,
            );
          } else if (parsed.type === 'done' && parsed.payload) {
            setInvestigationStatus(null);
            completedViaStream = true;
            applyCompletedPayload(parsed.payload, streamedText);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      };

      try {
        let streamAttemptFailed = false;
        try {
          const res = await fetch('/api/ai/chat/stream', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
              ...buildAuthHeaders(),
            },
            body: JSON.stringify({
              message: effectiveMessage,
              clientMessageId,
              stream: true,
              preferredLanguage: browserLang,
              conversationReference: activeSession.id,
              requestedPersonaId: currentPersona.id,
              conversationHistory: historySnapshot,
            }),
            signal: controller.signal,
          });

          if (!res.ok || !res.body) {
            if (res.status === 500 || res.status === 503) {
              const errJson = await res.json().catch(() => null);
              streamExplicitError = String(
                errJson?.error || uiStrings.errorDefault,
              );
            }
            throw new Error(`STREAM_HTTP_${res.status}`);
          }

          const contentType = String(
            res.headers.get('content-type') || '',
          ).toLowerCase();

          if (contentType.includes('application/json')) {
            const jsonData = await res.json();
            if (jsonData?.success) {
              completedViaStream = true;
              applyCompletedPayload(jsonData);
            } else {
              if (jsonData?.error) {
                streamExplicitError = String(jsonData.error);
              }
              streamAttemptFailed = true;
            }
          } else {
            const reader = res.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let sseBuffer = '';

            while (true) {
              const { value, done } = await reader.read();
              if (done) {
                sseBuffer += decoder.decode();
                break;
              }
              sseBuffer += decoder.decode(value, { stream: true });

              const events = sseBuffer.split(/\r?\n\r?\n/);
              sseBuffer = events.pop() || '';

              for (const evtBlock of events) {
                processSseBlock(evtBlock);
              }
            }

            if (sseBuffer.trim()) {
              processSseBlock(sseBuffer.trim());
            }
          }
        } catch (streamErr: any) {
          if (streamErr?.name === 'AbortError' || controller.signal.aborted) {
            throw streamErr;
          }
          streamAttemptFailed = true;
        }

        if (!completedViaStream && streamedText.trim().length > 0) {
          setWaitingFirstToken(false);
          updateActiveSessionMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: streamedText,
                    isStreaming: false,
                    hasError: false,
                  }
                : m,
            ),
          );
          completedViaStream = true;
        }

        if (streamExplicitError && !completedViaStream) {
          throw new Error(streamExplicitError);
        }

        if (
          (streamAttemptFailed || !completedViaStream) &&
          !streamedText.trim() &&
          !streamExplicitError &&
          !controller.signal.aborted
        ) {
          const fallbackRes = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              ...buildAuthHeaders(),
            },
            body: JSON.stringify({
              message: effectiveMessage,
              clientMessageId,
              stream: false,
              preferredLanguage: browserLang,
              conversationReference: activeSession.id,
              requestedPersonaId: currentPersona.id,
              conversationHistory: historySnapshot,
            }),
            signal: controller.signal,
          });

          if (!fallbackRes.ok) {
            const fallbackErr = await fallbackRes.json().catch(() => null);
            throw new Error(
              fallbackErr?.error || `FALLBACK_HTTP_${fallbackRes.status}`,
            );
          }

          const fallbackData: DSLinkAIChatResponsePayload =
            await fallbackRes.json();
          if (!fallbackData?.success) {
            throw new Error('INVALID_PAYLOAD');
          }

          applyCompletedPayload(fallbackData);
        }
      } catch (err: any) {
        if (timedOut) {
          setWaitingFirstToken(false);
          updateActiveSessionMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    isStreaming: false,
                    hasError: !m.text?.trim(),
                    text:
                      m.text?.trim() ||
                      (browserLang === 'bn'
                        ? 'উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে Retry করুন।'
                        : 'Response took longer than expected. Please tap Retry.'),
                  }
                : m,
            ),
          );
          return;
        }
        if (err?.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        setWaitingFirstToken(false);
        updateActiveSessionMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  isStreaming: false,
                  hasError: !m.text?.trim(),
                  text:
                    m.text?.trim() ||
                    streamExplicitError ||
                    uiStrings.errorDefault,
                }
              : m,
          ),
        );
      } finally {
        window.clearTimeout(clientSafetyTimer);
        isStreamingRef.current = false;
        setIsStreaming(false);
        setWaitingFirstToken(false);
        setInvestigationStatus(null);
        abortControllerRef.current = null;
        syncChatsWithServer({ adoptActiveIfPresent: false });
      }
    },
    [
      activeSession.id,
      activeSession.persona,
      activeSession.staffTakeoverActive,
      activeSession.title,
      browserLang,
      buildAuthHeaders,
      executeClientAction,
      isMobileOrPwa,
      messages,
      pendingAttachment,
      setSupportLanguage,
      syncChatsWithServer,
      uiStrings.errorDefault,
      updateActiveSessionMessages,
    ],
  );

  useEffect(() => {
    const handleOpenEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<{ prompt?: string }>;
      const prompt = customEv.detail?.prompt?.trim();
      setIsOpen(true);
      if (prompt) {
        setTimeout(() => sendChatMessage(prompt), 60);
      }
    };
    window.addEventListener(OPEN_DSLINK_AI_CHAT_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener(OPEN_DSLINK_AI_CHAT_EVENT, handleOpenEvent);
    };
  }, [sendChatMessage]);

  const handleStartNewConversation = () => {
    if (isStreamingRef.current) {
      handleStopStreaming();
    }
    setActiveSession((prev) => createFreshSession(browserLang, prev.persona?.id));
    setAutoResetNotice(null);
    setTicketError(null);
    setInvestigationStatus(null);
    setShowHeaderMenu(false);
    setShowRecentsDrawer(false);
  };

  const handleOpenRecentChatTranscript = async (conversationId: string) => {
    if (isStreamingRef.current) {
      handleStopStreaming();
    }
    try {
      const res = await fetch(
        `/api/support/chats/${encodeURIComponent(conversationId)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...buildAuthHeaders(),
          },
        },
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data?.thread) {
        setActiveSession(convertServerThreadToSession(data.thread, data.ticket));
        setShowRecentsDrawer(false);
        setShowHeaderMenu(false);
      }
    } catch {
      // ignore
    }
  };

  const handleContinueArchivedChat = async (conversationId: string) => {
    try {
      const res = await fetch(
        `/api/support/chats/${encodeURIComponent(conversationId)}/continue`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildAuthHeaders(),
          },
        },
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && data?.thread) {
        setActiveSession(convertServerThreadToSession(data.thread, data.ticket));
        setAutoResetNotice(null);
        setShowRecentsDrawer(false);
        setShowHeaderMenu(false);
        syncChatsWithServer({ adoptActiveIfPresent: false });
      }
    } catch {
      // ignore
    }
  };

  const handleLeaveAgentChat = async () => {
    setShowHeaderMenu(false);
    if (isStreamingRef.current) {
      handleStopStreaming();
    }
    try {
      const res = await fetch(
        `/api/support/chats/${encodeURIComponent(activeSession.id)}/leave`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildAuthHeaders(),
          },
          body: JSON.stringify({ language: browserLang }),
        },
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.success && data?.thread) {
          setActiveSession(convertServerThreadToSession(data.thread, data.ticket));
          syncChatsWithServer({ adoptActiveIfPresent: false });
          return;
        }
      }
    } catch {
      // Fallback locally below if offline/unreachable
    }
    const personaName = activeSession.persona?.name || VIRTUAL_SUPPORT_PERSONAS[0].name;
    const leaveMsg: ChatMessageItem = {
      id: `SYS-LEAVE-LOCAL-${Date.now().toString(36).toUpperCase()}`,
      sender: 'system',
      staffName: personaName,
      senderLabel: personaName,
      agentRoleTitle: 'DSLink Customer Support',
      text:
        browserLang === 'en'
          ? `${personaName} left the chat · Send a message anytime to connect again`
          : `${personaName} চ্যাট থেকে বের হয়েছেন · আবার মেসেজ দিলে সাপোর্ট এজেন্ট যুক্ত হবেন`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    updateActiveSessionMessages((prev) => [...prev, leaveMsg], {
      status: 'archived',
    });
  };

  const handleDeleteCustomerChat = async (
    conversationId: string,
    e?: React.MouseEvent,
  ) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(
        `/api/support/chats/${encodeURIComponent(conversationId)}`,
        {
          method: 'DELETE',
          headers: {
            ...buildAuthHeaders(),
          },
        },
      );
      if (!res.ok) return;
      setRecentChats((prev) =>
        prev.filter((c) => c.conversationId !== conversationId),
      );
      if (activeSession.id === conversationId) {
        setActiveSession((prev) => createFreshSession(browserLang, prev.persona?.id));
      }
    } catch {
      // ignore
    }
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(msgId);
      setTimeout(() => {
        setCopiedMessageId((prev) => (prev === msgId ? null : prev));
      }, 1800);
    } catch {
      // ignore
    }
  };

  const handleRegenerateMessage = (msg: ChatMessageItem, msgIndex: number) => {
    if (isStreaming || activeSession.staffTakeoverActive) return;
    let promptToReplay = msg.promptText || '';
    if (!promptToReplay) {
      for (let idx = msgIndex - 1; idx >= 0; idx--) {
        if (messages[idx]?.sender === 'user') {
          promptToReplay = messages[idx].text;
          break;
        }
      }
    }
    if (!promptToReplay) return;

    updateActiveSessionMessages((prev) => prev.filter((m) => m.id !== msg.id));
    sendChatMessage(promptToReplay, { skipAddingUserBubble: true });
  };

  const handleTicketWhatsAppHandoff = async (
    ticketId: string,
  ) => {
    try {
      const res = await fetch(
        `/api/support/tickets/${encodeURIComponent(ticketId)}/handoff`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
      );
      const data = await res.json();
      const updatedStatus: DSLinkSupportTicketStatus =
        data?.ticket?.status || 'WhatsApp Handoff Initiated';

      setActiveSession((prev) => ({
        ...prev,
        linkedTicketStatus: updatedStatus,
        linkedTicket: prev.linkedTicket
          ? { ...prev.linkedTicket, status: updatedStatus }
          : prev.linkedTicket,
        messages: prev.messages.map((m) =>
          m.ticket && m.ticket.ticketId === ticketId
            ? {
                ...m,
                ticket: {
                  ...m.ticket,
                  status: updatedStatus,
                  handoffStatus:
                    data?.ticket?.handoffStatus || 'whatsapp_handoff_clicked',
                },
              }
            : m,
        ),
      }));
    } catch {
      // non-fatal
    }
  };

  const handleQuickAddRecommendedToCart = (card: {
    productId: string;
    nameBn: string;
    category: 'purchase' | 'rental';
    oneTimePriceBdt: number;
    recommendedPlanId: string;
    recommendedPlanNameBn: string;
    recommendedPlanPriceBdt: number;
  }) => {
    addItemToCart({
      productId: card.productId,
      name: card.nameBn,
      category: card.category,
      quantity: 1,
      unitPriceOverrideBdt: card.oneTimePriceBdt,
      servicePlanId: card.recommendedPlanId,
      servicePlanName: card.recommendedPlanNameBn,
      servicePlanFeeBdt: card.recommendedPlanPriceBdt,
    });
    setAddedToCartProductId(card.productId);
    setTimeout(() => {
      setAddedToCartProductId((prev) =>
        prev === card.productId ? null : prev,
      );
    }, 2000);
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingAttachment({
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
    });
    e.target.value = '';
  };

  const handleFloatingSupportButtonClick = () => {
    setIsOpen(true);
    syncChatsWithServer({ adoptActiveIfPresent: false });
  };

  const buildTicketWhatsAppHref = (ticketId: string, ticketObj?: DSLinkSupportTicketRecord) => {
    const resolvedTicket = ticketObj || activeSession.linkedTicket;
    if (resolvedTicket?.whatsappUrl) {
      return resolvedTicket.whatsappUrl;
    }
    const digits =
      (resolvedTicket?.specialistWhatsappDigits || specialistWhatsappDigits || '').replace(
        /\D/g,
        '',
      ) || '8801326370218';
    const cleanName =
      resolvedTicket?.customerName && resolvedTicket.customerName !== 'Website Visitor'
        ? resolvedTicket.customerName.trim()
        : '';
    const cleanSummary = (resolvedTicket?.issueSummary || '').trim().slice(0, 220);
    const cleanInvestigation = (
      resolvedTicket?.troubleshootingPerformed ||
      'Initial virtual support troubleshooting performed; unresolved.'
    )
      .trim()
      .slice(0, 260);
    const lines = [
      'Hello DSLink Support,',
      '',
      'I need help with my support ticket.',
      '',
      `Ticket ID: ${ticketId}`,
      ...(cleanName ? ['', `Name: ${cleanName}`] : []),
      '',
      `Issue: ${cleanSummary || 'Customer support issue'}`,
      '',
      `AI Investigation: ${cleanInvestigation}`,
      '',
      'Please connect me with a support expert.',
    ];
    return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const renderSupportTicketCard = (ticket: DSLinkSupportTicketRecord) => {
    // Strictly require a real, backend-confirmed active ticket belonging to this conversation.
    if (
      !isConfirmedActiveTicketForConversation(
        ticket,
        activeSession.id,
        messages,
        Boolean(activeSession.explicitTicketLookup),
      )
    ) {
      return null;
    }
    const displayNumber =
      ticket.specialistWhatsappDisplay || specialistWhatsappDisplay;
    const whatsappDigitsCompact = '+8801326-370218';
    const hasAssignedRealExpert = Boolean(
      ticket.assignedAgentId && ticket.assignedAgentName,
    );
    const isStaffJoined = Boolean(
      ticket.humanAgentAccepted &&
        (ticket.staffTakeoverBy || ticket.assignedAgentName),
    );
    const joinedName = ticket.staffTakeoverBy || ticket.assignedAgentName;
    const statusLabel = isStaffJoined
      ? `${joinedName} joined (${ticket.status})`
      : ticket.status;
    const whatsappHref = buildTicketWhatsAppHref(ticket.ticketId, ticket);
    return (
      <div
        data-testid="support-ticket-card"
        className="mt-3 rounded-xl bg-[#0D1422] border border-emerald-500/25 p-4 space-y-3 text-[13px] min-w-0 max-w-full shadow-lg shadow-black/20"
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-bold text-white text-sm">
              Ticket: {ticket.ticketId}
            </span>
          </div>
          {(ticket.assignedDepartment || ticket.issueCategory) && (
            <div className="text-xs text-cyan-200 font-medium">
              Department: <span className="text-white">{ticket.assignedDepartment || ticket.issueCategory}</span>
            </div>
          )}
          {hasAssignedRealExpert && (
            <div className="text-xs text-emerald-200 font-medium">
              Assigned Expert: <span className="text-white font-semibold">{ticket.assignedAgentName}</span>
            </div>
          )}
          <div className="text-xs font-medium text-amber-300">
            Status: {statusLabel}
          </div>
        </div>

        <p className="text-slate-300 text-xs leading-relaxed break-words [overflow-wrap:anywhere]">
          {isStaffJoined
            ? `${joinedName} from DSLink Support`
            : hasAssignedRealExpert
            ? browserLang === 'bn'
              ? `আপনার টিকিটটি ${ticket.assignedDepartment || 'বিশেষজ্ঞ টিম'}-এর ${ticket.assignedAgentName}-কে জানানো হয়েছে। তিনি গ্রহণ করলে সরাসরি যুক্ত হবেন।`
              : `Your ticket has been assigned to ${ticket.assignedAgentName} (${ticket.assignedDepartment || 'Specialist Team'}). They will join once they accept the ticket.`
            : browserLang === 'bn'
            ? 'আমাদের বিশেষজ্ঞ টিম আপনার টিকিটটি পেয়েছে এবং শীঘ্রই একজন যাচাইকৃত স্পেশালিস্ট যুক্ত হবেন।'
            : 'Our team has received your ticket. It is queued for the next available verified specialist.'}
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
          <span className="font-mono text-xs text-slate-300">
            WhatsApp: {displayNumber}
          </span>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleTicketWhatsAppHandoff(ticket.ticketId)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp Support – {whatsappDigitsCompact}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  };

  const renderDynamicCards = (cards?: DSLinkDynamicChatCards) => {
    if (!cards) return null;

    return (
      <div className="mt-3 space-y-2.5 min-w-0 max-w-full">
        {cards.productRecommendations &&
          cards.productRecommendations.length > 0 && (
            <div className="grid grid-cols-1 gap-2">
              {cards.productRecommendations.map((prod) => {
                const isAdded = addedToCartProductId === prod.productId;
                return (
                  <div
                    key={prod.productId}
                    className="rounded-xl bg-[#0D1422] border border-slate-800/70 p-3 flex flex-col gap-2 min-w-0"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h5 className="font-semibold text-white text-[13.5px] break-words">
                        {prod.nameBn}
                      </h5>
                      <span className="font-mono font-semibold text-cyan-300 text-[13.5px] shrink-0">
                        {formatBdt(prod.oneTimePriceBdt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed break-words">
                      {prod.bestForBn}
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAddRecommendedToCart(prod)}
                        className="flex-1 py-2 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-white text-xs font-medium transition-colors cursor-pointer"
                      >
                        {isAdded ? 'কার্টে যোগ হয়েছে ✓' : 'কার্টে যোগ করুন'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleQuickAddRecommendedToCart(prod);
                          navigateHelper('/checkout');
                        }}
                        className="py-2 px-3 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 text-xs font-medium transition-colors cursor-pointer"
                      >
                        চেকআউট
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        {cards.subscriptionComparison &&
          cards.subscriptionComparison.length > 0 && (
            <div className="rounded-xl bg-[#0D1422] border border-slate-800/70 divide-y divide-white/[0.06]">
              {cards.subscriptionComparison.map((plan) => (
                <div
                  key={plan.id}
                  className="p-2.5 flex items-center justify-between gap-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-white break-words">
                      {plan.nameBn}
                    </div>
                    <div className="text-xs text-slate-400 break-words">
                      {plan.usageScopeBn}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-cyan-300 shrink-0 text-xs">
                    {formatBdt(plan.monthlyPriceBdt)}/মাস
                  </div>
                </div>
              ))}
            </div>
          )}

        {cards.paymentStatusCard && (
          <div className="rounded-xl bg-[#0D1422] border border-slate-800/70 p-3.5 space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-white">
                {cards.paymentStatusCard.orderId}
              </span>
              <span className="text-xs text-cyan-300 font-medium">
                {cards.paymentStatusCard.paymentStatus}
              </span>
            </div>
            <div className="text-slate-300 space-y-1 text-xs break-words">
              <div>পণ্য: {cards.paymentStatusCard.productName}</div>
              <div>
                মোট পরিমাণ:{' '}
                <strong className="text-white font-mono">
                  {formatBdt(cards.paymentStatusCard.totalBdt)}
                </strong>
              </div>
              <div>ট্র্যাকিং: {cards.paymentStatusCard.trackingInfo}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  navigateHelper(cards.paymentStatusCard!.payNowUrl)
                }
                className="flex-1 py-2 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                অর্ডার স্ট্যাটাস দেখুন
              </button>
              <a
                href={cards.paymentStatusCard.invoiceDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ইনভয়েস</span>
              </a>
            </div>
          </div>
        )}

        {cards.showCheckoutAction && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigateHelper('/checkout')}
              className="py-2 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>চেকআউট পেজে যান</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderSupportExperience = (isFullPage: boolean) => {
    const useFullScreenShell = isFullPage || isMobileOrPwa;
    const shouldShowTicket = Boolean(
      activeSession.showTicket !== false &&
        activeSession.staffTakeoverActive &&
        isConfirmedActiveTicketForConversation(
          activeSession.linkedTicket,
          activeSession.id,
          messages,
          Boolean(activeSession.explicitTicketLookup),
        ),
    );
    const hasOpenHumanHandoff = shouldShowTicket;
    const hasStaffReplied = messages.some((m) => m.sender === 'staff');

    const handleBackOrClose = () => {
      setShowHeaderMenu(false);
      setShowRecentsDrawer(false);
      if (isFullPage) {
        if (typeof window !== 'undefined' && window.history.length > 1) {
          window.history.back();
        } else {
          navigateHelper('/');
        }
      } else {
        setIsOpen(false);
      }
    };

    const fullScreenStyle: React.CSSProperties | undefined =
      useFullScreenShell && viewportRect
        ? {
            top: `${viewportRect.top}px`,
            left: `${viewportRect.left}px`,
            width: `${viewportRect.width}px`,
            height: `${viewportRect.height}px`,
            bottom: 'auto',
            right: 'auto',
          }
        : undefined;

    const shellClassName = useFullScreenShell
      ? viewportRect
        ? 'fixed z-50 bg-[#080C14] text-slate-100 flex flex-col overflow-hidden overscroll-none select-text'
        : 'fixed inset-0 z-50 h-[100dvh] w-full max-w-full bg-[#080C14] text-slate-100 flex flex-col overflow-hidden overscroll-none select-text'
      : `fixed top-0 right-0 bottom-0 z-50 w-full max-w-[100vw] ${
          isExpandedDesktop ? 'sm:w-[min(580px,94vw)]' : 'sm:w-[min(420px,92vw)]'
        } h-[100dvh] max-h-[100dvh] bg-[#080C14] border-l border-slate-800/70 text-slate-100 shadow-2xl flex flex-col overflow-hidden overscroll-none transition-[width] duration-200 select-text`;

    const isKeyboardActive = Boolean(viewportRect?.isKeyboardOpen);
    const hasUserMessages = messages.some((m) => m.sender === 'user');

    return (
      <div
        data-testid="dslink-support-chat"
        style={fullScreenStyle}
        className={shellClassName}
      >
        {/* Clean Single-Row Header:
            Mobile/PWA: Back + DSLink Support + Quick Language + Menu (New Chat, Recent Chats, Talk to Human)
            Desktop: DSLink Support + Quick Language + Menu + 1 Expand control + 1 Close button */}
        <header className="min-h-[3.5rem] pt-[env(safe-area-inset-top,0px)] px-2.5 sm:px-4 bg-[#080C14]/95 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 relative z-30">
          <div className="flex items-center gap-2 min-w-0">
            {useFullScreenShell ? (
              <button
                type="button"
                onClick={handleBackOrClose}
                className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <img
                src={OFFICIAL_HEADER_LOGO_URL}
                alt="DSLink"
                className="h-5 w-auto object-contain shrink-0"
              />
            )}

            <div className="min-w-0 leading-tight">
              {isAgentCurrentlyJoined(messages, activeSession.status) ? (
                <>
                  <h1 className="font-semibold text-[15px] text-white tracking-tight truncate flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="truncate">
                      {activeSession.persona?.name || VIRTUAL_SUPPORT_PERSONAS[0].name}
                    </span>
                  </h1>
                  <p className="text-[11px] text-emerald-300/85 truncate">
                    DSLink Customer Support
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-semibold text-[15px] text-white tracking-tight truncate">
                    DSLink Support
                  </h1>
                  <p className="text-[11px] text-slate-400 truncate">
                    {browserLang === 'bn'
                      ? 'নলেজ বেস · মেসেজ দিলে এজেন্ট যুক্ত হবেন'
                      : 'Knowledge Base · Agent joins when you message'}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setSupportLanguage(browserLang === 'bn' ? 'en' : 'bn')
              }
              className="min-h-[40px] sm:min-h-[34px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-slate-800/70 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer shrink-0"
              aria-label={uiStrings.switchLangAction}
              title={uiStrings.switchLangAction}
            >
              {browserLang === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            {/* Menu button containing New Chat, Recent Chats, Talk to human, and Language */}
            <button
              type="button"
              onClick={() => {
                setShowRecentsDrawer(false);
                setShowHeaderMenu((prev) => !prev);
                syncChatsWithServer({ adoptActiveIfPresent: false });
              }}
              className={`min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer ${
                showHeaderMenu ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:text-white'
              }`}
              aria-label="Chat menu"
              aria-expanded={showHeaderMenu}
              title="Menu"
            >
              <MoreVertical className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>

            {/* Desktop only: strictly ONE expand control and ONE close button */}
            {!useFullScreenShell && (
              <>
                <button
                  type="button"
                  onClick={() => setIsExpandedDesktop((prev) => !prev)}
                  className="hidden sm:flex w-9 h-9 rounded-xl hover:bg-white/[0.06] items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                  aria-label={isExpandedDesktop ? 'Collapse panel' : 'Expand panel'}
                  title={isExpandedDesktop ? 'Collapse panel' : 'Expand panel'}
                >
                  {isExpandedDesktop ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-9 h-9 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close support chat"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Header Menu Dropdown: New Chat, Recent Chats, Talk to Human, Language */}
          {showHeaderMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowHeaderMenu(false)}
                aria-hidden="true"
              />
              <div
                role="menu"
                className="absolute top-full right-2.5 sm:right-3 mt-1 w-60 max-w-[calc(100vw-20px)] rounded-xl bg-[#0F1624] border border-slate-800/80 shadow-2xl py-1.5 z-40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleStartNewConversation}
                  className="w-full min-h-[44px] px-3.5 text-left text-sm text-slate-100 hover:bg-white/[0.06] flex items-center gap-2.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{uiStrings.newChat}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    setShowRecentsDrawer(true);
                    syncChatsWithServer({ adoptActiveIfPresent: false });
                  }}
                  className="w-full min-h-[44px] px-3.5 text-left text-sm text-slate-100 hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{uiStrings.recentChats}</span>
                  </span>
                  {recentChats.length > 0 && (
                    <span className="text-xs font-mono text-slate-400">
                      {recentChats.length}
                    </span>
                  )}
                </button>

                {isAgentCurrentlyJoined(messages, activeSession.status) && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLeaveAgentChat}
                    className="w-full min-h-[44px] px-3.5 text-left text-sm text-amber-200 hover:bg-amber-500/10 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{uiStrings.endChat}</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/[0.07]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSupportLanguage(browserLang === 'bn' ? 'en' : 'bn');
                    setShowHeaderMenu(false);
                  }}
                  className="w-full min-h-[44px] px-3.5 text-left text-sm text-slate-100 hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{browserLang === 'bn' ? 'Language: বাংলা' : 'Language: English'}</span>
                  </span>
                  <span className="text-xs text-cyan-300 font-medium">
                    {browserLang === 'bn' ? 'EN' : 'বাংলা'}
                  </span>
                </button>

                <div className="my-1 border-t border-white/[0.07]" />
                <div className="px-3.5 py-2 text-[11px] leading-snug text-slate-400">
                  <div className="font-medium text-slate-300">
                    Virtual Support Agent
                  </div>
                  <div>
                    {browserLang === 'bn'
                      ? 'AI-চালিত সহায়তা — প্রয়োজনে বিশেষজ্ঞ টিমে যুক্ত হবে'
                      : 'AI-powered support before specialist handoff'}
                  </div>
                </div>
              </div>
            </>
          )}
        </header>

        {/* Recent Chats Overlay Panel (Clean, zero AI badges, full-width safe at 320px) */}
        {showRecentsDrawer && (
          <div className="absolute inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top,0px))] bottom-0 z-30 bg-[#080C14] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecentsDrawer(false)}
                  className="min-h-[40px] min-w-[40px] -ml-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                  aria-label="Back to chat"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="font-semibold text-sm text-white">
                  {uiStrings.recentChats}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleStartNewConversation}
                className="px-3 py-1.5 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 text-xs font-semibold cursor-pointer"
              >
                + {uiStrings.newChat}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
              {recentChats.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  {browserLang === 'bn'
                    ? 'এখনো কোনো সাম্প্রতিক চ্যাট নেই।'
                    : 'No recent chats yet.'}
                </div>
              ) : (
                recentChats.map((item) => (
                  <div
                    key={item.conversationId}
                    className={`rounded-xl border p-3 transition-colors space-y-2 ${
                      item.conversationId === activeSession.id
                        ? 'bg-white/[0.07] border-cyan-400/40'
                        : 'bg-[#0D131F] border-white/[0.08] hover:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenRecentChatTranscript(item.conversationId)
                      }
                      className="w-full text-left space-y-1 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-white break-words [overflow-wrap:anywhere] line-clamp-2">
                          {item.topic}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0 pt-0.5">
                          {item.status === 'active' ? 'Active' : 'Archived'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                        <span>
                          {new Date(item.lastActivityAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {item.linkedTicketId && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-cyan-300">
                              {item.linkedTicketId}
                            </span>
                            {item.linkedTicketStatus && (
                              <span className="text-slate-300">
                                ({item.linkedTicketStatus})
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() =>
                          handleContinueArchivedChat(item.conversationId)
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{uiStrings.continueChat}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) =>
                          handleDeleteCustomerChat(item.conversationId, e)
                        }
                        className="min-h-[36px] px-2.5 rounded-lg hover:bg-rose-500/15 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{uiStrings.deleteChat}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Auto-archive notice or viewing archived transcript banner */}
        {autoResetNotice && (
          <div className="px-3.5 py-2 bg-cyan-500/10 border-b border-cyan-400/20 flex items-center justify-between gap-2 text-xs text-cyan-200 shrink-0">
            <span className="min-w-0 break-words">{autoResetNotice}</span>
            <button
              type="button"
              onClick={() => setShowRecentsDrawer(true)}
              className="underline font-semibold text-cyan-300 shrink-0 cursor-pointer"
            >
              {uiStrings.recentChats}
            </button>
          </div>
        )}

        {activeSession.status === 'archived' && (
          <div className="px-3.5 py-2 bg-amber-500/12 border-b border-amber-400/25 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100 shrink-0">
            <span>
              {browserLang === 'bn'
                ? 'আর্কাইভ করা চ্যাট দেখছেন।'
                : 'Viewing an archived chat.'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleContinueArchivedChat(activeSession.id)}
                className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {uiStrings.continueChat}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCustomerChat(activeSession.id)}
                className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-200 font-medium text-xs cursor-pointer"
              >
                {uiStrings.deleteChat}
              </button>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          onClick={() => {
            if (showHeaderMenu) setShowHeaderMenu(false);
          }}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-3.5 sm:px-5 py-4 sm:py-5 relative"
        >
          <div className="max-w-2xl mx-auto space-y-4 min-w-0">
            {messages.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end min-w-0 gap-1">
                    <div className="max-w-[88%] sm:max-w-[82%] rounded-2xl rounded-tr-md bg-[#162840] border border-cyan-400/25 text-slate-50 px-3.5 py-2.5 text-[14.5px] sm:text-[15px] leading-[1.6] whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                      {msg.attachment && (
                        <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs text-cyan-300 max-w-full">
                          <Paperclip className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{msg.attachment.name}</span>
                        </div>
                      )}
                      <div>{msg.text}</div>
                    </div>
                    {msg.timestamp && (
                      <span className="text-[11px] text-slate-500 px-1 tabular-nums">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>
                );
              }

              if (msg.sender === 'system') {
                const isLeaveBanner = isLeftSystemMessage(msg);
                return (
                  <div
                    key={msg.id}
                    data-testid={
                      isLeaveBanner
                        ? 'agent-left-system-message'
                        : 'expert-joined-system-message'
                    }
                    className={`my-2 rounded-xl border px-3.5 py-2 text-center space-y-0.5 ${
                      isLeaveBanner
                        ? 'bg-slate-900/80 border-slate-700/60'
                        : 'bg-emerald-950/45 border-emerald-500/35'
                    }`}
                  >
                    <div
                      className={`text-[12.5px] font-medium ${
                        isLeaveBanner ? 'text-slate-200' : 'text-emerald-200'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {(msg.staffName || msg.agentRoleTitle) && (
                      <div
                        className={`text-[11px] flex flex-wrap items-center justify-center gap-1.5 ${
                          isLeaveBanner ? 'text-slate-400' : 'text-emerald-300/90'
                        }`}
                      >
                        {msg.staffName && (
                          <span
                            className={`font-semibold ${
                              isLeaveBanner ? 'text-slate-300' : 'text-white'
                            }`}
                          >
                            {msg.staffName}
                          </span>
                        )}
                        {msg.staffName && msg.agentRoleTitle && (
                          <span
                            className={
                              isLeaveBanner
                                ? 'text-slate-600'
                                : 'text-emerald-400/70'
                            }
                          >
                            •
                          </span>
                        )}
                        {msg.agentRoleTitle && (
                          <span>{msg.agentRoleTitle}</span>
                        )}
                      </div>
                    )}
                    {msg.timestamp && (
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {msg.timestamp}
                      </div>
                    )}
                  </div>
                );
              }

              const isStaff = msg.sender === 'staff';
              const senderDisplay = isStaff
                ? msg.staffName || msg.senderLabel || formatStaffDisplayLabel(msg.staffName)
                : msg.senderLabel || activeSession.persona?.name || VIRTUAL_SUPPORT_PERSONAS[0].name;

              return (
                <div key={msg.id} className="group space-y-1.5 min-w-0">
                  {/* Clean unboxed sender line + subtle timestamp */}
                  <div className="flex items-center justify-between gap-2 text-xs min-w-0 px-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`font-medium truncate ${
                          isStaff ? 'text-emerald-300' : 'text-slate-300'
                        }`}
                      >
                        {senderDisplay}
                      </span>
                      {isStaff && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-[10px] font-medium text-emerald-300 shrink-0">
                          Human Specialist
                        </span>
                      )}
                    </div>
                    {msg.timestamp && (
                      <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                        {msg.timestamp}
                      </span>
                    )}
                  </div>
                  {isStaff && msg.agentRoleTitle && (
                    <div className="text-[11px] text-emerald-200/80 px-0.5 -mt-1">
                      {msg.agentRoleTitle}
                    </div>
                  )}

                  <div
                    className={`min-w-0 max-w-full text-slate-100 break-words [overflow-wrap:anywhere] rounded-2xl rounded-tl-md px-3.5 py-3 ${
                      isStaff
                        ? 'bg-emerald-950/35 border border-emerald-500/25'
                        : 'bg-[#0E1624] border border-white/[0.08]'
                    }`}
                  >
                    {msg.text ? (
                      <StreamMarkdownRenderer content={msg.text} />
                    ) : waitingFirstToken && msg.isStreaming ? (
                      <div
                        className="inline-flex items-center gap-2 py-1"
                        aria-label={investigationStatus || 'Typing'}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-cyan-400/90 animate-pulse" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400/60 animate-pulse [animation-delay:150ms]" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400/35 animate-pulse [animation-delay:300ms]" />
                        </span>
                        {investigationStatus && (
                          <span className="text-xs text-slate-400">
                            {investigationStatus}
                          </span>
                        )}
                      </div>
                    ) : null}

                    {msg.ticket && renderSupportTicketCard(msg.ticket)}

                    {msg.orderSummary && (
                      <div className="mt-3 rounded-xl bg-[#0D1422] border border-slate-800/70 p-3.5 space-y-2.5 text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">
                            {browserLang === 'bn'
                              ? 'অর্ডার সামারি'
                              : 'Order Summary'}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            {msg.orderSummary.createdOrderId || 'Draft'}
                          </span>
                        </div>
                        <div className="space-y-1 text-slate-300 text-xs break-words">
                          <div>
                            {browserLang === 'bn' ? 'পণ্য' : 'Product'}:{' '}
                            <strong className="text-white">
                              {browserLang === 'bn'
                                ? msg.orderSummary.productNameBn
                                : msg.orderSummary.productNameEn}
                            </strong>{' '}
                            × {msg.orderSummary.quantity}
                          </div>
                          <div>
                            {browserLang === 'bn' ? 'প্ল্যান' : 'Plan'}:{' '}
                            {browserLang === 'bn'
                              ? msg.orderSummary.planNameBn
                              : msg.orderSummary.planNameEn}{' '}
                            ({formatBdt(msg.orderSummary.monthlyPlanTotalBdt)}/
                            {browserLang === 'bn' ? 'মাস' : 'mo'})
                          </div>
                          <div className="pt-0.5 text-cyan-300 font-semibold">
                            {browserLang === 'bn' ? 'মোট' : 'Total'}:{' '}
                            {formatBdt(msg.orderSummary.firstMonthPayableBdt)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            addItemToCart({
                              productId: msg.orderSummary!.productId,
                              name: msg.orderSummary!.productNameBn,
                              category: msg.orderSummary!.isRental
                                ? 'rental'
                                : 'purchase',
                              quantity: msg.orderSummary!.quantity,
                              servicePlanId: msg.orderSummary!.planId,
                              servicePlanName: msg.orderSummary!.planNameBn,
                              servicePlanFeeBdt:
                                msg.orderSummary!.monthlyPlanTotalBdt,
                            });
                            navigateHelper('/checkout');
                          }}
                          className="w-full min-h-[42px] py-2 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                        >
                          {uiStrings.checkoutButton}
                        </button>
                      </div>
                    )}

                    {renderDynamicCards(msg.dynamicCards)}

                    {msg.hasError && !msg.isStreaming && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => handleRegenerateMessage(msg, idx)}
                          className="min-h-[40px] py-1.5 px-3 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/30 text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{uiStrings.retry}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {!msg.isStreaming &&
                    msg.text &&
                    !msg.isWelcomeGreeting &&
                    msg.id !== 'welcome-msg' &&
                    !isStaff && (
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <button
                          type="button"
                          onClick={() => {
                            fetch(
                              `/api/support/chats/${encodeURIComponent(activeSession.id)}/feedback`,
                              {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', ...buildAuthHeaders() },
                                body: JSON.stringify({ resolved: true, rating: 5 }),
                              },
                            ).catch(() => {});
                          }}
                          className="min-h-[36px] px-2 rounded-lg hover:bg-emerald-500/15 hover:text-emerald-300 inline-flex items-center gap-1 text-xs transition-colors cursor-pointer"
                          aria-label="Helpful"
                          title={browserLang === 'bn' ? 'সমাধান হয়েছে' : 'Helpful / Resolved'}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            fetch(
                              `/api/support/chats/${encodeURIComponent(activeSession.id)}/feedback`,
                              {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', ...buildAuthHeaders() },
                                body: JSON.stringify({
                                  resolved: false,
                                  rating: 2,
                                  comment: msg.text.slice(0, 120),
                                }),
                              },
                            ).catch(() => {});
                          }}
                          className="min-h-[36px] px-2 rounded-lg hover:bg-amber-500/15 hover:text-amber-300 inline-flex items-center gap-1 text-xs transition-colors cursor-pointer"
                          aria-label="Need more help"
                          title={browserLang === 'bn' ? 'আরও সাহায্য প্রয়োজন' : 'Need more help'}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.text)}
                          className="min-h-[36px] px-2.5 rounded-lg hover:bg-white/[0.06] hover:text-slate-200 inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer"
                          aria-label={uiStrings.copy}
                        >
                          {copiedMessageId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-cyan-400" />
                              <span className="text-cyan-300">{uiStrings.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{uiStrings.copy}</span>
                            </>
                          )}
                        </button>
                        {!activeSession.staffTakeoverActive && (
                          <button
                            type="button"
                            onClick={() => handleRegenerateMessage(msg, idx)}
                            className="min-h-[36px] px-2.5 rounded-lg hover:bg-white/[0.06] hover:text-slate-200 inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer"
                            aria-label={uiStrings.regenerate}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{uiStrings.regenerate}</span>
                          </button>
                        )}
                      </div>
                    )}
                </div>
              );
            })}

            {/* One-tap Quick Questions on fresh chats so customers don't have to type from scratch */}
            {!hasUserMessages && !isStreaming && !isKeyboardActive && (
              <div
                data-testid="dslink-chat-quick-prompts"
                className="pt-2 space-y-2.5"
              >
                <div className="text-xs font-medium text-slate-400 px-0.5">
                  {uiStrings.quickPromptsTitle}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {uiStrings.quickPrompts.map((qp) => (
                    <button
                      key={qp.id}
                      type="button"
                      onClick={() => sendChatMessage(qp.prompt)}
                      className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#0F1726] hover:bg-[#152136] active:bg-[#192842] border border-slate-800/70 hover:border-cyan-400/45 text-left text-[13.5px] font-medium text-slate-100 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="leading-snug break-words">{qp.label}</span>
                      <ChevronRight className="w-4 h-4 text-cyan-400/80 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Dock: Jump to Latest + Talk to Human / Live Ticket Status + Keyboard-Optimized Composer */}
        <div
          className={`relative px-3 sm:px-4 pt-2 bg-[#080C14]/95 backdrop-blur-md border-t border-white/[0.08] shrink-0 ${
            isKeyboardActive
              ? 'pb-2'
              : 'pb-[max(12px,env(safe-area-inset-bottom,12px))]'
          }`}
        >
          {showScrollToBottom && (
            <button
              type="button"
              onClick={() => scrollToBottomIfNear(true)}
              className="absolute -top-12 right-4 min-h-[40px] px-3 rounded-xl bg-[#111A2B]/95 hover:bg-[#18253D] border border-cyan-400/35 text-cyan-300 text-xs font-semibold shadow-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer z-20"
              aria-label={uiStrings.jumpToLatest}
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>{uiStrings.jumpToLatest}</span>
            </button>
          )}

          <div className="max-w-2xl mx-auto space-y-2 min-w-0">
            {ticketError && (
              <div
                data-testid="ticket-creation-error"
                role="alert"
                className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 flex items-start justify-between gap-2 text-xs text-rose-200"
              >
                <span className="leading-relaxed">{ticketError}</span>
                <button
                  type="button"
                  onClick={() => setTicketError(null)}
                  className="shrink-0 p-0.5 text-rose-300 hover:text-white cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Confirmed live Ticket status bar (hidden by default until a real backend ticket is created) */}
            {hasOpenHumanHandoff && activeSession.linkedTicketId && activeSession.linkedTicket && (
              <div
                data-testid="human-handoff-status"
                className="rounded-xl bg-[#0E1525] border border-slate-800/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono font-semibold text-white">
                      {activeSession.linkedTicketId}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-cyan-300 font-medium">
                      {hasStaffReplied && activeSession.staffTakeoverBy
                        ? `${activeSession.staffTakeoverBy} from DSLink Support`
                        : activeSession.linkedTicket.assignedAgentId &&
                          activeSession.linkedTicket.assignedAgentName
                        ? `${activeSession.linkedTicket.assignedAgentName} (${activeSession.linkedTicket.status})`
                        : activeSession.linkedTicket.status}
                    </span>
                  </div>
                </div>

                <a
                  href={buildTicketWhatsAppHref(
                    activeSession.linkedTicketId,
                    activeSession.linkedTicket,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    handleTicketWhatsAppHandoff(activeSession.linkedTicketId!)
                  }
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-400/15 hover:bg-emerald-400/25 text-emerald-300 font-medium text-[11px] shrink-0 transition-colors"
                  title={specialistWhatsappDisplay}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp Support – +8801326-370218</span>
                </a>
              </div>
            )}

            {pendingAttachment && (
              <div className="px-3 py-1.5 rounded-xl bg-[#111826] border border-slate-800/70 flex items-center justify-between text-xs text-slate-200">
                <div className="flex items-center gap-2 min-w-0">
                  <Paperclip className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{pendingAttachment.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
                  aria-label="Remove attachment"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Keyboard-Optimized Composer: tap anywhere to focus, 16px no-zoom text, IME/Bangla safe Enter, 44px touch targets */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChatMessage(input);
              }}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button') === null) {
                  textareaRef.current?.focus();
                }
              }}
              className="ds-chat-composer rounded-2xl bg-[#111A2B] border border-slate-800 focus-within:border-cyan-400/75 focus-within:ring-2 focus-within:ring-cyan-400/15 px-2 py-1.5 flex items-end gap-1.5 transition-colors shadow-lg cursor-text"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.txt,.doc,.docx"
                onChange={handleAttachmentChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
                aria-label={uiStrings.attach}
                title={uiStrings.attach}
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                inputMode="text"
                enterKeyHint="send"
                autoCapitalize="sentences"
                autoCorrect="on"
                spellCheck={true}
                dir="auto"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onFocus={() => {
                  setIsComposerFocused(true);
                  if (showHeaderMenu) setShowHeaderMenu(false);
                  if (typeof window !== 'undefined' && useFullScreenShell) {
                    requestAnimationFrame(() => scrollToBottomIfNear(true));
                    setTimeout(() => {
                      window.scrollTo(0, 0);
                      scrollToBottomIfNear(true);
                    }, 120);
                    setTimeout(() => {
                      scrollToBottomIfNear(true);
                    }, 320);
                  } else {
                    requestAnimationFrame(() => scrollToBottomIfNear(true));
                  }
                }}
                onBlur={() => setIsComposerFocused(false)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) {
                    return;
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendChatMessage(input);
                  }
                }}
                placeholder={
                  hasOpenHumanHandoff
                    ? uiStrings.inputPlaceholderWaiting
                    : uiStrings.inputPlaceholder
                }
                aria-label={
                  hasOpenHumanHandoff
                    ? uiStrings.inputPlaceholderWaiting
                    : uiStrings.inputPlaceholder
                }
                className="ds-chat-textarea flex-1 min-w-0 min-h-[44px] max-h-[128px] py-[10px] px-1 bg-transparent text-[16px] lg:text-[15px] text-white placeholder:text-slate-400 focus:outline-none resize-none leading-[22px]"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  aria-label={uiStrings.stop}
                  title={uiStrings.stop}
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && !pendingAttachment}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.97] disabled:bg-white/[0.06] disabled:text-slate-600 text-slate-950 flex items-center justify-center transition-all shrink-0 cursor-pointer"
                  aria-label={uiStrings.send}
                  title={uiStrings.send}
                >
                  <ArrowUp className="w-5 h-5 stroke-[2.5]" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    );
  };

  if (mode === 'page') {
    return renderSupportExperience(true);
  }

  return (
    <>
      {!isOpen && !galleryZoomOpen && (
        <div
          className={`fixed z-40 transition-all ${
            hasMobileBottomNav
              ? pdpStickyBarActive
                ? 'right-[max(0.75rem,env(safe-area-inset-right,0px))] lg:right-5 bottom-[calc(7.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-5'
                : 'right-[max(0.75rem,env(safe-area-inset-right,0px))] sm:right-5 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] md:bottom-5'
              : 'right-[max(0.75rem,env(safe-area-inset-right,0px))] sm:right-5 bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:bottom-5'
          }`}
        >
          <button
            type="button"
            onClick={handleFloatingSupportButtonClick}
            aria-label="Open DSLink Support"
            title="DSLink Support"
            data-testid="open-dslink-support-btn"
            className="w-10 h-10 p-0 rounded-full justify-center sm:w-auto sm:h-auto sm:min-h-[42px] sm:px-3.5 sm:py-2 sm:gap-2 flex items-center bg-[#0B1220]/90 hover:bg-[#131F36] active:scale-[0.95] backdrop-blur-md text-white font-semibold text-xs sm:text-sm shadow-lg shadow-black/50 border border-cyan-400/40 hover:border-cyan-400/75 transition-all cursor-pointer"
          >
            <MessageSquare className="w-[18px] h-[18px] sm:w-4 sm:h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline whitespace-nowrap">
              DSLink Support
            </span>
          </button>
        </div>
      )}

      {isOpen && renderSupportExperience(false)}
    </>
  );
};
