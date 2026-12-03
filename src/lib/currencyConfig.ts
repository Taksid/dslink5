import { useCallback, useEffect, useState } from 'react';
import {
  CURRENCIES,
  CURRENCY_LIST,
  ExchangeRatesSnapshot,
  convertFromBdt,
  formatCurrencyAmount,
  getFallbackRatesMap,
  normalizeCurrencyCode,
  resolveCurrencyFromCountry,
} from './currencyShared';

export * from './currencyShared';

export const CURRENCY_STORAGE_KEY = 'dslink_currency';
export const CURRENCY_MANUAL_KEY = 'dslink_currency_manual';
export const CURRENCY_ACCOUNT_KEY = 'dslink_account_currency';
export const EXCHANGE_RATES_CACHE_KEY = 'dslink_exchange_rates_v1';
export const CURRENCY_CHANGE_EVENT = 'dslink-currency-change';

let liveRatesSnapshot: ExchangeRatesSnapshot = {
  base: 'BDT',
  rates: getFallbackRatesMap(),
  source: 'fallback',
  updatedAt: new Date().toISOString(),
};
let inflightRatesPromise: Promise<ExchangeRatesSnapshot> | null = null;
let hasFetchedRates = false;

export function getSavedCurrency(): string {
  if (typeof window === 'undefined') return 'BDT';
  try {
    const manualFlag = window.localStorage.getItem(CURRENCY_MANUAL_KEY) === '1';
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (manualFlag && stored && CURRENCIES[stored]) return stored;

    const accountPref = window.localStorage.getItem(CURRENCY_ACCOUNT_KEY);
    if (accountPref && CURRENCIES[accountPref]) return accountPref;

    if (stored && CURRENCIES[stored]) return stored;

    const detectedGeo = (window as any).__DETECTED_GEO__;
    if (detectedGeo?.countryCode && detectedGeo.countryCode !== 'UNKNOWN') {
      return resolveCurrencyFromCountry(detectedGeo.countryCode);
    }
  } catch {
    // ignore
  }
  return 'BDT';
}

export function applyGlobalCurrency(currencyCode: string, isManual = true): string {
  const normalized = normalizeCurrencyCode(currencyCode);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, normalized);
      if (isManual) {
        window.localStorage.setItem(CURRENCY_MANUAL_KEY, '1');
      }
    } catch {
      // ignore
    }
    (window as any).__DSLINK_ACTIVE_CURRENCY__ = normalized;
    window.dispatchEvent(new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function applyIpSuggestedCurrency(countryCode?: string | null): string {
  if (typeof window === 'undefined') return resolveCurrencyFromCountry(countryCode);
  try {
    if (window.localStorage.getItem(CURRENCY_MANUAL_KEY) === '1') {
      return getSavedCurrency();
    }
    const accountPref = window.localStorage.getItem(CURRENCY_ACCOUNT_KEY);
    if (accountPref && CURRENCIES[accountPref]) {
      return applyGlobalCurrency(accountPref, false);
    }
  } catch {
    // ignore
  }
  const suggested = resolveCurrencyFromCountry(countryCode);
  return applyGlobalCurrency(suggested, false);
}

export async function fetchExchangeRates(force = false): Promise<ExchangeRatesSnapshot> {
  if (typeof window === 'undefined') return liveRatesSnapshot;
  if (!force && hasFetchedRates && !inflightRatesPromise) return liveRatesSnapshot;
  if (inflightRatesPromise && !force) return inflightRatesPromise;

  inflightRatesPromise = fetch('/api/exchange-rates', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('Exchange rates API error');
      const data = await res.json();
      if (data?.rates && typeof data.rates === 'object') {
        liveRatesSnapshot = {
          base: 'BDT',
          rates: { ...getFallbackRatesMap(), ...data.rates },
          source:
            data.source === 'live'
              ? 'live'
              : data.source === 'cached_live'
              ? 'cached_live'
              : 'fallback',
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
        try {
          window.localStorage.setItem(EXCHANGE_RATES_CACHE_KEY, JSON.stringify(liveRatesSnapshot));
        } catch {
          // ignore
        }
        (window as any).__DSLINK_EXCHANGE_RATES__ = liveRatesSnapshot;
        window.dispatchEvent(new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: getSavedCurrency() }));
      }
      hasFetchedRates = true;
      return liveRatesSnapshot;
    })
    .catch(() => {
      hasFetchedRates = true;
      return liveRatesSnapshot;
    })
    .finally(() => {
      inflightRatesPromise = null;
    });

  return inflightRatesPromise;
}

if (typeof window !== 'undefined') {
  try {
    const cached = window.localStorage.getItem(EXCHANGE_RATES_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed?.rates) {
        liveRatesSnapshot = {
          base: 'BDT',
          rates: { ...getFallbackRatesMap(), ...parsed.rates },
          source: parsed.source || 'fallback',
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // ignore
  }
  (window as any).__DSLINK_ACTIVE_CURRENCY__ = getSavedCurrency();
  (window as any).__DSLINK_EXCHANGE_RATES__ = liveRatesSnapshot;
  (window as any).__DSLINK_CURRENCY__ = {
    CURRENCIES,
    CURRENCY_LIST,
    getSavedCurrency,
    applyGlobalCurrency,
    resolveCurrencyFromCountry,
    convertFromBdt,
    formatPrice: (bdt: number, opts?: { includeEstimateLabel?: boolean; showBdtReference?: boolean }) =>
      formatCurrencyAmount(bdt, getSavedCurrency(), liveRatesSnapshot.rates, opts),
  };
  fetchExchangeRates(false);
}

export function useGlobalCurrency() {
  const [currency, setCurrencyState] = useState<string>(() => getSavedCurrency());
  const [ratesSnapshot, setRatesSnapshot] = useState<ExchangeRatesSnapshot>(() => liveRatesSnapshot);

  useEffect(() => {
    let active = true;
    fetchExchangeRates(false).then((snap) => {
      if (active) setRatesSnapshot(snap);
    });

    const handleChange = () => {
      setCurrencyState(getSavedCurrency());
      setRatesSnapshot({ ...liveRatesSnapshot });
    };

    window.addEventListener(CURRENCY_CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleChange);
    return () => {
      active = false;
      window.removeEventListener(CURRENCY_CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleChange);
    };
  }, []);

  const setCurrency = useCallback((code: string) => {
    const applied = applyGlobalCurrency(code, true);
    setCurrencyState(applied);
  }, []);

  const formatPrice = useCallback(
    (amountBdt: number, options?: { includeEstimateLabel?: boolean; showBdtReference?: boolean }) =>
      formatCurrencyAmount(amountBdt, currency, ratesSnapshot.rates, options),
    [currency, ratesSnapshot.rates]
  );

  const convert = useCallback(
    (amountBdt: number) => convertFromBdt(amountBdt, currency, ratesSnapshot.rates),
    [currency, ratesSnapshot.rates]
  );

  return {
    currency,
    currencyMeta: CURRENCIES[currency] || CURRENCIES.BDT,
    setCurrency,
    rates: ratesSnapshot.rates,
    ratesSource: ratesSnapshot.source,
    ratesUpdatedAt: ratesSnapshot.updatedAt,
    isEstimate: currency !== 'BDT',
    formatPrice,
    convert,
  };
}
