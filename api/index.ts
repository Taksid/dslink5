import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Ensure server.cjs knows it is running inside a serverless runtime before module load
if (!process.env.VERCEL) {
  process.env.VERCEL = '1';
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const requireFn = createRequire(import.meta.url);

let cachedServerModule: { default?: any; app?: any; serverReady?: Promise<any> } | null = null;

function loadBundledServer() {
  if (cachedServerModule) return cachedServerModule;

  const candidates = [
    path.resolve(process.cwd(), 'dist', 'server.cjs'),
    path.resolve(currentDir, '..', 'dist', 'server.cjs'),
    path.resolve(currentDir, 'dist', 'server.cjs'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      cachedServerModule = requireFn(candidate);
      return cachedServerModule!;
    }
  }

  throw new Error(
    `Bundled Express server (dist/server.cjs) not found. Checked: ${candidates.join(', ')}`
  );
}

export default async function handler(req: any, res: any) {
  let serverMod: { default?: any; app?: any; serverReady?: Promise<any> };
  try {
    serverMod = loadBundledServer();
    if (serverMod.serverReady) {
      await serverMod.serverReady;
    }
  } catch (err: any) {
    console.error('[Vercel API] Server bootstrap error:', err?.message || err);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        error: 'Server initialization error. Please retry shortly.',
      });
    }
    return;
  }

  const expressApp = serverMod.app || serverMod.default;
  if (typeof expressApp !== 'function') {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        error: 'Express handler unavailable.',
      });
    }
    return;
  }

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

  try {
    return expressApp(req, res);
  } catch (err: any) {
    console.error('[Vercel API] Express dispatch error:', err?.message || err);
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        error: 'API request handler error.',
      });
    }
  }
}
