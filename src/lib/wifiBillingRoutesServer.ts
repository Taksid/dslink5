import type { Express, NextFunction, Request, Response } from 'express';
import type http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifySignedWifiToken, wifiBillingEngine } from './wifiBillingEngineServer';
import {
  generateSaasSubscriptionInvoicePdfBuffer,
  generateVoucherCardsPdfBuffer,
} from './wifiBillingPdfServer';
import { resolvePublicAppOrigin } from './stripeServer';

interface WifiAuthRequest extends Request {
  wifiAuth?: {
    sub: string;
    role: 'super_admin' | 'merchant_owner' | 'merchant_staff' | 'customer';
    merchantId?: string;
  };
}

// Sliding-window rate limiter per IP + bucket
const rateLimitBuckets = new Map<string, number[]>();

function createRateLimiter(bucket: string, maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const hits = (rateLimitBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxHits) {
      return res.status(429).json({
        success: false,
        error: 'Rate limit exceeded. Please wait briefly and try again.',
      });
    }
    hits.push(now);
    rateLimitBuckets.set(key, hits);
    next();
  };
}

function requireMerchantAuth(req: WifiAuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = bearer ? verifySignedWifiToken(bearer) : null;
  if (!decoded || (decoded.role !== 'merchant_owner' && decoded.role !== 'merchant_staff') || !decoded.merchantId) {
    return res.status(401).json({ success: false, error: 'Unauthorized: valid merchant session required.' });
  }
  req.wifiAuth = decoded;
  next();
}

export function registerWifiBillingRoutes(opts: {
  app: Express;
  isAuthorizedAdminRequest: (req: Request) => Promise<boolean> | boolean;
}) {
  const { app, isAuthorizedAdminRequest } = opts;

  const requireSuperAdminAuth = async (req: WifiAuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = bearer ? verifySignedWifiToken(bearer) : null;
    if (decoded?.role === 'super_admin') {
      req.wifiAuth = decoded;
      return next();
    }
    try {
      const legacyAdmin = await isAuthorizedAdminRequest(req);
      if (legacyAdmin) {
        req.wifiAuth = { sub: 'super_admin_devspark', role: 'super_admin' };
        return next();
      }
    } catch {
      // fall through
    }
    return res.status(401).json({ success: false, error: 'Unauthorized: Super-Admin access required.' });
  };

  const authRateLimit = createRateLimiter('wifibill_auth', 25, 60_000);
  const portalRateLimit = createRateLimiter('wifibill_portal', 45, 60_000);
  const webhookRateLimit = createRateLimiter('wifibill_webhook', 60, 60_000);

  const sendError = (res: Response, err: any, fallbackStatus = 400) => {
    const status = typeof err?.statusCode === 'number' ? err.statusCode : fallbackStatus;
    return res.status(status).json({
      success: false,
      error: err?.message || 'Operation failed.',
      ...(err?.code ? { code: err.code } : {}),
    });
  };

  // ---------------------------------------------------------------------------
  // 1. Public Platform Snapshot & Subdomain/Host Portal Resolution
  // ---------------------------------------------------------------------------
  app.get('/api/wifibill/public-metrics', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: wifiBillingEngine.getPublicPlatformSnapshot() });
  });

  app.get('/api/wifibill/media/:assetId', (req, res) => {
    const asset = wifiBillingEngine.getMediaAssetBuffer(req.params.assetId);
    if (!asset) {
      return res.status(404).json({ success: false, error: 'Media asset not found.' });
    }
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(asset.buffer);
  });

  app.get('/api/wifibill/portal/:slug', (req, res) => {
    try {
      const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0];
      const lookup = req.params.slug === '_host' ? hostHeader : req.params.slug;
      let useDraftSnapshot = false;
      if (req.query.preview === 'draft') {
        const authHeader = req.headers.authorization || '';
        const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const decoded = bearer ? verifySignedWifiToken(bearer) : null;
        const resolved = wifiBillingEngine.resolveMerchantBySlugOrDomain(lookup);
        if (decoded && resolved && decoded.merchantId === resolved.id) {
          useDraftSnapshot = true;
        }
      }
      const portal = wifiBillingEngine.getCaptivePortalPublicData(lookup, useDraftSnapshot);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, ...portal });
    } catch (err) {
      sendError(res, err, 404);
    }
  });

  app.post('/api/wifibill/portal/:slug/coupon-preview', portalRateLimit, (req, res) => {
    try {
      const merchant = wifiBillingEngine.resolveMerchantBySlugOrDomain(req.params.slug);
      if (!merchant) return res.status(404).json({ success: false, error: 'Merchant portal not found.' });
      const preview = wifiBillingEngine.applyCouponPreview(
        merchant.id,
        String(req.body?.packageId || ''),
        req.body?.couponCode
      );
      res.json({ success: true, preview });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/portal/:slug/payments/initiate', portalRateLimit, async (req, res) => {
    try {
      const result = await wifiBillingEngine.initiatePortalPayment(req.params.slug, req.body || {});
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/wifibill/portal/:slug/payments/:paymentId/status', portalRateLimit, (req, res) => {
    try {
      const statusData = wifiBillingEngine.getPortalPaymentStatus(req.params.slug, req.params.paymentId);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, ...statusData });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/portal/:slug/vouchers/redeem', portalRateLimit, async (req, res) => {
    try {
      const resData = await wifiBillingEngine.redeemVoucherOnPortal(
        req.params.slug,
        String(req.body?.voucherCode || ''),
        req.body?.phone,
        req.body?.macAddress
      );
      res.json({ success: true, ...resData });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/portal/:slug/customer/request-otp', authRateLimit, (req, res) => {
    try {
      const result = wifiBillingEngine.requestCustomerOtp(req.params.slug, String(req.body?.phone || ''));
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/portal/:slug/customer/verify-otp', authRateLimit, (req, res) => {
    try {
      const result = wifiBillingEngine.verifyCustomerOtp(
        req.params.slug,
        String(req.body?.phone || ''),
        String(req.body?.otpCode || '')
      );
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // 2. DSLink Pay Verified Callback & Webhook Endpoint (HMAC-SHA256)
  // ---------------------------------------------------------------------------
  app.post('/api/wifibill/webhooks/dslink-pay', webhookRateLimit, async (req, res) => {
    try {
      const signature = String(req.headers['x-dslink-signature'] || '');
      const rawBody =
        typeof req.body === 'string'
          ? req.body
          : String(req.body?.rawPayload || JSON.stringify(req.body || {}));

      if (!wifiBillingEngine.verifyDslinkPaySignature(rawBody, signature)) {
        return res.status(401).json({
          success: false,
          error: 'Invalid DSLink Pay HMAC-SHA256 webhook signature.',
        });
      }

      const parsed = typeof req.body?.rawPayload === 'string' ? JSON.parse(req.body.rawPayload) : req.body;
      const paymentId = String(parsed?.paymentId || '');
      if (!paymentId) {
        return res.status(400).json({ success: false, error: 'Missing paymentId in webhook payload.' });
      }

      const activation = await wifiBillingEngine.processVerifiedPaymentAndActivate({
        paymentId,
        gatewayTransactionId: parsed?.trxId,
        actorId: 'dslink_pay_webhook',
        actorRole: 'super_admin',
        actorName: 'DSLink Pay Webhook',
      });

      res.json({ success: true, ...activation });
    } catch (err) {
      sendError(res, err, 500);
    }
  });

  // ---------------------------------------------------------------------------
  // 3. Merchant Authentication & Registration
  // ---------------------------------------------------------------------------
  app.post('/api/wifibill/auth/register', authRateLimit, (req, res) => {
    try {
      const created = wifiBillingEngine.registerMerchant(req.body || {});
      res.status(201).json({ success: true, ...created });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/auth/login', authRateLimit, (req, res) => {
    try {
      const result = wifiBillingEngine.loginMerchant(
        String(req.body?.identifier || req.body?.email || ''),
        String(req.body?.password || '')
      );
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err, 401);
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Isolated Merchant Dashboard Routes (Strictly Scoped to req.wifiAuth.merchantId)
  // ---------------------------------------------------------------------------
  app.get('/api/wifibill/merchant/dashboard', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const data = wifiBillingEngine.getMerchantDashboardPayload(req.wifiAuth!.merchantId!);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, ...data });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/packages', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const pkg = wifiBillingEngine.createOrUpdatePackage(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, package: pkg });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/wifibill/merchant/packages/:packageId', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      wifiBillingEngine.deletePackage(req.wifiAuth!.merchantId!, req.params.packageId);
      res.json({ success: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/vouchers/generate', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const result = wifiBillingEngine.generateVouchersBatch(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/wifibill/merchant/vouchers/pdf', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const merchantId = req.wifiAuth!.merchantId!;
      const merchant = wifiBillingEngine.toPublicMerchant(wifiBillingEngine.getMerchantByIdOrThrow(merchantId));
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      const vouchers = wifiBillingEngine.getVouchersByBatchOrIds(merchantId, batchId);
      if (vouchers.length === 0) {
        return res.status(404).json({ success: false, error: 'No vouchers found to export.' });
      }
      const reqOrigin = `${req.protocol}://${req.get('host') || 'devsparksoft.com.bd'}`;
      const pdf = await generateVoucherCardsPdfBuffer({
        merchant,
        vouchers,
        portalOrigin: resolvePublicAppOrigin(reqOrigin),
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="dslink-vouchers-${merchant.subdomain}${batchId ? `-${batchId}` : ''}.pdf"`
      );
      res.send(pdf);
    } catch (err) {
      sendError(res, err, 500);
    }
  });

  app.post('/api/wifibill/merchant/coupons', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const coupon = wifiBillingEngine.createCoupon(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, coupon });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/routers', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const router = await wifiBillingEngine.saveRouterConfig(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, router });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/routers/:routerId/test', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const testRes = await wifiBillingEngine.testRouterLive(req.wifiAuth!.merchantId!, req.params.routerId);
      res.json({ success: true, ...testRes });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/routers/:routerId/configure', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const cfgRes = await wifiBillingEngine.autoConfigureRouterLive(req.wifiAuth!.merchantId!, req.params.routerId);
      res.json({ success: true, ...cfgRes });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/routers/:routerId/rollback', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const rbRes = wifiBillingEngine.rollbackRouterConfig(req.wifiAuth!.merchantId!, req.params.routerId);
      res.json({ success: true, ...rbRes });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/wifibill/merchant/routers/:routerId/scripts', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const scripts = wifiBillingEngine.exportRouterScripts(req.wifiAuth!.merchantId!, req.params.routerId);
      res.json({ success: true, ...scripts });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/sessions/:sessionId/disconnect', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const session = await wifiBillingEngine.disconnectCustomerSession(req.wifiAuth!.merchantId!, req.params.sessionId);
      res.json({ success: true, session });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/wifibill/merchant/branding', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.updateMerchantBranding(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/media/upload', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const kind = req.body?.kind === 'logo' || req.body?.kind === 'favicon' ? req.body.kind : 'cover';
      const asset = wifiBillingEngine.saveUploadedMediaAsset(
        req.wifiAuth!.merchantId!,
        String(req.body?.dataUrl || ''),
        kind
      );
      res.json({ success: true, asset });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/covers', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.saveMerchantCover(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/wifibill/merchant/covers/:coverId', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.deleteMerchantCover(req.wifiAuth!.merchantId!, req.params.coverId);
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/covers/reorder', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.reorderMerchantCovers(
        req.wifiAuth!.merchantId!,
        Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : []
      );
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/covers/:coverId/default', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.setDefaultMerchantCover(req.wifiAuth!.merchantId!, req.params.coverId);
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/wifibill/merchant/portal-slider', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.updateMerchantSliderConfig(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/announcements', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.saveMerchantAnnouncement(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/wifibill/merchant/announcements/:announcementId', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.deleteMerchantAnnouncement(
        req.wifiAuth!.merchantId!,
        req.params.announcementId
      );
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/announcements/reorder', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.reorderMerchantAnnouncements(
        req.wifiAuth!.merchantId!,
        Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : []
      );
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/portal-builder/template', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.applyPortalTemplate(req.wifiAuth!.merchantId!, req.body?.templateId);
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/wifibill/merchant/portal-builder/draft', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.savePortalDraft(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/portal-builder/publish', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.publishPortalDraft(req.wifiAuth!.merchantId!);
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/wifibill/merchant/payment-methods/:methodId', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.updateMerchantPaymentConfig(
        req.wifiAuth!.merchantId!,
        req.params.methodId as any,
        req.body || {}
      );
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/wifibill/merchant/payment-methods/:methodId', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.deleteCustomPaymentGateway(
        req.wifiAuth!.merchantId!,
        req.params.methodId
      );
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/payments/:paymentId/approve', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.getMerchantByIdOrThrow(req.wifiAuth!.merchantId!);
      const { payments } = wifiBillingEngine.getMerchantDashboardPayload(merchant.id);
      if (!payments.some((p) => p.id === req.params.paymentId)) {
        return res.status(404).json({ success: false, error: 'Payment does not belong to this merchant.' });
      }
      const activated = await wifiBillingEngine.processVerifiedPaymentAndActivate({
        paymentId: req.params.paymentId,
        actorId: merchant.id,
        actorRole: 'merchant_owner',
        actorName: merchant.ownerName,
      });
      res.json({ success: true, ...activated });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/payments/:paymentId/reject', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.getMerchantByIdOrThrow(req.wifiAuth!.merchantId!);
      const payment = wifiBillingEngine.rejectManualPayment(
        merchant.id,
        req.params.paymentId,
        String(req.body?.reason || ''),
        merchant.ownerName
      );
      res.json({ success: true, payment });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/payments/:paymentId/refund', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.getMerchantByIdOrThrow(req.wifiAuth!.merchantId!);
      const payment = wifiBillingEngine.refundPayment(
        merchant.id,
        req.params.paymentId,
        String(req.body?.reason || ''),
        merchant.ownerName
      );
      res.json({ success: true, payment });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/subscription/renew', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const invoice = wifiBillingEngine.renewMerchantSubscription(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, invoice });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/wifibill/merchant/subscription/invoices/:invoiceId/pdf', requireMerchantAuth, async (req: WifiAuthRequest, res) => {
    try {
      const payload = wifiBillingEngine.getMerchantDashboardPayload(req.wifiAuth!.merchantId!);
      const invoice = payload.saasInvoices.find((i) => i.id === req.params.invoiceId);
      if (!invoice) return res.status(404).json({ success: false, error: 'Subscription invoice not found.' });
      const pdf = await generateSaasSubscriptionInvoicePdfBuffer({
        invoice,
        merchant: payload.merchant,
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
      res.send(pdf);
    } catch (err) {
      sendError(res, err, 500);
    }
  });

  app.post('/api/wifibill/merchant/tickets', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const ticket = wifiBillingEngine.createSupportTicket(req.wifiAuth!.merchantId!, req.body || {});
      res.json({ success: true, ticket });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/merchant/tickets/:ticketId/reply', requireMerchantAuth, (req: WifiAuthRequest, res) => {
    try {
      const merchant = wifiBillingEngine.getMerchantByIdOrThrow(req.wifiAuth!.merchantId!);
      const ticket = wifiBillingEngine.replySupportTicket(
        req.params.ticketId,
        'merchant',
        merchant.ownerName,
        String(req.body?.message || '')
      );
      res.json({ success: true, ticket });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // 5. DevSpark Soft Super-Admin Control Panel Routes
  // ---------------------------------------------------------------------------
  app.get('/api/wifibill/admin/auth/status', (_req, res) => {
    res.json({ success: true, ...wifiBillingEngine.getSuperAdminAuthStatus() });
  });

  app.post('/api/wifibill/admin/auth/claim', authRateLimit, (req, res) => {
    try {
      const result = wifiBillingEngine.claimOrLoginSuperAdmin(String(req.body?.password || ''), 'claim');
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/admin/auth/login', authRateLimit, (req, res) => {
    try {
      const result = wifiBillingEngine.claimOrLoginSuperAdmin(String(req.body?.password || ''), 'login');
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err, 401);
    }
  });

  app.get('/api/wifibill/admin/overview', requireSuperAdminAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, ...wifiBillingEngine.getSuperAdminDashboardPayload() });
  });

  app.patch('/api/wifibill/admin/merchants/:merchantId', requireSuperAdminAuth, (req, res) => {
    try {
      const merchant = wifiBillingEngine.updateMerchantBySuperAdmin(req.params.merchantId, req.body || {});
      res.json({ success: true, merchant });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/admin/saas-invoices/:invoiceId/approve', requireSuperAdminAuth, (req, res) => {
    try {
      const result = wifiBillingEngine.approveSaasInvoiceAndActivate(req.params.invoiceId);
      res.json({ success: true, ...result });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/wifibill/admin/platform-settings', requireSuperAdminAuth, (req, res) => {
    try {
      const settings = wifiBillingEngine.updatePlatformSettingsBySuperAdmin(req.body || {});
      res.json({ success: true, settings });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/admin/tickets/:ticketId/reply', requireSuperAdminAuth, (req, res) => {
    try {
      const ticket = wifiBillingEngine.replySupportTicket(
        req.params.ticketId,
        'super_admin',
        'DevSpark Soft Super-Admin',
        String(req.body?.message || ''),
        req.body?.status
      );
      res.json({ success: true, ticket });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/wifibill/admin/maintenance/run', requireSuperAdminAuth, async (_req, res) => {
    try {
      const stats = await wifiBillingEngine.runAutomatedExpiryAndCleanupJob();
      res.json({ success: true, stats });
    } catch (err) {
      sendError(res, err, 500);
    }
  });

  // Start automated background expiry, router disconnection & trial cleanup timer (only in long-lived server mode)
  if (!process.env.VERCEL) {
    setInterval(() => {
      wifiBillingEngine.runAutomatedExpiryAndCleanupJob().catch(() => {});
    }, 30_000);
  }
}

export function attachWifiBillingWebSocket(httpServer: http.Server) {
  const wss = new WebSocketServer({ noServer: true });
  const clientRooms = new Map<WebSocket, { role: string; merchantId: string | null }>();

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '';
    if (!reqUrl.startsWith('/ws/wifibill')) {
      return;
    }
    try {
      const parsed = new URL(reqUrl, 'http://localhost');
      const token = parsed.searchParams.get('token') || '';
      const decoded = token ? verifySignedWifiToken(token) : null;
      if (!decoded) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        clientRooms.set(ws, {
          role: decoded.role,
          merchantId: decoded.merchantId || null,
        });
        ws.send(
          JSON.stringify({
            type: 'ws:connected',
            role: decoded.role,
            merchantId: decoded.merchantId || null,
            ts: new Date().toISOString(),
          })
        );
        ws.on('close', () => clientRooms.delete(ws));
      });
    } catch {
      socket.destroy();
    }
  });

  wifiBillingEngine.subscribeEvents((event) => {
    const serialized = JSON.stringify({ ...event, ts: new Date().toISOString() });
    for (const [ws, room] of clientRooms.entries()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (
        room.role === 'super_admin' ||
        (event.merchantId && room.merchantId === event.merchantId)
      ) {
        ws.send(serialized);
      }
    }
  });
}
