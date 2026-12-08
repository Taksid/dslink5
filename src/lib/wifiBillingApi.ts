import { useEffect, useState } from 'react';
import type {
  MerchantBrandingSettings,
  PortalAnnouncement,
  PortalCoverBanner,
  PortalDesignConfig,
  PortalSliderConfig,
  PortalTemplateId,
  SaaSSubscriptionPlanId,
  WifiMerchantPublic,
  WifiPaymentMethodId,
} from './wifiBillingTypes';

/**
 * In-memory Bearer session store (never written to localStorage/sessionStorage).
 */
let merchantBearerToken: string | null = null;
let superAdminBearerToken: string | null = null;

export function setWifiMerchantToken(token: string | null) {
  merchantBearerToken = token;
}

export function getWifiMerchantToken(): string | null {
  return merchantBearerToken;
}

export function setWifiSuperAdminToken(token: string | null) {
  superAdminBearerToken = token;
}

export function getWifiSuperAdminToken(): string | null {
  return superAdminBearerToken;
}

async function apiRequest<T = any>(
  path: string,
  options: {
    method?: string;
    body?: any;
    token?: string | null;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data as T;
}

export const wifiBillingApi = {
  getPublicMetrics: () => apiRequest('/api/wifibill/public-metrics'),
  getPortalData: (slugOrHost: string, previewDraft = false) =>
    apiRequest(
      `/api/wifibill/portal/${encodeURIComponent(slugOrHost)}${previewDraft ? '?preview=draft' : ''}`,
      previewDraft && merchantBearerToken ? { token: merchantBearerToken } : {}
    ),
  previewCoupon: (slug: string, packageId: string, couponCode?: string) =>
    apiRequest(`/api/wifibill/portal/${encodeURIComponent(slug)}/coupon-preview`, {
      method: 'POST',
      body: { packageId, couponCode },
    }),
  initiatePortalPayment: (slug: string, body: any) =>
    apiRequest(`/api/wifibill/portal/${encodeURIComponent(slug)}/payments/initiate`, {
      method: 'POST',
      body,
    }),
  checkPortalPaymentStatus: (slug: string, paymentId: string) =>
    apiRequest<{
      paymentId: string;
      trxId: string;
      status: string;
      accessActivated: boolean;
      voucher: { code: string; packageName: string; expiresAt: string } | null;
    }>(`/api/wifibill/portal/${encodeURIComponent(slug)}/payments/${encodeURIComponent(paymentId)}/status`),
  redeemVoucher: (slug: string, voucherCode: string, phone?: string, macAddress?: string) =>
    apiRequest(`/api/wifibill/portal/${encodeURIComponent(slug)}/vouchers/redeem`, {
      method: 'POST',
      body: { voucherCode, phone, macAddress },
    }),
  requestCustomerOtp: (slug: string, phone: string) =>
    apiRequest(`/api/wifibill/portal/${encodeURIComponent(slug)}/customer/request-otp`, {
      method: 'POST',
      body: { phone },
    }),
  verifyCustomerOtp: (slug: string, phone: string, otpCode: string) =>
    apiRequest(`/api/wifibill/portal/${encodeURIComponent(slug)}/customer/verify-otp`, {
      method: 'POST',
      body: { phone, otpCode },
    }),

  registerMerchant: async (body: any): Promise<{ token: string; merchant: WifiMerchantPublic }> => {
    const res = await apiRequest<{ token: string; merchant: WifiMerchantPublic }>('/api/wifibill/auth/register', {
      method: 'POST',
      body,
    });
    setWifiMerchantToken(res.token);
    return res;
  },
  loginMerchant: async (identifier: string, password: string): Promise<{ token: string; merchant: WifiMerchantPublic }> => {
    const res = await apiRequest<{ token: string; merchant: WifiMerchantPublic }>('/api/wifibill/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setWifiMerchantToken(res.token);
    return res;
  },
  getMerchantDashboard: () =>
    apiRequest('/api/wifibill/merchant/dashboard', { token: merchantBearerToken }),
  savePackage: (body: any) =>
    apiRequest('/api/wifibill/merchant/packages', { method: 'POST', body, token: merchantBearerToken }),
  deletePackage: (packageId: string) =>
    apiRequest(`/api/wifibill/merchant/packages/${encodeURIComponent(packageId)}`, {
      method: 'DELETE',
      token: merchantBearerToken,
    }),
  generateVouchers: (body: any) =>
    apiRequest('/api/wifibill/merchant/vouchers/generate', {
      method: 'POST',
      body,
      token: merchantBearerToken,
    }),
  downloadVouchersPdf: async (batchId?: string) => {
    const url = `/api/wifibill/merchant/vouchers/pdf${batchId ? `?batchId=${encodeURIComponent(batchId)}` : ''}`;
    const res = await fetch(url, {
      headers: merchantBearerToken ? { Authorization: `Bearer ${merchantBearerToken}` } : {},
    });
    if (!res.ok) throw new Error('Failed to generate voucher PDF.');
    return res.blob();
  },
  createCoupon: (body: any) =>
    apiRequest('/api/wifibill/merchant/coupons', { method: 'POST', body, token: merchantBearerToken }),
  saveRouter: (body: any) =>
    apiRequest('/api/wifibill/merchant/routers', { method: 'POST', body, token: merchantBearerToken }),
  testRouter: (routerId: string) =>
    apiRequest(`/api/wifibill/merchant/routers/${encodeURIComponent(routerId)}/test`, {
      method: 'POST',
      token: merchantBearerToken,
    }),
  configureRouter: (routerId: string) =>
    apiRequest(`/api/wifibill/merchant/routers/${encodeURIComponent(routerId)}/configure`, {
      method: 'POST',
      token: merchantBearerToken,
    }),
  rollbackRouter: (routerId: string) =>
    apiRequest(`/api/wifibill/merchant/routers/${encodeURIComponent(routerId)}/rollback`, {
      method: 'POST',
      token: merchantBearerToken,
    }),
  getRouterScripts: (routerId: string) =>
    apiRequest(`/api/wifibill/merchant/routers/${encodeURIComponent(routerId)}/scripts`, {
      token: merchantBearerToken,
    }),
  disconnectSession: (sessionId: string) =>
    apiRequest(`/api/wifibill/merchant/sessions/${encodeURIComponent(sessionId)}/disconnect`, {
      method: 'POST',
      token: merchantBearerToken,
    }),
  updateBranding: (
    body: Partial<MerchantBrandingSettings> & {
      logoUrl?: string;
      businessName?: string;
      wifiSsid?: string;
      autoPublish?: boolean;
    }
  ) =>
    apiRequest('/api/wifibill/merchant/branding', {
      method: 'PUT',
      body,
      token: merchantBearerToken,
    }),
  uploadMediaAsset: (dataUrl: string, kind: 'cover' | 'logo' | 'favicon' = 'cover') =>
    apiRequest<{ asset: { assetId: string; url: string; bytes: number; mimeType: string } }>(
      '/api/wifibill/merchant/media/upload',
      {
        method: 'POST',
        body: { dataUrl, kind },
        token: merchantBearerToken,
      }
    ),
  saveCover: (body: Partial<PortalCoverBanner> & { autoPublish?: boolean }) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/covers', {
      method: 'POST',
      body,
      token: merchantBearerToken,
    }),
  deleteCover: (coverId: string) =>
    apiRequest<{ merchant: WifiMerchantPublic }>(
      `/api/wifibill/merchant/covers/${encodeURIComponent(coverId)}`,
      { method: 'DELETE', token: merchantBearerToken }
    ),
  reorderCovers: (orderedIds: string[]) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/covers/reorder', {
      method: 'POST',
      body: { orderedIds },
      token: merchantBearerToken,
    }),
  setDefaultCover: (coverId: string) =>
    apiRequest<{ merchant: WifiMerchantPublic }>(
      `/api/wifibill/merchant/covers/${encodeURIComponent(coverId)}/default`,
      { method: 'POST', token: merchantBearerToken }
    ),
  updateSliderConfig: (slider: Partial<PortalSliderConfig>) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/portal-slider', {
      method: 'PUT',
      body: slider,
      token: merchantBearerToken,
    }),
  saveAnnouncement: (body: Partial<PortalAnnouncement> & { autoPublish?: boolean }) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/announcements', {
      method: 'POST',
      body,
      token: merchantBearerToken,
    }),
  deleteAnnouncement: (announcementId: string) =>
    apiRequest<{ merchant: WifiMerchantPublic }>(
      `/api/wifibill/merchant/announcements/${encodeURIComponent(announcementId)}`,
      { method: 'DELETE', token: merchantBearerToken }
    ),
  reorderAnnouncements: (orderedIds: string[]) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/announcements/reorder', {
      method: 'POST',
      body: { orderedIds },
      token: merchantBearerToken,
    }),
  applyPortalTemplate: (templateId: PortalTemplateId) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/portal-builder/template', {
      method: 'POST',
      body: { templateId },
      token: merchantBearerToken,
    }),
  savePortalDraft: (body: {
    businessName?: string;
    wifiSsid?: string;
    logoUrl?: string;
    branding?: Partial<MerchantBrandingSettings>;
    design?: Partial<PortalDesignConfig>;
    covers?: PortalCoverBanner[];
    announcements?: PortalAnnouncement[];
  }) =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/portal-builder/draft', {
      method: 'PUT',
      body,
      token: merchantBearerToken,
    }),
  publishPortalDraft: () =>
    apiRequest<{ merchant: WifiMerchantPublic }>('/api/wifibill/merchant/portal-builder/publish', {
      method: 'POST',
      token: merchantBearerToken,
    }),
  updatePaymentMethod: (methodId: WifiPaymentMethodId, body: any) =>
    apiRequest(`/api/wifibill/merchant/payment-methods/${encodeURIComponent(methodId)}`, {
      method: 'PUT',
      body,
      token: merchantBearerToken,
    }),
  deletePaymentMethod: (methodId: string) =>
    apiRequest(`/api/wifibill/merchant/payment-methods/${encodeURIComponent(methodId)}`, {
      method: 'DELETE',
      token: merchantBearerToken,
    }),
  approvePayment: (paymentId: string) =>
    apiRequest(`/api/wifibill/merchant/payments/${encodeURIComponent(paymentId)}/approve`, {
      method: 'POST',
      token: merchantBearerToken,
    }),
  rejectPayment: (paymentId: string, reason: string) =>
    apiRequest(`/api/wifibill/merchant/payments/${encodeURIComponent(paymentId)}/reject`, {
      method: 'POST',
      body: { reason },
      token: merchantBearerToken,
    }),
  refundPayment: (paymentId: string, reason: string) =>
    apiRequest(`/api/wifibill/merchant/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      body: { reason },
      token: merchantBearerToken,
    }),
  renewSubscription: (planId: SaaSSubscriptionPlanId, method: WifiPaymentMethodId, trxId: string) =>
    apiRequest('/api/wifibill/merchant/subscription/renew', {
      method: 'POST',
      body: { planId, method, trxId },
      token: merchantBearerToken,
    }),
  downloadSaasInvoicePdf: async (invoiceId: string) => {
    const res = await fetch(`/api/wifibill/merchant/subscription/invoices/${encodeURIComponent(invoiceId)}/pdf`, {
      headers: merchantBearerToken ? { Authorization: `Bearer ${merchantBearerToken}` } : {},
    });
    if (!res.ok) throw new Error('Failed to generate invoice PDF.');
    return res.blob();
  },
  createTicket: (body: any) =>
    apiRequest('/api/wifibill/merchant/tickets', { method: 'POST', body, token: merchantBearerToken }),
  replyTicket: (ticketId: string, message: string) =>
    apiRequest(`/api/wifibill/merchant/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      body: { message },
      token: merchantBearerToken,
    }),

  // Super Admin
  getAdminAuthStatus: () => apiRequest('/api/wifibill/admin/auth/status'),
  claimSuperAdmin: async (password: string) => {
    const res = await apiRequest<{ token: string }>('/api/wifibill/admin/auth/claim', {
      method: 'POST',
      body: { password },
    });
    setWifiSuperAdminToken(res.token);
    return res;
  },
  loginSuperAdmin: async (password: string) => {
    const res = await apiRequest<{ token: string }>('/api/wifibill/admin/auth/login', {
      method: 'POST',
      body: { password },
    });
    setWifiSuperAdminToken(res.token);
    return res;
  },
  getSuperAdminOverview: () =>
    apiRequest('/api/wifibill/admin/overview', { token: superAdminBearerToken }),
  adminUpdateMerchant: (merchantId: string, body: any) =>
    apiRequest(`/api/wifibill/admin/merchants/${encodeURIComponent(merchantId)}`, {
      method: 'PATCH',
      body,
      token: superAdminBearerToken,
    }),
  adminApproveSaasInvoice: (invoiceId: string) =>
    apiRequest(`/api/wifibill/admin/saas-invoices/${encodeURIComponent(invoiceId)}/approve`, {
      method: 'POST',
      token: superAdminBearerToken,
    }),
  adminUpdateSettings: (body: any) =>
    apiRequest('/api/wifibill/admin/platform-settings', {
      method: 'PUT',
      body,
      token: superAdminBearerToken,
    }),
  adminReplyTicket: (ticketId: string, message: string, status?: string) =>
    apiRequest(`/api/wifibill/admin/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      body: { message, status },
      token: superAdminBearerToken,
    }),
  adminRunMaintenance: () =>
    apiRequest('/api/wifibill/admin/maintenance/run', {
      method: 'POST',
      token: superAdminBearerToken,
    }),
};

export function useWifiBillWebSocket(
  token: string | null,
  onEvent: (event: { type: string; merchantId: string | null; payload: any }) => void
) {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!token || typeof window === 'undefined') {
      setConnected(false);
      return;
    }
    let ws: WebSocket | null = null;
    let closedByCleanup = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/wifibill?token=${encodeURIComponent(token)}`;

    const connect = () => {
      try {
        ws = new WebSocket(url);
        ws.onopen = () => setConnected(true);
        ws.onmessage = (msg) => {
          try {
            const parsed = JSON.parse(msg.data);
            if (parsed?.type) onEvent(parsed);
          } catch {
            // ignore non-json message
          }
        };
        ws.onclose = () => {
          setConnected(false);
          if (!closedByCleanup) {
            setTimeout(connect, 4000);
          }
        };
        ws.onerror = () => setConnected(false);
      } catch {
        setConnected(false);
      }
    };

    connect();
    return () => {
      closedByCleanup = true;
      ws?.close();
    };
  }, [token]);

  return { connected };
}

/**
 * Automatically resizes and compresses JPG/PNG/WEBP uploads in-browser before uploading
 * to `/api/wifibill/merchant/media/upload`, generating responsive desktop + mobile sizes.
 */
export async function optimizeImageFileToDataUrls(
  file: File,
  kind: 'cover' | 'logo' | 'favicon' = 'cover'
): Promise<{ desktopDataUrl: string; mobileDataUrl: string }> {
  const validMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!validMime.includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, PNG, and WEBP images are supported.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('Could not decode selected image file.'));
      imageEl.src = bitmapUrl;
    });

    const renderScaled = (maxW: number, maxH: number, quality: number) => {
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas image processing is unavailable.');
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const preferPng = file.type === 'image/png' && (kind === 'logo' || kind === 'favicon');
      if (preferPng) {
        return canvas.toDataURL('image/png');
      }
      const webp = canvas.toDataURL('image/webp', quality);
      if (webp.startsWith('data:image/webp')) return webp;
      return canvas.toDataURL('image/jpeg', quality);
    };

    if (kind === 'favicon') {
      const iconUrl = renderScaled(128, 128, 0.9);
      return { desktopDataUrl: iconUrl, mobileDataUrl: iconUrl };
    }
    if (kind === 'logo') {
      const logoUrl = renderScaled(512, 512, 0.88);
      return { desktopDataUrl: logoUrl, mobileDataUrl: logoUrl };
    }
    const desktopDataUrl = renderScaled(1600, 900, 0.84);
    const mobileDataUrl = renderScaled(800, 600, 0.82);
    return { desktopDataUrl, mobileDataUrl };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

