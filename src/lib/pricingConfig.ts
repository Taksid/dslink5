import { useEffect, useState, useCallback } from 'react';
import {
  CentralPricingSnapshot,
  CentralProductPrice,
  createDefaultPricingSnapshot,
  resolveRetiredProductId,
} from './pricingShared';

export * from './pricingShared';

export const PRICING_UPDATED_EVENT = 'dslink-pricing-updated';
const PRICING_STORAGE_KEY = 'dslink_central_pricing_cache_v10';

let livePricingSnapshot: CentralPricingSnapshot = createDefaultPricingSnapshot();
let hasFetchedInitialPricing = false;
let inflightPricingRequest: Promise<CentralPricingSnapshot> | null = null;

function isLegacyOrMockProductImage(url?: string | null): boolean {
  if (!url) return true;
  const clean = url.trim();
  if (!clean) return true;
  return (
    clean.startsWith('/assets/products/') ||
    clean === '/assets/catalog/starlink-standard-4x-bd-residential.jpg' ||
    clean.includes('i.ibb.co.com') ||
    clean.includes('starlink_rental_kit_showcase') ||
    clean.includes('starlink_mini_rental_kit') ||
    clean.includes('starlink_home_hero_banner') ||
    clean.includes('starlink.com/public-files/')
  );
}

function mergePricingSnapshot(incoming?: Partial<CentralPricingSnapshot> | null): CentralPricingSnapshot {
  const base = createDefaultPricingSnapshot();
  if (incoming && incoming.products && typeof incoming.products === 'object') {
    for (const [id, prod] of Object.entries(incoming.products)) {
      if (!prod || typeof prod !== 'object') continue;
      const numericPrice = Number(prod.price);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) continue;
      if (base.products[id]) {
        const canonical = base.products[id];
        if (canonical.retired) {
          base.products[id] = {
            ...canonical,
            active: false,
            stock: 0,
            retired: true,
          };
          continue;
        }
        const incomingImage = typeof prod.image === 'string' ? prod.image.trim() : '';
        const keepCanonicalEmpty = Boolean(canonical.awaitingApprovedPhoto);
        const resolvedImage = keepCanonicalEmpty
          ? isLegacyOrMockProductImage(incomingImage)
            ? ''
            : incomingImage
          : isLegacyOrMockProductImage(incomingImage)
          ? canonical.image
          : incomingImage;

        // Normalize legacy prices for starlink-standard-4x-bd-residential to 25000
        const resolvedPrice =
          id === 'starlink-standard-4x-bd-residential' &&
          (Math.round(numericPrice) === 11500 ||
            Math.round(numericPrice) === 12500 ||
            Math.round(numericPrice) === 18500 ||
            Math.round(numericPrice) === 26000)
            ? 25000
            : Math.round(numericPrice);

        base.products[id] = {
          ...canonical,
          ...prod,
          id,
          name: canonical.name,
          nameBn: canonical.nameBn,
          shortName: canonical.shortName,
          detailUrl: canonical.detailUrl,
          sku: canonical.sku || prod.sku,
          price: resolvedPrice,
          image: resolvedImage,
          parentImage: keepCanonicalEmpty ? '' : canonical.parentImage,
          fallbackImage: keepCanonicalEmpty ? '' : canonical.fallbackImage,
          awaitingApprovedPhoto: keepCanonicalEmpty && !resolvedImage,
          imageAlt: canonical.imageAlt || prod.imageAlt,
          officialSourceUrl: canonical.officialSourceUrl || prod.officialSourceUrl,
          cardSummary: canonical.cardSummary || prod.cardSummary,
          cardSummaryBn: canonical.cardSummaryBn || prod.cardSummaryBn,
          referencePrice: prod.referencePrice ?? canonical.referencePrice,
          variantLabel: canonical.variantLabel,
          variantType: canonical.variantType || prod.variantType,
        };
      } else {
        const incomingImg = String(prod.image || '');
        base.products[id] = {
          id,
          name: String(prod.name || id),
          nameBn: String(prod.nameBn || prod.name || id),
          category: prod.category || 'purchase',
          price: Math.round(numericPrice),
          billingType: prod.billingType || 'purchase',
          codEligible: prod.codEligible !== false,
          globalDeliveryAvailable: prod.globalDeliveryAvailable !== false,
          description: String(prod.description || ''),
          descriptionBn: String(prod.descriptionBn || prod.description || ''),
          image: isLegacyOrMockProductImage(incomingImg) ? '' : incomingImg,
          awaitingApprovedPhoto: isLegacyOrMockProductImage(incomingImg),
          stock: Number(prod.stock) || 10,
          active: prod.active !== false,
        };
      }
    }
  }
  return {
    ...base,
    version: Number(incoming?.version) || base.version,
    updatedAt: incoming?.updatedAt || new Date().toISOString(),
  };
}

export function getCachedCentralPricing(): CentralPricingSnapshot {
  return livePricingSnapshot;
}

export function getCentralProduct(productId: string): CentralProductPrice | undefined {
  const raw = (productId || '').trim();
  const key = raw.toLowerCase();
  if (!key) return undefined;

  const retiredId = resolveRetiredProductId(key);
  if (retiredId) {
    return livePricingSnapshot.products[retiredId];
  }

  if (livePricingSnapshot.products[raw]) return livePricingSnapshot.products[raw];
  if (livePricingSnapshot.products[key]) return livePricingSnapshot.products[key];
  if (key.includes('rental')) return livePricingSnapshot.products['starlink-rental-kit'];
  if ((key.includes('standard') || key.includes('4x')) && (key.includes('bd') || key.includes('residential'))) {
    return livePricingSnapshot.products['starlink-standard-4x-bd-residential'];
  }
  if (key === 'starlink-standard-4x' || key.includes('standard-4x') || key === 'standard_4x') {
    return livePricingSnapshot.products['starlink-standard-4x'];
  }
  if (key === 'starlink-mini-kit' || key.includes('mini-kit') || key === 'mini') {
    return livePricingSnapshot.products['starlink-mini-kit'];
  }
  return undefined;
}

export function getCentralProductPrice(productId: string, fallbackPrice?: number): number {
  const matched = getCentralProduct(productId);
  if (matched && Number.isFinite(matched.price)) return matched.price;
  if (typeof fallbackPrice === 'number' && Number.isFinite(fallbackPrice)) return fallbackPrice;
  return 0;
}

function broadcastPricingUpdate(snapshot: CentralPricingSnapshot) {
  livePricingSnapshot = snapshot;
  if (typeof window !== 'undefined') {
    (window as any).__DSLINK_PRICING__ = snapshot;
    try {
      window.localStorage.setItem(PRICING_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota restrictions
    }
    window.dispatchEvent(new CustomEvent(PRICING_UPDATED_EVENT, { detail: snapshot }));
  }
}

export async function fetchCentralPricing(force = false): Promise<CentralPricingSnapshot> {
  if (typeof window === 'undefined') return livePricingSnapshot;
  if (!force && hasFetchedInitialPricing && inflightPricingRequest === null) {
    return livePricingSnapshot;
  }
  if (inflightPricingRequest && !force) return inflightPricingRequest;

  inflightPricingRequest = fetch('/api/pricing', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Pricing API ${res.status}`);
      const json = await res.json();
      const merged = mergePricingSnapshot(json?.pricing || json);
      hasFetchedInitialPricing = true;
      broadcastPricingUpdate(merged);
      return merged;
    })
    .catch(() => {
      hasFetchedInitialPricing = true;
      return livePricingSnapshot;
    })
    .finally(() => {
      inflightPricingRequest = null;
    });

  return inflightPricingRequest;
}

export async function syncAdminProductPriceToServer(
  productId: string,
  price: number,
  meta?: Partial<CentralProductPrice> & { adminEmail?: string }
): Promise<CentralPricingSnapshot> {
  const numericPrice = Math.max(0, Math.round(Number(price) || 0));
  const { getAdminAuthHeaders } = await import('./supabaseBrowser');
  const headers = await getAdminAuthHeaders(meta?.adminEmail, {
    'Content-Type': 'application/json',
  });

  const res = await fetch(`/api/pricing/${encodeURIComponent(productId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      price: numericPrice,
      name: meta?.name,
      description: meta?.description,
      active: meta?.active,
      stock: meta?.stock,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (res.ok && data?.pricing) {
    const merged = mergePricingSnapshot(data.pricing);
    broadcastPricingUpdate(merged);
    return merged;
  }

  throw new Error(
    data?.error || `Failed to save price on server (HTTP ${res.status}).`
  );
}

if (typeof window !== 'undefined') {
  try {
    const cached = window.localStorage.getItem(PRICING_STORAGE_KEY);
    if (cached) {
      livePricingSnapshot = mergePricingSnapshot(JSON.parse(cached));
    }
  } catch {
    // ignore invalid cache
  }
  (window as any).__DSLINK_PRICING__ = livePricingSnapshot;
  (window as any).__DSLINK_GET_PRICE__ = getCentralProductPrice;
  (window as any).__DSLINK_FETCH_PRICING__ = fetchCentralPricing;
  (window as any).__DSLINK_UPDATE_PRICE__ = syncAdminProductPriceToServer;

  fetchCentralPricing(true);

  window.addEventListener('storage', (ev) => {
    if (ev.key === PRICING_STORAGE_KEY && ev.newValue) {
      try {
        const parsed = mergePricingSnapshot(JSON.parse(ev.newValue));
        livePricingSnapshot = parsed;
        (window as any).__DSLINK_PRICING__ = parsed;
        window.dispatchEvent(new CustomEvent(PRICING_UPDATED_EVENT, { detail: parsed }));
      } catch {
        // ignore
      }
    }
  });
}

export function useCentralPricing() {
  const [pricing, setPricing] = useState<CentralPricingSnapshot>(() => getCachedCentralPricing());
  const [loading, setLoading] = useState<boolean>(!hasFetchedInitialPricing);

  useEffect(() => {
    let active = true;
    fetchCentralPricing().then((snap) => {
      if (active) {
        setPricing(snap);
        setLoading(false);
      }
    });

    const handleUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<CentralPricingSnapshot>).detail;
      if (detail) {
        setPricing(detail);
      } else {
        setPricing(getCachedCentralPricing());
      }
    };

    window.addEventListener(PRICING_UPDATED_EVENT, handleUpdate);
    return () => {
      active = false;
      window.removeEventListener(PRICING_UPDATED_EVENT, handleUpdate);
    };
  }, []);

  const refreshPricing = useCallback(async () => {
    setLoading(true);
    const snap = await fetchCentralPricing(true);
    setPricing(snap);
    setLoading(false);
    return snap;
  }, []);

  const getPrice = useCallback(
    (productId: string, fallback?: number) => {
      const direct = pricing.products[productId];
      if (direct && Number.isFinite(direct.price)) return direct.price;
      return getCentralProductPrice(productId, fallback);
    },
    [pricing]
  );

  const getProduct = useCallback(
    (productId: string) => pricing.products[productId] || getCentralProduct(productId),
    [pricing]
  );

  return {
    pricing,
    loading,
    refreshPricing,
    getPrice,
    getProduct,
    rentalKitPrice: pricing.products['starlink-rental-kit']?.price ?? 4200,
    standard4xPrice: pricing.products['starlink-standard-4x']?.price ?? 41500,
    miniKitPrice: pricing.products['starlink-mini-kit']?.price ?? 21500,
    standard4xBdResidentialPrice:
      pricing.products['starlink-standard-4x-bd-residential']?.price ?? 25000,
    miniBdResidentialPrice:
      pricing.products['starlink-mini-bd-residential']?.price ?? 9500,
  };
}
