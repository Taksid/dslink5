import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Eye,
  GripVertical,
  LayoutTemplate,
  Monitor,
  Rocket,
  Save,
  Smartphone,
  Tablet,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_PORTAL_SECTIONS,
  PORTAL_TEMPLATES,
  type MerchantPaymentMethodPublicConfig,
  type PortalDesignConfig,
  type PortalSectionConfig,
  type PortalTemplateId,
  type WifiMerchantPublic,
  type WifiPackage,
} from '../lib/wifiBillingTypes';
import { optimizeImageFileToDataUrls, wifiBillingApi } from '../lib/wifiBillingApi';
import { WifiBillPortalRenderer, type PortalPaymentOption } from './WifiBillPortalRenderer';

interface WifiBillPageBuilderTabProps {
  merchant: WifiMerchantPublic;
  packages: WifiPackage[];
  onRefresh: () => Promise<void>;
  onNotice: (kind: 'ok' | 'err', text: string) => void;
  onNavigate: (path: string) => void;
}

export const WifiBillPageBuilderTab: React.FC<WifiBillPageBuilderTabProps> = ({
  merchant,
  packages,
  onRefresh,
  onNotice,
  onNavigate,
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [busy, setBusy] = useState(false);
  const [dragSecId, setDragSecId] = useState<string | null>(null);

  const [draftState, setDraftState] = useState(() => ({
    businessName: merchant.businessName,
    wifiSsid: merchant.wifiSsid,
    logoUrl: merchant.logoUrl || '',
    branding: { ...merchant.branding },
    design: {
      ...merchant.portalDesign,
      sections: [...(merchant.portalDesign?.sections || DEFAULT_PORTAL_SECTIONS)].sort(
        (a, b) => a.order - b.order
      ),
    },
  }));

  useEffect(() => {
    setDraftState({
      businessName: merchant.businessName,
      wifiSsid: merchant.wifiSsid,
      logoUrl: merchant.logoUrl || '',
      branding: { ...merchant.branding },
      design: {
        ...merchant.portalDesign,
        sections: [...(merchant.portalDesign?.sections || DEFAULT_PORTAL_SECTIONS)].sort(
          (a, b) => a.order - b.order
        ),
      },
    });
  }, [merchant]);

  const previewMerchant: WifiMerchantPublic = useMemo(
    () => ({
      ...merchant,
      businessName: draftState.businessName,
      wifiSsid: draftState.wifiSsid,
      logoUrl: draftState.logoUrl,
      branding: draftState.branding,
      portalDesign: draftState.design,
    }),
    [merchant, draftState]
  );

  const enabledPayments = useMemo<PortalPaymentOption[]>(
    () =>
      (Object.entries(merchant.paymentMethods || {}) as Array<[string, MerchantPaymentMethodPublicConfig]>)
        .filter(([, cfg]) => cfg.enabled)
        .map(([id, cfg]) => ({ id, ...cfg })),
    [merchant.paymentMethods]
  );

  const handleUploadBrandAsset = async (file: File, kind: 'logo' | 'favicon') => {
    setBusy(true);
    try {
      const { desktopDataUrl } = await optimizeImageFileToDataUrls(file, kind);
      const res = await wifiBillingApi.uploadMediaAsset(desktopDataUrl, kind);
      if (kind === 'logo') {
        setDraftState((p) => ({ ...p, logoUrl: res.asset.url }));
      } else {
        setDraftState((p) => ({ ...p, design: { ...p.design, faviconUrl: res.asset.url } }));
      }
      onNotice('ok', `Uploaded ${kind} image. Click "Save Draft" or "Publish Live" to apply.`);
    } catch (err: any) {
      onNotice('err', err?.message || `Failed to upload ${kind}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchTemplate = async (templateId: PortalTemplateId) => {
    const tpl = PORTAL_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setDraftState((prev) => ({
      ...prev,
      branding: {
        ...prev.branding,
        portalTheme: tpl.portalTheme,
        primaryColor: tpl.primaryColor,
        accentColor: tpl.accentColor,
      },
      design: {
        ...prev.design,
        templateId: tpl.id,
        backgroundStyle: tpl.backgroundStyle,
        backgroundColor: tpl.backgroundColor,
        surfaceColor: tpl.surfaceColor,
        fontFamily: tpl.fontFamily,
        buttonStyle: tpl.buttonStyle,
      },
    }));
    setBusy(true);
    try {
      await wifiBillingApi.applyPortalTemplate(templateId);
      await onRefresh();
      onNotice('ok', `Applied "${tpl.name}" template to draft while keeping all covers & content intact.`);
    } catch (err: any) {
      onNotice('err', err?.message || 'Template switch failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    try {
      await wifiBillingApi.savePortalDraft({
        businessName: draftState.businessName,
        wifiSsid: draftState.wifiSsid,
        logoUrl: draftState.logoUrl,
        branding: draftState.branding,
        design: draftState.design,
      });
      await onRefresh();
      onNotice('ok', 'Portal customization draft saved. Publish when ready to push live.');
    } catch (err: any) {
      onNotice('err', err?.message || 'Failed to save draft.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishLive = async () => {
    setBusy(true);
    try {
      await wifiBillingApi.savePortalDraft({
        businessName: draftState.businessName,
        wifiSsid: draftState.wifiSsid,
        logoUrl: draftState.logoUrl,
        branding: draftState.branding,
        design: draftState.design,
      });
      await wifiBillingApi.publishPortalDraft();
      await onRefresh();
      onNotice('ok', 'Live Captive Portal published! Customer payment page now reflects all changes.');
    } catch (err: any) {
      onNotice('err', err?.message || 'Publish failed.');
    } finally {
      setBusy(false);
    }
  };

  const updateSections = (nextSections: PortalSectionConfig[]) => {
    setDraftState((prev) => ({
      ...prev,
      design: {
        ...prev.design,
        sections: nextSections.map((s, idx) => ({ ...s, order: idx })),
      },
    }));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const list = [...draftState.design.sections];
    if (target < 0 || target >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(target, 0, item);
    updateSections(list);
  };

  const handleDropSection = (targetId: string) => {
    if (!dragSecId || dragSecId === targetId) return;
    const list = [...draftState.design.sections];
    const from = list.findIndex((s) => s.id === dragSecId);
    const to = list.findIndex((s) => s.id === targetId);
    if (from < 0 || to < 0) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    setDragSecId(null);
    updateSections(list);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar: Save Draft / Publish Live */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <LayoutTemplate className="w-4 h-4 text-cyan-400" />
            <span>Visual Captive Portal Builder &amp; Live Branding</span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {merchant.hasUnpublishedPortalChanges
              ? 'Draft contains unpublished changes · Preview updates instantly'
              : 'Live portal matches your latest saved design'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(merchant.portalPath)}
            className="min-h-[38px] px-3 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open Live Portal</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSaveDraft}
            className="min-h-[38px] px-4 rounded-lg border border-cyan-400/50 text-cyan-300 hover:bg-cyan-500/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handlePublishLive}
            className="min-h-[38px] px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>Publish Live</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Editor Column */}
        <div className="xl:col-span-5 space-y-5 text-xs">
          {/* 1. Template Switcher (Preserves All Content) */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Switch Portal Template (5 Presets)</h3>
            <div className="space-y-2">
              {PORTAL_TEMPLATES.map((tpl) => {
                const active = draftState.design.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSwitchTemplate(tpl.id)}
                    className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#070b12] hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        <span>{tpl.name}</span>
                        {active && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />}
                      </div>
                      <div className="text-[11px] text-slate-400">{tpl.tagline}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="w-4 h-4 rounded-full border border-slate-700"
                        style={{ backgroundColor: tpl.backgroundColor }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-slate-700"
                        style={{ backgroundColor: tpl.primaryColor }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Brand Logo, Favicon, Colors, Fonts, Buttons */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3.5">
            <h3 className="text-sm font-bold text-white">Branding, Colors &amp; Typography</h3>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="cursor-pointer min-h-[40px] px-3 rounded-lg border border-dashed border-slate-700 hover:border-cyan-400 flex items-center justify-center gap-1.5 font-semibold text-slate-200">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadBrandAsset(f, 'logo');
                  }}
                />
              </label>
              <label className="cursor-pointer min-h-[40px] px-3 rounded-lg border border-dashed border-slate-700 hover:border-cyan-400 flex items-center justify-center gap-1.5 font-semibold text-slate-200">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Favicon</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadBrandAsset(f, 'favicon');
                  }}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Business Name</label>
                <input
                  type="text"
                  value={draftState.businessName}
                  onChange={(e) => setDraftState({ ...draftState, businessName: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">WiFi SSID</label>
                <input
                  type="text"
                  value={draftState.wifiSsid}
                  onChange={(e) => setDraftState({ ...draftState, wifiSsid: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Primary Color</label>
                <input
                  type="color"
                  value={draftState.branding.primaryColor}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      branding: { ...draftState.branding, primaryColor: e.target.value },
                    })
                  }
                  className="w-full h-[38px] rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Page Background</label>
                <input
                  type="color"
                  value={draftState.design.backgroundColor}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      design: { ...draftState.design, backgroundColor: e.target.value },
                    })
                  }
                  className="w-full h-[38px] rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Card Surface</label>
                <input
                  type="color"
                  value={draftState.design.surfaceColor}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      design: { ...draftState.design, surfaceColor: e.target.value },
                    })
                  }
                  className="w-full h-[38px] rounded-lg border border-slate-700 bg-slate-900 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Portal Mode</label>
                <select
                  value={draftState.branding.portalTheme}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      branding: { ...draftState.branding, portalTheme: e.target.value as 'dark' | 'light' },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="dark">Dark Surface</option>
                  <option value="light">Light Clean</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Background Style</label>
                <select
                  value={draftState.design.backgroundStyle}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      design: { ...draftState.design, backgroundStyle: e.target.value as PortalDesignConfig['backgroundStyle'] },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="solid">Solid Minimal</option>
                  <option value="gradient">Subtle Gradient</option>
                  <option value="mesh">Radial Mesh Glow</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Typography</label>
                <select
                  value={draftState.design.fontFamily}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      design: { ...draftState.design, fontFamily: e.target.value as PortalDesignConfig['fontFamily'] },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Manrope">Manrope</option>
                  <option value="Outfit">Outfit</option>
                  <option value="Hind Siliguri">Hind Siliguri (Bangla Optimized)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Button Corner Style</label>
                <select
                  value={draftState.design.buttonStyle}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      design: { ...draftState.design, buttonStyle: e.target.value as PortalDesignConfig['buttonStyle'] },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                >
                  <option value="rounded">Rounded</option>
                  <option value="pill">Pill</option>
                  <option value="sharp">Sharp Technical</option>
                </select>
              </div>
            </div>
          </section>

          {/* 3. Section Reordering & Visibility */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Page Sections (Drag &amp; Toggle)</h3>
            <div className="space-y-2">
              {draftState.design.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragSecId(sec.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropSection(sec.id)}
                  className="p-2.5 rounded-lg border border-slate-800 bg-[#070b12] flex items-center justify-between gap-2"
                >
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                    <GripVertical className="w-4 h-4 text-slate-500 cursor-grab shrink-0" />
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={(e) => {
                        const next = [...draftState.design.sections];
                        next[idx] = { ...sec, enabled: e.target.checked };
                        updateSections(next);
                      }}
                    />
                    <span className="font-semibold text-white truncate">{sec.label}</span>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftState.design.sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Support, Social & Custom Footer */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Footer, Social Links &amp; Custom Domain</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Support Phone</label>
                <input
                  type="text"
                  value={draftState.branding.supportPhone}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      branding: { ...draftState.branding, supportPhone: e.target.value },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Support WhatsApp</label>
                <input
                  type="text"
                  value={draftState.branding.supportWhatsapp}
                  onChange={(e) =>
                    setDraftState({
                      ...draftState,
                      branding: { ...draftState.branding, supportWhatsapp: e.target.value },
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="url"
                placeholder="Facebook URL"
                value={draftState.design.facebookUrl}
                onChange={(e) =>
                  setDraftState({ ...draftState, design: { ...draftState.design, facebookUrl: e.target.value } })
                }
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
              />
              <input
                type="url"
                placeholder="Instagram URL"
                value={draftState.design.instagramUrl}
                onChange={(e) =>
                  setDraftState({ ...draftState, design: { ...draftState.design, instagramUrl: e.target.value } })
                }
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
              />
              <input
                type="url"
                placeholder="Website URL"
                value={draftState.design.websiteUrl}
                onChange={(e) =>
                  setDraftState({ ...draftState, design: { ...draftState.design, websiteUrl: e.target.value } })
                }
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Custom Portal Footer Text</label>
              <input
                type="text"
                value={draftState.design.footerText}
                onChange={(e) =>
                  setDraftState({ ...draftState, design: { ...draftState.design, footerText: e.target.value } })
                }
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Custom CNAME Domain</label>
              <input
                type="text"
                value={draftState.branding.customDomain}
                onChange={(e) =>
                  setDraftState({
                    ...draftState,
                    branding: { ...draftState.branding, customDomain: e.target.value },
                  })
                }
                placeholder="wifi.yourisp.com.bd"
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 font-mono"
              />
            </div>
          </section>
        </div>

        {/* Right Live Responsive Preview Frame */}
        <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#070b12] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <span className="text-xs font-mono font-bold text-cyan-400 inline-flex items-center gap-1.5">
              <Eye className="w-4 h-4" />
              <span>Interactive Customer Portal Preview ({viewport.toUpperCase()})</span>
            </span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                className={`px-2.5 py-1 rounded inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  viewport === 'desktop' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-400'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('tablet')}
                className={`px-2.5 py-1 rounded inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  viewport === 'tablet' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-400'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" />
                <span>Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                className={`px-2.5 py-1 rounded inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  viewport === 'mobile' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-400'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          <div
            className={`mx-auto rounded-2xl border border-slate-800 overflow-y-auto max-h-[820px] transition-all ${
              viewport === 'mobile'
                ? 'max-w-[380px]'
                : viewport === 'tablet'
                ? 'max-w-[680px]'
                : 'w-full'
            }`}
          >
            <WifiBillPortalRenderer
              merchant={previewMerchant}
              packages={packages.filter((p) => p.active)}
              paymentMethods={enabledPayments}
              previewMode
              viewportMode={viewport}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
