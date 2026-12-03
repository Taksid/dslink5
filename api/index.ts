import { createRequire } from 'module';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Static runtime references ensure @vercel/nft bundles every node_modules package
// required by the pre-compiled esbuild server bundle (--packages=external).
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import PDFDocument from 'pdfkit';
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

export const SERVERLESS_EXTERNAL_RUNTIME_REFS = [
  express,
  GoogleGenAI,
  Resend,
  createClient,
  Stripe,
  PDFDocument,
  initializeApp,
  getFirestore,
] as const;

// Ensure server.cjs knows it is running inside a serverless runtime before module load
if (!process.env.VERCEL) {
  process.env.VERCEL = '1';
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const requireFn = createRequire(import.meta.url);

let cachedServerModule: { default?: any; app?: any; serverReady?: Promise<any> } | null = null;

function makeSafeErrorRef(): string {
  return `ERR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function loadBundledServer() {
  if (cachedServerModule) return cachedServerModule;

  const candidates = [
    path.resolve(currentDir, '_server.cjs'),
    path.resolve(process.cwd(), 'api', '_server.cjs'),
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
    `Bundled Express server (_server.cjs / dist/server.cjs) not found. Checked: ${candidates.join(', ')}`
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
    const errorRef = makeSafeErrorRef();
    console.error('[Vercel API] Server bootstrap error:', {
      errorRef,
      code: err?.code || 'BOOTSTRAP_ERROR',
      message: err?.message || String(err),
    });
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        code: 'SERVER_INITIALIZATION_ERROR',
        errorRef,
        error: 'Server initialization error. Please retry shortly.',
      });
    }
    return;
  }

  const expressApp = serverMod.app || serverMod.default;
  if (typeof expressApp !== 'function') {
    const errorRef = makeSafeErrorRef();
    console.error('[Vercel API] Express handler unavailable:', { errorRef });
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        code: 'HANDLER_UNAVAILABLE',
        errorRef,
        error: 'Server initialization error. Please retry shortly.',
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
    return await expressApp(req, res);
  } catch (err: any) {
    const errorRef = makeSafeErrorRef();
    console.error('[Vercel API] Express dispatch error:', {
      errorRef,
      code: err?.code || 'DISPATCH_ERROR',
      message: err?.message || String(err),
    });
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.status(500).json({
        success: false,
        code: 'API_REQUEST_ERROR',
        errorRef,
        error: 'Temporary server error. Please retry shortly.',
      });
    }
  }
}
