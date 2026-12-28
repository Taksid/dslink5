import React, { useEffect } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Info,
  Phone,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import {
  OFFICIAL_FAVICON_LOGO_URL,
  SupportedDomain,
  resolveDomainFromRequest,
} from '../lib/domainShared';
import { useGeoLanguage } from '../lib/geoLanguage';

interface PriceSyndicateAlertPageProps {
  onBackToMainSite?: () => void;
}

const SYNDICATE_RISKS = [
  {
    code: '০১',
    title: 'স্থায়ী মালিকানা না থাকার ঝুঁকি',
    text: '১. Rental Kit কিনে নেওয়া কিটের মতো গ্রাহকের স্থায়ী মালিকানায় নাও থাকতে পারে।',
  },
  {
    code: '০২',
    title: 'অতিরিক্ত মাসিক Rental Fee (~২,৮০০ টাকা)',
    text: '২. Residential প্ল্যানের বিলের পাশাপাশি মাসিক Rental Fee প্রযোজ্য হতে পারে।',
  },
  {
    code: '০৩',
    title: 'Roam ও বিদেশে ব্যবহারে সীমাবদ্ধতা',
    text: '৩. Rental Kit-এর ক্ষেত্রে Roam প্ল্যানে পরিবর্তন বা বিদেশে ব্যবহারে সীমাবদ্ধতা থাকতে পারে।',
  },
  {
    code: '০৪',
    title: 'অ্যাড্রেস পরিবর্তন ও ট্রান্সফারে বাধা',
    text: '৪. সার্ভিস অ্যাড্রেস পরিবর্তন ও কিট ট্রান্সফারের ক্ষেত্রেও নীতিগত বিধিনিষেধ থাকতে পারে।',
  },
  {
    code: '০৫',
    title: 'অনুমোদিত অঞ্চলের বাইরে সার্ভিস Restricted',
    text: '৫. অনুমোদিত অঞ্চল বা দেশের বাইরে ব্যবহারে Starlink-এর নীতিমালা অনুযায়ী সার্ভিস Restricted হতে পারে।',
  },
];

const COMPARISON_ROWS = [
  {
    criteria: 'মালিকানার ধরন (Ownership)',
    rental: 'স্থায়ী মালিকানা নাও থাকতে পারে',
    purchased: 'গ্রাহকের নিজস্ব সম্পূর্ণ মালিকানাধীন (Full Ownership)',
  },
  {
    criteria: 'মাসিক অতিরিক্ত চার্জ (Monthly Fee)',
    rental: 'Residential প্ল্যানের পাশাপাশি মাসিক ~২,৮০০ টাকা Rental Fee প্রযোজ্য হতে পারে',
    purchased: 'কোনো অতিরিক্ত মাসিক Hardware Rental Fee নেই',
  },
  {
    criteria: 'Roam প্ল্যান ও বিদেশে ব্যবহার',
    rental: 'Roam প্ল্যানে পরিবর্তন বা বিদেশে ব্যবহারে সীমাবদ্ধতা থাকতে পারে',
    purchased: 'নীতিমালা অনুযায়ী Roam ও প্ল্যান পরিবর্তন সুবিধা',
  },
  {
    criteria: 'ঠিকানা পরিবর্তন ও ট্রান্সফার',
    rental: 'সার্ভিস অ্যাড্রেস পরিবর্তন ও কিট ট্রান্সফারের ক্ষেত্রেও নীতিগত বিধিনিষেধ থাকতে পারে',
    purchased: 'যাচাইযোগ্য ইনভয়েস ও Ownership Transfer কমপ্লায়েন্স',
  },
  {
    criteria: 'অঞ্চলভিত্তিক সীমাবদ্ধতা',
    rental: 'অনুমোদিত অঞ্চল বা দেশের বাইরে ব্যবহারে Starlink-এর নীতিমালা অনুযায়ী সার্ভিস Restricted হতে পারে',
    purchased: '৩০ দিনের Restricted রিফান্ড অঙ্গীকার (DEVSPARK LINK)',
  },
];

const FAQ_ITEMS = [
  {
    q: 'বাংলাদেশে কিছু বিক্রেতা অস্বাভাবিক কম দামে Starlink Kit কীভাবে বিক্রি করছে?',
    a: 'অভিযোগ উঠেছে কিছু নামিদামি প্রতিষ্ঠানসহ প্রায় ৭টি কোম্পানি নতুন কেনা কিটের বদলে Rental Kit বিক্রি করছে। কিছু Rental Kit-এর মাসিক ভাড়া প্রায় ২,৮০০ টাকা, যা গোপন করে কম দামে কিট দেওয়ার অভিযোগ রয়েছে।',
  },
  {
    q: 'Rental Kit আর সম্পূর্ণ মালিকানাধীন Purchased Starlink Kit-এর মধ্যে মূল পার্থক্য কী?',
    a: 'Rental Kit-এ স্থায়ী মালিকানা নাও থাকতে পারে, Residential বিলের পাশাপাশি মাসিক Rental Fee প্রযোজ্য হতে পারে এবং Roam পরিবর্তন, ঠিকানা পরিবর্তন বা ট্রান্সফারে সীমাবদ্ধতা থাকতে পারে। পক্ষান্তরে Purchased Kit সম্পূর্ণ মালিকানাধীন।',
  },
  {
    q: 'Starlink Kit কেনার আগে গ্রাহকের কী কী বিষয় যাচাই করা উচিত?',
    a: 'শুধু কম দাম না দেখে কেনার আগে কিটটি Rental নাকি Purchased, কোনো অতিরিক্ত মাসিক Rental চার্জ আছে কি না এবং কিটটি আপনার নামে ট্রান্সফার করা যাবে কি না—তা যাচাই করুন।',
  },
  {
    q: 'এই সতর্কবার্তার তথ্যগুলো কি স্বাধীনভাবে যাচাইকৃত?',
    a: 'সতর্কীকরণ: উল্লিখিত অভিযোগগুলো স্বাধীনভাবে যাচাই করা হয়নি। Rental Fee, প্ল্যান পরিবর্তন ও ঠিকানা পরিবর্তনের নিয়ম দেশ, অফার এবং Starlink-এর বর্তমান নীতিমালা অনুযায়ী ভিন্ন হতে পারে।',
  },
];

export const PriceSyndicateAlertPage: React.FC<PriceSyndicateAlertPageProps> = ({
  onBackToMainSite,
}) => {
  const { t3 } = useGeoLanguage();
  const activeDomain: SupportedDomain =
    typeof window !== 'undefined'
      ? resolveDomainFromRequest(
          window.location.hostname,
          window.location.pathname,
          new URLSearchParams(window.location.search).get('domain')
        )
      : 'dslink.cyou';

  const siteOrigin =
    activeDomain === 'devsparksoft.com.bd'
      ? 'https://devsparksoft.com.bd'
      : 'https://dslink.cyou';

  useEffect(() => {
    window.scrollTo(0, 0);

    const pageDesc =
      'সতর্কতা! বাংলাদেশে প্রায় ৭টি কোম্পানির বিরুদ্ধে নতুন Starlink Kit-এর নামে মাসিক ~২,৮০০ টাকা ভাড়ার Rental Kit বিক্রির অভিযোগ। মালিকানা, Roam সীমাবদ্ধতা, ট্রান্সফার নিষেধাজ্ঞা ও করণীয় জানুন — DSLink (DEV SPARK SOFT LIMITED)।';
    const canonicalUrl = `${siteOrigin}${typeof window !== 'undefined' ? window.location.pathname : '/price-syndicate-alert'}`;

    document
      .querySelectorAll('script[data-page-seo="price-syndicate-alert"]')
      .forEach((n) => n.remove());

    const schemas = [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline:
          'BANGLADESH STARLINK PRICE SYNDICATE ALERT — নতুন Starlink Kit-এর নামে Rental Kit বিক্রির অভিযোগ!',
        description: pageDesc,
        image: OFFICIAL_FAVICON_LOGO_URL,
        inLanguage: ['bn-BD', 'en-US'],
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        author: {
          '@type': 'Organization',
          name: 'DEV SPARK SOFT LIMITED',
          url: 'https://devsparksoft.com.bd',
        },
        publisher: {
          '@type': 'Organization',
          name: 'DSLink — DEV SPARK SOFT LIMITED',
          url: siteOrigin,
          logo: {
            '@type': 'ImageObject',
            url: OFFICIAL_FAVICON_LOGO_URL,
          },
        },
        datePublished: '2026-11-17',
        dateModified: '2026-11-17',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'DEVSPARK LINK (DSLink)',
            item: `${siteOrigin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'BANGLADESH STARLINK PRICE SYNDICATE ALERT',
            item: canonicalUrl,
          },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ];

    schemas.forEach((schema) => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-page-seo', 'price-syndicate-alert');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    });

    return () => {
      document
        .querySelectorAll('script[data-page-seo="price-syndicate-alert"]')
        .forEach((n) => n.remove());
    };
  }, [siteOrigin]);

  const handleGoHome = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onBackToMainSite) {
      onBackToMainSite();
    } else {
      window.history.pushState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans overflow-x-clip">
      <SiteHeader sectionLabel="Price Syndicate Alert" onBackToMainSite={onBackToMainSite} />

      {/* Main Formal Policy Document */}
      <main id="main-content" className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-12 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-14 space-y-8 min-w-0">
        {/* Breadcrumb & Back to Legal & Policies */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-slate-300">
            <li>
              <a href="/" onClick={handleGoHome} className="hover:text-cyan-300 hover:underline underline-offset-4">
                {t3('হোম', 'ပင်မ', 'Home')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-500">/</li>
            <li>
              <a href="/Legal" className="hover:text-cyan-300 hover:underline underline-offset-4">
                {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-500">/</li>
            <li>
              <a href="/Legal#notices-alerts" className="hover:text-cyan-300 hover:underline underline-offset-4">
                {t3('নোটিশ ও সতর্কবার্তা', 'အသိပေးချက်နှင့် သတိပေးချက်များ', 'Notices & Alerts')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-500">/</li>
            <li aria-current="page" className="text-white font-semibold">
              Price Syndicate Alert
            </li>
          </ol>
          <a
            href="/Legal"
            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t3('আইনগত তথ্য ও নীতিমালায় ফিরুন', 'ဥပဒေနှင့် မူဝါဒများသို့ ပြန်သွားရန်', 'Back to Legal & Policies')}</span>
          </a>
        </nav>

        {/* Document Masthead */}
        <header className="space-y-4 pb-6 border-b border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-amber-300">
            <span>PRICE SYNDICATE ALERT · DSL-POL-PSA-02</span>
            <span className="text-slate-400">17 Nov 2026</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight font-display">
            নতুন Starlink Kit-এর নামে Rental Kit বিক্রির সতর্কতা!
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-amber-200 font-semibold">
              গোপন মাসিক Rental Fee ~৳২,৮০০/মাস ঝুঁকি
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-cyan-300 font-semibold">
              Purchased Kit = পূর্ণ মালিকানা · ৳০ ভাড়া
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-slate-300">
              DNCC/037306 · Alaska #10237739
            </span>
          </div>
        </header>

        {/* Verbatim Legal Disclaimer & Quick CTAs */}
        <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">সতর্কীকরণ:</strong> উল্লিখিত অভিযোগগুলো স্বাধীনভাবে যাচাই করা হয়নি। Rental Fee, প্ল্যান পরিবর্তন ও ঠিকানা পরিবর্তনের নিয়ম দেশ, অফার এবং Starlink-এর বর্তমান নীতিমালা অনুযায়ী ভিন্ন হতে পারে।
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/promos"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs inline-flex items-center transition-colors"
            >
              ভেরিফায়েড কিট অর্ডার
            </a>
            <a
              href="https://wa.me/8801326370218?text=Hello%20DSLink%20%E2%80%94%20DEV%20SPARK%20SOFT%20LIMITED%2C%20I%20read%20the%20Bangladesh%20Starlink%20Price%20Syndicate%20Alert%20and%20want%20to%20verify%20before%20buying."
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#04070c] hover:border-cyan-400 border border-slate-700 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>WhatsApp যাচাই: +880 1326-370218</span>
            </a>
            <a
              href="/red-policy-alert"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#04070c] hover:border-cyan-400 border border-slate-800 text-slate-300 font-semibold text-xs inline-flex items-center transition-colors"
            >
              RED POLICY ALERT পড়ুন →
            </a>
          </div>
        </div>

        {/* Collapsible Matrix & Advisory Details */}
        <section className="space-y-2.5">
          {/* Section 1 & 2 */}
          <details id="secret" open className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>১. Rental Fee তথ্য ও ৫টি গ্রাহক ঝুঁকি</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                কিছু Rental Kit-এ Residential বিলের পাশাপাশি মাসিক প্রায় <strong className="text-white">~৳২,৮০০</strong> ভাড়া প্রযোজ্য হতে পারে। কেনার আগে মালিকানা ও মাসিক খরচ যাচাই করুন:
              </p>
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg overflow-hidden bg-[#04070c]">
                {SYNDICATE_RISKS.map((risk) => (
                  <div key={risk.code} className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="sm:w-56 shrink-0 text-xs font-semibold text-cyan-300">
                      {risk.code} · {risk.title}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed flex-1">{risk.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </details>

          {/* Section 3: Comparison */}
          <details id="comparison" open className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>২. Rental Kit বনাম Purchased Kit তুলনা</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5">
              <div className="space-y-2.5 md:hidden">
                {COMPARISON_ROWS.map((row) => (
                  <div key={row.criteria} className="rounded-lg border border-slate-800 bg-[#04070c] p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold text-white">{row.criteria}</div>
                    <div>
                      <span className="text-slate-400">Rental: </span>
                      <span className="text-slate-300">{row.rental}</span>
                    </div>
                    <div>
                      <span className="text-cyan-300 font-semibold">Purchased: </span>
                      <span className="text-slate-200">{row.purchased}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#04070c] border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4 font-medium">যাচাইয়ের বিষয়</th>
                      <th className="py-3 px-4 font-medium">Rental Kit</th>
                      <th className="py-3 px-4 font-medium">Purchased Kit (DEVSPARK LINK)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.criteria}>
                        <td className="py-3 px-4 font-medium text-white">{row.criteria}</td>
                        <td className="py-3 px-4 text-slate-300">{row.rental}</td>
                        <td className="py-3 px-4 text-cyan-200 font-medium">{row.purchased}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>

          {/* Frequently Asked Questions */}
          <details id="syndicate-faq-heading" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 divide-y divide-slate-800">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q} className="p-4 sm:p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-white leading-snug">{item.q}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </details>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PriceSyndicateAlertPage;
