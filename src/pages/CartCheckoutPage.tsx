import React, { useEffect, useState, useMemo } from 'react';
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

  // Guest vs Signed-In Checkout Mode
  const [checkoutAccountMode, setCheckoutAccountMode] = useState<'guest' | 'signed-in'>('guest');
  const [email, setEmail] = useState('');

  // Complete 10-Field Shipping Address
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+880 ');
  const [houseFlat, setHouseFlat] = useState('');
  const [roadStreet, setRoadStreet] = useState('');
  const [area, setArea] = useState('');
  const [cityDistrict, setCityDistrict] = useState('Dhaka');
  const [stateDivision, setStateDivision] = useState('Dhaka Division');
  const [postalCode, setPostalCode] = useState('1212');
  const [landmarkNote, setLandmarkNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inquirySubmittedId, setInquirySubmittedId] = useState<string | null>(null);
  const [paymentPlanMode, setPaymentPlanMode] = useState<'full' | 'advance_30'>('full');

  // Purchase kits: service plan is OPTIONAL ("Add a service plan (optional)"), empty by default ('')
  // Rental kits: monthly plan choice is REQUIRED ("Choose your monthly plan" -> Residential Lite or Residential), initially unselected ('')
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [starlinkSetupEmail, setStarlinkSetupEmail] = useState('');
  const [differentServiceAddress, setDifferentServiceAddress] = useState(false);
  const [serviceAddressText, setServiceAddressText] = useState('');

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

  // Configurable Full vs. 30% Advance eligibility (non-rental Bangladesh purchase kits)
  const [selectedCheckoutPayment, setSelectedCheckoutPayment] = useState<'dslink_pay' | 'cod'>('dslink_pay');
  const advance30Eligible = Boolean(
    checkoutEval.isBangladesh && !hasRental && checkoutEval.payableNowAmount >= 100
  );
  const effectiveCheckoutMethod: 'dslink_pay' | 'cod' =
    codAvailable && !hasRental && checkoutEval.codAdvanceRequiredAmount === 0
      ? selectedCheckoutPayment
      : 'dslink_pay';
  const activePaymentPlanMode: 'full' | 'advance_30' = advance30Eligible ? paymentPlanMode : 'full';
  const advance30Amount = advance30Eligible
    ? Math.round(checkoutEval.payableNowAmount * 0.3)
    : checkoutEval.payableNowAmount;
  const remainingAfterAdvance30 = advance30Eligible
    ? Math.max(0, checkoutEval.payableNowAmount - advance30Amount)
    : 0;
  const effectivePayNowAmount =
    activePaymentPlanMode === 'advance_30' ? advance30Amount : checkoutEval.payableNowAmount;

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

  const combinedStreetAddress = useMemo(() => {
    const parts = [
      houseFlat.trim(),
      roadStreet.trim(),
      area.trim(),
      cityDistrict.trim(),
      stateDivision.trim(),
      postalCode.trim(),
      countryCode,
      landmarkNote.trim() ? `Landmark: ${landmarkNote.trim()}` : '',
    ].filter(Boolean);
    return parts.join(', ');
  }, [houseFlat, roadStreet, area, cityDistrict, stateDivision, postalCode, countryCode, landmarkNote]);

  // Deterministic idempotency key per cart+address snapshot so double-click or refresh reuses the same active DSLink Pay request
  const getOrCreateCheckoutIdempotencyKey = (): string => {
    const fingerprint = [
      countryCode,
      items.map((i) => `${i.productId}:${i.quantity}:${selectedPlanId || 'none'}`).sort().join(','),
      phone.replace(/[^0-9]/g, ''),
      houseFlat.trim().toLowerCase(),
      postalCode.trim().toLowerCase(),
    ].join('|');
    const storageKey = `dslink_checkout_idem_${fingerprint}`;
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing && existing.length >= 12) return existing;
      const fresh = `CHK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.sessionStorage.setItem(storageKey, fresh);
      return fresh;
    } catch {
      return `CHK-${fingerprint.slice(0, 64)}`;
    }
  };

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
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data?.success === false) {
          setError('এই অপশনটি বর্তমানে উপলভ্য নেই। (This option is currently unavailable.)');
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
        return;
      }
      addItem({
        productId: p.id,
        name: p.name,
        category: p.category,
        image: p.image,
        quantity: 1,
        addedUnitPriceBdt: p.price,
      });
    } catch {
      addItem({
        productId: p.id,
        name: p.name,
        category: p.category,
        image: p.image,
        quantity: 1,
        addedUnitPriceBdt: p.price,
      });
    }
  };

  const handleCheckoutSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting) return;
    setError(null);
    setRetryQuickAddProductId(null);

    if (items.length === 0) {
      setError('আপনার কার্ট খালি। আগে একটি Starlink কিট যোগ করুন। (Your cart is empty.)');
      return;
    }
    if (hasUnavailableItems) {
      const retiredNames = unavailableItems.map((i) => i.name).join(', ');
      setError(
        `Your cart contains an unavailable or retired item (${retiredNames}). Please remove it before continuing to checkout.`
      );
      return;
    }
    if (checkoutEval.ineligibleItems.length > 0) {
      setError(
        'Your cart includes a Bangladesh Only or Standard 4X Rental item, which can only be delivered within Bangladesh. Switch Destination Country to Bangladesh (BD) or remove the item.'
      );
      return;
    }
    if (hasRental && (!activeSelectedPlan || (activeSelectedPlan.id !== 'residential-lite' && activeSelectedPlan.id !== 'residential'))) {
      setError(
        'অনুগ্রহ করে আপনার মাসিক প্ল্যান বেছে নিন (Residential Lite অথবা Residential)। Please choose your monthly plan (Residential Lite or Residential) before placing a Starlink Standard 4X Rental order.'
      );
      return;
    }
    if (
      !fullName.trim() ||
      !phone.trim() ||
      phone.replace(/[^0-9]/g, '').length < 7 ||
      !houseFlat.trim() ||
      !roadStreet.trim() ||
      !area.trim() ||
      !cityDistrict.trim() ||
      !stateDivision.trim() ||
      !postalCode.trim()
    ) {
      setError(
        'অনুগ্রহ করে ডেলিভারির সকল প্রয়োজনীয় তথ্য পূরণ করুন (নাম, সঠিক ফোন নম্বর, বাসা/ফ্ল্যাট, রোড, এলাকা, জেলা/শহর, বিভাগ ও পোস্টাল কোড)।'
      );
      return;
    }

    if (hasRental && differentServiceAddress && serviceAddressText.trim().length < 6) {
      setError('Please enter your fixed Service Address or uncheck the separate service address option.');
      return;
    }

    setSubmitting(true);
    try {
      const shippingAddress10 = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        houseFlat: houseFlat.trim(),
        roadStreet: roadStreet.trim(),
        area: area.trim(),
        cityDistrict: cityDistrict.trim(),
        stateDivision: stateDivision.trim(),
        postalCode: postalCode.trim(),
        countryCode,
        landmarkNote: landmarkNote.trim() || undefined,
      };

      // Unserved carrier destination -> automatically route to Delivery Inquiry
      if (!carrierAvailable) {
        const res = await fetch('/api/shipping/inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: fullName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            countryCode,
            city: cityDistrict.trim(),
            productId: items[0].productId,
            notes: `Cart items: ${items.map((i) => `${i.name} x${i.quantity}`).join(', ')} | Address: ${combinedStreetAddress}`,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) throw new Error(data?.error || 'Inquiry submission failed.');
        setInquirySubmittedId(data.inquiryId);
        return;
      }

      const checkoutIdempotencyKey = getOrCreateCheckoutIdempotencyKey();

      const res = await fetch('/api/promos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || starlinkSetupEmail.trim(),
          district: cityDistrict.trim() || 'Dhaka',
          address: combinedStreetAddress,
          shippingAddress: shippingAddress10,
          countryCode,
          currency,
          checkoutMode: checkoutAccountMode,
          paymentMethod: effectiveCheckoutMethod,
          paymentPlanMode: effectiveCheckoutMethod === 'cod' ? 'full' : activePaymentPlanMode,
          requireDeliveryAddress: true,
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
        throw new Error(data?.error || 'Order validation failed. Please check your delivery details.');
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

      // Register Option A (Kit + Optional Plan), Option B (Kit Only), or BD Rental with the Activation Queue & email workflow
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
            starlinkSetupEmail:
              activeSelectedPlan && (starlinkSetupEmail || email).trim()
                ? (starlinkSetupEmail || email).trim()
                : undefined,
            serviceAddress:
              activeSelectedPlan
                ? differentServiceAddress
                  ? serviceAddressText.trim()
                  : combinedStreetAddress
                : undefined,
            customerName: fullName.trim(),
            customerEmail: email.trim() || starlinkSetupEmail.trim(),
            customerPhone: phone.trim(),
            deliveryAddress: combinedStreetAddress,
            paymentMethod: effectiveCheckoutMethod === 'cod' ? 'Cash on Delivery (COD) + DSLink Pay' : 'DSLink Pay',
            totalAmount: checkoutEval.payableNowAmount,
            shippingAmount: checkoutEval.shippingFeeAmount,
          }),
        });
      } catch {
        // Non-blocking: never prevent redirecting the customer to DSLink Pay
      }

      clear();
      const basePayPath = String(data.paymentRequest.payPath);
      const targetPayPath =
        effectiveCheckoutMethod === 'cod'
          ? `${basePayPath}${basePayPath.includes('?') ? '&' : '?'}cod=confirmed`
          : basePayPath;
      if (onNavigate) {
        onNavigate(targetPayPath);
      } else {
        window.location.assign(targetPayPath);
      }
    } catch (err: any) {
      setError(err?.message || 'চেকআউট সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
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
        className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-5">
          <div className="min-w-0">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">
              CART → DELIVERY ADDRESS → DSLINK PAY → PAYMENT STATUS
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1 break-words">
              কার্ট ও ডেলিভারি ঠিকানা — Cart &amp; Delivery Checkout ({itemCount})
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

            {/* Right Column: Delivery Address & Continue to Payment */}
            <form
              onSubmit={handleCheckoutSubmit}
              className="lg:col-span-5 rounded-xl border border-slate-700 bg-[#0b0f17] p-5 sm:p-6 space-y-4 text-xs sm:text-sm lg:sticky lg:top-20 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h2 className="text-base font-bold text-white">
                  ডেলিভারি ঠিকানা (Delivery Address)
                </h2>
                <div className="inline-flex rounded-lg border border-slate-700 bg-[#04070c] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCheckoutAccountMode('guest')}
                    className={`min-h-[36px] px-3 py-1 rounded-md font-bold cursor-pointer ${
                      checkoutAccountMode === 'guest'
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Guest
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutAccountMode('signed-in')}
                    className={`min-h-[36px] px-3 py-1 rounded-md font-bold cursor-pointer ${
                      checkoutAccountMode === 'signed-in'
                        ? 'bg-cyan-400 text-[#04131a]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Signed-In
                  </button>
                </div>
              </div>

              {/* 1. Destination Country */}
              <div>
                <label htmlFor="cart-shipping-country" className="block text-slate-200 font-semibold mb-1.5">
                  Destination Country *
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
                        ? 'USD · International Card'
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

              {/* Complete 10-Field Shipping Address Grid */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cart-full-name" className="block text-slate-200 mb-1 text-xs font-medium">Full Name *</label>
                    <input
                      id="cart-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name *"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-phone" className="block text-slate-200 mb-1 text-xs font-medium">Phone with Country Code *</label>
                    <input
                      id="cart-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+880 1700-000000"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 font-mono text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cart-email" className="block text-slate-200 mb-1 text-xs font-medium">Email Address (Optional for Guest)</label>
                  <input
                    id="cart-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cart-house" className="block text-slate-200 mb-1 text-xs font-medium">House / Flat / Suite *</label>
                    <input
                      id="cart-house"
                      type="text"
                      required
                      value={houseFlat}
                      onChange={(e) => setHouseFlat(e.target.value)}
                      placeholder="House 12, Flat 4B"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-road" className="block text-slate-200 mb-1 text-xs font-medium">Road / Street *</label>
                    <input
                      id="cart-road"
                      type="text"
                      required
                      value={roadStreet}
                      onChange={(e) => setRoadStreet(e.target.value)}
                      placeholder="Road 7, Sector 4"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cart-area" className="block text-slate-200 mb-1 text-xs font-medium">Area / Thana *</label>
                    <input
                      id="cart-area"
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Uttara / Gulshan"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-city" className="block text-slate-200 mb-1 text-xs font-medium">City / District *</label>
                    <input
                      id="cart-city"
                      type="text"
                      required
                      value={cityDistrict}
                      onChange={(e) => setCityDistrict(e.target.value)}
                      placeholder="Dhaka"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cart-state" className="block text-slate-200 mb-1 text-xs font-medium">State / Division *</label>
                    <input
                      id="cart-state"
                      type="text"
                      required
                      value={stateDivision}
                      onChange={(e) => setStateDivision(e.target.value)}
                      placeholder="Dhaka Division"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-postal" className="block text-slate-200 mb-1 text-xs font-medium">Postal / ZIP Code *</label>
                    <input
                      id="cart-postal"
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="1230"
                      className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 font-mono text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cart-landmark" className="block text-slate-200 mb-1 text-xs font-medium">Landmark / Delivery Note (Optional)</label>
                  <input
                    id="cart-landmark"
                    type="text"
                    value={landmarkNote}
                    onChange={(e) => setLandmarkNote(e.target.value)}
                    placeholder="Near Metro Station / Call before arrival"
                    className="w-full min-h-[44px] bg-[#04070c] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-sm outline-none"
                  />
                </div>
              </div>

              {/* Service Plan Section: Optional for Purchases ("Add a service plan (optional)"), Required 2-Option Chooser for Rental ("Choose your monthly plan") */}
              {items.length > 0 && (
                <div
                  data-testid={hasRental ? 'cart-rental-plan-chooser' : 'cart-optional-service-plan'}
                  className="rounded-lg border border-slate-700 bg-[#04070c] p-3.5 space-y-3"
                >
                  {hasRental ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-white">
                          Choose your monthly plan *
                        </div>
                        <span className="text-[11px] font-mono text-amber-300">
                          Required for Rental
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Starlink Standard 4X Rental is available in Bangladesh only. Select either{' '}
                        <strong className="text-white">Residential Lite</strong> or{' '}
                        <strong className="text-white">Residential</strong> before placing your order.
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
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="cart-starlink-plan"
                          className="text-xs font-bold text-white"
                        >
                          Add a service plan (optional)
                        </label>
                        {activeSelectedPlan && (
                          <button
                            type="button"
                            data-testid="cart-remove-service-plan"
                            onClick={() => handlePlanChange('')}
                            className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                          >
                            Remove plan
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {hasStandard4xGlobalInCart
                          ? 'Compatible plan for Standard 4X Global: Roam Unlimited. Leave empty to purchase the hardware kit by itself with ৳0 service-plan charge.'
                          : 'Leave empty to purchase the hardware kit by itself with ৳0 service-plan charge.'}
                      </p>
                      <select
                        id="cart-starlink-plan"
                        data-testid="cart-optional-plan-select"
                        value={activeSelectedPlan?.id || ''}
                        onChange={(e) => handlePlanChange(e.target.value)}
                        className="w-full min-h-[42px] bg-[#0b0f17] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white text-xs outline-none"
                      >
                        <option value="">No service plan — hardware kit only (৳0)</option>
                        {eligibleActivationPlans.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name} — {formatBdt(plan.monthlyFeeBdt)}/month (billed separately)
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  {activeSelectedPlan && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-800">
                      <div>
                        <label htmlFor="cart-starlink-email" className="block text-slate-200 mb-1 text-xs font-medium">
                          Customer-Owned Starlink Setup Email (Optional)
                        </label>
                        <input
                          id="cart-starlink-email"
                          type="email"
                          value={starlinkSetupEmail}
                          onChange={(e) => setStarlinkSetupEmail(e.target.value)}
                          placeholder="your-own-email@example.com"
                          className="w-full min-h-[42px] bg-[#0b0f17] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-xs outline-none"
                        />
                        <p className="text-[11px] text-amber-200/90 mt-1">
                          Security notice: Never share any Starlink password with DSLink. You receive the official Starlink setup email directly.
                        </p>
                      </div>

                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={differentServiceAddress}
                          onChange={(e) => setDifferentServiceAddress(e.target.checked)}
                          className="rounded border-slate-600 bg-[#0b0f17]"
                        />
                        <span>Service address is different from courier delivery address</span>
                      </label>

                      {differentServiceAddress && (
                        <div>
                          <label htmlFor="cart-service-address" className="block text-slate-200 mb-1 text-xs font-medium">
                            Fixed Service Address *
                          </label>
                          <input
                            id="cart-service-address"
                            type="text"
                            required
                            value={serviceAddressText}
                            onChange={(e) => setServiceAddressText(e.target.value)}
                            placeholder="Exact installation address for Starlink service"
                            className="w-full min-h-[42px] bg-[#0b0f17] border border-slate-600 focus:border-cyan-400 rounded-lg px-3 py-2 text-white placeholder:text-slate-400 text-xs outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Totals Breakdown (Authoritative Server-Matched Currency & Rules) */}
              <div className="rounded-lg border border-slate-700 bg-[#04070c] p-4 space-y-2 font-mono tabular-nums text-xs">
                {checkoutEval.isBangladesh && checkoutEval.hasRental && checkoutEval.rentalBreakdown ? (
                  <>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Starlink Standard 4X Rental (One-time activation fee)</span>
                      <span>
                        {formatPayAmount(checkoutEval.rentalBreakdown.activationFeeBdt, 'BDT')}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Upfront Rental Shipping (Bangladesh)</span>
                      <span className="text-white font-semibold">
                        {formatPayAmount(checkoutEval.rentalBreakdown.rentalShippingFeeBdt, 'BDT')}
                      </span>
                    </div>
                    <div
                      data-testid="cart-summary-service-plan-line"
                      className="flex justify-between gap-2 text-slate-300"
                    >
                      <span>
                        Monthly Service Plan{' '}
                        {activeSelectedPlan ? `(${activeSelectedPlan.name})` : '(Not selected yet)'}
                      </span>
                      <span className="text-cyan-300 font-bold">
                        {activeSelectedPlan
                          ? `${formatBdt(selectedServicePlanChargeBdt)}/month (billed separately)`
                          : 'Select above'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>Total Due Today (BDT)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'BDT')}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-cyan-200 text-xs">
                      <span>Recurring Monthly Plan Fee</span>
                      <span>
                        {activeSelectedPlan
                          ? `${formatBdt(selectedServicePlanChargeBdt)}/month`
                          : 'Choose Residential Lite or Residential'}
                      </span>
                    </div>
                    <div className="rounded-md border border-cyan-500/40 bg-cyan-950/30 p-2.5 text-cyan-100 font-sans text-xs leading-relaxed">
                      {RENTAL_SHIPPING_EXCLUSION_NOTICE_BN}
                    </div>
                    <div className="text-xs text-slate-300 font-sans pt-0.5">
                      Prepaid only in Bangladesh (MFS / Bangla QR, Bank Transfer
                      {stripeConfigured ? ', or Card' : ''}). Cash on Delivery (COD) is not available for Rental Kits.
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
                    <div
                      data-testid="cart-summary-service-plan-line"
                      className="flex justify-between gap-2 text-slate-300"
                    >
                      <span>
                        Service Plan{' '}
                        {activeSelectedPlan
                          ? `(${activeSelectedPlan.name})`
                          : '(None selected — kit only)'}
                      </span>
                      <span className="text-cyan-300">
                        {activeSelectedPlan
                          ? `${formatBdt(selectedServicePlanChargeBdt)}/month (billed separately)`
                          : '$0.00'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>Total Payable (USD)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'USD')}</span>
                    </div>
                    <div className="text-xs text-slate-300 font-sans pt-1">
                      International orders to {countryConfig.name} are charged strictly in USD via Card only. MFS, Bank Transfer, Bangla QR, and COD are not available outside Bangladesh.
                    </div>
                    {!stripeConfigured && (
                      <div className="rounded-md border border-amber-400/50 bg-amber-950/35 p-2.5 text-amber-100 font-sans text-xs leading-relaxed">
                        Card checkout is currently unavailable for {countryConfig.name}. Continuing will save an unpaid checkout draft until international Card payment is enabled.
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Hardware Kit Subtotal</span>
                      <span>{formatPayAmount(checkoutEval.subtotalAmount, 'BDT')}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-200">
                      <span>Shipping ({countryConfig.name})</span>
                      <span
                        className={
                          checkoutEval.shippingFeeAmount === 0
                            ? 'text-emerald-300 font-bold'
                            : 'text-white'
                        }
                      >
                        {checkoutEval.shippingFeeAmount === 0
                          ? 'FREE (৳0)'
                          : formatPayAmount(checkoutEval.shippingFeeAmount, 'BDT')}
                      </span>
                    </div>
                    <div
                      data-testid="cart-summary-service-plan-line"
                      className="flex justify-between gap-2 text-slate-300"
                    >
                      <span>
                        Service Plan{' '}
                        {activeSelectedPlan
                          ? `(${activeSelectedPlan.name})`
                          : '(None selected — kit only)'}
                      </span>
                      <span className="text-cyan-300">
                        {activeSelectedPlan
                          ? `${formatBdt(selectedServicePlanChargeBdt)}/month (billed separately)`
                          : '৳0'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-white font-bold text-sm pt-2 border-t border-slate-800">
                      <span>Total Payable (BDT)</span>
                      <span>{formatPayAmount(checkoutEval.payableNowAmount, 'BDT')}</span>
                    </div>
                    {checkoutEval.codAdvanceRequiredAmount > 0 && codAvailable && (
                      <div className="rounded-md border border-slate-700 bg-[#0b0f17] p-2.5 space-y-1 text-slate-200">
                        <div className="flex justify-between gap-2">
                          <span>If paying by COD — Advance Now</span>
                          <span className="font-bold text-cyan-300">
                            {formatPayAmount(checkoutEval.codAdvanceRequiredAmount, 'BDT')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Remaining Due on Delivery</span>
                          <span>
                            {formatPayAmount(checkoutEval.codRemainingOnDeliveryAmount, 'BDT')}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="text-xs text-slate-300 font-sans pt-1">
                      {codAvailable
                        ? `Eligible on DSLink Pay (BDT): MFS / Bangla QR, Bank Transfer, Cash on Delivery (COD)${stripeConfigured ? ', or Card' : ''}.`
                        : `Prepaid on DSLink Pay (BDT): MFS / Bangla QR or Bank Transfer${stripeConfigured ? ' or Card' : ''}.`}
                    </div>
                    {!checkoutEval.hasRental && (
                      <div className="rounded-md border border-emerald-500/40 bg-emerald-950/30 p-2.5 text-emerald-200 font-sans text-xs leading-relaxed">
                        <strong>3-Month Starlink Service Credit Promo:</strong> Qualifying purchase-kit orders paid in advance via Bangla QR receive a 3-month Starlink service credit promo. Excludes Rental kits and Cash on Delivery (COD).
                      </div>
                    )}
                    {currency !== 'BDT' && (
                      <div className="text-xs text-slate-400 text-right">
                        Display reference ({currency}):{' '}
                        {formatPrice(subtotalBdt, { includeEstimateLabel: true })} · Charged in BDT
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Payment Option Selector: DSLink Pay Online OR Cash on Delivery (COD) with DSLink Pay Link */}
              {codAvailable && !hasRental && checkoutEval.codAdvanceRequiredAmount === 0 && (
                <div className="rounded-lg border border-slate-700 bg-[#04070c] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-white">
                    পেমেন্ট মাধ্যম নির্বাচন করুন (Payment Method — COD + DSLink Pay)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCheckoutPayment('dslink_pay')}
                      className={`rounded-lg border p-2.5 text-left cursor-pointer transition-colors ${
                        effectiveCheckoutMethod === 'dslink_pay'
                          ? 'border-cyan-400 bg-cyan-950/35 text-white'
                          : 'border-slate-700 bg-[#0b0f17] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">DSLink Pay (Online / QR / Bank / COD)</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        bKash, Nagad, Bangla QR, NPSB Bank, অথবা COD সব অপশন এক পেজে
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCheckoutPayment('cod');
                        setPaymentPlanMode('full');
                      }}
                      className={`rounded-lg border p-2.5 text-left cursor-pointer transition-colors ${
                        effectiveCheckoutMethod === 'cod'
                          ? 'border-emerald-400 bg-emerald-950/35 text-white'
                          : 'border-slate-700 bg-[#0b0f17] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold text-emerald-300">
                        Cash on Delivery (COD) + DSLink Pay লিংক
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">
                        ডেলিভারিতে নগদ পরিশোধ করুন + যেকোনো সময় DSLink Pay লিংকে অনলাইনে পরিশোধের সুবিধা থাকছে
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Configurable Full Payment vs. 30% Advance selector for eligible BD purchase kits */}
              {advance30Eligible && effectiveCheckoutMethod === 'dslink_pay' && (
                <div className="rounded-lg border border-slate-700 bg-[#04070c] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-white">
                    Payment Plan (Full Payment or 30% Advance)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentPlanMode('full')}
                      className={`rounded-lg border p-2.5 text-left cursor-pointer transition-colors ${
                        activePaymentPlanMode === 'full'
                          ? 'border-cyan-400 bg-cyan-950/35 text-white'
                          : 'border-slate-700 bg-[#0b0f17] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">Full Payment (100%)</div>
                      <div className="font-mono font-extrabold text-sm mt-0.5 tabular-nums">
                        {formatPayAmount(checkoutEval.payableNowAmount, 'BDT')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentPlanMode('advance_30')}
                      className={`rounded-lg border p-2.5 text-left cursor-pointer transition-colors ${
                        activePaymentPlanMode === 'advance_30'
                          ? 'border-cyan-400 bg-cyan-950/35 text-white'
                          : 'border-slate-700 bg-[#0b0f17] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">30% Advance Now</div>
                      <div className="font-mono font-extrabold text-sm text-cyan-300 mt-0.5 tabular-nums">
                        {formatPayAmount(advance30Amount, 'BDT')}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Remaining: {formatPayAmount(remainingAfterAdvance30, 'BDT')}
                      </div>
                    </button>
                  </div>
                </div>
              )}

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

              <button
                type="submit"
                data-testid="checkout-submit-button"
                disabled={
                  submitting ||
                  items.length === 0 ||
                  bdRestrictionViolation ||
                  hasUnavailableItems ||
                  (hasRental && !activeSelectedPlan)
                }
                className="w-full min-h-[52px] py-3.5 px-5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span>
                  {submitting
                    ? 'পেমেন্ট লিংক তৈরি হচ্ছে...'
                    : hasRental && !activeSelectedPlan
                    ? 'Choose your monthly plan to continue'
                    : !carrierAvailable
                    ? `Submit Delivery Inquiry (${countryConfig.name})`
                    : effectiveCheckoutMethod === 'cod'
                    ? `COD অর্ডার নিশ্চিত করুন + DSLink Pay লিংক নিন (${formatPayAmount(
                        checkoutEval.payableNowAmount,
                        checkoutEval.currency
                      )})`
                    : `পেমেন্টে এগিয়ে যান · Continue to Payment (${formatPayAmount(
                        effectivePayNowAmount,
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
