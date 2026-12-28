import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  Globe,
  Image as ImageIcon,
  Monitor,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
} from 'lucide-react';
import { getLocalizedRouteSeo } from '../lib/multilingualSeo';
import type { PublishedSeoLanguage } from '../lib/localeRouting';

export interface AdminSeoPreviewCardProps {
  /** Optional controlled Meta Title (used when embedded inside a settings form) */
  controlledTitle?: string;
  /** Optional controlled Meta Description */
  controlledDescription?: string;
  /** Optional callback when Title changes */
  onTitleChange?: (nextTitle: string) => void;
  /** Optional callback when Description changes */
  onDescriptionChange?: (nextDescription: string) => void;
  /** Optional default route path to load */
  defaultRoutePath?: string;
  /** Optional heading override */
  heading?: string;
}

interface RoutePreset {
  path: string;
  label: string;
  defaultOgImage: string;
}

const ROUTE_PRESETS: readonly RoutePreset[] = [
  {
    path: '/',
    label: 'Home — DSLink / DevSpark Soft',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
  },
  {
    path: '/kits',
    label: 'Starlink Kits Catalog',
    defaultOgImage: '/assets/hero/kits-hero.jpg',
  },
  {
    path: '/kits/starlink-standard-4x',
    label: 'Starlink Standard 4X (Global & BD)',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-global.jpg',
  },
  {
    path: '/kits/starlink-mini-kit',
    label: 'Starlink Mini Global Kit',
    defaultOgImage: '/assets/catalog/starlink-mini-global-roam.jpg',
  },
  {
    path: '/rental',
    label: 'Starlink Standard 4X Rental',
    defaultOgImage: '/assets/hero/rental-hero.jpg',
  },
  {
    path: '/packages',
    label: 'Starlink Monthly Internet Plans',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
  },
  {
    path: '/top-up-starlink',
    label: 'Starlink Bill Top-Up',
    defaultOgImage: '/assets/hero/top-up-starlink-hero.jpg',
  },
  {
    path: '/worldwide-delivery',
    label: 'Worldwide DHL / FedEx Delivery',
    defaultOgImage: '/assets/hero/worldwide-delivery-hero.jpg',
  },
  {
    path: '/starlink-bangladesh',
    label: 'Starlink Bangladesh Landing',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
  },
  {
    path: '/starlink-india',
    label: 'Starlink India Landing',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-global.jpg',
  },
  {
    path: '/starlink-uk',
    label: 'Starlink United Kingdom Landing',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-global.jpg',
  },
  {
    path: '/starlink-jordan',
    label: 'Starlink Jordan Landing',
    defaultOgImage: '/assets/catalog/starlink-standard-4x-global.jpg',
  },
  {
    path: '/retailer',
    label: 'Authorized Retailer & Dropshipping',
    defaultOgImage: '/assets/retailer/retailer-hero-cover-800.webp',
  },
  {
    path: '/wifibill',
    label: 'DSLink WiFi Billing SaaS',
    defaultOgImage: '/og-image.png',
  },
];

const OG_IMAGE_PRESETS: readonly { label: string; path: string }[] = [
  {
    label: 'Standard 4X BD Residential',
    path: '/assets/catalog/starlink-standard-4x-bd-residential.webp',
  },
  {
    label: 'Standard 4X Global / USA Kit',
    path: '/assets/catalog/starlink-standard-4x-global.jpg',
  },
  {
    label: 'Starlink Mini Global Roam',
    path: '/assets/catalog/starlink-mini-global-roam.jpg',
  },
  {
    label: 'Starlink Standard 4X Rental Kit',
    path: '/assets/catalog/starlink-standard-4x-rental-kit.jpg',
  },
  { label: 'Kits Campaign Hero', path: '/assets/hero/kits-hero.jpg' },
  { label: 'Rental Campaign Hero', path: '/assets/hero/rental-hero.jpg' },
  { label: 'Top-Up Campaign Hero', path: '/assets/hero/top-up-starlink-hero.jpg' },
  { label: 'Worldwide Delivery Hero', path: '/assets/hero/worldwide-delivery-hero.jpg' },
  { label: 'Retailer Portal Cover', path: '/assets/retailer/retailer-hero-cover-800.webp' },
  { label: 'Default Brand OG Banner', path: '/og-image.png' },
];

const LANGUAGE_OPTIONS: readonly { code: PublishedSeoLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'my', label: 'မြန်မာ' },
  { code: 'zh-CN', label: '中文 (简体)' },
];

type PreviewScope = 'all' | 'whatsapp' | 'opengraph' | 'serp';

function truncateForPreview(text: string, maxChars: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars - 1).trimEnd();
  return `${sliced}…`;
}

function getCountHealth(
  len: number,
  minRecommended: number,
  maxRecommended: number
): { label: string; colorClass: string } {
  if (len === 0) {
    return { label: 'Empty', colorClass: 'text-rose-400' };
  }
  if (len < minRecommended) {
    return { label: 'Too short', colorClass: 'text-amber-400' };
  }
  if (len > maxRecommended) {
    return { label: 'Truncates on SERP', colorClass: 'text-amber-400' };
  }
  return { label: 'Optimal', colorClass: 'text-emerald-400' };
}

function formatBreadcrumbPath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0];
  const segments = clean.split('/').filter(Boolean);
  if (segments.length === 0) return 'https://devsparksoft.com.bd';
  return `https://devsparksoft.com.bd › ${segments.join(' › ')}`;
}

export const AdminSeoPreviewCard: React.FC<AdminSeoPreviewCardProps> = ({
  controlledTitle,
  controlledDescription,
  onTitleChange,
  onDescriptionChange,
  defaultRoutePath = '/',
  heading = 'Interactive SEO, OpenGraph & WhatsApp Share Preview',
}) => {
  const isControlledTitle = typeof controlledTitle === 'string';
  const isControlledDescription = typeof controlledDescription === 'string';

  const initialPreset =
    ROUTE_PRESETS.find((r) => r.path === defaultRoutePath) || ROUTE_PRESETS[0];
  const initialSeo = getLocalizedRouteSeo('devsparksoft.com.bd', initialPreset.path, 'en');

  const [selectedRoute, setSelectedRoute] = useState<string>(initialPreset.path);
  const [selectedLang, setSelectedLang] = useState<PublishedSeoLanguage>('en');
  const [customPath, setCustomPath] = useState<string>(initialSeo.canonicalPath || '/');
  const [localTitle, setLocalTitle] = useState<string>(initialSeo.title);
  const [localDescription, setLocalDescription] = useState<string>(initialSeo.description);
  const [siteName, setSiteName] = useState<string>('DEV SPARK SOFT LIMITED — DEVSPARK LINK');
  const [ogImageInput, setOgImageInput] = useState<string>(initialPreset.defaultOgImage);
  const [whatsappCaption, setWhatsappCaption] = useState<string>(
    'Check Starlink kits & rental availability on DSLink:'
  );
  const [whatsappCardStyle, setWhatsappCardStyle] = useState<'large' | 'compact'>('large');
  const [serpDevice, setSerpDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [previewScope, setPreviewScope] = useState<PreviewScope>('all');
  const [imageLoadError, setImageLoadError] = useState<boolean>(false);
  const [copiedMeta, setCopiedMeta] = useState<boolean>(false);

  const effectiveTitle = isControlledTitle ? controlledTitle : localTitle;
  const effectiveDescription = isControlledDescription
    ? controlledDescription
    : localDescription;

  const updateTitle = (val: string) => {
    setLocalTitle(val);
    onTitleChange?.(val);
  };

  const updateDescription = (val: string) => {
    setLocalDescription(val);
    onDescriptionChange?.(val);
  };

  const loadRoutePreset = (routePath: string, lang: PublishedSeoLanguage) => {
    const preset = ROUTE_PRESETS.find((r) => r.path === routePath) || ROUTE_PRESETS[0];
    const resolved = getLocalizedRouteSeo('devsparksoft.com.bd', preset.path, lang);
    setSelectedRoute(preset.path);
    setSelectedLang(lang);
    setCustomPath(resolved.canonicalPath || '/');
    updateTitle(resolved.title);
    updateDescription(resolved.description);
    setOgImageInput(preset.defaultOgImage);
    setImageLoadError(false);
  };

  const normalizedPath = useMemo(() => {
    const trimmed = customPath.trim();
    if (!trimmed) return '/';
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }, [customPath]);

  const canonicalUrl = `https://devsparksoft.com.bd${normalizedPath === '/' ? '/' : normalizedPath}`;

  const resolvedOgImageSrc = useMemo(() => {
    const trimmed = ogImageInput.trim();
    if (!trimmed) return '/og-image.png';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }, [ogImageInput]);

  const absoluteOgImageUrl = /^https?:\/\//i.test(resolvedOgImageSrc)
    ? resolvedOgImageSrc
    : `https://devsparksoft.com.bd${resolvedOgImageSrc}`;

  const titleHealth = getCountHealth(effectiveTitle.trim().length, 30, 60);
  const descHealth = getCountHealth(effectiveDescription.trim().length, 120, 160);

  const serpHeadline = truncateForPreview(
    effectiveTitle || 'DSLink — Starlink Kits in Bangladesh',
    serpDevice === 'mobile' ? 58 : 64
  );
  const serpSnippet = truncateForPreview(
    effectiveDescription ||
      'Shop Starlink kits, rental plans, and monthly billing support in Bangladesh from DSLink.',
    serpDevice === 'mobile' ? 148 : 160
  );

  const generatedMetaHtml = useMemo(() => {
    const esc = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    return [
      `<title>${esc(effectiveTitle)}</title>`,
      `<meta name="description" content="${esc(effectiveDescription)}" />`,
      `<link rel="canonical" href="${esc(canonicalUrl)}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${esc(siteName)}" />`,
      `<meta property="og:url" content="${esc(canonicalUrl)}" />`,
      `<meta property="og:title" content="${esc(effectiveTitle)}" />`,
      `<meta property="og:description" content="${esc(effectiveDescription)}" />`,
      `<meta property="og:image" content="${esc(absoluteOgImageUrl)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(effectiveTitle)}" />`,
      `<meta name="twitter:description" content="${esc(effectiveDescription)}" />`,
      `<meta name="twitter:image" content="${esc(absoluteOgImageUrl)}" />`,
    ].join('\n');
  }, [effectiveTitle, effectiveDescription, canonicalUrl, siteName, absoluteOgImageUrl]);

  const handleCopyMeta = async () => {
    try {
      await navigator.clipboard.writeText(generatedMetaHtml);
      setCopiedMeta(true);
      window.setTimeout(() => setCopiedMeta(false), 2000);
    } catch {
      // Fallback ignored in non-secure clipboard context
    }
  };

  const renderPreviewImage = (className: string) => {
    if (imageLoadError) {
      return (
        <div
          className={`${className} bg-[#04070c] border-b border-slate-800 flex flex-col items-center justify-center gap-1.5 text-slate-400 px-3 text-center`}
        >
          <ImageIcon className="w-6 h-6 text-slate-500" />
          <span className="text-[11px] font-mono break-all text-slate-400">
            Preview unavailable ({resolvedOgImageSrc})
          </span>
        </div>
      );
    }
    return (
      <img
        src={resolvedOgImageSrc}
        alt={effectiveTitle || 'OpenGraph share preview banner'}
        referrerPolicy="no-referrer"
        onError={() => setImageLoadError(true)}
        className={className}
      />
    );
  };

  const previewTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <section
      aria-label="SEO and OpenGraph Share Preview Tool"
      className="rounded-xl border border-slate-800 bg-[#0b0f17] text-slate-200 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="truncate">{heading}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Test live Google SERP snippets, OpenGraph link cards, and WhatsApp share rendering before publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadRoutePreset(selectedRoute, selectedLang)}
            className="min-h-[38px] px-3 rounded-lg border border-slate-700 hover:border-slate-500 bg-[#04070c] text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Load Route Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleCopyMeta}
            className="min-h-[38px] px-3.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedMeta ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMeta ? 'Copied Meta HTML' : 'Copy Meta Tags'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-800">
        {/* Left: Live Metadata Controls */}
        <div className="xl:col-span-5 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 block space-y-1">
              <span className="text-slate-400 font-semibold block">Load Live Storefront Route</span>
              <select
                value={selectedRoute}
                onChange={(e) => loadRoutePreset(e.target.value, selectedLang)}
                className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
              >
                {ROUTE_PRESETS.map((route) => (
                  <option key={route.path} value={route.path}>
                    {route.label} ({route.path})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-slate-400 font-semibold block">Locale</span>
              <select
                value={selectedLang}
                onChange={(e) =>
                  loadRoutePreset(selectedRoute, e.target.value as PublishedSeoLanguage)
                }
                className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
              >
                {LANGUAGE_OPTIONS.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-400 font-semibold block">Canonical / Share URL Path</span>
            <div className="flex items-center bg-[#04070c] border border-slate-700 rounded-lg overflow-hidden focus-within:border-cyan-400">
              <span className="px-2.5 py-2 text-[11px] font-mono text-slate-400 border-r border-slate-800 shrink-0 select-none">
                devsparksoft.com.bd
              </span>
              <input
                type="text"
                value={customPath}
                onChange={(e) => setCustomPath(e.target.value)}
                placeholder="/kits/starlink-standard-4x"
                className="w-full min-h-[38px] bg-transparent px-2.5 text-white font-mono text-xs outline-none min-w-0"
              />
            </div>
          </label>

          {/* Meta Title Input + Live Counter */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Meta Title &amp; og:title</span>
              <span className="font-mono tabular-nums text-[11px] flex items-center gap-2">
                <span className={titleHealth.colorClass}>{titleHealth.label}</span>
                <span className="text-slate-400">{effectiveTitle.trim().length} / 60</span>
              </span>
            </div>
            <input
              type="text"
              value={effectiveTitle}
              onChange={(e) => updateTitle(e.target.value)}
              placeholder="Enter page title (recommended 30–60 chars)"
              className="w-full min-h-[40px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
            />
          </label>

          {/* Meta Description Input + Live Counter */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">
                Meta Description &amp; og:description
              </span>
              <span className="font-mono tabular-nums text-[11px] flex items-center gap-2">
                <span className={descHealth.colorClass}>{descHealth.label}</span>
                <span className="text-slate-400">{effectiveDescription.trim().length} / 160</span>
              </span>
            </div>
            <textarea
              rows={3}
              value={effectiveDescription}
              onChange={(e) => updateDescription(e.target.value)}
              placeholder="Enter search & social share description (recommended 120–160 chars)"
              className="w-full bg-[#04070c] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-cyan-400 leading-relaxed"
            />
          </label>

          {/* OG Image Picker + Custom URL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">og:image Banner Asset</span>
              <span className="text-[11px] font-mono text-slate-400">1.91:1 social ratio</span>
            </div>
            <select
              value={
                OG_IMAGE_PRESETS.some((p) => p.path === ogImageInput) ? ogImageInput : '__custom__'
              }
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  setOgImageInput(e.target.value);
                  setImageLoadError(false);
                }
              }}
              className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
            >
              {OG_IMAGE_PRESETS.map((asset) => (
                <option key={asset.path} value={asset.path}>
                  {asset.label} ({asset.path})
                </option>
              ))}
              {!OG_IMAGE_PRESETS.some((p) => p.path === ogImageInput) && (
                <option value="__custom__">Custom Image URL</option>
              )}
            </select>
            <input
              type="text"
              value={ogImageInput}
              onChange={(e) => {
                setOgImageInput(e.target.value);
                setImageLoadError(false);
              }}
              placeholder="/assets/catalog/starlink-standard-4x-global.jpg or https://..."
              className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-slate-200 font-mono text-[11px] outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="block space-y-1">
              <span className="text-slate-400 font-semibold block">og:site_name</span>
              <input
                type="text"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-400 font-semibold block">WhatsApp Message Line</span>
              <input
                type="text"
                value={whatsappCaption}
                onChange={(e) => setWhatsappCaption(e.target.value)}
                placeholder="Optional campaign text above URL"
                className="w-full min-h-[38px] bg-[#04070c] border border-slate-700 rounded-lg px-3 text-white outline-none focus:border-cyan-400"
              />
            </label>
          </div>
        </div>

        {/* Right: Real-Time Preview Stage */}
        <div className="xl:col-span-7 p-5 space-y-5 bg-[#070b12]">
          {/* Preview Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap gap-1.5 bg-[#04070c] p-1 rounded-lg border border-slate-800">
              {(
                [
                  { id: 'all', label: 'All Previews' },
                  { id: 'whatsapp', label: 'WhatsApp Share' },
                  { id: 'opengraph', label: 'OpenGraph Card' },
                  { id: 'serp', label: 'Google SERP' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewScope(tab.id)}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    previewScope === tab.id
                      ? 'bg-cyan-400 text-[#04131a] font-bold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1. WHATSAPP SHARE PREVIEW */}
          {(previewScope === 'all' || previewScope === 'whatsapp') && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">WhatsApp Share Preview</div>
                <div className="inline-flex gap-1 bg-[#04070c] p-0.5 rounded-md border border-slate-800 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setWhatsappCardStyle('large')}
                    className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                      whatsappCardStyle === 'large'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Large Link Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setWhatsappCardStyle('compact')}
                    className={`px-2.5 py-1 rounded cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                      whatsappCardStyle === 'compact'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Compact Thumbnail
                  </button>
                </div>
              </div>

              {/* Authentic WhatsApp Dark Chat Canvas */}
              <div className="rounded-xl border border-slate-800 bg-[#0b141a] p-4 flex justify-end">
                <div className="w-full max-w-[360px] rounded-xl rounded-tr-sm bg-[#005c4b] p-2 space-y-2 shadow-sm">
                  {whatsappCardStyle === 'large' ? (
                    <div className="rounded-lg overflow-hidden bg-[#024d40] border border-white/10">
                      <div className="aspect-[1.91/1] w-full bg-[#091815] overflow-hidden">
                        {renderPreviewImage('w-full h-full object-cover')}
                      </div>
                      <div className="p-2.5 space-y-1">
                        <div className="text-[13px] font-bold text-white leading-snug line-clamp-2">
                          {effectiveTitle || 'Untitled DSLink Page'}
                        </div>
                        <div className="text-[11px] text-[#b4d6ce] leading-snug line-clamp-2">
                          {effectiveDescription || 'Add a meta description to test WhatsApp preview text.'}
                        </div>
                        <div className="text-[11px] text-[#8abcb1] font-mono pt-0.5 truncate">
                          devsparksoft.com.bd
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg overflow-hidden bg-[#024d40] border border-white/10 flex items-stretch">
                      <div className="w-20 min-h-[76px] shrink-0 bg-[#091815] overflow-hidden">
                        {renderPreviewImage('w-full h-full object-cover')}
                      </div>
                      <div className="p-2 min-w-0 flex-1 space-y-0.5">
                        <div className="text-[12px] font-bold text-white leading-tight line-clamp-2">
                          {effectiveTitle || 'Untitled DSLink Page'}
                        </div>
                        <div className="text-[11px] text-[#b4d6ce] leading-tight line-clamp-2">
                          {effectiveDescription || 'Add a meta description to test preview.'}
                        </div>
                        <div className="text-[10px] text-[#8abcb1] font-mono truncate">
                          devsparksoft.com.bd
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="px-1 space-y-1 text-[13px] leading-snug text-[#e9edef]">
                    {whatsappCaption.trim() && (
                      <p className="break-words">{whatsappCaption.trim()}</p>
                    )}
                    <div className="flex items-end justify-between gap-2">
                      <span className="text-[#53bdeb] underline break-all text-xs">
                        {canonicalUrl}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-[#9ec7be] shrink-0">
                        <span>{previewTime}</span>
                        <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. OPENGRAPH SOCIAL SHARE CARD (Facebook / LinkedIn / X) */}
          {(previewScope === 'all' || previewScope === 'opengraph') && (
            <div className="space-y-2.5 pt-1 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">
                  OpenGraph Link Card (Social Feed &amp; X summary_large_image)
                </div>
                <span className="text-[11px] font-mono text-slate-400">og:type = website</span>
              </div>

              <div className="max-w-[520px] rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden">
                <div className="aspect-[1.91/1] w-full bg-[#04070c] overflow-hidden border-b border-slate-800">
                  {renderPreviewImage('w-full h-full object-cover')}
                </div>
                <div className="p-3.5 space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 truncate">
                    devsparksoft.com.bd · {siteName}
                  </div>
                  <div className="text-sm font-bold text-white leading-snug line-clamp-2">
                    {effectiveTitle || 'Untitled DSLink Page'}
                  </div>
                  <div className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {effectiveDescription || 'Add a meta description to test social card copy.'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. GOOGLE SEARCH RESULT (SERP) SNIPPET */}
          {(previewScope === 'all' || previewScope === 'serp') && (
            <div className="space-y-2.5 pt-1 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Google Search Snippet Preview</span>
                </div>
                <div className="inline-flex gap-1 bg-[#04070c] p-0.5 rounded-md border border-slate-800 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSerpDevice('mobile')}
                    className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                      serpDevice === 'mobile'
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>Mobile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSerpDevice('desktop')}
                    className={`px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                      serpDevice === 'desktop'
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3 h-3" />
                    <span>Desktop</span>
                  </button>
                </div>
              </div>

              <div
                className={`rounded-xl border border-slate-800 bg-[#1f2023] p-4 space-y-1.5 ${
                  serpDevice === 'mobile' ? 'max-w-[380px]' : 'max-w-[600px]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#303134] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src="/favicon-32x32.png"
                      alt="DSLink favicon"
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 object-contain"
                    />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-medium text-[#dadce0] truncate">
                      DEVSPARK LINK — DSLink
                    </div>
                    <div className="text-[11px] text-[#bdc1c6] truncate font-mono">
                      {formatBreadcrumbPath(normalizedPath)}
                    </div>
                  </div>
                </div>

                <h3 className="text-[17px] sm:text-[18px] font-medium text-[#8ab4f8] leading-snug pt-0.5 break-words">
                  {serpHeadline}
                </h3>

                <p className="text-[13px] text-[#bdc1c6] leading-relaxed break-words">
                  {serpSnippet}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>{selectedLang}</span>
                  </span>
                  <span>
                    Title: <strong className={titleHealth.colorClass}>{effectiveTitle.trim().length}ch</strong>
                  </span>
                  <span>
                    Desc:{' '}
                    <strong className={descHealth.colorClass}>
                      {effectiveDescription.trim().length}ch
                    </strong>
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default AdminSeoPreviewCard;
