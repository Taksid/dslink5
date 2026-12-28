import React, { useEffect } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath } from '../lib/localeRouting';
import { useViewMode } from '../lib/viewMode';

interface CompanyProfilePageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

const PARENT_COMPANY_REFERENCE_URL =
  'https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/';
const STARLINK_BUSINESS_PROFILE_URL =
  'https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600';
const OFFICIAL_WEBSITE_URL = 'https://devsparksoft.com.bd';

export const CompanyProfilePage: React.FC<CompanyProfilePageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t3 } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
  const isBn = language === 'bn';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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

  const corporateIdentityRows = [
    {
      name: 'DEV SPARK SOFT LIMITED',
      roleEn: 'Parent Company',
      roleBn: 'প্যারেন্ট কোম্পানি (Parent Company)',
    },
    {
      name: 'DS Softbank Corp.',
      roleEn: 'International Business Entity',
      roleBn: 'আন্তর্জাতিক বিজনেস এন্টিটি (International Business Entity)',
    },
    {
      name: 'DSLink',
      roleEn: 'Bangladesh Operating Sub-Brand',
      roleBn: 'বাংলাদেশ অপারেটিং সাব-ব্র্যান্ড (Bangladesh Operating Sub-Brand)',
    },
    {
      name: 'DevSpark Soft',
      roleEn: 'Technology Brand',
      roleBn: 'টেকনোলজি ব্র্যান্ড (Technology Brand)',
    },
  ];

  const businessActivities = [
    {
      en: 'Starlink satellite internet hardware sourcing and sales',
      bn: 'Starlink স্যাটেলাইট ইন্টারনেট হার্ডওয়্যার সোর্সিং ও বিক্রয় (Starlink satellite internet hardware sourcing and sales)',
    },
    {
      en: 'Starlink Mini and Standard kit distribution',
      bn: 'Starlink Mini ও Standard কিট ডিস্ট্রিবিউশন (Starlink Mini and Standard kit distribution)',
    },
    {
      en: 'International Starlink kit supply',
      bn: 'আন্তর্জাতিক Starlink কিট সরবরাহ (International Starlink kit supply)',
    },
    {
      en: 'Residential and Global Roaming product assistance',
      bn: 'Residential এবং Global Roaming প্রোডাক্ট সহায়তা (Residential and Global Roaming product assistance)',
    },
    {
      en: 'International shipping and logistics coordination',
      bn: 'আন্তর্জাতিক শিপিং ও লজিস্টিকস সমন্বয় (International shipping and logistics coordination)',
    },
    {
      en: 'Installation and activation assistance',
      bn: 'ইনস্টলেশন ও অ্যাক্টিভেশন সহায়তা (Installation and activation assistance)',
    },
    {
      en: 'Technical support and after-sales services',
      bn: 'টেকনিক্যাল সাপোর্ট ও বিক্রয়োত্তর সেবা (Technical support and after-sales services)',
    },
    {
      en: 'Customer and reseller support',
      bn: 'কাস্টমার ও রিসেলার সাপোর্ট (Customer and reseller support)',
    },
  ];

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'DS Softbank Corp.',
    legalName: 'DEV SPARK SOFT LIMITED',
    alternateName: ['DSLink', 'DevSpark Soft', 'DEVSPARK LINK'],
    url: OFFICIAL_WEBSITE_URL,
    parentOrganization: {
      '@type': 'Organization',
      name: 'DEV SPARK SOFT LIMITED',
      url: OFFICIAL_WEBSITE_URL,
      sameAs: [PARENT_COMPANY_REFERENCE_URL],
    },
    subOrganization: [
      {
        '@type': 'Organization',
        name: 'DSLink',
        url: OFFICIAL_WEBSITE_URL,
      },
      {
        '@type': 'Brand',
        name: 'DevSpark Soft',
        url: OFFICIAL_WEBSITE_URL,
      },
    ],
    sameAs: [PARENT_COMPANY_REFERENCE_URL, STARLINK_BUSINESS_PROFILE_URL],
    description:
      'DS Softbank Corp. is associated with DEV SPARK SOFT LIMITED and operates its Bangladesh-facing Starlink business through the DSLink brand. DevSpark Soft represents the technology brand within this corporate structure.',
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />

      <SiteHeader
        sectionLabel={t3(
          'আন্তর্জাতিক কোম্পানি প্রোফাইল',
          'နိုင်ငံတကာ ကုမ္ပဏီ ပရိုဖိုင်',
          'International Company Profile'
        )}
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className={`flex-1 w-full max-w-4xl mx-auto ${
          isForcedMobileOnDesktop
            ? 'px-3 py-5 space-y-5'
            : 'px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8'
        } min-w-0 overflow-x-clip`}
      >
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-slate-400">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a
                href={buildLocalePath('/', language)}
                onClick={(e) => navigateTo(e, buildLocalePath('/', language))}
                className="hover:text-cyan-300 transition-colors rounded"
              >
                {t3('হোম', 'ပင်မ', 'Home')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-600">
              /
            </li>
            <li>
              <a
                href={buildLocalePath('/Legal', language)}
                onClick={(e) => navigateTo(e, buildLocalePath('/Legal', language))}
                className="hover:text-cyan-300 transition-colors rounded"
              >
                {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-600">
              /
            </li>
            <li aria-current="page" className="text-white font-medium">
              DS Softbank Corp. — International Company Profile
            </li>
          </ol>
        </nav>

        {/* Header & Key Credentials Summary */}
        <section className={`rounded-2xl border border-slate-800 bg-[#0b0f17] ${isForcedMobileOnDesktop ? 'p-4 space-y-4' : 'p-4 sm:p-8 space-y-4 sm:space-y-6'} min-w-0`}>
          <div className="space-y-2">
            <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] text-cyan-300">
              CORPORATE PROFILE &amp; VERIFIED IDENTITY
            </p>
            <h1 className={`${isForcedMobileOnDesktop ? 'text-xl' : 'text-xl sm:text-3xl'} font-bold text-white tracking-tight`}>
              DS Softbank Corp. — International Company Profile
            </h1>
            {isBn && (
              <p className="text-xs sm:text-sm text-slate-300">
                DS Softbank Corp. — আন্তর্জাতিক কোম্পানি প্রোফাইল ও কর্পোরেট পরিচয় বিবরণী
              </p>
            )}
          </div>

          <dl className={`grid ${isForcedMobileOnDesktop ? 'grid-cols-1 gap-2.5' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4'} pt-2 border-t border-slate-800/80 text-xs sm:text-sm`}>
            <div className="rounded-xl border border-slate-800 bg-[#06090f] p-3.5 space-y-0.5 min-w-0">
              <dt className="text-slate-400 font-mono text-[11px] uppercase">Official Business Name</dt>
              <dd className="text-white font-bold text-sm sm:text-base break-words">DS Softbank Corp.</dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#06090f] p-3.5 space-y-0.5 min-w-0">
              <dt className="text-slate-400 font-mono text-[11px] uppercase">Parent Company</dt>
              <dd className="text-white font-bold text-sm sm:text-base break-words">DEV SPARK SOFT LIMITED</dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#06090f] p-3.5 space-y-0.5 min-w-0">
              <dt className="text-slate-400 font-mono text-[11px] uppercase">
                Bangladesh Operating Brand
              </dt>
              <dd className="text-cyan-300 font-bold text-sm sm:text-base">DSLink</dd>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#06090f] p-3.5 space-y-0.5 min-w-0">
              <dt className="text-slate-400 font-mono text-[11px] uppercase">Technology Brand</dt>
              <dd className="text-white font-bold text-sm sm:text-base">DevSpark Soft</dd>
            </div>
            <div className={`rounded-xl border border-slate-800 bg-[#06090f] p-3.5 space-y-0.5 min-w-0 ${isForcedMobileOnDesktop ? '' : 'sm:col-span-2'}`}>
              <dt className="text-slate-400 font-mono text-[11px] uppercase">Official Website</dt>
              <dd className="font-mono text-xs sm:text-sm">
                <a
                  href={OFFICIAL_WEBSITE_URL}
                  className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  {OFFICIAL_WEBSITE_URL}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        {/* Corporate Structure & Corporate Reference */}
        <section className={`grid grid-cols-1 ${isForcedMobileOnDesktop ? 'gap-4' : 'lg:grid-cols-12 gap-4 sm:gap-6'}`}>
          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-7 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] space-y-3 min-w-0`}>
            <div className="flex items-center gap-2.5 text-cyan-300">
              <Building2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2 className="text-lg sm:text-xl font-bold text-white">Corporate Structure</h2>
            </div>
            <div className="space-y-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              <p>
                <strong className="text-white">DS Softbank Corp.</strong> operates within the
                corporate structure associated with{' '}
                <strong className="text-white">DEV SPARK SOFT LIMITED</strong>.
              </p>
              <p>
                <strong className="text-white">DEV SPARK SOFT LIMITED</strong> is the parent
                company, while <strong className="text-white">DS Softbank Corp.</strong> represents
                the international Starlink-related business identity.
              </p>
              <p>
                In Bangladesh, the company operates through its own business sub-brand,{' '}
                <strong className="text-cyan-300">DSLink</strong>, serving customers in Bangladesh
                and international markets.
              </p>
              {isBn && (
                <p className="text-xs sm:text-sm text-slate-400 pt-2 border-t border-slate-800/80">
                  DS Softbank Corp., প্যারেন্ট কোম্পানি DEV SPARK SOFT LIMITED-এর কর্পোরেট কাঠামোর
                  অধীনে আন্তর্জাতিক Starlink বিজনেস এন্টিটি হিসেবে পরিচালিত হয় এবং বাংলাদেশে নিজস্ব
                  সাব-ব্র্যান্ড DSLink-এর মাধ্যমে সেবা প্রদান করে।
                </p>
              )}
            </div>
          </div>

          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-5 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] space-y-3 min-w-0`}>
            <div className="flex items-center gap-2.5 text-cyan-300">
              <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h3 className="text-lg sm:text-xl font-bold text-white">Corporate Reference</h3>
            </div>
            <dl className="space-y-3 text-xs sm:text-sm">
              <div>
                <dt className="text-slate-400">Parent Company:</dt>
                <dd className="text-white font-semibold">DEV SPARK SOFT LIMITED</dd>
              </div>
              <div>
                <dt className="text-slate-400">Company reference:</dt>
                <dd className="mt-0.5">
                  <a
                    href={PARENT_COMPANY_REFERENCE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all font-mono text-xs"
                  >
                    <span>{PARENT_COMPANY_REFERENCE_URL}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">International Business Entity:</dt>
                <dd className="text-white font-semibold">DS Softbank Corp.</dd>
              </div>
              <div>
                <dt className="text-slate-400">Bangladesh Operating Sub-Brand:</dt>
                <dd className="text-cyan-300 font-semibold">DSLink</dd>
              </div>
              <div>
                <dt className="text-slate-400">Technology Brand:</dt>
                <dd className="text-white font-semibold">DevSpark Soft</dd>
              </div>
              <div>
                <dt className="text-slate-400">Official Website:</dt>
                <dd className="font-mono">
                  <a
                    href={OFFICIAL_WEBSITE_URL}
                    className="text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                  >
                    {OFFICIAL_WEBSITE_URL}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Starlink Business Profile */}
        <section className={`rounded-2xl border border-cyan-500/30 bg-[#08121e] ${isForcedMobileOnDesktop ? 'p-4' : 'p-4 sm:p-7'} space-y-3 min-w-0`}>
          <div className="flex items-center gap-2.5 text-cyan-300">
            <Globe className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Starlink Business Profile</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-200">
            DS Softbank Corp. maintains the following Starlink business profile:
          </p>
          <div className="pt-1">
            <a
              href={STARLINK_BUSINESS_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-400/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/25 font-mono text-xs sm:text-sm break-all transition-colors"
            >
              <span>{STARLINK_BUSINESS_PROFILE_URL}</span>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Business Overview & DSLink Bangladesh Operations */}
        <section className={`grid grid-cols-1 ${isForcedMobileOnDesktop ? 'gap-4' : 'lg:grid-cols-12 gap-4 sm:gap-6'}`}>
          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-7 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] space-y-3 min-w-0`}>
            <div className="flex items-center gap-2.5 text-cyan-300">
              <Layers className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2 className="text-lg sm:text-xl font-bold text-white">Business Overview</h2>
            </div>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              DS Softbank Corp. operates in the satellite internet, telecommunications equipment and
              connectivity services sector.
            </p>
            <p className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-400">
              Its business activities include:
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-slate-200">
              {businessActivities.map((item) => (
                <li
                  key={item.en}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-800/90 bg-[#06090f] p-3"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{isBn ? item.bn : item.en}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-5 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] flex flex-col justify-between space-y-4 min-w-0`}>
            <div className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold text-white">
                DSLink — Bangladesh Operations
              </h2>
              <div className="space-y-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-cyan-300">DSLink</strong> is the Bangladesh operating
                  sub-brand associated with <strong className="text-white">DS Softbank Corp.</strong>
                </p>
                <p>
                  Through DSLink, the company provides Starlink hardware sourcing, sales, delivery
                  coordination, installation assistance and customer support in Bangladesh.
                </p>
                <p>
                  DSLink serves as the local-facing brand for the company&apos;s Bangladesh
                  operations.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex flex-wrap gap-2.5">
              <a
                href={buildLocalePath('/kits', language)}
                onClick={(e) => navigateTo(e, buildLocalePath('/kits', language))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold transition-colors"
              >
                <span>{t3('স্টারলিংক কিট দেখুন', 'Starlink စက်များ', 'Explore Starlink Kits')}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a
                href="/retailer"
                onClick={(e) => navigateTo(e, '/retailer')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 hover:border-cyan-400/60 text-slate-200 text-xs font-semibold transition-colors"
              >
                <span>{t3('রিসেলার প্রোগ্রাম', 'Reseller Program', 'Reseller Program')}</span>
              </a>
            </div>
          </div>
        </section>

        {/* Brand and Corporate Identity Table */}
        <section className={`rounded-2xl border border-slate-800 bg-[#0b0f17] ${isForcedMobileOnDesktop ? 'p-4' : 'p-4 sm:p-6'} space-y-3 min-w-0`}>
          <h2 className="text-lg sm:text-xl font-bold text-white">Brand and Corporate Identity</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {corporateIdentityRows.map((row) => (
                  <tr key={row.name} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-3 font-bold text-white">{row.name}</td>
                    <td className="py-3 px-3 text-slate-300">
                      {isBn ? row.roleBn : row.roleEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Official Online Presence & Corporate Identity Statement */}
        <section className={`grid grid-cols-1 ${isForcedMobileOnDesktop ? 'gap-4' : 'lg:grid-cols-12 gap-4 sm:gap-6'}`}>
          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-6 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] space-y-3 min-w-0`}>
            <h2 className="text-lg sm:text-xl font-bold text-white">Official Online Presence</h2>
            <ul className="space-y-3 text-xs sm:text-sm">
              <li className="space-y-1">
                <span className="text-slate-400 block">Website:</span>
                <a
                  href={OFFICIAL_WEBSITE_URL}
                  className="font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  {OFFICIAL_WEBSITE_URL}
                </a>
              </li>
              <li className="space-y-1">
                <span className="text-slate-400 block">Parent Company Reference:</span>
                <a
                  href={PARENT_COMPANY_REFERENCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  <span>{PARENT_COMPANY_REFERENCE_URL}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </li>
              <li className="space-y-1">
                <span className="text-slate-400 block">Starlink Business Profile:</span>
                <a
                  href={STARLINK_BUSINESS_PROFILE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  <span>{STARLINK_BUSINESS_PROFILE_URL}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>

          <div className={`${isForcedMobileOnDesktop ? 'p-4' : 'lg:col-span-6 p-4 sm:p-6'} rounded-2xl border border-slate-800 bg-[#0b0f17] flex flex-col justify-center space-y-3 min-w-0`}>
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              Corporate Identity Statement
            </p>
            <blockquote className="text-sm sm:text-base text-white leading-relaxed font-medium border-l-2 border-cyan-400 pl-4">
              DS Softbank Corp. is associated with DEV SPARK SOFT LIMITED and operates its
              Bangladesh-facing Starlink business through the DSLink brand. DevSpark Soft represents
              the technology brand within this corporate structure.
            </blockquote>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default CompanyProfilePage;
