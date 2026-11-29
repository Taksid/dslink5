export type CountryFulfillmentStatus = 'live_local' | 'live_dhl' | 'partner_inquiry';

export interface IsoCountryRecord {
  /** Standard ISO 3166-1 alpha-2 code (uppercase, e.g. 'BD', 'US', 'GB') */
  iso2: string;
  /** Canonical URL slug: 'USA' for United States override, otherwise uppercase iso2 */
  slug: string;
  /** English country name */
  name: string;
  /** Geographic region for directory grouping */
  region:
    | 'South Asia'
    | 'Southeast Asia'
    | 'East Asia'
    | 'Middle East'
    | 'Europe'
    | 'North America'
    | 'Latin America & Caribbean'
    | 'Africa'
    | 'Oceania'
    | 'Central Asia'
    | 'Antarctica & Territories';
  /** Default published language rendered at /<SLUG>/ */
  defaultLang: string;
  /** All published languages for this country (first is defaultLang, always includes 'en') */
  supportedLangs: string[];
  /** Primary currency code */
  currency: string;
  /** Current DSLink fulfillment availability */
  fulfillmentStatus: CountryFulfillmentStatus;
  /** Country-specific shipping summary */
  shippingPolicy: string;
  /** Country-specific tax/customs guidance */
  taxNote: string;
  /** Available payout channels */
  payoutMethods: string[];
  /** Eligible hardware kits */
  kitAvailability: string[];
  /** Eligible Starlink plan types */
  planEligibility: string[];
}

export interface PublishedRetailerLanguageMeta {
  code: string;
  hreflang: string;
  nativeLabel: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}

export const RETAILER_LANGUAGES: Record<string, PublishedRetailerLanguageMeta> = {
  en: { code: 'en', hreflang: 'en', nativeLabel: 'English', englishName: 'English', dir: 'ltr' },
  bn: { code: 'bn', hreflang: 'bn', nativeLabel: 'বাংলা', englishName: 'Bengali', dir: 'ltr' },
  my: { code: 'my', hreflang: 'my', nativeLabel: 'မြန်မာ', englishName: 'Burmese', dir: 'ltr' },
  es: { code: 'es', hreflang: 'es', nativeLabel: 'Español', englishName: 'Spanish', dir: 'ltr' },
  fr: { code: 'fr', hreflang: 'fr', nativeLabel: 'Français', englishName: 'French', dir: 'ltr' },
  ar: { code: 'ar', hreflang: 'ar', nativeLabel: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  ur: { code: 'ur', hreflang: 'ur', nativeLabel: 'اردو', englishName: 'Urdu', dir: 'rtl' },
  fa: { code: 'fa', hreflang: 'fa', nativeLabel: 'فارسی', englishName: 'Persian', dir: 'rtl' },
  he: { code: 'he', hreflang: 'he', nativeLabel: 'עברית', englishName: 'Hebrew', dir: 'rtl' },
  'zh-hans': { code: 'zh-hans', hreflang: 'zh-Hans', nativeLabel: '中文 (简体)', englishName: 'Chinese (Simplified)', dir: 'ltr' },
  de: { code: 'de', hreflang: 'de', nativeLabel: 'Deutsch', englishName: 'German', dir: 'ltr' },
  pt: { code: 'pt', hreflang: 'pt', nativeLabel: 'Português', englishName: 'Portuguese', dir: 'ltr' },
  hi: { code: 'hi', hreflang: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  id: { code: 'id', hreflang: 'id', nativeLabel: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr' },
  ja: { code: 'ja', hreflang: 'ja', nativeLabel: '日本語', englishName: 'Japanese', dir: 'ltr' },
  ko: { code: 'ko', hreflang: 'ko', nativeLabel: '한국어', englishName: 'Korean', dir: 'ltr' },
  ru: { code: 'ru', hreflang: 'ru', nativeLabel: 'Русский', englishName: 'Russian', dir: 'ltr' },
  tr: { code: 'tr', hreflang: 'tr', nativeLabel: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  it: { code: 'it', hreflang: 'it', nativeLabel: 'Italiano', englishName: 'Italian', dir: 'ltr' },
  nl: { code: 'nl', hreflang: 'nl', nativeLabel: 'Nederlands', englishName: 'Dutch', dir: 'ltr' },
  th: { code: 'th', hreflang: 'th', nativeLabel: 'ไทย', englishName: 'Thai', dir: 'ltr' },
  vi: { code: 'vi', hreflang: 'vi', nativeLabel: 'Tiếng Việt', englishName: 'Vietnamese', dir: 'ltr' },
  pl: { code: 'pl', hreflang: 'pl', nativeLabel: 'Polski', englishName: 'Polish', dir: 'ltr' },
};

// Complete 249-entry ISO 3166-1 officially assigned country & territory registry:
// Tuple: [iso2, name, region, defaultLang, extraLangs, currency, fulfillmentStatus]
type RawCountryTuple = [
  string,
  string,
  IsoCountryRecord['region'],
  string,
  string[],
  string,
  CountryFulfillmentStatus
];

const RAW_ISO_3166_1: RawCountryTuple[] = [
  ['AD', 'Andorra', 'Europe', 'es', ['fr', 'en'], 'EUR', 'live_dhl'],
  ['AE', 'United Arab Emirates', 'Middle East', 'ar', ['en'], 'AED', 'live_dhl'],
  ['AF', 'Afghanistan', 'South Asia', 'fa', ['en'], 'AFN', 'partner_inquiry'],
  ['AG', 'Antigua and Barbuda', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['AI', 'Anguilla', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['AL', 'Albania', 'Europe', 'en', ['it'], 'ALL', 'live_dhl'],
  ['AM', 'Armenia', 'Central Asia', 'ru', ['en'], 'AMD', 'live_dhl'],
  ['AO', 'Angola', 'Africa', 'pt', ['en'], 'AOA', 'partner_inquiry'],
  ['AQ', 'Antarctica', 'Antarctica & Territories', 'en', [], 'USD', 'partner_inquiry'],
  ['AR', 'Argentina', 'Latin America & Caribbean', 'es', ['en'], 'ARS', 'live_dhl'],
  ['AS', 'American Samoa', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['AT', 'Austria', 'Europe', 'de', ['en'], 'EUR', 'live_dhl'],
  ['AU', 'Australia', 'Oceania', 'en', [], 'AUD', 'live_dhl'],
  ['AW', 'Aruba', 'Latin America & Caribbean', 'nl', ['es', 'en'], 'AWG', 'partner_inquiry'],
  ['AX', 'Åland Islands', 'Europe', 'en', [], 'EUR', 'partner_inquiry'],
  ['AZ', 'Azerbaijan', 'Central Asia', 'tr', ['ru', 'en'], 'AZN', 'live_dhl'],
  ['BA', 'Bosnia and Herzegovina', 'Europe', 'en', ['de'], 'BAM', 'live_dhl'],
  ['BB', 'Barbados', 'Latin America & Caribbean', 'en', [], 'BBD', 'live_dhl'],
  ['BD', 'Bangladesh', 'South Asia', 'bn', ['en'], 'BDT', 'live_local'],
  ['BE', 'Belgium', 'Europe', 'nl', ['fr', 'de', 'en'], 'EUR', 'live_dhl'],
  ['BF', 'Burkina Faso', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['BG', 'Bulgaria', 'Europe', 'en', [], 'BGN', 'live_dhl'],
  ['BH', 'Bahrain', 'Middle East', 'ar', ['en'], 'BHD', 'live_dhl'],
  ['BI', 'Burundi', 'Africa', 'fr', ['en'], 'BIF', 'partner_inquiry'],
  ['BJ', 'Benin', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['BL', 'Saint Barthélemy', 'Latin America & Caribbean', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['BM', 'Bermuda', 'North America', 'en', [], 'BMD', 'live_dhl'],
  ['BN', 'Brunei Darussalam', 'Southeast Asia', 'id', ['en'], 'BND', 'live_dhl'],
  ['BO', 'Bolivia', 'Latin America & Caribbean', 'es', ['en'], 'BOB', 'partner_inquiry'],
  ['BQ', 'Bonaire, Sint Eustatius and Saba', 'Latin America & Caribbean', 'nl', ['en'], 'USD', 'partner_inquiry'],
  ['BR', 'Brazil', 'Latin America & Caribbean', 'pt', ['en'], 'BRL', 'live_dhl'],
  ['BS', 'Bahamas', 'Latin America & Caribbean', 'en', [], 'BSD', 'live_dhl'],
  ['BT', 'Bhutan', 'South Asia', 'en', ['hi'], 'BTN', 'live_dhl'],
  ['BV', 'Bouvet Island', 'Antarctica & Territories', 'en', [], 'NOK', 'partner_inquiry'],
  ['BW', 'Botswana', 'Africa', 'en', [], 'BWP', 'live_dhl'],
  ['BY', 'Belarus', 'Europe', 'ru', ['en'], 'BYN', 'partner_inquiry'],
  ['BZ', 'Belize', 'Latin America & Caribbean', 'en', ['es'], 'BZD', 'partner_inquiry'],
  ['CA', 'Canada', 'North America', 'en', ['fr'], 'CAD', 'live_dhl'],
  ['CC', 'Cocos (Keeling) Islands', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['CD', 'Congo (Democratic Republic)', 'Africa', 'fr', ['en'], 'CDF', 'partner_inquiry'],
  ['CF', 'Central African Republic', 'Africa', 'fr', ['en'], 'XAF', 'partner_inquiry'],
  ['CG', 'Congo', 'Africa', 'fr', ['en'], 'XAF', 'partner_inquiry'],
  ['CH', 'Switzerland', 'Europe', 'de', ['fr', 'it', 'en'], 'CHF', 'live_dhl'],
  ['CI', "Côte d'Ivoire", 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['CK', 'Cook Islands', 'Oceania', 'en', [], 'NZD', 'partner_inquiry'],
  ['CL', 'Chile', 'Latin America & Caribbean', 'es', ['en'], 'CLP', 'live_dhl'],
  ['CM', 'Cameroon', 'Africa', 'fr', ['en'], 'XAF', 'partner_inquiry'],
  ['CN', 'China', 'East Asia', 'zh-hans', ['en'], 'CNY', 'partner_inquiry'],
  ['CO', 'Colombia', 'Latin America & Caribbean', 'es', ['en'], 'COP', 'live_dhl'],
  ['CR', 'Costa Rica', 'Latin America & Caribbean', 'es', ['en'], 'CRC', 'live_dhl'],
  ['CU', 'Cuba', 'Latin America & Caribbean', 'es', ['en'], 'CUP', 'partner_inquiry'],
  ['CV', 'Cabo Verde', 'Africa', 'pt', ['en'], 'CVE', 'partner_inquiry'],
  ['CW', 'Curaçao', 'Latin America & Caribbean', 'nl', ['es', 'en'], 'ANG', 'partner_inquiry'],
  ['CX', 'Christmas Island', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['CY', 'Cyprus', 'Europe', 'en', ['tr'], 'EUR', 'live_dhl'],
  ['CZ', 'Czechia', 'Europe', 'en', ['de'], 'CZK', 'live_dhl'],
  ['DE', 'Germany', 'Europe', 'de', ['en'], 'EUR', 'live_dhl'],
  ['DJ', 'Djibouti', 'Africa', 'fr', ['ar', 'en'], 'DJF', 'partner_inquiry'],
  ['DK', 'Denmark', 'Europe', 'en', ['de'], 'DKK', 'live_dhl'],
  ['DM', 'Dominica', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['DO', 'Dominican Republic', 'Latin America & Caribbean', 'es', ['en'], 'DOP', 'live_dhl'],
  ['DZ', 'Algeria', 'Africa', 'ar', ['fr', 'en'], 'DZD', 'partner_inquiry'],
  ['EC', 'Ecuador', 'Latin America & Caribbean', 'es', ['en'], 'USD', 'live_dhl'],
  ['EE', 'Estonia', 'Europe', 'en', ['ru'], 'EUR', 'live_dhl'],
  ['EG', 'Egypt', 'Africa', 'ar', ['en'], 'EGP', 'live_dhl'],
  ['EH', 'Western Sahara', 'Africa', 'ar', ['es', 'en'], 'MAD', 'partner_inquiry'],
  ['ER', 'Eritrea', 'Africa', 'ar', ['en'], 'ERN', 'partner_inquiry'],
  ['ES', 'Spain', 'Europe', 'es', ['en'], 'EUR', 'live_dhl'],
  ['ET', 'Ethiopia', 'Africa', 'en', [], 'ETB', 'partner_inquiry'],
  ['FI', 'Finland', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['FJ', 'Fiji', 'Oceania', 'en', ['hi'], 'FJD', 'live_dhl'],
  ['FK', 'Falkland Islands (Malvinas)', 'Latin America & Caribbean', 'en', [], 'FKP', 'partner_inquiry'],
  ['FM', 'Micronesia', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['FO', 'Faroe Islands', 'Europe', 'en', [], 'DKK', 'partner_inquiry'],
  ['FR', 'France', 'Europe', 'fr', ['en'], 'EUR', 'live_dhl'],
  ['GA', 'Gabon', 'Africa', 'fr', ['en'], 'XAF', 'partner_inquiry'],
  ['GB', 'United Kingdom', 'Europe', 'en', [], 'GBP', 'live_dhl'],
  ['GD', 'Grenada', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['GE', 'Georgia', 'Central Asia', 'en', ['ru'], 'GEL', 'live_dhl'],
  ['GF', 'French Guiana', 'Latin America & Caribbean', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['GG', 'Guernsey', 'Europe', 'en', [], 'GBP', 'live_dhl'],
  ['GH', 'Ghana', 'Africa', 'en', [], 'GHS', 'live_dhl'],
  ['GI', 'Gibraltar', 'Europe', 'en', ['es'], 'GIP', 'live_dhl'],
  ['GL', 'Greenland', 'North America', 'en', [], 'DKK', 'partner_inquiry'],
  ['GM', 'Gambia', 'Africa', 'en', [], 'GMD', 'partner_inquiry'],
  ['GN', 'Guinea', 'Africa', 'fr', ['en'], 'GNF', 'partner_inquiry'],
  ['GP', 'Guadeloupe', 'Latin America & Caribbean', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['GQ', 'Equatorial Guinea', 'Africa', 'es', ['fr', 'en'], 'XAF', 'partner_inquiry'],
  ['GR', 'Greece', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['GS', 'South Georgia and the South Sandwich Islands', 'Antarctica & Territories', 'en', [], 'GBP', 'partner_inquiry'],
  ['GT', 'Guatemala', 'Latin America & Caribbean', 'es', ['en'], 'GTQ', 'live_dhl'],
  ['GU', 'Guam', 'Oceania', 'en', [], 'USD', 'live_dhl'],
  ['GW', 'Guinea-Bissau', 'Africa', 'pt', ['en'], 'XOF', 'partner_inquiry'],
  ['GY', 'Guyana', 'Latin America & Caribbean', 'en', [], 'GYD', 'partner_inquiry'],
  ['HK', 'Hong Kong', 'East Asia', 'zh-hans', ['en'], 'HKD', 'live_dhl'],
  ['HM', 'Heard Island and McDonald Islands', 'Antarctica & Territories', 'en', [], 'AUD', 'partner_inquiry'],
  ['HN', 'Honduras', 'Latin America & Caribbean', 'es', ['en'], 'HNL', 'live_dhl'],
  ['HR', 'Croatia', 'Europe', 'en', ['de'], 'EUR', 'live_dhl'],
  ['HT', 'Haiti', 'Latin America & Caribbean', 'fr', ['en'], 'HTG', 'partner_inquiry'],
  ['HU', 'Hungary', 'Europe', 'en', ['de'], 'HUF', 'live_dhl'],
  ['ID', 'Indonesia', 'Southeast Asia', 'id', ['en'], 'IDR', 'live_dhl'],
  ['IE', 'Ireland', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['IL', 'Israel', 'Middle East', 'he', ['ar', 'en'], 'ILS', 'live_dhl'],
  ['IM', 'Isle of Man', 'Europe', 'en', [], 'GBP', 'live_dhl'],
  ['IN', 'India', 'South Asia', 'hi', ['en', 'bn'], 'INR', 'partner_inquiry'],
  ['IO', 'British Indian Ocean Territory', 'Antarctica & Territories', 'en', [], 'USD', 'partner_inquiry'],
  ['IQ', 'Iraq', 'Middle East', 'ar', ['en'], 'IQD', 'partner_inquiry'],
  ['IR', 'Iran', 'Middle East', 'fa', ['en'], 'IRR', 'partner_inquiry'],
  ['IS', 'Iceland', 'Europe', 'en', [], 'ISK', 'live_dhl'],
  ['IT', 'Italy', 'Europe', 'it', ['en'], 'EUR', 'live_dhl'],
  ['JE', 'Jersey', 'Europe', 'en', ['fr'], 'GBP', 'live_dhl'],
  ['JM', 'Jamaica', 'Latin America & Caribbean', 'en', [], 'JMD', 'live_dhl'],
  ['JO', 'Jordan', 'Middle East', 'ar', ['en'], 'JOD', 'live_dhl'],
  ['JP', 'Japan', 'East Asia', 'ja', ['en'], 'JPY', 'live_dhl'],
  ['KE', 'Kenya', 'Africa', 'en', [], 'KES', 'live_dhl'],
  ['KG', 'Kyrgyzstan', 'Central Asia', 'ru', ['en'], 'KGS', 'partner_inquiry'],
  ['KH', 'Cambodia', 'Southeast Asia', 'en', ['zh-hans'], 'KHR', 'live_dhl'],
  ['KI', 'Kiribati', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['KM', 'Comoros', 'Africa', 'ar', ['fr', 'en'], 'KMF', 'partner_inquiry'],
  ['KN', 'Saint Kitts and Nevis', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['KP', 'North Korea', 'East Asia', 'ko', ['en'], 'KPW', 'partner_inquiry'],
  ['KR', 'South Korea', 'East Asia', 'ko', ['en'], 'KRW', 'live_dhl'],
  ['KW', 'Kuwait', 'Middle East', 'ar', ['en'], 'KWD', 'live_dhl'],
  ['KY', 'Cayman Islands', 'Latin America & Caribbean', 'en', [], 'KYD', 'live_dhl'],
  ['KZ', 'Kazakhstan', 'Central Asia', 'ru', ['en'], 'KZT', 'live_dhl'],
  ['LA', 'Laos', 'Southeast Asia', 'th', ['en'], 'LAK', 'partner_inquiry'],
  ['LB', 'Lebanon', 'Middle East', 'ar', ['fr', 'en'], 'LBP', 'partner_inquiry'],
  ['LC', 'Saint Lucia', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['LI', 'Liechtenstein', 'Europe', 'de', ['en'], 'CHF', 'live_dhl'],
  ['LK', 'Sri Lanka', 'South Asia', 'en', [], 'LKR', 'live_dhl'],
  ['LR', 'Liberia', 'Africa', 'en', [], 'LRD', 'partner_inquiry'],
  ['LS', 'Lesotho', 'Africa', 'en', [], 'LSL', 'partner_inquiry'],
  ['LT', 'Lithuania', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['LU', 'Luxembourg', 'Europe', 'fr', ['de', 'en'], 'EUR', 'live_dhl'],
  ['LV', 'Latvia', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['LY', 'Libya', 'Africa', 'ar', ['en'], 'LYD', 'partner_inquiry'],
  ['MA', 'Morocco', 'Africa', 'ar', ['fr', 'en'], 'MAD', 'live_dhl'],
  ['MC', 'Monaco', 'Europe', 'fr', ['en'], 'EUR', 'live_dhl'],
  ['MD', 'Moldova', 'Europe', 'ru', ['en'], 'MDL', 'live_dhl'],
  ['ME', 'Montenegro', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['MF', 'Saint Martin (French part)', 'Latin America & Caribbean', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['MG', 'Madagascar', 'Africa', 'fr', ['en'], 'MGA', 'partner_inquiry'],
  ['MH', 'Marshall Islands', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['MK', 'North Macedonia', 'Europe', 'en', [], 'MKD', 'live_dhl'],
  ['ML', 'Mali', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['MM', 'Myanmar', 'Southeast Asia', 'my', ['en'], 'MMK', 'live_dhl'],
  ['MN', 'Mongolia', 'East Asia', 'en', ['ru'], 'MNT', 'live_dhl'],
  ['MO', 'Macao', 'East Asia', 'zh-hans', ['pt', 'en'], 'MOP', 'live_dhl'],
  ['MP', 'Northern Mariana Islands', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['MQ', 'Martinique', 'Latin America & Caribbean', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['MR', 'Mauritania', 'Africa', 'ar', ['fr', 'en'], 'MRU', 'partner_inquiry'],
  ['MS', 'Montserrat', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['MT', 'Malta', 'Europe', 'en', ['it'], 'EUR', 'live_dhl'],
  ['MU', 'Mauritius', 'Africa', 'en', ['fr'], 'MUR', 'live_dhl'],
  ['MV', 'Maldives', 'South Asia', 'en', [], 'MVR', 'live_dhl'],
  ['MW', 'Malawi', 'Africa', 'en', [], 'MWK', 'live_dhl'],
  ['MX', 'Mexico', 'North America', 'es', ['en'], 'MXN', 'live_dhl'],
  ['MY', 'Malaysia', 'Southeast Asia', 'id', ['en', 'zh-hans'], 'MYR', 'live_dhl'],
  ['MZ', 'Mozambique', 'Africa', 'pt', ['en'], 'MZN', 'live_dhl'],
  ['NA', 'Namibia', 'Africa', 'en', ['de'], 'NAD', 'partner_inquiry'],
  ['NC', 'New Caledonia', 'Oceania', 'fr', ['en'], 'XPF', 'partner_inquiry'],
  ['NE', 'Niger', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['NF', 'Norfolk Island', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['NG', 'Nigeria', 'Africa', 'en', [], 'NGN', 'live_dhl'],
  ['NI', 'Nicaragua', 'Latin America & Caribbean', 'es', ['en'], 'NIO', 'partner_inquiry'],
  ['NL', 'Netherlands', 'Europe', 'nl', ['en'], 'EUR', 'live_dhl'],
  ['NO', 'Norway', 'Europe', 'en', [], 'NOK', 'live_dhl'],
  ['NP', 'Nepal', 'South Asia', 'hi', ['en'], 'NPR', 'live_dhl'],
  ['NR', 'Nauru', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['NU', 'Niue', 'Oceania', 'en', [], 'NZD', 'partner_inquiry'],
  ['NZ', 'New Zealand', 'Oceania', 'en', [], 'NZD', 'live_dhl'],
  ['OM', 'Oman', 'Middle East', 'ar', ['en'], 'OMR', 'live_dhl'],
  ['PA', 'Panama', 'Latin America & Caribbean', 'es', ['en'], 'PAB', 'live_dhl'],
  ['PE', 'Peru', 'Latin America & Caribbean', 'es', ['en'], 'PEN', 'live_dhl'],
  ['PF', 'French Polynesia', 'Oceania', 'fr', ['en'], 'XPF', 'partner_inquiry'],
  ['PG', 'Papua New Guinea', 'Oceania', 'en', [], 'PGK', 'partner_inquiry'],
  ['PH', 'Philippines', 'Southeast Asia', 'en', [], 'PHP', 'live_dhl'],
  ['PK', 'Pakistan', 'South Asia', 'ur', ['en'], 'PKR', 'partner_inquiry'],
  ['PL', 'Poland', 'Europe', 'pl', ['en'], 'PLN', 'live_dhl'],
  ['PM', 'Saint Pierre and Miquelon', 'North America', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['PN', 'Pitcairn', 'Oceania', 'en', [], 'NZD', 'partner_inquiry'],
  ['PR', 'Puerto Rico', 'Latin America & Caribbean', 'es', ['en'], 'USD', 'live_dhl'],
  ['PS', 'Palestine', 'Middle East', 'ar', ['en'], 'ILS', 'partner_inquiry'],
  ['PT', 'Portugal', 'Europe', 'pt', ['en'], 'EUR', 'live_dhl'],
  ['PW', 'Palau', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['PY', 'Paraguay', 'Latin America & Caribbean', 'es', ['en'], 'PYG', 'live_dhl'],
  ['QA', 'Qatar', 'Middle East', 'ar', ['en'], 'QAR', 'live_dhl'],
  ['RE', 'Réunion', 'Africa', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['RO', 'Romania', 'Europe', 'en', [], 'RON', 'live_dhl'],
  ['RS', 'Serbia', 'Europe', 'en', [], 'RSD', 'live_dhl'],
  ['RU', 'Russia', 'Europe', 'ru', ['en'], 'RUB', 'partner_inquiry'],
  ['RW', 'Rwanda', 'Africa', 'en', ['fr'], 'RWF', 'live_dhl'],
  ['SA', 'Saudi Arabia', 'Middle East', 'ar', ['en'], 'SAR', 'live_dhl'],
  ['SB', 'Solomon Islands', 'Oceania', 'en', [], 'SBD', 'partner_inquiry'],
  ['SC', 'Seychelles', 'Africa', 'en', ['fr'], 'SCR', 'partner_inquiry'],
  ['SD', 'Sudan', 'Africa', 'ar', ['en'], 'SDG', 'partner_inquiry'],
  ['SE', 'Sweden', 'Europe', 'en', [], 'SEK', 'live_dhl'],
  ['SG', 'Singapore', 'Southeast Asia', 'en', ['zh-hans'], 'SGD', 'live_dhl'],
  ['SH', 'Saint Helena, Ascension and Tristan da Cunha', 'Africa', 'en', [], 'SHP', 'partner_inquiry'],
  ['SI', 'Slovenia', 'Europe', 'en', ['de', 'it'], 'EUR', 'live_dhl'],
  ['SJ', 'Svalbard and Jan Mayen', 'Europe', 'en', [], 'NOK', 'partner_inquiry'],
  ['SK', 'Slovakia', 'Europe', 'en', [], 'EUR', 'live_dhl'],
  ['SL', 'Sierra Leone', 'Africa', 'en', [], 'SLE', 'partner_inquiry'],
  ['SM', 'San Marino', 'Europe', 'it', ['en'], 'EUR', 'live_dhl'],
  ['SN', 'Senegal', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['SO', 'Somalia', 'Africa', 'ar', ['en'], 'SOS', 'partner_inquiry'],
  ['SR', 'Suriname', 'Latin America & Caribbean', 'nl', ['en'], 'SRD', 'partner_inquiry'],
  ['SS', 'South Sudan', 'Africa', 'en', ['ar'], 'SSP', 'partner_inquiry'],
  ['ST', 'Sao Tome and Principe', 'Africa', 'pt', ['en'], 'STN', 'partner_inquiry'],
  ['SV', 'El Salvador', 'Latin America & Caribbean', 'es', ['en'], 'USD', 'live_dhl'],
  ['SX', 'Sint Maarten (Dutch part)', 'Latin America & Caribbean', 'nl', ['en'], 'ANG', 'partner_inquiry'],
  ['SY', 'Syria', 'Middle East', 'ar', ['en'], 'SYP', 'partner_inquiry'],
  ['SZ', 'Eswatini', 'Africa', 'en', [], 'SZL', 'live_dhl'],
  ['TC', 'Turks and Caicos Islands', 'Latin America & Caribbean', 'en', [], 'USD', 'partner_inquiry'],
  ['TD', 'Chad', 'Africa', 'fr', ['ar', 'en'], 'XAF', 'partner_inquiry'],
  ['TF', 'French Southern Territories', 'Antarctica & Territories', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['TG', 'Togo', 'Africa', 'fr', ['en'], 'XOF', 'partner_inquiry'],
  ['TH', 'Thailand', 'Southeast Asia', 'th', ['en'], 'THB', 'partner_inquiry'],
  ['TJ', 'Tajikistan', 'Central Asia', 'ru', ['fa', 'en'], 'TJS', 'partner_inquiry'],
  ['TK', 'Tokelau', 'Oceania', 'en', [], 'NZD', 'partner_inquiry'],
  ['TL', 'Timor-Leste', 'Southeast Asia', 'pt', ['id', 'en'], 'USD', 'partner_inquiry'],
  ['TM', 'Turkmenistan', 'Central Asia', 'ru', ['tr', 'en'], 'TMT', 'partner_inquiry'],
  ['TN', 'Tunisia', 'Africa', 'ar', ['fr', 'en'], 'TND', 'partner_inquiry'],
  ['TO', 'Tonga', 'Oceania', 'en', [], 'TOP', 'live_dhl'],
  ['TR', 'Turkey', 'Middle East', 'tr', ['en'], 'TRY', 'partner_inquiry'],
  ['TT', 'Trinidad and Tobago', 'Latin America & Caribbean', 'en', [], 'TTD', 'live_dhl'],
  ['TV', 'Tuvalu', 'Oceania', 'en', [], 'AUD', 'partner_inquiry'],
  ['TW', 'Taiwan', 'East Asia', 'zh-hans', ['en'], 'TWD', 'live_dhl'],
  ['TZ', 'Tanzania', 'Africa', 'en', [], 'TZS', 'partner_inquiry'],
  ['UA', 'Ukraine', 'Europe', 'ru', ['en'], 'UAH', 'partner_inquiry'],
  ['UG', 'Uganda', 'Africa', 'en', [], 'UGX', 'partner_inquiry'],
  ['UM', 'United States Minor Outlying Islands', 'Oceania', 'en', [], 'USD', 'partner_inquiry'],
  ['US', 'United States', 'North America', 'en', ['es'], 'USD', 'live_dhl'],
  ['UY', 'Uruguay', 'Latin America & Caribbean', 'es', ['en'], 'UYU', 'live_dhl'],
  ['UZ', 'Uzbekistan', 'Central Asia', 'ru', ['en'], 'UZS', 'partner_inquiry'],
  ['VA', 'Holy See (Vatican City)', 'Europe', 'it', ['en'], 'EUR', 'partner_inquiry'],
  ['VC', 'Saint Vincent and the Grenadines', 'Latin America & Caribbean', 'en', [], 'XCD', 'partner_inquiry'],
  ['VE', 'Venezuela', 'Latin America & Caribbean', 'es', ['en'], 'VES', 'partner_inquiry'],
  ['VG', 'Virgin Islands (British)', 'Latin America & Caribbean', 'en', [], 'USD', 'partner_inquiry'],
  ['VI', 'Virgin Islands (U.S.)', 'Latin America & Caribbean', 'en', ['es'], 'USD', 'live_dhl'],
  ['VN', 'Vietnam', 'Southeast Asia', 'vi', ['en'], 'VND', 'partner_inquiry'],
  ['VU', 'Vanuatu', 'Oceania', 'en', ['fr'], 'VUV', 'live_dhl'],
  ['WF', 'Wallis and Futuna', 'Oceania', 'fr', ['en'], 'XPF', 'partner_inquiry'],
  ['WS', 'Samoa', 'Oceania', 'en', [], 'WST', 'live_dhl'],
  ['YE', 'Yemen', 'Middle East', 'ar', ['en'], 'YER', 'partner_inquiry'],
  ['YT', 'Mayotte', 'Africa', 'fr', ['en'], 'EUR', 'partner_inquiry'],
  ['ZA', 'South Africa', 'Africa', 'en', [], 'ZAR', 'partner_inquiry'],
  ['ZM', 'Zambia', 'Africa', 'en', [], 'ZMW', 'live_dhl'],
  ['ZW', 'Zimbabwe', 'Africa', 'en', [], 'USD', 'live_dhl'],
];

function buildCountryRecord(row: RawCountryTuple): IsoCountryRecord {
  const [iso2, name, region, defaultLang, extraLangs, currency, fulfillmentStatus] = row;
  const slug = iso2 === 'US' ? 'USA' : iso2;
  const langSet = new Set<string>([defaultLang, ...extraLangs, 'en']);
  const supportedLangs = Array.from(langSet).filter((l) => Boolean(RETAILER_LANGUAGES[l]));

  const isBd = iso2 === 'BD';
  const shippingPolicy = isBd
    ? 'FREE nationwide courier delivery across all 64 districts of Bangladesh (Steadfast / Pathao), with COD on purchase kits and retailer-branded parcel labels.'
    : fulfillmentStatus === 'live_dhl'
    ? `International DHL Express / FedEx dropshipping to ${name} with retailer-branded commercial packing slips. Advance USD payment required (no international COD).`
    : `Partner applications are open for ${name}. Direct fulfillment and local activation support are reviewed case-by-case based on destination regulations and Starlink availability.`;

  const taxNote = isBd
    ? 'Charged in BDT. Applicable VAT/tax itemized separately on official DEV SPARK SOFT LIMITED invoices.'
    : `Billed in USD (with local ${currency} display guidance). Destination import duties or local taxes remain the buyer/recipient responsibility per local customs rules.`;

  const payoutMethods = isBd
    ? ['bKash', 'Nagad', 'Bank Transfer (NPSB)']
    : ['International Bank Transfer (SWIFT / Wise)', 'bKash / Nagad (BD-linked partner accounts)'];

  const kitAvailability = isBd
    ? [
        'Starlink Mini Global — Global Roaming (৳21,500)',
        'Starlink Standard 4X Global — Global Roaming — Roam Unlimited (৳41,500)',
        'Starlink Standard 4X Bangladesh — Bangladesh Only (৳11,500)',
        'Starlink Standard 4X Rental — One-time activation fee (৳3,000)',
      ]
    : fulfillmentStatus === 'live_dhl'
    ? [
        'Starlink Standard 4X Global — Global Roaming — Roam Unlimited (৳41,500)',
        'Starlink Mini Global — Global Roaming (৳21,500)',
      ]
    : ['Partner Inquiry Open — Global Roam & Regional Distribution Allocation'];

  const planEligibility = isBd
    ? [
        'Kit + Package & Activation (Residential Lite, Residential, Roam 50GB, Roam Unlimited)',
        'Kit Only — Without Package',
        'Bangladesh Rental (Fixed Residential Address Only)',
      ]
    : fulfillmentStatus === 'live_dhl'
    ? ['Kit + Package & Activation (where locally authorized)', 'Kit Only — Without Package']
    : ['Subject to local Starlink regulatory authorization in ' + name];

  return {
    iso2,
    slug,
    name,
    region,
    defaultLang,
    supportedLangs,
    currency,
    fulfillmentStatus,
    shippingPolicy,
    taxNote,
    payoutMethods,
    kitAvailability,
    planEligibility,
  };
}

export const ISO_COUNTRIES: readonly IsoCountryRecord[] = RAW_ISO_3166_1.map(buildCountryRecord);

const COUNTRY_BY_SLUG = new Map<string, IsoCountryRecord>();
const COUNTRY_BY_ISO2 = new Map<string, IsoCountryRecord>();

for (const c of ISO_COUNTRIES) {
  COUNTRY_BY_SLUG.set(c.slug.toUpperCase(), c);
  COUNTRY_BY_ISO2.set(c.iso2.toUpperCase(), c);
}

export function getCountryBySlug(slug?: string | null): IsoCountryRecord | undefined {
  if (!slug) return undefined;
  const upper = slug.trim().toUpperCase();
  return COUNTRY_BY_SLUG.get(upper) || (upper === 'US' ? COUNTRY_BY_ISO2.get('US') : undefined);
}

export function getCountryByIso2(iso2?: string | null): IsoCountryRecord | undefined {
  if (!iso2) return undefined;
  const upper = iso2.trim().toUpperCase();
  if (upper === 'USA') return COUNTRY_BY_ISO2.get('US');
  return COUNTRY_BY_ISO2.get(upper);
}

export function buildCountryRetailerPath(countrySlug: string, lang?: string | null): string {
  const country = getCountryBySlug(countrySlug) || getCountryByIso2(countrySlug);
  if (!country) return '/retailer';
  const cleanLang = (lang || '').trim().toLowerCase();
  if (!cleanLang || cleanLang === country.defaultLang) {
    return `/${country.slug}/`;
  }
  if (country.supportedLangs.includes(cleanLang)) {
    return `/${country.slug}/${cleanLang}/`;
  }
  return `/${country.slug}/`;
}

export interface ParsedRetailerRoute {
  kind: 'worldwide' | 'country' | 'redirect_to_canonical';
  country?: IsoCountryRecord;
  lang?: string;
  redirectTarget?: string;
}

/**
 * Parses public retailer routes:
 * - /retailer -> worldwide entry & crawlable 249-country directory
 * - /BD/, /USA/, /MM/, /CA/, ... -> country root in country's default language
 * - /BD/en/, /USA/es/, /MM/en/, /CA/fr/, ... -> explicit published country-language page
 * - Case or missing trailing slash normalization -> 301 redirect target (e.g. /us/ -> /USA/, /bd -> /BD/)
 */
export function parsePublicRetailerRoute(pathnameInput?: string | null): ParsedRetailerRoute | null {
  const raw = (pathnameInput || '/').split('?')[0].split('#')[0];
  const lowerTrimmed = raw.replace(/\/+$/, '').toLowerCase() || '/';

  if (lowerTrimmed === '/retailer') {
    if (raw !== '/retailer') {
      return { kind: 'redirect_to_canonical', redirectTarget: '/retailer' };
    }
    return { kind: 'worldwide' };
  }

  // Never collide with existing storefront locale prefixes (/bn, /my, /zh-hans) when lowercase
  const segments = raw.split('/').filter(Boolean);
  if (segments.length === 0 || segments.length > 2) return null;

  const firstRaw = segments[0];
  const firstLower = firstRaw.toLowerCase();

  // Preserve existing top-level storefront locale roots (/bn, /my, /zh-hans, /en)
  if (
    firstRaw === firstLower &&
    (firstLower === 'bn' || firstLower === 'my' || firstLower === 'zh-hans' || firstLower === 'en')
  ) {
    return null;
  }

  // Match uppercase country slug (or /US/ -> /USA/ redirect, or /BD without trailing slash -> /BD/)
  const firstUpper = firstRaw.toUpperCase();
  const isExactSlugMatch = COUNTRY_BY_SLUG.has(firstUpper);
  const isUsAlias = firstUpper === 'US';
  if (!isExactSlugMatch && !isUsAlias) return null;

  // Reject lowercase 2-letter non-country storefront routes if any exist (only 'bn', 'my', 'en' exist and were excluded above)
  const country = isUsAlias ? COUNTRY_BY_ISO2.get('US')! : COUNTRY_BY_SLUG.get(firstUpper)!;

  if (segments.length === 1) {
    const canonical = `/${country.slug}/`;
    if (raw !== canonical) {
      return { kind: 'redirect_to_canonical', country, lang: country.defaultLang, redirectTarget: canonical };
    }
    return { kind: 'country', country, lang: country.defaultLang };
  }

  // Two segments: /<COUNTRY>/<lang>/
  const langSeg = segments[1].toLowerCase();
  if (!country.supportedLangs.includes(langSeg)) {
    return null;
  }

  // Default language lives at /<COUNTRY>/ root, not duplicated at /<COUNTRY>/<defaultLang>/
  if (langSeg === country.defaultLang) {
    return {
      kind: 'redirect_to_canonical',
      country,
      lang: country.defaultLang,
      redirectTarget: `/${country.slug}/`,
    };
  }

  const canonical = `/${country.slug}/${langSeg}/`;
  if (raw !== canonical) {
    return { kind: 'redirect_to_canonical', country, lang: langSeg, redirectTarget: canonical };
  }
  return { kind: 'country', country, lang: langSeg };
}

export function getRetailerLanguageMeta(lang?: string | null): PublishedRetailerLanguageMeta {
  const key = (lang || 'en').toLowerCase();
  return RETAILER_LANGUAGES[key] || RETAILER_LANGUAGES.en;
}
