import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Landmark,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Truck,
  User,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { CompactShippingNotice } from '../components/CompactShippingNotice';
import { ProductImageFrame } from '../components/ProductImageFrame';
import { BrandLogoStrip } from '../components/BrandLogo';
import { DSLinkManualPaymentsPanel } from '../components/DSLinkManualPaymentsPanel';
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

  // 5-Step Option-Based Checkout State
  const [checkoutStep, setCheckoutStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [preferredPayMethod, setPreferredPayMethod] = useState<string>('bangla_qr');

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

  // Keep selected payment method valid whenever rental/country changes
  useEffect(() => {
    if (!checkoutEval.isBangladesh && carrierAvailable) {
      setPreferredPayMethod('stripe_card');
    } else if (hasRental && preferredPayMethod === 'cod') {
      setPreferredPayMethod('bangla_qr');
    } else if (checkoutEval.isBangladesh && preferredPayMethod === 'stripe_card') {
      setPreferredPayMethod('bangla_qr');
    }
  }, [checkoutEval.isBangladesh, carrierAvailable, hasRental, preferredPayMethod]);

  const paymentMethodOptions = useMemo(() => {
    if (!checkoutEval.isBangladesh && carrierAvailable) {
      return [
        { id: 'stripe_card', label: 'International Card', sub: 'Visa · Mastercard · Amex · Stripe', icon: CreditCard },
      ];
    }
    const list = [
      { id: 'bangla_qr', label: 'Bangla QR', sub: 'SCAN & PAY · Manual verify', icon: QrCode },
      { id: 'bkash_personal', label: 'bKash Personal', sub: 'SEND MONEY ONLY', icon: Smartphone },
      { id: 'nagad_personal', label: 'Nagad Personal', sub: 'SEND MONEY ONLY · 01862109990', icon: Smartphone },
      { id: 'rocket_personal', label: 'Rocket Personal', sub: 'SEND MONEY ONLY · 01326370218', icon: Smartphone },
      { id: 'bank_transfer', label: 'NPSB Bank Transfer', sub: 'Direct bank transfer', icon: Landmark },
    ];
    if (codAvailable && !hasRental) {
      list.push({ id: 'cod', label: 'Cash on Delivery', sub: 'Pay on delivery', icon: Truck });
    }
    return list;
  }, [checkoutEval.isBangladesh, carrierAvailable, codAvailable, hasRental]);

  const selectedPayLabel =
    paymentMethodOptions.find((m) => m.id === preferredPayMethod)?.label ||
    (checkoutEval.isBangladesh ? 'Bangla QR' : 'International Card');

  const handleAdvanceStep = (target: 1 | 2 | 3 | 4 | 5) => {
    setError(null);
    setPlanError(null);
    if (target > checkoutStep) {
      if (checkoutStep === 1) {
        if (items.length === 0) {
          setError('Cart is empty. Select a kit first.');
          return;
        }
        const v = validateCustomerOrderFields({
          fullName,
          phone,
          address: fullAddress.trim() || 'Pending address entry',
          countryCode,
        });
        const stepErrors: CustomerOrderFieldErrors = {
          ...(v.errors.fullName ? { fullName: v.errors.fullName } : {}),
          ...(v.errors.phone ? { phone: v.errors.phone } : {}),
        };
        if (stepErrors.fullName || stepErrors.phone) {
          setFieldErrors((prev) => ({ ...prev, ...stepErrors }));
          focusFirstInvalidOrderField(
            stepErrors.fullName ? 'fullName' : 'phone',
            { fullName: fullNameRef.current, phone: phoneRef.current, address: addressRef.current }
          );
          return;
        }
      }
      if (checkoutStep === 2) {
        const v = validateCustomerOrderFields({
          fullName: fullName.trim() || 'Customer',
          phone: phone.trim() || '01700000000',
          address: fullAddress,
          countryCode,
        });
        if (v.errors.address) {
          setFieldErrors((prev) => ({ ...prev, address: v.errors.address }));
          addressRef.current?.focus();
          return;
        }
        const missingRentalPlan =
          hasRental &&
          (!activeSelectedPlan ||
            (activeSelectedPlan.id !== 'residential-lite' && activeSelectedPlan.id !== 'residential'));
        if (missingRentalPlan) {
          setPlanError('Select a monthly plan.');
          return;
        }
      }
    }
    setCheckoutStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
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
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader
        sectionLabel="Cart & Global Checkout"
        onNavigate={onNavigate}
        onBackToMainSite={onBackToMainSite}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[780px] mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-12 space-y-4 sm:space-y-5 min-w-0"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
            Checkout{itemCount > 0 ? ` (${itemCount})` : ''}
          </h1>
          <a
            href="/kits"
            className="inline-flex items-center min-h-[36px] text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
          >
            Shop Kits →
          </a>
        </div>

        {/* 5-Step Segmented Step Indicator */}
        {items.length > 0 && !inquirySubmittedId && (
          <nav aria-label="Checkout steps" className="w-full overflow-x-auto no-scrollbar">
            <ol className="grid grid-cols-5 gap-1.5 min-w-[300px]">
              {([
                { num: 1 as const, label: 'Customer', icon: User },
                { num: 2 as const, label: 'Address', icon: MapPin },
                { num: 3 as const, label: 'Payment', icon: CreditCard },
                { num: 4 as const, label: 'Review', icon: ShieldCheck },
                { num: 5 as const, label: 'Confirm', icon: Check },
              ]).map((s) => {
                const isActive = checkoutStep === s.num;
                const isDone = checkoutStep > s.num;
                return (
                  <li key={s.num}>
                    <button
                      type="button"
                      onClick={() => handleAdvanceStep(s.num)}
                      className={`w-full min-h-[44px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-cyan-400 text-[#04131a]'
                          : isDone
                          ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-[#0b0f17] text-slate-400 hover:text-slate-200'
                      }`}
                      aria-current={isActive ? 'step' : undefined}
                    >
                      <span className="text-[11px] font-mono font-bold leading-none">
                        {isDone ? '✓' : s.num}
                      </span>
                      <span className="truncate max-w-full leading-tight">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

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
            <p className="text-sm text-slate-300">
              Because standard DHL Express / FedEx checkout is unavailable for {countryConfig.name}, our international logistics team received your Delivery Inquiry and will respond with carrier &amp; compliance options.
            </p>
            <button
              type="button"
              onClick={() => setInquirySubmittedId(null)}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] text-xs font-bold cursor-pointer transition-colors"
            >
              Return to Cart
            </button>
          </section>
        ) : (
          <form noValidate onSubmit={handleCheckoutSubmit} className="space-y-4 min-w-0">
            {/* Retired / Unavailable Saved Cart Items Alert */}
            {hasUnavailableItems && (
              <div
                role="alert"
                data-testid="cart-unavailable-items-alert"
                className="rounded-xl border border-amber-400/50 bg-amber-950/30 p-3.5 text-amber-100 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2 font-bold text-white">
                  <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Remove unavailable items to continue</span>
                </div>
                <ul className="space-y-1.5">
                  {unavailableItems.map((uItem) => (
                    <li
                      key={uItem.productId}
                      className="flex items-center justify-between gap-2 bg-[#04070c]/80 rounded-lg px-3 py-2"
                    >
                      <span className="font-semibold text-white truncate">{uItem.name}</span>
                      <button
                        type="button"
                        data-testid={`remove-unavailable-${uItem.productId}`}
                        onClick={() => removeItem(uItem.productId)}
                        className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-amber-400 text-[#04131a] font-bold text-[11px] cursor-pointer"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Updated Catalog Price Notice */}
            {priceUpdatedItems.length > 0 && (
              <div
                role="status"
                data-testid="cart-price-updated-notice"
                className="rounded-xl border border-cyan-400/40 bg-cyan-950/20 px-3.5 py-2.5 text-xs text-cyan-200"
              >
                Price updated:{' '}
                {priceUpdatedItems.map((pItem) => (
                  <span key={pItem.productId} className="font-mono font-bold text-white mr-2">
                    {pItem.name} → {formatBdt(pItem.unitPriceBdt)}
                  </span>
                ))}
              </div>
            )}

            {/* Empty Cart State — Visual Quick Add Cards */}
            {items.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-white">
                  <ShoppingBag className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-bold">Select a Kit</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {featuredProducts.map((p) => {
                    const isRentalOption = p.category === 'rental' || p.id === 'starlink-rental-kit';
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-slate-800 bg-[#04070c] p-3 flex items-center gap-3"
                      >
                        <div className="w-14 h-14 shrink-0">
                          <ProductImageFrame
                            productId={p.id}
                            sku={p.sku}
                            productName={p.name}
                            alt={p.imageAlt || p.name}
                            aspectClass="w-14 h-14 aspect-square"
                            paddingClass="p-1"
                            className="rounded-lg"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">{p.name}</div>
                          <div className="text-xs font-mono font-bold text-cyan-300 tabular-nums mt-0.5">
                            {formatPrice(p.price)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(p)}
                          className="shrink-0 min-h-[40px] px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
                        >
                          {isRentalOption ? 'Rent' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* STEP 1: CUSTOMER DETAILS + COMPACT ITEMS */}
                {checkoutStep === 1 && (
                  <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <User className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                        <span>Step 1 · Customer Details</span>
                      </h2>
                      <span className="text-xs font-mono text-cyan-300 tabular-nums">
                        {formatPayAmount(checkoutEval.payableNowAmount, checkoutEval.currency)}
                      </span>
                    </div>

                    {/* Compact Cart Items */}
                    <div className="divide-y divide-slate-800/80 border-y border-slate-800/80">
                      {items.map((item) => (
                        <div
                          key={`${item.productId}-${item.roamingPackageId || ''}`}
                          className="py-3 flex items-center gap-3"
                        >
                          <div className="w-12 h-12 shrink-0">
                            <ProductImageFrame
                              productId={item.productId}
                              productName={item.name}
                              alt={item.imageAlt || item.name}
                              aspectClass="w-12 h-12 aspect-square"
                              paddingClass="p-0.5"
                              className="rounded-lg"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-semibold text-white truncate">
                              {item.name}
                            </div>
                            <div className="text-xs font-mono text-cyan-300 tabular-nums">
                              {formatPrice(item.lineTotalBdt)}
                            </div>
                          </div>
                          {!item.isUnavailable && (
                            <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#04070c] shrink-0">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${item.name}`}
                                onClick={() => setQuantity(item.productId, item.quantity - 1)}
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="px-2 text-xs font-mono text-white tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${item.name}`}
                                onClick={() => setQuantity(item.productId, item.quantity + 1)}
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => removeItem(item.productId)}
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label htmlFor="cart-full-name" className="block text-xs font-semibold text-slate-200 mb-1.5">
                          Full Name *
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
                            if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                          }}
                          aria-invalid={Boolean(fieldErrors.fullName)}
                          placeholder="Your full name"
                          className={`w-full min-h-[48px] bg-[#04070c] border rounded-xl px-3.5 text-white placeholder:text-slate-500 text-sm outline-none ${
                            fieldErrors.fullName ? 'border-red-400' : 'border-slate-700 focus:border-cyan-400'
                          }`}
                        />
                        {fieldErrors.fullName && (
                          <p role="alert" data-testid="cart-error-fullName" className="mt-1 text-xs text-red-300">
                            {fieldErrors.fullName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cart-phone" className="block text-xs font-semibold text-slate-200 mb-1.5">
                          Mobile Number *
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
                            if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                          }}
                          aria-invalid={Boolean(fieldErrors.phone)}
                          placeholder="01XXXXXXXXX"
                          className={`w-full min-h-[48px] bg-[#04070c] border rounded-xl px-3.5 text-white placeholder:text-slate-500 font-mono text-sm outline-none ${
                            fieldErrors.phone ? 'border-red-400' : 'border-slate-700 focus:border-cyan-400'
                          }`}
                        />
                        {fieldErrors.phone && (
                          <p role="alert" data-testid="cart-error-phone" className="mt-1 text-xs text-red-300">
                            {fieldErrors.phone}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdvanceStep(2)}
                      disabled={hasUnavailableItems}
                      className="w-full min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-[#04131a] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Continue to Address</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </section>
                )}

                {/* STEP 2: DELIVERY ADDRESS & SERVICE PLAN */}
                {checkoutStep === 2 && (
                  <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                      <span>Step 2 · Delivery Address</span>
                    </h2>

                    <div>
                      <label htmlFor="cart-shipping-country" className="block text-xs font-semibold text-slate-200 mb-1.5">
                        Country
                      </label>
                      <select
                        id="cart-shipping-country"
                        data-testid="checkout-country-select"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full min-h-[48px] bg-[#04070c] border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 text-white text-sm outline-none"
                      >
                        {SHIPPING_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} (
                            {c.code === 'BD'
                              ? hasRental
                                ? `BDT · ${formatBdt(serverRules.bangladeshRentalShippingBdt || DEFAULT_RENTAL_SHIPPING_FEE_BDT)} Shipping`
                                : 'BDT · FREE Shipping'
                              : c.carrierAvailable
                              ? 'USD · DHL/FedEx'
                              : 'Inquiry'}
                            )
                          </option>
                        ))}
                      </select>
                      <CompactShippingNotice countryCode={countryCode} isRental={hasRental} />
                    </div>

                    {checkoutEval.ineligibleItems.length > 0 && (
                      <div role="alert" className="rounded-xl border border-amber-400/50 bg-amber-950/30 p-3 text-xs text-amber-100 space-y-2">
                        <div className="font-bold text-white">BD Only item in cart — switch to Bangladesh or remove:</div>
                        {checkoutEval.ineligibleItems.map((bad) => (
                          <div key={bad.productId} className="flex items-center justify-between gap-2">
                            <span className="truncate">{bad.name}</span>
                            <button
                              type="button"
                              onClick={() => removeItem(bad.productId)}
                              className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#04131a] font-bold text-[11px] cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div>
                      <label htmlFor="cart-full-address" className="block text-xs font-semibold text-slate-200 mb-1.5">
                        Full Delivery Address *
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
                          if (fieldErrors.address) setFieldErrors((prev) => ({ ...prev, address: undefined }));
                        }}
                        aria-invalid={Boolean(fieldErrors.address)}
                        placeholder="House / Road / Area / Thana / District"
                        className={`w-full bg-[#04070c] border rounded-xl px-3.5 py-3 text-white placeholder:text-slate-500 text-sm outline-none resize-y ${
                          fieldErrors.address ? 'border-red-400' : 'border-slate-700 focus:border-cyan-400'
                        }`}
                      />
                      {fieldErrors.address && (
                        <p role="alert" data-testid="cart-error-address" className="mt-1 text-xs text-red-300">
                          {fieldErrors.address}
                        </p>
                      )}
                    </div>

                    {/* Service Plan Selector */}
                    <div
                      data-testid={hasRental ? 'cart-rental-plan-chooser' : 'cart-optional-service-plan'}
                      className="pt-3 border-t border-slate-800 space-y-2.5"
                    >
                      {hasRental ? (
                        <>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-white">Monthly Plan *</span>
                            <span className="text-amber-300 font-semibold">Required</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {eligibleActivationPlans.map((plan) => {
                              const isSelected = activeSelectedPlan?.id === plan.id;
                              return (
                                <button
                                  key={plan.id}
                                  type="button"
                                  data-testid={`cart-rental-plan-${plan.id}`}
                                  aria-pressed={isSelected}
                                  onClick={() => handlePlanChange(plan.id)}
                                  className={`min-h-[64px] rounded-xl border px-4 py-3 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                      : 'border-slate-700 bg-[#04070c] text-slate-300 hover:border-slate-500'
                                  }`}
                                >
                                  <span className="text-xs sm:text-sm font-bold">{plan.name}</span>
                                  <span className="text-xs font-mono font-bold text-cyan-300 tabular-nums">
                                    {formatBdt(plan.monthlyFeeBdt)}/mo
                                  </span>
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
                        <div>
                          <label htmlFor="cart-starlink-plan" className="block text-xs font-semibold text-slate-200 mb-1.5">
                            Monthly Plan (Optional)
                          </label>
                          <select
                            id="cart-starlink-plan"
                            data-testid="cart-optional-plan-select"
                            value={activeSelectedPlan?.id || ''}
                            onChange={(e) => handlePlanChange(e.target.value)}
                            className="w-full min-h-[48px] bg-[#04070c] border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 text-white text-xs sm:text-sm outline-none"
                          >
                            <option value="">Kit Only — No plan (৳0)</option>
                            {eligibleActivationPlans.map((plan) => (
                              <option key={plan.id} value={plan.id}>
                                {plan.name} — {formatBdt(plan.monthlyFeeBdt)}/mo
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(1)}
                        className="min-h-[48px] px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(3)}
                        disabled={bdRestrictionViolation}
                        className="flex-1 min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-[#04131a] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>Continue to Payment</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 3: VISUAL PAYMENT METHOD SELECTOR */}
                {checkoutStep === 3 && (
                  <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                        <span>Step 3 · Payment Method</span>
                      </h2>
                      {hasRental && (
                        <span className="text-[11px] font-semibold text-amber-300">
                          Advance Only · No COD
                        </span>
                      )}
                    </div>

                    <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {paymentMethodOptions.map((m) => {
                        const Icon = m.icon;
                        const selected = preferredPayMethod === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setPreferredPayMethod(m.id)}
                            className={`min-h-[68px] rounded-xl border p-3.5 text-left flex items-center gap-3 cursor-pointer transition-colors ${
                              selected
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-700 bg-[#04070c] text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                selected ? 'bg-cyan-400 text-[#04131a]' : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              <Icon className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs sm:text-sm font-bold text-white truncate">{m.label}</div>
                              <div className="text-[11px] text-slate-400 truncate">{m.sub}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>

                    <BrandLogoStrip
                      brands={
                        countryCode === 'BD'
                          ? ['bkash', 'nagad', 'rocket', 'upay']
                          : ['visa', 'mastercard', 'amex', 'stripe']
                      }
                      size="xs"
                      surface="dark"
                      ariaLabel="Supported payment brands"
                    />

                    {checkoutEval.isBangladesh &&
                      ['bangla_qr', 'bkash_personal', 'nagad_personal', 'rocket_personal'].includes(preferredPayMethod) && (
                        <DSLinkManualPaymentsPanel
                          amountBdt={checkoutEval.payableNowAmount}
                          customerName={fullName}
                          customerPhone={phone}
                          initialMethodId={preferredPayMethod}
                          theme="dark"
                          compact
                        />
                      )}

                    <div className="flex items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(2)}
                        className="min-h-[48px] px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(4)}
                        className="flex-1 min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>Review Order</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 4: ORDER REVIEW */}
                {checkoutStep === 4 && (
                  <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                      <span>Step 4 · Order Review</span>
                    </h2>

                    <div className="divide-y divide-slate-800/80 text-xs sm:text-sm">
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400">Customer</div>
                          <div className="font-semibold text-white truncate">{fullName} · {phone}</div>
                        </div>
                        <button type="button" onClick={() => setCheckoutStep(1)} className="text-xs text-cyan-300 font-semibold cursor-pointer shrink-0">
                          Edit
                        </button>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400">Address · {countryConfig.name}</div>
                          <div className="font-semibold text-white truncate">{fullAddress}</div>
                        </div>
                        <button type="button" onClick={() => setCheckoutStep(2)} className="text-xs text-cyan-300 font-semibold cursor-pointer shrink-0">
                          Edit
                        </button>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400">Payment Method</div>
                          <div className="font-semibold text-white truncate">{selectedPayLabel} (via DSLink Pay)</div>
                        </div>
                        <button type="button" onClick={() => setCheckoutStep(3)} className="text-xs text-cyan-300 font-semibold cursor-pointer shrink-0">
                          Edit
                        </button>
                      </div>
                    </div>

                    {/* Compact Separated Price Breakdown */}
                    <div className="border-t border-slate-800 pt-3.5 space-y-2 font-mono tabular-nums text-xs">
                      {checkoutEval.isBangladesh && checkoutEval.hasRental && checkoutEval.rentalBreakdown ? (
                        <>
                          <div className="flex justify-between gap-2 text-slate-300">
                            <span>Activation Charge</span>
                            <span className="text-white">{formatPayAmount(checkoutEval.rentalBreakdown.activationFeeBdt, 'BDT')}</span>
                          </div>
                          <div className="flex justify-between gap-2 text-slate-300">
                            <span>Shipping Fee</span>
                            <span className="text-white">{formatPayAmount(checkoutEval.rentalBreakdown.rentalShippingFeeBdt, 'BDT')}</span>
                          </div>
                          <div data-testid="cart-summary-service-plan-line" className="flex justify-between gap-2 text-slate-300">
                            <span>Monthly Plan ({activeSelectedPlan?.name || '—'})</span>
                            <span className="text-cyan-300">{activeSelectedPlan ? `${formatBdt(selectedServicePlanChargeBdt)}/mo` : '—'}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between gap-2 text-slate-300">
                            <span>Hardware Subtotal</span>
                            <span className="text-white">{formatPayAmount(checkoutEval.subtotalAmount, checkoutEval.currency)}</span>
                          </div>
                          <div className="flex justify-between gap-2 text-slate-300">
                            <span>Shipping ({countryConfig.name})</span>
                            <span className={checkoutEval.shippingFeeAmount === 0 ? 'text-emerald-300 font-bold' : 'text-white'}>
                              {checkoutEval.shippingFeeAmount === 0
                                ? 'FREE'
                                : formatPayAmount(checkoutEval.shippingFeeAmount, checkoutEval.currency)}
                            </span>
                          </div>
                          {activeSelectedPlan && (
                            <div data-testid="cart-summary-service-plan-line" className="flex justify-between gap-2 text-slate-300">
                              <span>Plan ({activeSelectedPlan.name})</span>
                              <span className="text-cyan-300">{formatBdt(selectedServicePlanChargeBdt)}/mo</span>
                            </div>
                          )}
                        </>
                      )}
                      <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                        <span>Total Payable Now</span>
                        <span className="text-cyan-300">{formatPayAmount(checkoutEval.payableNowAmount, checkoutEval.currency)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(3)}
                        className="min-h-[48px] px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(5)}
                        className="flex-1 min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <span>Continue to Confirm</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 5: CONFIRM ORDER */}
                {checkoutStep === 5 && (
                  <section className="rounded-2xl border border-cyan-400/40 bg-[#0b0f17] p-5 sm:p-7 space-y-5 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-400/15 text-cyan-300 flex items-center justify-center mx-auto">
                      <Check className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-lg font-bold text-white">Step 5 · Confirm Order</h2>
                      <p className="text-xs text-slate-400">
                        {itemCount} item{itemCount > 1 ? 's' : ''} · {selectedPayLabel} · {countryConfig.name}
                      </p>
                    </div>

                    <div className="text-3xl font-mono font-extrabold text-cyan-300 tabular-nums">
                      {formatPayAmount(checkoutEval.payableNowAmount, checkoutEval.currency)}
                    </div>

                    {hasRental && (
                      <div className="rounded-xl bg-cyan-950/30 border border-cyan-500/30 px-3.5 py-2.5 text-xs text-cyan-100">
                        {RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}
                      </div>
                    )}

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-400/50 bg-red-950/40 p-3 text-red-100 text-xs flex items-center justify-between gap-2 text-left"
                      >
                        <span>{error}</span>
                        <button
                          type="button"
                          data-testid="cart-retry-action"
                          onClick={() => handleCheckoutSubmit()}
                          className="px-2.5 py-1 rounded bg-red-500/30 text-white font-bold cursor-pointer shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleAdvanceStep(4)}
                        className="min-h-[52px] px-4 rounded-xl border border-slate-700 text-slate-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Back</span>
                      </button>
                      <button
                        type="submit"
                        data-testid="checkout-submit-button"
                        disabled={
                          submitting ||
                          items.length === 0 ||
                          bdRestrictionViolation ||
                          hasUnavailableItems
                        }
                        className="flex-1 min-h-[52px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <span>
                          {submitting
                            ? 'Opening DSLink Pay...'
                            : !carrierAvailable
                            ? `Submit Inquiry (${countryConfig.name})`
                            : 'Confirm & Open DSLink Pay'}
                        </span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
          </form>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CartCheckoutPage;
