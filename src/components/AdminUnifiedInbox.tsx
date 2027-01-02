import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';

interface Props {
  adminEmail: string;
  customAuthHeader?: () => Promise<Record<string, string>>;
  isEmployee?: boolean;
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0';

export const AdminUnifiedInbox: React.FC<Props> = ({ adminEmail, customAuthHeader, isEmployee }) => {
  const [conversations, setConversations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Order creation quick form
  const [showOrderBox, setShowOrderBox] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [orderForm, setOrderForm] = useState({ customerName: '', customerPhone: '', deliveryAddress: '', productId: '', quantity: 1, paymentMethod: 'bKash Personal' });

  // New inbound test/log form
  const [showNewInbound, setShowNewInbound] = useState(false);
  const [inboundForm, setInboundForm] = useState({ channel: 'website', customerName: '', customerPhone: '', text: '' });

  const getHeaders = useCallback(async (extra?: Record<string, string>) => {
    if (customAuthHeader) {
      const h = await customAuthHeader();
      return { ...h, ...(extra || {}) };
    }
    return getAdminAuthHeaders(adminEmail.trim(), extra);
  }, [adminEmail, customAuthHeader]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getHeaders();
      const qs = channelFilter !== 'all' ? `?channel=${channelFilter}` : '';
      const [inbRes, empRes] = await Promise.all([
        fetch(`/api/business/inbox${qs}`, { headers, cache: 'no-store' }),
        fetch('/api/business/employees', { headers, cache: 'no-store' }),
      ]);
      const inb = await inbRes.json().catch(() => ({}));
      const emp = await empRes.json().catch(() => ({}));
      if (!inbRes.ok || !inb?.success) throw new Error(inb?.error || 'Could not load inbox.');
      setConversations(inb.conversations || []);
      setEmployees((emp.employees || []).filter((e: any) => e.active));
      if (!selectedId && (inb.conversations || []).length > 0) setSelectedId(inb.conversations[0].id);
    } catch (e: any) {
      setError(e.message || 'Failed to load inbox.');
    } finally {
      setLoading(false);
    }
  }, [channelFilter, getHeaders, selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/pricing');
        const json = await res.json().catch(() => ({}));
        const raw = json?.pricing?.products || json?.products || json?.catalog?.products || {};
        const list = Array.isArray(raw) ? raw : Object.values(raw);
        setProducts(list);
        if (list.length > 0 && !orderForm.productId) {
          setOrderForm((prev) => ({ ...prev, productId: (list[0] as any).id }));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  const sendReply = async () => {
    if (!selected || !replyText.trim()) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/inbox/${selected.id}/reply`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: replyText }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Reply failed.');
      setReplyText('');
      if (json.channelNote) setNotice(json.channelNote);
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const draftWithExistingAi = async () => {
    if (!selected) return;
    setDrafting(true);
    setError(null);
    try {
      const headers = await getHeaders();
      const res = await fetch(`/api/business/inbox/${selected.id}/ai-draft`, { method: 'POST', headers });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Existing AI Agent could not draft reply.');
      setReplyText(json.draft || '');
    } catch (e: any) {
      setError(e.message || 'AI draft failed.');
    } finally {
      setDrafting(false);
    }
  };

  const updateConv = async (patch: Record<string, any>) => {
    if (!selected) return;
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/inbox/${selected.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Update failed.');
      await load();
    } catch (e: any) {
      setError(e.message || 'Update failed.');
    }
  };

  const submitInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/inbox/inbound', {
        method: 'POST',
        headers,
        body: JSON.stringify(inboundForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Could not record message.');
      setShowNewInbound(false);
      setInboundForm({ channel: 'website', customerName: '', customerPhone: '', text: '' });
      setSelectedId(json.conversation?.id || null);
      setNotice('Customer message received and processed by your existing free AI Agent.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const createRealOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setNotice(null);
    try {
      const headers = await getHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...orderForm, conversationId: selected.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Order creation failed.');
      setShowOrderBox(false);
      setNotice(`Real order ${json.order.orderId} saved (Pending Payment Verification).`);
    } catch (err: any) {
      setError(err.message || 'Order failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Unified Customer Inbox</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            WhatsApp, Facebook Messenger &amp; Website Live Chat powered by your single existing DSLink Free AI Agent and 3 human employees.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isEmployee ? (
            <button type="button" onClick={() => setShowNewInbound((v) => !v)} className={secondaryBtnCls}>
              <Plus className="h-3.5 w-3.5" /> Record Customer Message
            </button>
          ) : null}
          <button type="button" disabled={loading} onClick={load} className={secondaryBtnCls}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-sky-200 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/30 p-3 text-xs text-sky-700 dark:text-sky-300">{notice}</div> : null}

      {showNewInbound ? (
        <form onSubmit={submitInbound} className={`${cardCls} p-4 grid grid-cols-1 gap-3 sm:grid-cols-4`}>
          <select value={inboundForm.channel} onChange={(e) => setInboundForm({ ...inboundForm, channel: e.target.value })} className={inputCls}>
            <option value="website">Website Live Chat</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="facebook">Facebook Messenger</option>
          </select>
          <input required placeholder="Customer Name" value={inboundForm.customerName} onChange={(e) => setInboundForm({ ...inboundForm, customerName: e.target.value })} className={inputCls} />
          <input required placeholder="Phone (e.g. 017...)" value={inboundForm.customerPhone} onChange={(e) => setInboundForm({ ...inboundForm, customerPhone: e.target.value })} className={inputCls} />
          <div className="flex gap-2 sm:col-span-4">
            <input required placeholder="Customer message (Bangla or English)..." value={inboundForm.text} onChange={(e) => setInboundForm({ ...inboundForm, text: e.target.value })} className={inputCls} />
            <button type="submit" className={primaryBtnCls}>Send &amp; Trigger Existing AI</button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Thread List */}
        <div className={`${cardCls} lg:col-span-4 flex flex-col max-h-[620px] overflow-hidden`}>
          <div className="flex gap-1 border-b border-slate-100 dark:border-slate-800 p-2">
            {['all', 'whatsapp', 'facebook', 'website'].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium capitalize ${
                  channelFilter === ch
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <MessageSquare className="mx-auto mb-2 h-6 w-6 opacity-40" />
                No customer conversations yet.
              </div>
            ) : (
              conversations.map((c) => {
                const last = c.messages?.[c.messages.length - 1];
                const active = c.id === selectedId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      if (c.unreadCount > 0) updateConv({ unreadCount: 0 });
                    }}
                    className={`w-full text-left p-3.5 transition-colors ${active ? 'bg-sky-50 dark:bg-sky-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-900/50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">{c.customerName}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-500">{c.channel}</span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{last?.text || 'No messages'}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{c.assignedEmployeeName ? `Assigned: ${c.assignedEmployeeName}` : 'Unassigned'}</span>
                      {c.unreadCount > 0 ? <span className="font-mono font-bold text-amber-600">{c.unreadCount} unread</span> : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation */}
        <div className={`${cardCls} lg:col-span-8 flex flex-col max-h-[620px] overflow-hidden`}>
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-12 text-xs text-slate-500">Select a conversation to view history and reply.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{selected.customerName} <span className="font-mono text-[11px] text-slate-400">({selected.channel.toUpperCase()} · {selected.customerPhone || selected.externalId})</span></div>
                  <div className="text-[11px] text-slate-500">ID: {selected.id} · Status: {selected.status} · AI: {selected.aiPaused ? 'Paused' : 'Active'}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={selected.assignedEmployeeId || ''}
                    onChange={(e) => updateConv({ assignedEmployeeId: e.target.value })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                  >
                    <option value="">Assign employee…</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                  <button type="button" onClick={() => updateConv({ aiPaused: !selected.aiPaused })} className={secondaryBtnCls}>
                    {selected.aiPaused ? <><Play className="h-3 w-3" /> Resume AI</> : <><Pause className="h-3 w-3" /> Pause AI</>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderForm((p) => ({ ...p, customerName: selected.customerName, customerPhone: selected.customerPhone || '' }));
                      setShowOrderBox((v) => !v);
                    }}
                    className={secondaryBtnCls}
                  >
                    <ShoppingBag className="h-3 w-3" /> Create Order
                  </button>
                  <button type="button" onClick={() => updateConv({ status: selected.status === 'resolved' ? 'open' : 'resolved' })} className={secondaryBtnCls}>
                    <UserCheck className="h-3 w-3" /> {selected.status === 'resolved' ? 'Reopen' : 'Resolve'}
                  </button>
                </div>
              </div>

              {showOrderBox ? (
                <form onSubmit={createRealOrder} className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                  <input required placeholder="Customer Name" value={orderForm.customerName} onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })} className={inputCls} />
                  <input required placeholder="Phone" value={orderForm.customerPhone} onChange={(e) => setOrderForm({ ...orderForm, customerPhone: e.target.value })} className={inputCls} />
                  <select value={orderForm.productId} onChange={(e) => setOrderForm({ ...orderForm, productId: e.target.value })} className={inputCls}>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} (৳{Number(p.priceBdt ?? p.price ?? 0).toLocaleString()})</option>)}
                  </select>
                  <input required placeholder="Delivery Address" value={orderForm.deliveryAddress} onChange={(e) => setOrderForm({ ...orderForm, deliveryAddress: e.target.value })} className={`${inputCls} sm:col-span-2`} />
                  <select value={orderForm.paymentMethod} onChange={(e) => setOrderForm({ ...orderForm, paymentMethod: e.target.value })} className={inputCls}>
                    <option value="bKash Personal">bKash Personal</option>
                    <option value="Nagad Personal">Nagad Personal</option>
                    <option value="Rocket Personal">Rocket Personal</option>
                    <option value="Upay Personal">Upay Personal</option>
                    <option value="Bangla QR">Bangla QR</option>
                  </select>
                  <div className="sm:col-span-3 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowOrderBox(false)} className={secondaryBtnCls}>Cancel</button>
                    <button type="submit" className={primaryBtnCls}>Save Real Order (Pending Payment)</button>
                  </div>
                </form>
              ) : null}

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 dark:bg-[#070b12]">
                {(selected.messages || []).map((m: any) => (
                  <div key={m.id} className={`flex ${m.sender === 'customer' ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[82%] rounded-xl px-3.5 py-2 text-xs ${
                      m.sender === 'customer'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                        : m.sender === 'ai'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-sky-600 text-white'
                    }`}>
                      <div className="flex items-center gap-1.5 text-[10px] opacity-80 mb-0.5">
                        {m.sender === 'ai' ? <Bot className="h-3 w-3" /> : null}
                        <span>{m.senderName}</span>
                        <span>· {new Date(m.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      {m.channelNote ? <div className="mt-1 text-[10px] opacity-80 italic">{m.channelNote}</div> : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 p-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
                  placeholder="Write human reply (Bangla or English)…"
                  className={inputCls}
                />
                <button type="button" disabled={drafting} onClick={draftWithExistingAi} className={secondaryBtnCls}>
                  <Sparkles className="h-3.5 w-3.5" /> {drafting ? 'Drafting…' : 'AI Draft'}
                </button>
                <button type="button" disabled={sending || !replyText.trim()} onClick={sendReply} className={primaryBtnCls}>
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
