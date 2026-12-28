import React, { useEffect } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import {
  LEGAL_POLICY_MAP,
  LegalPolicyDocument,
  resolveLegalPolicyBySlug,
} from '../data/legalPolicies';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';
import { findLegalCategoryBySlug } from '../data/legalDirectory';
import { renderLegalPolicyIcon } from './LegalCenter';

interface LegalPolicyDetailPageProps {
  slug: string;
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

export const LegalPolicyDetailPage: React.FC<LegalPolicyDetailPageProps> = ({
  slug,
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t3 } = useGeoLanguage();
  const policy = resolveLegalPolicyBySlug(slug);
  const parentCategory = policy ? findLegalCategoryBySlug(policy.slug) : null;
  const legalHubHref = buildLocalePath('/Legal', language);
  const homeHref = buildLocalePath('/', language);
  const categoryTitle = parentCategory
    ? language === 'my'
      ? parentCategory.titleMy
      : language === 'bn'
      ? parentCategory.titleBn
      : parentCategory.titleEn
    : null;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  const navigateTo = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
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

  const getTitle = (p: LegalPolicyDocument) =>
    language === 'my' ? p.titleMy : language === 'bn' ? p.titleBn : p.titleEn;
  const getShortDesc = (p: LegalPolicyDocument) =>
    language === 'my' ? p.shortDescMy : language === 'bn' ? p.shortDescBn : p.shortDescEn;
  const getIntro = (p: LegalPolicyDocument) =>
    language === 'my' ? p.introMy : language === 'bn' ? p.introBn : p.introEn;
  const getEffectiveDate = (p: LegalPolicyDocument) =>
    language === 'my'
      ? p.effectiveDateMy
      : language === 'bn'
      ? p.effectiveDateBn
      : p.effectiveDateEn;
  const getLastUpdated = (p: LegalPolicyDocument) =>
    language === 'my'
      ? p.lastUpdatedMy
      : language === 'bn'
      ? p.lastUpdatedBn
      : p.lastUpdatedEn;
  const getConditions = (p: LegalPolicyDocument) =>
    language === 'my'
      ? p.conditionsMy
      : language === 'bn'
      ? p.conditionsBn
      : p.conditionsEn;

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel={t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-10 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-12 min-w-0"
      >
        {!policy ? (
          <div className="rounded-xl border border-slate-700 bg-[#0b0f17] p-8 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-amber-300 mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-white">
              {t3('নীতিমালা পাওয়া যায়নি', 'မူဝါဒ မတွေ့ပါ', 'Policy Not Found')}
            </h1>
            <p className="text-sm text-slate-300">
              {t3(
                'অনুরোধকৃত লিগ্যাল ডকুমেন্টটি পাওয়া যায়নি। অনুগ্রহ করে লিগ্যাল সেন্টার থেকে নির্বাচন করুন।',
                'တောင်းဆိုထားသော စာမျက်နှာ မတွေ့ပါ။ Legal Center မှ ရွေးချယ်ဖတ်ရှုပါ။',
                'The requested legal document could not be found. Please browse the Legal Policy Center.'
              )}
            </p>
            <a
              href={legalHubHref}
              onClick={(e) => navigateTo(e, legalHubHref)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-400 text-[#04131a] text-xs sm:text-sm font-bold hover:bg-cyan-300 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t3('আইনগত তথ্য ও নীতিমালায় ফিরুন', 'ဥပဒေနှင့် မူဝါဒများသို့ ပြန်သွားရန်', 'Back to Legal & Policies')}</span>
            </a>
          </div>
        ) : (
          <article className="space-y-8">
            {/* Breadcrumb & Back to Legal & Policies */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <ol className="flex flex-wrap items-center gap-2 text-slate-300">
                <li>
                  <a
                    href={homeHref}
                    onClick={(e) => navigateTo(e, homeHref)}
                    className="hover:text-cyan-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 rounded"
                  >
                    {t3('হোম', 'ပင်မ', 'Home')}
                  </a>
                </li>
                <li aria-hidden="true" className="text-slate-500">/</li>
                <li>
                  <a
                    href={legalHubHref}
                    onClick={(e) => navigateTo(e, legalHubHref)}
                    className="hover:text-cyan-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 rounded"
                  >
                    {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
                  </a>
                </li>
                {categoryTitle && parentCategory && (
                  <>
                    <li aria-hidden="true" className="text-slate-500">/</li>
                    <li>
                      <a
                        href={`${legalHubHref}#${parentCategory.id}`}
                        className="hover:text-cyan-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 rounded"
                      >
                        {categoryTitle}
                      </a>
                    </li>
                  </>
                )}
                <li aria-hidden="true" className="text-slate-500">/</li>
                <li aria-current="page" className="text-white font-semibold break-words">
                  {getTitle(policy)}
                </li>
              </ol>

              <a
                href={legalHubHref}
                onClick={(e) => navigateTo(e, legalHubHref)}
                className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2 rounded"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t3('আইনগত তথ্য ও নীতিমালায় ফিরুন', 'ဥပဒေနှင့် မူဝါဒများသို့ ပြန်သွားရန်', 'Back to Legal & Policies')}</span>
              </a>
            </nav>

            {/* Policy Header */}
            <header className="space-y-4 border-b border-slate-800 pb-6">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="w-11 h-11 rounded-lg border border-slate-700 bg-slate-900 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                  {renderLegalPolicyIcon(policy.icon, 'w-5 h-5')}
                </div>
                <div className="min-w-0 space-y-2">
                  <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
                    DEV SPARK SOFT LIMITED · OFFICIAL STORE POLICY
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug break-words">
                    {getTitle(policy)}
                  </h1>
                </div>
              </div>

              {/* Effective & Last Updated Dates */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>
                    {t3('কার্যকর তারিখ:', 'အကျုံးဝင်သည့်နေ့:', 'Effective Date:')}{' '}
                    <strong className="text-white font-semibold">
                      {getEffectiveDate(policy)}
                    </strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>
                    {t3('সর্বশেষ হালনাগাদ:', 'နောက်ဆုံးပြင်ဆင်ချိန်:', 'Last Updated:')}{' '}
                    <strong className="text-white font-semibold">
                      {getLastUpdated(policy)}
                    </strong>
                  </span>
                </span>
              </div>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed pt-1">
                {getIntro(policy)}
              </p>
            </header>

            {/* Quick Policy Topic Switcher */}
            <nav aria-label="Quick policy topics" className="w-full overflow-x-auto no-scrollbar pb-1">
              <div className="flex items-center gap-2 min-w-max">
                {[
                  { label: 'Shipping', path: '/Legal/shipping-policy', key: 'shipping-policy' },
                  { label: 'Returns & Refunds', path: '/Legal/return-policy', key: 'return-policy' },
                  { label: 'Cancellation', path: '/Legal/cancellation-policy', key: 'cancellation-policy' },
                  { label: 'Warranty', path: '/warranty', key: 'warranty' },
                  { label: 'Rental Terms', path: '/Legal/rental-policy', key: 'rental-policy' },
                  { label: 'Payment', path: '/Legal/payment-policy', key: 'payment-policy' },
                ].map((topic) => {
                  const active = policy.slug === topic.key;
                  const target = buildLocalePath(topic.path, language);
                  return (
                    <a
                      key={topic.key}
                      href={target}
                      onClick={(e) => navigateTo(e, target)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-cyan-400 text-[#04131a]'
                          : 'bg-[#0b0f17] border border-slate-800 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                      }`}
                    >
                      {topic.label}
                    </a>
                  );
                })}
              </div>
            </nav>

            {/* Collapsible Policy Sections (Preserves 100% approved legal text) */}
            <div className="space-y-2.5">
              {policy.sections.map((section, idx) => {
                const heading =
                  language === 'my'
                    ? section.headingMy
                    : language === 'bn'
                    ? section.headingBn
                    : section.headingEn;
                const paragraphs =
                  language === 'my'
                    ? section.paragraphsMy
                    : language === 'bn'
                    ? section.paragraphsBn
                    : section.paragraphsEn;
                const bullets =
                  language === 'my'
                    ? section.bulletsMy
                    : language === 'bn'
                    ? section.bulletsBn
                    : section.bulletsEn;

                return (
                  <details
                    key={idx}
                    className="group rounded-xl border border-slate-800/80 bg-[#0b0f17] overflow-hidden"
                  >
                    <summary className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 cursor-pointer list-none hover:bg-slate-900/50 transition-colors">
                      <h2 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        {heading}
                      </h2>
                      <ChevronDown
                        className="w-4 h-4 text-slate-400 group-open:rotate-180 group-open:text-cyan-300 transition-transform shrink-0"
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5 border-t border-slate-800/70 space-y-2.5">
                      {paragraphs && paragraphs.length > 0 && (
                        <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                          {paragraphs.map((para, pIdx) => (
                            <p key={pIdx}>{para}</p>
                          ))}
                        </div>
                      )}

                      {bullets && bullets.length > 0 && (
                        <ul className="space-y-2 text-sm text-slate-300 leading-relaxed list-disc pl-5">
                          {bullets.map((bullet, bIdx) => (
                            <li key={bIdx}>{bullet}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                );
              })}

              {/* Collapsible Applicable Conditions, Limitations & Exceptions */}
              <details className="group rounded-xl border border-slate-700 bg-[#0f1623] overflow-hidden">
                <summary className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 cursor-pointer list-none hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-center gap-2 text-white">
                    <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                    <h2 className="text-sm sm:text-base font-semibold">
                      {t3(
                        'প্রযোজ্য শর্তাবলি, সীমাবদ্ধতা ও ব্যতিক্রমসমূহ',
                        'အကျုံးဝင်သော စည်းကမ်းချက်များ၊ ကန့်သတ်ချက်များနှင့် ခြွင်းချက်များ',
                        'Conditions, Limitations & Exceptions'
                      )}
                    </h2>
                  </div>
                  <ChevronDown
                    className="w-4 h-4 text-slate-400 group-open:rotate-180 group-open:text-cyan-300 transition-transform shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5 border-t border-slate-800/70 space-y-3">
                  <ul className="space-y-2 text-sm text-slate-300 leading-relaxed list-disc pl-5">
                    {getConditions(policy).map((cond, cIdx) => (
                      <li key={cIdx}>{cond}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/70 leading-relaxed">
                    {t3(
                      'দ্রষ্টব্য: এই নীতিমালা DEV SPARK SOFT LIMITED (DEVSPARK LINK / DSLINK · Trade License: DNCC/037306)-এর নিজস্ব স্টোর নীতিমালা। এটি SpaceX বা Starlink-এর অফিসিয়াল কর্পোরেট রুলস হিসেবে গণ্য নয়।',
                      'မှတ်ချက်: ဤမူဝါဒသည် DEV SPARK SOFT LIMITED (DEVSPARK LINK / DSLINK) ၏ ကိုယ်ပိုင်စတိုးမူဝါဒဖြစ်ပြီး SpaceX သို့မဟုတ် Starlink ၏ တရားဝင်စည်းကမ်းမဟုတ်ပါ။',
                      'Note: These terms represent DEV SPARK SOFT LIMITED (DEVSPARK LINK / DSLINK · Trade License: DNCC/037306) store policies and are not presented as official SpaceX or Starlink corporate rules.'
                    )}
                  </p>
                </div>
              </details>
            </div>

            {/* Related Policies */}
            {policy.relatedSlugs.length > 0 && (
              <section className="space-y-4 pt-2">
                <h2 className="text-base sm:text-lg font-semibold text-white">
                  {t3('সম্পর্কিত অন্যান্য নীতিমালা', 'ဆက်စပ် မူဝါဒများ', 'Related Policies')}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {policy.relatedSlugs
                    .map((rSlug) => LEGAL_POLICY_MAP[rSlug])
                    .filter(Boolean)
                    .map((rel) => (
                      <a
                        key={rel.slug}
                        href={rel.path}
                        onClick={(e) => navigateTo(e, rel.path)}
                        className="group min-w-0 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b0f17] hover:border-white/35 hover:bg-[#111827] p-4 transition-colors"
                      >
                        <div className="space-y-2">
                          <div className="text-slate-300">
                            {renderLegalPolicyIcon(rel.icon, 'w-4 h-4')}
                          </div>
                          <h3 className="text-sm font-semibold text-white leading-snug">
                            {getTitle(rel)}
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {getShortDesc(rel)}
                          </p>
                        </div>
                        <div className="pt-3 mt-3 border-t border-slate-800/70 flex items-center justify-between text-xs text-slate-300 group-hover:text-white">
                          <span>{t3('বিস্তারিত পড়ুন', 'အသေးစိတ်ဖတ်ရန်', 'Read policy')}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </div>
                      </a>
                    ))}
                </div>
              </section>
            )}

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <a
                href={legalHubHref}
                onClick={(e) => navigateTo(e, legalHubHref)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-[#0b0f17] hover:border-cyan-400/60 hover:text-cyan-200 text-xs sm:text-sm font-medium text-white transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t3('আইনগত তথ্য ও নীতিমালায় ফিরুন', 'ဥပဒေနှင့် မူဝါဒများသို့ ပြန်သွားရန်', 'Back to Legal & Policies')}</span>
              </a>

              {policy.slug.toLowerCase().includes('rental') ? (
                <a
                  href={buildLocalePath('/rental', language)}
                  onClick={(e) => navigateTo(e, buildLocalePath('/rental', language))}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-400 text-[#04131a] hover:bg-cyan-300 text-xs sm:text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
                >
                  <span>{t3('রেন্টাল চেকআউটে যান', 'ငှားရမ်းခြင်းသို့ သွားရန်', 'Go to Rental Checkout')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <a
                  href={buildLocalePath('/kits', language)}
                  onClick={(e) => navigateTo(e, buildLocalePath('/kits', language))}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-400 text-[#04131a] hover:bg-cyan-300 text-xs sm:text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:outline-offset-2"
                >
                  <span>{t3('Starlink কিট দেখুন', 'Starlink Kit များ ကြည့်ရန်', 'Browse Starlink Kits')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default LegalPolicyDetailPage;
