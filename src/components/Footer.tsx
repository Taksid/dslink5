import React, { useState } from 'react';
import { ChevronDown, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useGeoLanguage } from '../lib/geoLanguage';
import {
  PUBLISHED_SEO_LOCALES,
  PublishedSeoLanguage,
  buildLocalePath,
} from '../lib/localeRouting';
import { buildCountryRetailerPath, parsePublicRetailerRoute } from '../data/isoCountries';
import { DSLinkLogo } from './DSLinkLogo';
import { BrandLogoStrip } from './BrandLogo';
import { ViewModeSwitcher } from './ViewModeSwitcher';
import { useViewMode } from '../lib/viewMode';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2';

export function Footer() {
  const { language, setLanguage, t3 } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
  const [openMobileGroup, setOpenMobileGroup] = useState<'shop' | 'retailer' | null>(null);

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const currentPathname =
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/';

  const getLanguageHref = (targetLang: PublishedSeoLanguage): string => {
    const retailerMatch = parsePublicRetailerRoute(currentPathname);
    if (retailerMatch?.kind === 'country' && retailerMatch.country) {
      const mapped = targetLang === 'zh-CN' ? 'zh' : targetLang;
      if (retailerMatch.country.supportedLangs.includes(mapped)) {
        return buildCountryRetailerPath(retailerMatch.country.slug, mapped);
      }
      return currentPathname;
    }
    return buildLocalePath(currentPathname, targetLang);
  };

  const handleLanguageSelect = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetLang: PublishedSeoLanguage,
    targetHref: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setLanguage(targetLang, true);
    if (typeof window !== 'undefined') {
      const targetWithSearch = `${targetHref}${window.location.search || ''}${window.location.hash || ''}`;
      if (targetHref !== window.location.pathname) {
        window.history.pushState({}, '', targetWithSearch);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  const toggleGroup = (group: 'shop' | 'retailer') => {
    setOpenMobileGroup((prev) => (prev === group ? null : group));
  };

  const shopLinks = [
    {
      label: t3('স্টারলিংক কিটস', 'Starlink စက်များ', 'Starlink Kits'),
      href: hrefFor('/kits'),
    },
    {
      label: t3('রেন্টাল কিটস', 'ငှားရမ်းစက်များ', 'Rental Kits'),
      href: hrefFor('/rental'),
    },
    {
      label: t3('Starlink টপ-আপ (১০% ছাড়)', 'Starlink Top Up (10% Off)', 'Top Up Starlink (10% Off)'),
      href: hrefFor('/top-up-starlink'),
    },
    {
      label: t3('রোমিং প্যাকেজ', 'Roaming ပက်ကေ့ချ်များ', 'Roaming Packages'),
      href: hrefFor('/roaming-packages'),
    },
    {
      label: t3('বিশ্বব্যাপী ডেলিভারি', 'ကမ္ဘာတစ်ဝှမ်း ပို့ဆောင်ရေး', 'Worldwide Delivery'),
      href: hrefFor('/worldwide-delivery'),
    },
    {
      label: t3('অর্ডার ট্র্যাক করুন', 'မှာယူမှု စစ်ဆေးရန်', 'Track Order'),
      href: hrefFor('/track'),
    },
    {
      label: t3('কাস্টমার ড্যাশবোর্ড', 'အကောင့် ဒက်ရှ်ဘုတ်', 'Customer Dashboard'),
      href: hrefFor('/account'),
    },
    {
      label: t3('WiFi Billing', 'WiFi Billing', 'WiFi Billing'),
      href: '/wifibill',
    },
  ];

  const retailerLinks = [
    {
      label: t3('রিসেলার আবেদন', 'Reseller လျှောက်ထားရန်', 'Reseller Application'),
      href: '/retailer#retailer-apply-form',
    },
    {
      label: t3('অথোরাইজড রিটেইলার অনুসন্ধান', 'တရားဝင်လက်လီ စုံစမ်းရန်', 'Authorized Retailer Inquiry'),
      href: '/retailer?inquiry=authorized-retailer#retailer-apply-form',
    },
    {
      label: t3('বিজনেস পার্টনারশিপ', 'စီးပွားရေး မိတ်ဖက်', 'Business Partnership'),
      href: '/retailer?inquiry=business-partnership#retailer-apply-form',
    },
    {
      label: t3('রিটেইলার পোর্টাল', 'Retailer ပေါ်တယ်', 'Retailer Portal'),
      href: '/retailer/portal',
    },
  ];

  return (
    <footer
      aria-label="Site footer"
      className="mt-16 border-t border-slate-800 bg-[#04070c] text-slate-300 relative overflow-x-clip safe-bottom"
    >
      <div className={`max-w-6xl mx-auto px-4 sm:px-6 pt-10 ${isForcedMobileOnDesktop ? 'pb-12' : 'pb-20 lg:pb-10'}`}>
        {/* Main 4-Group Grid */}
        <div
          className={`grid grid-cols-1 ${
            isForcedMobileOnDesktop ? 'gap-y-2' : 'md:grid-cols-12 gap-y-2 md:gap-y-0 md:gap-x-8'
          } pb-8`}
        >
          {/* Group 1: Brand & Support (Always visible first on mobile and desktop) */}
          <div
            className={`${
              isForcedMobileOnDesktop ? 'pb-6 border-b border-slate-800/80' : 'md:col-span-4 pb-6 md:pb-0 border-b border-slate-800/80 md:border-b-0'
            } min-w-0 space-y-4`}
          >
            <a
              href={hrefFor('/')}
              aria-label="DEVSPARK LINK Home"
              className={`inline-flex items-center rounded ${FOCUS_RING}`}
            >
              <DSLinkLogo
                variant="wordmark"
                label="DEVSPARK LINK"
                subtitle="DEV SPARK SOFT LIMITED"
                theme="dark"
                size="md"
              />
            </a>

            <div className="space-y-1 text-xs sm:text-sm leading-relaxed text-slate-300 max-w-sm">
              <p className="text-slate-200">
                {t3(
                  'DS Softbank Corp. (প্যারেন্ট কোম্পানি: DEV SPARK SOFT LIMITED) বাংলাদেশে DSLink সাব-ব্র্যান্ডের মাধ্যমে পরিচালিত হয়।',
                  'DS Softbank Corp. (မိခင်ကုမ္ပဏီ: DEV SPARK SOFT LIMITED) သည် ဘင်္ဂလားဒေ့ရှ်တွင် DSLink အမှတ်တံဆိပ်ဖြင့် လုပ်ကိုင်ဆောင်ရွက်ပါသည်။',
                  'DS Softbank Corp. is associated with DEV SPARK SOFT LIMITED and operates in Bangladesh through the DSLink brand.'
                )}
              </p>
              <p className="text-slate-400">
                {t3(
                  'Starlink হার্ডওয়্যার বিক্রয়, রেন্টাল ও বিশ্বব্যাপী শিপিং · টেকনোলজি ব্র্যান্ড: DevSpark Soft।',
                  'Starlink စက်ပစ္စည်း ရောင်းချခြင်း၊ ငှားရမ်းခြင်းနှင့် ကမ္ဘာတစ်ဝှမ်း ပို့ဆောင်ခြင်း · နည်းပညာအမှတ်တံဆိပ်: DevSpark Soft။',
                  'Starlink hardware sales, rentals & global logistics · Technology Brand: DevSpark Soft.'
                )}
              </p>
            </div>

            <address className="not-italic space-y-1 text-xs sm:text-sm text-slate-200">
              <a
                href="https://wa.me/8801326370218"
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 min-h-[44px] md:min-h-0 md:py-1 text-slate-200 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
              >
                <Phone className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>
                  WhatsApp: <strong className="text-white font-semibold">+880 1326-370218</strong>
                </span>
              </a>
              <div>
                <a
                  href="mailto:support@devsparksoft.com.bd"
                  className={`inline-flex items-center gap-2 min-h-[44px] md:min-h-0 md:py-1 text-slate-200 hover:text-cyan-300 transition-colors break-all rounded ${FOCUS_RING}`}
                >
                  <Mail className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span>support@devsparksoft.com.bd</span>
                </a>
              </div>
              <div className="inline-flex items-center gap-2 py-1 text-slate-300">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>{t3('ঢাকা, বাংলাদেশ', 'ဒါကာ၊ ဘင်္ဂလားဒေ့ရှ်', 'Dhaka, Bangladesh')}</span>
              </div>
            </address>

            {/* Social Row: Facebook, Instagram, Telegram in one compact row */}
            <div
              className="flex flex-wrap items-center gap-2 pt-1"
              data-testid="footer-social-contacts"
            >
              <a
                href="https://www.facebook.com/share/1AM85YcqNL/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Facebook"
                data-testid="footer-facebook-contact"
                className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded-md border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 hover:text-cyan-200 text-slate-200 transition-colors text-xs font-medium ${FOCUS_RING}`}
              >
                <svg className="w-3.5 h-3.5 shrink-0 fill-current text-cyan-400" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
                <span>Facebook</span>
              </a>

              <a
                href="https://www.instagram.com/dslinkbd?evlk=MXRiYzMzdndqeHNzNg%3D%3D&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Instagram"
                data-testid="footer-instagram-contact"
                className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded-md border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 hover:text-cyan-200 text-slate-200 transition-colors text-xs font-medium ${FOCUS_RING}`}
              >
                <svg className="w-3.5 h-3.5 shrink-0 fill-current text-cyan-400" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span>Instagram</span>
              </a>

              <a
                href="https://t.me/profwht"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Telegram"
                data-testid="footer-telegram-contact"
                className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded-md border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 hover:text-cyan-200 text-slate-200 transition-colors text-xs font-medium ${FOCUS_RING}`}
              >
                <svg className="w-3.5 h-3.5 shrink-0 fill-current text-cyan-400" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                <span>Telegram</span>
              </a>
            </div>
          </div>

          {/* Group 2: Shop & Orders (Expandable on mobile, open column on desktop) */}
          <nav
            aria-label={t3('শপ ও অর্ডার', 'စတိုးနှင့် အမှာစာများ', 'Shop & Orders')}
            className={`${
              isForcedMobileOnDesktop ? 'border-b border-slate-800/80' : 'md:col-span-3 border-b border-slate-800/80 md:border-b-0'
            } min-w-0`}
          >
            <h3 className={`${isForcedMobileOnDesktop ? 'hidden' : 'hidden md:block'} text-sm font-semibold text-white tracking-wide mb-3`}>
              {t3('শপ ও অর্ডার', 'စတိုးနှင့် အမှာစာများ', 'Shop & Orders')}
            </h3>
            <button
              type="button"
              onClick={() => toggleGroup('shop')}
              aria-expanded={openMobileGroup === 'shop'}
              aria-controls="footer-group-shop"
              className={`${isForcedMobileOnDesktop ? 'flex' : 'md:hidden flex'} w-full min-h-[48px] py-3 items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer rounded ${FOCUS_RING}`}
            >
              <span>{t3('শপ ও অর্ডার', 'စတိုးနှင့် အမှာစာများ', 'Shop & Orders')}</span>
              <ChevronDown
                className={`w-4 h-4 text-cyan-400 shrink-0 transition-transform ${
                  openMobileGroup === 'shop' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <ul
              id="footer-group-shop"
              className={`${
                openMobileGroup === 'shop' ? 'block pb-4' : 'hidden'
              } ${isForcedMobileOnDesktop ? '' : 'md:block'} space-y-1 text-sm text-slate-300`}
            >
              {shopLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1.5 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Group 3: Retailer & Partners (Expandable on mobile, open column on desktop) */}
          <nav
            aria-label={t3('রিটেইলার ও পার্টনার', 'လက်လီနှင့် မိတ်ဖက်များ', 'Retailer & Partners')}
            className={`${
              isForcedMobileOnDesktop ? 'border-b border-slate-800/80' : 'md:col-span-3 border-b border-slate-800/80 md:border-b-0'
            } min-w-0`}
          >
            <h3 className={`${isForcedMobileOnDesktop ? 'hidden' : 'hidden md:block'} text-sm font-semibold text-white tracking-wide mb-3`}>
              {t3('রিটেইলার ও পার্টনার', 'လက်လီနှင့် မိတ်ဖက်များ', 'Retailer & Partners')}
            </h3>
            <button
              type="button"
              onClick={() => toggleGroup('retailer')}
              aria-expanded={openMobileGroup === 'retailer'}
              aria-controls="footer-group-retailer"
              className={`${isForcedMobileOnDesktop ? 'flex' : 'md:hidden flex'} w-full min-h-[48px] py-3 items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer rounded ${FOCUS_RING}`}
            >
              <span>{t3('রিটেইলার ও পার্টনার', 'လက်လီနှင့် မိတ်ဖက်များ', 'Retailer & Partners')}</span>
              <ChevronDown
                className={`w-4 h-4 text-cyan-400 shrink-0 transition-transform ${
                  openMobileGroup === 'retailer' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <ul
              id="footer-group-retailer"
              className={`${
                openMobileGroup === 'retailer' ? 'block pb-4' : 'hidden'
              } ${isForcedMobileOnDesktop ? '' : 'md:block'} space-y-1 text-sm text-slate-300`}
            >
              {retailerLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1.5 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Group 4: Legal & Company (Always visible on mobile and desktop) */}
          <nav
            aria-label={t3('আইনগত তথ্য ও কোম্পানি', 'ဥပဒေနှင့် ကုမ္ပဏီ', 'Legal & Company')}
            className={`${isForcedMobileOnDesktop ? 'pt-3' : 'md:col-span-2 pt-3 md:pt-0'} min-w-0`}
          >
            <h3 className="text-sm font-semibold text-white tracking-wide mb-2 md:mb-3">
              {t3('আইনগত তথ্য ও কোম্পানি', 'ဥပဒေနှင့် ကုမ္ပဏီ', 'Legal & Company')}
            </h3>
            <ul className="space-y-1 text-sm text-slate-300">
              <li>
                <a
                  href={hrefFor('/Legal')}
                  data-testid="footer-legal-link"
                  className={`flex items-center min-h-[44px] md:min-h-0 md:py-1.5 font-medium text-cyan-300 hover:text-cyan-200 transition-colors rounded ${FOCUS_RING}`}
                >
                  {t3('আইনগত তথ্য ও নীতিমালা', 'ဥပဒေနှင့် မူဝါဒများ', 'Legal & Policies')}
                </a>
              </li>
              <li>
                <a
                  href={hrefFor('/company-profile')}
                  data-testid="footer-company-profile-link"
                  className={`flex items-center min-h-[44px] md:min-h-0 md:py-1.5 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                >
                  {t3(
                    'কোম্পানি প্রোফাইল (DS Softbank Corp.)',
                    'ကုမ္ပဏီ ပရိုဖိုင် (DS Softbank Corp.)',
                    'Company Profile (DS Softbank Corp.)'
                  )}
                </a>
              </li>
            </ul>
          </nav>
        </div>

        {/* Supported Payment & Delivery Partners (Logo.dev Brand Logos + Semantic Generic Icons) */}
        <div className="pt-6 pb-6 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-2 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {t3('সমর্থিত পেমেন্ট মাধ্যম', 'ပံ့ပိုးထားသော ငွေပေးချေမှုများ', 'Accepted Payment Methods')}
            </div>
            <BrandLogoStrip
              brands={['bkash', 'nagad', 'rocket', 'upay', 'visa', 'mastercard', 'amex']}
              genericMethods={[
                { id: 'bangla-qr', label: 'Bangla QR' },
                { id: 'bank-transfer', label: 'NPSB Bank' },
                { id: 'cod', label: 'COD (BD)' },
              ]}
              size="xs"
              surface="dark"
              ariaLabel="Accepted Payment Methods"
            />
          </div>
          <div className="lg:col-span-5 space-y-2 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {t3('ডেলিভারি কুরিয়ার পার্টনার', 'ပို့ဆောင်ရေး မိတ်ဖက်များ', 'Delivery Partners')}
            </div>
            <BrandLogoStrip
              brands={['steadfast', 'pathao', 'dhl', 'fedex']}
              size="xs"
              surface="dark"
              showLabels
              ariaLabel="Delivery Partners"
            />
          </div>
        </div>

        {/* Clean Bottom Row: Copyright, Registration Info, Compact 4-Language Selector */}
        <div className="pt-6 border-t border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs text-slate-400">
          <div className="space-y-1 min-w-0">
            <p className="text-slate-300">
              © 2026 <strong className="text-white font-semibold">DS Softbank Corp.</strong> &amp;{' '}
              <strong className="text-white font-semibold">DSLink</strong> (Parent Company:{' '}
              <strong className="text-white font-semibold">DEV SPARK SOFT LIMITED</strong> · Technology Brand:{' '}
              <strong className="text-white font-semibold">DevSpark Soft</strong>). All rights reserved.
            </p>
            <p className="text-slate-400 font-mono text-[11px] sm:text-xs break-words">
              Trade License: <span className="text-slate-200">DNCC/037306</span> · USA Registration:{' '}
              <a
                href="https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-200 hover:text-cyan-300 underline underline-offset-2"
              >
                Alaska Entity #10237739
              </a>{' '}
              ·{' '}
              <a
                href="https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
              >
                Starlink Business Profile
              </a>
            </p>
          </div>

          {/* Compact Display Mode & Language Switchers */}
          <div className="flex flex-wrap items-center gap-3">
            <ViewModeSwitcher />

            <div
              role="navigation"
              aria-label={t3('ভাষা নির্বাচন', 'ဘာသာစကား ရွေးချယ်ရန်', 'Language selector')}
              data-testid="footer-language-switcher"
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="inline-flex items-center gap-1 text-slate-400 mr-1" aria-hidden="true">
                <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              </span>
              {PUBLISHED_SEO_LOCALES.map((loc) => {
                const isActive = language === loc.code;
                const targetHref = getLanguageHref(loc.code);
                return (
                  <a
                    key={loc.code}
                    href={targetHref}
                    hrefLang={loc.hreflang}
                    lang={loc.htmlLang}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={(e) => handleLanguageSelect(e, loc.code, targetHref)}
                    className={`inline-flex items-center justify-center min-h-[40px] md:min-h-[32px] px-2.5 py-1 rounded-md border text-xs transition-colors ${FOCUS_RING} ${
                      isActive
                        ? 'border-cyan-400/70 bg-cyan-400/15 text-cyan-200 font-semibold'
                        : 'border-slate-800 bg-[#0b0f17] text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {loc.label}
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
