import React, { useState } from 'react';
import { ChevronDown, Globe, Mail, Phone } from 'lucide-react';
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
import { PWAInstallButton } from './PWAInstallButton';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-cyan-400 focus-visible:outline-offset-2';

const FOOTER_LANGUAGES: Array<{ code: AppLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ar', label: 'العربية' },
  { code: 'zh-CN', label: '中文' },
];

export function Footer() {
  const { language, setLanguage, t3 } = useGeoLanguage();
  const [companyOpen, setCompanyOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);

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
    } else {
      // Non-SEO-prefixed display languages (e.g. Arabic) move off an explicit /bn or /zh-hans URL prefix
      // so the persisted localStorage preference remains active across reloads.
      const unprefixed = buildLocalePath(currentPathname, 'en');
      if (unprefixed !== window.location.pathname) {
        const targetWithSearch = `${unprefixed}${window.location.search || ''}${window.location.hash || ''}`;
        window.history.pushState({}, '', targetWithSearch);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  const dropdownLanguages =
    language === 'my'
      ? [...FOOTER_LANGUAGES, { code: 'my' as AppLanguage, label: 'မြန်မာ' }]
      : FOOTER_LANGUAGES;

  const quickLinks = [
    { label: t3('স্টারলিংক কিটস', 'Starlink Kits', 'Starlink Kits'), href: hrefFor('/kits') },
    { label: t3('রেন্টাল', 'Rental', 'Rental'), href: hrefFor('/rental') },
    { label: t3('টপ-আপ (১০% ছাড়)', 'Top Up', 'Top Up (10% Off)'), href: hrefFor('/top-up-starlink') },
    { label: t3('রোমিং', 'Roaming', 'Roaming'), href: hrefFor('/roaming-packages') },
    { label: t3('ডেলিভারি', 'Delivery', 'Delivery'), href: hrefFor('/worldwide-delivery') },
    { label: t3('ট্র্যাক', 'Track', 'Track Order'), href: hrefFor('/track') },
    { label: t3('অ্যাকাউন্ট', 'Account', 'Account'), href: hrefFor('/account') },
    { label: t3('রিটেইলার', 'Retailer', 'Retailer'), href: '/retailer' },
  ];

  return (
    <footer
      aria-label="Site footer"
      className="mt-8 border-t border-slate-800/80 bg-[#04070c] text-slate-300 relative overflow-x-clip safe-bottom"
    >
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-6 pb-24 md:pb-8 space-y-5">
        {/* Compact Top Row: Brand, Contact & Direct Icon Links */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3 flex-wrap">
            <a href={hrefFor('/')} aria-label="DSLink Home" className={`inline-flex items-center rounded ${FOCUS_RING}`}>
              <DSLinkLogo variant="compact" label="DSLink" theme="dark" size="sm" />
            </a>
            <PWAInstallButton variant="inline" appName="DSLink" />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href="https://wa.me/8801326370218"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 min-h-[36px] text-slate-200 hover:text-cyan-300 font-mono tabular-nums ${FOCUS_RING}`}
            >
              <Phone className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>+880 1326-370218</span>
            </a>
            <a
              href="mailto:support@devsparksoft.com.bd"
              className={`inline-flex items-center gap-1.5 min-h-[36px] text-slate-300 hover:text-cyan-300 ${FOCUS_RING}`}
            >
              <Mail className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>support@devsparksoft.com.bd</span>
            </a>

            <div className="flex items-center gap-1.5" data-testid="footer-social-contacts">
              <a
                href="https://www.facebook.com/share/1AM85YcqNL/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="DEVSPARK LINK on Facebook"
                data-testid="footer-facebook-contact"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 ${FOCUS_RING}`}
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
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 ${FOCUS_RING}`}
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
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-cyan-400 ${FOCUS_RING}`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Clean Horizontal Quick Navigation Strip */}
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm">
          {quickLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`text-slate-300 hover:text-cyan-300 py-1 whitespace-nowrap transition-colors ${FOCUS_RING}`}
            >
              {item.label}
            </a>
          ))}
          <a
            href={hrefFor('/company-profile')}
            data-testid="footer-company-profile-link"
            className={`text-cyan-300 hover:text-cyan-200 py-1 whitespace-nowrap transition-colors ${FOCUS_RING}`}
          >
            {t3('কোম্পানি প্রোফাইল', 'Company Profile', 'Company Profile')}
          </a>
          <a
            href={hrefFor('/Legal')}
            data-testid="footer-legal-link"
            className={`text-slate-300 hover:text-cyan-300 py-1 whitespace-nowrap transition-colors ${FOCUS_RING}`}
          >
            {t3('আইনগত নীতিমালা', 'Legal', 'Legal')}
          </a>
        </nav>

        {/* Accepted Payments Icon Grid + Two Compact Accordions (Company Legal + Delivery Partners) */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
          <BrandLogoStrip
            brands={['bkash', 'nagad', 'rocket', 'upay', 'visa', 'mastercard', 'amex']}
            genericMethods={[
              { id: 'bangla-qr', label: 'Bangla QR' },
              { id: 'bank-transfer', label: 'NPSB Bank Transfer' },
              { id: 'cod', label: 'Cash on Delivery (COD)' },
            ]}
            size="sm"
            surface="dark"
            uniformGrid
            ariaLabel="Accepted Payment Methods"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Delivery Partners Accordion */}
            <div className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3">
              <button
                type="button"
                onClick={() => setDeliveryOpen((p) => !p)}
                aria-expanded={deliveryOpen}
                className="w-full min-h-[40px] flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{t3('ডেলিভারি পার্টনার', 'Delivery Partners', 'Delivery Partners')}</span>
                <ChevronDown
                  className={`w-4 h-4 text-cyan-400 transition-transform ${deliveryOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {deliveryOpen && (
                <div className="pb-3 pt-2 border-t border-slate-800/80">
                  <BrandLogoStrip
                    brands={['steadfast', 'pathao', 'dhl', 'fedex']}
                    size="sm"
                    surface="dark"
                    uniformGrid
                    className="grid grid-cols-4 gap-2"
                    ariaLabel="Delivery Partners"
                  />
                </div>
              )}
            </div>

            {/* Company Profile & Registration Accordion */}
            <div className="rounded-lg border border-slate-800 bg-[#0b0f17] px-3">
              <button
                type="button"
                onClick={() => setCompanyOpen((p) => !p)}
                aria-expanded={companyOpen}
                className="w-full min-h-[40px] flex items-center justify-between gap-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <span>{t3('রেজিস্ট্রেশন ও লাইসেন্স', 'Company & Registration', 'Company & Registration')}</span>
                <ChevronDown
                  className={`w-4 h-4 text-cyan-400 transition-transform ${companyOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {companyOpen && (
                <div className="pb-3 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 space-y-1">
                  <div className="text-slate-200">DS Softbank Corp. · DEV SPARK SOFT LIMITED</div>
                  <div>Trade License: DNCC/037306 · Dhaka, BD</div>
                  <div className="flex flex-wrap gap-x-2">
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
              )}
            </div>
          </div>
        </div>

        {/* Minimal Bottom Row: Short Copyright & Language Dropdown */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p className="text-xs text-slate-400">
            © 2026 <span className="text-slate-200 font-semibold">DSLink</span> · DEV SPARK SOFT LIMITED
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              className="relative inline-flex items-center shrink-0"
              data-testid="footer-language-switcher"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400 pointer-events-none absolute start-2.5" aria-hidden="true" />
              <span className="sr-only">
                {t3('ভাষা নির্বাচন', 'Select language', 'Select language')}
              </span>
              <select
                value={language}
                onChange={handleLanguageChange}
                aria-label={t3('ভাষা নির্বাচন', 'Select language', 'Select language')}
                data-testid="footer-language-select"
                className={`appearance-none min-h-[36px] ps-8 pe-7 py-1 rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-slate-600 text-xs font-medium text-slate-100 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {dropdownLanguages.map((loc) => (
                  <option key={loc.code} value={loc.code} className="bg-[#0b0f17] text-slate-100">
                    {loc.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute end-2" aria-hidden="true" />
            </label>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
