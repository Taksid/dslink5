import React from 'react';
import { Home, Package, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import { useCart } from '../lib/cartStore';
import { useGeoLanguage } from '../lib/geoLanguage';
import { buildLocalePath, parseLocalePath } from '../lib/localeRouting';
import { useViewMode } from '../lib/viewMode';

export interface MobileBottomNavProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
}

/**
 * Native-feeling Mobile Web App Bottom Tab Bar (md:hidden).
 * - Fixed 56px thumb-zone anchor + safe-area inset bottom.
 * - Keeps combined mobile sticky height (54px header + 56px bottom nav = 110px) <= 15% of viewport.
 * - Every tab provides >= 44x44px touch target, single-line label, and WCAG AA contrast.
 */
export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentPath,
  onNavigate,
}) => {
  const { itemCount } = useCart();
  const { language, t } = useGeoLanguage();
  const { mode, isForcedMobileOnDesktop } = useViewMode();
  const isBn = language === 'bn';
  const isAr = language === 'ar';
  const isZh = language === 'zh-CN' || language === 'zh-TW';

  // Never show mobile bottom bar when user explicitly switched to PC Mode
  if (mode === 'pc') {
    return null;
  }

  const activeBasePath = (
    currentPath ||
    (typeof window !== 'undefined'
      ? parseLocalePath(window.location.pathname).basePath
      : '/')
  )
    .toLowerCase()
    .replace(/\/+$/, '') || '/';

  const hrefFor = (path: string) => buildLocalePath(path, language);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      const target = hrefFor(path);
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const labelFor = (en: string, bn: string, ar: string, zh: string) => {
    if (isBn) return bn;
    if (isAr) return ar;
    if (isZh) return zh;
    return en;
  };

  const tabs = [
    {
      path: '/',
      label: labelFor('Home', 'হোম', 'الرئيسية', '首页'),
      icon: Home,
      isActive:
        activeBasePath === '/' ||
        activeBasePath === '/dslink' ||
        activeBasePath === '/devsparksoft',
    },
    {
      path: '/kits',
      label: labelFor('Kits', 'কিটস', 'الأجهزة', '设备'),
      icon: Package,
      isActive:
        activeBasePath === '/kits' ||
        activeBasePath.startsWith('/kits/') ||
        activeBasePath === '/products' ||
        activeBasePath.startsWith('/products/'),
    },
    {
      path: '/rental',
      label: labelFor(t('nav.rental', 'Rental'), 'রেন্টাল', 'الإيجار', '租赁'),
      icon: RefreshCw,
      isActive: activeBasePath === '/rental' || activeBasePath === '/rental-policy',
    },
    {
      path: '/track',
      label: labelFor('Track', 'ট্র্যাক', 'تتبع', '追踪'),
      icon: Search,
      isActive: activeBasePath === '/track' || activeBasePath === '/track-order',
    },
    {
      path: '/cart',
      label: labelFor(t('nav.cart', 'Cart'), 'কার্ট', 'السلة', '购物车'),
      icon: ShoppingBag,
      isActive: activeBasePath === '/cart' || activeBasePath === '/checkout',
      badgeCount: itemCount,
    },
  ];

  return (
    <nav
      aria-label="Mobile App Navigation"
      data-testid="mobile-bottom-nav"
      className={`${
        isForcedMobileOnDesktop
          ? 'block left-1/2 -translate-x-1/2 w-full max-w-[430px] border-x border-slate-800/90'
          : 'md:hidden inset-x-0'
      } fixed bottom-0 z-40 border-t border-slate-800/90 bg-[#04070c]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom,0px)] print:hidden`}
    >
      <div className="grid grid-cols-5 items-center h-[56px] max-w-lg mx-auto px-0.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <a
              key={tab.path}
              href={hrefFor(tab.path)}
              onClick={(e) => handleNavClick(e, tab.path)}
              aria-current={tab.isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-0 py-1 px-0.5 rounded-lg transition-colors active:scale-[0.96] select-none ${
                tab.isActive
                  ? 'text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2px] rounded-full bg-cyan-400"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 ${
                    tab.isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'
                  }`}
                  aria-hidden="true"
                />
                {typeof tab.badgeCount === 'number' && tab.badgeCount > 0 && (
                  <span
                    aria-label={`${tab.badgeCount} items in cart`}
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-cyan-400 text-[#04131a] text-[10px] font-mono font-bold tabular-nums leading-none flex items-center justify-center"
                  >
                    {tab.badgeCount > 99 ? '99+' : tab.badgeCount}
                  </span>
                )}
              </span>
              <span className="mt-1 max-w-full truncate text-[10px] font-medium tracking-tight leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
