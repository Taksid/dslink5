import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Database,
  FileCheck,
  Lock,
  MapPin,
  QrCode,
  RotateCcw,
  Scale,
  ShieldAlert,
  Truck,
  XCircle,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import {
  LegalPolicySearchBar,
  highlightPolicyText,
} from '../components/LegalPolicySearchBar';
import { LegalIconKey } from '../data/legalPolicies';
import {
  LEGAL_DIRECTORY_CATEGORIES,
  LegalDirectoryCategory,
  LegalDirectoryItem,
  TOTAL_LEGAL_DIRECTORY_ITEMS,
  matchesLegalDirectoryItem,
} from '../data/legalDirectory';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';

interface LegalCenterPageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

export function renderLegalPolicyIcon(icon: LegalIconKey, className = 'w-5 h-5') {
  switch (icon) {
    case 'file-check':
      return <FileCheck className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'qr-code':
      return <QrCode className={className} />;
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'map-pin':
      return <MapPin className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'shield-alert':
      return <ShieldAlert className={className} />;
    case 'rotate-ccw':
      return <RotateCcw className={className} />;
    case 'x-circle':
      return <XCircle className={className} />;
    case 'lock':
      return <Lock className={className} />;
    case 'scale':
    default:
      return <Scale className={className} />;
  }
}

export const LegalCenterPage: React.FC<LegalCenterPageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t3 } = useGeoLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const hrefForItem = (item: LegalDirectoryItem) =>
    item.localizeHref ? buildLocalePath(item.href, language) : item.href;

  const navigateTo = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (path.includes('#')) {
      // Allow browser hash navigation cleanly when targeting in-page sections like /retailer#policy
      return;
    }
    e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else if (path === '/' && onBackToMainSite) {
      onBackToMainSite();
    } else {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const getCategoryTitle = (cat: LegalDirectoryCategory) =>
    language === 'my' ? cat.titleMy : language === 'bn' ? cat.titleBn : cat.titleEn;

  const getCategoryDesc = (cat: LegalDirectoryCategory) =>
    language === 'my'
      ? cat.descriptionMy
      : language === 'bn'
      ? cat.descriptionBn
      : cat.descriptionEn;

  const getItemTitle = (item: LegalDirectoryItem) =>
    language === 'my' ? item.titleMy : language === 'bn' ? item.titleBn : item.titleEn;

  const getItemSummary = (item: LegalDirectoryItem) =>
    language === 'my' ? item.summaryMy : language === 'bn' ? item.summaryBn : item.summaryEn;

  const filteredCategories = useMemo(() => {
    return LEGAL_DIRECTORY_CATEGORIES.map((category) => ({
      category,
      items: category.items.filter((item) =>
        matchesLegalDirectoryItem(item, category, searchQuery)
      ),
    })).filter((entry) => entry.items.length > 0);
  }, [searchQuery]);

  const totalMatches = useMemo(
    () => filteredCategories.reduce((sum, entry) => sum + entry.items.length, 0),
    [filteredCategories]
  );

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8 min-w-0"
      >
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-slate-400">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a
                href={buildLocalePath('/', language)}
                onClick={(e) => navigateTo(e, buildLocalePath('/', language))}
                className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 rounded"
              >
                {t3('হোম', 'ပင်မ', 'Home')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-600">
              /
            </li>
            <li aria-current="page" className="text-white font-medium">
              {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
            </li>
          </ol>
        </nav>

        {/* Masthead & Quick Topic Options */}
        <section className="space-y-4 border-b border-slate-800 pb-6">
          <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
            {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Policies & Legal')}
          </h1>

          {/* 6 Quick-Access Policy Option Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Shipping', href: '/Legal/shipping-policy', icon: Truck },
              { label: 'Returns', href: '/Legal/return-policy', icon: RotateCcw },
              { label: 'Refunds', href: '/Legal/return-policy', icon: CreditCard },
              { label: 'Cancellation', href: '/Legal/cancellation-policy', icon: XCircle },
              { label: 'Warranty', href: '/warranty', icon: FileCheck },
              { label: 'Rental Terms', href: '/Legal/rental-policy', icon: MapPin },
            ].map((item) => {
              const Icon = item.icon;
              const target = buildLocalePath(item.href, language);
              return (
                <a
                  key={item.label}
                  href={target}
                  onClick={(e) => navigateTo(e, target)}
                  className="min-h-[60px] rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 hover:bg-slate-900/60 p-3 flex items-center gap-2.5 transition-colors"
                >
                  <Icon className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold text-white truncate">{item.label}</span>
                </a>
              );
            })}
          </div>

          <LegalPolicySearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            totalCount={TOTAL_LEGAL_DIRECTORY_ITEMS}
            resultCount={totalMatches}
            controlsId="legal-policy-directory"
            inputRef={searchInputRef}
          />
        </section>

        {/* Categorized Legal Directory */}
        <section id="legal-policy-directory" aria-label="Legal & Policies directory">
          {filteredCategories.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                {t3(
                  `“${searchQuery.trim()}” অনুসন্ধানের সাথে মিলে যাওয়া কোনো নীতিমালা পাওয়া যায়নি।`,
                  `“${searchQuery.trim()}” နှင့် ကိုက်ညီသော မူဝါဒ မတွေ့ပါ။`,
                  `No policies matched “${searchQuery.trim()}”.`
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg bg-cyan-400 text-[#04131a] text-xs sm:text-sm font-semibold hover:bg-cyan-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
              >
                {t3('সব নীতিমালা দেখুন', 'မူဝါဒအားလုံး ကြည့်ရန်', 'Show All Policies')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredCategories.map(({ category, items }) => (
                <section
                  key={category.id}
                  id={category.id}
                  aria-labelledby={`legal-cat-${category.id}`}
                  className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 flex flex-col justify-between space-y-4 min-w-0"
                >
                  <div className="space-y-4">
                    <header className="space-y-1 pb-3 border-b border-slate-800">
                      <h2
                        id={`legal-cat-${category.id}`}
                        className="text-base sm:text-lg font-semibold text-white tracking-tight"
                      >
                        {highlightPolicyText(getCategoryTitle(category), searchQuery)}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                        {getCategoryDesc(category)}
                      </p>
                    </header>

                    <ul className="divide-y divide-slate-800/80">
                      {items.map((item) => {
                        const targetHref = hrefForItem(item);
                        return (
                          <li key={item.id}>
                            <a
                              href={targetHref}
                              onClick={(e) => navigateTo(e, targetHref)}
                              className="group flex items-start justify-between gap-3 py-3 min-h-[44px] text-left transition-colors rounded focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-medium text-slate-100 group-hover:text-cyan-300 transition-colors break-words">
                                  {highlightPolicyText(getItemTitle(item), searchQuery)}
                                </div>
                                <p className="text-xs text-slate-400 leading-relaxed break-words">
                                  {highlightPolicyText(getItemSummary(item), searchQuery)}
                                </p>
                              </div>
                              <ArrowRight
                                className="w-4 h-4 text-slate-500 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {category.id === 'privacy-company' && (
                    <div className="pt-3 border-t border-slate-800 text-xs text-slate-400 font-mono leading-relaxed break-words space-y-1">
                      <div>
                        Parent: <span className="text-slate-200 font-semibold">DEV SPARK SOFT LIMITED</span> ·
                        International Entity: <span className="text-slate-200 font-semibold">DS Softbank Corp.</span>
                      </div>
                      <div>
                        BD Sub-Brand: <span className="text-cyan-300 font-semibold">DSLink</span> ·
                        Tech Brand: <span className="text-slate-200 font-semibold">DevSpark Soft</span> ·
                        Trade License: <span className="text-slate-200">DNCC/037306</span> ·
                        USA: <span className="text-slate-200">Alaska Entity #10237739</span>
                      </div>
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </section>

        {/* Independent Store Policy Disclosure */}
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-white">
              {t3(
                'স্বতন্ত্র স্টোর নীতিমালা ঘোষণা',
                'သီးခြား စတိုးမူဝါဒ အသိပေးချက်',
                'Independent Store Policy Disclosure'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              {t3(
                'এই পেজের সকল নীতিমালা DEV SPARK SOFT LIMITED (DEVSPARK LINK)-এর নিজস্ব বাণিজ্যিক ও সার্ভিস শর্তাবলি। এগুলো স্পেসএক্স বা স্টারলিংকের অফিসিয়াল কর্পোরেট রুলবুক হিসেবে উপস্থাপিত নয়।',
                'ဤမူဝါဒများသည် DEV SPARK SOFT LIMITED (DEVSPARK LINK) ၏ ကိုယ်ပိုင်စီးပွားရေးနှင့် ဝန်ဆောင်မှု စည်းကမ်းများသာ ဖြစ်ပြီး SpaceX သို့မဟုတ် Starlink ၏ တရားဝင်မူဝါဒအဖြစ် ဖော်ပြခြင်းမဟုတ်ပါ။',
                'All policies published here govern orders and services provided by DEV SPARK SOFT LIMITED (DEVSPARK LINK). They are DSLink store policies and are not presented as official SpaceX or Starlink corporate rules.'
              )}
            </p>
          </div>
          <a
            href={buildLocalePath('/kits', language)}
            onClick={(e) => navigateTo(e, buildLocalePath('/kits', language))}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-400 text-[#04131a] hover:bg-cyan-300 text-xs sm:text-sm font-bold transition-colors shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
          >
            <span>{t3('স্টারলিংক কিট দেখুন', 'Starlink စက်များကြည့်ရန်', 'View Starlink Kits')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default LegalCenterPage;
