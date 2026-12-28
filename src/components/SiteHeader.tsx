import React, { useEffect, useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { DSLinkLogo } from './DSLinkLogo';
import { useGeoLanguage } from '../lib/geoLanguage';
import { useCart } from '../lib/cartStore';
import { buildLocalePath, parseLocalePath } from '../lib/localeRouting';
import { useViewMode } from '../lib/viewMode';
import { ViewModeSwitcher } from './ViewModeSwitcher';
import { PWAInstallButton } from './PWAInstallButton';

interface SiteHeaderProps {
  sectionLabel?: string;
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

/**
 * Shared standalone page header with WCAG AA dark + cyan tokens, collision-free desktop nav,
 * and an accessible mobile menu drawer (switching below lg / 1024px before links collide).
 * Language selector resides exclusively in the Footer.
 */
export const SiteHeader: React.FC<SiteHeaderProps> = ({
  sectionLabel,
  onNavigate,
  onBackToMainSite,
}) => {
  const { language, t } = useGeoLanguage();
  const { itemCount } = useCart();
  const { mode, isForcedMobileOnDesktop } = useViewMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isForcedMobile = mode === 'mobile';
  const isForcedPc = mode === 'pc';

  const hrefFor = (path: string) => buildLocalePath(path, language);
  const currentBasePath =
    typeof window !== 'undefined'
      ? parseLocalePath(window.location.pathname).basePath.toLowerCase()
      : '/';

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navigateTo = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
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

  const navItems = [
    { path: '/kits', label: t('nav.kits', 'Starlink Kits') },
    { path: '/rental', label: t('nav.rental', 'Rental') },
    {
      path: '/top-up-starlink',
      label: language === 'bn' ? 'Starlink টপ-আপ' : 'Top Up Starlink',
    },
    { path: '/roaming-packages', label: t('nav.roaming', 'Roaming') },
    { path: '/worldwide-delivery', label: t('nav.delivery', 'Delivery') },
    { path: '/warranty', label: t('nav.warranty', 'Warranty') },
    { path: '/wifibill', label: t('nav.wifiBilling', 'WiFi Billing') },
    { path: '/retailer', label: language === 'bn' ? 'রিটেইলার' : 'Retailer' },
    { path: '/legal', label: t('nav.legal', 'Legal') },
  ];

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

      <header
        className={`sticky z-40 border-b border-slate-700/60 bg-[#04070c]/95 backdrop-blur-md safe-top ${
          isForcedMobileOnDesktop ? 'top-[45px]' : 'top-0'
        }`}
      >
        <div
          className={`max-w-[1280px] mx-auto flex items-center justify-between ${
            isForcedMobile
              ? 'px-2.5 min-h-[54px] py-1.5 gap-2'
              : 'px-2.5 min-[360px]:px-3 sm:px-6 min-h-[54px] sm:min-h-[64px] py-1.5 sm:py-2 gap-2 sm:gap-3 xl:gap-4'
          }`}
        >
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
                label="DEVSPARK LINK"
                subtitle="DSLink"
                theme="dark"
                size="md"
              />
            </a>
            {sectionLabel && (
              <span className="hidden 2xl:inline-block text-xs font-mono uppercase tracking-wider text-slate-300 border-l border-slate-700 pl-3 truncate max-w-[180px]">
                {sectionLabel}
              </span>
            )}
          </div>

          {/* Desktop Navigation — switches cleanly at lg (1024px) in Auto mode, or respects explicit PC / Mobile mode */}
          <nav
            aria-label="Primary Navigation"
            className={`${
              isForcedMobile
                ? 'hidden'
                : isForcedPc
                ? 'flex'
                : 'hidden lg:flex'
            } items-center gap-0.5 xl:gap-1 text-xs xl:text-[13px] 2xl:text-sm font-medium min-w-0`}
          >
            {navItems.map((item) => {
              const active = isNavActive(item.path);
              return (
                <a
                  key={item.path}
                  href={hrefFor(item.path)}
                  onClick={(e) => navigateTo(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-1.5 xl:px-2 2xl:px-2.5 py-2 min-h-[40px] inline-flex items-center rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-cyan-300 font-semibold underline decoration-cyan-400 decoration-2 underline-offset-8 bg-cyan-400/10'
                      : 'text-slate-200 hover:text-cyan-300 hover:bg-slate-800/70'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Controls: Cart + Mobile Menu Toggle (all >= 44x44 CSS px on mobile & PWA, collision-free at 320px) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href={hrefFor('/cart')}
              onClick={(e) => navigateTo(e, '/cart')}
              aria-label={`Shopping Cart (${itemCount} items)`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border border-cyan-400/40 bg-cyan-400/10 hover:bg-cyan-400/20 text-sm font-semibold text-white transition-colors whitespace-nowrap tabular-nums"
            >
              <ShoppingBag className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span className={isForcedMobile ? 'hidden' : 'hidden sm:inline'}>
                {t('nav.cart', 'Cart')}
              </span>
              <span className="font-mono font-bold text-cyan-200">{itemCount}</span>
            </a>

            {!isForcedPc && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="ds-mobile-nav"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className={`${
                  isForcedMobile ? 'inline-flex' : 'lg:hidden inline-flex'
                } items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 hover:border-cyan-400/60 text-white transition-colors cursor-pointer`}
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5 text-cyan-300" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5 text-slate-100" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Accessible Mobile Navigation Drawer */}
        {mobileMenuOpen && !isForcedPc && (
          <nav
            id="ds-mobile-nav"
            aria-label="Mobile Navigation"
            className={`${
              isForcedMobile ? 'block' : 'lg:hidden'
            } border-t border-slate-700/70 bg-[#070b12] px-4 py-4 shadow-2xl max-h-[calc(100dvh-64px)] overflow-y-auto`}
          >
            <ul className="space-y-1.5">
              <li>
                <a
                  href={hrefFor('/')}
                  onClick={(e) => navigateTo(e, '/')}
                  aria-current={currentBasePath === '/' ? 'page' : undefined}
                  className={`flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    currentBasePath === '/'
                      ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/40'
                      : 'text-slate-100 hover:bg-slate-800/80'
                  }`}
                >
                  <span>Home</span>
                  {currentBasePath === '/' && (
                    <span className="text-xs font-mono text-cyan-300">Current</span>
                  )}
                </a>
              </li>
              {navItems.map((item) => {
                const active = isNavActive(item.path);
                return (
                  <li key={item.path}>
                    <a
                      href={hrefFor(item.path)}
                      onClick={(e) => navigateTo(e, item.path)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/40'
                          : 'text-slate-100 hover:bg-slate-800/80'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <span className="text-xs font-mono text-cyan-300">Current</span>}
                    </a>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 pt-4 border-t border-slate-700/70 grid grid-cols-2 gap-2.5">
              <a
                href={hrefFor('/track')}
                onClick={(e) => navigateTo(e, '/track')}
                className="flex items-center justify-center min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white text-center"
              >
                Track Order
              </a>
              <a
                href={hrefFor('/account')}
                onClick={(e) => navigateTo(e, '/account')}
                className="flex items-center justify-center min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white text-center"
              >
                Account
              </a>
            </div>

            <div className="mt-4 pt-3.5 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-slate-400">
                  {language === 'bn' ? 'ভিউ মোড' : 'View Mode'}
                </span>
                <ViewModeSwitcher compact />
              </div>
              <PWAInstallButton variant="inline" appName="DSLink" className="w-full min-h-[44px]" />
            </div>
          </nav>
        )}
      </header>
    </>
  );
};

export default SiteHeader;
