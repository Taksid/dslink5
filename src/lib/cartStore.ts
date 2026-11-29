import { useCallback, useEffect, useState } from 'react';
import {
  getCentralProductPrice,
  isRetiredProductVariant,
  useCentralPricing,
} from './pricingConfig';
import { calculateShipping, isCODAvailable, isCarrierSupported } from './shippingConfig';

export interface CartItem {
  productId: string;
  name: string;
  category: 'purchase' | 'rental' | 'accessory' | 'roaming';
  quantity: number;
  image?: string;
  roamingPackageId?: string;
  unitPriceOverrideBdt?: number;
  /** Optional service plan ID for purchase kits, or required monthly plan ID for rental kits */
  servicePlanId?: string;
  servicePlanName?: string;
  servicePlanFeeBdt?: number;
  /** Unit price recorded at the time the item was added to cart (used to detect catalog price updates) */
  addedUnitPriceBdt?: number;
}

export const CART_STORAGE_KEY = 'dslink_cart_v1';
export const CART_UPDATED_EVENT = 'dslink-cart-updated';

function readStoredCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.productId === 'string' && Number(item.quantity) > 0)
      .map((item) => ({
        productId: String(item.productId),
        name: String(item.name || item.productId),
        category:
          item.category || (String(item.productId).includes('rental') ? 'rental' : 'purchase'),
        quantity: Math.min(20, Math.max(1, Math.floor(Number(item.quantity) || 1))),
        image: item.image ? String(item.image) : undefined,
        roamingPackageId: item.roamingPackageId ? String(item.roamingPackageId) : undefined,
        unitPriceOverrideBdt: Number.isFinite(Number(item.unitPriceOverrideBdt))
          ? Math.round(Number(item.unitPriceOverrideBdt))
          : undefined,
        servicePlanId: item.servicePlanId ? String(item.servicePlanId) : undefined,
        servicePlanName: item.servicePlanName ? String(item.servicePlanName) : undefined,
        servicePlanFeeBdt:
          Number.isFinite(Number(item.servicePlanFeeBdt)) && Number(item.servicePlanFeeBdt) > 0
            ? Math.round(Number(item.servicePlanFeeBdt))
            : undefined,
        addedUnitPriceBdt:
          Number.isFinite(Number(item.addedUnitPriceBdt)) && Number(item.addedUnitPriceBdt) > 0
            ? Math.round(Number(item.addedUnitPriceBdt))
            : undefined,
      }));
  } catch {
    return [];
  }
}

function writeStoredCart(items: CartItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: items }));
}

export function addItemToCart(
  item: Omit<CartItem, 'quantity'> & { quantity?: number }
): CartItem[] {
  const current = readStoredCart();
  const qtyToAdd = Math.min(20, Math.max(1, Math.floor(Number(item.quantity) || 1)));
  const currentCatalogPrice = getCentralProductPrice(item.productId);
  const recordedPrice =
    item.addedUnitPriceBdt ??
    (currentCatalogPrice > 0 ? currentCatalogPrice : item.unitPriceOverrideBdt);

  const idx = current.findIndex(
    (c) =>
      c.productId === item.productId &&
      (c.roamingPackageId || '') === (item.roamingPackageId || '')
  );
  if (idx >= 0) {
    current[idx] = {
      ...current[idx],
      name: item.name || current[idx].name,
      quantity: Math.min(20, current[idx].quantity + qtyToAdd),
      servicePlanId:
        item.servicePlanId !== undefined ? item.servicePlanId || undefined : current[idx].servicePlanId,
      servicePlanName:
        item.servicePlanId !== undefined
          ? item.servicePlanName || undefined
          : current[idx].servicePlanName,
      servicePlanFeeBdt:
        item.servicePlanId !== undefined
          ? item.servicePlanFeeBdt && item.servicePlanFeeBdt > 0
            ? Math.round(item.servicePlanFeeBdt)
            : undefined
          : current[idx].servicePlanFeeBdt,
      addedUnitPriceBdt: recordedPrice,
    };
  } else {
    current.push({
      productId: item.productId,
      name: item.name,
      category: item.category,
      quantity: qtyToAdd,
      image: item.image,
      roamingPackageId: item.roamingPackageId,
      unitPriceOverrideBdt: item.unitPriceOverrideBdt,
      servicePlanId: item.servicePlanId || undefined,
      servicePlanName: item.servicePlanName || undefined,
      servicePlanFeeBdt:
        item.servicePlanFeeBdt && item.servicePlanFeeBdt > 0
          ? Math.round(item.servicePlanFeeBdt)
          : undefined,
      addedUnitPriceBdt: recordedPrice,
    });
  }
  writeStoredCart(current);
  return current;
}

export function updateCartItemServicePlan(
  productId: string,
  plan: { servicePlanId?: string; servicePlanName?: string; servicePlanFeeBdt?: number } | null
): CartItem[] {
  const current = readStoredCart();
  const next = current.map((c) => {
    if (c.productId !== productId) return c;
    if (!plan || !plan.servicePlanId) {
      return {
        ...c,
        servicePlanId: undefined,
        servicePlanName: undefined,
        servicePlanFeeBdt: undefined,
      };
    }
    return {
      ...c,
      servicePlanId: plan.servicePlanId,
      servicePlanName: plan.servicePlanName,
      servicePlanFeeBdt:
        plan.servicePlanFeeBdt && plan.servicePlanFeeBdt > 0
          ? Math.round(plan.servicePlanFeeBdt)
          : undefined,
    };
  });
  writeStoredCart(next);
  return next;
}

export function updateCartItemQuantity(productId: string, quantity: number): CartItem[] {
  const current = readStoredCart();
  const next =
    quantity <= 0
      ? current.filter((c) => c.productId !== productId)
      : current.map((c) =>
          c.productId === productId
            ? { ...c, quantity: Math.min(20, Math.max(1, Math.floor(quantity))) }
            : c
        );
  writeStoredCart(next);
  return next;
}

export function removeCartItem(productId: string): CartItem[] {
  const next = readStoredCart().filter((c) => c.productId !== productId);
  writeStoredCart(next);
  return next;
}

export function clearCart(): CartItem[] {
  writeStoredCart([]);
  return [];
}

export function getCartCount(): number {
  return readStoredCart().reduce((sum, item) => sum + item.quantity, 0);
}

if (typeof window !== 'undefined') {
  (window as any).__DSLINK_CART__ = {
    getItems: readStoredCart,
    getCount: getCartCount,
    addItem: addItemToCart,
    updateQuantity: updateCartItemQuantity,
    updateServicePlan: updateCartItemServicePlan,
    removeItem: removeCartItem,
    clear: clearCart,
  };
}

export function isBangladeshOnlyProduct(productId: string, category?: string): boolean {
  const key = (productId || '').trim().toLowerCase();
  return (
    category === 'rental' ||
    key.includes('rental') ||
    key === 'starlink-standard-4x-bd-residential' ||
    key === 'starlink-mini-bd-residential' ||
    key.includes('bd-residential')
  );
}

export function useCart(shippingCountryCode = 'BD') {
  const { getPrice, getProduct } = useCentralPricing();
  const [items, setItems] = useState<CartItem[]>(() => readStoredCart());

  useEffect(() => {
    const sync = () => setItems(readStoredCart());
    window.addEventListener(CART_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const enrichedItems = items.map((item) => {
    const catalogProduct = getProduct(item.productId);
    const retiredFlag =
      isRetiredProductVariant(item.productId) ||
      Boolean(catalogProduct?.retired) ||
      (item.category !== 'roaming' && (!catalogProduct || catalogProduct.active === false || catalogProduct.stock <= 0));

    const unitPriceBdt =
      item.category === 'roaming' && item.unitPriceOverrideBdt !== undefined
        ? item.unitPriceOverrideBdt
        : catalogProduct && Number.isFinite(catalogProduct.price)
        ? catalogProduct.price
        : getPrice(
            item.productId,
            item.unitPriceOverrideBdt ?? getCentralProductPrice(item.productId)
          );

    const recordedPriorPrice =
      item.addedUnitPriceBdt ??
      (item.category !== 'roaming' ? item.unitPriceOverrideBdt : undefined);
    const priceChangedFromBdt =
      !retiredFlag &&
      typeof recordedPriorPrice === 'number' &&
      recordedPriorPrice > 0 &&
      recordedPriorPrice !== unitPriceBdt
        ? recordedPriorPrice
        : undefined;

    const servicePlanFeeBdt =
      !retiredFlag && item.servicePlanId && Number(item.servicePlanFeeBdt) > 0
        ? Math.round(Number(item.servicePlanFeeBdt))
        : 0;
    const servicePlanLineTotalBdt =
      item.category === 'rental' ? 0 : servicePlanFeeBdt * item.quantity;

    return {
      ...item,
      name: catalogProduct?.name || item.name,
      image: catalogProduct?.image || item.image,
      imageAlt: catalogProduct?.imageAlt || catalogProduct?.name || item.name,
      variantLabel: catalogProduct?.variantLabel,
      referencePriceBdt: catalogProduct?.referencePrice,
      isBangladeshOnly: isBangladeshOnlyProduct(item.productId, item.category),
      isUnavailable: retiredFlag,
      unavailableReason: retiredFlag
        ? 'This product variant has been retired and is no longer available for new orders.'
        : undefined,
      priceChangedFromBdt,
      unitPriceBdt,
      lineTotalBdt: retiredFlag ? 0 : unitPriceBdt * item.quantity,
      servicePlanFeeBdt,
      servicePlanLineTotalBdt,
    };
  });

  const activeEnrichedItems = enrichedItems.filter((i) => !i.isUnavailable);
  const unavailableItems = enrichedItems.filter((i) => i.isUnavailable);
  const hasUnavailableItems = unavailableItems.length > 0;
  const priceUpdatedItems = activeEnrichedItems.filter(
    (i) => typeof i.priceChangedFromBdt === 'number'
  );

  const hardwareSubtotalBdt = activeEnrichedItems.reduce((sum, i) => sum + i.lineTotalBdt, 0);
  const servicePlanSubtotalBdt = activeEnrichedItems.reduce(
    (sum, i) => sum + i.servicePlanLineTotalBdt,
    0
  );
  const subtotalBdt = hardwareSubtotalBdt + servicePlanSubtotalBdt;
  const itemCount = enrichedItems.reduce((sum, i) => sum + i.quantity, 0);
  const hasRental = activeEnrichedItems.some((i) => i.category === 'rental');
  const hasBangladeshOnlyItem = activeEnrichedItems.some((i) => i.isBangladeshOnly);
  const shippingFeeBdt = activeEnrichedItems.length > 0 ? calculateShipping(shippingCountryCode) : 0;
  const totalBdt = subtotalBdt + shippingFeeBdt;
  const codAvailable = isCODAvailable(shippingCountryCode, hasRental);
  const carrierAvailable = isCarrierSupported(shippingCountryCode);

  const addItem = useCallback((item: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
    setItems(addItemToCart(item));
  }, []);

  const setQuantity = useCallback((productId: string, qty: number) => {
    setItems(updateCartItemQuantity(productId, qty));
  }, []);

  const setServicePlan = useCallback(
    (
      productId: string,
      plan: { servicePlanId?: string; servicePlanName?: string; servicePlanFeeBdt?: number } | null
    ) => {
      setItems(updateCartItemServicePlan(productId, plan));
    },
    []
  );

  const removeItem = useCallback((productId: string) => {
    setItems(removeCartItem(productId));
  }, []);

  const clear = useCallback(() => {
    setItems(clearCart());
  }, []);

  return {
    items: enrichedItems,
    unavailableItems,
    hasUnavailableItems,
    priceUpdatedItems,
    itemCount,
    hardwareSubtotalBdt,
    servicePlanSubtotalBdt,
    subtotalBdt,
    shippingFeeBdt,
    totalBdt,
    hasRental,
    hasBangladeshOnlyItem,
    codAvailable,
    carrierAvailable,
    addItem,
    setQuantity,
    setServicePlan,
    removeItem,
    clear,
  };
}
