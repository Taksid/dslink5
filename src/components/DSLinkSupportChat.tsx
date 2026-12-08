import React, { useEffect, useRef, useState } from 'react';
import { Clock, MessageCircle, Send, X } from 'lucide-react';
import {
  DEFAULT_SUPPORT_CHAT_AWAY_BN,
  DEFAULT_SUPPORT_CHAT_ONLINE_BN,
  SupportChatMessage,
} from '../lib/topUpConfig';

export interface SupportChatAvailabilityPayload {
  isOnline: boolean;
  statusLabelEn: string;
  statusLabelBn: string;
  activeMessageBn: string;
  activeMessageEn: string;
  hoursLabel: string;
}

interface DSLinkSupportChatProps {
  open: boolean;
  onClose: () => void;
  initialStatus?: SupportChatAvailabilityPayload | null;
  defaultCustomerName?: string;
  defaultContact?: string;
  orderRef?: string;
  preferBangla?: boolean;
}

const CHAT_STORAGE_KEY = 'dslink_topup_support_chat_session_v1';

export const DSLinkSupportChat: React.FC<DSLinkSupportChatProps> = ({
  open,
  onClose,
  initialStatus,
  defaultCustomerName = '',
  defaultContact = '',
  orderRef,
  preferBangla = true,
}) => {
  const [status, setStatus] = useState<SupportChatAvailabilityPayload | null>(
    initialStatus || null
  );
  const [threadId, setThreadId] = useState<string>('');
  const [accessToken, setAccessToken] = useState<string>('');
  const [customerName, setCustomerName] = useState(defaultCustomerName);
  const [customerContact, setCustomerContact] = useState(defaultContact);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (defaultCustomerName && !customerName) setCustomerName(defaultCustomerName);
  }, [defaultCustomerName, customerName]);

  useEffect(() => {
    if (defaultContact && !customerContact) setCustomerContact(defaultContact);
  }, [defaultContact, customerContact]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;

    const loadStatusAndThread = async () => {
      try {
        const res = await fetch('/api/support-chat/status', { cache: 'no-store' });
        const data = await res.json();
        if (active && data?.success && data.supportChat) {
          setStatus(data.supportChat);
        }
      } catch {
        // Keep initial status if network briefly unavailable
      }

      try {
        const savedRaw = localStorage.getItem(CHAT_STORAGE_KEY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (parsed?.threadId && parsed?.accessToken) {
            setThreadId(parsed.threadId);
            setAccessToken(parsed.accessToken);
            const tRes = await fetch(
              `/api/support-chat/threads/${encodeURIComponent(
                parsed.threadId
              )}?token=${encodeURIComponent(parsed.accessToken)}`,
              { cache: 'no-store' }
            );
            const tData = await tRes.json();
            if (active && tData?.success && tData.thread) {
              setMessages(tData.thread.messages || []);
            }
          }
        }
      } catch {
        // Ignore stale local session
      }
    };

    loadStatusAndThread();
    const poll = window.setInterval(loadStatusAndThread, 12000);
    return () => {
      active = false;
      window.clearInterval(poll);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  if (!open) return null;

  const isOnline = status ? status.isOnline : true;
  const activeNoticeBn =
    status?.activeMessageBn ||
    (isOnline ? DEFAULT_SUPPORT_CHAT_ONLINE_BN : DEFAULT_SUPPORT_CHAT_AWAY_BN);
  const activeNoticeEn =
    status?.activeMessageEn ||
    (isOnline
      ? 'Need help with top-up or payment? Send us a message in chat. When support is online, we aim to reply within 15 minutes.'
      : 'Our live support team is currently away. Leave your message with your kit ID or order reference and we will reply as soon as support reopens.');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setError('');
    setSending(true);
    try {
      const res = await fetch('/api/support-chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: threadId || undefined,
          accessToken: accessToken || undefined,
          customerName: customerName.trim() || 'Customer',
          customerContact: customerContact.trim(),
          orderRef: orderRef || undefined,
          text: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not send message. Please try again.');
      } else {
        setInput('');
        if (data.thread) {
          setThreadId(data.thread.id);
          setAccessToken(data.thread.accessToken);
          setMessages(data.thread.messages || []);
          try {
            localStorage.setItem(
              CHAT_STORAGE_KEY,
              JSON.stringify({
                threadId: data.thread.id,
                accessToken: data.thread.accessToken,
              })
            );
          } catch {
            // Storage unavailable
          }
        }
        if (data.supportChat) {
          setStatus(data.supportChat);
        }
      }
    } catch {
      setError('Connection failed. Please retry.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="DSLink Customer Support Chat"
      data-testid="dslink-support-chat-drawer"
    >
      <div className="flex h-[100dvh] max-h-[100dvh] w-full max-w-md flex-col border-l border-slate-700/80 bg-[#070b12] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0b111c] px-4 pt-[max(14px,env(safe-area-inset-top,14px))] pb-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                {preferBangla ? 'DSLink কাস্টমার সাপোর্ট চ্যাট' : 'DSLink Support Chat'}
              </h2>
              <div className="flex items-center gap-1.5 text-xs">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span className={isOnline ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
                  {preferBangla
                    ? status?.statusLabelBn || (isOnline ? 'সাপোর্ট চালু (১৫ মিনিটে উত্তর লক্ষ্য)' : 'সাপোর্ট এখন অফলাইন')
                    : status?.statusLabelEn || (isOnline ? 'Support Online (~15 min target)' : 'Support Away')}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support chat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Availability Notice Banner */}
        <div
          className={`border-b px-4 py-3 text-xs leading-relaxed ${
            isOnline
              ? 'border-cyan-500/25 bg-cyan-950/35 text-cyan-100'
              : 'border-amber-500/30 bg-amber-950/35 text-amber-100'
          }`}
          data-testid="support-chat-availability-notice"
        >
          <p className="font-medium">{activeNoticeBn}</p>
          {!preferBangla && (
            <p className="mt-1 text-slate-300">{activeNoticeEn}</p>
          )}
          {status?.hoursLabel && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-300">
              <Clock className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>{status.hoursLabel}</span>
            </div>
          )}
        </div>

        {/* Optional Contact Header Before First Message */}
        {!threadId && (
          <div className="grid grid-cols-2 gap-2 border-b border-slate-800 bg-[#0b111c]/60 px-4 py-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                {preferBangla ? 'আপনার নাম' : 'Your Name'}
              </label>
              <input
                type="text"
                autoComplete="name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={preferBangla ? 'নাম লিখুন' : 'Your name'}
                className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-[16px] lg:text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                {preferBangla ? 'ইমেইল / WhatsApp' : 'Email / WhatsApp'}
              </label>
              <input
                type="text"
                autoComplete="email"
                value={customerContact}
                onChange={(e) => setCustomerContact(e.target.value)}
                placeholder="+880... / email"
                className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-[16px] lg:text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b111c] p-4 text-xs text-slate-300 space-y-2">
              <p className="font-semibold text-white">
                {preferBangla
                  ? 'কীভাবে সাহায্য করতে পারি?'
                  : 'How can we help with your Starlink top-up?'}
              </p>
              <p className="text-slate-300">
                {preferBangla
                  ? 'আপনার প্যাকেজ, বিকাশ/নগদ/ব্যাংক পেমেন্ট বা ইনভয়েস নিয়ে যেকোনো প্রশ্ন লিখুন।'
                  : 'Ask about eligible packages, bKash/Nagad/Upay/Rocket/Bank Transfer payment, or your invoice.'}
              </p>
              {orderRef && (
                <p className="font-mono text-[11px] text-cyan-300">
                  Order Ref: {orderRef}
                </p>
              )}
            </div>
          ) : (
            messages.map((msg) => {
              const isCustomer = msg.sender === 'customer';
              const isSystem = msg.sender === 'system';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isCustomer
                        ? 'bg-cyan-500 text-slate-950 font-medium'
                        : isSystem
                        ? 'border border-slate-700/80 bg-slate-900/90 text-slate-200'
                        : 'border border-cyan-500/30 bg-[#0f1a29] text-slate-100'
                    }`}
                  >
                    {!isCustomer && (
                      <div className="mb-1 text-[10px] font-semibold text-cyan-300">
                        {isSystem ? 'DSLink Support Notice' : 'DSLink Support Agent'}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-2 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-slate-800 bg-[#0b111c] px-3 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom,12px))] flex items-end gap-2 shrink-0"
        >
          <textarea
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
              setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 150);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (input.trim() && !sending) {
                  void handleSend(e as unknown as React.FormEvent);
                }
              }
            }}
            placeholder={
              preferBangla
                ? 'আপনার মেসেজ লিখুন...'
                : 'Write your message...'
            }
            className="flex-1 min-h-[44px] max-h-[120px] resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-[16px] lg:text-sm leading-[22px] text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl bg-cyan-400 px-3.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50 cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default DSLinkSupportChat;
