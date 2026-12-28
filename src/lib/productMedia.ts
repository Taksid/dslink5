export type ProductAltLocale = 'en' | 'bn' | 'my' | 'zh-CN';

export interface ProductGalleryPhoto {
  id: string;
  /** Descriptive local path on devsparksoft.com.bd (PNG/JPEG/WebP primary fallback) */
  fallbackSrc: string;
  /** Responsive WebP srcSet (populated ONLY when real .webp files exist) */
  webpSrcSet: string;
  /** Primary WebP URL (when available) */
  webpSrc: string;
  /** Official Starlink.com reference URL for this hardware model/variant */
  officialSourceUrl: string;
  /** Studio backdrop surface matching the product artwork ('light' for white cards, 'dark' for dark Starlink renders) */
  surface?: 'light' | 'dark';
  width: number;
  height: number;
  displayOrder: number;
  alt: Record<ProductAltLocale, string>;
}

export interface ProductMediaRecord {
  productId: string;
  sku: string;
  /** Official Starlink.com product/specifications source URL */
  officialSourceUrl: string;
  /** True only when matched to a verified local production catalog image */
  hasApprovedPhoto: boolean;
  /** True when the SKU is flagged for a real photo and renders text-only specs */
  awaitingApprovedPhoto: boolean;
  primaryPhoto: ProductGalleryPhoto | null;
  gallery: ProductGalleryPhoto[];
  /** Hardware specification summary shown on text-only fallback cards/panels & detail specs */
  specsSummary: string[];
}

export const BRAND_LOGO_VERSION = '20261201';
export const OFFICIAL_BRAND_LOGO_JPG = `/assets/brand/devspark-logo.jpg?v=${BRAND_LOGO_VERSION}`;
export const OFFICIAL_BRAND_LOGO_WEBP = `/assets/brand/devspark-logo.webp?v=${BRAND_LOGO_VERSION}`;
export const OFFICIAL_BRAND_LOGO_PNG = `/assets/brand/devspark-logo.png?v=${BRAND_LOGO_VERSION}`;
export const RETAILER_PWA_VERSION = '20261129';
export const OFFICIAL_DSLINK_MARK_PNG = `/assets/brand/dslink-mark.png?v=${RETAILER_PWA_VERSION}`;
export const OFFICIAL_DSLINK_MARK_WEBP = `/assets/brand/dslink-mark.webp?v=${RETAILER_PWA_VERSION}`;
export const RETAILER_APPLE_TOUCH_ICON = `/assets/pwa/retailer-apple-touch-icon.png?v=${RETAILER_PWA_VERSION}`;
export const RETAILER_HERO_COVER_PNG = `/assets/retailer/retailer-hero-cover.png?v=${RETAILER_PWA_VERSION}`;
export const RETAILER_HERO_COVER_WEBP_800 = `/assets/retailer/retailer-hero-cover-800.webp?v=${RETAILER_PWA_VERSION}`;
export const RETAILER_HERO_COVER_WEBP_1400 = `/assets/retailer/retailer-hero-cover-1400.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_SOURCE_URL =
  'https://i.ibb.co.com/Qx0YpdT/4-C3-A0-DA6-39-B7-46-D5-8-C80-CEABAE5-CF0-BB.png';
export const TOP_UP_STARLINK_HERO_JPG = `/assets/hero/top-up-starlink-hero.jpg?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_PNG = `/assets/hero/top-up-starlink-hero.png?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_WEBP_640 = `/assets/hero/top-up-starlink-hero-640.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_WEBP_960 = `/assets/hero/top-up-starlink-hero-960.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_WEBP_1280 = `/assets/hero/top-up-starlink-hero-1280.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_WEBP_1672 = `/assets/hero/top-up-starlink-hero-1672.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_WEBP_SRCSET = `${TOP_UP_STARLINK_HERO_WEBP_640} 640w, ${TOP_UP_STARLINK_HERO_WEBP_960} 960w, ${TOP_UP_STARLINK_HERO_WEBP_1280} 1280w, ${TOP_UP_STARLINK_HERO_WEBP_1672} 1672w`;

export const TOP_UP_STARLINK_HERO_NEUTRAL_JPG = `/assets/hero/top-up-starlink-hero-neutral.jpg?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_640 = `/assets/hero/top-up-starlink-hero-neutral-640.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_960 = `/assets/hero/top-up-starlink-hero-neutral-960.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_1280 = `/assets/hero/top-up-starlink-hero-neutral-1280.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_1600 = `/assets/hero/top-up-starlink-hero-neutral-1600.webp?v=${RETAILER_PWA_VERSION}`;
export const TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_SRCSET = `${TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_640} 640w, ${TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_960} 960w, ${TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_1280} 1280w, ${TOP_UP_STARLINK_HERO_NEUTRAL_WEBP_1600} 1600w`;

export const KITS_HERO_SOURCE_URL =
  'https://i.ibb.co.com/ynFr8Zfh/E06-C6469-E7-FE-4769-8-D29-C5459063-F045.png';
export const KITS_HERO_JPG = `/assets/hero/kits-hero.jpg?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_PNG = `/assets/hero/kits-hero.png?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_WEBP_640 = `/assets/hero/kits-hero-640.webp?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_WEBP_960 = `/assets/hero/kits-hero-960.webp?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_WEBP_1280 = `/assets/hero/kits-hero-1280.webp?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_WEBP_1672 = `/assets/hero/kits-hero-1672.webp?v=${RETAILER_PWA_VERSION}`;
export const KITS_HERO_WEBP_SRCSET = `${KITS_HERO_WEBP_640} 640w, ${KITS_HERO_WEBP_960} 960w, ${KITS_HERO_WEBP_1280} 1280w, ${KITS_HERO_WEBP_1672} 1671w`;

export const RENTAL_HERO_SOURCE_URL =
  'https://i.ibb.co.com/Lh63YdTD/51-B52-BD9-49-C9-44-DE-A27-C-A2-AA11-DAFE6-A.png';
export const RENTAL_HERO_JPG = `/assets/hero/rental-hero.jpg?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_PNG = `/assets/hero/rental-hero.png?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_WEBP_640 = `/assets/hero/rental-hero-640.webp?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_WEBP_960 = `/assets/hero/rental-hero-960.webp?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_WEBP_1280 = `/assets/hero/rental-hero-1280.webp?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_WEBP_1672 = `/assets/hero/rental-hero-1672.webp?v=${RETAILER_PWA_VERSION}`;
export const RENTAL_HERO_WEBP_SRCSET = `${RENTAL_HERO_WEBP_640} 640w, ${RENTAL_HERO_WEBP_960} 960w, ${RENTAL_HERO_WEBP_1280} 1280w, ${RENTAL_HERO_WEBP_1672} 1671w`;

export const WORLDWIDE_DELIVERY_HERO_SOURCE_URL =
  'https://i.ibb.co.com/1tZhDspR/5196-F416-4-CA1-4-E19-B81-B-E888639-CCDF5.png';
export const WORLDWIDE_DELIVERY_HERO_JPG = `/assets/hero/worldwide-delivery-hero.jpg?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_PNG = `/assets/hero/worldwide-delivery-hero.png?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_WEBP_640 = `/assets/hero/worldwide-delivery-hero-640.webp?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_WEBP_960 = `/assets/hero/worldwide-delivery-hero-960.webp?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_WEBP_1280 = `/assets/hero/worldwide-delivery-hero-1280.webp?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_WEBP_1672 = `/assets/hero/worldwide-delivery-hero-1672.webp?v=${RETAILER_PWA_VERSION}`;
export const WORLDWIDE_DELIVERY_HERO_WEBP_SRCSET = `${WORLDWIDE_DELIVERY_HERO_WEBP_640} 640w, ${WORLDWIDE_DELIVERY_HERO_WEBP_960} 960w, ${WORLDWIDE_DELIVERY_HERO_WEBP_1280} 1280w, ${WORLDWIDE_DELIVERY_HERO_WEBP_1672} 1774w`;

export const OFFICIAL_FAVICON_VERSION = '20261129';
export const OFFICIAL_FAVICON_ICO = `/favicon.ico?v=${OFFICIAL_FAVICON_VERSION}`;
export const OFFICIAL_FAVICON_32 = `/favicon-32x32.png?v=${OFFICIAL_FAVICON_VERSION}`;
export const OFFICIAL_FAVICON_192 = `/favicon-192x192.png?v=${OFFICIAL_FAVICON_VERSION}`;
export const OFFICIAL_FAVICON_512 = `/favicon-512x512.png?v=${OFFICIAL_FAVICON_VERSION}`;
export const OFFICIAL_APPLE_TOUCH_ICON = `/apple-touch-icon.png?v=${OFFICIAL_FAVICON_VERSION}`;

export const CANONICAL_DOMAIN_ORIGIN = 'https://devsparksoft.com.bd';

export const STARLINK_OFFICIAL_SPEC_URLS = {
  mini: 'https://www.starlink.com/specifications?spec=5',
  standardGen3: 'https://www.starlink.com/specifications?spec=4',
  flatHighPerformance: 'https://www.starlink.com/specifications?spec=3',
  routerMini: 'https://www.starlink.com/specifications?spec=6',
  routerGen3: 'https://www.starlink.com/specifications?spec=4',
  ethernetAdapter: 'https://www.starlink.com/shop',
  cable15m: 'https://www.starlink.com/specifications?spec=4',
  cable30m: 'https://www.starlink.com/shop',
} as const;

export function toAbsoluteMediaUrl(pathOrUrl: string, origin = CANONICAL_DOMAIN_ORIGIN): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function makeApprovedPhoto(
  id: string,
  localSrc: string,
  slug: string,
  displayOrder: number,
  alt: Record<ProductAltLocale, string>,
  options: {
    officialSourceUrl: string;
    hasResponsiveWebp?: boolean;
    surface?: 'light' | 'dark';
    width?: number;
    height?: number;
  }
): ProductGalleryPhoto {
  const isNativeWebp = /\.webp(\?.*)?$/i.test(localSrc);
  const webpSrcSet = options.hasResponsiveWebp
    ? `/assets/catalog/${slug}-480.webp 480w, /assets/catalog/${slug}-800.webp 800w, /assets/catalog/${slug}-1200.webp 1200w`
    : isNativeWebp
    ? `${localSrc} ${options.width || 1200}w`
    : '';
  const webpSrc = options.hasResponsiveWebp
    ? `/assets/catalog/${slug}-1200.webp`
    : isNativeWebp
    ? localSrc
    : '';

  return {
    id,
    fallbackSrc: localSrc,
    webpSrc,
    webpSrcSet,
    officialSourceUrl: options.officialSourceUrl,
    surface: options.surface || 'light',
    width: options.width || 1254,
    height: options.height || 1254,
    displayOrder,
    alt,
  };
}

const PHOTO_STD4X_BD_RESIDENTIAL = makeApprovedPhoto(
  'std4x-bd-res-front',
  '/assets/catalog/starlink-standard-4x-bd-residential.webp',
  'starlink-standard-4x-bd-residential',
  1,
  {
    en: 'Starlink Standard 4X Bangladesh Residential hardware kit with Gen 3 dish, kickstand, and Gen 3 Wi-Fi 6 router',
    bn: 'Starlink Standard 4X বাংলাদেশ রেসিডেন্সিয়াল কিট — Gen 3 ডিশ, কিকস্ট্যান্ড ও Wi-Fi 6 রাউটার',
    my: 'Starlink Standard 4X Bangladesh Residential Kit — Gen 3 dish နှင့် Wi-Fi 6 router',
    'zh-CN': 'Starlink Standard 4X 孟加拉国住宅版套件（含 Gen 3 接收器、支架及 Wi-Fi 6 路由器）',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasResponsiveWebp: true,
    surface: 'light',
    width: 1000,
    height: 751,
  }
);

const PHOTO_STD4X_GLOBAL = makeApprovedPhoto(
  'std4x-global-front',
  '/assets/catalog/starlink-standard-4x-global.jpg',
  'starlink-standard-4x-global',
  1,
  {
    en: 'Starlink Standard 4X Global / USA Roam Unlimited hardware kit with Gen 3 dish, kickstand, and Gen 3 Wi-Fi 6 router',
    bn: 'Starlink Standard 4X গ্লোবাল ও USA Roam Unlimited কিট — Gen 3 ডিশ, কিকস্ট্যান্ড ও Wi-Fi 6 রাউটার',
    my: 'Starlink Standard 4X Global / USA Roam Unlimited Kit — Gen 3 dish နှင့် Wi-Fi 6 router',
    'zh-CN': 'Starlink Standard 4X 全球 / 美国漫游版套件（含 Gen 3 接收器、支架及 Wi-Fi 6 路由器）',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasResponsiveWebp: true,
    surface: 'light',
  }
);

const PHOTO_MINI_BD_RESIDENTIAL = makeApprovedPhoto(
  'mini-bd-res-box',
  '/assets/catalog/starlink-mini-bd-residential.jpg',
  'starlink-mini-bd-residential',
  1,
  {
    en: 'Starlink Mini Bangladesh Residential compact portable dish in factory retail box with power supply and kickstand mount',
    bn: 'Starlink Mini বাংলাদেশ রেসিডেন্সিয়াল কম্প্যাক্ট ডিশ — অফিসিয়াল বক্স, পাওয়ার সাপ্লাই ও মাউন্ট অ্যাডাপ্টারসহ',
    my: 'Starlink Mini Bangladesh Residential Kit — ပေါ့ပါးသော စလောင်း၊ ပါဝါအဒက်တာနှင့် မူရင်းဘူး',
    'zh-CN': 'Starlink Mini 孟加拉国住宅版便携套件（原厂开箱含一体式路由器、电源与支架配件）',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.mini,
    hasResponsiveWebp: true,
    surface: 'light',
  }
);

const PHOTO_MINI_GLOBAL_ROAM = makeApprovedPhoto(
  'mini-global-roam-box',
  '/assets/catalog/starlink-mini-global-roam.jpg',
  'starlink-mini-global-roam',
  1,
  {
    en: 'Starlink Mini Global Roam portable satellite dish kit in factory box with integrated Wi-Fi router, power adapter, and mount',
    bn: 'Starlink Mini গ্লোবাল রোম পোর্টেবল স্যাটেলাইট কিট — বিল্ট-ইন Wi-Fi রাউটার, পাওয়ার অ্যাডাপ্টার ও মাউন্টসহ',
    my: 'Starlink Mini Global Roam Kit — ပေါ့ပါးသော စလောင်းနှင့် Wi-Fi router တစ်ပါတည်း',
    'zh-CN': 'Starlink Mini 全球漫游便携套件（原厂盒装含内置 Wi-Fi 路由器、电源和安装座）',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.mini,
    hasResponsiveWebp: true,
    surface: 'light',
  }
);

const PHOTO_STD4X_RENTAL = makeApprovedPhoto(
  'std4x-rental-front',
  '/assets/catalog/starlink-standard-4x-rental-kit.jpg',
  'starlink-standard-4x-rental-kit',
  1,
  {
    en: 'Starlink Standard 4X Bangladesh Rental kit showing Gen 3 dish with kickstand and Gen 3 Wi-Fi 6 router',
    bn: 'Starlink Standard 4X বাংলাদেশ রেন্টাল কিট — Gen 3 ডিশ, কিকস্ট্যান্ড ও Gen 3 Wi-Fi 6 রাউটার',
    my: 'Starlink Standard 4X Bangladesh Rental Kit — Gen 3 dish နှင့် Wi-Fi 6 router',
    'zh-CN': 'Starlink Standard 4X 孟加拉国租赁套件（Gen 3 接收器、支架与 Wi-Fi 6 路由器）',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasResponsiveWebp: true,
    surface: 'light',
  }
);

const PHOTO_FLAT_HIGH_PERFORMANCE = makeApprovedPhoto(
  'fhp-kit-front',
  '/assets/catalog/starlink-high-performance.webp',
  'starlink-high-performance',
  1,
  {
    en: 'Starlink Flat High Performance wide-field-of-view phased array satellite terminal with wedge mount',
    bn: 'Starlink Flat High Performance স্যাটেলাইট টার্মিনাল কিট ও ওয়েজ মাউন্ট',
    my: 'Starlink Flat High Performance Kit',
    'zh-CN': 'Starlink Flat High Performance 高性能卫星终端套件',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.flatHighPerformance,
    hasResponsiveWebp: true,
    surface: 'light',
    width: 1024,
    height: 768,
  }
);

const PHOTO_ROUTER_MINI = makeApprovedPhoto(
  'router-mini-front',
  '/assets/catalog/router-mini.webp',
  'router-mini',
  1,
  {
    en: 'Starlink Router Mini compact dual-band Wi-Fi mesh extender with stand',
    bn: 'Starlink Router Mini কম্প্যাক্ট ওয়াই-ফাই মেশ এক্সটেন্ডার',
    my: 'Starlink Router Mini Wi-Fi mesh extender',
    'zh-CN': 'Starlink Router Mini 无线 Mesh 扩展路由器',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.routerMini,
    hasResponsiveWebp: false,
    surface: 'dark',
    width: 500,
    height: 500,
  }
);

const PHOTO_ROUTER_GEN3 = makeApprovedPhoto(
  'router-gen3-front',
  '/assets/catalog/router-3.webp',
  'router-3',
  1,
  {
    en: 'Starlink Gen 3 Tri-Band Wi-Fi 6 Router with two latching Gigabit Ethernet LAN ports',
    bn: 'Starlink Gen 3 ট্রাই-ব্যান্ড Wi-Fi 6 রাউটার (২টি গিগাবিট ইথারনেট পোর্টসহ)',
    my: 'Starlink Gen 3 Tri-Band Wi-Fi 6 Router',
    'zh-CN': 'Starlink Gen 3 三频 Wi-Fi 6 路由器',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.routerGen3,
    hasResponsiveWebp: false,
    surface: 'dark',
    width: 500,
    height: 500,
  }
);

const PHOTO_ETHERNET_ADAPTER = makeApprovedPhoto(
  'ethernet-adapter-front',
  '/assets/catalog/ethernet-adapter.webp',
  'ethernet-adapter',
  1,
  {
    en: 'Starlink wired Gigabit RJ45 Ethernet Adapter for direct router and switch connections',
    bn: 'Starlink Ethernet Adapter (গিগাবিট RJ45 ল্যান পোর্ট)',
    my: 'Starlink Ethernet Adapter',
    'zh-CN': 'Starlink 官方千兆以太网适配器',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.ethernetAdapter,
    hasResponsiveWebp: false,
    surface: 'dark',
    width: 500,
    height: 500,
  }
);

const PHOTO_CABLE_15M = makeApprovedPhoto(
  'cable-15m-front',
  '/assets/catalog/cable-15m.webp',
  'cable-15m',
  1,
  {
    en: 'Starlink 15m shielded weatherproof latching RJ45 outdoor cable for Standard Gen 3 / 4X',
    bn: 'Starlink ১৫ মিটার ওয়েদারপ্রুফ শিল্ডেড কেবল (Standard Gen 3 / 4X)',
    my: 'Starlink 15m Shielded Cable',
    'zh-CN': 'Starlink 官方 15 米户外屏蔽连接线',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.cable15m,
    hasResponsiveWebp: false,
    surface: 'dark',
    width: 500,
    height: 500,
  }
);

const PHOTO_CABLE_30M = makeApprovedPhoto(
  'cable-30m-front',
  '/assets/catalog/cable-30m.webp',
  'cable-30m',
  1,
  {
    en: 'Starlink 30m extended weatherproof outdoor cable with sealed connectors',
    bn: 'Starlink ৩০ মিটার এক্সটেন্ডেড ওয়েদারপ্রুফ কেবল',
    my: 'Starlink 30m Extended Cable',
    'zh-CN': 'Starlink 官方 30 米加长户外连接线',
  },
  {
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.cable30m,
    hasResponsiveWebp: false,
    surface: 'dark',
    width: 500,
    height: 500,
  }
);

export const PRODUCT_MEDIA_REGISTRY: Record<string, ProductMediaRecord> = {
  'starlink-standard-4x-bd-residential': {
    productId: 'starlink-standard-4x-bd-residential',
    sku: 'DSL-SL-STD4X-BD',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_STD4X_BD_RESIDENTIAL,
    gallery: [
      PHOTO_STD4X_BD_RESIDENTIAL,
      { ...PHOTO_STD4X_GLOBAL, id: 'std4x-bd-res-alt', displayOrder: 2 },
    ],
    specsSummary: [
      'Electronic Phased Array Standard 4X (Gen 3) Dish with Kickstand',
      'Gen 3 Tri-Band Wi-Fi 6 Router (2× Gigabit Ethernet Ports)',
      '15m Weatherproof Cable & AC Power Supply · IP67 Rated',
    ],
  },
  'starlink-mini-bd-residential': {
    productId: 'starlink-mini-bd-residential',
    sku: 'DSL-SL-MINI-BD',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.mini,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_MINI_BD_RESIDENTIAL,
    gallery: [
      PHOTO_MINI_BD_RESIDENTIAL,
      { ...PHOTO_MINI_GLOBAL_ROAM, id: 'mini-bd-res-alt', displayOrder: 2 },
    ],
    specsSummary: [
      'Compact Backpack-Sized Starlink Mini Dish with Integrated Dual-Band Wi-Fi',
      'Low DC Power Draw · Integrated Kickstand & Pipe Adapter',
      '15m DC Power Cable & Power Supply · IP67 Rated',
    ],
  },
  'starlink-standard-4x': {
    productId: 'starlink-standard-4x',
    sku: 'DSL-SL-STD4X-GLB',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_STD4X_GLOBAL,
    gallery: [
      PHOTO_STD4X_GLOBAL,
      { ...PHOTO_STD4X_BD_RESIDENTIAL, id: 'std4x-global-alt', displayOrder: 2 },
    ],
    specsSummary: [
      'Starlink Standard 4X (Gen 3) Global / USA Roam Hardware Kit',
      'Gen 3 Tri-Band Wi-Fi 6 Router (2× Gigabit Ethernet Ports)',
      '15m Weatherproof Cable & Power Supply · Roam Unlimited Compatible',
    ],
  },
  'starlink-mini-kit': {
    productId: 'starlink-mini-kit',
    sku: 'DSL-SL-MINI-GLB',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.mini,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_MINI_GLOBAL_ROAM,
    gallery: [
      PHOTO_MINI_GLOBAL_ROAM,
      { ...PHOTO_MINI_BD_RESIDENTIAL, id: 'mini-global-alt', displayOrder: 2 },
    ],
    specsSummary: [
      'Ultra-Portable Starlink Mini Global Roam Kit with Built-In Wi-Fi Router',
      'Travel-Ready Form Factor · Integrated Kickstand & Pipe Mount',
      '15m DC Power Cable & Power Supply · IP67 Weatherproof',
    ],
  },
  'starlink-rental-kit': {
    productId: 'starlink-rental-kit',
    sku: 'DSL-SL-STD4X-RENT',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.standardGen3,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_STD4X_RENTAL,
    gallery: [
      PHOTO_STD4X_RENTAL,
      { ...PHOTO_STD4X_BD_RESIDENTIAL, id: 'std4x-rental-alt', displayOrder: 2 },
    ],
    specsSummary: [
      'Starlink Standard 4X (Gen 3) Fixed-Location Bangladesh Rental Hardware',
      'Includes Gen 3 Dish, Kickstand, Wi-Fi 6 Router, 15m Cable & Power Supply',
      'Bangladesh Residential Plan Only · Hardware Ownership Retained by DSLink',
    ],
  },
  'starlink-high-performance': {
    productId: 'starlink-high-performance',
    sku: 'DSL-SL-FHP',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.flatHighPerformance,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_FLAT_HIGH_PERFORMANCE,
    gallery: [PHOTO_FLAT_HIGH_PERFORMANCE],
    specsSummary: [
      'Wide-field-of-view Flat High Performance Phased Array Terminal',
      'In-motion, maritime, and enterprise backhaul rated (IP69K with cables)',
      'Includes Wedge Mount Kit, Dedicated Power Supply & 25m Cable',
    ],
  },
  'router-mini': {
    productId: 'router-mini',
    sku: 'DSL-ACC-RTR-MINI',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.routerMini,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_ROUTER_MINI,
    gallery: [PHOTO_ROUTER_MINI],
    specsSummary: [
      'Compact Starlink Router Mini Wi-Fi Mesh Node',
      'Dual-Band Wi-Fi Coverage Extension up to 112 m² (1,200 ft²)',
      'Built-in LAN / WAN Ethernet Port · Compact Desk/Wall Stand',
    ],
  },
  'router-3': {
    productId: 'router-3',
    sku: 'DSL-ACC-RTR-GEN3',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.routerGen3,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_ROUTER_GEN3,
    gallery: [PHOTO_ROUTER_GEN3],
    specsSummary: [
      'Official Starlink Gen 3 Tri-Band Wi-Fi 6 (802.11ax) Router',
      '2× Latching Gigabit RJ45 Ethernet LAN Ports · Up to 235 Devices',
      'Mesh-Compatible · Up to 297 m² Indoor Coverage · IP56 Rated',
    ],
  },
  'ethernet-adapter': {
    productId: 'ethernet-adapter',
    sku: 'DSL-ACC-ETH-ADP',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.ethernetAdapter,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_ETHERNET_ADAPTER,
    gallery: [PHOTO_ETHERNET_ADAPTER],
    specsSummary: [
      'Official Starlink Wired Gigabit RJ45 Ethernet Adapter',
      'Direct Wired Link for Third-Party Routers, Firewalls & Switches',
      'Plug-and-Play Inline Connection · Up to 1 Gbps Throughput',
    ],
  },
  'cable-15m': {
    productId: 'cable-15m',
    sku: 'DSL-ACC-CBL-15M',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.cable15m,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_CABLE_15M,
    gallery: [PHOTO_CABLE_15M],
    specsSummary: [
      '15-Meter (49.2 ft) Shielded Outdoor Starlink Replacement Cable',
      'Weatherproof IP67 Latching RJ45 Connectors · UV & Moisture Resistant Jacket',
      'Compatible with Starlink Standard Gen 3 / 4X Installations',
    ],
  },
  'cable-30m': {
    productId: 'cable-30m',
    sku: 'DSL-ACC-CBL-30M',
    officialSourceUrl: STARLINK_OFFICIAL_SPEC_URLS.cable30m,
    hasApprovedPhoto: true,
    awaitingApprovedPhoto: false,
    primaryPhoto: PHOTO_CABLE_30M,
    gallery: [PHOTO_CABLE_30M],
    specsSummary: [
      '30-Meter (98.4 ft) Extended Shielded Outdoor Starlink Cable',
      'Weatherproof Sealed Connectors for Long Rooftop-to-Power/Router Runs',
      'Confirm Gen 3 RJ45 vs Mini DC Connector Variant with DSLink Support Before Dispatch',
    ],
  },
};

export function getProductMedia(productId: string): ProductMediaRecord | null {
  const key = (productId || '').trim().toLowerCase();
  if (PRODUCT_MEDIA_REGISTRY[key]) return PRODUCT_MEDIA_REGISTRY[key];
  if (key.includes('rental')) return PRODUCT_MEDIA_REGISTRY['starlink-rental-kit'];
  if ((key.includes('standard') || key.includes('4x')) && (key.includes('bd') || key.includes('residential'))) {
    return PRODUCT_MEDIA_REGISTRY['starlink-standard-4x-bd-residential'];
  }
  if (key.includes('mini') && !key.includes('router') && (key.includes('bd') || key.includes('residential'))) {
    return PRODUCT_MEDIA_REGISTRY['starlink-mini-bd-residential'];
  }
  if (key.includes('standard') || key.includes('4x')) {
    return PRODUCT_MEDIA_REGISTRY['starlink-standard-4x'];
  }
  if (key.includes('mini') && !key.includes('router')) {
    return PRODUCT_MEDIA_REGISTRY['starlink-mini-kit'];
  }
  return null;
}

export function getLocalizedProductAlt(
  photo: ProductGalleryPhoto | null | undefined,
  lang: string = 'en',
  fallback = ''
): string {
  if (!photo) return fallback;
  const key: ProductAltLocale =
    lang === 'bn' || lang === 'my' || lang === 'zh-CN' || lang === 'en' ? lang : 'en';
  return photo.alt[key] || photo.alt.en || fallback;
}

export function getSkusAwaitingApprovedPhotos(): ProductMediaRecord[] {
  return Object.values(PRODUCT_MEDIA_REGISTRY).filter((rec) => rec.awaitingApprovedPhoto);
}
