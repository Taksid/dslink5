import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  HelpCircle,
  Lock,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
} from 'lucide-react';
import { BrandLogoStrip } from '../components/BrandLogo';
import {
  ISO_COUNTRIES,
  buildCountryRetailerPath,
  getCountryByIso2,
  getCountryBySlug,
  getRetailerLanguageMeta,
  type IsoCountryRecord,
} from '../data/isoCountries';
import {
  formatRetailerHero,
  getRetailerTranslations,
} from '../data/retailerTranslations';
import {
  CORE_FEATURED_VARIANT_IDS,
  formatBdt,
  useCentralPricing,
} from '../lib/pricingConfig';
import {
  OFFICIAL_BRAND_LOGO_JPG,
  RETAILER_HERO_COVER_PNG,
  RETAILER_HERO_COVER_WEBP_1400,
  RETAILER_HERO_COVER_WEBP_800,
} from '../lib/productMedia';
import {
  loadRetailerPreferences,
  saveRetailerPreferences,
  useRetailerPwaManifest,
} from '../lib/retailerPreferences';
import { DSLinkLogo } from '../components/DSLinkLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { FullFrameArtworkHero } from '../components/ResponsiveMarketingImage';
import { Footer } from '../components/Footer';

export interface RetailerPublicPageProps {
  mode: 'worldwide' | 'country';
  countrySlug?: string;
  lang?: string;
  onNavigate?: (path: string) => void;
}

const REGIONS_ORDER: IsoCountryRecord['region'][] = [
  'South Asia',
  'Southeast Asia',
  'North America',
  'Europe',
  'Middle East',
  'East Asia',
  'Oceania',
  'Latin America & Caribbean',
  'Africa',
  'Central Asia',
  'Antarctica & Territories',
];

export const RetailerPublicPage: React.FC<RetailerPublicPageProps> = ({
  mode,
  countrySlug,
  lang,
  onNavigate,
}) => {
  const { pricing } = useCentralPricing();

  const [savedPrefs, setSavedPrefs] = useState(() => loadRetailerPreferences());

  // Activate DSLink Retailer PWA manifest while on retailer public pages
  useEffect(() => {
    useRetailerPwaManifest(true);
    return () => useRetailerPwaManifest(false);
  }, []);

  const resolvedCountry: IsoCountryRecord | null = useMemo(() => {
    if (mode === 'country' && countrySlug) {
      return getCountryBySlug(countrySlug) || getCountryByIso2(countrySlug) || null;
    }
    return null;
  }, [mode, countrySlug]);

  const isBangladeshView = useMemo(() => {
    if (resolvedCountry) return resolvedCountry.iso2 === 'BD';
    if (typeof window !== 'undefined') {
      const regionParam = new URLSearchParams(window.location.search).get('region');
      if (regionParam === 'international') return false;
      if (regionParam === 'bangladesh') return true;
    }
    return savedPrefs.regionMode === 'bangladesh';
  }, [resolvedCountry, savedPrefs.regionMode]);

  const [worldwideLang, setWorldwideLang] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const qLang = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
      if (qLang === 'bn' || qLang === 'en') return qLang;
    }
    const prefs = loadRetailerPreferences();
    return prefs.lang === 'bn' || prefs.lang === 'en' ? prefs.lang : 'en';
  });

  const activeLang = useMemo(() => {
    if (lang && resolvedCountry?.supportedLangs.includes(lang.toLowerCase())) {
      return lang.toLowerCase();
    }
    if (resolvedCountry) return resolvedCountry.defaultLang;
    return worldwideLang;
  }, [lang, resolvedCountry, worldwideLang]);

  const langMeta = useMemo(() => getRetailerLanguageMeta(activeLang), [activeLang]);
  const pack = useMemo(() => getRetailerTranslations(activeLang), [activeLang]);

  const hero = useMemo(() => {
    if (activeLang === 'bn') {
      return {
        title: 'DSLink-এর রিটেইলার হিসেবে Starlink বিক্রি করুন',
        subtitle:
          'রিটেইলার প্যানেল থেকে কিট বেছে গ্রাহকের অর্ডার দিন। DSLink ডেলিভারি পরিচালনা করবে। অর্ডার, ট্র্যাকিং ও কমিশনের হিসাব প্যানেলেই দেখুন।',
        primaryCta: 'রিটেইলার হিসেবে আবেদন করুন',
        secondaryCta: 'রিটেইলার লগইন',
      };
    }
    if (activeLang === 'en' || !resolvedCountry) {
      return {
        title: 'Sell Starlink as a DSLink retailer',
        subtitle:
          'Choose a kit and place an order for your customer. DSLink handles delivery, and you can track orders and commissions in your retailer panel.',
        primaryCta: 'Apply as a retailer',
        secondaryCta: 'Retailer login',
      };
    }
    const localized = formatRetailerHero(pack, resolvedCountry.iso2, resolvedCountry.name);
    return {
      title: localized.title,
      subtitle: localized.subtitle,
      primaryCta: pack.ctaApplyNow,
      secondaryCta: pack.navRetailerLogin,
    };
  }, [activeLang, pack, resolvedCountry]);

  const [detectedCountry, setDetectedCountry] = useState<IsoCountryRecord | null>(null);
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [directorySearch, setDirectorySearch] = useState('');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Application form state
  const [contactName, setContactName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [selectedFormCountryIso, setSelectedFormCountryIso] = useState(
    resolvedCountry?.iso2 || 'BD'
  );
  const [regionCity, setRegionCity] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [salesChannel, setSalesChannel] = useState<'online_store' | 'retail_shop' | 'isp_telecom' | 'distributor' | 'social_commerce'>('retail_shop');
  const [storeCount, setStoreCount] = useState('1');
  const [website, setWebsite] = useState('');
  const [expectedMonthlyVolume, setExpectedMonthlyVolume] = useState('5-15 kits / month');
  const [productsOfInterest, setProductsOfInterest] = useState<string[]>([
    'starlink-standard-4x-bd-residential',
    'starlink-mini-kit',
    'starlink-standard-4x',
  ]);
  const [storefrontPhotoDataUrl, setStorefrontPhotoDataUrl] = useState('');
  const [storefrontPhotoName, setStorefrontPhotoName] = useState('');
  const [distributorInfo, setDistributorInfo] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submissionReceipt, setSubmissionReceipt] = useState<{
    referenceNumber: string;
    status: string;
    businessName: string;
    email: string;
  } | null>(null);

  // Sync form country & persisted country/language preferences independently
  useEffect(() => {
    if (resolvedCountry) {
      setSelectedFormCountryIso(resolvedCountry.iso2);
      const nextRegion = resolvedCountry.iso2 === 'BD' ? 'bangladesh' : 'international';
      saveRetailerPreferences({
        regionMode: nextRegion,
        countrySlug: resolvedCountry.slug,
        lang: activeLang,
      });
      setSavedPrefs({
        regionMode: nextRegion,
        countrySlug: resolvedCountry.slug,
        lang: activeLang,
      });
    } else {
      saveRetailerPreferences({ lang: activeLang });
    }
  }, [resolvedCountry, activeLang]);

  // Apply document lang, dir, and title on client navigation
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = langMeta.hreflang;
    document.documentElement.dir = langMeta.dir;
    document.title = resolvedCountry
      ? `${hero.title} | DSLink (${resolvedCountry.name})`
      : `${hero.title} | DSLink Retailer`;
    return () => {
      document.documentElement.dir = 'ltr';
    };
  }, [langMeta, hero.title, resolvedCountry]);

  // On /retailer worldwide entry, detect visitor country from server/geo or saved preference
  useEffect(() => {
    if (mode !== 'worldwide') return;
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const forceDirectory = params.get('directory') === '1';

    fetch('/api/retailer/countries', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const iso = data.detectedCountry?.iso2 || data.detectedCountryCode;
        const matched = getCountryByIso2(iso);
        if (matched) {
          setDetectedCountry(matched);
          setSelectedFormCountryIso(matched.iso2);
        }
        if (!forceDirectory) {
          const prefs = loadRetailerPreferences();
          if (prefs.countrySlug && !matched) {
            const savedCountry = getCountryBySlug(prefs.countrySlug);
            if (savedCountry) setDetectedCountry(savedCountry);
          }
        }
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      active = false;
    };
  }, [mode]);

  // Honor ?inquiry= query parameter and #policy / #retailer-apply-form hash jumps
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const inquiry = params.get('inquiry');
    if (inquiry === 'authorized-retailer') {
      setSalesChannel('retail_shop');
      setDistributorInfo((prev) => prev || 'Inquiry type: Authorized Retailer Inquiry');
    } else if (inquiry === 'business-partnership') {
      setSalesChannel('distributor');
      setDistributorInfo((prev) => prev || 'Inquiry type: Business Partnership');
    }

    const hashId = window.location.hash.replace(/^#/, '');
    if (hashId) {
      const target = document.getElementById(hashId);
      if (target) {
        window.requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }
  }, [mode, countrySlug]);

  // Close country dropdown on outside click
  useEffect(() => {
    if (!countryMenuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(ev.target as Node)) {
        setCountryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [countryMenuOpen]);

  const navigateLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      setCountryMenuOpen(false);
      onNavigate(path);
    }
  };

  const filteredDropdownCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ISO_COUNTRIES.slice(0, 40);
    return ISO_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso2.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    ).slice(0, 60);
  }, [countrySearch]);

  const groupedDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    const list = q
      ? ISO_COUNTRIES.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.iso2.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q) ||
            c.region.toLowerCase().includes(q)
        )
      : ISO_COUNTRIES;

    return REGIONS_ORDER.map((region) => ({
      region,
      countries: list.filter((c) => c.region === region),
    })).filter((g) => g.countries.length > 0);
  }, [directorySearch]);

  const featuredProducts = useMemo(
    () =>
      CORE_FEATURED_VARIANT_IDS.map((id) => pricing.products[id]).filter((p) =>
        Boolean(p && p.active !== false)
      ),
    [pricing]
  );

  const marketStatusBadge = useMemo(() => {
    if (!resolvedCountry) {
      return {
        label: '249 Countries & Territories Supported · Zero Inventory Required',
        cls: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200',
      };
    }
    if (resolvedCountry.fulfillmentStatus === 'live_local') {
      return {
        label: pack.marketStatusLiveLocal,
        cls: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
      };
    }
    if (resolvedCountry.fulfillmentStatus === 'live_dhl') {
      return {
        label: pack.marketStatusLiveDhl,
        cls: 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200',
      };
    }
    return {
      label: pack.marketStatusPartnerInquiry,
      cls: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
    };
  }, [resolvedCountry, pack]);

  const whatsappHref = useMemo(() => {
    const targetName = resolvedCountry?.name || detectedCountry?.name || 'Worldwide';
    const text = encodeURIComponent(
      pack.whatsappPrefillTemplate.replace('{country}', targetName)
    );
    return `https://wa.me/8801326370218?text=${text}`;
  }, [resolvedCountry, detectedCountry, pack]);

  const toggleProductInterest = (id: string) => {
    setProductsOfInterest((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePhotoUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) {
      setStorefrontPhotoDataUrl('');
      setStorefrontPhotoName('');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Storefront photo must be JPG, PNG, or WebP.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFormError('Storefront photo must be under 3 MB.');
      return;
    }
    setFormError('');
    setStorefrontPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStorefrontPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitApplication = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFormError('');

    if (
      !contactName.trim() ||
      !businessName.trim() ||
      !selectedFormCountryIso.trim() ||
      !regionCity.trim() ||
      !businessAddress.trim() ||
      !email.trim() ||
      !phone.trim()
    ) {
      setFormError(pack.validationRequired);
      return;
    }
    if (!acceptedPolicy) {
      setFormError(pack.validationPolicyRequired);
      return;
    }

    setSubmitting(true);
    try {
      const formCountry = getCountryByIso2(selectedFormCountryIso);
      const res = await fetch('/api/retailer/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          contactName: contactName.trim(),
          businessName: businessName.trim(),
          countryIso2: selectedFormCountryIso.trim().toUpperCase(),
          countryName: formCountry?.name || selectedFormCountryIso,
          regionCity: regionCity.trim(),
          businessAddress: businessAddress.trim(),
          email: email.trim(),
          phone: phone.trim(),
          whatsapp: (whatsapp || phone).trim(),
          salesChannel,
          storeCount: Math.max(1, Number(storeCount) || 1),
          website: website.trim(),
          expectedMonthlyVolume: expectedMonthlyVolume.trim(),
          productsOfInterest,
          storefrontPhotoDataUrl: storefrontPhotoDataUrl || undefined,
          distributorInfo: distributorInfo.trim(),
          acceptedPolicy: true,
          preferredLanguage: activeLang,
          sourcePage: window.location.pathname,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data?.error || 'Could not submit application. Please check your details and try again.');
        return;
      }
      setSubmissionReceipt({
        referenceNumber: data?.application?.referenceNumber || data?.referenceNumber || 'RET-APP',
        status: data?.application?.status || 'pending_activation',
        businessName: businessName.trim(),
        email: email.trim(),
      });
    } catch {
      setFormError('Network error while submitting application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    referenceNumber: string;
    businessName: string;
    countryName: string;
    status: 'pending' | 'needs_info' | 'approved' | 'declined';
    statusLabel: string;
    adminNote?: string;
    updatedAt: string;
  } | null>(null);

  const handleLookupApplicationStatus = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setLookupError('');
    setLookupResult(null);
    if (!lookupRef.trim() && !lookupEmail.trim()) {
      setLookupError('Enter your Reference Number (e.g. RET-APP-21679) or registered email.');
      return;
    }
    setLookupLoading(true);
    try {
      const qs = new URLSearchParams();
      if (lookupRef.trim()) qs.set('reference', lookupRef.trim());
      if (lookupEmail.trim()) qs.set('email', lookupEmail.trim());
      const res = await fetch(`/api/retailer/applications/status?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.application) {
        setLookupError(data?.error || 'No application found with that reference or email.');
        return;
      }
      setLookupResult(data.application);
    } catch {
      setLookupError('Could not check application status right now. Please try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div
      dir={langMeta.dir}
      className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col"
    >
      {/* SECTION 1: Compact Header with Circular DSLink Logo, Country Switcher, Language Switcher, Install App & Retailer Login */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#04070c]/95 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-3 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <a
              href="/"
              onClick={(e) => navigateLink(e, '/')}
              aria-label="DSLink Retailer — Return to DEVSPARK LINK"
              className="flex items-center min-h-[44px] shrink-0 rounded focus-visible:outline-cyan-400"
            >
              <DSLinkLogo
                variant="compact"
                label="DSLink Retailer"
                theme="dark"
                size="sm"
              />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            {/* Independent Country Selector (Bangladesh / International + 249 Countries) */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setCountryMenuOpen((v) => !v)}
                aria-expanded={countryMenuOpen}
                aria-label="Select country or market"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400/60 text-xs font-semibold text-white cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="max-w-[116px] sm:max-w-[156px] truncate">
                  {resolvedCountry
                    ? resolvedCountry.iso2 === 'BD'
                      ? activeLang === 'bn'
                        ? 'বাংলাদেশ (BD)'
                        : 'Bangladesh (BD)'
                      : `${resolvedCountry.name} (${resolvedCountry.slug})`
                    : isBangladeshView
                    ? activeLang === 'bn'
                      ? 'বাংলাদেশ (BD)'
                      : 'Bangladesh (BD)'
                    : activeLang === 'bn'
                    ? 'আন্তর্জাতিক (Global)'
                    : 'International'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {countryMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-xl border border-slate-700 bg-[#0b0f17] shadow-2xl p-3 z-50">
                  <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                    <a
                      href={buildCountryRetailerPath('BD', activeLang === 'en' ? 'en' : 'bn')}
                      onClick={(e) => {
                        saveRetailerPreferences({
                          regionMode: 'bangladesh',
                          countrySlug: 'BD',
                          lang: activeLang === 'en' ? 'en' : 'bn',
                        });
                        navigateLink(
                          e,
                          buildCountryRetailerPath('BD', activeLang === 'en' ? 'en' : 'bn')
                        );
                      }}
                      className={`min-h-[40px] flex items-center justify-center rounded-lg px-2 text-xs font-bold border transition-colors ${
                        isBangladeshView
                          ? 'bg-cyan-400 text-[#04131a] border-cyan-300'
                          : 'bg-[#04070c] text-slate-200 border-slate-700 hover:border-cyan-400/50'
                      }`}
                    >
                      {activeLang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'}
                    </a>
                    <a
                      href={`/retailer?region=international&lang=${activeLang === 'bn' ? 'bn' : 'en'}`}
                      onClick={(e) => {
                        saveRetailerPreferences({
                          regionMode: 'international',
                          countrySlug: 'INTL',
                          lang: activeLang === 'bn' ? 'bn' : 'en',
                        });
                        setSavedPrefs((prev) => ({
                          ...prev,
                          regionMode: 'international',
                          countrySlug: 'INTL',
                        }));
                        navigateLink(
                          e,
                          `/retailer?region=international&lang=${activeLang === 'bn' ? 'bn' : 'en'}`
                        );
                      }}
                      className={`min-h-[40px] flex items-center justify-center rounded-lg px-2 text-xs font-bold border transition-colors ${
                        !isBangladeshView
                          ? 'bg-cyan-400 text-[#04131a] border-cyan-300'
                          : 'bg-[#04070c] text-slate-200 border-slate-700 hover:border-cyan-400/50'
                      }`}
                    >
                      {activeLang === 'bn' ? 'আন্তর্জাতিক' : 'International'}
                    </a>
                  </div>

                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      placeholder="Search any of 249 countries..."
                      className="w-full rounded-lg border border-slate-700 bg-[#04070c] pl-8 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {filteredDropdownCountries.map((c) => {
                      const targetLang = c.supportedLangs.includes(activeLang)
                        ? activeLang
                        : c.defaultLang;
                      const targetPath = buildCountryRetailerPath(c.slug, targetLang);
                      const isCurrent = resolvedCountry?.iso2 === c.iso2;
                      return (
                        <a
                          key={c.iso2}
                          href={targetPath}
                          onClick={(e) => {
                            saveRetailerPreferences({
                              regionMode: c.iso2 === 'BD' ? 'bangladesh' : 'international',
                              countrySlug: c.slug,
                              lang: targetLang,
                            });
                            navigateLink(e, targetPath);
                          }}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                            isCurrent
                              ? 'bg-cyan-500/15 text-cyan-200 font-semibold'
                              : 'text-slate-200 hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0 ml-2">
                            /{c.slug}/
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Independent Language Selector (always reachable on Bangladesh & International views) */}
            <nav
              aria-label={pack.navLanguageLabel}
              className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-[#0b0f17] p-1"
            >
              {(resolvedCountry && resolvedCountry.supportedLangs.length > 1
                ? resolvedCountry.supportedLangs
                : ['bn', 'en']
              ).map((code) => {
                const meta = getRetailerLanguageMeta(code);
                const active = code === activeLang;
                const href = resolvedCountry
                  ? buildCountryRetailerPath(resolvedCountry.slug, code)
                  : `/retailer?region=${isBangladeshView ? 'bangladesh' : 'international'}&lang=${code}`;
                return (
                  <a
                    key={code}
                    href={href}
                    hrefLang={meta.hreflang}
                    onClick={(e) => {
                      saveRetailerPreferences({ lang: code });
                      if (!resolvedCountry) {
                        e.preventDefault();
                        setWorldwideLang(code);
                        if (typeof window !== 'undefined') {
                          window.history.replaceState({}, '', href);
                        }
                        return;
                      }
                      navigateLink(e, href);
                    }}
                    className={`min-h-[36px] inline-flex items-center px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {meta.nativeLabel}
                  </a>
                );
              })}
            </nav>

            {/* Install DSLink Retailer App (PWA) */}
            <PWAInstallButton
              variant="inline"
              appName="DSLink Retailer"
              langOverride={activeLang}
              alwaysShow
              className="hidden sm:inline-flex"
            />

            {/* Retailer Login CTA */}
            <a
              href="/retailer/portal"
              onClick={(e) => navigateLink(e, '/retailer/portal')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>{hero.secondaryCta}</span>
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-14">
        {/* SECTION 2: Full-Frame Uncropped Retailer Hero Banner */}
        <FullFrameArtworkHero
          testId="retailer-hero-section"
          imgSrc={RETAILER_HERO_COVER_PNG}
          webpSrcSet={`${RETAILER_HERO_COVER_WEBP_800} 800w, ${RETAILER_HERO_COVER_WEBP_1400} 1400w`}
          sizes="(max-width: 1240px) 100vw, 1240px"
          alt={
            activeLang === 'bn'
              ? 'DSLink Starlink রিটেইলার ও রিসেলার পার্টনার কভার — DEV SPARK SOFT LIMITED'
              : 'DSLink Starlink Retailer and Reseller Partner Program by DEV SPARK SOFT LIMITED'
          }
          width={1672}
          height={941}
          layoutMode="integrated-dock"
          eyebrow={
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#04070c] p-1 text-xs font-sans normal-case tracking-normal">
              <a
                href={buildCountryRetailerPath('BD', activeLang === 'en' ? 'en' : 'bn')}
                onClick={(e) => {
                  saveRetailerPreferences({
                    regionMode: 'bangladesh',
                    countrySlug: 'BD',
                    lang: activeLang === 'en' ? 'en' : 'bn',
                  });
                  navigateLink(
                    e,
                    buildCountryRetailerPath('BD', activeLang === 'en' ? 'en' : 'bn')
                  );
                }}
                className={`min-h-[36px] inline-flex items-center px-3 rounded-md font-semibold transition-colors ${
                  isBangladeshView
                    ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {activeLang === 'bn' ? 'বাংলাদেশ মার্কেট' : 'Bangladesh'}
              </a>
              <a
                href={`/retailer?region=international&lang=${activeLang === 'bn' ? 'bn' : 'en'}`}
                onClick={(e) => {
                  saveRetailerPreferences({
                    regionMode: 'international',
                    countrySlug: 'INTL',
                    lang: activeLang === 'bn' ? 'bn' : 'en',
                  });
                  setSavedPrefs((prev) => ({
                    ...prev,
                    regionMode: 'international',
                    countrySlug: 'INTL',
                  }));
                  navigateLink(
                    e,
                    `/retailer?region=international&lang=${activeLang === 'bn' ? 'bn' : 'en'}`
                  );
                }}
                className={`min-h-[36px] inline-flex items-center px-3 rounded-md font-semibold transition-colors ${
                  !isBangladeshView
                    ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {activeLang === 'bn' ? 'আন্তর্জাতিক (২৪৯ দেশ)' : 'International (249 Countries)'}
              </a>
            </div>
          }
          heading={hero.title}
          description={hero.subtitle}
          actions={
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              <a
                href="#retailer-apply-form"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-sm font-bold transition-colors text-center whitespace-nowrap"
              >
                <span>{hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
              <a
                href="/retailer/portal"
                onClick={(e) => navigateLink(e, '/retailer/portal')}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-600 bg-[#04070c] hover:border-cyan-400/70 hover:text-cyan-200 text-white text-sm font-semibold transition-colors text-center whitespace-nowrap"
              >
                <Lock className="w-4 h-4 shrink-0 text-cyan-300" />
                <span>{hero.secondaryCta}</span>
              </a>
              <div className="sm:hidden">
                <PWAInstallButton
                  variant="inline"
                  appName="DSLink Retailer"
                  langOverride={activeLang}
                  alwaysShow
                  className="w-full"
                />
              </div>
            </div>
          }
          footerContent={
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs leading-relaxed">
                {isBangladeshView ? (
                  <>
                    <div className="rounded-xl border border-slate-800 bg-[#04070c]/80 p-3 space-y-2">
                      <div className="text-slate-400 font-semibold">
                        {activeLang === 'bn' ? 'ডেলিভারি ও পেমেন্ট' : 'Bangladesh Delivery & COD'}
                      </div>
                      <div className="text-slate-100">
                        {activeLang === 'bn'
                          ? 'Steadfast কুরিয়ারে ফ্রি ডেলিভারি। যোগ্য পারচেজ কিটে COD ও বাংলা QR প্রিপেইড সুবিধা।'
                          : 'Free Steadfast courier delivery across Bangladesh. Eligible purchase-kit COD and Bangla QR prepaid.'}
                      </div>
                      <BrandLogoStrip
                        brands={['steadfast']}
                        genericMethods={[
                          { id: 'cod', label: 'COD' },
                          { id: 'bangla-qr', label: 'Bangla QR' },
                        ]}
                        size="xs"
                        surface="dark"
                        showLabels
                        ariaLabel="Bangladesh Delivery and Payment Options"
                      />
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#04070c]/80 p-3 space-y-2">
                      <div className="text-slate-400 font-semibold">
                        {activeLang === 'bn' ? 'কমিশন ও পেআউট' : 'Commission & Payouts'}
                      </div>
                      <div className="text-slate-100">
                        {activeLang === 'bn'
                          ? '১০%–১৫% রিটেইলার কমিশন + নিজস্ব মার্জিন। bKash, Nagad ও ব্যাংক ট্রান্সফার পেআউট।'
                          : '10%–15% retailer commission plus your selling margin. Payout via bKash, Nagad, or Bank Transfer.'}
                      </div>
                      <BrandLogoStrip
                        brands={['bkash', 'nagad']}
                        genericMethods={[{ id: 'bank-transfer', label: 'Bank Transfer' }]}
                        size="xs"
                        surface="dark"
                        showLabels
                        ariaLabel="Bangladesh Retailer Payout Methods"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl border border-slate-800 bg-[#04070c]/80 p-3 space-y-2">
                      <div className="text-slate-400 font-semibold">
                        {activeLang === 'bn' ? 'আন্তর্জাতিক শিপিং' : 'Worldwide Delivery'}
                      </div>
                      <div className="text-slate-100">
                        {resolvedCountry
                          ? `${resolvedCountry.shippingPolicy} · ${resolvedCountry.taxNote}`
                          : activeLang === 'bn'
                          ? 'DHL Express ও FedEx-এর মাধ্যমে ২৪৯ দেশে প্রিপেইড শিপিং (আন্তর্জাতিক কার্ড / ওয়্যার)।'
                          : 'Prepaid worldwide delivery via DHL Express & FedEx to 249 countries (International Card / Wire).'}
                      </div>
                      <BrandLogoStrip
                        brands={['dhl', 'fedex', 'visa', 'mastercard']}
                        size="xs"
                        surface="dark"
                        ariaLabel="International Delivery and Card Partners"
                      />
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#04070c]/80 p-3 space-y-2">
                      <div className="text-slate-400 font-semibold">
                        {activeLang === 'bn' ? 'গ্লোবাল পেআউট ও মুদ্রা' : 'Currency & Payouts'}
                      </div>
                      <div className="text-slate-100">
                        {resolvedCountry
                          ? `${resolvedCountry.currency} · ${resolvedCountry.payoutMethods.join(' · ')}`
                          : activeLang === 'bn'
                          ? 'USD / স্থানীয় মুদ্রা সাপোর্ট · ব্যাংক ওয়্যার ও আন্তর্জাতিক পেআউট চ্যানেল।'
                          : 'USD & local settlement options · International Wire & Wise payout channels.'}
                      </div>
                      <BrandLogoStrip
                        brands={['wise']}
                        genericMethods={[{ id: 'bank-transfer', label: 'SWIFT / Bank Wire' }]}
                        size="xs"
                        surface="dark"
                        showLabels
                        ariaLabel="International Payout Methods"
                      />
                    </div>
                  </>
                )}
            </div>
          }
        />

        {/* SECTION 3: How DSLink Dropshipping Works */}
        <section className="space-y-6">
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {pack.howItWorksTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {pack.howItWorksSteps.map((step, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2"
              >
                <div className="text-sm font-bold text-cyan-300">{step.title}</div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 4: Eligible Products & Package Options (Real Catalog Photos + Option A / Option B) */}
        <section className="space-y-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {pack.eligibleProductsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {pack.eligibleProductsSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-cyan-500/35 bg-[#0b1220] p-5 space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300">
                <Package className="w-4 h-4" />
                <span>Option A</span>
              </div>
              <h3 className="text-base font-bold text-white">{pack.orderModeATitle}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pack.orderModeADesc}
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-5 space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-300">
                <Package className="w-4 h-4" />
                <span>Option B</span>
              </div>
              <h3 className="text-base font-bold text-white">{pack.orderModeBTitle}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pack.orderModeBDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {featuredProducts.map((product) => (
              <article
                key={product.id}
                className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden flex flex-col"
              >
                <div className="p-2.5 pb-0">
                  <ProductImageFrame
                    productId={product.id}
                    productName={product.name}
                    sku={product.sku}
                    awaitingApprovedPhoto={product.awaitingApprovedPhoto}
                    lang={activeLang}
                    variantImage={product.image}
                    alt={product.imageAlt || product.name}
                    aspectClass="aspect-square"
                    paddingClass="p-1.5"
                  />
                </div>
                <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                    {product.sku || product.variantLabel}
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
                    {product.name}
                  </h3>
                  <div className="mt-auto pt-2 flex items-baseline justify-between">
                    <span className="text-base font-mono font-bold text-cyan-300">
                      {formatBdt(product.price)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {product.category === 'rental' ? 'Rental' : 'List Price'}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 5: Transparent Commission Examples & Payout Methods */}
        <section className="space-y-6">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-cyan-300" />
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {pack.commissionSectionTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 space-y-3">
              <h3 className="text-base font-bold text-white">{pack.commissionPurchaseTitle}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pack.commissionPurchaseDesc}
              </p>
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 p-3.5 text-xs sm:text-sm font-mono text-cyan-200">
                {pack.commissionPurchaseExample}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-6 space-y-3">
              <h3 className="text-base font-bold text-white">{pack.commissionRentalTitle}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pack.commissionRentalDesc}
              </p>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-3.5 text-xs sm:text-sm font-mono text-emerald-200">
                {pack.commissionRentalExample}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm font-semibold text-white">{pack.payoutMethodsTitle}</div>
            <BrandLogoStrip
              brands={isBangladeshView ? ['bkash', 'nagad'] : ['wise']}
              genericMethods={[
                {
                  id: 'bank-transfer',
                  label: isBangladeshView
                    ? 'Bank Transfer (NPSB / EFT)'
                    : 'Bank Transfer (SWIFT / Wire)',
                },
              ]}
              size="sm"
              surface="dark"
              showLabels
              ariaLabel="Retailer Payout Methods"
            />
          </div>
        </section>

        {/* SECTION 6: Policy & FAQ */}
        <section id="policy" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0b0f17] p-6 space-y-4">
            <div className="flex items-center gap-2 text-cyan-300">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="text-lg font-bold text-white">{pack.policySectionTitle}</h2>
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
              {pack.policyBullets.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-cyan-300" />
              <h2 className="text-lg font-bold text-white">{pack.faqTitle}</h2>
            </div>
            <div className="space-y-2.5">
              {pack.faqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 text-sm font-semibold text-white hover:text-cyan-200 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-cyan-300 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/70 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 7: Full Free-Verification Retailer Application Form */}
        <section
          id="retailer-apply-form"
          className="scroll-mt-24 rounded-2xl border border-cyan-500/30 bg-[#0b0f17] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>৳0 Application · Free Account Verification</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">{pack.formTitle}</h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">{pack.formSubtitle}</p>
            </div>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/20"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp +880 1326-370218</span>
            </a>
          </div>

          {submissionReceipt ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-6 space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-300">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <h3 className="text-lg font-bold text-white">{pack.receiptTitle}</h3>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{pack.receiptBody}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                <div className="rounded-lg border border-emerald-500/30 bg-[#04070c] p-3">
                  <div className="text-slate-400">{pack.receiptReferenceLabel}</div>
                  <div className="text-cyan-300 font-bold text-sm mt-1">
                    {submissionReceipt.referenceNumber}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-[#04070c] p-3">
                  <div className="text-slate-400">Account Status</div>
                  <div className="text-amber-300 font-bold text-sm mt-1">
                    Pending Review ({pack.receiptStatusPending})
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-[#04070c] p-3">
                  <div className="text-slate-400">Confirmation Email</div>
                  <div className="text-white font-bold text-sm mt-1 truncate">
                    {submissionReceipt.email}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-slate-300">
                  Your portal remains locked until DSLink verifies your business and sends your
                  single-use &ldquo;Set your DevSpark Link password&rdquo; link.
                </p>
                <a
                  href={`https://wa.me/8801326370218?text=${encodeURIComponent(
                    `Hello DSLink Retailer Desk, I submitted retailer application ${submissionReceipt.referenceNumber} (${submissionReceipt.businessName}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Support (+880 1326-370218)</span>
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitApplication} className="space-y-5">
              {formError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs sm:text-sm text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldContactName} *</span>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldBusinessName} *</span>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Printed on customer parcel labels"
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldCountry} *</span>
                  <select
                    value={selectedFormCountryIso}
                    onChange={(e) => setSelectedFormCountryIso(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {ISO_COUNTRIES.map((c) => (
                      <option key={c.iso2} value={c.iso2}>
                        {c.name} ({c.iso2})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldRegion} *</span>
                  <input
                    type="text"
                    required
                    value={regionCity}
                    onChange={(e) => setRegionCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldEmail} *</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldPhone} *</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldWhatsapp}</span>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="Same as phone if blank"
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldSalesChannel} *</span>
                  <select
                    value={salesChannel}
                    onChange={(e) => setSalesChannel(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="retail_shop">Physical Electronics / Telecom Shop</option>
                    <option value="online_store">E-Commerce / Website Store</option>
                    <option value="social_commerce">Facebook / Social Commerce Page</option>
                    <option value="isp_telecom">Local ISP / IT Integrator</option>
                    <option value="distributor">Regional / Wholesale Distributor</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldStoreCount}</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={storeCount}
                    onChange={(e) => setStoreCount(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-200">{pack.fieldBusinessAddress} *</span>
                  <input
                    type="text"
                    required
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldWebsite}</span>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-slate-200">{pack.fieldExpectedVolume}</span>
                  <select
                    value={expectedMonthlyVolume}
                    onChange={(e) => setExpectedMonthlyVolume(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="1-5 kits / month">1–5 kits / month</option>
                    <option value="5-15 kits / month">5–15 kits / month</option>
                    <option value="15-50 kits / month">15–50 kits / month</option>
                    <option value="50+ kits / month">50+ kits / month (Bulk / Distributor)</option>
                  </select>
                </label>

                <div className="space-y-1.5 text-xs sm:col-span-2">
                  <span className="font-semibold text-slate-200 block">
                    {pack.fieldStorefrontPhoto} (Private — Admin Verification Only)
                  </span>
                  <label className="flex items-center gap-3 rounded-lg border border-dashed border-slate-700 bg-[#04070c] px-4 py-2.5 cursor-pointer hover:border-cyan-400/60">
                    <Upload className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span className="text-slate-300 truncate">
                      {storefrontPhotoName || 'Upload JPG / PNG / WebP storefront photo (optional, max 3 MB)'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Products of Interest */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-200">
                  {pack.fieldProductsInterest}
                </div>
                <div className="flex flex-wrap gap-2">
                  {featuredProducts.map((p) => {
                    const checked = productsOfInterest.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProductInterest(p.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-700 bg-[#04070c] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {p.shortName || p.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-slate-200">{pack.fieldDistributorInfo}</span>
                <textarea
                  rows={3}
                  value={distributorInfo}
                  onChange={(e) => setDistributorInfo(e.target.value)}
                  placeholder="Optional: Tell us about your business, retail stores, or regional distribution network."
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </label>

              <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedPolicy}
                  onChange={(e) => setAcceptedPolicy(e.target.checked)}
                  className="mt-1 rounded border-slate-600 bg-[#04070c] text-cyan-400 focus:ring-cyan-400"
                />
                <span>{pack.fieldAcceptPolicy}</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] text-sm font-bold cursor-pointer transition-colors"
              >
                <span>{submitting ? pack.submittingLabel : pack.submitButton}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Application Status Lookup Card (Pending Review / Needs Info / Approved / Declined) */}
          <div className="pt-6 border-t border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  Track Your Application Status
                </h3>
                <p className="text-xs text-slate-400">
                  Already applied? Enter your Reference Number (e.g. RET-APP-21679) or email to view your status (Pending Review, Needs Information, Approved, or Declined).
                </p>
              </div>
              <a
                href="/retailer/portal"
                onClick={(e) => navigateLink(e, '/retailer/portal')}
                className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
              >
                Approved Retailer Login →
              </a>
            </div>

            <form
              onSubmit={handleLookupApplicationStatus}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Reference Number</span>
                <input
                  type="text"
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  placeholder="RET-APP-21679"
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-xs sm:text-sm text-white font-mono placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-medium">Or Registered Email</span>
                <input
                  type="email"
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  placeholder="partner@shop.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#04070c] px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={lookupLoading}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              >
                {lookupLoading ? 'Checking…' : 'Check Application Status'}
              </button>
            </form>

            {lookupError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                {lookupError}
              </div>
            )}

            {lookupResult && (
              <div className="rounded-xl border border-slate-700 bg-[#04070c] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-400 font-mono">Reference</div>
                  <div className="text-cyan-300 font-mono font-bold mt-0.5">
                    {lookupResult.referenceNumber}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 font-mono">Business</div>
                  <div className="text-white font-semibold mt-0.5">
                    {lookupResult.businessName} ({lookupResult.countryName})
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 font-mono">Status</div>
                  <div
                    className={`font-bold mt-0.5 ${
                      lookupResult.status === 'approved'
                        ? 'text-emerald-300'
                        : lookupResult.status === 'declined'
                        ? 'text-rose-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {lookupResult.statusLabel}
                  </div>
                </div>
                <div className="flex items-center sm:justify-end">
                  <a
                    href={`https://wa.me/8801326370218?text=${encodeURIComponent(
                      `Hello DSLink Retailer Desk, checking status for ${lookupResult.referenceNumber} (${lookupResult.businessName}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Support</span>
                  </a>
                </div>
                {lookupResult.adminNote && (
                  <div className="sm:col-span-4 pt-2 border-t border-slate-800 text-amber-200">
                    <strong>DSLink Verification Note:</strong> {lookupResult.adminNote}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Crawlable 249-Country Directory */}
        <section className="space-y-5 border-t border-slate-800/80 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">
                {pack.navWorldwideDirectory} (ISO 3166-1)
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Every country &amp; territory has a dedicated crawlable DSLink retailer page with
                local fulfillment, currency, and language links.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="Filter 249 countries..."
                className="w-full rounded-lg border border-slate-700 bg-[#0b0f17] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-6">
            {groupedDirectory.map((group) => (
              <div key={group.region} className="space-y-2.5">
                <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                  {group.region} ({group.countries.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {group.countries.map((c) => {
                    const href = buildCountryRetailerPath(c.slug, c.defaultLang);
                    const isCurrent = resolvedCountry?.iso2 === c.iso2;
                    return (
                      <a
                        key={c.iso2}
                        href={href}
                        onClick={(e) => navigateLink(e, href)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                          isCurrent
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 font-semibold'
                            : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:border-cyan-400/50 hover:text-white'
                        }`}
                      >
                        <span>{c.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">/{c.slug}/</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default RetailerPublicPage;
