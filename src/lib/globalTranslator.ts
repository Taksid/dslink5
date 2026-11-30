import type { AppLanguage } from './i18n';
import { translateToMyanmar } from './myanmarTranslations';

const AR_EXACT_DICT: Record<string, string> = {
  'Home': 'الرئيسية',
  'Starlink Kits': 'أجهزة ستارلينك',
  'Rental': 'التأجير',
  'Roaming': 'التجوال',
  'Delivery': 'التوصيل العالمي',
  'Warranty': 'الضمان',
  'Track Order': 'تتبع الطلب',
  'Legal': 'الشؤون القانونية',
  'Cart': 'سلة التسوق',
  'Order Now': 'اطلب الآن',
  'Buy Now': 'اشترِ الآن',
  'Rent Now': 'استأجر الآن',
  'Add to Cart': 'أضف إلى السلة',
};

const ES_EXACT_DICT: Record<string, string> = {
  'Home': 'Inicio',
  'Starlink Kits': 'Kits de Starlink',
  'Rental': 'Alquiler',
  'Roaming': 'Itinerancia',
  'Delivery': 'Entrega Global',
  'Warranty': 'Garantía',
  'Track Order': 'Rastrear Pedido',
  'Legal': 'Legal',
  'Cart': 'Carrito',
  'Order Now': 'Ordenar Ahora',
  'Buy Now': 'Comprar Ahora',
  'Rent Now': 'Alquilar Ahora',
  'Add to Cart': 'Añadir al Carrito',
};

const FR_EXACT_DICT: Record<string, string> = {
  'Home': 'Accueil',
  'Starlink Kits': 'Kits Starlink',
  'Rental': 'Location',
  'Roaming': 'Itinérance',
  'Delivery': 'Livraison Mondiale',
  'Warranty': 'Garantie',
  'Track Order': 'Suivre la Commande',
  'Legal': 'Mentions Légales',
  'Cart': 'Panier',
  'Order Now': 'Commander',
  'Buy Now': 'Acheter',
  'Rent Now': 'Louer',
  'Add to Cart': 'Ajouter au Panier',
};

const DE_EXACT_DICT: Record<string, string> = {
  'Home': 'Startseite',
  'Starlink Kits': 'Starlink-Kits',
  'Rental': 'Miete',
  'Roaming': 'Roaming',
  'Delivery': 'Weltweite Lieferung',
  'Warranty': 'Garantie',
  'Track Order': 'Bestellung Verfolgen',
  'Legal': 'Rechtliches',
  'Cart': 'Warenkorb',
  'Order Now': 'Jetzt Bestellen',
  'Buy Now': 'Jetzt Kaufen',
  'Rent Now': 'Jetzt Mieten',
  'Add to Cart': 'In den Warenkorb',
};

const ZH_CN_EXACT_DICT: Record<string, string> = {
  'Home': '首页',
  'Home Page': '首页',
  'Packages': '网络套餐',
  'Internet Packages': '卫星网络套餐',
  'Starlink Kits': 'Starlink 套件',
  'Starlink Kits & Shop': 'Starlink 套件商城',
  'Starlink Shop': 'Starlink 商城',
  'Kits': '硬件套件',
  'Rental': '设备租赁',
  'Roaming': '漫游套餐',
  'Delivery': '全球配送',
  'Worldwide Delivery': '全球配送',
  'Warranty': '保修服务',
  'Track': '订单追踪',
  'Track Order': '追踪订单',
  'Track Your Order': '追踪您的订单',
  'Legal': '法律与政策',
  'Legal Center': '政策中心',
  'Cart': '购物车',
  'Order Now': '立即订购',
  'Buy Now': '立即购买',
  'Rent Now': '立即租赁',
  'Add to Cart': '加入购物车',
  'Added to Cart': '已加入购物车',
  'Details': '查看详情',
};

export function translateUiPhrase(
  lang: AppLanguage | string,
  bnText: string,
  myText: string,
  enText: string,
  zhText?: string
): string {
  const l = (lang || 'en').toLowerCase();
  if (l === 'bn') return bnText || enText;
  if (l === 'my') {
    if (myText && myText !== enText) return myText;
    return translateToMyanmar(enText, bnText);
  }
  if (l === 'zh-cn' || l === 'zh-hans' || l === 'zh-tw') {
    if (zhText) return zhText;
    const trimmed = (enText || '').trim();
    if (ZH_CN_EXACT_DICT[trimmed]) return ZH_CN_EXACT_DICT[trimmed];
  }
  if (l === 'ar' && AR_EXACT_DICT[enText?.trim()]) return AR_EXACT_DICT[enText.trim()];
  if (l === 'es' && ES_EXACT_DICT[enText?.trim()]) return ES_EXACT_DICT[enText.trim()];
  if (l === 'fr' && FR_EXACT_DICT[enText?.trim()]) return FR_EXACT_DICT[enText.trim()];
  if (l === 'de' && DE_EXACT_DICT[enText?.trim()]) return DE_EXACT_DICT[enText.trim()];
  return enText;
}
