import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Image as ImageIcon,
  Monitor,
  Plus,
  Smartphone,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_COVER_STYLE_TEMPLATES,
  DEFAULT_SLIDER_CONFIG,
  type CoverStyleKey,
  type PortalCoverBanner,
  type PortalSliderConfig,
  type WifiMerchantPublic,
} from '../lib/wifiBillingTypes';
import { resolveCoverImageSrc } from '../lib/wifiBillAssets';
import { optimizeImageFileToDataUrls, wifiBillingApi } from '../lib/wifiBillingApi';

interface WifiBillCoverManagerTabProps {
  merchant: WifiMerchantPublic;
  onRefresh: () => Promise<void>;
  onNotice: (kind: 'ok' | 'err', text: string) => void;
}

export const WifiBillCoverManagerTab: React.FC<WifiBillCoverManagerTabProps> = ({
  merchant,
  onRefresh,
  onNotice,
}) => {
  const covers = [...(merchant.covers || [])].sort((a, b) => a.order - b.order);
  const sliderCfg: PortalSliderConfig = merchant.portalDesign?.slider || DEFAULT_SLIDER_CONFIG;

  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [dragCoverId, setDragCoverId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    styleKey: CoverStyleKey;
    title: string;
    heading: string;
    subtitle: string;
    description: string;
    desktopImageUrl: string;
    mobileImageUrl: string;
    showLogo: boolean;
    ctaText: string;
    ctaDestination: string;
    textPosition: 'left' | 'center' | 'right';
    overlayColor: string;
    overlayOpacity: number;
    enabled: boolean;
    isDefault: boolean;
    autoPublish: boolean;
  }>({
    styleKey: 'modern_wifi',
    title: 'Modern WiFi Internet',
    heading: 'Welcome to Our WiFi Network',
    subtitle: 'Experience High-Speed Internet',
    description: 'Choose Your Package and Get Connected Instantly.',
    desktopImageUrl: 'preset://modern_wifi:desktop',
    mobileImageUrl: 'preset://modern_wifi:mobile',
    showLogo: true,
    ctaText: 'Choose Package',
    ctaDestination: '#packages',
    textPosition: 'left',
    overlayColor: '#04070c',
    overlayOpacity: 58,
    enabled: true,
    isDefault: false,
    autoPublish: true,
  });

  const [sliderForm, setSliderForm] = useState<PortalSliderConfig>(sliderCfg);

  const loadCoverIntoEditor = (cover: PortalCoverBanner) => {
    setEditingId(cover.id);
    setForm({
      styleKey: cover.styleKey || 'custom',
      title: cover.title,
      heading: cover.heading,
      subtitle: cover.subtitle,
      description: cover.description,
      desktopImageUrl: cover.desktopImageUrl,
      mobileImageUrl: cover.mobileImageUrl,
      showLogo: cover.showLogo,
      ctaText: cover.ctaText,
      ctaDestination: cover.ctaDestination,
      textPosition: cover.textPosition,
      overlayColor: cover.overlayColor,
      overlayOpacity: cover.overlayOpacity,
      enabled: cover.enabled,
      isDefault: cover.isDefault,
      autoPublish: true,
    });
  };

  const resetToNew = () => {
    setEditingId(null);
    setForm({
      styleKey: 'modern_wifi',
      title: 'Custom Promo Banner',
      heading: 'Welcome to Our WiFi Network',
      subtitle: 'Experience High-Speed Internet',
      description: 'Choose Your Package and Get Connected Instantly.',
      desktopImageUrl: 'preset://modern_wifi:desktop',
      mobileImageUrl: 'preset://modern_wifi:mobile',
      showLogo: true,
      ctaText: 'Choose Your Plan',
      ctaDestination: '#packages',
      textPosition: 'left',
      overlayColor: '#04070c',
      overlayOpacity: 58,
      enabled: true,
      isDefault: false,
      autoPublish: true,
    });
  };

  const handleUploadImage = async (file: File, target: 'both' | 'mobile_only') => {
    setBusy(true);
    try {
      const { desktopDataUrl, mobileDataUrl } = await optimizeImageFileToDataUrls(file, 'cover');
      if (target === 'both') {
        const [deskRes, mobRes] = await Promise.all([
          wifiBillingApi.uploadMediaAsset(desktopDataUrl, 'cover'),
          wifiBillingApi.uploadMediaAsset(mobileDataUrl, 'cover'),
        ]);
        setForm((prev) => ({
          ...prev,
          styleKey: 'custom',
          desktopImageUrl: deskRes.asset.url,
          mobileImageUrl: mobRes.asset.url,
        }));
        onNotice('ok', 'Uploaded and generated optimized Desktop + Mobile cover images.');
      } else {
        const mobRes = await wifiBillingApi.uploadMediaAsset(mobileDataUrl, 'cover');
        setForm((prev) => ({ ...prev, mobileImageUrl: mobRes.asset.url }));
        onNotice('ok', 'Uploaded mobile-specific cover image.');
      }
    } catch (err: any) {
      onNotice('err', err?.message || 'Cover image optimization/upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDefaultStyle = async (tpl: (typeof DEFAULT_COVER_STYLE_TEMPLATES)[number]) => {
    setBusy(true);
    try {
      await wifiBillingApi.saveCover({
        styleKey: tpl.styleKey,
        title: tpl.name,
        heading: tpl.heading,
        subtitle: tpl.subtitle,
        description: tpl.description,
        desktopImageUrl: `preset://${tpl.styleKey}:desktop`,
        mobileImageUrl: `preset://${tpl.styleKey}:mobile`,
        showLogo: true,
        ctaText: tpl.ctaText,
        ctaDestination: tpl.ctaDestination,
        textPosition: tpl.textPosition,
        overlayColor: tpl.overlayColor,
        overlayOpacity: tpl.overlayOpacity,
        enabled: true,
        autoPublish: true,
      });
      await onRefresh();
      onNotice('ok', `Added default "${tpl.name}" cover to your portal slider.`);
    } catch (err: any) {
      onNotice('err', err?.message || 'Could not add default cover.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCover = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await wifiBillingApi.saveCover({
        ...(editingId ? { id: editingId } : {}),
        ...form,
      });
      await onRefresh();
      onNotice('ok', editingId ? 'Cover banner updated.' : 'New cover banner added.');
      if (!editingId) resetToNew();
    } catch (err: any) {
      onNotice('err', err?.message || 'Failed to save cover.');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCover = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= covers.length) return;
    const ids = covers.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await wifiBillingApi.reorderCovers(ids);
    await onRefresh();
  };

  const handleDropReorder = async (targetCoverId: string) => {
    if (!dragCoverId || dragCoverId === targetCoverId) return;
    const ids = covers.map((c) => c.id);
    const fromIdx = ids.indexOf(dragCoverId);
    const toIdx = ids.indexOf(targetCoverId);
    if (fromIdx < 0 || toIdx < 0) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, dragCoverId);
    setDragCoverId(null);
    await wifiBillingApi.reorderCovers(ids);
    await onRefresh();
    onNotice('ok', 'Reordered cover slides.');
  };

  const previewImgSrc = resolveCoverImageSrc(
    previewMode === 'mobile' ? form.mobileImageUrl : form.desktopImageUrl,
    form.styleKey,
    previewMode
  );

  return (
    <div className="space-y-6">
      {/* Default Cover Library (8 Styles, Instant 1-Click Use Without Uploading) */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Default Business Cover Templates (8 Styles)</h2>
            <p className="text-xs text-slate-400">
              Use immediately without uploading any photo, or customize heading, CTA, and overlay after adding.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-400">Zero upload needed</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {DEFAULT_COVER_STYLE_TEMPLATES.map((tpl) => {
            const thumb = resolveCoverImageSrc(`preset://${tpl.styleKey}:desktop`, tpl.styleKey, 'desktop');
            return (
              <div
                key={tpl.styleKey}
                className="rounded-xl border border-slate-800 bg-[#070b12] overflow-hidden flex flex-col"
              >
                <div className="relative h-28 w-full bg-slate-900 overflow-hidden">
                  {thumb && (
                    <img
                      src={thumb}
                      alt={tpl.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{ backgroundColor: tpl.overlayColor, opacity: (tpl.overlayOpacity || 55) / 100 }}
                  />
                  <div className="absolute inset-x-3 bottom-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                      {tpl.category}
                    </div>
                    <div className="text-xs font-bold text-white truncate">{tpl.name}</div>
                  </div>
                </div>
                <div className="p-3 flex items-center justify-between gap-2 mt-auto">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAddDefaultStyle(tpl)}
                    className="min-h-[34px] flex-1 px-2.5 rounded-lg bg-cyan-400/15 hover:bg-cyan-400 hover:text-[#04131a] text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Cover</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm((prev) => ({
                        ...prev,
                        styleKey: tpl.styleKey,
                        title: tpl.name,
                        heading: tpl.heading,
                        subtitle: tpl.subtitle,
                        description: tpl.description,
                        desktopImageUrl: `preset://${tpl.styleKey}:desktop`,
                        mobileImageUrl: `preset://${tpl.styleKey}:mobile`,
                        ctaText: tpl.ctaText,
                        ctaDestination: tpl.ctaDestination,
                        textPosition: tpl.textPosition,
                        overlayColor: tpl.overlayColor,
                        overlayOpacity: tpl.overlayOpacity,
                      }));
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Customize
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Cover List + Slider Configuration */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Active Covers ({covers.length})</h3>
              <button
                type="button"
                onClick={resetToNew}
                className="min-h-[32px] px-2.5 rounded-lg bg-sky-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Custom Cover</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Drag &amp; drop items or use arrows to set carousel slide order.
            </p>

            <div className="space-y-2.5">
              {covers.map((c, idx) => {
                const thumb = resolveCoverImageSrc(c.desktopImageUrl, c.styleKey, 'desktop');
                return (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={() => setDragCoverId(c.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropReorder(c.id)}
                    className={`rounded-xl border p-3 flex items-center gap-3 transition-colors ${
                      editingId === c.id
                        ? 'border-cyan-400 bg-cyan-500/5'
                        : 'border-slate-800 bg-[#070b12]'
                    }`}
                  >
                    <GripVertical className="w-4 h-4 text-slate-500 shrink-0 cursor-grab" />
                    <div className="w-16 h-11 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-800">
                      {thumb ? (
                        <img src={thumb} alt={c.title} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-4 h-4 m-auto text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{c.heading || c.title}</span>
                        {c.isDefault && (
                          <span className="text-[10px] font-mono uppercase text-amber-300">Default</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {c.enabled ? 'Enabled' : 'Disabled'} · {c.styleKey}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveCover(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCover(idx, 1)}
                        disabled={idx === covers.length - 1}
                        className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await wifiBillingApi.setDefaultCover(c.id);
                          await onRefresh();
                          onNotice('ok', `"${c.title}" set as default cover.`);
                        }}
                        className={`p-1.5 rounded cursor-pointer ${
                          c.isDefault ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'
                        }`}
                        title="Set as Default"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => loadCoverIntoEditor(c)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await wifiBillingApi.deleteCover(c.id);
                          if (editingId === c.id) resetToNew();
                          await onRefresh();
                          onNotice('ok', 'Cover removed.');
                        }}
                        className="p-1.5 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        title="Delete Cover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Slider Transition & Autoplay Settings */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await wifiBillingApi.updateSliderConfig(sliderForm);
              await onRefresh();
              onNotice('ok', 'Cover slider timing & controls updated.');
            }}
            className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3.5 text-xs"
          >
            <h3 className="text-sm font-bold text-white">Automatic Slider Settings</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Display Duration (ms)</label>
                <input
                  type="number"
                  min={2000}
                  max={20000}
                  step={500}
                  value={sliderForm.durationMs}
                  onChange={(e) => setSliderForm({ ...sliderForm, durationMs: Number(e.target.value) })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Transition Speed (ms)</label>
                <input
                  type="number"
                  min={150}
                  max={2000}
                  step={50}
                  value={sliderForm.transitionSpeedMs}
                  onChange={(e) => setSliderForm({ ...sliderForm, transitionSpeedMs: Number(e.target.value) })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Banner Height</label>
                <select
                  value={sliderForm.heightPreset}
                  onChange={(e) => setSliderForm({ ...sliderForm, heightPreset: e.target.value as any })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="compact">Compact (240px)</option>
                  <option value="standard">Standard (320px)</option>
                  <option value="tall">Tall Showcase (400px)</option>
                </select>
              </div>
              <div className="space-y-1.5 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sliderForm.autoplay}
                    onChange={(e) => setSliderForm({ ...sliderForm, autoplay: e.target.checked })}
                  />
                  <span>Auto-rotate slides</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sliderForm.showArrows}
                    onChange={(e) => setSliderForm({ ...sliderForm, showArrows: e.target.checked })}
                  />
                  <span>Show arrows &amp; dots</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[38px] w-full rounded-lg border border-slate-700 hover:border-cyan-400 text-white font-bold cursor-pointer"
            >
              Save Slider Settings
            </button>
          </form>
        </div>

        {/* Right: Cover Editor + Live Desktop/Mobile Preview */}
        <div className="xl:col-span-7 space-y-6">
          {/* Desktop/Mobile Live Preview */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-white">Live Cover Preview</div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`px-2.5 py-1 rounded inline-flex items-center gap-1 font-semibold cursor-pointer ${
                    previewMode === 'desktop' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-400'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`px-2.5 py-1 rounded inline-flex items-center gap-1 font-semibold cursor-pointer ${
                    previewMode === 'mobile' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            <div
              className={`mx-auto rounded-xl overflow-hidden relative border border-slate-700 transition-all ${
                previewMode === 'mobile' ? 'max-w-[360px] h-56' : 'w-full h-64'
              }`}
            >
              {previewImgSrc && (
                <img
                  src={previewImgSrc}
                  alt={form.heading}
                  className="w-full h-full object-cover"
                />
              )}
              <div
                className="absolute inset-0"
                style={{ backgroundColor: form.overlayColor, opacity: form.overlayOpacity / 100 }}
              />
              <div
                className={`absolute inset-0 p-5 sm:p-7 flex flex-col justify-center ${
                  form.textPosition === 'center'
                    ? 'items-center text-center'
                    : form.textPosition === 'right'
                    ? 'items-end text-right'
                    : 'items-start text-left'
                }`}
              >
                {form.showLogo && merchant.logoUrl && (
                  <img
                    src={merchant.logoUrl}
                    alt={merchant.businessName}
                    className="h-9 w-auto rounded bg-white/95 p-1 mb-2.5 object-contain"
                  />
                )}
                {form.subtitle && (
                  <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                    {form.subtitle}
                  </div>
                )}
                <h3 className="text-lg sm:text-2xl font-extrabold text-white mt-0.5 max-w-lg">
                  {form.heading || 'Welcome to Our WiFi Network'}
                </h3>
                {form.description && (
                  <p className="text-xs text-slate-200 mt-1.5 max-w-md line-clamp-2">
                    {form.description}
                  </p>
                )}
                {form.ctaText && (
                  <span className="mt-3 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-cyan-400 text-[#04131a] text-xs font-bold">
                    {form.ctaText}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Cover Form */}
          <form
            onSubmit={handleSaveCover}
            className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editingId ? 'Edit Cover Banner' : 'Create / Customize Cover Banner'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetToNew}
                  className="text-xs text-cyan-400 hover:underline cursor-pointer"
                >
                  Create New Instead
                </button>
              )}
            </div>

            {/* Image Upload Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#070b12] border border-slate-800">
              <label className="cursor-pointer flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-lg border border-dashed border-cyan-500/50 hover:bg-cyan-500/10 text-cyan-300 font-bold">
                <Upload className="w-4 h-4" />
                <span>{busy ? 'Optimizing...' : 'Upload Cover (JPG / PNG / WEBP)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage(f, 'both');
                  }}
                />
              </label>
              <label className="cursor-pointer flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold">
                <Smartphone className="w-4 h-4" />
                <span>Override Mobile Cover Image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage(f, 'mobile_only');
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Banner Internal Name *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Main Heading *</label>
                <input
                  type="text"
                  required
                  value={form.heading}
                  onChange={(e) => setForm({ ...form, heading: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Subtitle / Kicker</label>
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Promotional Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">CTA Button Text (Optional)</label>
                <input
                  type="text"
                  value={form.ctaText}
                  onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                  placeholder="Choose Package"
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">CTA Destination</label>
                <input
                  type="text"
                  value={form.ctaDestination}
                  onChange={(e) => setForm({ ...form, ctaDestination: e.target.value })}
                  placeholder="#packages or #voucher or https://..."
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Text Alignment</label>
                <select
                  value={form.textPosition}
                  onChange={(e) => setForm({ ...form, textPosition: e.target.value as any })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Overlay Tint</label>
                <input
                  type="color"
                  value={form.overlayColor}
                  onChange={(e) => setForm({ ...form, overlayColor: e.target.value })}
                  className="w-full h-[38px] rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Overlay Opacity ({form.overlayOpacity}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={form.overlayOpacity}
                  onChange={(e) => setForm({ ...form, overlayOpacity: Number(e.target.value) })}
                  className="w-full mt-2 accent-cyan-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showLogo}
                  onChange={(e) => setForm({ ...form, showLogo: e.target.checked })}
                />
                <span>Display Merchant Logo</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                />
                <span>Enabled on Portal</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                />
                <span>Set Default Cover</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoPublish}
                  onChange={(e) => setForm({ ...form, autoPublish: e.target.checked })}
                />
                <span>Publish Live Immediately</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{editingId ? 'Save Cover Updates' : 'Save & Add Cover Banner'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
