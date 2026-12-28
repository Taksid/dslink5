import React, { useEffect } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  Info,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import {
  OFFICIAL_FAVICON_LOGO_URL,
  SupportedDomain,
  resolveDomainFromRequest,
} from '../lib/domainShared';
import { useGeoLanguage } from '../lib/geoLanguage';

interface RedPolicyAlertPageProps {
  onBackToMainSite?: () => void;
}

const PRICE_COMPARISON_ROWS = [
  {
    stage: '০১ · প্রাথমিক আমদানি',
    marketPrice: '৫২,০০০ টাকা',
    ourPrice: '৪৮,০০০ টাকা',
    difference: '৪,০০০ টাকা কম',
    note: 'প্রাথমিক আমদানি ও ভেরিফায়েড সোর্সিং',
  },
  {
    stage: '০২ · সরাসরি সাপ্লাই',
    marketPrice: '৪২,০০০ টাকা',
    ourPrice: '৩৫,০০০ টাকা',
    difference: '৭,০০০ টাকা কম',
    note: 'সরাসরি সাপ্লাই চেইন অপ্টিমাইজেশন',
  },
  {
    stage: '০৩ · Starlink Mini পোর্টেবল কিট',
    marketPrice: '২৫,৫০০ টাকা',
    ourPrice: '২১,৫০০ টাকা',
    difference: '৪,০০০ টাকা কম',
    note: 'বিক্রয়-পরবর্তী নিরাপত্তা ও ২৪ মাসের সাপোর্টসহ',
  },
  {
    stage: '০৪ · বর্তমান স্ট্যান্ডার্ড ৪X অফিশিয়াল মূল্য',
    marketPrice: '৫২,০০০ টাকা (সাধারণ বাজারমূল্য)',
    ourPrice: '৪১,৫০০ টাকা (অফিশিয়াল মূল্য)',
    difference: 'পূর্ণ সুরক্ষা ও ইনভয়েস',
    note: 'Restricted / লকড বা Replacement ঝুঁকিমুক্ত সরবরাহ',
  },
];

const PROTECTION_PILLARS = [
  {
    code: '৪.১',
    title: 'Official Sales Invoice',
    subtitle: 'অফিশিয়াল সেলস ইনভয়েস',
    description:
      'প্রতিটি অর্ডারের সাথে DEVSPARK LINK BY DEV SPARK SOFT LIMITED-এর অফিশিয়াল ও যাচাইযোগ্য সেলস ইনভয়েস প্রদান করা হয়।',
    icon: FileText,
  },
  {
    code: '৪.২',
    title: '30-Day Refund Commitment',
    subtitle: '৩০ দিনের ফুল রিফান্ড অঙ্গীকার',
    description:
      'কেনার ৩০ দিনের মধ্যে Kit-এ কোনো Restricted বা পূর্বে ব্যবহৃত প্রমাণ পাওয়া গেলে (আমাদের বিক্রয় শর্তের সাথে সাংঘর্ষিক হলে) ফুল রিফান্ড।',
    icon: RefreshCw,
  },
  {
    code: '৪.৩',
    title: '24-Month Replacement Support',
    subtitle: '২৪ মাসের রিপ্লেসমেন্ট সাপোর্ট',
    description:
      'লিখিত শর্তাবলি অনুযায়ী আমাদের পক্ষ থেকে ২৪ মাসের হার্ডওয়্যার রিপ্লেসমেন্ট সাপোর্ট ও অগ্রাধিকারভিত্তিক সমাধান।',
    icon: ShieldCheck,
  },
  {
    code: '৪.৪',
    title: 'Transparent Kit Information',
    subtitle: 'কিটের স্বচ্ছ ও সঠিক তথ্য',
    description:
      'Kit-এর প্রকৃত অবস্থা, উৎস, সিরিয়াল স্ট্যাটাস ও সক্রিয়করণের নীতিমালা কেনার আগেই সম্পূর্ণ স্বচ্ছতার সাথে জানানো হয়।',
    icon: BadgeCheck,
  },
  {
    code: '৪.৫',
    title: 'After-Sales Support',
    subtitle: 'ডেডিকেটেড বিক্রয়-পরবর্তী সেবা',
    description:
      'সেটআপ, অ্যাকাউন্ট পরিচালনা ও নিয়মিত টেকনিক্যাল সাপোর্টের জন্য আমাদের ঢাকার হেল্পডেস্ক ও ইঞ্জিনিয়ারিং টিম সর্বদা পাশে থাকে।',
    icon: Headphones,
  },
];

const FAQ_ITEMS = [
  {
    q: 'অন্যান্য বিক্রেতা ১৭,০০০–২০,০০০ টাকায় সন্দেহজনক Starlink বিক্রি করলে DEVSPARK LINK-এর ভেরিফায়েড Standard 4X ৪১,৫০০ ও Mini ২১,৫০০ টাকা কেন?',
    a: 'কারণ DEVSPARK LINK শুধু কম দামে Kit বিক্রি নয়, প্রতিটি গ্রাহককে Official Sales Invoice, 30-Day Restricted Kit Refund Commitment, 24-Month Replacement Support এবং পূর্ণ বিক্রয়-পরবর্তী টেকনিক্যাল নিরাপত্তা নিশ্চিত করে।',
  },
  {
    q: 'কম দামের Starlink Kit-এ Restricted বা Account Ban-এর ঝুঁকি কেন থাকে?',
    a: 'কিছু বিক্রেতা বিদেশ থেকে আনা পূর্বে ব্যবহৃত, অ্যাকাউন্টে লক করা, Replacement Order বা Ownership Transfer সমস্যাযুক্ত Kit কম দামে বিক্রি করেন। এসব Kit শুরুতে চালু দেখালেও পরবর্তীতে Account Ban বা সার্ভিস বন্ধ হয়ে যাওয়ার উচ্চ ঝুঁকি থাকে।',
  },
  {
    q: 'DEVSPARK LINK-এর ওয়ারেন্টি ও রিফান্ড সাপোর্ট কি Starlink-এর অফিসিয়াল ওয়ারেন্টি?',
    a: 'না, স্পষ্টভাবে জানানো যাচ্ছে যে Official Sales Invoice, 30-Day Refund Commitment ও 24-Month Replacement Support হলো DEVSPARK LINK (DEV SPARK SOFT LIMITED)-এর নিজস্ব বিক্রয়-পরবর্তী সেবা, Starlink-এর অফিসিয়াল ওয়ারেন্টি নয়।',
  },
  {
    q: 'DEVSPARK LINK এবং DEV SPARK SOFT LIMITED-এর অফিশিয়াল রেজিস্ট্রেশন নম্বর কী?',
    a: 'বাংলাদেশ ট্রেড লাইসেন্স: DNCC/037306 এবং USA রেজিস্ট্রেশন: Alaska Entity #10237739। অফিশিয়াল ওয়েবসাইট: devsparksoft.com.bd ও dslink.cyou।',
  },
];

export const RedPolicyAlertPage: React.FC<RedPolicyAlertPageProps> = ({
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
      'বাংলাদেশে ১৭,০০০–২০,০০০ টাকার Restricted Starlink Kit ও Account Ban থেকে সাবধান! কেন DEVSPARK LINK (DNCC/037306, USA Alaska Entity #10237739) Standard 4X (৳৪১,৫০০) ও Mini (৳২১,৫০০) কিটে ৩০ দিনের রিফান্ড অঙ্গীকার, ২৪ মাসের রিপ্লেসমেন্ট সাপোর্ট ও অফিশিয়াল ইনভয়েস দেয় — বিস্তারিত জানুন।';
    const canonicalUrl = `${siteOrigin}${typeof window !== 'undefined' ? window.location.pathname : '/red-policy-alert'}`;

    document
      .querySelectorAll('script[data-page-seo="red-policy-alert"]')
      .forEach((n) => n.remove());

    const schemas = [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'RED POLICY ALERT: Starlink কেনার আগে সতর্ক হোন!',
        alternativeHeadline:
          'Consumer Alert Against Restricted Starlink Kits & Account Ban Risks in Bangladesh — DEVSPARK LINK',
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
          name: 'DEVSPARK LINK BY DEV SPARK SOFT LIMITED',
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
            name: 'DEVSPARK LINK (DSLINK)',
            item: `${siteOrigin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'RED POLICY ALERT — Starlink কেনার আগে সতর্ক হোন!',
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
      script.setAttribute('data-page-seo', 'red-policy-alert');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    });

    return () => {
      document
        .querySelectorAll('script[data-page-seo="red-policy-alert"]')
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
      <SiteHeader sectionLabel="Red Policy Alert" onBackToMainSite={onBackToMainSite} />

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
              Red Policy Alert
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-red-400">
            <span>RED POLICY ALERT · DSL-POL-RPA-01</span>
            <span className="text-slate-400">17 Nov 2026</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight font-display">
            Starlink কেনার আগে সতর্ক হোন!
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-1.5 text-red-200">
              সন্দেহজনক ১৭–২০ হাজারি কিটে Restricted/Ban ঝুঁকি
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-cyan-300 font-semibold">
              ভেরিফায়েড Standard 4X ৳৪১,৫০০ · Mini ৳২১,৫০০
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-slate-300">
              DNCC/037306 · Alaska #10237739
            </span>
          </div>
        </header>

        {/* Action & Disclosure Strip */}
        <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">স্বচ্ছ ঘোষণা:</strong> ৩০ দিনের রিফান্ড ও ২৪ মাসের রিপ্লেসমেন্ট সাপোর্ট আমাদের নিজস্ব বিক্রয়-পরবর্তী সেবা, Starlink-এর অফিসিয়াল ওয়ারেন্টি নয়।
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/kits"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs inline-flex items-center transition-colors"
            >
              ভেরিফায়েড কিট অর্ডার (Standard ৳৪১,৫০০ / Mini ৳২১,৫০০)
            </a>
            <a
              href="https://wa.me/8801326370218?text=Hello%20DEVSPARK%20LINK%2C%20I%20read%20the%20RED%20POLICY%20ALERT%20and%20want%20to%20verify%20before%20buying."
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#04070c] hover:border-cyan-400 border border-slate-700 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>WhatsApp যাচাই: +880 1326-370218</span>
            </a>
            <a
              href="/price-syndicate-alert"
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#04070c] hover:border-cyan-400 border border-slate-800 text-slate-300 font-semibold text-xs inline-flex items-center transition-colors"
            >
              Price Syndicate Alert পড়ুন →
            </a>
          </div>
        </div>

        {/* Collapsible Policy Details (Sections 1–5 + FAQ) */}
        <section className="space-y-2.5">
          {/* Section 1 */}
          <details id="section-pricing" open className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>১. মূল্য তুলনা ও স্বচ্ছতা</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="space-y-2.5 md:hidden">
                {PRICE_COMPARISON_ROWS.map((row) => (
                  <div key={row.stage} className="rounded-lg border border-slate-800 bg-[#04070c] p-3.5 space-y-1.5 text-xs">
                    <div className="font-semibold text-white">{row.stage}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400">বাজার: </span>
                        <span className="text-slate-200 tabular-nums">{row.marketPrice}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">DSLink: </span>
                        <span className="text-cyan-300 font-semibold tabular-nums">{row.ourPrice}</span>
                      </div>
                    </div>
                    <div className="text-slate-300">{row.difference}</div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#04070c] border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4 font-medium">পর্যায়</th>
                      <th className="py-3 px-4 font-medium">বাজারমূল্য</th>
                      <th className="py-3 px-4 font-medium">DEVSPARK LINK</th>
                      <th className="py-3 px-4 font-medium">পার্থক্য / সুরক্ষা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {PRICE_COMPARISON_ROWS.map((row) => (
                      <tr key={row.stage}>
                        <td className="py-3 px-4 text-slate-300 font-medium">{row.stage}</td>
                        <td className="py-3 px-4 text-slate-300 tabular-nums">{row.marketPrice}</td>
                        <td className="py-3 px-4 text-cyan-300 font-semibold tabular-nums">{row.ourPrice}</td>
                        <td className="py-3 px-4 text-slate-300">{row.difference}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>

          {/* Section 2 */}
          <details id="section-restricted" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>২. Restricted Kit ও Account Ban ঝুঁকি (০১–০৩)</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg bg-[#04070c] border border-slate-800 space-y-1">
                  <div className="text-[11px] font-mono text-red-400">Risk 01</div>
                  <div className="text-sm font-semibold text-white">অ্যাকাউন্ট Ban ঝুঁকি</div>
                  <p className="text-xs text-slate-400">Restricted বা সন্দেহজনক সিরিয়াল শনাক্ত হলে অ্যাকাউন্ট স্থগিত হতে পারে।</p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#04070c] border border-slate-800 space-y-1">
                  <div className="text-[11px] font-mono text-red-400">Risk 02</div>
                  <div className="text-sm font-semibold text-white">হঠাৎ সার্ভিস বন্ধ</div>
                  <p className="text-xs text-slate-400">অন্যের অ্যাকাউন্টে লক বা Replacement Order হলে সংযোগ বিচ্ছিন্ন হতে পারে।</p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#04070c] border border-slate-800 space-y-1">
                  <div className="text-[11px] font-mono text-red-400">Risk 03</div>
                  <div className="text-sm font-semibold text-white">দীর্ঘমেয়াদি ঝুঁকি</div>
                  <p className="text-xs text-slate-400">শুরুতে Active দেখালেও Ownership Transfer সমস্যায় দীর্ঘমেয়াদি ঝুঁকি থাকে।</p>
                </div>
              </div>
            </div>
          </details>

          {/* Section 3 */}
          <details id="section-usa-bd" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>৩. USA Policy vs Bangladesh Policy</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-[#04070c] border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Origin Country Rules</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  বিদেশ থেকে আমদানিকৃত কিটে উৎস দেশের আলাদা আঞ্চলিক নিয়ম প্রযোজ্য থাকে।
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#04070c] border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Bangladesh Operational Rules</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  বাংলাদেশে ব্যবহারে স্থানীয় নীতিমালা ও অনুমোদিত অ্যাকাউন্ট কমপ্লায়েন্স প্রযোজ্য।
                </p>
              </div>
            </div>
          </details>

          {/* Section 4 */}
          <details id="section-devspark-link" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>৪. DEVSPARK LINK ৫টি সুরক্ষা স্তম্ভ</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 divide-y divide-slate-800">
              {PROTECTION_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.code} className="p-4 flex flex-col sm:flex-row sm:items-start gap-3">
                    <div className="flex items-center gap-2.5 sm:w-64 shrink-0">
                      <span className="text-xs font-mono text-cyan-300">{pillar.code}</span>
                      <Icon className="w-4 h-4 text-slate-300 shrink-0" />
                      <div>
                        <h3 className="text-sm font-semibold text-white">{pillar.title}</h3>
                        <div className="text-xs text-slate-400">{pillar.subtitle}</div>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed flex-1">
                      {pillar.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </details>

          {/* Section 5 */}
          <details id="section-registration" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden scroll-mt-24">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-sm sm:text-base font-bold text-white hover:bg-slate-900/50">
              <span>৫. প্রতিষ্ঠান ও অফিশিয়াল রেজিস্ট্রেশন</span>
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="border-t border-slate-800 p-4 sm:p-5">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                <div>
                  <dt className="text-[11px] font-mono uppercase text-slate-400">প্রতিষ্ঠান</dt>
                  <dd className="mt-1 font-semibold text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-cyan-400" />
                    DEVSPARK LINK BY DEV SPARK SOFT LIMITED
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-mono uppercase text-slate-400">ট্রেড লাইসেন্স (BD)</dt>
                  <dd className="mt-1 font-mono font-semibold text-white">DNCC/037306</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-mono uppercase text-slate-400">USA রেজিস্ট্রেশন</dt>
                  <dd className="mt-1 font-mono font-semibold text-white">Alaska Entity #10237739</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-mono uppercase text-slate-400">ওয়েবসাইট</dt>
                  <dd className="mt-1">
                    <a
                      href="https://devsparksoft.com.bd"
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-cyan-300 hover:underline inline-flex items-center gap-1"
                    >
                      devsparksoft.com.bd <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </details>

          {/* Frequently Asked Questions */}
          <details id="policy-faq-heading" className="group rounded-xl border border-slate-800 bg-[#0b0f17] overflow-hidden">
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

export default RedPolicyAlertPage;
