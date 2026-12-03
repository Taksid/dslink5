import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Maximize2,
  MessageSquare,
  Minimize2,
  Paperclip,
  Plus,
  RotateCcw,
  ShoppingBag,
  Square,
  X,
} from 'lucide-react';
import { OFFICIAL_HEADER_LOGO_URL } from '../lib/domainConfig';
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
import { OPEN_DSLINK_AI_CHAT_EVENT } from '../pages/KnowledgeBaseFaqPage';

const SUPPORT_SESSIONS_STORAGE_KEY = 'dslink_support_sessions_v3';
const SUPPORT_ACTIVE_SESSION_ID_KEY = 'dslink_support_active_session_v3';
const SUPPORT_CHAT_SYNC_EVENT = 'dslink:support-chat-synced';

export const WELCOME_GREETING_BN =
  'আসসালামু আলাইকুম! আমি DSLink-এর AI সাপোর্ট সহকারী। আজ আপনাকে কীভাবে সাহায্য করতে পারি?';

export const WELCOME_GREETING_EN =
  'Hello! I am DSLink AI Support Assistant. How can I help you today?';

export const CHAT_UI_STRINGS = {
  bn: {
    welcome: WELCOME_GREETING_BN,
    newChat: 'নতুন চ্যাট',
    inputPlaceholder: 'আপনার প্রশ্ন বা সমস্যাটি লিখুন...',
    send: 'পাঠান',
    stop: 'বন্ধ করুন',
    retry: 'পুনরায় চেষ্টা করুন (Retry)',
    attach: 'ফাইল বা স্ক্রিনশট যুক্ত করুন',
    copy: 'কপি করুন',
    copied: 'কপি হয়েছে!',
    regenerate: 'আবার উত্তর দিন',
    errorDefault: 'সংযোগে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে নিচের Retry বাটনে ক্লিক করে আবার চেষ্টা করুন।',
    checkoutButton: 'চেকআউট করুন',
    whatsappButton: 'WhatsApp-এ কথা বলুন',
  },
  en: {
    welcome: WELCOME_GREETING_EN,
    newChat: 'New chat',
    inputPlaceholder: 'Type your question or issue...',
    send: 'Send',
    stop: 'Stop',
    retry: 'Retry',
    attach: 'Attach file or screenshot',
    copy: 'Copy',
    copied: 'Copied!',
    regenerate: 'Regenerate',
    errorDefault: 'Temporary connection issue. Please click Retry below to try again.',
    checkoutButton: 'Proceed to Checkout',
    whatsappButton: 'Chat on WhatsApp',
  },
};

const SUPPORT_LANG_STORAGE_KEY = 'dslink_support_lang_v1';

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

export interface ChatAttachmentMeta {
  name: string;
  sizeBytes: number;
  mimeType: string;
}

export interface ChatMessageItem {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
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
  updatedAt: string;
  messages: ChatMessageItem[];
}

function createInitialWelcomeMessage(lang: 'bn' | 'en'): ChatMessageItem {
  return {
    id: 'welcome-msg',
    sender: 'assistant',
    text: CHAT_UI_STRINGS[lang].welcome,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

function createFreshSession(lang: 'bn' | 'en'): SupportConversationSession {
  const id = `CONV-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  return {
    id,
    title: lang === 'bn' ? 'নতুন কথোপকথন' : 'New Conversation',
    updatedAt: new Date().toISOString(),
    messages: [createInitialWelcomeMessage(lang)],
  };
}

function loadStoredSessions(browserLang: 'bn' | 'en'): {
  sessions: SupportConversationSession[];
  activeId: string;
} {
  if (typeof window === 'undefined') {
    const fresh = createFreshSession(browserLang);
    return { sessions: [fresh], activeId: fresh.id };
  }
  try {
    const raw = window.localStorage.getItem(SUPPORT_SESSIONS_STORAGE_KEY);
    const activeRaw = window.localStorage.getItem(SUPPORT_ACTIVE_SESSION_ID_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized: SupportConversationSession[] = parsed.map((s: any) => ({
          id: String(s.id || `CONV-${Date.now()}`),
          title: String(s.title || (browserLang === 'bn' ? 'কথোপকথন' : 'Conversation')),
          updatedAt: String(s.updatedAt || new Date().toISOString()),
          messages:
            Array.isArray(s.messages) && s.messages.length > 0
              ? s.messages.map((m: ChatMessageItem) => ({
                  ...m,
                  isStreaming: false,
                  text:
                    m.id === 'welcome-msg'
                      ? CHAT_UI_STRINGS[browserLang].welcome
                      : String(m.text || ''),
                }))
              : [createInitialWelcomeMessage(browserLang)],
        }));
        const matchedActive =
          sanitized.find((s) => s.id === activeRaw)?.id || sanitized[0].id;
        return { sessions: sanitized, activeId: matchedActive };
      }
    }
  } catch {
    // ignore storage read errors
  }
  const fresh = createFreshSession(browserLang);
  try {
    window.localStorage.setItem(
      SUPPORT_SESSIONS_STORAGE_KEY,
      JSON.stringify([fresh]),
    );
    window.localStorage.setItem(SUPPORT_ACTIVE_SESSION_ID_KEY, fresh.id);
  } catch {
    // ignore storage write errors
  }
  return { sessions: [fresh], activeId: fresh.id };
}

function saveStoredSessions(
  sessions: SupportConversationSession[],
  activeId: string,
  sourceInstanceId?: string,
) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SUPPORT_SESSIONS_STORAGE_KEY,
      JSON.stringify(sessions.slice(0, 20)),
    );
    window.localStorage.setItem(SUPPORT_ACTIVE_SESSION_ID_KEY, activeId);
    window.dispatchEvent(
      new CustomEvent(SUPPORT_CHAT_SYNC_EVENT, {
        detail: { sourceInstanceId },
      }),
    );
  } catch {
    // ignore storage write errors
  }
}

/**
 * Clean, zero-flicker Markdown renderer supporting paragraphs, lists, tables,
 * bold text, inline code, and clickable links during real-time token streaming.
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
              className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono text-[13.5px] text-cyan-200"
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
              className="text-cyan-400 hover:text-cyan-300 underline underline-offset-4 transition-colors"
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

      // Markdown table block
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
              className="my-3 overflow-x-auto rounded-xl border border-white/10 bg-[#0D131F]"
            >
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-white/10 text-slate-300 bg-white/[0.03]">
                    {header.map((h, hIdx) => (
                      <th key={hIdx} className="py-2.5 px-3 font-semibold">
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
                          <td key={cIdx} className="py-2 px-3 text-slate-200">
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

      // Bullet or numbered list block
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
            className="my-2.5 space-y-1.5 pl-4 list-disc marker:text-cyan-400/80"
          >
            {listItems.map((item, idx) => (
              <li
                key={idx}
                className="text-[15px] sm:text-[15.5px] leading-[1.7] text-slate-200 pl-1"
              >
                {renderInline(item)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      // Heading
      if (/^#{1,3}\s+/.test(trimmed)) {
        const headingText = trimmed.replace(/^#{1,3}\s+/, '');
        elements.push(
          <h4
            key={`h-${i}`}
            className="mt-3 mb-1.5 text-[16px] font-semibold text-white tracking-tight"
          >
            {renderInline(headingText)}
          </h4>,
        );
        i++;
        continue;
      }

      // Standard paragraph
      elements.push(
        <p
          key={`p-${i}`}
          className="text-[15px] sm:text-[15.5px] leading-[1.7] text-slate-200"
        >
          {renderInline(trimmed)}
        </p>,
      );
      i++;
    }

    return <div className="space-y-3">{elements}</div>;
  },
);

interface DSLinkAIChatWidgetProps {
  mode?: 'widget' | 'page';
  onNavigate?: (path: string) => void;
}

export const DSLinkAIChatWidget: React.FC<DSLinkAIChatWidgetProps> = ({
  mode = 'widget',
  onNavigate,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(mode === 'page');
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isExpandedDesktop, setIsExpandedDesktop] = useState<boolean>(false);
  const [showHistoryMenu, setShowHistoryMenu] = useState<boolean>(false);

  const instanceIdRef = useRef<string>(
    `inst-${Math.random().toString(36).slice(2, 9)}`,
  );
  const isStreamingRef = useRef<boolean>(false);

  const [browserLang, setBrowserLangState] = useState<'bn' | 'en'>(() => detectBrowserPreferredLanguage());
  const uiStrings = CHAT_UI_STRINGS[browserLang];

  const [initialStored] = useState(() => loadStoredSessions(browserLang));
  const [sessions, setSessions] = useState<SupportConversationSession[]>(
    initialStored.sessions,
  );

  const setSupportLanguage = useCallback((nextLang: 'bn' | 'en') => {
    setBrowserLangState(nextLang);
    try {
      window.localStorage.setItem(SUPPORT_LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage write errors
    }
    setSessions((prev) =>
      prev.map((sess) => ({
        ...sess,
        messages: sess.messages.map((m) =>
          m.id === 'welcome-msg'
            ? { ...m, text: CHAT_UI_STRINGS[nextLang].welcome }
            : m,
        ),
      })),
    );
  }, []);
  const [activeSessionId, setActiveSessionId] = useState<string>(
    initialStored.activeId,
  );

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [waitingFirstToken, setWaitingFirstToken] = useState(false);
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

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ||
    sessions[0] ||
    createFreshSession(browserLang);
  const messages = activeSession.messages;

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

  // Sync sessions across tabs / between floating drawer and /support route
  useEffect(() => {
    const handleSync = (ev?: Event) => {
      const customEv = ev as CustomEvent<{ sourceInstanceId?: string }>;
      if (
        customEv?.detail?.sourceInstanceId &&
        customEv.detail.sourceInstanceId === instanceIdRef.current
      ) {
        return;
      }
      if (isStreamingRef.current) return;
      const loaded = loadStoredSessions(browserLang);
      setSessions(loaded.sessions);
      setActiveSessionId(loaded.activeId);
    };
    window.addEventListener(SUPPORT_CHAT_SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(SUPPORT_CHAT_SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const updateActiveSessionMessages = useCallback(
    (
      updater: (prev: ChatMessageItem[]) => ChatMessageItem[],
      firstUserPromptForTitle?: string,
    ) => {
      setSessions((prevSessions) => {
        const list =
          prevSessions.length > 0 ? prevSessions : [createFreshSession(browserLang)];
        const targetId = list.some((s) => s.id === activeSessionId)
          ? activeSessionId
          : list[0].id;

        const nextSessions = list.map((sess) => {
          if (sess.id !== targetId) return sess;
          const nextMsgs = updater(sess.messages);
          const nextTitle =
            firstUserPromptForTitle &&
            (sess.title === 'নতুন কথোপকথন' || sess.messages.length <= 2)
              ? firstUserPromptForTitle.slice(0, 42)
              : sess.title;
          return {
            ...sess,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: nextMsgs,
          };
        });
        saveStoredSessions(nextSessions, targetId, instanceIdRef.current);
        return nextSessions;
      });
    },
    [activeSessionId],
  );

  // Check if URL contains ?ticket=DSL-SUP-...&ref=... and display ticket inside conversation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const ticketIdParam = params.get('ticket');
    const refParam = params.get('ref');
    if (ticketIdParam) {
      if (mode === 'widget') {
        setIsOpen(true);
        setIsMinimized(false);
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
            updateActiveSessionMessages((prev) => {
              if (
                prev.some(
                  (m) => m.ticket && m.ticket.ticketId === loadedTicket.ticketId,
                )
              ) {
                return prev;
              }
              return [
                ...prev,
                {
                  id: `ticket-ref-${loadedTicket.ticketId}`,
                  sender: 'assistant',
                  text: `আপনার সাপোর্ট টিকিট (${loadedTicket.ticketId}) লোড করা হয়েছে। নিচের বাটনে ক্লিক করে সরাসরি WhatsApp-এ আমাদের সাপোর্ট এজেন্টের সঙ্গে কথা বলুন।`,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  ticket: loadedTicket,
                },
              ];
            });
          }
        })
        .catch(() => {});
    }
  }, [mode, updateActiveSessionMessages]);

  // Smart scroll tracking: only auto-scroll when user is near the bottom
  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 120;
  };

  const scrollToBottomIfNear = useCallback((force = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (force || isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottomIfNear(false);
  }, [messages, isOpen, isMinimized, scrollToBottomIfNear]);

  // Auto-resize multiline textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(132, Math.max(24, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [input]);

  // Execute confirmed backend clientAction directives (ADD_TO_CART, CLEAR_CART, NAVIGATE)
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

  // Stop ongoing streaming response cleanly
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

  // Send message & consume real-time SSE token stream from /api/ai/chat/stream
  // with automatic non-streaming fallback to /api/ai/chat if streaming fails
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
      const userMsg: ChatMessageItem = {
        id: `u-${uniqueBase}`,
        sender: 'user',
        text: userDisplay,
        timestamp: nowTime,
        ...(attachmentToSend ? { attachment: attachmentToSend } : {}),
      };

      const assistantMsgId = `a-${uniqueBase + 1}`;
      const placeholderAssistantMsg: ChatMessageItem = {
        id: assistantMsgId,
        sender: 'assistant',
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
        .filter((m) => m.text.trim().length > 0 && !m.hasError)
        .slice(-14)
        .map((m) => ({
          id: m.id,
          sender: m.sender,
          text: m.text,
          timestamp: m.timestamp,
        }));

      isNearBottomRef.current = true;
      isStreamingRef.current = true;
      setIsStreaming(true);
      setWaitingFirstToken(true);

      updateActiveSessionMessages(
        (prev) => [
          ...prev,
          ...(options?.skipAddingUserBubble ? [] : [userMsg]),
          placeholderAssistantMsg,
        ],
        userDisplay,
      );

      if (!options?.skipAddingUserBubble) {
        setInput('');
        setPendingAttachment(null);
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let streamedText = '';
      let completedViaStream = false;
      let streamExplicitError: string | null = null;
      let toolActionApplied = false;

      const applyCompletedPayload = (
        finalPayload: DSLinkAIChatResponsePayload,
        fallbackText?: string,
      ) => {
        setWaitingFirstToken(false);
        if (finalPayload.language === 'bn' || finalPayload.language === 'en') {
          setSupportLanguage(finalPayload.language);
        }
        if (finalPayload.clientAction && !toolActionApplied) {
          toolActionApplied = true;
          executeClientAction(finalPayload.clientAction);
        }
        updateActiveSessionMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text:
                    finalPayload.reply ||
                    fallbackText ||
                    streamedText ||
                    'আপনার প্রশ্নের উত্তর নিচে দেওয়া হলো।',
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
          if (parsed.type === 'meta' && (parsed.language === 'bn' || parsed.language === 'en')) {
            setSupportLanguage(parsed.language);
          } else if (parsed.type === 'delta' && typeof parsed.text === 'string') {
            streamedText += parsed.text;
            setWaitingFirstToken(false);
            updateActiveSessionMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: streamedText, hasError: false }
                  : m,
              ),
            );
          } else if (parsed.type === 'error') {
            streamExplicitError = String(parsed.error || uiStrings.errorDefault);
          } else if (parsed.type === 'done' && parsed.payload) {
            completedViaStream = true;
            applyCompletedPayload(parsed.payload, streamedText);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      };

      try {
        // Attempt 1: Real-time SSE Streaming (/api/ai/chat/stream)
        let streamAttemptFailed = false;
        try {
          const res = await fetch('/api/ai/chat/stream', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
            },
            body: JSON.stringify({
              message: effectiveMessage,
              stream: true,
              preferredLanguage: browserLang,
              conversationReference: activeSession.id,
              conversationHistory: historySnapshot,
            }),
            signal: controller.signal,
          });

          if (!res.ok || !res.body) {
            if (res.status === 500 || res.status === 503) {
              const errJson = await res.json().catch(() => null);
              streamExplicitError = String(errJson?.error || uiStrings.errorDefault);
            }
            throw new Error(`STREAM_HTTP_${res.status}`);
          }

          const contentType = String(
            res.headers.get('content-type') || '',
          ).toLowerCase();

          // If a proxy returned application/json directly instead of text/event-stream, parse it cleanly
          if (contentType.includes('application/json')) {
            const jsonData = await res.json();
            if (jsonData?.success && jsonData?.reply) {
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
          if (
            streamErr?.name === 'AbortError' ||
            controller.signal.aborted
          ) {
            throw streamErr;
          }
          streamAttemptFailed = true;
        }

        // If stream ended with partial text (even after mid-stream interruption), preserve it without retrying a second turn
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

        // Attempt 2: Non-Streaming Fallback (/api/ai/chat) ONLY if no response or explicit server failure occurred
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
            },
            body: JSON.stringify({
              message: effectiveMessage,
              stream: false,
              preferredLanguage: browserLang,
              conversationReference: activeSession.id,
              conversationHistory: historySnapshot,
            }),
            signal: controller.signal,
          });

          if (!fallbackRes.ok) {
            const fallbackErr = await fallbackRes.json().catch(() => null);
            throw new Error(fallbackErr?.error || `FALLBACK_HTTP_${fallbackRes.status}`);
          }

          const fallbackData: DSLinkAIChatResponsePayload =
            await fallbackRes.json();
          if (!fallbackData?.success && !fallbackData?.reply) {
            throw new Error('INVALID_AI_PAYLOAD');
          }

          applyCompletedPayload(fallbackData);
        }
      } catch (err: any) {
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
        isStreamingRef.current = false;
        setIsStreaming(false);
        setWaitingFirstToken(false);
        abortControllerRef.current = null;
      }
    },
    [
      activeSession.id,
      browserLang,
      executeClientAction,
      messages,
      pendingAttachment,
      setSupportLanguage,
      uiStrings.errorDefault,
      updateActiveSessionMessages,
    ],
  );

  // Listen for external "Open AI Support" events across the site
  useEffect(() => {
    const handleOpenEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<{ prompt?: string }>;
      const prompt = customEv.detail?.prompt?.trim();
      if (
        typeof window !== 'undefined' &&
        window.innerWidth < 768 &&
        mode === 'widget'
      ) {
        navigateHelper('/support');
        if (prompt) {
          setTimeout(() => sendChatMessage(prompt), 80);
        }
        return;
      }
      setIsOpen(true);
      setIsMinimized(false);
      if (prompt) {
        sendChatMessage(prompt);
      }
    };
    window.addEventListener(OPEN_DSLINK_AI_CHAT_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener(OPEN_DSLINK_AI_CHAT_EVENT, handleOpenEvent);
    };
  }, [mode, navigateHelper, sendChatMessage]);

  const handleStartNewConversation = () => {
    if (isStreamingRef.current) {
      handleStopStreaming();
    }
    const fresh = createFreshSession(browserLang);
    const nextList = [fresh, ...sessions];
    setSessions(nextList);
    setActiveSessionId(fresh.id);
    saveStoredSessions(nextList, fresh.id, instanceIdRef.current);
    setShowHistoryMenu(false);
  };

  const handleSelectSession = (sessionId: string) => {
    if (isStreamingRef.current) {
      handleStopStreaming();
    }
    setActiveSessionId(sessionId);
    saveStoredSessions(sessions, sessionId, instanceIdRef.current);
    setShowHistoryMenu(false);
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
    if (isStreaming) return;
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

  // Record WhatsApp Handoff on the backend when user clicks "WhatsApp-এ কথা বলুন"
  const handleTicketWhatsAppHandoff = async (
    ticket: DSLinkSupportTicketRecord,
  ) => {
    try {
      const res = await fetch(
        `/api/support/tickets/${encodeURIComponent(ticket.ticketId)}/handoff`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
      );
      const data = await res.json();
      const updatedStatus: DSLinkSupportTicketStatus =
        data?.ticket?.status || 'WhatsApp Handoff Initiated';

      updateActiveSessionMessages((prev) =>
        prev.map((m) =>
          m.ticket && m.ticket.ticketId === ticket.ticketId
            ? {
                ...m,
                ticket: {
                  ...m.ticket,
                  status: updatedStatus,
                },
              }
            : m,
        ),
      );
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
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      navigateHelper('/support');
      return;
    }
    setIsOpen(true);
    setIsMinimized(false);
  };

  // Compact Intelligent Human Support Ticket Card (Section 9)
  const renderSupportTicketCard = (ticket: DSLinkSupportTicketRecord) => (
    <div className="mt-4 rounded-2xl bg-[#0D1422] border border-white/10 p-4 space-y-3 text-[13.5px]">
      <div className="flex items-center justify-between gap-3">
        <div className="font-mono font-semibold text-white tracking-tight">
          Ticket ID: {ticket.ticketId}
        </div>
        <span className="text-xs text-cyan-300 font-medium">
          {ticket.status}
        </span>
      </div>

      <p className="text-slate-300 leading-relaxed">{ticket.issueSummary}</p>

      <div className="pt-1">
        <a
          href={ticket.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleTicketWhatsAppHandoff(ticket)}
          className="w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150"
        >
          <MessageSquare className="w-4 h-4" />
          <span>WhatsApp-এ কথা বলুন</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );

  // Dynamic In-Conversation Cards (Section 8)
  const renderDynamicCards = (cards?: DSLinkDynamicChatCards) => {
    if (!cards) return null;

    return (
      <div className="mt-4 space-y-3">
        {/* Product Recommendation Cards */}
        {cards.productRecommendations &&
          cards.productRecommendations.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cards.productRecommendations.map((prod) => {
                const isAdded = addedToCartProductId === prod.productId;
                return (
                  <div
                    key={prod.productId}
                    className="rounded-xl bg-[#0D1422] border border-white/10 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h5 className="font-semibold text-white text-[14px]">
                          {prod.nameBn}
                        </h5>
                        <span className="font-mono font-semibold text-cyan-300 text-[14px] shrink-0">
                          {formatBdt(prod.oneTimePriceBdt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {prod.bestForBn}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleQuickAddRecommendedToCart(prod)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-white text-xs font-medium transition-colors duration-150 cursor-pointer"
                      >
                        {isAdded ? 'কার্টে যোগ হয়েছে ✓' : 'কার্টে যোগ করুন'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleQuickAddRecommendedToCart(prod);
                          navigateHelper('/checkout');
                        }}
                        className="py-1.5 px-2.5 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-300 text-xs font-medium transition-colors duration-150 cursor-pointer"
                      >
                        চেকআউট
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        {/* Subscription Comparison Cards */}
        {cards.subscriptionComparison &&
          cards.subscriptionComparison.length > 0 && (
            <div className="rounded-xl bg-[#0D1422] border border-white/10 divide-y divide-white/[0.06]">
              {cards.subscriptionComparison.map((plan) => (
                <div
                  key={plan.id}
                  className="p-3 flex items-center justify-between gap-3 text-[13.5px]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-white">{plan.nameBn}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {plan.usageScopeBn}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-cyan-300 shrink-0">
                    {formatBdt(plan.monthlyPriceBdt)}/মাস
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* Payment Status & Invoice Download Card */}
        {cards.paymentStatusCard && (
          <div className="rounded-xl bg-[#0D1422] border border-white/10 p-4 space-y-3 text-[13.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-white">
                {cards.paymentStatusCard.orderId}
              </span>
              <span className="text-xs text-cyan-300 font-medium">
                {cards.paymentStatusCard.paymentStatus}
              </span>
            </div>
            <div className="text-slate-300 space-y-1 text-xs">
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
                className="flex-1 py-2 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition-colors duration-150 cursor-pointer"
              >
                পেমেন্ট / অর্ডার স্ট্যাটাস দেখুন
              </button>
              <a
                href={cards.paymentStatusCard.invoiceDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 font-medium text-xs inline-flex items-center gap-1.5 transition-colors duration-150"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ইনভয়েস</span>
              </a>
            </div>
          </div>
        )}

        {/* Direct Checkout Button when item added to cart */}
        {cards.showCheckoutAction && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigateHelper('/checkout')}
              className="py-2 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>চেকআউট পেজে যান</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  // Main Conversational Experience (shared by Mobile full-screen /support and Desktop right-side panel)
  const renderSupportExperience = (isFullPage: boolean) => (
    <div
      className={
        isFullPage
          ? 'h-[100dvh] w-full bg-[#080C14] text-slate-100 flex flex-col overflow-hidden select-text'
          : `fixed top-0 right-0 bottom-0 z-50 w-full ${
              isExpandedDesktop ? 'sm:w-[600px]' : 'sm:w-[440px]'
            } bg-[#080C14] border-l border-white/10 text-slate-100 shadow-2xl flex flex-col overflow-hidden transition-[width] duration-200`
      }
    >
      {/* 2. Minimal Header: Back button, DEVSPARK LINK logo, DSLink Support, New conversation / History menu */}
      <header className="h-14 px-4 bg-[#080C14]/95 backdrop-blur-md border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0 relative z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isFullPage) {
                if (
                  typeof window !== 'undefined' &&
                  window.history.length > 1
                ) {
                  window.history.back();
                } else {
                  navigateHelper('/');
                }
              } else {
                setIsOpen(false);
              }
            }}
            className="w-9 h-9 -ml-1 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <img
            src={OFFICIAL_HEADER_LOGO_URL}
            alt="DEVSPARK LINK"
            className="h-5 w-auto object-contain shrink-0"
          />

          <h1 className="font-semibold text-[15px] text-white tracking-tight truncate">
            DSLink Support
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setSupportLanguage(browserLang === 'bn' ? 'en' : 'bn')}
            className="h-9 px-2.5 rounded-xl hover:bg-white/[0.06] text-cyan-300 hover:text-cyan-200 inline-flex items-center text-xs font-semibold transition-colors duration-150 cursor-pointer"
            title={browserLang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
            aria-label={browserLang === 'bn' ? 'Switch to English' : 'Switch to Bangla'}
          >
            {browserLang === 'bn' ? 'EN' : 'বাংলা'}
          </button>
          <button
            type="button"
            onClick={handleStartNewConversation}
            className="h-9 px-2.5 rounded-xl hover:bg-white/[0.06] text-slate-300 hover:text-white inline-flex items-center gap-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer"
            title="New conversation"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{uiStrings.newChat}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHistoryMenu((prev) => !prev)}
            className={`w-9 h-9 rounded-xl hover:bg-white/[0.06] flex items-center justify-center transition-colors duration-150 cursor-pointer ${
              showHistoryMenu ? 'bg-white/[0.08] text-white' : 'text-slate-300'
            }`}
            aria-label="Conversation history"
            title="Conversation history"
          >
            <Clock className="w-4 h-4" />
          </button>

          {!isFullPage && (
            <>
              <button
                type="button"
                onClick={() => setIsExpandedDesktop((prev) => !prev)}
                className="hidden sm:flex w-9 h-9 rounded-xl hover:bg-white/[0.06] items-center justify-center text-slate-400 hover:text-white transition-colors duration-150 cursor-pointer"
                aria-label="Toggle width"
                title="Expand or collapse panel width"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                className="w-9 h-9 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white transition-colors duration-150 cursor-pointer"
                aria-label="Minimize"
                title="Minimize"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-9 h-9 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white transition-colors duration-150 cursor-pointer"
                aria-label="Close"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Conversation History Popover Menu */}
        {showHistoryMenu && (
          <div className="absolute top-14 right-3 w-72 rounded-2xl bg-[#0D131F] border border-white/10 shadow-2xl p-2 z-30 space-y-1">
            <div className="px-2.5 py-1.5 flex items-center justify-between text-xs text-slate-400">
              <span>{browserLang === 'bn' ? 'সাম্প্রতিক কথোপকথন' : 'Recent Conversations'}</span>
              <button
                type="button"
                onClick={handleStartNewConversation}
                className="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
              >
                + {uiStrings.newChat}
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-0.5">
              {sessions.map((sess) => (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => handleSelectSession(sess.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs truncate transition-colors duration-150 cursor-pointer ${
                    sess.id === activeSession.id
                      ? 'bg-white/[0.08] text-white font-medium'
                      : 'text-slate-300 hover:bg-white/[0.04]'
                  }`}
                >
                  {sess.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* 5. Premium Message Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        onClick={() => {
          if (showHistoryMenu) setShowHistoryMenu(false);
        }}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
      >
        <div className="max-w-2xl mx-auto space-y-6">
          {messages.map((msg, idx) => {
            const isUser = msg.sender === 'user';
            if (isUser) {
              return (
                <div key={msg.id} className="flex flex-col items-end">
                  <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl bg-[#141C2B] text-slate-100 px-4 py-2.5 text-[15px] sm:text-[15.5px] leading-[1.65] whitespace-pre-wrap break-words">
                    {msg.attachment && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs text-cyan-300">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{msg.attachment.name}</span>
                      </div>
                    )}
                    <div>{msg.text}</div>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="group space-y-2">
                {/* Open-canvas natural AI response without oversized bordered boxes */}
                <div className="text-slate-100 break-words">
                  {msg.text ? (
                    <StreamMarkdownRenderer content={msg.text} />
                  ) : waitingFirstToken && msg.isStreaming ? (
                    <div
                      className="inline-flex items-center gap-1.5 py-2"
                      aria-label="Generating response"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400/80 animate-pulse" />
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400/60 animate-pulse [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400/40 animate-pulse [animation-delay:300ms]" />
                    </div>
                  ) : null}

                  {/* In-Conversation Support Ticket Card (Section 9) */}
                  {msg.ticket && renderSupportTicketCard(msg.ticket)}

                  {/* In-Conversation Order Confirmation Card (Section 8) */}
                  {msg.orderSummary && (
                    <div className="mt-4 rounded-2xl bg-[#0D1422] border border-white/10 p-4 space-y-3 text-[13.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {browserLang === 'bn' ? 'অর্ডার কনফার্মেশন সামারি' : 'Order Confirmation Summary'}
                        </span>
                        <span className="text-xs text-slate-400">
                          {msg.orderSummary.createdOrderId ||
                            'Pending Verification'}
                        </span>
                      </div>
                      <div className="space-y-1 text-slate-300 text-xs">
                        <div>
                          {browserLang === 'bn' ? 'পণ্য' : 'Product'}:{' '}
                          <strong className="text-white">
                            {browserLang === 'bn' ? msg.orderSummary.productNameBn : msg.orderSummary.productNameEn}
                          </strong>{' '}
                          × {msg.orderSummary.quantity}
                        </div>
                        <div>
                          {browserLang === 'bn' ? 'মাসিক প্ল্যান' : 'Monthly Plan'}: {browserLang === 'bn' ? msg.orderSummary.planNameBn : msg.orderSummary.planNameEn} (
                          {formatBdt(msg.orderSummary.monthlyPlanTotalBdt)}/{browserLang === 'bn' ? 'মাস' : 'mo'})
                        </div>
                        <div className="pt-1 text-cyan-300 font-semibold">
                          {browserLang === 'bn' ? 'মোট দেয়' : 'Total Payable'}:{' '}
                          {formatBdt(msg.orderSummary.firstMonthPayableBdt)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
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
                          className="flex-1 py-2 px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition-colors duration-150 cursor-pointer"
                        >
                          {uiStrings.checkoutButton}
                        </button>
                        <a
                          href={msg.orderSummary.whatsappHandoffUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 font-medium text-xs inline-flex items-center gap-1.5 transition-colors duration-150"
                        >
                          <span>{uiStrings.whatsappButton}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Product / Plan / Payment Cards (Section 8) */}
                  {renderDynamicCards(msg.dynamicCards)}

                  {/* Error Retry Action Button (Section 5) */}
                  {msg.hasError && !msg.isStreaming && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => handleRegenerateMessage(msg, idx)}
                        className="py-1.5 px-3.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/30 text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{uiStrings.retry}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Subtle Copy & Regenerate Controls */}
                {!msg.isStreaming && msg.text && msg.id !== 'welcome-msg' && (
                  <div className="flex items-center gap-1 pt-0.5 text-slate-500">
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg.id, msg.text)}
                      className="p-1.5 rounded-lg hover:bg-white/[0.05] hover:text-slate-300 transition-colors duration-150 cursor-pointer"
                      aria-label="Copy response"
                      title="Copy response"
                    >
                      {copiedMessageId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-cyan-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegenerateMessage(msg, idx)}
                      className="p-1.5 rounded-lg hover:bg-white/[0.05] hover:text-slate-300 transition-colors duration-150 cursor-pointer"
                      aria-label="Regenerate response"
                      title="Regenerate response"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Modern ChatGPT-Style Message Composer */}
      <div className="px-3 sm:px-5 pt-2 pb-[max(12px,env(safe-area-inset-bottom,12px))] bg-[#080C14] shrink-0">
        <div className="max-w-2xl mx-auto">
          {pendingAttachment && (
            <div className="mb-2 px-3 py-1.5 rounded-xl bg-[#111826] border border-white/10 flex items-center justify-between text-xs text-slate-200">
              <div className="flex items-center gap-2 truncate">
                <Paperclip className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">{pendingAttachment.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingAttachment(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
                aria-label="Remove attachment"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChatMessage(input);
            }}
            className="rounded-2xl bg-[#111826] border border-white/10 focus-within:border-cyan-400/50 px-3 py-2 flex items-end gap-2 transition-colors duration-150"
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
              className="w-9 h-9 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-slate-200 transition-colors duration-150 shrink-0 cursor-pointer"
              aria-label="Attach file"
              title={uiStrings.attach}
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendChatMessage(input);
                }
              }}
              placeholder={uiStrings.inputPlaceholder}
              className="flex-1 max-h-[132px] py-1.5 bg-transparent text-[15px] text-white placeholder:text-slate-500 focus:outline-none resize-none leading-[1.5]"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={handleStopStreaming}
                className="w-9 h-9 rounded-xl bg-white text-slate-950 hover:bg-slate-200 flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Stop generation"
                title={uiStrings.stop}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !pendingAttachment}
                className="w-9 h-9 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:bg-white/[0.06] disabled:text-slate-600 text-slate-950 flex items-center justify-center transition-colors duration-150 shrink-0 cursor-pointer"
                aria-label="Send message"
                title={uiStrings.send}
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );

  if (mode === 'page') {
    return renderSupportExperience(true);
  }

  return (
    <>
      {/* Minimal Floating Support Trigger */}
      {!isOpen && (
        <div className="fixed bottom-5 right-4 sm:right-6 z-50">
          <button
            type="button"
            onClick={handleFloatingSupportButtonClick}
            aria-label="Open DSLink Support"
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#0B111D]/95 hover:bg-[#111A2B] text-white font-semibold text-xs sm:text-sm shadow-xl border border-white/15 transition-colors duration-150 cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>Support</span>
          </button>
        </div>
      )}

      {/* Minimized Desktop Support Pill */}
      {isOpen && isMinimized && (
        <div className="fixed bottom-4 right-4 sm:right-6 z-50 w-72 rounded-2xl bg-[#0B111D]/95 border border-white/15 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-100">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
          >
            <img
              src={OFFICIAL_HEADER_LOGO_URL}
              alt="DEVSPARK LINK"
              className="h-4 w-auto object-contain shrink-0"
            />
            <span className="font-semibold text-xs text-white truncate">
              DSLink Support
            </span>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              aria-label="Reopen Support"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMinimized(false);
                setIsOpen(false);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              aria-label="Close Support"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Desktop Right-Side Support Panel */}
      {isOpen && !isMinimized && renderSupportExperience(false)}
    </>
  );
};
