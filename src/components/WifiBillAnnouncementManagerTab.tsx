import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Bell, Plus, Trash2 } from 'lucide-react';
import type {
  AnnouncementDisplayMode,
  AnnouncementType,
  PortalAnnouncement,
  WifiMerchantPublic,
} from '../lib/wifiBillingTypes';
import { wifiBillingApi } from '../lib/wifiBillingApi';

interface WifiBillAnnouncementManagerTabProps {
  merchant: WifiMerchantPublic;
  onRefresh: () => Promise<void>;
  onNotice: (kind: 'ok' | 'err', text: string) => void;
}

export const WifiBillAnnouncementManagerTab: React.FC<WifiBillAnnouncementManagerTabProps> = ({
  merchant,
  onRefresh,
  onNotice,
}) => {
  const announcements = [...(merchant.announcements || [])].sort((a, b) => a.priority - b.priority);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<{
    title: string;
    message: string;
    type: AnnouncementType;
    displayMode: AnnouncementDisplayMode;
    ctaText: string;
    ctaLink: string;
    accentColor: string;
    startAt: string;
    endAt: string;
    priority: number;
    enabled: boolean;
    autoPublish: boolean;
  }>({
    title: '',
    message: '',
    type: 'offer',
    displayMode: 'top_bar',
    ctaText: 'View Plans',
    ctaLink: '#packages',
    accentColor: merchant.branding?.primaryColor || '#06b6d4',
    startAt: '',
    endAt: '',
    priority: announcements.length + 1,
    enabled: true,
    autoPublish: true,
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: '',
      message: '',
      type: 'offer',
      displayMode: 'top_bar',
      ctaText: 'View Plans',
      ctaLink: '#packages',
      accentColor: merchant.branding?.primaryColor || '#06b6d4',
      startAt: '',
      endAt: '',
      priority: announcements.length + 1,
      enabled: true,
      autoPublish: true,
    });
  };

  const loadForEdit = (ann: PortalAnnouncement) => {
    setEditingId(ann.id);
    setForm({
      title: ann.title,
      message: ann.message,
      type: ann.type,
      displayMode: ann.displayMode,
      ctaText: ann.ctaText || '',
      ctaLink: ann.ctaLink || '#packages',
      accentColor: ann.accentColor || '#06b6d4',
      startAt: ann.startAt ? ann.startAt.slice(0, 16) : '',
      endAt: ann.endAt ? ann.endAt.slice(0, 16) : '',
      priority: ann.priority,
      enabled: ann.enabled,
      autoPublish: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await wifiBillingApi.saveAnnouncement({
        ...(editingId ? { id: editingId } : {}),
        title: form.title,
        message: form.message,
        type: form.type,
        displayMode: form.displayMode,
        ctaText: form.ctaText,
        ctaLink: form.ctaLink,
        accentColor: form.accentColor,
        startAt: form.startAt ? new Date(form.startAt).toISOString() : null,
        endAt: form.endAt ? new Date(form.endAt).toISOString() : null,
        priority: form.priority,
        enabled: form.enabled,
        autoPublish: form.autoPublish,
      });
      await onRefresh();
      onNotice('ok', editingId ? 'Announcement updated.' : 'Announcement published.');
      resetForm();
    } catch (err: any) {
      onNotice('err', err?.message || 'Failed to save announcement.');
    } finally {
      setBusy(false);
    }
  };

  const movePriority = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= announcements.length) return;
    const ids = announcements.map((a) => a.id);
    const [m] = ids.splice(idx, 1);
    ids.splice(target, 0, m);
    await wifiBillingApi.reorderAnnouncements(ids);
    await onRefresh();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSave}
        className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">
            {editingId ? 'Edit Announcement' : 'Publish Announcement / Offer'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-cyan-400 hover:underline cursor-pointer"
            >
              Create New
            </button>
          )}
        </div>

        <div>
          <label className="block font-semibold text-slate-300 mb-1">Announcement Headline *</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Weekend 20% WiFi Discount Live"
            className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-300 mb-1">Message *</label>
          <textarea
            rows={3}
            required
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Enter customer notice, coupon highlight, or scheduled maintenance window..."
            className="w-full p-3 rounded-lg border border-slate-700 bg-slate-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Category</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as AnnouncementType })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
            >
              <option value="offer">Special Offer</option>
              <option value="discount">Discount Announcement</option>
              <option value="new_package">New Package Launch</option>
              <option value="campaign">Promotional Campaign</option>
              <option value="maintenance">Maintenance Notice</option>
              <option value="notice">Customer Notice</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Display Style</label>
            <select
              value={form.displayMode}
              onChange={(e) => setForm({ ...form, displayMode: e.target.value as AnnouncementDisplayMode })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
            >
              <option value="top_bar">Top Notification Bar</option>
              <option value="ticker">Announcement Ticker</option>
              <option value="card">Announcement Card</option>
              <option value="popup">Promotional Popup</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">CTA Text (Optional)</label>
            <input
              type="text"
              value={form.ctaText}
              onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">CTA Destination</label>
            <input
              type="text"
              value={form.ctaLink}
              onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Start Date &amp; Time</label>
            <input
              type="datetime-local"
              value={form.startAt}
              onChange={(e) => setForm({ ...form, startAt: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">End Date &amp; Time</label>
            <input
              type="datetime-local"
              value={form.endAt}
              onChange={(e) => setForm({ ...form, endAt: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 items-center">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Accent Color</label>
            <input
              type="color"
              value={form.accentColor}
              onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
              className="w-full h-[38px] rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
            />
          </div>
          <div className="space-y-1.5 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
              />
              <span>Enabled</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoPublish}
                onChange={(e) => setForm({ ...form, autoPublish: e.target.checked })}
              />
              <span>Publish Live Now</span>
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="min-h-[42px] w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{editingId ? 'Save Announcement' : 'Publish Announcement'}</span>
        </button>
      </form>

      <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-400" />
            <span>Scheduled &amp; Active Announcements ({announcements.length})</span>
          </h3>
        </div>

        {announcements.length === 0 ? (
          <p className="text-xs text-slate-400">
            No announcements created yet. Add top notification bars, scrolling tickers, promotional cards, or timed popups on the left.
          </p>
        ) : (
          <div className="divide-y divide-slate-800">
            {announcements.map((ann, idx) => (
              <div key={ann.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono uppercase text-cyan-400">{ann.displayMode.replace('_', ' ')}</span>
                    <span className="text-xs font-bold text-white">{ann.title}</span>
                    {!ann.enabled && (
                      <span className="text-[10px] font-mono text-rose-400">DISABLED</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{ann.message}</p>
                  <div className="text-[11px] font-mono text-slate-500">
                    Type: {ann.type} · Priority #{ann.priority}
                    {ann.startAt || ann.endAt
                      ? ` · Window: ${ann.startAt ? ann.startAt.slice(0, 10) : 'Now'} -> ${ann.endAt ? ann.endAt.slice(0, 10) : 'Ongoing'}`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePriority(idx, -1)}
                    className="p-1.5 rounded border border-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                    title="Higher Priority"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === announcements.length - 1}
                    onClick={() => movePriority(idx, 1)}
                    className="p-1.5 rounded border border-slate-700 text-slate-300 disabled:opacity-30 cursor-pointer"
                    title="Lower Priority"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await wifiBillingApi.saveAnnouncement({ ...ann, enabled: !ann.enabled, autoPublish: true });
                      await onRefresh();
                    }}
                    className="px-2.5 py-1 rounded border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    {ann.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => loadForEdit(ann)}
                    className="px-2.5 py-1 rounded bg-slate-800 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await wifiBillingApi.deleteAnnouncement(ann.id);
                      await onRefresh();
                      onNotice('ok', 'Announcement deleted.');
                    }}
                    className="p-1.5 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
