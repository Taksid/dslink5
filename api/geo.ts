const VARY_GEO_HEADERS =
  'cf-ipcountry, x-vercel-ip-country, x-appengine-country, cloudfront-viewer-country, fastly-client-country, x-country-code';

const INVALID_COUNTRY_SENTINELS = new Set([
  'XX',
  'ZZ',
  'T1',
  'A1',
  'A2',
  'O1',
  'EU',
  'UN',
  'QO',
  'EZ',
  'XA',
  'XB',
  'AN',
  'AP',
]);

function normalizeValidIsoCountry(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;
  if (INVALID_COUNTRY_SENTINELS.has(code)) return null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const enNames = new Intl.DisplayNames(['en'], { type: 'region' });
      const resolved = enNames.of(code);
      if (resolved && resolved.toUpperCase() !== code && !/unknown region/i.test(resolved)) {
        return code;
      }
      return null;
    }
  } catch {
    // fallback below
  }
  return code;
}

/**
 * Edge / serverless country-level geolocation endpoint.
 * Self-contained (zero relative TS imports) for reliable Node ESM execution on Vercel.
 */
export default function handler(req: any, res: any) {
  const headers = req?.headers || {};
  const headerCandidates: Array<[string, string | undefined]> = [
    ['cf-ipcountry', headers['cf-ipcountry']],
    ['x-vercel-ip-country', headers['x-vercel-ip-country']],
    ['x-appengine-country', headers['x-appengine-country']],
    ['cloudfront-viewer-country', headers['cloudfront-viewer-country']],
    ['fastly-client-country', headers['fastly-client-country']],
    ['x-country-code', headers['x-country-code']],
  ];

  let countryCode: string | null = null;
  let source = 'unavailable';

  for (const [headerName, rawVal] of headerCandidates) {
    const val = Array.isArray(rawVal) ? rawVal[0] : rawVal;
    const valid = normalizeValidIsoCountry(val);
    if (valid) {
      countryCode = valid;
      source = `edge_header:${headerName}`;
      break;
    }
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', VARY_GEO_HEADERS);
  res.status(200).json({
    success: true,
    countryCode,
    source,
  });
}
