import { useCallback, useEffect, useState } from 'react';
import {
  SHIPPING_COUNTRIES,
  calculateShipping,
  getCarriersForCountry,
  getCountryConfig,
  isCODAvailable,
  isCarrierSupported,
  normalizeCountryCode,
} from './shippingShared';

export * from './shippingShared';

export const SHIPPING_COUNTRY_STORAGE_KEY = 'dslink_shipping_country';
export const SHIPPING_COUNTRY_EVENT = 'dslink-shipping-country-change';

export function getSavedShippingCountry(): string {
  if (typeof window === 'undefined') return 'BD';
  try {
    const saved = window.localStorage.getItem(SHIPPING_COUNTRY_STORAGE_KEY);
    if (saved) return normalizeCountryCode(saved);
  } catch {
    // ignore
  }
  return 'BD';
}

export function setGlobalShippingCountry(countryCode: string): string {
  const normalized = normalizeCountryCode(countryCode);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SHIPPING_COUNTRY_STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
    (window as any).__DSLINK_SHIPPING_COUNTRY__ = normalized;
    window.dispatchEvent(new CustomEvent(SHIPPING_COUNTRY_EVENT, { detail: normalized }));
  }
  return normalized;
}

if (typeof window !== 'undefined') {
  (window as any).__DSLINK_SHIPPING__ = {
    SHIPPING_COUNTRIES,
    calculateShipping,
    isCODAvailable,
    isCarrierSupported,
    getCarriersForCountry,
    getCountryConfig,
    getSavedShippingCountry,
    setGlobalShippingCountry,
  };
}

export function useSelectedShippingCountry(initialCountry?: string) {
  const [countryCode, setCountryCodeState] = useState<string>(() =>
    initialCountry ? normalizeCountryCode(initialCountry) : getSavedShippingCountry()
  );

  useEffect(() => {
    const handler = (ev: Event) => {
      const next = (ev as CustomEvent<string>).detail || getSavedShippingCountry();
      setCountryCodeState(normalizeCountryCode(next));
    };
    window.addEventListener(SHIPPING_COUNTRY_EVENT, handler);
    return () => window.removeEventListener(SHIPPING_COUNTRY_EVENT, handler);
  }, []);

  const setCountryCode = useCallback((next: string) => {
    const normalized = setGlobalShippingCountry(next);
    setCountryCodeState(normalized);
  }, []);

  const countryConfig = getCountryConfig(countryCode);

  return {
    countryCode,
    setCountryCode,
    countryConfig,
    shippingFeeBdt: calculateShipping(countryCode),
    codAvailable: isCODAvailable(countryCode),
    carrierAvailable: isCarrierSupported(countryCode),
    carriers: getCarriersForCountry(countryCode),
  };
}
