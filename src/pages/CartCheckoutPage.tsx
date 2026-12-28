import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { BrandLogoStrip } from '../components/BrandLogo';
import { useCart } from '../lib/cartStore';
import { SHIPPING_COUNTRIES, useSelectedShippingCountry } from '../lib/shippingConfig';
import { useGlobalCurrency } from '../lib/currencyConfig';
import {
  CORE_FEATURED_VARIANT_IDS,
  useCentralPricing,
  formatBdt,
} from '../lib/pricingConfig';
import {
  DEFAULT_BDT_TO_USD_RATE,
  DEFAULT_RENTAL_SHIPPING_FEE_BDT,
  DSLinkPricingAndShippingRulesConfig,
  RENTAL_SHIPPING_EXCLUSION_NOTICE_BN,
  evaluateCheckoutEligibility,
} from '../lib/dslinkPayRules';
import { formatPayAmount } from '../lib/dslinkPayConfig';
import {
  CustomerOrderFieldErrors,
  CustomerOrderFieldKey,
  focusFirstInvalidOrderField,
  getOrCreateOrderIdempotencyKey,
  validateCustomerOrderFields,
} from '../lib/orderFormValidation';
import { getSupabaseBrowserClient } from '../lib/supabaseBrowser';

interface CartCheckoutPageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

interface ServerOrderStatus {
  orderId: string;
  productName: string;
  totalAmount: number;
  shippingFee: number;
  countryCode: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  status: string;
  stripePaymentStatus?: string;
}

const DEFAULT_CLIENT_RULES: DSLinkPricingAndShippingRulesConfig = {
  bangladeshPurchaseShippingBdt: 0,
  bangladeshRentalShippingBdt: DEFAULT_RENTAL_SHIPPING_FEE_BDT,
  internationalShippingBdt: 2500,
  internationalShippingUsd: null,
  bdtToUsdRate: DEFAULT_BDT_TO_USD_RATE,
  rentalActivationCollectionRule: 'upfront',
  codAdvanceBdt: 0,
  blockedCountries: ['KP', 'SY', 'IR', 'CU', 'AF'],
};

export const CartCheckoutPage: React.FC<CartCheckoutPageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const { countryCode, setCountryCode, countryConfig } = useSelectedShippingCountry();
  const { currency, formatPrice } = useGlobalCurrency();
  const { pricing } = useCentralPricing();
  const {
    items,
    itemCount,
    subtotalBdt,
    hasUnavailableItems,
    unavailableItems,
    priceUpdatedItems,
    addItem,
    setQuantity,
    setServicePlan,
    removeItem,
    clear,
  } = useCart(countryCode);

  const [serverRules, setServerRules] = useState<DSLinkPricingAndShippingRulesConfig>(DEFAULT_CLIENT_RULES);
  const [stripeConfigured, setStripeConfigured] = useState(false);

  // 3 Mandatory Customer Fields ONLY (Name, Mobile Number, Full Delivery Address)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CustomerOrderFieldErrors>({});
  const [planError, setPlanError] = useState<string | null>(null);

  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const addressRef = useRef<HTMLTextAreaElement | null>(null);
  const submittingRef = useRef(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inquirySubmittedId, setInquirySubmittedId] = useState<string | null>(null);

  // Purchase kits: service plan is OPTIONAL ("Add a service plan (optional)"), empty by default ('')
  // Rental kits: monthly plan choice is REQUIRED ("Choose your monthly plan" -> Residential Lite or Residential), initially unselected ('')
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  // Return banner state after Stripe redirect (?stripe=success|cancel&orderId=...)
  const [stripeReturnState, setStripeReturnState] = useState<{
    outcome: 'success' | 'cancel';
    orderId: string;
    loading: boolean;
    order: ServerOrderStatus | null;
    error?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.success) return;
        setStripeConfigured(Boolean(data.stripeConfigured));
        if (data.rules) {
          setServerRules({
            bangladeshPurchaseShippingBdt: Number(data.rules.bangladeshPurchaseShippingBdt ?? 0),
            bangladeshRentalShippingBdt: Number(
              data.rules.bangladeshRentalShippingBdt ?? DEFAULT_RENTAL_SHIPPING_FEE_BDT
            ),
            internationalShippingBdt: Number(data.rules.internationalShippingBdt ?? 2500),
            internationalShippingUsd:
              typeof data.rules.internationalShippingUsd === 'number'
                ? data.rules.internationalShippingUsd
                : null,
            bdtToUsdRate: Number(data.rules.bdtToUsdRate ?? DEFAULT_BDT_TO_USD_RATE),
            rentalActivationCollectionRule:
              data.rules.rentalActivationCollectionRule === 'on_activation'
                ? 'on_activation'
                : 'upfront',
            codAdvanceBdt: Number(data.rules.codAdvanceBdt ?? 0),
            blockedCountries: Array.isArray(data.rules.blockedCountries)
              ? data.rules.blockedCountries
              : ['KP', 'SY', 'IR', 'CU', 'AF'],
          });
        }
      })
      .catch(() => {
        // Keep safe defaults
      });
    return () => {
      active = false;
    };
  }, []);

  const featuredProducts = useMemo(
    () =>
      CORE_FEATURED_VARIANT_IDS.map((id) => pricing.products[id]).filter(
        (p) => Boolean(p && p.active !== false && !p.retired)
      ),
    [pricing]
  );

  const checkoutEval = useMemo(() => {
    const resolvedEntries = items
      .map((item) => {
        const prod = pricing.products[item.productId];
        if (!prod) return null;
        return { product: prod, quantity: item.quantity };
      })
      .filter(Boolean) as Array<{ product: typeof pricing.products[string]; quantity: number }>;

    return evaluateCheckoutEligibility({
      countryCode,
      items: resolvedEntries,
      rules: serverRules,
      stripeCardEnabled: stripeConfigured,
    });
  }, [items, pricing, countryCode, serverRules, stripeConfigured]);

  const hasRental = checkoutEval.hasRental;
  const codAvailable = checkoutEval.codAvailable;
  const carrierAvailable = checkoutEval.carrierSupported;
  const bdRestrictionViolation = checkoutEval.ineligibleItems.length > 0 || hasUnavailableItems;
  const ineligibleIdSet = useMemo(
    () =>
      new Set([
        ...checkoutEval.ineligibleItems.map((i) => i.productId),
        ...unavailableItems.map((i) => i.productId),
      ]),
    [checkoutEval.ineligibleItems, unavailableItems]
  );

  const hasStandard4xGlobalInCart = useMemo(
    () => items.some((i) => i.productId === 'starlink-standard-4x'),
    [items]
  );

  const hasMiniGlobalInCart = useMemo(
    () => items.some((i) => i.productId === 'starlink-mini-kit'),
    [items]
  );

  // Eligible service plans based on cart contents
  const eligibleActivationPlans = useMemo(() => {
    if (hasRental) {
      return [
        { id: 'residential-lite', name: 'Residential Lite', monthlyFeeBdt: 4200 },
        { id: 'residential', name: 'Residential', monthlyFeeBdt: 6000 },
      ];
    }
    if (hasStandard4xGlobalInCart && !hasMiniGlobalInCart) {
      return [
        { id: 'roam-unlimited', name: 'Roam Unlimited', monthlyFeeBdt: 12000 },
        { id: 'residential-lite', name: 'Residential Lite', monthlyFeeBdt: 4200 },
        { id: 'residential', name: 'Residential', monthlyFeeBdt: 6000 },
      ];
    }
    if (hasMiniGlobalInCart) {
      return [
        { id: 'roam-unlimited', name: 'Roam Unlimited', monthlyFeeBdt: 12000 },
        { id: 'roam-50gb', name: 'Roam 50GB', monthlyFeeBdt: 6000 },
        { id: 'residential-lite', name: 'Residential Lite', monthlyFeeBdt: 4200 },
        { id: 'residential', name: 'Residential', monthlyFeeBdt: 6000 },
      ];
    }
    return [
      { id: 'residential-lite', name: 'Residential Lite', monthlyFeeBdt: 4200 },
      { id: 'residential', name: 'Residential', monthlyFeeBdt: 6000 },
    ];
  }, [hasRental, hasStandard4xGlobalInCart, hasMiniGlobalInCart]);

  // Sync initial optional service plan from cart item ONLY if customer explicitly chose one on the product detail page
  useEffect(() => {
    const itemWithPlan = items.find((i) => Boolean(i.servicePlanId));
    if (itemWithPlan?.servicePlanId) {
      const normalized = itemWithPlan.servicePlanId.replace(/_/g, '-');
      if (eligibleActivationPlans.some((p) => p.id === normalized)) {
        setSelectedPlanId((prev) => prev || normalized);
      }
    }
  }, [items, eligibleActivationPlans]);

  // If the selected plan is not in eligibleActivationPlans, reset to empty ('')
  useEffect(() => {
    if (selectedPlanId && !eligibleActivationPlans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId('');
    }
  }, [eligibleActivationPlans, selectedPlanId]);

  const activeSelectedPlan = useMemo(
    () =>
      selectedPlanId
        ? eligibleActivationPlans.find((p) => p.id === selectedPlanId) || null
        : null,
    [eligibleActivationPlans, selectedPlanId]
  );

  const handlePlanChange = (nextPlanId: string) => {
    setSelectedPlanId(nextPlanId);
    setPlanError(null);
    const planObj = eligibleActivationPlans.find((p) => p.id === nextPlanId) || null;
    items.forEach((item) => {
      setServicePlan(
        item.productId,
        planObj
          ? {
              servicePlanId: planObj.id,
              servicePlanName: planObj.name,
              servicePlanFeeBdt: planObj.monthlyFeeBdt,
            }
          : null
      );
    });
  };

  const effectiveOrderMode: 'kit_only' | 'kit_with_activation' | 'bd_rental' = hasRental
    ? 'bd_rental'
    : activeSelectedPlan
    ? 'kit_with_activation'
    : 'kit_only';

  const selectedServicePlanChargeBdt = activeSelectedPlan ? activeSelectedPlan.monthlyFeeBdt : 0;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Handle Stripe redirect return — NEVER mark an order paid from URL query params; always fetch server status
  const fetchAuthoritativeOrderStatus = async (orderId: string, outcome: 'success' | 'cancel') => {
    setStripeReturnState({ outcome, orderId, loading: true, order: null });
    try {
      let token = '';
      try {
        token = window.sessionStorage.getItem(`dslink_order_token_${orderId}`) || '';
      } catch {
        token = '';
      }
      const query = token ? `?token=${encodeURIComponent(token)}` : '';
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status${query}`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.order) {
        setStripeReturnState({
          outcome,
          orderId,
          loading: false,
          order: null,
          error:
            data?.error ||
            'Could not load live order status. Please check your Order ID on the Order Tracking page.',
        });
        return;
      }
      setStripeReturnState({
        outcome,
        orderId,
        loading: false,
        order: data.order,
      });
    } catch {
      setStripeReturnState({
        outcome,
        orderId,
        loading: false,
        order: null,
        error: 'Network error checking order status. Please refresh in a moment.',
      });
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const stripeParam = params.get('stripe');
    const orderIdParam = params.get('orderId');
    if ((stripeParam === 'success' || stripeParam === 'cancel') && orderIdParam) {
      fetchAuthoritativeOrderStatus(orderIdParam, stripeParam);
    }
  }, []);

  // Deterministic idempotency key per cart + 3-field customer snapshot so rapid clicks or retries reuse the same active DSLink Pay request
  const getCheckoutIdempotencyKey = (normalizedPhone: string): string =>
    getOrCreateOrderIdempotencyKey({
      scope: 'cart',
      countryCode,
      itemsSignature: items
        .map((i) => `${i.productId}:${i.quantity}:${selectedPlanId || 'none'}`)
        .sort()
        .join(','),
      fullName,
      phone: normalizedPhone,
      address: fullAddress,
    });

  const [retryQuickAddProductId, setRetryQuickAddProductId] = useState<string | null>(null);

  const handleQuickAdd = async (p: (typeof featuredProducts)[number]) => {
    setError(null);
    setRetryQuickAddProductId(null);
    if (p.category === 'rental' || p.id === 'starlink-rental-kit') {
      if (onNavigate) {
        onNavigate('/rental');
      } else {
        window.location.assign('/rental');
      }
      return;
    }
    if (p.retired || p.active === false || p.stock <= 0) {
      setError('এই অপশনটি বর্তমানে উপলভ্য নেই। (This option is currently unavailable.)');
      return;
    }
    try {
      const res = await fetch('/api/storefront/validate-selection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          productId: p.id,
          variantId: p.id,
          variant: p.variantType === 'bd_residential' ? 'bd-residential' : 'global',
          quantity: 1,
        }),
      });
      if (res.status === 409) {
        setError('এই অপশনটি বর্তমানে উপলভ্য নেই। (This option is currently unavailable.)');
        return;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setRetryQuickAddProductId(p.id);
        setError(
          `Could not verify product availability right now (HTTP ${res.status}). Please click Retry.`
        );
        return;
      }
      const data = await res.json().catch(() => null);
      if (!data || data?.success === false) {
        if (data?.success === false && res.status === 409) {
          setError('এই অপশনটি বর্তমানে উপলভ্য নেই। (This option is currently unavailable.)');
          return;
        }
        setRetryQuickAddProductId(p.id);
        setError(
          data?.error || 'Could not verify product availability right now. Please click Retry.'
        );
        return;
      }
      const verified = data?.product || p;
      addItem({
        productId: verified.id || p.id,
        name: verified.name || p.name,
        category: p.category,
        image: p.image,
        quantity: 1,
        addedUnitPriceBdt: Number(verified.price || p.price),
      });
    } catch {
      setRetryQuickAddProductId(p.id);
      setError('নেটওয়ার্ক ত্রুটি। প্রোডাক্ট যাচাই করা যায়নি—দয়া করে Retry চাপুন।');
    }
  };

  const handleCheckoutSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submittingRef.current || submitting) return;
    setError(null);
    setPlanError(null);
    setRetryQuickAddProductId(null);

    if (items.length === 0) {
      setError('আপনার কার্ট খালি। আগে একটি Starlink কিট যোগ করুন।');
      return;
    }
    if (hasUnavailableItems) {
      const retiredNames = unavailableItems.map((i) => i.name).join(', ');
      setError(
        `Your cart contains an unavailable or retired item (${retiredNames}). Please remove it before continuing.`
      );
      return;
    }
    if (checkoutEval.ineligibleItems.length > 0) {
      setError(
        'Your cart includes a Bangladesh Only or Standard 4X Rental item, which can only be delivered within Bangladesh. Switch Destination Country to Bangladesh (BD) or remove the item.'
      );
      return;
    }

    // Validate the 3 mandatory customer fields first and show inline Bengali errors directly beneath each field
    const validation = validateCustomerOrderFields({
      fullName,
      phone,
      address: fullAddress,
      countryCode,
    });
    setFieldErrors(validation.errors);

    const missingRentalPlan =
      hasRental &&
      (!activeSelectedPlan ||
        (activeSelectedPlan.id !== 'residential-lite' && activeSelectedPlan.id !== 'residential'));

    if (missingRentalPlan) {
      setPlanError('একটি সার্ভিস প্যাকেজ নির্বাচন করুন');
    }

    if (!validation.valid) {
      focusFirstInvalidOrderField(validation.firstInvalidField, {
        fullName: fullNameRef.current,
        phone: phoneRef.current,
        address: addressRef.current,
      });
      return;
    }

    if (missingRentalPlan) {
      const planEl = document.querySelector('[data-testid="cart-rental-plan-chooser"]');
      if (planEl) planEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const cleanName = fullName.trim();
      const cleanPhone = validation.normalizedPhone;
      const cleanAddress = fullAddress.trim();

      // Unserved carrier destination -> automatically route to Delivery Inquiry
      if (!carrierAvailable) {
        const res = await fetch('/api/shipping/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: cleanName,
            phone: cleanPhone,
            countryCode,
            city: countryConfig.name,
            productId: items[0].productId,
            notes: `Cart items: ${items.map((i) => `${i.name} x${i.quantity}`).join(', ')} | Address: ${cleanAddress}`,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || 'Inquiry submission failed.');
        setInquirySubmittedId(data.inquiryId);
        return;
      }

      const checkoutIdempotencyKey = getCheckoutIdempotencyKey(cleanPhone);

      const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const sb = getSupabaseBrowserClient();
        if (sb) {
          const { data: sessionData } = await sb.auth.getSession();
          const accessToken = sessionData?.session?.access_token;
          if (accessToken) {
            authHeaders.Authorization = `Bearer ${accessToken}`;
          }
        }
      } catch {
        // Proceed cleanly as guest checkout
      }

      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          fullName: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          countryCode,
          currency,
          checkoutIdempotencyKey,
          servicePlanId: activeSelectedPlan ? activeSelectedPlan.id : null,
          servicePlanName: activeSelectedPlan ? activeSelectedPlan.name : null,
          servicePlanFeeBdt: activeSelectedPlan ? activeSelectedPlan.monthlyFeeBdt : 0,
          items: items.map((i) => ({
            productId: i.productId,
            name: i.name,
            quantity: i.quantity,
            servicePlanId: activeSelectedPlan ? activeSelectedPlan.id : i.servicePlanId || null,
            servicePlanName: activeSelectedPlan ? activeSelectedPlan.name : i.servicePlanName || null,
            servicePlanFeeBdt: activeSelectedPlan ? activeSelectedPlan.monthlyFeeBdt : i.servicePlanFeeBdt || 0,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.paymentRequest?.payPath) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          const srvErrors: CustomerOrderFieldErrors = {
            ...(data.fieldErrors.fullName ? { fullName: String(data.fieldErrors.fullName) } : {}),
            ...(data.fieldErrors.phone ? { phone: String(data.fieldErrors.phone) } : {}),
            ...(data.fieldErrors.address ? { address: String(data.fieldErrors.address) } : {}),
          };
          setFieldErrors(srvErrors);
          const firstKey: CustomerOrderFieldKey | null = srvErrors.fullName
            ? 'fullName'
            : srvErrors.phone
            ? 'phone'
            : srvErrors.address
            ? 'address'
            : null;
          focusFirstInvalidOrderField(firstKey, {
            fullName: fullNameRef.current,
            phone: phoneRef.current,
            address: addressRef.current,
          });
          return;
        }
        const baseMsg = data?.error || 'অর্ডার তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
        const refSuffix = data?.errorRef ? ` (Ref: ${String(data.errorRef)})` : '';
        throw new Error(`${baseMsg}${refSuffix}`);
      }

      if (data.orderAccessToken && data.orderId) {
        try {
          window.sessionStorage.setItem(
            `dslink_order_token_${data.orderId}`,
            String(data.orderAccessToken)
          );
        } catch {
          // ignore storage quota
        }
      }

      // Register Option A (Kit + Optional Plan), Option B (Kit Only), or BD Rental with the Activation Queue
      try {
        await fetch('/api/storefront/register-order-mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderRef: String(data.orderId || data.paymentRequest?.requestRef || `ORD-${Date.now()}`),
            orderMode: effectiveOrderMode,
            countryIso2: countryCode,
            productId: items[0]?.productId || 'starlink-standard-4x',
            productName: items.map((i) => `${i.name}${i.quantity > 1 ? ` x${i.quantity}` : ''}`).join(', '),
            selectedPlanId: activeSelectedPlan ? activeSelectedPlan.id : undefined,
            serviceAddress: activeSelectedPlan ? cleanAddress : undefined,
            customerName: cleanName,
            customerPhone: cleanPhone,
            deliveryAddress: cleanAddress,
            paymentMethod: 'DSLink Pay',
            totalAmount: checkoutEval.payableNowAmount,
            shippingAmount: checkoutEval.shippingFeeAmount,
          }),
        });
      } catch {
        // Non-blocking: never prevent redirecting the customer to DSLink Pay
      }

      clear();
      const targetPayPath = String(data.paymentRequest.payPath);
      if (onNavigate) {
        onNavigate(targetPayPath);
      } else {
        window.location.assign(targetPayPath);
      }
    } catch (err: any) {
      setError(err?.message || 'চেকআউট সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col">
      <SiteHeader
        sectionLabel="Cart & Global Checkout"
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1220px] mx-auto px-3 sm:px-6 py-4 sm:py-10 space-y-5 sm:space-y-8 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.12em] text-cyan-300">
              CART → DELIVERY ADDRESS → DSLINK PAY → PAYMENT STATUS
            </p>
            <h1 className="text-lg sm:text-3xl font-bold text-white mt-1 break-words">
              কার্ট ও ডেলিভারি ঠিকানা — Cart &amp; Checkout ({itemCount})
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/retailer"
              className="inline-flex items-center min-h-[44px] text-xs sm:text-sm text-emerald-300 hover:text-emerald-200 font-semibold"
            >
              Become a DSLink Retailer / Reseller →
            </a>
            <a
              href="/kits"
              className="inline-flex items-center min-h-[44px] text-xs sm:text-sm text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
            >
              Continue Shopping →
            </a>
          </div>
        </div>

        {/* 4-Step Flow Indicator */}
        <nav aria-label="Checkout steps" className="rounded-xl border border-slate-800 bg-[#0b0f17] px-4 py-3">
          <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { step: '১', label: 'কার্ট (Cart)', active: items.length === 0, done: items.length > 0 },
              { step: '২', label: 'ডেলিভারি ঠিকানা', active: items.length > 0, done: false },
              { step: '৩', label: 'DSLink Pay', active: false, done: false },
              { step: '৪', label: 'পেমেন্ট স্ট্যাটাস', active: false, done: false },
            ].map((s) => (
              <li
                key={s.step}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 border ${
                  s.active
                    ? 'border-cyan-400/70 bg-cyan-950/35 text-white font-bold'
                    : s.done
                    ? 'border-slate-700 bg-[#04070c] text-slate-200'
                    : 'border-slate-800 bg-[#04070c]/60 text-slate-400'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    s.active
                      ? 'bg-cyan-400 text-[#04131a]'
                      : s.done
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {s.step}
                </span>
                <span className="truncate">{s.label}</span>
              </li>
            ))}
          </ol>
        </nav>

        {/* Authoritative Order Status Panel for Stripe Return Redirects */}
        {stripeReturnState && (
          <section className="rounded-xl border border-slate-700 bg-[#0b0f17] p-6 space-y-4 max-w-2xl mx-auto">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-lg font-bold text-white break-all">
                {stripeReturnState.outcome === 'cancel'
                  ? `Stripe Checkout Cancelled — Order #${stripeReturnState.orderId}`
                  : `Order Status Check — #${stripeReturnState.orderId}`}
              </h2>
              <button
                type="button"
                onClick={() =>
                  fetchAuthoritativeOrderStatus(
                    stripeReturnState.orderId,
                    stripeReturnState.outcome
                  )
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-600 bg-slate-900 text-xs sm:text-sm text-white hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                <span>Refresh Status</span>
              </button>
            </div>
            {stripeReturnState.loading ? (
              <p className="text-xs sm:text-sm text-slate-300">
                Confirming payment — checking live payment status from the server...
              </p>
            ) : stripeReturnState.error ? (
              <p className="text-xs sm:text-sm text-amber-200">{stripeReturnState.error}</p>
            ) : stripeReturnState.order ? (
              <div className="space-y-3 text-xs sm:text-sm">
                <p className="text-slate-200">
                  {stripeReturnState.order.paymentStatus === 'Paid (Stripe Verified)'
                    ? 'Payment has been verified by Stripe webhook. Your order is confirmed for fulfillment.'
                    : stripeReturnState.outcome === 'cancel'
                    ? 'No card charge was completed. Your order remains unpaid until payment is confirmed.'
                    : 'Confirming payment — orders are marked paid only after verified Stripe webhook confirmation. Current live status is shown below.'}
                </p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-700 bg-[#04070c] p-4 font-mono tabular-nums text-xs">
                  <div>
                    <dt className="text-slate-400">Order ID</dt>
                    <dd className="text-white font-bold break-all">#{stripeReturnState.order.orderId}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Server Payment Status</dt>
                    <dd className="text-amber-300 font-bold">
                      {stripeReturnState.order.paymentStatus}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Fulfillment Status</dt>
                    <dd className="text-white font-bold">
                      {stripeReturnState.order.fulfillmentStatus}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Authoritative Total</dt>
                    <dd className="text-white font-bold">
                      {formatBdt(stripeReturnState.order.totalAmount)} BDT
                    </dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </section>
        )}

        {inquirySubmittedId ? (
          <section className="rounded-xl border border-amber-500/40 bg-amber-950/15 p-6 max-w-2xl mx-auto space-y-3">
            <h2 className="text-lg font-bold text-white">Delivery Inquiry #{inquirySubmittedId} Submitted</h2>
            <p className="text-sm text-neutral-300">
              Because standard DHL Express / FedEx checkout is unavailable for {countryConfig.name}, our international logistics team received your Delivery Inquiry and will respond with carrier &amp; compliance options.
            </p>
            <button
              type="button"
              onClick={() => setInquirySubmittedId(null)}
              className="px-4 py-2 rounded-lg bg-white text-black text-xs font-bold cursor-pointer"
            >
              Return to Cart
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Cart Summary & Items */}
            <div className="lg:col-span-7 space-y-6 min-w-0">
              {/* Retired / Unavailable Saved Cart Items Banner */}
              {hasUnavailableItems && (
                <div
                  role="alert"
                  data-testid="cart-unavailable-items-alert"
                  className="rounded-xl border border-amber-400/60 bg-amber-950/35 p-4 text-amber-100 space-y-3 text-xs sm:text-sm"
                >
                  <div className="flex items-start gap-2.5 font-semibold">
                    <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="text-white font-bold">
                        One or more items in your saved cart are no longer available
                      </p>
                      <p className="text-xs text-amber-200 leading-relaxed">
                        Please remove unavailable or retired items below to proceed with checkout.
                      </p>
                    </div>
                  </div>
                  <ul className="space-y-2">
                    {unavailableItems.map((uItem) => (
                      <li
                        key={uItem.productId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-[#04070c]/80 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{uItem.name}</div>
                          <div className="text-xs text-amber-200">
                            {uItem.unavailableReason ||
                              'This product variant has been retired and is unavailable for new orders.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`remove-unavailable-${uItem.productId}`}
                          onClick={() => removeItem(uItem.productId)}
                          className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04131a] font-bold text-xs cursor-pointer"
                        >
                          Remove Item
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Updated Catalog Price Notice for Active Variants */}
              {priceUpdatedItems.length > 0 && (
                <div
                  role="status"
                  data-testid="cart-price-updated-notice"
                  className="rounded-xl border border-cyan-400/45 bg-cyan-950/25 p-3.5 text-cyan-100 text-xs space-y-1"
                >
                  <div className="font-bold text-white">Catalog Price Updated</div>
                  {priceUpdatedItems.map((pItem) => (
                    <p key={pItem.productId} className="text-cyan-200">
                      <strong>{pItem.name}</strong> has been updated from{' '}
                      <span className="line-through font-mono">
                        {formatBdt(pItem.addedUnitPriceBdt || pItem.unitPriceBdt)}
                      </span>{' '}
                      to the current catalog price{' '}
                      <span className="font-mono font-bold text-white">
                        {formatBdt(pItem.unitPriceBdt)}
                      </span>
                      .
                    </p>
                  ))}
                </div>
              )}

              {items.length === 0 ? (
                <div className="rounded-xl border border-slate-700/70 bg-[#0b0f17] p-5 sm:p-6 space-y-5">
                  <div className="flex items-center gap-2 text-white">
                    <ShoppingBag className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
                    <h2 className="text-base font-bold">Your Cart is Empty — Quick Add Starlink Kits</h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {featuredProducts.map((p) => {
                      const isRentalOption = p.category === 'rental' || p.id === 'starlink-rental-kit';
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl border border-slate-700 bg-[#04070c] p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-16 h-16 shrink-0">
                              <ProductImageFrame
                                productId={p.id}
                                sku={p.sku}
                                productName={p.name}
                                alt={p.imageAlt || p.name}
                                aspectClass="w-16 h-16 aspect-square"
                                paddingClass="p-1"
                                className="rounded-lg"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-mono uppercase text-cyan-300">
                                {p.variantLabel}
                              </div>
                              <div className="text-xs sm:text-sm font-bold text-white leading-snug mt-0.5 break-words">
                                {p.name}
                              </div>
                              <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                                <span className="text-sm font-mono font-bold text-white tabular-nums">
                                  {formatPrice(p.price)}
                                </span>
                                {p.referencePrice && p.referencePrice > p.price && (
                                  <span className="text-xs font-mono line-through text-slate-400 tabular-nums">
                                    {formatBdt(p.referencePrice)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(p)}
                            className="w-full min-h-[44px] py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs sm:text-sm cursor-pointer transition-colors"
                          >
                            {isRentalOption ? 'Rent Now' : 'Add to Cart'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-700/70 bg-[#0b0f17] divide-y divide-slate-800">
                  {items.map((item) => {
                    const isIneligible = ineligibleIdSet.has(item.productId) || item.isUnavailable;
                    const badEntry = checkoutEval.ineligibleItems.find(
                      (entry) => entry.productId === item.productId
                    );
                    return (
                      <div
                        key={`${item.productId}-${item.roamingPackageId || ''}`}
                        className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          isIneligible ? 'bg-amber-950/20' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-16 h-16 shrink-0">
                            <ProductImageFrame
                              productId={item.productId}
                              productName={item.name}
                              alt={item.imageAlt || item.name}
                              aspectClass="w-16 h-16 aspect-square"
                              paddingClass="p-1"
                              className="rounded-lg"
                            />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono uppercase text-cyan-300">
                                {item.variantLabel ||
                                  (item.category === 'rental'
                                    ? 'One-time activation fee'
                                    : 'Outright Hardware Purchase')}
                              </span>
                              {item.isUnavailable ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-500/20 border border-red-400/50 text-red-200 text-[11px] font-bold">
                                  Offer Unavailable — Retired
                                </span>
                              ) : isIneligible ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold">
                                  Ineligible for {countryConfig.name}
                                </span>
                              ) : null}
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-white break-words">
                              {item.name}
                            </h3>
                            {(item.unavailableReason || badEntry?.reason) && (
                              <p className="text-xs text-amber-200 leading-snug">
                                {item.unavailableReason || badEntry?.reason}
                              </p>
                            )}
                            {item.servicePlanName && (
                              <div className="text-xs text-cyan-300 font-mono break-all">
                                Optional Service Plan: {item.servicePlanName} (
                                {formatBdt(item.servicePlanFeeBdt || 0)}/month · billed separately)
                              </div>
                            )}
                            {item.roamingPackageId && (
                              <div className="text-xs text-emerald-300 font-mono break-all">
                                Paired Roaming Plan: {item.roamingPackageId}
                              </div>
                            )}
                            <div className="flex items-baseline gap-2 flex-wrap text-xs font-mono text-slate-200 tabular-nums">
                              <span>
                                Unit:{' '}
                                {formatPrice(item.unitPriceBdt, {
                                  showBdtReference: currency !== 'BDT',
                                })}
                              </span>
                              {item.referencePriceBdt &&
                                item.referencePriceBdt > item.unitPriceBdt && (
                                  <span className="line-through text-slate-400 text-xs">
                                    {formatBdt(item.referencePriceBdt)}
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          {!item.isUnavailable && (
                            <div className="inline-flex items-center rounded-lg border border-slate-600 bg-[#04070c]">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${item.name}`}
                                onClick={() => setQuantity(item.productId, item.quantity - 1)}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                              >
                                <Minus className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <span className="px-2.5 text-sm font-mono text-white tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${item.name}`}
                                onClick={() => setQuantity(item.productId, item.quantity + 1)}
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
                              >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          <div className="text-right min-w-[88px] font-mono font-bold text-white text-sm tabular-nums">
                            {formatPrice(item.lineTotalBdt)}
                          </div>

                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => removeItem(item.productId)}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-red-300 hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick Add Buttons */}
              {items.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {featuredProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickAdd(p)}
                      className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-600 bg-[#0b0f17] hover:border-cyan-400 text-slate-100 cursor-pointer text-left"
                    >
                      {p.category === 'rental' ? 'Rent ' : '+ '}
                      {p.shortName || p.name} ({formatPrice(p.price)})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: 3-Field Customer Info & Continue Pay */}
            <form
              noValidate
              onSubmit={handleCheckoutSubmit}
              className="lg:col-span-5 rounded-xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4 text-xs sm:text-sm lg:sticky lg:top-20 min-w-0"
            >
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-base font-bold text-white">
                  গ্রাহকের তথ্য ও ডেলিভারি ঠিকানা
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  মাত্র ৩টি তথ্য দিয়ে Continue Pay চাপুন — পরের ধাপে DSLink Pay-তে COD বা অনলাইন পেমেন্ট বেছে নিতে পারবেন।
                </p>
              </div>

              {/* Destination Country Selector */}
              <div>
                <label htmlFor="cart-shipping-country" className="block text-slate-200 font-semibold mb-1.5 text-xs">
                  ডেলিভারি দেশ (Destination Country)
                </label>
                <select
                  id="cart-shipping-country"
                  data-testid="checkout-country-select"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2.5 text-white text-sm outline-none"
                >
                  {SHIPPING_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} (
                      {c.code === 'BD'
                        ? hasRental
                          ? 'BDT · ৳500 Rental Shipping'
                          : 'BDT · FREE Shipping'
                        : c.carrierAvailable
                        ? 'USD · International Shipping'
                        : 'Inquiry Only'}
                      )
                    </option>
                  ))}
                </select>
                <CompactShippingNotice countryCode={countryCode} isRental={hasRental} />
                {checkoutEval.ineligibleItems.length > 0 && (
                  <div
                    role="alert"
                    className="mt-2 rounded-lg border border-amber-400/55 bg-amber-950/40 p-3 text-amber-100 space-y-2 text-xs"
                  >
                    <div className="flex items-start gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        The following item(s) must be removed or shipped within Bangladesh (BD):
                      </span>
                    </div>
                    <ul className="space-y-1.5 pl-6">
                      {checkoutEval.ineligibleItems.map((bad) => (
                        <li
                          key={bad.productId}
                          className="flex items-center justify-between gap-2 bg-[#04070c]/60 border border-amber-500/30 rounded px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{bad.name}</div>
                            <div className="text-[11px] text-amber-200">{bad.reason}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(bad.productId)}
                            className="shrink-0 px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-[#04131a] font-bold text-[11px] cursor-pointer"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* STRICTLY 3 MANDATORY CUSTOMER FIELDS */}
              <div className="space-y-3.5">
                <div>
                  <label htmlFor="cart-full-name" className="block text-slate-200 mb-1.5 text-xs font-semibold">
                    কাস্টমারের নাম *
                  </label>
                  <input
                    ref={fullNameRef}
                    id="cart-full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'cart-full-name-error' : undefined}
                    placeholder="আপনার পূর্ণ নাম লিখুন"
                    className={`w-full min-h-[46px] bg-[#04070c] border rounded-lg px-3.5 py-2.5 text-white placeholder:text-slate-400 text-sm outline-none transition-colors ${
                      fieldErrors.fullName
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-slate-600 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p
                      id="cart-full-name-error"
                      role="alert"
                      data-testid="cart-error-fullName"
                      className="mt-1.5 text-xs font-semibold text-red-300 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{fieldErrors.fullName}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cart-phone" className="block text-slate-200 mb-1.5 text-xs font-semibold">
                    মোবাইল নম্বর *
                  </label>
                  <input
                    ref={phoneRef}
                    id="cart-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'cart-phone-error' : undefined}
                    placeholder="01XXXXXXXXX"
                    className={`w-full min-h-[46px] bg-[#04070c] border rounded-lg px-3.5 py-2.5 text-white placeholder:text-slate-400 font-mono text-sm outline-none transition-colors ${
                      fieldErrors.phone
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-slate-600 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p
                      id="cart-phone-error"
                      role="alert"
                      data-testid="cart-error-phone"
                      className="mt-1.5 text-xs font-semibold text-red-300 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{fieldErrors.phone}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cart-full-address" className="block text-slate-200 mb-1.5 text-xs font-semibold">
                    সম্পূর্ণ ডেলিভারি ঠিকানা *
                  </label>
                  <textarea
                    ref={addressRef}
                    id="cart-full-address"
                    name="address"
                    rows={3}
                    autoComplete="street-address"
                    value={fullAddress}
                    onChange={(e) => {
                      setFullAddress(e.target.value);
                      if (fieldErrors.address) {
                        setFieldErrors((prev) => ({ ...prev, address: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={fieldErrors.address ? 'cart-full-address-error' : undefined}
                    placeholder="বাসা/ফ্ল্যাট, রোড, এলাকা, থানা ও জেলা লিখুন"
                    className={`w-full bg-[#04070c] border rounded-lg px-3.5 py-2.5 text-white placeholder:text-slate-400 text-sm outline-none transition-colors resize-y ${
                      fieldErrors.address
                        ? 'border-red-400 focus:border-red-400'
                        : 'border-slate-600 focus:border-cyan-400'
                    }`}
                  />
                  {fieldErrors.address && (
                    <p
                      id="cart-full-address-error"
                      role="alert"
                      data-testid="cart-error-address"
                      className="mt-1.5 text-xs font-semibold text-red-300 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{fieldErrors.address}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Service Plan Section: Optional for Purchases, Required 2-Option Chooser for Rental */}
              {items.length > 0 && (
                <div
                  data-testid={hasRental ? 'cart-rental-plan-chooser' : 'cart-optional-service-plan'}
                  className="rounded-lg border border-slate-700 bg-[#04070c] p-3.5 space-y-3"
                >
                  {hasRental ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-white">
                          মাসিক প্যাকেজ নির্বাচন করুন *
                        </div>
                        <span className="text-[11px] font-mono text-amber-300">
                          Required for Rental
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Starlink Standard 4X Rental-এর জন্য <strong className="text-white">Residential Lite</strong> অথবা <strong className="text-white">Residential</strong> প্যাকেজ বেছে নিন।
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {eligibleActivationPlans.map((plan) => {
                          const isSelected = activeSelectedPlan?.id === plan.id;
                          return (
                            <button
                              key={plan.id}
                              type="button"
                              data-testid={`cart-rental-plan-${plan.id}`}
                              aria-pressed={isSelected}
                              onClick={() => handlePlanChange(plan.id)}
                              className={`rounded-lg border p-3 text-left cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-cyan-400 bg-cyan-950/40 text-white'
                                  : 'border-slate-700 bg-[#0b0f17] text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              <div className="text-xs font-bold text-white">{plan.name}</div>
                              <div className="text-xs font-mono font-bold text-cyan-300 mt-1">
                                {formatBdt(plan.monthlyFeeBdt)}/month
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {planError && (
                        <p role="alert" className="text-xs font-semibold text-amber-300">
                          {planError}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="cart-starlink-plan"
                          className="text-xs font-bold text-white"
                        >
                          সার্ভিস প্যাকেজ (ঐচ্ছিক / Optional)
                        </label>
                        {activeSelectedPlan && (
                          <button
                            type="button"
                            data-testid="cart-remove-service-plan"
                            onClick={() => handlePlanChange('')}
                            className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                          >
                            বাদ দিন
                          </button>
                        )}
                      </div>
                      <select
                        id="cart-starlink-plan"
                        data-testid="cart-optional-plan-select"
                        value={activeSelectedPlan?.id || ''}
                        onChange={(e) => handlePlanChange(e.target.value)}
                        className="w-full min-h-[42px] bg-[#0b0f17] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white text-xs outline-none"
                      >
                        <option value="">শুধু কিট কিনুন (প্যাকেজ ছাড়া — ৳0)</option>
                        {eligibleActivationPlans.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name} — {formatBdt(plan.monthlyFeeBdt)}/month (আলাদা বিল)
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              )}

              {/* Totals Breakdown */}
              <div className="rounded-lg border border-slate-700 bg-[#04070c] p-4 space-y-2 font-mono tabular-nums text-xs">
                {checkoutEval.isBangladesh && checkoutEval.hasRental && checkoutEval.rentalBreakdown ? (
                  <>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Starlink Standard 4X Rental (এককালীন ফি)</span>
                      <span>
                        {formatPayAmount(checkoutEval.rentalBreakdown.activationFeeBdt, 'BDT')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>রেন্টাল শিপিং (বাংলাদেশ)</span>
                      <span className="text-white font-semibold">
                        {formatPayAmount(checkoutEval.rentalBreakdown.rentalShippingFeeBdt, 'BDT')}
                      </span>
                    </div>
                    <div
                      data-testid="cart-summary-service-plan-line"
                      className="flex justify-between gap-2 text-slate-300"
                    >
                      <span>
                        মাসিক প্যাকেজ {activeSelectedPlan ? `(${activeSelectedPlan.name})` : ''}
                      </span>
                      <span className="text-cyan-300 font-bold">
                        {activeSelectedPlan
                          ? `${formatBdt(selectedServicePlanChargeBdt)}/মাস (আলাদা)`
                          : 'নির্বাচন করুন'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>মোট পরিশোধযোগ্য (BDT)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'BDT')}</span>
                    </div>
                    <div className="rounded-md border border-cyan-500/40 bg-cyan-950/30 p-2.5 text-cyan-100 font-sans text-xs leading-relaxed">
                      {RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}
                    </div>
                  </>
                ) : !checkoutEval.isBangladesh && carrierAvailable ? (
                  <>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Hardware Kit Subtotal (USD)</span>
                      <span>{formatPayAmount(checkoutEval.subtotalAmount, 'USD')}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>International Shipping ({countryConfig.name})</span>
                      <span className="text-white">
                        {formatPayAmount(checkoutEval.shippingFeeAmount, 'USD')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>Total Payable (USD)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'USD')}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>হার্ডওয়্যার সাবটোটাল</span>
                      <span>{formatPayAmount(checkoutEval.subtotalAmount, 'BDT')}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>ডেলিভারি চার্জ ({countryConfig.name})</span>
                      <span
                        className={
                          checkoutEval.shippingFeeAmount === 0
                            ? 'text-emerald-300 font-bold'
                            : 'text-white'
                        }
                      >
                        {checkoutEval.shippingFeeAmount === 0
                          ? 'ফ্রি (৳0)'
                          : formatPayAmount(checkoutEval.shippingFeeAmount, 'BDT')}
                      </span>
                    </div>
                    {activeSelectedPlan && (
                      <div
                        data-testid="cart-summary-service-plan-line"
                        className="flex justify-between gap-2 text-slate-300"
                      >
                        <span>প্যাকেজ ({activeSelectedPlan.name})</span>
                        <span className="text-cyan-300">
                          {formatBdt(selectedServicePlanChargeBdt)}/মাস (আলাদা)
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>মোট মূল্য (BDT)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'BDT')}</span>
                    </div>
                    <div className="space-y-2 pt-2 border-t border-slate-800/80 font-sans">
                      <p className="text-[11px] text-slate-300">
                        পরবর্তী ধাপে DSLink Pay পেজে আপনার পছন্দের পেমেন্ট মাধ্যম নির্বাচন করতে পারবেন:
                      </p>
                      <BrandLogoStrip
                        brands={
                          countryCode === 'BD'
                            ? ['bkash', 'nagad', 'rocket', 'upay']
                            : ['visa', 'mastercard', 'amex', 'stripe']
                        }
                        genericMethods={
                          countryCode === 'BD'
                            ? [
                                ...(codAvailable ? [{ id: 'cod' as const, label: 'Cash on Delivery (COD)' }] : []),
                                { id: 'bangla-qr' as const, label: 'Bangla QR' },
                                { id: 'bank-transfer' as const, label: 'NPSB Bank' },
                              ]
                            : [{ id: 'card' as const, label: 'International Card' }]
                        }
                        size="xs"
                        surface="dark"
                        ariaLabel="Available DSLink Pay Methods"
                      />
                    </div>
                  </>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-400/50 bg-red-950/40 p-3 text-red-100 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    data-testid="cart-retry-action"
                    onClick={() => {
                      if (retryQuickAddProductId) {
                        const target = featuredProducts.find((fp) => fp.id === retryQuickAddProductId);
                        if (target) handleQuickAdd(target);
                      } else {
                        handleCheckoutSubmit();
                      }
                    }}
                    className="px-3 py-1 rounded bg-red-500/25 hover:bg-red-500/40 border border-red-400/50 text-xs font-bold text-white cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* SINGLE PAYMENT CTA: Continue Pay (opens DSLink Pay where COD & Online options live) */}
              <button
                type="submit"
                data-testid="checkout-submit-button"
                disabled={
                  submitting ||
                  items.length === 0 ||
                  bdRestrictionViolation ||
                  hasUnavailableItems
                }
                className="w-full min-h-[52px] py-3.5 px-5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span>
                  {submitting
                    ? 'DSLink Pay খুলছে...'
                    : !carrierAvailable
                    ? `Submit Delivery Inquiry (${countryConfig.name})`
                    : `Continue Pay (${formatPayAmount(
                        checkoutEval.payableNowAmount,
                        checkoutEval.currency
                      )})`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CartCheckoutPage;
