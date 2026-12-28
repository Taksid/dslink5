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
        className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8 min-w-0 overflow-x-clip"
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

        {/* Corporate Identity Summary */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-7 space-y-5 min-w-0">
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-300">
              CORPORATE PROFILE
            </p>
            <h1 className="text-xl sm:text-3xl font-bold text-white tracking-tight">
              DS Softbank Corp. — Company Profile
            </h1>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-[#04070c] text-slate-400 font-mono uppercase text-[11px]">
                  <th className="py-2.5 px-3">Entity / Brand</th>
                  <th className="py-2.5 px-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {corporateIdentityRows.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2.5 px-3 font-bold text-white">{row.name}</td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {isBn ? row.roleBn : row.roleEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={buildLocalePath('/kits', language)}
              onClick={(e) => navigateTo(e, buildLocalePath('/kits', language))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold transition-colors"
            >
              <span>{t3('স্টারলিংক কিট দেখুন', 'Starlink စက်များ', 'Explore Starlink Kits')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href="/retailer"
              onClick={(e) => navigateTo(e, '/retailer')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 hover:border-cyan-400/60 text-slate-200 text-xs font-semibold transition-colors"
            >
              <span>{t3('রিসেলার প্রোগ্রাম', 'Reseller Program', 'Reseller Program')}</span>
            </a>
          </div>
        </section>

        {/* Collapsible Details: Corporate Structure & Official Links */}
        <details className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 text-xs sm:text-sm">
          <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Corporate Structure &amp; Official References</span>
            </span>
            <span className="text-[11px] font-mono text-cyan-300">Details</span>
          </summary>
          <div className="mt-4 pt-4 border-t border-slate-800 space-y-4 text-slate-300">
            <p className="leading-relaxed">
              <strong className="text-white">DS Softbank Corp.</strong> is associated with parent company{' '}
              <strong className="text-white">DEV SPARK SOFT LIMITED</strong> and operates its Bangladesh-facing Starlink business through{' '}
              <strong className="text-cyan-300">DSLink</strong>. <strong className="text-white">DevSpark Soft</strong> represents the technology brand.
            </p>
            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400">Official Website</span>
                <a
                  href={OFFICIAL_WEBSITE_URL}
                  className="font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  {OFFICIAL_WEBSITE_URL}
                </a>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Parent Company Registry
                </span>
                <a
                  href={PARENT_COMPANY_REFERENCE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  <span>alaskacompanydir.com/dev-spark-soft-limited</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-400 inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" /> Starlink Business Profile
                </span>
                <a
                  href={STARLINK_BUSINESS_PROFILE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 break-all"
                >
                  <span>starlink.eulerapp.com/starlink</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </details>

        {/* Collapsible Details: Business Overview & Activities */}
        <details className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 text-xs sm:text-sm">
          <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Business Activities ({businessActivities.length})</span>
            </span>
            <span className="text-[11px] font-mono text-cyan-300">Details</span>
          </summary>
          <ul className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-200">
            {businessActivities.map((item) => (
              <li
                key={item.en}
                className="flex items-start gap-2 rounded-xl border border-slate-800 bg-[#04070c] p-3"
              >
                <CheckCircle2
                  className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{isBn ? item.bn : item.en}</span>
              </li>
            ))}
          </ul>
        </details>
      </main>

      <Footer />
    </div>
  );
};

export default CompanyProfilePage;
