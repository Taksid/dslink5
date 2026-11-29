import app, { serverReady } from '../server';

export default async function handler(req: any, res: any) {
  await serverReady;
  try {
    const rawUrl = String(req.url || '/');
    const qIdx = rawUrl.indexOf('?');
    const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const rawSearch = qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '';
    const params = new URLSearchParams(rawSearch);
    const rewrittenApiPath = params.get('__api_path') || req.query?.__api_path;

    if (rewrittenApiPath) {
      params.delete('__api_path');
      const cleanSubpath = String(rewrittenApiPath).replace(/^\/+/, '');
      const remainingSearch = params.toString();
      const restoredUrl = `/api/${cleanSubpath}${remainingSearch ? `?${remainingSearch}` : ''}`;
      req.url = restoredUrl;
      req.originalUrl = restoredUrl;
    } else if (pathname === '/api/index' || pathname === '/index') {
      const forwardedUri =
        req.headers?.['x-matched-path'] ||
        req.headers?.['x-forwarded-uri'] ||
        req.headers?.['x-original-url'];
      if (typeof forwardedUri === 'string' && forwardedUri.startsWith('/api/')) {
        req.url = forwardedUri;
        req.originalUrl = forwardedUri;
      }
    } else if (!pathname.startsWith('/api/')) {
      const restoredUrl = `/api${pathname.startsWith('/') ? pathname : `/${pathname}`}${
        rawSearch ? `?${rawSearch}` : ''
      }`;
      req.url = restoredUrl;
      req.originalUrl = restoredUrl;
    }
  } catch {
    // Keep original req.url if parsing fails
  }
  return app(req, res);
}

