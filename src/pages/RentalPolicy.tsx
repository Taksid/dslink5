import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Database,
  Globe,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import { RentalFaqSection } from '../components/RentalFaqSection';
import { useGeoLanguage } from '../lib/geoLanguage';
import { formatBdt, formatBdtBn, useCentralPricing } from '../lib/pricingConfig';

interface RentalPolicyPageProps {
  onBackToMainSite?: () => void;
}

export const RENTAL_TERMS_SECTIONS = [
  {
    code: 'A',
    titleBn: 'A. First Registered Location & 1-Time Address Change Policy',
    titleEn: 'A. First Registered Location & 1-Time Address Change Policy',
    itemsBn: [
      '১. Starlink Standard 4X ও Starlink Mini Rental Kit শুধুমাত্র প্রথম নিবন্ধিত লোকেশনে (First Registered Location) ব্যবহার করতে হবে।',
      '২. নিবন্ধিত লোকেশনের বাইরে ডিভাইসটি ব্যবহার করলে সংযোগ স্বয়ংক্রিয়ভাবে Restricted হয়ে যাবে।',
      '৩. সম্পূর্ণ রেন্টাল মেয়াদে নিবন্ধিত সার্ভিস অ্যাড্রেস সর্বোচ্চ একবার (১ বার) পরিবর্তন করা যাবে।',
      '৪. রেন্টাল কিটে রোমিংসহ (Roaming) অন্য কোনো প্যাকেজ ব্যবহার করা যাবে না — কেবল Residential এবং Residential Lite প্যাকেজই ব্যবহারযোগ্য।',
      '৫. ভুল বা ভুয়া ঠিকানা প্রদান করলে রেন্টাল অর্ডার বাতিল হতে পারে।',
    ],
    itemsEn: [
      '1. Starlink Standard 4X and Starlink Mini Rental Kits may ONLY be used at the first registered location.',
      '2. Using or moving the kit outside its registered location will cause the service to become Restricted.',
      '3. The registered service address can be changed only ONCE (1 time) throughout the rental.',
      '4. Roaming and all other non-eligible plans cannot be used — ONLY Residential Unlimited and Residential Lite are permitted.',
      '5. Orders containing false or unverifiable addresses will be cancelled.',
    ],
  },
  {
    code: 'B',
    titleBn: 'B. Starlink Rental Kit One-Time Charge & Ownership Policy',
    titleEn: 'B. Starlink Rental Kit One-Time Charge & Ownership Policy',
    itemsBn: [
      '১. Starlink Rental Kit (Standard 4X)-এর মোট অগ্রিম পেমেন্ট ৳৭,০০০ টাকা (৳৪,২০০ অ্যাক্টিভেশন চার্জ + ৳২,৮০০ শিপিং ফি)।',
      '২. Rental Kit-এর অগ্রিম পেমেন্ট ছাড়া অর্ডার কনফার্ম হয় না; কিটের স্থায়ী মালিকানা ক্রেতার কাছে হস্তান্তর হয় না।',
      '৩. সার্ভিস বন্ধ বা সাবস্ক্রিপশন বাতিল হলে সম্পূর্ণ ডিভাইস ফেরত দিতে হবে।',
      '৪. Rental Kit বিক্রি, হস্তান্তর, সাব-রেন্ট বা পরিবর্তন করা সম্পূর্ণ নিষিদ্ধ; ক্ষতিগ্রস্ত বা হারিয়ে গেলে নির্ধারিত ক্ষতিপূরণ প্রযোজ্য।',
    ],
    itemsEn: [
      '1. Starlink Rental Kit (Standard 4X) total advance payment is ৳7,000 (৳4,200 activation charge + ৳2,800 shipping fee).',
      '2. Hardware ownership does not transfer to the customer.',
      '3. The complete kit must be returned if service stops or subscription is cancelled.',
      '4. Selling, transferring, sub-renting, or modifying a Rental Kit is strictly prohibited; damage/loss penalties apply.',
    ],
  },
  {
    code: 'C',
    titleBn: 'C. Advance Payment Only (No COD) & Separate Monthly Subscription',
    titleEn: 'C. Advance Payment Only (No COD) & Separate Monthly Subscription',
    itemsBn: [
      '১. Starlink Rental Kit-এর মোট ৳৭,০০০ টাকা (৳৪,২০০ অ্যাক্টিভেশন + ৳২,৮০০ শিপিং) অগ্রিম অনলাইন পেমেন্ট (Bangla QR, NPSB ব্যাংক বা Card)-এর মাধ্যমে পরিশোধ করতে হবে।',
      '২. রেন্টাল কিট অর্ডারে Cash on Delivery (COD) প্রযোজ্য নয়। সফল অগ্রিম পেমেন্টের পর অর্ডার কনফার্ম হয়।',
      '৩. মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য (Residential Lite ৳৪,২০০/মাস বা Residential Unlimited ৳৬,০০০/মাস)।',
      '৪. নির্ধারিত তারিখের মধ্যে মাসিক সাবস্ক্রিপশন ফি পরিশোধ না করলে সংযোগ সাময়িকভাবে স্থগিত হবে।',
    ],
    itemsEn: [
      '1. The ৳7,000 advance payment (৳4,200 activation + ৳2,800 shipping) must be paid online via Bangla QR, NPSB Bank, or Card.',
      '2. Cash on Delivery (COD) is NOT available for Rental Kit orders. Orders confirm only after verified advance payment.',
      '3. Monthly Starlink subscription fees are separate (Residential Lite ৳4,200/mo or Residential Unlimited ৳6,000/mo).',
      '4. Failure to pay the monthly subscription fee on time may suspend service.',
    ],
  },
  {
    code: 'D',
    titleBn: 'D. Rental Kit Return Policy',
    titleEn: 'D. Rental Kit Return Policy',
    itemsBn: [
      '১. সার্ভিস বাতিল হলে নির্দিষ্ট সময়ের মধ্যে সম্পূর্ণ কিট (Dish, Router/Stand, Cable, Power Supply) ফেরত দিতে হবে।',
      '২. ডিভাইস ভালো অবস্থায় এবং সব এক্সেসরিজসহ ফেরত দিতে হবে।',
      '৩. ক্ষতিগ্রস্ত অবস্থায় ফেরত দিলে মেরামত বা প্রতিস্থাপন খরচ গ্রাহককে বহন করতে হবে।',
      '৪. নির্ধারিত সময়ে ফেরত না দিলে সম্পূর্ণ ডিভাইস চার্জ আরোপ হতে পারে।',
    ],
    itemsEn: [
      '1. Upon cancellation, the full kit (Dish, Router/Stand, Cable, Power Supply) must be returned within the required window.',
      '2. Hardware must be returned in good working condition with all included accessories.',
      '3. Customers are responsible for repair or replacement costs if hardware returns damaged.',
      '4. Failure to return the kit within the deadline may incur full retail device replacement charges.',
    ],
  },
  {
    code: 'E',
    titleBn: 'E. 5 TB Monthly Limit & Restricted Package Notice',
    titleEn: 'E. 5 TB Monthly Limit & Restricted Package Notice',
    itemsBn: [
      '১. Standard 4X ও Starlink Mini — উভয় রেন্টাল কিটে মাসে 5 TB-এর বেশি ব্যবহার করা যাবে না।',
      '২. রেন্টাল কিটে রোমিংসহ (Roaming) অন্য কোনো প্যাকেজ ব্যবহার করা যাবে না — শুধুমাত্র Residential ও Residential Lite প্যাকেজ ব্যবহারযোগ্য।',
      '৩. শুধুমাত্র প্রথম নিবন্ধিত লোকেশনে ব্যবহার করতে হবে; লোকেশনের বাইরে ব্যবহার করলে সার্ভিস Restricted হবে।',
      '৪. রেন্টাল চলাকালীন সর্বোচ্চ একবার (১ বার) অ্যাড্রেস পরিবর্তন করা যাবে।',
    ],
    itemsEn: [
      '1. Usage CANNOT exceed 5 TB per month on either Standard 4X or Starlink Mini Rental Kits.',
      '2. Roaming and all other packages are blocked — ONLY Residential Unlimited and Residential Lite plans can be used.',
      '3. Must be operated only at the first registered location; operating outside that location makes the kit/service Restricted.',
      '4. Registered service address may be changed ONCE (1 time) only.',
    ],
  },
  {
    code: 'F',
    titleBn: 'F. Restrictions & Payment Rules',
    titleEn: 'F. Restrictions & Payment Rules',
    itemsBn: [
      '• Starlink Rental Kit: ৳৭,০০০ মোট অগ্রিম (৳৪,২০০ অ্যাক্টিভেশন + ৳২,৮০০ শিপিং) — শুধুমাত্র অগ্রিম পেমেন্ট (COD প্রযোজ্য নয়); মালিকানা হস্তান্তর হয় না।',
      '• মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য।',
      '• মাসে 5 TB-এর বেশি ব্যবহার করা যাবে না।',
      '• প্রথম নিবন্ধিত লোকেশনের বাইরে ব্যবহার করলে সার্ভিস Restricted হবে (সর্বোচ্চ ১ বার অ্যাড্রেস পরিবর্তন)।',
      '• রোমিংসহ অন্য কোনো প্যাকেজ ব্যবহার করা যাবে না (শুধুমাত্র Residential ও Lite)।',
      '• অবৈধ রিসেল, সাব-রেন্ট বা অননুমোদিত হস্তান্তর সম্পূর্ণ নিষিদ্ধ।',
    ],
    itemsEn: [
      '• Starlink Rental Kit: ৳7,000 total advance (৳4,200 activation + ৳2,800 shipping) paid upfront online (no COD); hardware ownership does not transfer.',
      '• Monthly Starlink subscription fees are separate.',
      '• Cannot exceed 5 TB monthly data usage.',
      '• Operating outside the first registered location results in Restricted status (1-time address change only).',
      '• Roaming and other plans cannot be used — strictly Residential & Residential Lite only.',
      '• Illegal resale or unauthorized third-party transfer is strictly forbidden.',
    ],
  },
];

export const RENTAL_RESTRICTIONS_POLICY = [
  {
    num: '1',
    titleBn: '1. 5 TB Monthly Data Limit (৫ টিবি-এর বেশি নয়)',
    titleEn: '1. 5 TB Monthly Data Limit (Cannot Exceed 5 TB)',
    icon: Database,
    bodyBn:
      'Starlink Standard 4X এবং Starlink Mini রেন্টাল কিটে মাসে ৫ টিবি (5 TB)-এর বেশি ডেটা ব্যবহার করা যাবে না। 5 TB সীমা অতিক্রম করলে সংযোগ সীমিত বা স্থগিত হতে পারে।',
    bodyEn:
      'Usage on both Standard 4X and Starlink Mini Rental Kits cannot exceed 5 TB per month. Exceeding 5 TB in a billing cycle will trigger speed limits or suspension.',
  },
  {
    num: '2',
    titleBn: '2. First Registered Location Only & Restriction Outside Location',
    titleEn: '2. First Registered Location Only (Restricted Outside)',
    icon: Globe,
    bodyBn:
      'রেন্টাল কিট শুধুমাত্র প্রথম নিবন্ধিত লোকেশনে ব্যবহার করা যাবে। প্রথম নিবন্ধিত লোকেশনের বাইরে কিট চালু বা ব্যবহার করলে সার্ভিস স্বয়ংক্রিয়ভাবে Restricted হয়ে যাবে।',
    bodyEn:
      'Rental Kits may ONLY be used at the first registered service location. Powering on or operating outside the registered location causes the connection to become Restricted.',
  },
  {
    num: '3',
    titleBn: '3. Only 1-Time Address Change Allowed (একবার অ্যাড্রেস পরিবর্তন)',
    titleEn: '3. Only 1-Time Address Change Allowed',
    icon: MapPin,
    bodyBn:
      'রেন্টাল সাবস্ক্রিপশন চলাকালীন গ্রাহক তার নিবন্ধিত ঠিকানা সর্বোচ্চ একবার (১ বার) পরিবর্তন করতে পারবেন। দ্বিতীয়বার ঠিকানা পরিবর্তনের কোনো সুযোগ নেই।',
    bodyEn:
      'Customers may change their registered service address ONLY ONCE (1 time) during the rental term. No further address changes are permitted afterward.',
  },
  {
    num: '4',
    titleBn: '4. Package & Roaming Restriction (Only Residential & Lite)',
    titleEn: '4. Eligible Packages: Residential & Lite Only (No Roaming)',
    icon: ShieldAlert,
    listBn: [
      '• রোমিং (Roaming) সহ অন্য কোনো প্যাকেজ ব্যবহার করা যাবে না।',
      '• শুধুমাত্র Residential Unlimited (৳৬,০০০/মাস) এবং Residential Lite (৳৪,২০০/মাস) ব্যবহারযোগ্য।',
      '• মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য।',
      '• প্রথম নিবন্ধিত লোকেশনের বাইরে ব্যবহার করলে সার্ভিস Restricted হবে।',
      '• রেন্টাল কিটে Pause অপশন ও অবৈধ হস্তান্তর প্রযোজ্য নয়।',
    ],
    listEn: [
      '• Roaming and all other service packages cannot be used on Rental Kits.',
      '• ONLY Residential Unlimited (৳6,000/mo) and Residential Lite (৳4,200/mo) plans are eligible.',
      '• Monthly Starlink subscription fees are separate.',
      '• Operating outside the first registered location results in Restricted status.',
      '• Service Pause, resale, or third-party transfer is prohibited.',
    ],
  },
  {
    num: '5',
    titleBn: '5. Starlink Rental Kit — ৳7,000 Advance (৳4,200 Activation + ৳2,800 Shipping · No COD)',
    titleEn: '5. Starlink Rental Kit — ৳7,000 Advance (৳4,200 Activation + ৳2,800 Shipping · No COD)',
    icon: ShieldCheck,
    listBn: [
      '• Starlink Rental Kit-এর মোট অগ্রিম ৳৭,০০০ টাকা (৳৪,২০০ অ্যাক্টিভেশন চার্জ + ৳২,৮০০ শিপিং ফি)।',
      '• কিটের মালিকানা ক্রেতার কাছে হস্তান্তর হয় না।',
      '• শুধুমাত্র অগ্রিম অনলাইন পেমেন্ট — রেন্টাল কিটে COD প্রযোজ্য নয়।',
      '• মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য (Lite ৳৪,২০০/মাস বা Unlimited ৳৬,০০০/মাস)।',
      '• সার্ভিস বন্ধ করলে সম্পূর্ণ কিট ফেরত দেওয়া বাধ্যতামূলক।',
    ],
    listEn: [
      '• Starlink Rental Kit requires ৳7,000 total advance (৳4,200 activation charge + ৳2,800 shipping fee).',
      '• Hardware ownership does not transfer to the customer.',
      '• Advance online payment ONLY — COD is not available for Rental Kits.',
      '• Monthly Starlink subscription fees are separate (Lite ৳4,200/mo or Unlimited ৳6,000/mo).',
      '• Returning the complete hardware kit is mandatory upon service cancellation.',
    ],
  },
];

export const RentalPolicyPage: React.FC<RentalPolicyPageProps> = ({ onBackToMainSite }) => {
  const { language, t3 } = useGeoLanguage();
  const { rentalKitPrice } = useCentralPricing();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
      <SiteHeader sectionLabel="Rental Policy" onBackToMainSite={onBackToMainSite} />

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
              <a href="/Legal#rental-activation" className="hover:text-cyan-300 hover:underline underline-offset-4">
                {t3('রেন্টাল ও অ্যাক্টিভেশন', 'ငှားရမ်းခြင်းနှင့် စတင်အသုံးပြုမှု', 'Rental & Activation')}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-500">/</li>
            <li aria-current="page" className="text-white font-semibold">
              {t3('রেন্টাল শর্তাবলি ও প্রশ্নোত্তর', 'ငှားရမ်းခြင်း စည်းကမ်းအပြည့်အစုံ', 'Full Rental Terms & FAQ')}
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

        {/* Title & Compact Summary Chips */}
        <header className="space-y-4 pb-6 border-b border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-slate-400">
            <span>DEV SPARK SOFT LIMITED · RENTAL POLICY</span>
            <span>2026</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight font-display">
            {t3(
              'Starlink Rental Kit – নীতিমালা ও শর্তাবলি',
              'Starlink ငှားရမ်းခြင်း – မူဝါဒနှင့် စည်းကမ်းများ',
              'Starlink Rental Kit – Policy & Rules'
            )}
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 font-semibold text-cyan-300">
              {language === 'en' ? `${formatBdt(rentalKitPrice)} Advance · No COD` : `${formatBdtBn(rentalKitPrice)} অগ্রিম · COD নেই`}
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-slate-200">
              {language === 'en' ? '5 TB/mo Limit' : '৫ TB/মাস লিমিট'}
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-slate-200">
              {language === 'en' ? '1-Time Address Change' : '১ বার ঠিকানা পরিবর্তন'}
            </span>
            <span className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3 py-1.5 text-slate-200">
              {language === 'en' ? 'Residential / Lite Only' : 'শুধুমাত্র Residential ও Lite'}
            </span>
          </div>
        </header>

        {/* Part 1: Full Restriction & Usage Policy (1–6) */}
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
              Part 01 · Restriction &amp; Compliance Rules
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {t3(
                'ব্যবহারের সীমাবদ্ধতা, শিপিং ও লোকেশন নীতিমালা (১–৬)',
                'အသုံးပြုမှု ကန့်သတ်ချက်နှင့် မူဝါဒများ (၁–၆)',
                'Usage Restrictions, Shipping & Location Policy (1–6)'
              )}
            </h2>
          </div>

          <div className="space-y-2.5">
            {RENTAL_RESTRICTIONS_POLICY.map((section) => {
              const IconComp = section.icon;
              return (
                <details
                  key={section.num}
                  className="group bg-[#0b0f17] border border-slate-800 rounded-xl overflow-hidden"
                >
                  <summary className="flex items-center justify-between gap-3 p-4 sm:p-5 cursor-pointer list-none hover:bg-slate-900/50 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <IconComp className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                      <h3 className="text-sm sm:text-base font-bold text-white truncate">
                        {language === 'en' ? section.titleEn : section.titleBn}
                      </h3>
                    </div>
                    <ChevronDown
                      className="w-4 h-4 text-slate-400 group-open:rotate-180 group-open:text-cyan-300 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5 border-t border-slate-800/70">
                    {'bodyBn' in section && section.bodyBn && (
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {language === 'en' ? section.bodyEn : section.bodyBn}
                      </p>
                    )}

                    {'listBn' in section && section.listBn && (
                      <ul className="space-y-2 text-sm text-slate-300 leading-relaxed">
                        {(language === 'en' ? section.listEn! : section.listBn).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}

            {/* 6. Checkout Warning */}
            <details className="group bg-[#0f1623] border border-amber-500/30 rounded-xl overflow-hidden">
              <summary className="flex items-center justify-between gap-3 p-4 sm:p-5 cursor-pointer list-none">
                <div className="flex items-center gap-3 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm sm:text-base font-bold text-amber-300 truncate">
                    6. Checkout Warning (গুরুত্বপূর্ণ সতর্কতা)
                  </h3>
                </div>
                <ChevronDown
                  className="w-4 h-4 text-amber-300/80 group-open:rotate-180 transition-transform shrink-0"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5 border-t border-slate-800/70">
                <p className="text-sm text-slate-200 leading-relaxed">
                  {language === 'en'
                    ? `Starlink Rental Kits (Standard 4X & Starlink Mini) require a ${formatBdt(rentalKitPrice)} One-Time Charge paid via Bangla QR (COD is unavailable). Hardware ownership is not transferred, and monthly Starlink subscription fees are separate. Strict limits: 5 TB/month max, only works at the first registered location (outside use triggers Restricted status), no Roaming or other packages, and address change allowed once (1x) only.`
                    : `গুরুত্বপূর্ণ সতর্কতা: Starlink Rental Kit-এর এককালীন চার্জ ${formatBdtBn(rentalKitPrice)} টাকা (শুধুমাত্র Bangla QR-এ প্রদেয়; COD প্রযোজ্য নয়)। কিটের মালিকানা ক্রেতার কাছে হস্তান্তর হয় না এবং মাসিক Starlink সাবস্ক্রিপশন ফি আলাদাভাবে প্রযোজ্য। শর্ত: মাসে ৫ টিবি-এর বেশি ব্যবহার করা যাবে না, প্রথম নিবন্ধিত লোকেশনের বাইরে ব্যবহার করলে সার্ভিস Restricted হবে, রোমিংসহ অন্য কোনো প্যাকেজ ব্যবহার করা যাবে না (কেবল Residential ও Lite), এবং অ্যাড্রেস সর্বোচ্চ ১ বার পরিবর্তন করা যাবে।`}
                </p>
              </div>
            </details>
          </div>
        </section>

        {/* Part 2: Full Rental Terms and Conditions (A–F) */}
        <section className="space-y-4 pt-2">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {t3(
                'পূর্ণাঙ্গ রেন্টাল শর্তাবলি (A–F)',
                'အပြည့်အစုံ ငှားရမ်းခြင်း စည်းကမ်းချက်များ (A–F)',
                'Full Rental Terms (A–F)'
              )}
            </h2>
          </div>

          <div className="space-y-2.5">
            {RENTAL_TERMS_SECTIONS.map((sec) => (
              <details
                key={sec.code}
                className="group bg-[#0b0f17] border border-slate-800 rounded-xl overflow-hidden"
              >
                <summary className="flex items-center justify-between gap-3 p-4 sm:p-5 cursor-pointer list-none hover:bg-slate-900/50 transition-colors">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    {language === 'en' ? sec.titleEn : sec.titleBn}
                  </h3>
                  <ChevronDown
                    className="w-4 h-4 text-slate-400 group-open:rotate-180 group-open:text-cyan-300 transition-transform shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5 border-t border-slate-800/70">
                  <ul className="space-y-2 text-sm text-slate-300 leading-relaxed">
                    {(language === 'en' ? sec.itemsEn : sec.itemsBn).map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </div>
        </section>

        <RentalFaqSection id="policy-rental-faq" showSearch={false} />

        {/* Bottom Actions */}
        <div className="p-5 sm:p-6 rounded-xl bg-[#0b0f17] border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              {t3(
                `Starlink Rental Kit (${formatBdtBn(rentalKitPrice)} এককালীন চার্জ) অর্ডার করতে প্রস্তুত?`,
                `Starlink Rental Kit (${formatBdt(rentalKitPrice)} တစ်ကြိမ်သာ) မှာယူရန် အဆင်သင့်ဖြစ်ပြီလား?`,
                `Ready to Order a Starlink Rental Kit (${formatBdt(rentalKitPrice)} One-Time Charge)?`
              )}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              {t3(
                `Starlink Rental Kit — ${formatBdtBn(rentalKitPrice)} এককালীন চার্জ (Bangla QR, COD নেই) · মালিকানা হস্তান্তর হয় না · মাসিক সাবস্ক্রিপশন ফি আলাদা · 5 TB লিমিট · ১ বার অ্যাড্রেস পরিবর্তন।`,
                `Starlink Rental Kit — ${formatBdt(rentalKitPrice)} (Bangla QR) · ပိုင်ဆိုင်မှု မလွှဲပြောင်းပါ · လစဉ် Subscription သီးခြား · 5 TB ကန့်သတ်။`,
                `Starlink Rental Kit — ${formatBdt(rentalKitPrice)} One-Time Charge (Bangla QR Only, no COD) · Ownership not transferred · Monthly subscription separate · 5 TB limit · 1-time address change.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="/rental"
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
            >
              <span>{t3('রেন্টাল চেকআউট ও প্রাপ্যতা যাচাই', 'ရရှိနိုင်မှု စစ်ဆေးရန်', 'Check Availability & Rent')}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="/kits"
              className="min-h-[44px] px-4 py-2.5 rounded-lg bg-transparent hover:bg-slate-800 border border-slate-700 text-white font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t3('কেনার কিটসমূহ দেখুন', 'ဝယ်ယူရန် ကြည့်ရှုမည်', 'Browse Purchase Kits')}</span>
            </a>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RentalPolicyPage;
