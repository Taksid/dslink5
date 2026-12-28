import React, { useState } from 'react';
import { ChevronDown, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useGeoLanguage } from '../lib/geoLanguage';
import {
  buildLocalePath,
  isPublishedSeoLanguage,
  PublishedSeoLanguage,
} from '../lib/localeRouting';
import { AppLanguage } from '../lib/i18n';
import { buildCountryRetailerPath, parsePublicRetailerRoute } from '../data/isoCountries';
import { DSLinkLogo } from './DSLinkLogo';
import { BrandLogoStrip } from './BrandLogo';
import { ViewModeSwitcher } from './ViewModeSwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { useViewMode } from '../lib/viewMode';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2';

type FooterAccordionGroup = 'shop' | 'retailer' | 'delivery' | 'company' | null;

const FOOTER_LANGUAGES: Array<{ code: AppLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ar', label: 'العربية' },
  { code: 'zh-CN', label: '中文' },
];

export function Footer() {
  const { language, setLanguage, t3 } = useGeoLanguage();
  const { isForcedMobileOnDesktop } = useViewMode();
  const [openMobileGroup, setOpenMobileGroup] = useState<FooterAccordionGroup>(null);

  const hrefFor = (path: string) => buildLocalePath(path, language);
  const currentPathname =
    typeof window !== 'undefined' ? window.location.pathname || '/' : '/';

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value as AppLanguage;
    setLanguage(selected, true);

    if (typeof window === 'undefined') return;

    if (isPublishedSeoLanguage(selected)) {
      const seoLang = selected as PublishedSeoLanguage;
      const retailerMatch = parsePublicRetailerRoute(currentPathname);
      let targetHref: string;
      if (retailerMatch?.kind === 'country' && retailerMatch.country) {
        const mapped = seoLang === 'zh-CN' ? 'zh' : seoLang;
        targetHref = retailerMatch.country.supportedLangs.includes(mapped)
          ? buildCountryRetailerPath(retailerMatch.country.slug, mapped)
          : currentPathname;
      } else {
        targetHref = buildLocalePath(currentPathname, seoLang);
      }
      const targetWithSearch = `${targetHref}${window.location.search || ''}${window.location.hash || ''}`;
      if (targetHref !== window.location.pathname) {
        window.history.pushState({}, '', targetWithSearch);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  const toggleGroup = (group: Exclude<FooterAccordionGroup, null>) => {
    setOpenMobileGroup((prev) => (prev === group ? null : group));
  };

  const dropdownLanguages =
    language === 'my'
      ? [...FOOTER_LANGUAGES, { code: 'my' as AppLanguage, label: 'မြန်မာ' }]
      : FOOTER_LANGUAGES;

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
      label: t3('অথোরাইজড রিটেইলার', 'တရားဝင်လက်လီ', 'Authorized Retailer'),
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

  const isMobileStack = isForcedMobileOnDesktop;

  return (
    <footer
      aria-label="Site footer"
      className="mt-10 sm:mt-14 border-t border-slate-800 bg-[#04070c] text-slate-300 relative overflow-x-clip safe-bottom"
    >
      <div
        className={`max-w-6xl mx-auto px-3.5 sm:px-6 pt-7 sm:pt-10 ${
          isMobileStack ? 'pb-24' : 'pb-24 md:pb-10'
        }`}
      >
        {/* Top Section: Brand + Links + Collapsible Company Profile */}
        <div
          className={`grid grid-cols-1 ${
            isMobileStack
              ? 'gap-y-1'
              : 'md:grid-cols-12 gap-y-1 md:gap-y-0 md:gap-x-8'
          } pb-5`}
        >
          {/* Brand & Compact Contact Row */}
          <div
            className={`${
              isMobileStack
                ? 'pb-5 border-b border-slate-800/80'
                : 'md:col-span-4 pb-5 md:pb-0 border-b border-slate-800/80 md:border-b-0'
            } min-w-0 space-y-3`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <a
                href={hrefFor('/')}
                aria-label="DSLink Home"
                className={`inline-flex items-center rounded ${FOCUS_RING}`}
              >
                <DSLinkLogo
                  variant="wordmark"
                  label="DSLink"
                  subtitle="DEVSPARK LINK"
                  theme="dark"
                  size="sm"
                />
              </a>
              <PWAInstallButton variant="inline" appName="DSLink" />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              {t3(
                'Starlink হার্ডওয়্যার, রেন্টাল ও বিশ্বব্যাপী ডেলিভারি।',
                'Starlink hardware, rental & worldwide delivery.',
                'Connect Beyond Limits — Starlink kits, rentals & global delivery.'
              )}
            </p>

            {/* Compact Contact + Social Icon Actions */}
            <address className="not-italic flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              <a
                href="https://wa.me/8801326370218"
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[30px] text-slate-200 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
              >
                <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span className="font-medium tabular-nums">+880 1326-370218</span>
              </a>
              <a
                href="mailto:support@devsparksoft.com.bd"
                className={`inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[30px] text-slate-300 hover:text-cyan-300 transition-colors rounded break-all ${FOCUS_RING}`}
              >
                <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>support@devsparksoft.com.bd</span>
              </a>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>{t3('ঢাকা, বাংলাদেশ', 'ဒါကာ', 'Dhaka, BD')}</span>
              </span>
            </address>

            <div
              className="flex items-center gap-2 pt-0.5"
              data-testid="footer-social-contacts"
            >
              <a
                href="https://www.facebook.com/share/1AM85YcqNL/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Facebook"
                data-testid="footer-facebook-contact"
                className={`inline-flex items-center justify-center w-10 h-10 md:w-8 md:h-8 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 transition-colors ${FOCUS_RING}`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/dslinkbd?evlk=MXRiYzMzdndqeHNzNg%3D%3D&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Instagram"
                data-testid="footer-instagram-contact"
                className={`inline-flex items-center justify-center w-10 h-10 md:w-8 md:h-8 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 transition-colors ${FOCUS_RING}`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>
              <a
                href="https://t.me/profwht"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Telegram"
                data-testid="footer-telegram-contact"
                className={`inline-flex items-center justify-center w-10 h-10 md:w-8 md:h-8 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 transition-colors ${FOCUS_RING}`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Shop & Orders Accordion */}
          <nav
            aria-label={t3('শপ ও অর্ডার', 'စတိုးနှင့် အမှာစာများ', 'Shop & Orders')}
            className={`${
              isMobileStack
                ? 'border-b border-slate-800/80'
                : 'md:col-span-3 border-b border-slate-800/80 md:border-b-0'
            } min-w-0`}
          >
            <h3 className={`${isMobileStack ? 'hidden' : 'hidden md:block'} text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3`}>
              {t3('শপ ও অর্ডার', 'စတိုးနှင့် အမှာစာများ', 'Shop & Orders')}
            </h3>
            <button
              type="button"
              onClick={() => toggleGroup('shop')}
              aria-expanded={openMobileGroup === 'shop'}
              aria-controls="footer-group-shop"
              className={`${isMobileStack ? 'flex' : 'md:hidden flex'} w-full min-h-[48px] items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer rounded ${FOCUS_RING}`}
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
                openMobileGroup === 'shop' ? 'block pb-3' : 'hidden'
              } ${isMobileStack ? '' : 'md:block'} space-y-0.5 text-sm text-slate-300`}
            >
              {shopLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Retailer & Partners Accordion */}
          <nav
            aria-label={t3('রিটেইলার ও পার্টনার', 'လက်လီနှင့် မိတ်ဖက်များ', 'Retailer & Partners')}
            className={`${
              isMobileStack
                ? 'border-b border-slate-800/80'
                : 'md:col-span-2 border-b border-slate-800/80 md:border-b-0'
            } min-w-0`}
          >
            <h3 className={`${isMobileStack ? 'hidden' : 'hidden md:block'} text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3`}>
              {t3('রিটেইলার', 'လက်လီ', 'Retailer')}
            </h3>
            <button
              type="button"
              onClick={() => toggleGroup('retailer')}
              aria-expanded={openMobileGroup === 'retailer'}
              aria-controls="footer-group-retailer"
              className={`${isMobileStack ? 'flex' : 'md:hidden flex'} w-full min-h-[48px] items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer rounded ${FOCUS_RING}`}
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
                openMobileGroup === 'retailer' ? 'block pb-3' : 'hidden'
              } ${isMobileStack ? '' : 'md:block'} space-y-0.5 text-sm text-slate-300`}
            >
              {retailerLinks.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Company Profile & Legal Accordion (Keeps trade license, registration & legal accessible without clutter) */}
          <div
            className={`${
              isMobileStack
                ? 'border-b border-slate-800/80'
                : 'md:col-span-3 border-b border-slate-800/80 md:border-b-0'
            } min-w-0`}
          >
            <h3 className={`${isMobileStack ? 'hidden' : 'hidden md:block'} text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3`}>
              {t3('কোম্পানি প্রোফাইল ও আইনগত তথ্য', 'ကုမ္ပဏီ ပရိုဖိုင်', 'Company Profile')}
            </h3>
            <button
              type="button"
              onClick={() => toggleGroup('company')}
              aria-expanded={openMobileGroup === 'company'}
              aria-controls="footer-group-company"
              className={`${isMobileStack ? 'flex' : 'md:hidden flex'} w-full min-h-[48px] items-center justify-between gap-3 text-left text-sm font-semibold text-white cursor-pointer rounded ${FOCUS_RING}`}
            >
              <span>{t3('কোম্পানি প্রোফাইল', 'ကုမ္ပဏီ ပရိုဖိုင်', 'Company Profile')}</span>
              <ChevronDown
                className={`w-4 h-4 text-cyan-400 shrink-0 transition-transform ${
                  openMobileGroup === 'company' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <div
              id="footer-group-company"
              className={`${
                openMobileGroup === 'company' ? 'block pb-4' : 'hidden'
              } ${isMobileStack ? '' : 'md:block'} space-y-2.5 text-xs text-slate-300`}
            >
              <p className="text-slate-400 leading-relaxed">
                {t3(
                  'DS Softbank Corp. (প্যারেন্ট: DEV SPARK SOFT LIMITED) বাংলাদেশে DSLink নামে পরিচালিত হয়।',
                  'DS Softbank Corp. (DEV SPARK SOFT LIMITED) operates in Bangladesh as DSLink.',
                  'DS Softbank Corp. (DEV SPARK SOFT LIMITED) operates in Bangladesh through DSLink.'
                )}
              </p>
              <ul className="space-y-0.5 text-sm md:text-xs">
                <li>
                  <a
                    href={hrefFor('/company-profile')}
                    data-testid="footer-company-profile-link"
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1 text-cyan-300 hover:text-cyan-200 font-medium transition-colors rounded ${FOCUS_RING}`}
                  >
                    {t3('আমাদের সম্পর্কে ও প্রোফাইল', 'About Us & Profile', 'About Us & Company Profile')}
                  </a>
                </li>
                <li>
                  <a
                    href={hrefFor('/Legal')}
                    data-testid="footer-legal-link"
                    className={`flex items-center min-h-[44px] md:min-h-0 md:py-1 text-slate-300 hover:text-cyan-300 transition-colors rounded ${FOCUS_RING}`}
                  >
                    {t3('আইনগত তথ্য ও নীতিমালা', 'Legal & Policies', 'Legal & Policies')}
                  </a>
                </li>
              </ul>
              <div className="pt-1 border-t border-slate-800/70 space-y-1 text-[11px] font-mono text-slate-400">
                <div>
                  Trade License: <span className="text-slate-200">DNCC/037306</span>
                </div>
                <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                  <a
                    href="https://www.alaskacompanydir.com/companies/dev-spark-soft-limited/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-300 hover:text-cyan-300 underline underline-offset-2"
                  >
                    Alaska #10237739
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href="https://starlink.eulerapp.com/starlink?profile=1776150034190x619876534278848600"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                  >
                    Starlink Profile
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Accepted Payments (compact horizontal icon grid) + Delivery Partners (collapsible on mobile) */}
        <div
          className={`pt-4 pb-5 border-t border-slate-800/80 grid grid-cols-1 ${
            isMobileStack ? 'gap-2' : 'lg:grid-cols-12 gap-4 items-start'
          }`}
        >
          <div className={`${isMobileStack ? 'pb-2' : 'lg:col-span-7'} space-y-2 min-w-0`}>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {t3('পেমেন্ট মাধ্যম', 'ငွေပေးချေမှု', 'Payment Methods')}
            </div>
            <BrandLogoStrip
              brands={['bkash', 'nagad', 'rocket', 'upay', 'visa', 'mastercard', 'amex']}
              genericMethods={[
                { id: 'bangla-qr', label: 'QR' },
                { id: 'bank-transfer', label: 'NPSB' },
                { id: 'cod', label: 'COD' },
              ]}
              size="xs"
              surface="dark"
              uniformGrid
              ariaLabel="Accepted Payment Methods"
            />
          </div>

          <div
            className={`${
              isMobileStack
                ? 'border-t border-slate-800/80 pt-1'
                : 'lg:col-span-5 border-t border-slate-800/80 lg:border-t-0 pt-1 lg:pt-0'
            } min-w-0`}
          >
            <div
              className={`${
                isMobileStack ? 'hidden' : 'hidden lg:block'
              } text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2`}
            >
              {t3('ডেলিভারি পার্টনার', 'ပို့ဆောင်ရေး မိတ်ဖက်', 'Delivery Partners')}
            </div>
            <button
              type="button"
              onClick={() => toggleGroup('delivery')}
              aria-expanded={openMobileGroup === 'delivery'}
              aria-controls="footer-group-delivery"
              className={`${
                isMobileStack ? 'flex' : 'lg:hidden flex'
              } w-full min-h-[44px] items-center justify-between gap-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-200 cursor-pointer rounded ${FOCUS_RING}`}
            >
              <span>{t3('ডেলিভারি পার্টনার', 'ပို့ဆောင်ရေး မိတ်ဖက်', 'Delivery Partners')}</span>
              <ChevronDown
                className={`w-4 h-4 text-cyan-400 shrink-0 transition-transform ${
                  openMobileGroup === 'delivery' ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
            <div
              id="footer-group-delivery"
              className={`${
                openMobileGroup === 'delivery' ? 'block pt-1 pb-2' : 'hidden'
              } ${isMobileStack ? '' : 'lg:block'}`}
            >
              <BrandLogoStrip
                brands={['steadfast', 'pathao', 'dhl', 'fedex']}
                size="xs"
                surface="dark"
                showLabels
                uniformGrid
                ariaLabel="Delivery Partners"
              />
            </div>
          </div>
        </div>

        {/* Compact Bottom Utility Row: Short Copyright, Display Mode, Language Dropdown */}
        <div
          className={`pt-4 border-t border-slate-800 flex flex-col ${
            isMobileStack ? 'gap-3' : 'sm:flex-row sm:items-center justify-between gap-3'
          } text-xs text-slate-400`}
        >
          <p className="text-slate-400 text-xs">
            © 2026 <span className="text-slate-200 font-semibold">DSLink</span> · DEV SPARK SOFT LIMITED
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <ViewModeSwitcher compact />

            <label
              className="relative inline-flex items-center shrink-0"
              data-testid="footer-language-switcher"
            >
              <Globe
                className="w-3.5 h-3.5 text-cyan-400 pointer-events-none absolute start-2.5"
                aria-hidden="true"
              />
              <span className="sr-only">
                {t3('ভাষা নির্বাচন', 'ဘာသာစကား ရွေးချယ်ရန်', 'Select language')}
              </span>
              <select
                value={language}
                onChange={handleLanguageChange}
                aria-label={t3('ভাষা নির্বাচন', 'ဘာသာစကား ရွေးချယ်ရန်', 'Select language')}
                data-testid="footer-language-select"
                className={`appearance-none min-h-[36px] ps-8 pe-7 py-1 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-slate-600 text-xs font-medium text-slate-100 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {dropdownLanguages.map((loc) => (
                  <option key={loc.code} value={loc.code} className="bg-[#0b0f17] text-slate-100">
                    {loc.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute end-2"
                aria-hidden="true"
              />
            </label>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
