/**
 * Shared 3-field customer order validation & duplicate-submission protection
 * for all DevSpark Link (DSLink) kit purchase and rental order forms.
 */

export type CustomerOrderFieldKey = 'fullName' | 'phone' | 'address';

export interface CustomerOrderFieldErrors {
  fullName?: string;
  phone?: string;
  address?: string;
}

export const ORDER_FIELD_ERRORS_BN = {
  fullNameRequired: 'আপনার নাম লিখুন।',
  phoneRequired: 'আপনার মোবাইল নম্বর লিখুন।',
  phoneInvalid: 'সঠিক মোবাইল নম্বর লিখুন।',
  addressRequired: 'আপনার সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।',
} as const;

const BENGALI_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/** Converts Bengali digits (০-৯) to ASCII digits (0-9) for reliable validation & storage */
export function normalizePhoneInput(raw: string): string {
  return String(raw || '')
    .replace(/[০-৯]/g, (d) => BENGALI_DIGIT_MAP[d] ?? d)
    .trim();
}

/** Validates mobile numbers for Bangladesh (013-019 / +88013-019) and international E.164 */
export function isValidCustomerMobileNumber(raw: string, countryCode = 'BD'): boolean {
  const normalized = normalizePhoneInput(raw);
  if (!normalized) return false;

  // Reject any alphabetic characters or invalid symbols
  if (/[^0-9+\-\s().]/.test(normalized)) {
    return false;
  }

  // '+' is only valid as the leading character
  if (normalized.indexOf('+') > 0 || (normalized.match(/\+/g) || []).length > 1) {
    return false;
  }

  const digits = normalized.replace(/[^0-9]/g, '');
  if (!digits) return false;

  // Reject all identical digits (e.g., 00000000000)
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  const cc = String(countryCode || 'BD').trim().toUpperCase();
  if (cc === 'BD') {
    // Bangladesh mobile: 01[3-9]XXXXXXXX (11 digits) or 8801[3-9]XXXXXXXX (13 digits)
    if (/^01[3-9]\d{8}$/.test(digits)) return true;
    if (/^8801[3-9]\d{8}$/.test(digits)) return true;
    return false;
  }

  // International E.164 range: 7 to 15 digits
  return digits.length >= 7 && digits.length <= 15;
}

export function validateCustomerOrderFields(input: {
  fullName: string;
  phone: string;
  address: string;
  countryCode?: string;
}): {
  valid: boolean;
  errors: CustomerOrderFieldErrors;
  firstInvalidField: CustomerOrderFieldKey | null;
  normalizedPhone: string;
} {
  const errors: CustomerOrderFieldErrors = {};
  const trimmedName = String(input.fullName || '').trim();
  const normalizedPhone = normalizePhoneInput(input.phone || '');
  const trimmedAddress = String(input.address || '').trim();

  if (!trimmedName) {
    errors.fullName = ORDER_FIELD_ERRORS_BN.fullNameRequired;
  }

  if (!normalizedPhone) {
    errors.phone = ORDER_FIELD_ERRORS_BN.phoneRequired;
  } else if (!isValidCustomerMobileNumber(normalizedPhone, input.countryCode || 'BD')) {
    errors.phone = ORDER_FIELD_ERRORS_BN.phoneInvalid;
  }

  if (!trimmedAddress) {
    errors.address = ORDER_FIELD_ERRORS_BN.addressRequired;
  }

  const orderedKeys: CustomerOrderFieldKey[] = ['fullName', 'phone', 'address'];
  const firstInvalidField = orderedKeys.find((k) => Boolean(errors[k])) || null;

  return {
    valid: firstInvalidField === null,
    errors,
    firstInvalidField,
    normalizedPhone,
  };
}

/** Smoothly scrolls to and focuses the first invalid field (optimized for mobile viewports) */
export function focusFirstInvalidOrderField(
  firstField: CustomerOrderFieldKey | null,
  fieldRefs: Partial<Record<CustomerOrderFieldKey, HTMLInputElement | HTMLTextAreaElement | null>>
): void {
  if (!firstField) return;
  const el = fieldRefs[firstField];
  if (!el) return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch {
    el.scrollIntoView();
  }
  window.setTimeout(() => {
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }, 120);
}

/** Deterministic idempotency key so double-taps, retries, or rapid clicks reuse the same DSLink Pay link */
export function getOrCreateOrderIdempotencyKey(params: {
  scope: string;
  countryCode: string;
  itemsSignature: string;
  fullName: string;
  phone: string;
  address: string;
}): string {
  const digits = normalizePhoneInput(params.phone).replace(/[^0-9]/g, '');
  const fingerprint = [
    params.scope,
    String(params.countryCode || 'BD').toUpperCase(),
    params.itemsSignature,
    params.fullName.trim().toLowerCase().slice(0, 48),
    digits,
    params.address.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 96),
  ].join('|');

  // Lightweight deterministic hash so storage keys stay short and safe
  let hash = 2166136261;
  for (let i = 0; i < fingerprint.length; i += 1) {
    hash ^= fingerprint.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hashHex = (hash >>> 0).toString(36);
  const storageKey = `dslink_idem_${params.scope}_${hashHex}`;

  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing && existing.length >= 12) return existing;
    const fresh = `${params.scope.toUpperCase()}-${hashHex}-${Date.now().toString(36)}`;
    window.sessionStorage.setItem(storageKey, fresh);
    return fresh;
  } catch {
    return `${params.scope.toUpperCase()}-${hashHex}`;
  }
}
