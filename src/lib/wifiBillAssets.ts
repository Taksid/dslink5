import heroNetworkImg from '../assets/images/hero_wifibill_network_1796761030891.jpg';
import routerGatewayImg from '../assets/images/router_mikrotik_gateway_1796761030951.jpg';
import coverModernImg from '../assets/images/cover_wifi_modern_1796764214876.jpg';
import coverHotelImg from '../assets/images/cover_wifi_hotel_1796764215477.jpg';
import coverCafeImg from '../assets/images/cover_wifi_cafe_1796764216137.jpg';
import coverGamingImg from '../assets/images/cover_wifi_gaming_1796764216243.jpg';
import coverCorporateImg from '../assets/images/cover_wifi_corporate_1796764215581.jpg';
import coverIspImg from '../assets/images/cover_wifi_isp_1796764215742.jpg';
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

export function resolveCoverImageSrc(url: string | undefined, styleKey: CoverStyleKey, variant: 'desktop' | 'mobile' = 'desktop'): string {
  const clean = String(url || '').trim();
  if (clean && !clean.startsWith('preset://')) {
    return clean;
  }
  const styleFromUrl = clean.startsWith('preset://')
    ? (clean.slice('preset://'.length).split(':')[0] as CoverStyleKey)
    : styleKey;
  return DEFAULT_COVER_IMAGE_BY_STYLE[styleFromUrl] || DEFAULT_COVER_IMAGE_BY_STYLE[styleKey] || coverModernImg;
}
