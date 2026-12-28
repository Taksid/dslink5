import heroNetworkImg from '../assets/images/hero_wifibill_network_1796761030891.webp';
import routerGatewayImg from '../assets/images/router_mikrotik_gateway_1796761030951.webp';
import coverModernImg from '../assets/images/cover_wifi_modern_1798202945705.webp';
import coverHotelImg from '../assets/images/cover_wifi_hotel_1798202944555.webp';
import coverCafeImg from '../assets/images/cover_wifi_cafe_1798202944704.webp';
import coverGamingImg from '../assets/images/cover_wifi_gaming_1798202946311.webp';
import coverCorporateImg from '../assets/images/cover_wifi_corporate_1798202943994.webp';
import coverIspImg from '../assets/images/cover_wifi_isp_1798202946348.webp';
import type { CoverStyleKey } from './wifiBillingTypes';

export const WIFIBILL_HERO_IMAGE = heroNetworkImg;
export const WIFIBILL_ROUTER_IMAGE = routerGatewayImg;

export const DEFAULT_COVER_IMAGE_BY_STYLE: Record<CoverStyleKey, string> = {
  modern_wifi: coverModernImg,
  premium_broadband: heroNetworkImg,
  high_speed: routerGatewayImg,
  hotel_wifi: coverHotelImg,
  cafe_wifi: coverCafeImg,
  gaming_wifi: coverGamingImg,
  corporate_network: coverCorporateImg,
  isp_service: coverIspImg,
  custom: coverModernImg,
};

export function resolveCoverImageSrc(url: string | undefined, styleKey: CoverStyleKey, _variant: 'desktop' | 'mobile' = 'desktop'): string {
  const clean = String(url || '').trim();
  if (clean && !clean.startsWith('preset://')) {
    return clean;
  }
  const styleFromUrl = clean.startsWith('preset://')
    ? (clean.slice('preset://'.length).split(':')[0] as CoverStyleKey)
    : styleKey;
  return DEFAULT_COVER_IMAGE_BY_STYLE[styleFromUrl] || DEFAULT_COVER_IMAGE_BY_STYLE[styleKey] || coverModernImg;
}
