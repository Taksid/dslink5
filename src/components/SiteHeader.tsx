import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, ShoppingBag, X } from 'lucide-react';
import { DSLinkLogo } from './DSLinkLogo';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useCart } from '../lib/cartStore';
import { buildLocalePath, parseLocalePath } from '../lib/localeRouting';
import { PWAInstallButton } from './PWAInstallButton';

interface SiteHeaderProps {
  sectionLabel?: string;
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

/**
 * Clean, minimal DSLink header:
 * - Single-row brand logo + 5 core desktop links + "More" dropdown (no cramped 9-link bar).
 * - Touch-friendly >= 44px controls and full mobile drawer navigation.
 */
export const SiteHeader: React.FC<SiteHeaderProps> = ({
  sectionLabel,
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t } = useGeoLanguage();
  const { itemCount } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const hrefFor = (path: string) => buildLocalePath(path, language);
  const currentBasePath =
    typeof window !== 'undefined'
      ? parseLocalePath(window.location.pathname).basePath.toLowerCase()
      : '/';

  useEffect(() => {
    if (!mobileMenuOpen && !moreOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setMoreOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [mobileMenuOpen, moreOpen]);

  const navigateTo = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    setMoreOpen(false);
    if (onNavigate) {
      onNavigate(path);
    } else if (path === '/' && onBackToMainSite) {
      onBackToMainSite();
    } else {
      const target = hrefFor(path);
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const primaryNavItems = [
    { path: '/kits', label: t('nav.kits', 'Kits') },
    { path: '/rental', label: t('nav.rental', 'Rental') },
    {
      path: '/top-up-starlink',
      label: language === 'bn' ? 'টপ-আপ' : 'Top Up',
    },
    { path: '/roaming-packages', label: t('nav.roaming', 'Roaming') },
    { path: '/track', label: language === 'bn' ? 'ট্র্যাক' : 'Track' },
  ];

  const secondaryNavItems = [
    {
      path: '/christmas-offer',
      label: language === 'bn' ? 'ক্রিসমাস অফার ২০২৬' : 'Christmas Offer 2026',
    },
    { path: '/worldwide-delivery', label: t('nav.delivery', 'Delivery') },
    { path: '/warranty', label: t('nav.warranty', 'Warranty') },
    { path: '/wifibill', label: t('nav.wifiBilling', 'WiFi Billing') },
    { path: '/retailer', label: language === 'bn' ? 'রিটেইলার' : 'Retailer' },
    { path: '/account', label: language === 'bn' ? 'অ্যাকাউন্ট' : 'Account' },
    { path: '/support', label: language === 'bn' ? 'সাপোর্ট' : 'Support' },
    { path: '/legal', label: t('nav.legal', 'Legal') },
  ];

  const allDrawerItems = [...primaryNavItems, ...secondaryNavItems];

  const isNavActive = (path: string) => {
    const p = path.toLowerCase();
    if (p === '/kits') return currentBasePath === '/kits' || currentBasePath.startsWith('/kits/');
    if (p === '/legal') return currentBasePath === '/legal' || currentBasePath.startsWith('/legal/');
    if (p === '/retailer') return currentBasePath === '/retailer' || currentBasePath.startsWith('/retailer/');
    if (p === '/wifibill') return currentBasePath === '/wifibill' || currentBasePath.startsWith('/wifibill/');
    return currentBasePath === p;
  };

  return (
    <>
      <a href="#main-content" className="ds-skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#04070c]/95 backdrop-blur-md safe-top">
        <div className="max-w-[1280px] mx-auto flex items-center justify-between px-3 sm:px-6 min-h-[54px] sm:min-h-[60px] py-1.5 gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 min-w-0 shrink">
            <a
              href={hrefFor('/')}
              onClick={(e) => navigateTo(e, '/')}
              aria-label="DSLink home"
              className="flex items-center min-h-[44px] py-1 shrink min-w-0 max-w-full rounded focus-visible:outline-cyan-400"
            >
              <DSLinkLogo
                variant="wordmark"
                label="DSLink"
                theme="dark"
                size="md"
              />
            </a>
            {sectionLabel && (
              <span className="hidden xl:inline-block text-xs font-medium text-slate-400 border-l border-slate-800 pl-3 truncate max-w-[180px]">
                {sectionLabel}
              </span>
            )}
          </div>

          {/* Minimal Desktop Nav (5 Core Routes + More Dropdown) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-1 text-sm font-medium min-w-0"
          >
            {primaryNavItems.map((item) => {
              const active = isNavActive(item.path);
              return (
                <a
                  key={item.path}
                  href={hrefFor(item.path)}
                  onClick={(e) => navigateTo(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3 py-2 min-h-[40px] inline-flex items-center rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-cyan-300 font-semibold bg-cyan-400/10'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}

            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((p) => !p)}
                aria-expanded={moreOpen}
                className="px-3 py-2 min-h-[40px] inline-flex items-center gap-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span>{language === 'bn' ? 'আরও' : 'More'}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {moreOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-slate-800 bg-[#0b0f17] p-1.5 shadow-2xl z-50">
                  {secondaryNavItems.map((item) => {
                    const active = isNavActive(item.path);
                    return (
                      <a
                        key={item.path}
                        href={hrefFor(item.path)}
                        onClick={(e) => navigateTo(e, item.path)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-cyan-400/15 text-cyan-200 font-semibold'
                            : 'text-slate-200 hover:bg-slate-800/70 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Right Controls: Cart + Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={hrefFor('/cart')}
              onClick={(e) => navigateTo(e, '/cart')}
              aria-label={`Shopping Cart (${itemCount} items)`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border border-cyan-400/40 bg-cyan-400/10 hover:bg-cyan-400/20 text-sm font-semibold text-white transition-colors whitespace-nowrap tabular-nums"
            >
              <ShoppingBag className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {t('nav.cart', 'Cart')}
              </span>
              <span className="font-mono font-bold text-cyan-200">{itemCount}</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="ds-mobile-nav"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-800 bg-[#0b0f17] hover:border-cyan-400/60 text-white transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 text-cyan-300" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5 text-slate-100" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Accessible Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            id="ds-mobile-nav"
            aria-label="Mobile Navigation"
            className="lg:hidden border-t border-slate-800 bg-[#060910] px-4 py-4 shadow-2xl max-h-[calc(100dvh-60px)] overflow-y-auto space-y-4"
          >
            <div className="grid grid-cols-2 gap-2">
              <a
                href={hrefFor('/')}
                onClick={(e) => navigateTo(e, '/')}
                aria-current={currentBasePath === '/' ? 'page' : undefined}
                className={`flex items-center min-h-[44px] px-3 rounded-lg text-sm font-semibold border transition-colors ${
                  currentBasePath === '/'
                    ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/50'
                    : 'border-slate-800 bg-[#0b0f17] text-slate-100 hover:border-slate-600'
                }`}
              >
                Home
              </a>
              {allDrawerItems.map((item) => {
                const active = isNavActive(item.path);
                return (
                  <a
                    key={item.path}
                    href={hrefFor(item.path)}
                    onClick={(e) => navigateTo(e, item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center min-h-[44px] px-3 rounded-lg text-sm font-semibold border transition-colors truncate ${
                      active
                        ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/50'
                        : 'border-slate-800 bg-[#0b0f17] text-slate-100 hover:border-slate-600'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                  </a>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-end gap-2">
              <PWAInstallButton variant="inline" appName="DSLink" className="min-h-[40px]" />
            </div>
          </nav>
        )}
      </header>
    </>
  );
};

export default SiteHeader;
